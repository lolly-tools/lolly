// SPDX-License-Identifier: MPL-2.0
/**
 * Backdrop luminance sampler and hysteresis state for `.mobile-brand-logo`.
 *
 * Samples five points across the floating topbar logo's bounding box, composites
 * visible image pixels, canvas pixels, CSS backgrounds and gradient stops beneath
 * the topbar chrome, and computes WCAG relative sRGB luminance in [0, 1].
 */

export type SurfaceLook = 'light' | 'dark';

export interface Rgba {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface OklabChroma {
  readonly L: number;
  readonly a: number;
  readonly b: number;
  readonly C: number;
  readonly hDeg: number;
}

export interface BackdropSampleProfile {
  readonly luminance: number;
  readonly samples: readonly Rgb[];
}

/** Switch from light-surface mark (dark ink) to dark-surface mark below this luminance. */
export const HYSTERESIS_DARK_BELOW = 0.42;
/** Switch from dark-surface mark (light ink) to light-surface mark above this luminance. */
export const HYSTERESIS_LIGHT_ABOVE = 0.58;
/** Five horizontal sample positions across the logo box, sampled along its vertical midline. */
export const SAMPLE_X_FRACTIONS = [0.15, 0.35, 0.5, 0.65, 0.85] as const;

const THUMB_SIZE = 16;
const COLOR_CACHE_LIMIT = 256;
const OPAQUE_CUTOFF_REMAINING = 0.05;

const LIGHT_PAGE_FALLBACK: Rgb = { r: 248, g: 249, b: 250 };
const DARK_PAGE_FALLBACK: Rgb = { r: 16, g: 18, b: 24 };

const colorCache = new Map<string, Rgba | null>();
const imgThumbCache = new WeakMap<HTMLImageElement, { src: string; data: Uint8ClampedArray } | 'tainted'>();
const imgChromaticCache = new WeakMap<HTMLImageElement, { src: string; colors: readonly Rgb[] }>();
const thumbCanvasCache = new WeakMap<Document, HTMLCanvasElement | null>();
const pixelCanvasCache = new WeakMap<Document, HTMLCanvasElement | null>();

function clampByte(n: number): number {
  return Math.min(255, Math.max(0, Math.round(n)));
}

function clampUnit(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/** WCAG 2.x relative sRGB luminance in [0, 1] for 0-255 channels. */
export function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (c255: number): number => {
    const s = clampUnit(c255 / 255);
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.x contrast ratio in [1, 21] between two relative luminance values. */
export function wcagContrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Convert 0-255 sRGB channels into perceptual OKLab + polar chroma/hue. */
export function rgbToOklab(r: number, g: number, b: number): OklabChroma {
  const lin = (c255: number): number => {
    const s = clampUnit(c255 / 255);
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const rLin = lin(r);
  const gLin = lin(g);
  const bLin = lin(b);
  const l = Math.cbrt(0.4122214708 * rLin + 0.5363325363 * gLin + 0.0514459929 * bLin);
  const m = Math.cbrt(0.2119034982 * rLin + 0.6806995451 * gLin + 0.1073969566 * bLin);
  const s = Math.cbrt(0.0883024619 * rLin + 0.2817188376 * gLin + 0.6299787005 * bLin);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bLab = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(a, bLab);
  const hDeg = ((Math.atan2(bLab, a) * 180) / Math.PI + 360) % 360;
  return { L, a, b: bLab, C, hDeg };
}

function circularHueDelta(aDeg: number, bDeg: number): number {
  const raw = Math.abs(aDeg - bDeg) % 360;
  return raw > 180 ? 360 - raw : raw;
}

/**
 * True when a chromatic logo color and a chromatic backdrop share nearly the
 * same perceptual hue and lightness (and therefore lose figure-ground contrast).
 */
export function colorsClashInHueAndLightness(mark: Rgb, backdrop: Rgb, relaxed = false): boolean {
  const m = rgbToOklab(mark.r, mark.g, mark.b);
  const bg = rgbToOklab(backdrop.r, backdrop.g, backdrop.b);
  const minChroma = relaxed ? 0.032 : 0.04;
  if (m.C < minChroma || bg.C < minChroma) return false;
  if (circularHueDelta(m.hDeg, bg.hDeg) > (relaxed ? 40 : 32)) return false;
  if (Math.abs(m.L - bg.L) > (relaxed ? 0.19 : 0.15)) return false;
  const contrast = wcagContrastRatio(
    relativeLuminance(mark.r, mark.g, mark.b),
    relativeLuminance(backdrop.r, backdrop.g, backdrop.b),
  );
  return contrast < (relaxed ? 2.15 : 1.85);
}

export interface MonoLogoChoiceOptions {
  readonly currentMono: SurfaceLook | null;
  readonly samples: readonly Rgb[];
  readonly luminance: number;
  readonly markColors: readonly Rgb[];
  readonly hasLightMono: boolean;
  readonly hasDarkMono: boolean;
}

/**
 * Choose `'light'` (dark-ink mono mark), `'dark'` (light-ink mono mark), or
 * `null` (keep full-colour mark) based on chromatic hue/lightness clash beneath
 * the logo and the WCAG legibility of the approved mono variants.
 */
export function nextMonoLogoChoice(opts: MonoLogoChoiceOptions): SurfaceLook | null {
  const { currentMono, samples, luminance, markColors, hasLightMono, hasDarkMono } = opts;
  if ((!hasLightMono && !hasDarkMono) || samples.length === 0 || markColors.length === 0) {
    return null;
  }
  const relaxed = currentMono !== null;
  let clashingPoints = 0;
  for (const sample of samples) {
    if (markColors.some((mc) => colorsClashInHueAndLightness(mc, sample, relaxed))) {
      clashingPoints += 1;
    }
  }
  const minPoints = relaxed ? 1 : Math.min(2, samples.length);
  if (clashingPoints < minPoints) return null;

  const lightMonoContrast = wcagContrastRatio(luminance, 0);
  const darkMonoContrast = wcagContrastRatio(luminance, 1);

  if (hasLightMono && hasDarkMono) {
    if (currentMono === 'dark') return luminance > 0.2 ? 'light' : 'dark';
    if (currentMono === 'light') return luminance < 0.16 ? 'dark' : 'light';
    return lightMonoContrast >= darkMonoContrast ? 'light' : 'dark';
  }
  if (hasLightMono) return lightMonoContrast >= 3 ? 'light' : null;
  return darkMonoContrast >= 3 ? 'dark' : null;
}

/** Advance the surface polarity with [0.42, 0.58] hysteresis to prevent mid-tone flicker. */
export function nextSurfaceLook(current: SurfaceLook, luminance: number): SurfaceLook {
  if (current === 'light' && luminance < HYSTERESIS_DARK_BELOW) return 'dark';
  if (current === 'dark' && luminance > HYSTERESIS_LIGHT_ABOVE) return 'light';
  return current;
}

function parseAlphaToken(raw: string | undefined): number {
  if (!raw) return 1;
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) return clampUnit(Number.parseFloat(trimmed) / 100);
  return clampUnit(Number.parseFloat(trimmed));
}

function parseChannel255(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) return clampByte((Number.parseFloat(trimmed) / 100) * 255);
  return clampByte(Number.parseFloat(trimmed));
}

function parseHueDegrees(raw: string): number {
  const trimmed = raw.trim().toLowerCase();
  const num = Number.parseFloat(trimmed);
  if (Number.isNaN(num)) return 0;
  if (trimmed.endsWith('turn')) return num * 360;
  if (trimmed.endsWith('rad')) return (num * 180) / Math.PI;
  if (trimmed.endsWith('grad')) return num * 0.9;
  return num;
}

function parseHexColor(hex: string): Rgba | null {
  const h = hex.slice(1);
  if (h.length === 3 || h.length === 4) {
    const r = Number.parseInt(h[0]! + h[0]!, 16);
    const g = Number.parseInt(h[1]! + h[1]!, 16);
    const b = Number.parseInt(h[2]! + h[2]!, 16);
    const a = h.length === 4 ? Number.parseInt(h[3]! + h[3]!, 16) / 255 : 1;
    if ([r, g, b, a].some(Number.isNaN)) return null;
    return { r, g, b, a };
  }
  if (h.length === 6 || h.length === 8) {
    const r = Number.parseInt(h.slice(0, 2), 16);
    const g = Number.parseInt(h.slice(2, 4), 16);
    const b = Number.parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1;
    if ([r, g, b, a].some(Number.isNaN)) return null;
    return { r, g, b, a };
  }
  return null;
}

function splitFuncArgs(inside: string): { coords: string[]; alpha?: string } {
  const slashIdx = inside.indexOf('/');
  if (slashIdx >= 0) {
    const left = inside.slice(0, slashIdx).trim();
    const right = inside.slice(slashIdx + 1).trim();
    return { coords: left.split(/[\s,]+/).filter(Boolean), alpha: right };
  }
  const parts = inside.includes(',')
    ? inside.split(',').map((s) => s.trim()).filter(Boolean)
    : inside.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 4) return { coords: parts.slice(0, 3), alpha: parts[3] };
  return { coords: parts };
}

function linearToSrgbByte(c: number): number {
  const clamped = clampUnit(c);
  const encoded = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return clampByte(encoded * 255);
}

function oklabToRgba(L: number, aLab: number, bLab: number, alpha: number): Rgba {
  const l_ = L + 0.3963377774 * aLab + 0.2158037573 * bLab;
  const m_ = L - 0.1055613458 * aLab - 0.0638541728 * bLab;
  const s_ = L - 0.0894841775 * aLab - 1.291485548 * bLab;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const rLin = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return {
    r: linearToSrgbByte(rLin),
    g: linearToSrgbByte(gLin),
    b: linearToSrgbByte(bLin),
    a: alpha,
  };
}

function hslToRgba(hDeg: number, sPct: number, lPct: number, alpha: number): Rgba {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = clampUnit(sPct / 100);
  const l = clampUnit(lPct / 100);
  if (s === 0) {
    const v = clampByte(l * 255);
    return { r: v, g: v, b: v, a: alpha };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: clampByte(hue2rgb(h + 1 / 3) * 255),
    g: clampByte(hue2rgb(h) * 255),
    b: clampByte(hue2rgb(h - 1 / 3) * 255),
    a: alpha,
  };
}

function hasRealCanvas2d(doc: Document, canvas: HTMLCanvasElement): boolean {
  const ua = doc.defaultView?.navigator?.userAgent ?? '';
  if (ua.includes('jsdom') && !Object.hasOwn(canvas, 'getContext')) return false;
  try {
    return Boolean(canvas.getContext('2d', { willReadFrequently: true }));
  } catch {
    return false;
  }
}

function getPixelCanvas(doc: Document): HTMLCanvasElement | null {
  if (pixelCanvasCache.has(doc)) return pixelCanvasCache.get(doc) ?? null;
  const canvas = doc.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const stored = hasRealCanvas2d(doc, canvas) ? canvas : null;
  pixelCanvasCache.set(doc, stored);
  return stored;
}

function getThumbCanvas(doc: Document): HTMLCanvasElement | null {
  if (thumbCanvasCache.has(doc)) return thumbCanvasCache.get(doc) ?? null;
  const canvas = doc.createElement('canvas');
  canvas.width = THUMB_SIZE;
  canvas.height = THUMB_SIZE;
  const stored = hasRealCanvas2d(doc, canvas) ? canvas : null;
  thumbCanvasCache.set(doc, stored);
  return stored;
}

const NAMED_COLORS: Readonly<Record<string, Rgba>> = {
  black: { r: 0, g: 0, b: 0, a: 1 },
  white: { r: 255, g: 255, b: 255, a: 1 },
};

/** Parse a CSS color value (`#hex`, `rgb/a`, `hsl/a`, `oklch`, `oklab`, `color(...)`, named) into RGBA. */
export function parseCssColor(raw: string, doc?: Document): Rgba | null {
  const s = raw.trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'none' || s === 'initial' || s === 'inherit') return null;
  const hit = colorCache.get(s);
  if (hit !== undefined) return hit;

