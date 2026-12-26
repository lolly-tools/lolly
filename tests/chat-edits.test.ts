// SPDX-License-Identifier: MPL-2.0
/** Chat edits: plain instructions to actions, a question or a refusal (engine/src/chat-edits.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatActionSchema, checkChatActions, planChatEdit, readChatActions } from '../engine/src/chat-edits.ts';
import type { ChatDesign, ChatPiece, ChatPlan, ChatTool } from '../engine/src/chat-edits.ts';
import { SETS, piece, readCommands, score } from '../scripts/score-chat-edits.ts';

const poster = piece('poster') as ChatDesign;
const quote = piece('quote-card') as ChatTool;
const actions = (plan: ChatPlan): unknown[] => { assert.equal(plan.kind, 'actions', JSON.stringify(plan)); return plan.kind === 'actions' ? plan.actions : []; };
const ask = (plan: ChatPlan) => { assert.equal(plan.kind, 'question', JSON.stringify(plan)); if (plan.kind !== 'question') throw new Error('no question'); return plan.question; };
const refusal = (plan: ChatPlan) => { assert.equal(plan.kind, 'refusal', JSON.stringify(plan)); if (plan.kind !== 'refusal') throw new Error('no refusal'); return plan.refusal; };

test('neither command set ever changes the wrong thing', () => {
  for (const [i, set] of SETS.entries()) {
    const { rows, clear, unclear } = score(readCommands(set));
    assert.deepEqual(rows.filter(r => r.verdict === 'wrong' || r.verdict === 'acted').map(r => r.c.instruction), []);
    assert.equal(unclear.passed, unclear.n);
    // The recorded score is a floor: raise it when the grammar reads more.
    assert.ok(clear.passed >= [59, 68][i]!, `${clear.passed} of ${clear.n}`);
  }
});

test('a plain instruction does what it says', () => {
  assert.deepEqual(actions(planChatEdit('make the heading Bunyapine', poster)), [{ type: 'set_colour', layer: 'heading', colour: 'bunyapine' }]);
  assert.deepEqual(actions(planChatEdit('bigger title and hide the photo', poster)), [{ type: 'scale', layer: 'heading', direction: 'bigger' }, { type: 'set_visible', layer: 'photo', visible: false }]);
  assert.deepEqual(actions(planChatEdit('undo', poster)), [{ type: 'undo' }]);
  assert.deepEqual(actions(planChatEdit('set the name to Ada and the role to Engineer', quote)), [{ type: 'set_input', input: 'name', value: 'Ada' }, { type: 'set_input', input: 'role', value: 'Engineer' }]);
});

test('typed words are used exactly, and only quotation marks or a further change end them', () => {
  assert.deepEqual(actions(planChatEdit('change the heading to Honey and spice', poster)), [{ type: 'set_text', layer: 'heading', text: 'Honey and spice' }]);
  assert.deepEqual(actions(planChatEdit('change the heading to "Hide the photo"', poster)), [{ type: 'set_text', layer: 'heading', text: 'Hide the photo' }]);
  assert.deepEqual(actions(planChatEdit('change the heading to ../../etc/passwd', poster)), [{ type: 'set_text', layer: 'heading', text: '../../etc/passwd' }]);
});

test('a colour or some words: it asks, and the answer finishes the instruction', () => {
  const said = 'change the heading to Honey';
  const q = ask(planChatEdit(said, poster));
  assert.equal(q.code, 'which-meaning');
  assert.deepEqual(actions(planChatEdit(said, poster, { [q.slot]: 'colour' })), [{ type: 'set_colour', layer: 'heading', colour: 'honey' }]);
  assert.deepEqual(actions(planChatEdit(said, poster, { [q.slot]: 'words' })), [{ type: 'set_text', layer: 'heading', text: 'Honey' }]);
});

test('"it" is the selection, and without one it asks which layer', () => {
  assert.deepEqual(actions(planChatEdit('make it bigger', { ...poster, selected: ['subhead'] })), [{ type: 'scale', layer: 'subhead', direction: 'bigger' }]);
  const q = ask(planChatEdit('make it bigger', poster));
  assert.equal(q.code, 'which-one');
  assert.deepEqual(actions(planChatEdit('make it bigger', poster, { [q.slot]: 'heading' })), [{ type: 'scale', layer: 'heading', direction: 'bigger' }]);
});

test('a misspelt colour is read when it is close to one name and asked about when close to two', () => {
  const doc: ChatDesign = { ...poster, palette: [{ name: 'marlin', value: '#112233' }, { name: 'merlin', value: '#332211' }, { name: 'bunyapine', value: '#005500' }] };
  assert.deepEqual(actions(planChatEdit('make the heading bunyapin', doc)), [{ type: 'set_colour', layer: 'heading', colour: 'bunyapine' }]);
  const q = ask(planChatEdit('make the heading murlin', doc));
  assert.deepEqual(q.options.map(o => o.id).sort(), ['marlin', 'merlin']);
});

test('a brand colour comes before the CSS colour of the same name', () => {
  const doc: ChatDesign = { ...poster, palette: [{ name: 'Red', value: '#aa0011' }] };
  assert.deepEqual(actions(planChatEdit('make the heading red', doc)), [{ type: 'set_colour', layer: 'heading', colour: 'Red' }]);
  assert.deepEqual(actions(planChatEdit('make the heading navy', doc)), [{ type: 'set_colour', layer: 'heading', colour: '#000080' }]);
  const offBrand = planChatEdit('make the heading navy', { ...doc, brandOnly: true });
  assert.equal(offBrand.kind, 'refusal');
  assert.equal(offBrand.refusal.code, 'cannot');
  assert.equal(offBrand.refusal.translate?.[0]?.label, 'Use Red');
});

test('one part that cannot be done stops the whole instruction', () => {
  const locked: ChatDesign = { ...poster, layers: poster.layers.map(l => (l.id === 'photo' ? { ...l, locked: 'Set by the design team' } : l)) };
  assert.deepEqual(refusal(planChatEdit('bigger title and hide the photo', locked)), { code: 'locked', subject: 'Photo', reason: 'Set by the design team' });
  assert.equal(planChatEdit('bigger title and make the photo sing', poster).kind, 'none');
  assert.equal(planChatEdit('make the heading red and blue', poster).kind, 'none');
});

test('a locked input is refused and never offered as an answer', () => {
  const tool: ChatTool = { ...quote, inputs: quote.inputs.map(i => (i.id === 'name' ? { ...i, locked: true } : i)) };
  assert.equal(refusal(planChatEdit('change the name to Ada', tool)).code, 'locked');
  assert.ok(checkChatActions(tool, [{ type: 'set_input', input: 'name', value: 'Ada' }]));
});

test('questions, searches and other languages are left alone', () => {
  for (const said of ['how do I export a transparent PNG?', 'logo', 'heading', 'sky photo', 'mach den Titel größer', 'cambia el título a Hola', 'rends le titre plus grand', 'タイトルを大きくして', '']) {
    assert.deepEqual(planChatEdit(said, poster), { kind: 'none', about: false }, said);
  }
});

test('an input answers to its label in the interface language', () => {
  const tool: ChatPiece = { kind: 'tool', palette: [], inputs: [{ id: 'heading', label: 'Überschrift', aliases: ['Heading'], type: 'text', value: 'x' }] };
  assert.deepEqual(actions(planChatEdit('set the Überschrift to Hallo', tool)), [{ type: 'set_input', input: 'heading', value: 'Hallo' }]);
});

test('actions from a model pass the same gate and nothing outside the list gets in', () => {
  assert.deepEqual(readChatActions(poster, { actions: [{ type: 'set_size', layer: 'heading', size: 90 }] }), [{ type: 'set_size', layer: 'heading', size: 90 }]);
  for (const raw of [
    null, {}, { actions: [] },
    { actions: [{ type: 'run_script', layer: 'heading' }] },
    { actions: [{ type: 'constructor' }] },
    { actions: [{ type: 'set_text', layer: 'nobody', text: 'x' }] },
    { actions: [{ type: 'set_text', layer: 'heading', text: 'x', path: '/etc/passwd' }] },
    { actions: [{ type: 'set_colour', layer: 'heading', colour: 'url(x)' }] },
    { actions: [{ type: 'set_size', layer: 'heading', size: 90 }, { type: 'set_asset', layer: 'photo', asset: '../secret' }] },
  ]) assert.equal(readChatActions(poster, raw), null, JSON.stringify(raw));
  assert.ok(JSON.stringify(chatActionSchema(poster)).includes('heading'));
});

test('a very long or odd instruction is cheap and changes nothing', () => {
  const from = performance.now();
  planChatEdit('make the heading honey and '.repeat(70), poster);
  planChatEdit('and '.repeat(490), poster);
  planChatEdit(`change ${'a to '.repeat(390)}`, poster);
  planChatEdit(`set the quote to ${'name is x and '.repeat(130)}`, quote);
  assert.ok(performance.now() - from < 4000, `${performance.now() - from} ms`);
});

test('numbers, counts, dates and replaced words mean what was typed', () => {
  const tool: ChatTool = { kind: 'tool', palette: [], inputs: [
    { id: 'title', label: 'Title', type: 'text', value: '' }, { id: 'subtitle', label: 'Subtitle', type: 'text', value: '' },
    { id: 'titleSize', label: 'Title size', type: 'number', value: 40 },
    { id: 'turn', label: 'Environment rotation', type: 'number', value: 0, min: -180, max: 180 }, { id: 'date', label: 'Date', type: 'date', value: '' },
  ] };
  const set = (input: string, value: unknown) => [{ type: 'set_input', input, value }];
  for (const said of ['set environment rotation to -30', 'make environment rotation \u221230']) assert.deepEqual(actions(planChatEdit(said, tool)), set('turn', -30));
  assert.deepEqual(actions(planChatEdit('enlarge title', tool)), set('titleSize', 50));
  assert.equal(refusal(planChatEdit('set date to 31 February 2026', tool)).code, 'cannot');
  assert.deepEqual(actions(planChatEdit('set date to 29 February 2028', tool)), set('date', '2028-02-29'));

  const doc: ChatDesign = { kind: 'design', selected: [], palette: [], layers: [
    ...[1, 2, 3].map(i => ({ id: `p${i}`, name: `Photo ${i}`, kind: 'image' as const, visible: true })),
    { id: 'note', name: 'Note', kind: 'text', text: 'catalog cat', visible: true },
  ] };
  assert.equal(planChatEdit('hide two photos', doc).kind, 'none');
  assert.equal(planChatEdit('hide both photos', doc).kind, 'none');
  assert.equal(actions(planChatEdit('hide three photos', doc)).length, 3);
  assert.deepEqual(actions(planChatEdit('replace cat with dog', doc)), [{ type: 'set_text', layer: 'note', text: 'catalog dog' }]);

  // Every label could start a new input, and the work once doubled with each one.
  let nested = 0;
  const counted = { ...tool, get inputs() { nested++; return tool.inputs; } };
  planChatEdit(Array.from({ length: 40 }, () => 'title to X subtitle to X').join(' '), counted);
  assert.ok(nested < 50_000, `${nested} looks at the inputs`);
});
