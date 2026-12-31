// SPDX-License-Identifier: MPL-2.0
/** The length a moving piece states for itself, read by the Duration field and by an export that was given none. */
import test from 'node:test';
import assert from 'node:assert/strict';

import { MAX_TIME_S } from '../views/timeline-math.ts';
import { statedClipSeconds } from './stated-length.ts';

/** A canvas root. `own` is its own data-clip-ms, `inner` that of an element inside the root. */
const root = (own: string | null, inner: string | null = null): Element => {
  const stamped = (value: string | null): unknown => (value == null ? null : { getAttribute: () => value });
  return { matches: () => own != null, getAttribute: () => own, querySelector: () => stamped(inner) } as unknown as Element;
};

test('the length is read from the stage, or from the root when the root is the stage', () => {
  assert.equal(statedClipSeconds(root(null, '3000')), 3);
  assert.equal(statedClipSeconds(root('4200', '900')), 4.2);
  assert.equal(statedClipSeconds(root(null, '84886')), 84.89, 'to the centisecond');
});

test('a piece that states no usable length has none', () => {
  for (const value of [null, '', '0', '-5', 'soon']) assert.equal(statedClipSeconds(root(null, value)), null, String(value));
  assert.equal(statedClipSeconds(null), null);
  assert.equal(statedClipSeconds(undefined), null);
});

test('the length stays inside the limits of the Duration field', () => {
  assert.equal(statedClipSeconds(root('20')), 0.1);
  assert.equal(statedClipSeconds(root('99999999')), MAX_TIME_S);
});
