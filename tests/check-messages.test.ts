// SPDX-License-Identifier: MPL-2.0
/**
 * The CLI and MCP show the same English the app shows (plan 291, W1).
 *
 * The web app builds its mounted-audit and brand-finding text through `tRaw` in
 * `shells/web/src/views/design-audit-copy.ts` and `brand-check-rows.ts`; the engine
 * keeps English twins (`mountedFindingMessage`, `brandFindingMessage` in
 * `engine/src/design-check.ts`) for surfaces that do not translate. With no locale
 * loaded the web returns its English source strings, so the two must agree word
 * for word for every finding id and kind. A changed web string fails here until
 * its engine twin follows.
 *
 * Run with: node --import ./tests/css-stub.mjs --test tests/check-messages.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mountedDesignFindingMessage } from '../shells/web/src/views/design-audit-copy.ts';
import type { MountedDesignFinding } from '../shells/web/src/views/design-mounted-audit.ts';
import { brandCheckRows } from '../shells/web/src/views/brand-check-rows.ts';
import { checkBrandDesign } from '../engine/src/brand-check.ts';
import { brandFindingMessage, mountedFindingMessage } from '../engine/src/design-check.ts';

test('mounted-audit findings read the same in the engine as in the app', () => {
  const findings: MountedDesignFinding[] = [
    { id: 'design.text.overflow', severity: 'warn', path: '/boxes/0/text', evidence: { name: 'Title' }, message: '', layerId: 'a' },
    { id: 'design.text.contrast-review', severity: 'info', path: '/boxes/0/fg', evidence: { name: 'Title', reason: 'complex-background' }, message: '', layerId: 'a' },
    { id: 'design.text.contrast-review', severity: 'info', path: '/boxes/0/fg', evidence: { name: 'Title', reason: 'unresolved-colours' }, message: '', layerId: 'a' },
    { id: 'design.text.contrast-low', severity: 'warn', path: '/boxes/0/fg', evidence: { name: 'Caption', ratio: '2.1', minimum: '4.5' }, message: '', layerId: 'a' },
    { id: 'design.font.unembeddable', severity: 'warn', path: '/boxes/0/font', evidence: { name: 'Caption', family: 'Example Sans' }, message: '', layerId: 'a' },
    { id: 'design.type.ink-misaligned', severity: 'info', path: '/boxes/0/text', evidence: { name: 'Title', other: 'Subtitle', edge: 'left', px: '6.0' }, message: '', layerId: 'a' },
    { id: 'design.type.pair-gap', severity: 'info', path: '/boxes/0/text', evidence: { name: 'Title', pair: 'AV', spacing: 'tight' }, message: '', layerId: 'a' },
    { id: 'design.type.pair-gap', severity: 'info', path: '/boxes/0/text', evidence: { name: 'Title', pair: 'LT', spacing: 'loose' }, message: '', layerId: 'a' },
    { id: 'design.type.small-size', severity: 'warn', path: '/boxes/0/font', evidence: { name: 'Title', ratio: '1.6' }, message: '', layerId: 'a' },
  ];
  for (const finding of findings) {
    const app = mountedDesignFindingMessage(finding);
    assert.ok(app && !app.includes('{'), `${finding.id}: the app text is interpolated`);
    assert.equal(mountedFindingMessage(finding), app, `${finding.id} (${finding.evidence.reason ?? ''})`);
  }
});

test('brand findings read the same in the engine as in the app, for every kind and status', async () => {
  const doc = {
    color: { red: { $type: 'color', $value: '#CC3322' }, ink: { $type: 'color', $value: '#112233' } },
    font: { brand: { $type: 'fontFamily', $value: 'Example Sans' } },
    asset: { logo: { $type: 'string', $value: 'example/logo/primary' } },
  };
  const boxes = [
    // colour to review (fill), font to review, an asset outside the pack
    { id: 'a', name: 'Card', bg: '#ca3020', text: 'Hi', font: 'Other Sans', fg: '{color.ink}', image: 'example/other' },
    // a reference that does not resolve, and a stroke to review
    { id: 'b', bg: '{color.missing}', stroke: '#123456' },
    // a translucent colour cannot be compared: unknown
    { id: 'c', text: 'Faded', fg: 'rgba(0,0,0,0.5)' },
    // a catalog icon whose theme the catalog does not declare: an asset reference, not a colour
    { id: 'd', name: 'Icon', image: 'example/icons/brain?theme=lava' },
  ];
  const catalog = { assets: ['example/icons/brain'], iconThemes: ['ember'] };
  const findings = checkBrandDesign(boxes, doc, catalog).findings;
  const seen = new Set(findings.map((f) => `${f.kind}:${f.status}:${f.field}`));
  for (const kind of ['color:review:bg', 'color:review:stroke', 'font:review:font', 'asset:review:image', 'reference:unknown:bg', 'reference:unknown:image', 'color:unknown:fg'])
    assert.ok(seen.has(kind), `the sample covers ${kind}`);
  const rows = await brandCheckRows({
    boxes: () => boxes,
    snapshot: async () => ({ document: doc, system: null, version: 'latest', selection: {} }),
    write: () => undefined,
    catalog: async () => catalog,
  });
  const byId = new Map(rows.map((row) => [row.id, row.text]));
  for (const finding of findings) assert.equal(brandFindingMessage(finding), byId.get(finding.id), finding.id);
  // The document-level coverage finding has no layer and one fixed sentence.
  const coverage = checkBrandDesign('not boxes', doc).findings.find((f) => f.kind === 'coverage')!;
  const coverageRows = await brandCheckRows({
    boxes: () => 'not boxes',
    snapshot: async () => ({ document: doc, system: null, version: 'latest', selection: {} }),
    write: () => undefined,
  });
  assert.equal(brandFindingMessage(coverage), coverageRows.find((row) => row.id === coverage.id)?.text);
});

test('a colour painted in one of its second values reads the same in the engine as in the app (plan 381)', async () => {
  const doc = {
    color: { $type: 'color', brand: {
      navy: { $value: '#29475b', $extensions: { 'com.suse.lolly': { name: 'Navy', alternates: [{ value: '#2a495e', source: 'Website stylesheet' }] } } },
      sand: { $value: '#e9dfc9', $extensions: { 'com.suse.lolly': { alternates: [{ value: '#ebe1cb' }] } } },
    } },
  };
  const boxes = [{ id: 'a', name: 'Band', bg: '#2a495e' }, { id: 'b', name: 'Strip', stroke: '#ebe1cb', bg: '#29475b' }];
  const findings = checkBrandDesign(boxes, doc).findings;
  assert.deepEqual(findings.map((f) => [f.layerId, f.alternateOf?.source ?? null]), [['a', 'Website stylesheet'], ['b', null]]);
  const rows = await brandCheckRows({
    boxes: () => boxes,
    snapshot: async () => ({ document: doc, system: null, version: 'latest', selection: {} }),
    write: () => undefined,
  });
  const byId = new Map(rows.map((row) => [row.id, row.text]));
  for (const finding of findings) assert.equal(brandFindingMessage(finding), byId.get(finding.id), finding.id);
  assert.equal(byId.get(findings[0]!.id), '“Band”: fill #2a495e is the “Website stylesheet” value of Navy. Suggested: #29475b.');
});

test('a design system\'s own mark findings read the same in the engine as in the app (plan 381)', async () => {
  const { checkOwnMarks } = await import('../engine/src/own-marks.ts');
  const doc = (treatments: string[]) => ({
    $extensions: { 'com.suse.lolly': { name: 'Harbour Shire Water', marks: { default: { clearSpace: { value: 0.5, unit: 'mark-height' }, minSize: { px: 60 }, treatments } } } },
    asset: { logo: { $type: 'asset', 'horizontal-primary': { $value: 'harbour/logo/horizontal' } } },
  });
  const mark = (extra: Record<string, unknown> = {}) => ({ id: 'logo', kind: 'image', name: 'Logo', image: 'harbour/logo/horizontal', fit: 'fill', x: 100, y: 100, w: 200, h: 40, ...extra });
  const text = (id: string, y: number) => ({ id, kind: 'text', name: id, text: 'Water week', x: 100, y, w: 300, h: 20 });
  const photo = { id: 'photo', kind: 'image', name: 'Photo', image: 'user/photo', fit: 'fill', x: 0, y: 0, w: 800, h: 600 };
  const cases: Array<[ReturnType<typeof doc>, Record<string, unknown>[], Record<string, unknown>]> = [
    [doc(['colour']), [mark(), text('a', 145)], {}],
    [doc(['colour']), [mark(), text('a', 145), text('b', 75)], {}],
    [doc(['colour']), [mark(), text('a', 145), text('b', 75), text('c', 76)], {}],
    [doc(['colour']), [mark({ fit: 'contain', h: 50 })], {}],
    [doc(['mono']), [mark({ h: 80 })], {}],
    [doc(['colour', 'mono']), [mark({ h: 80, image: 'harbour/logo/horizontal?theme=ember' })], { recolour: () => 'other' as const }],
    [doc(['colour']), [photo, mark({ h: 80 })], {}],
  ];
  const rules = new Set<string>();
  for (const [tokens, boxes, measure] of cases) {
    const findings = checkOwnMarks(boxes, tokens, measure)!.findings;
    assert.ok(findings.length, JSON.stringify(boxes));
    const rows = await brandCheckRows({
      boxes: () => boxes,
      snapshot: async () => ({ document: tokens, system: null, version: 'latest', selection: {} }),
      write: () => undefined,
      ownMeasure: () => measure,
    });
    const byId = new Map(rows.map((row) => [row.id, row.text]));
    for (const finding of findings) {
      assert.equal(finding.own, true);
      assert.equal(byId.get(finding.id), finding.message, finding.id);
      assert.equal(brandFindingMessage(finding), finding.message);
      rules.add(`${finding.rule}:${finding.value}`);
    }
  }
  for (const covered of ['min-size:40 px', 'treatment:colour', 'treatment:recoloured', 'treatment:on-photo']) assert.ok(rules.has(covered), covered);
});
