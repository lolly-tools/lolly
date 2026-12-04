// SPDX-License-Identifier: MPL-2.0
/** Design's layout adapter. Authored rows stay flat; solver output is disposable. */
import { atan2, cos, hypot, sin } from './geom/portable-math.ts';
import { designHierarchyAncestors, designHierarchyDescendants, designHierarchyIndex } from './design-hierarchy.ts';
import { solveLockup, type LockupArrangement, type LockupBox, type LockupKind, type LockupMember } from './lockup.ts';

type Row = Record<string, unknown>;

// Admission, reflow work and retained cache ceilings.
const MAX_LAYOUT_LAYERS = 20000; // Layer records per document.
const MAX_LAYOUT_TRACKS = 4096; // Track records per document.
const MAX_LAYOUT_OWNER_RECORDS = 65; // Current layer plus 64 ancestor records.
const MAX_LAYOUT_SCALAR = 1e7; // Finite coordinate, spacing and track magnitude.
const MAX_LAYOUT_TEXT_LAYER_CHARS = 65536; // UTF-16 units per intrinsic plain-text layer.
const MAX_LAYOUT_TEXT_DOCUMENT_CHARS = 1000000; // Aggregate intrinsic plain-text UTF-16 units.
const MAX_LAYOUT_TRACKS_PER_AXIS = 1024; // Tracks and one-based grid cell indices per axis.
const MAX_LAYOUT_GRID_CELLS = 65536; // Grid cells and auto-placement candidates per container.
const MAX_LAYOUT_GRID_WORK = 262144; // Occupancy and candidate visits per request.
const MAX_LAYOUT_PASSES = 16; // Nested reflow passes per evaluation.
const LAYOUT_SETTLE_TOLERANCE = 0.001; // Pixels. Two repeating states this close are one layout.
const MAX_LAYOUT_REFLOW_WORK = 320000; // Aggregate member and descendant visits per evaluation.
const MAX_LAYOUT_SOLVER_CACHE_ENTRIES = 8; // Request results per container.
const MAX_LAYOUT_SOLVER_CACHE_BYTES = 16 * 1024 * 1024; // Aggregate UTF-16 key bytes.
const MAX_LAYOUT_PROJECTION_KEY_CHARS = 2 * 1024 * 1024; // UTF-16 key units per projection.
const MAX_LAYOUT_PROJECTIONS = 2; // Retained whole-document geometry projections.
export interface LayoutFinding {
  id: string;
  code: string;
  message: string;
}
export interface LayoutTrack {
  kind: 'fixed' | 'auto' | 'fr' | 'percent';
  value: number;
}
export interface LayoutItem {
  bounds: number[];
  sizing: string[];
  margin: number[];
  min: (number | null)[];
  max: (number | null)[];
  absolute: boolean;
  hidden: boolean;
  align: string;
  justify: string;
  cell: number[];
}
export interface LayoutRequest {
  mode: string;
  direction: string;
  wrap: boolean;
  bounds: number[];
  padding: number[];
  gap: number[];
  align: string;
  align_content: string;
  justify: string;
  justify_items: string;
  sizing: string[];
  items: LayoutItem[];
  columns: LayoutTrack[];
  rows: LayoutTrack[];
}
export interface LayoutSolverOutput {
  bounds: number[][];
  columns?: number[][];
  rows?: number[][];
}
export interface LayoutGrid {
  id: string;
  columns: number[][];
  rows: number[][];
  cells?: Array<{ id: string; row: number; column: number; rowSpan: number; columnSpan: number }>;
}
export type LayoutSolver = (request: LayoutRequest) => LayoutSolverOutput;
export const hasDesignLayout = (rows: readonly Row[]): boolean =>
  Array.isArray(rows) && rows.some((r) => r && (r.layout === 'flex' || r.layout === 'grid' || r.layout === 'lockup'));
const on = (v: unknown): boolean => v === true || v === 'true' || v === 1 || v === '1';
const number = (v: unknown, fallback = 0): number => (v === '' || v == null ? fallback : Number(v));
const mode = (r: Row, axis: 'W' | 'H'): string => String(r[`layout${axis}`] || 'fixed');
const owner = (r: Row): string => String(r.layoutOwner || r.frame || '');
const hierarchyOwner = (r: Row, byId: ReadonlyMap<string, Row>): string =>
  byId.get(String(r.group || ''))?.kind === 'group' ? String(r.group) : owner(r);
const id = (r: Row): string => String(r.id || '');
const isText = (r: Row): boolean =>
  r.kind === 'text' || (typeof r.text === 'string' && r.text.length > 0);
/**
 * Participation rule: a member leaves flex or grid flow only when it or an owner is hidden,
 * or when it is placed absolutely. Timeline and presentation state (TIMING_FIELDS) is applied
 * at paint time and never reaches the solver, so a timed member keeps its slot at every
 * playhead position and build step.
 */
const inFlow = (r: Row): boolean => !on(r.hidden) && !on(r.layoutAbsolute);
const TIMING_FIELDS = new Set([
  'start',
  'dur',
  'lane',
  'ignored',
  'enter',
  'enterMs',
  'enterEase',
  'exit',
  'exitMs',
  'exitEase',
  'build',
  'kf',
]);
/** Text measurement reads none of the timing fields, so they stay out of layout cache keys. */
const withoutTiming = (r: Row): Row =>
  Object.fromEntries(Object.entries(r).filter(([k]) => !TIMING_FIELDS.has(k)));

/** Whole track choices are scalar values: one collaboration write cannot tear type from value. */
export function parseLayoutTrack(value: unknown): LayoutTrack {
  const s = String(value || 'auto').trim();
  if (s === 'auto') return { kind: 'auto', value: 0 };
  const match = /^(\d+(?:\.\d+)?)(px|fr|%)$/.exec(s);
  if (
    !match ||
    Number(match[1]) > MAX_LAYOUT_SCALAR ||
    (match[2] === 'fr' && Number(match[1]) === 0)
  )
    throw new Error(`Invalid grid track: ${s}. Use auto, 120px, 1fr or 25%.`);
  return {
    kind: match[2] === 'px' ? 'fixed' : match[2] === '%' ? 'percent' : 'fr',
    value: Number(match[1]),
  };
}

