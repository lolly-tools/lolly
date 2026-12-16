// SPDX-License-Identifier: MPL-2.0
/**
 * Wide-gamut Display-P3 and super-white HDR swatch fills.
 *
 * Every iPad and iPhone has a Display-P3 panel, and OLED / XDR models add
 * Extended Dynamic Range above SDR white (100% lightness, ~203 nits). CSS Color 4
 * paints Display-P3 colours inside `[0, 1]^3` natively when given the authored
 * `oklch(...)` or `color(display-p3 ...)` value instead of a baked sRGB hex,
 * while clamping anything past the `[0, 1]^3` SDR cube ceiling (such as Lolly
 * Demo's Daylight at `oklch(170.15% 0 0)`, ~1,000 nits, or luminous vivid
 * colours whose linear Display-P3 channel exceeds `1.0`).
 *
 * This module pairs both tiers cleanly:
 *   1. `widePaintCss` / `widePaintStyleVar` expose the canonical wide-gamut CSS
 *      colour (`--sw-wide`) whenever a swatch reaches beyond sRGB hex, so every
 *      iPad, iPhone and P3 Mac shows accurate Display-P3 lightness and chroma.
 *   2. `hdrSwatchDataUrl` / `hdrSwatchStyleVar` encode a tiny 2x2 16-bit
 *      Rec.2100-PQ cICP (`9/16/0/1`) PNG (`--sw-hdr`, ~120 bytes, memoised)
 *      whenever any linear Display-P3 or Rec.2020 channel rises above `1.0`
 *      without negative Rec.2020 excursions, so EDR / HDR displays paint the
 *      unclamped brightness with zero Blob lifecycle leaks.
 */
import {
  colorCss, convertColor, convertSpace, describeColor, encodeOklch, HDR_PQ_CICP, packPng, parseColor, pqEncodeFrame, pqToU16,
} from '@lolly/engine';
import type { ColorDescription, DeepFrame } from '@lolly/engine';
import { displayAnchor, displaySupportsHdr } from './display-gamut.ts';
import { hdrPngUrl } from './hdr-image.ts';
import type { HdrExposure } from './hdr-image.ts';

export interface LabSwatchInput {
  id?: string;
  name?: string;
  value?: string;
  css?: string;
  faces?: Record<string, string | number[]>;
}

export interface ResolvedLabBrandSwatch {
  pick: string;
  hex: string;
  real: string;
  name: string;
  oklch: { l: number; c: number; h: number } | null;
}

/** Linear headroom threshold above the `[0, 1]` SDR cube before a swatch needs HDR paint. */
const HDR_HEADROOM_EPSILON = 1e-3;
const SDR_WHITE_NITS = 203;
const CACHE_LIMIT = 256;

const urlCache = new Map<string, string | null>();
const wideCache = new Map<string, string | null>();

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

/**
 * Canonical CSS colour string when `color` is a valid colour outside sRGB (for
 * example a Display-P3 / Rec.2020 `oklch(...)` or `color(display-p3 ...)` value
 * or super-white HDR token), or `null` when an sRGB hex already holds it exactly.
 */
export function widePaintCss(color: string | null | undefined, srgbHex?: string | null): string | null {
  if (!color) return null;
  const trimmed = String(color).trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.toLowerCase() === 'transparent') return null;
  const cacheKey = `${trimmed}\n${srgbHex ?? ''}`;
  if (wideCache.has(cacheKey)) return wideCache.get(cacheKey)!;
  const css = colorCss(trimmed);
  let out: string | null = null;
  if (css && (!srgbHex || css.toLowerCase() !== srgbHex.toLowerCase())) {
    const desc = describeColor(css);
    if (desc && (!desc.inSrgb || desc.oklch.l > 1 + HDR_HEADROOM_EPSILON)) out = css;
  }
  if (wideCache.size >= CACHE_LIMIT) {
    const oldest = wideCache.keys().next().value;
    if (oldest !== undefined) wideCache.delete(oldest);
  }
  wideCache.set(cacheKey, out);
  return out;
}

/** Inline `--sw-wide:...` declaration suffix when `color` exceeds sRGB, else `''`. */
export function widePaintStyleVar(color: string | null | undefined, srgbHex?: string | null): string {
  const wide = widePaintCss(color, srgbHex);
  return wide ? `;--sw-wide:${wide}` : '';
}

