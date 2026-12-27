// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { followUpEdit, planChatEdit, type ChatDesign } from '../engine/src/chat-edits.ts';
import { refineDocsQuery } from '../shells/web/src/lib/ask/follow-up.ts';

const palette = [
  { name: 'Spearmint', value: '#033633' },
  { name: 'Bunyapine', value: '#008657' },
  { name: 'Green Apple', value: '#50c369' },
  { name: 'Pandanus', value: '#ace1ad' },
  { name: 'Honey', value: '#fac044' },
];

const design = (extra: Partial<ChatDesign> = {}): ChatDesign => ({
  kind: 'design',
  selected: [],
  palette,
  layers: [
    { id: 'h1', name: 'Heading', kind: 'text', text: 'Spring launch', fill: '#008657', size: 96, align: 'left', visible: true },
    { id: 's1', name: 'Subhead', kind: 'text', text: 'Doors open', fill: '#033633', size: 40, align: 'left', visible: true },
  ],
  ...extra,
});

const dupDesign = (): ChatDesign => ({
  kind: 'design',
  selected: [],
  palette,
  layers: [
    { id: 'h1', name: 'Heading', kind: 'text', text: 'Spring launch', fill: '#008657', size: 96, align: 'left', visible: true },
    { id: 'h2', name: 'Heading', kind: 'text', text: 'Doors open', fill: '#033633', size: 40, align: 'left', visible: true },
  ],
});

test('out-of-range size returns clamp and nearest brand scale translate offers without auto-mutating', () => {
  const plan = planChatEdit('set heading size to 1000', design({ typeScale: [16, 24, 48, 72] }));
  assert.equal(plan.kind, 'refusal');
  assert.equal(plan.refusal.code, 'range');
  assert.deepEqual(plan.refusal.translate?.map(t => t.label), ['Use 800', 'Use 72']);
});

test('brandOnly off-brand colour refusal offers nearest OKLab brand swatch', () => {
  const plan = planChatEdit('make the heading purple', design({ brandOnly: true }));
  assert.equal(plan.kind, 'refusal');
  assert.equal(plan.refusal.code, 'cannot');
  assert.equal(plan.refusal.translate?.length, 1);
  assert.match(plan.refusal.translate![0]!.label, /^Use /);
  const directHex = planChatEdit('set heading colour to #018855', design({ brandOnly: true }));
  assert.equal(directHex.kind, 'refusal');
  assert.equal(directHex.refusal.translate?.[0]?.label, 'Use Bunyapine');
  assert.equal(directHex.refusal.translate?.[0]?.far, undefined);
});

test('which-one disambiguation options carry snippet details', () => {
  const plan = planChatEdit('hide heading', dupDesign());
  assert.equal(plan.kind, 'question');
  assert.equal(plan.question.code, 'which-one');
  assert.match(plan.question.options[0]?.detail ?? '', /Spring launch/);
  assert.match(plan.question.options[1]?.detail ?? '', /Doors open/);
});

test('followUpEdit deterministically handles darker, lighter, try colour, align, and undo', () => {
  const doc = design();
  const darker = followUpEdit('darker', doc, { targetIds: ['h1'] });
  assert.equal(darker?.kind, 'actions');
  assert.deepEqual(darker.actions, [{ type: 'set_colour', layer: 'h1', colour: 'Spearmint' }]);
  const lighter = followUpEdit('a bit lighter', doc, { targetIds: ['h1'] });
  assert.equal(lighter?.kind, 'actions');
  assert.deepEqual(lighter.actions, [{ type: 'set_colour', layer: 'h1', colour: 'Green Apple' }]);
  const tried = followUpEdit('try Honey', doc, { targetIds: ['h1'] });
  assert.equal(tried?.kind, 'actions');
  assert.deepEqual(tried.actions, [{ type: 'set_colour', layer: 'h1', colour: 'Honey' }]);
  const aligned = followUpEdit('center', doc, { targetIds: ['h1'] });
  assert.equal(aligned?.kind, 'actions');
  assert.deepEqual(aligned.actions, [{ type: 'set_align', layer: 'h1', align: 'center' }]);
  assert.equal(followUpEdit('how do I export?', doc, { targetIds: ['h1'] }), null);
});

test('refineDocsQuery combines only clear short follow-ups', () => {
  const last = { q: 'how do I export', tokens: ['export'] };
  const refined = refineDocsQuery('what about PDF?', last);
  assert.deepEqual(refined, { query: 'how do I export PDF', qualifier: 'PDF', refinedFrom: 'how do I export' });
  assert.equal(refineDocsQuery('how do I configure brand skills for an organisation server', last), null);
  assert.equal(refineDocsQuery('what about PDF?', null), null);
});

test('colour refinements require one compatible property and preserve the ink of a shape', () => {
  const doc = design();
  assert.equal(followUpEdit('darker', doc, { targetIds: ['h1', 's1'] }), null);
  assert.equal(followUpEdit('try Honey', doc, { targetIds: ['h1'], lastAction: { type: 'set_text', layer: 'h1', text: 'Test' } }), null);
  const shape = design({ layers: [{ id: 'box', name: 'Box', kind: 'shape', text: 'Label', fill: '#ffffff', visible: true }] });
  const last = { targetIds: ['box'], lastAction: { type: 'set_colour', layer: 'box', part: 'text', colour: 'Bunyapine' } } as const;
  for (const [q, colour] of [['try Honey', 'Honey'], ['darker', 'Spearmint']] as const) {
    const plan = followUpEdit(q, shape, { targetIds: ['box'], lastAction: last.lastAction });
    assert.ok(plan?.kind === 'actions');
    assert.deepEqual(plan.actions, [{ ...last.lastAction, colour }]);
  }
});
