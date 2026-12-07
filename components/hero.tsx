import { useTranslations } from 'next-intl'
import { Cta } from '@/components/cta'
import { HeroCarousel, type HeroSlide } from '@/components/hero-carousel'
import { DesignMatFan } from '@/components/design-mats/design-mat-fan'
import { LogomatShowcase } from '@/components/logomat-showcase'
import { EventRunners } from '@/components/event-runners'
import { CarpetPrinter } from '@/components/carpet-printer'
import { getDesignMat } from '@/lib/design-mats'
import { matTotalInclVat } from '@/lib/mat-config'
import { usePriceFormatter } from '@/lib/format'

/** Design deurmatten in de waaier op de slide "Design deurmatten": [design, kleur]. */
const FAN_MATS: [string, string][] = [
  ['kubik', 'blauw-rood'],
  ['toco', 'tropisch'],
  ['chevron', 'oranje-blauw'],
  ['bloom', 'framboos'],
]

/**
 * Homepage-hero als carrousel: eerst wat Carpetz doet, daarna automatisch logomatten,
 * design deurmatten en event tapijt. Teksten en knoppen worden hier (server) opgebouwd;
 * het wisselen gebeurt in HeroCarousel.
 */
export function Hero() {
  const t = useTranslations('Hero')
  const tDesign = useTranslations('DesignMats')
  const formatPrice = usePriceFormatter()
  // Vanafprijs logomat: 40 × 60 cm Carpetz Go, incl. btw en levering (rekent mee met de prijzen in de configurator).
  const logomatFrom = formatPrice(matTotalInclVat({ type: 'indoor', indoorSubtype: 'go', width: 40, height: 60 }))

  const fanMats = FAN_MATS.flatMap(([slug, colorId]) => {
    const mat = getDesignMat(slug)
    if (!mat?.colors.some((c) => c.id === colorId)) return []
    // Kleurnamen staan als dynamische sleutels in DesignMats.colors
    const colorLabel = tDesign(`colors.${colorId}` as Parameters<typeof tDesign>[0])
    return [
      {
        slug,
        // Uitgeknipte versie van de productfoto (doorzichtige achtergrond)
        image: `/images/design-deurmatten/los/design-deurmat-${slug}-${colorId}.webp`,
        alt: t('designMats.matAlt', { name: mat.name, color: colorLabel }),
      },
    ]
  })

  /** light: slide op de lichte achtergrond van de site, dus donkere tekst (goud iets donkerder voor contrast). */
  const eyebrow = (text: string, light = false) => (
    <p
      className={`mb-4 text-xs font-medium uppercase tracking-[0.2em] sm:text-sm ${light ? 'text-[oklch(0.5_0.1_70)]' : 'text-accent'}`}
    >
      {text}
    </p>
  )
  const description = (text: string, light = false) => (
    <p
      className={`mt-6 max-w-2xl text-base leading-relaxed text-pretty sm:text-lg ${light ? 'text-foreground/80' : 'text-primary-foreground/85'}`}
    >
      {text}
    </p>
  )
  const title = 'font-serif text-3xl font-semibold leading-[1.1] text-balance sm:text-5xl sm:leading-[1.05] lg:text-6xl'
  const buttons = 'mt-8 flex flex-col gap-4 sm:mt-10 sm:flex-row'

  const slides: HeroSlide[] = [
    {
      key: 'intro',
      label: t('tabs.intro'),
      theme: 'light',
      // Printkop print het Carpetz-logo op een blanco tapijt
      media: <CarpetPrinter />,
      content: (
        <>
          <h1 className={title}>{t('title')}</h1>
          {description(t('description'), true)}
          <div className={buttons}>
            <Cta href="/logomat#configurator" variant="accent">
              {t('cta1')}
            </Cta>
            <Cta href="/geprint-tapijt" variant="outline" withArrow={false}>
              {t('cta2')}
            </Cta>
          </div>
        </>
      ),
    },
    {
      key: 'logomats',
      label: t('tabs.logomats'),
      theme: 'light',
      // Langer dan de andere slides: de animatie (kleuren, dan logo's) duurt ± 13 s
      duration: 14000,
      media: <LogomatShowcase labels={{ stepColor: t('logomats.stepColor'), stepLogo: t('logomats.stepLogo') }} />,
      content: (
        <>
          <div className="sm:relative">
            {eyebrow(t('logomats.eyebrow'), true)}
            <h2 className={`${title} sm:pr-28 lg:pr-0`}>{t('logomats.title')}</h2>
            {/* Vanafprijs: op smartphone onder de titel, vanaf sm als ronde badge rechtsboven */}
            <p className="mt-4 inline-flex items-baseline gap-1.5 rounded-full bg-accent px-4 py-1.5 text-accent-foreground sm:absolute sm:right-0 sm:top-0 sm:mt-0 sm:size-24 lg:-right-16 lg:-top-6 sm:rotate-6 sm:flex-col sm:items-center sm:justify-center sm:gap-0 sm:px-2 sm:text-center sm:shadow-md">
              <span className="text-xs font-medium uppercase tracking-wider">{t('logomats.fromPrice')}</span>
              <span className="text-lg font-bold leading-tight whitespace-nowrap sm:text-xl">{logomatFrom}</span>
            </p>
          </div>
          {description(t('logomats.description'), true)}
          <p className="mt-2 text-xs text-foreground/60 sm:text-sm">{t('logomats.fromPriceNote')}</p>
          <div className={buttons}>
            <Cta href="/logomat#configurator" variant="accent">
              {t('logomats.cta')}
            </Cta>
            <Cta href="/logomat" variant="outline" withArrow={false}>
              {t('logomats.cta2')}
            </Cta>
          </div>
        </>
      ),
    },
    {
      key: 'designMats',
      label: t('tabs.designMats'),
      theme: 'light',
      media: <DesignMatFan mats={fanMats} />,
      content: (
        <>
          {eyebrow(t('designMats.eyebrow'), true)}
          <h2 className={title}>{t('designMats.title')}</h2>
          {description(t('designMats.description'), true)}
          <div className={buttons}>
            <Cta href="/design-deurmatten" variant="accent">
              {t('designMats.cta')}
            </Cta>
          </div>
        </>
      ),
    },
    {
      key: 'event',
      label: t('tabs.event'),
      theme: 'light',
      // Lopers rollen van onder de tekst naar rechts uit
      backdrop: <EventRunners />,
      content: (
        <>
          {eyebrow(t('event.eyebrow'), true)}
          <h2 className={title}>{t('event.title')}</h2>
          {description(t('event.description'), true)}
          <div className={buttons}>
            <Cta href="/event-tapijt" variant="accent">
              {t('event.cta')}
            </Cta>
            <Cta href="/contact" variant="outline" withArrow={false}>
              {t('event.cta2')}
            </Cta>
          </div>
        </>
      ),
    },
  ]

  return (
    <HeroCarousel
      slides={slides}
      labels={{
        carousel: t('carouselLabel'),
        pause: t('pause'),
        play: t('play'),
        goTo: slides.map((s) => t('goTo', { name: s.label })),
      }}
    />
  )
}
