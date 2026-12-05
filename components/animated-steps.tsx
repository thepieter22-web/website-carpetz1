'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { Check, Truck } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Kleine animatie bovenop de foto van een stap (posities in % van de 3:2-foto). */
export type StepOverlay = 'plan' | 'design' | 'proof' | 'delivery'

type Step = { title: string; text: string; imageAlt?: string }

/** Hoe lang elke stap uitgelicht blijft. */
const STEP_MS = 3400

function Overlay({ kind }: { kind: StepOverlay }) {
  switch (kind) {
    // Standplan: een punt vliegt van de envelop naar de stand, die daarna oplicht.
    case 'plan':
      return (
        <>
          <span
            className="stp-fly absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_0_4px_rgba(198,156,77,0.25)]"
            style={{ '--x0': '33%', '--y0': '52%', '--x1': '62.8%', '--y1': '36%' } as React.CSSProperties}
          />
          <span className="stp-ring absolute left-[58.4%] top-[30.2%] h-[12%] w-[9.2%] rounded-[3px] ring-[3px] ring-accent" />
        </>
      )
    // Ontwerp: het patroon verschijnt op het scherm, alsof het ontworpen wordt.
    case 'design':
      return (
        <>
          <span className="stp-wipe absolute left-[15%] top-[12.5%] h-[54%] w-[47.5%] bg-[#ece3d6]" />
          <span className="stp-brush absolute top-[12.5%] h-[54%] w-[3px] rounded-full bg-accent shadow-[0_0_10px_rgba(198,156,77,0.9)]" />
        </>
      )
    // Proefdruk: een gouden vinkje "goedgekeurd" op de tablet.
    case 'proof':
      return (
        <span className="stp-pop absolute left-[49%] top-[20%] flex aspect-square w-[14%] items-center justify-center rounded-full bg-accent text-white shadow-lg ring-4 ring-white/80">
          <Check className="size-1/2" strokeWidth={3} />
        </span>
      )
    // Levering: een lichtschijn over het tapijt en de bestelwagen rijdt binnen.
    case 'delivery':
      return (
        <>
          <span className="stp-sweep absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
          <span className="stp-drive absolute bottom-3 right-3 flex size-11 items-center justify-center rounded-full bg-accent text-white shadow-lg">
            <Truck className="size-5" />
          </span>
        </>
      )
  }
}

/**
 * Geanimeerde stappen: de kaarten verschijnen na elkaar, een gouden tijdlijn loopt langs de nummers
 * en de stappen worden om de beurt uitgelicht (foto zoomt traag in + kleine animatie op de foto).
 * Met de muis op een kaart blijft die stap staan. Zonder animatievoorkeur: gewoon de vier kaarten.
 */
export function AnimatedSteps({
  steps,
  images,
  overlays,
}: {
  steps: Step[]
  images?: string[]
  overlays: (StepOverlay | undefined)[]
}) {
  const ref = useRef<HTMLOListElement>(null)
  const [started, setStarted] = useState(false)
  const [inView, setInView] = useState(false)
  const [active, setActive] = useState(-1)
  const [paused, setPaused] = useState(false)
  const [motion, setMotion] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setMotion(true)
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting)
        if (entry.isIntersecting) setStarted(true)
      },
      { threshold: 0.3 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Eerste stap na het verschijnen van de kaarten, daarna doorlopend (enkel in beeld en niet gepauzeerd).
  useEffect(() => {
    if (!started) return
    if (active === -1) {
      const timeout = setTimeout(() => setActive(0), 150 * steps.length + 500)
      return () => clearTimeout(timeout)
    }
    if (!inView || paused) return
    const timeout = setTimeout(() => setActive((i) => (i + 1) % steps.length), STEP_MS)
    return () => clearTimeout(timeout)
  }, [started, active, inView, paused, steps.length])

  return (
    <div className="mt-10">
      {/* Tijdlijn boven de kaarten (groot scherm, vier kolommen): een bolletje per stap, de lijn vult zich mee. */}
      {motion && (
        <div aria-hidden="true" className="mb-4 hidden grid-cols-4 gap-6 lg:grid">
          {steps.map((step, i) => (
            <div key={step.title} className="relative h-3">
              {i < steps.length - 1 && (
                <span className="absolute left-[2.25rem] right-[-1.5rem] top-1/2 h-[2px] -translate-y-1/2 bg-border">
                  <span
                    className="block h-full origin-left bg-accent transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)]"
                    style={{ transform: `scaleX(${active > i ? 1 : 0})` }}
                  />
                </span>
              )}
              <span
                className={cn(
                  'absolute left-[2.25rem] top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-colors duration-500',
                  active >= i ? 'border-accent bg-accent' : 'border-border bg-background',
                )}
              />
            </div>
          ))}
        </div>
      )}
    <ol
      ref={ref}
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
      onMouseLeave={() => setPaused(false)}
    >
      {steps.map((step, i) => {
        const image = images?.[i]
        const isActive = motion && active === i
        const overlay = overlays[i]
        const number = (
          <span
            className={cn(
              'inline-flex size-10 items-center justify-center rounded-full bg-accent font-serif text-lg font-semibold text-accent-foreground transition-shadow duration-500',
              isActive && 'shadow-[0_0_0_6px_rgba(198,156,77,0.3)]',
            )}
          >
            {i + 1}
          </span>
        )
        return (
          <li
            key={step.title}
            onMouseEnter={() => {
              if (!motion) return
              setPaused(true)
              setActive(i)
            }}
            className={cn(
              'flex flex-col overflow-hidden rounded-sm border bg-card',
              motion && 'transition-[opacity,translate,border-color,box-shadow] duration-[600ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
              motion && !started && 'translate-y-6 opacity-0',
              isActive ? 'border-accent shadow-lg lg:-translate-y-1' : 'border-border',
            )}
            style={motion && started && active === -1 ? { transitionDelay: `${i * 150}ms` } : undefined}
          >
            {image && (
              <div className="relative aspect-[3/2] overflow-hidden bg-muted">
                <Image
                  src={image}
                  alt={step.imageAlt ?? ''}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                  className={cn(
                    'object-cover ease-out',
                    isActive ? 'scale-[1.06] transition-transform duration-[3400ms]' : 'scale-100 transition-transform duration-700',
                  )}
                />
                {isActive && overlay && (
                  <div aria-hidden="true" className="stp-zoom pointer-events-none absolute inset-0">
                    <Overlay kind={overlay} />
                  </div>
                )}
                <span className="absolute left-4 top-4 shadow-sm">{number}</span>
              </div>
            )}
            <div className="p-6">
              {!image && <div className="mb-5">{number}</div>}
              <h3 className="text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          </li>
        )
      })}
    </ol>
    </div>
  )
}