/** Diagnose ownership after merges as well as before local edits. Never repair an edge silently. */
export function validateDesignLayout(
  boxes: readonly Row[],
  tracks: readonly Row[] = []
): LayoutFinding[] {
  if (
    !Array.isArray(boxes) ||
    !Array.isArray(tracks) ||
    [...boxes, ...tracks].some((r) => !r || typeof r !== 'object' || Array.isArray(r))
  )
    return [
      {
        id: '',
        code: 'layout.input',
        message: 'Layout layers and tracks must be arrays of records.',
      },
    ];
  const findings: LayoutFinding[] = [];
  const add = (r: Row, code: string, message: string) =>
    findings.push({ id: id(r), code, message });
  const byId = new Map<string, Row>();
  if (boxes.length > MAX_LAYOUT_LAYERS || tracks.length > MAX_LAYOUT_TRACKS)
    return [
      {
        id: '',
        code: 'layout.limit',
        message: 'Layout exceeds the 20,000 layer or 4,096 track limit.',
      },
    ];
  for (const r of boxes) {
    if (!id(r) || byId.has(id(r)))
      add(r, 'layout.identity', 'Layout requires unique permanent layer IDs.');
    byId.set(id(r), r);
  }
  const parentOf = (r: Row) => hierarchyOwner(r, byId);
  for (const r of boxes) {
    if (r.group && byId.get(String(r.group))?.kind === 'group' && r.layoutOwner)
      add(r, 'layout.owner-conflict', 'A grouped layer cannot also have a layout owner.');
    if (r.kind === 'group' && (mode(r, 'W') === 'fill' || mode(r, 'H') === 'fill') && !hasDesignLayout([byId.get(parentOf(r)) || {}]))
      add(r, 'layout.group-sizing', 'Group fill sizing requires a flex or grid owner.');
    if (r.kind === 'group' && hasDesignLayout([r]))
      add(r, 'layout.group-container', 'Use an artboard or box as a dynamic layout container.');
    if (r.layoutOwner && r.frame)
      add(
        r,
        'layout.owner-conflict',
        'A nested layer must have one owner. Clear its artboard pointer.'
      );
    if (r.layoutOwner && !hasDesignLayout([byId.get(String(r.layoutOwner)) || {}]))
      add(r, 'layout.owner-missing', 'The layout owner is missing or has no layout.');
    const seen = new Set<string>([id(r)]);
    let o = parentOf(r);
    while (o) {
      if (seen.has(o)) {
        add(r, 'layout.owner-cycle', 'Layout ownership contains a cycle.');
        break;
      }
      seen.add(o);
      if (seen.size > MAX_LAYOUT_OWNER_RECORDS) {
        add(r, 'layout.depth', 'Layout nesting exceeds 64 levels.');
        break;
      }
      o = parentOf(byId.get(o) || {});
    }
    if (r.layout && !['none', 'flex', 'grid', 'lockup'].includes(String(r.layout)))
      add(r, 'layout.mode', 'Unknown layout mode.');
    if (r.layoutOwner || hasDesignLayout([r]) || r.kind === 'group' || hasDesignLayout([byId.get(parentOf(r)) || {}])) {
      for (const [key, choices] of Object.entries({
        layoutDirection: ['row', 'row-reverse', 'column', 'column-reverse'],
        layoutLockupKind: ['co-brand', 'endorse', 'expanded', 'versus', 'strip'],
        layoutLockupDirection: ['auto', 'row', 'stack'],
        layoutLockupRole: ['mark', 'divider'],
        layoutAlign: ['start', 'center', 'end', 'stretch'],
        layoutAlignContent: [
          'start',
          'center',
          'end',
          'stretch',
          'space-between',
          'space-around',
          'space-evenly',
        ],
        layoutJustify: [
          'start',
          'center',
          'end',
          'stretch',
          'space-between',
          'space-around',
          'space-evenly',
        ],
        layoutJustifyItems: ['start', 'center', 'end', 'stretch'],
        layoutSelf: ['auto', 'start', 'center', 'end', 'stretch'],
        layoutJustifySelf: ['auto', 'start', 'center', 'end', 'stretch'],
      }))
        if (r[key] && !choices.includes(String(r[key]))) add(r, 'layout.enum', `Unknown ${key}.`);
      for (const k of [
        'w',
        'h',
        'layoutGapX',
        'layoutGapY',
        'layoutPadTop',
        'layoutPadRight',
        'layoutPadBottom',
        'layoutPadLeft',
        'layoutLockupGap',
        'layoutLockupGapY',
        'layoutLockupClearSpace',
        'layoutLockupMinPx',
        'layoutLockupMinMm',
      ])
        if (number(r[k]) < 0) add(r, 'layout.negative', `${k} must be nonnegative.`);
      for (const k of [
        'layoutLockupHeight',
        'layoutLockupProportion',
        'layoutLockupDividerThickness',
        'layoutLockupDividerLength',
      ])
        if (r[k] !== '' && r[k] != null && number(r[k]) <= 0)
          add(r, 'layout.positive', `${k} must be positive.`);
      for (const k of [
        'x',
        'y',
        'w',
        'h',
        'rot',
        'layoutGapX',
        'layoutGapY',
        'layoutPadTop',
        'layoutPadRight',
        'layoutPadBottom',
        'layoutPadLeft',
        'layoutMarginTop',
        'layoutMarginRight',
        'layoutMarginBottom',
        'layoutMarginLeft',
        'layoutOrder',
        'layoutMinW',
        'layoutMinH',
        'layoutMaxW',
        'layoutMaxH',
        'layoutRow',
        'layoutColumn',
        'layoutRowSpan',
        'layoutColumnSpan',
        'layoutX',
        'layoutY',
        'layoutAngle',
        'layoutLockupGap',
        'layoutLockupGapY',
        'layoutLockupHeight',
        'layoutLockupClearSpace',
        'layoutLockupProportion',
        'layoutLockupMinPx',
        'layoutLockupMinMm',
        'layoutLockupDividerThickness',
        'layoutLockupDividerLength',
      ]) {
        if (
          r[k] !== '' &&
          r[k] != null &&
          (!Number.isFinite(Number(r[k])) || Math.abs(Number(r[k])) > MAX_LAYOUT_SCALAR)
        )
          add(r, 'layout.number', `Invalid ${k}.`);
      }
      for (const axis of ['W', 'H'] as const) {
        if (!['fixed', 'hug', 'fill'].includes(mode(r, axis)))
          add(r, 'layout.sizing', 'Unknown layout size rule.');
        const min = number(r[`layoutMin${axis}`]);
        const max = number(r[`layoutMax${axis}`], Infinity);
        if (min < 0 || max < min)
          add(
            r,
            'layout.limits',
            'A minimum size must be nonnegative and cannot exceed its maximum.'
          );
      }
    }
  }
  const text = boxes.filter(
    (r) => isText(r) && !r.textStory && (mode(r, 'W') === 'hug' || mode(r, 'H') === 'hug')
  );
  if (
    text.some((r) => String(r.text || '').length > MAX_LAYOUT_TEXT_LAYER_CHARS) ||
    text.reduce((sum, r) => sum + String(r.text || '').length, 0) > MAX_LAYOUT_TEXT_DOCUMENT_CHARS
  )
    findings.push({
      id: '',
      code: 'layout.text-limit',
      message:
        'Content sizing accepts up to 65,536 characters per plain-text layer and one million per document.',
    });
  const trackIds = new Set<string>();
  for (const t of tracks) {
    if (!id(t) || trackIds.has(id(t)))
      add(t, 'layout.track-id', 'Grid tracks require unique permanent IDs.');
    trackIds.add(id(t));
    if (byId.get(String(t.container))?.layout !== 'grid')
      add(t, 'layout.track-owner', 'A track must belong to an existing grid.');
    if (!['row', 'column'].includes(String(t.axis)))
      add(t, 'layout.track-axis', 'A track axis must be row or column.');
    if (!Number.isFinite(number(t.order))) add(t, 'layout.track-order', 'Invalid track order.');
    try {
      parseLayoutTrack(t.track);
    } catch (e) {
      add(t, 'layout.track', String((e as Error).message));
    }
  }
  return findings;
}

