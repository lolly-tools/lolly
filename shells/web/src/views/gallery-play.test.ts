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
const { createGalleryLauncher } = await import('./gallery-launcher.ts');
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
            <div class="gcar">
              <a class="gcar-open" href="#/tool/desktop-only" tabindex="-1" aria-hidden="true"><img alt="" aria-hidden="true"></a>
            </div>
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

test('a mixed selection saves a music project and a tool session with one Undo', async () => {
  flushUndoToasts();
  const host = fakeHost();
  const projects = galleryToProjects(host, ref => ({ name: ref }));
  const { musicStateFromProject, isMusicSlot } = await import('../lib/music-project.ts');
  const refs = ['view:music', 'qr-code'];
  assert.equal(projects.canAdd(refs), true);
  const result = await projects.add(refs);
  assert.equal(result.ok, true);
  assert.equal(result.slots.length, 2);
  const [song, qr] = result.slots;
  assert.ok(isMusicSlot(song));
  assert.ok(musicStateFromProject(host.sessions.get(song)));
  assert.equal(host.sessions.get(qr!)?.__toolId, 'qr-code');
  document.querySelector<HTMLButtonElement>('.undo-toast .undo-toast-btn')!.click();
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(host.sessions.size, 0);
  flushUndoToasts();
});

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

  // Roving tabindex: Tab from focused QR Code exits the grid directly onto the strip's primary button for QR Code (not Poster!).
  const tabbable = [...viewEl.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]')].filter(
    (el) => !el.hidden && !el.closest('[hidden], [aria-hidden="true"], [inert]') && el.tabIndex >= 0,
  );
  const nextTabTarget = tabbable[tabbable.indexOf(qrLink) + 1];
  assert.equal(nextTabTarget, play.strip.el.querySelector('[data-play-action="primary"]'), 'Tab from card reaches strip directly without changing card');
  nextTabTarget!.focus();
  assert.equal(play.strip.el.hidden, false, 'strip stays open when Tab moves focus into the strip');
  assert.equal(play.strip.el.querySelector('[data-play-strip-name]')?.textContent, 'QR Code', 'strip preserves the originating card across Tab');

  // Return to QR Code via Escape, then ArrowRight to Poster.
  play.strip.el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, qrLink);

  // ArrowRight moves to Poster (resumable): focusing a.gtile-name advertises Open (matching Enter), NOT Continue.
  let posterNewClicks = 0;
  let posterResumeClicks = 0;
  posterTile.querySelector('.gtile-name')!.addEventListener('click', (e) => { e.preventDefault(); posterNewClicks++; });
  posterTile.querySelector('[data-resume]')!.addEventListener('click', () => { posterResumeClicks++; });

  qrLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, posterTile.querySelector('.gtile-name'));
  assert.match(play.strip.el.querySelector('[data-play-action="primary"]')?.textContent ?? '', /Open/, 'new-session link advertises Open');
  play.strip.el.querySelector<HTMLButtonElement>('[data-play-action="primary"]')?.click();
  assert.equal(posterNewClicks, 1);
  assert.equal(posterResumeClicks, 0);

  // When the resume button itself is focused, the strip accurately advertises Continue and runs resume.
  const resumeBtn = posterTile.querySelector<HTMLElement>('[data-resume]')!;
  resumeBtn.focus();
  assert.match(play.strip.el.querySelector('[data-play-action="primary"]')?.textContent ?? '', /Continue/, 'resume button advertises Continue');
  play.strip.el.querySelector<HTMLButtonElement>('[data-play-action="primary"]')?.click();
  assert.equal(posterResumeClicks, 1);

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

  // Case 1: Denied because item has no editable session (desktop-only / utility view),
  // even while the card carries roving tabindex="-1" inside an opted-in play grid.
  const play = mountGalleryPlay({
    viewEl: document.getElementById('view')!,
    gridEl,
    scope: 'gallery-denied-roving',
    canAddToProjects: (ref) => ref === 'qr-code',
    onAddToProjects: () => {},
    onOpenOptions: () => {},
  });
  qrTile.querySelector<HTMLElement>('.gtile-name')!.focus();
  assert.equal(desktopTile.querySelector('.gtile-name')!.getAttribute('tabindex'), '-1', 'inactive desktop card carries roving tabindex -1');

  const okHost = fakeHost();
  const deniedFlow = galleryToProjects(okHost, (ref) => (ref === 'qr-code' ? { name: 'QR Code' } : undefined), {
    tileOf: (ref) => gridEl.querySelector<HTMLElement>(`.gtile[data-select-ref="${ref}"]`) ?? undefined,
  });
  const deniedResult = await deniedFlow.add(['desktop-only'], null, { sourceEl: desktopTile });
  assert.equal(deniedResult.ok, false);
  assert.match(deniedResult.reason ?? '', /no editable session/i);
  assert.equal(getPlayState(desktopTile), 'returned');
  assert.notEqual(document.activeElement, desktopTile.querySelector('.gcar-open'), 'never focuses aria-hidden preview link');
  assert.equal(document.activeElement, desktopTile.querySelector('.gtile-name'), 'restores focus to roving-managed card primary control');
  assert.equal(desktopTile.querySelector('.gtile-name')!.getAttribute('tabindex'), '0', 'restored card becomes active roving tab stop');
  assert.match(document.querySelector('.undo-toast')?.textContent ?? '', /no editable session/i);
  play.destroy();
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