  let parsed: Rgba | null = null;
  let handled = false;
  if (s in NAMED_COLORS) {
    parsed = NAMED_COLORS[s] ?? null;
    handled = true;
  } else if (s.startsWith('#')) {
    parsed = parseHexColor(s);
    handled = true;
  } else if (s.startsWith('rgb(') || s.startsWith('rgba(')) {
    const open = s.indexOf('(');
    const close = s.lastIndexOf(')');
    if (close > open) {
      const { coords, alpha } = splitFuncArgs(s.slice(open + 1, close));
      if (coords.length >= 3 && !coords[0]!.includes('from')) {
        const a = parseAlphaToken(alpha);
        parsed = a <= 0 ? null : {
          r: parseChannel255(coords[0]!),
          g: parseChannel255(coords[1]!),
          b: parseChannel255(coords[2]!),
          a,
        };
        handled = true;
      }
    }
  } else if (s.startsWith('hsl(') || s.startsWith('hsla(')) {
    const open = s.indexOf('(');
    const close = s.lastIndexOf(')');
    if (close > open) {
      const { coords, alpha } = splitFuncArgs(s.slice(open + 1, close));
      if (coords.length >= 3 && !coords[0]!.includes('from')) {
        const a = parseAlphaToken(alpha);
        parsed = a <= 0 ? null : hslToRgba(
          parseHueDegrees(coords[0]!),
          Number.parseFloat(coords[1]!),
          Number.parseFloat(coords[2]!),
          a,
        );
        handled = true;
      }
    }
  } else if (s.startsWith('oklch(') || s.startsWith('oklab(')) {
    const isLch = s.startsWith('oklch(');
    const open = s.indexOf('(');
    const close = s.lastIndexOf(')');
    if (close > open) {
      const { coords, alpha } = splitFuncArgs(s.slice(open + 1, close));
      if (coords.length >= 3 && !coords[0]!.includes('from')) {
        const a = parseAlphaToken(alpha);
        if (a > 0) {
          const lRaw = coords[0]!;
          const L = lRaw.endsWith('%') ? Number.parseFloat(lRaw) / 100 : Number.parseFloat(lRaw);
          if (isLch) {
            const cRaw = coords[1]!;
            const C = cRaw.endsWith('%') ? (Number.parseFloat(cRaw) / 100) * 0.4 : Number.parseFloat(cRaw);
            const hRad = (parseHueDegrees(coords[2]!) * Math.PI) / 180;
            parsed = oklabToRgba(L, C * Math.cos(hRad), C * Math.sin(hRad), a);
          } else {
            const aRaw = coords[1]!;
            const bRaw = coords[2]!;
            const aLab = aRaw.endsWith('%') ? (Number.parseFloat(aRaw) / 100) * 0.4 : Number.parseFloat(aRaw);
            const bLab = bRaw.endsWith('%') ? (Number.parseFloat(bRaw) / 100) * 0.4 : Number.parseFloat(bRaw);
            parsed = oklabToRgba(L, aLab, bLab, a);
          }
        }
        handled = true;
      }
    }
  } else if (s.startsWith('color(')) {
    const open = s.indexOf('(');
    const close = s.lastIndexOf(')');
    if (close > open) {
      const body = s.slice(open + 1, close).trim();
      const spaceEnd = body.search(/\s/);
      const space = body.slice(0, spaceEnd);
      const { coords, alpha } = splitFuncArgs(body.slice(spaceEnd + 1));
      if (coords.length === 3 && (space === 'srgb' || space === 'display-p3') && !coords[0]!.includes('from')) {
        const a = parseAlphaToken(alpha);
        const chan = (tok: string): number => (
          tok.endsWith('%') ? clampByte((Number.parseFloat(tok) / 100) * 255) : clampByte(Number.parseFloat(tok) * 255)
        );
        parsed = a <= 0 ? null : { r: chan(coords[0]!), g: chan(coords[1]!), b: chan(coords[2]!), a };
        handled = true;
      }
    }
  }

