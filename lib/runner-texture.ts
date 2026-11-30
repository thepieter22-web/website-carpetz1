/**
 * Tekent het ontwerp van een event loper (bovenaanzicht) op een canvas.
 * Die afbeelding wordt de textuur van het 3D-model (lib/mat-glb.ts).
 *
 * Oriëntatie: de breedte van de loper loopt van links naar rechts, de lengte van boven
 * naar onder. Onderaan is het begin van de loper (waar de camera staat en gasten binnenkomen),
 * zodat logo en tekst rechtop staan voor wie over de loper wandelt.
 */
import { canvasFont } from '@/lib/mat-fonts'

export type RunnerPlacement = 'start' | 'center' | 'ends' | 'repeat'

export interface RunnerDesign {
  lengthM: number
  widthM: number
  background: string
  /** Logo dat één of meerdere keren geplaatst wordt (al bewerkt, bv. witte achtergrond weg), of null. */
  logo: HTMLCanvasElement | null
  /** Motief of textuur dat doorlopend over de hele loper herhaald wordt, of null. */
  pattern: HTMLCanvasElement | null
  /** Breedte van één motief (tegel) in meter. */
  patternWidthM: number
  text: string
  textColor: string
  fontId: string
  placement: RunnerPlacement
  /** Breedte van logo + tekst als deel van de loperbreedte (0–1). */
  size: number
  /** Tussenruimte tussen herhaalde logo's in meter (rand tot rand). */
  spacingM: number
  /** Poolstructuur (grijze detailfoto) die licht over de kleuren gelegd wordt, met tegelbreedte in meter. */
  grain?: { image: HTMLImageElement; tileM: number } | null
}

/** Grootste zijde van de textuur; 4096 werkt op vrijwel elke smartphone. */
const MAX_TEXTURE = 4096
const MAX_PX_PER_M = 400

export function texturePxPerM(lengthM: number, widthM: number) {
  return Math.min(MAX_PX_PER_M, MAX_TEXTURE / lengthM, MAX_TEXTURE / widthM)
}

type Motif = { width: number; height: number; draw: (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void }

/** Logo boven, tekst eronder, samen gecentreerd. Alle maten in pixels. */
function buildMotif(ctx: CanvasRenderingContext2D, d: RunnerDesign, pxPerM: number): Motif | null {
  const lines = d.text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)
  if (!d.logo && lines.length === 0) return null

  const boxW = d.size * d.widthM * pxPerM
  let logoW = 0
  let logoH = 0
  if (d.logo && d.logo.width > 0 && d.logo.height > 0) {
    const maxH = boxW * (lines.length ? 0.6 : 0.9)
    const scale = Math.min(boxW / d.logo.width, maxH / d.logo.height)
    logoW = d.logo.width * scale
    logoH = d.logo.height * scale
  }

  // Lettergrootte: zo groot mogelijk, maar elke regel past binnen de breedte.
  let fontPx = boxW * (d.logo ? 0.2 : 0.3)
  ctx.font = canvasFont(d.fontId, true, fontPx)
  const widest = Math.max(0, ...lines.map((l) => ctx.measureText(l).width))
  if (widest > boxW) fontPx *= boxW / widest
  const lineH = fontPx * 1.2
  const gap = logoH && lines.length ? fontPx * 0.5 : 0
  const height = logoH + gap + lines.length * lineH

  return {
    width: boxW,
    height,
    draw(c, cx, cy) {
      let y = cy - height / 2
      if (d.logo && logoH) {
        c.drawImage(d.logo, cx - logoW / 2, y, logoW, logoH)
        y += logoH + gap
      }
      c.font = canvasFont(d.fontId, true, fontPx)
      c.fillStyle = d.textColor
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      for (const line of lines) {
        c.fillText(line, cx, y + lineH / 2)
        y += lineH
      }
    },
  }
}

/** Middelpunten (in meter vanaf het begin) waar het motief komt. */
function motifCenters(d: RunnerDesign, motifHeightM: number): number[] {
  const L = d.lengthM
  const fromEnd = Math.min(L / 2, Math.max(motifHeightM / 2 + 0.3, d.widthM * 0.6))
  switch (d.placement) {
    case 'center':
      return [L / 2]
    case 'ends':
      return L > motifHeightM * 2.5 ? [fromEnd, L - fromEnd] : [L / 2]
    case 'repeat': {
      // Vaste tussenruimte tussen de logo's (rand tot rand); de reeks staat gecentreerd op de loper,
      // met aan beide uiteinden minstens 20 cm vrij.
      const gap = Math.max(0, d.spacingM)
      const step = motifHeightM + gap
      const n = Math.max(1, Math.floor((L - 0.4 + gap) / step))
      const total = n * motifHeightM + (n - 1) * gap
      const first = (L - total) / 2 + motifHeightM / 2
      return Array.from({ length: n }, (_, i) => first + i * step)
    }
    default:
      return [fromEnd]
  }
}

