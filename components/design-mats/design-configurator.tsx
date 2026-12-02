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
import { DESIGN_MAT_CROPS, DESIGN_MAT_PRINT_TILES, DESIGN_MAT_REPEATS, PATTERN_REPEAT_VERTICAL } from '@/lib/design-mat-crops'
import { drawRubberBorder } from '@/lib/rubber-border'
import {
  DESIGN_MAT_LIMITS,
  DESIGN_MAT_SAMPLES,
  DESIGN_MAT_SIZES,
  PATTERN_PHOTO_WIDTH_CM,
  designMatConfig,
  type DesignMat,
} from '@/lib/design-mats'

/** Breedte van de rubberen rand (20 mm, zoals bij de logomat). */
const BORDER_CM = 2
/** Grootste voorgestelde maat (rechtop); bepaalt de schaal van de voorvertoning (vult het kader). */
const REF_W = Math.max(...DESIGN_MAT_SIZES.map((s) => Math.min(s.width, s.depth)))
const REF_H = Math.max(...DESIGN_MAT_SIZES.map((s) => Math.max(s.width, s.depth)))
/** Patroonmatten: hoeveel kleiner/groter dan standaard de klant de herhaling mag maken. */
const REPEAT_SCALE = { min: 0.4, max: 2.5 } as const
const REPEAT_CM = { min: 2, max: 80 } as const
const half = (n: number) => Math.round(n * 2) / 2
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
  // Linkerkader: de live voorvertoning ('live') of een productfoto (index).
  const [view, setView] = useState<'live' | number>('live')
  const [sizeIndex, setSizeIndex] = useState<number | 'custom'>(0)
  const [custom, setCustom] = useState({ width: '100', depth: '60' })
  const [rubberBorder, setRubberBorder] = useState(false)
  // Patroonmatten: breedte van 1 herhaling in cm, als tekst ('' = standaardgrootte van het design).
  const [repeatInput, setRepeatInput] = useState('')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const boxWidth = box.width
  // Productfoto, met het pad waarvan ze komt (tijdens het laden van een andere kleur).
  const [loaded, setLoaded] = useState<{ src: string; img: HTMLImageElement } | null>(null)

  const color = design.colors[colorIndex]
  const colorLabel = colorLabels[color.id] ?? color.id
  const isPattern = design.kind === 'pattern'
  // Patroonmatten: enkel de productfoto (de close-up is een uitsnede van dezelfde foto).
  const photos = (isPattern ? [color.image] : [color.image, color.detail, color.back]).filter((src): src is string => Boolean(src))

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
  const repeat = isPattern ? DESIGN_MAT_REPEATS[`${design.slug}-${color.id}`] : undefined

  // Herhaling (zoals in de Carpetz druktool): standaard de grootte van het motief op de productfoto,
  // aan te passen binnen redelijke grenzen. Bij een andere kleur blijft de gekozen grootte behouden.
  const repeatAxis = PATTERN_REPEAT_VERTICAL.has(design.slug) ? 'y' : 'x'
  const repeatDefault = repeat && crop ? half((repeat[4] * PATTERN_PHOTO_WIDTH_CM) / crop[2]) : 0
  const repeatMin = Math.max(REPEAT_CM.min, half(repeatDefault * REPEAT_SCALE.min))
  const repeatMax = Math.min(REPEAT_CM.max, half(repeatDefault * REPEAT_SCALE.max))
  const repeatParsed = Number(repeatInput.replace(',', '.'))
  const repeatValid = repeatInput === '' || (Number.isFinite(repeatParsed) && repeatParsed >= repeatMin && repeatParsed <= repeatMax)
  const lastRepeat = useRef<number | null>(null)
  if (repeatInput === '') lastRepeat.current = null
  else if (repeatValid) lastRepeat.current = repeatParsed
  const repeatCm = Math.min(repeatMax, Math.max(repeatMin, lastRepeat.current ?? repeatDefault))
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
    const observer = new ResizeObserver(() => setBox({ width: el.clientWidth, height: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Voorvertoning altijd rechtop, zoals de productfoto: korte zijde onderaan, lange zijde opzij.
  const previewW = Math.min(size.width, size.depth)
  const previewH = Math.max(size.width, size.depth)

  // Alle maten op dezelfde schaal (px per cm), zodat de rubberen boord van 2 cm overal even breed
  // is en een grotere mat ook groter oogt. De grootste voorgestelde maat vult het kader.
  const fitW = Math.max(80, box.width - 56) // kader min. binnenmarge en het maatlabel opzij
  const fitH = Math.max(80, box.height - 52) // idem, met het maatlabel onderaan
  const pxPerCm = Math.min(fitW / REF_W, fitH / REF_H)
  // Een grote eigen maat wordt verkleind tot ze past.
  const fit = Math.min(1, fitW / (previewW * pxPerCm), fitH / (previewH * pxPerCm))
  const cssW = previewW * pxPerCm * fit
  const cssH = previewH * pxPerCm * fit

  // Elke aanpassing meteen tonen: terug naar de live voorvertoning.
  useEffect(() => {
    setView('live')
  }, [size.width, size.depth, repeatCm, rubberBorder])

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
    ctx.clearRect(0, 0, W, H)
    ctx.imageSmoothingQuality = 'high'
    if (repeat) {
      // Patroon: het motief behoudt zijn echte grootte en herhaalt over de hele mat, vanuit het midden
      // (op de maat van de foto komt zo precies de productfoto terug).
      const [rx, ry, rw, rh, motifPx] = repeat
      // 1 motief (motifPx fotopixels) wordt repeatCm cm op de mat.
      const photoPxToCanvas = (res * repeatCm) / motifPx
      const tile = document.createElement('canvas')
      tile.width = Math.max(1, Math.round(rw * photoPxToCanvas))
      tile.height = Math.max(1, Math.round(rh * photoPxToCanvas))
      const tctx = tile.getContext('2d')
      if (tctx) {
        tctx.imageSmoothingQuality = 'high'
        tctx.drawImage(print, rx, ry, rw, rh, 0, 0, tile.width, tile.height)
      }
      // Pas na het tekenen: createPattern neemt een momentopname van de tegel.
      const pattern = tctx && ctx.createPattern(tile, 'repeat')
      if (pattern) {
        const kx = tile.width / rw
        const ky = tile.height / rh
        pattern.setTransform(new DOMMatrix().translate(W / 2 - (sx + sw / 2 - rx) * kx, H / 2 - (sy + sh / 2 - ry) * ky))
        ctx.fillStyle = pattern
        ctx.fillRect(0, 0, W, H)
      }
    } else {
      const scale = Math.max(W / sw, H / sh)
      const cw = W / scale
      const ch = H / scale
      ctx.drawImage(print, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, W, H)
    }
    if (rubberBorder) drawRubberBorder(ctx, W, H, BORDER_CM * res)
  }, [loaded, color.image, crop, repeat, repeatCm, boxWidth, cssW, previewW, previewH, rubberBorder])

  const handleOrder = useCallback(() => {
    const canvas = canvasRef.current
    if (canvas) saveOrderAsset('matPreview', canvas.toDataURL('image/png'))
    saveOrderAsset('matLogo', '')
    // Patroonmat: design en herhaling gaan mee, zodat de bestelmail (intern) naar het drukbestand linkt.
    const printKey = `${design.slug}-${color.id}`
    saveOrderAsset('matPrint', isPattern && DESIGN_MAT_PRINT_TILES[printKey] ? JSON.stringify({ design: printKey, repeat: repeatCm }) : '')
    // Het design gaat als omschrijving mee tot in de kassa en de bestelmail.
    saveOrderAsset(
      'matTexts',
      JSON.stringify([
        {
          content: isPattern
            ? t('orderDesignPattern', { name: design.name, color: colorLabel, repeat: repeatCm })
            : t('orderDesign', { name: design.name, color: colorLabel }),
          font: '',
          bold: false,
          colorCode: '-',
        },
      ]),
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
  }, [config, design.name, design.slug, color.id, colorLabel, isPattern, repeatCm, router, t])

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      {/* Live voorvertoning (blijft in beeld tijdens het kiezen) + productfoto's */}
      <div className="sticky top-[4.5rem] z-20 self-start bg-background pb-2 pt-2 lg:top-24 lg:pb-0 lg:pt-0">
        <div
          ref={boxRef}
          className="relative h-[26svh] min-h-44 overflow-hidden rounded-sm border border-border bg-secondary/40 sm:h-[24rem] lg:aspect-square lg:h-auto lg:max-h-[calc(100svh-13rem)]"
        >
          <div className="absolute inset-0 flex items-center justify-center gap-2 p-3" aria-hidden={view !== 'live'}>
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
          {view !== 'live' && (
            <Image
              key={photos[view]}
              src={photos[view]}
              alt={alts[color.id]?.[view] ?? design.name}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="bg-white object-cover"
            />
          )}
        </div>
        <ul className="mt-2 flex gap-2">
          <li>
            <button
              type="button"
              onClick={() => setView('live')}
              aria-pressed={view === 'live'}
              className={cn(
                'flex size-12 flex-col items-center justify-center rounded-sm border-2 bg-secondary/60 text-[10px] sm:text-[11px] font-semibold leading-tight sm:size-16',
                view === 'live' ? 'border-accent' : 'border-transparent hover:border-border',
              )}
            >
              <span className="mb-0.5 block h-5 w-3.5 rounded-[2px] border-2 border-current" aria-hidden="true" />
              {t('liveView')}
            </button>
          </li>
          {photos.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setView(i)}
                aria-pressed={view === i}
                aria-label={alts[color.id]?.[i]}
                className={cn(
                  'relative block size-12 overflow-hidden rounded-sm border-2 bg-white sm:size-16',
                  view === i ? 'border-accent' : 'border-transparent hover:border-border',
                )}
              >
                <Image src={src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Info + configurator */}
      <div className="relative min-w-0">
        {/* Speels hoekje: de mat zelf (zonder witte fotoachtergrond) rolt schuin naast de titel uit, als een deurmat. */}
        {crop && (
          <div
            key={color.image}
            aria-hidden="true"
            className="mat-peek pointer-events-none absolute -right-12 -top-2 w-24 sm:-right-20 sm:w-40 lg:-right-24 lg:-top-6 lg:w-44"
            style={{ aspectRatio: `${crop[2]} / ${crop[3]}` }}
          >
            <div className="mat-unroll-sheet relative size-full overflow-hidden rounded-[4px] shadow-xl">
              <Image
                src={color.image}
                alt=""
                width={1000}
                height={1000}
                sizes="(min-width: 640px) 360px, 240px"
                className="absolute max-w-none"
                style={{
                  width: `${(100000 / crop[2]).toFixed(2)}%`,
                  height: `${(100000 / crop[3]).toFixed(2)}%`,
                  left: `${(-(crop[0] / crop[2]) * 100).toFixed(2)}%`,
                  top: `${(-(crop[1] / crop[3]) * 100).toFixed(2)}%`,
                }}
              />
            </div>
            {/* De rol (rubberen rug naar buiten) die naar beneden afrolt. */}
            <div className="mat-unroll-roll absolute -inset-x-[3%]" />
          </div>
        )}
        <div className="relative pr-16 sm:pr-28 lg:pr-24">{info}</div>

        <div className="mt-6 space-y-6">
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
                    setView((v) => (v === 'live' ? 'live' : 0))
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

          {isPattern && repeat && (
            <fieldset>
              <legend className="text-base font-semibold">
                <span className="mr-2 text-accent">3.</span>
                {t('steps.pattern')}
              </legend>
              <p className="mt-1 text-sm text-muted-foreground">{t('repeatIntro')}</p>
              <label htmlFor="repeat-cm" className="mt-3 block text-sm font-medium">
                {t('repeatLabel', { axis: repeatAxis })}
              </label>
              <div className="mt-1 grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3">
                <input
                  id="repeat-cm"
                  type="number"
                  inputMode="decimal"
                  min={repeatMin}
                  max={repeatMax}
                  step={0.5}
                  value={repeatInput === '' ? String(repeatDefault) : repeatInput}
                  onChange={(e) => setRepeatInput(e.target.value)}
                  aria-invalid={!repeatValid}
                  className={inputClass}
                />
                <input
                  type="range"
                  min={repeatMin}
                  max={repeatMax}
                  step={0.5}
                  value={repeatCm}
                  onChange={(e) => setRepeatInput(e.target.value)}
                  aria-label={t('repeatLabel', { axis: repeatAxis })}
                  className="h-12 w-full cursor-pointer accent-accent"
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4">
                <p className={cn('text-xs', repeatValid ? 'text-muted-foreground' : 'text-destructive')} role={repeatValid ? undefined : 'alert'}>
                  {t('repeatLimits', { min: repeatMin, max: repeatMax, default: repeatDefault })}
                </p>
                {repeatInput !== '' && repeatCm !== repeatDefault && (
                  <button type="button" onClick={() => setRepeatInput('')} className="min-h-12 text-xs font-medium text-accent underline underline-offset-4">
                    {t('repeatReset', { default: repeatDefault })}
                  </button>
                )}
              </div>
              <details className="group mt-1 text-sm">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-1.5 font-medium text-accent [&::-webkit-details-marker]:hidden">
                  <span className="transition-transform group-open:rotate-90" aria-hidden="true">›</span>
                  {t('repeatMore')}
                </summary>
                <p className="pb-1 leading-relaxed text-muted-foreground text-pretty">{t('repeatHelp')}</p>
              </details>
            </fieldset>
          )}

          <fieldset>
            <legend className="text-base font-semibold">
              <span className="mr-2 text-accent">{isPattern && repeat ? 4 : 3}.</span>
              {t('steps.border')}
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setRubberBorder(false)} aria-pressed={!rubberBorder} className={choice(!rubberBorder)}>
                {t('borderNo')}
              </button>
              <button type="button" onClick={() => setRubberBorder(true)} aria-pressed={rubberBorder} className={choice(rubberBorder)}>
                {t('borderYes')}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('borderHint')}</p>
          </fieldset>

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
