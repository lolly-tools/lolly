// SPDX-License-Identifier: MPL-2.0
/**
 * Page flow (plan 377): a `$flow` grid repeats a cell for each item and carries what a
 * page has no room for onto copies of its artboard. The page size sets the columns, so
 * the thirteen offers of the fixture make two A4 pages or one A3 page.
 *
 * Run directly: node --import ./tests/css-stub.mjs --test tests/design-flow.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { PDFDocument } from 'pdf-lib';
import { stageDesignDocument } from '../engine/src/design-stage.ts';
import { designFlowItemsFromTable, hasDesignFlow } from '../engine/src/design-flow.ts';
import { expandDesignAuthoringDocument } from '../engine/src/design-authoring.ts';
import { parseDelimited } from '../engine/src/batch.ts';
import { createDesignLayoutEvaluator } from '../engine/src/design-layout.ts';
import { createDesignLayoutMeasurer } from '../engine/src/design-layout-resources.ts';
import { measureDesignText, textMeasureSpecOfRow, TEXT_MEASURE_DEFAULT_FONTS } from '../engine/src/design-text-measure.ts';
import { createNodeTextShaper } from '../packages/node-shell/src/text-measure.ts';
import { loadLayoutKernel } from '../packages/node-shell/src/layout-kernel-node.ts';
import { toCssPx } from '../engine/src/units.ts';
import { checkFile } from '../packages/node-shell/src/check.ts';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import type { DesignStageOptions } from '../engine/src/design-stage.ts';

type Row = Record<string, unknown>;
const root = fileURLToPath(new URL('../', import.meta.url));
const shaper = createNodeTextShaper();
const evaluate = createDesignLayoutEvaluator(await loadLayoutKernel(), createDesignLayoutMeasurer(shaper, TEXT_MEASURE_DEFAULT_FONTS, 'flow-test', undefined, true));
const options: DesignStageOptions = {
  layout: { evaluate: request => evaluate(request.boxes, request.tracks) },
  measure: row => measureDesignText(textMeasureSpecOfRow(row), shaper),
};
const catalogue = (): { boxes: Row[]; [key: string]: unknown } =>
  JSON.parse(readFileSync(join(root, 'tests/fixtures/design-flow-catalogue.json'), 'utf8'));
const csv = readFileSync(join(root, 'tests/fixtures/design-flow-offers.csv'), 'utf8');
const offers = designFlowItemsFromTable(catalogue(), parseDelimited(csv));
const A4: ResolvedSizeEntryV1 = { id: 'a4', width: 210, height: 297, unit: 'mm' };
const A3: ResolvedSizeEntryV1 = { id: 'a3', width: 297, height: 420, unit: 'mm' };
const flowOf = (doc: { boxes: Row[] }): Row => doc.boxes.find(row => row.$flow)!.$flow as Row;
const get = (rows: Row[], id: string): Row => {
  const row = rows.find(candidate => candidate.id === id);
  assert.ok(row, `no layer ${id}`);
  return row;
};
const cellsOn = (rows: Row[], frame: string): Row[] => rows.filter(row => /^offers-cell\d+$/.test(String(row.id)) && row.frame === frame);

test('thirteen offers make two A4 pages of nine and four, and one A3 page', async () => {
  const a4 = await stageDesignDocument(catalogue(), A4, { ...options, flowItems: offers });
  assert.deepEqual(a4.findings, []);
  assert.deepEqual(a4.rows.filter(row => row.kind === 'frame').map(row => row.id), ['page', 'page-p2']);
  assert.equal(cellsOn(a4.rows, 'page').length, 9);
  assert.deepEqual(cellsOn(a4.rows, 'page-p2').map(row => row.id), ['offers-cell9', 'offers-cell10', 'offers-cell11', 'offers-cell12']);
  for (const id of ['heading-p2', 'offers-p2', 'footer-p2']) assert.equal(get(a4.rows, id).frame, 'page-p2');
  const width = toCssPx({ value: 210, unit: 'mm' });
  assert.ok(Math.abs(Number(get(a4.rows, 'page-p2').x) - (width + Math.round(width * 0.08))) < 0.01);
  assert.ok(a4.notes.some(note => note.code === 'authoring.flow' && note.message === '13 items flowed onto 2 pages of 3 columns and 3 rows.'), JSON.stringify(a4.notes));
  assert.ok(a4.rows.every(row => Object.keys(row).every(key => !key.startsWith('$') && !key.startsWith('layout'))), 'staged rows hold stored geometry only');
  for (const note of a4.notes) {
    const index = /^\/boxes\/(\d+)/.exec(note.path)?.[1];
    assert.ok(index === undefined || Number(index) < catalogue().boxes.length, `${note.path} points into the document as written`);
  }

  const a3 = await stageDesignDocument(catalogue(), A3, { ...options, flowItems: offers });
  assert.deepEqual(a3.findings, []);
  assert.deepEqual(a3.rows.filter(row => row.kind === 'frame').map(row => row.id), ['page']);
  assert.equal(cellsOn(a3.rows, 'page').length, 13);
  assert.ok(a3.notes.some(note => note.message === '13 items flowed onto 1 page of 4 columns and 4 rows.'));
});

test('every cell is at least the smallest cell and stays on its own page', async () => {
  const result = await stageDesignDocument(catalogue(), A4, { ...options, flowItems: offers });
  const [minW, minH] = [toCssPx({ value: 55, unit: 'mm' }), toCssPx({ value: 70, unit: 'mm' })];
  for (const cell of result.rows.filter(row => /^offers-cell\d+$/.test(String(row.id)))) {
    const page = get(result.rows, String(cell.frame));
    assert.ok(Number(cell.w) >= minW - 0.02 && Number(cell.h) >= minH - 0.02, JSON.stringify(cell));
    assert.ok(Number(cell.x) >= Number(page.x) && Number(cell.x) + Number(cell.w) <= Number(page.x) + Number(page.w) + 0.02, `${cell.id} leaves ${page.id}`);
    assert.ok(Number(cell.y) >= 0 && Number(cell.y) + Number(cell.h) <= Number(page.h) + 0.02, `${cell.id} leaves ${page.id}`);
  }
});

test('the same size and rows give the same rows twice', async () => {
  const first = await stageDesignDocument(catalogue(), A4, { ...options, flowItems: offers });
  const second = await stageDesignDocument(catalogue(), A4, { ...options, flowItems: offers });
  assert.deepEqual(second.rows, first.rows);
});

test('items take their spans first-fit in reading order', async () => {
  const doc = catalogue();
  flowOf(doc).items = [{ name: 'Wide', layoutColumnSpan: 2 }, { name: 'Whole row', layoutColumnSpan: '3' }, 'Small', 'Next'];
  const result = await stageDesignDocument(doc, A4, options);
  assert.deepEqual(result.findings, []);
  const [wide, whole, small, next] = [0, 1, 2, 3].map(i => get(result.rows, `offers-cell${i}`));
  assert.ok(Number(wide!.w) > 2 * Number(small!.w), 'a two column cell spans two columns and the gap');
  assert.equal(Math.round(Number(small!.y)), Math.round(Number(wide!.y)), 'a smaller item fills the gap a wider one left');
  assert.ok(Number(small!.x) > Number(wide!.x) + Number(wide!.w));
  assert.ok(Number(whole!.y) > Number(wide!.y) && Number(next!.y) > Number(whole!.y));
  assert.equal(get(result.rows, 'offers-name2').text, 'Small');
  assert.equal(get(result.rows, 'offers-price2').text, '3.50', 'a slot the item leaves out keeps the template');
});

test('a size where an item has no room, or a second page is not allowed, is refused with the grid and the rule', async () => {
  const wide = catalogue();
  flowOf(wide).items = [{ name: 'Wide', layoutColumnSpan: 4 }];
  const a4 = await stageDesignDocument(wide, A4, options);
  assert.equal(a4.findings.length, 1);
  assert.deepEqual({ ...a4.findings[0], message: '' }, { size: 'a4', id: 'offers', code: 'flow.room', message: '' });
  assert.match(a4.findings[0]!.message, /Item 1 spans 4 columns and 1 row; at this size a page holds 3 columns and 3 rows\./);
  assert.deepEqual((await stageDesignDocument(wide, A3, options)).findings, []);

  const onePage = catalogue();
  delete flowOf(onePage).overflow;
  const refused = await stageDesignDocument(onePage, A4, { ...options, flowItems: offers });
  assert.deepEqual(refused.findings.map(finding => [finding.size, finding.id, finding.code]), [['a4', 'offers', 'flow.overflow']]);
  assert.match(refused.findings[0]!.message, /need 2 pages/);
  assert.deepEqual((await stageDesignDocument(onePage, A3, { ...options, flowItems: offers })).findings, []);

  const huge = catalogue();
  flowOf(huge).minCell = ['300mm', '70mm'];
  const none = await stageDesignDocument(huge, A4, options);
  assert.deepEqual(none.findings.map(finding => finding.code), ['flow.room']);
});

test('rows read from a table: the header lists slots, an empty cell leaves its layer out', async () => {
  assert.throws(() => designFlowItemsFromTable(catalogue(), [['name', 'colour'], ['Pears', 'green']]),
    /Column "colour" is not a slot of the flow\. Its slots are name, price, note/);
  assert.throws(() => designFlowItemsFromTable({ boxes: [] }, [['name']]), /no grid in the document has a \$flow/);
  const items = designFlowItemsFromTable(catalogue(), [['name', 'price', 'layoutColumnSpan'], ['Pears', '', ' 2 '], ['', '', '']]);
  assert.deepEqual(items, [{ name: 'Pears', price: null, layoutColumnSpan: '2' }]);
  const result = await stageDesignDocument(catalogue(), A4, { ...options, flowItems: items });
  assert.equal(result.rows.some(row => row.id === 'offers-price0'), false);
  assert.equal(get(result.rows, 'offers-name0').text, 'Pears');
  assert.equal(get(result.rows, 'offers-note0').text, 'per kilo');
});

test('a document with no $responsive flows at its own artboard size and leaves stored geometry', async () => {
  const doc = catalogue();
  delete doc.$responsive;
  Object.assign(doc.boxes[0]!, { x: 0, y: 0 });
  const result = await stageDesignDocument(doc, undefined, { ...options, flowItems: offers });
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.rows.filter(row => row.kind === 'frame').map(row => [row.id, row.x]), [['page', 0], ['page-p2', 794 + 64]]);
  assert.equal(cellsOn(result.rows, 'page-p2').length, 4);
  assert.ok(result.rows.every(row => Object.keys(row).every(key => !key.startsWith('layout'))));
  assert.deepEqual(result.values.layoutTracks, []);
});

test('a field drives its layer on every page', async () => {
  const doc = catalogue();
  doc.$fields = { season: { label: 'Season', type: 'text', max: 20 } };
  Object.assign(doc.boxes[1]!, { $text: 'Northwind Pantry {{season}} offers', text: 'Northwind Pantry winter offers' });
  const result = await stageDesignDocument(doc, A4, { ...options, flowItems: offers, fields: { season: 'spring' } });
  assert.equal(get(result.rows, 'heading').text, 'Northwind Pantry spring offers');
  assert.equal(get(result.rows, 'heading-p2').text, 'Northwind Pantry spring offers');
  assert.deepEqual(result.recipes.map(recipe => recipe.target.layerId), ['heading', 'heading-p2']);
});

test('the flow is refused where its keys cannot be read, with the key that came from the flow', async () => {
  const at = async (change: (doc: { boxes: Row[]; [key: string]: unknown }) => void, pattern: RegExp): Promise<void> => {
    const doc = catalogue();
    change(doc);
    await assert.rejects(stageDesignDocument(doc, A4, options), pattern);
  };
  await at(doc => { doc.boxes[2]!.layout = 'flex'; }, /^Error: \/boxes\/2\/\$flow: \$flow belongs on a grid container/);
  await at(doc => { (flowOf(doc).cell as Row[])[0]!.x = 4; }, /^Error: \/boxes\/2\/\$flow\/cell\/0\/x: the cell lays out its layers/);
  await at(doc => { (flowOf(doc).cell as Row[])[0]!.$style = 'headline'; }, /^Error: \/boxes\/2\/\$flow\/cell\/0\/\$style: /);
  await at(doc => { doc.layoutTracks = [{ id: 't', container: 'offers', axis: 'column', order: 0, track: '1fr' }]; }, /^Error: \/layoutTracks\/0: a flowing grid takes its tracks from the page/);
  await at(doc => { doc.boxes.push({ ...doc.boxes[2]!, id: 'more' }); }, /a document flows one grid/);
  await at(doc => { flowOf(doc).overflow = 'clip'; }, /\/overflow: expected "pages"/);
  await at(doc => { flowOf(doc).minCell = [200]; }, /\/minCell: expected the smallest cell/);
  await at(doc => { flowOf(doc).items = [{ name: 'Wide', layoutColumnSpan: 0 }]; }, /\/items\/0\/layoutColumnSpan: expected a whole number/);
  await assert.rejects(stageDesignDocument(catalogue(), A4, { ...options, flowItems: offers, maxRows: 50 }), /more than the cap of 50/);
  const fixed = catalogue();
  delete fixed.$responsive;
  Object.assign(fixed.boxes[0]!, { x: 0, y: 0 });
  assert.throws(() => expandDesignAuthoringDocument(fixed), /^Error: \/boxes\/2\/\$flow: page flow is staged; use stageDesignDocument\.$/);
  assert.equal(hasDesignFlow(catalogue()), true);
  assert.equal(hasDesignFlow({ boxes: [{ id: 'a' }] }), false);
});

test('the fixture validates against design-authoring-v1', () => {
  const schema = JSON.parse(readFileSync(join(root, 'schemas/design-authoring-v1.schema.json'), 'utf8'));
  type Validator = ((d: unknown) => boolean) & { errors?: unknown };
  const validate = new (Ajv as unknown as new (opts: unknown) => { compile: (s: unknown) => Validator })({ allErrors: true, strict: false }).compile(schema);
  assert.equal(validate(catalogue()), true, JSON.stringify(validate.errors));
  const inTemplate = catalogue();
  (flowOf(inTemplate).cell as Row[])[0]!.$flow = {};
  assert.equal(validate(inTemplate), false);
});

test('lolly check stages a flowing document, with or without $responsive, and reports by size', async () => {
  const responsive = await checkFile(new TextEncoder().encode(JSON.stringify(catalogue())), 'offers.json', { browser: 'off', sizes: [A4, A3] });
  const flowNotes = responsive.findings.filter(finding => finding.code === 'design.authoring.flow');
  assert.deepEqual(flowNotes.map(finding => [finding.size, finding.message]), [
    ['a4', '3 items flowed onto 1 page of 3 columns and 3 rows.'],
    ['a3', '3 items flowed onto 1 page of 4 columns and 4 rows.'],
  ]);
  const fixed = catalogue();
  delete fixed.$responsive;
  Object.assign(fixed.boxes[0]!, { x: 0, y: 0 });
  const report = await checkFile(new TextEncoder().encode(JSON.stringify(fixed)), 'offers.json', { browser: 'off' });
  assert.equal(report.findings.some(finding => finding.code === 'design.authoring.invalid'), false, JSON.stringify(report.findings.slice(0, 3)));
  assert.ok(report.findings.some(finding => finding.code === 'design.authoring.flow' && finding.size === '794x1123'));
});

const exec = promisify(execFile);
async function lolly(args: string[], dir: string) {
  try {
    const result = await exec(process.execPath, [join(root, 'shells/cli/bin/lolly.ts'), ...args], { cwd: root, env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, 'state') }, maxBuffer: 8 * 1024 * 1024, timeout: 120000 });
    return { ...result, code: 0 };
  } catch (error) {
    const result = error as { stdout: string; stderr: string; code: number };
    return { stdout: result.stdout, stderr: result.stderr, code: result.code };
  }
}

test('lolly run design --rows writes two A4 pages or one A3 page from one document', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-flow-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const documentFlag = `--document=${join(root, 'tests/fixtures/design-flow-catalogue.json')}`;
  const rowsFlag = `--rows=${join(root, 'tests/fixtures/design-flow-offers.csv')}`;
  for (const [name, width, height, pages] of [['a4', '210', '297', 2], ['a3', '297', '420', 1]] as const) {
    const output = join(dir, `${name}.pdf`);
    const result = await lolly(['run', 'design', documentFlag, rowsFlag, `--width=${width}`, `--height=${height}`, '--unit=mm', '--text=outline', '--export=pdf', '--no-provenance', `--output=${output}`], dir);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stderr, new RegExp(`13 items flowed onto ${pages} pages? of`));
    assert.equal((await PDFDocument.load(await readFile(output))).getPageCount(), pages);
  }
  const badRows = join(dir, 'bad.csv');
  await writeFile(badRows, 'name,colour\nPears,green\n');
  const bad = await lolly(['run', 'design', documentFlag, `--rows=${badRows}`, '--width=210', '--height=297', '--unit=mm', `--output=${join(dir, 'bad.svg')}`], dir);
  assert.equal(bad.code, 4, bad.stderr);
  assert.match(bad.stderr, /Column "colour" is not a slot of the flow/);
  const lone = await lolly(['run', 'design', rowsFlag, `--output=${join(dir, 'lone.svg')}`], dir);
  assert.equal(lone.code, 2, lone.stderr);
  assert.match(lone.stderr, /--rows fills the \$flow grid of a Design document; add --document=<file>\./);
});
