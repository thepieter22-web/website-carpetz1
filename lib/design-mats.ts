/**
 * Collectie design deurmatten (binnenmatten voor particulieren, op maat, met print).
 * Hier staan enkel eigenschappen en foto's; alle teksten (beschrijving, kleurnamen) staan in
 * messages/*.json onder `DesignMats.designs` en `DesignMats.colors` (zoals MatTypes bij de logomatten).
 */
import { calculatePrice, ORDER_LIMITS, PRICING, SHIPPING_EXCL_VAT, type MatConfig, type Backing, type Placement } from '@/lib/mat-config'
import { DESIGN_MAT_CROPS, DESIGN_MAT_PRINT_FLATS } from '@/lib/design-mat-crops'

/** 'pattern' = patroonmat: een herhalend motief dat op elke maat doorloopt (eigen filter in de collectie). */
export type DesignMatStyle = 'pattern' | 'graphic' | 'botanical' | 'retro' | 'minimal' | 'playful'
export const DESIGN_MAT_STYLES: DesignMatStyle[] = ['pattern', 'graphic', 'botanical', 'retro', 'minimal', 'playful']

/**
 * Print: één vast beeld, vergroot tot de gekozen maat.
 * Patroon: het motief herhaalt (zelfde grootte op elke maat), dus ook grote of uitzonderlijke maten.
 */
export type DesignMatKind = 'print' | 'pattern'

export type DesignMatColor = {
  /** Sleutel van de kleurnaam in DesignMats.colors. */
  id: string
  /** Kleur van het bolletje. */
  hex: string
  /** Productfoto (volledige mat). */
  image: string
  /** Close-up van de print: ook de bron voor de live voorvertoning. */
  detail: string
  /** Omgeslagen hoek met de rubberen rug (nog niet voor elke kleur beschikbaar). */
  back?: string
}

export type DesignMat = {
  slug: string
  /** Merknaam van het design (niet vertalen). */
  name: string
  kind: DesignMatKind
  style: DesignMatStyle
  colors: DesignMatColor[]
  /** Extra sfeerbeelden (naast de foto's per kleur). Leeg = de productfoto's volstaan. */
  moodImages: string[]
  featured: boolean
  isNew: boolean
}

const IMG = '/images/design-deurmatten/design-deurmat-'
const PATTERN_IMG = '/images/design-deurmatten/patroon-deurmat-'
const color = (slug: string, id: string, hex: string): DesignMatColor => ({
  id,
  hex,
  image: `${IMG}${slug}-${id}.webp`,
  detail: `${IMG}${slug}-${id}-detail.webp`,
  back: `${IMG}${slug}-${id}-rug.webp`,
})
const patternColor = (slug: string, id: string, hex: string): DesignMatColor => ({
  id,
  hex,
  image: `${PATTERN_IMG}${slug}-${id}.webp`,
  detail: `${PATTERN_IMG}${slug}-${id}-detail.webp`,
})
const design = (
  slug: string,
  name: string,
  style: DesignMatStyle,
  colors: [string, string][],
  flags: { featured?: boolean; isNew?: boolean } = {},
): DesignMat => ({
  slug,
  name,
  kind: 'print',
  style,
  colors: colors.map(([id, hex]) => color(slug, id, hex)),
  moodImages: [],
  featured: flags.featured ?? false,
  isNew: flags.isNew ?? false,
})

const pattern = (slug: string, name: string, colors: [string, string][], flags: { featured?: boolean } = {}): DesignMat => ({
  slug,
  name,
  kind: 'pattern',
  style: 'pattern',
  colors: colors.map(([id, hex]) => patternColor(slug, id, hex)),
  moodImages: [],
  featured: flags.featured ?? false,
  isNew: true,
})

