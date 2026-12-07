"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { Plus, Trash2, Crosshair, RotateCw, Move, AlignLeft, AlignCenter, AlignRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { TEXT_LIMITS, type MatText } from "@/lib/mat-config"
import { FONT_CATEGORIES, MAT_FONTS, getMatFont } from "@/lib/mat-fonts"
import { cn } from "@/lib/utils"

type ColorOption = { code: string; name: string; hex: string }

/** Eigen tekstkleur wordt als hexcode bewaard (bv. "#17202A"), paletkleuren als code (bv. "C7"). */
const isCustomColor = (code: string) => /^#[0-9a-f]{6}$/i.test(code)

const ALIGN_OPTIONS = [
  { value: "left", Icon: AlignLeft, label: "alignLeft" },
  { value: "center", Icon: AlignCenter, label: "alignCenter" },
  { value: "right", Icon: AlignRight, label: "alignRight" },
] as const

interface TextEditorProps {
  texts: MatText[]
  selectedId: string | null
  colors: readonly ColorOption[]
  onSelect: (id: string) => void
  onAdd: () => void
  onUpdate: (id: string, updates: Partial<MatText>) => void
  onRemove: (id: string) => void
  /** Carpetz Go: vrije tekstkleur (kleurkiezer). */
  allowCustom?: boolean
}

