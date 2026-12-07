// SPDX-License-Identifier: MPL-2.0
/**
 * Display type checks: three advisory readings of large text, taken from real glyph
 * outlines and from painted pixels (plan 399, M1).
 *
 * A text box is a rectangle around the letters, not the letters. Two headlines whose
 * boxes share an edge can still look out of line, because each first letter starts a
 * different distance inside its box. A pair of letters can sit closer or further apart
 * than the rest of its line. A title can be clear at full size and unreadable in a
 * thumbnail. A person sees all three at a glance; a program has to measure them.
 *
 * Everything here is pure: path data and pixel arrays in, numbers and findings out. No
 * DOM, no clock, no host. A shell supplies the outlines (`host.text.toPath` with
 * `clusters`) and the pixels (its own raster of the canvas), and words the findings.
 * The findings are advice. None of them stops an export.
 *
 * Coordinates are the ones `host.text.toPath` returns: x to the right, y DOWN, the
 * baseline at y = 0, so the top of a capital is a negative y.
 */
import { boundsCubic, flattenCubic, isLineCubic, type Cubic } from './geom/bezier.ts';
import { pathFromSubPaths, type GeomPath } from './geom/path.ts';
import { parseSvgPath } from './svg-path.ts';

// ─── thresholds ──────────────────────────────────────────────────────────────

/** Text at or above this font size, in CSS px, is display type. */
export const DISPLAY_MIN_FONT_SIZE = 48;
/** Two box edges this close, in px, count as one shared edge. */
export const SHARED_EDGE_TOLERANCE_PX = 0.5;
/** Ink edges further apart than this share of the larger font size are reported. */
export const INK_MISALIGNED_MIN_RATIO = 0.015;
/** How far a round letter is expected to reach past a flat one, as a share of cap height. */
export const OVERSHOOT_RATIO = 0.02;
/** Cap height as a share of the font size, used when the caller measured none. */
export const DEFAULT_CAP_HEIGHT_RATIO = 0.7;
/** The most ink alignment findings one audit returns, largest difference first. */
export const INK_ALIGNMENT_MAX_FINDINGS = 6;
/** A run needs this many drawn glyphs before its gaps are compared. */
export const PAIR_GAP_MIN_GLYPHS = 3;
/** The most glyphs of one run that are read. */
export const PAIR_GAP_MAX_GLYPHS = 200;
/** The fewest scanlines a gap is sampled on. */
export const PAIR_GAP_SCANLINES = 24;
/** How far into open space a gap is read, as a share of the run's ink height. */
export const PAIR_GAP_REACH_RATIO = 0.15;
/** A gap under this share of the run's median gap is tight. */
export const PAIR_GAP_TIGHT_RATIO = 0.55;
/** A gap over this share of the run's median gap is loose. */
export const PAIR_GAP_LOOSE_RATIO = 1.8;
/** The long side, in px, of the thumbnail the small-size check reads. */
export const SMALL_SIZE_LONG_SIDE = 160;
/** The lowest contrast ratio a title may keep in the thumbnail. */
export const SMALL_SIZE_MIN_CONTRAST = 3;
/** The thinnest stroke, in thumbnail px, a title may have. Half a pixel still paints
 *  a line that reads; under that the letters turn to a grey smear. */
export const SMALL_SIZE_MIN_STROKE_PX = 0.5;
/** The share of a title's pixels read as its ink, and the share read as its ground. */
export const SMALL_SIZE_INK_SHARE = 0.1;

/** How finely curves are flattened, in outline px. */
const FLATTEN_TOLERANCE = 0.05;
/** An edge band: this share of the outline's extent away from the extreme still counts as on the edge. */
const EDGE_BAND_RATIO = 0.005;
/** A straight piece on the edge at least this share of the outline's cross extent makes the edge flat. */
const FLAT_EDGE_MIN_RATIO = 0.04;

// ─── outlines ────────────────────────────────────────────────────────────────

export type InkEdge = 'left' | 'right' | 'top' | 'bottom';

