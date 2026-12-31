// SPDX-License-Identifier: MPL-2.0
/**
 * lib/instance-image.ts: in the apps a picture on the connected instance is read with
 * the person's session through the native transport; every other picture, and every
 * picture in a browser, keeps its plain `src`, and the session goes nowhere else.
 *
 * Run directly:  node --test shells/web/src/lib/instance-image.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tauri.localhost/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.location = dom.window.location as unknown as Location;
globalThis.Event = dom.window.Event as unknown as typeof Event;
let made = 0;
URL.createObjectURL = () => `blob:https://tauri.localhost/picture-${++made}`;
URL.revokeObjectURL = () => {};

const { _setBaseForTests, setInstanceSession } = await import('./instance.ts');
const { decodeInstanceImage, hydrateInstanceImages, installInstanceMedia, pictureAddress, readsForPage, setInstanceImage } = await import('./instance-image.ts');

const WORK = 'https://work.example';
const FILE = `${WORK}/api/v1/projects/p1/files/f1`;
interface NativeRequest { url: string; headers: Array<[string, string]>; maxResponseBytes?: number }
const requests: NativeRequest[] = [];
let answer: (request: NativeRequest) => { status: number; headers: Array<[string, string]>; body: number[] } =
  () => ({ status: 200, headers: [['content-type', 'image/png']], body: [137, 80, 78, 71] });

function native(on: boolean): void {
  const w = window as unknown as { __TAURI_INTERNALS__?: unknown };
  if (!on) { delete w.__TAURI_INTERNALS__; return; }
  w.__TAURI_INTERNALS__ = { invoke: async (_command: string, args: { request: NativeRequest }) => {
    requests.push(args.request);
    return { statusText: '', url: args.request.url, ...answer(args.request) };
  } };
}

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 10));
const picture = (): HTMLImageElement => document.body.appendChild(document.createElement('img'));

test.beforeEach(async () => {
  requests.length = 0;
  document.body.replaceChildren();
  answer = () => ({ status: 200, headers: [['content-type', 'image/png']], body: [137, 80, 78, 71] });
  native(true);
  _setBaseForTests(WORK);
  await setInstanceSession('lw_session=mine');
});
test.after(async () => { await setInstanceSession(null); _setBaseForTests(''); native(false); });

test('in the apps a picture on the instance is read with the session and shown from its bytes', async () => {
  const img = picture();
  assert.equal(setInstanceImage(img, FILE), true);
  assert.equal(img.getAttribute('src'), null, 'the web view is not asked for an address it would be refused');
  await settle();
  assert.equal(requests.length, 1);
  assert.equal(requests[0]!.url, FILE);
  assert.equal(new Headers(requests[0]!.headers).get('cookie'), 'lw_session=mine');
  assert.equal(requests[0]!.maxResponseBytes, 32 * 1024 * 1024);
  assert.match(img.src, /^blob:/);
});

test('a picture anywhere else keeps its address, and the session is not sent', async () => {
  for (const url of ['https://other.example/picture.png', 'blob:https://tauri.localhost/local', '/catalog/assets/logo.svg', `${WORK}.evil.example/api/v1/projects/p1/files/f1`]) {
    const img = picture();
    assert.equal(setInstanceImage(img, url), false, url);
    assert.equal(img.getAttribute('src'), url);
  }
  await settle();
  assert.equal(requests.length, 0, 'no request of this module\'s own, so no session to send');
});

test('in a browser nothing changes: the page is the instance', async () => {
  native(false);
  const img = picture();
  assert.equal(setInstanceImage(img, FILE), false);
  assert.equal(img.getAttribute('src'), FILE);
  await settle();
  assert.equal(requests.length, 0);
});

test('a refused picture, or an answer that is not a picture, raises the element\'s own error', async () => {
  for (const reply of [
    { status: 401, headers: [] as Array<[string, string]>, body: [] as number[] },
    { status: 200, headers: [['content-type', 'text/html']] as Array<[string, string]>, body: [60] },
  ]) {
    answer = () => reply;
    const img = picture();
    let errors = 0;
    img.addEventListener('error', () => { errors++; });
    setInstanceImage(img, FILE);
    await settle();
    assert.equal(errors, 1);
    assert.equal(img.getAttribute('src'), null);
  }
});

test('markup already built: only the instance\'s pictures are taken over', async () => {
  document.body.innerHTML = `<div id="grid"><img class="a" src="${FILE}" alt=""><img class="b" src="https://other.example/x.png" alt=""><img class="c" src="blob:https://tauri.localhost/y" alt=""></div>`;
  hydrateInstanceImages(document.getElementById('grid')!);
  await settle();
  assert.deepEqual(requests.map(request => request.url), [FILE]);
  assert.match(document.querySelector<HTMLImageElement>('.a')!.src, /^blob:https:\/\/tauri\.localhost\/picture-/);
  assert.equal(document.querySelector('.b')!.getAttribute('src'), 'https://other.example/x.png');
  assert.equal(document.querySelector('.c')!.getAttribute('src'), 'blob:https://tauri.localhost/y');
});

test('a picture read once is shown again without another request', async () => {
  const url = `${WORK}/catalog/assets/again.svg`;
  answer = () => ({ status: 200, headers: [['content-type', 'image/svg+xml']], body: [60] });
  const first = picture();
  setInstanceImage(first, url);
  await settle();
  const second = picture();
  setInstanceImage(second, url);
  assert.equal(second.src, first.src);
  assert.equal(requests.length, 1);
});

test('an element outside the page is read and ready to paint, or says that the picture failed', async () => {
  answer = () => ({ status: 200, headers: [['content-type', 'image/svg+xml']], body: [60] });
  const img = document.createElement('img');
  let decodes = 0;
  img.decode = async () => { decodes++; };
  const ready = decodeInstanceImage(img, `${WORK}/catalog/previews/covers/design.light.svg`);
  await settle();
  assert.equal(decodes, 0, 'nothing to decode until the bytes are in');
  assert.match(img.src, /^blob:/);
  assert.equal(pictureAddress(img), `${WORK}/catalog/previews/covers/design.light.svg`);
  img.dispatchEvent(new dom.window.Event('load'));
  await ready;
  assert.equal(decodes, 1);

  answer = () => ({ status: 404, headers: [], body: [] });
  await assert.rejects(decodeInstanceImage(document.createElement('img'), `${WORK}/catalog/previews/covers/gone.svg`));

  const plain = document.createElement('img');
  plain.decode = async () => {};
  await decodeInstanceImage(plain, 'data:image/gif;base64,R0lGODlhAQABAAAAACw=');
  assert.match(plain.src, /^data:/);
});

test('on a signed build a catalog picture is decoded from its checked address', async () => {
  const img = document.createElement('img');
  const decoded: string[] = [];
  img.decode = async () => { decoded.push(img.src); };
  await decodeInstanceImage(img, '/catalog/previews/covers/design.light.svg', async () => 'blob:https://tauri.localhost/checked');
  assert.deepEqual(decoded, ['blob:https://tauri.localhost/checked'], 'the address is on the element before decode() asks for it');
  await assert.rejects(decodeInstanceImage(document.createElement('img'), '/catalog/previews/covers/changed.svg',
    async () => { throw new Error('does not match the accepted catalog'); }), /does not match/);
});

test('a file the signed catalog checks is left to that check', () => {
  const url = `${WORK}/catalog/previews/covers/design.light.svg`;
  assert.equal(readsForPage(url), true);
  assert.equal(readsForPage(url, () => true), false);
});

test('a copy of a picture still on its way is read too', async () => {
  answer = () => ({ status: 200, headers: [['content-type', 'image/svg+xml']], body: [60] });
  const first = picture();
  setInstanceImage(first, `${WORK}/catalog/assets/copied.svg`);
  const copy = first.cloneNode() as HTMLImageElement;
  assert.equal(copy.getAttribute('src'), null);
  document.body.append(copy);
  hydrateInstanceImages(document);
  await settle();
  assert.match(copy.src, /^blob:/);
});

test('the whole page in the apps: a plain src or fetch of a catalog file carries the sign-in', async () => {
  globalThis.MutationObserver = dom.window.MutationObserver;
  const plain: string[] = [];
  window.fetch = (async (input: string) => { plain.push(String(input)); return new Response('plain'); }) as typeof fetch;
  answer = () => ({ status: 200, headers: [['content-type', 'image/svg+xml']], body: [60] });
  native(false);
  installInstanceMedia();
  await window.fetch(`${WORK}/catalog/a.svg`);
  assert.deepEqual(plain.splice(0), [`${WORK}/catalog/a.svg`], 'nothing is installed in a browser');

  native(true);
  installInstanceMedia();
  // A view writes the address, as markup and as a property.
  document.body.innerHTML = `<img class="cat-thumb" src="${WORK}/catalog/icons/one.svg" alt="">`;
  const later = picture();
  later.src = `${WORK}/catalog/icons/two.svg`;
  const elsewhere = picture();
  elsewhere.src = 'https://other.example/x.png';
  await settle();
  assert.deepEqual(requests.map(r => r.url), [`${WORK}/catalog/icons/one.svg`, `${WORK}/catalog/icons/two.svg`]);
  assert.ok(requests.every(r => new Headers(r.headers).get('cookie') === 'lw_session=mine'));
  assert.match(document.querySelector<HTMLImageElement>('.cat-thumb')!.src, /^blob:/);
  assert.match(later.src, /^blob:/);
  assert.equal(elsewhere.getAttribute('src'), 'https://other.example/x.png');

  // The page moves the element on to its own picture: the instance's is forgotten.
  later.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
  await settle();
  assert.equal(later.dataset.instanceSrc, undefined);

  requests.length = 0;
  await window.fetch(`${WORK}/catalog/icons/one.svg`);
  assert.equal(requests.length, 1, 'a download or a recolour reads the same file');
  await window.fetch(`${WORK}/api/v1/me`);
  await window.fetch(`${WORK}/catalog/a.svg`, { method: 'POST' });
  await window.fetch('https://other.example/catalog/a.svg');
  assert.equal(requests.length, 1, 'only a read of a catalog file is taken over');
  assert.equal(plain.length, 3);
});

test('the surfaces that draw team pictures go through this module', async () => {
  const { readFileSync } = await import('node:fs');
  const source = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.match(source('../components/project-asset-page.ts'), /setInstanceImage\(image, opts\.url\)/);
  assert.match(source('../components/asset-file-list.ts'), /setInstanceImage\(img, instancePath\(file\.thumbnail\)\)/);
  assert.match(source('../org/team-project-view.ts'), /hydrateInstanceImages\(grid\)/);
});

test('a request that is usually local takes the instance transport only for the instance', async (ctx) => {
  const { fetchMaybeInstance } = await import('./instance.ts');
  const plain: Array<{ url: string; cookie: string | null }> = [];
  ctx.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    plain.push({ url: String(input), cookie: new Headers(init?.headers).get('cookie') });
    return new Response('local');
  });
  await fetchMaybeInstance(`${WORK}/tools/design/styles.css`);
  assert.deepEqual(requests.map(request => request.url), [`${WORK}/tools/design/styles.css`]);
  assert.equal(new Headers(requests[0]!.headers).get('cookie'), 'lw_session=mine');
  assert.equal(plain.length, 0);
  for (const url of ['blob:https://tauri.localhost/font', 'https://fonts.example/face.woff2', '/tools/design/styles.css']) await fetchMaybeInstance(url);
  assert.equal(requests.length, 1, 'nothing else goes to the native side');
  assert.deepEqual(plain, [
    { url: 'blob:https://tauri.localhost/font', cookie: null },
    { url: 'https://fonts.example/face.woff2', cookie: null },
    { url: '/tools/design/styles.css', cookie: null },
  ]);
  // The Design tool's compiler reads its sources, images and fonts this way.
  const { readFileSync } = await import('node:fs');
  const compile = readFileSync(new URL('./design-tool-compile.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(compile, /[^.\w]fetch\(/);
  assert.equal(compile.match(/fetchMaybeInstance\(/g)?.length, 4);
});
