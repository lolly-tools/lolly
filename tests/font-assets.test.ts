// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { fontFacesFromAssets, fontFromSharedRoot, fontRedistribution, fontStandIn, fontStandInNotice, fontStandIns, selectFontFaces } from '../engine/src/font-assets.ts';

const row = (id = 'demo/font/northwind', meta: Record<string, unknown> = {}) => ({
  id, type: 'font', version: '1.0.0', tier: 'catalog', license: 'OFL-1.1',
  formats: [{ format: 'ttf', url: '/catalog/fonts/northwind.ttf', checksum: 'sha256-fixture' }],
  meta: { family: 'Northwind', weight: '100 900', style: 'normal', licenceFile: '/catalog/fonts/LICENSE.txt', ...meta },
});

test('font rows produce a deterministic table without changing the input', () => {
  const rows = [row('demo/font/northwind-bold', { weight: 700 }), row(), row('demo/font/harbour', { family: 'Harbour' })];
  const before = structuredClone(rows);
  const result = fontFacesFromAssets(rows);
  assert.deepEqual(result.refused, []);
  assert.deepEqual(result.faces.map(face => face.id), ['demo/font/harbour', 'demo/font/northwind', 'demo/font/northwind-bold']);
  assert.equal(result.faces[2]!.weight, '700');
  assert.equal(result.faces[0]!.license, 'OFL-1.1');
  assert.equal(result.faces[0]!.licenceFile, '/catalog/fonts/LICENSE.txt');
  assert.deepEqual(result, fontFacesFromAssets([...rows].reverse()));
  assert.deepEqual(rows, before);
});

test('one invalid row is reported without losing valid siblings or accepting unsafe family names', () => {
  for (const [meta, reason] of [
    [{ family: "Northwind';color:red" }, 'family'], [{ family: 'x'.repeat(65) }, 'family'],
    [{ weight: '900 100' }, 'weight'], [{ weight: '0' }, 'weight'], [{ weight: '1001' }, 'weight'],
    [{ weight: '400bold' }, 'weight'], [{ weight: null }, 'weight'], [{ style: 'upright' }, 'style'],
    [{ licenceFile: '' }, 'licenceFile'],
  ] as const) {
    const bad = row('demo/font/bad', meta);
    const result = fontFacesFromAssets([null, { type: 'palette' }, bad, row()]);
    assert.equal(result.faces.length, 1);
    assert.deepEqual(result.refused, [{ row: bad, reason }]);
  }
});

test('each id holds one supported face file with a URL and checksum', () => {
  for (const format of ['ttf', 'otf', 'woff2']) {
    const value = row(); value.formats[0]!.format = format;
    assert.equal(fontFacesFromAssets([value]).faces[0]?.format, format);
  }
  for (const formats of [[], [...row().formats, ...row().formats], [{ ...row().formats[0]!, format: 'woff' }]]) {
    assert.equal(fontFacesFromAssets([{ ...row(), formats }]).refused[0]?.reason, 'formats');
  }
  for (const field of ['url', 'checksum'] as const) {
    const value = row(); value.formats[0]![field] = '';
    assert.equal(fontFacesFromAssets([value]).refused[0]?.reason, field);
  }
});

test('the shell supplies active and shared ownership; other systems stay out', () => {
  const rows = [row(), row('companion/font/harbour', { family: 'Harbour' })];
  const result = fontFacesFromAssets(rows, new Set(['demo/font/northwind']));
  assert.equal(result.faces.length, 1);
  assert.equal(result.refused[0]?.reason, 'inactive-system');
  assert.equal(fontFacesFromAssets(rows, new Set()).faces.length, 0);
});

