// SPDX-License-Identifier: MPL-2.0
/**
 * Authored Design rows compiled into drawing operations (plan 295, phase 3, P3a).
 *
 * In the document model (`docs/spec/document-model/`) the authored rows are the
 * instance record, and these operations are the rendering half of an evaluation:
 * each row's meaning resolved once, as plain data, so a preview, an exporter or a
 * GPU renderer draws from the same answer instead of reconstructing the row. The shape
 * here is engine-internal and versioned (`DESIGN_DRAW_VERSION`). It is not a shared
 * type, and nothing persists these operations.
 *
 * Two readings of a row. `design` (the default) follows the Design renderer, the
 * authority on what a row means: whole-pixel boxes, CSS borders inside the box, the
 * renderer's radii and flags, effects as drawing state, text laid out by the engine's
 * measure (`layoutDesignDrawText`, then `outlineDesignDrawText` for glyph outlines),
 * pictures fitted and framed as CSS fits them (`describeDesignDrawPictures` supplies
 * their own size), and the frame's own paint and clip. `preview` keeps the
 * approximations `framePreviewSvg` drew before this compiler existed. Every authored
 * feature a reading does not carry is reported as a finding, never dropped without a
 * word, so a consumer can refuse or label an output that would lose the feature.
 *
 * Pure: no DOM, no clock, no network, no filesystem, no randomness.
 */
import type { DesignBoxRowV1, TextMeasureFontsV1, TextMeasureSpecV1 } from '@lolly-tools/core';

import { DESIGN_LINE_HEIGHT, designTextPad, layoutDesignText } from './deck-compile.ts';
import type { DesignTextRunV1 } from './design-text.ts';
import { strikeGeometry, underlineGeometry, underlineInkGaps, underlineSpans, type DrawStrike, type DrawUnderline, type StrikeMetrics } from './text-decoration.ts';
import { DICTIONARY_SCRIPT, RIGHT_TO_LEFT_SCRIPT, drawDesignText, textMeasureSpecOfRow, type DesignTextDrawRunV1, type DesignTextDrawV1, type TextShaperV1 } from './design-text-measure.ts';
import { translateTextPath } from './text-spacing.ts';
import { segmentEmojiText } from './emoji-segment.ts';
import { decodeAuthoredPaths } from './geom/authored-url.ts';
import type { Contour } from './geom/path.ts';
import type { SubPath } from './svg-path.ts';
import { compileLottieCompatRow } from './design-draw-lottie.ts';
export { lottieCompatNumber } from './design-draw-lottie.ts';
import { compilePenpotCompatRow } from './design-draw-penpot.ts';
import { compilePptxCompatPathRow, compilePptxCompatRow } from './design-draw-pptx.ts';
import { toCubics } from './geom/spline.ts';
import { colorToHexString } from './css-color.ts';
import { gradientSpecStops, parseGradientSpec } from './gradient-spec.ts';
import { parsePenpotColor } from './draw-color.ts';
import * as pmath from './geom/portable-math.ts';
import { designStrokeAlign, designStrokeHasSides, designStrokeSides, designStrokeSidesApply, strokeRing, strokeSidesEqual, type DesignCornerRadii } from './design-stroke.ts';
import { lowerChartToDrawOps } from './design-chart-draw.ts';

export const DESIGN_DRAW_VERSION = 0;

export interface DrawBox { x: number; y: number; w: number; h: number }
/** One gradient stop: offset 0..1, an sRGB `#rrggbb` colour and its own opacity. */
export interface DrawStop { offset: number; color: string; opacity: number }
/** A paint. `color` keeps the row's own colour text; resolving tokens is a later slice. */
export type DrawPaint =
  | { kind: 'color'; color: string; opacity?: number }
  | { kind: 'linear'; x1: number; y1: number; x2: number; y2: number; stops: DrawStop[] }
  /** The ellipse through the box corners, as Design writes its radial form. */
  | { kind: 'radial'; stops: DrawStop[] };
/**
 * `inside` is a CSS border: the stroke lies within the box, as Design draws a box outline.
 * On a box, `center` and `outside` are the same border on a box grown by half or all of
 * the width, the fill then covering the box inside the stroke (`strokeRing`). On a pen
 * shape, `inside` and `outside` keep the stroke to one side of a closed outline. Absent is
 * centred on the edge (the preview reading's box, or a pen shape's default).
 * `sides` are a box's per-side widths `[top, right, bottom, left]` when they differ;
 * `width` is then the widest of them.
 */
export interface DrawStroke {
  color: string; opacity?: number; width: number; cap?: string; join?: string; dash?: [number, number];
  align?: 'inside' | 'center' | 'outside';
  sides?: [number, number, number, number];
}
/** The turn (degrees, clockwise) and mirror about the box centre, composed `rotate() scale()`. */
export interface DrawPose { rot: number; flipH: boolean; flipV: boolean }
export type DrawShape =
  /** `corners`, when present, are eight radii (each corner across then down, clockwise from the top left) and win over `radius`. */
  | { kind: 'rect'; radius: number; corners?: DesignCornerRadii }
  | { kind: 'ellipse' }
  | { kind: 'path'; contours: Contour[]; evenOdd: boolean;
    /** Box-local, evaluated SVG commands retained by the legacy Lottie reading for exact quantization and move-only paths. */
    commands?: SubPath[] };

/** A rectangle or ellipse a picture, or a frame's children, are clipped to. */
export interface DrawArea { box: DrawBox; shape: Exclude<DrawShape, { kind: 'path' }> }
/** The CSS `object-fit` keywords Design accepts; it reads anything else as `contain`. */
export type DrawFit = 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
/**
 * A picture as Design draws it: an `<img>` filling `area` (the box inside its border),
 * sized by CSS `object-fit`, placed by `object-position` (`x` and `y`, percent of the
 * room left over) and scaled by `zoom` about that same point. CSS clips the picture to
 * its element (`element`, after the zoom) and to the box that holds it (`clip`).
 */
export interface DrawPicture {
  /** The authored asset reference, which a consumer resolves. */
  ref: string;
  fit: DrawFit;
  x: number;
  y: number;
  /** 1 when the row has no framing zoom; below 1 the picture is zoomed out. */
  zoom: number;
  area: DrawBox;
  /** The `<img>` element's own outline after the zoom. */
  element: DrawArea;
  /** What the box clips its content to; absent on a box that does not clip, as a path box. */
  clip?: DrawArea;
  /** What to show a person when the reference cannot be drawn. */
  label: string;
  /**
   * A tiled picture (the row's `fit` is `tile`): the picture repeats across `area` in
   * place of being fitted. `width` is one repeat's width in px, 0 for the picture's own
   * size, and the height follows the picture's shape. `x` and `y` place one repeat (percent
   * of the room left over, as CSS `background-position` reads them) and the rest repeat
   * from there along `axis`. `fit` and `zoom` are not read.
   */
  tile?: { width: number; axis: 'both' | 'x' | 'y' };
  /**
   * The picture's own size, from `describeDesignDrawPictures`. Contain, cover and fill
   * anchored at 0, 50 or 100 percent place the same without the size; other fits and anchors need the size.
   */
  natural?: { width: number; height: number };
}

/** Another row's silhouette, as the polygon Design clips with, in page coordinates. */
export interface DrawClip { points: Array<[number, number]> }
/**
 * A shadow, following Design's `shadow` target. `box` follows the box outline (CSS
 * box-shadow, sigma half the blur), `content` the drawn silhouette (CSS drop-shadow,
 * sigma equal to the blur) and `text` the words (CSS text-shadow, sigma half the blur).
 * A `depth` shadow arrives as `content` with offsets derived from the row's `z`.
 */
export interface DrawShadow { target: 'box' | 'content' | 'text'; dx: number; dy: number; blur: number; color: string; opacity?: number }

interface DrawOpBase {
  /** The row id, so findings, hit-testing and damage can point back at authored state. */
  id: string;
  /** Page coordinates: the frame's top left is the origin. */
  box: DrawBox;
  /** 0..100, as authored; 100 draws without a group opacity. */
  opacity: number;
  pose?: DrawPose;
  /** Present only when compiled with `effects`. */
  clip?: DrawClip;
  /** A CSS `mix-blend-mode` keyword. */
  blend?: string;
  shadow?: DrawShadow;
  /** Gaussian layer blur, sigma in px (CSS `blur()`). */
  blur?: number;
  /** The box outline a `box` shadow follows. */
  outline?: Exclude<DrawShape, { kind: 'path' }>;
  /** Design semantics: the row's picture, drawn over its fills and under its words. */
  picture?: DrawPicture;
  /** Design semantics: the row's text, which the renderer draws on any kind of box. */
  words?: DrawWords;
}

/**
 * A row's text as Design lays it out: the measure spec (the renderer's defaults and
 * clamps applied by the shared row rule), the horizontal alignment and the ink.
 * `layout` is filled by `layoutDesignDrawText` with the host's shaper.
 */
