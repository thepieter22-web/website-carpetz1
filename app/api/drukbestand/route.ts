import { DESIGN_MAT_PRINT_TILES } from '@/lib/design-mat-crops'
import { ORDER_LIMITS } from '@/lib/mat-config'

/**
 * Intern hulpmiddel (enkel gelinkt vanuit de bestelmail naar info@carpetz.be, nooit getoond aan de klant):
 * tekent het drukbestand van een patroonmat op de bestelde maat en patroongrootte, zoals de Carpetz druktool.
 * De herhaling start in het midden van de mat, net als in de voorvertoning die de klant zag.
 *
 * Staat onder /api zodat het ook tijdens de onderhoudsmodus bereikbaar is. Nederlandstalig (intern).
 * Parameters: d = <slug>-<kleur>, w = breedte (cm), h = diepte (cm), r = breedte van 1 herhaling (cm), o = bestelnummer.
 */

/** Resolutie: 40 px/cm (≈ 100 dpi), maar nooit meer dan 8000 px aan de lange zijde (geheugen van de browser). */
const PX_PER_CM = 40
const MAX_SIDE_PX = 8000

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const design = params.get('d') ?? ''
  const tile = DESIGN_MAT_PRINT_TILES[design]
  const width = Number(params.get('w'))
  const depth = Number(params.get('h'))
  const repeat = Number(params.get('r'))
  const order = (params.get('o') ?? '').replace(/[^A-Z0-9-]/gi, '').slice(0, 40)
  const { min, max } = ORDER_LIMITS.size
  const sizeOk = (n: number) => Number.isFinite(n) && n >= min && n <= max

  if (!tile || !sizeOk(width) || !sizeOk(depth) || !Number.isFinite(repeat) || repeat < 1 || repeat > 100) {
    return new Response('Ongeldig drukbestand: controleer de link uit de bestelmail.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
    })
  }

  // Rechtop, zoals in de voorvertoning van de klant: korte zijde onderaan.
  const matW = Math.min(width, depth)
  const matH = Math.max(width, depth)
  const ppc = Math.min(PX_PER_CM, MAX_SIDE_PX / matH)
  const dpi = Math.round(ppc * 2.54)
  const [slug, ...color] = design.split('-')
  const fileName = `drukbestand_${order || 'bestelling'}_${design}_${width}x${depth}cm_herhaling-${repeat}cm.png`
  const config = JSON.stringify({ tile, matW, matH, ppc, repeat, src: `/images/design-deurmatten/druk/patroon-${design}.png`, fileName })

  const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Drukbestand ${esc(order)} – ${esc(design)}</title>
<style>
body{margin:0;font:15px/1.5 system-ui,sans-serif;background:#f6f4f0;color:#1e1c19}
main{max-width:720px;margin:0 auto;padding:20px}
h1{font:600 22px Georgia,serif;margin:0 0 12px}
dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 16px;margin:0 0 16px}
dt{color:#6d675f}dd{margin:0;font-weight:600}
button{font:inherit;min-height:48px;padding:10px 18px;border:0;border-radius:6px;background:#1e1c19;color:#fff;cursor:pointer}
button:disabled{opacity:.5}
#preview{display:block;max-width:100%;max-height:70vh;margin:16px 0;box-shadow:0 4px 18px rgba(0,0,0,.2)}
p{color:#6d675f;font-size:13px}
</style></head><body><main>
<h1>Drukbestand patroonmat</h1>
<dl>
<dt>Bestelling</dt><dd>${esc(order || '–')}</dd>
<dt>Design</dt><dd>${esc(slug)} – ${esc(color.join('-'))}</dd>
<dt>Maat</dt><dd>${width} × ${depth} cm (breedte × diepte)</dd>
<dt>Breedte van 1 herhaling</dt><dd>${repeat} cm</dd>
<dt>Bestand</dt><dd>${Math.round(matW * ppc)} × ${Math.round(matH * ppc)} px, ${dpi} dpi, rechtop (korte zijde ${matW} cm onderaan)</dd>
</dl>
<button id="dl" disabled>Bezig met tekenen…</button>
<canvas id="preview"></canvas>
<p>De herhaling start in het midden van de mat, zoals in de voorvertoning van de klant. Een rubberen rand (indien besteld) zit niet in dit bestand.</p>
</main>
<script>
const c=${config};
const img=new Image();
img.onload=()=>{
  const [tw,th,motif,mw,mh]=c.tile;
  const W=Math.round(c.matW*c.ppc),H=Math.round(c.matH*c.ppc);
  const k=(c.ppc*c.repeat)/motif;
  const t=document.createElement('canvas');t.width=Math.max(1,Math.round(tw*k));t.height=Math.max(1,Math.round(th*k));
  const tx=t.getContext('2d');tx.imageSmoothingQuality='high';tx.drawImage(img,0,0,t.width,t.height);
  const cv=document.getElementById('preview');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');const p=ctx.createPattern(t,'repeat');
  const kx=t.width/tw,ky=t.height/th;
  p.setTransform(new DOMMatrix().translate(W/2-(mw/2)*kx,H/2-(mh/2)*ky));
  ctx.fillStyle=p;ctx.fillRect(0,0,W,H);
  const b=document.getElementById('dl');b.disabled=false;b.textContent='Download PNG';
  b.onclick=()=>cv.toBlob(blob=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=c.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)},'image/png');
};
img.onerror=()=>{document.getElementById('dl').textContent='Ontwerpbestand niet gevonden'};
img.src=c.src;
</script></body></html>`

  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' },
  })
}
