import Image from 'next/image'

const DIR = '/images/hero-print/'
/** Motieven die na elkaar geprint worden (afwisselend). */
const MOTIFS = ['motief-1-recht.webp', 'motief-2-recht.webp']
/** Matten op de band: twee keer de reeks, zodat de band naadloos kan doorlopen. */
const SLOTS = [...MOTIFS, ...MOTIFS]

/** Eén mat op de band (met een kleine tussenruimte tot de volgende). */
function Mat({ motif }: { motif?: string }) {
  return (
    <div className="relative h-1/4 pb-[7.4%]">
      <div className="relative size-full overflow-hidden rounded-[3px] shadow-[0_14px_22px_-10px_rgba(40,30,20,0.35)]">
        <Image src={`${DIR}logomat-blanco-wit.webp`} alt="" fill sizes="360px" className="object-cover" />
        {motif && (
          // Motief vermenigvuldigd met de witte pool, zodat de textuur zichtbaar blijft
          <Image src={DIR + motif} alt="" fill sizes="360px" className="object-cover mix-blend-multiply" />
        )}
      </div>
    </div>
  )
}

/** Band met matten; `printed`: met motief. Beide banden lopen gelijk, zodat een mat onder de brug half/half is. */
function Belt({ printed }: { printed: boolean }) {
  return (
    <div className="pr-belt absolute inset-x-0 h-[432%]" style={{ top: printed ? '-100%' : '0%' }}>
      {SLOTS.map((motif, i) => (
        <Mat key={i} motif={printed ? motif : undefined} />
      ))}
    </div>
  )
}

/**
 * Animatie op de eerste hero-slide: een vaste printerbrug waar witte logomatten (zonder rubberen boord)
 * na elkaar doorheen schuiven. Achter de brug liggen altijd blanco matten klaar; wat de brug gepasseerd is,
 * komt er geprint uit, afwisselend met twee motieven. De printkop gaat heen en weer over de brug.
 * Puur CSS (.pr-* in globals.css), loopt doorlopend.
 */
export function CarpetPrinter() {
  return (
    <div className="relative h-[460px] w-[540px] [perspective:4000px]" aria-hidden="true">
      <div className="absolute left-1/2 top-1/2 w-[360px] -translate-x-1/2 -translate-y-1/2">
        {/* Werkvlak (schuin op de vloer): 2 mathoogtes, de brug in het midden */}
        <div className="relative aspect-[1443/2000] [transform-style:preserve-3d] [transform:rotateX(30deg)]">
          {/* Achter de brug: blanco matten (komen achteraan in beeld) */}
          <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_35%)]">
            <Belt printed={false} />
          </div>
          {/* Voor de brug: geprinte matten (verdwijnen vooraan uit beeld) */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden [mask-image:linear-gradient(to_top,transparent,black_30%)]">
            <Belt printed />
          </div>

          {/* Schaduw van de brug op de band */}
          <span className="absolute -inset-x-[4%] top-1/2 h-6 bg-black/25 blur-md [transform:translateY(-20%)_translateZ(1px)]" />

          {/* Vaste printerbrug */}
          <div className="absolute -left-[10%] -right-[10%] top-1/2 h-[7%] [transform:translateY(-60%)_translateZ(16px)]">
            <div className="absolute inset-0 rounded-md bg-gradient-to-b from-neutral-100 via-neutral-200 to-neutral-400 shadow-[0_10px_18px_rgba(40,30,20,0.3)] ring-1 ring-black/10" />
            <span className="absolute inset-x-[3%] top-[38%] h-[2px] rounded-full bg-neutral-400/70" />
            {/* Zijblokken van de brug */}
            <span className="absolute -top-[35%] left-0 h-[170%] w-[7%] rounded-md bg-gradient-to-b from-neutral-200 to-neutral-400 shadow-[0_8px_12px_rgba(40,30,20,0.25)] ring-1 ring-black/10" />
            <span className="absolute -top-[35%] right-0 h-[170%] w-[7%] rounded-md bg-gradient-to-b from-neutral-200 to-neutral-400 shadow-[0_8px_12px_rgba(40,30,20,0.25)] ring-1 ring-black/10" />
            {/* Printkop */}
            <div className="pr-carriage absolute -top-[30%] h-[160%] w-[15%] rounded-md bg-gradient-to-b from-neutral-700 to-neutral-900 shadow-[0_8px_14px_rgba(0,0,0,0.35)]">
              <span className="absolute inset-x-[18%] top-[22%] h-[3px] rounded-full bg-accent" />
              <span className="absolute -bottom-[3px] inset-x-[12%] h-[3px] rounded-full bg-accent/80 blur-[2px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
