// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickPlateGround, solveLockup } from '../engine/src/lockup.ts';
import type { LockupArrangement, LockupBox, LockupKind, LockupMember, LockupResult } from '../engine/src/lockup.ts';

const kinds: LockupKind[] = ['co-brand', 'endorse', 'expanded', 'versus', 'strip'];
const members: LockupMember[] = [
  { id: 'lolly-demo', proportion: 2, relativeHeight: 1, clearSpace: 0.2, minSize: { px: 40 } },
  { id: 'partner', proportion: 1, relativeHeight: 0.75, clearSpace: 0.5, minSize: { px: 60 } },
];
const sizes = [{ width: 1200, height: 628 }, { width: 1080, height: 1080 }, { width: 1080, height: 1920 }];
const measure = { pixelsPerUnit: 1 };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7, `${a} vs ${b}`);

function assertInside(result: LockupResult, box: LockupBox, input: LockupMember[]): asserts result is Extract<LockupResult, { ok: true }> {
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  assert.deepEqual(result.marks.map(mark => mark.id), input.map(member => member.id));
  for (const [index, mark] of result.marks.entries()) {
    const member = input[index]!;
    near(mark.width / mark.height, member.proportion);
    near(mark.height / member.relativeHeight, result.scale);
  }
  for (const item of [...result.marks, ...result.dividers]) {
    for (const value of [item.x, item.y, item.width, item.height]) assert.ok(Number.isFinite(value));
    assert.ok(item.x >= box.x - 1e-7 && item.y >= box.y - 1e-7);
    assert.ok(item.x + item.width <= box.x + box.width + 1e-7);
    assert.ok(item.y + item.height <= box.y + box.height + 1e-7);
  }
}

for (const kind of kinds) {
  for (const size of sizes) {
    test(`${kind} fits ${size.width} x ${size.height} without changing order or proportions`, () => {
      const box = { x: 7, y: 11, ...size };
      const arrangement: LockupArrangement = { kind, gap: 0.1, divider: { thickness: 0.02, length: 0.8 } };
      const before = JSON.stringify({ members, arrangement, box });
      const result = solveLockup(members, arrangement, box, measure);
      assertInside(result, box, members);
      assert.deepEqual(solveLockup(members, arrangement, box, measure), result);
      assert.equal(JSON.stringify({ members, arrangement, box }), before);
      for (const mark of result.marks) assert.ok(mark.height >= members[mark.index]!.minSize!.px!);
    });
  }
}

test('auto chooses the larger marks, while an explicit direction is retained', () => {
  const arrangement: LockupArrangement = { kind: 'co-brand', gap: 0.2 };
  for (const size of sizes) {
    const box = { x: 0, y: 0, ...size };
    const auto = solveLockup(members, arrangement, box, measure);
    const row = solveLockup(members, { ...arrangement, direction: 'row' }, box, measure);
    const stack = solveLockup(members, { ...arrangement, direction: 'stack' }, box, measure);
    assert.ok(auto.ok && row.ok && stack.ok);
    assert.equal(row.direction, 'row');
    assert.equal(stack.direction, 'stack');
    assert.equal(auto.scale, Math.max(row.scale, stack.scale));
  }
});

test('clear space separates marks without reducing the outer box', () => {
  const input = members.map(member => ({ ...member, relativeHeight: 1, clearSpace: 0.5 }));
  for (const direction of ['row', 'stack'] as const) {
    const box = { x: 48, y: 48, width: 984, height: 1824 };
    const result = solveLockup(input, { kind: 'co-brand', direction, gap: 0 }, box, measure);
    assertInside(result, box, input);
    const [a, b] = result.marks;
    if (direction === 'row') {
      near(a!.x, box.x);
      near(b!.x + b!.width, box.x + box.width);
      near(b!.x - a!.x - a!.width, result.scale / 2);
    } else {
      near(a!.x, box.x);
      near(a!.width, box.width);
      near(b!.y - a!.y - a!.height, result.scale / 2);
    }
  }
  const only = solveLockup([input[0]!], { kind: 'co-brand', gap: 0 }, { x: 0, y: 0, width: 200, height: 100 }, measure);
  assert.ok(only.ok);
  assert.deepEqual(only.marks[0], { id: 'lolly-demo', index: 0, x: 0, y: 0, width: 200, height: 100 });
});

