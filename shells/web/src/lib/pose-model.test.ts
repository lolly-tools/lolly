// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readPoseText } from './pose-model.ts';
import { poseModelOf } from './pose-view.ts';

const base64 = (list: { buffer: ArrayBufferLike; byteOffset: number; byteLength: number }): string => Buffer.from(list.buffer as ArrayBuffer, list.byteOffset, list.byteLength).toString('base64');
const LIGHT = { key: [0.4, 0.7, 0.6], k: 1, sky: 0.5, fill: 0.2, rim: 0.3, dark: 0.4, warm: [1, 1, 1] };
/** One triangle in the text a tool hands over. */
function text(change: Record<string, unknown> = {}, lines: Record<number, string> = {}): string {
  const all = [
    JSON.stringify({ v: 1, key: 'cat-fine', at: [0, 6, 0], eye: 55, flip: false, yaw: 0, step: 0.0005, light: LIGHT, floor: null, finish: [[128, 40, 0, 0]], ...change }),
    base64(Int16Array.from([0, 0, 0, 2000, 0, 0, 0, 2000, 0])), base64(Int8Array.from([0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0])),
    base64(Uint8Array.from([200, 100, 50, 255, 200, 100, 50, 255, 200, 100, 50, 255])), base64(Uint8Array.from([0, 0, 0])), base64(Uint16Array.from([0, 1, 2])), '',
  ];
  for (const [i, line] of Object.entries(lines)) all[Number(i)] = line;
  return all.join('\n');
}

test('the text a tool hands over becomes a model the viewer takes', () => {
  const read = readPoseText(text())!;
  assert.equal(read.key, 'cat-fine');
  const model = poseModelOf(read.model)!;
  assert.ok(model);
  assert.deepEqual([...model.position].map((v) => Number(v.toFixed(4))), [0, 0, 0, 1, 0, 0, 0, 1, 0]);
  assert.deepEqual([...model.index], [0, 1, 2]);
  assert.deepEqual([...model.finish.subarray(0, 4)], [128, 40, 0, 0]);
});

test('what a row of the finish table says about shade and side light reaches every corner of that row', () => {
  const rows = { finish: [[128, 40, 0, 0], [20, 180, 0, 0]] }, own = { 4: base64(Uint8Array.from([0, 1, 0])) };
  const model = poseModelOf(readPoseText(text({ ...rows, lift: [0, 223], even: [0, 219.4] }, own))!.model)!;
  assert.deepEqual([[...model.lift!], [...model.even!]], [[0, 223, 0], [0, 219, 0]]);
  for (const lists of [{}, { lift: null, even: 'all' }, { lift: [1], even: [1, 2, 3] }, { lift: ['Infinity', 0], even: [[255], null] }]) {
    const plain = poseModelOf(readPoseText(text({ ...rows, ...lists }, own))!.model)!;
    assert.deepEqual([plain.lift, plain.even], [undefined, undefined], 'an older tool says nothing of the kind, and a list that does not fit the table says nothing either');
  }
});

test('a text that does not add up is no model, and never an error', () => {
  for (const [why, bad] of Object.entries({
    empty: '', words: 'hello', 'no key': text({ key: '' }), 'another version': text({ v: 2 }), 'no step': text({ step: 0 }), 'no table': text({ finish: null }),
    'broken base64': text({}, { 1: '%%%' }), 'half a corner': text({}, { 1: base64(Int16Array.from([1, 2])) }), 'a finish that is not there': text({}, { 4: base64(Uint8Array.from([0, 7, 0])) }), 'cut short': text().split('\n').slice(0, 3).join('\n'),
  })) assert.equal(readPoseText(bad), null, why);
  const beyond = readPoseText(text({}, { 5: base64(Uint16Array.from([0, 1, 9])) }));
  assert.equal(beyond && poseModelOf(beyond.model), null, 'a corner that is not there');
});