export interface DrawWords {
  spec: TextMeasureSpecV1;
  /** `left`, `center` or `right`; Design centres a row that states none. */
  align: string;
  ink: string;
  inkOpacity?: number;
  /**
   * The row's `textGrad`: a gradient the words are filled with in place of `ink`. The
   * gradient runs over the text block (`block`), so `layoutDesignDrawText` sets it with the
   * layout: a linear paint in page coordinates, or a radial one over `block`.
   */
  gradient?: string;
  paint?: Exclude<DrawPaint, { kind: 'color' }>;
  /** The text block in page coordinates: the box's width inside its border, and the lines with their padding. */
  block?: DrawBox;
  /**
   * The row's text outline. `outside` draws it around the letter, under the fill; otherwise
   * it is centred on the letter's edge, over the fill. Gradient words are outlined outside.
   */
  stroke?: { color: string; opacity?: number; width: number; outside: boolean };
  layout?: DesignTextDrawV1;
  /**
   * Glyph outlines per line and run, from `outlineDesignDrawText` (the host's
   * `text.toPath`): SVG path data with the baseline at y=0. A run the host could not
   * outline is null and is drawn as text.
   */
  outlines?: Array<Array<string | null>>;
  /** Strike-through geometry per laid-out line/run, from that run's font instance. */
  strikes?: Array<Array<DrawStrike | null>>;
  /** Underline pieces per laid-out line/run, cut where skip-ink clears that run's glyphs. */
  underlines?: Array<Array<DrawUnderline | null>>;
}
/** Fills paint in order, under first; the stroke goes with the last fill. */
export interface DrawShapeOp extends DrawOpBase {
  op: 'shape'; shape: DrawShape; fills: DrawPaint[]; stroke?: DrawStroke;
  /** A target may retain an authored fill rule even on a primitive. */
  fillRule?: 'evenodd';
  /** A named internal compatibility reading; absent on Design and preview operations. */
  compatibility?: 'lottie-native-v1' | 'penpot-native-v1' | 'pptx-native-v1';
}
export interface DrawImageOp extends DrawOpBase {
  op: 'image';
  /** The authored asset reference, which a consumer resolves. */
  ref: string;
  fit: string;
  /** What to show a person when the reference cannot be drawn. */
  label: string;
}
export interface DrawTextBlock {
  /** The box inside the row's pad, where the lines are laid out. */
  inner: DrawBox;
  size: number;
  lines: DesignTextRunV1[][];
  /** Leading spaces per line, in average advances. */
  indents: number[];
  lineHeight: number;
  align: string;
  valign: string;
  /** The authored font: a Design slot (`sans`, `display`, `mono`), a family, or empty. */
  font: string;
  weight: number;
  ink: string;
}
/** A text row: its box fills, then its words, clipped to the box as Design clips them. */
export interface DrawTextOp extends DrawOpBase { op: 'text'; fills: DrawPaint[]; text: DrawTextBlock | null }
export type DrawOp = DrawShapeOp | DrawImageOp | DrawTextOp;

/** An authored feature version 0 does not carry yet. */
export type DrawFeature =
  | 'clip' | 'blend' | 'shadow' | 'blur' | 'background-blur' | 'tilt' | 'vector-paint'
  | 'composed-text' | 'dash-pattern' | 'arrowheads' | 'conic-gradient' | 'image-position'
  | 'line-height' | 'tracking' | 'text-layout-estimate' | 'non-static-kind' | 'border-style' | 'bound-path' | 'frame-paint'
  | 'fit-text' | 'text-direction' | 'text-unlaid' | 'text-decoration' | 'text-unoutlined' | 'image-motion' | 'image-unsized'
  | 'text-emoji' | 'text-dictionary' | 'text-fallback-face' | 'image-oversize' | 'image-unread' | 'color-unresolved'
  | 'pdf-shadow' | 'pdf-blur' | 'pdf-live-text' | 'pdf-image-format' | 'pdf-preview-op' | 'pdf-text-paint' | 'pdf-image-tile' | 'group-compositing'
  | 'timed-transition' | 'timed-frame';
export interface DrawFinding { id: string; feature: DrawFeature }

export interface DesignDrawPage {
  version: typeof DESIGN_DRAW_VERSION;
  width: number;
  height: number;
  /** The frame row's own fill, or empty for the consumer's default ground. */
  background: string;
  /**
   * Design semantics: the frame's own paint (its fill, white when it has none, gradient,
   * picture and border) as an operation the size of the page, drawn first.
   */
  frame?: DrawShapeOp;
  /** Design semantics: what the frame clips its rows to, when the frame clips them and the page edge alone does not. */
  clip?: DrawArea;
  ops: DrawOp[];
  findings: DrawFinding[];
}

export function rowStr(row: DesignBoxRowV1, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}

