"use client";

import { useRef, useEffect, useState, useCallback, useMemo } from "react";
import { drawCarpetPile, loadCarpetTufts } from "@/lib/carpet-texture";
import { drawRubberBorder } from "@/lib/rubber-border";
import { useTranslations } from "next-intl";
import { MAT_COLORS, TEXT_LIMITS, type MatConfig, type MatText } from "@/lib/mat-config";
import { PRINTGRASS_COLORS } from "@/lib/printgrass-colors";
import { SIGNATURE_COLORS } from "@/lib/signature-colors";
import { canvasFont, getMatFont } from "@/lib/mat-fonts";
import { Button } from "@/components/ui/button";
import { RotateCw, Move, Trash2, Crosshair } from "lucide-react";
import { cn } from "@/lib/utils";

interface MatCanvasProps {
  config: MatConfig;
  onLogoUpdate: (updates: Partial<MatConfig["logo"]>) => void;
  onTextUpdate?: (id: string, updates: Partial<MatText>) => void;
  selectedTextId?: string | null;
  onSelectText?: (id: string) => void;
  /** Meldt of het logo geselecteerd is (kader met grepen), bv. voor de Delete-toets. */
  onLogoSelectedChange?: (selected: boolean) => void;
  /** Schaal/rotatie/centreren onder het canvas tonen (standaard). Uit als `LogoControls` elders staat. */
  showLogoControls?: boolean;
  /** Maximale hoogte van de mat als fractie van de schermhoogte (smartphone, groot scherm). */
  maxViewportHeight?: { mobile: number; desktop: number };
  /** Maatlijnen (breedte boven, hoogte links) rond de mat. */
  showDimensions?: boolean;
  /**
   * Op groot scherm de mat op schaal tonen t.o.v. de grootste standaardmaat (175 × 115 cm):
   * een kleine mat staat dan ook klein in beeld (met een minimum, zodat je er nog op kan werken).
   */
  realScale?: boolean;
}

// -----------------------------
// Eigen tekst: als afbeelding getekend (zelfde tapijtstructuur als het logo)
// -----------------------------

/** Tekst wordt eenmalig op deze letterhoogte getekend en daarna geschaald. */
const TEXT_BASE_PX = 160;
const TEXT_LINE_HEIGHT = 1.2;
const textCanvasCache = new Map<string, HTMLCanvasElement>();

export function getTextColorHex(colorCode: string) {
  // Eigen kleur uit de kleurkiezer: rechtstreeks een hexcode.
  if (/^#[0-9a-f]{6}$/i.test(colorCode)) return colorCode;
  return (
    MAT_COLORS.find((c) => c.code === colorCode)?.hex ??
    PRINTGRASS_COLORS.find((c) => c.code === colorCode)?.hex ??
    SIGNATURE_COLORS.find((c) => c.code === colorCode)?.hex ??
    "#f5f5f5"
  );
}

function getTextLines(content: string) {
  return content.split("\n").slice(0, 3);
}

/** Tekst als canvas; bewaard zodra het lettertype geladen is (vlot slepen op mobiel). */
function getTextCanvas(text: MatText): HTMLCanvasElement | null {
  const lines = getTextLines(text.content);
  if (!lines.some((line) => line.trim())) return null;

  const hex = getTextColorHex(text.colorCode);
  const fontString = canvasFont(text.fontId, text.bold, TEXT_BASE_PX);
  const align = text.align ?? "center";
  const key = `${text.content}|${text.fontId}|${text.bold}|${hex}|${align}`;
  const cached = textCanvasCache.get(key);
  if (cached) return cached;

  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) return null;
  measure.font = fontString;
  const maxWidth = Math.max(...lines.map((line) => measure.measureText(line).width), TEXT_BASE_PX * 0.3);

  const pad = Math.round(TEXT_BASE_PX * 0.12);
  const lineHeight = TEXT_BASE_PX * TEXT_LINE_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(maxWidth + pad * 2);
  canvas.height = Math.ceil(lines.length * lineHeight + pad * 2);

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.font = fontString;
  ctx.fillStyle = hex;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const x = align === "left" ? pad : align === "right" ? canvas.width - pad : canvas.width / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, x, pad + lineHeight * (i + 0.5));
  });

  // Pas bewaren als het echte lettertype geladen is (anders tijdelijk een standaardletter).
  if (typeof document !== "undefined" && document.fonts?.check(fontString)) {
    textCanvasCache.set(key, canvas);
    if (textCanvasCache.size > 40) {
      const oldest = textCanvasCache.keys().next().value;
      if (oldest !== undefined) textCanvasCache.delete(oldest);
    }
  }
  return canvas;
}

/** Afstand (px) tot het midden waarbinnen een versleept element vastklikt op de middellijn. */
const SNAP_PX = 6;

/** Grenzen voor het vergroten/verkleinen van het logo met de hoekgrepen. */
const LOGO_SCALE = { min: 0.1, max: 3 } as const;

/** Veiligheidsmarge: logo en tekst blijven minstens zoveel cm van de rand van het bedrukte vlak. */
export const SAFE_MARGIN_CM = 2;

/** Bedrukbaar vlak (CSS-pixels) + marge in pixels. */
type PrintArea = { innerX: number; innerY: number; innerW: number; innerH: number; inset: number };

/**
 * Plaatst een (gedraaid) element binnen de veilige zone: te groot wordt verkleind,
 * de positie wordt begrensd. Zelfde regel voor tekenen, aanraken en slepen.
 */
function placeBox(
  width: number,
  height: number,
  rotationDeg: number,
  position: { x: number; y: number },
  area: PrintArea
) {
  const rotation = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rotation));
  const sin = Math.abs(Math.sin(rotation));
  const safeW = Math.max(1, area.innerW - area.inset * 2);
  const safeH = Math.max(1, area.innerH - area.inset * 2);
  const shrink = Math.min(1, safeW / (width * cos + height * sin), safeH / (width * sin + height * cos));
  const w = width * shrink;
  const h = height * shrink;

  // Grenzen voor het middelpunt (0–1 van het bedrukbare vlak).
  const limX = ((w * cos + h * sin) / 2 + area.inset) / area.innerW;
  const limY = ((w * sin + h * cos) / 2 + area.inset) / area.innerH;
  const relX = limX >= 0.5 ? 0.5 : clamp(position.x, limX, 1 - limX);
  const relY = limY >= 0.5 ? 0.5 : clamp(position.y, limY, 1 - limY);

  return {
    width: w,
    height: h,
    cx: area.innerX + area.innerW * relX,
    cy: area.innerY + area.innerH * relY,
    rotation,
    limX,
    limY,
  };
}

/** Afmetingen en plaats van een tekstblok op het canvas (CSS-pixels). */
function getTextBox(text: MatText, area: PrintArea) {
  const source = getTextCanvas(text);
  if (!source) return null;
  const scale = (area.innerH * text.size) / (TEXT_BASE_PX * TEXT_LINE_HEIGHT);
  return { source, ...placeBox(source.width * scale, source.height * scale, text.rotation, text.position, area) };
}

function isPointInBox(
  px: number,
  py: number,
  box: { cx: number; cy: number; width: number; height: number; rotation: number }
) {
  const dx = px - box.cx;
  const dy = py - box.cy;
  const cos = Math.cos(-box.rotation);
  const sin = Math.sin(-box.rotation);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  // Iets ruimer dan de letters zelf: makkelijker te raken met een vinger.
  return Math.abs(lx) <= box.width / 2 + 8 && Math.abs(ly) <= box.height / 2 + 8;
}

type DragTarget = { kind: "logo" } | { kind: "text"; id: string };

type TextureSource = HTMLImageElement | HTMLCanvasElement;

type TextureSet = {
  base: TextureSource | null;
  soft: TextureSource | null;
  noise: TextureSource | null;
};

