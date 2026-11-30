'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Check, ImagePlus, Trash2 } from 'lucide-react'
import { usePriceFormatter } from '@/lib/format'
import { cn } from '@/lib/utils'
import { RUNNER_PRICE_PER_M2 } from '@/lib/event-pricing'
import { buildMatGlb } from '@/lib/mat-glb'
import { canvasFont, getMatFont } from '@/lib/mat-fonts'
import { averageHex, drawRunnerTexture, hexToLinear, prepareLogo, type RunnerPlacement } from '@/lib/runner-texture'
import { ResultCard, choiceClass, contactHref, inputClass } from '@/components/price-tool-parts'
import { RunnerViewer, loadModelViewer, type ViewerCapture } from './runner-viewer'
import { SceneRender } from '@/components/scene-render'
import { blobToDataUrl, designForQuote, flattenToJpeg, saveQuoteAttachments, type QuoteAttachment } from '@/lib/quote-attachments'

/**
 * Event loper ontwerpen in de prijscalculator: maat, doorlopend motief of logo, kleur, tekst en plaatsing,
 * met een live 3D-voorvertoning (en AR op smartphone) en de richtprijs per m².
 */

export const RUNNER_COLORS = [
  { id: 'red', hex: '#B3131B' },
  { id: 'bordeaux', hex: '#6E1423' },
  { id: 'black', hex: '#151515' },
  { id: 'anthracite', hex: '#3A3D40' },
  { id: 'grey', hex: '#9A9A96' },
  { id: 'navy', hex: '#1C2B4A' },
  { id: 'green', hex: '#1F4D3A' },
  { id: 'ivory', hex: '#EFE8D8' },
  { id: 'white', hex: '#F7F7F5' },
] as const

const TEXT_COLORS = [
  { id: 'gold', hex: '#C69C4D' },
  { id: 'white', hex: '#FFFFFF' },
  { id: 'black', hex: '#111111' },
  { id: 'silver', hex: '#BFC3C7' },
] as const

/** Een kleine selectie uit de logomat-lettertypes (lib/mat-fonts.ts). */
const RUNNER_FONTS = ['cinzel', 'playfair', 'great-vibes', 'dancing-script', 'montserrat', 'bebas-neue', 'oswald', 'lora']

const PLACEMENTS: RunnerPlacement[] = ['start', 'center', 'ends', 'repeat']

const MAX_LENGTH = 50
const MAX_WIDTH = 5
// Iets dikker dan in werkelijkheid (± 6 mm), zodat de loper in 3D als tapijt leest.
const RUNNER_THICKNESS_M = 0.011
export const MAX_LOGO_BYTES = 10 * 1024 * 1024

/**
 * Poolstructuur van echt tapijt (gemaakt uit een detailfoto): reliëf en schaduw tussen de lussen.
 * Eén tegel is ongeveer 20 cm breed op ware grootte. Eén keer ophalen en bewaren.
 */
export const PILE_TILE_M = 0.2
let pileTextures: Promise<{ normalJpg: Uint8Array; occlusionJpg: Uint8Array } | null> | null = null
export function loadPile() {
  const get = (url: string) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => new Uint8Array(b))
  pileTextures ??= Promise.all([get('/textures/carpet-pile-normal.jpg'), get('/textures/carpet-pile-ao.jpg')])
    .then(([normalJpg, occlusionJpg]) => ({ normalJpg, occlusionJpg }))
    .catch(() => null)
  return pileTextures
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const valid = (n: number) => Number.isFinite(n) && n > 0

export function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 border-t border-border pt-6 first:border-t-0 first:pt-0">
      <legend className="float-left flex w-full items-center gap-3 text-base font-semibold">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
          {n}
        </span>
        {title}
      </legend>
      <div className="clear-both pt-4">{children}</div>
    </fieldset>
  )
}

export function Swatch({ hex, label, active, onClick }: { hex: string; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn(
        'relative inline-flex size-11 items-center justify-center rounded-full border transition-transform pointer-coarse:size-12',
        active ? 'scale-110 border-accent ring-2 ring-accent ring-offset-2 ring-offset-card' : 'border-border hover:scale-105',
      )}
      style={{ backgroundColor: hex }}
    >
      {active && <Check className="size-4 text-white mix-blend-difference" />}
    </button>
  )
}

