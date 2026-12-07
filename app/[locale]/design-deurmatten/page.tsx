import type { Metadata } from 'next'
import Image from 'next/image'
import { useMessages, useTranslations } from 'next-intl'
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server'
import { ArrowRight, Check, Palette, Ruler, Truck, type LucideIcon } from 'lucide-react'
import { Link } from '@/navigation'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { PageHero } from '@/components/page-hero'
import { AmbientVideo } from '@/components/ambient-video'
import { InstagramFan, type InstagramPost } from '@/components/design-mats/instagram-fan'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { Faq, type FaqItem } from '@/components/faq'
import { QuoteBand } from '@/components/quote-band'
import { ReviewsCarousel, type Review } from '@/components/reviews-carousel'
import { CollectionGrid } from '@/components/design-mats/collection-grid'
import { MeasureDialog } from '@/components/design-mats/measure-dialog'
import { SamplesForm } from '@/components/design-mats/samples-form'
import { useDesignCards, useCollectionLabels } from '@/components/design-mats/card-data'
import { DESIGN_MAT_LIMITS, DESIGN_MAT_SAMPLES, DESIGN_MAT_SIZES, DESIGN_MATS, designMatFromPrice } from '@/lib/design-mats'
import { usePriceFormatter } from '@/lib/format'
import { pageMetadata } from '@/lib/seo'
import { SITE_URL, absoluteUrl } from '@/routing'

type Props = { params: { locale: string } }

const PATH = '/design-deurmatten'
const HERO_IMAGE = '/images/design-deurmatten/design-deurmat-hypnose-framboos-detail.webp'
const MATERIAL_IMAGE = '/images/design-deurmatten/design-deurmat-kubik-blauw-rood-detail.webp'
const OG_IMAGE = '/images/design-deurmatten/design-deurmat-kubik-blauw-rood.webp'

/** Voorbeeldreviews zijn placeholders: nooit tonen in productie (TODO: echte reviews). */
const REVIEWS_ARE_REAL = false
const SHOW_REVIEWS = REVIEWS_ARE_REAL || process.env.VERCEL_ENV !== 'production'

/**
 * Instagram-waaier in de bovenste band. De posts zijn voorbeelden: in productie staat daar het kattenfilmpje
 * tot er echte posts zijn (TODO: echte posts + toestemming, dan INSTAGRAM_IS_REAL = true).
 */
const INSTAGRAM_IS_REAL = false
const SHOW_INSTAGRAM = INSTAGRAM_IS_REAL || process.env.VERCEL_ENV !== 'production'
const INSTAGRAM_IMAGES = [
  '/images/design-deurmatten/kat-op-deurmat-poster.webp',
  '/images/design-deurmatten/design-deurmat-jaguar-jungle-detail.webp',
  '/images/design-deurmatten/design-deurmat-terra-terracotta-detail.webp',
  '/images/design-deurmatten/design-deurmat-bloom-framboos-detail.webp',
]
type InstagramPostText = Omit<InstagramPost, 'image' | 'likes'> & { likes: number }

const HOW_ICONS: LucideIcon[] = [Palette, Ruler, Truck]

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'DesignMats.meta' })
  return {
    title: { absolute: t('title') },
    description: t('description'),
    ...pageMetadata(locale, PATH, {
      title: t('title'),
      description: t('description'),
      images: [{ url: OG_IMAGE, alt: t('ogAlt') }],
    }),
  }
}

/** Knop in de stijl van de Cta-component, voor een anker op dezelfde pagina. */
function AnchorButton({ href, children, light = false }: { href: string; children: React.ReactNode; light?: boolean }) {
  return (
    <a
      href={href}
      className={
        light
          ? 'group inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-primary-foreground/40 px-6 py-3.5 text-sm font-medium uppercase tracking-wide text-primary-foreground transition-all hover:bg-primary-foreground hover:text-primary'
          : 'group inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-accent bg-accent px-6 py-3.5 text-sm font-medium uppercase tracking-wide text-accent-foreground transition-all hover:brightness-105'
      }
    >
      {children}
      {!light && <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />}
    </a>
  )
}

