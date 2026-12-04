// SPDX-License-Identifier: MPL-2.0
/**
 * Design house rules (plan 291 W3): brand rule records checked layer by layer against a
 * Design document, over the synthetic Tidewater fixture so public CI sees every kind.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { brandSystemOf } from '../engine/src/brand-system.ts';
import {
  DESIGN_HOUSE_RULE_KINDS, checkDesignHouseRules, combinationPolicy, designHouseRules,
} from '../engine/src/design-house-rules.ts';
import { interpreterRule, campaignMarkRule, harbourTokens, notice } from './fixtures/communication-lines.ts';
import { expandDesignAuthoringDocument } from '../engine/src/design-authoring.ts';
import { designBrief } from '../engine/src/design-brief.ts';
import { brandSystemReadingOf } from '../engine/src/brand-system.ts';
import { BRAND_RULE_KINDS } from '../engine/src/brand-rules.ts';
import type { BrandRuleV1 } from '@lolly-tools/core/brand-system-v1';

const doc = JSON.parse(readFileSync(new URL('./fixtures/design-brief/tokens.json', import.meta.url), 'utf8'));
const system = brandSystemOf(doc);
const rules = system?.rules ?? [];

/** One 1920x1080 white artboard, plus the given layers on that artboard. */
const board = (...layers: Record<string, unknown>[]): Record<string, unknown>[] => [
  { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff' },
  ...layers.map((l) => ({ frame: 'a1', kind: 'text', x: 100, y: 100, w: 600, h: 80, fontSize: 28, weight: '400', align: 'left', fg: '#13294b', ...l })),
];
const run = (boxes: unknown[]) => checkDesignHouseRules(boxes, rules, doc);
const ids = (boxes: unknown[]) => run(boxes).findings.map((f) => `${f.ruleId}:${f.layerId}`).sort();

test('the fixture brand system is valid and carries every house-rule kind', () => {
  assert.ok(system, 'readBrandSystem accepts the fixture');
  for (const kind of DESIGN_HOUSE_RULE_KINDS) assert.ok([...rules, interpreterRule, campaignMarkRule, { kind: 'companion' }, { kind: 'element-limit' }].some((r) => r.kind === kind), kind);
  // The layer kinds stay out of the console-shared example registry.
  for (const kind of DESIGN_HOUSE_RULE_KINDS) assert.ok(!(BRAND_RULE_KINDS as readonly string[]).includes(kind), kind);
  assert.deepEqual(designHouseRules(rules).map((r) => r.id).includes('clear-space'), false);
});

test('a clean composition has no findings, and an unknown kind is reported, never passed', () => {
  const result = run(board(
    { id: 'title', role: 'title', text: 'A calm headline', fontSize: 72, weight: '600' },
    { id: 'body', text: 'Body copy in navy on white.' },
  ));
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.unknown, ['clear-space']);
  // Eight rules apply to Design; the brand-poster one is outside this tool and not counted.
  assert.equal(result.checked, 8);
});

test('headline weight: a 700 title is reported, and absent weight is the Design default 700', () => {
  const result = run(board(
    { id: 'bold', role: 'title', text: 'Bold headline', fontSize: 72, weight: '700' },
    { id: 'unset', role: 'title', text: 'Unset headline', fontSize: 72, weight: undefined },
  ));
  const weights = result.findings.filter((f) => f.ruleId === 'headline-weight');
  assert.deepEqual(weights.map((f) => [f.layerId, f.value, f.expected]), [['bold', '700', '600'], ['unset', '700', '600']]);
  assert.match(weights[1]!.message, /Design default/);
  assert.equal(weights[0]!.requirement, 'required');
  assert.equal(weights[0]!.artboardId, 'a1');
});

test('a role-less text is a headline only when it is the one largest text and large for the artboard', () => {
  assert.deepEqual(ids(board({ id: 'big', text: 'Big words', fontSize: 80, weight: '700' }, { id: 'small', text: 'small' })),
    ['headline-weight:big']);
  // Three equal display lines are a list, not a headline: body rules apply, so 700 is still caught there.
  assert.deepEqual(ids(board(
    { id: 'q1', text: 'One?', fontSize: 60, y: 100 }, { id: 'q2', text: 'Two?', fontSize: 60, y: 200 }, { id: 'q3', text: 'Three?', fontSize: 60, y: 300 },
  )), []);
  // Below the artboard share (5% of 1080 px) nothing is a headline.
  assert.deepEqual(ids(board({ id: 'mid', text: 'Mid words', fontSize: 40, weight: '600' })), ['body-weight:mid']);
});

