'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Pause, Play } from 'lucide-react'
import { cn } from '@/lib/utils'

export type HeroSlide = {
  key: string
  /** Korte naam in de tabbladen onderaan */
  label: string
  /** Achtergrondfoto (niet bij theme 'light') */
  image?: string
  /** Tijd op deze slide in ms (standaard AUTOPLAY_MS) */
  duration?: number
  /** 'light': lichte achtergrond van de site i.p.v. een foto, met donkere tekst */
  theme?: 'dark' | 'light'
  /** Tekst en knoppen (opgebouwd in de server-component Hero) */
  content: React.ReactNode
  /** Optioneel beeld rechts naast de tekst (enkel vanaf lg; speelt opnieuw af bij elk bezoek aan de slide) */
  media?: React.ReactNode
  /** Optioneel beeld over de volle breedte achter de tekst (enkel vanaf lg; boven de tabbladen) */
  backdrop?: React.ReactNode
}

type Labels = { carousel: string; pause: string; play: string; goTo: string[] }

/** Tijd per slide; de gouden balk in het actieve tabblad loopt even lang en stuurt het doorbladeren aan. */
const AUTOPLAY_MS = 7000
/** Vegen op touch: vanaf deze afstand gaat de carrousel verder. */
const SWIPE_DISTANCE = 50

/**
 * Hero-carrousel van de homepage.
 * - Achtergrondfoto's vloeien in elkaar over met een trage zoom; de tekst schuift zacht binnen.
 * - Tabbladen onderaan met timer; pauzeert bij hover/focus, en via de pauzeknop (WCAG 2.2.2).
 * - Op touch: vegen. "Minder beweging": geen autoplay en geen zoom.
 * Alle slides staan op elkaar in hetzelfde rastervak, zodat de hoogte niet verspringt.
 */