function corners(r: Row): number[] {
  const x = number(r.x),
    y = number(r.y),
    w = Math.max(0.01, number(r.w, 100)),
    h = Math.max(0.01, number(r.h, 100));
  const a = (number(r.rot) * Math.PI) / 180,
    c = cos(a),
    s = sin(a),
    cx = x + w / 2,
    cy = y + h / 2;
  return [-w / 2, -h / 2, w / 2, -h / 2, w / 2, h / 2, -w / 2, h / 2].map((_, i, arr) =>
    i % 2 ? cy + arr[i - 1]! * s + arr[i]! * c : cx + arr[i]! * c - arr[i + 1]! * s
  );
}
/** Raised when the settled layout leaves a member less than no room. */
class LayoutNoRoom extends Error {
  readonly layer: string;
  constructor(layer: string) {
    super(`Layer "${layer}" has no room: its container is smaller than its padding and other members.`);
    this.layer = layer;
  }
}
/**
 * The solver's corners as a stored rectangle. A fill member of a container that is
 * too small gets a negative extent, which read as a rectangle is a half turn or a
 * mirror image. Such an axis collapses to one pixel (the solver refuses a container
 * its own arithmetic rounds below a hundredth), keeps the layer's own
 * rotation and is reported through `collapsed`: a later pass that gives the container
 * its real size lays the member out again, and one that never does is refused.
 */
function fromCorners(r: Row, b: number[], collapsed?: Set<string>): Row {
  const original = number(r.rot);
  const turn = (original * Math.PI) / 180, ux = cos(turn), uy = sin(turn);
  const alongW = (b[2]! - b[0]!) * ux + (b[3]! - b[1]!) * uy,
    alongH = (b[6]! - b[0]!) * -uy + (b[7]! - b[1]!) * ux;
  if (collapsed && (alongW < 0 || alongH < 0)) {
    const w = alongW < 0 ? 1 : hypot(b[2]! - b[0]!, b[3]! - b[1]!),
      h = alongH < 0 ? 1 : hypot(b[6]! - b[0]!, b[7]! - b[1]!);
    collapsed.add(id(r));
    return { ...r, x: (b[0]! + b[4]!) / 2 - w / 2, y: (b[1]! + b[5]!) / 2 - h / 2, w, h, rot: original };
  }
  const w = hypot(b[2]! - b[0]!, b[3]! - b[1]!),
    h = hypot(b[6]! - b[0]!, b[7]! - b[1]!);
  const x = (b[0]! + b[4]!) / 2 - w / 2,
    y = (b[1]! + b[5]!) / 2 - h / 2;
  const rot = (atan2(b[3]! - b[1]!, b[2]! - b[0]!) * 180) / Math.PI;
  const dot = (b[2]! - b[0]!) * (b[6]! - b[0]!) + (b[3]! - b[1]!) * (b[7]! - b[1]!);
  if (Math.abs(dot) > Math.max(0.01, w * h * 0.0001))
    throw new Error('This layout produced a skewed rectangle that Design cannot represent.');
  return {
    ...r,
    x,
    y,
    w,
    h,
    rot: Math.abs(rot - original) < 0.0001 ? original : Math.abs(rot) < 0.0001 ? 0 : rot,
  };
}
/**
 * The solver leaves a member alone when the resize it worked out is within a
 * thousandth of the member's size, so a fill member stored a hair off its space
 * kept the stored size: up to a pixel in every thousand. When a fill axis of a
 * fixed container comes back untouched, the request is solved once more with that
 * extent a hundredth smaller, which no thousandth can hide. An answer that agrees
 * within a hundredth of a pixel keeps the first answer, bit for bit.
 */
function settleFillMembers(req: LayoutRequest, answer: LayoutSolverOutput, solve: LayoutSolver): LayoutSolverOutput {
  if (answer.bounds.length !== req.items.length + 1) return answer;
  let nudged = false;
  const items = req.items.map((item, n) => {
    if (item.hidden || item.absolute) return item;
    const was = item.bounds, now = answer.bounds[n + 1]!;
    if (now.length !== 8) return item;
    const b = [...was];
    // Width runs from the first corner to the second, height from the first to the last.
    for (const [axis, far] of [[0, 2], [1, 6]] as const) {
      if (item.sizing[axis] !== 'fill' || req.sizing[axis] !== 'fixed') continue;
      const extent = (c: number[]) => hypot(c[far]! - c[0]!, c[far + 1]! - c[1]!);
      if (extent(was) < 1 || Math.abs(extent(now) - extent(was)) > extent(was) * 1e-6) continue;
      const dx = (was[far]! - was[0]!) * 0.01, dy = (was[far + 1]! - was[1]!) * 0.01;
      for (const corner of axis === 0 ? [2, 4] : [4, 6]) { b[corner] = b[corner]! - dx; b[corner + 1] = b[corner + 1]! - dy; }
      nudged = true;
    }
    return { ...item, bounds: b };
  });
  if (!nudged) return answer;
  const second = solve({ ...req, items });
  if (second.bounds.length !== answer.bounds.length || second.bounds.some(b => b.length !== 8 || b.some(n => !Number.isFinite(n)))) return answer;
  return second.bounds.some((b, n) => b.some((value, k) => Math.abs(value - answer.bounds[n]![k]!) > 0.01)) ? second : answer;
}
function checkedGroupGeometry(row: Row): Row {
  if (['x', 'y', 'w', 'h', 'rot'].some(field => !Number.isFinite(number(row[field])) || Math.abs(number(row[field])) > MAX_LAYOUT_SCALAR))
    throw new Error('Group sizing exceeds the finite geometry limit.');
  return row;
}

/** Intrinsic group sizing measures visible geometry in the group's authored axes. */
function measureGroupBounds(group: Row, boxes: Row[], children: ReadonlyMap<string, number[]>, visit: () => void): Row {
  if (on(group.hidden)) return group;
  const origin = corners(group), angle = number(group.rot) * Math.PI / 180, c = cos(angle), s = sin(angle);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const pending = [...(children.get(id(group)) || [])];
  for (let at = 0; at < pending.length; at++) {
    visit(); const row = boxes[pending[at]!]!;
    if (on(row.hidden)) continue;
    if (row.kind !== 'group') {
      const points = corners(row);
      for (let p = 0; p < points.length; p += 2) {
        const dx = points[p]! - origin[0]!, dy = points[p + 1]! - origin[1]!;
        const u = dx * c + dy * s, v = -dx * s + dy * c;
        left = Math.min(left, u); right = Math.max(right, u); top = Math.min(top, v); bottom = Math.max(bottom, v);
      }
    }
    pending.push(...(children.get(id(row)) || []));
  }
  if (left === Infinity) { left = top = right = bottom = 0; }
  const huggingW = mode(group, 'W') === 'hug', huggingH = mode(group, 'H') === 'hug';
  const extent = (axis: 'W' | 'H', value: number) => {
    const max = number(group[`layoutMax${axis}`], Infinity);
    if (max < 0.01) throw new Error('Group content sizing needs a maximum size of at least 0.01.');
    return Math.max(0.01, Math.min(max, Math.max(number(group[`layoutMin${axis}`]), value)));
  };
  const w = huggingW ? extent('W', right - left) : number(group.w, 100), h = huggingH ? extent('H', bottom - top) : number(group.h, 100);
  const x0 = origin[0]! + (huggingW ? left * c : 0) - (huggingH ? top * s : 0);
  const y0 = origin[1]! + (huggingW ? left * s : 0) + (huggingH ? top * c : 0);
  return checkedGroupGeometry({...group, x:x0 + c*w/2 - s*h/2 - w/2, y:y0 + s*w/2 + c*h/2 - h/2, w, h});
}

