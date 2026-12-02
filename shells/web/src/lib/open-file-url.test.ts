// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<main></main>', { url: 'https://lolly.tools/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document });
Object.defineProperty(globalThis, 'location', { configurable: true, value: dom.window.location });
for (const key of ['HTMLElement', 'Element', 'Node', 'Event', 'history'] as const) {
  (globalThis as Record<string, unknown>)[key] = dom.window[key];
}
dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
const { consumeUrlFileOpening, fetchUrlFileOpening, cancelUrlFileOpening, stageUrlFileOpening } = await import('./open-file-url.ts');

test('pretty and hash routes consume nested signed URLs exactly once and remove automatic actions', () => {
  const source = 'https://files.example/report.pdf?q=a+b%25&signature=abc%2Bdef#page=2';
  for (const prefix of ['https://lolly.tools/design', 'https://lolly.tools/#/design']) {
    const params = new URLSearchParams({ open: source, export: 'png', copy: '1', template: 'old', s: 'old', ds: 'starter' });
    const route = { name: 'tool', toolId: 'design', params: params.toString() };
    const result = consumeUrlFileOpening(route, `${prefix}?${params}`, 'fresh')!;
    assert.equal(result.opening.source, source);
    assert.equal(result.opening.target, 'design');
    assert.equal(new URLSearchParams(route.params).get('slot'), 'url-fresh');
    assert.equal(new URLSearchParams(route.params).get('ds'), 'starter');
    assert.doesNotMatch(result.address, /signature|export=|copy=|template=|open=/);
    assert.equal(consumeUrlFileOpening(route, result.address, 'another'), null);
  }
});

test('Unpack alias targets its native file intake', () => {
  const route = { name: 'pdf', params: new URLSearchParams({ open: 'https://files.example/art.pdf' }).toString() };
  assert.equal(consumeUrlFileOpening(route, `https://lolly.tools/#/pdf?${route.params}`, 'fresh')!.opening.target, 'unpack');
});

test('fetching uses the file proxy, preserves bytes and keeps credentials and referrers local', async () => {
  const saved = globalThis.fetch;
  const source = 'https://files.example/art.pdf?token=a%2Bb&x=3';
  const bytes = new TextEncoder().encode('%PDF-1.7');
  globalThis.fetch = (async (url, options) => {
    assert.equal(new URL(String(url), location.origin).searchParams.get('url'), source);
    assert.equal(options?.credentials, 'same-origin');
    assert.equal(options?.referrerPolicy, 'no-referrer');
    return new Response(bytes, { headers: { 'content-type': 'application/pdf' } });
  }) as typeof fetch;
  try {
    const file = await fetchUrlFileOpening({ source, target: 'verify' }, document.querySelector('main')!);
    assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
    assert.equal(document.querySelector('[role=status]'), null);
    await stageUrlFileOpening({ source, target: 'verify' }, file, () => false);
    const { takePendingVerify } = await import('./verify-handoff.ts');
    assert.equal(takePendingVerify(), null, 'a superseded navigation never stages its file');
    await stageUrlFileOpening({ source, target: 'verify' }, file, () => true);
    assert.equal(takePendingVerify()?.sourceUrl, source);
    assert.equal(takePendingVerify(), null);
  } finally { globalThis.fetch = saved; }
});

test('navigation cancels an in-flight fetch and removes its status', async () => {
  const saved = globalThis.fetch;
  let started!: () => void;
  const ready = new Promise<void>(resolve => { started = resolve; });
  globalThis.fetch = ((_url, options) => new Promise((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true });
    started();
  })) as typeof fetch;
  try {
    const pending = fetchUrlFileOpening({ source: 'https://files.example/art.pdf', target: 'design' }, document.querySelector('main')!);
    const rejected = assert.rejects(pending, { name: 'AbortError' });
    await ready;
    cancelUrlFileOpening();
    await rejected;
    assert.equal(document.querySelector('[role=status]'), null);
  } finally { globalThis.fetch = saved; }
});

test('a slow download uses the shared progress card and Cancel aborts the request', async () => {
  const saved = globalThis.fetch;
  globalThis.fetch = ((_url, options) => new Promise((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true });
  })) as typeof fetch;
  try {
    const pending = fetchUrlFileOpening({ source: 'https://files.example/art.pdf?token=private', target: 'design' }, document.querySelector('main')!);
    const rejected = assert.rejects(pending, { name: 'AbortError' });
    await new Promise(resolve => setTimeout(resolve, 450));
    const card = document.querySelector<HTMLDialogElement>('dialog.open-progress');
    assert.ok(card?.open);
    assert.equal(card.querySelector('[role=status]')?.textContent, 'Fetching the file…');
    assert.ok(card.querySelector('[role=progressbar]'));
    assert.doesNotMatch(card.textContent ?? '', /token|private/);
    card.querySelector<HTMLButtonElement>('[data-act=cancel]')!.click();
    await rejected;
    assert.equal(document.querySelector('dialog.open-progress'), null);
  } finally { globalThis.fetch = saved; cancelUrlFileOpening(); }
});

test('untrusted source schemes and credentials are refused before fetching', async () => {
  for (const source of ['file:///tmp/art.pdf', 'data:application/pdf;base64,eA==', 'https://user:pass@files.example/a.pdf', 'http://files.example/a.pdf']) {
    await assert.rejects(fetchUrlFileOpening({ source, target: 'design' }, document.querySelector('main')!), /HTTPS/);
  }
});

test('navigation clears a staged file that the old destination never consumed', async () => {
  const file = new File(['%PDF-1.7'], 'old.pdf', { type: 'application/pdf' });
  const { takePendingUtility } = await import('./utility-handoff.ts');
  await stageUrlFileOpening({ source: 'https://files.example/old.pdf', target: 'unpack' }, file, () => true);
  cancelUrlFileOpening();
  assert.equal(takePendingUtility('unpack'), null);
});
