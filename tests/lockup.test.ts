// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveLockup } from '../engine/src/lockup.ts';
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
    const clear = member.clearSpace * mark.height;
    assert.ok(mark.x - clear >= box.x - 1e-7);
    assert.ok(mark.y - clear >= box.y - 1e-7);
    assert.ok(mark.x + mark.width + clear <= box.x + box.width + 1e-7);
    assert.ok(mark.y + mark.height + clear <= box.y + box.height + 1e-7);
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

test('empty and invalid inputs are deterministic', () => {
  const box = { x: 0, y: 0, width: 100, height: 100 };
  const arrangement: LockupArrangement = { kind: 'co-brand', gap: 0 };
  assert.deepEqual(solveLockup([], arrangement, box, measure), { ok: true, direction: 'row', scale: 0, marks: [], dividers: [] });
  for (const proportion of [0, -1, Infinity, NaN]) {
    assert.throws(() => solveLockup([{ ...members[0]!, proportion }], arrangement, box, measure), RangeError);
  }
  assert.throws(() => solveLockup(members, arrangement, box, { pixelsPerUnit: 0 }), RangeError);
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
      for (const b of [...result.marks.slice(i + 1), ...result.dividers]) {
        assert.ok(a.x + a.width <= b.x + 1e-7 || b.x + b.width <= a.x + 1e-7 || a.y + a.height <= b.y + 1e-7 || b.y + b.height <= a.y + 1e-7);
      }
    }
  }
});
