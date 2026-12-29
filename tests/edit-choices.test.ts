// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proposeEditChoices, type EditChoice } from '../engine/src/edit-choices.ts';

import { editableScalar } from '../engine/src/edit-rules.ts';
import type { ToolManifest } from '../engine/src/loader.ts';
import { readToolManifest, toolDirs } from '../packages/node-shell/src/content-roots.ts';

const version = { documentId: 'doc', toolId: 'local-tool', revision: 5 };
const before = 'West;(80,25)\r\nSouth;\r\nValley;760,50\r\nCentral;760,50';
const choices: EditChoice[] = [
  { id: 'valley', input: 'data', before, range: [before.indexOf('760'), before.indexOf('760') + 6], options: { a: '775,25' } },
  { id: 'west', input: 'data', before, range: [5, 12], options: { b: '(95,75)' } },
];
const fields = [{ id: 'data', type: 'longtext', value: before }, { id: 'style', type: 'text', value: 'private' }];
const answer = { west: 'b', valley: 'a' };
const current = { ...version, fields };
const offer = { ...version, choices };

test('two answers produce one review without rewriting neighbouring data or presentation', () => {
  const snapshot = structuredClone(current);
  assert.deepEqual(proposeEditChoices(current, offer, answer), {
    kind: 'review', patch: { data: 'West;(95,75)\r\nSouth;\r\nValley;775,25\r\nCentral;760,50' },
  });
  assert.deepEqual(current, snapshot);
});

test('every answer is required and only exact, own option ids resolve', () => {
  for (const bad of [null, [], {}, { west: 'b' }, { ...answer, unknown: true }, { ...answer, west: 1 },
    { ...answer, west: 'B' }, { ...answer, west: 'constructor' }, { ...answer, west: 'toString' },
    { ...answer, west: '(95,75)' }, Object.create(answer)]) {
    assert.deepEqual(proposeEditChoices(current, offer, bad), { kind: 'invalid' });
  }
});

test('review is bound to the current document, tool, revision, source and field permissions', () => {
  for (const change of [{ revision: 6 }, { documentId: 'elsewhere' }, { toolId: 'other' },
    { fields: [{ ...fields[0]!, value: before + ' ' }] }]) {
    assert.deepEqual(proposeEditChoices({ ...current, ...change }, offer, answer), { kind: 'stale' });
  }
  for (const flags of [{ locked: true }, { visible: false }, { personal: true }, { bindToProfile: 'email' },
    { sharePrivacy: 'private' }, { type: 'blocks' }]) {
    assert.deepEqual(proposeEditChoices({ ...current, fields: [{ ...fields[0]!, ...flags }] }, offer, answer), { kind: 'unavailable' });
  }
});

test('reject overlap, duplicate ids, whole-field collisions and bad ranges in either order', () => {
  for (const change of [{ id: 'west' }, { range: undefined }, { range: [6, 8] }, { range: [5, 5] },
    { range: [-1, 2] }, { range: [3, 2] }, { range: [3.5, 4] }, { range: [2, 999] }] as Partial<EditChoice>[]) {
    const pair = [{ ...choices[0]!, ...change }, choices[1]!];
    for (const items of [pair, pair.slice().reverse()]) {
      assert.deepEqual(proposeEditChoices(current, { ...version, choices: items }, answer), { kind: 'invalid' });
    }
  }
});

test('whole-field choices preserve types and must still be available', () => {
  const choices: EditChoice[] = [
    { id: 'count', input: 'count', before: 2, options: { fewer: 0 } },
    { id: 'flag', input: 'flag', before: true, options: { off: false } },
    { id: 'size', input: 'size', before: 's', options: { large: 'l' } },
  ];
  const fields = [
    { id: 'count', type: 'number', value: 2 }, { id: 'flag', type: 'boolean', value: true },
    { id: 'size', type: 'select', value: 's', options: [{ value: 's' }, { value: 'l' }] },
  ];
  const review = () => proposeEditChoices({ ...version, fields }, { ...version, choices }, { count: 'fewer', flag: 'off', size: 'large' });
  assert.deepEqual(review(), { kind: 'review', patch: { count: 0, flag: false, size: 'l' } });
  fields[2]!.options!.pop();
  assert.deepEqual(review(), { kind: 'invalid' });
});

test('a text replacement cannot split a surrogate pair', () => {
  const choice = { id: 'word', input: 'title', before: '🌏', options: { a: 'Earth' } };
  const doc = { ...version, fields: [{ id: 'title', type: 'text', value: choice.before }] };
  assert.deepEqual(proposeEditChoices(doc, { ...version, choices: [{ ...choice, range: [1, 2] }] }, { word: 'a' }), { kind: 'invalid' });
});

test('catalog scalar ids support scoped choices without per-tool code', t => {
  let count = 0;
  const tools = new Set<string>();
  for (const toolId of toolDirs().keys()) {
    const manifest = readToolManifest(toolId) as ToolManifest;
    for (const input of manifest.inputs) {
      if (!editableScalar(input)) continue;
      const value = input.type === 'select' ? input.options?.[0]?.value
        : input.type === 'boolean' ? false : input.type === 'number' ? 1 : 'sample';
      if (value === undefined) continue;
      const field = { ...input, value };
      const choices = [{ id: 'pick', input: input.id, before: value, options: { a: value } }];
      const result = proposeEditChoices({ ...version, toolId, fields: [field] }, { ...version, toolId, choices }, { pick: 'a' });
      assert.deepEqual(result, { kind: 'review', patch: { [input.id]: value } }, toolId + '/' + input.id);
      count++;
      tools.add(toolId);
    }
  }
  assert.ok(count > 0);
  t.diagnostic(count + ' scalar controls on ' + tools.size + ' tools');
});
