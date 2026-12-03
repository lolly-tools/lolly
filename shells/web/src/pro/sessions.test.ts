// SPDX-License-Identifier: MPL-2.0
/**
 * A saved batch keeps the size set its rows are drawn at (plan 377), and a batch drawn
 * at One size saves exactly what it saved before.
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/sessions.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshotFromState } from './sessions.ts';

const state = (over: Record<string, unknown> = {}) => ({
  format: 'png', unit: 'px', dpi: 300, zipName: '', collapsed: [], colWidths: {},
  rows: [{ toolId: 'design', values: {}, manifest: null }], ...over,
});

test('a snapshot keeps the chosen size set', () => {
  assert.equal(snapshotFromState(state({ sizeSet: 'notice' })).sizeSet, 'notice');
});

test('One size writes no size set, so an older snapshot reads the same', () => {
  assert.ok(!('sizeSet' in snapshotFromState(state())));
  assert.ok(!('sizeSet' in snapshotFromState(state({ sizeSet: '' }))));
});
