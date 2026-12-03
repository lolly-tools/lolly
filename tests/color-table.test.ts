// SPDX-License-Identifier: MPL-2.0
/**
 * The colour table in a standards document - engine/src/color-table.ts (plan 380).
 * Run directly:  node --test tests/color-table.test.ts
 *
 * Every page here is invented: Harbour Shire Water's guidelines and Lolly Demo's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readColorTable, COLOR_TABLE_MAX_LINES, COLOR_TABLE_MAX_SWATCHES,
  type ColorTableFill, type ColorTableLine,
} from '../engine/src/color-table.ts';

/** A line of text with its top at `y`, 10 points tall. */
const line = (text: string, x: number, y: number): ColorTableLine => ({ text, x, y, w: text.length * 5, h: 10 });
const chip = (x: number, y: number, hex: string, source?: ColorTableFill['source']): ColorTableFill =>
  ({ x, y, w: 60, h: 40, hex, ...(source ? { source } : {}) });

test('a chip with its name and values below gives one swatch with every stated value', () => {
  const [swatch, ...rest] = readColorTable([{
    page: 22,
    fills: [chip(40, 100, '#2db48a', { space: 'DeviceCMYK', values: [0.72, 0, 0.55, 0] })],
    lines: [
      line('Spearmint', 40, 146), line('C 72 M 0 Y 55 K 0', 40, 158),
      line('HEX #2FB58C', 40, 170), line('PMS 3405 C', 40, 182),
    ],
  }]);
  assert.equal(rest.length, 0);
  assert.deepEqual(swatch, {
    name: 'Spearmint', hex: '#2fb58c', hexFrom: 'stated', page: 22,
    cmyk: [72, 0, 55, 0], spot: 'PMS 3405 C',
    drawn: { space: 'DeviceCMYK', values: [0.72, 0, 0.55, 0] }, agrees: true,
    evidence: ['Spearmint', 'C 72 M 0 Y 55 K 0', 'HEX #2FB58C', 'PMS 3405 C'],
  });
});

test('a stated value wins over the chip; the chip gives the hex only when nothing is stated', () => {
  const [stated, drawn, rgb] = readColorTable([{
    page: 3,
    fills: [
      chip(40, 100, '#0040ff', { space: 'DeviceCMYK', values: [1, 0.75, 0, 0] }),
      chip(200, 100, '#0040ff', { space: 'DeviceCMYK', values: [1, 0.75, 0, 0] }),
      chip(360, 100, '#123456'),
    ],
    lines: [
      line('Harbour Blue', 40, 146), line('HEX #005DAA', 40, 158),
      line('Deep Water', 200, 146), line('C 100 M 75 Y 0 K 0', 200, 158),
      line('Reed', 360, 146), line('R 47 G 181 B 140', 360, 158),
    ],
  }]);
  assert.deepEqual([stated!.hex, stated!.hexFrom, stated!.agrees], ['#005daa', 'stated', false], 'the page wins, and is marked as differing from the chip');
  assert.deepEqual([drawn!.hex, drawn!.hexFrom, drawn!.cmyk, drawn!.agrees], ['#0040ff', 'drawn', [100, 75, 0, 0], true]);
  assert.deepEqual([rgb!.hex, rgb!.hexFrom, rgb!.agrees], ['#2fb58c', 'from-rgb', false]);
});

test('with no chips, consecutive lines are read as a name and its values; a heading is not a name', () => {
  const swatches = readColorTable([{
    page: 5,
    lines: [
      line('Primary colours', 40, 60),
      line('Spearmint', 40, 80), line('C 72 M 0 Y 55 K 0', 40, 92), line('HEX #2FB58C', 40, 104),
      line('Ocean', 40, 124), line('RGB 11 61 92', 40, 136), line('Pantone 302 C', 40, 148),
    ],
  }]);
  assert.deepEqual(swatches.map((s) => [s.name, s.hex, s.hexFrom, s.spot ?? null]), [
    ['Spearmint', '#2fb58c', 'stated', null],
    ['Ocean', '#0b3d5c', 'from-rgb', 'Pantone 302 C'],
  ]);
});

