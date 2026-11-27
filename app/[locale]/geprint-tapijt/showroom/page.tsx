import type { Metadata } from 'next'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server'
import {
  ArrowRight,
  Armchair,
  CalendarClock,
  Car,
  ChefHat,
  DoorOpen,
  Dumbbell,
  Factory,
  LayoutGrid,
  Route,
  Sofa,
  type LucideIcon,
} from 'lucide-react'
import { Link } from '@/navigation'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { PageHero } from '@/components/page-hero'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { ProductBar } from '@/components/product-bar'
import { OccasionTabs } from '@/components/occasion-tabs'
import { Faq, type FaqItem } from '@/components/faq'
import { QuoteBand } from '@/components/quote-band'
import { CheckList, type TitleText } from '@/components/event-sections'
import { SectorCards } from '@/components/printed-sector'
import { pageMetadata } from '@/lib/seo'

type Props = { params: { locale: string } }

const PATH = '/geprint-tapijt/showroom'

const HERO_IMAGE = '/images/showroom-auto-presentatiemat.webp'
const INTRO_IMAGE = '/images/showroom-loper-ramen-deuren.webp'
const OG_IMAGE = '/images/showroom-og.jpg'

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'Meta.printedShowroom' })
  return {
    title: t('title'),
    description: t('description'),
    ...pageMetadata(locale, PATH, {
      title: t('title'),
      description: t('description'),
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: t('ogImageAlt') }],
    }),
  }
}

/** Toepassingen in de showroom: zones, looppaden, actiezones, zithoeken, entree. */
const USE_ICONS: LucideIcon[] = [LayoutGrid, Route, CalendarClock, Sofa, DoorOpen]

/** Tabbladen per type showroom; `id` is ook het anker in de URL (bv. #automotive). */
const SECTORS = [
  { key: 'automotive', icon: Car },
  { key: 'kitchen', icon: ChefHat },
  { key: 'furniture', icon: Armchair },
  { key: 'b2b', icon: Factory },
  { key: 'sport', icon: Dumbbell },
] as const

/** Foto per tabblad (optioneel); `alt` is een sleutel in PrintedShowroom. */
const SECTOR_IMAGES: Partial<Record<(typeof SECTORS)[number]['key'], { src: string; alt: 'heroImageAlt' | 'introImageAlt' }>> = {
  automotive: { src: HERO_IMAGE, alt: 'heroImageAlt' },
}

export default function GeprintTapijtShowroomPage({ params: { locale } }: Props) {
  unstable_setRequestLocale(locale)
  const t = useTranslations('PrintedShowroom')
  const printed = useTranslations('PrintedCarpet')
  const uses = t.raw('uses') as TitleText[]

  return (
    <>
      <SiteHeader />
      <main>
        <PageHero
          eyebrow={t('eyebrow')}
          title={t('title')}
          intro={t('intro')}
          image={HERO_IMAGE}
          imageAlt={t('heroImageAlt')}
          breadcrumbs={
            <Breadcrumbs
              items={[{ label: printed('breadcrumb'), href: '/geprint-tapijt' }, { label: t('breadcrumb') }]}
              currentPath={PATH}
            />
          }
        />

        <ProductBar priceProduct="geprint-tapijt" />

        {/* Intro met foto van een geprint looppad */}
        <section>
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-20">
            <div>
              <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('introTitle')}</h2>
              {(t.raw('introText') as string[]).map((p) => (
                <p key={p} className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">
                  {p}
                </p>
              ))}
            </div>
            <div className="relative aspect-[16/9] overflow-hidden rounded-sm">
              <Image src={INTRO_IMAGE} alt={t('introImageAlt')} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
          </div>
        </section>

        {/* Toepassingen in de showroom: 5 kaartjes + 1 kaartje "eigen idee" */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('usesTitle')}</h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground text-pretty">{t('usesText')}</p>
            <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {uses.map((use, i) => {
                const Icon = USE_ICONS[i] ?? LayoutGrid
                return (
                  <li key={use.title} className="rounded-sm border border-border bg-card p-6">
                    <span className="inline-flex size-11 items-center justify-center rounded-sm bg-accent/15 text-accent">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-5 text-base font-semibold">{use.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{use.text}</p>
                  </li>
                )
              })}
              <li>
                <Link
                  href="/contact?product=geprint-tapijt"
                  className="group flex h-full flex-col rounded-sm bg-primary p-6 text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <h3 className="font-serif text-2xl font-semibold leading-tight">{t('usesCtaTitle')}</h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-primary-foreground/80">{t('usesCtaText')}</p>
                  <span className="mt-5 inline-flex min-h-12 items-center gap-2 text-sm font-semibold uppercase tracking-widest text-accent">
                    {t('usesCtaLink')}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* Per type showroom, als tabbladen */}
        <section className="border-t border-border pt-16 lg:pt-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('sectorsTitle')}</h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground text-pretty">{t('sectorsText')}</p>
          </div>
          <div className="pt-8" />
          <OccasionTabs
            tabs={SECTORS.map(({ key, icon: Icon }) => {
              const image = SECTOR_IMAGES[key]
              const ideas = (
                <div className="rounded-sm border border-border bg-card p-6 sm:p-8">
                  <h4 className="font-serif text-xl font-semibold leading-tight">{t('ideasTitle')}</h4>
                  <div className="mt-5">
                    <CheckList items={t.raw(`sectors.${key}.ideas`) as string[]} />
                  </div>
                </div>
              )
              return {
                id: key,
                label: t(`sectors.${key}.label`),
                icon: <Icon className="size-4" />,
                content: (
                  <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:px-8 lg:pb-20">
                    <div>
                      <h3 className="font-serif text-2xl font-semibold leading-tight text-balance sm:text-3xl">
                        {t(`sectors.${key}.title`)}
                      </h3>
                      <p className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">{t(`sectors.${key}.text`)}</p>
                      {/* Met foto: ideeën onder de tekst, foto rechts. Zonder foto: ideeën rechts. */}
                      {image && <div className="mt-8">{ideas}</div>}
                    </div>
                    {image ? (
                      <div className="relative aspect-[16/10] overflow-hidden rounded-sm">
                        <Image src={image.src} alt={t(image.alt)} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
                      </div>
                    ) : (
                      ideas
                    )}
                  </div>
                ),
              }
            })}
          />
        </section>

        <Faq title={t('faqTitle')} items={t.raw('faq') as FaqItem[]} />

        {/* Andere ruimtes + terug naar het overzicht */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">
                {printed('otherSpacesTitle')}
              </h2>
              <Link
                href="/geprint-tapijt"
                className="group inline-flex min-h-12 items-center gap-2 text-sm font-semibold uppercase tracking-widest text-foreground"
              >
                {printed('backToOverview')}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
            <div className="mt-10">
              <SectorCards exclude="showroom" />
            </div>
          </div>
        </section>

        <QuoteBand title={t('quoteTitle')} text={t('quoteText')} quoteHref="/contact?product=geprint-tapijt" />
      </main>
      <SiteFooter />
    </>
  )
}
