// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import {
  BRAND_MEMBERS_MAX,
  BRAND_MEMBER_LINE_MAX,
  BRAND_MEMBER_MARKS_MAX,
  brandMembersOf,
  brandMembersReading,
  buildSurfaceVariantTable,
  checkBrandDesign,
  checkDesignHouseRules,
  checkMemberRules,
  createRuntime,
  createTokenSet,
  creationFeedback,
  designBrief,
  expandDesignAuthoringDocument,
  isMemberAutoId,
  loadTool,
  memberAutoId,
  memberEffectiveSelection,
  memberEffectiveState,
  memberHeadingLabel,
  parseMemberAssetId,
  parseUrlState,
  pickSurfaceVariant,
  planSurfaceVariants,
  resolveMemberPlaceholders,
  serializeUrlState,
  stripAssetModifiers,
  TOKEN_EXT,
} from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { BrandMemberV1 } from '@lolly/engine';

function makeTokenDoc(members?: unknown, extraExt: Record<string, unknown> = {}) {
  return {
    $themes: [
      { id: 'light', name: 'Light', group: 'mode', selectedTokenSets: { base: 'enabled' }, $extensions: { [TOKEN_EXT]: { axis: { kind: 'mode' } } } },
      { id: 'dark', name: 'Dark', group: 'mode', selectedTokenSets: { base: 'enabled' }, $extensions: { [TOKEN_EXT]: { axis: { kind: 'mode' } } } },
      { id: 'harbour', name: 'Harbour', group: 'colourway', selectedTokenSets: { base: 'enabled' }, $extensions: { [TOKEN_EXT]: { axis: { kind: 'colourway' } } } },
      { id: 'flow', name: 'Flow', group: 'colourway', selectedTokenSets: { base: 'enabled' }, $extensions: { [TOKEN_EXT]: { axis: { kind: 'colourway' } } } },
      { id: 'beacon', name: 'Beacon', group: 'colourway', selectedTokenSets: { base: 'enabled' }, $extensions: { [TOKEN_EXT]: { axis: { kind: 'colourway' } } } },
    ],
    base: {
      color: {
        semantic: {
          surface: { $type: 'color', $value: '#ffffff' },
          text: { $type: 'color', $value: '#111827' },
          primary: { $type: 'color', $value: '#0f766e' },
        },
      },
      font: {
        brand: { $type: 'fontFamily', $value: 'Inter, sans-serif' },
      },
      asset: {
        logo: {
          'hor-primary': { $type: 'asset', $value: 'harbour/brand/mark' },
          'hor-primary-reverse': { $type: 'asset', $value: 'harbour/brand/mark-reverse' },
        },
      },
    },
    $extensions: {
      [TOKEN_EXT]: {
        communications: [
          { id: 'programme-notice', label: 'Programme notice' },
          { id: 'social', label: 'Social post' },
          { id: 'annual-report', label: 'Annual report' },
        ],
        ...(members !== undefined ? { members } : {}),
        ...extraExt,
      },
    },
  };
}

const SAMPLE_MEMBERS: BrandMemberV1[] = [
  {
    id: 'flow',
    label: 'Flow',
    kind: 'programme',
    state: 'current',
    line: 'Put clean tools to work in your team',
    selection: { colourway: 'flow' },
    marks: {
      light: 'harbour/flow/mark',
      dark: 'harbour/flow/mark-reverse',
    },
    fields: { kicker: 'Flow', url: 'example.com/flow' },
    communications: ['programme-notice', 'social'],
    parent: null,
    owner: { name: 'Harbour Shire Water' },
    since: '2026-02-01',
    until: null,
    customExtra: 'preserved',
  },
  {
    id: 'beacon',
    label: 'Beacon',
    kind: 'programme',
    state: 'current',
    line: 'Coastal water alerts',
    selection: { colourway: 'beacon' },
    marks: {
      light: 'harbour/beacon/mark',
      dark: 'harbour/beacon/mark-reverse',
      photo: 'harbour/beacon/mark-photo',
    },
  },
  {
    id: 'k-lite',
    label: 'K-Lite',
    kind: 'programme',
    state: 'retired',
    replacedBy: 'flow',
    marks: { light: 'harbour/k-lite/mark' },
  },
  {
    id: 'harbour-plain',
    label: 'Harbour Plain',
    kind: 'programme',
    state: 'current',
  },
];

