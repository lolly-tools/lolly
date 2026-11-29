// SPDX-License-Identifier: MPL-2.0
/** Pure mark placement. All proportions and spacing come from the caller. */
export type LockupKind = 'co-brand' | 'endorse' | 'expanded' | 'versus' | 'strip';

export interface LockupMember {
  id: string;
  /** Width divided by height of the mark's drawn bounds. */
  proportion: number;
  relativeHeight: number;
  /** Clear space from other marks and dividers, in this member's drawn heights. */
  clearSpace: number;
  /** Minimum drawn height. When both are supplied, both must be met. */
  minSize?: { px?: number; mm?: number };
}

export interface LockupArrangement {
  kind: LockupKind;
  /** In units of the common height before relative heights are applied. */
  gap: number;
  /** Space between strip rows, in common heights. Defaults to gap. */
  gapY?: number;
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
  clearSpace: number;
}

function nonnegative(value: number, path: string): void {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${path} must be finite and nonnegative`);
}

function positive(value: number, path: string): void {
  nonnegative(value, path);
  if (value === 0) throw new RangeError(`${path} must be positive`);
}

/** One row or stack at unit scale. Only the caller's box sets the outer edges. */
function run(members: readonly LockupMember[], arrangement: LockupArrangement, stack: boolean, offset = 0): Run {
  const marks: LockupPlacement[] = [];
  const dividers: LockupBox[] = [];
  const clear = Math.max(...members.map(m => m.clearSpace * m.relativeHeight));
  const cross = Math.max(...members.map(m => stack ? m.proportion * m.relativeHeight : m.relativeHeight), arrangement.divider?.length ?? 0);
  let along = 0;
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
          ? { x: (cross - length) / 2, y: along, width: length, height: thickness }
          : { x: along, y: (cross - length) / 2, width: thickness, height: length });
        along += thickness + gap;
      }
    }
    marks.push({ id: member.id, index: offset + i, width, height,
      x: stack ? (cross - width) / 2 : along,
      y: stack ? along : (cross - height) / 2 });
    along += stack ? height : width;
  }
  const width = stack ? cross : along;
  const height = stack ? along : cross;
  positive(width, 'layout.width'); positive(height, 'layout.height');
  return { marks, dividers, width, height, clearSpace: clear };
}

function fit(run: Run, box: LockupBox): number {
  return Math.min(box.width / run.width, box.height / run.height);
}

/** Balanced consecutive rows, with any extra marks on the earlier rows. */
function stripRows(members: readonly LockupMember[], arrangement: LockupArrangement, count: number): Run[] {
  const rows: Run[] = [];
  const perRow = Math.floor(members.length / count);
  const extra = members.length % count;
  let start = 0;
  for (let row = 0; row < count; row++) {
    const end = start + perRow + (row < extra ? 1 : 0);
    rows.push(run(members.slice(start, end), arrangement, false, start));
    start = end;
  }
  return rows;
}

function combineRows(rows: Run[], gap: number): Run {
  const width = Math.max(...rows.map(row => row.width));
  const result: Run = { width, height: 0, marks: [], dividers: [], clearSpace: 0 };
  for (const [index, row] of rows.entries()) {
    if (index) result.height += Math.max(gap, rows[index - 1]!.clearSpace, row.clearSpace);
    const x = (width - row.width) / 2;
    const y = result.height;
    result.marks.push(...row.marks.map(mark => ({ ...mark, x: mark.x + x, y: mark.y + y })));
    result.dividers.push(...row.dividers.map(divider => ({ ...divider, x: divider.x + x, y: divider.y + y })));
    result.height += row.height;
  }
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
  if (arrangement.gapY !== undefined) nonnegative(arrangement.gapY, 'arrangement.gapY');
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
    for (let count = 2; count <= members.length; count++) {
      const candidate = combineRows(stripRows(members, arrangement, count), arrangement.gapY ?? arrangement.gap);
      const candidateScale = fit(candidate, box);
      if (candidateScale > scale) { layout = candidate; scale = candidateScale; direction = 'rows'; }
    }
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