type CanvasLayout = {
  frameThickness: number;
  borderPx: number;
  canvasOuterRadius: number;
  matOuterRadius: number;
  innerRadius: number;
  outerX: number;
  outerY: number;
  outerW: number;
  outerH: number;
  innerX: number;
  innerY: number;
  innerW: number;
  innerH: number;
};

const STANDARD_TEXTURES = {
  base: "/textures/mat-base.webp",
  soft: "/textures/mat-soft.webp",
};

/**
 * Buitenmatten (Grip, Scrape): grijze, naadloze scraperstructuur (hoogdoorlaat uit een foto, gemiddeld 50 % grijs).
 * Wordt met "hard-light" over mat, logo en tekst gelegd: lichte sprieten lichten op, de tussenruimtes worden donkerder,
 * ook op een zwarte mat.
 */
const SCRAPER_TEXTURE = "/textures/scraper.jpg";
/** Hoeveel cm mat één tegel van de scraperstructuur beslaat. */
const SCRAPER_TILE_CM = 34;
/** Sterkte van de scraperstructuur. */
const SCRAPER_STRENGTH = 0.75;

/**
 * Fijne korrel voor het tapijteffect, in de browser gegenereerd.
 * Vervangt noise.webp (2,6 MB): wordt toch maar op 3–5% doorzichtigheid gebruikt.
 */
let noiseTexture: HTMLCanvasElement | null = null;
function getNoiseTexture(): HTMLCanvasElement | null {
  if (noiseTexture) return noiseTexture;
  const canvas = document.createElement("canvas");
  canvas.width = 3000;
  canvas.height = 2000;
  // Kleine tegel genereren en uitrekken is goedkoop en geeft dezelfde schaal als de oude afbeelding.
  const tile = document.createElement("canvas");
  tile.width = 600;
  tile.height = 400;
  const tileCtx = tile.getContext("2d");
  const ctx = canvas.getContext("2d");
  if (!tileCtx || !ctx) return null;
  const data = tileCtx.createImageData(tile.width, tile.height);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.random() * 255;
    data.data[i] = v;
    data.data[i + 1] = v;
    data.data[i + 2] = v;
    data.data[i + 3] = 255;
  }
  tileCtx.putImageData(data, 0, 0);
  ctx.drawImage(tile, 0, 0, canvas.width, canvas.height);
  noiseTexture = canvas;
  return canvas;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const normalized =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;

  const bigint = parseInt(normalized, 16);

  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

function mixHex(colorA: string, colorB: string, amount: number) {
  const a = hexToRgb(colorA);
  const b = hexToRgb(colorB);

  return rgbToHex(
    a.r + (b.r - a.r) * amount,
    a.g + (b.g - a.g) * amount,
    a.b + (b.b - a.b) * amount
  );
}

function darkenHex(color: string, amount = 0.12) {
  return mixHex(color, "#000000", amount);
}

function lightenHex(color: string, amount = 0.12) {
  return mixHex(color, "#ffffff", amount);
}

function muteHex(color: string) {
  return mixHex(mixHex(color, "#707070", 0.06), "#000000", 0.03);
}

function straightRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x, y + height);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const scaledTextureCache = new WeakMap<TextureSource, Map<number, HTMLCanvasElement>>();

function createScaledPattern(
  ctx: CanvasRenderingContext2D,
  image: TextureSource,
  scale = 1
) {
  let byScale = scaledTextureCache.get(image);
  if (!byScale) {
    byScale = new Map();
    scaledTextureCache.set(image, byScale);
  }

  let offscreen = byScale.get(scale);
  if (!offscreen) {
    offscreen = document.createElement("canvas");
    offscreen.width = Math.max(8, Math.round(image.width * scale));
    offscreen.height = Math.max(8, Math.round(image.height * scale));

    const offCtx = offscreen.getContext("2d");
    if (!offCtx) return null;

    offCtx.imageSmoothingEnabled = true;
    offCtx.imageSmoothingQuality = "high";
    offCtx.drawImage(image, 0, 0, offscreen.width, offscreen.height);
    byScale.set(scale, offscreen);
  }

  return ctx.createPattern(offscreen, "repeat");
}

function getRenderedLogoSize(
  image: HTMLImageElement | HTMLCanvasElement,
  scale: number,
  innerWidth: number,
  innerHeight: number
) {
  const aspect = image.width / image.height;
  const baseSize = Math.min(innerWidth, innerHeight) * 0.42 * scale;

  let width: number;
  let height: number;

  if (aspect >= 1) {
    width = baseSize;
    height = baseSize / aspect;
  } else {
    height = baseSize;
    width = baseSize * aspect;
  }

  const maxWidth = innerWidth * 0.88;
  const maxHeight = innerHeight * 0.88;

  if (width > maxWidth) {
    const ratio = maxWidth / width;
    width *= ratio;
    height *= ratio;
  }

  if (height > maxHeight) {
    const ratio = maxHeight / height;
    width *= ratio;
    height *= ratio;
  }

  return { width, height };
}

function findOpaqueBounds(
  imageData: ImageData,
  alphaThreshold = 8
): { left: number; top: number; right: number; bottom: number } | null {
  const { data, width, height } = imageData;

  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = data[i + 3];
      if (a > alphaThreshold) {
        if (x < left) left = x;
        if (y < top) top = y;
        if (x > right) right = x;
        if (y > bottom) bottom = y;
      }
    }
  }

  if (right === -1 || bottom === -1) return null;
  return { left, top, right, bottom };
}

/**
 * Effen, lichte achtergrond van een logo (wit, crème, lichtgrijs) herkennen aan de rand van de afbeelding.
 * Geeft de achtergrondkleur terug, of null (transparante PNG, foto, of een logo dat tot aan de rand loopt).
 * Donkere of felgekleurde vlakken blijven staan: die horen meestal bij het ontwerp.
 */
function detectLightBackground(data: Uint8ClampedArray, width: number, height: number): [number, number, number] | null {
  const samples: [number, number, number][] = [];
  let total = 0;
  const step = Math.max(1, Math.floor(Math.max(width, height) / 200));
  const take = (x: number, y: number) => {
    total++;
    const i = (y * width + x) * 4;
    if (data[i + 3] > 200) samples.push([data[i], data[i + 1], data[i + 2]]);
  };
  for (let x = 0; x < width; x += step) {
    take(x, 0);
    take(x, height - 1);
  }
  for (let y = 0; y < height; y += step) {
    take(0, y);
    take(width - 1, y);
  }
  if (samples.length < total * 0.6) return null;

  const median = (c: 0 | 1 | 2) => {
    const values = samples.map((s) => s[c]).sort((p, q) => p - q);
    return values[Math.floor(values.length / 2)];
  };
  const bg: [number, number, number] = [median(0), median(1), median(2)];
  if (Math.min(...bg) < 200) return null;

  const close = samples.filter((s) => colorDistance(s, bg) < BG_KEY_INNER).length;
  return close >= samples.length * 0.85 ? bg : null;
}

function colorDistance(c: [number, number, number] | Uint8ClampedArray, bg: [number, number, number]) {
  return Math.hypot(c[0] - bg[0], c[1] - bg[1], c[2] - bg[2]);
}

/** Tot deze kleurafstand is een pixel achtergrond (volledig weg). */
const BG_KEY_INNER = 26;
/** Vanaf deze afstand hoort een pixel volledig bij het logo; ertussen: zachte rand (anti-aliasing). */
const BG_KEY_OUTER = 70;

function applyCanvasNoise(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount = 6
) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 8) continue;

    const noise = (Math.random() - 0.5) * amount;
    data[i] = clamp(data[i] + noise, 0, 255);
    data[i + 1] = clamp(data[i + 1] + noise, 0, 255);
    data[i + 2] = clamp(data[i + 2] + noise, 0, 255);
  }

  ctx.putImageData(imageData, 0, 0);
}

