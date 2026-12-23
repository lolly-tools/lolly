// SPDX-License-Identifier: MPL-2.0
/**
 * Draw an icon from a short list of strokes (plan 442).
 *
 * A person's model, or an agent, describes an icon in a closed format: lines, curves,
 * circles, arcs and boxes on a 24 grid, each in the base or the accent. This module reads
 * that description, tidies it onto the grid the catalog's own icons use (a 2 unit stroke,
 * round caps, 2 units of margin) and outlines it into the two-tone form a themable icon
 * has (`icon-theme.ts`), so the result takes the design system's icon colours and can be
 * edited as a vector. Nothing from the description reaches the file as markup: only
 * numbers do.
 *
 * What it cannot judge is whether the drawing looks like the thing. That stays with the
 * person, who sees it before it is kept.
 *
 * Pure: no DOM, no clock, no network, no filesystem, no randomness.
 */
import { makeGeomApi } from './geom-api.ts';

export type IconPoint = readonly [number, number];
export type IconPart = 'base' | 'accent';
export type IconShape = { part: IconPart } & (
  | { shape: 'line' | 'curve'; points: IconPoint[]; closed: boolean }
  | { shape: 'circle'; centre: IconPoint; radius: number }
  /** Degrees, 0 to the right and 90 down, drawn clockwise from `from` to `to`. */
  | { shape: 'arc'; centre: IconPoint; radius: number; from: number; to: number }
  | { shape: 'box'; at: IconPoint; width: number; height: number; corner: number });

export const ICON_GRID = 24;
export const ICON_STROKE = 2;
export const ICON_MAX_SHAPES = 9;
const MAX_POINTS = 10;
/** Points in one drawing. Outlining runs on the caller's thread, and an icon needs far fewer. */
const MAX_ALL_POINTS = 40;
/** Where a stroke's centre line may lie, so its outline keeps to the grid with a 1 unit margin. */
const LOW = 2, HIGH = 22;

export type IconFault =
  /** Not a readable drawing. */
  | 'unreadable'
  /** Fewer than two parts to tell apart: a themable icon has a base and an accent. */
  | 'one-part'
  /** So little ink that nothing shows at 16 px. */
  | 'faint'
  /** So much ink that the drawing closes up at 16 px. */
  | 'crowded';

export interface IconDrawing {
  /** Path data in the 24 grid, filled. */
  base: string;
  accent: string;
  /** Share of the grid the ink covers, 0 to 1. */
  ink: number;
}
export type IconDrawResult = { ok: true; drawing: IconDrawing; shapes: IconShape[] } | { ok: false; fault: IconFault };

const POINT = { description: 'x then y on the 24 grid.', type: 'array', items: { type: 'number', minimum: LOW, maximum: HIGH }, minItems: 2, maxItems: 2 };
const POINTS = (min: number) => ({ description: 'The points in order.', type: 'array', items: POINT, minItems: min, maxItems: MAX_POINTS });
const RADIUS = { description: 'Radius in grid units.', type: 'number', minimum: 1, maximum: 10 };
const ANGLE = { description: 'Degrees: 0 to the right, 90 down.', type: 'integer', minimum: 0, maximum: 360 };
const SIDE = { description: 'Length in grid units.', type: 'number', minimum: 1, maximum: 20 };
const shapeSchema = (shape: string, properties: Record<string, unknown>) => ({
  type: 'object', additionalProperties: false, required: ['shape', 'part', ...Object.keys(properties)],
  properties: { shape: { const: shape, description: 'The kind of stroke.' }, part: { enum: ['base', 'accent'], description: 'base is the object, accent the detail that carries the meaning.' }, ...properties },
});

/** The JSON schema of a description, for a model that can be held to one. */
export const ICON_DRAW_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['shapes'],
  properties: { shapes: { description: 'The strokes, in the order they are drawn.', type: 'array', minItems: 2, maxItems: ICON_MAX_SHAPES, items: { anyOf: [
    shapeSchema('line', { points: POINTS(2), closed: { type: 'boolean', description: 'Join the last point to the first.' } }),
    shapeSchema('curve', { points: POINTS(3), closed: { type: 'boolean', description: 'Join the last point to the first.' } }),
    shapeSchema('circle', { centre: POINT, radius: RADIUS }),
    shapeSchema('arc', { centre: POINT, radius: RADIUS, from: ANGLE, to: ANGLE }),
    shapeSchema('box', { at: POINT, width: SIDE, height: SIDE, corner: { description: 'Corner radius.', type: 'number', minimum: 0, maximum: 6 } }),
  ] } } },
} as const;

const num = (v: unknown, max = 100): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
const point = (v: unknown): IconPoint | null => Array.isArray(v) && v.length === 2 && num(v[0]) && num(v[1]) ? [v[0], v[1]] : null;