test('body weight reads bold runs and attribute weights inside the text', () => {
  const result = run(board(
    { id: 'strong', text: 'A **bold** word' },
    { id: 'attr', text: 'A {w500|medium} word' },
    { id: 'number', role: 'number', text: '42', weight: '700' },
  ));
  const found = result.findings.filter((f) => f.ruleId === 'body-weight');
  assert.deepEqual(found.map((f) => [f.layerId, f.field, f.value]), [['strong', 'text', '700'], ['attr', 'text', '500']]);
  assert.match(found[0]!.message, /Bold runs/);
});

test('headline case: capitals throughout are reported, mixed case is not', () => {
  assert.deepEqual(ids(board({ id: 'caps', role: 'title', text: 'LOUD HEADLINE', fontSize: 72, weight: '600' })), ['headline-case:caps']);
  assert.deepEqual(ids(board({ id: 'mixed', role: 'title', text: 'AI and the API', fontSize: 72, weight: '600' })), []);
});

test('headline case: an acronym or a brand name in capitals is not a headline set in capitals', () => {
  for (const text of ['Q&A', 'SUSE', 'SLES 16', 'AI', 'R&D: Q3']) {
    assert.deepEqual(ids(board({ id: 'acronym', role: 'title', text, fontSize: 72, weight: '600' })), [], text);
  }
  assert.deepEqual(ids(board({ id: 'shout', role: 'title', text: 'WELCOME TO SUSE', fontSize: 72, weight: '600' })), ['headline-case:shout']);
  // A brand can list words that never count, so its own name does not tip a short headline over.
  const withExempt = rules.map((r) => r.id === 'headline-case' ? { ...r, parameters: { ...r.parameters, exemptWords: ['TIDEWATER'] } } : r);
  const exempt = checkDesignHouseRules(board({ id: 'named', role: 'title', text: 'TIDEWATER NOW', fontSize: 72, weight: '600' }), withExempt, doc);
  assert.deepEqual(exempt.findings.filter((f) => f.ruleId === 'headline-case'), []);
});

test('text alignment: centred text is reported, with role, furniture, archetype and numeral exemptions', () => {
  const boxes = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff' },
    { id: 'a2', kind: 'frame', x: 2000, y: 0, w: 1920, h: 1080, bg: '#ffffff', archetype: 'stats-3' },
    ...[
      { id: 'centred', align: 'center' },
      { id: 'right', align: 'right' },
      { id: 'default', align: undefined },
      { id: 'number', role: 'number', align: 'center' },
      { id: 'page', furniture: 'page-number-right', align: 'center', text: 'Page' },
      { id: 'year', align: 'center', text: '1960' },
    ].map((l) => ({ kind: 'text', frame: 'a1', x: 100, y: 100, w: 600, h: 80, fontSize: 28, weight: '400', fg: '#13294b', text: 'Words here', ...l })),
    { id: 'stat-label', kind: 'text', frame: 'a2', x: 2100, y: 100, w: 600, h: 80, fontSize: 28, weight: '400', fg: '#13294b', text: 'Customers', align: 'center' },
  ];
  const found = run(boxes).findings.filter((f) => f.ruleId === 'align-left');
  assert.deepEqual(found.map((f) => [f.layerId, f.value]), [['centred', 'center'], ['right', 'right'], ['default', 'center']]);
  assert.match(found[0]!.message, /centred; use left/);
});

test('colour pairing: a graphics-only colour as text is reported against the surface it sits on', () => {
  const boxes = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff' },
    { id: 'panel', kind: 'box', frame: 'a1', x: 1000, y: 0, w: 920, h: 1080, bg: '#13294b' },
    { id: 'reef-on-white', kind: 'text', frame: 'a1', x: 100, y: 100, w: 600, h: 80, text: 'Reef words', fontSize: 28, weight: '400', align: 'left', fg: '#2fb8ac' },
    { id: 'sand-on-navy', kind: 'text', frame: 'a1', x: 1100, y: 100, w: 600, h: 80, text: 'Sand words', fontSize: 28, weight: '400', align: 'left', fg: '#f3e9d2' },
    { id: 'alias-on-navy', kind: 'text', frame: 'a1', x: 1100, y: 300, w: 600, h: 80, text: 'Ink words', fontSize: 28, weight: '400', align: 'left', fg: '{color.brand.ink}' },
    { id: 'run-on-white', kind: 'text', frame: 'a1', x: 100, y: 300, w: 600, h: 80, text: 'Navy and {#2fb8ac|reef}', fontSize: 28, weight: '400', align: 'left', fg: '#13294b' },
    { id: 'shade', kind: 'text', frame: 'a1', x: 100, y: 500, w: 600, h: 80, text: 'A shade', fontSize: 28, weight: '400', align: 'left', fg: '#777777' },
    { id: 'own-fill', kind: 'text', frame: 'a1', x: 100, y: 700, w: 600, h: 80, text: 'On its own navy fill', fontSize: 28, weight: '400', align: 'left', fg: '#ffffff', bg: '#13294b' },
  ];
  const found = run(boxes).findings.filter((f) => f.ruleId === 'pairings');
  assert.deepEqual(found.map((f) => [f.layerId, f.value]), [['reef-on-white', '#2fb8ac'], ['alias-on-navy', '{color.brand.ink}'], ['run-on-white', '#2fb8ac']]);
  assert.match(found[0]!.message, /Reef text on White is not an approved pairing \(approved for graphics only\)\. Text colours approved on White: Navy, Ink\./);
  assert.doesNotMatch(found[1]!.message, /graphics only/);
});

