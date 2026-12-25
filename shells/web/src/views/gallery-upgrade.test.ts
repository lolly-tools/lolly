// SPDX-License-Identifier: MPL-2.0
/**
 * Tests for in-place gallery slim-to-full upgrade and non-blocking revealCards:
 *   - upgradeMountedGallery patches tool metadata (name, description, format,
 *     template chip, preview carousel) in place without wiping viewEl or
 *     replacing live .gtile article nodes
 *   - upgradeMountedGallery returns false when the tool set changes structurally
 *     (added/removed/reordered tool or category change) so boot falls back to
 *     a forced re-mount
 *   - revealCards observes tiles through IntersectionObserver without calling
 *     getBoundingClientRect() synchronously after masonry.innerHTML
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="view"></div></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Event = dom.window.Event;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.AbortController = dom.window.AbortController;
globalThis.AbortSignal = dom.window.AbortSignal;
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => setTimeout(() => cb(0), 0)) as unknown as typeof globalThis.requestAnimationFrame;
globalThis.cancelAnimationFrame = ((id: number) => clearTimeout(id)) as unknown as typeof globalThis.cancelAnimationFrame;
globalThis.matchMedia = (() => ({
  matches: false,
  media: '',
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent: () => false,
})) as unknown as typeof globalThis.matchMedia;

// Track IntersectionObserver registrations and assert zero sync getBoundingClientRect calls.
let observedElements: Element[] = [];
class FakeIntersectionObserver {
  private cb: IntersectionObserverCallback;
  constructor(cb: IntersectionObserverCallback) { this.cb = cb; }
  observe(el: Element) { observedElements.push(el); }
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] { return []; }
  root = null;
  rootMargin = '';
  thresholds = [0];
  trigger(entries: Array<{ target: Element; isIntersecting: boolean; top: number; left: number }>) {
    this.cb(entries.map(e => ({
      target: e.target,
      isIntersecting: e.isIntersecting,
      boundingClientRect: { top: e.top, left: e.left, bottom: e.top + 100, right: e.left + 100, width: 100, height: 100, x: e.left, y: e.top, toJSON() {} },
    } as unknown as IntersectionObserverEntry)), this as unknown as IntersectionObserver);
  }
}
globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof globalThis.IntersectionObserver;

const { mountGallery, upgradeMountedGallery } = await import('./gallery.ts');

function fakeHost() {
  return {
    capabilities: ['export'],
    state: {
      list: async () => [],
      sizes: async () => ({}),
      load: async () => null,
      save: async () => {},
      delete: async () => {},
    },
    profile: {
      get: async () => ({ firstname: 'Test', favourites: [] }),
      save: async () => {},
    },
    assets: {
      list: async () => [],
      get: async () => null,
    },
    log() {},
  };
}

test('upgradeMountedGallery patches slim tiles in place without replacing viewEl or .gtile nodes, and revealCards avoids sync getBoundingClientRect', async () => {
  const viewEl = document.getElementById('view')!;
  viewEl.innerHTML = '';
  observedElements = [];

  // Spy on HTMLElement.prototype.getBoundingClientRect during mount.
  let syncRectCalls = 0;
  const origRect = dom.window.HTMLElement.prototype.getBoundingClientRect;
  dom.window.HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    if (this.classList?.contains('gtile')) syncRectCalls++;
    return origRect.call(this);
  };

  try {
    const win = window as unknown as { __toolIndex?: unknown; __toolIndexSlim?: unknown };
    delete win.__toolIndex;
    win.__toolIndexSlim = {
      tools: [
        {
          id: 'poster',
          name: 'Poster',
          description: 'Make a poster',
          category: 'designer',
          status: 'official',
          icon: '<svg></svg>',
        },
        {
          id: 'badge',
          name: 'Badge',
          description: 'Make a badge',
          category: 'event',
          status: 'official',
          icon: '<svg></svg>',
        },
      ],
    };

    await mountGallery(viewEl, fakeHost() as unknown as Parameters<typeof mountGallery>[1]);

    // revealCards must not call getBoundingClientRect synchronously on .gtile nodes.
    assert.equal(syncRectCalls, 0, 'revealCards must not force sync layout via getBoundingClientRect on .gtile');
    assert.ok(observedElements.some(el => el.classList.contains('gtile')), 'revealCards observes .gtile nodes via IntersectionObserver');

    const galleryRootBefore = viewEl.querySelector('.gallery');
    const posterTileBefore = viewEl.querySelector<HTMLElement>('.gtile[data-tool-id="poster"]');
    const badgeTileBefore = viewEl.querySelector<HTMLElement>('.gtile[data-tool-id="badge"]');
    assert.ok(galleryRootBefore && posterTileBefore && badgeTileBefore);
    assert.equal(posterTileBefore.querySelector('.gcar'), null, 'slim paint has no carousel yet');
    assert.equal(posterTileBefore.querySelector<HTMLElement>('.gtile-tpl')?.hidden, true, 'slim paint hides template chip');

    // Now full index arrives with localized name, formats, templates, and examples.
    win.__toolIndex = {
      tools: [
        {
          id: 'poster',
          name: 'Cartel',
          description: 'Crea un cartel',
          en: { name: 'Poster', description: 'Make a poster' },
          category: 'designer',
          status: 'official',
          icon: '<svg></svg>',
          formats: ['png', 'pdf'],
          templates: [{ id: 't1', name: 'Event' }, { id: 't2', name: 'A4' }],
          examples: [{ label: 'Default', values: { title: 'Hi' } }],
        },
        {
          id: 'badge',
          name: 'Badge',
          description: 'Make a badge',
          category: 'event',
          status: 'official',
          icon: '<svg></svg>',
          formats: ['svg'],
          anim: '/tools/badge/card.webm',
        },
      ],
    };

    const upgraded = upgradeMountedGallery(viewEl);
    assert.equal(upgraded, true, 'same tool set must upgrade in place');

    // Exact same DOM nodes survived (no viewEl.innerHTML wipe).
    assert.equal(viewEl.querySelector('.gallery'), galleryRootBefore);
    assert.equal(viewEl.querySelector('.gtile[data-tool-id="poster"]'), posterTileBefore);
    assert.equal(viewEl.querySelector('.gtile[data-tool-id="badge"]'), badgeTileBefore);

    // Metadata patched in place.
    assert.equal(posterTileBefore.querySelector('.gtile-name')?.textContent, 'Cartel');
    assert.equal(posterTileBefore.querySelector('.gtile-desc')?.textContent, 'Crea un cartel');
    assert.ok(posterTileBefore.querySelector('.tile-col[data-col="format"]')?.textContent?.includes('PNG'));
    assert.equal(posterTileBefore.querySelector<HTMLElement>('.gtile-tpl')?.hidden, false);
    assert.ok(posterTileBefore.querySelector('.gcar'), 'placeholder visual upgraded to .gcar carousel');
    assert.equal(posterTileBefore.classList.contains('gtile--has-preview'), true);
    const badgeSlide = badgeTileBefore.querySelector<HTMLElement>('.gcar-slide');
    assert.equal(badgeSlide?.dataset.motion, 'video', 'slim-to-full upgrade preserves catalog video preview');
    assert.equal(badgeSlide?.dataset.motionSrc, '/tools/badge/card.webm');
    assert.ok(badgeSlide?.querySelector('[data-motion-play]'), 'upgraded video tile gets Play preview control');

    // Structural change (new tool added) must return false so boot falls back to forced re-mount.
    win.__toolIndex = {
      tools: [
        ...(win.__toolIndex as { tools: unknown[] }).tools,
        { id: 'flyer', name: 'Flyer', description: 'Make a flyer', category: 'designer', status: 'official' },
      ],
    };
    assert.equal(upgradeMountedGallery(viewEl), false, 'added tool requires forced re-mount');
  } finally {
    dom.window.HTMLElement.prototype.getBoundingClientRect = origRect;
    (viewEl as HTMLElement & { _cleanup?: () => void })._cleanup?.();
  }
});

test('scope loss clears a mounted poster synchronously and rejects an outstanding decode', async () => {
  const { loadGalleryLook, showHeldLook } = await import('./gallery-look-loader.ts');
  const { setPreviewPrincipal, setPreviewPolicy } = await import('../lib/preview-scope.ts');
  const { _setBaseForTests } = await import('../lib/instance.ts');
  const { noteCatalogRefused, resetCatalogAccessForTests } = await import('../lib/catalog-access.ts');
  const { clearPreviewCache } = await import('../lib/preview-cache.ts');
  const view = document.getElementById('view')! as HTMLElement & { _cleanup?: () => void };
  const win = window as unknown as { __toolIndex?: unknown };
  win.__toolIndex = { tools: [{ id: 'poster', name: 'Poster', category: 'designer', formats: ['svg'] }] };
  setPreviewPolicy('allowed');
  try {
    for (const revoke of [
      () => setPreviewPolicy('restricted'), () => setPreviewPrincipal('member'),
      () => setPreviewPrincipal('other'), () => setPreviewPrincipal(''),
      () => _setBaseForTests('https://other.example'), clearPreviewCache, noteCatalogRefused,
    ]) {
      await mountGallery(view, fakeHost() as unknown as Parameters<typeof mountGallery>[1]);
      const car = view.querySelector<HTMLElement>('.gcar')!;
      const slide = car.querySelector<HTMLElement>('.gcar-slide')!;
      dom.window.HTMLImageElement.prototype.decode = async () => {};
      await showHeldLook(car, slide, 'old.svg', '#old');
      assert.ok(car.querySelector('.is-loaded img[src]'));
      let release!: () => void;
      const gate = new Promise<void>(resolve => { release = resolve; });
      dom.window.HTMLImageElement.prototype.decode = () => gate;
      const pending = loadGalleryLook(car, slide, async () => ({ thumb: 'late.svg', href: '#late' }));
      await Promise.resolve();
      const cleared = revoke();
      assert.equal(view.querySelector('.gcar img[src]'), null);
      release();
      await Promise.all([pending, cleared]);
      assert.equal(view.querySelector('.gcar img[src], a[href="#late"]'), null);
      view._cleanup?.();
    }
  } finally {
    view._cleanup?.();
    resetCatalogAccessForTests();
    _setBaseForTests('');
  }
});

test('returning to Tools keeps saved work in History without a Resume or Browse row', async () => {
  const view = document.getElementById('view')! as HTMLElement & { _cleanup?: () => void };
  const win = window as unknown as { __toolIndex?: unknown };
  const previous = win.__toolIndex;
  win.__toolIndex = { tools: [{ id: 'darkroom', name: 'Darkroom', category: 'designer', formats: ['png'] }] };
  const host = fakeHost();
  const saved = {
    slot: 'darkroom:photo', toolId: 'darkroom', label: 'Darkroom', accountScope: 'local',
    updatedAt: '2026-12-20T12:00:00Z',
  };
  try {
    await mountGallery(view, {
      ...host, state: { ...host.state, list: async () => [saved] },
    } as unknown as Parameters<typeof mountGallery>[1]);
    assert.equal(view.querySelector('.history-fab-count')?.textContent, '1');
    assert.ok(view.querySelector('.tool-masonry .gtile[data-tool-id="darkroom"]'));
    assert.equal(view.querySelector('.first-minute-card, [data-resume-card], [data-browse-gallery]'), null);
    assert.equal(view.querySelector('.welcome-hero'), null);
  } finally {
    view._cleanup?.();
    win.__toolIndex = previous;
  }
});
