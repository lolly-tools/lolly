// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for Unpack's page-range normalization and controls (plan 380 M3).
 *
 *   node --test shells/web/src/views/pdf-extract-range.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_UNPACK_WINDOW,
  defaultPageRange,
  normalizePageRange,
  pageIndicesForRange,
  pageRangeMarkup,
} from './pdf-extract-range.ts';

test('defaultPageRange caps initial open at 40 pages while keeping shorter files whole', () => {
  assert.equal(DEFAULT_UNPACK_WINDOW, 40);
  assert.deepEqual(defaultPageRange(12), { from: 1, to: 12 });
  assert.deepEqual(defaultPageRange(40), { from: 1, to: 40 });
  assert.deepEqual(defaultPageRange(120), { from: 1, to: 40 });
  assert.deepEqual(defaultPageRange(0), { from: 1, to: 1 });
});

test('normalizePageRange clamps bounds, swaps reversed inputs and enforces the span cap', () => {
  assert.deepEqual(normalizePageRange(41, 80, 120), { from: 41, to: 80 });
  assert.deepEqual(normalizePageRange('80', '41', 120), { from: 41, to: 80 });
  assert.deepEqual(normalizePageRange(-5, 999, 120), { from: 1, to: 120 });
  assert.deepEqual(normalizePageRange(10, 600, 800, 400), { from: 10, to: 409 });
  assert.deepEqual(normalizePageRange('bad', '', 120), { from: 1, to: 40 });
});

test('pageIndicesForRange converts 1-based inclusive pages to 0-based handle indices', () => {
  assert.deepEqual(pageIndicesForRange({ from: 41, to: 44 }), [40, 41, 42, 43]);
  assert.deepEqual(pageIndicesForRange({ from: 1, to: 1 }), [0]);
});

test('pageRangeMarkup omits the control for single-page files and renders accessible inputs for multi-page files', () => {
  assert.equal(pageRangeMarkup({ from: 1, to: 1 }, 1), '');
  const html = pageRangeMarkup({ from: 41, to: 80 }, 120);
  assert.ok(html.includes('data-page-range'));
  assert.ok(html.includes('name="from"') && html.includes('value="41"'));
  assert.ok(html.includes('name="to"') && html.includes('value="80"'));
  assert.ok(html.includes('max="120"'));
});
