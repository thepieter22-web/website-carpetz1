// Achtergrond van een geüpload logo verwijderen (in de browser, zonder externe dienst).
// Werkwijze: de achtergrondkleur wordt bepaald aan de randen van de afbeelding; vanaf de randen
// wordt alles wat daarop lijkt doorzichtig gemaakt (flood fill, ook bij een lichte kleurverloop),
// daarna ook ingesloten stukken in dezelfde kleur (bv. binnenin een "o"). Randpixels krijgen een
// zachte overgang zodat er geen witte rand rond het logo blijft.

const MAX_SIDE = 2400

type RGB = [number, number, number]

function dist(a: RGB, b: RGB) {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

/** Mediaan van de randpixels = achtergrondkleur. Null als de rand al (grotendeels) doorzichtig is. */
function borderColor(data: Uint8ClampedArray, w: number, h: number): RGB | null {
  const rs: number[] = [], gs: number[] = [], bs: number[] = []
  let transparent = 0
  let total = 0
  const take = (x: number, y: number) => {
    const i = (y * w + x) * 4
    total++
    if (data[i + 3] < 128) {
      transparent++
      return
    }
    rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2])
  }
  const step = Math.max(1, Math.floor(Math.min(w, h) / 200))
  for (let x = 0; x < w; x += step) { take(x, 0); take(x, h - 1) }
  for (let y = 0; y < h; y += step) { take(0, y); take(w - 1, y) }
  if (transparent / total > 0.6 || rs.length === 0) return null
  const median = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)]
  return [median(rs), median(gs), median(bs)]
}

/**
 * Geeft een PNG (data-URL) met doorzichtige achtergrond terug, of null als er geen
 * effen achtergrond gevonden werd (bv. al transparant of een foto tot aan de rand).
 */
export async function removeLogoBackground(dataUrl: string): Promise<string | null> {
  const img = await loadImage(dataUrl)
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, 0, 0, w, h)
  const image = ctx.getImageData(0, 0, w, h)
  const data = image.data

  const bg = borderColor(data, w, h)
  if (!bg) return null

  // Toleranties (RGB-afstand): dicht bij de achtergrond = zeker achtergrond,
  // tot FAR enkel als het aansluit op achtergrond en weinig verschilt van de buur (verloop/schaduw).
  const NEAR = 38
  const FAR = 95
  const STEP = 14
  const px = (i: number): RGB => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]

  const isBg = new Uint8Array(w * h)
  const queue = new Int32Array(w * h)
  let head = 0
  let tail = 0
  const seed = (i: number) => {
    if (isBg[i] || data[i * 4 + 3] < 16) {
      if (!isBg[i]) { isBg[i] = 1; queue[tail++] = i }
      return
    }
    if (dist(px(i), bg) < FAR) { isBg[i] = 1; queue[tail++] = i }
  }
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x) }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1) }

  while (head < tail) {
    const i = queue[head++]
    const x = i % w
    const y = (i - x) / w
    const here = px(i)
    const visit = (j: number) => {
      if (isBg[j]) return
      if (data[j * 4 + 3] < 16) { isBg[j] = 1; queue[tail++] = j; return }
      const c = px(j)
      const d = dist(c, bg)
      if (d < NEAR || (d < FAR && dist(c, here) < STEP)) { isBg[j] = 1; queue[tail++] = j }
    }
    if (x > 0) visit(i - 1)
    if (x < w - 1) visit(i + 1)
    if (y > 0) visit(i - w)
    if (y < h - 1) visit(i + w)
  }

  // Ingesloten stukken in (bijna) exact de achtergrondkleur, bv. binnenin letters.
  for (let i = 0; i < w * h; i++) {
    if (!isBg[i] && dist(px(i), bg) < NEAR * 0.6) isBg[i] = 1
  }

  let removed = 0
  for (let i = 0; i < w * h; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0
      removed++
    }
  }
  if (removed === 0) return null

  // Zachte rand: pixels naast de achtergrond worden half doorzichtig naargelang ze op de achtergrond lijken,
  // en de achtergrondkleur wordt eruit gehaald (geen lichte rand op een donkere mat).
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (isBg[i]) continue
      const nearBg =
        (x > 0 && isBg[i - 1]) || (x < w - 1 && isBg[i + 1]) || (y > 0 && isBg[i - w]) || (y < h - 1 && isBg[i + w])
      if (!nearBg) continue
      const c = px(i)
      const alpha = Math.min(1, Math.max(0, (dist(c, bg) - NEAR * 0.5) / (FAR * 1.2)))
      const a = Math.max(0.25, alpha)
      for (let k = 0; k < 3; k++) {
        data[i * 4 + k] = Math.max(0, Math.min(255, Math.round((c[k] - bg[k] * (1 - a)) / a)))
      }
      data[i * 4 + 3] = Math.round(data[i * 4 + 3] * a)
    }
  }

  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL("image/png")
}
