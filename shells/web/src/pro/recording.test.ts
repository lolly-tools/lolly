// SPDX-License-Identifier: MPL-2.0
/**
 * "Start from a recording" (recording.ts) as a person drives the dialog: pick a file,
 * agree to the model once, keep and move moments, add them.
 *
 * Run directly:  node --test shells/web/src/pro/recording.test.ts
 */
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { SpeechTranscript } from '@lolly-tools/core/host-v1';

// The module brings its own sheet; Vite reads it, Node must not.
registerHooks({ load: (url, ctx, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx)) });
const { window } = new JSDOM('<main><button id="pro-recording"></button></main>', { url: 'https://lolly.tools/#/batch' });
const { document } = window;
Object.assign(globalThis, { window, document, location: window.location, history: window.history, HTMLElement: window.HTMLElement,
  Element: window.Element, Node: window.Node, Event: window.Event, CustomEvent: window.CustomEvent, localStorage: window.localStorage,
  requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0) });
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () { this.open = false; };
window.HTMLMediaElement.prototype.pause = () => {};
window.HTMLInputElement.prototype.click = function () { picker = this; };
let picker: HTMLInputElement | null = null;

const { mountRecording } = await import('./recording.ts');

const words = 'We cut the week to four days. Nobody in the company asked for the fifth one back.'
  .split(' ').map((text, i) => ({ text, start: i * 0.5, end: i * 0.5 + 0.4 }));
let answer: () => Promise<SpeechTranscript>;
let cached = true;
const host = {
  assets: { get: async () => null },
  speech: { transcribeAvailable: () => true, transcribeCached: async () => cached, transcribeModelBytes: () => 80_000_000, transcribe: () => answer() },
} as never as Parameters<typeof mountRecording>[1];
const button = document.querySelector<HTMLButtonElement>('#pro-recording')!;
mountRecording(document.querySelector('main')!, host, { newRow: () => ({ toolId: '', manifest: null, values: {} }), add: () => {} });

const settle = async (): Promise<void> => { for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 1)); };
const $ = <T extends HTMLElement>(sel: string): T | null => document.querySelector<T>(`dialog ${sel}`);
const choose = async (file = new File(['x'], 'All hands.mp3')): Promise<void> => {
  if ($('[data-choose]')) $('[data-choose]')!.click(); else button.click();
  if (!picker) { $('[data-choose]')!.click(); }
  Object.defineProperty(picker!, 'files', { value: [file], configurable: true });
  picker!.dispatchEvent(new window.Event('change'));
  picker = null;
  await settle();
};
beforeEach(() => { cached = true; answer = async () => ({ text: '', words, lang: 'en', granularity: 'word' }) as SpeechTranscript; });

test('the model is asked for once, by its size, and nothing runs before the press', async () => {
  cached = false;
  let ran = 0;
  answer = async () => { ran++; return { text: '', words, lang: 'en', granularity: 'word' } as SpeechTranscript; };
  await choose();
  assert.equal(ran, 0);
  assert.match($('.rec-status')!.textContent!, /76 MB/);
  $('[data-listen]')!.click();
  await settle();
  assert.equal(ran, 1);
  assert.ok($('.rec-moments li'));
});

test('nothing is kept to begin with, and Add counts the rows it will make', async () => {
  await choose();
  assert.equal($('#rec-title')!.textContent, 'All hands');
  const add = $<HTMLButtonElement>('[data-add]')!;
  assert.equal(add.disabled, true);
  assert.equal($('[data-want="audiograms"]'), null, 'no Audiogram where sound cannot be cut');
  const keep = $<HTMLInputElement>('#rec-keep-0')!;
  keep.checked = true;
  keep.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(add.disabled, false);
  assert.equal(add.textContent, 'Add 1');
});

test('an arrow moves an edge by one word and says the new times', async () => {
  await choose();
  const quote = (): string => $('[data-moment="0"] .rec-quote')!.textContent!;
  const before = quote();
  $('[data-moment="0"] [data-edge="end"][data-by="-1"]')!.click();
  assert.equal(quote(), before.split(' ').slice(0, -1).join(' '));
  assert.match($('.rec-say')!.textContent!, /^\d+:\d\d\.\d – \d+:\d\d\.\d$/);
  const earlier = $('[data-moment="0"] [data-edge="start"][data-by="-1"]')!;
  if (earlier.getAttribute('aria-disabled') === 'true') { const q = quote(); earlier.click(); assert.equal(quote(), q); }
  for (const control of document.querySelectorAll('dialog button')) assert.ok(control.getAttribute('aria-label') || control.textContent, 'every button has a name');
});

test('closing the dialog keeps the recording, and choosing again shows the list at once', async () => {
  await choose();
  $('[data-close]')!.click();
  await settle();
  assert.equal(document.querySelector('dialog'), null);
  button.click();
  assert.equal(picker, null, 'no second file picker');
  assert.ok($('.rec-moments li'));
});

test('silence and failure each have one short line', async () => {
  answer = async () => ({ text: '', words: [], lang: 'en', granularity: 'word' }) as SpeechTranscript;
  await choose();
  assert.equal($('.rec-status')!.textContent, 'No speech found');
  answer = async () => { throw new Error('model exploded'); };
  await choose();
  assert.equal($('.rec-status')!.textContent, 'Could not find moments');
  assert.ok($('[data-listen]'));
});