test('colour pairing makes no claim over a picture, a gradient or a translucent fill', () => {
  const text = { kind: 'text', frame: 'a1', x: 100, y: 100, w: 600, h: 80, text: 'Reef words', fontSize: 28, weight: '400', align: 'left', fg: '#2fb8ac' };
  for (const under of [
    { id: 'photo', kind: 'image', image: 'tidewater/photos/sea', x: 0, y: 0, w: 1920, h: 1080 },
    { id: 'grad', kind: 'box', grad: 'linear', bg: '#ffffff', x: 0, y: 0, w: 1920, h: 1080 },
    { id: 'veil', kind: 'box', bg: '#ffffff', opacity: 0.5, x: 0, y: 0, w: 1920, h: 1080 },
  ]) {
    const boxes = [{ id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff' }, { frame: 'a1', ...under }, { id: 't', ...text }];
    assert.deepEqual(run(boxes).findings.filter((f) => f.ruleId === 'pairings'), [], under.id);
  }
});

test('stroke on rounded: an accent outline or edge strip is reported, a neutral hairline is not', () => {
  const card = { kind: 'box', frame: 'a1', x: 100, y: 100, w: 400, h: 300, shape: 'rounded', radius: 16, bg: '#ffffff' };
  const boxes = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#f3e9d2' },
    { id: 'accent', ...card, stroke: '#2fb8ac', strokeW: 2 },
    { id: 'hairline', ...card, x: 600, stroke: '{color.ramp.grey.7}', strokeW: 1 },
    { id: 'zero', ...card, x: 1100, stroke: '#2fb8ac', strokeW: 0 },
    { id: 'square', ...card, y: 500, radius: 0, stroke: '#2fb8ac', strokeW: 2 },
    { id: 'pill', ...card, x: 600, y: 500, shape: 'pill', stroke: '#2fb8ac', strokeW: 2 },
    { id: 'host', ...card, x: 1100, y: 500 },
    { id: 'strip', kind: 'box', frame: 'a1', x: 1100, y: 500, w: 400, h: 8, bg: '#2fb8ac' },
    { id: 'grey-strip', kind: 'box', frame: 'a1', x: 1100, y: 792, w: 400, h: 8, bg: '#d9d9d9' },
  ];
  assert.deepEqual(run(boxes).findings.filter((f) => f.ruleId === 'rounded-edges').map((f) => [f.layerId, f.field]),
    [['accent', 'stroke'], ['pill', 'stroke'], ['strip', 'bg']]);
});

test('dash reserved: a dashed border is reported, a solid or path dash is not', () => {
  const boxes = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff' },
    { id: 'dashed', kind: 'box', frame: 'a1', x: 0, y: 0, w: 100, h: 100, stroke: '#13294b', strokeW: 2, strokeDash: 'dashed' },
    { id: 'array', kind: 'box', frame: 'a1', x: 0, y: 0, w: 100, h: 100, stroke: '#13294b', strokeW: 2, strokeDashArray: '4 4' },
    { id: 'solid', kind: 'box', frame: 'a1', x: 0, y: 0, w: 100, h: 100, stroke: '#13294b', strokeW: 2 },
    { id: 'line', kind: 'path', frame: 'a1', x: 0, y: 0, w: 100, h: 1, stroke: '#13294b', strokeW: 2, strokeDash: 'dashed' },
  ];
  const found = run(boxes).findings.filter((f) => f.ruleId === 'dashes');
  assert.deepEqual(found.map((f) => f.layerId), ['dashed', 'array']);
  assert.match(found[0]!.message, /reserved for drop target/);
});

test('logo surface: the mark is judged by what paints under it, modifiers stripped, tokens resolved', () => {
  const logo = { kind: 'image', frame: 'a1', x: 100, y: 100, w: 200, h: 60, fit: 'contain' };
  const boxes = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#13294b' },
    { id: 'wrong-on-dark', ...logo, image: 'tidewater/logo/positive' },
    { id: 'token-on-dark', ...logo, image: '{asset.logo.reverse}' },
    { id: 'photo', kind: 'image', frame: 'a1', image: 'tidewater/photos/sea', x: 1000, y: 0, w: 920, h: 1080 },
    { id: 'wrong-on-photo', ...logo, x: 1100, image: 'tidewater/logo/positive?theme=x' },
    { id: 'not-a-logo', ...logo, image: 'tidewater/icons/anchor' },
  ];
  const found = run(boxes).findings.filter((f) => f.ruleId === 'logo-surface');
  assert.deepEqual(found.map((f) => [f.layerId, f.value, f.expected]), [
    ['wrong-on-dark', 'tidewater/logo/positive', 'tidewater/logo/reverse'],
    ['wrong-on-photo', 'tidewater/logo/positive', 'tidewater/logo/reverse'],
  ]);
  assert.match(found[1]!.message, /photograph/);
});

