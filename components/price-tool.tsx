'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Cta } from '@/components/cta'
import { PrintedCarpetSimulator } from '@/components/printed-carpet-simulator'
import { cn } from '@/lib/utils'
import { RunnerDesigner } from '@/components/runner-designer'
import { StandDesigner } from '@/components/stand-designer'
import { contactHref } from '@/components/price-tool-parts'

/**
 * Prijscalculator (/prijs-berekenen). Hergebruikt enkel bestaande prijslogica:
 * - geprint tapijt: PrintedCarpetSimulator,
 * - event loper: RunnerDesigner (maat, ontwerp en 3D-voorvertoning; richtprijs RUNNER_PRICE_PER_M2),
 * - beurstapijt: StandDesigner (standmaat, ontwerp, banen van 1,98 m en 3D-stand; prijs op aanvraag).
 * Logomatten staan hier bewust niet: die hebben hun eigen configurator met prijs op /logomat.
 * Productkeuze voorinvullen met ?product=geprint-tapijt|loper|eventvloer|beurstapijt.
 */
export const PRICE_PRODUCTS = ['geprint-tapijt', 'loper', 'eventvloer', 'beurstapijt'] as const
export type PriceProduct = (typeof PRICE_PRODUCTS)[number]

/** Sfeerfoto per product: vult het hele tabblad, iets transparant zodat de naam leesbaar blijft. */
const PRODUCT_IMAGES: Record<PriceProduct, { src: string; position: string }> = {
  'geprint-tapijt': { src: '/images/geprint-tapijt.webp', position: 'object-center' },
  loper: { src: '/images/event-loper-40-jaar.webp', position: 'object-[50%_75%]' },
  // TODO: vervangen door een echte eventvloerfoto zodra die er is.
  eventvloer: { src: '/images/showroom-auto-presentatiemat.webp', position: 'object-center' },
  beurstapijt: { src: '/images/beurstapijt-bosvloer-stand.webp', position: 'object-center' },
}


const isProduct = (value: string | null): value is PriceProduct =>
  !!value && (PRICE_PRODUCTS as readonly string[]).includes(value)

export function PriceTool() {
  const t = useTranslations('PriceTool')
  const searchParams = useSearchParams()
  const initial = searchParams.get('product')
  const [product, setProduct] = useState<PriceProduct>(isProduct(initial) ? initial : 'geprint-tapijt')

  const choose = (next: PriceProduct) => {
    setProduct(next)
    // URL bijwerken zodat de keuze deelbaar is (de canonical blijft zonder parameters).
    const params = new URLSearchParams(window.location.search)
    params.set('product', next)
    window.history.replaceState(null, '', `${window.location.pathname}?${params}`)
  }

  return (
    <div>
      <div role="tablist" aria-label={t('productLabel')} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PRICE_PRODUCTS.map((id) => {
          const active = product === id
          const image = PRODUCT_IMAGES[id]
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => choose(id)}
              className={cn(
                'group relative flex aspect-[4/3] items-end overflow-hidden rounded-sm border bg-card text-left transition-all sm:aspect-[16/10]',
                active ? 'border-accent ring-2 ring-accent' : 'border-border hover:border-accent/60',
              )}
            >
              <Image
                src={image.src}
                alt=""
                fill
                sizes="(min-width: 640px) 25vw, 50vw"
                className={cn(
                  'object-cover transition-all duration-300',
                  image.position,
                  active ? 'opacity-80' : 'opacity-45 group-hover:scale-105 group-hover:opacity-65',
                )}
              />
              {/* Lichte overgang onderaan zodat de naam altijd goed leesbaar is. */}
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-card via-card/80 to-transparent" />
              <span className="relative flex w-full items-center gap-2 px-3 pb-3 font-serif text-base font-semibold leading-tight sm:px-4 sm:pb-4 sm:text-xl">
                {active && <span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-accent" />}
                {t(`products.${id}`)}
              </span>
            </button>
          )
        })}
      </div>

      <div role="tabpanel" className="mt-8">
        {product === 'geprint-tapijt' && <PrintedCarpetSimulator />}
        {product === 'loper' && <RunnerDesigner />}
        {product === 'beurstapijt' && <StandDesigner />}
        {product === 'eventvloer' && (
          <OnRequest product={product} onShowPrinted={() => choose('geprint-tapijt')} />
        )}
      </div>
    </div>
  )
}

// TODO: prijslogica voor eventvloer en beurstapijt (nu: prijs op aanvraag).
function OnRequest({ product, onShowPrinted }: { product: 'eventvloer' | 'beurstapijt'; onShowPrinted: () => void }) {
  const t = useTranslations('PriceTool.onRequest')
  return (
    <div className="max-w-2xl rounded-sm border border-border bg-card p-6 sm:p-8">
      <h2 className="font-serif text-2xl font-semibold">{t('title')}</h2>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">
        {t(product === 'eventvloer' ? 'floor' : 'stand')}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('hint')}</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Cta href={contactHref({ product })} variant="accent">
          {t('quote')}
        </Cta>
        <button
          type="button"
          onClick={onShowPrinted}
          className="inline-flex min-h-12 items-center justify-center rounded-sm border border-foreground/25 px-6 py-3 text-sm font-medium uppercase tracking-wide transition-colors hover:bg-foreground hover:text-background"
        >
          {t('toPrinted')}
        </button>
      </div>
    </div>
  )
}
