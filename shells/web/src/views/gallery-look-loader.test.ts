// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { loadGalleryLook, MAX_CONCURRENT_BAKED_COVERS, placeBakedCover, placeBakedCovers, pruneGalleryLoads, slideFinished } from './gallery-look-loader.ts';
import { carouselDotsMarkup } from './gallery-carousel.ts';

test('a timed-out render stays failed when it eventually resolves', async () => {
  const dom = new JSDOM(`<div class="gcar"><ol class="gcar-track"><li class="gcar-slide"><a href="#old"><img class="gcar-img"></a></li></ol>${carouselDotsMarkup(2)}</div>`);
  const gcar = dom.window.document.querySelector<HTMLElement>('.gcar')!;
  const slide = gcar.querySelector<HTMLElement>('.gcar-slide')!;
  const img = slide.querySelector('img')!;
  img.decode = async () => {};
  let finish!: (result: { thumb: string; href: string }) => void;
  await loadGalleryLook(gcar, slide, () => new Promise(resolve => { finish = resolve; }), 10);
  assert.ok(slide.classList.contains('is-failed'));
  assert.equal(gcar.querySelector('.gcar-dot')?.hasAttribute('data-look-pending'), false);
  finish({ thumb: 'late.svg', href: '#late' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(img.hasAttribute('src'), false);
  assert.equal(slide.querySelector('a')?.getAttribute('href'), '#old');
  assert.equal(slide.classList.contains('is-loaded'), false);
  dom.window.close();
});

test('a preview removed during rendering cannot paint or change its link', async () => {
  const dom = new JSDOM('<div class="gcar"><ol class="gcar-track"><li class="gcar-slide"><a href="#old"><img class="gcar-img"></a></li></ol></div>');
  const gcar = dom.window.document.querySelector<HTMLElement>('.gcar')!;
  const slide = gcar.querySelector<HTMLElement>('.gcar-slide')!;
  let finish!: (result: { thumb: string; href: string }) => void;
  const done = loadGalleryLook(gcar, slide, () => new Promise(resolve => { finish = resolve; }));
  gcar.remove();
  finish({ thumb: 'late.svg', href: '#late' });
  await done;
  assert.equal(slide.querySelector('img')?.hasAttribute('src'), false);
  assert.equal(slide.querySelector('a')?.getAttribute('href'), '#old');
  dom.window.close();
});

function bakedStrip() {
  const dom = new JSDOM(`<div class="gcar"><ol class="gcar-track"><li class="gcar-slide gcar-slide--ex" data-look-pending><a href="#old"><img class="gcar-img"></a></li><li class="gcar-slide gcar-slide--ex"><a href="#two"><img class="gcar-img"></a></li></ol>${carouselDotsMarkup(2)}</div>`);
  const gcar = dom.window.document.querySelector<HTMLElement>('.gcar')!;
  const slide = gcar.querySelector<HTMLElement>('.gcar-slide')!;
  return { dom, gcar, slide, img: slide.querySelector('img')!, fire: (type: string) => slide.querySelector('img')!.dispatchEvent(new dom.window.Event(type)) };
}

test('a baked cover goes on as a plain file and is ready when the browser has loaded it', async () => {
  const s = bakedStrip();
  let missing = 0;
  assert.equal(placeBakedCover(s.gcar, s.slide, '/catalog/previews/covers/demo.light.webp', Promise.resolve('#/tool/demo?template=cover'), () => { missing += 1; }), true);
  assert.equal(s.img.getAttribute('src'), '/catalog/previews/covers/demo.light.webp');
  assert.equal(s.img.loading, 'eager', 'a pooled, observer-gated cover must fetch once it acquires a slot');
  assert.equal(s.slide.classList.contains('is-loaded'), false, 'not ready until the file has loaded');
  s.fire('load');
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(s.slide.classList.contains('is-loaded'));
  assert.ok(s.gcar.classList.contains('has-art'));
  assert.equal(s.slide.querySelector('a')?.getAttribute('href'), '#/tool/demo?template=cover');
  assert.equal(s.gcar.querySelector('.gcar-dot')?.hasAttribute('data-look-pending'), false);
  assert.equal(missing, 0);
  s.dom.window.close();
});

test('a card the page draws first keeps its priority and is not deferred', () => {
  const s = bakedStrip();
  s.img.setAttribute('fetchpriority', 'high');
  placeBakedCover(s.gcar, s.slide, '/covers/demo.webp', Promise.resolve('#x'), () => {});
  assert.notEqual(s.img.getAttribute('loading'), 'lazy');
  s.dom.window.close();
});

test('a baked file that is gone leaves the slide empty and hands the look back', () => {
  const s = bakedStrip();
  let missing = 0;
  placeBakedCover(s.gcar, s.slide, '/covers/gone.webp', Promise.resolve('#x'), () => { missing += 1; });
  s.fire('error');
  assert.equal(s.img.hasAttribute('src'), false, 'the live render can take the slide');
  assert.equal(missing, 1);
  assert.equal(s.slide.classList.contains('is-loaded'), false);
  s.fire('load');
  assert.equal(s.slide.classList.contains('is-loaded'), false, 'a late event after the error changes nothing');
  s.dom.window.close();
});

test('a slide that already has a picture is left alone', () => {
  const s = bakedStrip();
  s.img.setAttribute('src', 'data:image/svg+xml,live');
  assert.equal(placeBakedCover(s.gcar, s.slide, '/covers/demo.webp', Promise.resolve('#x'), () => {}), false);
  assert.equal(s.img.getAttribute('src'), 'data:image/svg+xml,live');
  s.dom.window.close();
});

test('a card removed before its file loads is not marked', () => {
  const s = bakedStrip();
  placeBakedCover(s.gcar, s.slide, '/covers/demo.webp', Promise.resolve('#x'), () => {});
  s.gcar.remove();
  s.fire('load');
  assert.equal(s.slide.classList.contains('is-loaded'), false);
  s.dom.window.close();
});

test('a baked cover replaces a cover held from before a repaint', async () => {
  const { showHeldLook } = await import('./gallery-look-loader.ts');
  const s = bakedStrip();
  s.img.decode = async () => {};
  await showHeldLook(s.gcar, s.slide, 'held.svg');
  const doc = s.dom.window.document;
  const create = doc.createElement.bind(doc);
  const candidate = create('img');
  doc.createElement = () => candidate;
  assert.equal(placeBakedCover(s.gcar, s.slide, '/covers/demo.webp', Promise.resolve('#x'), () => {}), true);
  assert.equal(s.img.getAttribute('src'), 'held.svg');
  candidate.dispatchEvent(new s.dom.window.Event('load'));
  await Promise.resolve();
  assert.equal(s.slide.querySelector('img'), candidate);
  assert.equal(candidate.dataset.held, undefined);
  assert.ok(slideFinished(s.slide));
  s.dom.window.close();
});

test('a temporary cover never blocks a personal draw or replaces it when the file is late', async () => {
  for (const early of [true, false]) {
    const { dom, gcar, slide } = bakedStrip();
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    dom.window.HTMLImageElement.prototype.decode = function () {
      return this.getAttribute('src') === '/neutral.webp' ? pending : Promise.resolve();
    };
    const start = () => placeBakedCovers(
      { standIn: true, fileFor: () => '/neutral.webp' }, [gcar],
      () => ({ tool: { id: 'card' }, index: 0, look: {} }), async () => '#card',
      () => assert.fail(), new WeakSet(),
    );
    assert.equal(start(), 1);
    assert.equal(start(), 0, 'one pending request per card');
    if (early) {
      release();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(slide.querySelector('img')?.dataset.held, '');
    }
    assert.equal(slideFinished(slide), false);
    await loadGalleryLook(gcar, slide, async () => ({ thumb: 'mine.svg', href: '#personal' }));
    release();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(slide.querySelector('img')?.getAttribute('src'), 'mine.svg');
    assert.equal(slide.querySelector('a')?.getAttribute('href'), '#personal');
    assert.equal(slideFinished(slide), true);
    dom.window.close();
  }
});

test('a held cover shows at once and the new render replaces the held picture', async () => {
  const { showHeldLook } = await import('./gallery-look-loader.ts');
  const dom = new JSDOM(`<div class="gcar"><ol class="gcar-track"><li class="gcar-slide"><a href="#old"><img class="gcar-img"></a></li></ol>${carouselDotsMarkup(1)}</div>`);
  const gcar = dom.window.document.querySelector<HTMLElement>('.gcar')!;
  const slide = gcar.querySelector<HTMLElement>('.gcar-slide')!;
  const img = slide.querySelector('img')!;
  img.decode = async () => {};
  await showHeldLook(gcar, slide, 'held.svg');
  assert.equal(img.getAttribute('src'), 'held.svg');
  assert.equal(img.dataset.held, '', 'marked as a stand-in');
  // A slide with a finished picture is left alone; a held picture is not finished.
  dom.window.HTMLImageElement.prototype.decode = async () => {};
  await loadGalleryLook(gcar, slide, async () => ({ thumb: 'fresh.svg', href: '#fresh' }));
  assert.equal(slide.querySelector('img')?.getAttribute('src'), 'fresh.svg');
  assert.equal(slide.querySelector('img')?.dataset.held, undefined);
  assert.equal(slide.querySelector('a')?.getAttribute('href'), '#fresh');
  await loadGalleryLook(gcar, slide, async () => ({ thumb: 'again.svg', href: '#again' }));
  assert.equal(slide.querySelector('img')?.getAttribute('src'), 'fresh.svg', 'a finished picture is not drawn twice');
  dom.window.close();
});

test('a valid held cover survives a failed refresh with Retry', async () => {
  const { showHeldLook } = await import('./gallery-look-loader.ts');
  const dom = new JSDOM(`<div class="gcar"><ol class="gcar-track"><li class="gcar-slide"><a href="#old"><img class="gcar-img"></a></li></ol>${carouselDotsMarkup(1)}</div>`);
  const gcar = dom.window.document.querySelector<HTMLElement>('.gcar')!;
  const slide = gcar.querySelector<HTMLElement>('.gcar-slide')!;
  const img = slide.querySelector('img')!;
  img.decode = async () => {};
  await showHeldLook(gcar, slide, 'held.svg');
  let retries = 0;
  await loadGalleryLook(gcar, slide, async () => { throw new Error('no render'); }, 100, () => { retries++; });
  assert.equal(img.getAttribute('src'), 'held.svg');
  assert.ok(slide.classList.contains('is-loaded'));
  slide.querySelector('button')!.click();
  assert.equal(retries, 1);
  dom.window.close();
});

test('a late render cannot clear or replace a baked cover that arrived while it was waiting', async () => {
  for (const result of ['success', 'failure', 'timeout']) {
    const s = bakedStrip();
    let finish!: (value: { thumb: string; href: string }) => void;
    let fail!: (error: Error) => void;
    const pending = new Promise<{ thumb: string; href: string }>((resolve, reject) => { finish = resolve; fail = reject; });
    const live = loadGalleryLook(s.gcar, s.slide, () => pending, result === 'timeout' ? 5 : 1000);
    placeBakedCover(s.gcar, s.slide, '/covers/design.webp', Promise.resolve('#baked'), () => assert.fail());
    s.fire('load');
    if (result === 'failure') fail(new Error('Could not draw'));
    else if (result === 'success') finish({ thumb: 'live.svg', href: '#live' });
    await live;
    finish({ thumb: 'late.svg', href: '#late' });
    await Promise.resolve();
    assert.equal(s.img.getAttribute('src'), '/covers/design.webp', result);
    assert.equal(s.slide.classList.contains('is-loaded'), true, result);
    assert.equal(s.slide.classList.contains('is-failed'), false, result);
    assert.equal(s.slide.querySelector('a')?.getAttribute('href'), '#baked', result);
    s.dom.window.close();
  }
});

test('placeBakedCovers bounds concurrent cover loads, prioritizes eager cards, and drains every queued cover and fallback', async () => {
  const cardsMarkup = Array.from({ length: 8 }, (_, idx) => {
    const prio = idx === 4 || idx === 5 ? ' fetchpriority="high"' : '';
    return `<div class="gcar" data-tool="tool-${idx}"><ol class="gcar-track"><li class="gcar-slide gcar-slide--ex" data-look-pending><a href="#old-${idx}"><img class="gcar-img"${prio}></a></li></ol>${carouselDotsMarkup(1)}</div>`;
  }).join('');
  const dom = new JSDOM(`<div class="grid">${cardsMarkup}</div>`);
  const cars = Array.from(dom.window.document.querySelectorAll<HTMLElement>('.gcar'));
  const imgs = cars.map((c) => c.querySelector<HTMLImageElement>('.gcar-img')!);
  const slides = cars.map((c) => c.querySelector<HTMLElement>('.gcar-slide--ex')!);
  const missing: string[] = [];

  const baked = {
    context: 'demo-ctx',
    fileFor: (tool: { id: string }) => `/catalog/previews/covers/${tool.id}.light.webp`,
  };
  const scheduled = new WeakSet(slides);
  const placed = placeBakedCovers(
    baked,
    cars,
    (gcar) => ({ tool: { id: gcar.dataset.tool! }, look: { templateId: 'cover' }, index: 0 }),
    (target) => Promise.resolve(`#/tool/${target.tool.id}?template=cover`),
    (gcar) => {
      assert.equal(scheduled.has(gcar.querySelector<HTMLElement>('.gcar-slide--ex')!), false);
      missing.push(gcar.dataset.tool!);
    },
    scheduled,
  );

  assert.equal(placed, 8);
  for (const slide of slides) assert.equal(slideFinished(slide), true, 'queued covers hold their slides against live renders');

  // Eager cards (4 and 5) plus the first two lazy cards (0 and 1) occupy the 4 active slots.
  const activeIndices = () => imgs.map((img, i) => (img.hasAttribute('src') ? i : -1)).filter((i) => i >= 0);
  assert.equal(MAX_CONCURRENT_BAKED_COVERS, 4);
  assert.deepEqual(activeIndices(), [0, 1, 4, 5]);
  assert.equal(imgs[2]!.hasAttribute('src'), false);
  assert.equal(imgs[3]!.hasAttribute('src'), false);
  assert.equal(imgs[6]!.hasAttribute('src'), false);
  assert.equal(imgs[7]!.hasAttribute('src'), false);

  // Detach queued card 2 before its turn arrives so the drain skips detached cards cleanly.
  cars[2]!.remove();

  // Add a late eager card while all 4 slots are busy; the eager card jumps ahead of lazy cards 3, 6, 7.
  dom.window.document.querySelector('.grid')!.insertAdjacentHTML(
    'beforeend',
    `<div class="gcar" data-tool="tool-8"><ol class="gcar-track"><li class="gcar-slide gcar-slide--ex" data-look-pending><a href="#old-8"><img class="gcar-img" fetchpriority="high"></a></li></ol>${carouselDotsMarkup(1)}</div>`,
  );
  const lateCar = dom.window.document.querySelector<HTMLElement>('[data-tool="tool-8"]')!;
  const lateSlide = lateCar.querySelector<HTMLElement>('.gcar-slide--ex')!;
  const lateImg = lateCar.querySelector<HTMLImageElement>('.gcar-img')!;
  assert.equal(placeBakedCover(lateCar, lateSlide, '/catalog/previews/covers/tool-8.light.webp', Promise.resolve('#/tool/tool-8'), () => { missing.push('tool-8'); }), true);
  assert.equal(lateImg.hasAttribute('src'), false, 'late eager card queues while 4 slots are active');

  // Completing card 4 starts the late eager card (tool-8) ahead of lazy card 3.
  imgs[4]!.dispatchEvent(new dom.window.Event('load'));
  assert.equal(lateImg.getAttribute('src'), '/catalog/previews/covers/tool-8.light.webp');
  assert.equal(imgs[3]!.hasAttribute('src'), false);

  // Failing card 5 hands tool-5 to renderLive (onMissing), skips detached card 2, and starts card 3.
  imgs[5]!.dispatchEvent(new dom.window.Event('error'));
  assert.deepEqual(missing, ['tool-5']);
  assert.equal(imgs[2]!.hasAttribute('src'), false);
  assert.equal(imgs[3]!.getAttribute('src'), '/catalog/previews/covers/tool-3.light.webp');

  // Drain the remaining active and queued covers (0, 1, 8, 3 -> starts 6, 7; fail 7 to verify queued onMissing).
  imgs[0]!.dispatchEvent(new dom.window.Event('load'));
  assert.equal(imgs[6]!.getAttribute('src'), '/catalog/previews/covers/tool-6.light.webp');
  imgs[1]!.dispatchEvent(new dom.window.Event('load'));
  assert.equal(imgs[7]!.getAttribute('src'), '/catalog/previews/covers/tool-7.light.webp');

  lateImg.dispatchEvent(new dom.window.Event('load'));
  imgs[3]!.dispatchEvent(new dom.window.Event('load'));
  imgs[6]!.dispatchEvent(new dom.window.Event('load'));
  imgs[7]!.dispatchEvent(new dom.window.Event('error'));
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(missing, ['tool-5', 'tool-7']);
  for (const idx of [0, 1, 3, 4, 6]) {
    assert.equal(slides[idx]!.classList.contains('is-loaded'), true, `card ${idx} loaded`);
    assert.equal(slides[idx]!.querySelector('a')?.getAttribute('href'), `#/tool/tool-${idx}?template=cover`);
  }
  assert.equal(lateSlide.classList.contains('is-loaded'), true);
  assert.equal(imgs[7]!.hasAttribute('src'), false, 'failed queued cover clears src for live fallback');
  dom.window.close();
});


test('scrolling past waiting covers frees the next slot and lets those cards rejoin later', async () => {
  const s = bakedStrip();
  const doc = s.dom.window.document;
  const cards = Array.from({ length: 13 }, () => {
    const card = s.gcar.cloneNode(true) as HTMLElement;
    doc.body.append(card);
    const slide = card.querySelector<HTMLElement>('.gcar-slide')!;
    const img = slide.querySelector('img')!;
    return { card, slide, img };
  });
  const request = (i: number) => {
    const { card, slide } = cards[i]!;
    return placeBakedCover(card, slide, '/cover/' + i, Promise.resolve('#tool'), () => assert.fail('cancellation is not a missing file'));
  };
  for (let i = 0; i < 12; i++) assert.equal(request(i), true);
  const distant = new WeakSet(cards.slice(0, 12).map(({ card }) => card));
  pruneGalleryLoads(doc, distant);
  assert.equal(cards.filter(({ img }) => img.hasAttribute('src')).length, 4, 'active loads are left alone');
  assert.equal(slideFinished(cards[4]!.slide), false, 'the cancelled slide is available again');
  assert.equal(request(12), true);
  assert.equal(cards[12]!.img.hasAttribute('src'), false);
  const finish = (i: number) => cards[i]!.img.dispatchEvent(new s.dom.window.Event('load'));
  finish(0);
  assert.equal(cards[12]!.img.getAttribute('src'), '/cover/12', 'the first free slot serves the new viewport');
  distant.delete(cards[4]!.card);
  assert.equal(request(4), true);
  finish(1);
  assert.equal(cards[4]!.img.getAttribute('src'), '/cover/4');
  for (const i of [2, 3, 4, 12]) finish(i);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(cards[4]!.slide.classList.contains('is-loaded'), true);
  s.dom.window.close();
});

test('a verified eager cover can return from a retired grid without waiting for a second load', async () => {
  const s = bakedStrip();
  const file = '/catalog/previews/covers/demo.light.webp';
  const doc = s.dom.window.document;
  const scheduled = new WeakSet<HTMLElement>();
  s.img.setAttribute('fetchpriority', 'high');
  const next = s.gcar.cloneNode(true) as HTMLElement;
  const place = (car: HTMLElement, restore: boolean, version = '1', url = file) =>
    placeBakedCovers({ fileFor: () => url }, [car],
      () => ({ tool: { id: 'demo', version }, index: 0, look: {} }),
      async () => restore ? '#return' : '#first', () => assert.fail('unexpected fallback'), scheduled, restore);
  assert.equal(place(s.gcar, false), 1);
  Object.defineProperties(s.img, { complete: { value: true }, naturalWidth: { value: 240 } });
  s.fire('load');
  await new Promise(resolve => setImmediate(resolve));
  doc.body.append(next);
  assert.equal(place(next, true), 0, 'a connected card keeps its picture');
  s.gcar.remove();
  assert.equal(place(next, true), 0, 'temporarily detached folders keep their pictures');
  s.gcar.setAttribute('data-retired', '');
  assert.equal(place(next, true, '2'), 0);
  assert.equal(place(next, true, '1', '/new.webp'), 0);
  assert.equal(next.querySelector('img')?.hasAttribute('src'), false);
  assert.equal(place(next, true), 1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(next.querySelector('img'), s.img);
  assert.equal(next.querySelector('a')?.getAttribute('href'), '#return');
  assert.ok(next.querySelector('.is-loaded'));
  s.dom.window.close();
});

test('a stalled baked cover times out, clears its src, calls onMissing, and frees the pool slot', async () => {
  const s = bakedStrip();
  const doc = s.dom.window.document;
  const cards = Array.from({ length: MAX_CONCURRENT_BAKED_COVERS + 1 }, (_, idx) => {
    const card = s.gcar.cloneNode(true) as HTMLElement;
    card.dataset.tool = `stall-${idx}`;
    doc.body.append(card);
    return {
      card,
      slide: card.querySelector<HTMLElement>('.gcar-slide')!,
      img: card.querySelector<HTMLImageElement>('.gcar-img')!,
    };
  });
  const missing: string[] = [];
  for (let i = 0; i < MAX_CONCURRENT_BAKED_COVERS; i += 1) {
    assert.equal(placeBakedCover(cards[i]!.card, cards[i]!.slide, `/cover/${i}`, Promise.resolve('#t'), () => { missing.push(`stall-${i}`); }, undefined, false, i === 0 ? 15 : 5_000), true);
  }
  assert.equal(placeBakedCover(cards[4]!.card, cards[4]!.slide, '/cover/4', Promise.resolve('#t'), () => { missing.push('stall-4'); }, undefined, false, 5_000), true);
  assert.equal(cards[4]!.img.hasAttribute('src'), false, 'queued while all 4 slots are active');

  await new Promise(resolve => setTimeout(resolve, 40));
  assert.deepEqual(missing, ['stall-0']);
  assert.equal(cards[0]!.img.hasAttribute('src'), false);
  assert.equal(cards[4]!.img.getAttribute('src'), '/cover/4', 'freed slot drains the waiting card');
  for (let i = 1; i <= 4; i += 1) cards[i]!.img.dispatchEvent(new s.dom.window.Event('load'));
  await new Promise(resolve => setImmediate(resolve));
  s.dom.window.close();
});
