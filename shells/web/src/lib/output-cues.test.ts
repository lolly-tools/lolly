// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGamepadCueDecoder } from './output-cues.ts';

test('createGamepadCueDecoder emits rising-edge actions once per press', () => {
  const decoder = createGamepadCueDecoder();
  assert.deepEqual(decoder.update(1 << 2), ['score.home.inc']);
  // Holding the same button emits nothing.
  assert.deepEqual(decoder.update(1 << 2), []);
  // Pressing another while still holding fires only the new one.
  assert.deepEqual(decoder.update((1 << 2) | (1 << 5)), ['scene.next']);
  // Release and press again triggers cleanly.
  assert.deepEqual(decoder.update(0), []);
  assert.deepEqual(decoder.update(1 << 1), ['hold.toggle']);
});
