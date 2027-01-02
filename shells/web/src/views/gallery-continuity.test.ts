// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { galleryPreviewLooks, heldGalleryLook, storedGalleryLook } from '../lib/gallery-preview.ts';
import { previewSeams } from '../lib/featured-render.ts';
import { previewRecipeKey } from '../lib/preview-recipe.ts';
import { objectUrlCount, objectUrlFor, retainPreviewImages, revokeAllObjectUrls, srcStillLive } from '../lib/preview-urls.ts';
import { resetPreviews, setPreviewPrincipal, setPreviewWorkspace } from '../lib/preview-scope.ts';
import { loadGalleryLook, placeBakedCover, readStoredLook, showHeldLook } from './gallery-look-loader.ts';
import { reconcileSlides, targetSlide } from './gallery-poster.ts';
import { cardMarkup } from './gallery-tiles.ts';

const tool = {
  id: 'poster', name: 'Poster', version: '1', formats: ['svg'],
  templates: [
    { id: 'night', name: 'Night', galleryTheme: 'dark' as const },
    { id: 'day', name: 'Day', galleryTheme: 'light' as const },
    { id: 'plain', name: 'Plain' },
  ],
};
const entry = { ...tool, examples: galleryPreviewLooks(tool) };

function fixture() {
  const dom = new JSDOM('<body></body>', { url: 'https://example.test' });
  const doc = dom.window.document;
  const make = (dark: boolean) => {
    const node = doc.createElement('div');
    node.innerHTML = cardMarkup(entry, undefined, [], dark);
    return node.querySelector<HTMLElement>('.gcar')!;
  };
  const car = make(false);
  doc.body.append(car);
  const slide = car.querySelector<HTMLElement>('.gcar-slide')!;
  dom.window.HTMLImageElement.prototype.decode = async () => {};
  return { dom, doc, car, slide, make };
}

test('rapid changes only commit the last decoded example, with its original index, name and route', async () => {
  const { dom, car, slide, make } = fixture();
  await loadGalleryLook(car, slide, async () => ({ thumb: 'day.svg', href: '#day' }));
  const dot = car.querySelector<HTMLButtonElement>('.gcar-dot')!;
  dot.focus();
  const pending = [];
  for (let i = 0; i < 11; i++) {
    reconcileSlides(car, make(i % 2 === 0));
    assert.equal(slide.dataset.exIndex, '1');
    assert.equal(slide.querySelector('a')!.title, 'Day');
    assert.equal(slide.querySelector('a')!.hash, '#day');
    assert.equal(slide.querySelector('img')!.getAttribute('src'), 'day.svg');
    assert.equal(dom.window.document.activeElement, dot);
    if (i % 2) continue;
    assert.equal(targetSlide(slide).dataset.exIndex, '0');
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    dom.window.HTMLImageElement.prototype.decode = () => gate;
    const done = loadGalleryLook(car, slide, async () => ({ thumb: 'night' + i, href: '#night' + i }));
    await Promise.resolve();
    pending.push({ release, done });
  }
  for (const { release, done } of pending.reverse()) { release(); await done; }
  assert.equal(slide.dataset.exIndex, '0');
  assert.equal(slide.querySelector('img')!.getAttribute('src'), 'night10');
  assert.equal(slide.querySelector('a')!.title, 'Night');
  assert.equal(slide.querySelector('a')!.hash, '#night10');
  assert.equal(dom.window.document.activeElement, dot);
  dom.window.close();
});

test('a completed baked image needs no second load event and removes both listeners', async () => {
  const { dom, car, slide } = fixture();
  const img = slide.querySelector('img')!;
  Object.defineProperties(img, { complete: { value: true }, naturalWidth: { value: 120 } });
  const removed: string[] = [];
  const remove = img.removeEventListener.bind(img);
  img.removeEventListener = (type: string, listener: EventListenerOrEventListenerObject, opts?: boolean | EventListenerOptions) => { removed.push(type); remove(type, listener, opts); };
  placeBakedCover(car, slide, 'day.svg', Promise.resolve('#day'), () => assert.fail());
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(slide.classList.contains('is-loaded'));
  assert.deepEqual(removed, ['load', 'error']);
  dom.window.close();
});

