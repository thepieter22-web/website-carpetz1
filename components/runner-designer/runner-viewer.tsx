'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Smartphone } from 'lucide-react'

type ModelViewerElement = HTMLElement & {
  src: string | null
  loaded?: boolean
  canActivateAR?: boolean
  cameraOrbit: string
  cameraTarget: string
  getCameraOrbit: () => { theta: number; phi: number; radius: number }
  jumpCameraToGoal: () => void
  toBlob: (options?: { mimeType?: string; qualityArgument?: number }) => Promise<Blob>
}

/** Legt de huidige 3D-weergave vast (PNG met transparante achtergrond), of null als er nog niets geladen is. */
export type ViewerCapture = () => Promise<Blob | null>

/** Schuin van voren, dicht genoeg zodat de loper het beeld vult (automatisch kaderen zit te ver). */
function cameraRadius(lengthM: number, widthM: number) {
  return lengthM * 0.82 + Math.max(0, lengthM - 5) * 0.45 + widthM * 1.6 + 1
}


/** model-viewer één keer inladen. */
let modelViewerImport: Promise<unknown> | null = null
export function loadModelViewer() {
  modelViewerImport ??= import('@google/model-viewer')
  return modelViewerImport
}

/**
 * 3D-voorvertoning van de loper of beursstand (model-viewer, met AR op smartphone).
 * `modelUrl` is een blob-URL van een GLB. Bij `keepCamera` blijft de kijkhoek van de
 * klant behouden (bv. bij een andere kleur of tekst); bij een nieuwe maat wordt opnieuw ingekaderd.
 */
export function RunnerViewer({
  modelUrl,
  keepCamera,
  alt,
  lengthM,
  widthM,
  camera,
  captureRef,
}: {
  modelUrl: string | null
  keepCamera: boolean
  alt: string
  lengthM: number
  widthM: number
  /** Eigen kijkhoek en afstand (bv. voor een beursstand); standaard die van de loper. */
  camera?: { angles: string; radiusM: number; target?: string }
  /** Krijgt een functie om de weergave vast te leggen (voor de bijlagen bij een offerteaanvraag). */
  captureRef?: React.MutableRefObject<ViewerCapture | null>
}) {
  const radiusM = camera?.radiusM ?? cameraRadius(lengthM, widthM)
  const initialOrbit = `${camera?.angles ?? '-28deg 62deg'} ${radiusM.toFixed(2)}m`
  const t = useTranslations('PriceTool.runner.viewer')
  const ref = useRef<ModelViewerElement | null>(null)
  const [ready, setReady] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [zoomHint, setZoomHint] = useState(false)
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let alive = true
    loadModelViewer()
      .then(() => alive && setReady(true))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [])

  const viewerRef = useCallback((el: HTMLElement | null) => {
    ref.current = el as ModelViewerElement | null
    if (!el) return
    el.addEventListener('load', () => setLoaded(true))
    el.addEventListener('error', () => setFailed(true))
    // Gewoon scrollen boven de viewer scrolt de pagina verder (niet zoomen).
    // Zoomen met Ctrl/⌘ + scroll, of knijpen op touchpad of smartphone (dat geeft ook ctrlKey).
    el.addEventListener(
      'wheel',
      (event) => {
        if (event.ctrlKey || event.metaKey) return
        event.stopImmediatePropagation()
        setZoomHint(true)
        if (hintTimer.current) clearTimeout(hintTimer.current)
        hintTimer.current = setTimeout(() => setZoomHint(false), 1600)
      },
      { capture: true },
    )
  }, [])

  useEffect(() => {
    if (!captureRef) return
    captureRef.current = async () => {
      const mv = ref.current
      return mv?.loaded ? mv.toBlob({ mimeType: 'image/png' }) : null
    }
  }, [captureRef])

  // Nieuw model tonen; desgewenst met dezelfde kijkhoek als daarvoor.
  useEffect(() => {
    const mv = ref.current
    if (!mv || !modelUrl || !ready) return
    const saved = keepCamera && mv.loaded ? mv.getCameraOrbit() : null
    if (saved) {
      const restore = () => {
        mv.cameraOrbit = `${saved.theta}rad ${saved.phi}rad ${saved.radius}m`
        mv.jumpCameraToGoal()
      }
      mv.addEventListener('load', restore, { once: true })
    } else {
      mv.cameraOrbit = initialOrbit
      mv.cameraTarget = camera?.target ?? "auto auto auto"
    }
    mv.src = modelUrl
    // Maat zit al in modelUrl; enkel opnieuw uitvoeren bij een nieuw model.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelUrl, ready, keepCamera])

  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm bg-[#F4EFE6]">
      {ready && (
        <model-viewer
          ref={viewerRef}
          alt={alt}
          ar=""
          ar-modes="webxr scene-viewer quick-look"
          ar-scale="fixed"
          ar-placement="floor"
          camera-controls=""
          camera-orbit={initialOrbit}
          camera-target={camera?.target ?? "auto auto auto"}
          min-camera-orbit="auto auto 0.35m"
          min-field-of-view="20deg"
          max-camera-orbit={`auto 84deg ${(radiusM * 2).toFixed(1)}m`}
          interaction-prompt="none"
          zoom-sensitivity="0.3"
          shadow-intensity="1"
          environment-image="neutral"
          exposure="1"
          touch-action="pan-y"
          style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}
        >
          <button
            slot="ar-button"
            type="button"
            className="absolute bottom-4 left-1/2 flex min-h-12 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-semibold text-accent-foreground shadow-lg active:scale-[0.98]"
          >
            <Smartphone className="size-5" />
            {t('viewInRoom')}
          </button>
        </model-viewer>
      )}

      {!loaded && !failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-accent" />
          {t('loading')}
        </div>
      )}
      <p
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-fit max-w-[90%] -translate-y-1/2 rounded-full bg-foreground/75 px-4 py-2 text-center text-sm text-background transition-opacity duration-300 ${
          zoomHint ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {t('zoomHint')}
      </p>
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground" role="alert">
          {t('error')}
        </p>
      )}
    </div>
  )
}