export interface InkEdges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Point {
  x: number;
  y: number;
}

function readPath(d: string): GeomPath {
  if (!d) return [];
  try {
    return pathFromSubPaths(parseSvgPath(d));
  } catch {
    return [];
  }
}

function boundsOf(path: GeomPath): InkEdges | null {
  let edges: InkEdges | null = null;
  for (const contour of path) {
    for (const curve of contour.curves) {
      const box = boundsCubic(curve);
      if (![box.x0, box.y0, box.x1, box.y1].every(Number.isFinite)) continue;
      edges = edges
        ? {
            left: Math.min(edges.left, box.x0),
            right: Math.max(edges.right, box.x1),
            top: Math.min(edges.top, box.y0),
            bottom: Math.max(edges.bottom, box.y1),
          }
        : { left: box.x0, right: box.x1, top: box.y0, bottom: box.y1 };
    }
  }
  return edges;
}

/** The exact bounds of an outline's ink, or null when the outline draws nothing. */
export function inkEdges(d: string): InkEdges | null {
  return boundsOf(readPath(d));
}

/**
 * True when the outline meets `edge` with a curve or a point, false when a straight
 * piece of the outline lies along that edge.
 *
 * The top of an H is two straight pieces lying on the cap line, so that edge is flat.
 * The top of an O is the crest of a curve and the top of an A is a point, so both are
 * round here: a type designer pushes both past the cap line so they look level with
 * the flat letters. An outline that draws nothing has no round edge.
 */
export function edgeIsRound(d: string, edge: InkEdge): boolean {
  const path = readPath(d);
  const bounds = boundsOf(path);
  if (!bounds) return false;
  const horizontal = edge === 'top' || edge === 'bottom';
  const extreme = bounds[edge];
  const depth = horizontal ? bounds.bottom - bounds.top : bounds.right - bounds.left;
  const cross = horizontal ? bounds.right - bounds.left : bounds.bottom - bounds.top;
  const band = Math.max(depth * EDGE_BAND_RATIO, 1e-6);
  let flat = 0;
  const lineOnEdge = (x0: number, y0: number, x1: number, y1: number): void => {
    const a = horizontal ? y0 : x0;
    const b = horizontal ? y1 : x1;
    if (Math.abs(a - extreme) > band || Math.abs(b - extreme) > band) return;
    flat += Math.abs(horizontal ? x1 - x0 : y1 - y0);
  };
  for (const contour of path) {
    for (const curve of contour.curves) {
      if (isLineCubic(curve, 1e-6)) lineOnEdge(curve[0], curve[1], curve[6], curve[7]);
    }
    const first = contour.curves[0];
    const last = contour.curves[contour.curves.length - 1];
    // The closing piece back to the start is a straight line that is not stored.
    if (first && last) lineOnEdge(last[6], last[7], first[0], first[1]);
  }
  return flat < Math.max(cross * FLAT_EDGE_MIN_RATIO, 1e-6);
}

/** Closed polylines of an outline, curves flattened. */
function flatten(path: GeomPath): Point[][] {
  const out: Point[][] = [];
  for (const contour of path) {
    const points: Point[] = [];
    for (const curve of contour.curves) {
      const piece = flattenCubic(curve as Cubic, FLATTEN_TOLERANCE);
      for (let i = points.length ? 1 : 0; i < piece.length; i++) points.push(piece[i]!);
    }
    if (points.length >= 2) out.push(points);
  }
  return out;
}

/** The leftmost and rightmost crossing of a horizontal line at `y`, or null when it misses. */
function span(polylines: readonly Point[][], y: number): { min: number; max: number } | null {
  let min = Infinity;
  let max = -Infinity;
  for (const points of polylines) {
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      if (a.y === b.y) continue;
      if (y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) continue;
      const x = a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
      if (x < min) min = x;
      if (x > max) max = x;
    }
  }
  return min <= max ? { min, max } : null;
}

// ─── pair gaps ───────────────────────────────────────────────────────────────