function softenPureWhites(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 8) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (r > 235 && g > 235 && b > 235) {
      data[i] = 228;
      data[i + 1] = 228;
      data[i + 2] = 228;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

const preparedLogoCache = new WeakMap<HTMLImageElement, HTMLCanvasElement | null>();
/** Max. afmeting van het logo in het voorbeeld (de productie gebruikt altijd het originele bestand). */
const PREVIEW_LOGO_MAX = 1600;

/** Verwerkt logo (witte achtergrond weg, bijgesneden), één keer berekend per afbeelding. */
function createPreparedLogoCanvas(image: HTMLImageElement) {
  if (!preparedLogoCache.has(image)) preparedLogoCache.set(image, buildPreparedLogoCanvas(image));
  return preparedLogoCache.get(image) ?? null;
}

function buildPreparedLogoCanvas(image: HTMLImageElement) {
  const offscreen = document.createElement("canvas");
  const downscale = Math.min(1, PREVIEW_LOGO_MAX / Math.max(image.width, image.height));
  offscreen.width = Math.max(1, Math.round(image.width * downscale));
  offscreen.height = Math.max(1, Math.round(image.height * downscale));

  const ctx = offscreen.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, offscreen.width, offscreen.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, offscreen.width, offscreen.height);

  const imageData = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
  const data = imageData.data;
  // Effen lichte achtergrond (bv. wit of crème rond het logo) wegwerken, ook in de binnenruimtes van letters.
  const bg = detectLightBackground(data, offscreen.width, offscreen.height);

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];

    if (a < 8) {
      data[i + 3] = 0;
      continue;
    }
    if (!bg) continue;

    const d = colorDistance([data[i], data[i + 1], data[i + 2]], bg);
    if (d <= BG_KEY_INNER) {
      data[i + 3] = 0;
    } else if (d < BG_KEY_OUTER) {
      // Zachte rand: deels transparant, en de achtergrondkleur uit de randpixel halen (geen lichte rand).
      const alpha = (d - BG_KEY_INNER) / (BG_KEY_OUTER - BG_KEY_INNER);
      for (let c = 0; c < 3; c++) {
        data[i + c] = clamp((data[i + c] - (1 - alpha) * bg[c]) / alpha, 0, 255);
      }
      data[i + 3] = Math.round(a * alpha);
    }
  }

  ctx.putImageData(imageData, 0, 0);
  softenPureWhites(ctx, offscreen.width, offscreen.height);

  const bounds = findOpaqueBounds(
    ctx.getImageData(0, 0, offscreen.width, offscreen.height),
    8
  );
  if (!bounds) return offscreen;

  const pad = 2;
  const sx = Math.max(0, bounds.left - pad);
  const sy = Math.max(0, bounds.top - pad);
  const sw = Math.min(
    offscreen.width - sx,
    bounds.right - bounds.left + 1 + pad * 2
  );
  const sh = Math.min(
    offscreen.height - sy,
    bounds.bottom - bounds.top + 1 + pad * 2
  );

  const cropped = document.createElement("canvas");
  cropped.width = sw;
  cropped.height = sh;

  const croppedCtx = cropped.getContext("2d");
  if (!croppedCtx) return offscreen;

  croppedCtx.clearRect(0, 0, sw, sh);
  croppedCtx.imageSmoothingEnabled = true;
  croppedCtx.imageSmoothingQuality = "high";
  croppedCtx.drawImage(offscreen, sx, sy, sw, sh, 0, 0, sw, sh);

  return cropped;
}

type PrintedLogoCacheEntry = {
  base: TextureSource | null;
  soft: TextureSource | null;
  noise: TextureSource | null;
  result: HTMLCanvasElement;
};
const printedLogoCache = new WeakMap<HTMLCanvasElement, PrintedLogoCacheEntry>();

/** Logo met tapijtstructuur; hergebruikt zolang logo en texturen gelijk blijven (vlot slepen op mobiel). */
function createPrintedLogoCanvas(
  source: HTMLCanvasElement,
  textureBase: TextureSource | null,
  textureSoft: TextureSource | null,
  textureNoise: TextureSource | null
) {
  const cached = printedLogoCache.get(source);
  if (cached && cached.base === textureBase && cached.soft === textureSoft && cached.noise === textureNoise) {
    return cached.result;
  }
  const result = buildPrintedLogoCanvas(source, textureBase, textureSoft, textureNoise);
  printedLogoCache.set(source, { base: textureBase, soft: textureSoft, noise: textureNoise, result });
  return result;
}

