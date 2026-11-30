'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Camera, Download, Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/**
 * Knop "Maak je render": maakt met three.js een fotorealistisch beeld van het tapijt in een decor
 * (eventingang, beurshal, …) om te downloaden. De 3D-engine laadt pas bij de klik; alles gebeurt in de browser.
 * `namespace` bevat de teksten (button, title, disclaimer, rendering, error, download).
 */
export function SceneRender({
  namespace,
  render,
  caption,
  imageAlt,
  fileName,
  onRendered,
}: {
  namespace: 'PriceTool.stand.render' | 'PriceTool.runner.render'
  /** Maakt de render (null als het ontwerp nog niet klaar is). */
  render: () => Promise<HTMLCanvasElement | null>
  /** Tekst in de balk onderaan de render. */
  caption: string
  imageAlt: string
  fileName: string
  /** Krijgt de afgewerkte render (JPEG), zodat die mee kan met de offerteaanvraag. */
  onRendered?: (render: Blob) => void
}) {
  const t = useTranslations(namespace)
  const [open, setOpen] = useState(false)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => () => void (imageUrl && URL.revokeObjectURL(imageUrl)), [imageUrl])

  const start = async () => {
    setOpen(true)
    setFailed(false)
    setImageUrl(null)
    // Eerst het venster met de laadindicator tonen; renderen houdt de browser even bezig.
    await new Promise((r) => setTimeout(r, 120))
    try {
      const canvas = await render()
      if (!canvas) throw new Error('geen ontwerp')
      const blob = await compose(canvas, caption)
      onRendered?.(blob)
      setImageUrl(URL.createObjectURL(blob))
    } catch (error) {
      console.error('Render mislukt', error)
      setFailed(true)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="absolute right-3 top-3 z-10 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98] sm:right-4 sm:top-4"
      >
        <Camera className="size-4" />
        {t('button')}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex flex-col max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-[100dvh] max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('disclaimer')}</DialogDescription>
          </DialogHeader>

          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm bg-[#2a2622]">
            {imageUrl ? (
              <Image src={imageUrl} alt={imageAlt} fill unoptimized sizes="(min-width: 640px) 56rem, 100vw" className="object-cover" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/80">
                {failed ? (
                  <span role="alert">{t('error')}</span>
                ) : (
                  <>
                    <Loader2 className="size-6 animate-spin text-accent" />
                    {t('rendering')}
                  </>
                )}
              </div>
            )}
          </div>

          {imageUrl && (
            <a
              href={imageUrl}
              download={fileName}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-accent px-6 text-sm font-semibold uppercase tracking-wide text-accent-foreground transition-colors hover:bg-accent/90"
            >
              <Download className="size-4" />
              {t('download')}
            </a>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Render + lichte vignettering + een balk met de gegevens, als JPEG. */
async function compose(source: HTMLCanvasElement, caption: string): Promise<Blob> {
  const W = source.width
  const H = source.height
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.drawImage(source, 0, 0)

  // Zachte vignettering, zoals bij een foto.
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.6)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,0.28)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, W, H)

  const bar = Math.round(H * 0.06)
  ctx.fillStyle = 'rgba(20, 18, 16, 0.72)'
  ctx.fillRect(0, H - bar, W, bar)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `600 ${Math.round(bar * 0.42)}px system-ui, sans-serif`
  ctx.textBaseline = 'middle'
  ctx.fillText(caption, Math.round(bar * 0.5), H - bar / 2)

  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
  if (!out) throw new Error('jpeg')
  return out
}