  if (!handled && doc && !s.startsWith('var(') && !s.startsWith('url(')) {
    const canvas = getPixelCanvas(doc);
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      try {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#00000000';
        ctx.fillStyle = s;
        ctx.fillRect(0, 0, 1, 1);
        const px = ctx.getImageData(0, 0, 1, 1).data;
        const a = (px[3] ?? 0) / 255;
        if (a > 0) parsed = { r: px[0] ?? 0, g: px[1] ?? 0, b: px[2] ?? 0, a };
        handled = true;
      } catch {
        parsed = null;
      }
    }
  }

  if (parsed !== null || handled) {
    if (colorCache.size >= COLOR_CACHE_LIMIT) colorCache.clear();
    colorCache.set(s, parsed);
  }
  return parsed;
}

const GRADIENT_COLOR_TOKEN = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|color)\([^()]+\)/gi;

/** Average visible color stops from a CSS gradient `background-image`, or null when none parse. */
export function parseGradientColor(bgImage: string, doc?: Document): Rgba | null {
  if (!bgImage || bgImage === 'none' || !bgImage.includes('gradient(')) return null;
  const matches = bgImage.match(GRADIENT_COLOR_TOKEN);
  if (!matches || matches.length === 0) return null;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let aSum = 0;
  let count = 0;
  for (const token of matches) {
    const c = parseCssColor(token, doc);
    if (!c) {
      count += 1;
      continue;
    }
    rSum += c.r * c.a;
    gSum += c.g * c.a;
    bSum += c.b * c.a;
    aSum += c.a;
    count += 1;
  }
  if (count === 0 || aSum <= 0) return null;
  return {
    r: clampByte(rSum / aSum),
    g: clampByte(gSum / aSum),
    b: clampByte(bSum / aSum),
    a: clampUnit(aSum / count),
  };
}