export function rowNum(row: DesignBoxRowV1, key: string, fallback = 0): number {
  const value = row[key];
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value !== 'string' || value.trim() === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function rowFlag(row: DesignBoxRowV1, key: string): boolean {
  const value = row[key];
  return value === true || value === 'true' || value === 1 || value === '1';
}

/**
 * A row's colour as sRGB and opacity, or null when it draws nothing or cannot be read.
 * A `var(...)` or `{token}` names brand data, so `resolve` (the live brand, when the
 * caller has one) answers first; the literal fallback inside `var(--x, #fallback)` is
 * only the authored copy. The same order the Penpot lowering uses.
 */
export function resolveDrawColor(value: string, resolve?: (css: string) => string | null): { color: string; opacity: number } | null {
  const s = value.trim();
  if (!s) return null;
  if (/var\(/i.test(s) || s.startsWith('{')) {
    const live = resolve?.(s) ?? null;
    const parsed = live ? parsePenpotColor(live) : null;
    if (parsed) return { color: parsed.hex, opacity: parsed.alpha };
  }
  const parsed = parsePenpotColor(s);
  if (parsed) return { color: parsed.hex, opacity: parsed.alpha };
  const last = resolve?.(s) ?? null;
  const resolved = last ? parsePenpotColor(last) : null;
  return resolved ? { color: resolved.hex, opacity: resolved.alpha } : null;
}

/** A row's `grad` as a paint over `box`, or null when absent, unreadable or conic. */
function gradientOf(row: DesignBoxRowV1, box: DrawBox): DrawPaint | null {
  return gradientPaint(rowStr(row, 'grad'), box);
}

/** A gradient spec as a paint over `box`, or null when empty, unreadable or conic. */
function gradientPaint(spec: string, box: DrawBox): Exclude<DrawPaint, { kind: 'color' }> | null {
  if (!spec) return null;
  const g = parseGradientSpec(spec);
  if (!g || g.kind === 'conic') return null;
  const baked = gradientSpecStops(g);
  if (baked.length < 2) return null;
  const stops = baked.map((s): DrawStop => {
    const hex = colorToHexString(s.color);
    return {
      offset: Math.max(0, Math.min(100, s.pos)) / 100,
      color: hex.slice(0, 7),
      opacity: hex.length === 9 ? Number.parseInt(hex.slice(7, 9), 16) / 255 : 1,
    };
  });
  if (g.kind === 'radial') return { kind: 'radial', stops };
  // The CSS gradient line of the box: length |w sin a| + |h cos a|, through the centre.
  const rad = (g.angle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const half = (Math.abs(box.w * dx) + Math.abs(box.h * dy)) / 2;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return { kind: 'linear', x1: cx - dx * half, y1: cy - dy * half, x2: cx + dx * half, y2: cy + dy * half, stops };
}

type ColorOf = (value: string) => { color: string; opacity?: number } | null;
const authoredColor: ColorOf = (value) => (value ? { color: value } : null);

/**
 * The dash array Design's path hook writes for its `dashed` and `dotted` keywords. A dashed
 * stroke takes the one length it is given for both, and three and two widths when it has
 * none; a dotted one is a zero-length dash, a dot under a round or square cap, or a dash as
 * long as the width under a butt cap. Lengths are clamped to 400 and kept to hundredths.
 */
function dashOf(row: DesignBoxRowV1, width: number, cap: string | undefined): [number, number] | undefined {
  const style = rowStr(row, 'strokeDash');
  const f2 = (v: number) => Math.round(v * 100) / 100;
  if (style === 'dashed') {
    let dash = clampTo(rowNum(row, 'strokeDashLen'), 0, 400), gap = clampTo(rowNum(row, 'strokeGapLen'), 0, 400);
    if (!(dash > 0)) dash = gap;
    if (!(gap > 0)) gap = dash;
    return dash > 0 && gap > 0 ? [f2(dash), f2(gap)] : [f2(width * 3), f2(width * 2)];
  }
  if (style === 'dotted') return cap === 'butt' ? [f2(width), f2(width)] : [0, f2(width * 2)];
  return undefined;
}

/** A row's widest stroke side, or its `strokeW` as it was always read when it sets no side of its own. */
const strokeWidest = (row: DesignBoxRowV1): number => (designStrokeHasSides(row) ? Math.max(...designStrokeSides(row)) : rowNum(row, 'strokeW'));

function strokeOf(row: DesignBoxRowV1, color: ColorOf, defaults?: { cap: string; join: string }): DrawStroke | undefined {
  // A box with per-side widths strokes when any side does, and its width is the widest.
  const sides = !defaults && designStrokeSidesApply(row) && designStrokeHasSides(row) ? designStrokeSides(row) : null;
  const width = sides && !strokeSidesEqual(sides) ? Math.max(...sides) : sides ? sides[0] : rowNum(row, 'strokeW');
  const paint = color(rowStr(row, 'stroke'));
  if (!paint || !(width > 0)) return undefined;
  const stroke: DrawStroke = { ...paint, width };
  if (sides && !strokeSidesEqual(sides)) stroke.sides = sides;
  if (defaults) {
    stroke.cap = rowStr(row, 'strokeCap') || defaults.cap;
    stroke.join = rowStr(row, 'strokeJoin') || defaults.join;
  }
  // A pen shape's dash is its path hook's array; a box draws a CSS border style, which the
  // compile reports, and keeps the earlier approximation for the preview reading.
  if (defaults) {
    const dash = dashOf(row, width, stroke.cap);
    if (dash) stroke.dash = dash;
  } else if (rowStr(row, 'strokeDash') === 'dashed') stroke.dash = [rowNum(row, 'strokeDashLen') || width * 3, rowNum(row, 'strokeGapLen') || width * 2];
  return stroke;
}

/** Whether a contour, its nodes in box fractions, spans under a pixel both ways at `scale`. */
function subPixel(nodes: ReadonlyArray<{ x: number; y: number }>, w: number, h: number, scale: number): boolean {
  if (nodes.length === 0) return true;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    minX = Math.min(minX, node.x);
    maxX = Math.max(maxX, node.x);
    minY = Math.min(minY, node.y);
    maxY = Math.max(maxY, node.y);
  }
  return (maxX - minX) * w * scale < 1 && (maxY - minY) * h * scale < 1;
}

/** Every authored contour scaled from box fractions to the row's size and lowered to cubics. */
function pathContours(row: DesignBoxRowV1, box: DrawBox, thumbScale?: number): Contour[] {
  const paths = decodeAuthoredPaths(rowStr(row, 'path'));
  if (!paths || paths.length === 0) return [];
  const w = Math.max(1, box.w);
  const h = Math.max(1, box.h);
  const contours: Contour[] = [];
  for (const path of paths) {
    if (thumbScale !== undefined && subPixel(path.nodes, w, h, thumbScale)) continue;
    const nodes = path.nodes.map((n) => ({
      ...n,
      x: box.x + n.x * w,
      y: box.y + n.y * h,
      ...(n.hInX !== undefined ? { hInX: n.hInX * w } : {}),
      ...(n.hInY !== undefined ? { hInY: n.hInY * h } : {}),
      ...(n.hOutX !== undefined ? { hOutX: n.hOutX * w } : {}),
      ...(n.hOutY !== undefined ? { hOutY: n.hOutY * h } : {}),
    }));
    try {
      const curves = toCubics({ ...path, nodes });
      if (curves.length) contours.push({ curves, closed: path.closed });
    } catch {
      // A node set the lowering refuses draws nothing, as Design draws that path.
    }
  }
  return contours;
}

/** The renderer's `splitTierFor`: text that arrives a unit at a time on the canvas (a split tier on a timed row that is not a frame). */
function splitsOnCanvas(row: DesignBoxRowV1): boolean {
  const timed = rowStr(row, 'lane') === 'seq' || (row.start !== null && row.start !== undefined && row.start !== '' && Number.isFinite(typeof row.start === 'number' ? row.start : Number.parseFloat(String(row.start))));
  return timed && rowStr(row, 'kind') !== 'frame' && ['word', 'line', 'letter'].includes(rowStr(row, 'split')) && rowStr(row, 'text') !== '';
}

const NON_STATIC = new Set(['audio', 'camera', '3d', 'web']);
const DEFAULT_FONT_SIZE = 16;

/** Features this row authors that the compile does not draw (`effects` carries clip, blend, shadow and blur). */
export function designDrawFindings(row: DesignBoxRowV1, opts: Pick<DesignDrawCompileOpts, 'effects' | 'semantics' | 'colors' | 'resolveColor'> = {}): DrawFeature[] {
  const found: DrawFeature[] = [];
  const set = (key: string) => rowStr(row, key).trim() !== '';
  const blend = rowStr(row, 'blend');
  if (!opts.effects) {
    if (set('clip')) found.push('clip');
    if (blend && blend !== 'normal') found.push('blend');
    const shadow = rowStr(row, 'shadow');
    if (shadow && shadow !== 'none' && shadow !== 'false' && shadow !== '0') found.push('shadow');
    if (rowNum(row, 'blur') > 0) found.push('blur');
  }
  if (rowNum(row, 'bgBlur') > 0) found.push('background-blur');
  if (rowNum(row, 'rx') !== 0 || rowNum(row, 'ry') !== 0) found.push('tilt');
  if (set('pathPaint')) found.push('vector-paint');
  if (set('textStory') || set('textFrame')) found.push('composed-text');
  if (set('strokeDashArray')) found.push('dash-pattern');
  for (const end of ['headStart', 'headEnd']) if (set(end) && rowStr(row, end) !== 'none') { found.push('arrowheads'); break; }
  const grad = rowStr(row, 'grad');
  const textGrad = opts.semantics !== 'preview' && rowStr(row, 'text') ? rowStr(row, 'textGrad') : '';
  if ((grad && parseGradientSpec(grad)?.kind === 'conic') || (textGrad && parseGradientSpec(textGrad)?.kind === 'conic')) found.push('conic-gradient');
  const kind = rowStr(row, 'kind');
  if (opts.semantics === 'preview' && kind === 'image' && set('imgpos')) found.push('image-position');
  if (opts.semantics === 'preview' && kind === 'text' && rowStr(row, 'text')) {
    found.push('text-layout-estimate');
    if (set('lineHeight')) found.push('line-height');
    if (rowNum(row, 'tracking') !== 0) found.push('tracking');
  }
  if (opts.semantics !== 'preview' && rowStr(row, 'text') && !set('textStory') && !set('textFrame')) {
    // The canvas shrinks fitted text until it fits, and lays right-to-left text out by bidi; the measure does neither.
    if (designFlag(row, 'fitText')) found.push('fit-text');
    if (rowStr(row, 'textDirection') === 'rtl' || RIGHT_TO_LEFT_SCRIPT.test(rowStr(row, 'text'))) found.push('text-direction');
    // The canvas draws emoji from the chosen pack, and breaks these scripts by dictionary; the layout does neither yet.
    if (segmentEmojiText(rowStr(row, 'text')).some((span) => span.kind === 'emoji')) found.push('text-emoji');
    if (DICTIONARY_SCRIPT.test(rowStr(row, 'text'))) found.push('text-dictionary');
  }
  if (NON_STATIC.has(kind)) found.push('non-static-kind');
  if (opts.colors === 'resolved' && unresolvedColor(row, opts.resolveColor)) found.push('color-unresolved');
  // A CSS dashed or dotted border spaces its marks to fit each side; an SVG dash pattern does not.
  if (opts.semantics !== 'preview' && kind !== 'path' && rowStr(row, 'stroke') && strokeWidest(row) > 0 && /^(dashed|dotted)$/.test(rowStr(row, 'strokeDash'))) found.push('border-style');
  return found;
}

/**
 * Whether the row paints with a brand colour (`var(...)` or a `{token}`) the compile
 * could not read. The canvas resolves those through the live brand, so drawing the row
 * without one would lose a fill the canvas shows.
 */
function unresolvedColor(row: DesignBoxRowV1, resolve: DesignDrawCompileOpts['resolveColor']): boolean {
  return ['bg', 'fg', 'stroke', 'shadowColor'].some((key) => {
    const value = rowStr(row, key).trim();
    return /var\(|^\{/i.test(value) && !resolveDrawColor(value, resolve);
  });
}

const FITS = new Set<string>(['contain', 'cover', 'fill', 'none', 'scale-down']);
/** The renderer's `OBJPOS` keywords as CSS reads them, in percent across and down. */
const OBJPOS = new Map<string, readonly [number, number]>([
  ['center', [50, 50]], ['center top', [50, 0]], ['center bottom', [50, 100]], ['left center', [0, 50]], ['right center', [100, 50]],
  ['left top', [0, 0]], ['right top', [100, 0]], ['left bottom', [0, 100]], ['right bottom', [100, 100]],
  ['top', [50, 0]], ['bottom', [50, 100]], ['left', [0, 50]], ['right', [100, 50]],
]);

/**
 * A row's picture as the renderer's `imgCss` reads it: the fit, then either the framing
 * (anchor and zoom) or an `imgpos` keyword. `rounded` is the `<img>` element's own
 * outline before the zoom, as a board rounds its picture; `clip` is what the box clips
 * its content to.
 */
function pictureOf(row: DesignBoxRowV1, area: DrawBox, clip: DrawArea | undefined, rounded: Exclude<DrawShape, { kind: 'path' }> = { kind: 'rect', radius: 0 }): DrawPicture | undefined {
  // A row holds its picture as an asset id, or as the asset reference the picker wrote.
  const image: unknown = row.image;
  const ref = typeof image === 'string' ? image : image && typeof image === 'object' && typeof (image as { id?: unknown }).id === 'string' ? (image as { id: string }).id : '';
  if (!ref) return undefined;
  const fit = (FITS.has(rowStr(row, 'fit')) ? rowStr(row, 'fit') : 'contain') as DrawFit;
  let x = 50, y = 50, zoom = 1;
  const framing = row.imageFraming;
  if (framing && typeof framing === 'object') {
    const f = framing as Record<string, unknown>;
    x = clampTo(leadingNumber(f.x, 50), 0, 100);
    y = clampTo(leadingNumber(f.y, 50), 0, 100);
    zoom = Math.max(1, leadingNumber(f.zoom, 100)) / 100;
  } else {
    const at = OBJPOS.get(String(row.imgpos ?? '').trim());
    if (at) [x, y] = at;
  }
  const ox = area.x + (area.w * x) / 100, oy = area.y + (area.h * y) / 100;
  const element: DrawArea = {
    box: { x: ox + (area.x - ox) * zoom, y: oy + (area.y - oy) * zoom, w: area.w * zoom, h: area.h * zoom },
    shape: rounded.kind === 'ellipse' ? rounded : { kind: 'rect', radius: rounded.radius * zoom },
  };
  const label = rowStr(row, 'alt') || rowStr(row, 'name') || 'Picture not available here';
  if (rowStr(row, 'fit') === 'tile') {
    // The renderer's `tileCss`: no zoom, the element is the area, and the anchor places one repeat.
    const axis = rowStr(row, 'tileAxis');
    return {
      ref, fit, x, y, zoom: 1, area, element: { box: area, shape: rounded }, ...(clip ? { clip } : {}), label,
      tile: { width: Math.round(clampTo(rowNum(row, 'tileW'), 0, 100000) * 100) / 100, axis: axis === 'x' || axis === 'y' ? axis : 'both' },
    };
  }
  return { ref, fit, x, y, zoom, area, element, ...(clip ? { clip } : {}), label };
}

/**
 * The box inside a box's stroke, and the outline CSS clips its content to there: the
 * stroke's inner edge (`strokeRing`), which is the box less the border for an inside
 * stroke, the box less half of it for a centred one and the box itself for an outside one.
 */
export function paddingArea(box: DrawBox, shape: Exclude<DrawShape, { kind: 'path' }>, stroke: DrawStroke | undefined): DrawArea {
  if (stroke && (stroke.sides || stroke.align === 'center' || stroke.align === 'outside')) {
    const w = stroke.width;
    const ring = strokeRing(box, shape, stroke.align ?? 'inside', stroke.sides ?? [w, w, w, w]);
    if (ring.inner) return ring.inner;
    // A stroke that fills the box leaves no room inside: a box of no size at its centre.
    const cx = ring.outer.box.x + ring.outer.box.w / 2, cy = ring.outer.box.y + ring.outer.box.h / 2;
    return { box: { x: cx, y: cy, w: 0, h: 0 }, shape: shape.kind === 'ellipse' ? shape : { kind: 'rect', radius: 0 } };
  }
  const inset = stroke ? Math.min(stroke.width, box.w / 2, box.h / 2) : 0;
  return {
    box: { x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2 },
    shape: shape.kind === 'ellipse' ? shape : { kind: 'rect', radius: Math.max(0, shape.radius - inset) },
  };
}

const BLENDS = new Set(['multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity']);
const clampTo = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
function turn(px: number, py: number, deg: number): [number, number] {
  const r = (deg * Math.PI) / 180, c = pmath.cos(r), s = pmath.sin(r);
  return [px * c - py * s, px * s + py * c];
}

/**
 * The silhouette another row clips this one with, as Design's `clipCss` computes it:
 * the mask's rectangle, or a 48-point polygon for an ellipse or circle, turned by the
 * mask's own rotation, in page coordinates. Absent, self-referencing or unknown masks clip nothing.
 */
function clipOf(row: DesignBoxRowV1, byId: ReadonlyMap<string, DesignBoxRowV1> | undefined, offset: { x: number; y: number }): DrawClip | undefined {
  const maskId = rowStr(row, 'clip') || (typeof row.clip === 'number' ? String(row.clip) : '');
  if (!maskId || maskId === rowStr(row, 'id')) return undefined;
  const m = byId?.get(maskId);
  if (!m) return undefined;
  const mw = Math.max(1, rowNum(m, 'w', 1)), mh = Math.max(1, rowNum(m, 'h', 1));
  const mcx = rowNum(m, 'x') + mw / 2 - offset.x, mcy = rowNum(m, 'y') + mh / 2 - offset.y, mrot = rowNum(m, 'rot');
  const shape = rowStr(m, 'shape');
  const local: Array<[number, number]> = shape === 'ellipse' || shape === 'circle'
    ? Array.from({ length: 48 }, (_, i) => { const t = (i / 48) * 2 * Math.PI; return [pmath.cos(t) * mw / 2, pmath.sin(t) * mh / 2]; })
    : [[-mw / 2, -mh / 2], [mw / 2, -mh / 2], [mw / 2, mh / 2], [-mw / 2, mh / 2]];
  return { points: local.map(([x, y]) => { const w = turn(x, y, mrot); return [mcx + w[0], mcy + w[1]]; }) };
}

/** Design's `shadowCss`: the target, offsets and blur, with a `depth` shadow derived from `z`. */
function shadowOf(row: DesignBoxRowV1, color: (value: string) => { color: string; opacity?: number } | null): DrawShadow | undefined {
  const target = rowStr(row, 'shadow');
  if (target === 'depth') {
    const dz = clampTo(rowNum(row, 'z'), -300, 900);
    const tint = color('#00000055');
    return tint ? { target: 'content', dx: 0, dy: Math.round(dz * 0.15 * 100) / 100, blur: Math.round(clampTo(10 + dz * 0.2, 0, 300) * 100) / 100, ...tint } : undefined;
  }
  if (target !== 'box' && target !== 'text' && target !== 'content') return undefined;
  const tint = color(rowStr(row, 'shadowColor') || '#00000055') ?? color('#00000055');
  if (!tint) return undefined;
  return {
    target,
    dx: Math.round(clampTo(rowNum(row, 'shadowX'), -300, 300)),
    dy: Math.round(clampTo(rowNum(row, 'shadowY'), -300, 300)),
    blur: Math.round(clampTo(rowNum(row, 'shadowBlur', 10), 0, 300)),
    ...tint,
  };
}

/** Options for one compile. */
export interface DesignDrawCompileOpts {
  /** Px per unit at a thumbnail rung: path contours under a pixel both ways are left out. */
  thumbScale?: number;
  /** Carry clip, blend, shadow and layer blur as drawing state instead of findings. */
  effects?: boolean;
  /** Every row of the page by id, for clip masks. */
  byId?: ReadonlyMap<string, DesignBoxRowV1>;
  /**
   * `authored` keeps colours as the row writes them (what the preview draws inside the
   * app, where brand variables are live). `resolved` reads each colour to sRGB and
   * opacity through `resolveColor`, so a drawing carries no CSS variable or token.
   */
  colors?: 'authored' | 'resolved';
  /** The live brand, asked first for a `var(...)` or `{token}` colour. */
  resolveColor?: (css: string) => string | null;
  /** The brand's font families by slot, for the text measure (Design's own faces when absent). */
  fonts?: TextMeasureFontsV1;
  /** Authored chart payload records (`values.charts`), keyed by `chartId`. */
  charts?: Readonly<Record<string, unknown>>;
  /**
   * Design semantics: the still's instant, in seconds. A timed row (on the sequence lane,
   * or with a start) that the sequence clock does not show at that instant is left out, as
   * the browser hides it, and a row the clock shows part way through its enter or exit is
   * a finding (`timed-transition`), since the drawing holds no pose but the authored one.
   * `null` draws every row at rest, as a page export of a whole deck shows everything on
   * each artboard. Absent: 0, the instant a still is taken at when its export names none.
   */
  at?: number | null;
  /** Every row of the document, for the sequence's length; the page's own rows when absent. */
  timeline?: readonly DesignBoxRowV1[];
  /**
   * `design` (the default) follows the Design renderer, the authority on what a row
   * means. `preview` keeps the approximations `framePreviewSvg` drew before the compiler
   * existed (radius on a plain rectangle, a centred outline, unrounded geometry), so the
   * rebrand preview stays byte for byte as it was until that is decided on its own.
   */
  semantics?: 'design' | 'preview' | 'lottie-compat' | 'penpot-compat' | 'pptx-compat';
  /** Resolved paints and the existing geometry authority for the named legacy vector reading only. */
  lottieCompat?: { fill: readonly number[] | null; stroke: readonly number[] | null; geom?: import('@lolly-tools/core').GeomAPI };
  /** Paints and early geometry facts from the Penpot producer, preserving its callback order. */
  penpotCompat?: { fills: DrawPaint[]; stroke?: DrawStroke;
    capture?: { geometry: DrawBox; opacity: number; rotation: number; shapeKind: string } };
  /** Native deck paints after the producer folds and rounds alpha, in its original callback order. */
  pptxCompat?: { fills: DrawPaint[]; stroke?: DrawStroke; geometry?: DrawBox;
    /** Native box-local EMU contours, already decoded and mirrored before paint callbacks. */
    path?: { contours: Contour[]; rotation?: number; open?: true; head?: import('./pptx.ts').PptxLineEnd; tail?: import('./pptx.ts').PptxLineEnd };
    linear?: { angle: number; stops: Array<{ offset: number; color: string; opacity?: number }> };
    capture?: { kind: string; shapeKind: string; radius: number; strokeWidth: number; rotation?: number; underlayRotation?: number } };
}

/** CSS `parseFloat`: a leading number, so `50%` reads as 50. */
function leadingNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  const n = Number.parseFloat(String(value ?? ''));
  return Number.isFinite(n) ? n : fallback;
}
/** The renderer's `boolVal`: true, 1, yes or on, and false, 0, no or off, in any case; anything else is `fallback`. */
export function designBool(value: unknown, fallback: boolean): boolean {
  if (value === true || value === false) return value;
  if (value === null || value === undefined || value === '') return fallback;
  const s = String(value).toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
  return fallback;
}
function designFlag(row: DesignBoxRowV1, key: string): boolean {
  return designBool(row[key], false);
}

/** A row's place at a still's instant: drawn, left out, or part way through a transition. */
export type DesignRowInstant = 'shown' | 'off' | 'moving';

/** The renderer's ceiling for every authored time, in seconds (hooks.js `MAX_TIME_S`). */
const MAX_TIME_S = 3600;
/** The transition kinds the renderer writes (hooks.js `TRANSITIONS`, less `none`). */
const TRANSITIONS = new Set(['fade', 'pop', 'grow', 'rise', 'drop', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'zoom-in', 'zoom-out', 'tilt', 'swoop', 'spin', 'drift']);
const SPLIT_TIERS = new Set(['line', 'word', 'letter']);

/** The renderer's `isFiniteNum`: a value that parses to a finite number at all. */
function timeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number.parseFloat(String(value));
  return Number.isFinite(n) ? n : null;
}
const clampTime = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/**
 * When each row of a Design document is on screen at `atSeconds`, read the way the
 * browser's sequence clock reads it (the renderer's `timeAttrsFor` and `seqDurationMs`
 * in community/design/hooks.js write the times; `isActiveAt`, `transitionAt` and
 * `applySplitUnits` in shells/web/src/bridge/sequence-dom.ts and `phaseAt` and
 * `crossfadeJunctions` in sequence-plan.ts apply them):
 *
 * - A row with no lane and no start is scenery, shown throughout.
 * - A set-aside (`ignored`) row is never shown, and a sequence row closes up behind the
 *   set-aside rows that start before that row (a sequenced frame does not).
 * - A timed row is shown on the half-open span from its start, for its duration; with no
 *   duration it runs to the end of the sequence, or throughout when nothing has one. The
 *   sequence's length counts the rows on the stage only: a hidden row carries no time.
 * - A shown row part way through its enter or exit is `moving`, as is a row whose text
 *   arrives or leaves a unit at a time, and an outgoing clip that a crossfade keeps on
 *   screen past its cut while the next clip fades in.
 *
 * Where the clock's own reading needs the laid-out text (how many units a split row
 * has), the longest it could be is used, so a row is never drawn at rest while it moves.
 * Times are rounded to milliseconds, as the renderer writes them. `timeline` is every
 * row of the document.
 */
export function designRowInstants(timeline: readonly DesignBoxRowV1[], atSeconds: number): (row: DesignBoxRowV1) => DesignRowInstant {
  const timed = (row: DesignBoxRowV1) => rowStr(row, 'lane') === 'seq' || timeNumber(row.start) !== null;
  const ignored = (row: DesignBoxRowV1) => designBool(row.ignored, false);
  const hidden = (row: DesignBoxRowV1) => designBool(row.hidden, false) || (row as { __offPage?: unknown }).__offPage === true;
  const startS = (row: DesignBoxRowV1) => clampTime(timeNumber(row.start) ?? 0, 0, MAX_TIME_S);
  const durS = (row: DesignBoxRowV1): number | null => { const d = timeNumber(row.dur); return d === null ? null : clampTime(d, 0.1, MAX_TIME_S); };
  const playedFrom = (rows: readonly DesignBoxRowV1[]) => {
    const spans = rows.filter((row) => ignored(row) && rowStr(row, 'lane') === 'seq' && durS(row) !== null).map((row) => ({ s: startS(row), d: durS(row)! }));
    return (row: DesignBoxRowV1): number => {
      const s = startS(row);
      if (rowStr(row, 'lane') !== 'seq' || rowStr(row, 'kind') === 'frame') return s;
      let removed = 0;
      for (const span of spans) if (span.s < s - 1e-6) removed += span.d;
      return Math.max(0, s - removed);
    };
  };
  // A row's start closes up behind every set-aside clip of the document; the length is
  // `seqDurationMs` over the rows on the stage, with that list's own set-aside clips.
  const playedS = playedFrom(timeline);
  const stage = timeline.filter((row) => !hidden(row));
  const stagePlayed = playedFrom(stage);
  const playing = stage.filter((row) => timed(row) && !ignored(row));
  const bounded = playing.filter((row) => durS(row) !== null);
  const seqMs = bounded.length ? Math.round(Math.max(...bounded.map((row) => (stagePlayed(row) + durS(row)!) * 1000))) : playing.length ? 5000 : 0;
  const t = atSeconds * 1000;
  const transitionMs = (row: DesignBoxRowV1, key: 'enterMs' | 'exitMs') => Math.round(clampTime(timeNumber(row[key]) ?? 400, 100, 3000));
  const span = (row: DesignBoxRowV1) => {
    const start = Math.round(playedS(row) * 1000);
    const d = durS(row);
    const dur = d === null ? null : Math.round(d * 1000);
    return { start, dur, end: dur !== null ? start + dur : Math.max(start, seqMs > 0 ? seqMs : start) };
  };
  // Crossfades: adjacent sequence clips, a fade-out into a fade-in, keep the outgoing clip
  // on screen past its cut. A split row is kept in, though the clock leaves it out, so a
  // row with fewer than two units is not drawn as gone while it fades.
  const tail = new Map<DesignBoxRowV1, number>();
  const clips = stage.filter((row) => !ignored(row) && timed(row) && (rowStr(row, 'lane') === 'seq' || rowStr(row, 'kind') === 'frame') && span(row).dur !== null)
    .map((row, index) => ({ row, index, ...span(row) })).sort((a, b) => a.start - b.start || a.index - b.index);
  for (let i = 0; i + 1 < clips.length; i++) {
    const a = clips[i]!, b = clips[i + 1]!;
    if (rowStr(a.row, 'exit') !== 'fade' || rowStr(b.row, 'enter') !== 'fade' || Math.abs(a.end - b.start) > 1) continue;
    tail.set(a.row, Math.min(transitionMs(a.row, 'exitMs'), transitionMs(b.row, 'enterMs'), b.dur!));
  }
  return (row) => {
    if (!timed(row)) return 'shown';
    if (ignored(row)) return 'off';
    const { start, dur, end } = span(row);
    const throughout = dur === null && !(seqMs > 0);
    if (!throughout && (t < start || t >= end)) return t >= end && t < end + (tail.get(row) ?? 0) ? 'moving' : 'off';
    // Text that enters a unit at a time: the window grows by one stagger per unit after the first.
    const split = SPLIT_TIERS.has(rowStr(row, 'split')) && rowStr(row, 'kind') !== 'frame';
    const stagger = split ? Math.round(clampTime(timeNumber(row.stagger) ?? 60, 0, 2000)) * Math.max(0, Math.min([...rowStr(row, 'text')].length, 240) - 1) : 0;
    const enterMs = TRANSITIONS.has(rowStr(row, 'enter')) ? transitionMs(row, 'enterMs') : 0;
    if ((enterMs > 0 || stagger > 0) && t - start < enterMs + stagger) return 'moving';
    if (TRANSITIONS.has(rowStr(row, 'exit')) && dur !== null && end - t < transitionMs(row, 'exitMs') + stagger) return 'moving';
    return 'shown';
  };
}

/**
 * The box outline Design's `radiusFor` gives a row: an ellipse for `ellipse` and
 * `circle`, a rectangle rounded to half its short side for `pill`, otherwise its radius.
 */
function outlineOf(row: DesignBoxRowV1, box: DrawBox, semantics: 'design' | 'preview' = 'design'): Exclude<DrawShape, { kind: 'path' }> {
  const name = rowStr(row, 'shape');
  const radius = rowNum(row, 'radius');
  if (name === 'ellipse' || name === 'circle') return { kind: 'ellipse' };
  if (semantics === 'preview') return { kind: 'rect', radius: name === 'pill' ? Math.min(box.w, box.h) / 2 : name === 'rounded' ? Math.max(radius, 0) : radius };
  // `radiusFor`: only `rounded` and `pill` round, and CSS shrinks a radius that does not fit.
  const want = name === 'pill' ? Infinity : name === 'rounded' ? Math.max(radius, 0) : 0;
  return { kind: 'rect', radius: Math.min(want, box.w / 2, box.h / 2) };
}

function effectsOf(row: DesignBoxRowV1, box: DrawBox, offset: { x: number; y: number }, opts: DesignDrawCompileOpts, color: ColorOf): Pick<DrawOpBase, 'clip' | 'blend' | 'shadow' | 'blur' | 'outline'> {
  const out: Pick<DrawOpBase, 'clip' | 'blend' | 'shadow' | 'blur' | 'outline'> = {};
  const clip = clipOf(row, opts.byId, offset);
  if (clip) out.clip = clip;
  const blend = rowStr(row, 'blend');
  if (BLENDS.has(blend)) out.blend = blend;
  const shadow = shadowOf(row, color);
  if (shadow) {
    out.shadow = shadow;
    if (shadow.target === 'box') out.outline = outlineOf(row, box, opts.semantics === 'lottie-compat' || opts.semantics === 'penpot-compat' || opts.semantics === 'pptx-compat' ? 'design' : opts.semantics);
  }
  const blur = clampTo(rowNum(row, 'blur'), 0, 300);
  if (blur > 0) out.blur = Math.round(blur * 10) / 10;
  return out;
}

/**
 * One row as one drawing operation, placed against `offset` (the frame's top left).
 * `thumbScale` (px per unit) leaves out path contours under a pixel both ways.
 */
export function compileDesignRow(row: DesignBoxRowV1, offset: { x: number; y: number }, opts: DesignDrawCompileOpts = {}): DrawOp {
  if (opts.semantics === 'lottie-compat') return compileLottieCompatRow(row, offset, opts.lottieCompat);
  if (opts.semantics === 'penpot-compat') return compilePenpotCompatRow(row, offset, opts.penpotCompat);
  if (opts.semantics === 'pptx-compat') return opts.pptxCompat?.path
    ? compilePptxCompatPathRow(row, offset, opts.pptxCompat) : compilePptxCompatRow(row, offset, opts.pptxCompat);
  const design = opts.semantics !== 'preview';
  // Design places a box on whole pixels, at least one pixel each way, turned in tenths of a degree.
  const box: DrawBox = design
    ? { x: Math.round(rowNum(row, 'x')) - offset.x, y: Math.round(rowNum(row, 'y')) - offset.y, w: Math.max(1, Math.round(rowNum(row, 'w', 1))), h: Math.max(1, Math.round(rowNum(row, 'h', 1))) }
    : { x: rowNum(row, 'x') - offset.x, y: rowNum(row, 'y') - offset.y, w: Math.max(0, rowNum(row, 'w')), h: Math.max(0, rowNum(row, 'h')) };
  const rot = design ? Math.round(rowNum(row, 'rot') * 10) / 10 : rowNum(row, 'rot');
  const flipH = design ? designFlag(row, 'flipH') : rowFlag(row, 'flipH');
  const flipV = design ? designFlag(row, 'flipV') : rowFlag(row, 'flipV');
  const color: ColorOf = opts.colors === 'resolved'
    ? (value) => { const c = resolveDrawColor(value, opts.resolveColor); return c ? { color: c.color, ...(c.opacity < 1 ? { opacity: c.opacity } : {}) } : null; }
    : authoredColor;
  const base = {
    id: rowStr(row, 'id'),
    box,
    opacity: design ? clampTo(leadingNumber(row.opacity, 100), 0, 100) : rowNum(row, 'opacity', 100),
    ...(rot !== 0 || flipH || flipV ? { pose: { rot, flipH, flipV } } : {}),
    ...(opts.effects ? effectsOf(row, box, offset, opts, color) : {}),
  };
  const kind = rowStr(row, 'kind');
  const fillColor = color(rowStr(row, 'bg'));
  const fill: DrawPaint[] = fillColor ? [{ kind: 'color', ...fillColor }] : [];
  // Design draws a row's text on every kind of box; composed text is laid out elsewhere.
  if (design && rowStr(row, 'text') && !rowStr(row, 'textStory') && !rowStr(row, 'textFrame') && kind !== 'path') {
    const align = rowStr(row, 'align');
    const ink = color(rowStr(row, 'fg') || '#11141f') ?? { color: '#11141f' };
    (base as DrawOpBase).words = {
      spec: textMeasureSpecOfRow(row as Record<string, unknown>, opts.fonts),
      align: align === 'left' || align === 'right' ? align : 'center',
      ink: ink.color,
      ...(ink.opacity !== undefined ? { inkOpacity: ink.opacity } : {}),
    };
    // The renderer's `textPaintCss` and `textUnderHtml`: a gradient in place of the ink,
    // and an outline that is outside unless the row asks for centre. Gradient words are
    // always outlined outside, as a copy under the fill, except where the text arrives a
    // unit at a time (a split tier on a timed row), which keeps one centred stroke.
    const gradient = rowStr(row, 'textGrad').trim();
    const drawn = gradient ? parseGradientSpec(gradient) : null;
    if (drawn && drawn.kind !== 'conic') (base as DrawOpBase).words!.gradient = gradient;
    const outline = color(rowStr(row, 'textStroke'));
    const outlineWidth = clampTo(rowNum(row, 'textStrokeW'), 0, 200);
    if (outline && outlineWidth > 0) {
      (base as DrawOpBase).words!.stroke = { ...outline, width: Math.round(outlineWidth * 100) / 100, outside: drawn ? !splitsOnCanvas(row) : rowStr(row, 'textStrokeAlign') !== 'center' };
    }
  }
  if (kind === 'image' && !design) {
    // `alt` is not one of Design's own field ids, so a document that has been through
    // Design carries none; the row's name comes next, and a plain sentence last.
    return { ...base, op: 'image', ref: rowStr(row, 'image'), fit: rowStr(row, 'fit'), label: rowStr(row, 'alt') || rowStr(row, 'name') || 'Picture not available here' };
  }
  if (kind === 'text' && !design) {
    const grad = gradientOf(row, box);
    const fills: DrawPaint[] = [...fill, ...(grad ? [grad] : [])];
    const text = rowStr(row, 'text');
    if (!text) return { ...base, op: 'text', fills, text: null };
    const size = rowNum(row, 'fontSize', DEFAULT_FONT_SIZE) || DEFAULT_FONT_SIZE;
    const pad = designTextPad(row);
    const inner = { x: box.x + pad, y: box.y + pad, w: Math.max(0, box.w - pad * 2), h: Math.max(0, box.h - pad * 2) };
    const { lines, indents } = layoutDesignText(text, size, inner.w);
    return {
      ...base, op: 'text', fills,
      text: {
        inner, size, lines, indents, lineHeight: DESIGN_LINE_HEIGHT,
        align: rowStr(row, 'align'),
        // Design centres a row that states no vertical alignment.
        valign: rowStr(row, 'valign') || 'middle',
        font: rowStr(row, 'font').trim(),
        weight: rowNum(row, 'weight'),
        ink: color(rowStr(row, 'fg') || '#111111')?.color ?? '#111111',
      },
    };
  }
  if (kind === 'path') {
    // Design paints a path's `bg` and outline; a gradient is not applied to path boxes.
    // A path box does not clip its children, so its picture is clipped by the picture alone.
    const picture = design ? pictureOf(row, box, undefined) : undefined;
    const contours = pathContours(row, box, opts.thumbScale);
    const stroke = strokeOf(row, color, { cap: 'round', join: 'round' });
    // An inside or outside stroke keeps to one side of a closed outline; an open path has no inside, so it stays centred.
    const align = design ? designStrokeAlign(row) : 'center';
    if (stroke && align !== 'center' && contours.length > 0 && contours.every((c) => c.closed)) stroke.align = align;
    return {
      ...base, op: 'shape',
      shape: { kind: 'path', contours, evenOdd: rowStr(row, 'fillRule') === 'evenodd' },
      fills: fill,
      ...(stroke ? { stroke } : {}),
      ...(picture ? { picture } : {}),
    };
  }
  // A circle is an ellipse the editor keeps square, and a pill is a rectangle rounded
  // to half its short side, the two Design's own `radiusFor` maps to 50% and 9999px.
  const shape = outlineOf(row, box, opts.semantics);
  const stroke = strokeOf(row, color);
  // A CSS border lies inside the box (or inside the grown box of a centred or outside
  // stroke), and the gradient image is sized to the padding box within the border.
  if (design && stroke) stroke.align = designStrokeAlign(row);
  if (!design && stroke) delete stroke.sides;
  const ringed = design && stroke && (stroke.sides || stroke.align !== 'inside');
  const inset = design && stroke && !ringed ? Math.min(stroke.width, box.w / 2, box.h / 2) : 0;
  const grad = gradientOf(row, ringed ? paddingArea(box, shape, stroke).box : inset ? { x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2 } : box);
  // Design paints `bg` under the gradient, so a row with both draws both, in that order.
  const fills: DrawPaint[] = [...fill, ...(grad ? [grad] : [])];
  // The picture fills the box inside the border, which clips it to the inner corner radius.
  const padding = paddingArea(box, shape, design ? stroke : undefined);
  // A web page or a 3D scene draws its own marker in place of a picture.
  const picture = design && !NON_STATIC.has(kind) ? pictureOf(row, padding.box, padding) : undefined;
  return { ...base, op: 'shape', shape, fills, ...(stroke ? { stroke } : {}), ...(picture ? { picture } : {}) };
}

/**
 * A frame's own paint, as the renderer's page style draws it: the fill (white when the
 * frame has none), the gradient on the box inside the border, the picture filling that
 * box with the frame's own corner radius, and the border inside the page. A frame that
 * clips its rows clips them to the box inside the border, at the inner radius.
 */
function framePaint(head: DesignBoxRowV1, page: DesignDrawPage, opts: DesignDrawCompileOpts): void {
  const color: ColorOf = opts.colors === 'resolved'
    ? (value) => { const c = resolveDrawColor(value, opts.resolveColor); return c ? { color: c.color, ...(c.opacity < 1 ? { opacity: c.opacity } : {}) } : null; }
    : authoredColor;
  const box: DrawBox = { x: 0, y: 0, w: Math.max(1, Math.round(rowNum(head, 'w', 1))), h: Math.max(1, Math.round(rowNum(head, 'h', 1))) };
  const shape = outlineOf(head, box);
  const stroke = strokeOf(head, color);
  if (stroke) stroke.align = 'inside';
  const padding = paddingArea(box, shape, stroke);
  const grad = gradientOf(head, padding.box);
  const fills: DrawPaint[] = [{ kind: 'color', ...(color(rowStr(head, 'bg')) ?? { color: '#ffffff' }) }, ...(grad ? [grad] : [])];
  const clips = designBool(head.clipChildren, true);
  if (clips && (stroke || shape.kind === 'ellipse' || shape.radius > 0)) page.clip = padding;
  // The picture is the page's first child: its own element is rounded by the frame's
  // radius on the box inside the border, and the frame clips it with the rows.
  const rounded = shape.kind === 'ellipse' ? shape : { kind: 'rect' as const, radius: Math.min(shape.radius, padding.box.w / 2, padding.box.h / 2) };
  const picture = pictureOf(head, padding.box, clips ? padding : undefined, rounded);
  page.frame = { id: rowStr(head, 'id'), box, opacity: 100, op: 'shape', shape, fills, ...(stroke ? { stroke } : {}), ...(picture ? { picture } : {}) };
}

/**
 * One frame's rows as a page. `rows` are in paint order and placed against the frame
 * row, which leads them when present; hidden rows draw nothing.
 */
export function compileDesignDraw(rows: readonly DesignBoxRowV1[], size: { width: number; height: number }, opts: DesignDrawCompileOpts = {}): DesignDrawPage {
  if (opts.semantics === 'lottie-compat') throw new Error('The Lottie sequence owns page selection; compile its admitted vectors with compileDesignRow.');
  if (opts.semantics === 'penpot-compat') throw new Error('The Penpot producer owns page selection; compile its admitted primitives with compileDesignRow.');
  if (opts.semantics === 'pptx-compat') throw new Error('The native PPTX producer owns page selection; compile its admitted primitives with compileDesignRow.');
  const head = rows[0];
  const framed = head !== undefined && rowStr(head, 'kind') === 'frame';
  const round = opts.semantics !== 'preview' ? Math.round : (n: number) => n;
  const offset = framed ? { x: round(rowNum(head, 'x')), y: round(rowNum(head, 'y')) } : { x: 0, y: 0 };
  const ground = framed ? rowStr(head, 'bg') : '';
  const background = opts.colors === 'resolved' && ground ? resolveDrawColor(ground, opts.resolveColor)?.color ?? '' : ground;
  const page: DesignDrawPage = { version: DESIGN_DRAW_VERSION, width: size.width, height: size.height, background, ops: [], findings: [] };
  const byId = opts.byId ?? new Map(rows.map((row) => [rowStr(row, 'id') || String(row.id ?? ''), row]));
  const design = opts.semantics !== 'preview';
  const hidden = (row: DesignBoxRowV1) => (design ? designFlag(row, 'hidden') : rowFlag(row, 'hidden'));
  // A hidden frame drops its whole page in Design.
  if (framed && design && hidden(head)) return page;
  // The rows' places in time at the still's instant; every row at rest for `at: null`.
  const instant = design && opts.at !== null ? designRowInstants(opts.timeline ?? rows, opts.at ?? 0) : null;
  // A sequenced frame is a scene of its own; what a still of one shows off its span is not
  // the clock's to say here.
  if (framed && instant && instant(head) !== 'shown') page.findings.push({ id: rowStr(head, 'id'), feature: 'timed-frame' });
  if (framed && design) {
    framePaint(head, page, opts);
    // A page export shows none of a board's shadow, and its opacity and blend composite the
    // page onto whatever the consumer draws it over, so those stay findings.
    const dashed = rowStr(head, 'stroke') && strokeWidest(head) > 0 && /^(dashed|dotted)$/.test(rowStr(head, 'strokeDash'));
    if (rowStr(head, 'shadow') || leadingNumber(head.opacity, 100) < 100 || BLENDS.has(rowStr(head, 'blend')) || dashed) {
      page.findings.push({ id: rowStr(head, 'id'), feature: 'frame-paint' });
    }
    if (opts.colors === 'resolved' && unresolvedColor(head, opts.resolveColor)) page.findings.push({ id: rowStr(head, 'id'), feature: 'color-unresolved' });
  }
  for (const row of rows) {
    const kind = rowStr(row, 'kind');
    if (kind === 'group') { page.findings.push({ id: rowStr(row, 'id'), feature: 'group-compositing' }); continue; }
    if (kind === 'frame' || hidden(row)) continue;
    // A timed row the sequence does not show at the still's instant draws nothing, as in the browser.
    const when = instant?.(row) ?? 'shown';
    if (when === 'off') continue;
    // Audio and camera boxes leave no mark on the page; a bound connector is routed, not drawn as authored.
    if (design && (kind === 'audio' || kind === 'camera')) continue;
    if (when === 'moving') page.findings.push({ id: rowStr(row, 'id'), feature: 'timed-transition' });
    if (design && kind === 'path' && (rowStr(row, 'bindStart') || rowStr(row, 'bindEnd'))) { page.findings.push({ id: rowStr(row, 'id'), feature: 'bound-path' }); continue; }
    if (kind === 'chart') {
      const containerOp = compileDesignRow(row, offset, { ...opts, byId });
      if (containerOp.op === 'shape' && (containerOp.fills.length > 0 || containerOp.stroke || containerOp.picture || containerOp.words)) {
        page.ops.push(containerOp);
      }
      const chartId = rowStr(row, 'chartId').trim();
      const rawChart = chartId && opts.charts ? opts.charts[chartId] : undefined;
      if (rawChart) {
        const chartOps = lowerChartToDrawOps(rawChart, containerOp.box, {
          idPrefix: rowStr(row, 'id') || chartId,
          fonts: opts.fonts,
          ...(opts.colors === 'resolved' && opts.resolveColor ? { resolveColor: opts.resolveColor } : {}),
          opacity: containerOp.opacity,
        });
        page.ops.push(...chartOps);
      }
      for (const feature of designDrawFindings(row, opts)) page.findings.push({ id: rowStr(row, 'id'), feature });
      continue;
    }
    page.ops.push(compileDesignRow(row, offset, { ...opts, byId }));
    for (const feature of designDrawFindings(row, opts)) page.findings.push({ id: rowStr(row, 'id'), feature });
  }
  return page;
}

/**
 * Lay out every text block of a page with the host's shaper, the same breaks, faces and
 * line boxes `measureDesignText` reports. A block whose fonts the shaper cannot supply
 * keeps no layout and is reported, so no text is drawn from a guess.
 */
export async function layoutDesignDrawText(page: DesignDrawPage, shaper: TextShaperV1): Promise<void> {
  for (const op of page.ops) {
    if (!op.words) continue;
    try { op.words.layout = await drawDesignText(op.words.spec, shaper, { align: op.words.align }); }
    catch { page.findings.push({ id: op.id, feature: 'text-unlaid' }); continue; }
    // The canvas draws a character its face lacks in a fallback face, which the layout does not know.
    if (op.words.layout.measure.uncovered?.length) page.findings.push({ id: op.id, feature: 'text-fallback-face' });
    if (op.words.gradient) {
      op.words.block = designTextBlock(op.box, op.words);
      const paint = gradientPaint(op.words.gradient, op.words.block);
      if (paint) op.words.paint = paint;
    }
  }
}

/**
 * The text block of laid-out words in page coordinates, as the canvas lays the block out:
 * as wide as the box inside its border, as tall as the lines with their padding, and
 * placed down the box by the vertical alignment. A gradient on the words runs over this box.
 */
export function designTextBlock(box: DrawBox, words: DrawWords): DrawBox {
  const m = words.layout!.measure;
  const width = m.availableWidth + m.pad * 2;
  const border = Math.max(0, (m.width - width) / 2);
  const client = m.box ? m.box.clientHeight : m.height;
  const valign = words.spec.valign;
  const down = m.box ? (valign === 'top' ? 0 : valign === 'bottom' ? client - m.height : (client - m.height) / 2) : 0;
  return { x: box.x + border, y: box.y + border + down, w: width, h: m.height };
}

/** The host text-to-path call, typed as in `HostV1.text.toPath`. */
export type DrawTextToPath = (opts: { text: string; fontUrl: string; fontSize: number; features?: string[]; letterSpacing?: number; variations?: string[]; clusters?: boolean }) => Promise<{ d: string; clusters?: Array<{ start: number; d: string; x?: number }> }>;
/** Internal host facts, not a tool capability or a renderer-produced result. */
export type DrawStrikeMetrics = (fontUrl: string, variations?: string[]) => Promise<StrikeMetrics | null>;

/** One run's outline from its own origin, and its clusters when they were asked for. */
interface RunOutline { d: string; clusters?: Array<{ start: number; d: string }> }

const runFace = (face: DesignTextDrawRunV1['face']): string => JSON.stringify([face.family, face.weight, face.italic, face.file, face.variations ?? null]);

/**
 * Outline every laid-out run with the host's `text.toPath`, in the face file and axes
 * the measure chose, so the words travel as shapes and the drawing needs no font.
 *
 * Neighbouring runs of a line in one face are outlined as one stretch, as the measure
 * shaped them, and each run takes the clusters that start in it, moved to its own
 * origin. So the kern across a run boundary stays, and a ligature that crosses one
 * (`off{#cc0000|ice}`: the "fi" forms across the span) is drawn whole in the run it
 * starts in, which the measure gave its whole advance, while the next run starts at its
 * own first cluster. That is how Chromium places and paints such a ligature.
 * A stretch the host returns no clusters for, or shapes right to left, is outlined run
 * by run instead, as is a stretch the host cannot outline as a whole.
 *
 * Strike-through uses the same face instance's metrics. Underline needs only the size
 * and baseline; skip-ink reads each cluster's outline, so a host that returns no
 * clusters leaves the underline reported. A run the host cannot outline stays text.
 */
export async function outlineDesignDrawText(page: DesignDrawPage, toPath: DrawTextToPath, strikeMetrics?: DrawStrikeMetrics): Promise<void> {
  const metrics = new Map<string, Promise<StrikeMetrics | null>>();
  for (const op of page.ops) {
    const words = op.words, layout = words?.layout;
    if (!words || !layout) continue;
    const m = layout.measure;
    const features = [...(words.spec.ligatures === false || m.tracking !== 0 ? ['liga=0', 'clig=0'] : []), ...(words.spec.alternates ? ['salt=1'] : [])];
    const axesOf = (face: DesignTextDrawRunV1['face']) => (face.variations ? Object.entries(face.variations).map(([axis, value]) => `${axis}=${value}`) : undefined);
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const sizeOf = (run: DesignTextDrawRunV1) => (run.scale !== undefined ? r2(m.size * run.scale) : m.size);
    const shiftYOf = (run: DesignTextDrawRunV1) => (run.shift === 'sup' ? r2(-0.35 * m.size) : run.shift === 'sub' ? r2(0.2 * m.size) : 0);
    const outline = (text: string, face: DesignTextDrawRunV1['face'], clusters: boolean, fontSize = m.size) => {
      const variations = axesOf(face);
      return toPath({ text, fontUrl: face.file, fontSize, ...(features.length ? { features } : {}), ...(m.tracking ? { letterSpacing: m.tracking } : {}), ...(variations ? { variations } : {}), ...(clusters ? { clusters: true } : {}) });
    };
    /** A run outlined on its own; null when the host cannot outline the run. */
    const alone = async (run: DesignTextDrawRunV1, clusters: boolean): Promise<RunOutline | null> => {
      if (!run.text.trim()) return { d: '' };
      if (!run.face.file) return null;
      try {
        const shaped = await outline(run.text, run.face, clusters, sizeOf(run));
        const dy = shiftYOf(run);
        const d = dy ? translateTextPath(shaped.d, 0, dy) : shaped.d;
        if (shaped.d && !d) return null;
        return { d, ...(shaped.clusters ? { clusters: shaped.clusters } : {}) };
      } catch { return null; }
    };
    /**
     * A stretch of runs in one face outlined whole, each run given the clusters that start
     * in it, moved from the stretch's origin to the run's. Null when it cannot be split.
     */
    const whole = async (stretch: readonly DesignTextDrawRunV1[]): Promise<RunOutline[] | null> => {
      const text = stretch.map((run) => run.text).join('');
      const dy = shiftYOf(stretch[0]!);
      let shaped: Awaited<ReturnType<DrawTextToPath>>;
      try { shaped = await outline(text, stretch[0]!.face, true, sizeOf(stretch[0]!)); } catch { return null; }
      if (!shaped.clusters) return null;
      const out: RunOutline[] = stretch.map(() => ({ d: '', clusters: [] }));
      let k = 0, from = 0, pen = -Infinity;
      for (const cluster of [...shaped.clusters].sort((a, b) => a.start - b.start)) {
        if (!Number.isInteger(cluster.start) || cluster.start < 0 || cluster.start >= text.length) return null;
        // Right-to-left shaping puts a run's clusters outside its slot, which runs left to right.
        if (cluster.x !== undefined) { if (cluster.x < pen) return null; pen = cluster.x; }
        while (cluster.start >= from + stretch[k]!.text.length) from += stretch[k++]!.text.length;
        const d = translateTextPath(cluster.d, stretch[0]!.x - stretch[k]!.x, dy);
        if (cluster.d && !d) return null;
        out[k]!.d += d;
        out[k]!.clusters!.push({ start: cluster.start - from, d });
      }
      return out;
    };
    let decorated = false, missing = false;
    words.outlines = [];
    delete words.strikes;
    delete words.underlines;
    for (const line of layout.lines) {
      const row: Array<string | null> = [];
      const strikes: Array<DrawStrike | null> = [];
      const underlines: Array<DrawUnderline | null> = [];
      const bands: Array<ReturnType<typeof underlineGeometry>> = [];
      for (const run of line.runs) {
        const origin = op.box.x + line.x + run.x;
        const band = run.underline ? underlineGeometry(m.size, op.box.y + line.baseline) : null;
        if (run.underline && !band) decorated = true;
        bands.push(band);
        // Spaces carry the line with nothing to clear; a run that stays text draws its own.
        underlines.push(band && !run.text.trim() ? { y: band.y, height: band.height, spans: underlineSpans(origin, run.width, [], band.dilation) } : null);
        const variations = axesOf(run.face);
        let strike: DrawStrike | null = null;
        if (run.strike) {
          if (strikeMetrics && run.face.file) {
            const key = JSON.stringify([run.face.file, variations]);
            let hit = metrics.get(key);
            if (!hit) { hit = strikeMetrics(run.face.file, variations).catch(() => null); metrics.set(key, hit); }
            strike = strikeGeometry(await hit, m.size, run.width, op.box.y + line.baseline);
          }
          if (!strike) decorated = true;
        }
        strikes.push(strike);
      }
      const outlines: Array<RunOutline | null> = [];
      for (let a = 0; a < line.runs.length;) {
        let z = a + 1;
        while (
          z < line.runs.length
          && runFace(line.runs[z]!.face) === runFace(line.runs[a]!.face)
          && line.runs[z]!.scale === line.runs[a]!.scale
          && line.runs[z]!.shift === line.runs[a]!.shift
        ) z++;
        const stretch = line.runs.slice(a, z);
        const split = stretch.length > 1 && stretch[0]!.face.file && stretch.some((run) => run.text.trim()) ? await whole(stretch) : null;
        if (split) outlines.push(...split);
        else for (let k = a; k < z; k++) outlines.push(await alone(line.runs[k]!, !!bands[k]));
        a = z;
      }
      for (const [i, run] of line.runs.entries()) {
        const got = outlines[i];
        if (!got) { row.push(null); missing = true; continue; }
        row.push(got.d);
        const band = bands[i];
        if (band && run.text.trim()) {
          const gaps = underlineInkGaps(run.text, got.clusters, band);
          if (gaps) underlines[i] = { y: band.y, height: band.height, spans: underlineSpans(op.box.x + line.x + run.x, run.width, gaps, band.dilation) };
          else decorated = true;
        }
      }
      // Spaces hanging past the line end are fragments of their own with nothing to clear,
      // so their line runs on from the last run's, in each fragment's own ink. A strike
      // over them is not drawn yet.
      const hanging = line.hanging?.filter((run) => run.underline) ?? [];
      const last = line.runs.length - 1, band = hanging.length ? underlineGeometry(m.size, op.box.y + line.baseline) : null;
      if (hanging.length && (last < 0 || !band)) decorated = true;
      else if (band && row[last] !== null) {
        const ink = (run: { color?: string }) => (run.color && /^#[0-9a-fA-F]{3,8}$/.test(run.color) ? run.color : words.ink);
        const lastInk = ink(line.runs[last]!);
        const pieces = hanging.map((run) => ({ x: run.x - line.runs[last]!.x, width: run.width, ...(ink(run) !== lastInk ? { ink: ink(run) } : {}) }));
        underlines[last] = { y: band.y, height: band.height, spans: [...(underlines[last]?.spans ?? []), ...pieces] };
      }
      words.outlines.push(row);
      if (line.runs.some((run) => run.strike) || words.strikes) {
        words.strikes ??= words.outlines.slice(0, -1).map((r) => r.map(() => null));
        words.strikes.push(strikes);
      }
      if (line.runs.some((run) => run.underline) || hanging.length || words.underlines) {
        words.underlines ??= words.outlines.slice(0, -1).map((r) => r.map(() => null));
        words.underlines.push(underlines);
      }
    }
    if (decorated) page.findings.push({ id: op.id, feature: 'text-decoration' });
    if (missing) page.findings.push({ id: op.id, feature: 'text-unoutlined' });
  }
}

/**
 * Where CSS draws a picture inside its `<img>`: `object-fit` sizes it from its own size,
 * `object-position` shares out the room left over, the edges are snapped to whole pixels
 * as Chromium snaps a replaced element's content, and the framing zoom scales the result
 * about the anchor.
 */
export function pictureRect(picture: DrawPicture, natural: { width: number; height: number }): DrawBox {
  const a = picture.area, iw = natural.width, ih = natural.height;
  const contain = Math.min(a.w / iw, a.h / ih);
  const scale = picture.fit === 'cover' ? Math.max(a.w / iw, a.h / ih)
    : picture.fit === 'none' ? 1
    : picture.fit === 'scale-down' ? Math.min(1, contain)
    : contain;
  const w = picture.fit === 'fill' ? a.w : iw * scale, h = picture.fit === 'fill' ? a.h : ih * scale;
  const x = a.x + ((a.w - w) * picture.x) / 100, y = a.y + ((a.h - h) * picture.y) / 100;
  const left = Math.round(x), top = Math.round(y), right = Math.round(x + w), bottom = Math.round(y + h);
  const ox = a.x + (a.w * picture.x) / 100, oy = a.y + (a.h * picture.y) / 100;
  const z = picture.zoom;
  return { x: ox + (left - ox) * z, y: oy + (top - oy) * z, w: (right - left) * z, h: (bottom - top) * z };
}

/**
 * One repeat of a tiled picture and the steps the repeats take, as CSS lays a background
 * out: the repeat is `tile.width` wide (the picture's own width when 0) with its height
 * following the picture's shape, `x` and `y` share out the room left over to place it, and
 * it repeats along the tile's axis.
 */
export function pictureTile(picture: DrawPicture, natural: { width: number; height: number }): { rect: DrawBox; repeatX: boolean; repeatY: boolean } {
  const a = picture.area, tile = picture.tile!;
  const w = tile.width > 0 ? tile.width : natural.width;
  const h = (natural.height * w) / natural.width;
  return {
    rect: { x: a.x + ((a.w - w) * picture.x) / 100, y: a.y + ((a.h - h) * picture.y) / 100, w, h },
    repeatX: tile.axis !== 'y', repeatY: tile.axis !== 'x',
  };
}

/** What a host knows about a picture once it has resolved the reference. */
export interface DrawPictureInfo {
  /** The picture's own size, in CSS px. */
  width: number;
  height: number;
  /** `motion` for an animation or a video, `audio` for sound, a still picture otherwise. */
  media?: 'still' | 'motion' | 'audio';
}

/** A placement the renderer settles from the picture's own size, not from the box alone. */
function needsNaturalSize(picture: DrawPicture): boolean {
  // A repeat's height follows the picture's shape, and its width does too when the row gives none.
  if (picture.tile) return true;
  const anchor = (p: number) => p === 0 || p === 50 || p === 100;
  return picture.fit === 'none' || picture.fit === 'scale-down' || !anchor(picture.x) || !anchor(picture.y);
}

/**
 * Give every picture its own size from the host, and settle what the renderer does with
 * media that is not a still picture: an animation or a video is reported and not drawn,
 * and a row whose asset is sound leaves no mark at all, as on the canvas. A picture whose
 * placement needs its size and cannot be described is reported.
 */
export async function describeDesignDrawPictures(page: DesignDrawPage, describe: (ref: string) => Promise<DrawPictureInfo | null>): Promise<void> {
  const settle = async (op: DrawOp): Promise<boolean> => {
    const picture = op.picture;
    if (!picture) return true;
    let info: DrawPictureInfo | null;
    try { info = await describe(picture.ref); } catch { info = null; }
    if (info?.media === 'audio') return false;
    if (info?.media === 'motion') {
      delete op.picture;
      page.findings.push({ id: op.id, feature: 'image-motion' });
    } else if (info && info.width > 0 && info.height > 0) picture.natural = { width: info.width, height: info.height };
    else if (needsNaturalSize(picture)) page.findings.push({ id: op.id, feature: 'image-unsized' });
    return true;
  };
  // A board's picture that is sound draws nothing, and the board still paints.
  if (page.frame && !(await settle(page.frame))) delete page.frame.picture;
  const kept: DrawOp[] = [];
  for (const op of page.ops) if (await settle(op)) kept.push(op);
  page.ops = kept;
}
