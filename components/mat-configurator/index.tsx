"use client"
import { getMatTypes } from "@/lib/mat-type-data"
import { useMessages, useTranslations } from "next-intl"
import { Link, useRouter } from "@/navigation"
import Image from "next/image"
import { PRINTGRASS_COLORS } from "@/lib/printgrass-colors"
import { useState, useCallback, useEffect, type ReactNode } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ColorPalette } from "./color-palette"
import { LogoControls, MatCanvas } from "./mat-canvas"
import { LogoUploader } from "./logo-uploader"
import { getPriceSummary } from "./price-calculator"
import { MatArViewer } from "./mat-ar-viewer"
import { MobileOrderBar } from "./mobile-order-bar"
import { TextEditor } from "./text-editor"
import { Switch } from "@/components/ui/switch"
import { DEFAULT_FONT_ID, getMatFont } from "@/lib/mat-fonts"
import { readOrderAsset, saveOrderAsset } from "@/lib/order-assets"
import { STANDARD_SIZES, type MatConfig, type MatText, MAT_COLORS, PRICING, TEXT_LIMITS, hasFreeColors, isHexColor, nearestPaletteCode } from "@/lib/mat-config"
import { SIGNATURE_COLORS } from "@/lib/signature-colors"
import { usePriceFormatter } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Upload,
  Eraser,
  Loader2,
  Crop,
} from "lucide-react"
import { LogoCropper } from "./logo-cropper"
import { removeLogoBackground } from "@/lib/remove-background"

const TYPE_PREVIEW_IMAGES: Record<string, string> = {
  "indoor-go": "/images/logomat-carpetz-go-v2.jpg",
  "indoor-green": "/images/logomat-CarpetzGreen-detail.webp",
  "indoor-studio": "/images/logomat-carpetz-studio-v3.jpg",
  "indoor-pro": "/images/logomat-CarpetzPro-detail.webp",
  "outdoor-grip": "/images/logomat-printgrass-detail.webp",
  "outdoor-scrape": "/images/logomat-carpetz-scrape-v6.jpg",
}

const DEFAULT_CONFIG: MatConfig = {
  type: "indoor",
  indoorSubtype: "go",
  outdoorSubtype: "grip",
  placement: "floor",
  orientation: "landscape",
  rubberBorder: true,
  size: {
    width: 40,
    height: 60,
    isCustom: false,
  },
  colorCode: "C1",
  logo: {
    file: null,
    dataUrl: null,
    position: { x: 0.5, y: 0.5 },
    scale: 1,
    rotation: 0,
  },
  quantity: 1,
  logoColors: 1,
  texts: [],
}

type IndoorSubtype = "go" | "green" | "studio" | "pro"
type OutdoorSubtype = "grip" | "scrape"
type Subtype = IndoorSubtype | OutdoorSubtype
type ColorSet = "standard" | "printgrass" | "signature"
type TabKey = "product" | "size" | "design" | "quantity"

const TABS: TabKey[] = ["product", "size", "design", "quantity"]

// Enkel Go en Studio in de configurator (Green en Pro worden niet meer aangeboden).
const INDOOR_SUBTYPES: IndoorSubtype[] = ["go", "studio"]
const OUTDOOR_SUBTYPES: OutdoorSubtype[] = ["grip", "scrape"]
const ALL_TYPES: { type: "indoor" | "outdoor"; subtype: Subtype }[] = [
  ...INDOOR_SUBTYPES.map((subtype) => ({ type: "indoor" as const, subtype })),
  ...OUTDOOR_SUBTYPES.map((subtype) => ({ type: "outdoor" as const, subtype })),
]

/** Type met de badge "Meest gekozen"; null = geen badge (keuze nog te bevestigen). */
const POPULAR_SUBTYPE: Subtype | null = null

/** Aantal kleuren dat het palet toont vóór "Meer kleuren". */
const COLLAPSED_COLORS = 16

/** Id van het besteloverzicht: zolang dat in beeld is, verdwijnt de mobiele bestelbalk. */
const ORDER_SUMMARY_ID = "order-summary"
const LOGO_INPUT_ID = "logomat-logo-input"

function colorSetFor(type: "indoor" | "outdoor", outdoorSubtype: OutdoorSubtype): ColorSet {
  if (type !== "outdoor") return "standard"
  return outdoorSubtype === "grip" ? "printgrass" : "signature"
}

function colorsFor(set: ColorSet) {
  return set === "printgrass" ? PRINTGRASS_COLORS : set === "signature" ? SIGNATURE_COLORS : MAT_COLORS
}

/** Hexwaarde van een kleurcode uit eender welk palet (of de hexcode zelf). */
function colorHex(code: string) {
  if (isHexColor(code)) return code
  return [...MAT_COLORS, ...PRINTGRASS_COLORS, ...SIGNATURE_COLORS].find((c) => c.code === code)?.hex ?? "#000000"
}

/**
 * Na het wisselen van mattype: achtergrond- en tekstkleuren geldig maken.
 * Carpetz Go mag vrije (hex)kleuren hebben; andere types krijgen de dichtste kleur uit hun eigen palet.
 */
function adaptColors(config: MatConfig): MatConfig {
  const palette = colorsFor(colorSetFor(config.type, config.outdoorSubtype))
  const free = hasFreeColors(config)
  const fix = (code: string) =>
    palette.some((c) => c.code === code) || (free && isHexColor(code)) ? code : nearestPaletteCode(colorHex(code), palette)
  return { ...config, colorCode: fix(config.colorCode), texts: config.texts.map((text) => ({ ...text, colorCode: fix(text.colorCode) })) }
}

