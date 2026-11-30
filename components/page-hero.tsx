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
}

export function PageHero({ eyebrow, title, intro, image, imageAlt, breadcrumbs, actions, media }: PageHeroProps) {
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
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{eyebrow}</p>
          <h1 className="mt-3 max-w-xl font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-primary-foreground/80 text-pretty">{intro}</p>
          {actions && <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions}</div>}
        </div>
        {media}
      </div>
    </section>
  )
}