/** Top-down Porter-Duff `source-over` compositing of layers over an opaque page base. */
export function compositeLayers(layers: readonly Rgba[], base: Rgb): Rgb {
  let accR = 0;
  let accG = 0;
  let accB = 0;
  let rem = 1;
  for (const layer of layers) {
    const a = clampUnit(layer.a);
    if (a <= 0) continue;
    const weight = rem * a;
    accR += layer.r * weight;
    accG += layer.g * weight;
    accB += layer.b * weight;
    rem *= 1 - a;
    if (rem <= OPAQUE_CUTOFF_REMAINING) break;
  }
  return {
    r: clampByte(accR + base.r * rem),
    g: clampByte(accG + base.g * rem),
    b: clampByte(accB + base.b * rem),
  };
}

function isImageEl(el: Element): el is HTMLImageElement {
  return el.tagName === 'IMG';
}

function isCanvasEl(el: Element): el is HTMLCanvasElement {
  return el.tagName === 'CANVAS';
}

function mapObjectFitCoords(
  x: number,
  y: number,
  rect: DOMRectReadOnly,
  naturalW: number,
  naturalH: number,
  objectFit: string,
): { u: number; v: number } | null {
  if (rect.width <= 0 || rect.height <= 0 || naturalW <= 0 || naturalH <= 0) return null;
  const relX = x - rect.left;
  const relY = y - rect.top;
  if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return null;

  if (objectFit === 'cover' || objectFit === 'contain') {
    const scale = objectFit === 'cover'
      ? Math.max(rect.width / naturalW, rect.height / naturalH)
      : Math.min(rect.width / naturalW, rect.height / naturalH);
    const drawnW = naturalW * scale;
    const drawnH = naturalH * scale;
    const offsetX = (rect.width - drawnW) * 0.5;
    const offsetY = (rect.height - drawnH) * 0.5;
    const u = (relX - offsetX) / drawnW;
    const v = (relY - offsetY) / drawnH;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return { u, v };
  }
  return { u: relX / rect.width, v: relY / rect.height };
}

