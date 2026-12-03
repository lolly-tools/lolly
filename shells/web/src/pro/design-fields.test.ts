// SPDX-License-Identifier: MPL-2.0
/**
 * A Design row's named fields in Batch (plan 377): its columns, the values it renders
 * with, the problems a run is refused for, and the one template a CSV fills.
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/design-fields.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellInput, deriveColumns, fieldColumnKey, fieldIdOfKey, PAGE_KEY, rowFieldColumns, rowHasPages, rowInputs } from './model.ts';
import { documentTemplate, fieldProblems, reframedPage, rowPage, rowRenderValues, statedFieldValues, templateKeyOf } from './design-fields.ts';
import { DESIGN_MANIFEST, noticeSession } from './__fixtures__/design-notice.ts';

const designRow = (values: Record<string, unknown>) => ({ toolId: 'design', manifest: DESIGN_MANIFEST, values });
const keyOf = (values: Record<string, unknown>, fieldId: string): string => rowFieldColumns(values).find(c => c.fieldId === fieldId)!.key;

test('a Design row with rules offers its named fields, and none of Design\'s own inputs', () => {
  const row = designRow(noticeSession());
  const inputs = rowInputs(row);
  assert.deepEqual(inputs.map(i => fieldIdOfKey(i.id) ?? i.id), ['headline', 'photo', 'badge', 'first', 'last', PAGE_KEY]);
  assert.ok(!inputs.some(i => ['boxes', 'pages', 'guides', 'customCss', 'background'].includes(i.id)));
  const headline = inputs[0]!;
  assert.equal(headline.label, 'Headline');
  assert.equal(headline.default, 'Water main works');
  assert.equal(headline.maxLength, 40);
  assert.equal(inputs.at(-1)!.label, 'Page');
});

test('a Design row without rules behaves as before', () => {
  const values = noticeSession();
  delete values.__designTool;
  const row = designRow(values);
  assert.deepEqual(rowInputs(row).map(i => i.id), ['background', 'guides', 'customCss', 'boxes', 'pages', PAGE_KEY]);
  const single = designRow({ boxes: [{ id: 'only', kind: 'frame', x: 0, y: 0, w: 100, h: 100 }] });
  assert.equal(rowHasPages(single), false);
  assert.deepEqual(rowInputs(single).map(i => i.id), ['background', 'guides', 'customCss', 'boxes', 'pages']);
  // Columns for such a row are the ones it has always had (`s` is offered for pages only).
  assert.deepEqual(deriveColumns([single]).map(c => c.key), ['background', 'guides', 'customCss', 'boxes', 'pages']);
});

test('rows from one template share their field columns; other limits get their own', () => {
  const a = designRow(noticeSession()), b = designRow(noticeSession()), c = designRow(noticeSession({ id: 'design-other', maxLength: 80 }));
  const columns = deriveColumns([a, b, c]);
  const headlines = columns.filter(col => fieldIdOfKey(col.key) === 'headline');
  assert.equal(headlines.length, 2);
  assert.equal(keyOf(a.values, 'headline'), keyOf(b.values, 'headline'));
  assert.notEqual(keyOf(a.values, 'headline'), keyOf(c.values, 'headline'));
  assert.equal(fieldColumnKey('headline', { id: 'x', type: 'text', maxLength: 40 }), keyOf(a.values, 'headline'));
  // Each row answers for its own fields: the 80-character column is absent on a and b.
  const wide = headlines.find(col => col.key === keyOf(c.values, 'headline'))!;
  assert.equal(cellInput(wide, a), null);
  assert.equal(cellInput(wide, c)!.maxLength, 80);
  // A plain Design row in the same grid keeps Design's own columns, absent on field rows.
  const plain = designRow({ boxes: [] });
  const boxes = deriveColumns([a, plain]).find(col => col.key === 'boxes')!;
  assert.equal(cellInput(boxes, a), null);
  assert.ok(cellInput(boxes, plain));
});

test('a row renders with the field values it states written into its layers', () => {
  const values = noticeSession();
  values[keyOf(values, 'headline')] = 'Road closed';
  values[keyOf(values, 'last')] = 'Northwind';
  values[PAGE_KEY] = 'strip';
  const row = designRow(values);
  assert.deepEqual(statedFieldValues(row), { headline: 'Road closed', last: 'Northwind' });
  const rendered = rowRenderValues(row);
  const box = (id: string) => (rendered.boxes as Array<Record<string, unknown>>).find(b => b.id === id)!;
  assert.equal(box('headline').text, 'Road closed');
  assert.equal(box('strip-headline').text, 'Road closed');
  assert.equal(box('byline').text, 'Mia Northwind');
  assert.ok(!Object.keys(rendered).some(key => fieldIdOfKey(key)));
  assert.equal(rowPage(row), 'strip');
  // Any other row's values are passed through untouched.
  const other = { toolId: 'qr-code', values: { url: 'https://example.com' } };
  assert.equal(rowRenderValues(other), other.values);
});

test('a refused value names the row and the field', () => {
  const values = noticeSession();
  values[keyOf(values, 'headline')] = '';
  values[keyOf(values, 'badge')] = 'teal';
  assert.deepEqual(fieldProblems(designRow(values), 4).map(p => p.message), [
    'Row 4, Headline: needs a value.',
    'Row 4, Badge colour: choose a valid colour.',
  ]);
  values[keyOf(values, 'headline')] = 'x'.repeat(41);
  assert.equal(fieldProblems(designRow(values), 2)[0]!.message, 'Row 2, Headline: use up to 40 characters.');
  assert.deepEqual(fieldProblems(designRow(noticeSession()), 1), []);
});

test('one template for a document-shaped CSV: every row with a tool is the same template', () => {
  const a = designRow(noticeSession()), b = designRow(noticeSession());
  assert.ok(templateKeyOf(a.values));
  assert.equal(documentTemplate([a, b, { toolId: '', values: {} }]), a);
  assert.equal(documentTemplate([a, designRow(noticeSession({ id: 'design-other' }))]), undefined);
  assert.equal(documentTemplate([a, { toolId: 'qr-code', values: {} }]), undefined);
  assert.equal(documentTemplate([]), undefined);
});

test('a row\'s page at its own size reframes that artboard of a fixed document, as the terminal does', () => {
  const row = designRow(noticeSession());
  const frame = (values: Record<string, unknown>, id: string) => (values.boxes as Array<Record<string, unknown>>).find(b => b.id === id)!;
  const reframed = reframedPage(row, { page: 'strip', width: 1200, height: 400, unit: 'px' })!;
  assert.deepEqual([frame(reframed, 'strip').w, frame(reframed, 'strip').h], [1200, 400]);
  // The other artboard and every layer keep their size and place.
  assert.deepEqual([frame(reframed, 'square').w, frame(reframed, 'strip-headline').x], [1080, 40]);
  assert.equal(reframed.documentUnit, 'px');
  // A physical size is stored in CSS pixels, and the unit becomes the document's.
  const print = reframedPage(row, { page: '1', width: 148, height: 210, unit: 'mm' })!;
  assert.deepEqual([frame(print, 'square').w, frame(print, 'square').h, print.documentUnit], [559.37, 793.7, 'mm']);
  // Nothing to reframe: no page, no size, another tool, or a document with a timeline.
  assert.equal(reframedPage(row, { width: 1200, height: 400 }), null);
  assert.equal(reframedPage(row, { page: 'strip' }), null);
  assert.equal(reframedPage({ ...row, toolId: 'quote-card' }, { page: '1', width: 10 }), null);
  const timed = noticeSession();
  (timed.boxes as Array<Record<string, unknown>>).push({ id: 'clip', kind: 'text', text: 'Now', frame: 'square', start: 0 });
  assert.equal(reframedPage(designRow(timed), { page: 'strip', width: 1200, height: 400 }), null);
  // A page the document does not have is refused, as on the terminal.
  assert.throws(() => reframedPage(row, { page: 'missing', width: 10 }), /No artboard matches/);
});
