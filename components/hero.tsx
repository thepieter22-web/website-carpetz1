import { useTranslations } from 'next-intl'
import { Cta } from '@/components/cta'
import { HeroCarousel, type HeroSlide } from '@/components/hero-carousel'
import { DesignMatFan } from '@/components/design-mats/design-mat-fan'
import { LogomatShowcase } from '@/components/logomat-showcase'
import { EventRunners } from '@/components/event-runners'
import { CarpetPrinter } from '@/components/carpet-printer'
import { getDesignMat } from '@/lib/design-mats'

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
          {eyebrow(t('logomats.eyebrow'), true)}
          <h2 className={title}>{t('logomats.title')}</h2>
          {description(t('logomats.description'), true)}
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
