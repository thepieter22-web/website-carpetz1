import Image from 'next/image'
import { Link } from '@/navigation'

export type FanMat = {
  slug: string
  /** Uitgeknipte mat (doorzichtige achtergrond, /images/design-deurmatten/los/) */
  image: string
  alt: string
}

const productHref = (slug: string) => ({ pathname: '/design-deurmatten/[slug]' as const, params: { slug } })

/** Positie in de waaier: horizontale verschuiving (in matbreedtes), hoogte en draaiing. */
const FAN = [
  { x: -1.5, y: 14, r: -12 },
  { x: -0.5, y: -4, r: -4 },
  { x: 0.5, y: 0, r: 5 },
  { x: 1.5, y: 16, r: 12 },
]

/**
 * Waaier van losse design deurmatten (zelfde beweging als de Instagram-waaier: uitdelen vanuit het
 * midden, met een muis verder openwaaieren en de aangewezen mat recht naar voren). Elke mat linkt
 * naar de productpagina. Stijlen: "Instagram-waaier" in globals.css (.insta-fan / .insta-card).
 * De schaduw volgt de vorm van de mat (drop-shadow op de doorzichtige afbeelding).
 */
export function DesignMatFan({ mats }: { mats: FanMat[] }) {
  return (
    <ul className="insta-fan relative h-[440px] w-[540px]" style={{ "--spread": "82%" } as React.CSSProperties}>
      {mats.slice(0, FAN.length).map((mat, i) => (
        <li
          key={mat.slug}
          className="insta-card absolute left-1/2 top-1/2 w-[170px]"
          style={
            {
              '--x': FAN[i].x,
              '--y': `${FAN[i].y}px`,
              '--r': `${FAN[i].r}deg`,
              '--i': i,
              zIndex: i === 1 || i === 2 ? 2 : 1,
            } as React.CSSProperties
          }
        >
          <Link
            href={productHref(mat.slug)}
            className="block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            <span className="relative block aspect-[600/920] drop-shadow-[0_18px_22px_rgba(40,30,20,0.28)]">
              <Image src={mat.image} alt={mat.alt} fill sizes="170px" className="object-contain" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
