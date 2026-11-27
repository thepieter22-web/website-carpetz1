import { LogomatGuarantees } from '@/components/logomat-guarantees'
import { useTranslations } from 'next-intl'
import { unstable_setRequestLocale } from 'next-intl/server'
import {
  SwatchBook,
  AlarmClock,
  Ruler,
  Truck,
  Recycle,
  Building2,
  Hotel,
  Store,
  Presentation,
  PartyPopper,
  Briefcase,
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
import { RevealItem } from '@/components/reveal-item'
import { ReviewsCarousel, type Review } from '@/components/reviews-carousel'

type TitleText = { title: string; text: string }

const USP_ICONS = [SwatchBook, Ruler, AlarmClock, Recycle]
/**
 * De reviews zijn voorlopig VOORBEELDEN (verzonnen) om de opmaak te tonen. Verzonnen reviews mogen niet
 * op de live site staan (misleidende handelspraktijk). Daarom tonen we ze enkel lokaal en op previews.
 * Vervang ze in messages (Home.reviews.items) door echte reviews en zet dan REVIEWS_ARE_REAL op true.
 */
const REVIEWS_ARE_REAL = false
const SHOW_REVIEWS = REVIEWS_ARE_REAL || process.env.VERCEL_ENV !== 'production'

const APPLICATION_ICONS = [Store, Hotel, Presentation, PartyPopper, Building2, Briefcase]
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
  const applications = t.raw('applications.items') as TitleText[]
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
            <div className="lg:col-span-2">
              <h3 className="text-lg font-semibold">{t('logomats.whyTitle')}</h3>
              <LogomatGuarantees />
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
            {/* Kaartjes schuiven één voor één binnen; elk icoon heeft een eigen beweging die om beurten speelt
                (kleurwaaier waaiert open, lat meet, wekker rinkelt, recycle draait — zie globals.css) */}
            <ul className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {usps.map((usp, i) => {
                const Icon = USP_ICONS[i] ?? SwatchBook
                return (
                  <RevealItem key={usp.title} delay={i * 120} className="h-full">
                    <div className="group flex h-full flex-col items-center rounded-sm border border-border bg-card p-6 text-center transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-lg">
                      <span className="inline-flex size-14 items-center justify-center rounded-full bg-accent/15 text-accent transition-colors duration-300 group-hover:bg-accent group-hover:text-accent-foreground">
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
                const Icon = APPLICATION_ICONS[i] ?? Store
                return (
                  <Link
                    key={app.title}
                    href={APPLICATION_LINKS[i] ?? '/contact'}
                    className="group block rounded-sm border border-border bg-card p-6 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-accent hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span className="inline-flex size-11 items-center justify-center rounded-sm bg-primary text-primary-foreground">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-5 flex items-center gap-2 text-base font-semibold">
                      {app.title}
                      <ArrowRight className="size-4 text-accent transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{app.text}</p>
                  </Link>
                )
              })}
            </div>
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
            {/* Rijdende vrachtwagen over een "weg" (animatie in globals.css; staat stil bij minder beweging) */}
            <div aria-hidden="true" className="delivery-road relative mx-auto h-16 w-full max-w-2xl overflow-hidden">
              <div className="absolute inset-x-0 bottom-1 border-t-2 border-dashed border-foreground/20" />
              <div className="delivery-truck absolute bottom-3 flex items-center">
                <span className="mr-1.5 flex flex-col gap-1.5">
                  <span className="block h-0.5 w-5 rounded-full bg-accent/50" />
                  <span className="ml-2 block h-0.5 w-3 rounded-full bg-accent/40" />
                </span>
                <span className="delivery-truck-bounce inline-flex size-12 items-center justify-center rounded-sm bg-accent text-accent-foreground">
                  <Truck className="size-6" />
                </span>
              </div>
            </div>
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
