'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Review = { quote: string; name: string; context: string }

type Labels = { eyebrow: string; previous: string; next: string; goTo: string[] }

/** Tijd per review; de gouden timer in het actieve streepje loopt even lang en stuurt het doorbladeren aan. */
const AUTOPLAY_MS = 7000
/** Woorden verschijnen na elkaar; de totale vertraging blijft beperkt bij lange quotes. */
const WORD_STAGGER_MS = 35
const MAX_WORD_DELAY_MS = 900
/** Vegen: vanaf deze afstand (of een snelle veeg) gaat de carrousel verder. */
const SWIPE_DISTANCE = 60
const SWIPE_VELOCITY = 0.4

/**
 * "Wat onze klanten zeggen": één review tegelijk, groot in het midden.
 * - De nieuwe quote verschijnt woord per woord (van onscherp naar scherp), de oude vertrekt kort
 *   in de bladerrichting; het gouden aanhalingsteken "stempelt" in; naam en context volgen daarna.
 * - Het actieve streepje vult zich als timer; pauzeert bij hover/focus/vegen.
 * - Op touch: vegen volgt de vinger. "Minder beweging": rustige overgang, geen autoplay.
 * Alle reviews staan op elkaar in hetzelfde rastervak, zodat de hoogte niet verspringt.
 * Animaties: zie "Reviews" in globals.css.
 */
