// SPDX-License-Identifier: MPL-2.0
/**
 * A finish plate worked out from the artwork itself.
 *
 * A design-system swatch declared as a finish already gets a plate of its own in
 * the Print PDF (`cmyk-palette.ts`). This module covers the other case: a person
 * asks for foil, spot UV, emboss, deboss or soft touch on any export and says
 * which part of the artwork takes the finish. The module reads and writes that
 * request (the `_finish` URL param) and turns rendered pixels into a 1-bit mask
 * a shell can write into the PDF as an image mask.
 *
 * Pure: no DOM, no clock, no storage. The light, dark and colour rules are the
 * ones the Finish Preview tool uses for its plate (OKLab lightness on a 0..100
 * scale, and an OKLab distance whose radius is half the threshold), so a mask
 * tuned in that tool reads the same here.
 */
import type { ArtworkFinish, ArtworkFinishKind, ArtworkFinishSource } from '@lolly-tools/core/host-v1';
import { linearSrgbToOklab, srgbToLinear } from './brand-derive.ts';

export type { ArtworkFinish, ArtworkFinishKind, ArtworkFinishSource };

export const ARTWORK_FINISH_KINDS = ['foil', 'spot-uv', 'emboss', 'deboss', 'soft-touch'] as const;
export const ARTWORK_FINISH_SOURCES = ['whole', 'light', 'dark', 'colour'] as const;

/** The threshold a request takes when it gives none. */
export const ARTWORK_FINISH_DEFAULT_THRESHOLD = 60;

const INK_NAMES: Record<ArtworkFinishKind, string> = {
  foil: 'Foil',
  'spot-uv': 'Spot UV',
  emboss: 'Emboss',
  deboss: 'Deboss',
  'soft-touch': 'Soft Touch',
};

/** The plate's ink name in the PDF, as a printer reads it in a separations list. */
export function artworkFinishInkName(kind: ArtworkFinishKind): string {
  return INK_NAMES[kind];
}

const isKind = (v: string): v is ArtworkFinishKind => (ARTWORK_FINISH_KINDS as readonly string[]).includes(v);
const isSource = (v: string): v is ArtworkFinishSource => (ARTWORK_FINISH_SOURCES as readonly string[]).includes(v);

function clampThreshold(n: number): number {
  if (!Number.isFinite(n)) return ARTWORK_FINISH_DEFAULT_THRESHOLD;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/**
 * Read a `_finish` value: `<kind>[:<from>[:<threshold>[:<hex without #>]]]`.
 * `from` defaults to `whole` and the threshold to 60. An unknown kind or source,
 * a threshold that is not a number, or `colour` without a six-digit hex reads as
 * no finish. Never throws.
 */
export function parseArtworkFinish(raw: string | null | undefined): ArtworkFinish | null {
  if (typeof raw !== 'string') return null;
  const parts = raw.trim().toLowerCase().split(':').map(p => p.trim());
  if (parts.length > 4) return null;
  const kind = parts[0] ?? '';
  if (!isKind(kind)) return null;
  const from = parts[1] === undefined || parts[1] === '' ? 'whole' : parts[1];
  if (!isSource(from)) return null;
  let threshold = ARTWORK_FINISH_DEFAULT_THRESHOLD;
  const rawThreshold = parts[2];
  if (rawThreshold !== undefined && rawThreshold !== '') {
    if (!/^-?\d+(\.\d+)?$/.test(rawThreshold)) return null;
    threshold = clampThreshold(Number(rawThreshold));
  }
  if (from !== 'colour') return { kind, from, threshold };
  const hex = (parts[3] ?? '').replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/.test(hex)) return null;
  return { kind, from, threshold, color: `#${hex}` };
}

/** Normalise a finish object from any caller: a bad one reads as no finish. */
export function normalizeArtworkFinish(f: unknown): ArtworkFinish | null {
  if (!f || typeof f !== 'object') return null;
  const o = f as Record<string, unknown>;
  const kind = String(o.kind ?? '').toLowerCase();
  const from = String(o.from ?? 'whole').toLowerCase();
  if (!isKind(kind) || !isSource(from)) return null;
  const threshold = o.threshold === undefined || o.threshold === null ? ARTWORK_FINISH_DEFAULT_THRESHOLD : clampThreshold(Number(o.threshold));
  if (from !== 'colour') return { kind, from, threshold };
  const hex = String(o.color ?? '').trim().toLowerCase().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/.test(hex)) return null;
  return { kind, from, threshold, color: `#${hex}` };
}