function readShape(raw: unknown): IconShape | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Record<string, unknown>;
  const part: IconPart = s.part === 'accent' ? 'accent' : 'base';
  if (s.shape === 'line' || s.shape === 'curve') {
    if (!Array.isArray(s.points) || s.points.length > MAX_POINTS) return null;
    const read = s.points.map(point);
    if (read.some(p => !p)) return null;
    const points = (read as IconPoint[]).filter((p, i, all) => !i || p[0] !== all[i - 1]![0] || p[1] !== all[i - 1]![1]);
    return points.length < 2 ? null : { shape: s.shape, part, points, closed: s.closed === true && points.length > 2 };
  }
  const centre = point(s.centre);
  if (s.shape === 'circle' && centre && num(s.radius) && s.radius > 0) return { shape: 'circle', part, centre, radius: s.radius };
  if (s.shape === 'arc' && centre && num(s.radius) && s.radius > 0 && num(s.from, 720) && num(s.to, 720) && s.from !== s.to) {
    return { shape: 'arc', part, centre, radius: s.radius, from: s.from, to: s.to };
  }
  const at = point(s.at);
  if (s.shape === 'box' && at && num(s.width) && num(s.height) && s.width > 0 && s.height > 0) {
    return { shape: 'box', part, at, width: s.width, height: s.height, corner: num(s.corner) && s.corner > 0 ? s.corner : 0 };
  }
  return null;
}

