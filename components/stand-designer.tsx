'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ImagePlus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buildMatGlb } from '@/lib/mat-glb'
import { averageHex, hexToLinear, prepareLogo } from '@/lib/runner-texture'
import { LANE_WIDTH_M, bestOrientation, drawStandFloor, planLanes, type LaneOrientation, type LanePlan } from '@/lib/stand-floor'
import { ResultCard, choiceClass, contactHref, inputClass } from '@/components/price-tool-parts'
import { MAX_LOGO_BYTES, PILE_TILE_M, RUNNER_COLORS, Step, Swatch, clamp, loadPile, valid } from '@/components/runner-designer'
import { RunnerViewer, loadModelViewer, type ViewerCapture } from '@/components/runner-designer/runner-viewer'
import { blobToDataUrl, designForQuote, flattenToJpeg, saveQuoteAttachments, type QuoteAttachment } from '@/lib/quote-attachments'
import { standWalls, type StandType } from '@/lib/stand-scene'
import { SceneRender } from '@/components/scene-render'

/**
 * Beurstapijt ontwerpen in de prijscalculator: standmaat, type stand (enkel decor), eigen beeld of motief,
 * de banenberekening op 1,98 m printbreedte en een 3D-voorvertoning met de naden.
 * Prijs blijft op aanvraag (maatwerk per stand).
 */

const STAND_TYPES: StandType[] = ['corner', 'row', 'island']

const MAX_SIDE = 30
const FLOOR_THICKNESS_M = 0.011