// ── M1: Schema, reader, bounds, broken references, designBrief ───────────────

test('M1: absent members record returns absent state cleanly', () => {
  const reading = brandMembersOf(makeTokenDoc(undefined));
  assert.equal(reading.state, 'absent');
  assert.deepEqual(reading.members, []);
  assert.deepEqual(reading.problems, []);

  const brief = designBrief(makeTokenDoc(undefined));
  assert.equal('members' in brief, false);
  assert.equal('membersProblems' in brief, false);
});

test('M1: readable members preserve unknown keys and populate designBrief', () => {
  const doc = makeTokenDoc(SAMPLE_MEMBERS);
  const reading = brandMembersOf(doc);
  assert.equal(reading.state, 'readable');
  assert.equal(reading.members.length, 4);
  assert.equal(reading.members[0]?.customExtra, 'preserved');
  assert.equal(memberHeadingLabel(reading.members), 'Programmes');

  const brief = designBrief(doc);
  assert.equal(brief.members?.heading, 'Programmes');
  assert.equal(brief.members?.items.length, 4);
  assert.equal(brief.coverage.members, 'declared');
});

test('M1: memberHeadingLabel handles mixed kinds and -y plurals', () => {
  assert.equal(memberHeadingLabel([
    { id: 'a', label: 'A', kind: 'story', state: 'current' },
    { id: 'b', label: 'B', kind: 'story', state: 'current' },
  ]), 'Stories');
  assert.equal(memberHeadingLabel([
    { id: 'a', label: 'A', kind: 'programme', state: 'current' },
    { id: 'b', label: 'B', kind: 'event', state: 'current' },
  ]), 'Members');
});

test('M1: enforces every bound with field-level JSON pointers', () => {
  assert.equal(brandMembersReading('not-an-array').problems[0]?.pointer, '/members');

  const tooMany = Array.from({ length: BRAND_MEMBERS_MAX + 1 }, (_, i) => ({ id: `m-${i}`, label: `Member ${i}` }));
  assert.ok(brandMembersReading(tooMany).problems.some(p => p.pointer === '/members'));

  const longLine = brandMembersReading([{ id: 'a', label: 'A', line: 'x'.repeat(BRAND_MEMBER_LINE_MAX + 1) }]);
  assert.equal(longLine.state, 'unreadable');
  assert.ok(longLine.problems.some(p => p.pointer === '/members/0/line'));

  const tooManyMarks = Object.fromEntries(Array.from({ length: BRAND_MEMBER_MARKS_MAX + 1 }, (_, i) => [`g${i}`, `harbour/m/${i}`]));
  const marksRes = brandMembersReading([{ id: 'a', label: 'A', marks: tooManyMarks }]);
  assert.equal(marksRes.state, 'unreadable');
  assert.ok(marksRes.problems.some(p => p.pointer === '/members/0/marks'));

  const dupIds = brandMembersReading([{ id: 'a', label: 'A' }, { id: 'a', label: 'B' }]);
  assert.equal(dupIds.state, 'unreadable');
  assert.ok(dupIds.problems.some(p => p.pointer === '/members/1/id'));

  const badState = brandMembersReading([{ id: 'a', label: 'A', state: 'archived' }]);
  assert.equal(badState.state, 'unreadable');
  assert.ok(badState.problems.some(p => p.pointer === '/members/0/state'));

  const badDates = brandMembersReading([{ id: 'a', label: 'A', since: '2026-05-01', until: '2026-04-01' }]);
  assert.equal(badDates.state, 'unreadable');
  assert.ok(badDates.problems.some(p => p.pointer === '/members/0/until'));
});

