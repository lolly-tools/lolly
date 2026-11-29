// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readToolDefaults } from '../../../../../engine/src/tool-defaults.ts';
import { TOKEN_EXT } from '../../../../../engine/src/token-ext.ts';
import { readToolStart, toolStartEditable, withToolStart, TOOL_START_GROUNDS } from './tool-start.ts';

type Rec = Record<string, unknown>;
const vendor = (doc: Rec): Rec => ((doc.$extensions as Rec)[TOKEN_EXT] as Rec);
const withBlock = (toolDefaults: unknown): Rec => ({ color: {}, $extensions: { [TOKEN_EXT]: { brandSystem: { kept: true }, toolDefaults } } });
const tool = { id: 'brief', inputs: [{ id: 'ground', type: 'select' as const, label: 'Colour treatment', default: 'tint', options: TOOL_START_GROUNDS.map(value => ({ value, label: value })) }] };

test('a design system that states nothing reads as each tool on its own, and a statement is what the engine applies', () => {
  const blank: Rec = { color: {} };
  assert.equal(readToolStart(blank), null);
  assert.equal(toolStartEditable(blank), true);
  for (const ground of TOOL_START_GROUNDS) {
    const stated = withToolStart(blank, ground);
    assert.equal(readToolStart(stated), ground);
    assert.deepEqual(vendor(stated).toolDefaults, { schemaVersion: 1, all: { ground } });
    const reading = readToolDefaults(stated, tool);
    assert.deepEqual(reading.issues, []);
    assert.deepEqual(reading.values, { ground });
  }
  assert.deepEqual(blank, { color: {} }, 'the document given is not changed');
});

test('a statement keeps everything else in the block, and removing the last value removes the block', () => {
  const doc = withBlock({ schemaVersion: 1, all: { ground: 'tint', ornament: 'plain' }, tools: { 'quote-card': { ground: 'lead' } } });
  const stated = withToolStart(doc, 'surface');
  assert.deepEqual(vendor(stated).toolDefaults, { schemaVersion: 1, all: { ground: 'surface', ornament: 'plain' }, tools: { 'quote-card': { ground: 'lead' } } });
  assert.deepEqual(vendor(stated).brandSystem, { kept: true });
  const cleared = withToolStart(stated, null);
  assert.deepEqual(vendor(cleared).toolDefaults, { schemaVersion: 1, all: { ornament: 'plain' }, tools: { 'quote-card': { ground: 'lead' } } });
  assert.equal(readToolStart(cleared), null);
  const only = withToolStart(withToolStart({ color: {} }, 'ink'), null);
  assert.equal(Object.hasOwn(vendor(only), 'toolDefaults'), false, 'a design system that states nothing holds nothing');
  assert.deepEqual(withToolStart({ color: {} }, null), { color: {} }, 'removing from a blank document adds nothing');
});

test('a block this version does not read is left exactly as written', () => {
  for (const block of [{ schemaVersion: 2, all: { ground: 'ink' } }, 'tint', { schemaVersion: 1, all: 'tint' }]) {
    const doc = withBlock(block);
    assert.equal(toolStartEditable(doc), false);
    assert.equal(readToolStart(doc), null);
    assert.deepEqual(withToolStart(doc, 'lead'), doc);
    assert.deepEqual(withToolStart(doc, null), doc);
  }
  const unknown = withBlock({ schemaVersion: 1, all: { ground: 'paper' } });
  assert.equal(toolStartEditable(unknown), true);
  assert.equal(readToolStart(unknown), null, 'a value the control does not offer reads as nothing chosen');
  assert.deepEqual(withToolStart({ color: {} }, 'paper' as never), { color: {} });
});