export function HeroCarousel({ slides, labels }: { slides: HeroSlide[]; labels: Labels }) {
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [reduced, setReduced] = useState(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const count = slides.length

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const go = (next: number) => setIndex(((next % count) + count) % count)

  const autoplay = !reduced && !stopped && count > 1
  const paused = hovered
  /** De actieve slide heeft een lichte achtergrond: tekst, tabbladen en knop worden donker. */
  const light = slides[index]?.theme === 'light'

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return
    swipe.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current
    swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? 1 : -1))
  }

  return (
    <section
      className={cn(
        'relative overflow-hidden bg-primary transition-colors duration-700',
        light ? 'text-foreground' : 'text-primary-foreground',
      )}
      aria-roledescription="carousel"
      aria-label={labels.carousel}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
    >
      {/* Achtergronden */}
      <div className="absolute inset-0" aria-hidden="true">
        {slides.map((slide, i) => {
          const active = i === index
          return (
            <div
              key={slide.key}
              className={cn(
                'absolute inset-0 transition-opacity duration-1000 ease-out',
                active ? 'opacity-100' : 'opacity-0',
              )}
            >
              {slide.theme === 'light' || !slide.image ? (
                <div className="absolute inset-0 bg-background" />
              ) : (
                <>
                  <Image
                    src={slide.image}
                    alt=""
                    fill
                    priority={i === 0}
                    sizes="100vw"
                    className={cn('object-cover', active && !reduced && 'hero-zoom')}
                    // Bij elke nieuwe beurt opnieuw inzoomen
                    key={active ? `on-${index}` : 'off'}
                  />
                  {/* Gsm: tekst over de hele foto, dus egaal donker. Groter: links donker voor de tekst, rechts de foto zichtbaar. */}
                  <div className="absolute inset-0 bg-primary/80 sm:bg-transparent sm:bg-gradient-to-r sm:from-primary sm:via-primary/85 sm:to-primary/15" />
                </>
              )}
            </div>
          )
        })}
      </div>

      {/* Achtergrondbeeld over de volle breedte (bv. uitrollende lopers); speelt opnieuw af bij elk bezoek */}
      {slides[index]?.backdrop && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 top-0 hidden lg:block" aria-hidden="true">
          <div key={`backdrop-${index}`} className="absolute inset-0">
            {slides[index].backdrop}
          </div>
        </div>
      )}

      <div
        className="relative mx-auto grid max-w-7xl touch-pan-y px-4 pb-8 pt-12 sm:px-6 lg:px-8 lg:pt-16"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        {slides.map((slide, i) => {
          const active = i === index
          return (
            <div
              key={slide.key}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${count}: ${slide.label}`}
              aria-hidden={!active}
              // React 18 kent `inert` nog niet als prop: als attribuut doorgeven (niet-actieve slides niet focusbaar)
              {...({ inert: active ? undefined : '' } as object)}
              className={cn(
                'col-start-1 row-start-1 transition-[opacity,transform] ease-out',
                slide.media && 'lg:flex lg:items-center lg:justify-between lg:gap-10',
                active
                  ? 'translate-y-0 opacity-100 delay-200 duration-700'
                  : 'pointer-events-none -translate-y-2 opacity-0 duration-300',
                reduced && 'translate-y-0',
              )}
            >
              <div className={slide.media || slide.backdrop ? 'max-w-3xl lg:max-w-xl' : 'max-w-3xl'}>{slide.content}</div>
              {slide.media && (
                // Enkel monteren als de slide actief is: zo wordt de waaier telkens opnieuw uitgedeeld
                <div className="-my-6 hidden shrink-0 lg:block" aria-hidden={!active}>
                  {active && <div key={`media-${index}`}>{slide.media}</div>}
                </div>
              )}
            </div>
          )
        })}

        {/* Tabbladen met timer + pauzeknop */}
        <div className="mt-10 flex items-stretch gap-2 sm:mt-14 sm:gap-4">
          <div className="flex flex-1 gap-2 sm:gap-4" role="tablist" aria-label={labels.carousel}>
            {slides.map((slide, i) => {
              const active = i === index
              return (
                <button
                  key={slide.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={labels.goTo[i]}
                  onClick={() => go(i)}
                  className="group flex min-h-12 flex-1 flex-col justify-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span
                    className={cn(
                      'relative block h-0.5 w-full overflow-hidden rounded-full transition-colors duration-700',
                      light ? 'bg-foreground/20' : 'bg-primary-foreground/25',
                    )}
                  >
                    {active && (
                      <span
                        key={`bar-${index}-${autoplay}`}
                        className={cn(
                          'absolute inset-0 origin-left bg-accent',
                          autoplay ? 'review-progress' : '',
                        )}
                        style={
                          autoplay
                            ? { animationDuration: `${slide.duration ?? AUTOPLAY_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }
                            : undefined
                        }
                        onAnimationEnd={() => autoplay && go(index + 1)}
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      'hidden text-xs font-medium uppercase tracking-wider transition-colors sm:block',
                      light
                        ? active
                          ? 'text-foreground'
                          : 'text-foreground/55 group-hover:text-foreground/85'
                        : active
                          ? 'text-primary-foreground'
                          : 'text-primary-foreground/55 group-hover:text-primary-foreground/85',
                    )}
                  >
                    {slide.label}
                  </span>
                </button>
              )
            })}
          </div>
          {!reduced && count > 1 && (
            <button
              type="button"
              onClick={() => setStopped((s) => !s)}
              aria-label={stopped ? labels.play : labels.pause}
              className={cn(
                'inline-flex size-12 shrink-0 items-center justify-center self-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:size-10 pointer-coarse:size-12',
                light
                  ? 'border-foreground/25 text-foreground/80 hover:border-foreground/50 hover:text-foreground'
                  : 'border-primary-foreground/30 text-primary-foreground/85 hover:border-primary-foreground/60 hover:text-primary-foreground',
              )}
            >
              {stopped ? <Play className="size-4" /> : <Pause className="size-4" />}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
