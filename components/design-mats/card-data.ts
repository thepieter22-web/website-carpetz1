import { useMessages, useTranslations } from 'next-intl'
import { usePriceFormatter } from '@/lib/format'
import { DESIGN_MAT_STYLES, DESIGN_MATS, designMatFromPrice, type DesignMat } from '@/lib/design-mats'
import type { CollectionLabels, DesignCardData } from './collection-grid'

/**
 * Vertaalde gegevens voor de productkaarten (server-side), zodat de client-component
 * geen eigen vertalingen nodig heeft.
 */
export function useDesignCards(designs: DesignMat[] = DESIGN_MATS): DesignCardData[] {
  const t = useTranslations('DesignMats')
  const colors = (useMessages() as unknown as { DesignMats: { colors: Record<string, string> } }).DesignMats.colors
  const fromPrice = designMatFromPrice()
  return designs.map((d) => ({
    slug: d.slug,
    name: d.name,
    style: d.style,
    styleLabel: t(`styles.${d.style}`),
    isNew: d.isNew,
    anySize: d.kind === 'pattern',
    order: DESIGN_MATS.indexOf(d),
    fromPrice,
    colors: d.colors.map((c) => ({ id: c.id, label: colors[c.id] ?? c.id, hex: c.hex, image: c.image, detail: c.detail })),
  }))
}

export function useCollectionLabels(): CollectionLabels {
  const t = useTranslations('DesignMats')
  const price = usePriceFormatter()
  return {
    styles: {
      all: t('styles.all'),
      ...Object.fromEntries(DESIGN_MAT_STYLES.map((s) => [s, t(`styles.${s}`)])),
    } as CollectionLabels['styles'],
    filterLabel: t('grid.filterLabel'),
    sortLabel: t('grid.sortLabel'),
    sort: { featured: t('grid.sort.featured'), priceAsc: t('grid.sort.priceAsc'), newest: t('grid.sort.newest') },
    from: t('grid.from', { price: price(designMatFromPrice()) }),
    inclVat: t('grid.inclVat'),
    newBadge: t('grid.new'),
    anySizeBadge: t('grid.anySize'),
    // Sjabloon: {name} en {color} vult de kaart zelf in.
    showColor: t('grid.showColor', { name: '{name}', color: '{color}' }),
  }
}