test('stationary touch long-press on the default launcher grid opens the card options menu without swallowing keyboard or other-card clicks', async () => {
  const { gridEl, qrTile, posterTile } = buildGalleryDom();
  const opened: Array<{ ref: string; x: number; y: number }> = [];

  const launcher = createGalleryLauncher({
    gridEl,
    isEnabled: () => true,
    timers: { holdMs: 25 },
    getAvailableRefs: () => ['qr-code', 'poster'],
    onStationaryHold: (ref, _el, coords) => opened.push({ ref, ...coords }),
  });

  qrTile.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 21, pointerType: 'touch', clientX: 60, clientY: 80 }));
  await new Promise((resolve) => setTimeout(resolve, 40));
  document.dispatchEvent(new FakePointerEvent('pointerup', { bubbles: true, pointerId: 21, pointerType: 'touch', clientX: 62, clientY: 81 }));

  assert.deepEqual(opened, [{ ref: 'qr-code', x: 62, y: 81 }]);

  // Keyboard click (detail === 0) on the card is never swallowed.
  let qrKeyClicks = 0;
  const qrLink = qrTile.querySelector<HTMLElement>('.gtile-name')!;
  qrLink.addEventListener('click', (e) => { qrKeyClicks++; e.preventDefault(); });
  const keyClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 });
  qrLink.dispatchEvent(keyClick);
  assert.equal(qrKeyClicks, 1, 'keyboard click reaches card link without being swallowed');

  // Re-arm stationary hold and verify a click on another card is never swallowed either.
  qrTile.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 22, pointerType: 'touch', clientX: 60, clientY: 80 }));
  await new Promise((resolve) => setTimeout(resolve, 40));
  document.dispatchEvent(new FakePointerEvent('pointerup', { bubbles: true, pointerId: 22, pointerType: 'touch', clientX: 61, clientY: 81 }));
  let posterClicks = 0;
  const posterLink = posterTile.querySelector<HTMLElement>('.gtile-name')!;
  posterLink.addEventListener('click', (e) => { posterClicks++; e.preventDefault(); });
  const otherClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  posterLink.dispatchEvent(otherClick);
  assert.equal(posterClicks, 1, 'other card click reaches link without being swallowed');

  launcher.destroy();
});

test('cross-route Projects cancel and failure preserve return focus across gallery unmount and remount', async () => {
  sessionStorage.clear();
  flushUndoToasts();
  window.location.hash = '#/tools';

  const { viewEl, gridEl } = buildGalleryDom();
  const failingHost = fakeHost({ failSave: 'Read-only workspace' });
  const toProjects = galleryToProjects(
    failingHost,
    (ref) => (ref === 'qr-code' ? { name: 'QR Code' } : undefined),
    {
      scope: 'gallery-tools-cross',
      originHash: '#/tools',
      tileOf: (ref) => gridEl.querySelector<HTMLElement>(`.gtile[data-select-ref="${ref}"]`) ?? undefined,
    },
  );

  // 1. Cross-route Escape cancel while gallery has unmounted on #/p.
  const fakeLift = { caption: () => {}, move: () => {}, finish: () => {} };
  toProjects.target.hover(1, 240, 520, () => ({ refs: ['qr-code'], lift: fakeLift, pointerId: 33 }));
  await new Promise((resolve) => setTimeout(resolve, 730));
  assert.equal(window.location.hash, '#/p');
  // Simulate router unmounting the gallery while on Projects.
  viewEl.innerHTML = '<div class="projects-view"></div>';

  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(window.location.hash, '#/tools');

  // Remount a fresh gallery DOM and restore focus.
  const fresh1 = buildGalleryDom();
  const play1 = mountGalleryPlay({
    viewEl: fresh1.viewEl,
    gridEl: fresh1.gridEl,
    scope: 'gallery-tools-cross',
    canAddToProjects: () => true,
    onAddToProjects: () => {},
    onOpenOptions: () => {},
  });
  const restored1 = play1.restoreReturnFocus();
  assert.equal(restored1, fresh1.qrTile);
  assert.equal(document.activeElement, fresh1.qrTile.querySelector('.gtile-name'));
  assert.equal(getPlayState(fresh1.qrTile), 'returned');
  play1.destroy();

  // 2. Cross-route failed drop while gallery is unmounted navigates back and restores focus on remount.
  window.location.hash = '#/p';
  fresh1.viewEl.innerHTML = '<div class="projects-view"></div>';
  const failedCross = await toProjects.add(['qr-code'], null);
  assert.equal(failedCross.ok, false);
  assert.equal(window.location.hash, '#/tools');

  const fresh2 = buildGalleryDom();
  const play2 = mountGalleryPlay({
    viewEl: fresh2.viewEl,
    gridEl: fresh2.gridEl,
    scope: 'gallery-tools-cross',
    canAddToProjects: () => true,
    onAddToProjects: () => {},
    onOpenOptions: () => {},
  });
  const restored2 = play2.restoreReturnFocus();
  assert.equal(restored2, fresh2.qrTile);
  assert.equal(document.activeElement, fresh2.qrTile.querySelector('.gtile-name'));
  assert.equal(getPlayState(fresh2.qrTile), 'returned');
  play2.destroy();
  flushUndoToasts();
});

