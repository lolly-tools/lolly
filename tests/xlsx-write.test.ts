// SPDX-License-Identifier: MPL-2.0
/**
 * xlsx-write.test.ts - writeXlsx round-trips through the real readXlsx, and the
 * emitted archive carries every OOXML part a spreadsheet app expects.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { listXlsxSheets, openXlsx, readXlsx } from '../engine/src/xlsx-import.ts';
import { readZip } from '../engine/src/zip.ts';
import { colLetters, writeXlsx, writeXlsxWorkbook } from '../engine/src/xlsx-write.ts';

test('writeXlsx → readXlsx round-trips text / number / boolean cells', () => {
  const bytes = writeXlsx({ rows: [['h1', 'h2'], [1, true]] });
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x50); // "PK" - a real zip
  assert.equal(bytes[1], 0x4b);

  const { rows } = readXlsx(bytes);
  // readXlsx returns every cell as its string form: numbers as text, booleans TRUE/FALSE.
  assert.deepEqual(rows, [
    ['h1', 'h2'],
    ['1', 'TRUE'],
  ]);
});

test('the archive contains every required OOXML part', () => {
  const bytes = writeXlsx({ rows: [['x']] });
  const names = new Set(readZip(bytes).map((e) => e.name));
  for (const part of [
    '[Content_Types].xml',
    '_rels/.rels',
    'xl/workbook.xml',
    'xl/_rels/workbook.xml.rels',
    'xl/worksheets/sheet1.xml',
    'xl/sharedStrings.xml',
    'xl/styles.xml',
  ]) {
    assert.ok(names.has(part), `missing part ${part}`);
  }
});

test('cell refs advance past column Z into AA/AB', () => {
  // 28 columns so the last three refs are Y, Z, AA, AB - the double-letter roll-over.
  const header = Array.from({ length: 28 }, (_, i) => `c${i}`);
  const bytes = writeXlsx({ rows: [header] });
  const sheetXml = new TextDecoder().decode(
    readZip(bytes).find((e) => e.name === 'xl/worksheets/sheet1.xml')!.bytes,
  );
  assert.match(sheetXml, /r="Z1"/);
  assert.match(sheetXml, /r="AA1"/);
  assert.match(sheetXml, /r="AB1"/);
  assert.equal(colLetters(0), 'A');
  assert.equal(colLetters(25), 'Z');
  assert.equal(colLetters(26), 'AA');
  assert.equal(colLetters(701), 'ZZ');
  assert.equal(colLetters(702), 'AAA');
});

test('null cells are omitted, values around them keep their column', () => {
  const bytes = writeXlsx({ rows: [['a', null, 'c']] });
  const { rows } = readXlsx(bytes);
  // The gap is preserved: 'c' stays in column C (index 2), the middle cell blank.
  assert.equal(rows[0]![0], 'a');
  assert.equal(rows[0]![2], 'c');
  assert.equal(rows[0]![1], '');
});

test('shared strings deduplicate and survive XML-special characters', () => {
  const bytes = writeXlsx({ rows: [['a & b < c', 'a & b < c', 'plain']] });
  // The repeated string is interned once → uniqueCount 2 (the pair + "plain").
  const sharedXml = new TextDecoder().decode(
    readZip(bytes).find((e) => e.name === 'xl/sharedStrings.xml')!.bytes,
  );
  assert.match(sharedXml, /uniqueCount="2"/);
  assert.match(sharedXml, /a &amp; b &lt; c/);

  const { rows } = readXlsx(bytes);
  assert.deepEqual(rows[0], ['a & b < c', 'a & b < c', 'plain']);
});

test('a custom sheet name lands in workbook.xml', () => {
  const bytes = writeXlsx({ name: 'Data 2026', rows: [['x']] });
  const wbXml = new TextDecoder().decode(
    readZip(bytes).find((e) => e.name === 'xl/workbook.xml')!.bytes,
  );
  assert.match(wbXml, /name="Data 2026"/);
});

test('numeric cells are stored untyped (no t="s") so they read back as numbers', () => {
  const bytes = writeXlsx({ rows: [[42, -3.5, 0]] });
  const sheetXml = new TextDecoder().decode(
    readZip(bytes).find((e) => e.name === 'xl/worksheets/sheet1.xml')!.bytes,
  );
  assert.match(sheetXml, /<c r="A1"><v>42<\/v><\/c>/);
  assert.match(sheetXml, /<c r="B1"><v>-3\.5<\/v><\/c>/);
  const { rows } = readXlsx(bytes);
  assert.deepEqual(rows[0], ['42', '-3.5', '0']);
});

test('writeXlsxWorkbook: multi-sheet round-trip with deduplicated tab names', () => {
  const bytes = writeXlsxWorkbook([
    { name: 'Revenue', rows: [['Quarter', 'Amount'], ['Q1', 120], ['Q2', 180]] },
    { name: 'Revenue', rows: [['Item', 'Active'], ['Starter', true], ['Pro', false]] },
    { rows: [['Notes'], ['Third tab']] },
  ]);
  const sheets = listXlsxSheets(bytes);
  assert.deepEqual(sheets, [
    { name: 'Revenue', index: 0 },
    { name: 'Revenue (2)', index: 1 },
    { name: 'Sheet3', index: 2 },
  ]);
  const book = openXlsx(bytes);
  assert.deepEqual(book.read({ sheet: 0 }).rows, [['Quarter', 'Amount'], ['Q1', '120'], ['Q2', '180']]);
  assert.deepEqual(book.read({ sheet: 'Revenue (2)' }).rows, [['Item', 'Active'], ['Starter', 'TRUE'], ['Pro', 'FALSE']]);
  assert.deepEqual(book.read({ sheet: 2 }).rows, [['Notes'], ['Third tab']]);
});

test('writeXlsxWorkbook: formulas emit <f> alongside cached <v> and round-trip in both modes', () => {
  const bytes = writeXlsxWorkbook([
    {
      name: 'Totals',
      rows: [
        ['Item', 'Qty', 'Label'],
        ['Seats', '10', 'active'],
        ['Add-on', '25', 'extra'],
        ['Total', '35', 'OK'],
      ],
      formulas: [
        [null, null, null],
        [null, null, null],
        [null, null, null],
        [null, '=SUM(B2:B3)', '=IF(B4>20,"OK","LOW")'],
      ],
      coerceStrings: true,
    },
  ]);

  const cached = readXlsx(bytes);
  assert.equal(cached.formulaCells, 2);
  assert.deepEqual(cached.rows[3], ['Total', '35', 'OK']);

  const formulas = readXlsx(bytes, { cells: 'formulas' });
  assert.deepEqual(formulas.rows[3], ['Total', '=SUM(B2:B3)', '=IF(B4>20,"OK","LOW")']);

  const sheetXml = new TextDecoder().decode(
    readZip(bytes).find((e) => e.name === 'xl/worksheets/sheet1.xml')!.bytes,
  );
  assert.match(sheetXml, /<c r="B4"><f>SUM\(B2:B3\)<\/f><v>35<\/v><\/c>/);
  assert.match(sheetXml, /<c r="C4" t="str"><f>IF\(B4&gt;20,"OK","LOW"\)<\/f><v>OK<\/v><\/c>/);
});

test('writeXlsxWorkbook: bold header style, frozen header pane, auto-fit cols and leading-zero safety', () => {
  const bytes = writeXlsxWorkbook(
    [
      {
        name: 'Directory',
        rows: [
          ['Account Code', 'Balance', 'Active'],
          ['0042', '1250.5', 'TRUE'],
        ],
      },
    ],
    { headerRow: true, freezeHeader: true, autoFitColumns: true, coerceStrings: true },
  );

  const zip = readZip(bytes);
  const sheetXml = new TextDecoder().decode(zip.find((e) => e.name === 'xl/worksheets/sheet1.xml')!.bytes);
  const stylesXml = new TextDecoder().decode(zip.find((e) => e.name === 'xl/styles.xml')!.bytes);

  // Strict ECMA-376 worksheet element order: sheetViews -> cols -> sheetData.
  const viewsAt = sheetXml.indexOf('<sheetViews>');
  const colsAt = sheetXml.indexOf('<cols>');
  const dataAt = sheetXml.indexOf('<sheetData>');
  assert.ok(viewsAt > 0 && colsAt > viewsAt && dataAt > colsAt);
  assert.match(sheetXml, /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/);
  assert.match(sheetXml, /<col min="1" max="1" width="\d+" customWidth="1"\/>/);
  // Header cells carry s="1" (bold fontId="1"); leading-zero string "0042" stays t="s", while "1250.5" and "TRUE" become typed.
  assert.match(stylesXml, /<b\/>/);
  assert.match(sheetXml, /<c r="A1" s="1" t="s">/);
  assert.match(sheetXml, /<c r="A2" t="s">/);
  assert.match(sheetXml, /<c r="B2"><v>1250\.5<\/v><\/c>/);
  assert.match(sheetXml, /<c r="C2" t="b"><v>1<\/v><\/c>/);

  const { rows } = readXlsx(bytes);
  assert.deepEqual(rows, [
    ['Account Code', 'Balance', 'Active'],
    ['0042', '1250.5', 'TRUE'],
  ]);
});
