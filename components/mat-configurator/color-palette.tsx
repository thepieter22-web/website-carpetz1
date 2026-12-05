"use client";

import { PRINTGRASS_COLORS } from "@/lib/printgrass-colors";
import { SIGNATURE_COLORS } from "@/lib/signature-colors";
import { MAT_COLORS } from "@/lib/mat-config";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface ColorPaletteProps {
  selectedCode: string;
  onSelect: (code: string) => void;
  suggestedCodes?: string[];
  onResetSuggestions?: () => void;
  colorSet?: "standard" | "printgrass" | "signature";
}

function getSwatchStyle(color: { hex: string }) {
  return {
    backgroundColor: color.hex,
  };
}

export function ColorPalette({
  selectedCode,
  onSelect,
  suggestedCodes = [],
  onResetSuggestions,
  colorSet = "standard",
  collapsedCount,
}: ColorPaletteProps & { collapsedCount?: number }) {
  const t = useTranslations("ColorPalette");
  const [expanded, setExpanded] = useState(false);

    const colors =
    colorSet === "printgrass"
      ? PRINTGRASS_COLORS
      : colorSet === "signature"
      ? SIGNATURE_COLORS
      : MAT_COLORS;

  const selectedColor =
    colors.find((c) => c.code === selectedCode) ?? colors[0];

  // Ingeklapt: enkel de eerste kleuren (plus de gekozen kleur als die verder in de lijst staat).
  const collapsible = collapsedCount !== undefined && colors.length > collapsedCount;
  const shownColors =
    collapsible && !expanded
      ? colors.filter((c, i) => i < collapsedCount || c.code === selectedCode)
      : colors;

  return (
    <div className="space-y-4">
      {suggestedCodes.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-foreground">
                {t("suggested")}
              </span>
              <Badge variant="secondary" className="text-xs">
                {t("match")}
              </Badge>
            </div>

            {onResetSuggestions && (
              <button
                type="button"
                onClick={onResetSuggestions}
                className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
              >
                {t("reset")}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pb-1">
            {suggestedCodes.map((code) => {
              const color = MAT_COLORS.find((c) => c.code === code);
              if (!color) return null;

              return (
                <Tooltip key={code}>
                  <TooltipTrigger
                    render={
                      <button
                      type="button"
                      onClick={() => onSelect(code)}
                      className={cn(
                        "group relative flex flex-col items-center gap-1",
                        "transition-transform hover:scale-[1.03]"
                      )}
                    >
                      <span
                        className={cn(
                          "relative h-12 w-12 rounded-lg border-2 overflow-hidden shadow-sm transition-all",
                          "ring-2 ring-amber-400",
                          selectedCode === code
                            ? "border-foreground shadow-lg"
                            : "border-transparent"
                        )}
                        style={getSwatchStyle(color)}
                      >
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors" />
                        {selectedCode === code && (
                          <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-[10px] font-bold text-black shadow">
                            ✓
                          </span>
                        )}
                      </span>

                      <span className="text-xs font-medium text-foreground">
                        {code}
                      </span>
                    </button>
                    }
                  />
                  <TooltipContent>
                    <p>
                      {color.name} ({code})
                    </p>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <span className="text-sm font-medium text-foreground">{t("choose")}</span>

        <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
         {shownColors.map((color) => (
            <Tooltip key={color.code}>
              <TooltipTrigger
                    render={
                      <button
                  type="button"
                  onClick={() => onSelect(color.code)}
                  className={cn(
                    "group relative aspect-square w-full min-h-11 rounded-md border-2 overflow-hidden transition-all sm:h-9 sm:w-9 sm:min-h-0",
                    "hover:scale-110",
                    selectedCode === color.code
                      ? "border-foreground shadow-md ring-2 ring-foreground/20"
                      : "border-border hover:border-muted-foreground",
                    suggestedCodes.includes(color.code) &&
                      selectedCode !== color.code
                      ? "ring-1 ring-amber-400"
                      : ""
                  )}
                  style={getSwatchStyle(color)}
                  aria-label={`${color.name} (${color.code})`}
                  title={`${color.name} (${color.code})`}
                >
                  <span className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors" />

                  {selectedCode === color.code && (
                    <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white/90 text-[9px] font-bold text-black shadow">
                      ✓
                    </span>
                  )}
                </button>
                    }
                  />

              <TooltipContent side="top">
                <p className="font-medium">{color.name}</p>
                <p className="text-xs text-muted-foreground">{color.code}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>

        {collapsible && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="min-h-11 text-sm font-medium text-foreground underline underline-offset-4 hover:text-[#C69C4D]"
          >
            {expanded ? t("less") : t("more", { count: colors.length - collapsedCount })}
          </button>
        )}

        <div className="rounded-lg bg-muted/40 p-4 flex items-center gap-3 mt-4">
          <div
            className="h-10 w-10 rounded-md border"
            style={{ backgroundColor: selectedColor.hex }}
          />
          <div>
            <div className="text-sm font-medium">{selectedColor.name}</div>
            <div className="text-xs text-muted-foreground">{selectedColor.code}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