test('logo surface falls back to the catalog logos when the rule lists none', () => {
  const rule = { ...rules.find((r) => r.id === 'logo-surface')!, parameters: {} };
  const boxes = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff' },
    { id: 'l', kind: 'image', frame: 'a1', x: 0, y: 0, w: 200, h: 60, image: 'pack/logo/reverse' },
  ];
  const none = checkDesignHouseRules(boxes, [rule], doc);
  assert.deepEqual(none.unknown, ['logo-surface']);
  const result = checkDesignHouseRules(boxes, [rule], doc, { catalog: { logos: { onLight: 'pack/logo/positive', onDark: 'pack/logo/reverse' } } });
  assert.deepEqual(result.findings.map((f) => [f.layerId, f.expected]), [['l', 'pack/logo/positive']]);
});

test('logo surface names logos by their catalog names in the message and keeps the ids for agents', () => {
  const rule = { ...rules.find((r) => r.id === 'logo-surface')!, parameters: { light: ['pack/logo/positive'], dark: ['pack/logo/reverse', 'pack/logo/mono-reverse', 'pack/logo/plain'] } };
  const boxes = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#13294b' },
    { id: 'l', kind: 'image', frame: 'a1', x: 0, y: 0, w: 200, h: 60, image: 'pack/logo/positive' },
  ];
  const catalog = {
    assets: [
      { id: 'pack/logo/positive', name: 'Pack Wordmark - Positive' },
      { id: 'pack/logo/reverse', name: 'Pack Wordmark - Reverse' },
      { id: 'pack/logo/mono-reverse', name: '  Pack Mark - Mono reverse  ' },
      { id: 'pack/logo/plain' },
      { id: 'pack/icons/anchor', name: 'Anchor' },
    ],
  };
  const [named] = checkDesignHouseRules(boxes, [rule], doc, { catalog }).findings;
  assert.equal(named!.message,
    `${rule.label}. The logo “Pack Wordmark - Positive” sits on a dark surface; use “Pack Wordmark - Reverse”, “Pack Mark - Mono reverse” or pack/logo/plain.`,
    'names where the catalog gives them, the id where it does not, and no comma before "or"');
  assert.equal(named!.value, 'pack/logo/positive', 'value stays the id');
  assert.equal(named!.expected, 'pack/logo/reverse, pack/logo/mono-reverse, pack/logo/plain', 'expected stays the ids');

  // No catalog, or a catalog with no names: the ids, as before.
  const [bare] = checkDesignHouseRules(boxes, [rule], doc).findings;
  assert.equal(bare!.message, `${rule.label}. The logo pack/logo/positive sits on a dark surface; use pack/logo/reverse, pack/logo/mono-reverse or pack/logo/plain.`);
  assert.deepEqual([bare!.value, bare!.expected], [named!.value, named!.expected]);
  const [unnamed] = checkDesignHouseRules(boxes, [rule], doc, { catalog: { assets: [{ id: 'pack/logo/positive', name: '' }, null, 'x'] } }).findings;
  assert.equal(unnamed!.message, bare!.message);

  // One choice reads as one name.
  const single = { ...rule, parameters: { light: ['pack/logo/positive'], dark: ['pack/logo/reverse'] } };
  assert.match(checkDesignHouseRules(boxes, [single], doc, { catalog }).findings[0]!.message, /; use “Pack Wordmark - Reverse”\.$/);
});

test('hidden layers, unreadable input and rules with unreadable parameters never throw', () => {
  assert.deepEqual(run(board({ id: 'hidden', role: 'title', text: 'Hidden', fontSize: 72, weight: '900', hidden: true })).findings, []);
  for (const input of [null, undefined, 'boxes', 42, [null, 'x', 3]]) assert.deepEqual(run(input as unknown as unknown[]).findings, []);
  const broken = rules.map((r) => ({ ...r, parameters: { weights: 'heavy', align: 'diagonal', forbid: 'lower', source: 'elsewhere' } }));
  const result = checkDesignHouseRules(board({ id: 't', text: 'Words' }), broken, doc);
  assert.ok(result.unknown.includes('headline-weight') && result.unknown.includes('align-left') && result.unknown.includes('pairings'));
  assert.deepEqual(checkDesignHouseRules(board({ id: 't', text: 'Words' }), rules, null).unknown.includes('pairings'), true);
});