test('a revoked warm URL and bad stored bytes allow a fresh draw, even offline', async () => {
  const { dom, car, slide } = fixture();
  dom.window.HTMLImageElement.prototype.decode = async function () {
    if (!this.src.endsWith('fresh.svg')) throw new Error('missing');
  };
  await showHeldLook(car, slide, 'blob:gone');
  assert.ok(!slide.querySelector('img')!.hasAttribute('src'));
  assert.equal(await readStoredLook(car, slide, async () => 'bad.svg', async () => '#bad'), false);
  await loadGalleryLook(car, slide, async () => ({ thumb: 'fresh.svg', href: '#fresh' }));
  assert.ok(slide.classList.contains('is-loaded'));
  assert.equal(slide.querySelector('a')!.hash, '#fresh');
  dom.window.close();
});

test('a shared URL survives eviction until both consumers leave and cache clear overrides a lease', async () => {
  const { dom, doc, car } = fixture();
  const unwatch = retainPreviewImages(doc.body);
  const [a, b] = car.querySelectorAll('img');
  const src = objectUrlFor('shared', new Blob(['test']));
  a!.src = b!.src = src;
  await Promise.resolve();
  for (let i = 0; i < 1000; i++) objectUrlFor(String(i), new Blob(['test']));
  assert.ok(objectUrlCount() <= 601);
  a!.remove();
  await Promise.resolve();
  assert.ok(srcStillLive(src));
  b!.remove();
  await Promise.resolve();
  assert.ok(!srcStillLive(src));
  b!.src = objectUrlFor('shared', new Blob(['test']));
  car.append(b!);
  await Promise.resolve();
  resetPreviews();
  assert.equal(objectUrlCount(), 0);
  unwatch();
  dom.window.close();
});

test('remount reuses only a live URL for the same recipe, version and account', async t => {
  const host = { profile: { get: async () => ({}) } } as unknown as Parameters<typeof storedGalleryLook>[0];
  const look = { values: { name: 'Day' } };
  const src = objectUrlFor('stored', new Blob(['test']));
  t.mock.method(previewSeams, 'cached', async () => src);
  assert.equal(await storedGalleryLook(host, entry, 1, look), src);
  assert.equal(await heldGalleryLook(host, entry, 1, look), src);
  assert.equal(await heldGalleryLook(host, entry, 0, look), null);
  assert.equal(await heldGalleryLook(host, { ...entry, version: '2' }, 1, look), null);
  assert.equal(await heldGalleryLook(host, entry, 1, { values: {} }), null);
  revokeAllObjectUrls();
  assert.equal(await heldGalleryLook(host, entry, 1, look), null);
  const recipe = { tool: 'poster', values: {}, context: 'one' };
  const before = await previewRecipeKey(recipe);
  setPreviewPrincipal('another');
  const account = await previewRecipeKey(recipe);
  assert.notEqual(before, account);
  setPreviewWorkspace('https://another.example');
  assert.notEqual(account, await previewRecipeKey(recipe));
  setPreviewWorkspace('');
});

test('deck decode leases survive eviction and transfer to mounted pages before release', async t => {
  const { hydratePaged } = await import('./gallery-paged-deck.ts');
  const { dom, doc, car } = fixture();
  const stop = retainPreviewImages(doc.body);
  t.after(() => { stop(); dom.window.close(); resetPreviews(); });
  const src = objectUrlFor('page', new Blob(['page']));
  t.mock.method(previewSeams, 'pageCount', async () => 1);
  t.mock.method(previewSeams, 'cached', async () => src);
  dom.window.HTMLImageElement.prototype.decode = async () => {
    for (let i = 0; i < 800; i++) objectUrlFor('page' + i, new Blob(['test']));
    assert.ok(srcStillLive(src));
  };
  const host = {} as Parameters<typeof hydratePaged>[0];
  assert.ok(await hydratePaged(host, car, 'book', tool, { storedOnly: true }));
  assert.equal(car.querySelector('img')?.src, src);
  assert.ok(srcStillLive(src));
  car.remove();
  await Promise.resolve();
  assert.ok(!srcStillLive(src));
});

