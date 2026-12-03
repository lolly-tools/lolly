// SPDX-License-Identifier: MPL-2.0
/**
 * A colour's second values (plan 381): the reader, the brand check reading a layer
 * painted in an alternate as that colour, and `lolly check` saying which source the
 * value came from. Every fixture is an invented organisation.
 *
 * Run with: node --import ./tests/css-stub.mjs --test tests/brand-check-alternates.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { readColourAlternates, MAX_COLOUR_ALTERNATES } from '../engine/src/colour-alternates.ts';
import { checkBrandDesign } from '../engine/src/brand-check.ts';
import { brandFindingMessage, checkFindingFromBrand } from '../engine/src/design-check.ts';
import { inspectTokenDocument } from '../engine/src/token-inspect.ts';
import { colourNameOf } from '../engine/src/tokens.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';

type Rec = Record<string, unknown>;
const FIXTURE = new URL('./fixtures/tokens/harbour-scales.json', import.meta.url);
const tokens = (): Rec => JSON.parse(readFileSync(FIXTURE, 'utf8'));
const navy = (doc: Rec): Rec => (((doc.color as Rec).brand as Rec).navy as { $extensions: Rec }).$extensions[TOKEN_EXT] as Rec;

test('second values read field by field; a bad field is dropped and reported at its pointer', () => {
  const read = readColourAlternates((((tokens().color as Rec).brand as Rec).navy as Rec).$extensions, '/color/brand/navy');
  assert.deepEqual(read, {
    source: 'Brand guide, page 2',
    alternates: [{ value: '#2a495e', source: 'Website stylesheet' }, { cmyk: [82, 55, 28, 40], source: 'Logo artwork' }],
    issues: [],
  });
  const at = `/color/brand/navy/$extensions/${TOKEN_EXT}`;
  const messy = readColourAlternates({ [TOKEN_EXT]: {
    source: 7,
    alternates: [
      { value: 'RGB(42, 73, 94)', source: 'Signage schedule' },
      { value: 'not a colour', cmyk: [1, 2, 3], spot: { book: 'no name' }, source: 'Old sheet' },
      'a string',
      { value: '#2a495e', cmyk: [10, 20, 30, 40], source: 'x'.repeat(201) },
      { spot: { name: 'Harbour Blue' } },
    ],
  } }, '/color/brand/navy');
  assert.equal(messy.source, null);
  assert.deepEqual(messy.alternates, [
    { value: '#2a495e', source: 'Signage schedule' },
    { value: '#2a495e', cmyk: [10, 20, 30, 40] },
    { spot: { name: 'Harbour Blue' } },
  ]);
  assert.deepEqual(messy.issues.map(issue => issue.pointer), [
    `${at}/source`,
    `${at}/alternates/1/value`, `${at}/alternates/1/cmyk`, `${at}/alternates/1/spot`, `${at}/alternates/1`,
    `${at}/alternates/2`,
    `${at}/alternates/3/source`,
  ]);
  const many = readColourAlternates({ [TOKEN_EXT]: { alternates: Array.from({ length: MAX_COLOUR_ALTERNATES + 4 }, () => ({ value: '#ffffff' })) } });
  assert.equal(many.alternates.length, MAX_COLOUR_ALTERNATES);
  assert.deepEqual(many.issues.map(issue => issue.pointer), [`/$extensions/${TOKEN_EXT}/alternates/${MAX_COLOUR_ALTERNATES}`]);
  assert.deepEqual(readColourAlternates({ [TOKEN_EXT]: { alternates: 'nope' } }).issues.length, 1);
  for (const nothing of [undefined, null, {}, { [TOKEN_EXT]: { cmyk: [0, 0, 0, 100] } }, 'text']) {
    assert.deepEqual(readColourAlternates(nothing), { source: null, alternates: [], issues: [] });
  }
});

test('inspect() reports a dropped second value at its pointer and keeps the file as it is', () => {
  const doc = tokens();
  const before = structuredClone(doc);
  assert.deepEqual(inspectTokenDocument(doc).diagnostics, []);
  (navy(doc).alternates as unknown[]).push({ value: 'not a colour', source: 'Old sheet' });
  const diagnostics = inspectTokenDocument(doc).diagnostics;
  assert.deepEqual(diagnostics.map(d => [d.code, d.path]), [
    ['unsupported', `/color/brand/navy/$extensions/${TOKEN_EXT}/alternates/2/value`],
    ['unsupported', `/color/brand/navy/$extensions/${TOKEN_EXT}/alternates/2`],
  ]);
  assert.deepEqual(navy(doc).alternates, [...(navy(before).alternates as unknown[]), { value: 'not a colour', source: 'Old sheet' }]);
});

test('a colour is named by its own name, else a short description, else its last word', () => {
  assert.equal(colourNameOf({ path: 'color.brand.navy', description: 'Headlines and the mark.', extensions: { [TOKEN_EXT]: { name: 'Navy' } } }), 'Navy');
  assert.equal(colourNameOf({ path: 'color.brand.navy', description: 'Harbour navy', extensions: null }), 'Harbour navy');
  assert.equal(colourNameOf({ path: 'color.brand.deep-navy', description: 'Headlines and the mark.', extensions: null }), 'Deep Navy');
  assert.equal(colourNameOf({ path: 'color.brand.navy', description: 'A colour named for the harbour at dusk', extensions: null }), 'Navy');
  assert.equal(colourNameOf({ path: 'color.brand.navy', description: null, extensions: { [TOKEN_EXT]: { name: '‮yvan' } } }), 'yvan');
});

test('the brand check reads a layer in an alternate as that colour and says where the value came from', () => {
  const doc = tokens();
  const boxes = [
    { id: 'card', name: 'Card', bg: '#2a495e' },
    { id: 'band', name: 'Band', bg: '#EBE1CB' },
    { id: 'close', name: 'Close', bg: '#2b4a60' },
    { id: 'exact', name: 'Exact', bg: '#29475b' },
    { id: 'scrim', name: 'Scrim', bg: '#2a495e80' },
  ];
  const result = checkBrandDesign(boxes, doc);
  const byLayer = new Map(result.findings.map(f => [f.layerId, f]));
  const card = byLayer.get('card')!;
  assert.deepEqual(card.alternateOf, { path: 'color.brand.navy', name: 'Navy', source: 'Website stylesheet' });
  assert.equal(card.suggestion, '#29475b');
  assert.deepEqual(card.fix, { layerId: 'card', field: 'bg', before: '#2a495e', after: '{color.brand.navy}' });
  assert.equal(brandFindingMessage(card), '“Card”: fill #2a495e is the “Website stylesheet” value of Navy. Suggested: #29475b.');
  const report = checkFindingFromBrand(card);
  assert.equal(report.code, 'brand.color.review');
  assert.deepEqual(report.evidence, { name: 'Card', field: 'bg', value: '#2a495e', token: 'color.brand.navy', source: 'Website stylesheet' });
  // An alternate with no source says only that the value is another of the colour's.
  assert.equal(brandFindingMessage(byLayer.get('band')!), '“Band”: fill #EBE1CB is another value of Sand. Suggested: #e9dfc9.');
  assert.equal(checkFindingFromBrand(byLayer.get('band')!).evidence?.source, undefined);
  // A colour that is near but not an alternate keeps today's finding; the token's own value has none.
  assert.equal(byLayer.get('close')!.alternateOf, undefined);
  assert.equal(brandFindingMessage(byLayer.get('close')!), '“Close”: fill #2b4a60 is outside this design system. Suggested: #29475b.');
  assert.equal(byLayer.has('exact'), false);
  // A translucent colour is compared only with the token's own value, as before.
  assert.equal(byLayer.get('scrim')!.status, 'unknown');
});

test('the brand check is unchanged for a design system with no second values', () => {
  const doc = tokens();
  const boxes = [{ id: 'card', name: 'Card', bg: '#2a495e' }, { id: 'band', name: 'Band', bg: '#ebe1cb', stroke: '#123456' }];
  const plain = structuredClone(doc);
  for (const leaf of ['navy', 'sand']) delete ((((plain.color as Rec).brand as Rec)[leaf] as Rec).$extensions as Rec)[TOKEN_EXT];
  const findings = checkBrandDesign(boxes, plain).findings;
  assert.ok(findings.every(f => f.alternateOf === undefined));
  assert.ok(findings.every(f => !brandFindingMessage(f).includes('value of')));
  // A CMYK-only alternate never matches a screen colour.
  const cmykOnly = structuredClone(doc);
  navy(cmykOnly).alternates = [{ cmyk: [82, 55, 28, 40], source: 'Logo artwork' }];
  assert.equal(checkBrandDesign([{ id: 'card', name: 'Card', bg: '#2a495e' }], cmykOnly).findings[0]?.alternateOf, undefined);
});

test('lolly check says which source a stray navy came from', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-alternates-'));
  try {
    const doc = join(dir, 'poster.boxes.json');
    await writeFile(doc, JSON.stringify([
      { id: 'page', kind: 'frame', name: 'Page', x: 0, y: 0, w: 800, h: 600, rot: 0, shape: 'rect', bg: '#f8f5f1', order: 0 },
      { id: 'band', kind: 'box', frame: 'page', name: 'Band', x: 0, y: 0, w: 800, h: 120, rot: 0, shape: 'rect', bg: '#2a495e', order: 1 },
    ]));
    const run = (json: boolean) => spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'check', doc, '--browser=off', `--file=${FIXTURE.pathname}`, ...(json ? ['--json'] : [])], {
      cwd: new URL('..', import.meta.url), encoding: 'utf8', timeout: 90_000, maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, 'state'), NO_COLOR: '1' },
    });
    const human = run(false);
    assert.match(human.stdout, /brand\.color\.review {2}\[page\/band\] {2}“Band”: fill #2a495e is the “Website stylesheet” value of Navy\. Suggested: #29475b\./, human.stdout + human.stderr);
    const json = run(true);
    const finding = (JSON.parse(json.stdout).result.findings as Array<{ layerId?: string; evidence?: Rec; fix?: Rec }>).find(f => f.layerId === 'band');
    assert.deepEqual(finding?.evidence, { name: 'Band', field: 'bg', value: '#2a495e', token: 'color.brand.navy', source: 'Website stylesheet' });
    assert.equal(finding?.fix?.after, '{color.brand.navy}');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
