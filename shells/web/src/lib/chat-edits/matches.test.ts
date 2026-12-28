// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { chatActionSchema, type ChatPiece } from '../../../../../engine/src/chat-edits.ts';
import { matchSuggestion } from './matches.ts';

const palette = [{ name: 'Ember 4', value: '#ff562a' }, { name: 'Forest', value: '#034234' }];
const tool: ChatPiece = {
  kind: 'tool', palette,
  inputs: [
    { id: 'color', label: 'Module colour', aliases: ['Ink'], type: 'color', value: '#000000' },
    { id: 'accent', label: 'Accent', type: 'color', value: '#000000', brandOnly: true },
    { id: 'heading', label: 'Title', type: 'text', value: 'Before' },
    { id: 'url', label: 'URL', aliases: ['Destination'], type: 'url', value: 'https://example.org' },
    { id: 'size', label: 'Size', type: 'number', value: 2, min: 1, max: 4 },
    { id: 'showLogo', label: 'Show logo', type: 'boolean', value: true },
    { id: 'theme', label: 'Theme', type: 'select', value: 'a', options: [
      { value: 'a', label: 'Default' }, { value: 'b', label: 'High contrast', aliases: ['legacy'] },
    ] },
    { id: 'person', label: 'Name', type: 'text', value: 'Private', personal: true },
    { id: 'managed', label: 'Managed', type: 'text', value: 'Fixed', locked: true },
  ],
};
const set = (input: string, value: unknown) => ({ type: 'set_input', input, value });
const suggest = (...actions: unknown[]) => matchSuggestion(tool, { actions });

test('model labels, option aliases and exact scalar strings become canonical actions', () => {
  const actions = [set('Module_Color', 'red'), set('show-logo', 'FALSE'), set('Size', '1.5'), set('Theme', 'High Contrast')];
  assert.deepEqual(suggest(...actions), [set('color', 'Ember 4'), set('showLogo', false), set('size', 1.5), set('theme', 'b')]);
  assert.equal(actions[0]!.value, 'red');
  assert.deepEqual(suggest(set('theme', 'legacy')), [set('theme', 'b')]);
  assert.deepEqual(suggest(set('Title', ' red '), set('Destination', 'https://example.org/MixedCase')),
    [set('heading', ' red '), set('url', 'https://example.org/MixedCase')]);
});

test('exact hex stays literal, restricted hex needs the same palette value, distant colours stay unresolved', () => {
  assert.deepEqual(suggest(set('ink', '#F00')), [set('color', '#ff0000')]);
  assert.deepEqual(suggest(set('accent', '#FF562A')), [set('accent', 'Ember 4')]);
  assert.deepEqual(suggest(set('ink', 'ember-4')), [set('color', 'Ember 4')]);
  for (const value of ['blue', 'link', 'transparent', 'text', '#ff0000', 'Ember 7']) assert.equal(suggest(set('accent', value)), null);
});

test('ambiguous fields and option labels never choose the first candidate', () => {
  const piece: ChatPiece = { ...tool, inputs: [...tool.inputs,
    { id: 'other', type: 'text', label: 'Title', value: '' },
    { id: 'layout', type: 'select', label: 'Layout', value: 'a', options: [
      { value: 'a', label: 'Wide' }, { value: 'b', label: 'Wide' },
    ] },
  ] };
  for (const action of [set('Title', 'Later'), set('layout', 'Wide')]) assert.equal(matchSuggestion(piece, { actions: [action] }), null);
  assert.deepEqual(matchSuggestion(piece, { actions: [set('heading', 'Later')] }), [set('heading', 'Later')]);
});

test('one invalid change, duplicate target or extra key blocks the entire suggestion', () => {
  const valid = set('ink', 'red');
  for (const action of [set('color', '#eee'), set('size', '5'), set('size', '02'), set('size', '1px'),
    set('showLogo', 'maybe'), set('url', 'relative'), set('Name', 'A'), set('person', 'A'), set('Managed', 'A'),
    set('unlisted', 'A'), { ...set('theme', 'legacy'), path: 'other' }, { type: ['set_input'], input: 'size', value: 1 },
    { type: 'undo' }, { type: 'constructor' }, null]) assert.equal(suggest(valid, action), null, JSON.stringify(action));
  assert.equal(suggest(valid, set('size', 1), set('theme', 'b'), set('heading', 'A'), set('showLogo', false)), null);
  assert.equal(matchSuggestion(tool, { actions: [valid], save: true }), null);
  assert.doesNotMatch(JSON.stringify(chatActionSchema(tool)), /managed|person/);
});

test('Design accepts colour spelling, centre and typed values only on the original layer id', () => {
  const design: ChatPiece = { kind: 'design', palette, selected: [], layers: [
    { id: 't1', name: 'Title', kind: 'text', text: 'Hi', visible: true, size: 30 },
  ] };
  const change = { type: 'set_color', layer: 't1', color: 'red' };
  assert.deepEqual(matchSuggestion(design, { actions: [change, { type: 'set_align', layer: 't1', align: 'centre' },
    { type: 'set_size', layer: 't1', size: '42' }, { type: 'set_visible', layer: 't1', visible: 'false' }] }), [
    { type: 'set_colour', layer: 't1', colour: 'Ember 4' }, { type: 'set_align', layer: 't1', align: 'center' },
    { type: 'set_size', layer: 't1', size: 42 }, { type: 'set_visible', layer: 't1', visible: false },
  ]);
  for (const extra of [{ layer: 'Title' }, { colour: 'red' }, { layer: 'T1' }]) {
    assert.equal(matchSuggestion(design, { actions: [{ ...change, ...extra }] }), null);
  }
});
