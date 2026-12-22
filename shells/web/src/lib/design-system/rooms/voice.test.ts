// SPDX-License-Identifier: MPL-2.0
/**
 * The Writing room (rooms/voice.ts): empty groups are a label and an add control, a word
 * saves into the token document, clearing everything takes the record away, and read-only
 * shows what is stated or nothing.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/#/start?area=voice' });
const g = globalThis as unknown as Record<string, unknown>;
g.window = dom.window;
g.document = dom.window.document;
g.HTMLElement = dom.window.HTMLElement;
g.Element = dom.window.Element;

const { mountVoiceRoom } = await import('./voice.ts');
const { draftOfVoice, limitOf, mergeVoice, voiceOfDraft } = await import('../voice-draft.ts');
const { brandVoiceOf, withBrandVoice } = await import('../../../../../../engine/src/brand-voice.ts');
type Options = Parameters<typeof mountVoiceRoom>[1];

const base = { color: { ink: { $type: 'color', $value: '#112233' } }, $extensions: { 'com.suse.lolly': { other: 1 } } };
function setUp(initial: unknown, readonly = false) {
  let current = structuredClone(initial);
  const checkpoints: string[] = [];
  // The shell keeps the document it read until somebody drops the cache.
  let cached: unknown;
  const host = {
    tokens: { raw: async () => { cached ??= structuredClone(current); return structuredClone(cached); }, bust: () => { cached = undefined; }, snapshot: async () => ({ document: structuredClone(current) }) },
    brandAdoption: { capture: async () => ({}), prepare: async (_: unknown, next: { doc: unknown }) => next, commit: async (next: { doc: unknown }) => { current = structuredClone(next.doc); } },
  } as unknown as Options['host'];
  const studio = { load: async () => {}, checkpoint: async (label: string) => { checkpoints.push(label); return ''; } } as unknown as NonNullable<Options['studio']>;
  const el = dom.window.document.createElement('section') as unknown as HTMLElement;
  dom.window.document.body.replaceChildren(el as unknown as Node);
  const room = mountVoiceRoom(el, { host, studio, readonly });
  const type = (selector: string, value: string): void => {
    const field = el.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    for (const name of ['input', 'change']) field.dispatchEvent(new dom.window.Event(name, { bubbles: true }) as unknown as Event);
  };
  return { el, room, type, checkpoints, doc: () => current, /** A save from another tab: this one's cache does not hear of that. */
    put: (next: unknown) => { current = structuredClone(next); } };
}
const settle = async (room: { settled(): Promise<void> }): Promise<void> => { await new Promise((done) => { setTimeout(done, 5); }); await room.settled(); };

test('an empty voice is four labels and four add controls', async () => {
  const { el, room } = setUp(base);
  await settle(room);
  assert.deepEqual([...el.querySelectorAll('.voice-label')].map((n) => n.textContent), ['Words', 'Names', 'Sentence limit', 'Examples']);
  assert.equal(el.querySelectorAll('[data-voice-add]').length, 4);
  assert.equal(el.querySelectorAll('input, textarea, p').length, 0);
});

test('a word is saved as it is left, with a reason only when asked for, and removal takes the record away', async () => {
  const { el, room, type, checkpoints, doc } = setUp(base);
  await settle(room);
  el.querySelector<HTMLElement>('[data-voice-add="words"]')!.click();
  assert.equal(dom.window.document.activeElement?.getAttribute('data-voice'), 'avoid');
  type('[data-voice="avoid"]', 'login, log-in');
  type('[data-voice="use"]', 'sign in');
  assert.equal(el.querySelector('[data-voice="reason"]'), null);
  el.querySelector<HTMLElement>('[data-voice-why]')!.click();
  type('[data-voice="reason"]', 'Two words');
  await settle(room);
  assert.deepEqual(brandVoiceOf(doc()).voice, { terms: [{ use: 'sign in', instead: ['login', 'log-in'], reason: 'Two words' }] });
  assert.equal(checkpoints.length, 1, 'one checkpoint for a visit, not one for each field');
  el.querySelector<HTMLElement>('[data-voice-remove="words"]')!.click();
  await settle(room);
  assert.deepEqual(doc(), base, 'the document is as it was');
});