test('both neighbours clear the rule by the larger need or the supplied gap', () => {
  for (const direction of ['row', 'stack'] as const) {
    for (const gap of [0.1, 0.7]) {
      const box = { x: 0, y: 0, width: 1200, height: 1200 };
      const result = solveLockup(members, { kind: 'versus', direction, gap, divider: { thickness: 0.03, length: 1 } }, box, measure);
      assertInside(result, box, members);
      const [a, b] = result.marks;
      const rule = result.dividers[0]!;
      const needed = Math.max(gap * result.scale, a!.height * members[0]!.clearSpace, b!.height * members[1]!.clearSpace);
      if (direction === 'row') {
        near(rule.x - a!.x - a!.width, needed);
        near(b!.x - rule.x - rule.width, needed);
      } else {
        near(rule.y - a!.y - a!.height, needed);
        near(b!.y - rule.y - rule.height, needed);
      }
    }
  }
});

test('minimum is the drawn height, including both pixel and millimetre requirements', () => {
  const mark: LockupMember = { id: 'partner', proportion: 3, relativeHeight: 1, clearSpace: 0, minSize: { px: 120, mm: 20 } };
  const arrangement: LockupArrangement = { kind: 'expanded', gap: 0 };
  const box = { x: 0, y: 0, width: 300, height: 100 };
  const units = { pixelsPerUnit: 2, millimetresPerUnit: 0.2 };
  const exact = solveLockup([mark], arrangement, box, units);
  assert.ok(exact.ok);
  near(exact.marks[0]!.height, 100);
  const refused = solveLockup([mark], arrangement, { ...box, width: 299 }, units);
  assert.equal(refused.ok, false);
  if (refused.ok) return;
  assert.equal(refused.code, 'lockup.minimum');
  assert.deepEqual(refused.failures, [{ id: 'partner', index: 0, drawnHeight: 299 / 3, minimumHeight: 100, minSize: { px: 120, mm: 20 } }]);
  assert.equal('marks' in refused, false);
  assert.throws(() => solveLockup([mark], arrangement, box, measure), /partner:.*millimetresPerUnit/);
});

test('the stricter neighbour refuses the arrangement instead of being shrunk', () => {
  const input = members.map(member => ({ ...member, minSize: { px: member.id === 'partner' ? 500 : 5 } }));
  const result = solveLockup(input, { kind: 'endorse', gap: 0.1 }, { x: 0, y: 0, width: 100, height: 100 }, measure);
  assert.ok(!result.ok);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0]!.id, 'partner');
  assert.equal(result.failures[0]!.minimumHeight, 500);
  assert.ok(result.failures[0]!.drawnHeight < 500);
});

test('strip takes more rows to keep the minimum, retaining relative heights and order', () => {
  const input = Array.from({ length: 6 }, (_, index) => ({ id: `guest-${index}`, proportion: 2, relativeHeight: 1, clearSpace: 0.1, minSize: { px: 80 } }));
  const box = { x: 0, y: 0, width: 500, height: 500 };
  const row = solveLockup(input, { kind: 'co-brand', direction: 'row', gap: 0.2 }, box, measure);
  assert.ok(!row.ok);
  const strip = solveLockup(input, { kind: 'strip', gap: 0.2 }, box, measure);
  assertInside(strip, box, input);
  assert.equal(strip.direction, 'rows');
  assert.ok(strip.marks.every(mark => mark.height >= 80));
});

