'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'

const DIR = '/images/hero-logomat/'

/** Effen matten (bovenaanzicht) met de gemiddelde kleur voor het kleurbolletje. */
const COLORS = [
  { id: 'grijsblauw', hex: '#889cad' },
  { id: 'blauw', hex: '#6fa2c5' },
  { id: 'oranje', hex: '#ee9f24' },
  { id: 'rood', hex: '#a7555e' },
  { id: 'marine', hex: '#162860' },
]

/** Logo's en de 3D-weergave van de logomat met dat logo. Carpetz zelf als woordmerk (geen afbeelding). */
const LOGOS: { id: string; logo: string | null; render: string }[] = [
  { id: 'c', logo: `${DIR}logo-c.webp`, render: `${DIR}render-c-logo.webp` },
  { id: 'jps', logo: `${DIR}logo-jps.webp`, render: `${DIR}render-jps.webp` },
  { id: 'aj', logo: `${DIR}logo-aj.webp`, render: `${DIR}render-aj.webp` },
  { id: 'carpetz', logo: null, render: `${DIR}render-carpetz.webp` },
]

const COLOR_MS = 850
const LOGO_MS = 2000
/** Na het laatste logo even blijven staan en dan opnieuw beginnen. */
const HOLD_MS = 1600

type Step = { phase: 'color'; i: number } | { phase: 'logo'; i: number }
const STEPS: Step[] = [
  ...COLORS.map((_, i) => ({ phase: 'color' as const, i })),
  ...LOGOS.map((_, i) => ({ phase: 'logo' as const, i })),
]

function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-serif leading-none text-foreground', className)}>
      Carpetz<span className="text-accent">.</span>
    </span>
  )
}

/**
 * Animatie op de hero-slide "Logomatten":
 * 1. "Kies je kleur": een effen logomat wisselt van kleur, het bijhorende bolletje licht op.
 * 2. "Upload je logo": de mat staat in 3D met een logo; het bijhorende kaartje onderaan licht op.
 * Start telkens opnieuw als de slide verschijnt (wordt dan opnieuw gemonteerd). "Minder beweging": eindbeeld.
 */
export function LogomatShowcase({ labels }: { labels: { stepColor: string; stepLogo: string } }) {
  const [step, setStep] = useState(0)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])

  useEffect(() => {
    if (reduced) return
    const current = STEPS[step]
    const last = step === STEPS.length - 1
    const ms = current.phase === 'color' ? COLOR_MS : LOGO_MS + (last ? HOLD_MS : 0)
    const id = window.setTimeout(() => setStep((s) => (s + 1) % STEPS.length), ms)
    return () => window.clearTimeout(id)
  }, [step, reduced])

  const current: Step = reduced ? { phase: 'logo', i: LOGOS.length - 1 } : STEPS[step]
  const isColor = current.phase === 'color'

  /** Effen mat in de kleurfase; daarna de 3D-mat met logo (vloeiend in elkaar over). */
  const flatIndex = isColor ? current.i : -1
  const logoIndex = isColor ? -1 : current.i

  return (
    <div className="relative flex h-[460px] w-[540px] flex-col items-center" aria-hidden="true">
      {/* Stapje bovenaan */}
      <div className="relative h-8 w-full">
        {[labels.stepColor, labels.stepLogo].map((text, n) => {
          const active = (n === 0) === isColor
          return (
            <p
              key={text}
              className={cn(
                'absolute inset-x-0 flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-foreground/70 transition-[opacity,transform] duration-500',
                active ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0',
              )}
            >
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-foreground text-[11px] tracking-normal text-background">
                {n + 1}
              </span>
              {text}
            </p>
          )
        })}
      </div>

      {/* Mat */}
      <div className="relative w-full flex-1">
        {COLORS.map((c, i) => (
          <div
            key={c.id}
            className={cn(
              'absolute left-1/2 top-1/2 w-[400px] -translate-x-1/2 -translate-y-1/2 transition-opacity ease-out',
              flatIndex === i ? 'opacity-100 duration-500' : 'opacity-0',
              // Naar de 3D-mat: eerst de effen mat weg, dan pas de 3D-mat (geen schim van twee matten door elkaar)
              flatIndex === -1 ? 'duration-200' : 'duration-500',
            )}
          >
            {/* Effen mat is rechthoekig: gewone schaduw (drop-shadow gaf een grijze rechthoek tijdens het uitfaden) */}
            <span className="relative block aspect-[409/283] rounded-[3px] shadow-[0_18px_30px_-10px_rgba(40,30,20,0.4)]">
              <Image src={`${DIR}mat-${c.id}.webp`} alt="" fill sizes="400px" className="object-contain" />
            </span>
          </div>
        ))}
        {LOGOS.map((l, i) => (
          <div
            key={l.id}
            className={cn(
              'absolute left-1/2 top-1/2 w-[500px] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500 ease-out',
              logoIndex === i ? 'opacity-100' : 'opacity-0',
              logoIndex === 0 && i === 0 && 'delay-200',
            )}
          >
            <span className="relative block aspect-[998/672]">
              <Image src={l.render} alt="" fill sizes="500px" className="object-contain drop-shadow-[0_18px_22px_rgba(40,30,20,0.25)]" />
            </span>
          </div>
        ))}

      </div>

      {/* Onderaan: kleurbolletjes of logokaartjes */}
      <div className="relative h-20 w-full">
        <div
          className={cn(
            'absolute inset-0 flex items-center justify-center gap-3 transition-[opacity,transform] duration-500',
            isColor ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
          )}
        >
          {COLORS.map((c, i) => (
            <span
              key={c.id}
              className={cn(
                'size-9 rounded-full shadow-sm ring-offset-2 ring-offset-background transition-[transform,box-shadow] duration-300',
                isColor && current.i === i ? 'scale-110 ring-2 ring-foreground/70' : 'scale-100',
              )}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
        <div
          className={cn(
            'absolute inset-0 flex items-center justify-center gap-3 transition-[opacity,transform] duration-500',
            !isColor ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
          )}
        >
          {LOGOS.map((l, i) => {
            // Het kaartje van het logo dat op de mat staat licht op
            const active = logoIndex === i
            return (
              <span
                key={l.id}
                className={cn(
                  'flex size-16 items-center justify-center rounded-md bg-white p-2.5 shadow-md ring-1 ring-black/5 transition-[transform,box-shadow,opacity] duration-300',
                  active ? '-translate-y-1.5 scale-110 opacity-100 shadow-lg ring-2 ring-accent' : 'opacity-55',
                )}
              >
                {l.logo ? (
                  <span className="relative block size-full">
                    <Image src={l.logo} alt="" fill sizes="64px" className="object-contain" />
                  </span>
                ) : (
                  <Wordmark className="text-sm" />
                )}
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}
