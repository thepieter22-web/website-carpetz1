'use client'

import { useState } from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'

/**
 * Voorvertoning van de bestelde mat die uitrolt (bedankpagina). De animatie (.mat-peek / .mat-unroll-*
 * in globals.css) start pas als de afbeelding geladen is: anders is het uitrollen al voorbij voordat
 * de foto uit de opslag binnen is, en verschijnt de mat in één keer.
 */
export function UnrollPreview({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false)

  return (
    <div className={cn('relative w-36 sm:w-44', loaded ? 'mat-peek' : 'rotate-[14deg] opacity-0')}>
      <div className={cn('relative overflow-hidden rounded-[4px] shadow-xl', loaded && 'mat-unroll-sheet')}>
        <Image
          src={src}
          alt={alt}
          width={400}
          height={600}
          sizes="(min-width: 640px) 176px, 144px"
          className="block h-auto w-full"
          onLoad={() => setLoaded(true)}
          // Lukt het laden niet, toon dan toch (zonder animatie te blokkeren)
          onError={() => setLoaded(true)}
        />
      </div>
      {loaded && <div className="mat-unroll-roll absolute -inset-x-[3%]" />}
    </div>
  )
}
