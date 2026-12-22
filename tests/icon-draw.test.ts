// SPDX-License-Identifier: MPL-2.0
/** An icon from strokes (engine icon-draw.ts, plan 442). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawIcon, iconDrawingSvg, type IconDrawResult } from '../engine/src/icon-draw.ts';

const line = (part: string, ...points: number[][]) => ({ shape: 'line', part, points, closed: false });
const UMBRELLA = { shapes: [
  { shape: 'arc', part: 'base', centre: [12, 12], radius: 9, from: 180, to: 0 },
  line('base', [3, 12], [21, 12]),
  line('accent', [12, 12], [12, 19]),
  { shape: 'arc', part: 'accent', centre: [10, 19], radius: 2, from: 0, to: 180 },
] };
const fault = (r: IconDrawResult) => (r.ok ? 'drawn' : r.fault);
const bounds = (d: string) => {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  return [Math.min(...n), Math.max(...n)] as const;
};

test('strokes come out as two filled, themable paths inside the grid', () => {
  const r = drawIcon(UMBRELLA);
  assert.ok(r.ok);
  const svg = iconDrawingSvg(r.drawing, { c1: '#112233', c2: '#445566' });
  assert.match(svg, /^<svg [^>]*viewBox="0 0 24 24"><defs><style>\.c1\{fill:#112233\}\.c2\{fill:#445566\}<\/style>/);
  assert.equal((svg.match(/<path /g) ?? []).length, 2);
  assert.ok(!/stroke/.test(svg));
  for (const d of [r.drawing.base, r.drawing.accent]) {
    const [low, high] = bounds(d);
    assert.ok(low >= 0.9 && high <= 23.1, `${low} to ${high}`);
  }
  assert.deepEqual(drawIcon(UMBRELLA), r, 'the same strokes draw the same icon');
});

test('a small or off-centre drawing is fitted to the grid', () => {
  const r = drawIcon({ shapes: [line('base', [2, 2], [8, 2], [8, 8]), line('accent', [2, 8], [4, 8])] });
  assert.ok(r.ok);
  const [low, high] = bounds(r.drawing.base);
  assert.ok(low < 1.5 && high > 22.5, `${low} to ${high}`);
});

test('a drawing that cannot work as an icon says why', () => {
  assert.equal(fault(drawIcon(null)), 'unreadable');
  assert.equal(fault(drawIcon({ shapes: [{ shape: 'path', d: 'M0 0' }] })), 'unreadable');
  assert.equal(fault(drawIcon({ shapes: [line('base', [5, 5], [5, 5]), line('accent', [5, 5], [5, 5])] })), 'unreadable');
  assert.equal(fault(drawIcon({ shapes: [line('base', [2, 2], [22, 22]), line('base', [2, 22], [22, 2])] })), 'one-part');
  assert.equal(fault(drawIcon({ shapes: [line('base', [2, 12], [12, 12]), line('accent', [12, 12], [22, 12])] })), 'faint');
  const rows = Array.from({ length: 10 }, (_, i) => line(i % 2 ? 'accent' : 'base', [2, 2 + i * 2.2], [22, 2 + i * 2.2]));
  assert.equal(fault(drawIcon({ shapes: rows })), 'crowded');
});

test('nothing but numbers reaches the file', () => {
  const bad = '"/><script>alert(1)</script>';
  const r = drawIcon({ shapes: [
    ...UMBRELLA.shapes, { shape: 'circle', part: bad, centre: [bad, 3], radius: 2 }, { shape: 'box', part: 'base', at: [Infinity, 1e300], width: NaN, height: 2 },
  ] });
  assert.ok(r.ok);
  assert.equal(r.shapes.length, 4);
  assert.ok(!iconDrawingSvg(r.drawing, { c1: bad, c2: 'url(x)' }).includes('script'));
});

test('a drawing that would hold up a server is refused before it is outlined', () => {
  const shapes = [0, 1, 2, 3].map(i => ({ shape: 'curve', part: i ? 'base' : 'accent', closed: true, points: Array.from({ length: 10 }, (_, k) => k % 2 ? [22, 22 - i - k / 5] : [2, 2 + i + k / 5]) }));
  const start = performance.now();
  assert.deepEqual(drawIcon({ shapes }), { ok: false, fault: 'crowded' });
  assert.ok(performance.now() - start < 100);
});