/** Volgorde = "Uitgelicht". */
export const DESIGN_MATS: DesignMat[] = [
  // Neutrale patroonmatten bovenaan: rustige tinten (elke maat, het motief loopt door).
  pattern('luna', 'Luna', [['antraciet', '#454040'], ['taupe', '#8f857e']], { featured: true }),
  pattern('losanga', 'Losanga', [['terracotta', '#93614d'], ['zand', '#a1825b']], { featured: true }),
  pattern('quadro', 'Quadro', [['salie', '#51574a'], ['terracotta', '#977057']], { featured: true }),
  pattern('arco', 'Arco', [['grijsblauw', '#5c666d'], ['salie', '#595e52'], ['chocolade', '#5d3f30']], { featured: true }),
  pattern('freccia', 'Freccia', [['geel-groen', '#43543f']], { featured: true }),
  design('hypnose', 'Hypnose', 'retro', [['framboos', '#8b2942'], ['olijf', '#5c6b2e']], { featured: true, isNew: true }),
  design('kubik', 'Kubik', 'graphic', [['blauw-rood', '#1e3a5f']], { featured: true }),
  design('tropicana', 'Tropicana', 'botanical', [['perzik', '#f2b49a']], { featured: true }),
  design('riviera', 'Riviera', 'retro', [['marine', '#1f3f75']], { featured: true }),
  design('myosotis', 'Myosotis', 'botanical', [['nachtblauw', '#2a3f8f']], { featured: true }),
  design('terra', 'Terra', 'minimal', [['terracotta', '#c66b3d']], { isNew: true }),
  design('nouveau', 'Nouveau', 'botanical', [['korenbloem', '#2f5bb7']], { isNew: true }),
  design('toco', 'Toco', 'playful', [['tropisch', '#1d2a5a']], { isNew: true }),
  design('indigo', 'Indigo', 'botanical', [['indigo', '#1f3a7a']]),
  design('chevron', 'Chevron', 'retro', [['oranje-blauw', '#e87722']]),
  design('argyle', 'Argyle', 'retro', [['zonsondergang', '#c2414b']]),
  design('bloom', 'Bloom', 'graphic', [['framboos', '#d93a5b']]),
  design('safari', 'Safari', 'playful', [['karamel', '#8a4b22']], { isNew: true }),
  design('jaguar', 'Jaguar', 'playful', [['jungle', '#3f5a2a']]),
  design('coral', 'Coral', 'minimal', [['bordeaux', '#6e1c1c']]),
  design('disco', 'Disco', 'retro', [['pastel', '#d9a0a8']], { isNew: true }),
  design('marina', 'Marina', 'playful', [['zand', '#d9c2a6']]),
  design('sirena', 'Sirena', 'graphic', [['groen', '#1f4a2e']]),
  design('diabolo', 'Diabolo', 'minimal', [['oudroze', '#8c1d3a']]),
  design('zebra', 'Zebra', 'playful', [['blush', '#b07ab5']]),
  // Patroonmatten: elke maat, het motief loopt door.
  pattern('arlequin', 'Arlequin', [['bordeaux-roze', '#8b1a2e'], ['chocolade', '#5a2e1c'], ['aubergine-zalm', '#4a1f2a']], { featured: true }),
  pattern('rombo', 'Rombo', [['bordeaux-roze', '#7a1428'], ['koraal', '#e8705f'], ['marine-goud', '#1f2f7a']]),
  pattern('lido', 'Lido', [['chocolade-roze', '#4a2418'], ['groen-roze', '#2e9a2e']]),
  pattern('fiore', 'Fiore', [['oudroze', '#8a4a44'], ['koraal', '#7d1d2c'], ['bordeaux-roze', '#f0c8c8']]),
  pattern('damier', 'Damier', [['framboos-oranje', '#8a1438'], ['groen-roze', '#f08cc0'], ['karamel', '#b5705a']], { featured: true }),
  pattern('mulino', 'Mulino', [['koraal', '#c0392b'], ['bordeaux-roze', '#8a1a2a'], ['chocolade', '#3e2530']]),
  pattern('ikat', 'Ikat', [['marine-geel', '#1f2f6e'], ['petrol', '#1a6a80']]),
  pattern('oliva', 'Oliva', [['olijf-oranje', '#6b7a2a'], ['roze-blauw', '#d86aa8'], ['oranje-bruin', '#d06020']]),
  pattern('onda', 'Onda', [['bordeaux-roze', '#8a1a2a'], ['blauw', '#1f2f7a'], ['terracotta', '#b5542a']], { featured: true }),
  pattern('cesta', 'Cesta', [['karamel-paars', '#a0602a'], ['geel-blauw', '#3a78d0'], ['roze-blauw', '#2e4a6e']]),
  pattern('cubo', 'Cubo', [['koraal', '#e8705f'], ['rood-antraciet', '#b5432a'], ['lila-bruin', '#c8b0c8']]),
  pattern('confetti', 'Confetti', [['lila', '#b8a0e0'], ['oranje', '#c0501a'], ['perzik', '#e8a878']]),
]