/** Tekent het ontwerp en geeft terug hoeveel keer logo/tekst geplaatst werd. */
export function drawRunnerTexture(canvas: HTMLCanvasElement, d: RunnerDesign): number {
  const pxPerM = texturePxPerM(d.lengthM, d.widthM)
  const W = Math.max(2, Math.round(d.widthM * pxPerM))
  const H = Math.max(2, Math.round(d.lengthM * pxPerM))
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return 0

  ctx.fillStyle = d.background
  ctx.fillRect(0, 0, W, H)

  // Doorlopend motief: de afbeelding herhaald over de hele loper, gecentreerd op de breedte
  // en vertrekkend aan het begin, zodat beide langse randen gelijk lopen.
  if (d.pattern && d.pattern.width > 0 && d.pattern.height > 0) {
    // Hele pixels, anders verschijnen er dunne naden tussen de tegels.
    const tileW = Math.max(4, Math.round(d.patternWidthM * pxPerM))
    const tileH = Math.max(1, Math.round(tileW * (d.pattern.height / d.pattern.width)))
    const x0 = Math.round(W / 2 - tileW / 2) - Math.ceil((W / 2 - tileW / 2) / tileW) * tileW
    for (let y = H - tileH; y > -tileH; y -= tileH) {
      for (let x = x0; x < W; x += tileW) ctx.drawImage(d.pattern, x, y, tileW, tileH)
    }
  }

  const motif = buildMotif(ctx, d, pxPerM)
  const centers = motif ? motifCenters(d, motif.height / pxPerM) : []
  for (const m of centers) {
    // m = afstand vanaf het begin (onderkant van de afbeelding).
    motif!.draw(ctx, W / 2, H - m * pxPerM)
  }
  drawGrain(ctx, d, pxPerM, W, H)
  return centers.length
}

/** Echte tapijtstructuur zacht over het ontwerp: vezels en lussen blijven zichtbaar, de kleuren blijven trouw. */
function drawGrain(ctx: CanvasRenderingContext2D, d: RunnerDesign, pxPerM: number, W: number, H: number) {
  const g = d.grain
  if (!g || !g.image.naturalWidth) return
  const tile = Math.max(8, Math.round(g.tileM * pxPerM))
  ctx.save()
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = 0.7
  for (let y = H - tile; y > -tile; y -= tile) {
    for (let x = 0; x < W; x += tile) ctx.drawImage(g.image, x, y, tile, tile)
  }
  ctx.restore()
}

/** Kleur (#rrggbb) als lineaire RGB 0–1, voor de randen van het 3D-model. */
export function hexToLinear(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  const toLin = (c: number) => Math.pow(c / 255, 2.2)
  return [toLin((n >> 16) & 255), toLin((n >> 8) & 255), toLin(n & 255)]
}

/**
 * Zet een geüpload logo om naar een canvas met vaste maat (ook SVG zonder afmetingen),
 * optioneel met (bijna) witte pixels transparant. Eén keer per logo uitvoeren, niet bij elke tekening.
 */
export function prepareLogo(img: HTMLImageElement, removeWhite: boolean, maxSide = 1600): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 512, img.naturalHeight || 512))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round((img.naturalWidth || 512) * scale))
  c.height = Math.max(1, Math.round((img.naturalHeight || 512) * scale))
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return c
  ctx.drawImage(img, 0, 0, c.width, c.height)
  if (!removeWhite) return c
  const data = ctx.getImageData(0, 0, c.width, c.height)
  const p = data.data
  for (let i = 0; i < p.length; i += 4) {
    const min = Math.min(p[i], p[i + 1], p[i + 2])
    // Zachte overgang tussen 225 en 250, zodat randen niet kartelig worden.
    if (min > 225) p[i + 3] = Math.round(p[i + 3] * Math.max(0, (250 - min) / 25))
  }
  ctx.putImageData(data, 0, 0)
  return c
}

/** Gemiddelde kleur van een afbeelding als #rrggbb (voor de zijkant van de loper bij een motief). */
export function averageHex(source: HTMLCanvasElement): string {
  const c = document.createElement('canvas')
  c.width = 1
  c.height = 1
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return '#808080'
  ctx.drawImage(source, 0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
}
