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
let ready: () => Promise<boolean>;
let picker: HTMLInputElement | null = null;

const { mountRecording } = await import('./recording.ts');

const words = 'We cut the week to four days. Nobody in the company asked for the fifth one back.'
  .split(' ').map((text, i) => ({ text, start: i * 0.5, end: i * 0.5 + 0.4 }));
let answer: () => Promise<SpeechTranscript>;
let cached = true;
let manifest: () => Promise<never>;
const added: Array<{ values: Record<string, unknown> }> = [];
const host = {
  assets: { get: async () => null },
  speech: { transcribeAvailable: () => true, transcribeCached: () => ready(), transcribeModelBytes: () => 80_000_000, transcribe: () => answer() },
} as never as Parameters<typeof mountRecording>[1];
const button = document.querySelector<HTMLButtonElement>('#pro-recording')!;
mountRecording(document.querySelector('main')!, host, {
  newRow: () => ({ toolId: '', manifest: null, values: {} }), loadManifest: () => manifest(), add: (rows) => { added.push(...rows); },
});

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
beforeEach(() => { cached = true; ready = async () => cached; manifest = async () => ({}) as never; added.length = 0; answer = async () => ({ text: '', words, lang: 'en', granularity: 'word' }) as SpeechTranscript; });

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

const tick = (i: number, on = true): void => {
  const box = $<HTMLInputElement>(`#rec-keep-${i}`)!;
  box.checked = on;
  box.dispatchEvent(new window.Event('change', { bubbles: true }));
};
const long = (): SpeechTranscript => ({ text: '', lang: 'en', granularity: 'word', words: Array.from({ length: 6 }, (_, s) =>
  `Team ${s} cut plan ${s * 7} down to four short pages this spring.`.split(' ').map((text, i) => ({ text, start: s * 9 + i * 0.6, end: s * 9 + i * 0.6 + 0.5 }))).flat() }) as SpeechTranscript;

test('a second file chosen while the model is looked for is the only one heard', async () => {
  let release = (_: boolean): void => {};
  ready = () => new Promise((r) => { release = r; });
  let ran = 0;
  answer = async () => { ran++; return long(); };
  await choose(new File(['x'], 'first.mp3'));
  const first = release;
  if ($('[data-choose]')) $('[data-choose]')!.click(); else button.click();
  ready = async () => true;
  Object.defineProperty(picker!, 'files', { value: [new File(['y'], 'second.mp3')], configurable: true });
  picker!.dispatchEvent(new window.Event('change'));
  picker = null;
  await settle();
  first(true);
  await settle();
  assert.equal(ran, 1);
  assert.equal($('#rec-title')!.textContent, 'second');
});

test('adding runs once, and what is ticked meanwhile stays ticked', async () => {
  answer = async () => long();
  let release = (): void => {};
  manifest = () => new Promise((r) => { release = () => r({} as never); });
  await choose();
  tick(0);
  $('[data-add]')!.click();
  tick(1);
  $('[data-close]')!.click();
  await settle();
  button.click();
  assert.equal($<HTMLButtonElement>('[data-add]')!.disabled, true, 'a reopened dialog waits for the same work');
  release();
  await settle();
  assert.equal(added.length, 1);
  assert.equal($<HTMLInputElement>('#rec-keep-0')!.checked, false);
  assert.equal($<HTMLInputElement>('#rec-keep-1')!.checked, true);
  assert.equal($('[data-add]')!.textContent, 'Add 1');
});

test('rows for a recording that was replaced are not added', async () => {
  answer = async () => long();
  let release = (): void => {};
  manifest = () => new Promise((r) => { release = () => r({} as never); });
  await choose();
  tick(0);
  $('[data-add]')!.click();
  await choose(new File(['z'], 'other.mp3'));
  release();
  await settle();
  assert.equal(added.length, 0);
  assert.equal($('.rec-status')!.textContent, '');
});

test('Content Credentials is ticked, adds no row and shows only with Audiograms', async () => {
  answer = async () => long();
  (host as { media?: unknown }).media = { trim: async () => { throw new Error('not cut here'); } };
  $('[data-close]')?.click();
  await settle();
  await choose();
  tick(0);
  const box = $<HTMLInputElement>('[data-want="credentials"]')!;
  assert.equal(box.checked, true);
  assert.equal(box.parentElement!.textContent!.trim(), 'Content Credentials');
  assert.equal($('[data-add]')!.textContent, 'Add 2');
  const audiograms = $<HTMLInputElement>('[data-want="audiograms"]')!;
  audiograms.checked = false;
  audiograms.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(box.parentElement!.hidden, true);
  assert.equal($('[data-add]')!.textContent, 'Add 1');
  delete (host as { media?: unknown }).media;
});
