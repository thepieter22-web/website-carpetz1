'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, House, Package, Warehouse } from 'lucide-react'

/** Golvende route in het SVG-vlak (400 × 60). */
const ROUTE = 'M 6 30 C 60 2, 110 58, 170 30 S 270 2, 330 30 S 380 46, 394 30'
const DRAW_MS = 1400
const REPLAY_MS = 900

/**
 * "Snelle levering": een route die zichzelf tekent van de werkplaats (links) naar je deur (rechts).
 * Een pakketje rijdt mee op de punt van de lijn; bij aankomst springt het huisje op met een vinkje en een ping.
 * Speelt één keer zodra het blok in beeld komt, en opnieuw bij aanwijzen met een muis.
 * Met "minder beweging" staat meteen de volledige route met het vinkje. Puur decoratief (aria-hidden).
 * Stijlen: "Snelle levering" in globals.css.
 */
export function DeliveryRoute() {
  const rootRef = useRef<HTMLDivElement>(null)
  const motionRef = useRef<SVGAnimateMotionElement>(null)
  // idle = wacht op in beeld komen, reset = beginstand voor een herhaling (vertrek en deur blijven staan),
  // playing = route loopt, done = stilstaand eindbeeld
  const [state, setState] = useState<'idle' | 'reset' | 'playing' | 'done'>('idle')
  const timer = useRef<number | undefined>(undefined)

  const play = useCallback((duration: number, again = false) => {
    const root = rootRef.current
    const motion = motionRef.current
    if (!root || !motion) return
    window.clearTimeout(timer.current)
    root.style.setProperty('--route-ms', `${duration}ms`)
    // Eerst terug naar de beginstand (zonder animatie), dan opnieuw afspelen.
    setState(again ? 'reset' : 'idle')
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setState('playing')
        motion.setAttribute('dur', `${duration}ms`)
        motion.beginElement()
        timer.current = window.setTimeout(() => setState('done'), duration + 900)
      }),
    )
  }, [])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setState('done')
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          play(DRAW_MS)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    observer.observe(root)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer.current)
    }
  }, [play])

  const replay = () => {
    if (state !== 'done') return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    play(REPLAY_MS, true)
  }

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-route={state}
      onMouseEnter={replay}
      className="delivery-route mx-auto flex w-full max-w-2xl items-center gap-2 sm:gap-3"
    >
      {/* Vertrek: de werkplaats */}
      <span className="route-start inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-accent/50 bg-card text-accent sm:size-12">
        <Warehouse className="size-5" />
      </span>

      <svg viewBox="0 0 400 60" className="min-w-0 flex-1 overflow-visible" fill="none">
        {/* Spoor (heel licht) en de route die zich tekent */}
        <path d={ROUTE} stroke="currentColor" className="text-foreground/10" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
        <path d={ROUTE} pathLength={1} className="route-line text-accent" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        {/* Pakketje op de punt van de lijn */}
        <g className="route-package">
          <animateMotion ref={motionRef} begin="indefinite" dur={`${DRAW_MS}ms`} fill="freeze" path={ROUTE} calcMode="spline" keyTimes="0;1" keySplines="0.77 0 0.175 1" />
          <g transform="translate(-13 -13)">
            <rect width="26" height="26" rx="6" className="fill-accent" />
            <Package x="5" y="5" width="16" height="16" className="text-accent-foreground" strokeWidth={2.2} />
          </g>
        </g>
      </svg>

      {/* Aankomst: je deur, met vinkje en ping */}
      <span className="route-end relative inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground sm:size-12">
        <House className="size-5" />
        <span className="route-check absolute -right-1 -top-1 inline-flex size-5 items-center justify-center rounded-full bg-foreground text-background ring-2 ring-[var(--color-secondary)]">
          <Check className="size-3" strokeWidth={3} />
        </span>
      </span>
    </div>
  )
}
