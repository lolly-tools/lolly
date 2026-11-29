// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readBrandSystem, brandSystemOf, brandSystemReading, brandSystemReadingOf } from '../engine/src/brand-system.ts';
import { brandContext, contextTokens } from '../engine/src/brand-context.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';

for (const name of ['harbour', 'atelier']) test(`${name}: custom vocabulary survives the existing context envelope`, () => {
  const value = JSON.parse(readFileSync(new URL(`./fixtures/brand-systems/${name}.json`, import.meta.url), 'utf8'));
  assert.deepEqual(readBrandSystem(value), value);
  const doc = { color: { ink: { $type: 'color', $value: '#123456' } }, $extensions: { [TOKEN_EXT]: { brandSystem: value }, 'foreign.vendor': { retained: true } } };
  const roundtrip = contextTokens(JSON.parse(JSON.stringify(brandContext(doc))));
  assert.deepEqual(roundtrip, doc);
  assert.deepEqual(brandSystemOf(roundtrip), value);
  const returned = readBrandSystem(value)!;
  returned.roles[0]!.label = 'Changed';
  assert.notEqual(value.roles[0].label, 'Changed');
  assert.equal(readBrandSystem({ ...value, schemaVersion: 2 }), null);
  assert.equal(readBrandSystem({ ...value, roles: [...value.roles, value.roles[0]] }), null);
  assert.equal(readBrandSystem({ ...value, bindings: [{ id: 'b', roleId: 'missing', consumer: { slot: 'anything' } }] }), null);
});
test('legacy tokens need no migration; invalid approval is not read as approved', () => {
  assert.equal(brandSystemOf({ color: {} }), null);
  const value = JSON.parse(readFileSync(new URL('./fixtures/brand-systems/harbour.json', import.meta.url), 'utf8'));
  value.rules[0].review = { state: 'approved' };
  assert.equal(readBrandSystem(value), null);
});

test('custom role files participate in published-version pinning and frozen resolution', async () => {
  const { collectAssetTokens, applyPinnedAssets } = await import('../engine/src/design-version.ts');
  const doc = { $extensions: { 'com.suse.lolly': { brandSystem: { schemaVersion: 1, roles: [{ id: 'ribbon', label: 'Signal ribbon', resources: [{ type: 'asset', id: 'user/logo/ribbon' }] }] } } } };
  assert.equal(collectAssetTokens(doc)[0]?.id, 'user/logo/ribbon');
  const pinned = applyPinnedAssets(doc, [{ id: 'user/logo/ribbon', version: '1', sha256: 'known', frozenId: 'user/frozen/known' }]) as typeof doc;
  assert.equal(pinned.$extensions['com.suse.lolly'].brandSystem.roles[0]!.resources[0]!.id, 'user/frozen/known');
  assert.equal(doc.$extensions['com.suse.lolly'].brandSystem.roles[0]!.resources[0]!.id, 'user/logo/ribbon');
});

const fixture = () => JSON.parse(readFileSync(new URL('./fixtures/brand-systems/harbour.json', import.meta.url), 'utf8'));
const set = (value: unknown, path: string[], replacement: unknown): void => {
  let parent = value as Record<string, unknown>;
  for (const key of path.slice(0, -1)) parent = parent[key] as Record<string, unknown>;
  parent[path.at(-1)!] = replacement;
};

for (const [path, found, allowed] of [
  [['rules', '0', 'requirement'], 'recommended', ['advisory', 'required']],
  [['rules', '0', 'origin', 'kind'], 'inferred', ['manual', 'source']],
  [['rules', '0', 'review', 'state'], 'proposed', ['draft', 'approved']],
  [['roles', '0', 'resources', '0', 'type'], 'picture', ['token', 'asset']],
] as const) test(`bad enum: ${path.join('.')}`, () => {
  const value = fixture();
  set(value, [...path], found);
  const before = structuredClone(value);
  const reading = brandSystemReading(value);
  assert.equal(reading.state, 'unreadable');
  assert.equal(reading.system, null);
  assert.equal(readBrandSystem(value), null);
  assert.equal(brandSystemOf({ $extensions: { [TOKEN_EXT]: { brandSystem: value } } }), null);
  assert.equal(reading.problems.length, 1);
  assert.equal(reading.problems[0]!.pointer, `/${path.join('/')}`);
  assert.equal(reading.problems[0]!.found, found);
  assert.deepEqual(reading.problems[0]!.allowed, allowed);
  assert.ok(reading.problems[0]!.message.endsWith(`It takes ${allowed.join(' or ')}.`));
  assert.deepEqual(value, before);
});

