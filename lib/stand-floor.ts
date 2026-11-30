/**
 * Beurstapijt: banenberekening (printbreedte 1,98 m) en het ontwerp van de standvloer als textuur.
 *
 * Oriëntatie van de textuur: links-rechts = breedte van de stand (voorkant), boven-onder = diepte.
 * Bovenaan ligt de achterwand, onderaan de open voorkant (waar bezoekers binnenkomen).
 */

/** Maximale printbreedte van één baan. */
export const LANE_WIDTH_M = 1.98

/**
 * `depth`: banen lopen van voor naar achter (naast elkaar over de breedte).
 * `width`: banen lopen van links naar rechts (achter elkaar over de diepte).
 */
export type LaneOrientation = 'depth' | 'width'

export interface LanePlan {
  orientation: LaneOrientation
  count: number
  /** Lengte van elke baan in meter. */
  laneLengthM: number
  /** Breedte van elke baan, te beginnen aan de gesloten kant (links of achteraan). */
  widths: number[]
  /** Breedte van de smalste baan; gelijk aan 1,98 als er niets versneden wordt. */
  lastWidthM: number
  /** True als de rest over twee banen verdeeld is om een heel smalle strook te vermijden. */
  split: boolean
  /** Geprinte oppervlakte (volle printbreedte × lengte × aantal) in m². */
  printedM2: number
  /** Wat na het versnijden overblijft, in m². */
  wasteM2: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Smallere stroken dan dit zijn onpraktisch (los, rafelig, opvallend): dan verdelen we over twee banen. */
export const MIN_STRIP_M = 0.5

export function planLanes(widthM: number, depthM: number, orientation: LaneOrientation): LanePlan {
  const across = orientation === 'depth' ? widthM : depthM
  const laneLengthM = orientation === 'depth' ? depthM : widthM
  const count = Math.max(1, Math.ceil(across / LANE_WIDTH_M - 1e-9))
  const rest = round2(across - (count - 1) * LANE_WIDTH_M)
  const split = count >= 2 && rest < MIN_STRIP_M
  // Smalle baan (of twee gelijke) aan de gesloten kant, daarna de volle banen.
  const narrow = split ? [round2((rest + LANE_WIDTH_M) / 2), round2(across - (count - 2) * LANE_WIDTH_M - round2((rest + LANE_WIDTH_M) / 2))] : [rest]
  const widths = [...narrow, ...Array.from({ length: count - narrow.length }, () => LANE_WIDTH_M)]
  const printedM2 = round2(count * LANE_WIDTH_M * laneLengthM)
  return {
    orientation,
    count,
    laneLengthM,
    widths,
    lastWidthM: Math.min(...widths),
    split,
    printedM2,
    wasteM2: round2(printedM2 - widthM * depthM),
  }
}

/** Beste legrichting: zo weinig mogelijk naden, daarna zo weinig mogelijk restmateriaal. */
export function bestOrientation(widthM: number, depthM: number): LaneOrientation {
  const a = planLanes(widthM, depthM, 'depth')
  const b = planLanes(widthM, depthM, 'width')
  if (a.count !== b.count) return a.count < b.count ? 'depth' : 'width'
  return b.wasteM2 < a.wasteM2 - 0.001 ? 'width' : 'depth'
}

/**
 * Posities van de naden in meter, gemeten vanaf links (orientation `depth`) of vanaf achter (`width`).
 * De smalle baan komt aan de gesloten kant (links of achteraan), waar ze het minst opvalt.
 */
export function seamPositions(plan: LanePlan): number[] {
  let pos = 0
  return plan.widths.slice(0, -1).map((w) => (pos = round2(pos + w)))
}

export interface StandFloorDesign {
  widthM: number
  depthM: number
  background: string
  image: HTMLCanvasElement | null
  /** `cover`: één beeld over de hele vloer; `pattern`: herhaald motief. */
  imageMode: 'cover' | 'pattern'
  patternWidthM: number
  lanes: LanePlan
  showSeams: boolean
  grain?: { image: HTMLImageElement; tileM: number } | null
}

const MAX_TEXTURE = 4096
const MAX_PX_PER_M = 300

export function drawStandFloor(canvas: HTMLCanvasElement, d: StandFloorDesign) {
  const pxPerM = Math.min(MAX_PX_PER_M, MAX_TEXTURE / d.widthM, MAX_TEXTURE / d.depthM)
  const W = Math.max(2, Math.round(d.widthM * pxPerM))
  const H = Math.max(2, Math.round(d.depthM * pxPerM))
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = d.background
  ctx.fillRect(0, 0, W, H)

  const img = d.image
  if (img && img.width > 0 && img.height > 0) {
    if (d.imageMode === 'cover') {
      // Beeld vult de hele vloer (bijsnijden, niet vervormen).
      const scale = Math.max(W / img.width, H / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
    } else {
      const tileW = Math.max(4, Math.round(d.patternWidthM * pxPerM))
      const tileH = Math.max(1, Math.round(tileW * (img.height / img.width)))
      for (let y = 0; y < H; y += tileH) {
        for (let x = 0; x < W; x += tileW) ctx.drawImage(img, x, y, tileW, tileH)
      }
    }
  }

  // Echte poolstructuur zacht over het ontwerp (zelfde als de loper).
  const g = d.grain
  if (g && g.image.naturalWidth) {
    const tile = Math.max(8, Math.round(g.tileM * pxPerM))
    ctx.save()
    ctx.globalCompositeOperation = 'soft-light'
    ctx.globalAlpha = 0.7
    for (let y = 0; y < H; y += tile) {
      for (let x = 0; x < W; x += tile) ctx.drawImage(g.image, x, y, tile, tile)
    }
    ctx.restore()
  }

  // Naden tussen de banen: een fijne donkere lijn met een lichte rand, zoals een echte naad.
  if (d.showSeams) {
    const line = Math.max(2, Math.round(0.014 * pxPerM))
    for (const m of seamPositions(d.lanes)) {
      const pos = Math.round(m * pxPerM)
      ctx.fillStyle = 'rgba(0,0,0,0.6)'
      if (d.lanes.orientation === 'depth') ctx.fillRect(pos - line / 2, 0, line, H)
      else ctx.fillRect(0, pos - line / 2, W, line)
      ctx.fillStyle = 'rgba(255,255,255,0.25)'
      if (d.lanes.orientation === 'depth') ctx.fillRect(pos + line / 2, 0, line, H)
      else ctx.fillRect(0, pos + line / 2, W, line)
    }
  }
}
