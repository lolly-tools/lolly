// SPDX-License-Identifier: MPL-2.0
/** Pure mark placement. All proportions and spacing come from the caller. */
export type LockupKind = 'co-brand' | 'endorse' | 'expanded' | 'versus' | 'strip';

export interface LockupMember {
  id: string;
  /** Width divided by height of the mark's drawn bounds. */
  proportion: number;
  relativeHeight: number;
  /** Clear space on every side, in this member's drawn heights. */
  clearSpace: number;
  /** Minimum drawn height. When both are supplied, both must be met. */
  minSize?: { px?: number; mm?: number };
}

export interface LockupArrangement {
  kind: LockupKind;
  /** In units of the common height before relative heights are applied. */
  gap: number;
  /** Dimensions in the same units as gap. No paint or text is selected here. */
  divider?: { thickness: number; length: number };
  /** Auto compares a row with a stack. Strip always considers consecutive rows. */
  direction?: 'auto' | 'row' | 'stack';
}

export interface LockupBox { x: number; y: number; width: number; height: number }
export interface LockupMeasure {
  pixelsPerUnit: number;
  /** Required when any member states a minimum in millimetres. */
  millimetresPerUnit?: number;
}
export interface LockupPlacement extends LockupBox { id: string; index: number }
export interface LockupMinimumFailure {
  id: string;
  index: number;
  drawnHeight: number;
  minimumHeight: number;
  minSize: { px?: number; mm?: number };
}
export type LockupResult = {
  ok: true;
  direction: 'row' | 'stack' | 'rows';
  scale: number;
  marks: LockupPlacement[];
  dividers: LockupBox[];
} | {
  ok: false;
  code: 'lockup.minimum';
  failures: LockupMinimumFailure[];
};

interface Run {
  marks: LockupPlacement[];
  dividers: LockupBox[];
  width: number;
  height: number;
}