function resolveImageIntrinsicSize(
  img: HTMLImageElement,
  rect?: Pick<DOMRectReadOnly, 'width' | 'height'>,
): { w: number; h: number } | null {
  if (!img.complete) return null;
  const src = img.currentSrc || img.src || '';
  if (!src) return null;
  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    return { w: img.naturalWidth, h: img.naturalHeight };
  }
  // Firefox reports naturalWidth/naturalHeight === 0 on viewBox-only SVG <img> elements.
  const box = rect ?? img.getBoundingClientRect();
  if (box.width > 0 && box.height > 0) {
    return { w: box.width, h: box.height };
  }
  return null;
}

/** Sample a loaded `<img>` at viewport coordinates `(x, y)` via a cached 16x16 offscreen thumbnail. */
export function sampleImageElementAtPoint(
  img: HTMLImageElement,
  x: number,
  y: number,
  objectFit = 'fill',
  knownRect?: DOMRectReadOnly,
): Rgba | null {
  const rect = knownRect ?? img.getBoundingClientRect();
  const intrinsic = resolveImageIntrinsicSize(img, rect);
  if (!intrinsic) return null;
  const uv = mapObjectFitCoords(x, y, rect, intrinsic.w, intrinsic.h, objectFit);
  if (!uv) return null;

  const srcKey = img.currentSrc || img.src || '';
  let cached = imgThumbCache.get(img);
  if (!cached || (cached !== 'tainted' && cached.src !== srcKey)) {
    const canvas = getThumbCanvas(img.ownerDocument);
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    try {
      ctx.clearRect(0, 0, THUMB_SIZE, THUMB_SIZE);
      ctx.drawImage(img, 0, 0, THUMB_SIZE, THUMB_SIZE);
      const data = new Uint8ClampedArray(ctx.getImageData(0, 0, THUMB_SIZE, THUMB_SIZE).data);
      cached = { src: srcKey, data };
    } catch {
      cached = 'tainted';
    }
    imgThumbCache.set(img, cached);
  }
  if (cached === 'tainted') return null;

  const px = Math.min(THUMB_SIZE - 1, Math.max(0, Math.floor(uv.u * THUMB_SIZE)));
  const py = Math.min(THUMB_SIZE - 1, Math.max(0, Math.floor(uv.v * THUMB_SIZE)));
  const offset = (py * THUMB_SIZE + px) * 4;
  const a = (cached.data[offset + 3] ?? 0) / 255;
  if (a <= 0) return null;
  return {
    r: cached.data[offset] ?? 0,
    g: cached.data[offset + 1] ?? 0,
    b: cached.data[offset + 2] ?? 0,
    a,
  };
}

