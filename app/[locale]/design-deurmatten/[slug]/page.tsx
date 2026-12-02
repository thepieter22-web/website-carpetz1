import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { useMessages, useTranslations } from 'next-intl'
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { DesignConfigurator } from '@/components/design-mats/design-configurator'
import { DesignCard } from '@/components/design-mats/collection-grid'
import { useCollectionLabels, useDesignCards } from '@/components/design-mats/card-data'
import { DESIGN_MATS, designMatFromPrice, getDesignMat } from '@/lib/design-mats'
import { pageMetadata } from '@/lib/seo'
import { locales } from '@/i18n'
import { SITE_URL, getLocalizedPath } from '@/routing'

type Props = { params: { locale: string; slug: string } }

/** Zichtbaar pad van een design in een taal, bv. /paillassons-design/hypnose (fr). */
const designPath = (locale: string, slug: string) => `${getLocalizedPath(locale, '/design-deurmatten')}/${slug}`

export function generateStaticParams() {
  return locales.flatMap((locale) => DESIGN_MATS.map((d) => ({ locale, slug: d.slug })))
}

export async function generateMetadata({ params: { locale, slug } }: Props): Promise<Metadata> {
  const design = getDesignMat(slug)
  if (!design) return {}
  const t = await getTranslations({ locale, namespace: 'DesignMats' })
  const title = t('meta.detailTitle', { name: design.name })
  const description = t('meta.detailDescription', { description: t(`designs.${design.slug}.description` as 'designs.kubik.description') })
  const base = pageMetadata(locale, '/design-deurmatten', {
    title,
    description,
    images: [{ url: design.colors[0].image, alt: design.name }],
  })
  // Canonical en hreflang voor deze detailpagina (vertaald pad + slug).
  const url = (l: string) => `/${l}${designPath(l, slug)}`
  return {
    title: { absolute: title },
    description,
    ...base,
    alternates: {
      canonical: url(locale),
      languages: { ...Object.fromEntries(locales.map((l) => [l, url(l)])), 'x-default': url('nl') },
    },
    openGraph: { ...base.openGraph, url: url(locale) },
  }
}

export default function DesignMatPage({ params: { locale, slug } }: Props) {
  unstable_setRequestLocale(locale)
  const design = getDesignMat(slug)
  if (!design) notFound()

  const t = useTranslations('DesignMats')
  const colors = (useMessages() as unknown as { DesignMats: { colors: Record<string, string> } }).DesignMats.colors
  const labels = useCollectionLabels()
  const others = useDesignCards(DESIGN_MATS.filter((d) => d.slug !== slug).slice(0, 4))
  const description = t(`designs.${design.slug}.description` as 'designs.kubik.description')
  const styleLabel = t(`styles.${design.style}`)
  const specs = t.raw('detail.specs') as { label: string; value: string }[]

  const colorLabels = Object.fromEntries(design.colors.map((c) => [c.id, colors[c.id] ?? c.id]))
  const alts = Object.fromEntries(
    design.colors.map((c) => {
      const values = { name: design.name, color: colorLabels[c.id] }
      return [c.id, [t('detail.productAlt', values), t('detail.detailAlt', values), t('detail.backAlt', values)]]
    }),
  ) as Record<string, [string, string, string]>

  // Product + aanbod ("vanaf"-prijs incl. btw) voor Google.
  const product = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${design.name} – ${t('detail.eyebrow')}`,
    description,
    image: design.colors.flatMap((c) => [c.image, c.detail]).map((src) => `${SITE_URL}${src}`),
    brand: { '@type': 'Brand', name: 'Carpetz' },
    category: t('breadcrumb'),
    url: `${SITE_URL}/${locale}${designPath(locale, slug)}`,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'EUR',
      lowPrice: designMatFromPrice().toFixed(2),
      offerCount: design.colors.length,
      availability: 'https://schema.org/InStock',
    },
  }

  return (
    <>
      <SiteHeader />
      <main>
        <div className="bg-primary text-primary-foreground">
          <div className="mx-auto max-w-7xl px-4 pb-1 pt-4 sm:px-6 lg:px-8">
            <Breadcrumbs
              items={[{ label: t('breadcrumb'), href: '/design-deurmatten' }, { label: design.name }]}
              currentPath={designPath(locale, slug)}
            />
          </div>
        </div>

        {/* overflow-x-clip (geen hidden): de mat in de hoek mag over de rand, de voorvertoning blijft sticky. */}
        <section className="overflow-x-clip">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
            <DesignConfigurator
              design={design}
              colorLabels={colorLabels}
              alts={alts}
              info={
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{t('detail.eyebrow')}</p>
                  <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">{design.name}</h1>
                  <p className="mt-3 inline-flex rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest">
                    <span className="sr-only">{t('detail.styleLabel')}: </span>
                    {styleLabel}
                  </p>
                  <p className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">{description}</p>
                </div>
              }
            />
          </div>
        </section>

        {/* Materiaal en eigenschappen */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
            <h2 className="font-serif text-2xl font-semibold leading-tight sm:text-3xl">{t('detail.specsTitle')}</h2>
            <dl className="mt-6 divide-y divide-border border-y border-border">
              {specs.map((spec) => (
                <div key={spec.label} className="grid grid-cols-1 gap-1 py-3 text-sm sm:grid-cols-3">
                  <dt className="font-semibold">{spec.label}</dt>
                  <dd className="text-muted-foreground sm:col-span-2">{spec.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm font-medium">{t('material.indoorOnly')}</p>
          </div>
        </section>

        {/* Andere designs */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <h2 className="font-serif text-2xl font-semibold leading-tight sm:text-3xl">{t('detail.othersTitle')}</h2>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {others.map((d) => (
                <li key={d.slug}>
                  <DesignCard design={d} labels={labels} />
                </li>
              ))}
            </ul>
          </div>
        </section>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(product) }} />
      </main>
      <SiteFooter />
    </>
  )
}
