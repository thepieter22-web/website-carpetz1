/**
 * Bewaart het voorbeeld en het originele logo tussen configurator en winkelwagen.
 *
 * Eerst sessionStorage (overleeft een herlaadbeurt). Grote logo's (bv. een foto
 * van een smartphone) passen daar vaak niet in (limiet ~5 MB); dan blijven ze
 * in het geheugen, wat volstaat omdat de overgang naar de winkelwagen een
 * client-side navigatie is.
 */
const memory = new Map<string, string>()

/**
 * matPrint: patroonmat (design + herhaling) voor het interne drukbestand; leeg bij andere matten.
 * matSummary: wat de winkelwagen over het product toont (zie OrderSummary).
 * matConfig: volledige logomat-configuratie, om ze vanuit de winkelwagen te kunnen wijzigen.
 */
export type OrderAssetKey = "matPreview" | "matLogo" | "matTexts" | "matPrint" | "matSummary" | "matConfig"

/** Productinfo voor de winkelwagen. Naam en kleur zijn al vertaald (taal van de configurator). */
export type OrderSummary =
  | { kind: "logomat" }
  | { kind: "design"; slug: string; name: string; color: string; colorId: string; repeat: number | null }

export function readOrderSummary(): OrderSummary {
  try {
    const parsed = JSON.parse(readOrderAsset("matSummary") || "null")
    if (parsed?.kind === "design" && typeof parsed.slug === "string") return parsed
  } catch {}
  return { kind: "logomat" }
}

export function saveOrderAsset(key: OrderAssetKey, value: string) {
  memory.set(key, value)
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // Te groot voor sessionStorage: oude waarde wissen zodat er geen verkeerd logo blijft hangen.
    try {
      sessionStorage.removeItem(key)
    } catch {}
  }
}

export function readOrderAsset(key: OrderAssetKey): string {
  try {
    const stored = sessionStorage.getItem(key)
    if (stored) return stored
  } catch {}
  return memory.get(key) ?? ""
}
