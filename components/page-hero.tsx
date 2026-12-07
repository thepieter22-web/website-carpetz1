import Image from 'next/image'
import { cn } from '@/lib/utils'

type PageHeroProps = {
  eyebrow: string
  title: string
  intro: string
  image: string
  imageAlt: string
  /** Optioneel broodkruimelpad boven de titel. */
  breadcrumbs?: React.ReactNode
  /** Optionele knoppen onder de intro. */
  actions?: React.ReactNode
  /** Optionele video of foto in een kader rechts (onder de tekst op smartphone). */
  media?: React.ReactNode
  /** Optionele vanafprijs: ronde badge rechtsboven de titel (op smartphone een label onder de titel). */
  priceBadge?: { label: string; price: string }
  /** Optionele kleine tekst onder de intro (bv. waarvoor de vanafprijs geldt). */
  introNote?: string
}

export function PageHero({ eyebrow, title, intro, image, imageAlt, breadcrumbs, actions, media, priceBadge, introNote }: PageHeroProps) {
  return (
    <section className="relative overflow-hidden bg-primary text-primary-foreground">
      <div className="absolute inset-0">
        <Image
          src={image || '/placeholder.svg'}
          alt={imageAlt}
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/85 to-primary/40" />
      </div>
      <div
        className={cn(
          'relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16',
          media && 'grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-14',
        )}
      >
        <div>
          {breadcrumbs}
          <div className={cn(priceBadge && 'max-w-xl sm:relative')}>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{eyebrow}</p>
            <h1
              className={cn(
                'mt-3 max-w-xl font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl lg:text-5xl',
                priceBadge && 'sm:pr-28 lg:pr-0',
              )}
            >
              {title}
            </h1>
            {priceBadge && (
              <p className="mt-4 inline-flex items-baseline gap-1.5 rounded-full bg-accent px-4 py-1.5 text-accent-foreground sm:absolute sm:right-0 sm:top-0 sm:mt-0 sm:size-24 sm:rotate-6 sm:flex-col sm:items-center sm:justify-center sm:gap-0 sm:px-2 sm:text-center sm:shadow-md lg:-top-10">
                <span className="text-xs font-medium uppercase tracking-wider">{priceBadge.label}</span>
                <span className="text-lg font-bold leading-tight whitespace-nowrap sm:text-xl">{priceBadge.price}</span>
              </p>
            )}
          </div>
          <p className="mt-4 max-w-md text-base leading-relaxed text-primary-foreground/80 text-pretty">{intro}</p>
          {introNote && <p className="mt-2 max-w-md text-xs text-primary-foreground/60 sm:text-sm">{introNote}</p>}
          {actions && <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions}</div>}
        </div>
        {media}
      </div>
    </section>
  )
}
