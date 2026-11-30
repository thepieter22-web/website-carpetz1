/**
 * Hoogtekaart van de pool voor de 3D-mat: elk pixel krijgt in zijn alfakanaal de hoogte van het garen
 * (0 = rug, 1 = top van de pool). De 3D-mat stapelt dunne lagen die elk enkel tonen waar het garen
 * hoger komt dan die laag; zo ontstaan plukjes die naar boven toe smaller worden.
 *
 * Opbouw: plukjes op een licht verschoven raster (zoals getuft garen), elk met een eigen hoogte,
 * aflopend naar de rand van het plukje, met fijne ruis voor losse vezels.
 */

/**
 * Alfa = ALPHA_FLOOR + (1 - ALPHA_FLOOR) × hoogte (0 waar geen garen staat). Een browser bewaart
 * kleuren van bijna-doorzichtige pixels onnauwkeurig; zo blijven de kleuren van lage vezels juist.
 * De lagen in de 3D-mat gebruiken dezelfde omrekening voor hun drempel (zie pileCutoff).
 */
export const ALPHA_FLOOR = 0.25

/** Drempel voor een laag op relatieve hoogte f (0–1) van de pool. */
export const pileCutoff = (f: number) => ALPHA_FLOOR + (1 - ALPHA_FLOOR) * f

/** Helderheid van de basislaag onder de pool (de voet van het garen ligt in de schaduw). */
export const PILE_BASE_SHADE = 0.36

/**
 * Kopie van de textuur waarin de rubberen boord helderder is gemaakt, zodat ze na de donkere
 * basislaag (PILE_BASE_SHADE) haar eigen kleur houdt: rubber ligt niet in de schaduw van de pool.
 */
export function liftBorder(canvas: HTMLCanvasElement, borderPx: number) {
  const out = document.createElement('canvas')
  out.width = canvas.width
  out.height = canvas.height
  const ctx = out.getContext('2d', { willReadFrequently: true })
  if (!ctx) return canvas
  ctx.drawImage(canvas, 0, 0)
  if (borderPx <= 0) return out
  const { width: W, height: H } = out
  const img = ctx.getImageData(0, 0, W, H)
  const d = img.data
  // De factor werkt in lineair licht; de textuur staat in sRGB (gamma ≈ 2,2).
  const lift = Math.pow(PILE_BASE_SHADE, 1 / 2.2)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (x >= borderPx && y >= borderPx && x < W - borderPx && y < H - borderPx) {
        x = W - borderPx - 1 // rest van de rij binnen de boord overslaan
        continue
      }
      const p = (y * W + x) * 4
      d[p] = Math.min(255, d[p] / lift)
      d[p + 1] = Math.min(255, d[p + 1] / lift)
      d[p + 2] = Math.min(255, d[p + 2] / lift)
    }
  ctx.putImageData(img, 0, 0)
  return out
}

/** Afstand tussen twee plukjes garen, in mm. */
const TUFT_SPACING_MM = 2.4

/** Vaste pseudo-willekeur, zodat dezelfde mat er telkens hetzelfde uitziet. */
function hash(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 1274126177) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/**
 * Schrijft de poolhoogte in het alfakanaal van `canvas` (in place). Elk plukje neemt de kleur van
 * zijn eigen plek over, zodat kleurgrenzen licht rafelig worden zoals bij echt getuft garen.
 * @param pxPerMm pixels per millimeter op de textuur
 * @param borderPx breedte van een rubberen rand zonder pool (0 = geen rand)
 */
export function writePileHeights(canvas: HTMLCanvasElement, pxPerMm: number, borderPx = 0) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  const { width: W, height: H } = canvas
  const image = ctx.getImageData(0, 0, W, H)
  const data = image.data
  const source = new Uint8ClampedArray(data)

  const cell = Math.max(2.5, TUFT_SPACING_MM * pxPerMm)
  const cols = Math.ceil(W / cell) + 2
  const rows = Math.ceil(H / cell) + 2

  // Middelpunt en hoogte per plukje (licht verschoven t.o.v. het raster).
  const cx = new Float32Array(cols * rows)
  const cy = new Float32Array(cols * rows)
  const ch = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i
      cx[k] = (i - 1 + 0.05 + hash(i, j, 1) * 0.9) * cell
      cy[k] = (j - 1 + 0.05 + hash(i, j, 2) * 0.9) * cell
      ch[k] = 0.75 + hash(i, j, 3) * 0.25
    }
  }

  const radius = cell * 0.95
  for (let y = 0; y < H; y++) {
    const j0 = Math.floor(y / cell) + 1
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4
      if (borderPx > 0 && (x < borderPx || y < borderPx || x >= W - borderPx || y >= H - borderPx)) {
        data[p + 3] = 0
        continue
      }
      // Dichtstbijzijnde plukje bepaalt de hoogte.
      const i0 = Math.floor(x / cell) + 1
      let best = Infinity
      let bestH = 0
      let bestK = 0
      for (let dj = -1; dj <= 1; dj++) {
        const j = j0 + dj
        if (j < 0 || j >= rows) continue
        for (let di = -1; di <= 1; di++) {
          const i = i0 + di
          if (i < 0 || i >= cols) continue
          const k = j * cols + i
          const dx = x - cx[k]
          const dy = y - cy[k]
          const dist = dx * dx + dy * dy
          if (dist < best) {
            best = dist
            bestH = ch[k]
            bestK = k
          }
        }
      }
      // Zachte afloop naar de rand van het plukje, met veel losse vezels (ruis per pixel).
      const falloff = Math.max(0, 1 - Math.pow(Math.sqrt(best) / radius, 1.3))
      const fiber = 0.5 + 0.5 * Math.pow(hash(x, y, 4), 0.6)
      const height = bestH * falloff * fiber
      data[p + 3] = height < 0.04 ? 0 : Math.round(255 * pileCutoff(height))

      // Kleur: grotendeels die van het midden van het plukje, met wat spreiding per vezel.
      const sx = Math.round(x + (cx[bestK] - x) * 0.6 + (hash(x, y, 5) - 0.5) * cell * 0.5)
      const sy = Math.round(y + (cy[bestK] - y) * 0.6 + (hash(x, y, 6) - 0.5) * cell * 0.5)
      const q = (Math.min(H - 1, Math.max(0, sy)) * W + Math.min(W - 1, Math.max(0, sx))) * 4
      data[p] = source[q]
      data[p + 1] = source[q + 1]
      data[p + 2] = source[q + 2]
    }
  }
  ctx.putImageData(image, 0, 0)
}
