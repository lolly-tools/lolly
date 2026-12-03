// SPDX-License-Identifier: MPL-2.0
/**
 * Grid cells of a Design row's named fields (plan 377): a cell shows the session's
 * value until edited, and a paste is coerced by the field's own input.
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/cell-data.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readCell, writeCell, writeMappedRow } from './cell-data.ts';
import { PAGE_KEY, rowFieldColumns } from './model.ts';
import { DESIGN_MANIFEST, noticeSession } from './__fixtures__/design-notice.ts';

const DEFAULTS = { unit: 'px', dpi: 300 };

test('a field cell reads the session until it is written, and writes under its column key', () => {
  const row = { toolId: 'design', manifest: DESIGN_MANIFEST, values: noticeSession() };
  const [headline, photo] = rowFieldColumns(row.values);
  assert.equal(readCell(row, headline!.key, DEFAULTS), 'Water main works');
  assert.equal(readCell(row, photo!.key, DEFAULTS), 'lolly/demo/lolly-spin');
  assert.equal(writeCell(row, headline!.key, 'Road closed'), true);
  assert.equal(row.values[headline!.key], 'Road closed');
  assert.equal(readCell(row, headline!.key, DEFAULTS), 'Road closed');
  // Design's own inputs are not this row's cells.
  assert.equal(writeCell(row, 'guides', 'x'), false);
  assert.equal(readCell(row, 'boxes', DEFAULTS), '');
  // The page column takes an artboard id.
  assert.equal(writeCell(row, PAGE_KEY, 'strip'), true);
  assert.equal(readCell(row, PAGE_KEY, DEFAULTS), 'strip');
  // A pasted row mapped by column key fills the fields.
  assert.equal(writeMappedRow(row, ['Open day', '#abcdef'], [headline!.key, rowFieldColumns(row.values)[2]!.key]), 2);
  assert.equal(row.values[headline!.key], 'Open day');
});