function nonnegative(value: number, path: string): void {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${path} must be finite and nonnegative`);
}

function positive(value: number, path: string): void {
  nonnegative(value, path);
  if (value === 0) throw new RangeError(`${path} must be positive`);
}

/** One row or stack at unit scale, including the marks' outside clear space. */
function run(members: readonly LockupMember[], arrangement: LockupArrangement, stack: boolean, offset = 0): Run {
  const marks: LockupPlacement[] = [];
  const dividers: LockupBox[] = [];
  const clear = Math.max(...members.map(m => m.clearSpace * m.relativeHeight));
  const cross = Math.max(...members.map(m => stack ? m.proportion * m.relativeHeight : m.relativeHeight), arrangement.divider?.length ?? 0);
  let along = clear;
  for (const [i, member] of members.entries()) {
    const width = member.proportion * member.relativeHeight;
    const height = member.relativeHeight;
    if (i > 0) {
      const previous = members[i - 1]!;
      const gap = Math.max(arrangement.gap, previous.clearSpace * previous.relativeHeight, member.clearSpace * member.relativeHeight);
      along += gap;
      if (arrangement.divider) {
        const { length, thickness } = arrangement.divider;
        dividers.push(stack
          ? { x: clear + (cross - length) / 2, y: along, width: length, height: thickness }
          : { x: along, y: clear + (cross - length) / 2, width: thickness, height: length });
        along += thickness + gap;
      }
    }
    marks.push({ id: member.id, index: offset + i, width, height,
      x: stack ? clear + (cross - width) / 2 : along,
      y: stack ? along : clear + (cross - height) / 2 });
    along += stack ? height : width;
  }
  along += clear;
  const width = stack ? cross + 2 * clear : along;
  const height = stack ? along : cross + 2 * clear;
  positive(width, 'layout.width'); positive(height, 'layout.height');
  return { marks, dividers, width, height };
}

function fit(run: Run, box: LockupBox): number {
  return Math.min(box.width / run.width, box.height / run.height);
}

/** The shortest partition at a given scale, retaining every member's input order. */
function stripRows(runs: Run[][], count: number, width: number, scale: number, gap: number): Run[] | null {
  const heights = new Array<number>(count + 1).fill(Infinity);
  const previous = new Array<number>(count + 1).fill(-1);
  heights[0] = 0;
  for (let end = 1; end <= count; end++) {
    for (let start = 0; start < end; start++) {
      const row = runs[start]![end - start - 1]!;
      if (row.width * scale > width) continue;
      // Each row retains its outside clear space, including beside a different row.
      const height = heights[start]! + row.height + (start ? gap : 0);
      if (height < heights[end]!) { heights[end] = height; previous[end] = start; }
    }
  }
  if (!Number.isFinite(heights[count])) return null;
  const rows: Run[] = [];
  for (let end = count; end > 0;) {
    const start = previous[end]!;
    rows.push(runs[start]![end - start - 1]!);
    end = start;
  }
  return rows.reverse();
}

function combineRows(rows: Run[], gap: number): Run {
  const width = Math.max(...rows.map(row => row.width));
  const result: Run = { width, height: 0, marks: [], dividers: [] };
  for (const row of rows) {
    const x = (width - row.width) / 2;
    const y = result.height;
    result.marks.push(...row.marks.map(mark => ({ ...mark, x: mark.x + x, y: mark.y + y })));
    result.dividers.push(...row.dividers.map(divider => ({ ...divider, x: divider.x + x, y: divider.y + y })));
    result.height += row.height + gap;
  }
  result.height -= gap;
  return result;
}

/**
 * Scale marks, spaces and dividers together. Refuse an infeasible minimum without
 * returning undersized placements. Arrangement kinds select no implicit weights.
 */
export function solveLockup(
  members: readonly LockupMember[], arrangement: LockupArrangement, box: LockupBox, measure: LockupMeasure,
): LockupResult {
  if (!['co-brand', 'endorse', 'expanded', 'versus', 'strip'].includes(arrangement.kind)) throw new RangeError('Unknown lockup arrangement');
  if (arrangement.direction !== undefined && !['auto', 'row', 'stack'].includes(arrangement.direction)) throw new RangeError('Unknown lockup direction');
  if (!Number.isFinite(box.x) || !Number.isFinite(box.y)) throw new RangeError('Lockup position must be finite');
  nonnegative(box.width, 'box.width'); nonnegative(box.height, 'box.height');
  if (!Number.isFinite(box.x + box.width) || !Number.isFinite(box.y + box.height)) throw new RangeError('Lockup bounds must be finite');
  nonnegative(arrangement.gap, 'arrangement.gap');
  positive(measure.pixelsPerUnit, 'measure.pixelsPerUnit');
  if (measure.millimetresPerUnit !== undefined) positive(measure.millimetresPerUnit, 'measure.millimetresPerUnit');
  if (arrangement.divider) {
    positive(arrangement.divider.length, 'divider.length');
    positive(arrangement.divider.thickness, 'divider.thickness');
  }
  const minimums = members.map((member, index) => {
    positive(member.proportion, `members[${index}].proportion`);
    positive(member.relativeHeight, `members[${index}].relativeHeight`);
    nonnegative(member.clearSpace, `members[${index}].clearSpace`);
    if (member.minSize?.px !== undefined) nonnegative(member.minSize.px, `members[${index}].minSize.px`);
    if (member.minSize?.mm !== undefined) {
      nonnegative(member.minSize.mm, `members[${index}].minSize.mm`);
      if (measure.millimetresPerUnit === undefined) throw new RangeError(`${member.id}: a minimum in mm needs measure.millimetresPerUnit`);
    }
    return Math.max((member.minSize?.px ?? 0) / measure.pixelsPerUnit,
      (member.minSize?.mm ?? 0) / (measure.millimetresPerUnit ?? 1));
  });
  if (!members.length) return { ok: true, direction: 'row', scale: 0, marks: [], dividers: [] };
  let layout = run(members, arrangement, false);
  let scale = fit(layout, box);
  let direction: 'row' | 'stack' | 'rows' = 'row';
  if (arrangement.kind === 'strip') {
    const runs = members.map((_, start) => members.slice(start).map((__, end) => run(members.slice(start, start + end + 1), arrangement, false, start)));
    let low = 0;
    let high = Math.min(...members.map((_, i) => fit(runs[i]![0]!, box)));
    let rows = runs.map(row => row[0]!);
    for (let step = 0; step < 64; step++) {
      const candidate = (low + high) / 2;
      const next = stripRows(runs, members.length, box.width, candidate, arrangement.gap);
      if (next && combineRows(next, arrangement.gap).height * candidate <= box.height) {
        low = candidate; rows = next;
      } else high = candidate;
    }
    layout = combineRows(rows, arrangement.gap);
    scale = fit(layout, box);
    direction = rows.length === 1 ? 'row' : 'rows';
  } else if (arrangement.direction !== 'row') {
    const stack = run(members, arrangement, true);
    const stackScale = fit(stack, box);
    if (arrangement.direction === 'stack' || stackScale > scale) { layout = stack; scale = stackScale; direction = 'stack'; }
  }
  nonnegative(scale, 'layout.scale');
  const failures = members.flatMap((member, index): LockupMinimumFailure[] => {
    const drawnHeight = scale * member.relativeHeight;
    const minimumHeight = minimums[index]!;
    return drawnHeight < minimumHeight ? [{ id: member.id, index, drawnHeight, minimumHeight, minSize: { ...member.minSize } }] : [];
  });
  if (failures.length) return { ok: false, code: 'lockup.minimum', failures };
  const x = box.x + (box.width - layout.width * scale) / 2;
  const y = box.y + (box.height - layout.height * scale) / 2;
  const transform = <T extends LockupBox>(item: T): T => ({ ...item, x: x + item.x * scale, y: y + item.y * scale, width: item.width * scale, height: item.height * scale });
  return { ok: true, direction, scale, marks: layout.marks.map(transform), dividers: layout.dividers.map(transform) };
}