test('Utilities view restores return focus to utility view cards without relying on tool-only isReturning flag', () => {
  sessionStorage.clear();
  document.body.innerHTML = `
    <div id="view">
      <div class="gallery">
        <div class="tool-masonry tool-masonry--utility" data-play-cols="2">
          <article class="gtile gtile--utility gtile--view" data-view-card="verify" data-select-ref="view:verify">
            <div class="gtile-body">
              <a class="gtile-name" href="#/verify">Verify & Inspect</a>
            </div>
            <button type="button" class="tile-menu-btn gallery-card-menu" data-gallery-menu aria-label="Actions for Verify">Menu</button>
          </article>
          <article class="gtile gtile--utility gtile--view" data-view-card="unpack" data-select-ref="view:unpack">
            <div class="gtile-body">
              <a class="gtile-name" href="#/unpack">Unpack</a>
            </div>
            <button type="button" class="tile-menu-btn gallery-card-menu" data-gallery-menu aria-label="Actions for Unpack">Menu</button>
          </article>
        </div>
      </div>
    </div>
  `;

  const viewEl = document.getElementById('view')!;
  const gridEl = viewEl.querySelector<HTMLElement>('.tool-masonry')!;
  const unpackTile = gridEl.querySelector<HTMLElement>('[data-view-card="unpack"]')!;
  const unpackLink = unpackTile.querySelector<HTMLElement>('.gtile-name')!;

  const firstMount = mountGalleryPlay({
    viewEl,
    gridEl,
    scope: 'gallery-utilities',
    canAddToProjects: () => false,
    onAddToProjects: () => {},
    onOpenOptions: () => {},
  });
  unpackLink.focus();
  unpackLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  firstMount.destroy();

  // Simulate returning from #/unpack to #/u (where main.ts does not set is-returning).
  document.body.focus();
  const secondMount = mountGalleryPlay({
    viewEl,
    gridEl,
    scope: 'gallery-utilities',
    canAddToProjects: () => false,
    onAddToProjects: () => {},
    onOpenOptions: () => {},
  });
  const restored = secondMount.restoreReturnFocus();
  assert.equal(restored, unpackTile);
  assert.equal(document.activeElement, unpackLink);
  assert.equal(getPlayState(unpackTile), 'returned');
  // One-shot: a later unrelated mount does not re-trigger stale focus restoration.
  assert.equal(secondMount.restoreReturnFocus(), null);
  secondMount.destroy();
});

test('touch and pen focus between release and click never show keyboard hints, even on return', () => {
  for (const pointerType of ['touch', 'pen']) {
    const { viewEl, gridEl, posterTile } = buildGalleryDom();
    const mount = () => mountGalleryPlay({
      viewEl, gridEl, scope: 'direct-' + pointerType,
      canAddToProjects: () => true, onAddToProjects: () => {},
      onOpenOptions: () => assert.fail('a quick tap is not a hold'),
    });
    const play = mount();
    const link = posterTile.querySelector<HTMLElement>('.gtile-name')!;
    const pointer = { bubbles: true, pointerType, pointerId: 3 };
    link.dispatchEvent(new FakePointerEvent('pointerdown', pointer));
    assert.equal(getPlayState(posterTile), 'pressed');
    link.dispatchEvent(new FakePointerEvent('pointerup', pointer));
    link.focus();
    assert.equal(play.strip.el.hidden, true);
    assert.equal(play.strip.restoreEl.hidden, true);
    assert.equal(link.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })), true);
    play.destroy();

    link.blur();
    const back = mount();
    back.restoreReturnFocus();
    assert.equal(back.strip.el.hidden, true);
    assert.equal(link.tabIndex, 0);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    link.focus();
    assert.equal(back.strip.el.hidden, false, 'a keyboard still gets the card controls');
    back.destroy();
  }
});
