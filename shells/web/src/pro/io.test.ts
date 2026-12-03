// SPDX-License-Identifier: MPL-2.0
/**
 * Round-trip tests for the batch CSV (io.js) - focus on unit/DPI fidelity.
 * Run: node --test shells/web/src/pro/io.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batchToCsv, csvToBatch, themeChoiceOf, type IoRow } from './io.ts';
import { PAGE_KEY, rowFieldColumns } from './model.ts';
import { parseDelimited } from './csv.ts';
import { DESIGN_MANIFEST, noticeSession } from './__fixtures__/design-notice.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';

const MANIFEST = { id: 'poster', name: 'Poster', inputs: [{ id: 'headline', type: 'text' }] } as unknown as ToolManifest;
const getTool = async (id: string): Promise<{ manifest: ToolManifest }> => { if (id !== 'poster') throw new Error('unknown'); return { manifest: MANIFEST }; };
let _uid = 0;
type Row = IoRow & { uid: string };
const makeRow = (): Row => ({ uid: `r${++_uid}`, toolId: '', manifest: null, values: {} });

test('CSV round-trips per-row unit + DPI, dims and format', async () => {
  const rows: IoRow[] = [
    { toolId: 'poster', manifest: MANIFEST, values: { headline: 'Hi' }, outWidth: 100, outHeight: 75, unit: 'mm', dpi: 300, format: 'pdf' },
    { toolId: 'poster', manifest: MANIFEST, values: { headline: 'Yo' }, outWidth: 1080, outHeight: 1080 }, // inherits px default
  ];
  const csv = batchToCsv(rows, { unit: 'px', dpi: 300 });
  assert.match(csv.split('\n')[0]!, /\bunit\b/);
  assert.match(csv.split('\n')[0]!, /\bdpi\b/);

  const { rows: out, errors } = await csvToBatch(csv, { getTool, makeRow });
  assert.equal(errors.length, 0);

  assert.equal(out[0]!.unit, 'mm');
  assert.equal(out[0]!.dpi, 300);
  assert.equal(out[0]!.outWidth, 100);
  assert.equal(out[0]!.outHeight, 75);
  assert.equal(out[0]!.format, 'pdf');
  assert.equal(out[0]!.values.headline, 'Hi');

  // The inheriting row was written with the px default and no DPI; on import,
  // unit comes back 'px' and DPI stays unset (inherits again).
  assert.equal(out[1]!.unit, 'px');
  assert.equal(out[1]!.dpi, undefined);
});

test('physical dimensions keep decimals (parseFloat, not parseInt)', async () => {
  const rows: IoRow[] = [{ toolId: 'poster', manifest: MANIFEST, values: {}, outWidth: 215.9, outHeight: 279.4, unit: 'mm', dpi: 150 }];
  const { rows: out } = await csvToBatch(batchToCsv(rows, { unit: 'mm', dpi: 150 }), { getTool, makeRow });
  assert.equal(out[0]!.outWidth, 215.9);   // US Letter width in mm
  assert.equal(out[0]!.outHeight, 279.4);
  assert.equal(out[0]!.dpi, 150);
});

test('an invalid unit in CSV is ignored (falls back to inherit)', async () => {
  const csv = 'tool,unit,dpi\nposter,furlong,300\n';
  const { rows: out } = await csvToBatch(csv, { getTool, makeRow });
  assert.equal(out[0]!.unit, undefined); // junk unit dropped
});

// ── Plan 377: the terminal's columns and its `--document` shape ─────────────────

const MAP_MANIFEST = { id: 'map', name: 'Map', inputs: [{ id: 'theme', type: 'select', options: ['day', 'night'] }, { id: 'title', type: 'text' }] } as unknown as ToolManifest;
const tools = async (id: string): Promise<{ manifest: ToolManifest }> => {
  if (id === 'poster') return { manifest: MANIFEST };
  if (id === 'map') return { manifest: MAP_MANIFEST };
  if (id === 'design') return { manifest: DESIGN_MANIFEST };
  throw new Error('unknown');
};
/** A design system with a light and a dark theme, light canonical. */
const TOKENS = { $themes: [{ id: 'light', name: 'Light', group: 'mode' }, { id: 'dark', name: 'Dark', group: 'mode' }] };
const fieldKey = (values: Record<string, unknown>, id: string): string => rowFieldColumns(values).find(c => c.fieldId === id)!.key;