test('a layer on a hidden artboard or inside a hidden group is not drawn, so it is not checked', () => {
  const heavy = { role: 'title', text: 'Heavy headline', fontSize: 72, weight: '900' };
  const boxes = [
    ...board({ id: 'shown', ...heavy }),
    { id: 'a2', kind: 'frame', x: 2000, y: 0, w: 1920, h: 1080, bg: '#ffffff', hidden: true },
    { id: 'on-hidden-board', kind: 'text', frame: 'a2', x: 2100, y: 100, w: 600, h: 80, align: 'left', fg: '#13294b', ...heavy },
    { id: 'g1', kind: 'group', frame: 'a1', hidden: true },
    { id: 'g2', kind: 'group', frame: 'a1', group: 'g1' },
    { id: 'in-hidden-group', kind: 'text', frame: 'a1', group: 'g1', x: 100, y: 300, w: 600, h: 80, align: 'left', fg: '#13294b', ...heavy },
    { id: 'in-nested-group', kind: 'text', frame: 'a1', group: 'g2', x: 100, y: 500, w: 600, h: 80, align: 'left', fg: '#13294b', ...heavy },
  ];
  assert.deepEqual(run(boxes).findings.filter((f) => f.ruleId === 'headline-weight').map((f) => f.layerId), ['shown']);
  // A hidden panel is not the surface under a text either: the text reads against the artboard.
  const surface = [
    { id: 'a1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff' },
    { id: 'g', kind: 'group', frame: 'a1', hidden: true },
    { id: 'panel', kind: 'box', frame: 'a1', group: 'g', x: 0, y: 0, w: 1920, h: 1080, bg: '#13294b' },
    { id: 'sand', kind: 'text', frame: 'a1', x: 100, y: 100, w: 600, h: 80, text: 'Sand words', fontSize: 28, weight: '400', align: 'left', fg: '#f3e9d2' },
  ];
  assert.deepEqual(run(surface).findings.filter((f) => f.ruleId === 'pairings').map((f) => f.layerId), ['sand']);
});

test('the combination policy names colours relative to the background token group', () => {
  const policy = combinationPolicy(doc);
  assert.deepEqual(policy.byBackground.get('#ffffff'), { name: 'white', text: ['navy', 'ink'], graphic: ['navy', 'ink', 'reef'] });
  assert.deepEqual(policy.names.get('#2fb8ac'), ['reef']);
  // The ramp shade is outside the named group, so it carries no name.
  assert.equal(policy.names.get('#d9d9d9'), undefined);
});

const lineRows = () => expandDesignAuthoringDocument(notice(), { brief: designBrief(harbourTokens) }).rows;
const communicationRules = [interpreterRule, campaignMarkRule];
const noticeCheck = (rows: unknown, communication: string | null = 'service-notice') =>
  checkDesignHouseRules(rows, communicationRules, harbourTokens, { communication });

test('communication rules apply only to a stated kind and a line is checked per artboard', () => {
  assert.equal(brandSystemReadingOf(harbourTokens).state, 'readable');
  assert.deepEqual(noticeCheck([], null), { findings: [], checked: 0, unknown: [] });
  assert.deepEqual(noticeCheck([], 'community-campaign').findings, []);
  assert.deepEqual(noticeCheck(lineRows()).findings, []);
  const missing = noticeCheck(lineRows().filter(row => row.id !== 'interpreter'));
  assert.equal(missing.findings[0]?.message, 'This notice needs the interpreter line.');
  const rows = lineRows();
  rows.push({ id: 'second', kind: 'frame', x: 700, y: 0, w: 600, h: 300 });
  assert.deepEqual(noticeCheck(rows).findings.map(f => f.artboardId), ['second']);
  rows.at(-1)!.hidden = true;
  assert.deepEqual(noticeCheck(rows).findings, []);
});

test('required lines compare drawn normalised text and declared slot values', () => {
  const rows = lineRows();
  rows[2]!.text = 'Need an **interpreter**?\n  Call 555   0142.';
  assert.deepEqual(noticeCheck(rows).findings, []);
  rows[2]!.plainText = true;
  assert.equal(noticeCheck(rows).findings.length, 1);
  rows[2]!.plainText = false;
  rows[2]!.text = 'Need an interpreter? Call 555 0199.';
  assert.equal(noticeCheck(rows).findings.length, 1);
  rows[2]!.lineFields = undefined;
  assert.deepEqual(noticeCheck(rows).unknown, ['interpreter-line']);
  const accents = { ...interpreterRule, parameters: { ...interpreterRule.parameters, text: 'Caf\u00e9 service.' } };
  rows[2]!.text = 'Cafe\u0301 service.';
  assert.deepEqual(checkDesignHouseRules(rows, [accents], harbourTokens, { communication: 'service-notice' }).findings, []);
});

