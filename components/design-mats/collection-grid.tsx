'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { Link } from '@/navigation'
import { cn } from '@/lib/utils'
import type { DesignMatStyle } from '@/lib/design-mats'

export type DesignCardData = {
  slug: string
  name: string
  style: DesignMatStyle
  styleLabel: string
  isNew: boolean
  /** Patroonmat: in elke maat te bestellen. */
  anySize: boolean
  /** Positie in de collectie (= volgorde "Uitgelicht"). */
  order: number
  /** Laagste prijs incl. btw, voor het sorteren. */
  fromPrice: number
  colors: { id: string; label: string; hex: string; image: string; detail: string }[]
}

export type CollectionLabels = {
  styles: Record<DesignMatStyle | 'all', string>
  filterLabel: string
  sortLabel: string
  sort: { featured: string; priceAsc: string; newest: string }
  /** Al opgemaakt, bv. "Vanaf € 83,16". */
  from: string
  inclVat: string
  newBadge: string
  anySizeBadge: string
  /** Sjabloon met {name} en {color}. */
  showColor: string
}

type Sort = 'featured' | 'priceAsc' | 'newest'
const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '')

/** Productkaart: foto (bij hover de close-up), naam, stijl, kleurbolletjes en "vanaf"-prijs. */
export function DesignCard({ design, labels }: { design: DesignCardData; labels: CollectionLabels }) {
  const [active, setActive] = useState(0)
  const color = design.colors[active]
  const href = { pathname: '/design-deurmatten/[slug]' as const, params: { slug: design.slug } }

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-sm border border-border bg-card transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-accent hover:shadow-lg">
      <Link href={href} className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <div className="relative aspect-square overflow-hidden bg-white">
          <Image
            src={color.image}
            alt={`${design.name} – ${color.label}`}
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, 50vw"
            className="object-cover transition-opacity duration-500 group-hover:opacity-0"
          />
          <Image
            src={color.detail}
            alt=""
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, 50vw"
            className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
          {(design.isNew || design.anySize) && (
            <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
              {design.isNew && (
                <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">{labels.newBadge}</span>
              )}
              {design.anySize && (
                <span className="rounded-full bg-foreground/85 px-2.5 py-1 text-xs font-semibold text-background">{labels.anySizeBadge}</span>
              )}
            </div>
          )}
        </div>
        <div className="px-3 pt-3 sm:px-4 sm:pt-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">{design.styleLabel}</p>
          <h3 className="mt-1 flex items-center gap-1.5 font-serif text-lg font-semibold leading-tight sm:text-xl">
            {design.name}
            <ArrowRight className="size-4 shrink-0 text-accent transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </h3>
        </div>
      </Link>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-2 px-3 pb-3 pt-2 sm:px-4 sm:pb-4">
        <p className="text-sm">
          <span className="font-semibold">{labels.from}</span>{' '}
          <span className="text-xs text-muted-foreground">{labels.inclVat}</span>
        </p>
        {design.colors.length > 1 && (
          <div className="flex gap-1.5">
            {design.colors.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActive(i)}
                aria-pressed={active === i}
                aria-label={fill(labels.showColor, { name: design.name, color: c.label })}
                title={c.label}
                className={cn(
                  'size-6 rounded-full border-2 transition-transform pointer-coarse:size-8',
                  active === i ? 'scale-110 border-accent' : 'border-border hover:scale-105',
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

/** Collectie met filterchips op stijl en sortering. */
export function CollectionGrid({ designs, labels }: { designs: DesignCardData[]; labels: CollectionLabels }) {
  const [style, setStyle] = useState<DesignMatStyle | 'all'>('all')
  const [sort, setSort] = useState<Sort>('featured')

  const visible = useMemo(() => {
    const list = designs.filter((d) => style === 'all' || d.style === style)
    return [...list].sort((a, b) => {
      if (sort === 'priceAsc' && a.fromPrice !== b.fromPrice) return a.fromPrice - b.fromPrice
      if (sort === 'newest' && a.isNew !== b.isNew) return a.isNew ? -1 : 1
      return a.order - b.order
    })
  }, [designs, style, sort])

  const styles = Object.keys(labels.styles) as (DesignMatStyle | 'all')[]

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label={labels.filterLabel} className="flex flex-wrap gap-2">
          {styles.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={style === s}
              onClick={() => setStyle(s)}
              className={cn(
                'min-h-10 rounded-full border px-4 text-sm font-medium transition-colors pointer-coarse:min-h-12',
                style === s ? 'border-accent bg-accent text-accent-foreground' : 'border-border bg-card hover:border-accent/60',
              )}
            >
              {labels.styles[s]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="font-medium">{labels.sortLabel}</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="min-h-12 rounded-sm border border-border bg-background px-3 text-sm pointer-coarse:text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          >
            {(['featured', 'priceAsc', 'newest'] as const).map((s) => (
              <option key={s} value={s}>
                {labels.sort[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map((design) => (
          <li key={design.slug}>
            <DesignCard design={design} labels={labels} />
          </li>
        ))}
      </ul>
    </div>
  )
}