test('M1: rejects broken parent, replacedBy, selection and communication references', () => {
  const brokenParent = brandMembersReading([{ id: 'a', label: 'A', parent: 'missing' }]);
  assert.equal(brokenParent.state, 'unreadable');
  assert.ok(brokenParent.problems.some(p => p.pointer === '/members/0/parent'));

  const parentCycle = brandMembersReading([
    { id: 'a', label: 'A', parent: 'b' },
    { id: 'b', label: 'B', parent: 'a' },
  ]);
  assert.equal(parentCycle.state, 'unreadable');
  assert.ok(parentCycle.problems.some(p => p.pointer === '/members/0/parent'));

  const brokenReplacement = brandMembersReading([{ id: 'a', label: 'A', state: 'retired', replacedBy: 'ghost' }]);
  assert.equal(brokenReplacement.state, 'unreadable');
  assert.ok(brokenReplacement.problems.some(p => p.pointer === '/members/0/replacedBy'));

  const brokenGroup = brandMembersOf(makeTokenDoc([{ id: 'a', label: 'A', selection: { nonexistent: 'flow' } }]));
  assert.equal(brokenGroup.state, 'unreadable');
  assert.ok(brokenGroup.problems.some(p => p.pointer === '/members/0/selection/nonexistent'));

  const brokenOption = brandMembersOf(makeTokenDoc([{ id: 'a', label: 'A', selection: { colourway: 'missing' } }]));
  assert.equal(brokenOption.state, 'unreadable');
  assert.ok(brokenOption.problems.some(p => p.pointer === '/members/0/selection/colourway'));

  const brokenComm = brandMembersOf(makeTokenDoc([{ id: 'a', label: 'A', communications: ['no-such-kind'] }]));
  assert.equal(brokenComm.state, 'unreadable');
  assert.ok(brokenComm.problems.some(p => p.pointer === '/members/0/communications/0'));

  const brief = designBrief(makeTokenDoc([{ id: 'a', label: 'A', parent: 'missing' }]));
  assert.ok(Array.isArray(brief.membersProblems) && brief.membersProblems.length > 0);
});

test('M1: memberEffectiveState compares since/until only against supplied asOf date', () => {
  const timed = { id: 'summer', label: 'Summer', state: 'current' as const, since: '2026-06-01', until: '2026-08-31' };
  assert.equal(memberEffectiveState(timed), 'current');
  assert.equal(memberEffectiveState(timed, '2026-05-15'), 'planned');
  assert.equal(memberEffectiveState(timed, '2026-07-01'), 'current');
  assert.equal(memberEffectiveState(timed, '2026-09-01'), 'retired');
});

test('M1: schemas/tokens.schema.json validates valid members and rejects over-bound members', () => {
  const schema = JSON.parse(readFileSync(new URL('../schemas/tokens.schema.json', import.meta.url), 'utf8'));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  assert.equal(validate(makeTokenDoc(SAMPLE_MEMBERS)), true);
  assert.equal(validate(makeTokenDoc([{ id: 'a', label: 'A', line: 'x'.repeat(201) }])), false);
});

// ── M2: Piece states its member (URL, $member, runtime selection) ────────────

test('M2: url-mode member param stays out of inputs and round-trips', () => {
  const manifest = { id: 'card', inputs: [{ id: 'heading', type: 'text' as const }] };
  const parsed = parseUrlState('member=flow&heading=Hello', manifest);
  assert.equal(parsed.member, 'flow');
  assert.equal('member' in parsed.values, false);
  assert.equal(parsed.values.heading, 'Hello');

  const query = serializeUrlState([{ id: 'heading', type: 'text', value: 'Hello' }], { member: 'flow' });
  assert.equal(new URLSearchParams(query).get('member'), 'flow');
});

test('M2: memberEffectiveSelection applies member colourway and lets explicit choice win', () => {
  const doc = makeTokenDoc(SAMPLE_MEMBERS);
  const auto = memberEffectiveSelection(doc, 'flow');
  assert.deepEqual(auto.selection, { colourway: 'flow' });
  assert.deepEqual(auto.mismatchedGroups, []);

  const overridden = memberEffectiveSelection(doc, 'flow', { colourway: 'harbour', mode: 'dark' });
  assert.deepEqual(overridden.selection, { colourway: 'harbour', mode: 'dark' });
  assert.deepEqual(overridden.mismatchedGroups, [{ group: 'colourway', expected: 'flow', actual: 'harbour' }]);
});

