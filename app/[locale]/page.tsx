import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { unstable_setRequestLocale } from 'next-intl/server'
import {
  SwatchBook,
  AlarmClock,
  Ruler,
  Recycle,
  ArrowRight,
} from 'lucide-react'
import { Link } from '@/navigation'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { Hero } from '@/components/hero'
import { UspTicker } from '@/components/UspTicker'
import { QuoteBand } from '@/components/quote-band'
import { Cta } from '@/components/cta'
import { LocalBusinessJsonLd } from '@/components/local-business-jsonld'
import { AmbientVideo } from '@/components/ambient-video'
import { EventRoll } from '@/components/event-roll'
import { DeliveryRoute } from '@/components/delivery-route'
import { RevealItem } from '@/components/reveal-item'
import { ReviewsCarousel, type Review } from '@/components/reviews-carousel'
import { DesignCard } from '@/components/design-mats/collection-grid'
import { useCollectionLabels, useDesignCards } from '@/components/design-mats/card-data'
import { DESIGN_MATS } from '@/lib/design-mats'

type TitleText = { title: string; text: string }

const USP_ICONS = [SwatchBook, Ruler, AlarmClock, Recycle]
/**
 * De reviews zijn voorlopig VOORBEELDEN (verzonnen) om de opmaak te tonen. Verzonnen reviews mogen niet
 * op de live site staan (misleidende handelspraktijk). Daarom tonen we ze enkel lokaal en op previews.
 * Vervang ze in messages (Home.reviews.items) door echte reviews en zet dan REVIEWS_ARE_REAL op true.
 */
const REVIEWS_ARE_REAL = false
const SHOW_REVIEWS = REVIEWS_ARE_REAL || process.env.VERCEL_ENV !== 'production'

/** Foto (realisatie) per toepassing, in dezelfde volgorde als `Home.applications.items`. */
const APPLICATION_IMAGES = [
  '/images/retail-bakkerij-rond-tapijt.webp',
  '/images/hotel-gang-art-deco-tapijt.webp',
  '/images/beurstapijt-stand-terracotta-blauw.webp',
  '/images/event-loper-40-jaar.webp',
  '/images/showroom-auto-presentatiemat.webp',
  '/images/kantoor-vergaderzaal-geprint-tapijt.webp',
]
/** Doelpagina per toepassing, in dezelfde volgorde als `Home.applications.items`
 * (retail, hotels, beurzen, events, showrooms, kantoren). */
const APPLICATION_LINKS = [
  '/logomat#configurator',
  '/geprint-tapijt/horeca',
  '/event-tapijt/beurstapijt',
  '/event-tapijt',
  '/geprint-tapijt/showroom',
  '/geprint-tapijt/kantoor',
] as const