/**
 * Extract prominent chromatic colors from a decoded logo `<img>` via a cached
 * 16x16 offscreen thumbnail. Returns `null` when decoding or 2D canvas readback
 * is unavailable so callers can fall back to design-system brand color tokens.
 */
export function extractImageChromaticColors(img: HTMLImageElement): readonly Rgb[] | null {
  const intrinsic = resolveImageIntrinsicSize(img);
  if (!intrinsic) return null;
  const hasNaturalDimensions = img.naturalWidth > 0 && img.naturalHeight > 0;
  const srcKey = img.currentSrc || img.src || '';
  const hit = imgChromaticCache.get(img);
  if (hit && hit.src === srcKey) return hit.colors;

  let cached = imgThumbCache.get(img);
  if (!cached || (cached !== 'tainted' && cached.src !== srcKey)) {
    const canvas = getThumbCanvas(img.ownerDocument);
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    try {
      ctx.clearRect(0, 0, THUMB_SIZE, THUMB_SIZE);
      ctx.drawImage(img, 0, 0, THUMB_SIZE, THUMB_SIZE);
      const data = new Uint8ClampedArray(ctx.getImageData(0, 0, THUMB_SIZE, THUMB_SIZE).data);
      cached = { src: srcKey, data };
    } catch {
      cached = 'tainted';
    }
    imgThumbCache.set(img, cached);
  }
  if (cached === 'tainted') return null;

  const buckets = new Map<number, { count: number; rSum: number; gSum: number; bSum: number }>();
  let visiblePixels = 0;
  for (let i = 0; i < cached.data.length; i += 4) {
    const a = (cached.data[i + 3] ?? 0) / 255;
    if (a < 0.35) continue;
    visiblePixels += 1;
    const r = cached.data[i] ?? 0;
    const g = cached.data[i + 1] ?? 0;
    const b = cached.data[i + 2] ?? 0;
    const lab = rgbToOklab(r, g, b);
    if (lab.C < 0.04) continue;
    // Bucket into 12 hue sectors x 4 lightness bands.
    const hueBin = Math.floor(lab.hDeg / 30) % 12;
    const lightBin = Math.min(3, Math.max(0, Math.floor(lab.L * 4)));
    const key = hueBin * 4 + lightBin;
    const prev = buckets.get(key);
    if (prev) {
      prev.count += 1;
      prev.rSum += r;
      prev.gSum += g;
      prev.bSum += b;
    } else {
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  }

  if (visiblePixels === 0 && !hasNaturalDimensions) return null;

  const minCount = Math.max(1, Math.floor(visiblePixels * 0.03));
  const colors: Rgb[] = [...buckets.values()]
    .filter((b) => b.count >= minCount)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((b) => ({
      r: clampByte(b.rSum / b.count),
      g: clampByte(b.gSum / b.count),
      b: clampByte(b.bSum / b.count),
    }));

  imgChromaticCache.set(img, { src: srcKey, colors });
  return colors;
}

function sampleCanvasElementAtPoint(
  canvasEl: HTMLCanvasElement,
  x: number,
  y: number,
  objectFit = 'fill',
  knownRect?: DOMRectReadOnly,
): Rgba | null {
  if (canvasEl.width <= 0 || canvasEl.height <= 0) return null;
  const rect = knownRect ?? canvasEl.getBoundingClientRect();
  const uv = mapObjectFitCoords(x, y, rect, canvasEl.width, canvasEl.height, objectFit);
  if (!uv) return null;

  const scratch = getPixelCanvas(canvasEl.ownerDocument);
  const ctx = scratch?.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const sx = Math.min(canvasEl.width - 1, Math.max(0, Math.floor(uv.u * canvasEl.width)));
  const sy = Math.min(canvasEl.height - 1, Math.max(0, Math.floor(uv.v * canvasEl.height)));
  try {
    ctx.clearRect(0, 0, 1, 1);
    ctx.drawImage(canvasEl, sx, sy, 1, 1, 0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    const a = (data[3] ?? 0) / 255;
    if (a <= 0) return null;
    return { r: data[0] ?? 0, g: data[1] ?? 0, b: data[2] ?? 0, a };
  } catch {
    return null;
  }
}

function resolvePageFallbackRgb(doc: Document, baseLook: SurfaceLook): Rgb {
  const win = doc.defaultView;
  const defaultBase = baseLook === 'dark' ? DARK_PAGE_FALLBACK : LIGHT_PAGE_FALLBACK;
  if (!win) return defaultBase;
  const layers: Rgba[] = [];
  for (const root of [doc.body, doc.documentElement]) {
    if (!root) continue;
    const bg = parseCssColor(win.getComputedStyle(root).backgroundColor, doc);
    if (bg) layers.push(bg);
  }
  return layers.length > 0 ? compositeLayers(layers, defaultBase) : defaultBase;
}

function isInlineHiddenAncestry(node: Element, stopAt: Element): boolean {
  let cur: Element | null = node;
  while (cur && cur !== stopAt) {
    if (cur.hasAttribute('hidden')) return true;
    const inlineStyle = (cur as HTMLElement).style;
    if (inlineStyle && (inlineStyle.visibility === 'hidden' || inlineStyle.display === 'none')) return true;
    cur = cur.parentElement;
  }
  return false;
}

function sampleNestedPointerNoneMedia(
  container: Element,
  x: number,
  y: number,
  win: Window,
  seenMedia: Set<Element>,
  excludeRoot: Element | null,
): Rgba | null {
  if (container.tagName === 'BODY' || container.tagName === 'HTML') return null;
  const box = container.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0 || box.width > 960 || box.height > 960) return null;
  if (x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
  // The cards of a long carousel take no pointer events, so the strip marks the front one as the card to sample.
  const front = container.getAttribute('data-backdrop-front');
  const mediaList = container.querySelectorAll(front === null ? 'img, canvas' : '.is-cur img');
  // Multi-card grids and carousels hold dozens of sibling images; the card actually
  // under (x, y) was already visited deeper in elementsFromPoint.
  if (mediaList.length === 0 || mediaList.length > 12) return null;
  for (let i = mediaList.length - 1; i >= 0; i--) {
    const media = mediaList[i]!;
    // The page holds the excluded chrome too. A logo that samples its own artwork
    // reads its dark letters as a dark ground, swaps, reads light, and swaps back.
    if (excludeRoot?.contains(media)) continue;
    if (seenMedia.has(media)) continue;
    seenMedia.add(media);
    if (isImageEl(media) && !media.complete) continue;
    if (isCanvasEl(media) && (media.width <= 0 || media.height <= 0)) continue;
    if (isInlineHiddenAncestry(media, container)) continue;
    const mediaRect = media.getBoundingClientRect();
    if (isImageEl(media) && !resolveImageIntrinsicSize(media, mediaRect)) continue;
    if (
      mediaRect.width <= 0 ||
      mediaRect.height <= 0 ||
      x < mediaRect.left ||
      x > mediaRect.right ||
      y < mediaRect.top ||
      y > mediaRect.bottom
    ) {
      continue;
    }
    const style = win.getComputedStyle(media);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const opacity = Number.parseFloat(style.opacity || '1');
    if (opacity <= 0.05) continue;
    const sample = isImageEl(media)
      ? sampleImageElementAtPoint(media, x, y, style.objectFit || 'fill', mediaRect)
      : isCanvasEl(media)
        ? sampleCanvasElementAtPoint(media, x, y, style.objectFit || 'fill', mediaRect)
        : null;
    if (sample) {
      return { r: sample.r, g: sample.g, b: sample.b, a: sample.a * clampUnit(opacity) };
    }
  }
  return null;
}

/**
 * Sample horizontal points across `rect`, skipping `excludeRoot` (the topbar)
 * and hidden chrome overlays, and return both the mean relative luminance and
 * the composited RGB samples underneath, or null when sampling is unavailable.
 */
export function sampleBackdropProfile(
  doc: Document,
  rect: Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>,
  excludeRoot: Element | null,
  baseLook: SurfaceLook = 'light',
  fractions: readonly number[] = SAMPLE_X_FRACTIONS,
): BackdropSampleProfile | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  if (typeof doc.elementsFromPoint !== 'function') return null;
  const win = doc.defaultView;
  if (!win) return null;

  const baseRgb = resolvePageFallbackRgb(doc, baseLook);
  const y = rect.top + rect.height * 0.5;
  const maxViewportH = Math.max(win.innerHeight, win.visualViewport?.height ?? 0, doc.documentElement?.clientHeight ?? 0);
  const maxViewportW = Math.max(win.innerWidth, win.visualViewport?.width ?? 0, doc.documentElement?.clientWidth ?? 0);
  if (maxViewportH > 0 && (y < 0 || y > maxViewportH)) return null;

  let lumSum = 0;
  const samples: Rgb[] = [];

  for (const frac of fractions) {
    const x = rect.left + rect.width * frac;
    if (maxViewportW > 0 && (x < 0 || x > maxViewportW)) continue;
    const stack = doc.elementsFromPoint(x, y);
    const seenMedia = new Set<Element>(stack.filter((el) => el.tagName === 'IMG' || el.tagName === 'CANVAS'));
    const layers: Rgba[] = [];
    let rem = 1;

    for (const el of stack) {
      if (excludeRoot && (el === excludeRoot || excludeRoot.contains(el))) continue;
      const style = win.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const opacity = clampUnit(Number.parseFloat(style.opacity || '1'));
      if (opacity <= 0.01) continue;

      if (isImageEl(el)) {
        const px = sampleImageElementAtPoint(el, x, y, style.objectFit || 'fill');
        if (px) {
          const eff = { r: px.r, g: px.g, b: px.b, a: px.a * opacity };
          layers.push(eff);
          rem *= 1 - eff.a;
        }
      } else if (isCanvasEl(el)) {
        const px = sampleCanvasElementAtPoint(el, x, y, style.objectFit || 'fill');
        if (px) {
          const eff = { r: px.r, g: px.g, b: px.b, a: px.a * opacity };
          layers.push(eff);
          rem *= 1 - eff.a;
        }
      } else {
        const nestedMedia = sampleNestedPointerNoneMedia(el, x, y, win, seenMedia, excludeRoot);
        if (nestedMedia) {
          const eff = { r: nestedMedia.r, g: nestedMedia.g, b: nestedMedia.b, a: nestedMedia.a * opacity };
          layers.push(eff);
          rem *= 1 - eff.a;
        }
      }

      if (rem <= OPAQUE_CUTOFF_REMAINING) break;

      if (style.backgroundImage && style.backgroundImage !== 'none') {
        const bgImg = parseGradientColor(style.backgroundImage, doc);
        if (bgImg) {
          const eff = { r: bgImg.r, g: bgImg.g, b: bgImg.b, a: bgImg.a * opacity };
          layers.push(eff);
          rem *= 1 - eff.a;
          if (rem <= OPAQUE_CUTOFF_REMAINING) break;
        }
      }

      const bg = parseCssColor(style.backgroundColor, doc);
      if (bg) {
        const eff = { r: bg.r, g: bg.g, b: bg.b, a: bg.a * opacity };
        layers.push(eff);
        rem *= 1 - eff.a;
        if (rem <= OPAQUE_CUTOFF_REMAINING) break;
      }
    }

    const rgb = compositeLayers(layers, baseRgb);
    samples.push(rgb);
    lumSum += relativeLuminance(rgb.r, rgb.g, rgb.b);
  }

  return samples.length > 0 ? { luminance: lumSum / samples.length, samples } : null;
}

/**
 * Sample five horizontal points across `rect`, skipping `excludeRoot` (the topbar)
 * and hidden chrome overlays, and return the mean relative luminance in [0, 1],
 * or null when sampling is unavailable (zero rect or missing `elementsFromPoint`).
 */
export function sampleBackdropLuminance(
  doc: Document,
  rect: Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>,
  excludeRoot: Element | null,
  baseLook: SurfaceLook = 'light',
  fractions: readonly number[] = SAMPLE_X_FRACTIONS,
): number | null {
  return sampleBackdropProfile(doc, rect, excludeRoot, baseLook, fractions)?.luminance ?? null;
}