test('M2: createRuntime applies member selection and reports member issues', async () => {
  const doc = makeTokenDoc(SAMPLE_MEMBERS);
  const host = {
    version: '1',
    capabilities: new Set(),
    tokens: {
      get: async () => createTokenSet(doc),
      resolve: async () => undefined,
      colors: async () => [],
      themes: async () => [],
      snapshot: async () => ({ document: doc, system: null, version: null, selection: {} }),
    },
    assets: {
      get: async (id: string) => ({ id, type: 'vector', format: 'svg', url: '' }),
      query: async () => [],
    },
    storage: { get: async () => undefined, set: async () => {}, remove: async () => {}, list: async () => [] },
    profile: { get: async () => ({}), set: async () => {} },
    export: { render: async () => new Uint8Array(), download: async () => {}, copy: async () => {} },
    log: () => {},
  } as unknown as HostV1;
  const manifest = { id: 'sample', name: 'Sample', version: '1.0.0', engineVersion: '^1.0.0', status: 'official', inputs: [{ id: 'title', type: 'text', default: 'Hi' }], render: { width: 100, height: 100, formats: ['svg'] } };
  const tool = await loadTool('sample', async path => path.endsWith('tool.json') ? JSON.stringify(manifest) : '<svg><text>{{title}}</text></svg>');

  const rt = await createRuntime(tool, host, { __member: 'flow' });
  assert.equal(rt.member, 'flow');
  assert.deepEqual(rt.tokenSelection, { colourway: 'flow' });
  assert.deepEqual(rt.memberIssues, []);

  const overridden = await createRuntime(tool, host, { __member: 'flow' }, { tokenSelection: { colourway: 'harbour' } });
  assert.deepEqual(overridden.tokenSelection, { colourway: 'harbour' });

  const retired = await createRuntime(tool, host, {}, { member: 'k-lite' });
  assert.equal(retired.memberIssues.length, 1);
  assert.equal(retired.memberIssues[0]?.code, 'member.retired');
  await Promise.all([rt.destroy(), overridden.destroy(), retired.destroy()]);
});

// ── M3: Marks (?member=auto) and words ({member.label/line/<field>}) ─────────

test('M3: ?member=auto parses, strips, resolves per ground and falls back cleanly', () => {
  assert.equal(memberAutoId('harbour/brand/mark'), 'harbour/brand/mark?member=auto');
  assert.equal(isMemberAutoId('harbour/brand/mark?member=auto'), true);
  assert.equal(isMemberAutoId('harbour/brand/mark?theme=auto'), false);
  assert.deepEqual(parseMemberAssetId('harbour/brand/mark?member=auto'), { baseId: 'harbour/brand/mark', member: 'auto' });
  assert.equal(stripAssetModifiers('harbour/brand/mark?member=auto'), 'harbour/brand/mark');

  const flowTable = buildSurfaceVariantTable({ tokens: null, memberMarks: SAMPLE_MEMBERS[0]!.marks });
  assert.equal(pickSurfaceVariant('harbour/brand/mark?member=auto', 'light', flowTable), 'harbour/flow/mark');
  assert.equal(pickSurfaceVariant('harbour/brand/mark?member=auto', 'dark', flowTable), 'harbour/flow/mark-reverse');
  assert.equal(pickSurfaceVariant('harbour/brand/mark?member=auto', 'photo', flowTable), 'harbour/flow/mark-reverse');

  const beaconTable = buildSurfaceVariantTable({ tokens: null, memberMarks: SAMPLE_MEMBERS[1]!.marks });
  assert.equal(pickSurfaceVariant('harbour/brand/mark?member=auto', 'photo', beaconTable), 'harbour/beacon/mark-photo');

  const plainTable = buildSurfaceVariantTable({ tokens: null, memberMarks: null });
  assert.equal(pickSurfaceVariant('harbour/brand/mark?member=auto', 'light', plainTable), 'harbour/brand/mark');
  assert.equal(pickSurfaceVariant('harbour/brand/mark?member=auto', 'dark', plainTable), 'harbour/brand/mark');

  const planned = planSurfaceVariants(
    [
      { id: 'bg', kind: 'frame', x: 0, y: 0, w: 800, h: 600, bg: '#111827' },
      { id: 'logo', kind: 'image', frame: 'bg', x: 40, y: 40, w: 120, h: 40, image: 'harbour/brand/mark?member=auto' },
    ],
    {},
    flowTable,
    v => (typeof v === 'string' ? v : null),
  );
  assert.equal(planned.length, 1);
  assert.equal(planned[0]?.surface, 'dark');
  assert.equal(planned[0]?.id, 'harbour/flow/mark-reverse');
});

