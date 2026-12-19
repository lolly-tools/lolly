// SPDX-License-Identifier: MPL-2.0
/**
 * Shared playful shell controls: semantic states, CSS tokens & reduced-motion
 * static equivalents, optional haptics gating, opted-in keyboard grid nav,
 * conflict-safe touch shortcuts, and compact contextual strip hint persistence.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/lib/shell-play.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/tools' });
for (const key of [
  'window', 'document', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement',
  'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent',
  'localStorage', 'sessionStorage', 'getComputedStyle',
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

const {
  PLAY_STATES,
  PLAY_STATE_LABELS,
  PLAY_HINTS_HIDDEN_KEY,
  setPlayState,
  clearPlayState,
  getPlayState,
  flashPlayState,
  hapticsSupported,
  hapticsEnabled,
  setHapticsEnabled,
  playHaptic,
  resetPlayHapticsClock,
  arePlayHintsHidden,
  setPlayHintsHidden,
  rememberGridReturn,
  consumeGridReturn,
  wirePlayGridNav,
  wireTouchShortcut,
  mountPlayStrip,
} = await import('./shell-play.ts');

const HERE = dirname(fileURLToPath(import.meta.url));
const PLAY_CSS = readFileSync(join(HERE, '../styles/parts/shell-play.css'), 'utf8');
const APP_CSS = readFileSync(join(HERE, '../styles/app.css'), 'utf8');

function mkCard(id: string, name: string): HTMLElement {
  const article = document.createElement('article');
  article.className = 'gtile';
  article.dataset.toolId = id;
  article.dataset.selectRef = id;
  article.innerHTML = `
    <div class="gtile-body">
      <a class="gtile-name" href="#/tool/${id}">${name}</a>
      <button type="button" class="gtile-tpl" data-new-tool="${id}">Templates</button>
    </div>
    <button type="button" class="tile-menu-btn gallery-card-menu" data-gallery-menu aria-label="Actions for ${name}">Menu</button>
  `;
  return article;
}

test('state machine supports all seven semantic states, aria-busy, and interruptible flashes', async () => {
  const el = document.createElement('div');
  document.body.append(el);

  for (const state of PLAY_STATES) {
    setPlayState(el, state);
    assert.equal(getPlayState(el), state);
    assert.equal(el.getAttribute('data-play-label'), PLAY_STATE_LABELS[state]);
    assert.equal(el.getAttribute('aria-busy'), state === 'busy' ? 'true' : null);
  }

  // Interrupting a flash timer with a newer state must never let the old timer clear the newer state.
  flashPlayState(el, 'committed', { durationMs: 25 });
  assert.equal(getPlayState(el), 'committed');
  setPlayState(el, 'carrying');
  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.equal(getPlayState(el), 'carrying', 'newer state survives interrupted flash timer');

  clearPlayState(el);
  assert.equal(getPlayState(el), null);
  el.remove();
});

test('shell-play.css defines shared tokens, all seven states, reduced-motion static equivalents, and responsive safe-area rules', () => {
  for (const token of [
    '--play-focus-ring', '--play-depth-lifted', '--play-depth-target',
    '--play-lift-y', '--play-commit-ring', '--play-return-ring',
  ]) {
    assert.ok(PLAY_CSS.includes(token), `defines token ${token}`);
  }
  for (const state of PLAY_STATES) {
    assert.ok(PLAY_CSS.includes(`[data-play-state="${state}"]`), `styles data-play-state="${state}"`);
  }
  assert.match(PLAY_CSS, /@media \(prefers-reduced-motion: reduce\)[\s\S]*transform:\s*none;/);
  assert.match(PLAY_CSS, /html\[data-a11y-motion="reduce"\][\s\S]*transform:\s*none;/);
  assert.match(PLAY_CSS, /html\[data-a11y-text="large"\]/);
  assert.match(PLAY_CSS, /html\[data-a11y-contrast="high"\]/);
  assert.match(PLAY_CSS, /@media \(max-width: 420px\)/, 'supports narrow 320px viewports');
  assert.match(PLAY_CSS, /@media \(max-height: 500px\)/, 'supports landscape short viewports');
  assert.match(PLAY_CSS, /var\(--safe-bottom\)/, 'respects mobile safe area');
  assert.match(PLAY_CSS, /var\(--vv-bottom, 0px\)/, 'lifts above virtual keyboard');
  assert.match(PLAY_CSS, /@layer views\s*\{[\s\S]*\.gtile:focus-within \.gallery-card-menu/, 'desktop options button reveal sits in @layer views so it outranks gallery-launcher.css');
  assert.ok(
    APP_CSS.indexOf("./parts/gallery-launcher.css") < APP_CSS.indexOf("./parts/shell-play.css"),
    'app.css imports shell-play.css after gallery-launcher.css so same-layer desktop options reveal wins',
  );
});

test('optional haptics adapter is strictly a no-op when unsupported or disabled and fires only when both opt-in and supported', () => {
  localStorage.clear();
  resetPlayHapticsClock();

  const calls: Array<number | number[]> = [];
  const fakeWinNoSupport = { navigator: {} } as unknown as Window;
  const fakeWinVibrate = {
    navigator: {
      vibrate: (pattern: number | number[]) => { calls.push(pattern); return true; },
    },
  } as unknown as Window;

  assert.equal(hapticsSupported(fakeWinNoSupport), false);
  assert.equal(hapticsSupported(fakeWinVibrate), true);
  assert.equal(hapticsEnabled(), false, 'haptics default to off');

  // Off by default -> strict no-op even on a supported shell.
  assert.equal(playHaptic('tap', { win: fakeWinVibrate, now: 100 }), false);
  assert.equal(calls.length, 0);

  // Enabled -> still strict no-op when shell lacks support.
  setHapticsEnabled(true);
  assert.equal(hapticsEnabled(), true);
  assert.equal(playHaptic('tap', { win: fakeWinNoSupport, now: 200 }), false);

  // Supported + enabled -> fires and rate-limits rapid bursts.
  assert.equal(playHaptic('tap', { win: fakeWinVibrate, now: 300 }), true);
  assert.equal(playHaptic('commit', { win: fakeWinVibrate, now: 310 }), false, 'rate-limited under 35ms');
  assert.equal(playHaptic('commit', { win: fakeWinVibrate, now: 360 }), true);
  assert.equal(calls.length, 2);

  // Native Tauri mobile hook takes precedence when present.
  const nativeCalls: string[] = [];
  const fakeNativeWin = {
    navigator: {},
    __LOLLY_HAPTICS__: { trigger: (kind: string) => nativeCalls.push(kind) },
  } as unknown as Window;
  assert.equal(hapticsSupported(fakeNativeWin), true);
  assert.equal(playHaptic('lift', { win: fakeNativeWin, now: 450 }), true);
  assert.deepEqual(nativeCalls, ['lift']);

  setHapticsEnabled(false);
  assert.equal(playHaptic('lift', { win: fakeNativeWin, now: 600 }), false);
});

test('keyboard grid navigation moves across cards with Arrows, opens on Enter, returns on Escape, and isolates text inputs', async () => {
  document.body.innerHTML = '';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  const grid = document.createElement('div');
  grid.className = 'tool-masonry';
  grid.dataset.playCols = '2';

  const a = mkCard('qr', 'QR Code');
  const b = mkCard('chart', 'Chart');
  const c = mkCard('poster', 'Poster');
  const d = mkCard('badge', 'Badge');
  grid.append(a, b, c, d);
  document.body.append(searchInput, grid);

  const focusedRefs: Array<string | null> = [];
  const nav = wirePlayGridNav(grid, {
    scope: 'test-grid',
    items: '.gtile',
    primary: '.gtile-name',
    onFocusCard: (_card, ref) => focusedRefs.push(ref),
  });

  assert.equal(grid.getAttribute('data-play-grid'), 'on');

  const linkA = a.querySelector<HTMLElement>('.gtile-name')!;
  const linkB = b.querySelector<HTMLElement>('.gtile-name')!;
  const linkC = c.querySelector<HTMLElement>('.gtile-name')!;
  const linkD = d.querySelector<HTMLElement>('.gtile-name')!;

  linkA.focus();
  assert.equal(getPlayState(a), 'focused');
  assert.equal(linkA.getAttribute('tabindex'), '0', 'active card primary link is the single tab stop');
  assert.equal(linkB.getAttribute('tabindex'), '-1', 'inactive card primary link has roving tabindex -1');
  assert.equal(a.querySelector('[data-gallery-menu]')?.getAttribute('tabindex'), '-1', 'secondary control inside card stays out of roving tab ring');

  // ArrowRight moves A -> B, ArrowDown moves B -> D, ArrowLeft moves D -> C, Home -> A, End -> D.
  linkA.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, linkB);
  assert.equal(linkB.getAttribute('tabindex'), '0', 'roving tabindex moves to newly focused card');
  assert.equal(linkA.getAttribute('tabindex'), '-1');
  assert.equal(getPlayState(b), 'focused');
  assert.equal(getPlayState(a), null);

  linkB.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, linkD);

  linkD.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, linkC);

  linkC.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, linkA);

  linkA.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, linkD);

  // Escape from a secondary button inside card D returns focus to card D's primary link with returned state.
  const menuD = d.querySelector<HTMLElement>('[data-gallery-menu]')!;
  menuD.focus();
  menuD.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, linkD);
  assert.equal(getPlayState(d), 'returned');

  // Enter records return ref without hijacking the native <a> link.
  const enterEv = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  linkD.dispatchEvent(enterEv);
  assert.equal(enterEv.defaultPrevented, false, 'native link keeps default Enter navigation');
  assert.equal(consumeGridReturn('test-grid'), 'badge');

  // Return-from-editor focus restoration restores focus to the exact same card.
  rememberGridReturn('test-grid', 'chart');
  searchInput.focus();
  const restored = nav.restoreFocus();
  assert.equal(restored, b);
  assert.equal(document.activeElement, linkB);

  // Input focus isolation: arrow keys in a text input inside or outside the grid are never stolen.
  const inlineInput = document.createElement('input');
  b.append(inlineInput);
  inlineInput.focus();
  const inputArrow = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
  inlineInput.dispatchEvent(inputArrow);
  assert.equal(inputArrow.defaultPrevented, false);
  assert.equal(document.activeElement, inlineInput);

  // Carousel dots keep their own horizontal arrows.
  const dots = document.createElement('div');
  dots.className = 'gcar-dots';
  const dotBtn = document.createElement('button');
  dots.append(dotBtn);
  b.append(dots);
  dotBtn.focus();
  const dotArrow = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
  dotBtn.dispatchEvent(dotArrow);
  assert.equal(dotArrow.defaultPrevented, false);

  // Scrolling past a card clears pressed state without accidental activation.
  a.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 20, clientY: 20 }));
  assert.equal(getPlayState(a), 'pressed');
  document.dispatchEvent(new FakePointerEvent('pointermove', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 20, clientY: 60 }));
  assert.equal(getPlayState(a), null);

  // Filtering out the currently active roving card via .is-filtered automatically promotes a visible card to tabindex="0".
  linkA.focus();
  assert.equal(linkA.getAttribute('tabindex'), '0');
  a.classList.add('is-filtered');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(linkB.getAttribute('tabindex'), '0', 'next visible card becomes tabbable when active card is filtered out');
  a.classList.remove('is-filtered');

  nav.destroy();
  assert.equal(grid.hasAttribute('data-play-grid'), false);
  assert.equal(linkA.getAttribute('tabindex'), null, 'destroy restores original tabindex on links');
  assert.equal(linkB.getAttribute('tabindex'), null);
  assert.ok(focusedRefs.includes('qr'));
  document.body.innerHTML = '';
});

test('touch long-press shortcut activates when stationary and cancels cleanly on scroll, drag, or phone rotation', async () => {
  document.body.innerHTML = '';
  const grid = document.createElement('div');
  const card = mkCard('qr', 'QR Code');
  grid.append(card);
  document.body.append(grid);

  const activations: Array<{ id: string; x: number; y: number }> = [];
  const unbind = wireTouchShortcut(grid, {
    itemSelector: '.gtile',
    holdMs: 30,
    slopPx: 10,
    onActivate: (item, coords) => activations.push({ id: item.dataset.toolId!, ...coords }),
  });

  // 1. Scroll cancels before hold completes.
  card.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: 50, clientY: 50 }));
  document.dispatchEvent(new Event('scroll'));
  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.equal(activations.length, 0, 'scroll cancels touch long-press');

  // 2. Drag/slop cancels before hold completes.
  card.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 50 }));
  document.dispatchEvent(new FakePointerEvent('pointermove', { bubbles: true, pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 75 }));
  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.equal(activations.length, 0, 'drag past slop cancels touch long-press');

  // 3. Phone rotation cancels before hold completes.
  card.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 3, pointerType: 'touch', clientX: 50, clientY: 50 }));
  window.dispatchEvent(new Event('orientationchange'));
  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.equal(activations.length, 0, 'rotation cancels touch long-press');

  // 4. Stationary hold activates and swallows only the trailing synthetic pointer click.
  card.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 4, pointerType: 'touch', clientX: 42, clientY: 64 }));
  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.deepEqual(activations, [{ id: 'qr', x: 42, y: 64 }]);

  let nativeClicks = 0;
  card.querySelector('.gtile-name')!.addEventListener('click', () => { nativeClicks++; });
  // Keyboard activation (detail === 0) must never be swallowed.
  const keyboardClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 });
  card.querySelector('.gtile-name')!.dispatchEvent(keyboardClick);
  assert.equal(keyboardClick.defaultPrevented, false, 'keyboard click is never swallowed');
  assert.equal(nativeClicks, 1);

  // Synthetic pointer click (detail === 1) on the same card IS swallowed once.
  const trailingClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  card.querySelector('.gtile-name')!.dispatchEvent(trailingClick);
  assert.equal(trailingClick.defaultPrevented, true, 'trailing pointer click after long-press is swallowed');
  assert.equal(nativeClicks, 1);

  // Subsequent normal tap works normally.
  card.querySelector('.gtile-name')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  assert.equal(nativeClicks, 2);

  // 5. If no synthetic click arrives within swallowWindowMs, swallow auto-clears and never eats a later tap.
  const card2 = mkCard('chart', 'Chart');
  grid.append(card2);
  let card2Clicks = 0;
  card2.querySelector('.gtile-name')!.addEventListener('click', () => { card2Clicks++; });

  const unbindShort = wireTouchShortcut(grid, {
    itemSelector: '.gtile',
    holdMs: 25,
    swallowWindowMs: 40,
    onActivate: () => {},
  });
  unbind();
  card2.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: 10, clientY: 10 }));
  await new Promise((resolve) => setTimeout(resolve, 35));
  // Click on an UNRELATED card is never swallowed.
  const otherCardClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  card.querySelector('.gtile-name')!.dispatchEvent(otherCardClick);
  assert.equal(otherCardClick.defaultPrevented, false, 'unrelated card click is never swallowed');

  // Trigger again and wait past swallowWindowMs without emitting a trailing click.
  card2.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true, pointerId: 6, pointerType: 'touch', clientX: 10, clientY: 10 }));
  await new Promise((resolve) => setTimeout(resolve, 90));
  const laterClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  card2.querySelector('.gtile-name')!.dispatchEvent(laterClick);
  assert.equal(laterClick.defaultPrevented, false, 'expired swallow window never eats later click');
  assert.equal(card2Clicks, 1);

  unbindShort();
  document.body.innerHTML = '';
});

test('contextual strip supports Hide hints dismissal and Show controls restore with persisted preference', () => {
  localStorage.clear();
  document.body.innerHTML = '';
  const host = document.createElement('div');
  document.body.append(host);

  let primaryRuns = 0;
  let secondaryRuns = 0;
  let escapeRuns = 0;
  let returnFocusRuns = 0;

  const strip = mountPlayStrip(host, {
    ariaLabel: 'Card controls',
    onEscape: () => { escapeRuns++; },
    returnFocus: () => { returnFocusRuns++; },
  });

  assert.equal(strip.el.hidden, true);
  assert.equal(strip.restoreEl.hidden, true);
  assert.equal(strip.el.getAttribute('data-export-hide'), '');
  assert.equal(strip.el.getAttribute('data-live-hide'), '');
  assert.equal(strip.el.getAttribute('data-canvas-keys'), 'off');

  strip.update({
    name: 'QR Code',
    primary: { label: 'Open', keyHint: 'Enter', run: () => { primaryRuns++; } },
    secondary: { label: 'Add to Projects', run: () => { secondaryRuns++; } },
  });

  assert.equal(strip.el.hidden, false);
  assert.equal(strip.restoreEl.hidden, true);
  assert.equal(strip.el.querySelector('[data-play-strip-name]')?.textContent, 'QR Code');

  strip.el.querySelector<HTMLButtonElement>('[data-play-action="primary"]')?.click();
  strip.el.querySelector<HTMLButtonElement>('[data-play-action="secondary"]')?.click();
  assert.equal(primaryRuns, 1);
  assert.equal(secondaryRuns, 1);

  // Escape inside strip delegates focus back to the item.
  strip.el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(escapeRuns, 1);

  // Hide hints hides the strip, persists preference, returns focus, and reveals Show controls.
  strip.el.querySelector<HTMLButtonElement>('[data-play-hide-hints]')?.click();
  assert.equal(strip.isHintsHidden(), true);
  assert.equal(arePlayHintsHidden(), true);
  assert.equal(localStorage.getItem(PLAY_HINTS_HIDDEN_KEY), '1');
  assert.equal(strip.el.hidden, true);
  assert.equal(strip.restoreEl.hidden, false);
  assert.equal(strip.restoreEl.textContent, 'Show controls');
  assert.equal(returnFocusRuns, 1);

  // Show controls restores the strip and clears the persisted preference.
  strip.restoreEl.click();
  assert.equal(strip.isHintsHidden(), false);
  assert.equal(arePlayHintsHidden(), false);
  assert.equal(strip.el.hidden, false);
  assert.equal(strip.restoreEl.hidden, true);

  // Clearing content hides both strip and restore button.
  setPlayHintsHidden(true);
  strip.setHintsHidden(true);
  strip.update(null);
  assert.equal(strip.el.hidden, true);
  assert.equal(strip.restoreEl.hidden, true);

  strip.destroy();
  assert.equal(host.children.length, 0);
  localStorage.clear();
});
