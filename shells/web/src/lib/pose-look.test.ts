// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { between, lookFor, moved, onStep, readFrame, readViews, sameHold, settled, turned, wrapTurn, zoomed, type PoseRanges } from './pose-look.ts';

const rig = (attrs: string): Element => new JSDOM(`<svg viewBox="0 0 800 600" ${attrs}></svg>`).window.document.querySelector('svg')!;
const VIEW = 'data-pose-view="30 8 50 420 300 400 300 1 0 0"';
const ranges: PoseRanges = {
  orbit: { min: -180, max: 180, step: 1 }, elevation: { min: -35, max: 55, step: 1 },
  scale: { min: 0.25, max: 3, step: 0.01 }, x: { min: -100, max: 100, step: 0.5 }, y: { min: -100, max: 100, step: 0.5 },
};
const near = (a: number, b: number, by = 1e-6): void => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('a drawing says how its figure lies in the picture, and half a sentence is no figure', () => {
  const f = readFrame(rig(VIEW))!;
  assert.deepEqual([f.orbit, f.elevation, f.k, f.x, f.y, f.ax, f.ay, f.width, f.height], [30, 8, 50, 420, 300, 400, 300, 800, 600]);
  assert.deepEqual(f.hold, { orbit: 30, elevation: 8, scale: 1, x: 0, y: 0 });
  for (const bad of ['', 'data-pose-view=""', 'data-pose-view="30 8 50"', 'data-pose-view="30 8 0 420 300 400 300 1 0 0"', 'data-pose-view="30 8 50 420 x 400 300 1 0 0"']) assert.equal(readFrame(rig(bad)), null, bad);
});

test('a turn goes all the way round and the height stops at its ends', () => {
  assert.equal(wrapTurn(190), -170);
  assert.equal(wrapTurn(-541), 179);
  const from = { orbit: 170, elevation: 50, scale: 1, x: 0, y: 0 };
  assert.deepEqual(turned(from, 20, 20, ranges), { ...from, orbit: -170, elevation: 55 });
  assert.deepEqual(turned(from, 20, 20, {}), from, 'a locked input stays as it was');
});

test('a zoom keeps the point under the fingers where it is', () => {
  const f = readFrame(rig(VIEW))!;
  const at = { x: 520, y: 180 };
  const was = lookFor(f, f.hold);
  const next = zoomed(f.hold, 1.8, f, ranges, at);
  const now = lookFor(f, next);
  near(next.scale, 1.8);
  near((at.x - now.x) / now.k, (at.x - was.x) / was.k);
  near((at.y - now.y) / now.k, (at.y - was.y) / was.k);
  assert.equal(zoomed(f.hold, 100, f, ranges).scale, 3);
  assert.equal(zoomed(f.hold, Number.NaN, f, ranges), f.hold);
});

test('a move is a share of the picture, so the same hold fits any canvas', () => {
  const f = readFrame(rig(VIEW))!;
  const next = moved(f.hold, 80, -60, f, ranges);
  near(next.x, 10);
  near(next.y, -10);
  near(lookFor(f, next).x, 500);
  near(lookFor(f, next).y, 240);
});

test('what is saved sits on the grid of each input', () => {
  assert.equal(onStep(ranges.scale, 1.23456), 1.23);
  assert.equal(onStep(ranges.x, -0.1), 0);
  const kept = settled({ orbit: 180.4, elevation: 8.4, scale: 1.234, x: 3.3, y: -3.3 }, ranges);
  assert.deepEqual(kept, { orbit: -180, elevation: 8, scale: 1.23, x: 3.5, y: -3.5 });
  assert.ok(sameHold(kept, { ...kept, orbit: 180 }), 'both ends of the turn are one place');
});

test('a glide takes the short way round', () => {
  const a = { orbit: 170, elevation: 0, k: 10, x: 0, y: 0 };
  const b = { orbit: -170, elevation: 10, k: 40, x: 10, y: 0 };
  const half = between(a, b, 0.5);
  near(Math.abs(half.orbit), 180);
  near(half.k, 20);
  assert.equal(between(a, b, 1), b);
});

test('views are read by name and nonsense is left out', () => {
  assert.deepEqual(readViews(rig('data-pose-views="front 0 8 side 90 8 <b> 1 2 back x 8"')), [{ id: 'front', orbit: 0, elevation: 8 }, { id: 'side', orbit: 90, elevation: 8 }]);
  assert.deepEqual(readViews(rig('')), []);
});