test('a hidden, transparent, undersized or out-of-frame required line cannot satisfy the notice', () => {
  for (const patch of [{ hidden: true }, { opacity: 0 }, { fontSize: 13 }, { x: 590 }, { text: '' }, { line: '' }]) {
    const rows = lineRows();
    Object.assign(rows[2]!, patch);
    assert.equal(noticeCheck(rows).findings.length, 1, JSON.stringify(patch));
  }
  const rows = lineRows();
  rows.push({ id: 'group', kind: 'group', frame: 'notice', hidden: true });
  rows[2]!.group = 'group';
  assert.equal(noticeCheck(rows).findings.length, 1);
});

test('physical sizes use points while screen sizes use pixels', () => {
  const rows = lineRows();
  rows[2]!.fontSize = 10;
  assert.equal(noticeCheck(rows).findings.length, 1);
  for (const documentUnit of ['mm', 'cm', 'in', 'pt']) {
    assert.deepEqual(checkDesignHouseRules(rows, [interpreterRule], harbourTokens, { communication: 'service-notice', documentUnit }).findings, []);
  }
  rows[2]!.fontSize = 9;
  assert.equal(checkDesignHouseRules(rows, [interpreterRule], harbourTokens, { communication: 'service-notice', documentUnit: 'pt' }).findings.length, 1);
});

test('only visible artboards require lines, and unmeasured text remains unchecked', () => {
  const rows = lineRows();
  rows[0]!.hidden = true;
  assert.deepEqual(noticeCheck(rows).findings, []);
  rows[0]!.hidden = false;
  const result = checkDesignHouseRules(rows, [interpreterRule], harbourTokens, { communication: 'service-notice', textMeasurements: new Map() });
  assert.deepEqual(result.unknown, ['interpreter-line']);
});

test('mark-use reads asset references, modifiers and aliases, with no-kind and hidden exemptions', () => {
  for (const image of ['harbour/logo/community-campaign?theme=light', { id: 'harbour/logo/community-campaign-wide' }]) {
    const rows = [...lineRows(), { id: 'campaign', kind: 'image', frame: 'notice', x: 60, y: 10, w: 50, h: 50, image }];
    assert.equal(noticeCheck(rows).findings[0]?.kind, 'mark-use');
    assert.deepEqual(noticeCheck(rows, 'community-campaign').findings, []);
    assert.deepEqual(noticeCheck(rows, null).findings, []);
    Object.assign(rows.at(-1)!, { hidden: true });
    assert.deepEqual(noticeCheck(rows).findings, []);
  }
  const tokens = { ...harbourTokens, asset: { campaign: { $type: 'asset', $value: 'harbour/logo/community-campaign' } } };
  const result = checkDesignHouseRules([{ id: 'mark', kind: 'image', image: '{asset.campaign}' }], [campaignMarkRule], tokens, { communication: 'service-notice' });
  assert.equal(result.findings.length, 1);
});

test('communication parameters and per-kind line limits are bounded, with future rule kinds retained', () => {
  for (const parameters of [
    { ...interpreterRule.parameters, text: 'x'.repeat(501) },
    { ...interpreterRule.parameters, communications: Array.from({ length: 65 }, (_, i) => `kind-${i}`) },
    { ...interpreterRule.parameters, minSize: { px: 0, pt: 7 } },
  ]) {
    const tokens = structuredClone(harbourTokens);
    tokens.$extensions['com.suse.lolly'].brandSystem.rules = [{ ...interpreterRule, parameters }];
    assert.equal(brandSystemReadingOf(tokens).state, 'unreadable');
    assert.deepEqual(checkDesignHouseRules([], [{ ...interpreterRule, parameters }], tokens, { communication: 'service-notice' }).unknown, ['interpreter-line']);
  }
  const tokens = structuredClone(harbourTokens);
  tokens.$extensions['com.suse.lolly'].brandSystem.rules = Array.from({ length: 17 }, (_, i) => ({ ...interpreterRule, id: `line-${i}`, parameters: { ...interpreterRule.parameters, line: `line-${i}` } }));
  assert.equal(brandSystemReadingOf(tokens).state, 'unreadable');
  tokens.$extensions['com.suse.lolly'].brandSystem.rules.pop();
  assert.equal(brandSystemReadingOf(tokens).state, 'readable');
  assert.deepEqual(checkDesignHouseRules([], [{ ...interpreterRule, kind: 'future-rule' }], tokens).unknown, ['interpreter-line']);
});

test('lolly check keeps authored and saved kinds and reports a missing draft line as an error', async () => {
  const { checkFile } = await import('../packages/node-shell/src/check.ts');
  for (const wrapped of [notice(false), { values: notice(false) }, { values: { ...notice(false), $communication: undefined, __communication: 'service-notice' } }]) {
    const result = await checkFile(new TextEncoder().encode(JSON.stringify(wrapped)), 'notice.json', { designSystem: { doc: harbourTokens, origin: 'file' }, browser: 'off', textMeasure: false });
    assert.equal(result.exitCode, 4);
    assert.equal(result.findings.find(f => f.code === 'brand.rule.required-line')?.severity, 'error');
  }
  const clean = await checkFile(new TextEncoder().encode(JSON.stringify(notice())), 'notice.json', { designSystem: { doc: harbourTokens, origin: 'file' }, browser: 'off' });
  assert.equal(clean.exitCode, 0, JSON.stringify(clean.findings));
});