test('source order is release, system, pack, platform; a locked system excludes personal overrides', () => {
  const sources = { release: ['release'], system: ['system'], pack: ['pack'], platform: ['platform'] };
  assert.deepEqual(selectFontFaces(sources), ['release']);
  assert.deepEqual(selectFontFaces({ ...sources, release: [] }), ['system']);
  assert.deepEqual(selectFontFaces({ ...sources, release: [], system: [] }), ['pack']);
  assert.deepEqual(selectFontFaces({ platform: ['platform'] }), ['platform']);
  assert.deepEqual(selectFontFaces(sources, true), ['release']);
  assert.deepEqual(selectFontFaces({ ...sources, release: [] }, true), ['pack']);
  assert.deepEqual(selectFontFaces({ system: ['system'] }, true), []);
});

const schema = JSON.parse(readFileSync(new URL('../schemas/asset.schema.json', import.meta.url), 'utf8'));
const validate = new Ajv({ strict: false }).compile(schema);
test('the font schema checks metadata and file formats while other asset types keep their shape', () => {
  assert.equal(validate(row()), true, JSON.stringify(validate.errors));
  for (const meta of [{ family: '' }, { family: 'A;B' }, { weight: 'bold' }, { weight: 1001 }, { style: 'upright' }]) {
    assert.equal(validate(row('demo/font/bad', meta)), false, JSON.stringify(meta));
  }
  const { meta: _meta, ...noMeta } = row();
  assert.equal(validate(noMeta), false);
  assert.equal(validate({ ...row(), formats: [...row().formats, ...row().formats] }), false);
  assert.equal(validate({ ...row(), formats: [{ ...row().formats[0], format: 'woff' }] }), false);
  assert.equal(validate({ ...noMeta, type: 'vector', formats: [{ format: 'svg', url: '/catalog/logo.svg', checksum: 'sha256-fixture' }] }), true);
});

test('two declarations cannot assign different files to the same permanent id', () => {
  const result = fontFacesFromAssets([row(), row('demo/font/northwind', { weight: 700 })]);
  assert.deepEqual(result.faces, []);
  assert.deepEqual(result.refused.map(item => item.reason), ['duplicate-id', 'duplicate-id']);
});

test('font delivery distinguishes open, restricted and entirely unrecorded rights without refusing drawing', () => {
  const { license: _license, ...unrecorded } = row('demo/font/unrecorded');
  const rows = [row('demo/font/open'), { ...row('demo/font/house'), license: 'Authorised users only' }, unrecorded];
  const result = fontFacesFromAssets(rows);
  assert.equal(result.faces.length, 3);
  assert.deepEqual(result.refused, []);
  const gates = new Map(result.faces.map(face => [face.id, face.redistribution!]));
  assert.equal(gates.get('demo/font/open')!.travels, true);
  assert.equal(gates.get('demo/font/house')!.travels, false);
  assert.equal(gates.get('demo/font/house')!.unrecorded, undefined);
  assert.match(gates.get('demo/font/house')!.reason, /not recognised/);
  assert.equal(gates.get('demo/font/unrecorded')!.unrecorded, true);
});

test('unreadable or partial font rights are held, and structured declarations retain their notices', () => {
  for (const facts of [{ license: 42 }, { license: {} }, { license: null }, { rights: {} }, { rights: 'unreadable' }, { attribution: 'Northwind' }]) {
    const gate = fontRedistribution(facts);
    assert.equal(gate.travels, false);
    assert.equal(gate.unrecorded, undefined, JSON.stringify(facts));
  }
  const facts = { rights: { id: 'demo/font/northwind', rights: [{ declaration: 'OFL-1.1', status: 'parsed', notices: ['Northwind notice'] }] } };
  const gate = fontRedistribution(facts);
  assert.equal(gate.travels, true);
  assert.deepEqual(gate.notices, ['Northwind notice']);
  assert.equal(fontRedistribution({ ...facts, brandLock: true }).kind, 'policy');
});

// Plan 376 M5: a face with no file.
const standIn = (id: string, family: string, standsInFor: unknown, url = `/catalog/fonts/${id.split('/').pop()}.ttf`, style = 'normal') => ({
  ...row(id, { family, standsInFor, style }), formats: [{ format: 'ttf', url, checksum: 'sha256-fixture' }],
});