export function ReviewsCarousel({ reviews, labels }: { reviews: Review[]; labels: Labels }) {
  const [index, setIndex] = useState(0)
  const [previous, setPrevious] = useState<number | null>(null)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [hovered, setHovered] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [reduced, setReduced] = useState(false)
  const count = reviews.length
  const stageRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; t: number; dx: number } | null>(null)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const show = useCallback(
    (next: number, dir: 1 | -1) => {
      if (next === index) return
      setPrevious(index)
      setDirection(dir)
      setIndex(next)
    },
    [index],
  )
  const go = useCallback((step: 1 | -1) => show((index + step + count) % count, step), [show, index, count])

  // Vegen op touch: de quote volgt de vinger 1:1 en veert terug als de veeg te kort is.
  const onPointerDown = (e: React.PointerEvent) => {
    if (reduced || count < 2 || e.pointerType === 'mouse') return
    drag.current = { x: e.clientX, t: performance.now(), dx: 0 }
    setDragging(true)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    const stage = stageRef.current
    if (!d || !stage) return
    d.dx = e.clientX - d.x
    stage.style.transition = 'none'
    stage.style.transform = `translateX(${d.dx}px)`
  }
  const onPointerEnd = () => {
    const d = drag.current
    const stage = stageRef.current
    drag.current = null
    setDragging(false)
    if (!d || !stage) return
    const velocity = Math.abs(d.dx) / Math.max(1, performance.now() - d.t)
    stage.style.transition = 'transform 300ms cubic-bezier(0.23, 1, 0.32, 1)'
    stage.style.transform = ''
    if (Math.abs(d.dx) > SWIPE_DISTANCE || velocity > SWIPE_VELOCITY) go(d.dx < 0 ? 1 : -1)
  }

  if (count === 0) return null

  const paused = hovered || dragging
  const autoplay = !reduced && count > 1

  const arrow =
    'inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-foreground/20 text-foreground transition-[color,background-color,border-color,scale] duration-150 hover:border-foreground/50 hover:bg-background/60 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

  return (
    <section
      className="border-t border-border bg-accent/15"
      aria-roledescription="carousel"
      aria-label={labels.eyebrow}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
    >
      <div className="relative mx-auto max-w-7xl overflow-hidden px-4 py-16 text-center sm:px-6 lg:px-8 lg:py-20">
        <p className="font-serif text-base text-foreground/80">{labels.eyebrow}</p>

        {/* Decoratief gouden aanhalingsteken dat bij elke review opnieuw "instempelt" */}
        <span
          key={`mark-${index}`}
          aria-hidden="true"
          className="review-mark pointer-events-none mx-auto mt-6 block h-10 font-serif text-[5.5rem] leading-[0.85] text-accent/50 sm:h-12 sm:text-[6.5rem]"
        >
          {/* Decoratief en voor schermlezers verborgen; in de quote zelf staan de aanhalingstekens van de taal. */}
          “
        </span>

        <div
          ref={stageRef}
          className="relative mx-auto mt-4 grid max-w-3xl touch-pan-y select-none sm:select-auto"
          aria-live={paused ? 'polite' : 'off'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          {reviews.map((review, i) => {
            const active = i === index
            const leaving = i === previous && !active
            const words = review.quote.split(/\s+/)
            const captionDelay = Math.min(words.length * WORD_STAGGER_MS, MAX_WORD_DELAY_MS) + 350
            return (
              <figure
                key={review.name}
                aria-hidden={!active}
                style={{ '--dir': direction } as React.CSSProperties}
                className={cn(
                  'relative col-start-1 row-start-1',
                  active ? 'opacity-100' : 'pointer-events-none opacity-0',
                  leaving && 'review-out',
                  reduced && 'transition-opacity duration-300',
                )}
              >
                <blockquote className="font-serif text-2xl leading-snug text-balance sm:text-3xl lg:text-4xl">
                  {active && !reduced
                    ? words.map((word, w) => (
                        <span key={`${index}-${w}`}>
                          <span
                            className="review-word inline-block"
                            style={{ animationDelay: `${120 + Math.min(w * WORD_STAGGER_MS, MAX_WORD_DELAY_MS)}ms` }}
                          >
                            {word}
                          </span>{' '}
                        </span>
                      ))
                    : review.quote}
                </blockquote>
                <figcaption
                  key={active ? `caption-${index}` : undefined}
                  className={cn('mt-8', active && !reduced && 'review-caption')}
                  style={active && !reduced ? { animationDelay: `${captionDelay}ms` } : undefined}
                >
                  <span className="block font-serif text-lg">{review.name}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{review.context}</span>
                </figcaption>
              </figure>
            )
          })}
        </div>

        {/* Pijltjes: naast de quote op desktop, onderaan naast de streepjes op gsm */}
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label={labels.previous}
          className={cn(arrow, 'absolute left-4 top-1/2 hidden -translate-y-1/2 lg:inline-flex lg:left-8')}
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={labels.next}
          className={cn(arrow, 'absolute right-4 top-1/2 hidden -translate-y-1/2 lg:inline-flex lg:right-8')}
        >
          <ChevronRight className="size-5" />
        </button>

        <div className="mt-10 flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(-1)} aria-label={labels.previous} className={cn(arrow, 'lg:hidden')}>
            <ChevronLeft className="size-5" />
          </button>
          <div className="flex items-center">
            {reviews.map((review, i) => {
              const active = i === index
              return (
                <button
                  key={review.name}
                  type="button"
                  onClick={() => show(i, i > index ? 1 : -1)}
                  aria-label={labels.goTo[i]}
                  aria-current={active}
                  className="group inline-flex size-8 items-center justify-center pointer-coarse:size-10"
                >
                  <span
                    className={cn(
                      'relative block h-2 overflow-hidden rounded-full transition-[width,background-color] duration-300',
                      active ? 'w-8 bg-foreground/20' : 'w-2 bg-foreground/25 group-hover:bg-foreground/50',
                    )}
                  >
                    {/* Timer: vult zich goud; aan het einde gaat de carrousel verder */}
                    {active && (
                      <span
                        key={`progress-${index}`}
                        className={cn('absolute inset-0 origin-left rounded-full', autoplay ? 'review-progress bg-accent' : 'bg-foreground')}
                        style={
                          autoplay
                            ? { animationDuration: `${AUTOPLAY_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }
                            : undefined
                        }
                        onAnimationEnd={autoplay ? () => go(1) : undefined}
                      />
                    )}
                  </span>
                </button>
              )
            })}
          </div>
          <button type="button" onClick={() => go(1)} aria-label={labels.next} className={cn(arrow, 'lg:hidden')}>
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    </section>
  )
}