for (const [count, width, height, expectedRows] of [
  [6, 1920, 400, [3, 3]], [6, 600, 400, [2, 2, 2]],
  [7, 1920, 400, [4, 3]], [6, 1920, 250, [6]],
] as const) {
  test(`strip balances ${count} marks at ${width} by ${height} and maximises their height`, () => {
    const input = Array.from({ length: count }, (_, index) => ({
      id: `guest-${index}`, proportion: index % 2 ? 2 : 2.25, relativeHeight: 1, clearSpace: 0,
    }));
    const box = { x: 48, y: 48, width: width - 96, height: height - 96 };
    const result = solveLockup(input, { kind: 'strip', gap: 0.2, gapY: 0.25 }, box, measure);
    assertInside(result, box, input);
    const rows = [...new Set(result.marks.map(mark => mark.y))].map(y => result.marks.filter(mark => mark.y === y));
    assert.deepEqual(rows.map(row => row.length), expectedRows);
    for (const [index, row] of rows.entries()) {
      near((row[0]!.x + row.at(-1)!.x + row.at(-1)!.width) / 2, width / 2);
      if (index) near(row[0]!.y - rows[index - 1]![0]!.y - result.scale, result.scale * 0.25);
    }
    // Independently compare the width and height limits for every row count.
    const heights = Array.from({ length: count }, (_, i) => {
      const lines = i + 1;
      let start = 0;
      const widths = Array.from({ length: lines }, (_, line) => {
        const length = Math.floor(count / lines) + (line < count % lines ? 1 : 0);
        const row = input.slice(start, start + length);
        start += length;
        return row.reduce((sum, mark) => sum + mark.proportion, 0) + (length - 1) * 0.2;
      });
      return Math.min(box.width / Math.max(...widths), box.height / (lines + (lines - 1) * 0.25));
    });
    near(result.scale, Math.max(...heights));
  });
}

test('strip ties choose fewer rows, including a single row', () => {
  for (const [count, width, height, rowCount] of [[4, 4, 2, 1], [6, 6, 6, 2]] as const) {
    const input = Array.from({ length: count }, (_, index) => ({ id: String(index), proportion: 1, relativeHeight: 1, clearSpace: 0 }));
    const result = solveLockup(input, { kind: 'strip', gap: 0 }, { x: 0, y: 0, width, height }, measure);
    assert.ok(result.ok);
    assert.equal(new Set(result.marks.map(mark => mark.y)).size, rowCount);
  }
});

test('strip row clearance respects the marks and the separate row gap', () => {
  const input = Array.from({ length: 4 }, (_, index) => ({ id: String(index), proportion: 2, relativeHeight: 1, clearSpace: 0.5 }));
  for (const gapY of [0.1, 0.8]) {
    const result = solveLockup(input, { kind: 'strip', gap: 0.1, gapY }, { x: 0, y: 0, width: 400, height: 300 }, measure);
    assert.ok(result.ok);
    near(result.marks[2]!.y - result.marks[0]!.y - result.scale, result.scale * Math.max(0.5, gapY));
  }
});

test('empty and invalid inputs are deterministic', () => {
  const box = { x: 0, y: 0, width: 100, height: 100 };
  const arrangement: LockupArrangement = { kind: 'co-brand', gap: 0 };
  assert.deepEqual(solveLockup([], arrangement, box, measure), { ok: true, direction: 'row', scale: 0, marks: [], dividers: [] });
  for (const proportion of [0, -1, Infinity, NaN]) {
    assert.throws(() => solveLockup([{ ...members[0]!, proportion }], arrangement, box, measure), RangeError);
  }
  assert.throws(() => solveLockup(members, arrangement, box, { pixelsPerUnit: 0 }), RangeError);
  assert.throws(() => solveLockup(members, { ...arrangement, gapY: -1 }, box, measure), RangeError);
  assert.throws(() => solveLockup(members, { ...arrangement, divider: { thickness: 0, length: 1 } }, box, measure), RangeError);
  assert.throws(() => solveLockup([{ ...members[0]!, proportion: 1e308, relativeHeight: 1e308 }], arrangement, box, measure), RangeError);
});

test('seeded fuzz keeps finite boxes, clearance, order and minimum refusals', () => {
  let seed = 388;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  for (let sample = 0; sample < 150; sample++) {
    const input = Array.from({ length: 1 + Math.floor(random() * 8) }, (_, index): LockupMember => ({
      id: `guest-${index}`, proportion: 0.25 + random() * 4, relativeHeight: 0.25 + random() * 2,
      clearSpace: random(), minSize: { px: 5 + random() * 50 },
    }));
    const box = { x: random() * 100, y: random() * 100, width: 100 + random() * 1800, height: 100 + random() * 1800 };
    const result = solveLockup(input, { kind: kinds[sample % kinds.length]!, gap: random(), divider: { thickness: 0.02, length: 0.8 } }, box, measure);
    if (!result.ok) {
      assert.ok(result.failures.length);
      for (const failure of result.failures) assert.ok(failure.drawnHeight < failure.minimumHeight);
      continue;
    }
    assertInside(result, box, input);
    for (const [i, a] of result.marks.entries()) {
      assert.ok(a.height >= input[i]!.minSize!.px!);
      const clear = input[i]!.clearSpace * a.height;
      for (const b of [...result.marks.slice(i + 1), ...result.dividers]) {
        assert.ok(a.x + a.width + clear <= b.x + 1e-7 || b.x + b.width + clear <= a.x + 1e-7 || a.y + a.height + clear <= b.y + 1e-7 || b.y + b.height + clear <= a.y + 1e-7);
      }
    }
  }
});