function buildPrintedLogoCanvas(
  source: HTMLCanvasElement,
  textureBase: TextureSource | null,
  textureSoft: TextureSource | null,
  textureNoise: TextureSource | null
) {
  const printed = document.createElement("canvas");
  printed.width = source.width;
  printed.height = source.height;

  const ctx = printed.getContext("2d");
  if (!ctx) return source;

  ctx.clearRect(0, 0, printed.width, printed.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.globalAlpha = 0.96;
  ctx.drawImage(source, 0, 0);

  const mask = document.createElement("canvas");
  mask.width = source.width;
  mask.height = source.height;
  const maskCtx = mask.getContext("2d");
  if (!maskCtx) return source;

  maskCtx.clearRect(0, 0, mask.width, mask.height);
  maskCtx.drawImage(source, 0, 0);

  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(255,255,255,0.04)";
  ctx.fillRect(0, 0, printed.width, printed.height);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(0,0,0,0.05)";
  ctx.fillRect(0, 0, printed.width, printed.height);
  ctx.restore();

  if (textureBase) {
    const overlay = document.createElement("canvas");
    overlay.width = source.width;
    overlay.height = source.height;
    const overlayCtx = overlay.getContext("2d");

    if (overlayCtx) {
      const pattern = createScaledPattern(overlayCtx, textureBase, 0.24);
      if (pattern) {
        overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
        overlayCtx.fillStyle = pattern;
        overlayCtx.fillRect(0, 0, overlay.width, overlay.height);

        overlayCtx.globalCompositeOperation = "destination-in";
        overlayCtx.drawImage(mask, 0, 0);

        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(overlay, 0, 0);
        ctx.restore();
      }
    }
  }

  if (textureSoft) {
    const overlay = document.createElement("canvas");
    overlay.width = source.width;
    overlay.height = source.height;
    const overlayCtx = overlay.getContext("2d");

    if (overlayCtx) {
      const pattern = createScaledPattern(overlayCtx, textureSoft, 0.28);
      if (pattern) {
        overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
        overlayCtx.fillStyle = pattern;
        overlayCtx.fillRect(0, 0, overlay.width, overlay.height);

        overlayCtx.globalCompositeOperation = "destination-in";
        overlayCtx.drawImage(mask, 0, 0);

        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(overlay, 0, 0);
        ctx.restore();
      }
    }
  }

  if (textureNoise) {
    const overlay = document.createElement("canvas");
    overlay.width = source.width;
    overlay.height = source.height;
    const overlayCtx = overlay.getContext("2d");

    if (overlayCtx) {
      const pattern = createScaledPattern(overlayCtx, textureNoise, 0.16);
      if (pattern) {
        overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
        overlayCtx.fillStyle = pattern;
        overlayCtx.fillRect(0, 0, overlay.width, overlay.height);

        overlayCtx.globalCompositeOperation = "destination-in";
        overlayCtx.drawImage(mask, 0, 0);

        ctx.save();
        ctx.globalAlpha = 0.05;
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(overlay, 0, 0);
        ctx.restore();
      }
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const fade = ctx.createLinearGradient(0, 0, 0, printed.height);
  fade.addColorStop(0, "rgba(255,255,255,0.03)");
  fade.addColorStop(0.45, "rgba(255,255,255,0)");
  fade.addColorStop(1, "rgba(0,0,0,0.08)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, printed.width, printed.height);
  ctx.restore();

  applyCanvasNoise(ctx, printed.width, printed.height, 6);

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

  return printed;
}

function getFrameThickness(
  canvasWidth: number,
  canvasHeight: number,
  isFramePlacement: boolean
) {
  return isFramePlacement
    ? clamp(Math.min(canvasWidth, canvasHeight) * 0.035, 12, 24)
    : 0;
}

function getCanvasLayout(params: {
  canvasWidth: number;
  canvasHeight: number;
  displayWidth: number;
  borderThickness: number;
  isFramePlacement: boolean;
}): CanvasLayout {
  const {
    canvasWidth,
    canvasHeight,
    displayWidth,
    borderThickness,
    isFramePlacement,
  } = params;

  const frameThickness = getFrameThickness(
    canvasWidth,
    canvasHeight,
    isFramePlacement
  );

  const matAreaWidth = canvasWidth - frameThickness * 2;
  const scale = matAreaWidth / displayWidth;
  const rawBorderPx = borderThickness * scale;

  const outerX = frameThickness;
  const outerY = frameThickness;
  const outerW = canvasWidth - frameThickness * 2;
  const outerH = canvasHeight - frameThickness * 2;

  const maxAllowedBorder = Math.min(outerW, outerH) * 0.24;
  const borderPx = clamp(rawBorderPx, 0, maxAllowedBorder);

  const innerX = outerX + borderPx;
  const innerY = outerY + borderPx;
  const innerW = outerW - borderPx * 2;
  const innerH = outerH - borderPx * 2;

  const canvasOuterRadius = isFramePlacement
    ? 0
    : Math.max(8, Math.min(canvasWidth, canvasHeight) * 0.018);

  const matOuterRadius = isFramePlacement ? 0 : Math.max(6, canvasOuterRadius - 2);
  const innerRadius = isFramePlacement ? 0 : Math.max(5, matOuterRadius - 2);

  return {
    frameThickness,
    borderPx,
    canvasOuterRadius,
    matOuterRadius,
    innerRadius,
    outerX,
    outerY,
    outerW,
    outerH,
    innerX,
    innerY,
    innerW,
    innerH,
  };
}

/** Referentiemaat voor `realScale`: de grootste standaardmaat vult het werkvlak. */
const REAL_SCALE_REF_CM = { long: 175, short: 115 };
/** Kleinste weergave bij `realScale` (fractie van het werkvlak), zodat logo en tekst nog bewerkbaar zijn. */
const REAL_SCALE_MIN = 0.45;
/** Afzwakking van de schaal (1 = echt op schaal): 40 × 60 ≈ 52 %, 60 × 85 ≈ 65 %, 85 × 115 ≈ 80 % van 175 × 115. */
const REAL_SCALE_CURVE = 0.6;

export function MatCanvas({
  config,
  onLogoUpdate,
  onTextUpdate,
  selectedTextId = null,
  onSelectText,
  showLogoControls = true,
  onLogoSelectedChange,
  maxViewportHeight,
  showDimensions = false,
  realScale = false,
}: MatCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [canvasSize, setCanvasSize] = useState({ width: 600, height: 400 });
  // Vaste hoogte van het werkvlak bij `realScale`, zodat het blok niet verspringt als de maat wijzigt.
  const [stageHeight, setStageHeight] = useState<number | null>(null);
  const [pixelRatio, setPixelRatio] = useState(1);
  const [dragTarget, setDragTarget] = useState<DragTarget | null>(null);
  // Dubbelklik op een tekst: rechtstreeks op de mat bewerken.
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const tText = useTranslations("TextEditor");
  const isDragging = dragTarget !== null;
  // Middellijnen tijdens het slepen (v = verticale lijn in het midden, h = horizontale).
  const [guides, setGuides] = useState({ v: false, h: false });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  // Verhoogt zodra een lettertype geladen is: dan opnieuw tekenen met de echte letter.
  const [fontsVersion, setFontsVersion] = useState(0);
  const texts = config.texts;
  const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
  // Logo "geselecteerd": kader met hoekgreep (vergroten) en draaigreep rechtstreeks op het logo.
  const [logoActive, setLogoActive] = useState(true);
  useEffect(() => {
    if (config.logo.dataUrl) setLogoActive(true);
  }, [config.logo.dataUrl]);
  useEffect(() => {
    if (selectedTextId) setLogoActive(false);
  }, [selectedTextId]);
  useEffect(() => {
    onLogoSelectedChange?.(logoActive && Boolean(config.logo.dataUrl));
  }, [logoActive, config.logo.dataUrl, onLogoSelectedChange]);
  const [scraperTexture, setScraperTexture] = useState<HTMLImageElement | null>(null);
  const [textures, setTextures] = useState<TextureSet>({
    base: null,
    soft: null,
    noise: null,
  });

  const { width: matWidth, height: matHeight } = config.size;
  const isLandscape = config.orientation === "landscape";
  const isFramePlacement = config.placement === "frame";

  const displayWidth = isLandscape
    ? Math.max(matWidth, matHeight)
    : Math.min(matWidth, matHeight);

  const displayHeight = isLandscape
    ? Math.min(matWidth, matHeight)
    : Math.max(matWidth, matHeight);

  const borderThickness = config.rubberBorder ? 2 : 0;

           const selectedMatColor = useMemo(() => {
    const activeColors =
      config.type === "outdoor" && config.outdoorSubtype === "grip"
        ? PRINTGRASS_COLORS
        : config.type === "outdoor" && config.outdoorSubtype === "scrape"
        ? SIGNATURE_COLORS
        : MAT_COLORS;

    if (/^#[0-9a-f]{6}$/i.test(config.colorCode)) return config.colorCode;
    return activeColors.find((c) => c.code === config.colorCode)?.hex || "#4a4a4a";
  }, [config.colorCode, config.type, config.outdoorSubtype]);

  // Buitenmatten (Grip en Scrape): scraperstructuur i.p.v. tapijtpool.
  const isPrintGrass = config.type === "outdoor";

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }
  }, []);

  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return;

      const containerWidth = containerRef.current.clientWidth;
      // Op smartphones max. ~45% van de schermhoogte, zodat de stappen in beeld blijven
      // (of de opgegeven fracties, bv. voor een voorvertoning die meescrolt).
      const maxHeight = maxViewportHeight
        ? window.innerWidth < 1024
          ? Math.max(160, window.innerHeight * maxViewportHeight.mobile)
          : Math.min(700, Math.max(260, window.innerHeight * maxViewportHeight.desktop))
        : window.innerWidth < 640
        ? Math.max(220, window.innerHeight * 0.45)
        : 700;
      const aspectRatio = displayWidth / displayHeight;

      let matWidthPx = containerWidth - (showDimensions ? 80 : 32);
      let matHeightPx = matWidthPx / aspectRatio;

      if (matHeightPx > maxHeight) {
        matHeightPx = maxHeight;
        matWidthPx = matHeightPx * aspectRatio;
      }

      const useRealScale = realScale && window.innerWidth >= 1024;
      if (useRealScale) {
        const availW = containerWidth - (showDimensions ? 80 : 32);
        const landscape = displayWidth >= displayHeight;
        const refW = landscape ? REAL_SCALE_REF_CM.long : REAL_SCALE_REF_CM.short;
        const refH = landscape ? REAL_SCALE_REF_CM.short : REAL_SCALE_REF_CM.long;
        const pxPerCm = Math.min(availW / refW, maxHeight / refH);
        // De mat vult het werkvlak al in één richting. Verklein naar verhouding, maar afgezwakt
        // (REAL_SCALE_CURVE), zodat een kleine mat bewerkbaar blijft en elke maat zichtbaar verschilt.
        const real = Math.min(1, (displayWidth * pxPerCm) / matWidthPx);
        const factor = Math.max(REAL_SCALE_MIN, Math.pow(real, REAL_SCALE_CURVE));
        matWidthPx *= factor;
        matHeightPx *= factor;
      }
      setStageHeight(useRealScale ? Math.round(maxHeight) : null);

      const estimatedFrameThickness = isFramePlacement
        ? clamp(Math.min(matWidthPx, matHeightPx) * 0.035, 12, 24)
        : 0;

      const totalWidth = matWidthPx + estimatedFrameThickness * 2;
      const totalHeight = matHeightPx + estimatedFrameThickness * 2;

      setCanvasSize({
        width: Math.max(280, Math.round(totalWidth)),
        height: Math.max(180, Math.round(totalHeight)),
      });
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayWidth, displayHeight, isFramePlacement, maxViewportHeight?.mobile, maxViewportHeight?.desktop, showDimensions, realScale]);

  useEffect(() => {
    let mounted = true;

    if (config.logo.dataUrl) {
      loadImage(config.logo.dataUrl)
        .then((img) => {
          if (mounted) setLogoImage(img);
        })
        .catch(() => {
          if (mounted) setLogoImage(null);
        });
    } else {
      setLogoImage(null);
    }

    return () => {
      mounted = false;
    };
  }, [config.logo.dataUrl]);

  // Lettertypes van de teksten laden (pas wanneer ze gebruikt worden).
  const fontKeys = texts.map((text) => canvasFont(text.fontId, text.bold, TEXT_BASE_PX)).join("|");
  useEffect(() => {
    if (!fontKeys || typeof document === "undefined" || !document.fonts) return;
    let mounted = true;
    const pending = Array.from(new Set(fontKeys.split("|"))).filter((f) => !document.fonts.check(f));
    if (!pending.length) return;
    Promise.all(pending.map((f) => document.fonts.load(f).catch(() => [])))
      .then(() => {
        if (mounted) setFontsVersion((v) => v + 1);
      });
    return () => {
      mounted = false;
    };
  }, [fontKeys]);

  // Pooltextuur (gedeeld met de design deurmatten).
  const [tufts, setTufts] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    loadCarpetTufts().then(setTufts);
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadImage(STANDARD_TEXTURES.base).catch(() => null),
      loadImage(STANDARD_TEXTURES.soft).catch(() => null),
      isPrintGrass ? loadImage(SCRAPER_TEXTURE).catch(() => null) : Promise.resolve(null),
    ]).then(([base, soft, scraper]) => {
      if (!mounted) return;
      setTextures({ base, soft, noise: getNoiseTexture() });
      if (scraper) setScraperTexture(scraper);
    });

    return () => {
      mounted = false;
    };
  }, [isPrintGrass]);

  /** Bedrukbaar vlak + 2 cm marge, omgerekend naar pixels van dit voorbeeld. */
  const toPrintArea = useCallback(
    (layout: CanvasLayout): PrintArea => ({
      innerX: layout.innerX,
      innerY: layout.innerY,
      innerW: layout.innerW,
      innerH: layout.innerH,
      inset: (SAFE_MARGIN_CM * layout.outerW) / displayWidth,
    }),
    [displayWidth]
  );

  /** Logo-vak (grootte volgens schaal, binnen de veilige zone). */
  const getLogoBox = useCallback(
    (logoCanvas: HTMLCanvasElement, area: PrintArea) => {
      const { width, height } = getRenderedLogoSize(logoCanvas, config.logo.scale, area.innerW, area.innerH);
      return placeBox(width, height, config.logo.rotation, config.logo.position, area);
    },
    [config.logo.scale, config.logo.rotation, config.logo.position]
  );

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvasSize.width;
    const height = canvasSize.height;

    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const layout = getCanvasLayout({
      canvasWidth: width,
      canvasHeight: height,
      displayWidth,
      borderThickness,
      isFramePlacement,
    });

    // Voor de 3D/AR-weergave: hoe breed het inbouwframe rond de mat is (in CSS-pixels).
    canvas.dataset.matInset = String(layout.frameThickness);

    const {
      frameThickness,
      canvasOuterRadius,
      matOuterRadius,
      innerRadius,
      outerX,
      outerY,
      outerW,
      outerH,
      innerX,
      innerY,
      innerW,
      innerH,
    } = layout;
    const printArea = toPrintArea(layout);

    const baseColor = muteHex(selectedMatColor);
    const topColor = isPrintGrass ? lightenHex(baseColor, 0.14) : lightenHex(baseColor, 0.04);
    const bottomColor = isPrintGrass ? darkenHex(baseColor, 0.2) : darkenHex(baseColor, 0.07);

    if (!isFramePlacement) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.18)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = "rgba(0,0,0,0.06)";
      straightRectPath(
        ctx,
        outerX + 4,
        outerY + 4,
        outerW - 8,
        outerH - 8
      );
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.08)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = "rgba(0,0,0,0.025)";
      straightRectPath(
        ctx,
        outerX + 10,
        outerY + 10,
        outerW - 20,
        outerH - 20
      );
      ctx.fill();
      ctx.restore();
    }

    if (isFramePlacement) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.14)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = "rgba(0,0,0,0.05)";
      straightRectPath(ctx, 1, 1, width - 2, height - 2);
      ctx.fill();
      ctx.restore();

      const frameGradient = ctx.createLinearGradient(0, 0, width, height);
      frameGradient.addColorStop(0, "#f2f2f2");
      frameGradient.addColorStop(0.16, "#d6d6d6");
      frameGradient.addColorStop(0.5, "#a3a3a3");
      frameGradient.addColorStop(0.82, "#d9d9d9");
      frameGradient.addColorStop(1, "#f7f7f7");

      ctx.save();
      straightRectPath(ctx, 0, 0, width, height);
      ctx.fillStyle = frameGradient;
      ctx.fill();

      if (textures.noise) {
        const metalNoise = createScaledPattern(ctx, textures.noise, 0.22);
        if (metalNoise) {
          ctx.globalAlpha = 0.03;
          ctx.fillStyle = metalNoise;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1;
      straightRectPath(ctx, 0.5, 0.5, width - 1, height - 1);
      ctx.stroke();

      ctx.strokeStyle = "rgba(90,90,90,0.45)";
      ctx.lineWidth = 1;
      straightRectPath(ctx, 1.5, 1.5, width - 3, height - 3);
      ctx.stroke();
      ctx.restore();

      const recessInset = clamp(frameThickness * 0.14, 2, 4);
      const recessX = outerX - recessInset;
      const recessY = outerY - recessInset;
      const recessW = outerW + recessInset * 2;
      const recessH = outerH + recessInset * 2;

      const recessGradient = ctx.createLinearGradient(
        recessX,
        recessY,
        recessX,
        recessY + recessH
      );
      recessGradient.addColorStop(0, "rgba(55,55,55,0.34)");
      recessGradient.addColorStop(0.35, "rgba(25,25,25,0.12)");
      recessGradient.addColorStop(1, "rgba(0,0,0,0.24)");

      ctx.save();
      straightRectPath(ctx, recessX, recessY, recessW, recessH);
      ctx.fillStyle = recessGradient;
      ctx.fill();
      ctx.restore();

      ctx.save();
      straightRectPath(
        ctx,
        recessX + 0.5,
        recessY + 0.5,
        recessW - 1,
        recessH - 1
      );
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    if (config.rubberBorder) {
      // Zelfde rubberen boord als bij de design deurmatten (afgeschuinde rand, korrel, schaduw van de pool).
      ctx.save();
      ctx.translate(outerX, outerY);
      drawRubberBorder(ctx, outerW, outerH, layout.borderPx);
      ctx.restore();
    }

    ctx.save();
    straightRectPath(ctx, innerX, innerY, innerW, innerH);
    ctx.clip();

    const matGradient = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
    matGradient.addColorStop(0, topColor);
    matGradient.addColorStop(0.5, baseColor);
    matGradient.addColorStop(1, bottomColor);
    ctx.fillStyle = matGradient;
    ctx.fillRect(innerX, innerY, innerW, innerH);

    const sideLight = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY);
    sideLight.addColorStop(0, "rgba(255,255,255,0.03)");
    sideLight.addColorStop(0.4, "rgba(255,255,255,0.01)");
    sideLight.addColorStop(1, "rgba(0,0,0,0.04)");
    ctx.fillStyle = sideLight;
    ctx.fillRect(innerX, innerY, innerW, innerH);

    if (isPrintGrass && textures.noise) {
      const pattern = createScaledPattern(ctx, textures.noise, 0.18);
      if (pattern) {
        ctx.globalAlpha = 0.03;
        ctx.fillStyle = pattern;
        ctx.fillRect(innerX, innerY, innerW, innerH);
        ctx.globalAlpha = 1;
      }
    }

    const pileGradient = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
    pileGradient.addColorStop(0, "rgba(255,255,255,0.03)");
    pileGradient.addColorStop(0.2, "rgba(255,255,255,0.01)");
    pileGradient.addColorStop(1, "rgba(0,0,0,0.05)");
    ctx.fillStyle = pileGradient;
    ctx.fillRect(innerX, innerY, innerW, innerH);

    if (logoImage && config.logo.dataUrl) {
      const preparedLogo = createPreparedLogoCanvas(logoImage);

      if (preparedLogo) {
        const printedLogo = createPrintedLogoCanvas(
          preparedLogo,
          textures.base,
          textures.soft,
          textures.noise
        );

        const logoBox = getLogoBox(printedLogo, printArea);
        const logoWidth = logoBox.width;
        const logoHeight = logoBox.height;

        ctx.save();
        ctx.translate(logoBox.cx, logoBox.cy);
        ctx.rotate(logoBox.rotation);
        ctx.globalAlpha = 0.96;
        ctx.filter = "none";
        ctx.globalCompositeOperation = "source-over";
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        ctx.drawImage(
          printedLogo,
          -logoWidth / 2,
          -logoHeight / 2,
          logoWidth,
          logoHeight
        );

        ctx.restore();
      }
    }

    // Eigen teksten (boven het logo), met dezelfde tapijtstructuur.
    for (const text of texts) {
      const box = getTextBox(text, printArea);
      if (!box) continue;
      const printedText = createPrintedLogoCanvas(box.source, textures.base, textures.soft, textures.noise);
      ctx.save();
      ctx.translate(box.cx, box.cy);
      ctx.rotate(box.rotation);
      ctx.globalAlpha = 0.96;
      ctx.drawImage(printedText, -box.width / 2, -box.height / 2, box.width, box.height);
      ctx.restore();
    }

    // Echte pool (plukjes + geborstelde wolken) over mat, logo en tekst: zoals een bedrukte mat er in het echt uitziet.
    if (!isPrintGrass) {
      drawCarpetPile(ctx, innerX, innerY, innerW, innerH, outerW / displayWidth, tufts);
    } else if (scraperTexture) {
      // Scraperstructuur over mat, logo en tekst: de print zit op de sprieten.
      const tilePx = SCRAPER_TILE_CM * (outerW / displayWidth);
      const scale = Math.round((tilePx / scraperTexture.width) * 100) / 100;
      const pattern = createScaledPattern(ctx, scraperTexture, Math.max(0.05, scale));
      if (pattern) {
        ctx.save();
        ctx.globalAlpha = SCRAPER_STRENGTH;
        ctx.globalCompositeOperation = "hard-light";
        ctx.fillStyle = pattern;
        ctx.fillRect(innerX, innerY, innerW, innerH);
        ctx.restore();
      }
    }

    ctx.restore();

    ctx.save();
    straightRectPath(ctx, innerX, innerY, innerW, innerH);
    ctx.clip();

    const edgeSize = Math.max(10, Math.min(innerW, innerH) * 0.035);

    const topEdge = ctx.createLinearGradient(0, innerY, 0, innerY + edgeSize);
    topEdge.addColorStop(0, "rgba(255,255,255,0.05)");
    topEdge.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topEdge;
    ctx.fillRect(innerX, innerY, innerW, edgeSize);

    const bottomEdge = ctx.createLinearGradient(
      0,
      innerY + innerH - edgeSize,
      0,
      innerY + innerH
    );
    bottomEdge.addColorStop(0, "rgba(0,0,0,0)");
    bottomEdge.addColorStop(1, "rgba(0,0,0,0.10)");
    ctx.fillStyle = bottomEdge;
    ctx.fillRect(innerX, innerY + innerH - edgeSize, innerW, edgeSize);

    const rightEdge = ctx.createLinearGradient(
      innerX + innerW - edgeSize,
      0,
      innerX + innerW,
      0
    );
    rightEdge.addColorStop(0, "rgba(0,0,0,0)");
    rightEdge.addColorStop(1, "rgba(0,0,0,0.06)");
    ctx.fillStyle = rightEdge;
    ctx.fillRect(innerX + innerW - edgeSize, innerY, edgeSize, innerH);

    ctx.restore();

    ctx.save();
    ctx.strokeStyle = isFramePlacement
      ? "rgba(255,255,255,0.02)"
      : "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    straightRectPath(ctx, innerX + 0.5, innerY + 0.5, innerW - 1, innerH - 1);
    ctx.stroke();
    ctx.restore();

    if (isFramePlacement) {
      ctx.save();
      straightRectPath(ctx, outerX, outerY, outerW, outerH);
      ctx.clip();

      const insetShade = ctx.createLinearGradient(
        0,
        outerY,
        0,
        outerY + Math.max(12, frameThickness)
      );
      insetShade.addColorStop(0, "rgba(0,0,0,0.12)");
      insetShade.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = insetShade;
      ctx.fillRect(outerX, outerY, outerW, Math.max(12, frameThickness));

      ctx.restore();
    }
  }, [
    canvasSize,
    pixelRatio,
    displayWidth,
    borderThickness,
    selectedMatColor,
    textures,
    logoImage,
    config,
    texts,
    fontsVersion,
    isFramePlacement,
    toPrintArea,
    getLogoBox,
    tufts,
    isPrintGrass,
    scraperTexture,
  ]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const getLayout = () =>
    getCanvasLayout({
      canvasWidth: canvasSize.width,
      canvasHeight: canvasSize.height,
      displayWidth,
      borderThickness,
      isFramePlacement,
    });

  const getPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const getCurrentLogoBox = (area: PrintArea) => {
    if (!logoImage || !config.logo.dataUrl) return null;
    const preparedLogo = createPreparedLogoCanvas(logoImage);
    return preparedLogo ? getLogoBox(preparedLogo, area) : null;
  };

  const handleMouseDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x: localX, y: localY } = getPointer(e);
    const area = toPrintArea(getLayout());

    const relX = (localX - area.innerX) / area.innerW;
    const relY = (localY - area.innerY) / area.innerH;
    if (relX < 0 || relX > 1 || relY < 0 || relY > 1) return;

    // Eerst de teksten (bovenste eerst), daarna het logo.
    let target: DragTarget | null = null;
    let origin = { x: 0, y: 0 };
    for (let i = texts.length - 1; i >= 0; i--) {
      const box = getTextBox(texts[i], area);
      if (box && isPointInBox(localX, localY, box)) {
        target = { kind: "text", id: texts[i].id };
        origin = { x: (box.cx - area.innerX) / area.innerW, y: (box.cy - area.innerY) / area.innerH };
        break;
      }
    }

    if (!target) {
      const box = getCurrentLogoBox(area);
      if (box && isPointInBox(localX, localY, box)) {
        target = { kind: "logo" };
        origin = { x: (box.cx - area.innerX) / area.innerW, y: (box.cy - area.innerY) / area.innerH };
      }
    }

    if (!target) {
      setLogoActive(false);
      return;
    }
    if (target.kind === "text") {
      onSelectText?.(target.id);
      setLogoActive(false);
    } else {
      setLogoActive(true);
    }

    // Vinger blijft "vast" aan het element, ook als hij even buiten het canvas komt.
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragTarget(target);
    setDragStart({ x: relX - origin.x, y: relY - origin.y });
  };

  const handleMouseMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragTarget) return;

    const { x: localX, y: localY } = getPointer(e);
    const area = toPrintArea(getLayout());
    const relX = (localX - area.innerX) / area.innerW;
    const relY = (localY - area.innerY) / area.innerH;

    const box =
      dragTarget.kind === "logo"
        ? getCurrentLogoBox(area)
        : (() => {
            const text = texts.find((item) => item.id === dragTarget.id);
            return text ? getTextBox(text, area) : null;
          })();
    if (!box) return;

    // Binnen de veilige zone (2 cm van de rand) houden.
    const position = {
      x: box.limX >= 0.5 ? 0.5 : clamp(relX - dragStart.x, box.limX, 1 - box.limX),
      y: box.limY >= 0.5 ? 0.5 : clamp(relY - dragStart.y, box.limY, 1 - box.limY),
    };
    // Hulplijnen: dicht bij het midden (horizontaal of verticaal) klikt het element vast en verschijnt een lijn.
    const snapV = Math.abs(position.x - 0.5) * area.innerW < SNAP_PX;
    const snapH = Math.abs(position.y - 0.5) * area.innerH < SNAP_PX;
    if (snapV) position.x = 0.5;
    if (snapH) position.y = 0.5;
    if (snapV !== guides.v || snapH !== guides.h) setGuides({ v: snapV, h: snapH });

    if (dragTarget.kind === "logo") onLogoUpdate({ position });
    else onTextUpdate?.(dragTarget.id, { position });
  };

  const handleMouseUp = () => {
    setDragTarget(null);
    setGuides({ v: false, h: false });
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onTextUpdate) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const area = toPrintArea(getLayout());
    for (let i = texts.length - 1; i >= 0; i--) {
      const box = getTextBox(texts[i], area);
      if (box && isPointInBox(localX, localY, box)) {
        onSelectText?.(texts[i].id);
        setDragTarget(null);
        setEditingTextId(texts[i].id);
        return;
      }
    }
  };

  // Stippelkader rond de geselecteerde tekst (los van het canvas: komt niet in de preview-afbeelding).
  const selectedText = texts.find((text) => text.id === selectedTextId) ?? null;
  const editingText = editingTextId && editingTextId === selectedTextId ? selectedText : null;
  const selectionBox = useMemo(() => {
    if (!selectedText || typeof document === "undefined") return null;
    const area = toPrintArea(
      getCanvasLayout({
        canvasWidth: canvasSize.width,
        canvasHeight: canvasSize.height,
        displayWidth,
        borderThickness,
        isFramePlacement,
      })
    );
    const box = getTextBox(selectedText, area);
    return box ? { cx: box.cx, cy: box.cy, width: box.width, height: box.height, rotation: selectedText.rotation } : null;
    // fontsVersion: na het laden van het lettertype kan de breedte veranderen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedText, canvasSize, displayWidth, borderThickness, isFramePlacement, fontsVersion, toPrintArea]);

  // Hoekgreep: slepen vanaf het midden van de tekst maakt de letters groter of kleiner.
  const resizeRef = useRef<{ id: string; startSize: number; startDist: number } | null>(null);
  const pointerDist = (e: React.PointerEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !selectionBox) return 0;
    return Math.hypot(e.clientX - rect.left - selectionBox.cx, e.clientY - rect.top - selectionBox.cy);
  };
  const handleResizeDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!selectedText) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    resizeRef.current = { id: selectedText.id, startSize: selectedText.size, startDist: Math.max(1, pointerDist(e)) };
  };
  const handleResizeMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const start = resizeRef.current;
    if (!start) return;
    const size = clamp(start.startSize * (pointerDist(e) / start.startDist), TEXT_LIMITS.size.min, TEXT_LIMITS.size.max);
    onTextUpdate?.(start.id, { size: Math.round(size * 100) / 100 });
  };
  const handleResizeUp = () => {
    resizeRef.current = null;
  };

  // Kader rond het logo + grepen: hoek = vergroten/verkleinen, bolletje bovenaan = draaien.
  const logoBox = (() => {
    if (!logoActive || !logoImage || !config.logo.dataUrl || canvasSize.width === 0) return null;
    const box = getCurrentLogoBox(toPrintArea(getLayout()));
    return box ? { cx: box.cx, cy: box.cy, width: box.width, height: box.height, rotation: config.logo.rotation } : null;
  })();
  const logoGestureRef = useRef<
    | { kind: "scale"; startScale: number; startDist: number }
    | { kind: "rotate"; startRotation: number; startAngle: number }
    | null
  >(null);
  const logoPointer = (e: React.PointerEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !logoBox) return { dist: 0, angle: 0 };
    const dx = e.clientX - rect.left - logoBox.cx;
    const dy = e.clientY - rect.top - logoBox.cy;
    return { dist: Math.hypot(dx, dy), angle: (Math.atan2(dy, dx) * 180) / Math.PI };
  };
  const handleLogoGestureDown = (kind: "scale" | "rotate") => (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = logoPointer(e);
    logoGestureRef.current =
      kind === "scale"
        ? { kind, startScale: config.logo.scale, startDist: Math.max(1, p.dist) }
        : { kind, startRotation: config.logo.rotation, startAngle: p.angle };
  };
  const handleLogoGestureMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const g = logoGestureRef.current;
    if (!g) return;
    const p = logoPointer(e);
    if (g.kind === "scale") {
      const scale = clamp(g.startScale * (p.dist / g.startDist), LOGO_SCALE.min, LOGO_SCALE.max);
      onLogoUpdate({ scale: Math.round(scale * 100) / 100 });
    } else {
      let rotation = (((g.startRotation + p.angle - g.startAngle) % 360) + 360) % 360;
      // Kleeft aan 0°, 90°, 180° en 270°.
      const nearest = Math.round(rotation / 90) * 90;
      if (Math.abs(rotation - nearest) < 5) rotation = nearest % 360;
      onLogoUpdate({ rotation: Math.round(rotation) });
    }
  };
  const handleLogoGestureUp = () => {
    logoGestureRef.current = null;
  };

  // Veilige zone zichtbaar maken zolang de klant iets versleept.
  const safeZone = useMemo(() => {
    if (!isDragging) return null;
    const area = toPrintArea(
      getCanvasLayout({
        canvasWidth: canvasSize.width,
        canvasHeight: canvasSize.height,
        displayWidth,
        borderThickness,
        isFramePlacement,
      })
    );
    return {
      left: area.innerX + area.inset,
      top: area.innerY + area.inset,
      width: area.innerW - area.inset * 2,
      height: area.innerH - area.inset * 2,
      // Volledig bedrukbaar vlak, voor de middellijnen.
      area: { left: area.innerX, top: area.innerY, width: area.innerW, height: area.innerH },
    };
  }, [isDragging, canvasSize, displayWidth, borderThickness, isFramePlacement, toPrintArea]);

  return (
    <div ref={containerRef} className="space-y-4">
      <div
        className={cn("flex items-center justify-center", showDimensions && "pl-9 pt-8")}
        style={stageHeight ? { minHeight: stageHeight + (showDimensions ? 32 : 0) } : undefined}
      >
        <div className="relative">
          {showDimensions && (
            <>
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-7 flex items-center text-muted-foreground">
                <span className="h-3 border-l border-current" />
                <span className="h-px flex-1 bg-current opacity-60" />
                <span className="mx-2 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">{displayWidth} cm</span>
                <span className="h-px flex-1 bg-current opacity-60" />
                <span className="h-3 border-l border-current" />
              </div>
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-8 flex flex-col items-center text-muted-foreground">
                <span className="w-3 border-t border-current" />
                <span className="w-px flex-1 bg-current opacity-60" />
                <span className="my-2 rounded-full bg-muted px-0.5 py-2 text-xs font-semibold text-foreground [writing-mode:vertical-rl] rotate-180">{displayHeight} cm</span>
                <span className="w-px flex-1 bg-current opacity-60" />
                <span className="w-3 border-t border-current" />
              </div>
            </>
          )}
        <canvas
  id="carpetz-mat-preview-canvas"
  ref={canvasRef}
  data-mat-canvas="true"
  className={cn(
    "cursor-crosshair",
    isDragging && "cursor-grabbing",
    // Met logo of tekst: vinger-slepen verplaatst het element i.p.v. de pagina te scrollen.
    config.logo.dataUrl || texts.length > 0 ? "touch-none" : "touch-pan-y"
  )}
  onPointerDown={handleMouseDown}
  onPointerMove={handleMouseMove}
  onPointerUp={handleMouseUp}
  onPointerCancel={handleMouseUp}
  onDoubleClick={handleDoubleClick}
/>
          {safeZone && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute border border-dashed border-white/60"
              style={{ left: safeZone.left, top: safeZone.top, width: safeZone.width, height: safeZone.height }}
            />
          )}
          {safeZone && guides.v && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute w-0.5 -translate-x-1/2 bg-[#E6007E]"
              style={{ left: safeZone.area.left + safeZone.area.width / 2, top: safeZone.area.top, height: safeZone.area.height }}
            />
          )}
          {safeZone && guides.h && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-0.5 -translate-y-1/2 bg-[#E6007E]"
              style={{ top: safeZone.area.top + safeZone.area.height / 2, left: safeZone.area.left, width: safeZone.area.width }}
            />
          )}
          {logoBox && !isDragging && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-sm border-2 border-dashed border-[#C69C4D]"
              style={{
                left: logoBox.cx - logoBox.width / 2 - 4,
                top: logoBox.cy - logoBox.height / 2 - 4,
                width: logoBox.width + 8,
                height: logoBox.height + 8,
                transform: `rotate(${logoBox.rotation}deg)`,
              }}
            >
              {/* Draaigreep boven het logo */}
              <span className="absolute -top-7 left-1/2 h-5 w-px -translate-x-1/2 bg-[#C69C4D]" />
              <span
                onPointerDown={handleLogoGestureDown("rotate")}
                onPointerMove={handleLogoGestureMove}
                onPointerUp={handleLogoGestureUp}
                onPointerCancel={handleLogoGestureUp}
                className="pointer-events-auto absolute -top-10 left-1/2 flex size-6 -translate-x-1/2 cursor-grab touch-none items-center justify-center rounded-full border-2 border-white bg-[#C69C4D] text-white shadow after:absolute after:-inset-3 after:content-[''] active:cursor-grabbing pointer-coarse:size-8"
              >
                <RotateCw className="size-3.5" />
              </span>
              {/* Hoekgrepen: slepen = logo groter of kleiner */}
              {(["-top-2 -left-2 cursor-nwse-resize", "-top-2 -right-2 cursor-nesw-resize", "-bottom-2 -left-2 cursor-nesw-resize", "-bottom-2 -right-2 cursor-nwse-resize"] as const).map((pos) => (
                <span
                  key={pos}
                  onPointerDown={handleLogoGestureDown("scale")}
                  onPointerMove={handleLogoGestureMove}
                  onPointerUp={handleLogoGestureUp}
                  onPointerCancel={handleLogoGestureUp}
                  className={cn(
                    "pointer-events-auto absolute size-3.5 touch-none rounded-full border-2 border-white bg-[#C69C4D] shadow after:absolute after:-inset-3 after:content-[''] pointer-coarse:size-5 pointer-coarse:after:-inset-4",
                    pos
                  )}
                />
              ))}
            </div>
          )}
          {selectionBox && !logoBox && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-sm border-2 border-dashed border-[#C69C4D]"
              style={{
                left: selectionBox.cx - selectionBox.width / 2 - 4,
                top: selectionBox.cy - selectionBox.height / 2 - 4,
                width: selectionBox.width + 8,
                height: selectionBox.height + 8,
                transform: `rotate(${selectionBox.rotation}deg)`,
              }}
            >
              {/* Hoekgreep: slepen = lettergrootte aanpassen (grote onzichtbare raakzone voor touch) */}
              {onTextUpdate && (
                <span
                  aria-hidden="true"
                  onPointerDown={handleResizeDown}
                  onPointerMove={handleResizeMove}
                  onPointerUp={handleResizeUp}
                  onPointerCancel={handleResizeUp}
                  className="pointer-events-auto absolute -bottom-2 -right-2 size-3.5 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-[#C69C4D] shadow after:absolute after:-inset-3 after:content-[''] pointer-coarse:size-5 pointer-coarse:after:-inset-4"
                />
              )}
            </div>
          )}
          {/* Tekst bewerken op de mat (na dubbelklik). Enter + Ctrl/⌘ of Esc of ernaast klikken = klaar. */}
          {editingText && selectionBox && onTextUpdate && (
            <textarea
              autoFocus
              aria-label={tText("textLabel")}
              rows={Math.min(TEXT_LIMITS.maxLines, Math.max(1, editingText.content.split("\n").length))}
              maxLength={TEXT_LIMITS.maxLength}
              value={editingText.content}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => {
                const content = e.target.value.split("\n").slice(0, TEXT_LIMITS.maxLines).join("\n");
                onTextUpdate(editingText.id, { content });
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) {
                  e.preventDefault();
                  setEditingTextId(null);
                }
              }}
              onBlur={() => setEditingTextId(null)}
              className="absolute z-10 resize-none rounded-md border-2 border-[#C69C4D] bg-white/95 px-2 py-1 text-center leading-tight text-[#1a1a1a] shadow-lg outline-none"
              style={{
                left: selectionBox.cx - Math.max(selectionBox.width + 16, 180) / 2,
                top: selectionBox.cy - Math.max(selectionBox.height + 12, 44) / 2,
                width: Math.max(selectionBox.width + 16, 180),
                minHeight: Math.max(selectionBox.height + 12, 44),
                fontFamily: getMatFont(editingText.fontId).family,
                fontWeight: editingText.bold ? 700 : 400,
                fontSize: Math.max(16, Math.min(32, selectionBox.height / Math.max(1, editingText.content.split("\n").length) * 0.6)),
              }}
            />
          )}
        </div>
      </div>

      {showLogoControls && config.logo.dataUrl && <LogoControls config={config} onLogoUpdate={onLogoUpdate} />}
    </div>
  );
}