/** Kop van een onderdeel binnen een stap. */
function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-semibold">{children}</h3>
}

/** Stijl van een keuzeknop (afmeting, plaatsing, rand, …). */
function optionClass(selected: boolean) {
  return cn(
    "min-h-12 rounded-lg border-2 p-3 text-left transition-colors",
    selected ? "border-[#C69C4D] bg-[#FFF8EB]" : "border-border hover:border-[#C69C4D]/60"
  )
}

export function MatConfigurator() {
  const t = useTranslations("Configurator")
  const tText = useTranslations("TextEditor")
  const tPrice = useTranslations("PriceCalculator")
  const formatPrice = usePriceFormatter()
  const mats = getMatTypes(useMessages())
  const router = useRouter()
  const searchParams = useSearchParams()
  const [config, setConfig] = useState<MatConfig>(DEFAULT_CONFIG)
  const [tab, setTab] = useState<TabKey>("product")
  const [suggestedColorCodes, setSuggestedColorCodes] = useState<string[]>([])
  const [logoInfo, setLogoInfo] = useState({
    width: 0,
    height: 0,
    format: "",
    colors: 0,
  })
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null)
  const [textOpen, setTextOpen] = useState(false)
  // Tabblad Binnen/Buiten bij "Kies je mat": volgt het gekozen type (ook na herstellen uit de winkelwagen).
  const [typeFilter, setTypeFilter] = useState<"indoor" | "outdoor">(DEFAULT_CONFIG.type)
  useEffect(() => setTypeFilter(config.type), [config.type])

  const subtype: Subtype = config.type === "indoor" ? config.indoorSubtype : config.outdoorSubtype
  const colorSet = colorSetFor(config.type, config.outdoorSubtype)
  const activeColors = colorsFor(colorSet)
  const selectedColor = activeColors.find((c) => c.code === config.colorCode)
  // Carpetz Go: vrije kleuren (logo in originele kleuren, eigen achtergrond- en tekstkleur).
  const freeColors = hasFreeColors(config)
  const matHex = colorHex(config.colorCode)
  // Kleuren uit het logo (hex). Go: zoals ze zijn; andere types: de dichtste kleur uit hun palet.
  const suggestedCodes = freeColors
    ? suggestedColorCodes
    : [...new Set(suggestedColorCodes.map((hex) => (isHexColor(hex) ? nearestPaletteCode(hex, activeColors) : hex)))]

  // Terug vanuit de winkelwagen ("Wijzig je ontwerp"): de bewaarde configuratie en het logo terugzetten.
  useEffect(() => {
    if (searchParams.get("wijzig") !== "1") return
    try {
      const saved = JSON.parse(readOrderAsset("matConfig") || "null")
      if (!saved?.config) return
      const dataUrl = readOrderAsset("matLogo") || null
      const restored: MatConfig = { ...DEFAULT_CONFIG, ...saved.config, logo: { ...DEFAULT_CONFIG.logo, ...saved.config.logo, file: null, dataUrl } }
      setConfig(restored)
      setTab("design")
      if (restored.texts.length > 0) setTextOpen(true)
      if (saved.logoInfo) setLogoInfo(saved.logoInfo)
    } catch {}
  }, [searchParams])

  // Rechtstreeks naar een type, bv. /logomat?type=studio vanaf een productpagina.
  useEffect(() => {
    const typeParam = searchParams.get("type")
    if (!typeParam) return
    if (INDOOR_SUBTYPES.includes(typeParam as IndoorSubtype)) {
      setConfig((prev) => adaptColors({ ...prev, type: "indoor", indoorSubtype: typeParam as IndoorSubtype }))
    } else if (OUTDOOR_SUBTYPES.includes(typeParam as OutdoorSubtype)) {
      const outdoorSubtype = typeParam as OutdoorSubtype
      setConfig((prev) => adaptColors({ ...prev, type: "outdoor", outdoorSubtype }))
    }
  }, [searchParams])

  const updateConfig = useCallback((updates: Partial<MatConfig>) => {
    setConfig((prev) => ({ ...prev, ...updates }))
  }, [])

  const handleTypeChange = (type: "indoor" | "outdoor", next: Subtype) => {
    // Andere kleurenreeks: kleuren die er niet in passen worden de dichtste kleur uit het nieuwe palet.
    setConfig((prev) =>
      adaptColors({
        ...prev,
        type,
        indoorSubtype: type === "indoor" ? (next as IndoorSubtype) : prev.indoorSubtype,
        outdoorSubtype: type === "outdoor" ? (next as OutdoorSubtype) : prev.outdoorSubtype,
      })
    )
  }

  const goToTab = (next: TabKey) => {
    setTab(next)
    // Op smartphone/tablet de stappen bovenaan in beeld brengen.
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        document.getElementById("logomat-steps")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" })
      })
    }
  }

  // Lege mat aangeklikt: naar de ontwerpstap en meteen het bestand kiezen.
  const openLogoPicker = () => {
    setTab("design")
    setTextOpen(false)
    setTimeout(() => document.getElementById(LOGO_INPUT_ID)?.click(), 0)
  }

  // Achtergrond van het logo verwijderen (knop); het origineel blijft bewaard om ongedaan te maken.
  const [bgState, setBgState] = useState<"idle" | "busy" | "done" | "none">("idle")
  const [bgOriginal, setBgOriginal] = useState<{ dataUrl: string; format: string } | null>(null)

  const handleLogoUpload = useCallback(
    (file: File, dataUrl: string) => {
      setBgState("idle")
      setBgOriginal(null)
      setSuggestedColorCodes([])
      updateConfig({
        logo: {
          ...config.logo,
          file,
          dataUrl,
          position: { x: 0.5, y: 0.5 },
          scale: 1,
          rotation: 0,
        },
      })
    },
    [config.logo, updateConfig]
  )

  const handleLogoUpdate = useCallback(
    (updates: Partial<MatConfig["logo"]>) => {
      if (updates.dataUrl === null) setLogoInfo({ width: 0, height: 0, format: "", colors: 0 })
      updateConfig({ logo: { ...config.logo, ...updates } })
    },
    [config.logo, updateConfig]
  )

  const handleRemoveBackground = async () => {
    const original = config.logo.dataUrl
    if (!original) return
    setBgState("busy")
    try {
      const result = await removeLogoBackground(original)
      if (!result) {
        setBgState("none")
        return
      }
      setBgOriginal({ dataUrl: original, format: logoInfo.format })
      handleLogoUpdate({ dataUrl: result })
      setLogoInfo((prev) => ({ ...prev, format: "image/png" }))
      setBgState("done")
    } catch {
      setBgState("none")
    }
  }

  // Logo bijsnijden (venster met kader).
  const [cropOpen, setCropOpen] = useState(false)
  const handleCropApply = (dataUrl: string) => {
    handleLogoUpdate({ dataUrl })
    setBgOriginal(null)
    setBgState("idle")
    // Nieuwe afmetingen voor de resolutiecontrole.
    const img = new window.Image()
    img.onload = () => setLogoInfo((prev) => ({ ...prev, width: img.naturalWidth, height: img.naturalHeight, format: "image/png" }))
    img.src = dataUrl
  }

  const handleUndoBackground = () => {
    if (!bgOriginal) return
    handleLogoUpdate({ dataUrl: bgOriginal.dataUrl })
    setLogoInfo((prev) => ({ ...prev, format: bgOriginal.format }))
    setBgOriginal(null)
    setBgState("idle")
  }

  const handleReset = useCallback(() => {
    setConfig(DEFAULT_CONFIG)
    setTab("product")
    setSuggestedColorCodes([])
    setLogoInfo({ width: 0, height: 0, format: "", colors: 0 })
    setSelectedTextId(null)
    setTextOpen(false)
  }, [])

  const handleOrder = useCallback(() => {
    const canvas = document.getElementById("carpetz-mat-preview-canvas") as HTMLCanvasElement | null

    if (canvas) {
      saveOrderAsset("matPreview", canvas.toDataURL("image/png"))
    }

    if (config.logo.dataUrl) {
      saveOrderAsset("matLogo", config.logo.dataUrl)
    }
    // Geen patroonmat: geen drukbestand van een eerder bekeken design meesturen.
    saveOrderAsset("matPrint", "")
    saveOrderAsset("matSummary", JSON.stringify({ kind: "logomat" }))
    // Volledige configuratie (zonder het logobestand zelf), zodat "Wijzig je ontwerp" in de winkelwagen alles terugzet.
    saveOrderAsset(
      "matConfig",
      JSON.stringify({
        config: { ...config, logo: { ...config.logo, file: null, dataUrl: null } },
        logoInfo,
      })
    )

    // Eigen teksten (inhoud, lettertype, kleur) voor de productie en de proefdruk.
    saveOrderAsset(
      "matTexts",
      JSON.stringify(
        config.texts
          .filter((text) => text.content.trim())
          .map((text) => ({
            content: text.content.trim(),
            font: getMatFont(text.fontId).label,
            bold: text.bold && getMatFont(text.fontId).hasBold,
            colorCode: text.colorCode,
            align: text.align ?? "center",
          }))
      )
    )

    // Enkel productspecificaties; de prijs wordt altijd opnieuw berekend.
    const params = new URLSearchParams({
      type: config.type,
      indoorSubtype: config.indoorSubtype,
      outdoorSubtype: config.outdoorSubtype,
      width: String(config.size.width),
      height: String(config.size.height),
      quantity: String(config.quantity),
      logoColors: String(config.logoColors),
      colorCode: config.colorCode,
      placement: config.placement,
      rubberBorder: String(config.rubberBorder),
    })

    router.push(`/cart?${params.toString()}`)
  }, [config, router, logoInfo])

  const hasLogo = Boolean(config.logo.dataUrl)
  const hasGoodResolution = logoInfo.width >= 1000 && logoInfo.height >= 1000
  const isJpg = logoInfo.format === "image/jpeg" || logoInfo.format === "image/jpg"
  const isPng = logoInfo.format === "image/png"

  // Prijzen: "vanaf" tot het logo er is, daarna het totaal. Op de keuzeknoppen de prijs van die keuze.
  const priceWith = (overrides: Partial<MatConfig>) => getPriceSummary({ ...config, ...overrides }).finalTotal
  const finalTotal = priceWith({})

  const activeTier = PRICING.quantity.tiers.find((tier) => config.quantity >= tier.min && config.quantity <= tier.max)
  const nextTier = PRICING.quantity.tiers.find((tier) => tier.min > config.quantity && tier.discount > 0)

  // Eigen tekst
  const handleAddText = () => {
    if (config.texts.length >= TEXT_LIMITS.maxTexts) return
    // Standaard een leesbare kleur: licht op een donkere mat, donker op een lichte mat.
    const luminance = (hex: string) => {
      const value = parseInt(hex.replace("#", ""), 16)
      return (0.299 * ((value >> 16) & 255) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255)) / 255
    }
    const sorted = [...activeColors].sort((a, b) => luminance(a.hex) - luminance(b.hex))
    const matIsDark = luminance(matHex) < 0.5
    const colorCode = (matIsDark ? sorted[sorted.length - 1] : sorted[0])?.code ?? config.colorCode

    // Elke nieuwe tekst op een andere hoogte, zodat ze niet over elkaar vallen.
    const START_Y = [0.8, 0.2, 0.5, 0.65, 0.35]
    const text: MatText = {
      id: `text-${Date.now()}`,
      content: tText("defaultText"),
      fontId: DEFAULT_FONT_ID,
      bold: true,
      colorCode,
      size: TEXT_LIMITS.size.default,
      position: { x: 0.5, y: START_Y[config.texts.length] ?? 0.5 },
      rotation: 0,
    }
    updateConfig({ texts: [...config.texts, text] })
    setSelectedTextId(text.id)
  }

  const handleUpdateText = useCallback((id: string, updates: Partial<MatText>) => {
    setConfig((prev) => ({
      ...prev,
      texts: prev.texts.map((text) => (text.id === id ? { ...text, ...updates } : text)),
    }))
  }, [])

  const handleRemoveText = (id: string) => {
    const remaining = config.texts.filter((text) => text.id !== id)
    updateConfig({ texts: remaining })
    setSelectedTextId(remaining.length ? remaining[remaining.length - 1].id : null)
  }

  // Logo geselecteerd op de mat (kader met grepen zichtbaar).
  const [logoSelected, setLogoSelected] = useState(false)

  // Delete/Backspace verwijdert het geselecteerde logo of de geselecteerde tekst (niet tijdens het typen in een veld).
  const textDeletable = tab === "design" && textOpen && Boolean(selectedTextId)
  const logoDeletable = logoSelected && Boolean(config.logo.dataUrl)
  useEffect(() => {
    if (!textDeletable && !logoDeletable) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return
      e.preventDefault()
      if (logoDeletable) {
        handleLogoUpdate({ file: null, dataUrl: null, position: { x: 0.5, y: 0.5 }, scale: 1, rotation: 0 })
        setBgOriginal(null)
        setBgState("idle")
        setLogoSelected(false)
      } else if (selectedTextId) {
        handleRemoveText(selectedTextId)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
    // handleRemoveText/handleLogoUpdate veranderen bij elke render; de effect-afhankelijkheden volstaan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textDeletable, logoDeletable, selectedTextId, config.texts, config.logo])

  const tabIndex = TABS.indexOf(tab)
  const tabDone: Record<TabKey, boolean> = {
    product: tabIndex > 0,
    size: tabIndex > 1,
    design: hasLogo || config.texts.length > 0,
    quantity: false,
  }
  const typeData = mats[subtype]

  const summaryRows: { label: string; value: ReactNode }[] = [
    { label: tPrice("matType"), value: typeData.title },
    { label: t("orientation"), value: t(config.orientation) },
    { label: t("placement"), value: config.placement === "frame" ? t("frame") : t("floor") },
    { label: t("rubberBorder"), value: config.rubberBorder ? t("summary.yes") : t("summary.no") },
    {
      label: t("summary.color"),
      value: (
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3.5 rounded-sm border border-border" style={{ backgroundColor: matHex }} aria-hidden="true" />
          {selectedColor ? `${selectedColor.code} ${selectedColor.name}` : config.colorCode}
        </span>
      ),
    },
    { label: tPrice("dimensions"), value: `${config.size.width} × ${config.size.height} cm` },
    // Levertijd per type (Go en Studio).
    ...(config.type === "indoor" && config.indoorSubtype === "go"
      ? [{ label: t("summary.delivery"), value: t("summary.deliveryGo") }]
      : config.type === "indoor" && config.indoorSubtype === "studio"
        ? [{ label: t("summary.delivery"), value: t("summary.deliveryStudio") }]
        : []),
    ...(config.texts.length > 0 ? [{ label: t("summary.text"), value: t("summary.textCount", { count: config.texts.length }) }] : []),
    { label: t("steps.quantity"), value: `× ${config.quantity}` },
  ]

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/50">
        <div className="container mx-auto flex items-center justify-end px-4 py-2 sm:py-3">
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="mr-2 size-4" />
            {t("reset")}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8 lg:pb-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_290px]">
          {/* Werkvlak: de mat met maatlijnen (op smartphone compact en meescrollend bovenaan). */}
          <div
            className="sticky top-[4.5rem] z-20 self-start bg-background pb-2 pt-2 lg:top-24 lg:z-auto lg:col-start-2 lg:row-start-1 lg:p-0"
            role="region"
            aria-label={t("previewTitle")}
          >
            <div className="relative flex min-h-48 items-center justify-center rounded-xl border border-border bg-[radial-gradient(circle,#e7e2d9_1px,transparent_1px)] bg-[length:18px_18px] p-2 sm:p-4 lg:min-h-[28rem]">
              <div className="w-full">
                <MatCanvas
                  realScale
                  config={config}
                  onLogoUpdate={handleLogoUpdate}
                  onTextUpdate={handleUpdateText}
                  selectedTextId={tab === "design" && textOpen ? selectedTextId : null}
                  onSelectText={(id) => {
                    setSelectedTextId(id)
                    setTab("design")
                    setTextOpen(true)
                  }}
                  onLogoSelectedChange={setLogoSelected}
                  showLogoControls={false}
                  showDimensions
                  maxViewportHeight={{ mobile: 0.24, desktop: 0.6 }}
                />
              </div>

              {/* Lege mat: duidelijke uitnodiging om te beginnen. */}
              {!hasLogo && config.texts.length === 0 && (
                <button
                  type="button"
                  onClick={openLogoPicker}
                  className="absolute left-1/2 top-1/2 flex max-w-[70%] -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-background/90 px-4 py-2 text-left shadow-lg backdrop-blur-sm transition-transform hover:scale-[1.03] pointer-coarse:min-h-12"
                >
                  <Upload className="size-5 text-[#C69C4D]" aria-hidden="true" />
                  <span className="text-sm font-semibold">{t("emptyCanvas")}</span>
                </button>
              )}
            </div>
          </div>

          {/* Stappen met tabbladen */}
          <Card id="logomat-steps" className="min-w-0 scroll-mt-24 self-start lg:col-start-1 lg:row-start-1 lg:row-span-2 xl:row-span-1">
            <CardContent className="space-y-5 p-4 sm:p-5">
              <div>
                <h2 className="text-xl font-semibold">{t("panelTitle")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
              </div>

              <div className="grid grid-cols-4 border-b border-border" role="tablist" aria-label={t("panelTitle")}>
                {TABS.map((key, i) => {
                  const active = key === tab
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(key)}
                      className={cn(
                        "-mb-px flex min-h-14 flex-col items-center gap-1 border-b-2 px-0.5 pb-2 text-xs font-medium",
                        active ? "border-[#C69C4D] text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-7 items-center justify-center rounded-full border text-xs font-semibold",
                          active
                            ? "border-[#C69C4D] bg-[#C69C4D] text-white"
                            : tabDone[key]
                            ? "border-[#C69C4D] text-[#C69C4D]"
                            : "border-border"
                        )}
                      >
                        {tabDone[key] && !active ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
                      </span>
                      <span className="whitespace-nowrap text-[11px] leading-tight sm:text-xs">{t(`tabs.${key}`)}</span>
                    </button>
                  )
                })}
              </div>

              <div role="tabpanel" className="space-y-6">
                {/* 1. Mat: type, oriëntatie, plaatsing, rand */}
                {tab === "product" && (
                  <>
                    <section className="space-y-3">
                      <SectionTitle>{t("steps.type")}</SectionTitle>
                      <div className="grid grid-cols-2 border-b border-border" role="tablist" aria-label={t("steps.type")}>
                        {(["indoor", "outdoor"] as const).map((kind) => (
                          <button
                            key={kind}
                            type="button"
                            role="tab"
                            aria-selected={typeFilter === kind}
                            onClick={() => setTypeFilter(kind)}
                            className={cn(
                              "-mb-px flex min-h-11 items-center justify-center border-b-2 px-2 text-sm font-medium pointer-coarse:min-h-12",
                              typeFilter === kind
                                ? "border-[#C69C4D] text-foreground"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {kind === "indoor" ? t("indoorLabel") : t("outdoorLabel")}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {ALL_TYPES.filter(({ type }) => type === typeFilter).map(({ type, subtype: option }) => {
                          const selected = config.type === type && subtype === option
                          const price = priceWith(
                            type === "indoor"
                              ? { type, indoorSubtype: option as IndoorSubtype }
                              : { type, outdoorSubtype: option as OutdoorSubtype }
                          )
                          return (
                            <button
                              key={option}
                              type="button"
                              onClick={() => handleTypeChange(type, option)}
                              aria-pressed={selected}
                              className={cn(
                                "relative flex flex-col overflow-hidden rounded-lg border-2 text-left transition-colors",
                                selected ? "border-[#C69C4D] bg-[#FFF8EB] shadow-sm" : "border-border hover:border-[#C69C4D]/60"
                              )}
                            >
                              {/* Hover (muis): vergrootglas op de structuur, volgt de cursor. Op touch gebeurt er niets. */}
                              <div
                                className="group/zoom relative aspect-[4/3] w-full overflow-hidden"
                                onMouseMove={(e) => {
                                  const r = e.currentTarget.getBoundingClientRect()
                                  e.currentTarget.style.setProperty("--zx", `${((e.clientX - r.left) / r.width) * 100}%`)
                                  e.currentTarget.style.setProperty("--zy", `${((e.clientY - r.top) / r.height) * 100}%`)
                                }}
                              >
                                <Image
                                  src={TYPE_PREVIEW_IMAGES[`${type}-${option}`]}
                                  alt=""
                                  fill
                                  // Groter bestand zodat de vergroting scherp blijft.
                                  sizes="(min-width: 1024px) 420px, 45vw"
                                  className="object-cover [transform-origin:var(--zx,50%)_var(--zy,50%)] motion-safe:transition-transform motion-safe:duration-200 pointer-fine:group-hover/zoom:scale-[2.5]"
                                />
                                {POPULAR_SUBTYPE === option && (
                                  <span className="absolute right-1.5 top-1.5 rounded-full bg-[#C69C4D] px-2 py-0.5 text-[11px] font-semibold text-white">
                                    {t("popular")}
                                  </span>
                                )}
                                {selected && (
                                  <span className="absolute bottom-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-[#C69C4D] text-white">
                                    <Check className="size-4" aria-hidden="true" />
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-1 flex-col p-2.5">
                                <span className="text-sm font-semibold">{mats[option].title}</span>
                                <span className="mt-0.5 flex-1 text-xs leading-snug text-muted-foreground">{t(`subtypes.${option}`)}</span>
                                <span className="mt-1.5 text-sm font-semibold text-[#3B2A1A]">{formatPrice(price)}</span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    <section className="space-y-3">
                      <SectionTitle>{t("orientation")}</SectionTitle>
                      <div className="grid grid-cols-2 gap-2">
                        {(["landscape", "portrait"] as const).map((orientation) => (
                          <button
                            key={orientation}
                            type="button"
                            onClick={() => updateConfig({ orientation })}
                            aria-pressed={config.orientation === orientation}
                            className={cn(optionClass(config.orientation === orientation), "flex flex-col items-center gap-2 text-center")}
                          >
                            <span
                              aria-hidden="true"
                              className={cn("rounded-[3px] border-2 border-current", orientation === "landscape" ? "h-6 w-10" : "h-10 w-6")}
                            />
                            <span className="text-sm font-semibold">{t(orientation)}</span>
                          </button>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-3">
                      <SectionTitle>{t("placement")}</SectionTitle>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => updateConfig({ placement: "floor", rubberBorder: true })}
                          aria-pressed={config.placement === "floor"}
                          className={optionClass(config.placement === "floor")}
                        >
                          <span className="block text-sm font-semibold">{t("floor")}</span>
                          <span className="block text-xs text-muted-foreground">{t("floorText")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateConfig({ placement: "frame", rubberBorder: false })}
                          aria-pressed={config.placement === "frame"}
                          className={optionClass(config.placement === "frame")}
                        >
                          <span className="block text-sm font-semibold">{t("frame")}</span>
                          <span className="block text-xs text-muted-foreground">{t("frameText")}</span>
                        </button>
                      </div>
                    </section>

                    <section className="space-y-3">
                      <SectionTitle>{t("rubberBorder")}</SectionTitle>
                      {config.placement === "frame" ? (
                        <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">{t("frameNoBorder")}</p>
                      ) : (
                        // Schuifknop: aan = met rubberen rand, uit = bedrukt tot aan de rand.
                        <label
                          htmlFor="mat-rubber-border"
                          className={cn(
                            "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-lg border-2 p-3 transition-colors",
                            config.rubberBorder ? "border-[#C69C4D] bg-[#FFF8EB]" : "border-border"
                          )}
                        >
                          <span>
                            <span className="block text-sm font-semibold">{config.rubberBorder ? t("borderYes") : t("borderNo")}</span>
                            <span className="block text-xs text-muted-foreground">
                              {config.rubberBorder ? t("borderYesText") : t("borderNoText")}
                            </span>
                          </span>
                          <Switch
                            id="mat-rubber-border"
                            checked={config.rubberBorder}
                            onCheckedChange={(checked) => updateConfig({ rubberBorder: Boolean(checked) })}
                          />
                        </label>
                      )}
                    </section>
                  </>
                )}

                {/* 2. Afmetingen */}
                {tab === "size" && (
                  <section className="space-y-3">
                    <SectionTitle>{t("steps.size")}</SectionTitle>
                    <div className="grid grid-cols-2 gap-2">
                      {STANDARD_SIZES.map((size) => {
                        const selected = !config.size.isCustom && config.size.width === size.width && config.size.height === size.height
                        return (
                          <button
                            key={size.label}
                            type="button"
                            onClick={() => updateConfig({ size: { width: size.width, height: size.height, isCustom: false } })}
                            aria-pressed={selected}
                            className={optionClass(selected)}
                          >
                            <span className="block text-sm font-semibold">{size.label}</span>
                            <span className="block text-sm text-muted-foreground">
                              {formatPrice(priceWith({ size: { width: size.width, height: size.height, isCustom: false } }))}
                            </span>
                          </button>
                        )
                      })}
                      <button
                        type="button"
                        onClick={() => updateConfig({ size: { ...config.size, isCustom: true } })}
                        aria-pressed={config.size.isCustom}
                        className={cn(optionClass(config.size.isCustom), "col-span-2")}
                      >
                        <span className="block text-sm font-semibold">{t("customSize")}</span>
                        <span className="block text-xs text-muted-foreground">{t("customSizeText")}</span>
                      </button>
                    </div>

                    {config.size.isCustom && (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="mat-width" className="text-xs text-muted-foreground">{t("width")}</Label>
                          <Input
                            id="mat-width"
                            type="number"
                            inputMode="numeric"
                            min={30}
                            max={300}
                            value={config.size.width}
                            onChange={(e) => updateConfig({ size: { ...config.size, width: parseInt(e.target.value) || 30, isCustom: true } })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="mat-height" className="text-xs text-muted-foreground">{t("height")}</Label>
                          <Input
                            id="mat-height"
                            type="number"
                            inputMode="numeric"
                            min={30}
                            max={300}
                            value={config.size.height}
                            onChange={(e) => updateConfig({ size: { ...config.size, height: parseInt(e.target.value) || 30, isCustom: true } })}
                          />
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* 3. Ontwerp: logo, kleur, tekst */}
                {tab === "design" && (
                  <>
                    {/* Logo of tekst: twee tabbladen, de achtergrondkleur staat eronder voor beide. */}
                    <div className="grid grid-cols-2 border-b border-border" role="tablist" aria-label={t("tabs.design")}>
                      {(["logo", "text"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          role="tab"
                          aria-selected={textOpen === (mode === "text")}
                          onClick={() => setTextOpen(mode === "text")}
                          className={cn(
                            "-mb-px flex min-h-11 items-center justify-center gap-1.5 border-b-2 px-2 text-sm font-medium pointer-coarse:min-h-12",
                            textOpen === (mode === "text")
                              ? "border-[#C69C4D] text-foreground"
                              : "border-transparent text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {t(`designTabs.${mode}`)}
                          {mode === "text" && config.texts.length > 0 && (
                            <span className="rounded-full bg-[#C69C4D] px-1.5 text-[11px] font-semibold text-white">{config.texts.length}</span>
                          )}
                        </button>
                      ))}
                    </div>

                    {textOpen ? (
                      <TextEditor
                        texts={config.texts}
                        selectedId={selectedTextId}
                        colors={activeColors}
                        onSelect={setSelectedTextId}
                        onAdd={handleAddText}
                        onUpdate={handleUpdateText}
                        onRemove={handleRemoveText}
                        allowCustom={freeColors}
                      />
                    ) : (
                    <section className="space-y-3">
                      <LogoUploader
                        inputId={LOGO_INPUT_ID}
                        currentFile={config.logo.file}
                        onUpload={handleLogoUpload}
                        onColorSuggestionsFound={setSuggestedColorCodes}
                        freeColors
                        onLogoInfoFound={setLogoInfo}
                        showTip={!hasLogo || (logoInfo.width > 0 && !isPng)}
                      />

                      {hasLogo && logoInfo.width > 0 && (
                        <div className="space-y-2" aria-live="polite">
                          {hasGoodResolution && !isJpg && (
                            <p className="flex items-center gap-2 text-sm text-green-700">
                              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                              {t("logoOk", { width: logoInfo.width, height: logoInfo.height })}
                            </p>
                          )}
                          {!hasGoodResolution && (
                            <p className="flex items-start gap-2 text-sm text-amber-700">
                              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                              {t("alertLowResolution", { width: logoInfo.width, height: logoInfo.height })}
                            </p>
                          )}
                          {isJpg && (
                            <p className="flex items-start gap-2 text-sm text-amber-700">
                              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                              {t("alertJpg")}
                            </p>
                          )}
                        </div>
                      )}

                      {hasLogo && (
                        <div className="space-y-2" aria-live="polite">
                          {bgState === "done" ? (
                            <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                              <span className="flex items-center gap-2">
                                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                                {t("bgRemoved")}
                              </span>
                              <button
                                type="button"
                                onClick={handleUndoBackground}
                                className="min-h-11 shrink-0 font-medium underline underline-offset-4"
                              >
                                {t("bgUndo")}
                              </button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              className="w-full"
                              onClick={handleRemoveBackground}
                              disabled={bgState === "busy"}
                            >
                              {bgState === "busy" ? (
                                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <Eraser className="mr-2 size-4" aria-hidden="true" />
                              )}
                              {bgState === "busy" ? t("bgRemoving") : t("bgRemove")}
                            </Button>
                          )}
                          {bgState === "none" && <p className="text-sm text-amber-700">{t("bgNotFound")}</p>}
                          <Button type="button" variant="outline" className="w-full" onClick={() => setCropOpen(true)}>
                            <Crop className="mr-2 size-4" aria-hidden="true" />
                            {t("cropLogo")}
                          </Button>
                          <LogoCropper open={cropOpen} src={config.logo.dataUrl} onOpenChange={setCropOpen} onApply={handleCropApply} />
                        </div>
                      )}

                      <LogoControls config={config} onLogoUpdate={handleLogoUpdate} />

                      {!hasLogo && (
                        <p className="text-sm text-muted-foreground">
                          {t.rich("noLogo", {
                            link: (chunks) => (
                              <Link href="/contact" className="font-medium text-foreground underline underline-offset-4">
                                {chunks}
                              </Link>
                            ),
                          })}
                        </p>
                      )}
                    </section>
                    )}

                    <Separator />

                    <section className="space-y-3">
                      <ColorPalette
                        selectedCode={config.colorCode}
                        onSelect={(code) => updateConfig({ colorCode: code })}
                        suggestedCodes={suggestedCodes}
                        allowCustom={freeColors}
                        onResetSuggestions={() => setSuggestedColorCodes([])}
                        colorSet={colorSet}
                        collapsedCount={COLLAPSED_COLORS}
                      />
                    </section>
                  </>
                )}

                {/* 4. Aantal */}
                {tab === "quantity" && (
                  <section className="space-y-3">
                    <SectionTitle>{t("steps.quantity")}</SectionTitle>
                    <div className="flex items-center gap-3">
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => updateConfig({ quantity: Math.max(1, config.quantity - 1) })}
                        disabled={config.quantity <= 1}
                      >
                        <Minus className="size-4" />
                      </Button>
                      <Input
                        id="mat-quantity"
                        type="number"
                        inputMode="numeric"
                        aria-label={t("steps.quantity")}
                        min={1}
                        max={100}
                        value={config.quantity}
                        onChange={(e) => updateConfig({ quantity: Math.max(1, Math.min(100, parseInt(e.target.value) || 1)) })}
                        className="w-20 text-center"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => updateConfig({ quantity: Math.min(100, config.quantity + 1) })}
                        disabled={config.quantity >= 100}
                      >
                        <Plus className="size-4" />
                      </Button>
                    </div>
                    {activeTier && activeTier.discount > 0 && (
                      <p className="flex items-center gap-2 text-sm font-medium text-green-700">
                        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                        {t("tierActive", { percent: Math.round(activeTier.discount * 100) })}
                      </p>
                    )}
                    {nextTier && (
                      <p className="text-sm text-muted-foreground">
                        {t("tierHint", { min: nextTier.min, percent: Math.round(nextTier.discount * 100) })}
                      </p>
                    )}
                  </section>
                )}
              </div>

              {/* Vorige / volgende */}
              <div className="flex gap-2 border-t border-border pt-4">
                {tabIndex > 0 && (
                  <Button variant="outline" onClick={() => goToTab(TABS[tabIndex - 1])}>
                    <ArrowLeft className="mr-1 size-4" />
                    {t("back")}
                  </Button>
                )}
                {tabIndex < TABS.length - 1 ? (
                  <Button className="flex-1" onClick={() => goToTab(TABS[tabIndex + 1])}>
                    {t("next", { step: t(`tabs.${TABS[tabIndex + 1]}`) })}
                    <ArrowRight className="ml-2 size-4" />
                  </Button>
                ) : (
                  <Button className="flex-1 bg-[#C69C4D] text-white hover:bg-[#B88D3C]" onClick={handleOrder}>
                    {tPrice("order")}
                    <ArrowRight className="ml-2 size-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Besteloverzicht */}
          <Card
            id={ORDER_SUMMARY_ID}
            className="min-w-0 scroll-mt-24 self-start lg:col-start-2 lg:row-start-2 xl:sticky xl:top-24 xl:col-start-3 xl:row-start-1"
          >
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#C69C4D]">{t("summary.label")}</p>
                <h2 className="mt-1 text-lg font-semibold">{typeData.title}</h2>
              </div>

              <dl className="divide-y divide-border text-sm">
                {summaryRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd className="text-right font-medium">{row.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex items-end justify-between gap-3 border-t border-border pt-4" aria-live="polite">
                <div className="leading-tight">
                  <p className="text-base font-semibold">{hasLogo ? t("summary.total") : t("summary.from")}</p>
                  <p className="text-xs text-muted-foreground">{hasLogo ? t("summary.note") : t("summary.fromNote")}</p>
                </div>
                <p className="shrink-0 text-2xl font-bold text-[#3B2A1A]">{formatPrice(finalTotal)}</p>
              </div>

              <Button className="min-h-12 w-full bg-[#C69C4D] text-base text-white hover:bg-[#B88D3C]" onClick={handleOrder}>
                {tPrice("order")}
                <ArrowRight className="ml-2 size-4" />
              </Button>
              <MatArViewer config={config} />

              <ul className="space-y-1.5 text-sm text-muted-foreground">
                {(t.raw("trust") as string[]).map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <ShieldCheck className="size-4 shrink-0 text-[#C69C4D]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Vaste bestelbalk onderaan op smartphone/tablet (verdwijnt zodra het besteloverzicht in beeld is) */}
        <MobileOrderBar config={config} onOrder={handleOrder} summaryId={ORDER_SUMMARY_ID} />

        <div className="mt-10 space-y-6">
          {/* Waarom deze mat kiezen */}
          <Card className="border-2 border-[#C69C4D]/30 bg-[#FFFCF7]">
            <CardContent className="space-y-4 p-6">
              <h2 className="text-xl font-semibold">{t("whyChoose", { name: typeData.title })}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{typeData.whyChoose.text}</p>
              <div className="flex flex-wrap gap-2">
                {typeData.whyChoose.idealFor.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C69C4D]/40 bg-[#FFF8EB] px-3 py-1 text-xs font-medium text-[#3B2A1A]"
                  >
                    <Check className="size-3 text-[#C69C4D]" />
                    {item}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Eigenschappen */}
          <Card>
            <CardContent className="space-y-5 p-6">
              <h2 className="text-lg font-semibold">{t("properties")}</h2>
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
                {typeData.features.map((feature) => {
                  const Icon = feature.icon
                  return (
                    <div key={feature.label} className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
                        <Icon className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{feature.label}</p>
                        <p className="text-xs text-muted-foreground">{feature.value}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* Productspecificaties */}
          <Card>
            <CardContent className="p-0">
              <h2 className="p-6 pb-4 text-lg font-semibold">{t("specs")}</h2>
              <div className="overflow-hidden rounded-b-xl">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-primary text-primary-foreground">
                      <th className="px-5 py-3 font-semibold">{t("feature")}</th>
                      <th className="px-5 py-3 font-semibold">{t("property")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {typeData.specs.map((spec, index) => (
                      <tr key={spec.label} className={index % 2 === 1 ? "bg-secondary/40" : "bg-card"}>
                        <td className="border-t border-border px-5 py-3 text-muted-foreground">{spec.label}</td>
                        <td className="border-t border-border px-5 py-3 font-medium text-foreground">{spec.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
