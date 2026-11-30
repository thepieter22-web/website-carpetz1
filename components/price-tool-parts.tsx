'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowRight, Loader2 } from 'lucide-react'
import { Cta } from '@/components/cta'
import { useRouter } from '@/navigation'
import { cn } from '@/lib/utils'

/** Gedeelde onderdelen van de prijscalculator (components/price-tool.tsx en de ontwerpers). */

/** Contactformulier voorinvullen (zie components/contact-form.tsx). */
export function contactHref(params: Record<string, string | number>) {
  const query = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))
  return { pathname: '/contact' as const, query }
}

export const inputClass =
  'min-h-12 w-full rounded-sm border border-border bg-background px-3 text-sm pointer-coarse:text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30'

export function choiceClass(active: boolean) {
  return cn(
    'min-h-12 rounded-sm border px-4 py-2.5 text-sm font-medium transition-all',
    active ? 'border-accent bg-accent/10 text-foreground' : 'border-border hover:border-accent/50',
  )
}

/**
 * Samenvatting rechts: regels + indicatieve prijs + offerteknop.
 * Met `onQuote` wordt eerst het ontwerp klaargezet (beelden voor de bijlagen) en pas daarna doorgegaan naar /contact.
 */
export function ResultCard({
  rows,
  totalLabel,
  total,
  note,
  quoteHref,
  extra,
  onQuote,
}: {
  rows: { label: string; value: string }[]
  totalLabel: string
  total: string
  note: string
  quoteHref: ReturnType<typeof contactHref>
  extra?: React.ReactNode
  onQuote?: () => Promise<void>
}) {
  const t = useTranslations('PriceTool')
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const quote = async () => {
    setBusy(true)
    try {
      await onQuote?.()
    } catch {
      // Beelden klaarzetten mislukt: de aanvraag zelf mag niet blokkeren.
    }
    router.push(quoteHref)
  }

  return (
    <div className="rounded-sm border border-border bg-card p-6 lg:sticky lg:top-24">
      <dl className="space-y-2 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4 text-muted-foreground">
            <dt>{row.label}</dt>
            <dd className="text-right font-medium text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-end justify-between gap-4 border-t border-border pt-4">
        <span className="font-semibold">{totalLabel}</span>
        <span className="text-2xl font-bold text-accent">{total}</span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p>
      <div className="mt-6 flex flex-col gap-3">
        {extra}
        {onQuote ? (
          <button
            type="button"
            onClick={quote}
            disabled={busy}
            className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm border border-accent bg-accent px-6 py-3.5 text-sm font-medium uppercase tracking-wide text-accent-foreground transition-all hover:brightness-105 disabled:opacity-80"
          >
            {t('quoteWithData')}
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />}
          </button>
        ) : (
          <Cta href={quoteHref} variant={extra ? 'outline' : 'accent'} className="w-full">
            {t('quoteWithData')}
          </Cta>
        )}
      </div>
    </div>
  )
}
