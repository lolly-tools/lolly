// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 391 M7 tests: relation record, schema bounds, colour grounds,
 * logo-surface grounds lists, and required-line markRequired checks.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import type { BrandRuleV1 } from '@lolly-tools/core/brand-system-v1';
import {
  BRAND_RELATIONS_MAX,
  BRAND_RELATION_LINE_MAX,
  BRAND_RELATION_MARKS_MAX,
  allRelationMarkIds,
  brandRelationsOf,
  brandRelationsReading,
  checkDesignHouseRules,
  checkRelationMarkGrounds,
  findBrandRelation,
  groundMatchesAllowed,
  logoSurfaceLists,
  relationMarkForGround,
  resolveRelationPlaceholders,
} from '../engine/src/index.ts';

function harbourDoc(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    $extensions: {
      'com.suse.lolly': {
        communications: [
          { id: 'programme-notice', label: 'Programme notice' },
          { id: 'social', label: 'Social post' },
        ],
        relations: [
          {
            id: 'shire-council',
            label: 'Harbour Shire Council',
            role: 'parent',
            marks: [
              { asset: 'harbour/council/colour', grounds: ['#ffffff', '#000000'] },
              { asset: 'harbour/council/white', grounds: ['dark', 'photo'] },
            ],
            line: 'An initiative of',
            place: 'after-line',
            communications: ['*'],
            kit: null,
            terms: { minHeight: { px: 40 }, clearSpace: 0.5 },
            extraNote: 'kept and ignored',
          },
        ],
        ...overrides,
      },
    },
    color: {
      semantic: {
        surface: { $type: 'color', $value: '#ffffff' },
        sand: { $type: 'color', $value: '#e8dcc8' },
        dark: { $type: 'color', $value: '#14191f' },
      },
    },
  };
}

test('M7: absent relations record returns absent state cleanly', () => {
  const reading = brandRelationsOf({ color: {} });
  assert.equal(reading.state, 'absent');
  assert.deepEqual(reading.relations, []);
  assert.deepEqual(reading.problems, []);
  assert.equal(findBrandRelation({ color: {} }, 'shire-council'), null);
});

test('M7: readable relations preserve unknown keys and resolve marks by ground', () => {
  const doc = harbourDoc();
  const reading = brandRelationsOf(doc);
  assert.equal(reading.state, 'readable');
  assert.equal(reading.relations.length, 1);
  const rel = reading.relations[0]!;
  assert.equal(rel.id, 'shire-council');
  assert.equal(rel.role, 'parent');
  assert.equal(rel.extraNote, 'kept and ignored');
  assert.equal(relationMarkForGround(rel, { surface: 'light', colour: '#ffffff' }), 'harbour/council/colour');
  assert.equal(relationMarkForGround(rel, { surface: 'light', colour: '#fcfcfc' }), 'harbour/council/colour');
  assert.equal(relationMarkForGround(rel, { surface: 'light', colour: '#e8dcc8' }), null);
  assert.equal(relationMarkForGround(rel, { surface: 'dark', colour: '#14191f' }), 'harbour/council/white');
  assert.equal(relationMarkForGround(rel, { surface: 'photo', colour: null }), 'harbour/council/white');
  assert.ok(allRelationMarkIds(doc).has('harbour/council/colour'));
  assert.ok(allRelationMarkIds(doc).has('harbour/council/white'));
  assert.equal(
    resolveRelationPlaceholders('{relation.line} {relation.label}', rel),
    'An initiative of Harbour Shire Council',
  );
});