export function RunnerDesigner() {
  const t = useTranslations('PriceTool.runner')
  const d = useTranslations('PriceTool.runner.design')
  const v = useTranslations('PriceTool.runner.viewer')
  const r = useTranslations('PriceTool.runner.render')
  const locale = useLocale()
  const price = usePriceFormatter()

  const [length, setLength] = useState(5)
  const [width, setWidth] = useState(1)
  const [background, setBackground] = useState<string>(RUNNER_COLORS[0].hex)
  const [textColor, setTextColor] = useState<string>(TEXT_COLORS[0].hex)
  const [text, setText] = useState('')
  const [fontId, setFontId] = useState(RUNNER_FONTS[0])
  const [placement, setPlacement] = useState<RunnerPlacement>('start')
  const [size, setSize] = useState(70)
  // Tussenruimte tussen herhaalde logo's (rand tot rand), in cm.
  const [spacingCm, setSpacingCm] = useState(100)
  const [motifCount, setMotifCount] = useState(0)
  // Geüploade afbeelding: standaard doorlopend motief over de hele loper, of één keer als logo.
  const [useAs, setUseAs] = useState<'pattern' | 'logo'>('pattern')
  const [patternCm, setPatternCm] = useState(25)
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null)
  const [logoName, setLogoName] = useState('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoError, setLogoError] = useState(false)
  const [removeWhite, setRemoveWhite] = useState(false)
  const [grain, setGrain] = useState<HTMLImageElement | null>(null)
  const [model, setModel] = useState<{ url: string; keepCamera: boolean } | null>(null)

  const textureRef = useRef<HTMLCanvasElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const lastDims = useRef('')
  const captureRef = useRef<ViewerCapture | null>(null)
  // Laatste render (enkel meesturen als het ontwerp sindsdien niet veranderde).
  const lastRender = useRef<{ blob: Blob; shape: string } | null>(null)

  const area = valid(length) && valid(width) ? length * width : 0
  const total = area * RUNNER_PRICE_PER_M2
  // Voor de 3D-weergave: laatste geldige maat, binnen redelijke grenzen.
  const lengthM = valid(length) ? clamp(length, 0.5, MAX_LENGTH) : 5
  const widthM = valid(width) ? clamp(width, 0.5, MAX_WIDTH) : 1
  const maxPatternCm = Math.round(widthM * 100)
  const tileCm = Math.min(patternCm, maxPatternCm)

  // Kleur van de zijkant: gemiddelde kleur van het motief, anders de achtergrondkleur.
  const edgeHex = (pattern: HTMLCanvasElement | null) => (pattern ? averageHex(pattern) : background)

  // Afbeelding één keer omzetten (en eventueel wit weghalen), niet bij elke tekening.
  const logo = useMemo(() => (logoImg ? prepareLogo(logoImg, removeWhite) : null), [logoImg, removeWhite])

  // 3D-bibliotheek alvast laden zodra de ontwerper op het scherm staat.
  useEffect(() => {
    void loadModelViewer()
    void loadPile()
    const img = new Image()
    img.onload = () => setGrain(img)
    img.src = '/textures/carpet-pile-grain.jpg'
  }, [])

  // Ontwerp tekenen; het 3D-model wordt kort daarna (gebundeld) opnieuw opgebouwd.
  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const design = {
      lengthM,
      widthM,
      background,
      logo: useAs === 'logo' ? logo : null,
      pattern: useAs === 'pattern' ? logo : null,
      patternWidthM: tileCm / 100,
      text,
      textColor,
      fontId,
      placement,
      size: size / 100,
      spacingM: spacingCm / 100,
      grain: grain ? { image: grain, tileM: PILE_TILE_M } : null,
    }

    const run = async () => {
      // Lettertype eerst laden, anders tekent het canvas in een standaardletter.
      if (text.trim()) await document.fonts.load(canvasFont(fontId, true, 48)).catch(() => undefined)
      if (cancelled) return
      textureRef.current ??= document.createElement('canvas')
      const texture = textureRef.current
      setMotifCount(drawRunnerTexture(texture, design))

      timer = setTimeout(async () => {
        const [blob, pile] = await Promise.all([
          new Promise<Blob | null>((resolve) => texture.toBlob(resolve, 'image/png')),
          loadPile(),
        ])
        if (!blob || cancelled) return
        const glb = buildMatGlb({
          widthM,
          depthM: lengthM,
          thicknessM: RUNNER_THICKNESS_M,
          texturePng: new Uint8Array(await blob.arrayBuffer()),
          // Zijkant iets donkerder dan de bovenkant: leest als de snijkant van de pool.
          edgeColor: hexToLinear(edgeHex(design.pattern)).map((c) => c * 0.6) as [number, number, number],
          pile: pile ? { ...pile, tileM: PILE_TILE_M } : undefined,
          sheen: true,
        })
        if (cancelled) return
        const dims = `${lengthM}x${widthM}`
        const keepCamera = lastDims.current === dims
        lastDims.current = dims
        setModel({ url: URL.createObjectURL(glb), keepCamera })
      }, 300)
    }
    void run()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [lengthM, widthM, background, logo, useAs, tileCm, text, textColor, fontId, placement, size, spacingCm, grain])

  // Oude blob-URL opruimen.
  useEffect(() => {
    const url = model?.url
    return () => {
      if (url) setTimeout(() => URL.revokeObjectURL(url), 5000)
    }
  }, [model?.url])

  const onLogo = (file: File | undefined) => {
    if (!file) return
    setLogoError(false)
    if (!file.type.startsWith('image/') || file.size > MAX_LOGO_BYTES) {
      setLogoError(true)
      return
    }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setLogoImg(img)
      setLogoName(file.name)
      setLogoFile(file)
      setRemoveWhite(false)
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      setLogoError(true)
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  const removeLogo = () => {
    setLogoImg(null)
    setLogoName('')
    setLogoFile(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 })
  const colorLabel = (() => {
    const preset = RUNNER_COLORS.find((c) => c.hex === background)
    return preset ? d(`colors.${preset.id}`) : `${d('customColor')} ${background}`
  })()

  const textColorLabel = (() => {
    const preset = TEXT_COLORS.find((c) => c.hex === textColor)
    return preset ? d(`textColors.${preset.id}`) : `${d('customColor')} ${textColor}`
  })()

  // Alles wat het ontwerp bepaalt; een render van een ander ontwerp sturen we niet mee.
  const renderShape = [lengthM, widthM, background, logoName, useAs, tileCm, text, textColor, fontId, placement, size, spacingCm, removeWhite].join('|')

  // Plaatsing en grootte gelden enkel voor een logo (niet als motief) of tekst.
  const showPlacement = (logo && useAs === 'logo') || text.trim() !== ''

  const logoMode = !!logo && useAs === 'logo'

  const placementControls = (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PLACEMENTS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={placement === p}
            onClick={() => setPlacement(p)}
            className={cn(choiceClass(placement === p), 'text-left')}
          >
            {d(`placement.${p}`)}
          </button>
        ))}
      </div>
      {placement === 'repeat' && (
        <label className="mt-5 block text-sm">
          <span className="mb-2 flex justify-between gap-3 font-medium">
            {d('spacingLabel')}
            <span className="shrink-0 text-muted-foreground">{spacingCm} cm</span>
          </span>
          <input
            type="range"
            min={10}
            max={300}
            step={10}
            value={spacingCm}
            onChange={(e) => setSpacingCm(Number(e.target.value))}
            className="h-12 w-full accent-accent"
          />
          <span className="block text-xs leading-relaxed text-muted-foreground">
            {d('spacingHint', { count: motifCount })}
          </span>
        </label>
      )}
      <label className="mt-5 block text-sm">
        <span className="mb-2 flex justify-between font-medium">
          {d('sizeLabel')}
          <span className="text-muted-foreground">{size} %</span>
        </span>
        <input
          type="range"
          min={30}
          max={95}
          step={5}
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
          className="h-12 w-full accent-accent"
        />
      </label>
    </>
  )

  // Beelden voor de offerteaanvraag: het eigen ontwerp en het 3D-voorbeeld zoals de klant het nu ziet.
  const prepareAttachments = async () => {
    const list: QuoteAttachment[] = []
    if (logoFile && logoImg) {
      const design = await designForQuote(logoFile, logoImg)
      if (design) list.push(design)
    }
    const shot = await captureRef.current?.()
    const preview = shot ? await flattenToJpeg(shot, '#F4EFE6') : null
    if (preview) {
      list.push({ kind: 'preview', filename: `${v('previewFile')}.jpg`, contentType: 'image/jpeg', dataUrl: await blobToDataUrl(preview) })
    }
    const render = lastRender.current
    if (render && render.shape === renderShape) {
      list.push({ kind: 'render', filename: `${r('fileSlug')}-render.jpg`, contentType: 'image/jpeg', dataUrl: await blobToDataUrl(render.blob) })
    }
    saveQuoteAttachments(list)
  }

  // Korte samenvatting van het ontwerp voor het offerteformulier (in de taal van de bezoeker).
  const summary = [
    d('summaryColor', { color: colorLabel.toLowerCase() }),
    logo ? (useAs === 'pattern' ? d('summaryPattern', { size: tileCm }) : d('summaryLogo')) : null,
    text.trim()
      ? d('summaryTextFull', {
          text: text.trim().replace(/\s*\n\s*/g, ' / '),
          font: getMatFont(fontId).label,
          color: textColorLabel.toLowerCase(),
        })
      : null,
    showPlacement ? d('summarySize', { size }) : null,
    showPlacement ? d('summaryPlacement', { placement: d(`placement.${placement}`).toLowerCase() }) : null,
    showPlacement && placement === 'repeat' ? d('summarySpacing', { count: motifCount, spacing: spacingCm }) : null,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
      {/* 3D-voorvertoning: blijft in beeld tijdens het ontwerpen (ook op smartphone). */}
      <div className="sticky top-[4.5rem] z-10 -mx-4 bg-[color-mix(in_oklch,var(--secondary)_40%,var(--background))] px-4 pb-3 pt-2 sm:mx-0 sm:px-0 lg:top-24 lg:bg-transparent lg:p-0">
        <div className="relative">
          <SceneRender
            namespace="PriceTool.runner.render"
            render={async () => {
              const design = textureRef.current
              if (!design) return null
              const { renderRunnerPhoto } = await import('@/lib/render3d/runner')
              return renderRunnerPhoto({ design, widthM, lengthM, edgeHex: edgeHex(useAs === 'pattern' ? logo : null) })
            }}
            caption={r('caption', { length: num(lengthM), width: num(widthM) })}
            imageAlt={r('imageAlt', { length: num(lengthM), width: num(widthM) })}
            fileName={`carpetz-${r('fileSlug')}-${lengthM}x${widthM}m.jpg`}
            onRendered={(blob) => (lastRender.current = { blob, shape: renderShape })}
          />
          <RunnerViewer
            modelUrl={model?.url ?? null}
            keepCamera={model?.keepCamera ?? false}
            alt={v('alt', { length: num(lengthM), width: num(widthM) })}
            lengthM={lengthM}
            widthM={widthM}
            captureRef={captureRef}
          />
        </div>
      </div>

      <div className="min-w-0 space-y-8">
        <div className="space-y-6 rounded-sm border border-border bg-card p-5 sm:p-6">
          <Step n={1} title={d('sizeTitle')}>
            <div className="grid grid-cols-2 gap-3">
              {([
                ['length', length, setLength, MAX_LENGTH],
                ['width', width, setWidth, MAX_WIDTH],
              ] as const).map(([key, value, set, max]) => (
                <label key={key} className="text-sm">
                  <span className="mb-1 block text-sm font-medium">{t(key)}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={max}
                    step={0.5}
                    value={Number.isNaN(value) ? '' : value}
                    onChange={(e) => set(e.target.value === '' ? NaN : Number(e.target.value))}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t('hint')}</p>
            <p className="mt-3 flex items-baseline justify-between gap-3 lg:hidden">
              <span className="text-sm font-semibold">{t('total')}</span>
              <span className="text-xl font-bold text-accent">{price(total)}</span>
            </p>
          </Step>

          <Step n={2} title={d('logoTitle')}>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="sr-only"
              id="runner-logo"
              onChange={(e) => onLogo(e.target.files?.[0])}
            />
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="runner-logo"
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-sm border border-accent bg-accent/10 px-4 text-sm font-semibold transition-colors hover:bg-accent/20"
              >
                <ImagePlus className="size-4" />
                {logo ? d('logoChange') : d('logoUpload')}
              </label>
              {logo && (
                <>
                  <span className="min-w-0 max-w-full truncate text-sm text-muted-foreground">{logoName}</span>
                  <button
                    type="button"
                    onClick={removeLogo}
                    className="inline-flex min-h-12 items-center gap-1.5 px-2 text-sm text-muted-foreground hover:text-foreground"
                  >
                    <Trash2 className="size-4" />
                    {d('logoRemove')}
                  </button>
                </>
              )}
            </div>
            {logo && (
              <div className="mt-4">
                <p className="mb-2 text-sm font-medium">{d('useAsLabel')}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(['pattern', 'logo'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={useAs === mode}
                      onClick={() => {
                        setUseAs(mode)
                        // "Eén of meerdere keren": standaard herhaald, de klant kan nog een andere plaatsing kiezen.
                        if (mode === 'logo') setPlacement('repeat')
                      }}
                      className={cn(choiceClass(useAs === mode), 'text-left')}
                    >
                      {d(`useAs.${mode}`)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {logoMode && <div className="mt-5">{placementControls}</div>}
            {logo && useAs === 'pattern' && (
              <label className="mt-5 block text-sm">
                <span className="mb-2 flex justify-between font-medium">
                  {d('patternSizeLabel')}
                  <span className="text-muted-foreground">{tileCm} cm</span>
                </span>
                <input
                  type="range"
                  min={5}
                  max={maxPatternCm}
                  step={5}
                  value={tileCm}
                  onChange={(e) => setPatternCm(Number(e.target.value))}
                  className="h-12 w-full accent-accent"
                />
              </label>
            )}
            {logo && (
              <label className="mt-2 flex min-h-12 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={removeWhite}
                  onChange={(e) => setRemoveWhite(e.target.checked)}
                  className="size-5 accent-accent"
                />
                {d('removeWhite')}
              </label>
            )}
            <p className={cn('mt-3 text-xs leading-relaxed', logoError ? 'text-destructive' : 'text-muted-foreground')} role={logoError ? 'alert' : undefined}>
              {logoError ? d('logoError') : d('logoHint')}
            </p>
          </Step>

          <Step n={3} title={d('colorTitle')}>
            <div className="flex flex-wrap items-center gap-3">
              {RUNNER_COLORS.map((c) => (
                <Swatch key={c.id} hex={c.hex} label={d(`colors.${c.id}`)} active={background === c.hex} onClick={() => setBackground(c.hex)} />
              ))}
              <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-sm border border-border px-3 text-sm hover:border-accent/50">
                <input
                  type="color"
                  value={background}
                  onChange={(e) => setBackground(e.target.value.toUpperCase())}
                  className="size-7 cursor-pointer rounded-sm border-0 bg-transparent p-0"
                />
                {d('customColor')}
              </label>
            </div>
          </Step>

          <Step n={4} title={d('textTitle')}>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">{d('textLabel')}</span>
              <textarea
                rows={2}
                maxLength={80}
                value={text}
                onChange={(e) => setText(e.target.value.split('\n').slice(0, 3).join('\n'))}
                placeholder={d('textPlaceholder')}
                className={cn(inputClass, 'py-3')}
              />
            </label>
            <p className="mt-1 text-xs text-muted-foreground">{d('textHint')}</p>

            <p className="mb-2 mt-5 text-sm font-medium">{d('fontLabel')}</p>
            <div className="grid grid-cols-2 gap-2">
              {RUNNER_FONTS.map((id) => {
                const font = getMatFont(id)
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={fontId === id}
                    onClick={() => setFontId(id)}
                    className={cn(choiceClass(fontId === id), 'truncate px-3 text-base')}
                    style={{ fontFamily: font.family }}
                  >
                    {font.label}
                  </button>
                )
              })}
            </div>

            <p className="mb-2 mt-5 text-sm font-medium">{d('textColorLabel')}</p>
            <div className="flex flex-wrap items-center gap-3">
              {TEXT_COLORS.map((c) => (
                <Swatch key={c.id} hex={c.hex} label={d(`textColors.${c.id}`)} active={textColor === c.hex} onClick={() => setTextColor(c.hex)} />
              ))}
              <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-sm border border-border px-3 text-sm hover:border-accent/50">
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value.toUpperCase())}
                  className="size-7 cursor-pointer rounded-sm border-0 bg-transparent p-0"
                />
                {d('customColor')}
              </label>
            </div>
          </Step>

          {/* Enkel tekst (geen logo): plaatsing als aparte stap. Met logo staat ze bij stap 2. */}
          {showPlacement && !logoMode && <Step n={5} title={d('placementTitle')}>{placementControls}</Step>}
        </div>

        <ResultCard
          rows={[
            { label: t('dimensions'), value: `${num(length || 0)} m × ${num(width || 0)} m` },
            { label: t('area'), value: `${num(area)} m²` },
            { label: t('perM2'), value: price(RUNNER_PRICE_PER_M2) },
          ]}
          totalLabel={t('total')}
          total={price(total)}
          note={`${t('note')} ${v('disclaimer')}`}
          onQuote={prepareAttachments}
          quoteHref={contactHref({
            product: 'loper',
            lengte: length || 0,
            breedte: width || 0,
            prijsindicatie: total.toFixed(2),
            ontwerp: summary,
            ...(logo ? { logo: 1 } : {}),
          })}
        />
      </div>
    </div>
  )
}
