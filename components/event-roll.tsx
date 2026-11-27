'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'

/**
 * Opgerold event tapijt (homepage): rolt binnen zodra het in beeld komt en zweeft daarna zachtjes.
 * Bij "minder beweging" staat de foto gewoon stil (zie globals.css).
 */
export function EventRoll({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  const [loaded, setLoaded] = useState(false)
  // Pas animeren als de foto er is, anders is het binnenrollen al voorbij voor je iets ziet.
  const visible = inView && loaded

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          observer.disconnect()
        }
      },
      // Ook als de bezoeker al voorbij gescrold is (bv. via een anker), meteen tonen.
      { rootMargin: '100000px 0px -10% 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="relative mx-auto aspect-[4/3] w-4/5 sm:w-3/4">
      {/* Zachte schaduw op de "vloer" die meebeweegt met het zweven */}
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-x-[12%] bottom-[14%] h-[8%] rounded-[50%] bg-foreground/15 blur-xl',
          visible ? 'event-roll-shadow' : 'opacity-0',
        )}
      />
      <div className={cn('absolute inset-0', visible ? 'event-roll-in' : 'opacity-0')}>
        <div className={cn('absolute inset-0', visible && 'event-roll-float')}>
          <Image src={src} alt={alt} fill sizes="(max-width: 1024px) 80vw, 40vw" className="object-contain" onLoad={() => setLoaded(true)} />
        </div>
      </div>
    </div>
  )
}