test('M3: expandDesignAuthoringDocument lowers $member and resolves member placeholders', () => {
  const doc = makeTokenDoc(SAMPLE_MEMBERS);
  const brief = { ...designBrief(doc), tokens: doc };
  const authored = {
    $member: 'flow',
    boxes: [
      { id: 'frame1', $artboard: true, x: 0, y: 0, w: 1080, h: 1080, bg: '#ffffff' },
      { id: 'title', $in: 'frame1', x: 40, y: 40, w: 600, h: 80, text: '{member.label}: {member.kicker}' },
      { id: 'sub', $in: 'frame1', x: 40, y: 140, w: 600, h: 60, text: '{member.line} ({member.url})' },
      { id: 'plain', $in: 'frame1', x: 40, y: 220, w: 600, h: 60, text: 'Static copy' },
    ],
  };
  const lowered = expandDesignAuthoringDocument(authored, { brief });
  assert.equal(lowered.values.__member, 'flow');
  assert.equal(lowered.rows.find(r => r.id === 'title')?.text, 'Flow: Flow');
  assert.equal(lowered.rows.find(r => r.id === 'sub')?.text, 'Put clean tools to work in your team (example.com/flow)');
  assert.equal(lowered.rows.find(r => r.id === 'plain')?.text, 'Static copy');
  assert.equal(resolveMemberPlaceholders('Keep {member.missing}', SAMPLE_MEMBERS[0] as never), 'Keep {member.missing}');
});

// ── M4: Checks (wrong colourway, wrong mark, retired, wrong communication) ───

test('M4: checkMemberRules and checkDesignHouseRules report all three findings and their absence', () => {
  const doc = makeTokenDoc(SAMPLE_MEMBERS);
  const boxesWithOwnMark = [
    { id: 'logo', kind: 'image', x: 20, y: 20, w: 120, h: 40, image: 'harbour/flow/mark' },
  ];
  const boxesWithOtherMark = [
    { id: 'logo', kind: 'image', x: 20, y: 20, w: 120, h: 40, image: 'harbour/beacon/mark' },
  ];

  // Clean piece: right colourway, own mark, current member, allowed communication.
  const clean = checkMemberRules(boxesWithOwnMark, doc, {
    member: 'flow',
    communication: 'programme-notice',
    selection: { colourway: 'flow' },
  });
  assert.deepEqual(clean, []);

  // Wrong colourway (Flow piece in Harbour colourway).
  const wrongColourway = checkMemberRules(boxesWithOwnMark, doc, {
    member: 'flow',
    selection: { colourway: 'harbour' },
  });
  assert.equal(wrongColourway.length, 1);
  assert.equal(wrongColourway[0]?.kind, 'member-colourway');
  assert.equal(wrongColourway[0]?.requirement, 'advisory');

  // Another member's mark (Beacon mark on Flow piece).
  const wrongMark = checkMemberRules(boxesWithOtherMark, doc, {
    member: 'flow',
    selection: { colourway: 'flow' },
  });
  assert.equal(wrongMark.length, 1);
  assert.equal(wrongMark[0]?.kind, 'member-mark');
  assert.equal(wrongMark[0]?.layerId, 'logo');

  // Retired member.
  const retired = checkMemberRules(boxesWithOwnMark, doc, { member: 'k-lite' });
  assert.ok(retired.some(f => f.kind === 'member-retired' && f.expected === 'flow'));

  // Disallowed communication kind.
  const wrongComm = checkMemberRules(boxesWithOwnMark, doc, {
    member: 'flow',
    communication: 'annual-report',
    selection: { colourway: 'flow' },
  });
  assert.equal(wrongComm.length, 1);
  assert.equal(wrongComm[0]?.kind, 'member-communication');

  // Wired through checkDesignHouseRules and creationFeedback (Before you export).
  const house = checkDesignHouseRules(boxesWithOtherMark, [], doc, {
    member: 'flow',
    communication: 'annual-report',
    selection: { colourway: 'harbour' },
  });
  assert.equal(house.checked, 1);
  assert.equal(house.findings.length, 3);

  const feedback = creationFeedback(boxesWithOtherMark, [], doc, {
    member: 'flow',
    communication: 'annual-report',
    selection: { colourway: 'harbour' },
  });
  assert.equal(feedback.houseRules.state, 'checked');
  assert.equal(feedback.houseRules.findings.length, 3);
});

test('M4: checkBrandDesign recognises member marks and ?member=auto without asset warnings', () => {
  const doc = makeTokenDoc(SAMPLE_MEMBERS);
  const result = checkBrandDesign(
    [
      { id: 'm1', kind: 'image', image: 'harbour/flow/mark' },
      { id: 'm2', kind: 'image', image: 'harbour/brand/mark?member=auto' },
    ],
    doc,
  );
  assert.deepEqual(result.findings, []);
  assert.equal(result.checked.assets, 2);
});