/** Prevent f32 corner-normalization noise from repeatedly resizing group descendants. */
function settleGroupGeometry(before: Row, after: Row): Row {
  const next = {...after};
  for (const field of ['x', 'y', 'w', 'h']) if (before[field] != null && Math.abs(number(before[field])-number(after[field])) < 0.0001) next[field] = before[field];
  return next;
}

/** Apply one solver transform to each descendant once, including hidden branches. */
function carryGroupGeometry(before: Row, after: Row, boxes: Row[], children: ReadonlyMap<string, number[]>, visit: () => void): void {
  if (['x', 'y', 'w', 'h', 'rot'].every(field => before[field] === after[field])) return;
  if ([before, after].some(row => number(row.w, 100) <= 0 || number(row.h, 100) <= 0)) throw new Error('Group sizing requires nonzero bounds.');
  const old = corners(before), next = corners(after), ux=old[2]!-old[0]!, uy=old[3]!-old[1]!, vx=old[6]!-old[0]!, vy=old[7]!-old[1]!;
  const det = ux*vy - uy*vx;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) throw new Error('Group sizing requires nonzero bounds.');
  const pending = [...(children.get(id(before)) || [])];
  for (let at = 0; at < pending.length; at++) {
    visit(); const index = pending[at]!, row = boxes[index]!, points = corners(row), mapped: number[] = [];
    for (let p = 0; p < points.length; p += 2) {
      const dx=points[p]!-old[0]!, dy=points[p+1]!-old[1]!, u=(dx*vy-dy*vx)/det, v=(dy*ux-dx*uy)/det;
      mapped.push(next[0]! + u*(next[2]!-next[0]!) + v*(next[6]!-next[0]!), next[1]! + u*(next[3]!-next[1]!) + v*(next[7]!-next[1]!));
    }
    try { boxes[index] = checkedGroupGeometry(fromCorners(row,mapped)); }
    catch (error) {
      if (error instanceof Error && error.message.includes('skewed rectangle')) throw new Error(`Group sizing would shear rotated layer "${id(row)}". Use fixed sizing or align its rotation with the group.`);
      throw error;
    }
    pending.push(...(children.get(id(row)) || []));
  }
}

const sides = (r: Row, prefix: string) =>
  ['Top', 'Right', 'Bottom', 'Left'].map((k) => number(r[prefix + k]));
const limit = (r: Row, k: string): number | null =>
  r[k] === '' || r[k] == null ? null : Number(r[k]);

export function designLayoutRequest(
  container: Row,
  children: Row[],
  tracks: readonly Row[]
): LayoutRequest {
  const cols = tracks
    .filter((t) => t.container === container.id && t.axis === 'column')
    .sort(
      (a, b) => number(a.order) - number(b.order) || (id(a) < id(b) ? -1 : id(a) > id(b) ? 1 : 0)
    )
    .map((t) => parseLayoutTrack(t.track));
  const rows = tracks
    .filter((t) => t.container === container.id && t.axis === 'row')
    .sort(
      (a, b) => number(a.order) - number(b.order) || (id(a) < id(b) ? -1 : id(a) > id(b) ? 1 : 0)
    )
    .map((t) => parseLayoutTrack(t.track));
  if (!cols.length) cols.push({ kind: 'fr', value: 1 });
  if (!rows.length) rows.push({ kind: 'auto', value: 0 });
  if (
    cols.length > MAX_LAYOUT_TRACKS_PER_AXIS ||
    rows.length > MAX_LAYOUT_TRACKS_PER_AXIS ||
    cols.length * rows.length > MAX_LAYOUT_GRID_CELLS
  )
    throw new Error('Grid exceeds its track or cell budget.');
  let placementWork = 0;
  const occupied = new Set<string>();
  const areas = new Map<string, number[]>();
  const items = children.map((r) => ({
    bounds: corners(r),
    sizing: [mode(r, 'W'), mode(r, 'H')],
    margin: sides(r, 'layoutMargin'),
    min: [limit(r, 'layoutMinW'), limit(r, 'layoutMinH')],
    max: [limit(r, 'layoutMaxW'), limit(r, 'layoutMaxH')],
    absolute: on(r.layoutAbsolute),
    hidden: on(r.hidden),
    align: String(r.layoutSelf || 'auto'),
    justify: String(r.layoutJustifySelf || 'auto'),
    cell: [
      number(r.layoutRow),
      number(r.layoutColumn),
      Math.max(1, number(r.layoutRowSpan, 1)),
      Math.max(1, number(r.layoutColumnSpan, 1)),
    ],
  }));
  if (container.layout === 'grid') {
    const mark = (cell: number[]) => {
      placementWork += cell[2]! * cell[3]!;
      if (placementWork > MAX_LAYOUT_GRID_WORK)
        throw new Error('Grid placement exceeds its work budget.');
      for (let y = cell[0]!; y < cell[0]! + cell[2]!; y++)
        for (let x = cell[1]!; x < cell[1]! + cell[3]!; x++) occupied.add(`${y}:${x}`);
    };
    for (const [n, item] of items.entries()) {
      if (item.absolute || item.hidden) continue;
      if (item.cell.some((n) => !Number.isInteger(n) || n < 0 || n > MAX_LAYOUT_TRACKS_PER_AXIS))
        throw new Error('Grid placement must use whole numbers between 1 and 1024.');
      if (item.cell[0] && item.cell[1]) {
        mark(item.cell);
        if (children[n]!.layoutArea) areas.set(String(children[n]!.layoutArea), item.cell);
      }
    }
    for (const [n, item] of items.entries()) {
      if (item.absolute || item.hidden) continue;
      const area = areas.get(String(children[n]!.layoutArea || ''));
      if (area) item.cell = [...area];
      if (!item.cell[0] || !item.cell[1]) {
        let found = false;
        const columnFirst = container.layoutDirection === 'column';
        for (let k = 0; k < MAX_LAYOUT_GRID_CELLS; k++) {
          if (++placementWork > MAX_LAYOUT_GRID_WORK)
            throw new Error('Grid placement exceeds its work budget.');
          const y = columnFirst ? (k % rows.length) + 1 : Math.floor(k / cols.length) + 1;
          const x = columnFirst ? Math.floor(k / rows.length) + 1 : (k % cols.length) + 1;
          if ((item.cell[0] && item.cell[0] !== y) || (item.cell[1] && item.cell[1] !== x))
            continue;
          if (
            (!columnFirst && x + item.cell[3]! - 1 > cols.length) ||
            (columnFirst && y + item.cell[2]! - 1 > rows.length)
          )
            continue;
          placementWork += item.cell[2]! * item.cell[3]!;
          if (placementWork > MAX_LAYOUT_GRID_WORK)
            throw new Error('Grid placement exceeds its work budget.');
          let free = true;
          for (let yy = y; yy < y + item.cell[2]!; yy++)
            for (let xx = x; xx < x + item.cell[3]!; xx++)
              if (occupied.has(`${yy}:${xx}`)) free = false;
          if (free) {
            item.cell[0] = y;
            item.cell[1] = x;
            mark(item.cell);
            found = true;
            break;
          }
        }
        if (!found) throw new Error('Grid placement exceeds the available tracks.');
      }
      const lastRow = item.cell[0]! + item.cell[2]! - 1,
        lastCol = item.cell[1]! + item.cell[3]! - 1;
      if (lastRow > MAX_LAYOUT_TRACKS_PER_AXIS || lastCol > MAX_LAYOUT_TRACKS_PER_AXIS)
        throw new Error('Grid exceeds the 1,024 track limit per axis.');
      while (rows.length < lastRow) rows.push({ kind: 'auto', value: 0 });
      while (cols.length < lastCol) cols.push({ kind: 'auto', value: 0 });
    }
  }
  return {
    mode: String(container.layout),
    direction: String(container.layoutDirection || 'row'),
    wrap: on(container.layoutWrap),
    bounds: corners(container),
    padding: sides(container, 'layoutPad'),
    gap: [number(container.layoutGapY), number(container.layoutGapX)],
    align: String(container.layoutAlign || 'start'),
    align_content: String(container.layoutAlignContent || 'start'),
    justify: String(container.layoutJustify || 'start'),
    justify_items: String(container.layoutJustifyItems || 'start'),
    // A hidden container keeps its stored size, as a hidden group does, instead of letting
    // Hug collapse the container around members hidden along with the container.
    sizing: (['W', 'H'] as const).map((axis) =>
      on(container.hidden) || mode(container, axis) === 'fill' ? 'fixed' : mode(container, axis)
    ),
    items,
    columns: cols,
    rows,
  };
}