test('lolly check measures the existing dynamic layout before checking a required line', async () => {
  const { checkFile } = await import('../packages/node-shell/src/check.ts');
  const document = expandDesignAuthoringDocument(notice(), { brief: designBrief(harbourTokens) }).values;
  const rows = document.boxes as Record<string, unknown>[];
  rows.splice(1, 1);
  Object.assign(rows[0]!, { layout: 'flex', layoutDirection: 'column' });
  Object.assign(rows[1]!, { layoutH: 'hug', layoutW: 'fill', h: 1 });
  const report = await checkFile(new TextEncoder().encode(JSON.stringify(document)), 'notice.json', { designSystem: { doc: harbourTokens, origin: 'file' }, browser: 'off', textMeasure: false });
  assert.equal(report.exitCode, 0, JSON.stringify(report));
  assert.ok(!report.findings.some(finding => finding.code === 'brand.rule.unknown' || finding.code === 'brand.rule.required-line'));
});

for (const [name, width, height, size, unit] of [
  ['screen landscape', 600, 300, 14, 'px'], ['screen portrait', 300, 600, 14, 'px'],
  ['physical landscape', 600, 300, 10, 'pt'], ['physical portrait', 300, 600, 10, 'pt'],
] as const) test(`measure required line: ${name}`, async () => {
  const { measureDesignRowsReport } = await import('../packages/node-shell/src/text-measure.ts');
  const rows = expandDesignAuthoringDocument(notice(true, width, height), { brief: designBrief(harbourTokens) }).rows;
  rows[2]!.fontSize = size;
  rows[2]!.w = 140;
  const measured = await measureDesignRowsReport(rows);
  const line = measured.measured.find(row => row.layerId === 'interpreter')!.measure;
  assert.ok(line.lineCount > 1);
  const facts = new Map([['interpreter', { size: line.size, clipped: line.overflow?.clipped === true }]]);
  assert.deepEqual(checkDesignHouseRules(rows, [interpreterRule], harbourTokens, { communication: 'service-notice', documentUnit: unit, textMeasurements: facts }).findings, []);
  rows[2]!.h = 5;
  const clipped = (await measureDesignRowsReport(rows)).measured.find(row => row.layerId === 'interpreter')!.measure;
  assert.equal(clipped.overflow?.clipped, true);
  facts.set('interpreter', { size: clipped.size, clipped: true });
  assert.equal(checkDesignHouseRules(rows, [interpreterRule], harbourTokens, { communication: 'service-notice', documentUnit: unit, textMeasurements: facts }).findings[0]?.artboardId, 'notice');
});

test('companion rules require needed fields and lines when the trigger field is filled, and stay unknown without named fields', () => {
  const companionRule: BrandRuleV1 = {
    id: 'offer-dates',
    label: 'A priced offer needs valid dates and conditions',
    kind: 'companion',
    roleIds: [],
    parameters: { communications: ['offer'], if: 'price', needs: ['validFrom', 'validTo'], lines: ['conditions'] },
    requirement: 'required',
    origin: { kind: 'source', reference: 'Harbour Shire Water guide', locator: 'page 12' },
    review: { state: 'approved', authority: 'Brand team' },
  };
  const frame = { id: 'offer-card', kind: 'frame', x: 0, y: 0, w: 600, h: 400 };
  const conditions = { id: 'cond', kind: 'text', frame: 'offer-card', line: 'conditions', x: 20, y: 340, w: 560, h: 30, text: 'Conditions apply.' };

  // Without named fields, the rule cannot be checked and stays unknown.
  const noFields = checkDesignHouseRules([frame, conditions], [companionRule], harbourTokens, { communication: 'offer' });
  assert.deepEqual(noFields.unknown, ['offer-dates']);
  assert.deepEqual(noFields.findings, []);

  // When the trigger field is empty, no companion is required.
  const noPrice = checkDesignHouseRules([frame], [companionRule], harbourTokens, { communication: 'offer', fields: { price: '', validFrom: '', validTo: '' } });
  assert.equal(noPrice.checked, 1);
  assert.deepEqual(noPrice.findings, []);

  // A price with missing dates and missing conditions line reports each missing item.
  const missing = checkDesignHouseRules([frame], [companionRule], harbourTokens, { communication: 'offer', fields: { price: '$19', validFrom: '2026-12-01', validTo: '' } });
  assert.equal(missing.checked, 1);
  assert.deepEqual(missing.findings.map(f => f.field), ['validTo', 'line']);
  assert.match(missing.findings[0]!.message, /validTo/);
  assert.match(missing.findings[1]!.message, /conditions/);

  // Filled dates and visible conditions line pass.
  const complete = checkDesignHouseRules([frame, conditions], [companionRule], harbourTokens, { communication: 'offer', fields: { price: '$19', validFrom: '2026-12-01', validTo: '2026-12-31' } });
  assert.equal(complete.checked, 1);
  assert.deepEqual(complete.findings, []);

  // Unrelated communication kind is skipped.
  const otherKind = checkDesignHouseRules([frame], [companionRule], harbourTokens, { communication: 'service-notice', fields: { price: '$19' } });
  assert.equal(otherKind.checked, 0);
  assert.deepEqual(otherKind.findings, []);
});

