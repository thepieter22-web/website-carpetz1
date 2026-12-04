/**
 * Realistische pool voor de voorvertoningen (logomat-simulator en design deurmatten), naar een foto van een echte mat:
 * - plukjes van ± 2–3,5 mm met donkere tussenruimtes (naadloze tegel /textures/carpet-tufts.webp, 768 px = 12 cm);
 * - grote, zachte "wolken" waar de pool anders ligt (licht/donker geborsteld), nooit herhalend over de mat.
 * Alles in grijswaarden rond 128 en via soft-light: de kleuren van het ontwerp blijven behouden.
 * Enkel voor de voorvertoning, nooit in het drukbestand.
 */

export const CARPET_TUFTS_SRC = '/textures/carpet-tufts.webp'
const TUFT_TILE_CM = 12

let tuftImage: HTMLImageElement | null = null
let tuftPromise: Promise<HTMLImageElement | null> | null = null

/** Laadt de pooltegel één keer; geeft null als dat niet lukt (de voorvertoning werkt dan gewoon zonder). */
export function loadCarpetTufts(): Promise<HTMLImageElement | null> {
  if (tuftImage) return Promise.resolve(tuftImage)
  if (!tuftPromise) {
    tuftPromise = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        tuftImage = img
        resolve(img)
      }
      img.onerror = () => resolve(null)
      img.src = CARPET_TUFTS_SRC
    })
  }
  return tuftPromise
}

/** Tegel voorgeschaald naar de schermschaal (geen flikkerende ruis bij verkleinen); per schaal bewaard. */
const scaledTufts = new Map<number, HTMLCanvasElement>()
function tuftTile(img: HTMLImageElement, pxPerCm: number) {
  const size = Math.max(16, Math.round(TUFT_TILE_CM * pxPerCm))
  let tile = scaledTufts.get(size)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = tile.height = size
    const g = tile.getContext('2d')
    if (g) {
      g.imageSmoothingEnabled = true
      g.imageSmoothingQuality = 'high'
      g.drawImage(img, 0, 0, size, size)
    }
    if (scaledTufts.size > 12) scaledTufts.clear()
    scaledTufts.set(size, tile)
  }
  return tile
}

/** Vaste pseudo-random (zelfde mat = zelfde wolken bij elke aanpassing). */
function seeded(seed: number) {
  let s = seed % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/** Kleine ruiskaart die vloeiend uitgerekt wordt: zachte vlekken van ongeveer cellW × cellH cm. */
function cloudLayer(wCm: number, hCm: number, cellW: number, cellH: number, seed: number, spread: number) {
  const cols = Math.max(2, Math.ceil(wCm / cellW) + 2)
  const rows = Math.max(2, Math.ceil(hCm / cellH) + 2)
  const c = document.createElement('canvas')
  c.width = cols
  c.height = rows
  const g = c.getContext('2d')
  if (!g) return c
  const rnd = seeded(seed)
  const img = g.createImageData(cols, rows)
  for (let i = 0; i < cols * rows; i++) {
    const v = 128 + (rnd() - 0.5) * spread
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c
}

/** Wolkenlagen: [breedte cel cm, hoogte cel cm, seed, spreiding, dekking]. */
const CLOUD_LAYERS = [
  [16, 16, 4242, 150, 0.6], // grote zones waar de pool anders ligt
  [22, 3.5, 9191, 110, 0.45], // geborstelde strepen (de pool is in één richting gestreken)
  [4, 4, 1717, 80, 0.4], // kleinere vlekken
] as const

const cloudCache = new Map<string, HTMLCanvasElement[]>()
function clouds(wCm: number, hCm: number) {
  const key = `${Math.round(wCm)}x${Math.round(hCm)}`
  let layers = cloudCache.get(key)
  if (!layers) {
    layers = CLOUD_LAYERS.map(([cw, ch, seed, spread]) => cloudLayer(wCm, hCm, cw, ch, seed, spread))
    if (cloudCache.size > 20) cloudCache.clear()
    cloudCache.set(key, layers)
  }
  return layers
}

/**
 * Legt de pool over een al getekend vlak (x, y, w, h) op het canvas.
 * @param pxPerCm canvaspixels per cm op de mat
 * @param strength 0–1, standaard 1
 */
export function drawCarpetPile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pxPerCm: number,
  tufts: HTMLImageElement | null,
  strength = 1,
) {
  if (w <= 0 || h <= 0 || pxPerCm <= 0) return
  const wCm = w / pxPerCm
  const hCm = h / pxPerCm
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.globalCompositeOperation = 'soft-light'

  // Wolken: de ruiskaart vloeiend uitgerekt over de hele mat (1 cel = cellCm), net voorbij de randen.
  clouds(wCm, hCm).forEach((layer, i) => {
    const [cw, ch, , , alpha] = CLOUD_LAYERS[i]
    const cellX = cw * pxPerCm
    const cellY = ch * pxPerCm
    ctx.globalAlpha = alpha * strength
    ctx.drawImage(layer, x - cellX, y - cellY, layer.width * cellX, layer.height * cellY)
  })

  // Plukjes: tweemaal, de tweede verschoven en kwartslag gedraaid, zodat de tegel niet herkenbaar herhaalt.
  if (tufts) {
    // Tegel op de echte schermpixels (canvas met devicePixelRatio-transform), anders wordt ze wazig uitgerekt.
    const dev = Math.abs(ctx.getTransform().a) || 1
    const tile = tuftTile(tufts, pxPerCm * dev)
    const p = ctx.createPattern(tile, 'repeat')
    if (p) {
      ctx.fillStyle = p
      ctx.globalAlpha = 0.95 * strength
      p.setTransform(new DOMMatrix().translate(x, y).scale(1 / dev))
      ctx.fillRect(x, y, w, h)
      const p2 = ctx.createPattern(tile, 'repeat')
      if (p2) {
        p2.setTransform(new DOMMatrix().translate(x + (tile.width * 0.37) / dev, y + (tile.height * 0.61) / dev).rotate(90).scale(1 / dev))
        ctx.fillStyle = p2
        ctx.globalAlpha = 0.45 * strength
        ctx.fillRect(x, y, w, h)
      }
    }
  }
  ctx.restore()
}