export interface LayoutEvaluation {
  boxes: Row[];
  findings: LayoutFinding[];
  passes: number;
  solved: number;
  grids: LayoutGrid[];
}
export type LayoutMeasure = (
  row: Row,
  availableWidth: number
) => Promise<{ width: number; height: number }>;

function inheritVisibility(boxes: Row[], byId: Map<string, number>): void {
  for (const row of boxes) {
    let o = String(row.group && boxes[byId.get(String(row.group))!]?.kind === 'group' ? row.group : owner(row));
    while (o) {
      const ancestor = boxes[byId.get(o)!];
      if (on(ancestor?.hidden)) {
        row.hidden = true;
        break;
      }
      o = String(ancestor?.group && boxes[byId.get(String(ancestor.group))!]?.kind === 'group' ? ancestor.group : owner(ancestor || {}));
    }
  }
}
function copyGrids(grids: LayoutGrid[]): LayoutGrid[] {
  return grids.map((g) => ({
    id: g.id,
    cells: g.cells?.map((c) => ({ ...c })),
    columns: g.columns.map((t) => [...t]),
    rows: g.rows.map((t) => [...t]),
  }));
}

const CSS_MM_PER_PX = 25.4 / 96;

function lockupProportion(row: Row): number {
  if (row.layoutLockupProportion !== '' && row.layoutLockupProportion != null)
    return number(row.layoutLockupProportion, 1);
  if (row.kind === 'image' && row.image && typeof row.image === 'object') {
    const img = row.image as Row;
    const iw = Number(img.width), ih = Number(img.height);
    if (Number.isFinite(iw) && Number.isFinite(ih) && iw > 0 && ih > 0) return iw / ih;
  }
  return Math.max(0.01, number(row.w, 100)) / Math.max(0.01, number(row.h, 100));
}

function lockupMemberOf(row: Row): LockupMember {
  const minPx = row.layoutLockupMinPx !== '' && row.layoutLockupMinPx != null ? number(row.layoutLockupMinPx) : undefined;
  const minMm = row.layoutLockupMinMm !== '' && row.layoutLockupMinMm != null ? number(row.layoutLockupMinMm) : undefined;
  return {
    id: id(row),
    proportion: lockupProportion(row),
    relativeHeight: row.layoutLockupHeight !== '' && row.layoutLockupHeight != null ? number(row.layoutLockupHeight, 1) : 1,
    clearSpace: row.layoutLockupClearSpace !== '' && row.layoutLockupClearSpace != null ? number(row.layoutLockupClearSpace, 0) : 0,
    ...(minPx !== undefined || minMm !== undefined ? { minSize: { ...(minPx !== undefined ? { px: minPx } : {}), ...(minMm !== undefined ? { mm: minMm } : {}) } } : {}),
  };
}

function placeLocalBox(container: Row, local: LockupBox): { x: number; y: number; w: number; h: number; rot: number } {
  const rot = number(container.rot);
  if (Math.abs(rot) < 1e-6) {
    return { x: number(container.x) + local.x, y: number(container.y) + local.y, w: Math.max(0.01, local.width), h: Math.max(0.01, local.height), rot };
  }
  const b = corners(container), a = (rot * Math.PI) / 180, c = cos(a), s = sin(a);
  const lcx = local.x + local.width / 2, lcy = local.y + local.height / 2;
  const gcx = b[0]! + lcx * c - lcy * s, gcy = b[1]! + lcx * s + lcy * c;
  return { x: gcx - local.width / 2, y: gcy - local.height / 2, w: Math.max(0.01, local.width), h: Math.max(0.01, local.height), rot };
}

function applyLockupChild(
  index: number,
  placed: { x: number; y: number; w: number; h: number; rot: number },
  boxes: Row[],
  children: ReadonlyMap<string, number[]>,
  visit: () => void,
): void {
  const old = boxes[index]!;
  const answerChild: Row = { ...old, x: placed.x, y: placed.y, w: placed.w, h: placed.h, rot: placed.rot };
  const nextChild = old.kind === 'group' ? settleGroupGeometry(old, answerChild) : answerChild;
  boxes[index] = nextChild;
  if (old.kind === 'group') carryGroupGeometry(old, nextChild, boxes, children, visit);
  if ((old.kind === 'frame' || hasDesignLayout([old])) && (nextChild.x !== old.x || nextChild.y !== old.y)) {
    const dx = number(nextChild.x) - number(old.x), dy = number(nextChild.y) - number(old.y);
    const pending = [...(children.get(id(old)) || [])];
    for (let q = 0; q < pending.length; q++) {
      visit();
      const child = pending[q]!, r = boxes[child]!;
      boxes[child] = { ...r, x: number(r.x) + dx, y: number(r.y) + dy };
      pending.push(...(children.get(id(r)) || []));
    }
  }
}