test('M7: enforces bounds and reports bad fields by JSON pointer', () => {
  const tooMany = Array.from({ length: BRAND_RELATIONS_MAX + 1 }, (_, i) => ({
    id: `r-${i}`, label: `Rel ${i}`, role: 'partner',
  }));
  const r1 = brandRelationsReading(tooMany);
  assert.equal(r1.state, 'unreadable');
  assert.ok(r1.problems.some(p => p.pointer === '/relations'));

  const r2 = brandRelationsReading([
    {
      id: 'bad',
      label: 'Bad Rel',
      role: 'sponsor',
      line: 'x'.repeat(BRAND_RELATION_LINE_MAX + 1),
      place: 'middle',
      marks: Array.from({ length: BRAND_RELATION_MARKS_MAX + 1 }, (_, i) => ({
        asset: `a/${i}`,
        grounds: ['light'],
      })),
    },
  ]);
  assert.equal(r2.state, 'unreadable');
  const ptrs = r2.problems.map(p => p.pointer);
  assert.ok(ptrs.includes('/relations/0/role'));
  assert.ok(ptrs.includes('/relations/0/line'));
  assert.ok(ptrs.includes('/relations/0/place'));
  assert.ok(ptrs.includes('/relations/0/marks'));

  const r3 = brandRelationsReading([
    {
      id: 'bad-ground',
      label: 'Bad Ground',
      role: 'funder',
      marks: [{ asset: 'harbour/funder/mark', grounds: ['#fff', 'sand'] }],
      communications: ['unknown-kind'],
    },
  ], { doc: harbourDoc() });
  assert.equal(r3.state, 'unreadable');
  const p3 = r3.problems.map(p => p.pointer);
  assert.ok(p3.includes('/relations/0/marks/0/grounds/0'));
  assert.ok(p3.includes('/relations/0/marks/0/grounds/1'));
  assert.ok(p3.includes('/relations/0/communications/0'));
});

test('M7: schemas/tokens.schema.json validates valid relations and rejects invalid ones', () => {
  const schema = JSON.parse(readFileSync(resolve('schemas/tokens.schema.json'), 'utf8'));
  const ajv = new Ajv2020({ strict: false });
  const validate = ajv.compile(schema);

  assert.equal(validate(harbourDoc()), true, JSON.stringify(validate.errors));

  const badDoc = harbourDoc({
    relations: [{ id: 'x', label: 'X', role: 'invalid-role' }],
  });
  assert.equal(validate(badDoc), false);
});

test('M7: groundMatchesAllowed handles named grounds, exact hex and tolerance', () => {
  assert.equal(groundMatchesAllowed({ surface: 'light', colour: '#ffffff' }, ['#ffffff', '#000000']), true);
  assert.equal(groundMatchesAllowed({ surface: 'light', colour: '#fafafa' }, ['#ffffff']), true);
  assert.equal(groundMatchesAllowed({ surface: 'light', colour: '#e8dcc8' }, ['#ffffff', '#000000']), false);
  assert.equal(groundMatchesAllowed({ surface: 'photo', colour: null }, ['dark', 'photo']), true);
  assert.equal(groundMatchesAllowed({ surface: 'photo', colour: null }, ['#ffffff']), false);
});