test('element-limit rules detect link-like text, phone-like text and QR embeds on matching kinds', () => {
  const elementRule: BrandRuleV1 = {
    id: 'security-no-contact',
    label: 'Security advice carries no link, phone or QR',
    kind: 'element-limit',
    roleIds: [],
    parameters: { communications: ['security-advice'], never: ['link', 'phone', 'qr'] },
    requirement: 'required',
    origin: { kind: 'source', reference: 'Harbour Shire Water guide', locator: 'page 14' },
    review: { state: 'approved', authority: 'Brand team' },
  };
  const rows = [
    { id: 'card', kind: 'frame', x: 0, y: 0, w: 600, h: 400 },
    { id: 'link-layer', kind: 'text', frame: 'card', x: 20, y: 20, w: 500, h: 30, text: 'Visit https://harbourshire.example/help for details' },
    { id: 'phone-layer', kind: 'text', frame: 'card', x: 20, y: 60, w: 500, h: 30, text: 'Call 1300 555 0199 today' },
    { id: 'date-layer', kind: 'text', frame: 'card', x: 20, y: 100, w: 500, h: 30, text: 'Issued 2026-12-04 for $1,234.56' },
    { id: 'qr-layer', kind: 'image', frame: 'card', x: 20, y: 140, w: 100, h: 100, image: 'harbour/qr-code/verify' },
    { id: 'hidden-link', kind: 'text', frame: 'card', hidden: true, x: 20, y: 260, w: 500, h: 30, text: 'https://hidden.example' },
  ];
  const result = checkDesignHouseRules(rows, [elementRule], harbourTokens, { communication: 'security-advice' });
  assert.equal(result.checked, 1);
  assert.deepEqual(result.findings.map(f => [f.layerId, f.value]), [
    ['link-layer', 'link'],
    ['phone-layer', 'phone'],
    ['qr-layer', 'qr'],
  ]);
  // No findings when communication kind does not match.
  assert.deepEqual(checkDesignHouseRules(rows, [elementRule], harbourTokens, { communication: 'service-notice' }).findings, []);
});

test('lolly check enforces companion rules on authored documents with named fields', async () => {
  const { checkFile } = await import('../packages/node-shell/src/check.ts');
  const tokens = structuredClone(harbourTokens);
  tokens.$extensions['com.suse.lolly'].communications.push({ id: 'offer', label: 'Offer' });
  tokens.$extensions['com.suse.lolly'].brandSystem.rules.push({
    id: 'offer-dates', label: 'A priced offer needs dates', kind: 'companion', roleIds: [],
    parameters: { communications: ['offer'], if: 'price', needs: ['validFrom', 'validTo'] },
    requirement: 'required', origin: { kind: 'source', reference: 'Harbour Shire Water guide', locator: 'page 12' }, review: { state: 'approved', authority: 'Brand team' },
  });
  const doc = {
    $communication: 'offer',
    $fields: {
      price: { label: 'Price', type: 'text' },
      validFrom: { label: 'Valid from', type: 'text' },
      validTo: { label: 'Valid to', type: 'text' },
    },
    boxes: [
      { id: 'card', kind: 'frame', x: 0, y: 0, w: 600, h: 400 },
      { id: 'p', kind: 'text', frame: 'card', x: 20, y: 20, w: 200, h: 40, text: '$19', $field: 'price' },
      { id: 'from', kind: 'text', frame: 'card', x: 20, y: 70, w: 200, h: 40, text: '2026-12-01', $field: 'validFrom' },
      { id: 'to', kind: 'text', frame: 'card', x: 20, y: 120, w: 200, h: 40, text: '', $field: 'validTo' },
    ],
  };
  const missing = await checkFile(new TextEncoder().encode(JSON.stringify(doc)), 'offer.json', { designSystem: { doc: tokens, origin: 'file' }, browser: 'off', textMeasure: false });
  assert.equal(missing.exitCode, 4);
  const finding = missing.findings.find(f => f.code === 'brand.rule.companion');
  assert.ok(finding, JSON.stringify(missing.findings));
  assert.match(finding!.message, /validTo/);
});