test('cross joiner occupies a square box with scaled strokeWidth and preserves clear space', () => {
  for (const direction of ['row', 'stack'] as const) {
    const box = { x: 20, y: 30, width: 1000, height: 800 };
    const result = solveLockup(
      members,
      { kind: 'co-brand', direction, gap: 0.1, divider: { kind: 'cross', thickness: 0.04, length: 0.35 } },
      box,
      measure,
    );
    assertInside(result, box, members);
    assert.equal(result.dividers.length, 1);
    const cross = result.dividers[0]!;
    assert.equal(cross.kind, 'cross');
    near(cross.width, cross.height);
    near(cross.width, 0.35 * result.scale);
    near(cross.strokeWidth!, 0.04 * result.scale);
    const [a, b] = result.marks;
    const needed = Math.max(0.1 * result.scale, a!.height * members[0]!.clearSpace, b!.height * members[1]!.clearSpace);
    if (direction === 'row') {
      near(cross.x - a!.x - a!.width, needed);
      near(b!.x - cross.x - cross.width, needed);
    } else {
      near(cross.y - a!.y - a!.height, needed);
      near(b!.y - cross.y - cross.height, needed);
    }
  }
});

test('backing plate surrounds its mark, stays inside box and preserves clear space', () => {
  const plated: LockupMember[] = [
    { id: 'lead', proportion: 2, relativeHeight: 1, clearSpace: 0.5 },
    { id: 'council', proportion: 1.5, relativeHeight: 1, clearSpace: 0.5, plate: { pad: 0.3, radius: 0.15 } },
  ];
  for (const direction of ['row', 'stack'] as const) {
    const box = { x: 48, y: 48, width: 1104, height: 624 };
    const result = solveLockup(
      plated,
      { kind: 'co-brand', direction, gap: 0, divider: { kind: 'cross', thickness: 0.04, length: 0.34 } },
      box,
      measure,
    );
    assertInside(result, box, plated);
    assert.equal(result.plates?.length, 1);
    const plate = result.plates![0]!;
    const mark = result.marks[1]!;
    const cross = result.dividers[0]!;
    assert.equal(plate.id, 'council');
    assert.equal(plate.index, 1);
    const pad = 0.3 * mark.height;
    near(plate.x, mark.x - pad);
    near(plate.y, mark.y - pad);
    near(plate.width, mark.width + 2 * pad);
    near(plate.height, mark.height + 2 * pad);
    near(plate.radius, 0.15 * mark.height);
    assert.ok(plate.x >= box.x - 1e-7 && plate.y >= box.y - 1e-7);
    assert.ok(plate.x + plate.width <= box.x + box.width + 1e-7);
    assert.ok(plate.y + plate.height <= box.y + box.height + 1e-7);
    if (direction === 'row') near(plate.x - cross.x - cross.width, 0.5 * mark.height);
    else near(plate.y - cross.y - cross.height, 0.5 * mark.height);
  }
});

test('pickPlateGround returns null when allowed and picks an allowed plate colour when excluded', () => {
  assert.equal(pickPlateGround({ surface: 'light', colour: '#ffffff' }, ['#ffffff', '#000000']), null);
  assert.equal(pickPlateGround({ surface: 'dark', colour: '#020202' }, ['#ffffff', '#000000']), null);
  assert.equal(pickPlateGround({ surface: 'light', colour: '#e6d9c2' }, ['#ffffff', '#000000']), '#ffffff');
  assert.equal(pickPlateGround({ surface: 'light', colour: '#e6d9c2' }, ['#000000']), '#000000');
  assert.equal(pickPlateGround({ surface: 'dark', colour: '#033633' }, ['light']), '#ffffff');
  assert.equal(pickPlateGround({ surface: 'light', colour: '#f5f5f5' }, ['dark', 'photo']), '#000000');
  assert.equal(pickPlateGround({ surface: 'dark', colour: '#033633' }, ['dark', 'photo']), null);
});
