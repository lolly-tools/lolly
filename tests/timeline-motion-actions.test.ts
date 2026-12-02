// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKf } from '../engine/src/keyframes.ts';
import { fitKfSelection, staggerOverlays, type TimeCfg } from '../shells/web/src/views/timeline-math.ts';
import { staggerOrderIds } from '../shells/web/src/views/timeline-stagger.ts';

const cfg: TimeCfg = { idField: 'id', startField: 'start', durField: 'dur', clipInField: 'clipIn', speedField: 'speed', enterField: 'enter', exitField: 'exit', enterMsField: 'enterMs', exitMsField: 'exitMs', muteField: 'mute', laneField: 'lane' };

test('fit selected keys anchors the first, preserves relative spacing, curves, values and path handles', () => {
  const keys = parseKf('t0_x0*t100_eo_x10_y20_ho(15)(30)*t300_x40_y50_hi(-5)(-10)*t500_x80*t2000_x90');
  const next = fitKfSelection(keys, [100, 300, 500], 800, 3000)!;
  assert.deepEqual(next.map(k => k.t), [0, 100, 500, 900, 2000]);
  next.forEach((k, i) => { assert.deepEqual({ ...k, t: keys[i]!.t }, keys[i]); });
  assert.deepEqual(keys.map(k => k.t), [0, 100, 300, 500, 2000]);
});

test('fit refuses zero spans, nonfinite duration, collisions, rounding collisions and clip overflow atomically', () => {
  const keys = parseKf('t0_x0*t100_x10*t200_x20*t300_x30');
  for (const ms of [0, -1, NaN, Infinity]) assert.equal(fitKfSelection(keys, [0, 100], ms), null);
  assert.equal(fitKfSelection(keys, [100], 100), null);
  assert.equal(fitKfSelection(keys, [100, 200], 200), null, 'collides with unselected key');
  assert.equal(fitKfSelection(keys, [0, 100, 200, 300], 1), null, 'integer millisecond collision');
  assert.equal(fitKfSelection(keys, [100, 200, 300], 300, 350), null, 'first key plus duration crosses clip end');
  assert.deepEqual(fitKfSelection(keys, [100, 200, 300], 200, 300), keys, 'equal duration is a valid no-op');
});

test('stagger orders share one chronological anchor, keep durations and ignore unselected or magnetic clips', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, start: i + 2, dur: i + 1, lane: '' }));
  const all = [...rows, { id: 'main', start: 0, dur: 5, lane: 'seq' }, { id: 'still', start: '', dur: 5, lane: '' }];
  const ids = all.map(r => r.id).reverse();
  assert.deepEqual(staggerOrderIds(all, cfg, ids, 'forward'), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(staggerOrderIds(all, cfg, ids, 'reverse'), ['e', 'd', 'c', 'b', 'a']);
  assert.deepEqual(staggerOrderIds(all, cfg, ids, 'center'), ['c', 'b', 'd', 'a', 'e']);
  const random = staggerOrderIds(all, cfg, ids, 'random');
  assert.deepEqual(staggerOrderIds(all, cfg, [...ids].reverse(), 'random'), random);
  assert.deepEqual([...random].sort(), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(staggerOrderIds(staggerOverlays(all, cfg, ids, 0.2, random), cfg, ids, 'random'), random, 'applying then reopening keeps the random order');
  const next = staggerOverlays(all, cfg, ids, 0.2, ['e', 'd', 'c', 'b', 'a']);
  assert.deepEqual(next.slice(0, 5).map(r => Number(r.start)), [2.8, 2.6, 2.4, 2.2, 2]);
  assert.deepEqual(next.map(r => r.dur), all.map(r => r.dur));
  assert.deepEqual(next.slice(5), all.slice(5));
});