test('corrupt stored pages are forgotten and a fresh draw skips the stored set', async t => {
  const { hydratePaged } = await import('./gallery-paged-deck.ts');
  const { dom, car } = fixture();
  t.after(() => { dom.window.close(); resetPreviews(); });
  const bad = objectUrlFor('bad', new Blob(['bad']));
  const reads = t.mock.method(previewSeams, 'pageCount', async () => 1);
  t.mock.method(previewSeams, 'cached', async () => bad);
  t.mock.method(previewSeams, 'renderPages', async () => [{}]);
  t.mock.method(previewSeams, 'store', async () => 'fresh.svg');
  dom.window.HTMLImageElement.prototype.decode = async function () {
    if (this.src === bad) throw new Error('bad bytes');
  };
  const host = {} as Parameters<typeof hydratePaged>[0];
  assert.equal(await hydratePaged(host, car, 'book', tool, { storedOnly: true }), false);
  assert.ok(!srcStillLive(bad));
  assert.ok(await hydratePaged(host, car, 'book', tool, { fresh: true }));
  assert.equal(reads.mock.callCount(), 1);
  assert.equal(car.querySelector('img')?.getAttribute('src'), 'fresh.svg');
});

test('only a grid stand-in can bridge a theme change, with the same brand and profile', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const dom = new JSDOM();
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  t.after(() => {
    resetPreviews();
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
    dom.window.close();
  });
  let brand = 'one', name = 'Alex', reads = 0;
  const host = {
    profile: { get: async () => { reads++; return { useDetails: true, firstname: name }; } },
    tokens: { active: async () => ({ id: brand }), get: async () => undefined },
  } as unknown as Parameters<typeof storedGalleryLook>[0];
  const plain = { values: {} };
  const ink = { values: {}, theme: 'light' as const };
  const theme = document.documentElement.dataset;
  theme.theme = 'light';
  t.mock.method(previewSeams, 'cached', async () => 'poster.svg');
  await storedGalleryLook(host, entry, 0, plain, true);
  await storedGalleryLook(host, entry, 1, ink, true);
  theme.theme = 'dark';
  assert.equal(await heldGalleryLook(host, entry, 0, plain), null);
  assert.equal(await heldGalleryLook(host, entry, 1, ink, true), null);
  const borrow = () => heldGalleryLook(host, entry, 0, plain, true);
  reads = 0;
  assert.equal(await borrow(), 'poster.svg');
  const single = reads;
  reads = 0;
  assert.deepEqual(await Promise.all([borrow(), borrow()]), ['poster.svg', 'poster.svg']);
  assert.equal(reads, single, 'one context read for a synchronous mount');
  brand = 'two';
  assert.equal(await borrow(), null);
  brand = 'one';
  name = 'Sam';
  assert.equal(await borrow(), null);
  name = 'Alex';
  resetPreviews();
  assert.equal(await borrow(), null);
});

test('switching between dark and brand keeps exact held looks including theme-specific ink', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const dom = new JSDOM();
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  t.after(() => {
    resetPreviews();
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
    dom.window.close();
  });
  const host = {
    profile: { get: async () => ({}) },
    tokens: { active: async () => ({ id: 'brand-pack' }), get: async () => undefined },
  } as unknown as Parameters<typeof storedGalleryLook>[0];
  const inkDark = { values: {}, theme: 'dark' as const };
  const theme = document.documentElement.dataset;
  theme.theme = 'dark';
  t.mock.method(previewSeams, 'cached', async () => 'night.svg');
  await storedGalleryLook(host, entry, 0, inkDark, true);
  theme.theme = 'brand';
  assert.equal(await heldGalleryLook(host, entry, 0, inkDark), 'night.svg');
  assert.equal(await storedGalleryLook(host, entry, 0, inkDark, true), 'night.svg');
  theme.theme = 'light';
  assert.equal(await heldGalleryLook(host, entry, 0, inkDark), null);
});
