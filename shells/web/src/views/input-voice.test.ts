// SPDX-License-Identifier: MPL-2.0
/**
 * Writing suggestions in the sidebar (views/input-voice.ts): nothing without a voice, a few
 * words with their change under a field, both kinds of note under one field, and the change
 * written as if typed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
const g = globalThis as Record<string, unknown>;
g.document = dom.window.document;
g.window = dom.window;
g.CSS = { escape: (value: string) => value };
g.requestAnimationFrame = (fn: () => void) => { fn(); return 0; };
const { applyVoiceNotes } = await import('./input-voice.ts');
const { applyInputNotices } = await import('./input-notices.ts');
const { withBrandVoice } = await import('../../../../engine/src/brand-voice.ts');

const doc = dom.window.document;
const voice = { terms: [{ use: 'sign in', instead: ['login'], reason: 'Two words' }], avoid: [{ text: 'synergy' }], names: ['openSUSE'] };
type Host = Parameters<typeof applyVoiceNotes>[2];
const hostWith = (value: typeof voice | null): Host => ({ tokens: { snapshot: async () => ({ document: value ? withBrandVoice({}, value) : {} }) } }) as unknown as Host;
const wait = (ms = 0): Promise<void> => new Promise((done) => { setTimeout(done, ms); });

function panelOf(): HTMLElement {
  const panel = doc.createElement('div');
  panel.innerHTML = `
    <label class="input-row" data-row="title"><span class="input-label"><span class="input-label-text">Title</span></span><input data-input-id="title"></label>
    <label class="input-row input-locked"><span class="input-label"><span class="input-label-text">Legal</span></span><input data-input-id="legal"></label>
    <div class="blocks-input" data-input-id="rows"><div class="block-item" data-block-index="0"><div class="block-fields"><input class="block-field" data-field-id="rows:0:line"><input class="block-field" type="number" data-field-id="rows:0:size"></div></div></div>`;
  doc.body.replaceChildren(panel as unknown as Node);
  return panel as unknown as HTMLElement;
}
const model = (title: string, line = 'fine') => [
  { id: 'title', type: 'text', default: 'Login sample', value: title },
  { id: 'legal', type: 'text', value: 'Login locked' },
  { id: 'rows', type: 'blocks', fields: [{ id: 'line' }, { id: 'size', type: 'number' }], value: [{ line, size: 3 }] },
];
const notes = (panel: HTMLElement): HTMLElement[] => [...panel.querySelectorAll<HTMLElement>('.input-notice--voice')];

test('no voice, no change to the panel', async () => {
  const panel = panelOf(), before = panel.innerHTML;
  applyVoiceNotes(panel, model('Login'), hostWith(null));
  await wait(50);
  applyVoiceNotes(panel, model('Login now'), hostWith(null));
  assert.equal(panel.innerHTML, before);
});

test('a difference is a few words that make the change, beside a tool\'s own notice', async () => {
  const panel = panelOf(), host = hostWith(voice);
  const input = panel.querySelector<HTMLInputElement>('[data-input-id="title"]')!;
  input.value = 'Login for synergy';
  const heard: string[] = [];
  panel.addEventListener('input', (event) => heard.push((event.target as HTMLInputElement).value));
  applyInputNotices(panel, { title: { tone: 'warning', text: 'Long.' } });
  applyVoiceNotes(panel, model(input.value), host);
  await wait(50);
  assert.equal(notes(panel).length, 1, 'not on the locked field, nor on clean text');
  const [first, second] = [...notes(panel)[0]!.children] as HTMLElement[];
  assert.equal(first!.textContent, 'Login → Sign in');
  assert.equal(first!.getAttribute('aria-label'), 'Change “Login” to “Sign in”');
  assert.equal(first!.title, 'Two words');
  assert.equal(second!.tagName, 'SPAN', 'nothing to change to, so nothing to press');
  assert.equal(second!.textContent, 'Avoid “synergy”');
  assert.equal(first!.closest('label'), null, 'a button inside the label would join the field\'s name');
  assert.equal(input.getAttribute('aria-describedby'), 'inotice-hook-title inotice-voice-title-0 inotice-voice-title-1');

  applyInputNotices(panel, {});
  assert.equal(notes(panel).length, 1, 'a tool that takes its notice back leaves the suggestion');

  first!.click();
  assert.equal(input.value, 'Sign in for synergy');
  assert.deepEqual(heard, ['Sign in for synergy'], 'written as typing writes, so undo and unsaved state follow');
  applyVoiceNotes(panel, model('Sign in today'), host);
  assert.equal(notes(panel).length, 0);
  assert.equal(input.hasAttribute('aria-describedby'), false);
});

test('sample text and half-typed words are left alone; a block field gets its own note', async () => {
  const panel = panelOf(), host = hostWith(voice);
  applyVoiceNotes(panel, model('Login sample', 'Try OpenSUSE'), host);
  await wait(50);
  assert.deepEqual(notes(panel).map((n) => [n.dataset.voiceFor, n.textContent, n.parentElement!.className]), [['rows.0.line', 'OpenSUSE → openSUSE', 'block-item']]);
  panel.querySelector<HTMLInputElement>('[data-input-id="title"]')!.focus();
  applyVoiceNotes(panel, model('my login', 'fine'), host);
  assert.equal(notes(panel).length, 1, 'unchanged while the field has focus');
  await wait(700);
  assert.deepEqual(notes(panel).map((n) => n.dataset.voiceFor), ['title']);
});

test('a change that would not fit is not offered, and a word that grew since is left alone', async () => {
  const panel = panelOf(), host = hostWith(voice);
  const input = panel.querySelector<HTMLInputElement>('[data-input-id="title"]')!;
  const items = (value: string) => [{ id: 'title', type: 'text', maxLength: 9, value }];
  applyVoiceNotes(panel, items('my login!'), host);
  await wait(50);
  assert.deepEqual([...notes(panel)[0]!.children].map((n) => [n.tagName, n.textContent]), [['SPAN', 'login → sign in']]);
  input.value = 'a login';
  applyVoiceNotes(panel, items('a login'), host);
  const button = notes(panel)[0]!.querySelector('button')!;
  input.value = 'a logins';
  button.click();
  assert.equal(input.value, 'a logins');
});

test('a personal field, a credential and a personal block say nothing', async () => {
  const panel = panelOf(), host = hostWith(voice);
  panel.querySelector('[data-row="title"] input')!.setAttribute('data-input-id', 'wifiKey');
  applyVoiceNotes(panel, [
    { id: 'wifiKey', type: 'text', value: 'my login' },
    { id: 'rows', type: 'blocks', sharePrivacy: 'personal', fields: [{ id: 'line' }], value: [{ line: 'my login' }] },
  ], host);
  await wait(50);
  assert.equal(notes(panel).length, 0);
});