/** Centreren, verwijderen, schaal en rotatie van het logo. */
export function LogoControls({
  config,
  onLogoUpdate,
}: {
  config: MatConfig;
  onLogoUpdate: (updates: Partial<MatConfig["logo"]>) => void;
}) {
  const t = useTranslations("MatCanvas");

  const handleCenterLogo = () => {
    onLogoUpdate({ position: { x: 0.5, y: 0.5 } });
  };

  const handleDeleteLogo = () => {
    onLogoUpdate({
      file: null,
      dataUrl: null,
      position: { x: 0.5, y: 0.5 },
      scale: 1,
      rotation: 0,
    });
  };

  if (!config.logo.dataUrl) return null;

  return (
    <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Button size="sm" variant="outline" onClick={handleCenterLogo}>
          <Crosshair className="w-4 h-4 mr-1" />
          {t("center")}
        </Button>

        <Button size="sm" variant="destructive" onClick={handleDeleteLogo}>
          <Trash2 className="w-4 h-4 mr-1" />
          {t("delete")}
        </Button>
      </div>

      <p className="text-xs text-muted-foreground flex items-center gap-1">
        <Move className="w-3 h-3" />
        {t("dragHint")}
      </p>
      <p className="text-xs text-muted-foreground">{t("handleHint")}</p>
    </div>
  );
}
