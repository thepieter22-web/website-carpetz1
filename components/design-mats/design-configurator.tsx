'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/navigation'
import { cn } from '@/lib/utils'
import { saveOrderAsset } from '@/lib/order-assets'
import { MobileOrderBar } from '@/components/mat-configurator/mobile-order-bar'
import { getPriceSummary } from '@/components/mat-configurator/price-calculator'
import { MatArViewer } from '@/components/mat-configurator/mat-ar-viewer'
import { PRICING, type Backing, type Placement } from '@/lib/mat-config'
import { usePriceFormatter } from '@/lib/format'
import { MeasureDialog } from './measure-dialog'
import { DESIGN_MAT_CROPS, DESIGN_MAT_PRINT_TILES, DESIGN_MAT_REPEATS, PATTERN_REPEAT_VERTICAL, designFlatPreview } from '@/lib/design-mat-crops'
import { drawRubberBorder } from '@/lib/rubber-border'
import {
  DESIGN_MAT_LIMITS,
  DESIGN_MAT_SIZES,
  PATTERN_PHOTO_WIDTH_CM,
  designMatConfig,
  type DesignMat,
} from '@/lib/design-mats'

/** Breedte van de rubberen rand (20 mm, zoals bij de logomat). */
const BORDER_CM = 2
/**
 * Schaal van de voorvertoning: 60 × 90 cm (rechtop) vult het kader net, zodat de kleinere maten groot genoeg
 * in beeld komen. Grotere maten (80 × 120, eigen maat) worden verkleind tot ze passen (zie `fit`).
 */
const REF_W = 60
const REF_H = 90
/** Hoogte van de prijsbalk bovenaan het voorvertoningskader. */
const PRICE_BAR_PX = 48
/** Patroonmatten: hoeveel kleiner/groter dan standaard de klant de herhaling mag maken. */
const REPEAT_SCALE = { min: 0.4, max: 2.5 } as const
const REPEAT_CM = { min: 2, max: 80 } as const
const half = (n: number) => Math.round(n * 2) / 2
/** Minimale tekenresolutie (lange zijde), voor de bestelling en de 3D-weergave. */
const MIN_LONG_SIDE_PX = 900

/**
 * Tapijttextuur over het vlakke ontwerp: fijne vezelruis (± 1 mm) en grotere, zachte vlekken in de pool.
 * Eén keer gemaakt (vaste "random"), zodat de voorvertoning bij elke aanpassing identiek blijft.
 */
const PILE_FINE_CM = 0.1
const PILE_CLOUD_CM = 1.6
let pileTextures: { fine: HTMLCanvasElement; cloud: HTMLCanvasElement } | null = null
function getPileTextures() {
  if (pileTextures) return pileTextures
  let seed = 1234567
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const noise = (size: number, spread: number) => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const g = c.getContext('2d')
    if (g) {
      const img = g.createImageData(size, size)
      for (let i = 0; i < size * size; i++) {
        const v = 128 + (rnd() - 0.5) * spread
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
        img.data[i * 4 + 3] = 255
      }
      g.putImageData(img, 0, 0)
    }
    return c
  }
  pileTextures = { fine: noise(256, 150), cloud: noise(48, 90) }
  return pileTextures
}