for (const [path, allowed] of [
  [['bindings', '0', 'roleId'], ['beacon', 'paper']],
  [['rules', '0', 'roleIds', '0'], ['beacon', 'paper']],
  [['guide', 'groups', '0', 'roleIds', '0'], ['beacon', 'paper']],
  [['guide', 'groups', '0', 'ruleIds', '0'], ['beacon-only']],
] as const) test(`broken reference: ${path.join('.')}`, () => {
  const value = fixture();
  set(value, [...path], 'missing');
  const reading = brandSystemReading(value);
  assert.equal(reading.state, 'unreadable');
  assert.equal(reading.system, null);
  assert.equal(readBrandSystem(value), null);
  assert.deepEqual(reading.problems.map(p => ({ pointer: p.pointer, found: p.found, allowed: p.allowed })), [{ pointer: `/${path.join('/')}`, found: 'missing', allowed }]);
});

for (const path of [['roles'], ['bindings'], ['rules'], ['guide', 'groups']]) test(`duplicate id: ${path.join('.')}`, () => {
  const value = fixture();
  const items = path.length === 1 ? value[path[0]!] : value.guide.groups;
  const index = items.length;
  items.push(structuredClone(items[0]));
  const reading = brandSystemReading(value);
  assert.equal(reading.state, 'unreadable');
  assert.equal(reading.system, null);
  assert.equal(reading.problems[0]!.pointer, `/${path.join('/')}/${index}/id`);
  assert.match(reading.problems[0]!.message, /It takes a unique id\./);
});

test('readings distinguish absent records, invalid values and a detached valid record', () => {
  assert.deepEqual(brandSystemReading(undefined), { state: 'absent', system: null, problems: [] });
  assert.equal(brandSystemReadingOf({ color: {} }).state, 'absent');
  for (const value of [null, false, 3, 'record', [], {}, { ...fixture(), rules: null }]) {
    const reading = brandSystemReading(value);
    assert.equal(reading.state, 'unreadable');
    assert.equal(reading.system, null);
    assert.ok(reading.problems.length > 0);
  }
  const value = fixture();
  const reading = brandSystemReading(value);
  assert.deepEqual(reading, { state: 'readable', system: value, problems: [] });
  reading.system!.roles[0]!.label = 'Changed';
  assert.notEqual(reading.system!.roles[0]!.label, value.roles[0].label);
});

test('schema problems name the selected union member and missing or extra field', () => {
  for (const [path, replacement, pointer, message] of [
    [['rules', '0', 'review'], { state: 'approved' }, '/rules/0/review/authority', /^rules\[0\]\.review\.authority is missing\.$/],
    [['rules', '0', 'origin'], { kind: 'source' }, '/rules/0/origin/reference', /^rules\[0\]\.origin\.reference is missing\.$/],
    [['roles', '0', 'resources', '0'], { type: 'asset' }, '/roles/0/resources/0/id', /^roles\[0\]\.resources\[0\]\.id is missing\.$/],
    [['rules', '0', 'review'], null, '/rules/0/review', /must be object/],
    [['rules', '0', 'origin'], false, '/rules/0/origin', /must be object/],
    [['label'], 1, '/label', /must be string/],
    [['schemaVersion'], 2, '/schemaVersion', /It takes 1\./],
    [['extra/key~'], true, '/extra~1key~0', /is not a field this record takes\.$/],
  ] as const) {
    const value = fixture();
    set(value, [...path], replacement);
    const reading = brandSystemReading(value);
    assert.equal(reading.state, 'unreadable');
    assert.ok(reading.problems.some(p => p.pointer === pointer && message.test(p.message)), JSON.stringify(reading));
  }
});