test('read-only shows what is stated, without controls, and nothing when nothing is', async () => {
  const stated = setUp(withBrandVoice(base, { names: ['openSUSE'], maxSentenceWords: 20 }), true);
  await settle(stated.room);
  assert.equal(stated.el.querySelectorAll('button, input').length, 0);
  assert.match(stated.el.textContent!, /openSUSE/);
  const silent = setUp(base, true);
  await settle(silent.room);
  assert.equal(silent.el.innerHTML, '');
});

test('a draft goes back as the record it came from, and an unfinished row stays out', () => {
  const voice = { terms: [{ use: 'a, b', instead: ['x, y'], reason: 'Commas' }], avoid: [{ text: 'synergy', replace: 'work' }], names: ['SUSE'], maxSentenceWords: 25, examples: ['Short.'] };
  const draft = draftOfVoice(voice);
  assert.deepEqual(voiceOfDraft(draft), voice);
  draft.words.push({ avoid: '', use: 'half', reason: '' });
  assert.deepEqual(voiceOfDraft(draft), voice);
  assert.equal(voiceOfDraft(draftOfVoice(null)), null);
  assert.deepEqual(['', 'x', '2', '400', '24.6'].map(limitOf), [null, null, 5, 100, 25]);
});

test('a voice that cannot be read is still there after the room is left', async () => {
  const broken = { $extensions: { 'com.suse.lolly': { voice: { terms: 3, later: true } } } };
  const { el, room, doc } = setUp(broken);
  await settle(room);
  assert.equal(el.querySelectorAll('button, input').length, 0);
  room.suspend();
  room.teardown();
  await settle(room);
  assert.deepEqual(doc(), broken);
});

test('the last edit is saved when the room closes under the cursor', async () => {
  const { el, room, doc } = setUp(withBrandVoice(base, { names: ['openSUSE'] }));
  await settle(room);
  const field = el.querySelector<HTMLInputElement>('[data-voice="name"]')!;
  field.value = 'Rancher';
  field.dispatchEvent(new dom.window.Event('input', { bubbles: true }) as unknown as Event);
  room.teardown();
  await settle(room);
  assert.deepEqual(brandVoiceOf(doc()).voice, { names: ['Rancher'] });
});

test('rows another tab saved stay, through this save and the next', async () => {
  const { el, room, type, doc, put } = setUp(withBrandVoice(base, { names: ['openSUSE', 'Old'] }));
  await settle(room);
  put(withBrandVoice(doc(), { names: ['openSUSE', 'Old', 'Theirs'], maxSentenceWords: 20 }));
  type('[data-voice="name"][data-index="1"]', 'Mine');
  await settle(room);
  assert.deepEqual(brandVoiceOf(doc()).voice, { names: ['openSUSE', 'Theirs', 'Mine'], maxSentenceWords: 20 });
  el.querySelector<HTMLElement>('[data-voice-add="examples"]')!.click();
  type('[data-voice="example"]', 'Short.');
  await settle(room);
  assert.deepEqual(brandVoiceOf(doc()).voice, { names: ['openSUSE', 'Theirs', 'Mine'], maxSentenceWords: 20, examples: ['Short.'] });
  assert.deepEqual(mergeVoice({ names: ['a', 'b'] }, { names: ['a'] }, { names: ['a', 'b', 'c'] }), { names: ['a', 'c'] });
});

test('an edited row keeps its kind, and a stored comma does not split a phrase', () => {
  const draft = draftOfVoice({ terms: [{ use: 'then', instead: ['x, y', 'z'] }], avoid: [{ text: 'utilise', replace: 'use' }] });
  draft.words[0]!.reason = 'Why';
  draft.words[1]!.reason = 'Plain';
  assert.deepEqual(voiceOfDraft(draft), { terms: [{ use: 'then', instead: ['x, y', 'z'], reason: 'Why' }], avoid: [{ text: 'utilise', replace: 'use', reason: 'Plain' }] });
  draft.words[0]!.avoid = 'x, y, z, w';
  assert.deepEqual(voiceOfDraft(draft)!.terms![0]!.instead, ['x, y', 'z', 'w']);
});
