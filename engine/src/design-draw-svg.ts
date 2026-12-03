// SPDX-License-Identifier: MPL-2.0
import type { TextReportBuilder } from './export-text-report.ts';
/**
 * Drawing operations written as SVG (plan 295, phase 3, P3a).
 *
 * The first consumer of `design-draw.ts`. It writes exactly the markup
 * `framePreviewSvg` wrote from the rows before, so the preview's own tests prove the
 * operations carry everything the preview drew. Everything is XML-escaped, because
 * row text is document-controlled, and the drawing points at no external resource of its
 * own: the one href in it is the one the caller returns from `assetHref`.
 *
 * Pure: no DOM, no clock, no network, no filesystem, no randomness.
 */
import { AVERAGE_GLYPH_EM } from './deck-compile.ts';
import type { DesignTextRunV1 } from './design-text.ts';
import { paddingArea, pictureRect, pictureTile, type DesignDrawPage, type DrawArea, type DrawBox, type DrawClip, type DrawImageOp, type DrawOp, type DrawPaint, type DrawPicture, type DrawPose, type DrawShadow, type DrawShape, type DrawShapeOp, type DrawStroke, type DrawTextOp, type DrawWords } from './design-draw.ts';
import { toSvgPathData } from './geom/path.ts';
import { translateTextPath } from './text-spacing.ts';
import { outlineAreaContour, strokeCentreArea, strokeRing, strokeRingContours } from './design-stroke.ts';

export interface DesignDrawSvgOpts {
  textReport?: TextReportBuilder;
  /** Turns an image reference into something an `image` element can draw. */
  assetHref: (ref: string) => string | undefined;
  /** The family a text block draws in, from its authored font (a slot, a family or empty). */
  family: (font: string) => string;
  /** The family a `mono` run draws in. */
  mono: string;
  /** Drawn for an image whose reference cannot be resolved; empty draws nothing. */
  missingImage?: (op: DrawImageOp) => string;
  /** Decimal places for path coordinates. Two when absent. */
  pathDecimals?: number;
}

export function svgEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function round2(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/**
 * A gradient stop's offset or opacity to four places, as the browser holds the stop:
 * Design writes its CSS stops to a hundredth of a percent (`gradientSpecToCss`) and
 * their alpha as eight-bit hex, and four places keep both. Two places moved a baked
 * OKLab stop at 12.5% to 13%, 1.8 px on a 360 px box. The PDF writer keeps four too.
 */
function round4(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 10000) / 10000 : 0;
}

/**
 * CSS's `ellipse farthest-corner` radius in the box's own units: the square root of one
 * half (`radial-gradient` in `gradientSpecToCss`), to seven places. Written as 0.71 the
 * ramp sat 0.84 levels from the browser's on the fidelity radial.
 */
const FARTHEST_CORNER = Math.round(Math.SQRT1_2 * 1e7) / 1e7;

/** The `preserveAspectRatio` one Design `fit` asks for. */
function aspect(fit: string): string {
  if (fit === 'cover') return 'xMidYMid slice';
  if (fit === 'fill') return 'none';
  return 'xMidYMid meet';
}

/** SVG text anchor and the x it is placed at, for one alignment inside a box. */
function anchorOf(align: string, x: number, w: number): { anchor: string; x: number } {
  if (align === 'center') return { anchor: 'middle', x: round2(x + w / 2) };
  if (align === 'right') return { anchor: 'end', x: round2(x + w) };
  return { anchor: 'start', x: round2(x) };
}

/**
 * The y of the first baseline inside a box, for one vertical alignment. Each line is
 * `lineHeight` of the size tall with its glyphs centred in it, as a CSS line box sets
 * them; a block taller than the box starts above it under `middle` and `bottom`, as
 * Design's flex box places the block.
 */
export function firstBaseline(valign: string, y: number, h: number, fontSize: number, lines: number, lineHeight: number): number {
  const line = fontSize * lineHeight;
  const block = lines * line;
  const ascent = (line - fontSize) / 2 + fontSize * 0.8;
  if (valign === 'middle') return round2(y + (h - block) / 2 + ascent);
  if (valign === 'bottom') return round2(y + h - block + ascent);
  return round2(y + ascent);
}