test('all enum and reference problems are retained together', () => {
  const value = fixture();
  value.rules[0].review.state = 'proposed';
  value.rules[0].requirement = 'recommended';
  value.bindings[0].roleId = 'missing';
  assert.deepEqual(brandSystemReading(value).problems.map(p => p.pointer), ['/rules/0/requirement', '/rules/0/review/state', '/bindings/0/roleId']);
});

test('communication records are independent, bounded and retained as inert data', async () => {
  const { communicationsOf, communicationsReading, communicationIssues } = await import('../engine/src/communications.ts');
  const communications = [
    { id: 'community-campaign', label: 'Community campaign', description: 'Conservation and community work.' },
    { id: 'service-notice', label: 'Service notice' },
    { id: 'contract', label: 'Customer contract', issuer: { name: 'Harbour Shire Pricing Tribunal' } },
    { id: 'account-message', label: 'Account message', made: false, reason: 'Sent from the billing system.' },
  ];
  const doc = { $extensions: { [TOKEN_EXT]: { communications, brandSystem: fixture() } } };
  const bytes = JSON.stringify(doc);
  const reading = communicationsOf(doc);
  assert.equal(reading.state, 'readable');
  assert.deepEqual(reading.communications, communications);
  assert.deepEqual(brandSystemOf(doc), fixture());
  assert.deepEqual(brandContext(doc).communications, communications);
  assert.equal(JSON.stringify(contextTokens(brandContext(doc))), bytes);
  reading.communications[0]!.label = 'Changed';
  assert.equal(JSON.stringify(doc), bytes);
  assert.deepEqual(communicationIssues(doc, 'service-notice'), []);
  assert.deepEqual(communicationIssues(doc, 'account-message'), [], 'made is only metadata in M1');
  const unknown = communicationIssues(doc, 'not-declared');
  assert.equal(unknown[0]?.code, 'communication.unknown');
  assert.equal(unknown[0]?.severity, 'warning');
  assert.equal(communicationsOf({}).state, 'absent');
  assert.equal('communications' in brandContext({}), false);
  assert.equal(communicationsReading(null).state, 'unreadable');
  assert.equal(communicationsReading([...communications, communications[0]]).problems[0]?.pointer, '/4/id');
  assert.equal(communicationsReading(Array.from({ length: 64 }, (_, i) => ({ id: `kind-${i}`, label: `Kind ${i}` }))).state, 'readable');
  assert.equal(communicationsReading(Array.from({ length: 65 }, (_, i) => ({ id: `kind-${i}`, label: `Kind ${i}` }))).state, 'unreadable');
  for (const item of [{ id: 'a' }, { id: ' ', label: 'Kind' }, { id: 'a', label: ' ' }, { id: 'a', label: 'Kind', made: 'false' }, { id: 'a', label: 'Kind', issuer: {} }]) {
    assert.equal(communicationsReading([item]).state, 'unreadable');
  }
  assert.equal(communicationIssues({ $extensions: { [TOKEN_EXT]: { communications: null } } }, 'service-notice')[0]?.code, 'communication.unchecked');
});

test('communication schema mirrors and the token document enforce the same structure', async () => {
  const { default: Ajv } = await import('ajv/dist/2020.js');
  const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.equal(read('../schemas/communications-v1.schema.json'), read('../packages/core/schema/communications-v1.schema.json'));
  const collection = JSON.parse(read('../schemas/communications-v1.schema.json'));
  delete collection.$schema;
  delete collection.title;
  const tokens = JSON.parse(read('../schemas/tokens.schema.json'));
  assert.deepEqual(tokens.properties.$extensions.properties[TOKEN_EXT].properties.communications, collection);
  const validate = new Ajv({ strict: false }).compile(tokens);
  assert.equal(validate({ $extensions: { [TOKEN_EXT]: { communications: [{ id: 'service-notice', label: 'Service notice' }] } } }), true);
  assert.equal(validate({ $extensions: { [TOKEN_EXT]: { communications: [{ id: 'service-notice' }] } } }), false);
  assert.equal(validate({ $extensions: { 'foreign.vendor': { retained: true } } }), true);
});