test('the terminal\'s toolId, filename, theme and s columns import', async () => {
  const csv = 'toolId,filename,theme,s,headline\nposter,spring.png,dark,2,Hello\nmap,,night,,North hall\n';
  const { rows, errors } = await csvToBatch(csv, { getTool: tools, makeRow, themeChoice: themeChoiceOf(TOKENS) });
  assert.deepEqual(errors, []);
  assert.equal(rows[0]!.toolId, 'poster');
  assert.equal(rows[0]!.filename, 'spring.png');
  assert.deepEqual(rows[0]!.values.__tokenSelection, { mode: 'dark' });
  assert.equal(rows[0]!.values[PAGE_KEY], '2');
  assert.equal(rows[0]!.values.headline, 'Hello');
  // A tool with a `theme` input of its own keeps the column as that input.
  assert.equal(rows[1]!.values.theme, 'night');
  assert.equal(rows[1]!.values.__tokenSelection, undefined);
  const unknown = await csvToBatch('tool,theme\nposter,sepia\n', { getTool: tools, makeRow, themeChoice: themeChoiceOf(TOKENS) });
  assert.deepEqual(unknown.errors, ["Row 2: the design system has no theme called sepia, so the row uses the design system's defaults."]);
  assert.equal(unknown.rows[0]!.values.__tokenSelection, undefined);
});

test('a filename column is written only when a row names its file', () => {
  const plain: IoRow[] = [{ toolId: 'poster', manifest: MANIFEST, values: { headline: 'Hi' } }];
  assert.ok(!batchToCsv(plain).split('\r\n')[0]!.includes('filename'));
  const named = batchToCsv([{ ...plain[0]!, filename: 'spring' }]);
  assert.equal(named.split('\r\n')[0], 'tool,filename,format,width,height,unit,dpi,headline');
  assert.equal(named.split('\r\n')[1], 'poster,spring,,,,px,,Hi');
});

test('one template with named fields writes and reads the terminal\'s --document shape', async () => {
  const a = noticeSession(), b = noticeSession();
  a[fieldKey(a, 'headline')] = 'Road closed';
  b[fieldKey(b, 'last')] = 'Northwind';
  const grid: IoRow[] = [
    { toolId: 'design', manifest: DESIGN_MANIFEST, values: a as IoRow['values'], filename: 'closure' },
    { toolId: 'design', manifest: DESIGN_MANIFEST, values: b as IoRow['values'] },
  ];
  const csv = batchToCsv(grid);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'filename,headline,photo,badge,first,last');
  assert.equal(lines[1], 'closure,Road closed,lolly/demo/lolly-spin,#123456,Mia,Harbour');
  assert.equal(lines[2], ',Water main works,lolly/demo/lolly-spin,#123456,Mia,Northwind');

  const { rows, errors } = await csvToBatch('headline,last,colour\nOpen day,Northwind,red\n,Harbour,blue\n', { getTool: tools, makeRow, template: grid[0] });
  assert.deepEqual(errors, ['Column colour is not a field of this template, so it was left out.']);
  assert.equal(rows.length, 2);
  assert.equal(rows[0]!.toolId, 'design');
  assert.equal(rows[0]!.values[fieldKey(a, 'headline')], 'Open day');
  assert.equal(rows[0]!.values[fieldKey(a, 'last')], 'Northwind');
  // The template's own stated values are not copied; its layers and rules are.
  assert.equal(rows[0]!.filename, undefined);
  assert.ok(rows[0]!.values.__designTool);
  assert.equal(rows[0]!.values[fieldKey(a, 'first')], undefined);
  // A blank text cell is an empty value, so the required check catches it before drawing.
  assert.equal(rows[1]!.values[fieldKey(a, 'headline')], '');
  // A blank line is a row of blank fields, as on the terminal, not a line that vanishes.
  const gap = await csvToBatch('headline\nOpen day\n\nRoad closed\n', { getTool: tools, makeRow, template: grid[0] });
  assert.deepEqual(gap.rows.map(r => r.values[fieldKey(a, 'headline')]), ['Open day', '', 'Road closed']);
  // Without a template, a file with no tool column is refused as before.
  const none = await csvToBatch('headline\nHi\n', { getTool: tools, makeRow });
  assert.equal(none.rows.length, 0);
  assert.match(none.errors[0]!, /No "tool"/);
});

