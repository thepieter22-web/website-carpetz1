import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server'
import Image from 'next/image'
import {
  ArrowRight,
  CalendarCheck,
  Cloud,
  Focus,
  Layers,
  MessagesSquare,
  Ruler,
  Store,
  Tent,
  UserRound,
  Maximize,
} from 'lucide-react'
import { Link } from '@/navigation'
import { cn } from '@/lib/utils'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { PageHero } from '@/components/page-hero'
import { QuoteBand } from '@/components/quote-band'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { Faq } from '@/components/faq'
import { Cta } from '@/components/cta'
import { EVENT_PAGES, FeatureGrid, StepsSection, type TitleText } from '@/components/event-sections'
import { pageMetadata } from '@/lib/seo'
import { ProductBar } from '@/components/product-bar'

type Props = { params: { locale: string } }

const PATH = '/event-tapijt/eventvloer'
const HERO_IMAGE = '/images/geprint-tapijt.webp'

const WHEN_ICONS = [Maximize, Store, Tent, CalendarCheck]
const WHY_ICONS = [Ruler, Layers, MessagesSquare, UserRound]
/** Keuzehulp: loper, beurstapijt, volledige eventvloer (deze pagina). */
const COMPARE_ORDER = ['runner', 'stand', 'floor'] as const

export async function generateMetadata({ params: { locale } }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'Meta.eventFloor' })
  return {
    title: t('title'),
    description: t('description'),
    ...pageMetadata(locale, PATH, { title: t('title'), description: t('description'), images: [{ url: HERO_IMAGE, alt: t('ogImageAlt') }] }),
  }
}

export default function EventvloerPage({ params: { locale } }: Props) {
  unstable_setRequestLocale(locale)
  const t = useTranslations('EventFloor')
  const event = useTranslations('Event')

  const faq = (['size', 'price', 'install', 'after'] as const).map((key) => ({
    q: t(`faq.${key}.q`),
    a: t(`faq.${key}.a`),
  }))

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
          actions={
            <>
              <Cta href="/contact?product=eventvloer" variant="accent">
                {t('heroQuote')}
              </Cta>
              <Cta href={{ pathname: '/prijs-berekenen', query: { product: 'geprint-tapijt' } }} variant="outlineLight">
                {t('heroCalculator')}
              </Cta>
            </>
          }
          breadcrumbs={
            <Breadcrumbs
              items={[{ label: event('breadcrumb'), href: '/event-tapijt' }, { label: t('breadcrumb') }]}
              currentPath={PATH}
            />
          }
        />

        <ProductBar priceProduct="eventvloer" />

        {/* Wat is een eventvloer */}
        <section>
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('whatTitle')}</h2>
            {(t.raw('whatText') as string[]).map((p) => (
              <p key={p} className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">
                {p}
              </p>
            ))}
          </div>
        </section>

        <FeatureGrid title={t('whenTitle')} items={t.raw('when') as TitleText[]} icons={WHEN_ICONS} className="bg-secondary/40" />

        <FeatureGrid title={t('whyTitle')} items={t.raw('why') as TitleText[]} icons={WHY_ICONS} />

        <FeatureGrid
          title={t('qualitiesTitle')}
          text={t('qualitiesText')}
          items={t.raw('qualities') as TitleText[]}
          icons={[Focus, Cloud]}
          className="bg-secondary/40"
        />

        <StepsSection title={t('stepsTitle')} steps={t.raw('steps') as TitleText[]} />

        {/* Prijsindicatie via de calculator op Geprint tapijt */}
        <section className="border-t border-border bg-primary text-primary-foreground">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-serif text-3xl font-semibold leading-tight text-balance">{t('calculatorTitle')}</h2>
              <p className="mt-3 text-base leading-relaxed text-primary-foreground/80 text-pretty">
                {t('calculatorText')}
              </p>
            </div>
            <Cta href={{ pathname: '/prijs-berekenen', query: { product: 'geprint-tapijt' } }} variant="accent">
              {t('calculatorLink')}
            </Cta>
          </div>
        </section>

        {/* Keuzehulp: loper, beurstapijt of volledige eventvloer */}
        <section className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <h2 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{t('compareTitle')}</h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">{t('compareText')}</p>
              </div>
              <Link
                href="/event-tapijt"
                className="group inline-flex min-h-12 shrink-0 items-center gap-2 text-sm font-semibold uppercase tracking-widest text-foreground"
              >
                {event('backToOverview')}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
            <ul className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {COMPARE_ORDER.map((key) => {
                const page = EVENT_PAGES.find((p) => p.key === key)!
                const current = key === 'floor'
                const body = (
                  <>
                    <div className="relative aspect-[16/10] bg-primary">
                      <Image src={page.image} alt={event(`cards.${key}.imageAlt`)} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
                      {current && (
                        <span className="absolute left-4 top-4 rounded-sm bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                          {t('compareCurrent')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <h3 className="font-serif text-2xl font-semibold leading-tight">{t(`compare.${key}.title`)}</h3>
                      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{t(`compare.${key}.text`)}</p>
                      {!current && (
                        <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-foreground">
                          {event(`cards.${key}.link`)}
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                        </span>
                      )}
                    </div>
                  </>
                )
                const box = 'flex h-full flex-col overflow-hidden rounded-sm border bg-card'
                return (
                  <li key={key}>
                    {current ? (
                      <div className={cn(box, 'border-accent ring-1 ring-accent')}>{body}</div>
                    ) : (
                      <Link href={page.href} className={cn(box, 'group border-border transition-colors hover:border-accent')}>
                        {body}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>

        <Faq title={t('faqTitle')} items={faq} />


        <QuoteBand title={t('quoteTitle')} text={t('quoteText')} quoteHref="/contact?product=eventvloer" />
      </main>
      <SiteFooter />
    </>
  )
}
