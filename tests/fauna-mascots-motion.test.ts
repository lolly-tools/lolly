// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANIMALS, rim } from './helpers/fauna-mascots.ts';
import { cast, change, inspect, shot } from './helpers/fauna-motion.ts';

test('a clay loop keeps one connected animal in shot and returns to the same pixels', async () => {
  assert.deepEqual([...cast].sort(), [...ANIMALS].sort());
  for (const animal of cast) {
    const render = shot(animal, 6);
    const first = await render(0, 112);
    const last = await render(71 / 72, 112);
    const across = await render(0.25, 112);
    const back = await render(0.75, 112);
    for (const [i, frame] of [first, across, back, last].entries()) {
      const { width, height, data } = frame;
      const stat = inspect(frame);
      const label = `${animal} sample ${i} ${JSON.stringify(stat)}`;
      assert.equal(width, 112, label);
      assert.equal(height, 112, label);
      assert.ok(stat.area > width * height / 10, label);
      assert.ok(stat.margin >= 3 && rim(data, width, height) <= 6, label);
      assert.equal(stat.holes, 0, label);
      assert.equal(stat.detached, 0, label);
    }
    assert.ok(change(across, back) > 2, animal + ' changes pose');
    assert.ok(change(last, first) < change(across, back), animal + ' wraps without a jump');
    const end = await render(1, 112);
    assert.ok(Buffer.from(first.data).equals(Buffer.from(end.data)), animal + ' closes exactly');
  }
});

test('the silhouette check distinguishes an internal hole, a loose part and a shadow', () => {
  const data = new Uint8ClampedArray(10 * 10 * 4);
  for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) data[(10 * y + x) * 4 + 3] = 255;
  data[4 * 33 + 3] = 0;
  data[4 * 77 + 3] = 255;
  data[4 * 81 + 3] = 150;
  assert.deepEqual(inspect({ data, width: 10, height: 10 }), { area: 25, margin: 1, holes: 1, detached: 1 });
});
