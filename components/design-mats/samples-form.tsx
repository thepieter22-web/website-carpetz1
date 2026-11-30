'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { Check, CheckCircle2, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DESIGN_MAT_SAMPLES } from '@/lib/design-mats'

export type SampleOption = { key: string; slug: string; name: string; colorLabel: string; image: string }

const inputClass =
  'min-h-12 w-full rounded-sm border border-primary-foreground/25 bg-primary-foreground/5 px-3 text-sm text-primary-foreground placeholder:text-primary-foreground/50 pointer-coarse:text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40'

/**
 * Staal-selector + verzendformulier. Gebruikt het bestaande contactformulier-mechanisme
 * (/api/contact): de aanvraag komt als bericht bij info@carpetz.be binnen.
 * Maximum en "gratis" komen uit DESIGN_MAT_SAMPLES.
 */
export function SamplesForm({ options }: { options: SampleOption[] }) {
  const t = useTranslations('DesignMatsUi.samples')
  const locale = useLocale()
  const { max, free } = DESIGN_MAT_SAMPLES
  const [selected, setSelected] = useState<string[]>([])
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
  const [hint, setHint] = useState<string | null>(null)
  const startedAt = useRef(Date.now())

  // ?staal=<slug> (vanaf een detailpagina): dat design alvast aanvinken.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('staal')
    const option = options.find((o) => o.slug === slug)
    if (option) setSelected([option.key])
  }, [options])

  const toggle = (key: string) => {
    setHint(null)
    setSelected((current) => {
      if (current.includes(key)) return current.filter((k) => k !== key)
      if (current.length >= max) {
        setHint(t('limitReached', { max }))
        return current
      }
      return [...current, key]
    })
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected.length) return setHint(t('noneSelected'))
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const items = selected
      .map((key) => options.find((o) => o.key === key))
      .filter(Boolean)
      .map((o) => `${o!.name} (${o!.colorLabel})`)
      .join(', ')
    const address = [form.street, `${form.postalCode} ${form.city}`.trim(), form.country].filter(Boolean).join(', ')
    setStatus('sending')
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          website: form.website,
          product: t('subject'),
          message: t('message', { free: String(free), items, address }),
          locale,
          page: window.location.pathname,
          startedAt: startedAt.current,
        }),
      })
      setStatus(response.ok ? 'success' : 'error')
    } catch {
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="rounded-sm border border-accent/50 bg-accent/10 p-8 text-center">
        <CheckCircle2 className="mx-auto size-10 text-accent" />
        <p className="mt-4 text-base">{t('success')}</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset>
        <legend className="text-sm font-semibold">{t('pick', { max })}</legend>
        <p className="mt-1 text-xs text-primary-foreground/70" aria-live="polite">
          {t('picked', { count: selected.length, max })}
        </p>
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {options.map((o) => {
            const on = selected.includes(o.key)
            return (
              <li key={o.key}>
                <button
                  type="button"
                  onClick={() => toggle(o.key)}
                  aria-pressed={on}
                  aria-label={t('selectAria', { name: o.name, color: o.colorLabel })}
                  className={cn(
                    'relative block w-full overflow-hidden rounded-sm border-2 text-left transition-colors',
                    on ? 'border-accent' : 'border-transparent hover:border-primary-foreground/40',
                  )}
                >
                  <span className="relative block aspect-square bg-white">
                    <Image src={o.image} alt="" fill sizes="(min-width: 1024px) 12vw, 30vw" className="object-cover" />
                    {on && (
                      <span className="absolute right-1 top-1 inline-flex size-6 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Check className="size-4" />
                      </span>
                    )}
                  </span>
                  <span className="block truncate px-1 py-1 text-xs font-medium">
                    {o.name}
                    <span className="block truncate font-normal text-primary-foreground/70">{o.colorLabel}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {hint && (
          <p role="alert" className="mt-3 text-sm text-accent">
            {hint}
          </p>
        )}
      </fieldset>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t('name')}</span>
          <input name="name" required autoComplete="name" className={inputClass} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t('email')}</span>
          <input name="email" type="email" inputMode="email" required autoComplete="email" className={inputClass} />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">{t('street')}</span>
          <input name="street" required autoComplete="street-address" className={inputClass} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t('postalCode')}</span>
          <input name="postalCode" required autoComplete="postal-code" inputMode="numeric" className={inputClass} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t('city')}</span>
          <input name="city" required autoComplete="address-level2" className={inputClass} />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">{t('country')}</span>
          <input name="country" required autoComplete="country-name" className={inputClass} />
        </label>
      </div>
      {status === 'error' && (
        <p role="alert" className="text-sm text-accent">
          {t('error')}
        </p>
      )}
      <button
        type="submit"
        disabled={status === 'sending'}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-accent px-6 py-3.5 text-sm font-medium uppercase tracking-wide text-accent-foreground transition-all hover:brightness-105 disabled:opacity-70 sm:w-auto"
      >
        {status === 'sending' ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            {t('sending')}
          </>
        ) : (
          t('submit', { free: String(free) })
        )}
      </button>
    </form>
  )
}
