// SPDX-License-Identifier: MPL-2.0
/**
 * A colour field bound to a fill: a box and a path draw their fill from the row's `bg`,
 * so that is the field a fill target has to set and the authored sample has to come from.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { expandDesignAuthoringDocument } from '../engine/src/design-authoring.ts';
import { makeDesignInput, newDesignToolDraft } from '../engine/src/design-tool/draft.ts';
import { evaluateDesignTool, validateDesignTool } from '../packages/core/src/design-tool-v1.ts';

const doc = {
  $fields: { ground: { label: 'Ground', type: 'colour' }, ink: { label: 'Ink', type: 'colour' } },
  boxes: [
    { id: 'card', $artboard: true, x: 0, y: 0, w: 600, h: 300, bg: '#ffffff' },
    { id: 'plate', $in: 'card', kind: 'box', x: 0, y: 0, w: 600, h: 150, bg: '#1479C4', $field: { fill: 'ground' } },
    { id: 'band', $in: 'card', kind: 'box', x: 0, y: 280, w: 600, h: 20, bg: '#1479C4', $field: { fill: 'ground' } },
    { id: 'title', $in: 'card', kind: 'text', x: 24, y: 170, w: 552, h: 80, text: 'North hall', fg: '#11141f', $field: { fg: 'ink' } },
  ],
};
const byId = (rows: Array<Record<string, unknown>>, id: string): Record<string, unknown> => rows.find(row => row.id === id)!;

test('a fill field takes its sample from the authored bg and leaves it alone when no value is given', () => {
  const lowered = expandDesignAuthoringDocument(doc);
  assert.equal(lowered.inputs.find(field => field.input.id === 'ground')!.input.default, '#1479C4');
  const filled = expandDesignAuthoringDocument(doc, { fields: {} });
  assert.equal(byId(filled.rows, 'plate').bg, '#1479C4');
  assert.equal(byId(filled.rows, 'band').bg, '#1479C4');
});

test('a fill field value reaches bg on every layer bound to that field, and a text colour still reaches fg', () => {
  const filled = expandDesignAuthoringDocument(doc, { fields: { ground: '#E8452C', ink: '#ffffff' } });
  assert.equal(byId(filled.rows, 'plate').bg, '#E8452C');
  assert.equal(byId(filled.rows, 'band').bg, '#E8452C');
  assert.equal(byId(filled.rows, 'title').fg, '#ffffff');
  assert.equal(byId(filled.rows, 'card').bg, '#ffffff');
});

test('a fill field on a text or image layer is refused with the layer kinds a fill can drive', () => {
  const wrong = structuredClone(doc);
  (wrong.boxes[3] as Record<string, unknown>).$field = { fill: 'ink' };
  assert.throws(() => expandDesignAuthoringDocument(wrong), /field "ink" cannot set fill on a text layer; fill is for a box or a path/);
});

test('a published tool whose fill is an input draws the chosen colour', () => {
  const draft = newDesignToolDraft([{ id: 'board', label: 'Board', width: 640, height: 480, background: '#ffffff', boxes: [{ id: 'plate', name: 'Plate', kind: 'box', bg: '#1479C4' }] }]);
  const field = makeDesignInput(draft, 'plate', 'fill')!;
  assert.equal(field.input.default, '#1479C4');
  assert.deepEqual(validateDesignTool(draft), []);
  assert.equal(evaluateDesignTool(draft, {}).variant.boxes[0]!.bg, '#1479C4');
  assert.equal(evaluateDesignTool(draft, { [field.input.id]: '#E8452C' }).variant.boxes[0]!.bg, '#E8452C');
});
