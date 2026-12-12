// SPDX-License-Identifier: MPL-2.0
/**
 * A saved batch keeps the size set its rows are drawn at (plan 377), and a batch drawn
 * at One size saves exactly what it saved before.
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/sessions.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { rowsFromSnapshot, snapshotFromState, type SessionRow } from './sessions.ts';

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

test('a file awaiting a template survives save and reopen while a spare blank row is omitted', async () => {
  const blank = (): SessionRow => ({ toolId: '', values: {}, manifest: null });
  const source = { ...blank(), filename: 'Flight pixel', sourceAssetId: 'user/flight-pixel' };
  const snapshot = snapshotFromState(state({ rows: [source, blank()] }));
  const [restored] = await rowsFromSnapshot(JSON.parse(JSON.stringify(snapshot)), { newRow: blank });
  assert.equal(snapshot.rows.length, 1);
  assert.equal(restored?.sourceAssetId, source.sourceAssetId);
  assert.equal(restored?.filename, source.filename);
  assert.equal(restored?.toolId, '');
});