/**
 * Unclamped linear Rec.2020 `[r, g, b]` for an opaque CSS colour when its linear
 * Display-P3 or Rec.2020 channels exceed the `[0, 1]` SDR cube ceiling without
 * negative Rec.2020 primaries, or `null` when native CSS (`#hex` + `--sw-wide`)
 * already reaches the full Display-P3 colour.
 */
export function hdrLinearRec2020(color: string | null | undefined): [number, number, number] | null {
  if (!color) return null;
  const trimmed = String(color).trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.toLowerCase() === 'transparent') return null;
  const parsed = parseColor(trimmed);
  if (!parsed || parsed.alpha < 1) return null;
  const [lr, lg, lb] = convertColor(parsed, 'srgb-linear').components;
  if (!Number.isFinite(lr) || !Number.isFinite(lg) || !Number.isFinite(lb)) return null;
  const src: DeepFrame = { width: 1, height: 1, data: Float32Array.of(lr, lg, lb, 1), space: 'srgb-linear' };
  const p3 = convertSpace(src, 'display-p3-linear');
  const rec = convertSpace(src, 'rec2020-linear');
  const rp3 = p3.data[0] ?? 0, gp3 = p3.data[1] ?? 0, bp3 = p3.data[2] ?? 0;
  const r2 = rec.data[0] ?? 0, g2 = rec.data[1] ?? 0, b2 = rec.data[2] ?? 0;
  const peak = Math.max(r2, g2, b2, rp3, gp3, bp3);
  if (peak <= 1 + HDR_HEADROOM_EPSILON) return null;
  // Imaginary colours with negative Rec.2020 primaries past a rounding hair stay on CSS gamut mapping.
  if (Math.min(r2, g2, b2) < -1e-2 && Math.max(r2, g2, b2) <= 1 + HDR_HEADROOM_EPSILON) return null;
  return [Math.max(0, r2), Math.max(0, g2), Math.max(0, b2)];
}

/** Approximate peak luminance in nits (relative to 203-nit BT.2408 SDR white), or `null` when not HDR. */
export function hdrSwatchNits(color: string | null | undefined, sdrWhiteNits = SDR_WHITE_NITS): number | null {
  const rgb = hdrLinearRec2020(color);
  if (!rgb) return null;
  const y = 0.2627 * rgb[0] + 0.6780 * rgb[1] + 0.0593 * rgb[2];
  const peak = Math.max(y, rgb[0], rgb[1], rgb[2]);
  return Math.round(peak * sdrWhiteNits);
}

/**
 * Bytes of a 2x2 16-bit Rec.2100-PQ cICP (`9/16/0/1`) PNG for a colour exceeding
 * the `[0, 1]` SDR cube, or `null` when standard CSS wide-gamut colour suffices.
 */
export function hdrSwatchPngBytes(
  color: string | null | undefined,
  opts: { sdrWhiteNits?: number } = {},
): Uint8Array | null {
  const rgb = hdrLinearRec2020(color);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  const data = new Float32Array([
    r, g, b, 1, r, g, b, 1,
    r, g, b, 1, r, g, b, 1,
  ]);
  const frame: DeepFrame = { width: 2, height: 2, data, space: 'rec2020-linear' };
  const pq = pqEncodeFrame(frame, opts.sdrWhiteNits ?? SDR_WHITE_NITS);
  return packPng(pqToU16(pq), { width: 2, height: 2, channels: 4, depth: 16, cicp: HDR_PQ_CICP });
}

/** Memoised `data:image/png;base64,...` URI for an HDR / extended-P3 swatch, or `null`. */
export function hdrSwatchDataUrl(color: string | null | undefined): string | null {
  if (!color) return null;
  const key = String(color).trim();
  if (!key || key.startsWith('#')) return null;
  if (urlCache.has(key)) return urlCache.get(key)!;
  const bytes = hdrSwatchPngBytes(key);
  const url = bytes ? `data:image/png;base64,${toBase64(bytes)}` : null;
  if (urlCache.size >= CACHE_LIMIT) {
    const oldest = urlCache.keys().next().value;
    if (oldest !== undefined) urlCache.delete(oldest);
  }
  urlCache.set(key, url);
  return url;
}