export default function DesignMatsPage({ params: { locale } }: Props) {
  unstable_setRequestLocale(locale)
  const t = useTranslations('DesignMats')
  const formatPrice = usePriceFormatter()
  const messages = useMessages() as unknown as { DesignMats: { colors: Record<string, string> } }
  const cards = useDesignCards()
  const labels = useCollectionLabels()
  const free = String(DESIGN_MAT_SAMPLES.free)

  // FAQ-antwoorden met {min}/{max} (maten) of enkel {max} (stalen) uit de configuratie invullen.
  const fill = (text: string) =>
    text.includes('{min}')
      ? text.replace('{min}', String(DESIGN_MAT_LIMITS.min)).replace('{max}', String(DESIGN_MAT_LIMITS.max))
      : text.replace('{max}', String(DESIGN_MAT_SAMPLES.max))
  const faq = (t.raw('faq.items') as FaqItem[]).map((item) => ({ q: item.q, a: fill(item.a) }))
  const reviews = t.raw('reviews.items') as Review[]

  const sampleOptions = DESIGN_MATS.flatMap((d) =>
    d.colors.map((c) => ({
      key: `${d.slug}:${c.id}`,
      slug: d.slug,
      name: d.name,
      colorLabel: messages.DesignMats.colors[c.id] ?? c.id,
      image: c.image,
    })),
  )

  // Collectie als ItemList voor Google.
  const listUrl = absoluteUrl(locale, PATH)
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t('collection.itemListName'),
    itemListElement: DESIGN_MATS.map((d, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${listUrl}/${d.slug}`,
      name: d.name,
      image: `${SITE_URL}${d.colors[0].image}`,
    })),
  }

  return (
    <>
      <SiteHeader />
      <main>
        <PageHero
          eyebrow={t('hero.eyebrow')}
          title={t('hero.title')}
          intro={t('hero.intro')}
          // Vanafprijs = kleinste voorgestelde maat, incl. btw en levering (zelfde berekening als de configurator).
          priceBadge={{ label: t('hero.fromPrice'), price: formatPrice(designMatFromPrice()) }}
          introNote={t('hero.fromPriceNote', { depth: DESIGN_MAT_SIZES[0].depth, width: DESIGN_MAT_SIZES[0].width })}
          image={HERO_IMAGE}
          imageAlt={t('hero.imageAlt')}
          breadcrumbs={<Breadcrumbs items={[{ label: t('breadcrumb') }]} currentPath={PATH} />}
          media={
            SHOW_INSTAGRAM ? (
              <InstagramFan
                badge={INSTAGRAM_IS_REAL ? undefined : t('instagram.badge')}
                posts={(t.raw('instagram.posts') as InstagramPostText[]).map((post, i) => ({
                  ...post,
                  image: INSTAGRAM_IMAGES[i],
                  likes: t('instagram.likes', { count: post.likes }),
                }))}
              />
            ) : (
            <div className="relative aspect-video overflow-hidden rounded-sm border border-primary-foreground/15 shadow-2xl">
              <AmbientVideo
                src="/videos/design-deurmat"
                poster="/images/design-deurmatten/kat-op-deurmat-poster.webp"
                alt={t('hero.videoAlt')}
                sizes="(min-width: 1024px) 640px, 100vw"
              />
            </div>
            )
          }
          actions={
            <>
              <AnchorButton href="#collectie">{t('hero.ctaCollection')}</AnchorButton>
              <AnchorButton href="#stalen" light>
                {t('hero.ctaSamples', { free })}
              </AnchorButton>
            </>
          }
        />

        {/* Collectie */}
        <section id="collectie" className="scroll-mt-24">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('collection.title')}</h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground text-pretty">{t('collection.text')}</p>
            <div className="mt-10">
              <CollectionGrid designs={cards} labels={labels} />
            </div>
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
        </section>

        {/* Zo werkt het */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('how.title')}</h2>
            <ol className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {(t.raw('how.steps') as { title: string; text: string }[]).map((step, i) => {
                const Icon = HOW_ICONS[i] ?? Palette
                return (
                  <li key={step.title} className="rounded-sm border border-border bg-card p-6">
                    <span className="inline-flex size-12 items-center justify-center rounded-full bg-accent/15 text-accent">
                      <Icon className="size-6" />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold">
                      <span className="mr-2 text-accent">{i + 1}.</span>
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                    {i === 1 && (
                      <div className="mt-3">
                        <MeasureDialog />
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        {/* Materiaal & kwaliteit */}
        <section className="border-t border-border">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-20">
            <div>
              <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('material.title')}</h2>
              <ul className="mt-6 space-y-3">
                {(t.raw('material.points') as string[]).map((point) => (
                  <li key={point} className="flex gap-3 text-base leading-relaxed text-muted-foreground">
                    <Check className="mt-1 size-5 shrink-0 text-accent" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
              <p className="mt-6 rounded-sm border-l-4 border-accent bg-accent/10 px-4 py-3 text-sm font-medium">{t('material.indoorOnly')}</p>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-sm">
              <Image src={MATERIAL_IMAGE} alt={t('material.imageAlt')} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
          </div>
        </section>

        {/* Stalen */}
        <section id="stalen" className="scroll-mt-24 bg-primary text-primary-foreground">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-2xl">
              <span className="block h-1 w-12 rounded-full bg-accent" aria-hidden="true" />
              <h2 className="mt-5 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('samples.title')}</h2>
              <p className="mt-4 text-base leading-relaxed text-primary-foreground/80 text-pretty">
                {DESIGN_MAT_SAMPLES.free ? t('samples.text') : t('samples.textPaid')}
              </p>
            </div>
            <div className="mt-10">
              <SamplesForm options={sampleOptions} />
            </div>
          </div>
        </section>

        {/* Reviews (placeholders, enkel buiten productie) */}
        {SHOW_REVIEWS && (
          <ReviewsCarousel
            reviews={reviews.map((r) => ({ ...r, quote: t('reviews.quoted', { quote: r.quote }) }))}
            labels={{
              eyebrow: t('reviews.eyebrow'),
              previous: t('reviews.previous'),
              next: t('reviews.next'),
              goTo: reviews.map((_, i) => t('reviews.goTo', { number: i + 1 })),
            }}
          />
        )}

        {/* Kruisverwijzing naar de logomat */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <div>
              <h2 className="font-serif text-2xl font-semibold leading-tight sm:text-3xl">{t('crossSell.title')}</h2>
              <p className="mt-2 text-base text-muted-foreground">{t('crossSell.text')}</p>
            </div>
            <Link
              href="/logomat#configurator"
              className="group inline-flex min-h-12 shrink-0 items-center gap-2 text-sm font-semibold uppercase tracking-widest text-foreground"
            >
              {t('crossSell.cta')}
              <ArrowRight className="size-4 text-accent transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </section>

        <Faq title={t('faq.title')} items={faq} />

        {/* SEO-tekst */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <h2 className="font-serif text-2xl font-semibold leading-tight text-balance sm:text-3xl">{t('seo.title')}</h2>
            <div className="mt-6 gap-10 text-sm leading-relaxed text-muted-foreground md:columns-2">
              {(t.raw('seo.paragraphs') as string[]).map((p) => (
                <p key={p} className="mb-4 break-inside-avoid text-pretty">
                  {p}
                </p>
              ))}
            </div>
          </div>
        </section>

        <QuoteBand
          title={t('closing.title')}
          text={t('closing.text')}
          actions={
            <>
              <a
                href="#collectie"
                className="inline-flex min-h-12 items-center justify-center rounded-sm border border-primary bg-primary px-6 py-3.5 text-sm font-medium uppercase tracking-wide text-primary-foreground transition-all hover:bg-primary/90"
              >
                {t('closing.ctaCollection')}
              </a>
              <a
                href="#stalen"
                className="inline-flex min-h-12 items-center justify-center rounded-sm border border-foreground/25 px-6 py-3.5 text-sm font-medium uppercase tracking-wide transition-all hover:bg-foreground hover:text-background"
              >
                {t('hero.ctaSamples', { free })}
              </a>
            </>
          }
        />
      </main>
      <SiteFooter />
    </>
  )
}