test('the page column is written only when a row states a page', () => {
  const values = noticeSession();
  delete values.__designTool;
  const plain: IoRow[] = [{ toolId: 'design', manifest: DESIGN_MANIFEST, values: values as IoRow['values'] }];
  assert.ok(!batchToCsv(plain).split('\r\n')[0]!.split(',').includes(PAGE_KEY));
  const paged: IoRow[] = [{ ...plain[0]!, values: { ...plain[0]!.values, [PAGE_KEY]: 'strip' } }];
  const [head, line] = parseDelimited(batchToCsv(paged));
  const at = head!.indexOf(PAGE_KEY);
  assert.ok(at > 0);
  assert.equal(line![at], 'strip');
});

test('a file of several tools writes named fields under their ids and reads them back into the template', async () => {
  const a = noticeSession(), other = noticeSession({ id: 'design-other', maxLength: 80 });
  a[fieldKey(a, 'last')] = 'Northwind';
  const grid: IoRow[] = [
    { toolId: 'poster', manifest: MANIFEST, values: { headline: 'Hi' } },
    { toolId: 'design', manifest: DESIGN_MANIFEST, values: a as IoRow['values'] },
    { toolId: 'design', manifest: DESIGN_MANIFEST, values: other as IoRow['values'] },
  ];
  const [head, poster, notice, wide] = parseDelimited(batchToCsv(grid));
  // `headline` is a poster input and a field of two templates with other limits: each keeps
  // its grid key. The other fields' ids are unambiguous, so they are written plainly.
  assert.ok(head!.includes(fieldKey(a, 'headline')));
  assert.ok(head!.includes(fieldKey(other, 'headline')));
  assert.ok(head!.includes('headline'));
  for (const id of ['photo', 'badge', 'first', 'last']) assert.ok(head!.includes(id), id);
  const at = (name: string) => head!.indexOf(name);
  // Each row writes only its own cells, and a field cell is the value the row draws with.
  assert.equal(poster![at('headline')], 'Hi');
  assert.equal(poster![at('last')], '');
  assert.equal(notice![at('last')], 'Northwind');
  assert.equal(notice![at('first')], 'Mia');
  assert.equal(notice![at('headline')], '');
  assert.equal(notice![at(fieldKey(a, 'headline'))], 'Water main works');
  assert.equal(notice![at('boxes')] ?? '', '');
  assert.equal(wide![at(fieldKey(other, 'headline'))], 'Water main works');

  const templates = [grid[1]!, grid[2]!];
  const { rows, errors } = await csvToBatch(batchToCsv(grid), { getTool: tools, makeRow, templates });
  assert.deepEqual(errors, []);
  assert.equal(rows[0]!.values.headline, 'Hi');
  assert.ok(rows[1]!.values.__designTool);
  assert.equal(rows[1]!.values[fieldKey(a, 'last')], 'Northwind');
  assert.equal(rows[1]!.values[fieldKey(a, 'headline')], 'Water main works');
  assert.equal((rows[2]!.values.__designTool as { id: string }).id, 'design-other');
  // Plain ids and grid keys both read; a Design row that gives its own layers stays its own.
  const plain = await csvToBatch(`tool,headline,${fieldKey(a, 'badge')}\ndesign,Road closed,#abcdef\n`, { getTool: tools, makeRow, templates: [grid[1]!] });
  assert.equal(plain.rows[0]!.values[fieldKey(a, 'headline')], 'Road closed');
  assert.equal(plain.rows[0]!.values[fieldKey(a, 'badge')], '#abcdef');
  const own = await csvToBatch('tool,guides,headline\ndesign,10,Road closed\n', { getTool: tools, makeRow, templates: [grid[1]!] });
  assert.equal(own.rows[0]!.values.__designTool, undefined);
  assert.equal(own.rows[0]!.values.guides, '10');
});