function evaluateLockupContainer(
  container: Row,
  memberIndices: number[],
  boxes: Row[],
  children: ReadonlyMap<string, number[]>,
  visit: () => void,
  findings: LayoutFinding[],
): void {
  const active = memberIndices.filter((n) => inFlow(boxes[n]!));
  const markIndices = active.filter((n) => boxes[n]!.layoutLockupRole !== 'divider');
  const dividerIndices = active.filter((n) => boxes[n]!.layoutLockupRole === 'divider');
  if (!markIndices.length) return;
  const members = markIndices.map((n) => lockupMemberOf(boxes[n]!));
  const hasDivider = dividerIndices.length > 0 || (container.layoutLockupDividerThickness !== '' && container.layoutLockupDividerThickness != null);
  const arrangement: LockupArrangement = {
    kind: String(container.layoutLockupKind || 'co-brand') as LockupKind,
    direction: String(container.layoutLockupDirection || 'auto') as 'auto' | 'row' | 'stack',
    gap: container.layoutLockupGap !== '' && container.layoutLockupGap != null ? number(container.layoutLockupGap, 0.5) : 0.5,
    ...(container.layoutLockupGapY !== '' && container.layoutLockupGapY != null ? { gapY: number(container.layoutLockupGapY) } : {}),
    ...(hasDivider ? {
      divider: {
        thickness: number(container.layoutLockupDividerThickness, 0.04),
        length: number(container.layoutLockupDividerLength, 1),
      },
    } : {}),
  };
  const pad = sides(container, 'layoutPad');
  const cw = Math.max(0.01, number(container.w, 100)), ch = Math.max(0.01, number(container.h, 100));
  const box: LockupBox = { x: pad[3]!, y: pad[0]!, width: Math.max(0, cw - pad[1]! - pad[3]!), height: Math.max(0, ch - pad[0]! - pad[2]!) };
  const measure = { pixelsPerUnit: 1, millimetresPerUnit: CSS_MM_PER_PX };
  let solved = solveLockup(members, arrangement, box, measure);
  if (!solved.ok) {
    for (const f of solved.failures) {
      findings.push({
        id: f.id,
        code: 'lockup.minimum',
        message: `Mark "${f.id}" is ${Math.round(f.drawnHeight * 10) / 10}px tall, below its minimum of ${Math.round(f.minimumHeight * 10) / 10}px.`,
      });
    }
    solved = solveLockup(members.map(({ minSize: _min, ...rest }) => rest), arrangement, box, measure);
  }
  if (!solved.ok) return;
  for (const [i, placement] of solved.marks.entries()) {
    const idx = markIndices[placement.index ?? i];
    if (idx === undefined) continue;
    applyLockupChild(idx, placeLocalBox(container, placement), boxes, children, visit);
  }
  for (const [i, idx] of dividerIndices.entries()) {
    const placement = solved.dividers[i];
    if (placement) {
      applyLockupChild(idx, placeLocalBox(container, placement), boxes, children, visit);
    } else {
      boxes[idx] = { ...boxes[idx]!, hidden: true };
    }
  }
}