test('a row lists the families it stands in for; an unreadable list refuses the row and keeps its siblings', () => {
  const good = standIn('demo/font/harbour-sans', 'Harbour Sans', ['Arial', 'arial', 'Harbour Sans', 'Helvetica']);
  const { faces, refused } = fontFacesFromAssets([good]);
  assert.deepEqual(refused, []);
  assert.deepEqual(faces[0]!.standsInFor, ['Arial', 'Helvetica'], 'repeats and the face\'s own family are dropped');
  assert.equal(fontFacesFromAssets([row()]).faces[0]!.standsInFor, undefined, 'a row with no list carries none');
  for (const list of ['Arial', [], [42], ["Arial';x"], Array.from({ length: 17 }, (_, i) => `Face ${i}`)]) {
    const bad = standIn('demo/font/bad', 'Harbour Sans', list);
    const result = fontFacesFromAssets([bad, row()]);
    assert.deepEqual(result.refused, [{ row: bad, reason: 'standsInFor' }], JSON.stringify(list));
    assert.equal(result.faces.length, 1);
  }
  assert.equal(validate({ ...good, version: '1.0.0', tier: 'catalog' }), true, JSON.stringify(validate.errors));
  assert.equal(validate({ ...standIn('demo/font/bad', 'Harbour Sans', ["Arial';x"]), version: '1.0.0', tier: 'catalog' }), false);
});

test('the three cases: a family with a file, a family with a stand-in, a family with neither', () => {
  const faces = fontFacesFromAssets([
    row(),
    standIn('demo/font/harbour-sans', 'Harbour Sans', ['Arial', 'Northwind']),
    standIn('demo/font/harbour-sans-italic', 'Harbour Sans', ['Arial'], undefined, 'italic'),
  ]).faces;
  assert.equal(fontStandIn(faces, 'Northwind'), undefined, 'a family with a file draws its own file');
  const arial = fontStandIn(faces, ' arial ')!;
  assert.equal(arial.asked, 'Arial');
  assert.equal(arial.family, 'Harbour Sans');
  assert.deepEqual(arial.faces.map(face => face.id), ['demo/font/harbour-sans-italic', 'demo/font/harbour-sans'], 'in table order');
  assert.equal(arial.shared, false);
  assert.equal(fontStandIn(faces, 'Times New Roman'), undefined, 'no file and no stand-in');
  assert.equal(fontStandInNotice('Arial', 'Harbour Sans'), 'Arial is drawn with Harbour Sans, the stand-in this design system gives.');
  assert.equal(fontStandInNotice('Arial', 'Arimo', true), 'Arial is drawn with Arimo, a stand-in Lolly supplies.', 'a shared root\'s face is one Lolly supplies');
});

test('a design system\'s own stand-in comes before a shared root\'s, then families in name order, on every host', () => {
  const shared = standIn('community/font/arimo', 'Arimo', ['Arial', 'Helvetica'], '/catalog/packs/stand-in-fonts/arimo.woff2');
  const own = standIn('demo/font/harbour-sans', 'Harbour Sans', ['Arial']);
  const second = standIn('demo/font/bay-sans', 'Bay Sans', ['Arial']);
  assert.equal(fontFromSharedRoot(shared.formats[0]!), true);
  assert.equal(fontFromSharedRoot({ url: 'https://instance.invalid/catalog/packs/stand-in-fonts/arimo.woff2' }), true);
  assert.equal(fontFromSharedRoot(own.formats[0]!), false);
  const orders = [[shared, own, second], [second, own, shared], [own, shared, second]];
  for (const rows of orders) {
    const items = fontStandIns(fontFacesFromAssets(rows).faces);
    assert.deepEqual(items.map(item => [item.asked, item.family, item.shared]), [['Arial', 'Bay Sans', false], ['Helvetica', 'Arimo', true]]);
  }
  // A family the table has a file for never takes a stand-in, whoever offers one.
  const withArial = fontFacesFromAssets([shared, row('demo/font/arial', { family: 'Arial' })]).faces;
  assert.deepEqual(fontStandIns(withArial).map(item => item.asked), ['Helvetica']);
});
