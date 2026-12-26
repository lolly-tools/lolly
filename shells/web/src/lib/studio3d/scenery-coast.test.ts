// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mainBeachDeck, coastHeight } from './scenery-coast.ts';

test('Main Beach has an open, level timber deck at the edge of the sand', () => {
  const deck = mainBeachDeck(true);
  const positions = deck.geometry.getAttribute('position');
  const colors = deck.geometry.getAttribute('color');
  let edges = 0;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    assert.ok(y <= 0.651, 'no posts or handrails above the boards');
    if (y < 0.649) continue;
    const d = -positions.getZ(i);
    if (d < -10 || d > 16) continue;
    const sand = coastHeight('main-beach', positions.getX(i), d, 0.5, 1);
    assert.ok(y >= sand && y - sand < 0.11, 'a small step onto the beach');
    if (deck.geometry.getAttribute('uv').getX(i) === 1) {
      assert.ok(colors.getY(i) > 0.4 && colors.getX(i) > colors.getY(i), 'light blonde wood');
      edges++;
    }
  }
  assert.ok(edges > 100);
  deck.geometry.dispose();
  deck.material.dispose();
});