/** Cache complete solver requests by container. Content-only edits outside layouts do no solver work. */
export function createDesignLayoutEvaluator(solve: LayoutSolver, measure?: LayoutMeasure) {
  const memo = new Map<string, Map<string, LayoutSolverOutput>>();
  let memoBytes = 0;
  const projections = new Map<string, { geometry: Map<string, Row>; grids: LayoutGrid[]; findings: LayoutFinding[] }>();
  return async (
    source: readonly Row[],
    tracks: readonly Row[] = [],
    resourceRevision: unknown = 0
  ): Promise<LayoutEvaluation> => {
    if (!Array.isArray(source) || !Array.isArray(tracks))
      return {
        boxes: [],
        findings: [
          { id: '', code: 'layout.input', message: 'Layout layers and tracks must be arrays.' },
        ],
        passes: 0,
        solved: 0,
        grids: [],
      };
    const intrinsicGroups = source.filter(row => row?.kind === 'group' && (mode(row, 'W') === 'hug' || mode(row, 'H') === 'hug'));
    if (!hasDesignLayout(source) && !intrinsicGroups.length)
      return { boxes: source as Row[], findings: [], passes: 0, solved: 0, grids: [] };
    const findings = validateDesignLayout(source, tracks);
    if (findings.length)
      return { boxes: source as Row[], findings, passes: 0, solved: 0, grids: [] };
    const boxes = source.map((r) => ({ ...r }));
    const byId = new Map(boxes.map((r, n) => [id(r), n]));
    const owner = (r: Row): string => boxes[byId.get(String(r.group || ''))!]?.kind === 'group' ? String(r.group) : String(r.layoutOwner || r.frame || '');
    const children = new Map<string, number[]>();
    for (const [n, r] of boxes.entries()) {
      const o = owner(r);
      if (o) {
        const list = children.get(o) || [];
        list.push(n);
        children.set(o, list);
      }
    }
    for (const list of children.values())
      list.sort(
        (a, b) => number(boxes[a]!.layoutOrder, a) - number(boxes[b]!.layoutOrder, b) || a - b
      );
    const containers = boxes.filter((r) => hasDesignLayout([r]));
    const depth = (r: Row) => {
      let d = 0,
        o = owner(r);
      while (o) {
        d++;
        o = owner(boxes[byId.get(o)!] || {});
      }
      return d;
    };
    containers.sort((a, b) => depth(b) - depth(a));
    const participating = new Set([...containers, ...intrinsicGroups].map(id)),
      pending = [...participating];
    for (let n = 0; n < pending.length; n++)
      for (const index of children.get(pending[n]!) || []) {
        const child = id(boxes[index]!);
        if (!participating.has(child)) {
          participating.add(child);
          pending.push(child);
        }
      }
    const ancestors = new Set<string>();
    for (const container of [...containers, ...intrinsicGroups]) {
      let o = owner(container);
      while (o) {
        if (!participating.has(o)) ancestors.add(o);
        o = owner(boxes[byId.get(o)!] || {});
      }
    }
    const geometryKey = JSON.stringify([
      resourceRevision,
      source
        .filter((r) => participating.has(id(r)))
        .map((r) => {
          const fields = Object.keys(r)
            .filter(
              (k) =>
                k.startsWith('layout') ||
                ['id', 'x', 'y', 'w', 'h', 'rot', 'frame', 'group', 'hidden', 'kind', 'textStory'].includes(
                  k
                )
            )
            .sort();
          const shape = fields.map((k) => [k, r[k]]);
          // Only intrinsically sized plain text can make content affect geometry. Timing
          // fields stay out of this key, so a timing edit does no layout work (see inFlow).
          if (
            isText(r) &&
            !r.textStory &&
            inFlow(r) &&
            (mode(r, 'W') === 'hug' || mode(r, 'H') === 'hug')
          )
            shape.push(['intrinsic', withoutTiming(r)]);
          if (r.kind === 'image' && (mode(r, 'W') === 'hug' || mode(r, 'H') === 'hug'))
            shape.push(['image', r.image]);
          return shape;
        }),
      source.filter((r) => ancestors.has(id(r))).map((r) => [id(r), owner(r), r.hidden, r.kind]),
      tracks,
    ]);
    const cached = projections.get(geometryKey);
    if (cached)
      return {
        boxes: source.map((r) => ({ ...r, ...cached.geometry.get(id(r)) })),
        findings: cached.findings.map((f) => ({ ...f })),
        passes: 0,
        solved: 0,
        grids: copyGrids(cached.grids),
      };
    inheritVisibility(boxes, byId);
    let solved = 0,
      passes = 0,
      work = 0;
    const visit = () => { if (++work > MAX_LAYOUT_REFLOW_WORK) throw new Error('Layout exceeds its aggregate reflow work budget.'); };
    const grids = new Map<string, LayoutGrid>();
    const active = new Set(containers.map(id));
    for (const k of memo.keys())
      if (!active.has(k)) {
        for (const key of memo.get(k)!.keys()) memoBytes -= key.length * 2;
        memo.delete(k);
      }
    try {
      // Geometry two passes back, to recognise two states that repeat.
      let earlier: string[] | undefined;
      // Members the solver left less than no room in the pass just run.
      const collapsed = new Set<string>();
      const lockupFindings: LayoutFinding[] = [];
      for (; passes < MAX_LAYOUT_PASSES; passes++) {
        collapsed.clear();
        lockupFindings.length = 0;
        const before = boxes.map((r) => [r.x, r.y, r.w, r.h, r.rot].join(','));
        const beforeValues = boxes.map((r) => [r.x, r.y, r.w, r.h, r.rot]);
        for (const group of intrinsicGroups) {
          const n = byId.get(id(group))!;
          boxes[n] = measureGroupBounds(boxes[n]!, boxes, children, visit);
        }
        for (const c of containers) {
          const index = byId.get(id(c))!;
          const container = boxes[index]!;
          const members = children.get(id(c)) || [];
          work += members.length + 1;
          if (work > MAX_LAYOUT_REFLOW_WORK)
            throw new Error('Layout exceeds its aggregate reflow work budget.');
          for (const n of members) {
            const row = boxes[n]!;
            if (row.layoutAngle !== '' && row.layoutAngle != null)
              boxes[n] = { ...row, rot: number(container.rot) + number(row.layoutAngle) };
            if (
              on(row.layoutAbsolute) &&
              row.layoutX !== '' &&
              row.layoutX != null &&
              row.layoutY !== '' &&
              row.layoutY != null
            ) {
              const b = corners(container),
                a = (number(container.rot) * Math.PI) / 180,
                u = [cos(a), sin(a)],
                v = [-sin(a), cos(a)],
                r = boxes[n]!;
              const angle = (number(r.rot) * Math.PI) / 180,
                cc = cos(angle),
                ss = sin(angle),
                w = number(r.w, 100),
                h = number(r.h, 100);
              const nx = b[0]! + u[0]! * number(row.layoutX) + v[0]! * number(row.layoutY),
                ny = b[1]! + u[1]! * number(row.layoutX) + v[1]! * number(row.layoutY);
              boxes[n] = {
                ...r,
                x: nx + (cc * w) / 2 - (ss * h) / 2 - w / 2,
                y: ny + (ss * w) / 2 + (cc * h) / 2 - h / 2,
              };
            }
            if (row.kind === 'group') carryGroupGeometry(row, boxes[n]!, boxes, children, visit);
          }
          for (const n of members) {
            let r = boxes[n]!;
            if (
              r.kind === 'image' &&
              r.image &&
              inFlow(r) &&
              (mode(r, 'W') === 'hug' || mode(r, 'H') === 'hug')
            ) {
              const image = r.image as Row,
                iw = Number(image.width),
                ih = Number(image.height);
              if (![iw, ih].every((n) => Number.isFinite(n) && n > 0 && n <= MAX_LAYOUT_SCALAR))
                throw new Error(
                  'An image with content sizing needs its intrinsic width and height. Reopen or replace the asset.'
                );
              const width =
                mode(r, 'W') === 'hug'
                  ? mode(r, 'H') === 'hug'
                    ? iw
                    : (number(r.h) * iw) / ih
                  : number(r.w);
              const height = mode(r, 'H') === 'hug' ? (width * ih) / iw : number(r.h);
              boxes[n] = r = { ...r, w: width, h: height };
            }
            if (
              !measure &&
              isText(r) &&
              !r.textStory &&
              inFlow(r) &&
              (mode(r, 'W') === 'hug' || mode(r, 'H') === 'hug')
            )
              throw new Error('Text with content sizing needs a font measurement capability.');
            if (
              !measure ||
              !isText(r) ||
              r.textStory ||
              !inFlow(r) ||
              (mode(r, 'W') !== 'hug' && mode(r, 'H') !== 'hug')
            )
              continue;
            const measured = await measure(
              r,
              mode(r, 'W') === 'hug' ? MAX_LAYOUT_SCALAR : number(r.w, 100)
            );
            boxes[n] = {
              ...r,
              ...(mode(r, 'W') === 'hug' ? { w: Math.max(0.01, measured.width) } : {}),
              ...(mode(r, 'H') === 'hug' ? { h: Math.max(0.01, measured.height) } : {}),
            };
          }
          if (container.layout === 'lockup') {
            evaluateLockupContainer(container, members, boxes, children, visit, lockupFindings);
            solved++;
            continue;
          }
          const req = designLayoutRequest(
            container,
            members.map((n) => boxes[n]!),
            tracks
          );
          const key = JSON.stringify(req);
          let entries = memo.get(id(c));
          if (!entries) {
            entries = new Map();
            memo.set(id(c), entries);
          }
          let answer = entries.get(key);
          if (!answer) {
            answer = settleFillMembers(req, solve(req), solve);
            solved++;
            if (entries.size >= MAX_LAYOUT_SOLVER_CACHE_ENTRIES) {
              const first = entries.keys().next().value!;
              memoBytes -= first.length * 2;
              entries.delete(first);
            }
            if (memoBytes + key.length * 2 > MAX_LAYOUT_SOLVER_CACHE_BYTES) {
              memo.clear();
              memoBytes = 0;
              entries = new Map();
              memo.set(id(c), entries);
            }
            entries.set(key, answer);
            memoBytes += key.length * 2;
          }
          const result = answer.bounds;
          if (container.layout === 'grid')
            grids.set(id(c), {
              id: id(c),
              columns: answer.columns || [],
              rows: answer.rows || [],
              cells: req.items.flatMap((item, n) =>
                item.hidden || item.absolute
                  ? []
                  : [
                      {
                        id: id(boxes[members[n]!]!),
                        row: item.cell[0]!,
                        column: item.cell[1]!,
                        rowSpan: item.cell[2]!,
                        columnSpan: item.cell[3]!,
                      },
                    ]
              ),
            });
          if (
            result.length !== members.length + 1 ||
            result.some((b) => b.length !== 8 || b.some((n) => !Number.isFinite(n)))
          )
            throw new Error('Layout solver returned invalid bounds.');
          const next = fromCorners(container, result[0]!, collapsed);
          boxes[index] = next;
          for (const [i, n] of members.entries()) {
            const old = boxes[n]!;
            const answerChild = fromCorners(old, result[i + 1]!, collapsed);
            const nextChild = old.kind === 'group' ? settleGroupGeometry(old, answerChild) : answerChild;
            boxes[n] = nextChild;
            if (old.kind === 'group') carryGroupGeometry(old, nextChild, boxes, children, visit);
            // Frame and layout-container children retain their own sizing rules.
            if (
              (old.kind === 'frame' || hasDesignLayout([old])) &&
              (nextChild.x !== old.x || nextChild.y !== old.y)
            ) {
              const dx = number(nextChild.x) - number(old.x),
                dy = number(nextChild.y) - number(old.y);
              const pending = [...(children.get(id(old)) || [])];
              for (let q = 0; q < pending.length; q++) {
                if (++work > MAX_LAYOUT_REFLOW_WORK)
                  throw new Error('Layout exceeds its aggregate reflow work budget.');
                const child = pending[q]!,
                  r = boxes[child]!;
                boxes[child] = { ...r, x: number(r.x) + dx, y: number(r.y) + dy };
                pending.push(...(children.get(id(r)) || []));
              }
            }
          }
        }
        if (boxes.every((r, n) => before[n] === [r.x, r.y, r.w, r.h, r.rot].join(','))) break;
        // A container solved from inside and again as a member can trade the last bits of a
        // number on every pass. Two states that repeat exactly and sit within the tolerance
        // are one layout. A wider swing, such as a line that wraps and unwraps, is still refused.
        if (
          earlier &&
          boxes.every((r, n) => earlier![n] === [r.x, r.y, r.w, r.h, r.rot].join(',')) &&
          boxes.every((r, n) =>
            [r.x, r.y, r.w, r.h, r.rot].every((value, k) => {
              const was = beforeValues[n]![k];
              return (
                value === was ||
                (typeof value === 'number' &&
                  typeof was === 'number' &&
                  Math.abs(value - was) < LAYOUT_SETTLE_TOLERANCE)
              );
            })
          )
        )
          break;
        earlier = before;
      }
      if (passes === 16)
        throw new Error(
          'Layout did not settle within 16 passes. Check content and fill sizing dependencies.'
        );
      for (const layer of collapsed) throw new LayoutNoRoom(layer);
      // Existing renderers receive artboard membership as a derived projection.
      for (const r of boxes)
        if (r.layoutOwner || boxes[byId.get(String(r.group))!]?.kind === 'group') {
          let o = owner(r);
          while (o) {
            const p = boxes[byId.get(o)!];
            if (p?.kind === 'frame') {
              r.frame = o;
              break;
            }
            o = owner(p || {});
          }
        }
      inheritVisibility(boxes, byId);
      const gridResults = [...grids.values()];
      if (geometryKey.length < MAX_LAYOUT_PROJECTION_KEY_CHARS) {
        const geometry = new Map<string, Row>();
        for (const row of boxes)
          if (participating.has(id(row)))
            geometry.set(id(row), {
              x: row.x,
              y: row.y,
              w: row.w,
              h: row.h,
              rot: row.rot,
              ...((row.layoutOwner || row.group) && 'frame' in row ? { frame: row.frame } : {}),
              ...(row.hidden !== source[byId.get(id(row))!]!.hidden ? { hidden: row.hidden } : {}),
            });
        if (projections.size >= MAX_LAYOUT_PROJECTIONS)
          projections.delete(projections.keys().next().value!);
        projections.set(geometryKey, { geometry, grids: gridResults, findings: lockupFindings.map((f) => ({ ...f })) });
      }
      return { boxes, findings: lockupFindings, passes: passes + 1, solved, grids: copyGrids(gridResults) };
    } catch (e) {
      return {
        boxes: source as Row[],
        findings: [e instanceof LayoutNoRoom
          ? { id: e.layer, code: 'layout.no-room', message: e.message }
          : { id: '', code: 'layout.evaluation', message: (e as Error).message }],
        passes,
        solved,
        grids: [],
      };
    }
  };
}

