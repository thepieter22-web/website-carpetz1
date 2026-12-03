'use client'

import { useEffect, useRef, useState } from 'react'
import type { CountryCode } from '@/lib/vat'

/** Postcodeformaat per land: België 4 cijfers, Nederland 4 cijfers + 2 letters. */
export function isPostcodeFormat(country: CountryCode, postcode: string) {
  const p = postcode.replace(/\s+/g, '').toUpperCase()
  return country === 'NL' ? /^\d{4}[A-Z]{2}$/.test(p) : /^\d{4}$/.test(p)
}

/** "Berkenlaan 1D bus 3" → { street: "Berkenlaan", number: "1D" }. */
export function splitStreet(value: string) {
  const m = value.trim().match(/^(.+?)[\s,]+(\d+[A-Za-z]?)\b/)
  return m ? { street: m[1].trim(), number: m[2] } : null
}

export type AddressCheck = 'ok' | 'notFound' | null

interface Options {
  country: CountryCode
  postcode: string
  street: string
  city: string
  setCity: (value: string) => void
  setStreet: (value: string) => void
}

/**
 * Hulp bij het adres (via /api/adres):
 * - postcode → gemeente (één gemeente: automatisch ingevuld; meerdere: keuzelijst voor de klant);
 * - Nederland: postcode → ook de straatnaam, als die nog leeg is;
 * - postcode + straat + huisnummer → controle in het adresregister (Vlaanderen en Nederland).
 * Alles is vrijblijvend: lukt een opzoeking niet, dan vult de klant gewoon zelf in.
 */
export function useAddressAssist({ country, postcode, street, city, setCity, setStreet }: Options) {
  const [places, setPlaces] = useState<string[]>([])
  const [unknownPostcode, setUnknownPostcode] = useState(false)
  const [check, setCheck] = useState<AddressCheck>(null)
  // Laatste automatisch ingevulde gemeente: die mag bij een andere postcode overschreven worden, een zelf getypte niet.
  const autoCity = useRef('')
  const latest = useRef({ city, street, setCity, setStreet })
  latest.current = { city, street, setCity, setStreet }

  const validPostcode = isPostcodeFormat(country, postcode)
  const code = postcode.replace(/\s+/g, '').toUpperCase()

  useEffect(() => {
    setPlaces([])
    setUnknownPostcode(false)
    if (!validPostcode) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/adres?${new URLSearchParams({ land: country, postcode: code })}`, { signal: controller.signal })
        if (!res.ok) return
        const data: { places?: string[]; street?: string; unknownPostcode?: boolean } = await res.json()
        const found = data.places ?? []
        setPlaces(found)
        setUnknownPostcode(Boolean(data.unknownPostcode))
        const now = latest.current
        const cityFree = !now.city.trim() || now.city === autoCity.current
        if (found.length === 1 && cityFree) {
          autoCity.current = found[0]
          now.setCity(found[0])
        }
        if (data.street && !now.street.trim()) now.setStreet(`${data.street} `)
      } catch {}
    }, 350)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [country, code, validPostcode])

  const parts = splitStreet(street)
  const streetName = parts?.street ?? ''
  const number = parts?.number ?? ''

  useEffect(() => {
    setCheck(null)
    if (!validPostcode || !streetName || !number) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/adres?${new URLSearchParams({ land: country, postcode: code, straat: streetName, huisnummer: number })}`,
          { signal: controller.signal },
        )
        if (!res.ok) return
        const data: { check?: string } = await res.json()
        setCheck(data.check === 'ok' || data.check === 'notFound' ? data.check : null)
      } catch {}
    }, 900)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [country, code, validPostcode, streetName, number])

  /** Klant kiest zelf een gemeente uit de lijst. */
  const pickCity = (name: string) => {
    autoCity.current = name
    setCity(name)
  }

  return { places, unknownPostcode, check, pickCity }
}