export default function HomePage({ params: { locale } }: { params: { locale: string } }) {
  unstable_setRequestLocale(locale)
  const t = useTranslations('Home')
  const common = useTranslations('Common')

  const usps = t.raw('why.usps') as TitleText[]
  const designMats = useTranslations('DesignMats')
  const designTeaser = useDesignCards(DESIGN_MATS.filter((d) => d.featured).slice(0, 3))
  const designLabels = useCollectionLabels()
  const applications = t.raw('applications.items') as (TitleText & { imageAlt: string })[]
  const reviewItems = t.raw('reviews.items') as Review[]

  return (
    <>
      <LocalBusinessJsonLd />
      <SiteHeader />
      <main>
        <Hero />
        <UspTicker />

        {/* Logomatten op maat */}
        <section id="logomatten" className="border-t border-border bg-secondary/40">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-[7fr_5fr] lg:px-8 lg:py-28">
            {/* Video in een kader: witte rand, afgeronde hoeken en een zachte schaduw */}
            <div className="relative rounded-2xl bg-card p-2 shadow-xl ring-1 ring-border sm:p-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl sm:aspect-[16/10]">
                <AmbientVideo
                  src="/videos/logomat"
                  poster="/images/logomat-video-poster.webp"
                  alt={t('logomats.imageAlt')}
                  sizes="(max-width: 1024px) 100vw, 60vw"
                />
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{t('logomats.eyebrow')}</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">
                {t('logomats.title')}
              </h2>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground text-pretty">{t('logomats.text')}</p>
              <div className="mt-6">
                <Link
                  href="/logomat#configurator"
                  className="group inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-foreground"
                >
                  {t('logomats.link')}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Geprint tapijt */}
        <section id="geprint-tapijt" className="border-t border-border">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:px-8 lg:py-28">
            <div className="order-2 lg:order-1">
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{t('printed.eyebrow')}</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">
                {t('printed.title')}
              </h2>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground text-pretty">{t('printed.text')}</p>
              <h3 className="mt-6 text-lg font-semibold">{t('printed.applicationsTitle')}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground text-pretty">
                {t.rich('printed.applicationsText', {
                  stand: (chunks) => (
                    <Link href="/event-tapijt/beurstapijt" className="font-semibold text-foreground underline decoration-accent underline-offset-4 hover:decoration-2">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
              <div className="mt-8">
                <Link
                  href="/geprint-tapijt"
                  className="group inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-foreground"
                >
                  {t('printed.link')}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
            {/* Zelfde kader als de logomatvideo */}
            <div className="relative order-1 rounded-2xl bg-card p-2 shadow-xl ring-1 ring-border sm:p-3 lg:order-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                <AmbientVideo
                  src="/videos/geprint-tapijt"
                  poster="/images/geprint-tapijt.webp"
                  alt={t('printed.imageAlt')}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Event tapijt & rode lopers */}
        <section id="event-tapijt" className="border-t border-border bg-secondary/40">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:px-8 lg:py-28">
            <EventRoll src="/images/event-tapijt-zonder-achtergrond.webp" alt={t('event.imageAlt')} />
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{t('event.eyebrow')}</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">
                {t('event.title')}
              </h2>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground text-pretty">{t('event.text')}</p>
              <h3 className="mt-6 text-lg font-semibold">{t('event.subTitle')}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground text-pretty">{t('event.subText')}</p>
              <div className="mt-8">
                <Link
                  href="/event-tapijt"
                  className="group inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-foreground"
                >
                  {t('event.link')}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Waarom Carpetz */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-28">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{t('why.eyebrow')}</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">
                {t('why.title')}
              </h2>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground text-pretty">{t('why.text')}</p>
            </div>
            {/* Kaartjes schuiven één voor één binnen; daarna springt het rondje met een gouden "ping" op en doet
                het icoon zijn eigen beweging (kleurwaaier waaiert, lat meet, wekker rinkelt, recycle draait).
                Daarna spelen ze om beurten; bij aanwijzen met de muis speelt het icoon meteen. Zie globals.css. */}
            <ul className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {usps.map((usp, i) => {
                const Icon = USP_ICONS[i] ?? SwatchBook
                return (
                  <RevealItem key={usp.title} delay={i * 90} className="h-full">
                    <div className="group flex h-full flex-col items-center rounded-sm border border-border bg-card p-6 text-center transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-lg">
                      <span className="usp-badge relative inline-flex size-14 items-center justify-center rounded-full bg-accent/15 text-accent transition-colors duration-300 group-hover:bg-accent group-hover:text-accent-foreground">
                        <Icon className={`usp-icon usp-icon-${i} size-6`} />
                      </span>
                      <h3 className="mt-5 text-base font-semibold">{usp.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{usp.text}</p>
                    </div>
                  </RevealItem>
                )
              })}
            </ul>
          </div>
        </section>

        {/* Toepassingen */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-28">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">
                {t('applications.eyebrow')}
              </p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">
                {t('applications.title')}
              </h2>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground text-pretty">
                {t('applications.text')}
              </p>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {applications.map((app, i) => {
                return (
                  <Link
                    key={app.title}
                    href={APPLICATION_LINKS[i] ?? '/contact'}
                    className="group block overflow-hidden rounded-sm border border-border bg-card transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-accent hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {/* Realisatie als foto bovenaan het kaartje */}
                    <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                      <Image
                        src={APPLICATION_IMAGES[i] ?? APPLICATION_IMAGES[0]}
                        alt={app.imageAlt}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-6">
                      <h3 className="flex items-center gap-2 text-base font-semibold">
                        {app.title}
                        <ArrowRight className="size-4 text-accent transition-transform group-hover:translate-x-1" aria-hidden="true" />
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{app.text}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* Ook voor thuis: design deurmatten */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{designMats('homeTeaser.eyebrow')}</p>
                <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{designMats('homeTeaser.title')}</h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">{designMats('homeTeaser.text')}</p>
              </div>
              <Cta href="/design-deurmatten" variant="outline" className="shrink-0">
                {designMats('homeTeaser.cta')}
              </Cta>
            </div>
            <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {designTeaser.map((d) => (
                <li key={d.slug}>
                  <DesignCard design={d} labels={designLabels} />
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Wat onze klanten zeggen */}
        {SHOW_REVIEWS && (
          <ReviewsCarousel
            reviews={reviewItems.map((r) => ({ ...r, quote: t('reviews.quoted', { quote: r.quote }) }))}
            labels={{
              eyebrow: t('reviews.eyebrow'),
              previous: t('reviews.previous'),
              next: t('reviews.next'),
              goTo: reviewItems.map((_, i) => t('reviews.goTo', { number: i + 1 })),
            }}
          />
        )}

        {/* Snelle levering */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-4xl px-6 py-20 text-center lg:px-8">
            {/* Route tekent zich van werkplaats naar deur (speelt één keer; zie components/delivery-route.tsx) */}
            <DeliveryRoute />
            <h2 className="mt-6 font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">
              {t('delivery.title')}
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground text-pretty">{t('delivery.text')}</p>
            <div className="mt-8 flex justify-center">
              <Cta href="/contact" variant="accent">
                {common('requestQuote')}
              </Cta>
            </div>
          </div>
        </section>

        <QuoteBand />
      </main>
      <SiteFooter />
    </>
  )
}