/** Restore source fields after canvas reads evaluated geometry. Only intentional changes are written. */
export function designLayoutSourceEdit(
  source: readonly Row[],
  evaluated: readonly Row[],
  proposed: readonly Row[],
  options: { groupSizeAxes?: ReadonlyMap<string, ReadonlySet<'W' | 'H'>> } = {}
): Row[] {
  const src = new Map(source.map((r) => [id(r), r])),
    prev = new Map(evaluated.map((r) => [id(r), r]));
  const changedGroups = new Set(proposed.filter(row => src.get(id(row))?.kind === 'group' && prev.has(id(row)) && ['x','y','w','h','rot'].some(field => row[field] !== prev.get(id(row))![field])).map(id));
  const hierarchy = changedGroups.size ? designHierarchyIndex(source) : null;
  const groupIntents = new Set([...changedGroups].filter(group => !hierarchy || !designHierarchyAncestors(hierarchy,group).some(ancestor => changedGroups.has(ancestor))));
  const materialized = hierarchy ? designHierarchyDescendants(hierarchy,groupIntents) : new Set<string>();
  return proposed.map((r) => {
    const old = src.get(id(r)),
      shown = prev.get(id(r));
    if (!old || !shown) return r;
    const next = { ...r };
    for (const k of ['x', 'y', 'w', 'h', 'rot', 'frame', 'hidden'])
      if (r[k] === shown[k] && (!materialized.has(id(r)) || k === 'frame' || k === 'hidden')) {
        if (k in old) next[k] = old[k];
        else delete next[k];
      }
    if (
      (!materialized.has(id(r)) || groupIntents.has(id(r))) && (old.layoutOwner ||
      old.kind === 'group' ||
      old.layout === 'flex' ||
      old.layout === 'grid' ||
      old.layout === 'lockup' ||
      src.get(owner(old))?.layout === 'flex' ||
      src.get(owner(old))?.layout === 'grid' ||
      src.get(owner(old))?.layout === 'lockup')
    ) {
      const requested = old.kind === 'group' ? options.groupSizeAxes?.get(id(r)) : undefined;
      if (r.w !== shown.w && (!requested || requested.has('W'))) next.layoutW = 'fixed';
      if (r.h !== shown.h && (!requested || requested.has('H'))) next.layoutH = 'fixed';
    }
    return next;
  });
}

/** Copy/delete scope uses ownership, independently of the visible artboard projection. */
export function designLayoutDescendants(
  rows: readonly Row[],
  selected: ReadonlySet<string>
): Set<string> {
  const result = new Set(selected), pending = [...result];
  const index = designHierarchyIndex(rows);
  for (let n = 0; n < pending.length; n++)
    for (const child of index.children.get(pending[n]!) || [])
      if (!result.has(child)) { result.add(child); pending.push(child); }
  return result;
}
export function remapDesignLayout(
  rows: readonly Row[],
  tracks: readonly Row[],
  copies: ReadonlyMap<string, string>
) {
  const mapped = rows.map((r) => {
    const next: Row = { ...r, id: copies.get(id(r)) || id(r) };
    for (const key of ['layoutOwner', 'frame'])
      if (copies.has(String(r[key]))) next[key] = copies.get(String(r[key]));
    if (next.layoutOwner) next.frame = '';
    return next;
  });
  return {
    boxes: mapped,
    tracks: tracks
      .filter((t) => copies.has(String(t.container)))
      .map((t) => ({ ...t, container: copies.get(String(t.container)) })),
  };
}