export function TextEditor({ texts, selectedId, colors, onSelect, onAdd, onUpdate, onRemove, allowCustom = false }: TextEditorProps) {
  const t = useTranslations("TextEditor")
  const selected = texts.find((text) => text.id === selectedId) ?? null
  const canAdd = texts.length < TEXT_LIMITS.maxTexts
  const [colorOpen, setColorOpen] = useState(false)
  const selectedHex = selected
    ? isCustomColor(selected.colorCode)
      ? selected.colorCode
      : (colors.find((c) => c.code === selected.colorCode)?.hex ?? "#000000")
    : "#000000"

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{t("intro")}</p>

      {texts.length > 0 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("listLabel")}>
          {texts.map((text, index) => (
            <button
              key={text.id}
              type="button"
              role="tab"
              aria-selected={text.id === selectedId}
              onClick={() => onSelect(text.id)}
              className={cn(
                "min-h-10 max-w-full truncate rounded-full border px-4 py-2 text-sm pointer-coarse:min-h-12",
                text.id === selectedId
                  ? "border-[#C69C4D] bg-[#C69C4D] text-white"
                  : "border-border bg-card hover:border-[#C69C4D]"
              )}
            >
              {text.content.trim().split("\n")[0] || t("textNumber", { number: index + 1 })}
            </button>
          ))}
        </div>
      )}

      <Button type="button" variant="outline" className="w-full" onClick={onAdd} disabled={!canAdd}>
        <Plus className="mr-1 size-4" />
        {texts.length === 0 ? t("add") : t("addAnother")}
      </Button>
      {!canAdd && <p className="text-xs text-muted-foreground">{t("maxReached", { max: TEXT_LIMITS.maxTexts })}</p>}

      {selected && (
        <div className="space-y-5 rounded-lg border bg-muted/30 p-4">
          {/* Tekst */}
          <div className="space-y-2">
            <Label htmlFor="mat-text-content" className="text-sm font-medium">
              {t("textLabel")}
            </Label>
            <textarea
              id="mat-text-content"
              rows={2}
              maxLength={TEXT_LIMITS.maxLength}
              value={selected.content}
              placeholder={t("placeholder")}
              onChange={(e) => {
                // Maximaal 3 regels.
                const content = e.target.value.split("\n").slice(0, TEXT_LIMITS.maxLines).join("\n")
                onUpdate(selected.id, { content })
              }}
              className="w-full resize-none rounded-lg border bg-card p-3 text-base sm:text-sm"
            />
            <p className="text-xs text-muted-foreground">
              {t("textHint", { max: TEXT_LIMITS.maxLength, lines: TEXT_LIMITS.maxLines })}
            </p>
          </div>

          {/* Lettertype · Kleur · Grootte op één rij */}
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-[1.3] space-y-1.5">
              <Label htmlFor="mat-text-font" className="text-xs text-muted-foreground">
                {t("fontLabel")}
              </Label>
              <select
                id="mat-text-font"
                value={selected.fontId}
                onChange={(e) => onUpdate(selected.id, { fontId: e.target.value })}
                style={{ fontFamily: getMatFont(selected.fontId).family }}
                className="h-11 w-full rounded-lg border-2 border-foreground/80 bg-card px-1.5 text-sm pointer-coarse:h-12 pointer-coarse:text-base"
              >
                {FONT_CATEGORIES.map((category) => (
                  <optgroup key={category} label={t(`categories.${category}`)}>
                    {MAT_FONTS.filter((f) => f.category === category).map((f) => (
                      <option key={f.id} value={f.id} style={{ fontFamily: f.family }}>
                        {f.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs text-muted-foreground">{t("colorLabel")}</span>
              {allowCustom ? (
                // Carpetz Go: vrije kleur, meteen de kleurkiezer van het toestel.
                <label
                  className="relative block h-11 w-12 cursor-pointer overflow-hidden rounded-lg border-2 border-foreground/80 pointer-coarse:h-12"
                  style={{ backgroundColor: selectedHex }}
                  title={selectedHex}
                >
                  <input
                    type="color"
                    aria-label={t("colorLabel")}
                    value={selectedHex}
                    onChange={(e) => onUpdate(selected.id, { colorCode: e.target.value.toUpperCase() })}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                  />
                </label>
              ) : (
                // Andere types: kleuren uit het palet (uitklappen).
                <button
                  type="button"
                  aria-label={t("colorLabel")}
                  aria-expanded={colorOpen}
                  onClick={() => setColorOpen((v) => !v)}
                  className="block h-11 w-12 rounded-lg border-2 border-foreground/80 pointer-coarse:h-12"
                  style={{ backgroundColor: selectedHex }}
                  title={colors.find((c) => c.code === selected.colorCode)?.name ?? selected.colorCode}
                />
              )}
            </div>

            <div className="min-w-16 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">{t("size")}</span>
                <span className="text-xs font-semibold text-[#C69C4D]">{Math.round(selected.size * 100)}%</span>
              </div>
              <div className="flex h-11 items-center pointer-coarse:h-12">
                <Slider
                  className="w-full"
                  value={[Math.round(selected.size * 100)]}
                  onValueChange={(values) => {
                    const value = Array.isArray(values) ? values[0] : values
                    onUpdate(selected.id, { size: value / 100 })
                  }}
                  min={TEXT_LIMITS.size.min * 100}
                  max={TEXT_LIMITS.size.max * 100}
                  step={1}
                  aria-label={t("size")}
                />
              </div>
            </div>
          </div>

          {/* Kleurkeuze onder de rij: enkel bij types met een vast palet (niet bij Carpetz Go) */}
          {!allowCustom && colorOpen && (
            <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10 lg:grid-cols-8">
              {colors.map((color) => (
                <button
                  key={color.code}
                  type="button"
                  title={`${color.name} (${color.code})`}
                  aria-label={`${color.name} (${color.code})`}
                  aria-pressed={selected.colorCode === color.code}
                  onClick={() => {
                    onUpdate(selected.id, { colorCode: color.code })
                    setColorOpen(false)
                  }}
                  className={cn(
                    "aspect-square w-full rounded-md border border-black/10",
                    selected.colorCode === color.code && "ring-2 ring-[#C69C4D] ring-offset-2"
                  )}
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>
          )}

          {/* Uitlijning (bij meerdere regels) */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">{t("align")}</span>
            <div className="flex overflow-hidden rounded-lg border" role="group" aria-label={t("align")}>
              {ALIGN_OPTIONS.map(({ value, Icon, label }) => {
                const active = (selected.align ?? "center") === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={t(label)}
                    aria-pressed={active}
                    onClick={() => onUpdate(selected.id, { align: value })}
                    className={cn(
                      "flex size-11 items-center justify-center border-r last:border-r-0 pointer-coarse:size-12",
                      active ? "rounded-md bg-[#FFF8EB] text-[#C69C4D] ring-2 ring-inset ring-[#C69C4D]" : "hover:bg-muted"
                    )}
                  >
                    <Icon className="size-5" />
                  </button>
                )
              })}
            </div>
          </div>

          {getMatFont(selected.fontId).hasBold && (
            <div className="flex min-h-12 items-center justify-between gap-3">
              <Label htmlFor="mat-text-bold" className="text-sm font-medium">
                {t("bold")}
              </Label>
              <Switch
                id="mat-text-bold"
                checked={selected.bold}
                onCheckedChange={(checked) => onUpdate(selected.id, { bold: Boolean(checked) })}
              />
            </div>
          )}

          {/* Rotatie */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-sm">
                <RotateCw className="size-4" />
                {t("rotation")}
              </span>
              <span className="text-xs text-muted-foreground">{selected.rotation}°</span>
            </div>
            <Slider
              value={[selected.rotation]}
              onValueChange={(values) => {
                const value = Array.isArray(values) ? values[0] : values
                onUpdate(selected.id, { rotation: value })
              }}
              min={0}
              max={360}
              step={5}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onUpdate(selected.id, { position: { x: 0.5, y: 0.5 } })}
            >
              <Crosshair className="mr-1 size-4" />
              {t("center")}
            </Button>
            <Button type="button" size="sm" variant="destructive" onClick={() => onRemove(selected.id)}>
              <Trash2 className="mr-1 size-4" />
              {t("delete")}
            </Button>
          </div>

          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Move className="size-3" />
            {t("dragHint")}
          </p>
          <p className="hidden text-xs text-muted-foreground pointer-fine:block">{t("deleteHint")}</p>
        </div>
      )}
    </div>
  )
}