test('M7: logo-surface supports allowed grounds colour list', () => {
  const doc = harbourDoc({ relations: undefined });
  const rule: BrandRuleV1 = {
    id: 'council-ground',
    label: 'Council colour mark only on white or black',
    kind: 'logo-surface',
    roleIds: [],
    parameters: {
      light: ['harbour/council/colour'],
      dark: ['harbour/council/white', 'harbour/council/colour'],
      grounds: [
        { mark: 'harbour/council/colour', on: ['#ffffff', '#000000'] },
      ],
    },
    requirement: 'advisory',
    origin: { kind: 'manual', author: 'test' },
    review: { state: 'approved', authority: 'test' },
  };
  const lists = logoSurfaceLists(rule.parameters, null);
  assert.deepEqual(lists.grounds, [{ id: 'harbour/council/colour', on: ['#ffffff', '#000000'] }]);

  const onWhite = [
    { id: 'f1', kind: 'frame', x: 0, y: 0, w: 400, h: 400, bg: '#ffffff' },
    { id: 'logo', kind: 'image', frame: 'f1', x: 20, y: 20, w: 120, h: 40, image: 'harbour/council/colour' },
  ];
  assert.equal(checkDesignHouseRules(onWhite, [rule], doc).findings.length, 0);

  const onSand = [
    { id: 'f1', kind: 'frame', x: 0, y: 0, w: 400, h: 400, bg: '#e8dcc8' },
    { id: 'logo', kind: 'image', frame: 'f1', x: 20, y: 20, w: 120, h: 40, image: 'harbour/council/colour' },
  ];
  const sandResult = checkDesignHouseRules(onSand, [rule], doc);
  assert.equal(sandResult.findings.length, 1);
  assert.equal(sandResult.findings[0]!.ruleId, 'council-ground');
  assert.match(sandResult.findings[0]!.message, /#e8dcc8/);
});

test('M7: required-line with relation and markRequired reports missing mark and off-ground mark', () => {
  const doc = harbourDoc();
  const councilRule: BrandRuleV1 = {
    id: 'council-line',
    label: 'Every notice carries the council line and mark',
    kind: 'required-line',
    roleIds: [],
    parameters: {
      communications: ['*'],
      text: 'An initiative of',
      relation: 'shire-council',
      markRequired: true,
    },
    requirement: 'required',
    origin: { kind: 'manual', author: 'test' },
    review: { state: 'approved', authority: 'test' },
  };

  // Line present, council mark missing -> finding on field 'mark'.
  const missingMarkBoxes = [
    { id: 'f1', kind: 'frame', x: 0, y: 0, w: 600, h: 400, bg: '#ffffff' },
    { id: 't1', kind: 'text', frame: 'f1', x: 20, y: 340, w: 200, h: 30, text: 'An initiative of', fontSize: 16 },
  ];
  const resMissing = checkDesignHouseRules(missingMarkBoxes, [councilRule], doc, { communication: 'programme-notice' });
  assert.equal(resMissing.findings.length, 1);
  assert.equal(resMissing.findings[0]!.ruleId, 'council-line');
  assert.equal(resMissing.findings[0]!.field, 'mark');
  assert.match(resMissing.findings[0]!.message, /Missing Harbour Shire Council mark/);

  // Line and colour mark present on white -> zero findings.
  const passingBoxes = [
    { id: 'f1', kind: 'frame', x: 0, y: 0, w: 600, h: 400, bg: '#ffffff' },
    { id: 't1', kind: 'text', frame: 'f1', x: 20, y: 340, w: 200, h: 30, text: 'An initiative of', fontSize: 16 },
    { id: 'm1', kind: 'image', frame: 'f1', x: 240, y: 335, w: 100, h: 40, image: 'harbour/council/colour' },
  ];
  const resPass = checkDesignHouseRules(passingBoxes, [councilRule], doc, { communication: 'programme-notice' });
  assert.equal(resPass.findings.length, 0);

  // Line and colour mark placed on sand -> relation ground finding.
  const sandBoxes = [
    { id: 'f1', kind: 'frame', x: 0, y: 0, w: 600, h: 400, bg: '#e8dcc8' },
    { id: 't1', kind: 'text', frame: 'f1', x: 20, y: 340, w: 200, h: 30, text: 'An initiative of', fontSize: 16 },
    { id: 'm1', kind: 'image', frame: 'f1', x: 240, y: 335, w: 100, h: 40, image: 'harbour/council/colour' },
  ];
  const resSand = checkDesignHouseRules(sandBoxes, [councilRule], doc, { communication: 'programme-notice' });
  assert.equal(resSand.findings.length, 1);
  assert.equal(resSand.findings[0]!.ruleId, 'relation.shire-council.ground');
  assert.match(resSand.findings[0]!.message, /#e8dcc8/);

  // Direct checkRelationMarkGrounds helper works standalone too.
  assert.equal(checkRelationMarkGrounds(sandBoxes, doc).length, 1);
  assert.equal(checkRelationMarkGrounds(passingBoxes, doc).length, 0);
});
