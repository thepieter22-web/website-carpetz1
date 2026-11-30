/**
 * Collectie design deurmatten (binnenmatten voor particulieren, op maat, met print).
 * Hier staan enkel eigenschappen en foto's; alle teksten (beschrijving, kleurnamen) staan in
 * messages/*.json onder `DesignMats.designs` en `DesignMats.colors` (zoals MatTypes bij de logomatten).
 */
import { calculatePrice, ORDER_LIMITS, PRICING, type MatConfig } from '@/lib/mat-config'

export type DesignMatStyle = 'graphic' | 'botanical' | 'retro' | 'minimal' | 'playful'
export const DESIGN_MAT_STYLES: DesignMatStyle[] = ['graphic', 'botanical', 'retro', 'minimal', 'playful']

export type DesignMatColor = {
  /** Sleutel van de kleurnaam in DesignMats.colors. */
  id: string
  /** Kleur van het bolletje. */
  hex: string
  /** Productfoto (volledige mat). */
  image: string
  /** Close-up van de print: ook de bron voor de live voorvertoning. */
  detail: string
  /** Omgeslagen hoek met de rubberen rug. */
  back: string
}

export type DesignMat = {
  slug: string
  /** Merknaam van het design (niet vertalen). */
  name: string
  style: DesignMatStyle
  colors: DesignMatColor[]
  /** Extra sfeerbeelden (naast de foto's per kleur). Leeg = de productfoto's volstaan. */
  moodImages: string[]
  featured: boolean
  isNew: boolean
}

const IMG = '/images/design-deurmatten/design-deurmat-'
const color = (slug: string, id: string, hex: string): DesignMatColor => ({
  id,
  hex,
  image: `${IMG}${slug}-${id}.webp`,
  detail: `${IMG}${slug}-${id}-detail.webp`,
  back: `${IMG}${slug}-${id}-rug.webp`,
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
  style,
  colors: colors.map(([id, hex]) => color(slug, id, hex)),
  moodImages: [],
  featured: flags.featured ?? false,
  isNew: flags.isNew ?? false,
})

/** Volgorde = "Uitgelicht". */
export const DESIGN_MATS: DesignMat[] = [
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
]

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
export function designMatConfig(width: number, depth: number, rubberBorder: boolean): MatConfig {
  return {
    type: 'indoor',
    indoorSubtype: DESIGN_MAT_SUBTYPE,
    outdoorSubtype: 'grip',
    placement: 'floor',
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

/** "Vanaf"-prijs incl. btw: de kleinste voorgestelde maat, zelfde berekening als de logomat. */
export function designMatFromPrice() {
  const { width, depth } = DESIGN_MAT_SIZES[0]
  const { unitPrice } = calculatePrice(designMatConfig(width, depth, false))
  return Math.round(unitPrice * (1 + PRICING.vat) * 100) / 100
}
