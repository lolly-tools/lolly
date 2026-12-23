// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTokenSet, paletteAse, paletteGpl } from '@lolly/engine';
import { paletteTokens, readAse, readGpl, readPaletteFile } from '../src/palette-file.ts';

const rows = [
  { key: 'a', name: 'Red Apple', group: 'Brand', hex: '#50c369' },
  { key: 'b', name: 'Press Blue', group: 'Brand', hex: '#0055aa', cmyk: [100, 60, 0, 10] },
  { key: 'c', name: 'Ink', group: 'Brand', hex: '#ff6600', cmyk: [0, 65, 100, 0], spot: { name: 'PANTONE 021 C' } },
] as unknown as Parameters<typeof paletteAse>[0];
const bytes = (text: string) => new TextEncoder().encode(text);

test('a GIMP palette keeps its values, whatever words are in the names', () => {
  const read = readPaletteFile(bytes(paletteGpl(rows, 'Demo')))!;
  assert.equal(read.name, 'Demo');
  assert.deepEqual(read.colours[0], { name: 'Brand Red Apple', hex: '#50c369' });
  assert.equal(read.colours.length, 3);
});

test('a GIMP palette from another writer: tabs, CRLF, comments, no name, bad rows', () => {
  const read = readGpl('GIMP Palette\r\n#x\r\n1\t2\t3\tUntitled\r\n999 0 0 Too big\r\n 4 5 6\r\nnonsense\r\n')!;
  assert.deepEqual(read, { colours: [{ name: '#010203', hex: '#010203' }, { name: '#040506', hex: '#040506' }] });
  assert.equal(readGpl('not a palette'), null);
});

test('an Adobe swatch file keeps names, CMYK builds and spot inks', () => {
  const read = readPaletteFile(paletteAse(rows))!;
  assert.deepEqual(read.colours[0], { name: 'Brand Red Apple', hex: '#50c369' });
  assert.deepEqual(read.colours[1]!.cmyk, [100, 60, 0, 10]);
  assert.equal(read.colours[1]!.spot, undefined);
  assert.equal(read.colours[2]!.spot, 'PANTONE 021 C');
});

test('a cut or damaged swatch file never throws and never invents a colour', () => {
  const whole = paletteAse(rows);
  const known = new Set(readAse(whole)!.colours.map(c => `${c.name} ${c.hex}`));
  for (let end = 0; end < whole.length; end++) {
    for (const c of readAse(whole.subarray(0, end))?.colours ?? []) assert.ok(known.has(`${c.name} ${c.hex}`));
  }
  for (let i = 12; i < whole.length; i++) { const copy = whole.slice(); copy[i] = 0xff; readAse(copy); }
});

test('the tokens document resolves to the same names and inks', () => {
  const same = [{ name: 'Blue', hex: '#0000ff' }, { name: 'Blue', hex: '#0000ee', spot: 'Ink' }, { name: '青', hex: '#0000dd' }];
  const swatches = createTokenSet(paletteTokens({ colours: same })).colors();
  assert.deepEqual(swatches.map(s => [s.name, s.value]), [['Blue', '#0000ff'], ['Blue', '#0000ee'], ['青', '#0000dd']]);
  assert.equal(swatches[1]!.spot?.name, 'Ink');
});

test('a damaged GIMP row with a very long gap is read in one pass', () => {
  const started = performance.now();
  const read = readGpl(`GIMP Palette\n1 2 3${' '.repeat(200_000)}Red\rApple\n4 5 6\n7 8 9x\n`);
  assert.deepEqual(read?.colours, [{ name: 'Red Apple', hex: '#010203' }, { name: '#040506', hex: '#040506' }]);
  assert.ok(performance.now() - started < 1000);
});
