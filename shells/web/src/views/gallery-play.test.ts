// SPDX-License-Identifier: MPL-2.0
/**
 * Gallery playful controls + gallery-to-Projects integration tests:
 * pointer drag, touch options/long-press, keyboard contextual strip, Open + Undo,
 * cancelled mid-gesture, denied/failed drop focus return, and return from editor.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/views/gallery-play.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://lolly.tools/#/tools',
  pretendToBeVisual: true,
});
for (const key of [
  'window', 'document', 'HTMLElement', 'HTMLButtonElement', 'ShadowRoot',
  'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent',
  'localStorage', 'sessionStorage', 'getComputedStyle',
  'requestAnimationFrame', 'cancelAnimationFrame',
] as const) {
  Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
}

class FakePointerEvent extends dom.window.MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  constructor(type: string, init: MouseEventInit & { pointerId?: number; pointerType?: string; isPrimary?: boolean } = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? 'mouse';
    this.isPrimary = init.isPrimary ?? true;
  }
}
Object.defineProperty(globalThis, 'PointerEvent', { value: FakePointerEvent, configurable: true, writable: true });
Object.defineProperty(dom.window, 'PointerEvent', { value: FakePointerEvent, configurable: true, writable: true });

const { mountGalleryPlay } = await import('./gallery-play.ts');
const { galleryToProjects } = await import('./gallery-to-projects.ts');
const { getPlayState } = await import('../lib/shell-play.ts');
const { flushUndoToasts } = await import('../lib/undo-toast.ts');

function fakeHost(opts: { failSave?: string } = {}) {
  const sessions = new Map<string, Record<string, unknown>>();
  let profile: Record<string, unknown> = {};
  return {
    sessions,
    profile: {
      get: async () => profile,
      set: async (next: Record<string, unknown>) => { profile = next; },
    },
    state: {
      list: async () => [...sessions].map(([slot, data]) => ({ slot, label: String(data.__label ?? '') })),
      save: async (slot: string, data: Record<string, unknown>) => {
        if (opts.failSave) throw new Error(opts.failSave);
        sessions.set(slot, data);
      },
      delete: async (slot: string) => { sessions.delete(slot); },
    },
    assets: { _listUserAssets: async () => [], _listCatalogAssetIds: async () => [] },
  };
}

function buildGalleryDom() {
  document.body.innerHTML = `
    <div id="view">
      <div class="gallery">
        <div class="tool-masonry" data-play-cols="2">
          <article class="gtile" data-tool-id="qr-code" data-select-ref="qr-code">
            <div class="gtile-body">
              <a class="gtile-name" href="#/tool/qr-code">QR Code</a>
            </div>
            <button type="button" class="tile-menu-btn gallery-card-menu" data-gallery-menu aria-label="Actions for QR Code">Menu</button>
          </article>
          <article class="gtile gtile--resumable" data-tool-id="poster" data-select-ref="poster">
            <div class="gtile-body">
              <a class="gtile-name" href="#/tool/poster">Poster</a>
              <button type="button" class="gtile-resume-link" data-resume="poster" data-slot="poster:1">Continue</button>
            </div>
            <button type="button" class="tile-menu-btn gallery-card-menu" data-gallery-menu aria-label="Actions for Poster">Menu</button>
          </article>
          <article class="gtile gtile--unavailable" data-tool-id="desktop-only" data-select-ref="desktop-only">
            <div class="gtile-body">
              <span class="gtile-name" tabindex="0">Desktop Tool</span>
            </div>
            <button type="button" class="tile-menu-btn gallery-card-menu" data-gallery-menu aria-label="Actions for Desktop Tool">Menu</button>
          </article>
        </div>
      </div>
    </div>
    <footer class="gallery-footer">
      <nav class="view-toggle">
        <a class="view-toggle-opt" data-vt="projects" href="#/p">Projects</a>
      </nav>
    </footer>
  `;

  const projectsTab = document.querySelector<HTMLElement>('.view-toggle-opt[data-vt="projects"]')!;
  const tabRect = {
    x: 200, y: 500, left: 200, top: 500, right: 320, bottom: 540, width: 120, height: 40, toJSON: () => ({}),
  };
  projectsTab.getBoundingClientRect = () => tabRect;
  projectsTab.getClientRects = () => [tabRect] as unknown as DOMRectList;
  Object.defineProperty(projectsTab, 'offsetParent', { configurable: true, get: () => document.body });

  return {
    viewEl: document.getElementById('view')!,
    gridEl: document.querySelector<HTMLElement>('.tool-masonry')!,
    qrTile: document.querySelector<HTMLElement>('[data-tool-id="qr-code"]')!,
    posterTile: document.querySelector<HTMLElement>('[data-tool-id="poster"]')!,
    desktopTile: document.querySelector<HTMLElement>('[data-tool-id="desktop-only"]')!,
    projectsTab,
  };
}

test('gallery-to-Projects trip works via keyboard contextual strip with Open and Undo', async () => {
  localStorage.clear();
  sessionStorage.clear();
  flushUndoToasts();
  window.location.hash = '#/tools';

  const { viewEl, gridEl, qrTile, posterTile } = buildGalleryDom();
  const host = fakeHost();
  const tools = new Map([
    ['qr-code', { name: 'QR Code' }],
    ['poster', { name: 'Poster' }],
  ]);
  const toProjects = galleryToProjects(host, (ref) => tools.get(ref), {
    tileOf: (ref) => gridEl.querySelector<HTMLElement>(`.gtile[data-select-ref="${ref}"]`) ?? undefined,
  });

  const play = mountGalleryPlay({
    viewEl,
    gridEl,
    scope: 'gallery-tools-test',
    canAddToProjects: (ref) => toProjects.canAdd([ref]),
    onAddToProjects: (ref, tile) => toProjects.add([ref], null, { sourceEl: tile }),
    onOpenOptions: () => {},
  });

  // Focus QR Code card via keyboard -> contextual strip shows name, Open, and Add to Projects.
  const qrLink = qrTile.querySelector<HTMLElement>('.gtile-name')!;
  qrLink.focus();
  assert.equal(play.strip.el.hidden, false);
  assert.equal(play.strip.el.querySelector('[data-play-strip-name]')?.textContent, 'QR Code');
  assert.match(play.strip.el.querySelector('[data-play-action="primary"]')?.textContent ?? '', /Open/);
  assert.equal(play.strip.el.querySelector('[data-play-action="secondary"]')?.textContent, 'Add to Projects');

  // ArrowRight moves to Poster (resumable) -> primary verb updates to Continue.
  qrLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, posterTile.querySelector('.gtile-name'));
  assert.match(play.strip.el.querySelector('[data-play-action="primary"]')?.textContent ?? '', /Continue/);

  // Trigger secondary action ("Add to Projects") -> saves session, marks committed, offers Undo and Open.
  play.strip.el.querySelector<HTMLButtonElement>('[data-play-action="secondary"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 25));

  assert.equal(host.sessions.size, 1);
  assert.equal(getPlayState(posterTile), 'committed');
  const toastBtns = [...document.querySelectorAll<HTMLButtonElement>('.undo-toast .undo-toast-btn')];
  assert.ok(toastBtns.some((b) => b.textContent === 'Undo'), 'toast offers Undo');
  assert.ok(toastBtns.some((b) => b.textContent === 'Open'), 'toast offers Open');

  // Click Undo -> removes the added session cleanly.
  toastBtns.find((b) => b.textContent === 'Undo')!.click();
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(host.sessions.size, 0);

  // Add again and click Open -> navigates to Projects (#/p).
  play.strip.el.querySelector<HTMLButtonElement>('[data-play-action="secondary"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 25));
  const openBtn = [...document.querySelectorAll<HTMLButtonElement>('.undo-toast .undo-toast-btn')]
    .find((b) => b.textContent === 'Open')!;
  openBtn.click();
  assert.equal(window.location.hash, '#/p');

  play.destroy();
  flushUndoToasts();
});

test('gallery-to-Projects trip works via pointer drag onto Projects tab and cancels cleanly on Escape', async () => {
  localStorage.clear();
  flushUndoToasts();
  window.location.hash = '#/tools';

  const { gridEl, qrTile, projectsTab } = buildGalleryDom();
  const host = fakeHost();
  const tools = new Map([['qr-code', { name: 'QR Code' }]]);
  const toProjects = galleryToProjects(host, (ref) => tools.get(ref), {
    tileOf: (ref) => gridEl.querySelector<HTMLElement>(`.gtile[data-select-ref="${ref}"]`) ?? undefined,
  });

  // Hovering the Projects tab sets valid-target state and destination verb.
  const hovered = toProjects.target.hover(1, 240, 520, () => ({ refs: ['qr-code'], lift: null, pointerId: 1 }));
  assert.ok(hovered);
  assert.match(hovered.label, /Drop to add a session to Projects/);
  assert.equal(getPlayState(projectsTab), 'valid-target');

  // Releasing on the tab commits the session and clears valid-target state.
  const landed = toProjects.target.release(['qr-code']);
  assert.equal(landed, projectsTab);
  assert.equal(getPlayState(projectsTab), null);
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(host.sessions.size, 1);
  assert.equal(getPlayState(qrTile), 'committed');

  // Cancelling a carried trip via Escape returns hash to gallery and focus to the originating card.
  const captions: Array<string | null> = [];
  let finished = false;
  const fakeLift = {
    caption: (text: string | null) => { captions.push(text); },
    move: () => {},
    finish: () => { finished = true; },
  };
  toProjects.target.hover(1, 240, 520, () => ({ refs: ['qr-code'], lift: fakeLift, pointerId: 9 }));
  await new Promise((resolve) => setTimeout(resolve, 730));
  assert.equal(window.location.hash, '#/p');
  assert.ok(captions.some((c) => c && /Drop on a folder/.test(c)));

  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(finished, true);
  assert.equal(window.location.hash, '#/tools');
  assert.equal(document.activeElement, qrTile.querySelector('.gtile-name'));
  assert.equal(getPlayState(qrTile), 'returned');

  flushUndoToasts();
});

test('denied or failed gallery-to-Projects drop returns focus to the originating card with a clear reason', async () => {
  flushUndoToasts();
  const { gridEl, qrTile, desktopTile } = buildGalleryDom();

  // Case 1: Denied because item has no editable session (desktop-only / utility view).
  const okHost = fakeHost();
  const deniedFlow = galleryToProjects(okHost, (ref) => (ref === 'qr-code' ? { name: 'QR Code' } : undefined), {
    tileOf: (ref) => gridEl.querySelector<HTMLElement>(`.gtile[data-select-ref="${ref}"]`) ?? undefined,
  });
  const deniedResult = await deniedFlow.add(['desktop-only'], null, { sourceEl: desktopTile });
  assert.equal(deniedResult.ok, false);
  assert.match(deniedResult.reason ?? '', /no editable session/i);
  assert.equal(getPlayState(desktopTile), 'returned');
  assert.equal(document.activeElement, desktopTile.querySelector('.gtile-name'));
  assert.match(document.querySelector('.undo-toast')?.textContent ?? '', /no editable session/i);
  flushUndoToasts();

  // Case 2: Failed because storage/permission denied the save.
  const failingHost = fakeHost({ failSave: 'Storage quota reached' });
  const failingFlow = galleryToProjects(failingHost, (ref) => (ref === 'qr-code' ? { name: 'QR Code' } : undefined), {
    tileOf: (ref) => gridEl.querySelector<HTMLElement>(`.gtile[data-select-ref="${ref}"]`) ?? undefined,
  });
  const failResult = await failingFlow.add(['qr-code'], null, { sourceEl: qrTile });
  assert.equal(failResult.ok, false);
  assert.match(failResult.reason ?? '', /Storage quota reached/);
  assert.equal(getPlayState(qrTile), 'returned');
  assert.equal(document.activeElement, qrTile.querySelector('.gtile-name'));
  assert.match(document.querySelector('.undo-toast')?.textContent ?? '', /Storage quota reached/);
  flushUndoToasts();
});

test('touch menu shortcut, hint dismissal/restore, and return-from-editor focus restore work end to end', async () => {
  localStorage.clear();
  sessionStorage.clear();
  const { viewEl, gridEl, qrTile, posterTile } = buildGalleryDom();
  const openedMenus: string[] = [];

  const play = mountGalleryPlay({
    viewEl,
    gridEl,
    scope: 'gallery-return-test',
    canAddToProjects: () => true,
    onAddToProjects: () => {},
    onOpenOptions: (ref) => openedMenus.push(ref),
    isTouchShortcutSuppressed: () => false,
  });

  // Stationary touch long-press opens the options menu shortcut.
  qrTile.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 11, pointerType: 'touch', clientX: 30, clientY: 30 }));
  await new Promise((resolve) => setTimeout(resolve, 480));
  assert.deepEqual(openedMenus, ['qr-code']);

  // Hide hints and restore via Show controls.
  posterTile.querySelector<HTMLElement>('.gtile-name')!.focus();
  assert.equal(play.strip.el.hidden, false);
  play.strip.el.querySelector<HTMLButtonElement>('[data-play-hide-hints]')!.click();
  assert.equal(play.strip.el.hidden, true);
  assert.equal(play.strip.restoreEl.hidden, false);
  play.strip.restoreEl.click();
  assert.equal(play.strip.el.hidden, false);

  // Opening a card records return focus; returning to a fresh mount restores that exact card.
  const posterLink = posterTile.querySelector<HTMLElement>('.gtile-name')!;
  posterLink.focus();
  posterLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  play.destroy();

  const remount = mountGalleryPlay({
    viewEl,
    gridEl,
    scope: 'gallery-return-test',
    canAddToProjects: () => true,
    onAddToProjects: () => {},
    onOpenOptions: () => {},
  });
  document.body.focus();
  const restored = remount.restoreReturnFocus();
  assert.equal(restored, posterTile);
  assert.equal(document.activeElement, posterLink);
  assert.equal(getPlayState(posterTile), 'returned');

  remount.destroy();
  localStorage.clear();
});
