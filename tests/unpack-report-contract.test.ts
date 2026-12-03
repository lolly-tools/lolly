// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import * as report from '../packages/core/src/unpack-report-v1.ts';
import * as core from '../packages/core/src/index.ts';
import type { UnpackReportV1 } from '../packages/core/src/unpack-report-v1.ts';

const read = (file: string): string => readFileSync(new URL(file, import.meta.url), 'utf8');
type Json = Record<string, unknown>;
const schema = JSON.parse(read('../schemas/unpack-report-v1.schema.json')) as Json;
const defs = schema.$defs as Record<string, Json>;
type Validator = ((value: unknown) => boolean) & { errors?: unknown };
const AjvCtor = Ajv as unknown as new (opts: unknown) => { compile(schema: unknown): Validator };
const validate = new AjvCtor({ strict: true, allErrors: true }).compile(schema);
const full: UnpackReportV1 = {
  format: report.UNPACK_REPORT_FORMAT,
  source: { name: 'guidelines.pdf', sha256: 'a'.repeat(64), kind: 'pdf', pages: 9, title: 'Lolly Demo guidelines' },
  scanned: { pages: '4-6,9', moreMarksFrom: 9 },
  marks: [{ file: 'marks/mark-01.svg', page: 4, fills: [{ hex: '#2468ac', source: { space: 'Separation', values: [1], spot: 'Lolly Demo blue' } }], kind: 'logo', score: 0.8, why: 'Curved shapes.', ground: '#eeeeee', dropped: { text: 1, background: 1, pictures: 0 } }],
  fonts: [{ family: 'Lolly Sans', name: 'ABCDEF+LollySans', ext: 'ttf', subset: true, installable: true, embedding: { permission: 'unknown', noSubsetting: false, bitmapOnly: false, fsType: null }, share: 0.5, system: false }],
  notices: [{ code: 'hidden-text', pages: 1, message: 'One page has hidden text.' }],
  swatches: [{ name: 'Lake', hex: '#2468ac', hexFrom: 'stated', page: 4, cmyk: [10, 20, 30, 40], spot: 'Demo ink', drawn: { space: 'DeviceCMYK', values: [0.1, 0.2, 0.3, 0.4] }, agrees: false, evidence: ['Lake'] }],
};
const minimal: UnpackReportV1 = {
  format: report.UNPACK_REPORT_FORMAT, source: { name: 'mark.svg', sha256: 'b'.repeat(64), kind: 'svg', pages: 1 },
  scanned: { pages: '1', moreMarksFrom: null }, marks: [], fonts: [], notices: [],
};

test('report schema copies, SDK exports and vocabulary stay equal', () => {
  assert.equal(read('../schemas/unpack-report-v1.schema.json'), read('../packages/core/schema/unpack-report-v1.schema.json'));
  const enums = {
    UNPACK_SOURCE_KINDS: 'sourceKind', UNPACK_MARK_KINDS: 'markKind', UNPACK_HEX_ORIGINS: 'hexOrigin',
    UNPACK_FONT_FORMATS: 'fontFormat', UNPACK_FONT_PERMISSIONS: 'fontPermission',
  } as const;
  const vocabulary: Record<string, unknown> = { ...report };
  for (const [name, def] of Object.entries(enums)) {
    assert.deepEqual(defs[def]!.enum, vocabulary[name]);
  }
  assert.deepEqual(Object.entries(report).filter(([, value]) => Array.isArray(value)).map(([name]) => name).sort(), Object.keys(enums).sort());
  assert.equal(((schema.properties as Json).format as Json).const, report.UNPACK_REPORT_FORMAT);
  for (const [name, value] of Object.entries(report)) assert.equal((core as Record<string, unknown>)[name], value);
  const pkg = JSON.parse(read('../packages/core/package.json')) as { exports: Record<string, string> };
  assert.equal(pkg.exports['./unpack-report-v1'], './src/unpack-report-v1.ts');
  assert.equal(pkg.exports['./schema/unpack-report-v1.schema.json'], './schema/unpack-report-v1.schema.json');
});

test('minimal and maximal reports validate and pin every object key', () => {
  for (const value of [full, minimal]) assert.equal(validate(value), true, JSON.stringify(validate.errors));
  const keys = (sample: object, node: Json): void => assert.deepEqual(Object.keys(sample).sort(), Object.keys(node.properties as Json).sort());
  const props = schema.properties as Record<string, Json>;
  keys(full, schema); keys(full.source, props.source!); keys(full.scanned, props.scanned!);
  keys(full.marks[0]!, defs.mark!); keys(full.marks[0]!.fills[0]!, defs.fill!);
  keys(full.marks[0]!.fills[0]!.source!, defs.paint!);
  keys(full.marks[0]!.dropped!, (defs.mark!.properties as Record<string, Json>).dropped!);
  keys(full.fonts[0]!, defs.font!); keys(full.fonts[0]!.embedding!, defs.embedding!);
  keys(full.notices[0]!, defs.notice!); keys(full.swatches![0]!, defs.swatch!);
});

test('invalid facts, source hashes and escaping paths are refused by the schema', () => {
  const cases: unknown[] = [
    { ...minimal, format: 'unpack-report-v2' },
    { ...minimal, licence: 'unknown' },
    { ...minimal, source: { ...minimal.source, sha256: 'abc' } },
    { ...minimal, source: { ...minimal.source, kind: 'eps' } },
    { ...minimal, scanned: { pages: '0', moreMarksFrom: null } },
    { ...minimal, scanned: { pages: '1', moreMarksFrom: 0 } },
    ...['../mark.svg', '/tmp/mark.svg', 'marks/../mark.svg', 'marks/mark.svg/other'].map(file => ({ ...minimal, marks: [{ file, page: 1, fills: [] }] })),
    { ...minimal, marks: [{ file: 'marks/m.svg', page: 0, fills: [] }] },
    { ...minimal, marks: [{ file: 'marks/m.svg', page: 1, fills: [{ hex: 'blue' }] }] },
    { ...minimal, fonts: [{ family: 'Lolly Sans', bytes: [0] }] },
    { ...minimal, fonts: [{ family: 'Lolly Sans', embedding: { permission: 'free' } }] },
    { ...minimal, marks: [{ ...full.marks[0], score: 2 }] },
  ];
  for (const value of cases) assert.equal(validate(value), false, JSON.stringify(value));
});