/** A 32-bit FNV-1a hash in base 36, for an id derived from the content it labels. */
function contentId(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * The turn and the mirror about the box centre. Design composes them `rotate() scale()`
 * with the origin at the centre, so the artwork turns over in place; SVG needs the two
 * translations that move the origin there and back.
 */
export function poseTransform(box: DrawBox, rot: number, flipH: boolean, flipV: boolean): string {
  const cx = round2(box.x + box.w / 2);
  const cy = round2(box.y + box.h / 2);
  const parts = [`translate(${cx} ${cy})`];
  if (rot !== 0) parts.push(`rotate(${round2(rot)})`);
  if (flipH || flipV) parts.push(`scale(${flipH ? -1 : 1} ${flipV ? -1 : 1})`);
  parts.push(`translate(${round2(-cx)} ${round2(-cy)})`);
  return parts.join(' ');
}

interface WrapState {
  box: DrawBox; opacity: number; pose?: DrawPose;
  clip?: DrawClip; blend?: string; shadow?: DrawShadow; blur?: number; outline?: Exclude<DrawShape, { kind: 'path' }>;
}

function opacityAttr(op: { opacity: number }): string {
  return op.opacity !== 100 ? ` opacity="${round2(Math.max(0, Math.min(100, op.opacity)) / 100)}"` : '';
}

/** A shape's outline at `box`, as markup with `paint` attributes. */
function outlineSvg(shape: Exclude<DrawShape, { kind: 'path' }>, box: DrawBox, paint: string): string {
  // Corners that differ from one another (a per-side stroke's edges) are a path of their own.
  if (shape.kind === 'rect' && shape.corners) return `<path d="${toSvgPathData([outlineAreaContour({ box, shape })], 2)}" ${paint}/>`;
  if (shape.kind === 'ellipse') {
    return `<ellipse cx="${round2(box.x + box.w / 2)}" cy="${round2(box.y + box.h / 2)}" rx="${round2(box.w / 2)}" ry="${round2(box.h / 2)}" ${paint}/>`;
  }
  return `<rect x="${round2(box.x)}" y="${round2(box.y)}" width="${round2(box.w)}" height="${round2(box.h)}"`
    + (shape.radius > 0 ? ` rx="${round2(shape.radius)}"` : '') + ` ${paint}/>`;
}

function colorPaint(prefix: 'fill' | 'stroke' | 'flood', color: string, opacity: number | undefined): string {
  return ` ${prefix}${prefix === 'flood' ? '-color' : ''}="${svgEscape(color)}"` + (opacity !== undefined && opacity < 1 ? ` ${prefix}-opacity="${round2(opacity)}"` : '');
}

/**
 * The opacity and pose of one operation as a group around it, and, when the compile
 * carried effects, its clip, blend, shadow and layer blur. CSS applies an element's
 * filter, then its clip, then its opacity, then blends the result: the clip, opacity
 * and blend sit on an outer group in page coordinates, and the pose and filters on an
 * inner group. Ids hash their own definitions, so two drawings share an id only when
 * they share the definition.
 */
export function wrapOp(op: WrapState, inner: string): string {
  if (!op.clip && !op.blend && !op.shadow && !op.blur) {
    const attrs = opacityAttr(op) + (op.pose ? ` transform="${poseTransform(op.box, op.pose.rot, op.pose.flipH, op.pose.flipV)}"` : '');
    return attrs ? `<g${attrs}>${inner}</g>` : inner;
  }
  const defs: string[] = [];
  const box = op.box;
  let body = inner;
  const shadow = op.shadow;
  if (shadow?.target === 'box' && op.outline) {
    // CSS box-shadow: the outline, offset and blurred with sigma half the blur, drawn only outside the box.
    const sigma = shadow.blur / 2, reach = sigma * 3;
    const region = { x: Math.min(box.x, box.x + shadow.dx) - reach, y: Math.min(box.y, box.y + shadow.dy) - reach, w: box.w + Math.abs(shadow.dx) + reach * 2, h: box.h + Math.abs(shadow.dy) + reach * 2 };
    const units = `x="${round2(region.x)}" y="${round2(region.y)}" width="${round2(region.w)}" height="${round2(region.h)}"`;
    const blur = `<filter filterUnits="userSpaceOnUse" ${units} color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${round2(sigma)}"/></filter>`;
    const blurId = `bs${contentId(blur)}`;
    const mask = `<mask maskUnits="userSpaceOnUse" ${units}><rect ${units} fill="#ffffff"/>${outlineSvg(op.outline, box, 'fill="#000000"')}</mask>`;
    const maskId = `bm${contentId(mask)}`;
    defs.push(blur.replace('<filter ', `<filter id="${blurId}" `), mask.replace('<mask ', `<mask id="${maskId}" `));
    const offset = { ...box, x: box.x + shadow.dx, y: box.y + shadow.dy };
    body = `<g mask="url(#${maskId})">${outlineSvg(op.outline, offset, `${colorPaint('fill', shadow.color, shadow.opacity).trim()} filter="url(#${blurId})"`)}</g>${body}`;
  }
  // CSS blur() and drop-shadow() take their value as the Gaussian sigma; blur runs first.
  const drop = shadow?.target === 'content' ? shadow : undefined;
  let filterAttr = '';
  if (drop || op.blur) {
    const reach = 3 * ((op.blur ?? 0) + (drop?.blur ?? 0)) + Math.max(Math.abs(drop?.dx ?? 0), Math.abs(drop?.dy ?? 0)) + 2;
    const units = `x="${round2(box.x - reach)}" y="${round2(box.y - reach)}" width="${round2(box.w + reach * 2)}" height="${round2(box.h + reach * 2)}"`;
    const steps = (op.blur ? `<feGaussianBlur in="SourceGraphic" stdDeviation="${round2(op.blur)}" result="blurred"/>` : '')
      + (drop ? `<feDropShadow${op.blur ? ' in="blurred"' : ''} dx="${round2(drop.dx)}" dy="${round2(drop.dy)}" stdDeviation="${round2(drop.blur)}"${colorPaint('flood', drop.color, drop.opacity)}/>` : '');
    const filter = `<filter filterUnits="userSpaceOnUse" ${units} color-interpolation-filters="sRGB">${steps}</filter>`;
    const id = `fx${contentId(filter)}`;
    defs.push(filter.replace('<filter ', `<filter id="${id}" `));
    filterAttr = ` filter="url(#${id})"`;
  }
  const innerAttrs = (op.pose ? ` transform="${poseTransform(box, op.pose.rot, op.pose.flipH, op.pose.flipV)}"` : '') + filterAttr;
  const posed = innerAttrs ? `<g${innerAttrs}>${body}</g>` : body;
  let clipAttr = '';
  if (op.clip) {
    const clip = `<clipPath clipPathUnits="userSpaceOnUse"><polygon points="${op.clip.points.map(([x, y]) => `${round2(x)},${round2(y)}`).join(' ')}"/></clipPath>`;
    const id = `cp${contentId(clip)}`;
    defs.push(clip.replace('<clipPath ', `<clipPath id="${id}" `));
    clipAttr = ` clip-path="url(#${id})"`;
  }
  const outer = opacityAttr(op) + (op.blend ? ` style="mix-blend-mode:${svgEscape(op.blend)}"` : '') + clipAttr;
  return `<g${outer}><defs>${defs.join('')}</defs>${posed}</g>`;
}

/** A gradient as its definition and the `url(#id)` paint; the id hashes the definition. */
function gradient(paint: Exclude<DrawPaint, { kind: 'color' }>): { defs: string; paint: string } {
  const stops = paint.stops.map((s) => `<stop offset="${round4(s.offset)}" stop-color="${s.color}"`
    + (s.opacity < 1 ? ` stop-opacity="${round4(s.opacity)}"` : '') + '/>').join('');
  const tag = paint.kind === 'linear' ? 'linearGradient' : 'radialGradient';
  const head = paint.kind === 'linear'
    ? `<linearGradient gradientUnits="userSpaceOnUse" x1="${round2(paint.x1)}" y1="${round2(paint.y1)}" x2="${round2(paint.x2)}" y2="${round2(paint.y2)}"`
    : `<radialGradient cx="0.5" cy="0.5" r="${FARTHEST_CORNER}"`;
  const body = `${head}>${stops}</${tag}>`;
  const id = `lg${contentId(body)}`;
  return { defs: `<defs>${body.replace(`<${tag} `, `<${tag} id="${id}" `)}</defs>`, paint: `url(#${id})` };
}

/**
 * A gradient over words, in page coordinates, so every run of the block shares one ramp.
 * A box's radial form is written in the units of the shape it fills, which for words
 * would be each run's own bounds; here the same ellipse is placed on the text block.
 */
function wordsGradient(paint: Exclude<DrawPaint, { kind: 'color' }>, block: DrawBox): { defs: string; paint: string } {
  if (paint.kind === 'linear') return gradient(paint);
  const stops = paint.stops.map((s) => `<stop offset="${round4(s.offset)}" stop-color="${s.color}"`
    + (s.opacity < 1 ? ` stop-opacity="${round4(s.opacity)}"` : '') + '/>').join('');
  const body = `<radialGradient gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"`
    + ` gradientTransform="translate(${round2(block.x + block.w / 2)} ${round2(block.y + block.h / 2)}) scale(${round4(block.w * FARTHEST_CORNER)} ${round4(block.h * FARTHEST_CORNER)})">${stops}</radialGradient>`;
  const id = `lg${contentId(body)}`;
  return { defs: `<defs>${body.replace('<radialGradient ', `<radialGradient id="${id}" `)}</defs>`, paint: `url(#${id})` };
}

function strokeAttrs(stroke: DrawStroke | undefined): string {
  if (!stroke) return '';
  let out = `${colorPaint('stroke', stroke.color, stroke.opacity)} stroke-width="${round2(stroke.width)}"`;
  if (stroke.cap !== undefined) out += ` stroke-linecap="${svgEscape(stroke.cap)}"`;
  if (stroke.join !== undefined) out += ` stroke-linejoin="${svgEscape(stroke.join)}"`;
  if (stroke.dash) out += ` stroke-dasharray="${round2(stroke.dash[0])} ${round2(stroke.dash[1])}"`;
  return out;
}

function rectOrEllipse(op: DrawShapeOp, fill: string, stroke: DrawStroke | undefined, fillOpacity?: number): string {
  const box = op.box;
  if (op.shape.kind !== 'path' && (stroke?.sides || stroke?.align === 'center' || stroke?.align === 'outside')) {
    // Design's centred, outside or per-side border: the fill covers the box inside the
    // stroke's inner edge, a uniform stroke runs along its centre line, and per-side
    // widths paint the ring between the two edges.
    const fillPaint = `fill="${fill}"${fillOpacity !== undefined && fillOpacity < 1 ? ` fill-opacity="${round2(fillOpacity)}"` : ''}`;
    // An inside border paints over a fill that covers the whole box, as CSS clips it to the border box.
    const area = stroke.align === 'center' || stroke.align === 'outside' ? paddingArea(box, op.shape, stroke) : { box, shape: op.shape };
    const under = fill === 'none' || area.box.w <= 0 || area.box.h <= 0 ? '' : outlineSvg(area.shape, area.box, fillPaint);
    if (stroke.sides) {
      const ring = strokeRing(box, op.shape, stroke.align ?? 'inside', stroke.sides);
      return under + `<path d="${toSvgPathData(strokeRingContours(ring), 2)}" fill-rule="evenodd"${colorPaint('fill', stroke.color, stroke.opacity)}/>`;
    }
    const centre = strokeCentreArea(box, op.shape, stroke.align ?? 'inside', stroke.width);
    return under + outlineSvg(centre.shape, centre.box, `fill="none"${strokeAttrs(stroke)}`);
  }
  if (stroke?.align === 'inside' && op.shape.kind !== 'path') {
    // A CSS border: the fill covers the whole box and the stroke's centre line runs half
    // its width inside the edge, following the corner radius less that half width.
    const half = stroke.width / 2;
    const inner = { x: box.x + half, y: box.y + half, w: Math.max(0, box.w - stroke.width), h: Math.max(0, box.h - stroke.width) };
    const innerShape: Exclude<DrawShape, { kind: 'path' }> = op.shape.kind === 'ellipse' ? op.shape : { kind: 'rect', radius: Math.max(0, op.shape.radius - half) };
    const under = fill === 'none' ? '' : outlineSvg(op.shape, box, `fill="${fill}"${fillOpacity !== undefined && fillOpacity < 1 ? ` fill-opacity="${round2(fillOpacity)}"` : ''}`);
    return under + outlineSvg(innerShape, inner, `fill="none"${strokeAttrs(stroke)}`);
  }
  const paint = `fill="${fill}"${fillOpacity !== undefined && fillOpacity < 1 ? ` fill-opacity="${round2(fillOpacity)}"` : ''}${strokeAttrs(stroke)}`;
  if (op.shape.kind === 'ellipse') {
    return `<ellipse cx="${round2(box.x + box.w / 2)}" cy="${round2(box.y + box.h / 2)}"`
      + ` rx="${round2(box.w / 2)}" ry="${round2(box.h / 2)}" ${paint}/>`;
  }
  const rx = op.shape.kind === 'rect' ? op.shape.radius : 0;
  return `<rect x="${round2(box.x)}" y="${round2(box.y)}" width="${round2(box.w)}" height="${round2(box.h)}"`
    + (rx > 0 ? ` rx="${round2(rx)}"` : '') + ` ${paint}/>`;
}

function shapeSvg(op: DrawShapeOp, opts: DesignDrawSvgOpts): string {
  if (op.shape.kind === 'path') {
    if (!op.shape.contours.length) return '';
    const first = op.fills[0]?.kind === 'color' ? op.fills[0] : undefined;
    const fill = first ? svgEscape(first.color) : 'none';
    const rule = op.shape.evenOdd ? ' fill-rule="evenodd"' : '';
    const fade = first?.opacity !== undefined && first.opacity < 1 ? ` fill-opacity="${round2(first.opacity)}"` : '';
    const d = svgEscape(toSvgPathData(op.shape.contours, opts.pathDecimals ?? 2));
    const s = op.stroke;
    if (s && (s.align === 'inside' || s.align === 'outside')) {
      // SVG strokes only centred: twice the width, clipped to the shape for inside and to
      // everything but the shape for outside, as the canvas draws the stroke.
      const b = op.box, m = Math.max(b.w, b.h) + s.width * 8 + 1;
      const frame = `M${round2(b.x - m)} ${round2(b.y - m)}H${round2(b.x + b.w + m)}V${round2(b.y + b.h + m)}H${round2(b.x - m)}Z `;
      const clip = `<clipPath clipPathUnits="userSpaceOnUse"><path d="${s.align === 'outside' ? frame + d : d}" clip-rule="${s.align === 'outside' || op.shape.evenOdd ? 'evenodd' : 'nonzero'}"/></clipPath>`;
      const id = `sk${contentId(clip)}`;
      return `<defs>${clip.replace('<clipPath ', `<clipPath id="${id}" `)}</defs><path d="${d}" fill="${fill}"${fade}${rule}/>`
        + `<path d="${d}" fill="none"${strokeAttrs({ ...s, width: s.width * 2 })} clip-path="url(#${id})"/>`;
    }
    return `<path d="${d}" fill="${fill}"${fade}${rule}${strokeAttrs(s)}/>`;
  }
  const last = op.fills[op.fills.length - 1];
  if (last && last.kind !== 'color') {
    const g = gradient(last);
    const first = op.fills[0];
    const ringed = !!op.stroke && (!!op.stroke.sides || op.stroke.align === 'center' || op.stroke.align === 'outside');
    const area = ringed && (op.stroke!.align === 'center' || op.stroke!.align === 'outside') ? paddingArea(op.box, op.shape, op.stroke) : ringed ? { box: op.box, shape: op.shape } : null;
    const under = op.fills.length > 1 && first?.kind === 'color'
      ? area ? (area.box.w > 0 && area.box.h > 0 ? outlineSvg(area.shape, area.box, `fill="${svgEscape(first.color)}"${first.opacity !== undefined && first.opacity < 1 ? ` fill-opacity="${round2(first.opacity)}"` : ''}`) : '')
        : rectOrEllipse(op, svgEscape(first.color), undefined, first.opacity)
      : '';
    return `${g.defs}${under}${rectOrEllipse(op, g.paint, op.stroke)}`;
  }
  return rectOrEllipse(op, last ? svgEscape(last.color) : 'none', op.stroke, last?.opacity);
}

function imageSvg(op: DrawImageOp, opts: DesignDrawSvgOpts): string {
  const href = op.ref ? opts.assetHref(op.ref) : undefined;
  if (!href) return opts.missingImage?.(op) ?? '';
  const box = op.box;
  return `<image x="${round2(box.x)}" y="${round2(box.y)}" width="${round2(box.w)}" height="${round2(box.h)}"`
    + ` href="${svgEscape(href)}" preserveAspectRatio="${aspect(op.fit)}"/>`;
}

/**
 * One run of a styled line. A run with no style of its own is bare text in its line's
 * `tspan`, so a plain row draws its words exactly as before.
 */
function runSpan(run: DesignTextRunV1, mono: string): string {
  const attrs: string[] = [];
  const weight = run.weight ?? (run.bold ? 700 : undefined);
  if (weight !== undefined) attrs.push(`font-weight="${round2(weight)}"`);
  if (run.italic) attrs.push('font-style="italic"');
  const deco = [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  if (deco) attrs.push(`text-decoration="${deco}"`);
  if (run.color && /^#[0-9a-fA-F]{3,8}$/.test(run.color)) attrs.push(`fill="${svgEscape(run.color)}"`);
  if (run.font === 'mono') attrs.push(`font-family="${svgEscape(mono)}"`);
  return attrs.length > 0 ? `<tspan ${attrs.join(' ')}>${svgEscape(run.text)}</tspan>` : svgEscape(run.text);
}

function textSvg(op: DrawTextOp, opts: DesignDrawSvgOpts): string {
  const box = op.box;
  const rect = (paint: string): string => `<rect x="${round2(box.x)}" y="${round2(box.y)}" width="${round2(box.w)}" height="${round2(box.h)}" fill="${paint}"/>`;
  const lead = op.fills.map((fill) => {
    if (fill.kind === 'color') return rect(svgEscape(fill.color));
    const g = gradient(fill);
    return `${g.defs}${rect(g.paint)}`;
  }).join('');
  const t = op.text;
  if (!t) return lead;
  // SVG folds leading spaces, so a styled line's indent is an offset on its first line.
  const { anchor, x } = anchorOf(t.align, t.inner.x, t.inner.w);
  const baseline = firstBaseline(t.valign, t.inner.y, t.inner.h, t.size, t.lines.length, t.lineHeight);
  let out = `<text x="${x}" y="${baseline}" font-family="${svgEscape(opts.family(t.font))}" font-size="${round2(t.size)}"`
    + ` fill="${svgEscape(t.ink)}" text-anchor="${anchor}"`
    + (t.weight > 0 ? ` font-weight="${round2(t.weight)}"` : '') + '>';
  t.lines.forEach((runs, i) => {
    const dx = (t.indents[i] ?? 0) * t.size * AVERAGE_GLYPH_EM;
    out += `<tspan x="${x}"${dx > 0 ? ` dx="${round2(dx)}"` : ''}${i > 0 ? ` dy="${round2(t.size * t.lineHeight)}"` : ''}>`;
    for (const run of runs) out += runSpan(run, opts.mono);
    out += '</tspan>';
  });
  out += '</text>';
  // The box clips its words where Design's does. A nested viewport clips without an id,
  // so a drawing mounted many times in one document clips every copy.
  const clip = `<svg x="${round2(box.x)}" y="${round2(box.y)}" width="${round2(box.w)}" height="${round2(box.h)}"`
    + ` viewBox="${round2(box.x)} ${round2(box.y)} ${round2(box.w)} ${round2(box.h)}" overflow="hidden">${out}</svg>`;
  return `${lead}${clip}`;
}

/**
 * A text block laid out by `drawDesignText`, as positioned runs in their own faces.
 * The canvas clips a box's content to its padding box (`overflow: hidden` with the
 * border inside), so the words are clipped to the box less its border, following the
 * corner radius. A `text` shadow (CSS text-shadow, sigma half the blur) follows the words only.
 */
function wordsSvg(op: DrawOp, words: DrawWords, opts: DesignDrawSvgOpts): string {
  const layout = words.layout;
  if (!layout?.lines.length) return '';
  const m = layout.measure;
  const box = op.box;
  const border = op.op === 'shape' && op.stroke?.align === 'inside' ? Math.min(op.stroke.width, box.w / 2, box.h / 2) : 0;
  let inner = { x: box.x + border, y: box.y + border, w: Math.max(0, box.w - border * 2), h: Math.max(0, box.h - border * 2) };
  let shape: Exclude<DrawShape, { kind: 'path' }> = op.op === 'shape' && op.shape.kind === 'ellipse' ? { kind: 'ellipse' }
    : { kind: 'rect', radius: op.op === 'shape' && op.shape.kind === 'rect' ? Math.max(0, op.shape.radius - border) : 0 };
  if (op.op === 'shape' && op.shape.kind !== 'path' && op.stroke && (op.stroke.sides || op.stroke.align === 'center' || op.stroke.align === 'outside')) {
    ({ box: inner, shape } = paddingArea(box, op.shape, op.stroke));
  }
  const features = [
    ...(words.spec.ligatures === false || m.tracking !== 0 ? ['"liga" 0', '"clig" 0'] : []),
    ...(words.spec.alternates ? ['"salt" 1'] : []),
  ];
  const style = `white-space:pre${features.length ? `;font-feature-settings:${features.join(', ')}` : ''}`;
  let text = `<text font-size="${round2(m.size)}" style="${svgEscape(style)}"${m.tracking ? ` letter-spacing="${round2(m.tracking)}"` : ''}>`;
  let shapes = '', live = false;
  // A gradient fills every run, underline and strike in place of its ink, as the canvas
  // shows its text block's background through them. The outline is the browser's text
  // stroke: outside, a stroke twice as wide under the fill; centred, the stroke over the fill.
  const ramp = words.paint && words.block ? wordsGradient(words.paint, words.block) : null;
  const inkPaint = (ink: string): string => (ramp ? ` fill="${ramp.paint}"` : colorPaint('fill', ink, ink === words.ink ? words.inkOpacity : undefined));
  const edge = words.stroke;
  const edgeAttrs = edge ? `${colorPaint('stroke', edge.color, edge.opacity)} stroke-width="${round2(edge.outside ? edge.width * 2 : edge.width)}"` : '';
  layout.lines.forEach((line, li) => {
    line.runs.forEach((run, ri) => {
      const outline = words.outlines?.[li]?.[ri];
      if (run.text.trim()) opts.textReport?.add({ asked: run.face.family, drawn: run.face.family, how: outline != null ? 'outlined' : 'live' });
      if (outline !== undefined && outline !== null) {
        const ink = run.color && /^#[0-9a-fA-F]{3,8}$/.test(run.color) ? run.color : words.ink;
        // CSS paints an underline before its run's glyphs and a strike after them. A hanging
        // space in another ink is a later fragment, so its pieces follow.
        const underline = words.underlines?.[li]?.[ri];
        const under = (own: boolean) => {
          if (underline) for (const span of underline.spans) {
            const paint = span.ink ?? ink;
            if (span.width > 0 && (span.ink === undefined) === own) shapes += `<rect x="${round2(box.x + line.x + run.x + span.x)}" y="${round2(box.y + line.baseline + underline.y)}" width="${round2(span.width)}" height="${round2(underline.height)}"${inkPaint(paint)}/>`;
          }
        };
        under(true);
        if (outline && (ramp || edge)) {
          // In page coordinates, so the gradient is the block's and not the run's own.
          const d = svgEscape(translateTextPath(outline, round2(box.x + line.x + run.x), round2(box.y + line.baseline)));
          if (edge?.outside) shapes += `<path d="${d}" fill="none"${edgeAttrs}/><path d="${d}"${inkPaint(ink)}/>`;
          else shapes += `<path d="${d}"${inkPaint(ink)}${edgeAttrs}/>`;
        } else if (outline) {
          shapes += `<path transform="translate(${round2(box.x + line.x + run.x)} ${round2(box.y + line.baseline)})" d="${svgEscape(outline)}"${colorPaint('fill', ink, ink === words.ink ? words.inkOpacity : undefined)}/>`;
        }
        const strike = words.strikes?.[li]?.[ri];
        if (strike && strike.width > 0) shapes += `<rect x="${round2(box.x + line.x + run.x)}" y="${round2(box.y + line.baseline + strike.y)}" width="${round2(strike.width)}" height="${round2(strike.height)}"${inkPaint(ink)}/>`;
        under(false);
        return;
      }
      if (!run.text) return;
      live = true;
      const deco = [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ');
      const ink = run.color && /^#[0-9a-fA-F]{3,8}$/.test(run.color) ? run.color : words.ink;
      const shiftY = run.shift === 'sup' ? -0.35 * m.size : run.shift === 'sub' ? 0.2 * m.size : 0;
      const runFontSize = run.scale !== undefined ? ` font-size="${round2(m.size * run.scale)}"` : '';
      text += `<tspan x="${round2(box.x + line.x + run.x)}" y="${round2(box.y + line.baseline + shiftY)}"${runFontSize} font-family="${svgEscape(run.face.family)}"`
        + ` font-weight="${run.face.weight}"${run.face.italic ? ' font-style="italic"' : ''}${inkPaint(ink)}${edgeAttrs}${edge?.outside ? ' paint-order="stroke"' : ''}`
        + `${deco ? ` text-decoration="${deco}"` : ''}>${svgEscape(run.text)}</tspan>`;
    });
  });
  text = (ramp ? ramp.defs : '') + shapes + (live ? `${text}</text>` : '');
  const defs: string[] = [];
  const shadow = op.shadow?.target === 'text' ? op.shadow : undefined;
  if (shadow) {
    const reach = 3 * (shadow.blur / 2) + Math.max(Math.abs(shadow.dx), Math.abs(shadow.dy)) + 2;
    const filter = `<filter filterUnits="userSpaceOnUse" x="${round2(box.x - reach)}" y="${round2(box.y - reach)}" width="${round2(box.w + reach * 2)}" height="${round2(box.h + reach * 2)}" color-interpolation-filters="sRGB">`
      + `<feDropShadow dx="${round2(shadow.dx)}" dy="${round2(shadow.dy)}" stdDeviation="${round2(shadow.blur / 2)}"${colorPaint('flood', shadow.color, shadow.opacity)}/></filter>`;
    const id = `ts${contentId(filter)}`;
    defs.push(filter.replace('<filter ', `<filter id="${id}" `));
    text = `<g filter="url(#${id})">${text}</g>`;
  }
  const clip = `<clipPath clipPathUnits="userSpaceOnUse">${outlineSvg(shape, inner, 'fill="#000000"')}</clipPath>`;
  const clipId = `tc${contentId(clip)}`;
  defs.push(clip.replace('<clipPath ', `<clipPath id="${clipId}" `));
  return `<defs>${defs.join('')}</defs><g clip-path="url(#${clipId})">${text}</g>`;
}

function areaClip(area: DrawArea, inner: string): string {
  const clip = `<clipPath clipPathUnits="userSpaceOnUse">${outlineSvg(area.shape, area.box, 'fill="#000000"')}</clipPath>`;
  const id = `pc${contentId(clip)}`;
  return `<defs>${clip.replace('<clipPath ', `<clipPath id="${id}" `)}</defs><g clip-path="url(#${id})">${inner}</g>`;
}

/**
 * A picture the way Design draws one. With the picture's own size the placement is exact;
 * without it `preserveAspectRatio` gives the same answer for contain, cover and fill at
 * the 0, 50 and 100 percent anchors, and the nearest of those otherwise.
 */
function pictureSvg(op: DrawOp, picture: DrawPicture, opts: DesignDrawSvgOpts): string {
  const href = opts.assetHref(picture.ref);
  if (!href) return opts.missingImage?.({ id: op.id, box: picture.area, opacity: 100, op: 'image', ref: picture.ref, fit: picture.fit, label: picture.label }) ?? '';
  let image: string;
  if (picture.tile) {
    // A real pattern: one repeat of the picture, stepped along the axes it repeats on.
    // Along an axis it does not repeat on, the cell is as long as the area, so the next
    // copy falls outside the area. The picture is embedded as it came, so a vector one stays vector.
    if (!picture.natural) return '';
    const t = pictureTile(picture, picture.natural), a = picture.area;
    const pattern = `<pattern patternUnits="userSpaceOnUse" x="${round2(t.rect.x)}" y="${round2(t.rect.y)}"`
      + ` width="${round2(t.repeatX ? t.rect.w : Math.max(t.rect.w, a.w))}" height="${round2(t.repeatY ? t.rect.h : Math.max(t.rect.h, a.h))}">`
      + `<image x="0" y="0" width="${round2(t.rect.w)}" height="${round2(t.rect.h)}" href="${svgEscape(href)}" preserveAspectRatio="none"/></pattern>`;
    const id = `pt${contentId(pattern)}`;
    image = `<defs>${pattern.replace('<pattern ', `<pattern id="${id}" `)}</defs>`
      + `<rect x="${round2(a.x)}" y="${round2(a.y)}" width="${round2(a.w)}" height="${round2(a.h)}" fill="url(#${id})"/>`;
  } else if (picture.natural) {
    const r = pictureRect(picture, picture.natural);
    image = `<image x="${round2(r.x)}" y="${round2(r.y)}" width="${round2(r.w)}" height="${round2(r.h)}" href="${svgEscape(href)}" preserveAspectRatio="none"/>`;
  } else {
    const a = picture.area, z = picture.zoom;
    const ox = a.x + (a.w * picture.x) / 100, oy = a.y + (a.h * picture.y) / 100;
    const at = (p: number) => (p < 25 ? 'Min' : p > 75 ? 'Max' : 'Mid');
    const ratio = picture.fit === 'fill' ? 'none' : `x${at(picture.x)}Y${at(picture.y)} ${picture.fit === 'cover' ? 'slice' : 'meet'}`;
    image = `<image x="${round2(ox + (a.x - ox) * z)}" y="${round2(oy + (a.y - oy) * z)}" width="${round2(a.w * z)}" height="${round2(a.h * z)}" href="${svgEscape(href)}" preserveAspectRatio="${ratio}"/>`;
  }
  // The element clips the picture it holds; when the zoom only enlarges a square element,
  // the box's own clip lies inside it and is enough.
  const square = picture.element.shape.kind === 'rect' && picture.element.shape.radius === 0;
  const own = picture.clip && square && picture.zoom >= 1 ? image : areaClip(picture.element, image);
  return picture.clip ? areaClip(picture.clip, own) : own;
}

/** The markup of one operation, without its opacity and pose group. */
export function designDrawOpBody(op: DrawOp, opts: DesignDrawSvgOpts): string {
  const words = op.words ? wordsSvg(op, op.words, opts) : '';
  const picture = op.picture ? pictureSvg(op, op.picture, opts) : '';
  if (op.op === 'image') return imageSvg(op, opts) + picture + words;
  if (op.op === 'text') return textSvg(op, opts) + picture + words;
  return shapeSvg(op, opts) + picture + words;
}

/** The markup of one operation, inside its opacity and pose group when it has either. */
export function designDrawOpSvg(op: DrawOp, opts: DesignDrawSvgOpts): string {
  return wrapOp(op, designDrawOpBody(op, opts));
}

/**
 * A compiled page as a standalone SVG at the page's own size: the frame's own paint when
 * the page carries it, otherwise the frame's fill or white, then the rows, clipped as the
 * frame clips them. `title` labels the drawing for assistive technology.
 */
export function designDrawSvg(page: DesignDrawPage, opts: DesignDrawSvgOpts & { title?: string }): string {
  const body = [page.frame ? designDrawOpSvg(page.frame, opts)
    : `<rect x="0" y="0" width="${round2(page.width)}" height="${round2(page.height)}" fill="${page.background ? svgEscape(page.background) : '#ffffff'}"/>`];
  const rows = page.ops.map((op) => designDrawOpSvg(op, opts)).join('');
  body.push(page.clip && rows ? areaClip(page.clip, rows) : rows);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round2(page.width)}" height="${round2(page.height)}"`
    + ` viewBox="0 0 ${round2(page.width)} ${round2(page.height)}" role="img"`
    + ` aria-label="${svgEscape(opts.title ?? '')}">${body.join('')}</svg>`;
}