/**
 * Patroonmatten: hoe breed de mat op de productfoto in werkelijkheid is (cm). Bepaalt hoe groot het
 * motief op de mat staat; op elke andere maat blijft het motief even groot en herhaalt het.
 * AANNAME: de foto toont een mat van 60 cm breed; aanpassen als het motief groter/kleiner gedrukt wordt.
 */
export const PATTERN_PHOTO_WIDTH_CM = 60

export function getDesignMat(slug: string) {
  return DESIGN_MATS.find((d) => d.slug === slug)
}

/** Kwaliteit en prijslogica: dezelfde als de logomat Carpetz Studio (100% polyamide, beste print). */
export const DESIGN_MAT_SUBTYPE: MatConfig['indoorSubtype'] = 'studio'

/** Voorgestelde maten (diepte × breedte in cm, zoals op de doos); de mat ligt liggend voor de deur. */
export const DESIGN_MAT_SIZES = [
  { depth: 40, width: 60 },
  { depth: 50, width: 80 },
  { depth: 60, width: 90 },
  { depth: 80, width: 120 },
] as const

/** Zelfde min./max. als de logomat-configurator en de winkelwagen. */
export const DESIGN_MAT_LIMITS = ORDER_LIMITS.size

/** Gratis stalen: maximum aantal per aanvraag en of ze gratis zijn (bepaalt ook de teksten). */
export const DESIGN_MAT_SAMPLES = { max: 3, free: true } as const

/** MatConfig voor de bestaande prijsberekening, het prijsoverzicht en de 3D/AR-weergave. */
export function designMatConfig(
  width: number,
  depth: number,
  rubberBorder: boolean,
  placement: Placement = 'floor',
  backing: Backing = 'vinyl',
): MatConfig {
  return {
    type: 'indoor',
    indoorSubtype: DESIGN_MAT_SUBTYPE,
    outdoorSubtype: 'grip',
    placement,
    backing,
    // Altijd rechtop, zoals op de productfoto (de voorvertoning en de 3D-weergave volgen dit).
    orientation: 'portrait',
    rubberBorder,
    size: { width, height: depth, isCustom: !DESIGN_MAT_SIZES.some((s) => s.width === width && s.depth === depth) },
    colorCode: '',
    logo: { file: null, dataUrl: null, position: { x: 0.5, y: 0.5 }, scale: 1, rotation: 0 },
    quantity: 1,
    logoColors: 1,
    texts: [],
  }
}

/**
 * "Vanaf"-prijs incl. btw: de kleinste voorgestelde maat.
 * Design deurmatten worden "gratis" verzonden: de verzendkost zit in de prijs die de klant ziet
 * (zelfde afronding als het totaal in de winkelwagen en bij de checkout).
 */
export function designMatFromPrice() {
  const { width, depth } = DESIGN_MAT_SIZES[0]
  const { subtotal } = calculatePrice(designMatConfig(width, depth, false))
  const round = (n: number) => Math.round(n * 100) / 100
  const vat = round(round(subtotal * PRICING.vat) + round(SHIPPING_EXCL_VAT * PRICING.vat))
  return round(subtotal + SHIPPING_EXCL_VAT + vat)
}

/**
 * Bron voor het drukbestand van een design deurmat zonder patroon ("<slug>-<kleur>"):
 * het originele ontwerp als dat er is, anders de productfoto (enkel het deel met de mat).
 * Net als de voorvertoning: de afbeelding vult de mat zonder te vervormen (overschot valt weg).
 */
export function designMatPrintSource(key: string): { src: string; crop: [number, number, number, number] | null; original: boolean } | null {
  for (const mat of DESIGN_MATS) {
    if (mat.kind === 'pattern') continue
    const c = mat.colors.find((col) => `${mat.slug}-${col.id}` === key)
    if (!c) continue
    const flat = DESIGN_MAT_PRINT_FLATS[key]
    if (flat) return { src: `/images/design-deurmatten/druk/${flat}`, crop: null, original: true }
    return { src: c.image, crop: DESIGN_MAT_CROPS[key] ?? null, original: false }
  }
  return null
}
