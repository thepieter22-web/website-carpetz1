'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/navigation'
import { cn } from '@/lib/utils'
import { saveOrderAsset } from '@/lib/order-assets'
import { PriceCalculator } from '@/components/mat-configurator/price-calculator'
import { MobileOrderBar } from '@/components/mat-configurator/mobile-order-bar'
import { MeasureDialog } from './measure-dialog'
import { DESIGN_MAT_CROPS } from '@/lib/design-mat-crops'
import { drawRubberBorder } from '@/lib/rubber-border'
import {
  DESIGN_MAT_LIMITS,
  DESIGN_MAT_SAMPLES,
  DESIGN_MAT_SIZES,
  designMatConfig,
  type DesignMat,
} from '@/lib/design-mats'

/** Breedte van de rubberen rand (20 mm, zoals bij de logomat). */
const BORDER_CM = 2
/** Grootste voorgestelde maat (rechtop); bepaalt de schaal van de voorvertoning. */
const REF_W = Math.max(...DESIGN_MAT_SIZES.map((s) => Math.min(s.width, s.depth)))
const REF_H = Math.max(...DESIGN_MAT_SIZES.map((s) => Math.max(s.width, s.depth)))
const PREVIEW_MAX_H = 420
/** Minimale tekenresolutie (lange zijde), voor de bestelling en de 3D-weergave. */
const MIN_LONG_SIDE_PX = 900

type Props = {
  design: DesignMat
  /** Vertaalde kleurnamen per kleur-id. */
  colorLabels: Record<string, string>
  /** Alt-teksten per kleur: [product, close-up, rug]. */
  alts: Record<string, [string, string, string]>
  /** Naam, stijl en sfeertekst (server-side opgebouwd). */
  info: React.ReactNode
}

const choice = (active: boolean) =>
  cn(
    'min-h-12 rounded-sm border px-4 py-2.5 text-sm font-medium transition-all',
    active ? 'border-accent bg-accent/10 text-foreground' : 'border-border hover:border-accent/50',
  )
const inputClass =
  'min-h-12 w-full rounded-sm border border-border bg-background px-3 text-sm pointer-coarse:text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30'