/** The shapes in a description, unreadable and repeated ones dropped; null when none are left. */
export function readIconShapes(raw: unknown): IconShape[] | null {
  const list = (raw as { shapes?: unknown } | null)?.shapes;
  if (!Array.isArray(list)) return null;
  const seen = new Set<string>();
  const shapes = list.slice(0, ICON_MAX_SHAPES).map(readShape).filter((s): s is IconShape => {
    if (!s) return false;
    const key = JSON.stringify({ ...s, part: '' });
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return shapes.length ? shapes : null;
}

const sweepOf = (from: number, to: number): number => ((to - from) % 360 + 360) % 360 || 360;

/** The points that bound a shape's centre line. */
function extent(s: IconShape): IconPoint[] {
  switch (s.shape) {
    case 'line': case 'curve': return s.points;
    case 'box': return [s.at, [s.at[0] + s.width, s.at[1] + s.height]];
    case 'circle': return [[s.centre[0] - s.radius, s.centre[1] - s.radius], [s.centre[0] + s.radius, s.centre[1] + s.radius]];
    case 'arc': {
      const sweep = sweepOf(s.from, s.to), at = (deg: number): IconPoint => [s.centre[0] + s.radius * Math.cos(deg * Math.PI / 180), s.centre[1] + s.radius * Math.sin(deg * Math.PI / 180)];
      const quarters = [0, 90, 180, 270].filter(q => sweepOf(s.from, q) <= sweep);
      return [at(s.from), at(s.from + sweep), ...quarters.map(at)];
    }
  }
}

/** The ink a drawing would take if no stroke crossed another, as a share of the grid. */
function roughInk(shapes: IconShape[]): number {
  const length = (s: IconShape): number => {
    switch (s.shape) {
      case 'line': case 'curve': return s.points.reduce((sum, p, i) => {
        const from = i ? s.points[i - 1]! : s.closed ? s.points.at(-1)! : p;
        return sum + Math.hypot(p[0] - from[0], p[1] - from[1]);
      }, 0);
      case 'box': return 2 * (s.width + s.height);
      default: return 2 * Math.PI * s.radius;
    }
  };
  return shapes.reduce((sum, s) => sum + length(s), 0) * ICON_STROKE / ICON_GRID ** 2;
}

/** Fit the drawing to the grid: its longer side fills the live area, and it sits in the middle. */
function fit(shapes: IconShape[]): IconShape[] | null {
  const all = shapes.flatMap(extent);
  const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
  const y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
  const span = Math.max(x1 - x0, y1 - y0);
  if (!(span > 0)) return null;
  // A drawing that already sits well keeps its coordinates, so it stays on whole units.
  const settled = x0 >= LOW && y0 >= LOW && x1 <= HIGH && y1 <= HIGH && span >= 16
    && Math.abs(x0 + x1 - ICON_GRID) <= 2 && Math.abs(y0 + y1 - ICON_GRID) <= 2;
  if (settled) return shapes;
  const k = (HIGH - LOW) / span, snap = (v: number) => Math.round(v * 4) / 4;
  const at = (p: IconPoint): IconPoint => [snap((p[0] - (x0 + x1) / 2) * k + 12), snap((p[1] - (y0 + y1) / 2) * k + 12)];
  return shapes.map((s): IconShape => {
    switch (s.shape) {
      case 'line': case 'curve': return { ...s, points: s.points.map(at) };
      case 'box': return { ...s, at: at(s.at), width: snap(s.width * k), height: snap(s.height * k), corner: snap(s.corner * k) };
      default: return { ...s, centre: at(s.centre), radius: snap(s.radius * k) };
    }
  });
}

const n = (v: number): string => String(Math.round(v * 1000) / 1000);

/** A shape's centre line as path data. */
function centreLine(s: IconShape): string {
  switch (s.shape) {
    case 'line': return `${s.points.map((p, i) => `${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('')}${s.closed ? 'Z' : ''}`;
    case 'curve': {
      // Catmull-Rom through the points, as cubics.
      const p = s.points, len = p.length, get = (i: number): IconPoint => s.closed ? p[(i + len) % len]! : p[Math.max(0, Math.min(len - 1, i))]!;
      let d = `M${n(p[0]![0])} ${n(p[0]![1])}`;
      for (let i = 0; i < (s.closed ? len : len - 1); i++) {
        const [a, b, c, e] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
        d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
      }
      return s.closed ? `${d}Z` : d;
    }
    case 'circle': {
      const r = n(s.radius), w = n(2 * s.radius);
      return `M${n(s.centre[0] - s.radius)} ${n(s.centre[1])}a${r} ${r} 0 1 0 ${w} 0a${r} ${r} 0 1 0 -${w} 0Z`;
    }
    case 'arc': {
      const sweep = sweepOf(s.from, s.to);
      if (sweep === 360) return centreLine({ shape: 'circle', part: s.part, centre: s.centre, radius: s.radius });
      const [a, b] = extent(s) as [IconPoint, IconPoint], r = n(s.radius);
      return `M${n(a[0])} ${n(a[1])}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${n(b[0])} ${n(b[1])}`;
    }
    case 'box': {
      const [x, y] = s.at, w = s.width, h = s.height, r = Math.min(s.corner, w / 2, h / 2);
      if (!r) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
      const c = (dx: number, dy: number) => `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`;
      return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}${c(r, r)}v${n(h - 2 * r)}${c(-r, r)}h${n(2 * r - w)}${c(-r, -r)}v${n(2 * r - h)}${c(r, -r)}Z`;
    }
  }
}

const geom = makeGeomApi();

/** The outline of one part's strokes, merged into one path; null when the kernel cannot answer. */
function outline(shapes: IconShape[]): string | null {
  const parts: string[] = [];
  for (const s of shapes) {
    const r = geom.stroke(centreLine(s), ICON_STROKE, { cap: 'round', join: 'round', decimals: 3 });
    if (!r.ok) return null;
    if (r.d) parts.push(r.d);
  }
  if (parts.length < 2) return parts[0] ?? null;
  const merged = geom.union(parts, { decimals: 3 });
  return merged.ok ? merged.d : null;
}

/** Read, tidy and outline a description. */
export function drawIcon(raw: unknown): IconDrawResult {
  const read = readIconShapes(raw), shapes = read && fit(read);
  if (!shapes) return { ok: false, fault: 'unreadable' };
  if (shapes.reduce((sum, s) => sum + ('points' in s ? s.points.length : 0), 0) > MAX_ALL_POINTS || roughInk(shapes) > 1.2) return { ok: false, fault: 'crowded' };
  if (new Set(shapes.map(s => s.part)).size < 2) return { ok: false, fault: 'one-part' };
  const base = outline(shapes.filter(s => s.part === 'base')), accent = outline(shapes.filter(s => s.part === 'accent'));
  if (!base || !accent) return { ok: false, fault: 'unreadable' };
  const whole = geom.union([base, accent], { decimals: 3 });
  const area = whole.ok ? geom.area(whole.d) : null;
  if (!area?.ok) return { ok: false, fault: 'unreadable' };
  const ink = Math.abs(area.value) / ICON_GRID ** 2;
  if (ink < 0.08) return { ok: false, fault: 'faint' };
  if (ink > 0.6) return { ok: false, fault: 'crowded' };
  return { ok: true, drawing: { base, accent, ink }, shapes };
}

const HEX = /^#[0-9a-f]{6}$/i;

/** The themable SVG: `c1` is the accent and `c2` the base, as icon-theme.ts reads them. */
export function iconDrawingSvg(drawing: IconDrawing, colours: { c1: string; c2: string }): string {
  const c1 = HEX.test(colours.c1) ? colours.c1 : '#50c369', c2 = HEX.test(colours.c2) ? colours.c2 : '#033633';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ICON_GRID} ${ICON_GRID}"><defs><style>.c1{fill:${c1}}.c2{fill:${c2}}</style></defs>`
    + `<path class="c2" d="${drawing.base}"/><path class="c1" d="${drawing.accent}"/></svg>`;
}