/** Tapijtlook over een vlak ontwerp: vezels en zachte vlekken in de pool (enkel in de voorvertoning, niet in het drukbestand). */
function applyPile(ctx: CanvasRenderingContext2D, W: number, H: number, res: number) {
  const { fine, cloud } = getPileTextures()
  ctx.save()
  ctx.globalCompositeOperation = 'soft-light'
  for (const [tex, cm, alpha] of [
    [cloud, PILE_CLOUD_CM, 0.35],
    [fine, PILE_FINE_CM, 0.55],
  ] as const) {
    const p = ctx.createPattern(tex, 'repeat')
    if (!p) continue
    p.setTransform(new DOMMatrix().scale(res * cm))
    ctx.globalAlpha = alpha
    ctx.fillStyle = p
    ctx.fillRect(0, 0, W, H)
  }
  ctx.restore()
}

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
  const tPrice = useTranslations('PriceCalculator')
  const router = useRouter()
  const [colorIndex, setColorIndex] = useState(0)
  // Linkerkader: de live voorvertoning ('live') of een productfoto (index).
  const [view, setView] = useState<'live' | number>('live')
  const [sizeIndex, setSizeIndex] = useState<number | 'custom'>(0)
  const [custom, setCustom] = useState({ width: '100', depth: '60' })
  const [rubberBorder, setRubberBorder] = useState(false)
  const [placement, setPlacement] = useState<Placement>('floor')
  const [backing, setBacking] = useState<Backing>('vinyl')
  // Patroonmatten: breedte van 1 herhaling in cm, als tekst ('' = standaardgrootte van het design).
  const [repeatInput, setRepeatInput] = useState('')
  // Stappen die de klant zelf gekozen heeft (ook een klik op de al geselecteerde keuze telt).
  // Pas als alle stappen gekozen zijn, toont het kader de totaalprijs i.p.v. de vanaf-prijs.
  const [chosen, setChosen] = useState({ color: false, size: false, border: false, placement: false, backing: false })
  const choose = (step: keyof typeof chosen) => setChosen((c) => (c[step] ? c : { ...c, [step]: true }))
  const formatPrice = usePriceFormatter()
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

  const config = useMemo(
    () => designMatConfig(size.width, size.depth, rubberBorder, placement, backing),
    [size.width, size.depth, rubberBorder, placement, backing],
  )
  // Vanaf- en totaalprijs = de mat zoals ze nu gekozen is, incl. btw en verzending (zelfde bedrag als het prijsoverzicht).
  const { finalTotal } = getPriceSummary(config)
  const complete = Object.values(chosen).every(Boolean) && (sizeIndex !== 'custom' || customValid)
  const tpeSurcharge = Math.round(PRICING.backing.tpe * (1 + PRICING.vat) * 100) / 100

  // Productfoto inladen voor de voorvertoning; enkel opnieuw bij een andere kleur.
  const crop = DESIGN_MAT_CROPS[`${design.slug}-${color.id}`]
  const repeat = isPattern ? DESIGN_MAT_REPEATS[`${design.slug}-${color.id}`] : undefined
  // Patroonmatten: de voorvertoning gebruikt het vlakke, naadloze ontwerpbestand (identiek aan het drukbestand);
  // een productfoto is nooit perfect regelmatig en gaf zichtbare naden tussen de herhalingen.
  const printTile = isPattern ? DESIGN_MAT_PRINT_TILES[`${design.slug}-${color.id}`] : undefined
  // Design deurmat met ontwerpbestand: ook de voorvertoning uit het ontwerp (= wat er gedrukt wordt).
  const flatPreview = !isPattern ? designFlatPreview(`${design.slug}-${color.id}`) : null
  const sourceSrc = printTile ? `/images/design-deurmatten/druk/patroon-${design.slug}-${color.id}.png` : (flatPreview ?? color.image)

  // Herhaling (zoals in de Carpetz druktool): standaard de grootte van het motief op de productfoto,
  // aan te passen binnen redelijke grenzen. Bij een andere kleur blijft de gekozen grootte behouden.
  const repeatAxis = PATTERN_REPEAT_VERTICAL.has(design.slug) ? 'y' : 'x'
  // Standaard: het ontwerpbestand zoals getekend (mat van PATTERN_PHOTO_WIDTH_CM breed); zonder ontwerpbestand de productfoto.
  const repeatDefault = printTile
    ? half((printTile[2] / printTile[3]) * PATTERN_PHOTO_WIDTH_CM)
    : repeat && crop
      ? half((repeat[4] * PATTERN_PHOTO_WIDTH_CM) / crop[2])
      : 0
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
    img.onload = () => active && setLoaded({ src: sourceSrc, img })
    img.src = sourceSrc
    return () => {
      active = false
    }
  }, [sourceSrc])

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
  const fitH = Math.max(80, box.height - 52 - PRICE_BAR_PX) // idem, met het maatlabel onderaan en de prijs bovenaan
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
    const print = loaded?.src === sourceSrc ? loaded.img : null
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
    if (printTile) {
      // Patroon uit het ontwerpbestand: 1 motief = repeatCm cm, vanuit het midden van de mat (zoals het drukbestand).
      const [, , motif, mw, mh] = printTile
      const k = (res * repeatCm) / motif
      const pattern = ctx.createPattern(print, 'repeat')
      if (pattern) {
        pattern.setTransform(new DOMMatrix().translate(W / 2 - (mw / 2) * k, H / 2 - (mh / 2) * k).scale(k))
        ctx.fillStyle = pattern
        ctx.fillRect(0, 0, W, H)
      }
      applyPile(ctx, W, H, res)
    } else if (flatPreview) {
      // Ontwerpbestand vult de mat zonder te vervormen, gecentreerd (zoals het drukbestand).
      const s = Math.max(W / print.naturalWidth, H / print.naturalHeight)
      const cw = W / s
      const ch = H / s
      ctx.drawImage(print, (print.naturalWidth - cw) / 2, (print.naturalHeight - ch) / 2, cw, ch, 0, 0, W, H)
      applyPile(ctx, W, H, res)
    } else if (repeat) {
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
  }, [loaded, sourceSrc, printTile, flatPreview, crop, repeat, repeatCm, boxWidth, cssW, previewW, previewH, rubberBorder])

  // Terug vanuit de winkelwagen ("Wijzig je ontwerp"): alle keuzes uit de link herstellen.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (q.get('wijzig') !== '1') return
    const ci = design.colors.findIndex((c) => c.id === q.get('kleur'))
    if (ci >= 0) setColorIndex(ci)
    const w = Number(q.get('b'))
    const d = Number(q.get('d'))
    if (inRange(w) && inRange(d)) {
      const si = DESIGN_MAT_SIZES.findIndex((s) => s.width === w && s.depth === d)
      if (si >= 0) setSizeIndex(si)
      else {
        setCustom({ width: String(w), depth: String(d) })
        setSizeIndex('custom')
      }
    }
    const frame = q.get('plaatsing') === 'frame'
    setPlacement(frame ? 'frame' : 'floor')
    setRubberBorder(!frame && q.get('rand') === '1')
    setBacking(q.get('onderzijde') === 'tpe' ? 'tpe' : 'vinyl')
    if (q.get('herhaling')) setRepeatInput(q.get('herhaling') ?? '')
    setChosen({ color: true, size: true, border: true, placement: true, backing: true })
    // Enkel bij het openen van de pagina.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleOrder = useCallback(() => {
    const canvas = canvasRef.current
    if (canvas) saveOrderAsset('matPreview', canvas.toDataURL('image/png'))
    saveOrderAsset('matLogo', '')
    saveOrderAsset('matConfig', '')
    // Wat de winkelwagen toont (naam, kleur, patroon) en waarmee "Wijzig je ontwerp" alles terugzet.
    saveOrderAsset(
      'matSummary',
      JSON.stringify({ kind: 'design', slug: design.slug, name: design.name, color: colorLabel, colorId: color.id, repeat: isPattern ? repeatCm : null }),
    )
    // Patroonmat: design en herhaling gaan mee, zodat de bestelmail (intern) naar het drukbestand linkt.
    const printKey = `${design.slug}-${color.id}`
    saveOrderAsset(
      'matPrint',
      isPattern
        ? DESIGN_MAT_PRINT_TILES[printKey]
          ? JSON.stringify({ design: printKey, repeat: repeatCm })
          : ''
        : JSON.stringify({ design: printKey }),
    )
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
      backing: config.backing ?? 'vinyl',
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
          {/* Prijs bovenaan het kader: vanaf-prijs tot alle stappen gekozen zijn, daarna de totaalprijs. */}
          <div
            className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-background/85 px-3 backdrop-blur-sm sm:px-4"
            style={{ height: PRICE_BAR_PX }}
            aria-live="polite"
          >
            {complete ? (
              <>
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-semibold">{t('price.total')}</span>
                  <span className="block truncate text-[11px] text-muted-foreground sm:text-xs">{t('price.totalNote')}</span>
                </span>
                <span className="shrink-0 text-lg font-bold text-primary sm:text-xl">{formatPrice(finalTotal)}</span>
              </>
            ) : (
              <>
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-semibold">{t('price.from', { price: formatPrice(finalTotal) })}</span>
                  <span className="block truncate text-[11px] text-muted-foreground sm:text-xs">{t('price.fromNote')}</span>
                </span>
              </>
            )}
          </div>
          <div className="absolute inset-0 flex items-center justify-center gap-2 p-3" style={{ paddingTop: PRICE_BAR_PX }} aria-hidden={view !== 'live'}>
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
        {/* Op groot scherm onder de voorvertoning; op smartphone/tablet zit 3D/AR in de bestelbalk en het prijsoverzicht. */}
        <div className="mt-4 hidden space-y-3 lg:block">
          <MatArViewer config={config} />
          <Button className="min-h-11 w-full bg-[#C69C4D] text-base text-white hover:bg-[#B88D3C]" onClick={handleOrder}>
            {tPrice('order')}
            <ArrowRight className="ml-2 size-4" />
          </Button>
        </div>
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
                    choose('color')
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
                <button key={i} type="button" onClick={() => {
                    choose('size')
                    setSizeIndex(i)
                  }} aria-pressed={sizeIndex === i} className={choice(sizeIndex === i)}>
                  {t('standardSize', { depth: s.depth, width: s.width })}
                </button>
              ))}
              <button type="button" onClick={() => {
                  choose('size')
                  setSizeIndex('custom')
                }} aria-pressed={sizeIndex === 'custom'} className={choice(sizeIndex === 'custom')}>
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
              <label htmlFor="repeat-cm" className="mt-3 flex items-baseline justify-between gap-3 text-sm font-medium">
                {t('repeatLabel', { axis: repeatAxis })}
                <span className="tabular-nums text-muted-foreground">{t('repeatValue', { value: repeatCm })}</span>
              </label>
              <input
                id="repeat-cm"
                type="range"
                min={repeatMin}
                max={repeatMax}
                step={0.5}
                value={repeatCm}
                onChange={(e) => setRepeatInput(e.target.value)}
                aria-valuetext={t('repeatValue', { value: repeatCm })}
                className="h-12 w-full cursor-pointer accent-accent"
              />
            </fieldset>
          )}

          <fieldset>
            <legend className="text-base font-semibold">
              <span className="mr-2 text-accent">{isPattern && repeat ? 4 : 3}.</span>
              {t('steps.border')}
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => {
                  choose('border')
                  setRubberBorder(false)
                }} aria-pressed={!rubberBorder} className={choice(!rubberBorder)}>
                {t('borderNo')}
              </button>
              <button
                type="button"
                onClick={() => {
                  choose('border')
                  setRubberBorder(true)
                }}
                disabled={placement === 'frame'}
                aria-pressed={rubberBorder}
                className={cn(choice(rubberBorder), 'disabled:cursor-not-allowed disabled:opacity-50')}
              >
                {t('borderYes')}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{placement === 'frame' ? t('finish.recessNoBorder') : t('borderHint')}</p>
          </fieldset>

          <fieldset>
            <legend className="text-base font-semibold">
              <span className="mr-2 text-accent">{isPattern && repeat ? 5 : 4}.</span>
              {t('steps.placement')}
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  choose('placement')
                  setPlacement('floor')
                }}
                aria-pressed={placement === 'floor'}
                className={choice(placement === 'floor')}
              >
                {t('finish.floor')}
              </button>
              <button
                type="button"
                onClick={() => {
                  choose('placement')
                  setPlacement('frame')
                  // Ingebouwd: de klant snijdt de mat bij, dus zonder rubberen rand.
                  setRubberBorder(false)
                }}
                aria-pressed={placement === 'frame'}
                className={choice(placement === 'frame')}
              >
                {t('finish.recess')}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{placement === 'frame' ? t('finish.recessHint') : t('finish.floorHint')}</p>
          </fieldset>

          <fieldset>
            <legend className="text-base font-semibold">
              <span className="mr-2 text-accent">{isPattern && repeat ? 6 : 5}.</span>
              {t('steps.backing')}
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  choose('backing')
                  setBacking('vinyl')
                }}
                aria-pressed={backing === 'vinyl'}
                className={choice(backing === 'vinyl')}
              >
                {t('finish.vinyl')}
              </button>
              <button
                type="button"
                onClick={() => {
                  choose('backing')
                  setBacking('tpe')
                }}
                aria-pressed={backing === 'tpe'}
                className={choice(backing === 'tpe')}
              >
                {t('finish.tpe')} <span className="font-normal text-muted-foreground">+&nbsp;{formatPrice(tpeSurcharge)}</span>
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{backing === 'tpe' ? t('finish.tpeHint') : t('finish.vinylHint')}</p>
          </fieldset>

          {/* Smartphone/tablet: 3D/AR en bestellen na de laatste stap (het prijsoverzicht staat in de winkelwagen).
              Zodra dit blok in beeld komt, verdwijnt de vaste bestelbalk onderaan. */}
          <div id="order-summary" className="space-y-3 lg:hidden">
            <MatArViewer config={config} />
            <Button className="min-h-11 w-full bg-[#C69C4D] text-base text-white hover:bg-[#B88D3C]" onClick={handleOrder}>
              {tPrice('order')}
              <ArrowRight className="ml-2 size-4" />
            </Button>
          </div>

        </div>
      </div>

      <MobileOrderBar config={config} onOrder={handleOrder} summaryId="order-summary" />
    </div>
  )
}