test('one line can hold the name and every value', () => {
  const [swatch] = readColorTable([{ page: 1, lines: [line('Sandstone  C 0 M 10 Y 30 K 5  #EDDEBD', 40, 40)] }]);
  assert.deepEqual([swatch!.name, swatch!.hex, swatch!.cmyk], ['Sandstone', '#eddebd', [0, 10, 30, 5]]);
});

test('two pages that disagree give two rows; the same values again give one', () => {
  const page = (n: number, hex: string) => ({ page: n, lines: [line('Spearmint', 40, 40), line(`HEX ${hex}`, 40, 52)] });
  const rows = readColorTable([page(4, '#2FB58C'), page(9, '#2FB58C'), page(22, '#2DB48A')]);
  assert.deepEqual(rows.map((s) => [s.page, s.hex]), [[4, '#2fb58c'], [22, '#2db48a']]);
});

test('what is not a swatch: prose that mentions a colour, a chip with only a name, values with no name', () => {
  assert.deepEqual(readColorTable([{
    page: 1,
    fills: [chip(400, 400, '#ff0000')],
    lines: [
      line('Links on the website use #2FB58C so that they stand out from the body text around them.', 40, 40),
      line('Warning', 400, 446),
      line('C 0 M 0 Y 0 K 100', 40, 300),
    ],
  }]), []);
});

test('the reader never throws, and its caps hold', () => {
  const junk = [null, { page: 0, lines: [] }, { page: 1.5, lines: [] }, { page: 2, lines: 'no' }, { page: 3, lines: [null, { text: 7 }, { text: 'HEX #ABCDEF', x: NaN, y: 0, w: 1, h: 1 }] }];
  assert.deepEqual(readColorTable(junk as never), []);
  assert.deepEqual(readColorTable(undefined as never), []);
  const many = Array.from({ length: COLOR_TABLE_MAX_LINES + 50 }, (_, i) => line(i % 2 ? `HEX #${(0x100000 + i).toString(16)}` : `Shade ${i}`, 40, i * 12));
  const one = readColorTable([{ page: 1, lines: many }]);
  assert.ok(one.length <= COLOR_TABLE_MAX_LINES / 2, 'lines past the cap are not read');
  const pages = Array.from({ length: 30 }, (_, p) => ({ page: p + 1, lines: many.slice(0, 40).map((l) => ({ ...l, text: l.text.replace('Shade', `Tone ${p}`) })) }));
  assert.equal(readColorTable(pages).length, COLOR_TABLE_MAX_SWATCHES);
  const long = 'HEX #ABCDEF ' + 'x'.repeat(100_000);
  assert.deepEqual(readColorTable([{ page: 1, lines: [line('Name', 0, 0), { text: long, x: 0, y: 12, w: 10, h: 10 }] }]).map((s) => s.hex), ['#abcdef']);
});

test('a stack of values runs on below its chip, even past the reach of the chip below it', () => {
  // Two chips in a column. The first chip's last value line sits closer to the second
  // chip than the second chip's reach allows a stranger, but directly under its own stack.
  const swatches = readColorTable([{
    page: 22,
    fills: [chip(40, 100, '#005daa'), chip(40, 260, '#eddebd')],
    lines: [
      line('Harbour Blue', 40, 146), line('C 100 M 75 Y 0 K 0', 40, 158), line('HEX #005DAA', 40, 170),
      line('R 0 G 93 B 170', 40, 182), line('PMS 2945 C', 40, 194),
      line('Sandstone', 40, 306), line('R 237 G 222 B 189', 40, 318),
    ],
  }]);
  assert.deepEqual(swatches.map((s) => [s.name, s.spot ?? null]), [['Harbour Blue', 'PMS 2945 C'], ['Sandstone', null]]);
});

test('a name set above the next chip goes with that chip, not with the stack above it', () => {
  const swatches = readColorTable([{
    page: 3,
    // Each name sits 4 points above its chip; the next name sits 10 points under the
    // stack before it, so the closer chip wins.
    fills: [chip(40, 112, '#005daa'), chip(40, 190, '#2fb58c')],
    lines: [
      line('Harbour Blue', 40, 98), line('HEX #005DAA', 40, 156),
      line('Reed', 40, 176), line('HEX #2FB58C', 40, 234),
    ],
  }]);
  assert.deepEqual(swatches.map((s) => [s.name, s.hex]), [['Harbour Blue', '#005daa'], ['Reed', '#2fb58c']]);
});
