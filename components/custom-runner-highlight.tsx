import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { usePriceFormatter } from '@/lib/format'
import { Cta } from '@/components/cta'

type PriceExample = {
  length: number
  width: number
  pricePerM2: number
  productSlug: string
}

type CustomRunnerHighlightProps = {
  title: string
  description: string
  image: string
  imageAlt: string
  /** Kopje boven de voorbeeldtekst, bv. "Voorbeeldtekst" of "Op deze loper". */
  sampleLabel: string
  /** Wat er concreet op de loper staat, regel per regel. */
  sample: string[]
  /** Eén zin met wat er nog meer kan. */
  also: string
  priceExample?: PriceExample
}

/**
 * Eén voorbeeld per gelegenheid (tabblad op de loperpagina): foto links, rechts wat er op de loper staat
 * zoals het geprint wordt, en een richtprijs.
 */
export function CustomRunnerHighlight({
  title,
  description,
  image,
  imageAlt,
  sampleLabel,
  sample,
  also,
  priceExample,
}: CustomRunnerHighlightProps) {
  const t = useTranslations('RunnerHighlight')
  const formatPrice = usePriceFormatter()
  const examplePrice = priceExample ? priceExample.length * priceExample.width * priceExample.pricePerM2 : null

  return (
    <section className="border-t border-border bg-secondary/40 px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-7xl overflow-hidden rounded-sm border border-border lg:grid-cols-2">
        <div className="relative min-h-[300px] sm:min-h-[440px]">
          <Image src={image} alt={imageAlt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>

        <div className="flex flex-col justify-center bg-card px-5 py-10 sm:px-8 sm:py-14 lg:px-14">
          <h3 className="font-serif text-3xl font-semibold leading-tight text-balance sm:text-4xl">{title}</h3>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground text-pretty">{description}</p>

          {/* De tekst zoals hij op de loper staat */}
          <figure className="mt-8 border-l-2 border-accent pl-5">
            <figcaption className="text-sm text-muted-foreground">{sampleLabel}</figcaption>
            <ul className="mt-3 space-y-1.5 font-serif text-xl leading-snug text-foreground sm:text-2xl">
              {sample.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </figure>

          <p className="mt-6 text-sm leading-relaxed text-muted-foreground text-pretty">{also}</p>

          {priceExample && examplePrice !== null && (
            <div className="mt-10 flex flex-col gap-5 border-t border-border pt-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  {t('example', { length: priceExample.length, width: priceExample.width })}
                </p>
                <p className="mt-1 font-serif text-3xl font-semibold tabular-nums">{formatPrice(examplePrice, 0)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t('priceNote')}</p>
              </div>
              <Cta
                href={{
                  pathname: '/contact',
                  query: {
                    product: priceExample.productSlug,
                    lengte: priceExample.length,
                    breedte: priceExample.width,
                    richtprijs: examplePrice.toFixed(0),
                  },
                }}
                variant="accent"
                className="shrink-0"
              >
                {t('cta')}
              </Cta>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
