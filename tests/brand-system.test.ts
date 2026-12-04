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
  assert.equal(communicationIssues(doc, 'account-message')[0]?.code, 'communication.not-made');
  assert.equal(communicationIssues(doc, 'account-message')[0]?.reason, 'Sent from the billing system.');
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

test('kinds marked not made return the stated reason and companion/element-limit parameters are validated', async () => {
  const { communicationIssues, communicationNotMade } = await import('../engine/src/communications.ts');
  const { brandSystemReadingOf } = await import('../engine/src/brand-system.ts');
  const doc = {
    $extensions: {
      [TOKEN_EXT]: {
        communications: [
          { id: 'offer', label: 'Offer' },
          { id: 'account-message', label: 'Account message', made: false, reason: 'Sent from the billing system.' },
          { id: 'security-alert', label: 'Security alert', made: false },
        ],
        brandSystem: {
          schemaVersion: 1, id: 'harbour', label: 'Harbour Shire Water', roles: [], bindings: [],
          rules: [
            {
              id: 'offer-dates', label: 'Every priced offer carries dates', kind: 'companion', roleIds: [],
              parameters: { communications: ['offer'], if: 'price', needs: ['validFrom', 'validTo'], lines: ['conditions'] },
              requirement: 'required', origin: { kind: 'source', reference: 'Harbour Shire Water guide', locator: 'page 12' }, review: { state: 'approved', authority: 'Brand team' },
            },
            {
              id: 'no-links-or-qr', label: 'Security advice carries no link, phone or QR', kind: 'element-limit', roleIds: [],
              parameters: { communications: ['security-alert'], never: ['link', 'phone', 'qr'] },
              requirement: 'required', origin: { kind: 'source', reference: 'Harbour Shire Water guide', locator: 'page 14' }, review: { state: 'approved', authority: 'Brand team' },
            },
          ],
        },
      },
    },
  };
  assert.equal(brandSystemReadingOf(doc).state, 'readable');
  assert.equal(communicationNotMade(doc, 'offer'), null);
  assert.deepEqual(communicationNotMade(doc, 'account-message'), {
    id: 'account-message', label: 'Account message', reason: 'Sent from the billing system.',
  });
  const issues = communicationIssues(doc, 'account-message');
  assert.equal(issues.length, 1);
  assert.equal(issues[0]!.code, 'communication.not-made');
  assert.equal(issues[0]!.reason, 'Sent from the billing system.');
  assert.match(issues[0]!.message, /Sent from the billing system/);
  assert.equal(communicationNotMade(doc, 'security-alert')?.reason, 'Security alert is not made in Lolly.');

  const badCompanion = structuredClone(doc);
  badCompanion.$extensions[TOKEN_EXT].brandSystem.rules[0]!.parameters = { communications: ['offer'], if: 'price' } as never;
  assert.equal(brandSystemReadingOf(badCompanion).state, 'unreadable');

  const badElement = structuredClone(doc);
  badElement.$extensions[TOKEN_EXT].brandSystem.rules[1]!.parameters = { communications: ['security-alert'], never: ['video'] } as never;
  assert.equal(brandSystemReadingOf(badElement).state, 'unreadable');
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

test('size sets preserve order, resolve named surfaces and refuse invalid entries by path', async () => {
  const { sizeSetsReading, sizeSetsReadingOf } = await import('../engine/src/size-sets.ts');
  const value = [{ id: 'notice', label: 'Notice', sizes: [
    { id: 'door-card', label: 'Door card', width: 148, height: 210, unit: 'mm', dpi: 300 },
    { id: 'social-square' },
    { id: 'side-panel', label: 'Side panel', width: 300, height: 250, unit: 'px' },
  ] }];
  const doc = { $extensions: { [TOKEN_EXT]: { sizeSets: value } } };
  const before = structuredClone(doc);
  const reading = sizeSetsReadingOf(doc);
  assert.equal(reading.state, 'readable');
  assert.deepEqual(reading.sets[0]!.sizes.map(size => size.id), ['door-card', 'social-square', 'side-panel']);
  assert.deepEqual(reading.sets[0]!.sizes[1], { id: 'social-square', width: 1080, height: 1080, unit: 'px' });
  reading.sets[0]!.sizes[0]!.width = 1;
  assert.deepEqual(doc, before);
  assert.deepEqual(contextTokens(brandContext(doc)), doc);
  assert.equal(sizeSetsReadingOf({}).state, 'absent');
  for (const [sizes, pointer] of [
    [[{ id: 'unknown' }], '/sizeSets/0/sizes/0/id'],
    [[{ id: 'social-square' }, { id: 'social-square' }], '/sizeSets/0/sizes/1/id'],
    [[{ ...value[0]!.sizes[0], width: 0 }], '/sizeSets/0/sizes/0/width'],
    [[{ ...value[0]!.sizes[0], dpi: -1 }], '/sizeSets/0/sizes/0/dpi'],
    [[{ ...value[0]!.sizes[0], unit: 'yards' }], '/sizeSets/0/sizes/0/unit'],
  ] as const) {
    const bad = sizeSetsReading([{ ...value[0], sizes }]);
    assert.equal(bad.state, 'unreadable');
    assert.deepEqual(bad.sets, []);
    assert.ok(bad.problems.some(problem => problem.pointer === pointer));
  }
  assert.equal(sizeSetsReading([value[0], value[0]]).state, 'unreadable');
  const { default: Ajv } = await import('ajv/dist/2020.js');
  const validate = new Ajv({ strict: false }).compile(JSON.parse(readFileSync(new URL('../schemas/tokens.schema.json', import.meta.url), 'utf8')));
  assert.ok(validate(doc));
  assert.equal(validate({ $extensions: { [TOKEN_EXT]: { sizeSets: [{ ...value[0], sizes: [{ id: 'unknown' }] }] } } }), false);
});

test('adding size sets leaves the gallery cover context signature unchanged', async () => {
  const { createTokenSet } = await import('../engine/src/tokens.ts');
  const { previewContextSignature } = await import('../shells/web/src/lib/preview-recipe.ts');
  const base = { color: { ink: { $type: 'color', $value: '#123456' } } };
  const signature = (doc: unknown) => previewContextSignature({ tokens: { get: async () => createTokenSet(doc) } } as Parameters<typeof previewContextSignature>[0]);
  assert.equal(await signature(base), await signature({ ...base, $extensions: { [TOKEN_EXT]: { sizeSets: [{ id: 'notice', label: 'Notice', sizes: [{ id: 'social-square' }] }] } } }));
});
