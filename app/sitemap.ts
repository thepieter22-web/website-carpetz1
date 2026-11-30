import type { MetadataRoute } from 'next'
import { locales } from '@/i18n'
import { absoluteUrl, getLocalizedPath, SITE_URL } from '@/routing'
import { DESIGN_MATS } from '@/lib/design-mats'

/** Publieke pagina's (interne paden; Franse vertaalde paden worden automatisch ingevuld). */
const routes = [
  '',
  '/logomat',
  '/logomat/go',
  '/logomat/green',
  '/logomat/studio',
  '/logomat/studio/pro',
  '/logomat/grip',
  '/logomat/scrape',
  '/logomat/vergelijk',
  '/geprint-tapijt',
  '/geprint-tapijt/winkel',
  '/geprint-tapijt/kantoor',
  '/geprint-tapijt/showroom',
  '/geprint-tapijt/horeca',
  '/prijs-berekenen',
  '/design-deurmatten',
  '/event-tapijt',
  '/event-tapijt/loper',
  '/event-tapijt/eventvloer',
  '/event-tapijt/beurstapijt',
  '/over-ons',
  '/contact',
]

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()

  // Detailpagina's van de design deurmatten (vertaald pad + slug).
  const designUrl = (l: string, slug: string) => `${SITE_URL}/${l}${getLocalizedPath(l, '/design-deurmatten')}/${slug}`
  const designPages = DESIGN_MATS.flatMap((d) =>
    locales.map((locale) => ({
      url: designUrl(locale, d.slug),
      lastModified,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, designUrl(l, d.slug)])) },
    }))
  )

  // Elke pagina bestaat in het Nederlands en het Frans.
  return [...routes.flatMap((route) =>
    locales.map((locale) => ({
      url: absoluteUrl(locale, route),
      lastModified,
      changeFrequency: 'monthly' as const,
      priority: route === '' ? 1 : 0.8,
      alternates: {
        languages: Object.fromEntries(locales.map((l) => [l, absoluteUrl(l, route)])),
      },
    }))
  ), ...designPages]
}