/**
 * Write a finish as its shortest `_finish` value. Trailing defaults are left
 * out, and `whole` never writes a threshold because it reads none. A finish
 * that does not normalise writes the empty string.
 */
export function serializeArtworkFinish(f: ArtworkFinish | null | undefined): string {
  const n = normalizeArtworkFinish(f);
  if (!n) return '';
  if (n.from === 'whole') return n.kind;
  if (n.from === 'colour') return `${n.kind}:colour:${n.threshold}:${(n.color ?? '').slice(1)}`;
  return n.threshold === ARTWORK_FINISH_DEFAULT_THRESHOLD ? `${n.kind}:${n.from}` : `${n.kind}:${n.from}:${n.threshold}`;
}

// sRGB byte to linear light, worked out once.
let LINEAR: Float64Array | null = null;
function linearTable(): Float64Array {
  if (LINEAR) return LINEAR;
  const t = new Float64Array(256);
  for (let i = 0; i < 256; i++) t[i] = srgbToLinear(i / 255);
  LINEAR = t;
  return t;
}

export interface ArtworkFinishMask {
  /** One bit per pixel, rows padded to a whole byte, most significant bit first. 1 = the finish applies. */
  bits: Uint8Array;
  /** Bytes in one row: `ceil(width / 8)`. */
  rowBytes: number;
  /** How many pixels are set. */
  covered: number;
}

/**
 * Turn straight (not premultiplied) RGBA pixels into a finish mask.
 *
 * A pixel with alpha under 128 is never in the mask. An opaque or partly opaque
 * pixel is read over white, as the Finish Preview tool reads a cut-out. `whole`
 * takes every such pixel. `light` takes OKLab lightness (0..100) at or above the
 * threshold, `dark` at or below the threshold. `colour` takes an OKLab distance to `color`
 * of at most `threshold * 0.005`, so 100 is a radius of 0.5.
 */
export function artworkFinishMask(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, f: ArtworkFinish): ArtworkFinishMask {
  const w = Math.max(0, Math.floor(width));
  const h = Math.max(0, Math.floor(height));
  const rowBytes = Math.ceil(w / 8);
  const bits = new Uint8Array(rowBytes * h);
  const n = normalizeArtworkFinish(f);
  if (!n || rgba.length < w * h * 4) return { bits, rowBytes, covered: 0 };

  const lin = linearTable();
  const whole = n.from === 'whole';
  const tL = n.threshold;
  const radius = n.threshold * 0.005;
  let target: [number, number, number] = [0, 0, 0];
  if (n.from === 'colour') {
    const hex = (n.color ?? '#000000').slice(1);
    target = linearSrgbToOklab(
      lin[parseInt(hex.slice(0, 2), 16)]!,
      lin[parseInt(hex.slice(2, 4), 16)]!,
      lin[parseInt(hex.slice(4, 6), 16)]!,
    );
  }

  let covered = 0;
  for (let y = 0; y < h; y++) {
    const row = y * rowBytes;
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const alpha = rgba[p + 3]!;
      if (alpha < 128) continue;
      let on = whole;
      if (!whole) {
        let lab: [number, number, number];
        if (alpha === 255) {
          lab = linearSrgbToOklab(lin[rgba[p]!]!, lin[rgba[p + 1]!]!, lin[rgba[p + 2]!]!);
        } else {
          const a = alpha / 255;
          lab = linearSrgbToOklab(
            srgbToLinear((rgba[p]! / 255) * a + (1 - a)),
            srgbToLinear((rgba[p + 1]! / 255) * a + (1 - a)),
            srgbToLinear((rgba[p + 2]! / 255) * a + (1 - a)),
          );
        }
        if (n.from === 'light') on = lab[0] * 100 >= tL;
        else if (n.from === 'dark') on = lab[0] * 100 <= tL;
        else {
          const dL = lab[0] - target[0], dA = lab[1] - target[1], dB = lab[2] - target[2];
          on = Math.sqrt(dL * dL + dA * dA + dB * dB) <= radius;
        }
      }
      if (on) {
        bits[row + (x >> 3)]! |= 0x80 >> (x & 7);
        covered++;
      }
    }
  }
  return { bits, rowBytes, covered };
}
