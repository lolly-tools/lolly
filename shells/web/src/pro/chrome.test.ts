// SPDX-License-Identifier: MPL-2.0
/**
 * The Sizes choice in the Batch toolbar (plan 377): One size first, then each size set
 * by its label, with a label kept as text.
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/chrome.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { batchSizesField } from './chrome.ts';

test('Sizes lists One size first, then each set by its label', () => {
  const { document } = new JSDOM('<!doctype html>').window;
  const field = batchSizesField(document, [{ id: 'notice', label: 'Notice' }, { id: 'social', label: 'Social <posts>' }], 'social');
  const select = field.querySelector('select')!;
  assert.equal(field.id, 'pro-sizes-field');
  assert.equal(select.id, 'pro-sizes');
  assert.equal(select.getAttribute('aria-label'), 'Sizes');
  assert.deepEqual([...select.options].map(o => [o.value, o.textContent]), [['', 'One size'], ['notice', 'Notice'], ['social', 'Social <posts>']]);
  assert.equal(select.value, 'social');
  assert.equal(field.firstChild!.textContent, 'Sizes');
  assert.equal(batchSizesField(document, [{ id: 'notice', label: 'Notice' }], '').querySelector('select')!.value, '');
});
