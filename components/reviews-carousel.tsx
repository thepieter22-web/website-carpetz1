'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Review = { quote: string; name: string; context: string }

type Labels = { eyebrow: string; previous: string; next: string; goTo: string[] }

/**
 * "Wat onze klanten zeggen": één review tegelijk, groot in het midden, met pijltjes en bolletjes.
 * Wisselt automatisch om de 7 seconden (pauzeert bij hover/focus en bij "minder beweging").
 * Alle reviews staan op elkaar in hetzelfde rastervak, zodat de hoogte niet verspringt.
 */
export function ReviewsCarousel({ reviews, labels }: { reviews: Review[]; labels: Labels }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = reviews.length

  const go = useCallback((step: number) => setIndex((i) => (i + step + count) % count), [count])

  useEffect(() => {
    if (paused || count < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => go(1), 7000)
    return () => window.clearInterval(timer)
  }, [paused, count, go])

  if (count === 0) return null

  const arrow =
    'inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-foreground/20 text-foreground transition-colors hover:border-foreground/50 hover:bg-background/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

  return (
    <section
      className="border-t border-border bg-accent/15"
      aria-roledescription="carousel"
      aria-label={labels.eyebrow}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="relative mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8 lg:py-20">
        <p className="font-serif text-base text-foreground/80">{labels.eyebrow}</p>

        <div className="mx-auto mt-8 grid max-w-3xl" aria-live={paused ? 'polite' : 'off'}>
          {reviews.map((review, i) => (
            <figure
              key={review.name}
              aria-hidden={i !== index}
              className={cn(
                'col-start-1 row-start-1 transition-[opacity,transform] duration-700 ease-out',
                i === index ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
              )}
            >
              <blockquote className="font-serif text-2xl leading-snug text-balance sm:text-3xl lg:text-4xl">
                {review.quote}
              </blockquote>
              <figcaption className="mt-8">
                <span className="block font-serif text-lg">{review.name}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{review.context}</span>
              </figcaption>
            </figure>
          ))}
        </div>

        {/* Pijltjes: naast de quote op desktop, onderaan naast de bolletjes op gsm */}
        <button type="button" onClick={() => go(-1)} aria-label={labels.previous} className={cn(arrow, 'absolute left-4 top-1/2 hidden -translate-y-1/2 lg:inline-flex lg:left-8')}>
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => go(1)} aria-label={labels.next} className={cn(arrow, 'absolute right-4 top-1/2 hidden -translate-y-1/2 lg:inline-flex lg:right-8')}>
          <ChevronRight className="size-5" />
        </button>

        <div className="mt-10 flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(-1)} aria-label={labels.previous} className={cn(arrow, 'lg:hidden')}>
            <ChevronLeft className="size-5" />
          </button>
          <div className="flex items-center">
            {reviews.map((review, i) => (
              <button
                key={review.name}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={labels.goTo[i]}
                aria-current={i === index}
                className="group inline-flex size-8 items-center justify-center pointer-coarse:size-10"
              >
                <span
                  className={cn(
                    'block h-2 rounded-full transition-all duration-300',
                    i === index ? 'w-6 bg-foreground' : 'w-2 bg-foreground/25 group-hover:bg-foreground/50',
                  )}
                />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(1)} aria-label={labels.next} className={cn(arrow, 'lg:hidden')}>
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    </section>
  )
}
