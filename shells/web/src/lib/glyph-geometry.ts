// SPDX-License-Identifier: MPL-2.0
/**
 * A glyph outline as geometry: the points a type designer placed, the handles
 * between them, and the outline as SVG. Pure, in font units with y pointing up,
 * which is how a font stores an outline; SVG output flips y so the glyph reads
 * upright.
 */

export interface GlyphCommand {
  command: 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'bezierCurveTo' | 'closePath';
  args: number[];
}

export interface GlyphPoint { x: number; y: number; on: boolean }
export type GlyphHandle = [x1: number, y1: number, x2: number, y2: number];

export interface GlyphOutline {
  /** Every point of the outline in drawing order. `on` marks a point the curve passes through. */
  points: GlyphPoint[];
  /** A line from each control point to the on-curve point it pulls on. */
  handles: GlyphHandle[];
  contours: number;
  onCurve: number;
  offCurve: number;
}

export interface GlyphBox { minX: number; minY: number; maxX: number; maxY: number }

const same = (a: GlyphPoint, x: number, y: number): boolean => a.x === x && a.y === y;

/**
 * The points and handles of an outline. A contour that ends where it began lists
 * that point once, as a font file does, so the counts match what a font editor shows.
 */
export function outlineGeometry(commands: readonly GlyphCommand[]): GlyphOutline {
  const points: GlyphPoint[] = [], handles: GlyphHandle[] = [];
  let contours = 0, start = -1, px = 0, py = 0;
  const on = (x: number, y: number) => {
    const first = points[start];
    // The closing point of a contour is its first point again.
    if (first && start !== points.length - 1 && same(first, x, y) && first.on) { px = x; py = y; return; }
    points.push({ x, y, on: true }); px = x; py = y;
  };
  for (const { command, args: a } of commands) {
    if (command === 'moveTo') {
      contours++; start = points.length;
      points.push({ x: a[0]!, y: a[1]!, on: true }); px = a[0]!; py = a[1]!;
    } else if (command === 'lineTo') on(a[0]!, a[1]!);
    else if (command === 'quadraticCurveTo') {
      points.push({ x: a[0]!, y: a[1]!, on: false });
      handles.push([px, py, a[0]!, a[1]!], [a[0]!, a[1]!, a[2]!, a[3]!]);
      on(a[2]!, a[3]!);
    } else if (command === 'bezierCurveTo') {
      points.push({ x: a[0]!, y: a[1]!, on: false }, { x: a[2]!, y: a[3]!, on: false });
      handles.push([px, py, a[0]!, a[1]!], [a[2]!, a[3]!, a[4]!, a[5]!]);
      on(a[4]!, a[5]!);
    }
  }
  const onCurve = points.filter(point => point.on).length;
  return { points, handles, contours, onCurve, offCurve: points.length - onCurve };
}

/** A number as an SVG path writes it: at most two decimal places and no trailing zeros. */
export function pathNumber(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

/** The outline as SVG path data, y flipped so the baseline is y = 0 and up is negative. */
export function glyphPathData(commands: readonly GlyphCommand[]): string {
  const out: string[] = [];
  for (const { command, args: a } of commands) {
    const xy = a.map((value, index) => pathNumber(index % 2 ? -value : value)).join(' ');
    if (command === 'moveTo') out.push(`M${xy}`);
    else if (command === 'lineTo') out.push(`L${xy}`);
    else if (command === 'quadraticCurveTo') out.push(`Q${xy}`);
    else if (command === 'bezierCurveTo') out.push(`C${xy}`);
    else out.push('Z');
  }
  return out.join('');
}

/** The box around every point of the outline, control points included. Null for an empty glyph. */
export function outlineBox(points: readonly GlyphPoint[]): GlyphBox | null {
  if (!points.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const { x, y } of points) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  return { minX, minY, maxX, maxY };
}

export interface GlyphSvgInput {
  commands: readonly GlyphCommand[];
  advanceWidth: number;
  ascent: number;
  /** Below the baseline, so zero or negative. */
  descent: number;
  title?: string;
}

const xml = (text: string): string => text.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

/**
 * One glyph as a file: the outline in font units on its own advance width, from
 * ascender to descender, so two glyphs saved this way sit on one baseline.
 * `fill="currentColor"` leaves the colour to the page that receives the file.
 */
export function glyphSvg(input: GlyphSvgInput): string {
  const box = outlineBox(outlineGeometry(input.commands).points);
  // An outline may reach past its advance or its metrics; the file never crops the outline.
  const minX = Math.min(0, box?.minX ?? 0), maxX = Math.max(input.advanceWidth, box?.maxX ?? 0);
  const top = Math.max(input.ascent, box?.maxY ?? 0), bottom = Math.min(input.descent, box?.minY ?? 0);
  const width = Math.max(1, maxX - minX), height = Math.max(1, top - bottom);
  const title = input.title ? `<title>${xml(input.title)}</title>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${pathNumber(minX)} ${pathNumber(-top)} ${pathNumber(width)} ${pathNumber(height)}" width="${pathNumber(width)}" height="${pathNumber(height)}">`
    + `${title}<path fill="currentColor" d="${glyphPathData(input.commands)}"/></svg>\n`;
}

/** `U+0041`, at least four hex digits. */
export function codePointLabel(codePoint: number): string {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
}

/** A code point from what a person typed: one character, `U+0041`, `0x41` or bare hex of two digits or more. */
export function parseCodePoint(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const hex = /^(?:u\+|0x)([0-9a-f]{1,6})$/i.exec(trimmed);
  if (hex) { const n = parseInt(hex[1]!, 16); return n <= 0x10ffff ? n : null; }
  const chars = [...trimmed];
  if (chars.length === 1) return chars[0]!.codePointAt(0)!;
  if (/^[0-9a-f]{4,6}$/i.test(trimmed)) { const n = parseInt(trimmed, 16); return n <= 0x10ffff ? n : null; }
  return null;
}
