/**
 * Beelden die met een offerteaanvraag meegaan (ontwerp van de klant, 3D-voorbeeld, render).
 * De ontwerper bewaart ze vlak voor de klant naar /contact gaat; het contactformulier toont ze
 * als miniatuur en stuurt ze mee als bijlage. Alles blijft in de browser tot het formulier verstuurd wordt.
 */

export type QuoteAttachmentKind = 'design' | 'preview' | 'render'

export type QuoteAttachment = {
  kind: QuoteAttachmentKind
  filename: string
  contentType: string
  /** data:-URL (base64). */
  dataUrl: string
}

/** Maximale grootte van het eigen ontwerp; samen met de andere beelden blijft de aanvraag onder 4,5 MB. */
const MAX_DESIGN_BYTES = 1_800_000
const STORAGE_KEY = 'carpetz-quote-attachments'

// In het geheugen (blijft bewaard bij navigeren binnen de site) en in sessionStorage (bij herladen).
let memory: QuoteAttachment[] = []

export function saveQuoteAttachments(list: QuoteAttachment[]) {
  memory = list
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Te groot voor sessionStorage: dan enkel in het geheugen.
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {}
  }
}

export function loadQuoteAttachments(): QuoteAttachment[] {
  if (memory.length) return memory
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function clearQuoteAttachments() {
  memory = []
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {}
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

/** Schermafbeelding (met transparante achtergrond) op een effen achtergrond zetten, als JPEG. */
export async function flattenToJpeg(source: Blob, background: string, maxWidth = 1600): Promise<Blob | null> {
  const bitmap = await createImageBitmap(source)
  const scale = Math.min(1, maxWidth / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return toBlob(canvas, 'image/jpeg', 0.88)
}

/**
 * Het geüploade ontwerp zoals het is, of verkleind als het te groot is om mee te sturen
 * (PNG blijft PNG voor transparantie, tenzij het dan nog te groot is).
 */
export async function designForQuote(file: File, image: HTMLImageElement): Promise<QuoteAttachment | null> {
  if (file.size <= MAX_DESIGN_BYTES) {
    return { kind: 'design', filename: file.name, contentType: file.type, dataUrl: await blobToDataUrl(file) }
  }
  const base = file.name.replace(/\.[^.]+$/, '')
  for (const maxSide of [2400, 1800, 1200]) {
    const w = image.naturalWidth || 1600
    const h = image.naturalHeight || 1600
    const scale = Math.min(1, maxSide / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const keepAlpha = file.type === 'image/png' || file.type === 'image/svg+xml' || file.type === 'image/webp'
    if (keepAlpha) {
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      const png = await toBlob(canvas, 'image/png')
      if (png && png.size <= MAX_DESIGN_BYTES) {
        return { kind: 'design', filename: `${base}.png`, contentType: 'image/png', dataUrl: await blobToDataUrl(png) }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    // JPEG heeft geen transparantie: op wit.
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const jpeg = await toBlob(canvas, 'image/jpeg', 0.9)
    if (jpeg && jpeg.size <= MAX_DESIGN_BYTES) {
      return { kind: 'design', filename: `${base}.jpg`, contentType: 'image/jpeg', dataUrl: await blobToDataUrl(jpeg) }
    }
  }
  return null
}
