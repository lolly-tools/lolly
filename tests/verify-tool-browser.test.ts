// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateFramingDrift } from '../scripts/verify-tool-browser.ts';

test('evaluateFramingDrift flags Pilot 3 scale drift beyond tolerance', () => {
  const pilot3 = evaluateFramingDrift('pose-geeko', 274, 241, 5);
  assert.equal(pilot3.ok, false);
  assert.ok(pilot3.driftPct > 10, `expected >10% drift, got ${pilot3.driftPct}%`);

  const stable = evaluateFramingDrift('quote-card', 600, 600, 5);
  assert.equal(stable.ok, true);
  assert.equal(stable.driftPct, 0);

  const missing = evaluateFramingDrift('empty', 0, 0, 5);
  assert.equal(missing.ok, true);
});