/** One drawn piece of a shaped run: its characters and its outline in the run's own coordinates. */
export interface GlyphOutline {
  text: string;
  d: string;
}

export interface PairGap {
  /** Index of the left glyph in the list that was passed in. */
  index: number;
  left: string;
  right: string;
  /** The mean horizontal distance between the two outlines, open space capped at the
   *  reach. Negative when they overlap. */
  gap: number;
}

export interface PairGapOptions {
  /** Scanlines per pair. Values under `PAIR_GAP_SCANLINES` are raised to that floor. */
  scanlines?: number;
  /** How far into open space a gap is read, in outline px. Absent,
   *  `PAIR_GAP_REACH_RATIO` of the run's ink height. */
  reach?: number;
}

const SPACED_SCRIPTS = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Nd}\p{M}]+$/u;
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{Nd}]/u;

/** Letters and digits of the scripts whose letters stand apart: Latin, Greek and Cyrillic. */
function comparable(text: string): boolean {
  return SPACED_SCRIPTS.test(text) && HAS_LETTER_OR_DIGIT.test(text);
}

/**
 * The optical gap between each neighbouring pair of glyphs in one run, left to right.
 *
 * A gap is the mean horizontal distance between the two outlines, read on evenly
 * spaced scanlines over the heights either glyph occupies. Open space counts only as
 * far as the reach: past the left glyph's right edge and the right glyph's left edge,
 * each line is read no deeper than the reach into either glyph, and a line that one
 * glyph does not cross is read as open to that depth. That is how a type designer
 * judges a pair. The arms of two Ts nearly touch and an L runs under an A, yet both
 * pairs hold as much white as their neighbours, and the closest point alone would
 * call them tight. A pair is left out when either side is whitespace, punctuation or
 * a letter of a script that joins, or when either side draws nothing.
 */
