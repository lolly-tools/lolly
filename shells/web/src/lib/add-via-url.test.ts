// SPDX-License-Identifier: MPL-2.0
/**
 * lib/add-via-url.ts - the shell-aware image-URL fetcher shared by the asset
 * picker and the catalogue. The behaviour under test is WHICH path each shell
 * uses: a data: URI and a same-origin URL fetch directly; a deployed web PWA
 * routes an arbitrary remote image through the same-origin /api/fetch-image
 * proxy; a Tauri build fetches any origin directly. Plus the error surface -
 * non-image, a proxy {error} JSON, a bad scheme.
 *
 * Run directly:  node --test shells/web/src/lib/add-via-url.test.ts
 *
 * jsdom gives a real https://lolly.tools origin (so the default is the
 * deployed-web branch); fetch is a controllable stub, so nothing hits the wire.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'location', { value: dom.window.location, configurable: true });

const { fetchImageUrlAsFile, looksLikeImageUrl, AddViaUrlError, IMAGE_PROXY_PATH, FILE_PROXY_PATH } = await import('./add-via-url.ts');

type Plan = (url: string) => Response;
let plan: Plan = () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/png' } });
const calls: string[] = [];
globalThis.fetch = (async (input: string | URL | Request) => { const u = String(input); calls.push(u); return plan(u); }) as typeof fetch;

function reset(nextPlan?: Plan): void { calls.length = 0; delete (globalThis.window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__; if (nextPlan) plan = nextPlan; }

test('looksLikeImageUrl accepts http(s) and data:image, rejects a plain search', () => {
  assert.equal(looksLikeImageUrl('https://x.example/a.png'), true);
  assert.equal(looksLikeImageUrl('  http://x.example/a.png'), true);
  assert.equal(looksLikeImageUrl('data:image/png;base64,AAAA'), true);
  assert.equal(looksLikeImageUrl('logo'), false);
  assert.equal(looksLikeImageUrl('ftp://x/a.png'), false);
});

test('a data: URI is fetched directly (never the proxy)', async () => {
  reset(() => new Response(new Uint8Array([1]), { status: 200, headers: { 'content-type': 'image/gif' } }));
  const f = await fetchImageUrlAsFile('data:image/gif;base64,AAAA');
  assert.ok(f instanceof File);
  assert.equal(calls.length, 1);
  assert.match(calls[0]!, /^data:image\/gif/);
});

test('deployed web: an arbitrary remote image routes through the same-origin proxy', async () => {
  reset(() => new Response(new Uint8Array([1, 2]), { status: 200, headers: { 'content-type': 'image/png' } }));
  const f = await fetchImageUrlAsFile('https://elsewhere.example/photo.png');
  assert.ok(f instanceof File);
  assert.equal(calls.length, 1);
  assert.ok(calls[0]!.startsWith(`${IMAGE_PROXY_PATH}?url=`), 'went through the proxy');
  assert.match(calls[0]!, /elsewhere\.example/);
  assert.equal(f.name, 'photo.png');
});

test('a same-origin URL is fetched directly, not proxied', async () => {
  reset(() => new Response(new Uint8Array([1]), { status: 200, headers: { 'content-type': 'image/webp' } }));
  await fetchImageUrlAsFile('https://lolly.tools/catalog/x.webp');
  assert.equal(calls.length, 1);
  assert.equal(calls[0], 'https://lolly.tools/catalog/x.webp');
});

test('Tauri fetches any origin directly (no proxy)', async () => {
  reset(() => new Response(new Uint8Array([1]), { status: 200, headers: { 'content-type': 'image/png' } }));
  (globalThis.window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
  await fetchImageUrlAsFile('https://elsewhere.example/a.png');
  assert.equal(calls.length, 1);
  assert.equal(calls[0], 'https://elsewhere.example/a.png');
});

test('a non-image response is a clear error', async () => {
  reset(() => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }));
  await assert.rejects(fetchImageUrlAsFile('https://elsewhere.example/login'), (e: unknown) => e instanceof AddViaUrlError && /not an image/i.test((e as Error).message));
});

test("a proxy {error} JSON is surfaced verbatim", async () => {
  reset(() => new Response(JSON.stringify({ error: 'That address is not reachable from here.' }), { status: 422, headers: { 'content-type': 'application/json' } }));
  await assert.rejects(fetchImageUrlAsFile('https://elsewhere.example/a.png'), (e: unknown) => e instanceof AddViaUrlError && /not reachable/i.test((e as Error).message));
});

test('a non-http(s) scheme is rejected before any fetch', async () => {
  reset();
  await assert.rejects(fetchImageUrlAsFile('ftp://x.example/a.png'), (e: unknown) => e instanceof AddViaUrlError);
  assert.equal(calls.length, 0);
});

test('anyType (Verify) accepts a non-image file where the shell fetches directly', async () => {
  reset(() => new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), { status: 200, headers: { 'content-type': 'application/pdf' } }));
  const f = await fetchImageUrlAsFile('https://lolly.tools/docs/report.pdf', { anyType: true });
  assert.equal(f.name, 'report.pdf');
  assert.equal(f.type, 'application/pdf');
  assert.equal(calls[0], 'https://lolly.tools/docs/report.pdf');
});

test('remote documents use the bounded file proxy and retain their original bytes', async () => {
  const bytes = new TextEncoder().encode('%PDF-1.7');
  reset(() => new Response(bytes, { headers: { 'content-type': 'application/pdf' } }));
  const file = await fetchImageUrlAsFile('https://elsewhere.example/a.pdf', { anyType: true });
  assert.ok(calls[0]!.startsWith(`${FILE_PROXY_PATH}?url=`));
  assert.equal(file.type, 'application/pdf');
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
});

test('streamed files over the limit are cancelled without an import', async () => {
  let cancelled = false;
  reset(() => new Response(new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(8)); }, cancel() { cancelled = true; } }), { headers: { 'content-type': 'application/pdf' } }));
  await assert.rejects(fetchImageUrlAsFile('https://lolly.tools/file.pdf', { anyType: true, maxBytes: 4 }), /limit/);
  assert.equal(cancelled, true);
});

test('a credentialed source is refused before a fetch', async () => {
  reset();
  await assert.rejects(fetchImageUrlAsFile('https://name:secret@elsewhere.example/file.pdf', { anyType: true }), /valid web address/);
  assert.equal(calls.length, 0);
});

test('native URL imports preserve signed URLs, enforce budgets and omit the instance session', async () => {
  reset();
  const { _setBaseForTests, setInstanceSession } = await import('./instance.ts');
  _setBaseForTests('https://files.example');
  await setInstanceSession('lw_session=private');
  const source = 'https://files.example/report.pdf?signature=a%2Bb&expires=123';
  const native: Array<{ command: string; request: { url: string; headers: [string, string][]; timeoutMs: number; maxResponseBytes: number } }> = [];
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {
    invoke: async (command: string, { request }: { request: typeof native[number]['request'] }) => {
      native.push({ command, request });
      return { status: 200, statusText: 'OK', url: source, headers: [['content-type', 'application/pdf']], body: [37, 80, 68, 70] };
    },
  };
  try {
    const file = await fetchImageUrlAsFile(source, { anyType: true });
    assert.equal(await file.text(), '%PDF');
    assert.equal(native.length, 1);
    assert.equal(native[0]!.command, 'remote_fetch');
    assert.equal(native[0]!.request.url, source);
    assert.equal(native[0]!.request.timeoutMs, 20_000);
    assert.equal(native[0]!.request.maxResponseBytes, 25 * 1024 * 1024);
    assert.equal(new Headers(native[0]!.request.headers).get('cookie'), null);
    assert.equal(calls.length, 0, 'the webview and proxy are not used');
  } finally { await setInstanceSession(null); _setBaseForTests(''); reset(); }
});

test('native failures do not forward a signed source to a web proxy', async () => {
  reset();
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {
    invoke: async () => { throw new Error('public network only'); },
  };
  try {
    await assert.rejects(fetchImageUrlAsFile('https://files.example/report.pdf?signature=private', { anyType: true }), /could not be reached/);
    assert.equal(calls.length, 0);
  } finally { reset(); }
});

test('cancelling a native import discards its eventual response', async () => {
  reset();
  let answer!: (value: unknown) => void;
  let started!: () => void;
  const ready = new Promise<void>(resolve => { started = resolve; });
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {
    invoke: () => new Promise(resolve => { answer = resolve; started(); }),
  };
  const abort = new AbortController();
  try {
    const pending = fetchImageUrlAsFile('https://files.example/report.pdf', { anyType: true, signal: abort.signal });
    await ready;
    abort.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    answer({ status: 200, statusText: 'OK', url: 'https://files.example/report.pdf', headers: [], body: [1] });
    assert.equal(calls.length, 0);
  } finally { reset(); }
});

test('a 404 from /api/mcp/fetch-file falls back to /api/fetch-image for image URLs', async () => {
  reset();
  const prevFetch = globalThis.fetch;
  const seen: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seen.push(url);
    if (url.startsWith('/api/mcp/fetch-file')) {
      return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: { 'content-type': 'application/json' } });
    }
    return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { 'content-type': 'image/png' } });
  }) as typeof fetch;
  try {
    const file = await fetchImageUrlAsFile('https://files.example/banner.png', { anyType: true });
    assert.equal(file.name, 'banner.png');
    assert.equal(seen.length, 2);
    assert.match(seen[0]!, /^\/api\/mcp\/fetch-file\?url=/);
    assert.match(seen[1]!, /^\/api\/fetch-image\?url=/);
  } finally {
    globalThis.fetch = prevFetch;
    reset();
  }
});

test('a static-only 404 on the file proxy explains to download and open from the device', async () => {
  reset();
  const prevFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch;
  try {
    await assert.rejects(
      fetchImageUrlAsFile('https://files.example/deck.pdf', { anyType: true }),
      /Download the file and open it from your device\./,
    );
  } finally {
    globalThis.fetch = prevFetch;
    reset();
  }
});