export function DesignConfigurator({ design, colorLabels, alts, info }: Props) {
  const t = useTranslations('DesignMatsUi')
  const router = useRouter()
  const [colorIndex, setColorIndex] = useState(0)
  const [photo, setPhoto] = useState(0)
  const [sizeIndex, setSizeIndex] = useState<number | 'custom'>(0)
  const [custom, setCustom] = useState({ width: '100', depth: '60' })
  const [rubberBorder, setRubberBorder] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [boxWidth, setBoxWidth] = useState(0)
  // Productfoto, met het pad waarvan ze komt (tijdens het laden van een andere kleur).
  const [loaded, setLoaded] = useState<{ src: string; img: HTMLImageElement } | null>(null)

  const color = design.colors[colorIndex]
  const colorLabel = colorLabels[color.id] ?? color.id
  const photos = [color.image, color.detail, color.back]

  // Maat: voorgestelde maat of eigen maat (binnen de limieten van de logomat).
  const inRange = (n: number) => Number.isInteger(n) && n >= DESIGN_MAT_LIMITS.min && n <= DESIGN_MAT_LIMITS.max
  const customWidth = Number(custom.width)
  const customDepth = Number(custom.depth)
  const customValid = inRange(customWidth) && inRange(customDepth)
  const lastValid = useRef<{ width: number; depth: number }>({ width: 100, depth: 60 })
  if (sizeIndex === 'custom' && customValid) lastValid.current = { width: customWidth, depth: customDepth }
  const size = sizeIndex === 'custom' ? lastValid.current : DESIGN_MAT_SIZES[sizeIndex]

  const config = useMemo(() => designMatConfig(size.width, size.depth, rubberBorder), [size.width, size.depth, rubberBorder])

  // Productfoto inladen voor de voorvertoning; enkel opnieuw bij een andere kleur.
  const crop = DESIGN_MAT_CROPS[`${design.slug}-${color.id}`]
  useEffect(() => {
    let active = true
    const img = new window.Image()
    img.onload = () => active && setLoaded({ src: color.image, img })
    img.src = color.image
    return () => {
      active = false
    }
  }, [color.image])

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const observer = new ResizeObserver(() => setBoxWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Voorvertoning altijd rechtop, zoals de productfoto: korte zijde onderaan, lange zijde opzij.
  const previewW = Math.min(size.width, size.depth)
  const previewH = Math.max(size.width, size.depth)

  // Alle maten op dezelfde schaal (px per cm), zodat de rubberen boord van 2 cm overal even breed
  // is en een grotere mat ook groter oogt. De grootste voorgestelde maat vult het kader.
  const fitW = Math.max(120, boxWidth - 64) // kader min. binnenmarge en het maatlabel opzij
  const pxPerCm = Math.min(fitW / REF_W, PREVIEW_MAX_H / REF_H)
  // Een grote eigen maat wordt verkleind tot ze past.
  const fit = Math.min(1, fitW / (previewW * pxPerCm), PREVIEW_MAX_H / (previewH * pxPerCm))
  const cssW = previewW * pxPerCm * fit
  const cssH = previewH * pxPerCm * fit
  const stageH = Math.max(REF_H * pxPerCm, cssH)

  // Voorvertoning: dezelfde afbeelding als op de productfoto, vergroot tot de gekozen maat.
  useEffect(() => {
    const canvas = canvasRef.current
    const print = loaded?.src === color.image ? loaded.img : null
    if (!canvas || !print || !boxWidth) return
    // Tekenresolutie los van de schermgrootte: ook een kleine mat gaat scherp mee met de bestelling.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const res = Math.max((cssW / previewW) * dpr, MIN_LONG_SIDE_PX / previewH)
    canvas.width = Math.round(previewW * res)
    canvas.height = Math.round(previewH * res)
    canvas.style.width = `${cssW}px`
    canvas.style.height = `${cssH}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const W = canvas.width
    const H = canvas.height
    // Enkel de mat zelf (zonder witte achtergrond en rafelrand). Vullen zonder vervormen: wijkt de
    // verhouding af van de foto (bv. 50 × 80), dan valt er aan twee kanten een smal strookje weg.
    const [sx, sy, sw, sh] = crop ?? [0, 0, print.naturalWidth, print.naturalHeight]
    const scale = Math.max(W / sw, H / sh)
    const cw = W / scale
    const ch = H / scale
    ctx.clearRect(0, 0, W, H)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(print, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, W, H)
    if (rubberBorder) drawRubberBorder(ctx, W, H, BORDER_CM * res)
  }, [loaded, color.image, crop, boxWidth, cssW, previewW, previewH, rubberBorder])

  const handleOrder = useCallback(() => {
    const canvas = canvasRef.current
    if (canvas) saveOrderAsset('matPreview', canvas.toDataURL('image/png'))
    saveOrderAsset('matLogo', '')
    // Het design gaat als omschrijving mee tot in de kassa en de bestelmail.
    saveOrderAsset(
      'matTexts',
      JSON.stringify([{ content: t('orderDesign', { name: design.name, color: colorLabel }), font: '', bold: false, colorCode: '-' }]),
    )
    const params = new URLSearchParams({
      type: config.type,
      indoorSubtype: config.indoorSubtype,
      outdoorSubtype: config.outdoorSubtype,
      width: String(config.size.width),
      height: String(config.size.height),
      quantity: String(config.quantity),
      logoColors: String(config.logoColors),
      colorCode: config.colorCode,
      placement: config.placement,
      rubberBorder: String(config.rubberBorder),
    })
    router.push(`/cart?${params.toString()}`)
  }, [config, design.name, colorLabel, router, t])

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
      {/* Galerij */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="relative aspect-square overflow-hidden rounded-sm border border-border bg-white">
          <Image
            key={photos[photo]}
            src={photos[photo]}
            alt={alts[color.id]?.[photo] ?? design.name}
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
        <ul className="mt-3 grid grid-cols-3 gap-3">
          {photos.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setPhoto(i)}
                aria-pressed={photo === i}
                aria-label={alts[color.id]?.[i]}
                className={cn(
                  'relative block aspect-square w-full overflow-hidden rounded-sm border-2 bg-white',
                  photo === i ? 'border-accent' : 'border-transparent hover:border-border',
                )}
              >
                <Image src={src} alt="" fill sizes="(min-width: 1024px) 16vw, 33vw" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Info + configurator */}
      <div className="min-w-0">
        {info}

        <div className="mt-8 space-y-8">
          <fieldset>
            <legend className="text-base font-semibold">
              <span className="mr-2 text-accent">1.</span>
              {t('steps.colorWithValue', { color: colorLabel })}
            </legend>
            <div className="mt-3 flex flex-wrap gap-3">
              {design.colors.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setColorIndex(i)
                    setPhoto(0)
                  }}
                  aria-pressed={colorIndex === i}
                  aria-label={t('colorAria', { color: colorLabels[c.id] ?? c.id })}
                  title={colorLabels[c.id]}
                  className={cn(
                    'size-11 rounded-full border-2 transition-transform pointer-coarse:size-12',
                    colorIndex === i ? 'scale-110 border-accent ring-2 ring-accent ring-offset-2 ring-offset-background' : 'border-border hover:scale-105',
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-base font-semibold">
              <span className="mr-2 text-accent">2.</span>
              {t('steps.size')}
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DESIGN_MAT_SIZES.map((s, i) => (
                <button key={i} type="button" onClick={() => setSizeIndex(i)} aria-pressed={sizeIndex === i} className={choice(sizeIndex === i)}>
                  {t('standardSize', { depth: s.depth, width: s.width })}
                </button>
              ))}
              <button type="button" onClick={() => setSizeIndex('custom')} aria-pressed={sizeIndex === 'custom'} className={choice(sizeIndex === 'custom')}>
                {t('customSize')}
              </button>
            </div>
            {sizeIndex === 'custom' && (
              <div className="mt-4">
                <div className="grid grid-cols-2 items-end gap-3 sm:max-w-sm">
                  {(['width', 'depth'] as const).map((key) => (
                    <label key={key} className="text-sm">
                      <span className="mb-1 block font-medium">{t(key)}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={DESIGN_MAT_LIMITS.min}
                        max={DESIGN_MAT_LIMITS.max}
                        step={1}
                        value={custom[key]}
                        onChange={(e) => setCustom((c) => ({ ...c, [key]: e.target.value }))}
                        aria-invalid={!inRange(Number(custom[key]))}
                        className={inputClass}
                      />
                    </label>
                  ))}
                </div>
                <p className={cn('mt-2 text-xs', customValid ? 'text-muted-foreground' : 'text-destructive')} role={customValid ? undefined : 'alert'}>
                  {t('limits', { min: DESIGN_MAT_LIMITS.min, max: DESIGN_MAT_LIMITS.max })}
                </p>
              </div>
            )}
            <div className="mt-2">
              <MeasureDialog />
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-base font-semibold">
              <span className="mr-2 text-accent">3.</span>
              {t('steps.border')}
            </legend>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setRubberBorder(false)} aria-pressed={!rubberBorder} className={choice(!rubberBorder)}>
                {t('borderNo')}
              </button>
              <button type="button" onClick={() => setRubberBorder(true)} aria-pressed={rubberBorder} className={choice(rubberBorder)}>
                {t('borderYes')}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('borderHint')}</p>
          </fieldset>

          {/* Live voorvertoning met maatlabels */}
          <figure>
            <figcaption className="mb-3 text-sm font-medium">{t('previewLabel')}</figcaption>
            <div ref={boxRef} className="flex flex-col items-center rounded-sm border border-border bg-secondary/40 p-4">
              <div className="flex items-center gap-2" style={boxWidth ? { minHeight: stageH + 24 } : undefined}>
                <span className="text-xs font-medium text-muted-foreground [writing-mode:vertical-rl] rotate-180">
                  {t('previewDepth', { depth: previewH })}
                </span>
                <div className="flex flex-col items-center">
                  <canvas
                    ref={canvasRef}
                    id="carpetz-mat-preview-canvas"
                    data-mat-inset="0"
                    role="img"
                    aria-label={`${design.name} – ${colorLabel}, ${previewW} × ${previewH} cm`}
                    className="rounded-[3px] shadow-md"
                  />
                  <span className="mt-2 text-xs font-medium text-muted-foreground">{t('previewWidth', { width: previewW })}</span>
                </div>
              </div>
            </div>
          </figure>

          <PriceCalculator
            id="order-summary"
            config={config}
            onOrder={handleOrder}
            labels={{ title: t("summary.title"), matType: t("summary.matType"), unitPrice: t("summary.unitPrice") }}
          />

          <Link
            href={{ pathname: '/design-deurmatten', query: { staal: design.slug }, hash: 'stalen' }}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-sm border border-foreground/25 px-6 py-3 text-sm font-medium uppercase tracking-wide transition-colors hover:bg-foreground hover:text-background"
          >
            {t('sampleCta', { free: String(DESIGN_MAT_SAMPLES.free) })}
          </Link>
        </div>
      </div>

      <MobileOrderBar config={config} onOrder={handleOrder} summaryId="order-summary" />
    </div>
  )
}
