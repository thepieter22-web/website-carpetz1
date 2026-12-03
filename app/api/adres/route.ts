import { NextResponse } from 'next/server'
import bePostcodes from '@/lib/data/be-postcodes.json'

/**
 * Adreshulp voor de winkelwagen (enkel België en Nederland).
 *
 * GET /api/adres?land=BE&postcode=9840                         → { places: ["De Pinte", "Zevergem"] }
 * GET /api/adres?land=NL&postcode=1012JS                       → { places: ["Amsterdam"], street: "Dam" }
 * … &straat=Berkenlaan&huisnummer=1D                           → + { check: "ok" | "notFound" | "unknown" }
 *
 * Bronnen:
 * - België, postcodes: GeoNames (CC BY 4.0, www.geonames.org), lokaal in lib/data/be-postcodes.json.
 * - België, adrescontrole: Adressenregister Vlaanderen (enkel Vlaamse postcodes; Brussel en Wallonië: "unknown").
 * - Nederland: PDOK Locatieserver (Kadaster, BAG).
 *
 * De controle is enkel een hulp: bij een fout of time-out antwoordt de route "unknown" en kan de klant gewoon verder.
 */

type BeEntry = { r: 'F' | 'W' | 'B'; n: string[] }
const BE = bePostcodes as Record<string, BeEntry>

const TIMEOUT_MS = 4000

async function getJson(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: 86400 },
    })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

const clean = (v: string | null, max: number) => (v ?? '').trim().slice(0, max)

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams
  const land = q.get('land')
  const straat = clean(q.get('straat'), 80)
  const huisnummer = clean(q.get('huisnummer'), 10)
  const wantsCheck = Boolean(straat && huisnummer)

  if (land === 'BE') {
    const postcode = clean(q.get('postcode'), 4)
    if (!/^\d{4}$/.test(postcode)) return NextResponse.json({ error: 'postcode' }, { status: 400 })
    const entry = BE[postcode]
    if (!entry) return NextResponse.json({ places: [], unknownPostcode: true })

    let check: 'ok' | 'notFound' | 'unknown' | undefined
    if (wantsCheck) {
      if (entry.r !== 'F') check = 'unknown'
      else {
        const url = `https://api.basisregisters.vlaanderen.be/v2/adressen?${new URLSearchParams({ postcode, straatnaam: straat, huisnummer, limit: '1' })}`
        const data = await getJson(url)
        check = !data ? 'unknown' : Array.isArray(data.adressen) && data.adressen.length > 0 ? 'ok' : 'notFound'
      }
    }
    return NextResponse.json({ places: entry.n, ...(check ? { check } : {}) })
  }

  if (land === 'NL') {
    const postcode = clean(q.get('postcode'), 7).replace(/\s+/g, '').toUpperCase()
    if (!/^\d{4}[A-Z]{2}$/.test(postcode)) return NextResponse.json({ error: 'postcode' }, { status: 400 })
    const pdok = (query: string) =>
      getJson(
        `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?${new URLSearchParams({
          q: query,
          fq: 'type:adres',
          rows: '1',
          fl: 'straatnaam,woonplaatsnaam',
        })}`,
      )
    const base = await pdok(`postcode:${postcode}`)
    const doc = base?.response?.docs?.[0]
    if (!base) return NextResponse.json({ places: [], ...(wantsCheck ? { check: 'unknown' } : {}) })
    if (!doc) return NextResponse.json({ places: [], unknownPostcode: true })

    let check: 'ok' | 'notFound' | 'unknown' | undefined
    if (wantsCheck) {
      // Huisnummer met toevoeging (12A, 12-2): enkel het nummer controleren.
      const number = huisnummer.match(/^\d+/)?.[0]
      if (!number) check = 'notFound'
      else {
        const withNumber = await pdok(`postcode:${postcode} and huisnummer:${number}`)
        check = !withNumber ? 'unknown' : withNumber.response?.numFound > 0 ? 'ok' : 'notFound'
      }
    }
    return NextResponse.json({ places: [doc.woonplaatsnaam], street: doc.straatnaam, ...(check ? { check } : {}) })
  }

  return NextResponse.json({ error: 'land' }, { status: 400 })
}
