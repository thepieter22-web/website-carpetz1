/**
 * Tekent een rubberen boord rond een mat op een canvas: antraciet nitrilrubber met fijne korrel,
 * een afgeschuinde buitenkant (licht van linksboven) en de schaduw van de pool langs de binnenrand.
 */

let grainTile: HTMLCanvasElement | null = null

/** Fijne korrel van het rubber; één keer aangemaakt en daarna hergebruikt. */
function rubberGrain() {
  if (grainTile) return grainTile
  const size = 96
  const tile = document.createElement('canvas')
  tile.width = size
  tile.height = size
  const ctx = tile.getContext('2d')
  if (!ctx) return tile
  const img = ctx.createImageData(size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const light = Math.random() < 0.5
    img.data[i] = img.data[i + 1] = img.data[i + 2] = light ? 255 : 0
    img.data[i + 3] = Math.round(Math.random() * (light ? 14 : 22))
  }
  ctx.putImageData(img, 0, 0)
  grainTile = tile
  return tile
}

/** Vlak tussen de buitenrand en een lijn op afstand `d` binnen, voor één zijde (verstek in de hoeken). */
function sidePath(side: 'top' | 'right' | 'bottom' | 'left', W: number, H: number, d: number) {
  const p = new Path2D()
  const pts: [number, number][] = {
    top: [[0, 0], [W, 0], [W - d, d], [d, d]],
    right: [[W, 0], [W, H], [W - d, H - d], [W - d, d]],
    bottom: [[W, H], [0, H], [d, H - d], [W - d, H - d]],
    left: [[0, H], [0, 0], [d, d], [d, H - d]],
  }[side] as [number, number][]
  p.moveTo(...pts[0])
  for (const pt of pts.slice(1)) p.lineTo(...pt)
  p.closePath()
  return p
}

/** Verloop loodrecht op een zijde, van de buitenkant (`from`) naar `d` pixels naar binnen. */
function sideGradient(ctx: CanvasRenderingContext2D, side: 'top' | 'right' | 'bottom' | 'left', W: number, H: number, from: number, d: number) {
  const [x0, y0, x1, y1] = {
    top: [0, from, 0, from + d],
    right: [W - from, 0, W - from - d, 0],
    bottom: [0, H - from, 0, H - from - d],
    left: [from, 0, from + d, 0],
  }[side]
  return ctx.createLinearGradient(x0, y0, x1, y1)
}

const SIDES = ['top', 'right', 'bottom', 'left'] as const
/** Afschuining: licht van voren (zoals op een productfoto), links en boven iets sterker. */
const BEVEL_LIGHT: Record<(typeof SIDES)[number], string> = {
  top: 'rgba(255,255,255,0.14)',
  left: 'rgba(255,255,255,0.14)',
  right: 'rgba(255,255,255,0.06)',
  bottom: 'rgba(255,255,255,0.09)',
}

/** @param b breedte van de boord in canvaspixels */
export function drawRubberBorder(ctx: CanvasRenderingContext2D, W: number, H: number, b: number) {
  if (b <= 0) return
  ctx.save()
  const ring = new Path2D()
  ring.rect(0, 0, W, H)
  ring.rect(b, b, W - 2 * b, H - 2 * b)
  ctx.clip(ring, 'evenodd')

  ctx.fillStyle = '#36373a'
  ctx.fillRect(0, 0, W, H)
  const grain = ctx.createPattern(rubberGrain(), 'repeat')
  if (grain) {
    ctx.fillStyle = grain
    ctx.fillRect(0, 0, W, H)
  }

  // Afgeschuinde buitenkant (ongeveer de buitenste helft van de boord).
  const bevel = b * 0.45
  for (const side of SIDES) {
    const g = sideGradient(ctx, side, W, H, 0, bevel)
    g.addColorStop(0, BEVEL_LIGHT[side])
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fill(sidePath(side, W, H, bevel))
  }
  // Dun randje helemaal buiten: de onderkant van de afschuining.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = Math.max(1, b * 0.06)
  ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth)

  // Schaduw van de pool, die hoger staat dan het rubber.
  const shadow = b * 0.3
  for (const side of SIDES) {
    const g = sideGradient(ctx, side, W, H, b, -shadow)
    g.addColorStop(0, 'rgba(0,0,0,0.34)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fill(sidePath(side, W, H, b))
  }
  ctx.restore()

  // Overgang naar de pool: een smal donker lijntje op het tapijt.
  const line = Math.max(1, b * 0.05)
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'
  ctx.lineWidth = line
  ctx.strokeRect(b + line / 2, b + line / 2, W - 2 * b - line, H - 2 * b - line)
}
