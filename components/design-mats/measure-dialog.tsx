'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Ruler } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Link "Hoe meet ik op?" die een venster met meetinstructies opent. */
export function MeasureDialog({ className }: { className?: string }) {
  const t = useTranslations('DesignMatsUi')
  const [open, setOpen] = useState(false)
  const steps = t.raw('measure.steps') as string[]

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          'inline-flex min-h-12 items-center gap-2 text-sm font-semibold text-foreground underline decoration-accent decoration-2 underline-offset-4 hover:text-accent'
        }
      >
        <Ruler className="size-4 text-accent" aria-hidden="true" />
        {t('measureLink')}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('measure.title')}</DialogTitle>
          </DialogHeader>
          <ol className="space-y-3">
            {steps.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-2 inline-flex min-h-12 items-center justify-center rounded-sm border border-foreground/25 px-6 text-sm font-medium uppercase tracking-wide hover:bg-foreground hover:text-background"
          >
            {t('measure.close')}
          </button>
        </DialogContent>
      </Dialog>
    </>
  )
}
