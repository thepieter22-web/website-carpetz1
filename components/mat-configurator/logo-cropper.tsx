"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Kader in fracties (0–1) van de afbeelding. */
type Rect = { x: number; y: number; w: number; h: number }
type Mode = "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e"

const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 }
const MIN = 0.05

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Nieuw kader na slepen (dx/dy in fracties). */
function dragRect(start: Rect, mode: Mode, dx: number, dy: number): Rect {
  if (mode === "move") {
    return { ...start, x: clamp(start.x + dx, 0, 1 - start.w), y: clamp(start.y + dy, 0, 1 - start.h) }
  }
  let { x, y, w, h } = start
  if (mode.includes("w")) {
    const nx = clamp(start.x + dx, 0, start.x + start.w - MIN)
    w = start.w + (start.x - nx)
    x = nx
  }
  if (mode.includes("e")) w = clamp(start.w + dx, MIN, 1 - start.x)
  if (mode.includes("n")) {
    const ny = clamp(start.y + dy, 0, start.y + start.h - MIN)
    h = start.h + (start.y - ny)
    y = ny
  }
  if (mode.includes("s")) h = clamp(start.h + dy, MIN, 1 - start.y)
  return { x, y, w, h }
}

/** Snijdt de afbeelding bij tot het kader; PNG zodat transparantie behouden blijft. */
async function cropImage(src: string, rect: Rect): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
  const sx = Math.round(rect.x * img.naturalWidth)
  const sy = Math.round(rect.y * img.naturalHeight)
  const sw = Math.max(1, Math.round(rect.w * img.naturalWidth))
  const sh = Math.max(1, Math.round(rect.h * img.naturalHeight))
  const canvas = document.createElement("canvas")
  canvas.width = sw
  canvas.height = sh
  const ctx = canvas.getContext("2d")
  if (!ctx) return src
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)
  return canvas.toDataURL("image/png")
}

const HANDLES: { mode: Mode; className: string }[] = [
  { mode: "nw", className: "-left-2 -top-2 cursor-nwse-resize" },
  { mode: "ne", className: "-right-2 -top-2 cursor-nesw-resize" },
  { mode: "sw", className: "-bottom-2 -left-2 cursor-nesw-resize" },
  { mode: "se", className: "-bottom-2 -right-2 cursor-nwse-resize" },
  { mode: "n", className: "-top-2 left-1/2 -translate-x-1/2 cursor-ns-resize" },
  { mode: "s", className: "-bottom-2 left-1/2 -translate-x-1/2 cursor-ns-resize" },
  { mode: "w", className: "-left-2 top-1/2 -translate-y-1/2 cursor-ew-resize" },
  { mode: "e", className: "-right-2 top-1/2 -translate-y-1/2 cursor-ew-resize" },
]

export function LogoCropper({
  open,
  src,
  onOpenChange,
  onApply,
}: {
  open: boolean
  src: string | null
  onOpenChange: (open: boolean) => void
  onApply: (dataUrl: string) => void
}) {
  const t = useTranslations("LogoCropper")
  const [rect, setRect] = useState<Rect>(FULL)
  const [busy, setBusy] = useState(false)
  const frameRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ mode: Mode; startX: number; startY: number; start: Rect } | null>(null)

  // Elke keer opnieuw openen = volledig logo.
  useEffect(() => {
    if (open) setRect(FULL)
  }, [open, src])

  const onPointerDown = (mode: Mode) => (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    frameRef.current?.setPointerCapture?.(e.pointerId)
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, start: rect }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current
    const box = frameRef.current?.getBoundingClientRect()
    if (!drag || !box) return
    setRect(dragRect(drag.start, drag.mode, (e.clientX - drag.startX) / box.width, (e.clientY - drag.startY) / box.height))
  }
  const onPointerUp = () => {
    dragRef.current = null
  }

  const apply = async () => {
    if (!src) return
    setBusy(true)
    try {
      onApply(await cropImage(src, rect))
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        {src && (
          <div className="flex justify-center rounded-lg bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-4">
            {/* Afbeelding + bijsnijkader; buiten het kader donkerder */}
            <div
              ref={frameRef}
              className="relative touch-none select-none"
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- data-URL van het eigen logo, geen optimalisatie nodig */}
              <img src={src} alt="" draggable={false} className="block max-h-[55dvh] max-w-full" />
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div
                  className="absolute shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
                  style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
                />
              </div>
              <div
                onPointerDown={onPointerDown("move")}
                className="absolute cursor-move border-2 border-dashed border-[#C69C4D]"
                style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
              >
                {HANDLES.map(({ mode, className }) => (
                  <span
                    key={mode}
                    onPointerDown={onPointerDown(mode)}
                    className={cn(
                      "absolute size-3.5 rounded-full border-2 border-white bg-[#C69C4D] shadow after:absolute after:-inset-3 after:content-[''] pointer-coarse:size-5",
                      className
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => setRect(FULL)}>
            {t("reset")}
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" onClick={apply} disabled={busy} className="bg-[#C69C4D] text-white hover:bg-[#B88D3C]">
              {t("apply")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