/** Inline CSS custom-property suffix (`;--sw-hdr:url('data:image/png;base64,...')`) when HDR, else `''`. */
export function hdrSwatchStyleVar(color: string | null | undefined): string {
  const url = hdrSwatchDataUrl(color);
  return url ? `;--sw-hdr:url('${url}')` : '';
}

/** HTML attribute (` data-hdr-swatch`) when HDR, else `''`. */
export function hdrSwatchAttr(color: string | null | undefined): string {
  return hdrSwatchDataUrl(color) ? ' data-hdr-swatch' : '';
}

/** Sync `--sw-wide`, `--sw-hdr` and `data-hdr-swatch` on a live DOM element after an in-place recolour. */
export function syncHdrSwatchEl(
  el: HTMLElement | null | undefined,
  color: string | null | undefined,
  srgbHex?: string | null,
): void {
  if (!el) return;
  const wide = widePaintCss(color, srgbHex);
  if (wide) el.style.setProperty('--sw-wide', wide);
  else el.style.removeProperty('--sw-wide');
  const url = hdrSwatchDataUrl(color);
  if (url) {
    el.style.setProperty('--sw-hdr', `url('${url}')`);
    el.setAttribute('data-hdr-swatch', '');
  } else {
    el.style.removeProperty('--sw-hdr');
    el.removeAttribute('data-hdr-swatch');
  }
}

/** Widest authored CSS colour face on a brand swatch (`faces.rec2020`, `faces['display-p3']`, or `css`), else `null`. */
export function widestSwatchFace(c: LabSwatchInput): string | null {
  const f = c.faces;
  if (f) {
    for (const key of ['rec2020', 'display-p3'] as const) {
      const v = f[key];
      if (typeof v === 'string' && describeColor(v)) return v;
    }
  }
  const css = c.css;
  if (typeof css === 'string' && css.toLowerCase() !== String(c.value ?? '').toLowerCase() && describeColor(css)) return css;
  return null;
}

/** Resolve up to 64 brand swatches for Color Lab with wide-gamut faces and HDR pick targets intact. */
export function resolveLabBrandSwatches(list: readonly LabSwatchInput[]): ResolvedLabBrandSwatch[] {
  return list.slice(0, 64).map((c): ResolvedLabBrandSwatch | null => {
    const value = String(c.value ?? '');
    const real = widestSwatchFace(c) ?? value;
    const desc = describeColor(real) ?? describeColor(value);
    const hex = describeColor(value)?.srgbHex ?? desc?.srgbHex;
    if (!hex) return null;
    return {
      pick: hdrSwatchDataUrl(real) ? real : value,
      hex,
      real,
      name: String(c.name ?? c.id ?? hex),
      oklch: desc?.oklch ?? null,
    };
  }).filter((s): s is ResolvedLabBrandSwatch => s != null);
}

const SWATCH_HDR = new WeakMap<HTMLElement, string>();

/** Back an active Color Lab swatch preview with an HDR Rec.2100-PQ cICP image on HDR displays. */
export function paintHdrSwatchFill(
  el: HTMLElement,
  d: ColorDescription,
  exp?: HdrExposure,
  preview?: boolean,
): void {
  const prev = SWATCH_HDR.get(el);
  if (prev) { URL.revokeObjectURL(prev); SWATCH_HDR.delete(el); }
  el.style.backgroundImage = '';
  if (d.alpha < 1 || !displaySupportsHdr() || preview === false) return;
  const intrinsicHdr = hdrSwatchDataUrl(d.input);
  if (intrinsicHdr) {
    el.style.backgroundImage = `url("${intrinsicHdr}")`;
    el.style.backgroundSize = 'cover';
    return;
  }
  const encode = displayAnchor();
  const [r, g, b] = encodeOklch(d.oklch.l, d.oklch.c, d.oklch.h, encode);
  const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
  const solid = new Uint8ClampedArray([
    byte(r), byte(g), byte(b), 255, byte(r), byte(g), byte(b), 255,
    byte(r), byte(g), byte(b), 255, byte(r), byte(g), byte(b), 255,
  ]);
  try {
    const url = hdrPngUrl(solid, 2, 2, encode === 'display-p3' ? 'display-p3-linear' : 'srgb-linear', exp, 8);
    el.style.backgroundImage = `url("${url}")`;
    el.style.backgroundSize = 'cover';
    SWATCH_HDR.set(el, url);
  } catch { /* keep the CSS fill from paintSwatch */ }
}
