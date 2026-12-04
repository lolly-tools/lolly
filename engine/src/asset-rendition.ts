// SPDX-License-Identifier: MPL-2.0
/**
 * Rendition selection by pixel coverage (plan 387 M9).
 *
 * A picture by reference carries a list of files (`original` and `rendition`
 * entries) with pixel dimensions. For each placed box at a target artboard DPI,
 * pick the smallest permitted file whose pixels cover the box. When even the
 * largest permitted file falls short, report both numbers without silent
 * enlargement: `"needs <N> px, largest file <M>"`.
 *
 * Pure: no DOM, no network, no clock.
 */
import { CSS_DPI, parseDimension, toPixels, type Dimension } from './units.ts';

/** One file variant from an asset entry (`original` or `rendition`). */
export interface AssetRendition {
  role?: 'original' | 'rendition';
  url?: string;
  format?: string;
  width: number;
  height: number;
  /** When false, this file is excluded by rights/policy rules. Default: true. */
  permitted?: boolean;
}

/** Placed box dimensions and target artboard resolution. */
export interface PlacedImageTarget {
  /** Box width: CSS px number, Dimension, or length string like "148mm". */
  width: number | string | Dimension;
  /** Box height: CSS px number, Dimension, or length string like "210mm". */
  height: number | string | Dimension;
  /** Target output resolution in DPI. Default: CSS_DPI (96). */
  dpi?: number;
  /** Framing zoom percentage (100 = unzoomed). Values above 100 require more source pixels. */
  zoom?: number;
}

/** Result of choosing a rendition for a placed image box. */
export interface RenditionSelection {
  /** Chosen permitted rendition: smallest covering file, or largest available when short. Null if none permitted. */
  chosen: AssetRendition | null;
  /** True when `chosen` covers both required pixel dimensions without enlargement. */
  sufficient: boolean;
  /** Required pixels for the placed box at target DPI (and zoom). */
  requiredWidth: number;
  requiredHeight: number;
  /** Binding shortfall axis when `sufficient` is false. */
  neededPx?: number;
  largestPx?: number;
  /** Plain-language notice when short: `"needs <N> px, largest file <M>"`. */
  notice?: string;
}

function sidePixels(side: number | string | Dimension, dpi: number): number {
  const effectiveDpi = Number.isFinite(dpi) && dpi > 0 ? dpi : CSS_DPI;
  if (typeof side === 'number') {
    if (!Number.isFinite(side) || side <= 0) return 0;
    return Math.round(side * (effectiveDpi / CSS_DPI));
  }
  const dim = typeof side === 'string' ? parseDimension(side) : side;
  if (!dim) return 0;
  if (dim.unit === 'px') return Math.round(dim.value * (effectiveDpi / CSS_DPI));
  return toPixels(dim, effectiveDpi);
}

/** Required pixel dimensions for a placed box at target DPI and framing zoom. */
export function requiredPixels(target: PlacedImageTarget): { width: number; height: number } {
  const dpi = target.dpi ?? CSS_DPI;
  const zoomFactor = typeof target.zoom === 'number' && Number.isFinite(target.zoom) && target.zoom > 100
    ? target.zoom / 100
    : 1;
  return {
    width: Math.max(0, Math.round(sidePixels(target.width, dpi) * zoomFactor)),
    height: Math.max(0, Math.round(sidePixels(target.height, dpi) * zoomFactor)),
  };
}

/** Format the shortfall notice shared by `lolly check` and export notices (plan 387 M9). */
export function renditionShortfallNotice(neededPx: number, largestPx: number): string {
  return `needs ${Math.round(neededPx)} px, largest file ${Math.round(largestPx)}`;
}

/**
 * Pick the smallest permitted rendition covering `target` at its artboard DPI.
 *
 * When no permitted file covers both axes, returns the largest permitted file
 * with `sufficient: false` and the `"needs <N> px, largest file <M>"` notice so
 * callers report the shortfall instead of silently enlarging.
 */
export function selectAssetRendition(
  renditions: readonly AssetRendition[],
  target: PlacedImageTarget,
): RenditionSelection {
  const req = requiredPixels(target);
  const permitted = renditions.filter(
    (r) => r.permitted !== false && Number.isFinite(r.width) && Number.isFinite(r.height) && r.width > 0 && r.height > 0,
  );
  if (!permitted.length) {
    const neededPx = Math.max(req.width, req.height);
    return {
      chosen: null,
      sufficient: neededPx === 0,
      requiredWidth: req.width,
      requiredHeight: req.height,
      ...(neededPx > 0 ? { neededPx, largestPx: 0, notice: renditionShortfallNotice(neededPx, 0) } : {}),
    };
  }

  const covering = permitted
    .filter((r) => r.width >= req.width && r.height >= req.height)
    .sort((a, b) => {
      const areaDiff = a.width * a.height - b.width * b.height;
      if (areaDiff !== 0) return areaDiff;
      const roleRank = (r: AssetRendition) => (r.role === 'rendition' ? 0 : 1);
      const roleDiff = roleRank(a) - roleRank(b);
      if (roleDiff !== 0) return roleDiff;
      return Math.max(a.width, a.height) - Math.max(b.width, b.height);
    });

  if (covering.length > 0) {
    return {
      chosen: covering[0]!,
      sufficient: true,
      requiredWidth: req.width,
      requiredHeight: req.height,
    };
  }

  // None covers both axes: choose the largest permitted file and report the binding shortfall.
  const largest = [...permitted].sort((a, b) => {
    const areaDiff = b.width * b.height - a.width * a.height;
    if (areaDiff !== 0) return areaDiff;
    return Math.max(b.width, b.height) - Math.max(a.width, a.height);
  })[0]!;

  const ratioW = req.width > 0 ? req.width / largest.width : 0;
  const ratioH = req.height > 0 ? req.height / largest.height : 0;
  const neededPx = ratioW >= ratioH ? req.width : req.height;
  const largestPx = ratioW >= ratioH ? largest.width : largest.height;

  return {
    chosen: largest,
    sufficient: false,
    requiredWidth: req.width,
    requiredHeight: req.height,
    neededPx,
    largestPx,
    notice: renditionShortfallNotice(neededPx, largestPx),
  };
}
