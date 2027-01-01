// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  delimiterLabel,
  detectTableDelimiter,
  isNumericColumn,
  parseDelimitedTable,
  serializeDelimitedTable,
} from './table-text-editor.ts';

test('parseDelimitedTable preserves blanks distinctly from zero and keeps delimiter', () => {
  const semi = 'Region;Actual;Notes\nWest;-95,75;Loss\nEast;0;Zero\nNorth;;Blank\n';
  const parsed = parseDelimitedTable(semi);
  assert.equal(parsed.delimiter, ';');
  assert.equal(parsed.markdownPipe, false);
  assert.equal(parsed.hasUnclosedQuote, false);
  assert.deepEqual(parsed.table.columns, ['Region', 'Actual', 'Notes']);
  assert.deepEqual(parsed.table.rows, [
    ['West', '-95,75', 'Loss'],
    ['East', '0', 'Zero'],
    ['North', '', 'Blank'],
  ]);
  const out = serializeDelimitedTable(parsed.table, parsed.delimiter);
  assert.equal(out, 'Region;Actual;Notes\nWest;-95,75;Loss\nEast;0;Zero\nNorth;;Blank');
});

test('parseDelimitedTable round-trips quoted commas, doubled quotes and embedded newlines', () => {
  const csv = 'Item,Note,Value\n"Coffee, roasted","He said ""hi""",42\nTea,"Line 1\nLine 2",18';
  const parsed = parseDelimitedTable(csv);
  assert.equal(parsed.delimiter, ',');
  assert.deepEqual(parsed.table.rows[0], ['Coffee, roasted', 'He said "hi"', '42']);
  assert.deepEqual(parsed.table.rows[1], ['Tea', 'Line 1\nLine 2', '18']);
  assert.equal(serializeDelimitedTable(parsed.table, ','), csv);
});

test('parseDelimitedTable flags unclosed quotes honestly without crashing', () => {
  const broken = 'A,B\n"unclosed,10';
  const parsed = parseDelimitedTable(broken);
  assert.equal(parsed.hasUnclosedQuote, true);
  assert.equal(parsed.table.columns[0], 'A');
});

test('parseDelimitedTable handles Markdown pipe tables and ragged rows', () => {
  const md = '| Quarter | Sales |\n| --- | ---: |\n| Q1 | 42 |\n| Q2 |';
  const parsed = parseDelimitedTable(md);
  assert.equal(parsed.markdownPipe, true);
  assert.equal(delimiterLabel(parsed.delimiter, parsed.markdownPipe), 'Markdown');
  assert.deepEqual(parsed.table.columns, ['Quarter', 'Sales']);
  assert.deepEqual(parsed.table.rows, [
    ['Q1', '42'],
    ['Q2', ''],
  ]);
  assert.equal(
    serializeDelimitedTable(parsed.table, parsed.delimiter, { markdownPipe: true }),
    '| Quarter | Sales |\n| --- | --- |\n| Q1 | 42 |\n| Q2 |  |',
  );
});

test('detectTableDelimiter respects explicit hint and detects TSV', () => {
  assert.deepEqual(detectTableDelimiter('A\tB\n1\t2'), { delimiter: '\t', markdownPipe: false });
  assert.deepEqual(detectTableDelimiter('A,B\n1,2', 'semicolon'), { delimiter: ';', markdownPipe: false });
  assert.equal(delimiterLabel('\t'), 'Tab');
  assert.equal(delimiterLabel(';'), 'Semicolon');
});

test('parseDelimitedTable supports synthetic headers when hasHeader is false', () => {
  const parsed = parseDelimitedTable('Q1,10\nQ2,20', { hasHeader: false });
  assert.equal(parsed.syntheticHeaders, true);
  assert.deepEqual(parsed.table.columns, ['Col 1', 'Col 2']);
  assert.deepEqual(parsed.table.rows, [['Q1', '10'], ['Q2', '20']]);
  assert.equal(serializeDelimitedTable(parsed.table, ',', { includeHeaders: false }), 'Q1,10\nQ2,20');
});

test('isNumericColumn handles negatives, decimals, currency, parentheses losses and blanks', () => {
  const rows = [
    ['Q1', '42', '€1.234,50', '(95.75)', 'North'],
    ['Q2', '0', '-12.5%', '', 'South'],
    ['Q3', '', '−7', '0', 'East'],
  ];
  assert.equal(isNumericColumn(rows, 0), false);
  assert.equal(isNumericColumn(rows, 1), true);
  assert.equal(isNumericColumn(rows, 2), true);
  assert.equal(isNumericColumn(rows, 3), true);
  assert.equal(isNumericColumn(rows, 4), false);
  assert.equal(isNumericColumn([[''], ['  ']], 0), false);
});
