const PATTERN = '/images/design-deurmatten/druk/patroon-fiore-koraal.png'
const TUFTS = '/textures/carpet-tufts.webp'

/**
 * Doorlopende baan tapijt. Het hele vlak schuift telkens precies één patroontegel op (`--tile`),
 * zodat de lus naadloos is. `printed`: met patroon.
 */
function Web({ printed }: { printed: boolean }) {
  return (
    <div className="prr-web absolute inset-x-0 bottom-0 top-[calc(-1*var(--tile))]">
      <div className="absolute inset-0 bg-[#fbfaf7]" />
      {printed && (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: `url(${PATTERN})`, backgroundSize: 'var(--tile) var(--tile)' }}
        />
      )}
      {/* Pool: grijze plukjestextuur vermenigvuldigd over wit of over de print. */}
      <div
        className="absolute inset-0 mix-blend-multiply"
        style={{
          backgroundImage: `url(${TUFTS})`,
          backgroundSize: 'calc(var(--tile) / 2) calc(var(--tile) / 2)',
          opacity: printed ? 0.28 : 0.2,
        }}
      />
    </div>
  )
}

/**
 * Printanimatie voor geprint tapijt: één brede baan tapijt schuift doorlopend onder een vaste printerbrug door.
 * Achter de brug is het tapijt nog wit, ervoor komt het in één stuk bedrukt uit (geen losse matten).
 * Schaalt mee met de breedte van de kolom (container query-eenheden). Puur CSS (.prr-* in globals.css).
 */
export function CarpetRollPrinter() {
  return (
    <div className="@container relative aspect-[4/3] w-full" aria-hidden="true">
      <div className="absolute left-1/2 top-1/2 w-[84cqw] -translate-x-1/2 -translate-y-1/2 [perspective:2400px]">
        {/* Werkvlak (schuin op de vloer), de brug in het midden */}
        <div className="relative h-[62cqw] [--tile:38cqw] [transform-style:preserve-3d] [transform:rotateX(34deg)]">
          {/* Achter de brug: wit tapijt */}
          <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_40%)]">
            <Web printed={false} />
          </div>
          {/* Voor de brug: bedrukt tapijt, in één stuk */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden shadow-[0_18px_30px_-14px_rgba(40,30,20,0.4)] [mask-image:linear-gradient(to_top,transparent,black_30%)]">
            <Web printed />
          </div>

          {/* Schaduw van de brug op het tapijt */}
          <span className="absolute -inset-x-[3%] top-1/2 h-6 bg-black/25 blur-md [transform:translateY(-20%)_translateZ(1px)]" />

          {/* Vaste printerbrug, breder dan het tapijt */}
          <div className="absolute -left-[7%] -right-[7%] top-1/2 h-[8%] [transform:translateY(-60%)_translateZ(16px)]">
            <div className="absolute inset-0 rounded-md bg-gradient-to-b from-neutral-100 via-neutral-200 to-neutral-400 shadow-[0_10px_18px_rgba(40,30,20,0.3)] ring-1 ring-black/10" />
            <span className="absolute inset-x-[3%] top-[38%] h-[2px] rounded-full bg-neutral-400/70" />
            {/* Zijblokken */}
            <span className="absolute -top-[35%] left-0 h-[170%] w-[5%] rounded-md bg-gradient-to-b from-neutral-200 to-neutral-400 shadow-[0_8px_12px_rgba(40,30,20,0.25)] ring-1 ring-black/10" />
            <span className="absolute -top-[35%] right-0 h-[170%] w-[5%] rounded-md bg-gradient-to-b from-neutral-200 to-neutral-400 shadow-[0_8px_12px_rgba(40,30,20,0.25)] ring-1 ring-black/10" />
            {/* Printkop: gaat heen en weer over de volle breedte */}
            <div className="prr-carriage absolute -top-[30%] h-[160%] w-[9%] rounded-md bg-gradient-to-b from-neutral-700 to-neutral-900 shadow-[0_8px_14px_rgba(0,0,0,0.35)]">
              <span className="absolute inset-x-[18%] top-[22%] h-[3px] rounded-full bg-accent" />
              <span className="absolute -bottom-[3px] inset-x-[12%] h-[3px] rounded-full bg-accent/80 blur-[2px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