export function StandDesigner() {
  const s = useTranslations('PriceTool.stand')
  const d = useTranslations('PriceTool.runner.design')
  const v = useTranslations('PriceTool.runner.viewer')
  const locale = useLocale()

  const [width, setWidth] = useState(5)
  const [depth, setDepth] = useState(3)
  const [type, setType] = useState<StandType>('corner')
  const [background, setBackground] = useState<string>(RUNNER_COLORS[3].hex)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [imgName, setImgName] = useState('')
  const [imgFile, setImgFile] = useState<File | null>(null)
  const [imgError, setImgError] = useState(false)
  const [imageMode, setImageMode] = useState<'cover' | 'pattern'>('cover')
  const [patternCm, setPatternCm] = useState(50)
  const [orientationChoice, setOrientationChoice] = useState<LaneOrientation | null>(null)
  const [showSeams, setShowSeams] = useState(true)
  const [grain, setGrain] = useState<HTMLImageElement | null>(null)
  const [model, setModel] = useState<{ url: string; keepCamera: boolean } | null>(null)

  const textureRef = useRef<HTMLCanvasElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const lastShape = useRef('')
  const captureRef = useRef<ViewerCapture | null>(null)
  // Laatste render via "Maak je render" (hoort bij de huidige stand, anders niet meesturen).
  const lastRender = useRef<{ blob: Blob; shape: string } | null>(null)

  // Voor de berekening en de 3D-weergave: laatste geldige maat, binnen redelijke grenzen.
  const widthM = valid(width) ? clamp(width, 1, MAX_SIDE) : 5
  const depthM = valid(depth) ? clamp(depth, 1, MAX_SIDE) : 3
  const area = widthM * depthM

  const recommended = bestOrientation(widthM, depthM)
  const orientation = orientationChoice ?? recommended
  const plans = useMemo(
    () => ({ depth: planLanes(widthM, depthM, 'depth'), width: planLanes(widthM, depthM, 'width') }),
    [widthM, depthM],
  )
  const plan = plans[orientation]
  const image = useMemo(() => (img ? prepareLogo(img, false, 2400) : null), [img])

  useEffect(() => {
    void loadModelViewer()
    void loadPile()
    const g = new Image()
    g.onload = () => setGrain(g)
    g.src = '/textures/carpet-pile-grain.jpg'
  }, [])

  // Vloer tekenen en kort daarna (gebundeld) het 3D-model opnieuw opbouwen.
  useEffect(() => {
    let cancelled = false
    textureRef.current ??= document.createElement('canvas')
    const texture = textureRef.current
    drawStandFloor(texture, {
      widthM,
      depthM,
      background,
      image,
      imageMode,
      patternWidthM: patternCm / 100,
      lanes: plan,
      showSeams,
      grain: grain ? { image: grain, tileM: PILE_TILE_M } : null,
    })
    const timer = setTimeout(async () => {
      const [blob, pile] = await Promise.all([
        new Promise<Blob | null>((resolve) => texture.toBlob(resolve, 'image/png')),
        loadPile(),
      ])
      if (!blob || cancelled) return
      const glb = buildMatGlb({
        widthM,
        depthM,
        thicknessM: FLOOR_THICKNESS_M,
        texturePng: new Uint8Array(await blob.arrayBuffer()),
        edgeColor: hexToLinear(image ? averageHex(image) : background).map((c) => c * 0.6) as [number, number, number],
        pile: pile ? { ...pile, tileM: PILE_TILE_M } : undefined,
        sheen: true,
        boxes: standWalls(type, widthM, depthM),
      })
      if (cancelled) return
      const shape = `${widthM}x${depthM}-${type}`
      const keepCamera = lastShape.current === shape
      lastShape.current = shape
      setModel({ url: URL.createObjectURL(glb), keepCamera })
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [widthM, depthM, background, image, imageMode, patternCm, plan, showSeams, grain, type])

  // Oude blob-URL opruimen.
  useEffect(() => {
    const url = model?.url
    return () => {
      if (url) setTimeout(() => URL.revokeObjectURL(url), 5000)
    }
  }, [model?.url])

  const onImage = (file: File | undefined) => {
    if (!file) return
    setImgError(false)
    if (!file.type.startsWith('image/') || file.size > MAX_LOGO_BYTES) {
      setImgError(true)
      return
    }
    const url = URL.createObjectURL(file)
    const el = new Image()
    el.onload = () => {
      setImg(el)
      setImgName(file.name)
      setImgFile(file)
      URL.revokeObjectURL(url)
    }
    el.onerror = () => {
      setImgError(true)
      URL.revokeObjectURL(url)
    }
    el.src = url
  }

  const removeImage = () => {
    setImg(null)
    setImgName('')
    setImgFile(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 })
  const laneSummary = (p: LanePlan) =>
    s('laneCount', { count: p.count, length: num(p.laneLengthM) }) +
    (p.split
      ? ` · ${s('splitLanes', { width: num(p.lastWidthM) })}`
      : p.lastWidthM < LANE_WIDTH_M - 0.005
        ? ` · ${s('lastLane', { width: num(p.lastWidthM) })}`
        : ` · ${s('noCut')}`)

  const colorLabel = (() => {
    const preset = RUNNER_COLORS.find((c) => c.hex === background)
    return preset ? d(`colors.${preset.id}`) : `${d('customColor')} ${background}`
  })()

  // Wat de stand bepaalt; een render van een andere maat, type of ontwerp sturen we niet mee.
  const renderShape = [widthM, depthM, type, background, imgName, imageMode, patternCm, orientation].join('|')

  // Beelden voor de offerteaanvraag: eigen ontwerp, 3D-voorbeeld en (indien gemaakt) de render.
  const prepareAttachments = async () => {
    const list: QuoteAttachment[] = []
    if (imgFile && img) {
      const design = await designForQuote(imgFile, img)
      if (design) list.push(design)
    }
    const shot = await captureRef.current?.()
    const preview = shot ? await flattenToJpeg(shot, '#F4EFE6') : null
    if (preview) {
      list.push({ kind: 'preview', filename: `${v('previewFile')}.jpg`, contentType: 'image/jpeg', dataUrl: await blobToDataUrl(preview) })
    }
    const render = lastRender.current
    if (render && render.shape === renderShape) {
      list.push({ kind: 'render', filename: `${s('render.fileSlug')}-render.jpg`, contentType: 'image/jpeg', dataUrl: await blobToDataUrl(render.blob) })
    }
    saveQuoteAttachments(list)
  }

  // Korte samenvatting voor het offerteformulier (in de taal van de bezoeker).
  const summary = [
    s(`types.${type}`).toLowerCase(),
    image ? (imageMode === 'cover' ? s('summaryCover') : s('summaryPattern', { size: patternCm })) : s('summaryColor', { color: colorLabel.toLowerCase() }),
    s('summaryLanes', { count: plan.count, length: num(plan.laneLengthM), direction: s(`orientation.${orientation}`).toLowerCase() }),
  ].join(', ')

  return (
    <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
      {/* 3D-stand + legplan: blijven in beeld tijdens het ontwerpen. */}
      <div className="sticky top-[4.5rem] z-10 -mx-4 bg-[color-mix(in_oklch,var(--secondary)_40%,var(--background))] px-4 pb-3 pt-2 sm:mx-0 sm:px-0 lg:top-24 lg:bg-transparent lg:p-0">
        <div className="relative">
        <SceneRender
          namespace="PriceTool.stand.render"
          render={async () => {
            const design = textureRef.current
            if (!design) return null
            const { renderStandPhoto } = await import('@/lib/render3d/stand')
            return renderStandPhoto({ design, widthM, depthM, type, edgeHex: image ? averageHex(image) : background })
          }}
          caption={s('render.caption', { width: num(widthM), depth: num(depthM), count: plan.count })}
          imageAlt={s('render.imageAlt', { width: num(widthM), depth: num(depthM) })}
          fileName={`carpetz-${s('render.fileSlug')}-${widthM}x${depthM}m.jpg`}
          onRendered={(blob) => (lastRender.current = { blob, shape: renderShape })}
        />
        <RunnerViewer
          modelUrl={model?.url ?? null}
          keepCamera={model?.keepCamera ?? false}
          alt={s('viewerAlt', { width: num(widthM), depth: num(depthM) })}
          lengthM={depthM}
          widthM={widthM}
          camera={{ angles: '30deg 58deg', radiusM: Math.hypot(widthM, depthM) * 1.3 + 3.8, target: '0m 0.7m 0m' }}
          captureRef={captureRef}
        />
        </div>
      </div>

      <div className="min-w-0 space-y-8">
        <div className="space-y-6 rounded-sm border border-border bg-card p-5 sm:p-6">
          <Step n={1} title={s('sizeTitle')}>
            <div className="grid grid-cols-2 items-end gap-3">
              {([
                ['width', width, setWidth],
                ['depth', depth, setDepth],
              ] as const).map(([key, value, set]) => (
                <label key={key} className="text-sm">
                  <span className="mb-1 block text-sm font-medium">{s(key)}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={MAX_SIDE}
                    step={0.5}
                    value={Number.isNaN(value) ? '' : value}
                    onChange={(e) => set(e.target.value === '' ? NaN : Number(e.target.value))}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
            <p className="mb-2 mt-5 text-sm font-medium">{s('typeLabel')}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {STAND_TYPES.map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={type === st}
                  onClick={() => setType(st)}
                  className={cn(choiceClass(type === st), 'text-left')}
                >
                  {s(`types.${st}`)}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s('typeHint')}</p>
          </Step>

          <Step n={2} title={s('designTitle')}>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="sr-only"
              id="stand-image"
              onChange={(e) => onImage(e.target.files?.[0])}
            />
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="stand-image"
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-sm border border-accent bg-accent/10 px-4 text-sm font-semibold transition-colors hover:bg-accent/20"
              >
                <ImagePlus className="size-4" />
                {image ? d('logoChange') : d('logoUpload')}
              </label>
              {image && (
                <>
                  <span className="min-w-0 max-w-full truncate text-sm text-muted-foreground">{imgName}</span>
                  <button
                    type="button"
                    onClick={removeImage}
                    className="inline-flex min-h-12 items-center gap-1.5 px-2 text-sm text-muted-foreground hover:text-foreground"
                  >
                    <Trash2 className="size-4" />
                    {d('logoRemove')}
                  </button>
                </>
              )}
            </div>
            <p className={cn('mt-3 text-xs leading-relaxed', imgError ? 'text-destructive' : 'text-muted-foreground')} role={imgError ? 'alert' : undefined}>
              {imgError ? d('logoError') : s('imageHint')}
            </p>

            {image ? (
              <>
                <p className="mb-2 mt-5 text-sm font-medium">{d('useAsLabel')}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(['cover', 'pattern'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={imageMode === mode}
                      onClick={() => setImageMode(mode)}
                      className={cn(choiceClass(imageMode === mode), 'text-left')}
                    >
                      {s(`imageModes.${mode}`)}
                    </button>
                  ))}
                </div>
                {imageMode === 'pattern' && (
                  <label className="mt-5 block text-sm">
                    <span className="mb-2 flex justify-between font-medium">
                      {d('patternSizeLabel')}
                      <span className="text-muted-foreground">{patternCm} cm</span>
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={10}
                      value={patternCm}
                      onChange={(e) => setPatternCm(Number(e.target.value))}
                      className="h-12 w-full accent-accent"
                    />
                  </label>
                )}
              </>
            ) : (
              <>
                <p className="mb-2 mt-5 text-sm font-medium">{s('colorLabel')}</p>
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
              </>
            )}
          </Step>

          <Step n={3} title={s('lanesTitle')}>
            <p className="text-sm leading-relaxed text-muted-foreground">{s('lanesIntro')}</p>
            <div className="mt-4 grid grid-cols-1 gap-2">
              {(['depth', 'width'] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={orientation === o}
                  onClick={() => setOrientationChoice(o)}
                  className={cn(choiceClass(orientation === o), 'flex flex-col items-start gap-1 text-left')}
                >
                  <span className="flex w-full flex-wrap items-center justify-between gap-2 font-semibold">
                    {s(`orientation.${o}`)}
                    {o === recommended && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{s('recommended')}</span>
                    )}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">{laneSummary(plans[o])}</span>
                </button>
              ))}
            </div>

            <LaneDiagram plan={plan} widthM={widthM} depthM={depthM} type={type} num={num} />

            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {plan.split
                ? s(orientation === 'depth' ? 'tipSplitDepth' : 'tipSplitWidth', { width: num(plan.lastWidthM) })
                : plan.count > 1 && plan.lastWidthM < LANE_WIDTH_M - 0.005
                ? s(orientation === 'depth' ? 'tipDepth' : 'tipWidth', { width: num(plan.lastWidthM) })
                : plan.count > 1
                  ? s('tipEven')
                  : s('tipSingle')}
            </p>

            <label className="mt-2 flex min-h-12 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" checked={showSeams} onChange={(e) => setShowSeams(e.target.checked)} className="size-5 accent-accent" />
              {s('showSeams')}
            </label>
          </Step>
        </div>

        <ResultCard
          rows={[
            { label: s('rows.dimensions'), value: `${num(widthM)} m × ${num(depthM)} m` },
            { label: s('rows.area'), value: `${num(area)} m²` },
            { label: s('rows.lanes'), value: s('rows.lanesValue', { count: plan.count, length: num(plan.laneLengthM) }) },
            { label: s('rows.printed'), value: `${num(plan.printedM2)} m²` },
          ]}
          totalLabel={s('rows.price')}
          total={s('rows.onRequest')}
          note={`${s('note')} ${v('disclaimer')}`}
          onQuote={prepareAttachments}
          quoteHref={contactHref({
            product: 'beurstapijt',
            lengte: depthM,
            breedte: widthM,
            ontwerp: summary,
            ...(image ? { logo: 1 } : {}),
          })}
        />
      </div>
    </div>
  )
}

/** Legplan van bovenaf: banen, naden, wanden en maten. */
function LaneDiagram({
  plan,
  widthM,
  depthM,
  type,
  num,
}: {
  plan: LanePlan
  widthM: number
  depthM: number
  type: StandType
  num: (n: number) => string
}) {
  const s = useTranslations('PriceTool.stand')
  const scale = 300 / Math.max(widthM, depthM)
  const W = widthM * scale
  const H = depthM * scale
  const pad = 28
  const VW = W + pad * 2
  const VH = H + pad * 2 + 6

  // Banen: de smalle eerst (links of achteraan), daarna de volle banen.
  let offset = 0
  const lanes = plan.widths.map((size) => {
    const lane = { start: offset, size }
    offset += size
    return lane
  })

  return (
    <figure className="mt-5">
      <figcaption className="mb-2 text-sm font-medium">{s('planTitle')}</figcaption>
      <svg viewBox={`0 0 ${VW} ${VH}`} className="h-auto w-full" role="img" aria-label={s('planAlt', { count: plan.count })}>
        <g transform={`translate(${pad} ${pad})`}>
          {lanes.map((lane, i) => {
            const horizontal = plan.orientation === 'width'
            const x = horizontal ? 0 : lane.start * scale
            const y = horizontal ? lane.start * scale : 0
            const w = horizontal ? W : lane.size * scale
            const h = horizontal ? lane.size * scale : H
            const big = (horizontal ? h : w) > 30
            return (
              <g key={i}>
                <rect x={x} y={y} width={w} height={h} className={i % 2 ? 'fill-accent/30' : 'fill-accent/15'} stroke="currentColor" strokeOpacity={0.35} strokeDasharray="4 3" />
                {big && (
                  <text x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="middle" className="fill-foreground text-[11px] font-semibold">
                    {num(lane.size)} m
                  </text>
                )}
              </g>
            )
          })}
          {/* Wanden */}
          {type !== 'island' && (
            <>
              <line x1={-3} y1={-3} x2={type === 'row' ? W + 3 : W} y2={-3} className="stroke-foreground" strokeWidth={5} />
              <line x1={-3} y1={-3} x2={-3} y2={H} className="stroke-foreground" strokeWidth={5} />
              {type === 'row' && <line x1={W + 3} y1={-3} x2={W + 3} y2={H} className="stroke-foreground" strokeWidth={5} />}
            </>
          )}
          {/* Maten */}
          <text x={W / 2} y={H + 16} textAnchor="middle" className="fill-muted-foreground text-[11px]">
            {s('planFront', { width: num(widthM) })}
          </text>
          <text
            x={-14}
            y={H / 2}
            textAnchor="middle"
            transform={`rotate(-90 ${-14} ${H / 2})`}
            className="fill-muted-foreground text-[11px]"
          >
            {s('planDepth', { depth: num(depthM) })}
          </text>
        </g>
      </svg>
    </figure>
  )
}
