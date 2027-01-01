// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('grouped bar chart skips null and empty cells instead of coercing them to zero', () => {
  const tpl = readFileSync(new URL('../community/chart/template.html', import.meta.url), 'utf8');
  assert.match(
    tpl,
    /if\s*\(\s*raw\s*==\s*null\s*\|\|\s*raw\s*===\s*''\s*\|\|\s*!isFinite\(v\)\s*\)\s*return;/,
    'layoutGroupedBars must guard against +null === 0 and +\'\' === 0 before drawing bars or value labels',
  );
  // Check sort/stack/domain helpers guard blanks too.
  const blankGuards = tpl.match(/raw != null && raw !== '' && isFinite\(\+raw\)/g) ?? [];
  const domGuards = tpl.match(/v != null && v !== '' && isFinite\(\+v\)/g) ?? [];
  assert.ok(blankGuards.length >= 2, 'sort total and stack rows should ignore blank cells');
  assert.ok(domGuards.length >= 2, 'grouped axis extent should ignore blank cells');
});