export function pairGaps(glyphs: readonly GlyphOutline[], options: PairGapOptions = {}): PairGap[] {
  const scanlines = Math.max(PAIR_GAP_SCANLINES, Math.floor(options.scanlines ?? PAIR_GAP_SCANLINES));
  const list = glyphs.slice(0, PAIR_GAP_MAX_GLYPHS);
  const read = list.map((glyph) => {
    if (!comparable(glyph.text)) return null;
    const path = readPath(glyph.d);
    const bounds = boundsOf(path);
    return bounds ? { bounds, polylines: flatten(path) } : null;
  });
  let runTop = Infinity;
  let runBottom = -Infinity;
  for (const entry of read) {
    if (!entry) continue;
    runTop = Math.min(runTop, entry.bounds.top);
    runBottom = Math.max(runBottom, entry.bounds.bottom);
  }
  const given = options.reach;
  const reach = typeof given === 'number' && Number.isFinite(given) && given > 0 ? given : (runBottom - runTop) * PAIR_GAP_REACH_RATIO;
  const gaps: PairGap[] = [];
  for (let index = 0; index + 1 < list.length; index++) {
    const a = read[index];
    const b = read[index + 1];
    if (!a || !b) continue;
    const top = Math.min(a.bounds.top, b.bounds.top);
    const bottom = Math.max(a.bounds.bottom, b.bounds.bottom);
    if (!(bottom > top)) continue;
    const leftFloor = a.bounds.right - reach;
    const rightCeiling = b.bounds.left + reach;
    let sum = 0;
    let lines = 0;
    for (let line = 0; line < scanlines; line++) {
      const y = top + ((line + 0.5) / scanlines) * (bottom - top);
      const left = span(a.polylines, y);
      const right = span(b.polylines, y);
      if (!left && !right) continue;
      sum += (right ? Math.min(right.min, rightCeiling) : rightCeiling) - (left ? Math.max(left.max, leftFloor) : leftFloor);
      lines++;
    }
    if (lines) gaps.push({ index, left: list[index]!.text, right: list[index + 1]!.text, gap: sum / lines });
  }
  return gaps;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

export interface PairGapFinding {
  index: number;
  /** The two glyphs' characters, joined. */
  pair: string;
  spacing: 'tight' | 'loose';
  gap: number;
  median: number;
}

/**
 * The pairs of one run whose gap is far from the run's median gap.
 *
 * Nothing is reported for a run with fewer than `PAIR_GAP_MIN_GLYPHS` glyphs (two
 * gaps), or for one whose median gap is zero or less: letters that touch by design,
 * as in a script face, have no even spacing to compare against.
 */
export function gapFindings(gaps: readonly PairGap[]): PairGapFinding[] {
  if (gaps.length < PAIR_GAP_MIN_GLYPHS - 1) return [];
  const middle = median(gaps.map((entry) => entry.gap));
  if (!(middle > 0)) return [];
  const findings: PairGapFinding[] = [];
  for (const entry of gaps) {
    const spacing =
      entry.gap < middle * PAIR_GAP_TIGHT_RATIO ? 'tight' : entry.gap > middle * PAIR_GAP_LOOSE_RATIO ? 'loose' : null;
    if (spacing) findings.push({ index: entry.index, pair: entry.left + entry.right, spacing, gap: entry.gap, median: middle });
  }
  return findings;
}

// ─── ink alignment ───────────────────────────────────────────────────────────

/** The edges two text layers can share. `baseline` is the first line's baseline. */
export type SharedEdge = 'left' | 'right' | 'top' | 'baseline';

const SHARED_EDGES: readonly SharedEdge[] = ['left', 'right', 'top', 'baseline'];
/** The direction that leads out of the text at each edge: left and up are negative. */
const OUTWARD: Readonly<Record<SharedEdge, number>> = { left: -1, right: 1, top: -1, baseline: 1 };

export interface InkAlignmentLayer {
  id: string;
  name: string;
  /** CSS px. Layers under `DISPLAY_MIN_FONT_SIZE` are not compared. */
  fontSize: number;
  /** Measured cap height in px. Absent, `DEFAULT_CAP_HEIGHT_RATIO` of the font size stands in. */
  capHeight?: number;
  /** Where the layer's box puts each edge, in canvas px. An absent edge is not compared. */
  box: Partial<Record<SharedEdge, number>>;
  /** Where the letters actually reach on that edge, in the same px. For `baseline`,
   *  the bottom of the letters that sit on the baseline, descenders left out. */
  ink: Partial<Record<SharedEdge, number>>;
  /** True where the letter on that edge meets the edge with a curve or a point. */
  round?: Partial<Record<SharedEdge, boolean>>;
}

export interface InkAlignmentFinding {
  /** The two layers' ids and names, in the order they were passed in. */
  a: { id: string; name: string };
  b: { id: string; name: string };
  edge: SharedEdge;
  /** How far the ink is from lining up, in px. Always positive. */
  difference: number;
}

/**
 * Pairs of display-size layers whose boxes share an edge while their letters do not.
 *
 * Where one layer meets the edge with a round letter and the other with a flat one,
 * the round one is expected to reach `OVERSHOOT_RATIO` of its cap height further out:
 * a font draws that overshoot in already, and it is what makes the two look level. So
 * the difference reported for such a pair is the distance from that expected position,
 * and an overshoot that is already there is not a finding.
 *
 * Each pair is reported once, on the edge where it is furthest out, and the list is
 * capped at `INK_ALIGNMENT_MAX_FINDINGS`, largest difference first.
 */
export function inkAlignmentFindings(layers: readonly InkAlignmentLayer[]): InkAlignmentFinding[] {
  const display = layers.filter((layer) => layer.fontSize >= DISPLAY_MIN_FONT_SIZE);
  const findings: InkAlignmentFinding[] = [];
  for (let i = 0; i < display.length; i++) {
    for (let j = i + 1; j < display.length; j++) {
      const a = display[i]!;
      const b = display[j]!;
      const limit = Math.max(a.fontSize, b.fontSize) * INK_MISALIGNED_MIN_RATIO;
      let worst: InkAlignmentFinding | null = null;
      for (const edge of SHARED_EDGES) {
        const boxA = a.box[edge];
        const boxB = b.box[edge];
        const inkA = a.ink[edge];
        const inkB = b.ink[edge];
        if (![boxA, boxB, inkA, inkB].every((value) => typeof value === 'number' && Number.isFinite(value))) continue;
        if (Math.abs(boxA! - boxB!) > SHARED_EDGE_TOLERANCE_PX) continue;
        const roundA = a.round?.[edge] === true;
        const roundB = b.round?.[edge] === true;
        let difference = Math.abs(inkA! - inkB!);
        if (roundA !== roundB) {
          const round = roundA ? a : b;
          const reach = OUTWARD[edge] * (roundA ? inkA! - inkB! : inkB! - inkA!);
          const expected = (round.capHeight ?? round.fontSize * DEFAULT_CAP_HEIGHT_RATIO) * OVERSHOOT_RATIO;
          difference = Math.abs(reach - expected);
        }
        if (difference > limit && (!worst || difference > worst.difference)) {
          worst = { a: { id: a.id, name: a.name }, b: { id: b.id, name: b.name }, edge, difference };
        }
      }
      if (worst) findings.push(worst);
    }
  }
  return findings.sort((x, y) => y.difference - x.difference).slice(0, INK_ALIGNMENT_MAX_FINDINGS);
}

// ─── small size ──────────────────────────────────────────────────────────────

/** Straight (not premultiplied) 8-bit RGBA, rows top to bottom. */
export interface RgbaImage {
  width: number;
  height: number;
  data: ArrayLike<number>;
}

/**
 * Reduce a picture so its long side is `longSide` px, with a box filter: each output
 * pixel is the area-weighted mean of the source pixels it covers, colour weighted by
 * alpha. A picture already that small is returned unchanged. Null for an empty or
 * malformed picture.
 */
export function reduceRgba(image: RgbaImage, longSide: number = SMALL_SIZE_LONG_SIDE): RgbaImage | null {
  const { width, height, data } = image;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return null;
  if (data.length < width * height * 4 || !(longSide >= 1)) return null;
  const scale = longSide / Math.max(width, height);
  if (scale >= 1) return image;
  const outWidth = Math.max(1, Math.round(width * scale));
  const outHeight = Math.max(1, Math.round(height * scale));
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  const stepX = width / outWidth;
  const stepY = height / outHeight;
  for (let oy = 0; oy < outHeight; oy++) {
    const y0 = oy * stepY;
    const y1 = Math.min(height, y0 + stepY);
    for (let ox = 0; ox < outWidth; ox++) {
      const x0 = ox * stepX;
      const x1 = Math.min(width, x0 + stepX);
      let r = 0, g = 0, b = 0, alpha = 0, area = 0;
      for (let sy = Math.floor(y0); sy < y1; sy++) {
        const rowWeight = Math.min(y1, sy + 1) - Math.max(y0, sy);
        if (rowWeight <= 0) continue;
        for (let sx = Math.floor(x0); sx < x1; sx++) {
          const weight = rowWeight * (Math.min(x1, sx + 1) - Math.max(x0, sx));
          if (weight <= 0) continue;
          const at = (sy * width + sx) * 4;
          const a = (data[at + 3]! / 255) * weight;
          r += data[at]! * a;
          g += data[at + 1]! * a;
          b += data[at + 2]! * a;
          alpha += a;
          area += weight;
        }
      }
      const to = (oy * outWidth + ox) * 4;
      if (alpha > 0) {
        out[to] = Math.round(r / alpha);
        out[to + 1] = Math.round(g / alpha);
        out[to + 2] = Math.round(b / alpha);
      }
      out[to + 3] = area > 0 ? Math.round((alpha / area) * 255) : 0;
    }
  }
  return { width: outWidth, height: outHeight, data: out };
}

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export interface SmallSizeBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SmallSizeOptions {
  /** The title's stroke thickness in px of the picture passed in. Absent, only contrast is judged. */
  stroke?: number;
  longSide?: number;
}

export interface SmallSizeLegibility {
  /** Contrast between the title's ink and its ground inside its box, in the thumbnail. */
  ratio: number;
  /** The stroke in thumbnail px, or null when none was given. */
  stroke: number | null;
  contrastLow: boolean;
  strokeThin: boolean;
  legible: boolean;
}

/**
 * How a title survives the thumbnail.
 *
 * The picture is reduced to `SMALL_SIZE_LONG_SIDE` on its long side, then the title's
 * box is read in the reduced picture. The darkest `SMALL_SIZE_INK_SHARE` of its
 * pixels and the lightest are each averaged: one is the ink and the other the ground,
 * whichever way round the title is coloured, and the ratio is the contrast between
 * them. Thin letters spread into the ground when a picture is reduced, so their
 * contrast falls even when the two colours were far apart at full size. Pixels are
 * read as painted over white where they are not opaque. A busy picture behind the
 * title raises the ratio, so this check can miss a title on a photograph.
 *
 * `box` and `options.stroke` are in px of the picture passed in. Null when the picture
 * is malformed or the box lies outside the picture.
 */
export function smallSizeLegibility(
  image: RgbaImage,
  box: SmallSizeBox,
  options: SmallSizeOptions = {}
): SmallSizeLegibility | null {
  const reduced = reduceRgba(image, options.longSide ?? SMALL_SIZE_LONG_SIDE);
  if (!reduced) return null;
  const scale = reduced.width / image.width;
  const x0 = Math.max(0, Math.floor(box.x * scale));
  const y0 = Math.max(0, Math.floor(box.y * scale));
  const x1 = Math.min(reduced.width, Math.ceil((box.x + box.width) * scale));
  const y1 = Math.min(reduced.height, Math.ceil((box.y + box.height) * scale));
  if (!(x1 > x0) || !(y1 > y0)) return null;
  const luminances: number[] = [];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const at = (y * reduced.width + x) * 4;
      const alpha = reduced.data[at + 3]! / 255;
      const over = (value: number): number => value * alpha + 255 * (1 - alpha);
      luminances.push(
        0.2126 * channel(over(reduced.data[at]!)) +
          0.7152 * channel(over(reduced.data[at + 1]!)) +
          0.0722 * channel(over(reduced.data[at + 2]!))
      );
    }
  }
  luminances.sort((a, b) => a - b);
  const count = Math.max(1, Math.round(luminances.length * SMALL_SIZE_INK_SHARE));
  let dark = 0;
  let light = 0;
  for (let i = 0; i < count; i++) {
    dark += luminances[i]!;
    light += luminances[luminances.length - 1 - i]!;
  }
  const ratio = (light / count + 0.05) / (dark / count + 0.05);
  const stroke = typeof options.stroke === 'number' && Number.isFinite(options.stroke) && options.stroke > 0 ? options.stroke * scale : null;
  const contrastLow = ratio < SMALL_SIZE_MIN_CONTRAST;
  const strokeThin = stroke !== null && stroke < SMALL_SIZE_MIN_STROKE_PX;
  return { ratio, stroke, contrastLow, strokeThin, legible: !contrastLow && !strokeThin };
}

/**
 * The typical stroke thickness of an outline, in its own px: twice its area over its
 * perimeter. A stroke of thickness t and length l has area t × l and a perimeter close
 * to 2 × l, so the quotient gives t back. Null when the outline draws nothing.
 */
export function strokeThickness(d: string): number | null {
  let area = 0;
  let perimeter = 0;
  for (const points of flatten(readPath(d))) {
    let signed = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      signed += a.x * b.y - b.x * a.y;
      perimeter += Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
    }
    area += signed / 2;
  }
  // Counters wind the other way round, so the signed sum already takes them out.
  const ink = Math.abs(area);
  return perimeter > 0 && ink > 0 ? (2 * ink) / perimeter : null;
}
