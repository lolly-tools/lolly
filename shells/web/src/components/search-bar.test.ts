// SPDX-License-Identifier: MPL-2.0
/**
 * The persistent search bar singleton - the plans/99 M1 contract.
 *
 * Run directly:  node --test shells/web/src/components/search-bar.test.ts
 *
 * Two halves:
 *  1. Behaviour, in jsdom: exactly one bar as #view's sibling; applyRoute
 *     shows/hides it and keeps the has-search-footer clearance class in step;
 *     claims write placeholder/value; the release resets to the default and a
 *     STALE release (fired after the next view claimed) is a no-op; typing
 *     reaches onQuery with the RAW value after the shared debounce; the ✕ and
 *     the Escape ladder (text → clear keeping focus; empty → blur) behave; a
 *     handled Escape stops propagating, an unhandled one falls through.
 *  2. The route table, as a static scan of main.ts (the file boots the whole
 *     app on import, so it cannot be imported here - the a11y contract test's
 *     read-the-source pattern): every route declares `footer:` explicitly, the
 *     six browse routes are 'search', and the editing/utility routes are 'none'.
 *
 * The plans/99 M2 seams are covered here too: the onClear fallback (a claim
 * with no live tap still hears a clear), the SpotlightHook contract (debounced
 * query fan-out, keydown first refusal, route-change notification, the ARIA
 * combobox upgrade), the ⌘/⌃Space chord, and the ⌃␣ hint chip. The overlay
 * itself is covered by spotlight.test.ts.
 *
 * The jelly path (<jelly-input> swap) is NOT exercised here - the vendored
 * bundle never loads in jsdom, so jellyActive() is always false; the jelly bar
 * is covered by the same manual pass that covers all jelly chrome.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><main id="view" class="app-view" tabindex="-1"></main></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
// Desktop fine pointer by default, so the autoFocus claim option is exercised.
const desktopMatchMedia = (q: string): { matches: boolean } => ({ matches: q.includes('pointer: fine') });
(globalThis.window as { matchMedia?: (q: string) => { matches: boolean } }).matchMedia = desktopMatchMedia;

const { initSearchBar, applySearchBarRoute, claimSearchBar, clearSearchBar, setSearchBarValue,
  registerSpotlightHook, currentSearchRoute, prepareSearchBarNavigation } = await import('./search-bar.ts');
const { SEARCH_DEBOUNCE_MS } = await import('../lib/search/match.ts');

const bar = (): HTMLElement | null => document.querySelector('footer.gallery-footer');
const input = (): HTMLInputElement => document.querySelector<HTMLInputElement>('.gallery-search')!;
const clearBtn = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>('.gallery-search-clear')!;
const view = (): HTMLElement => document.getElementById('view')!;
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, SEARCH_DEBOUNCE_MS + 40));

function type(v: string): void {
  input().value = v;
  input().dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}

test('init mounts exactly one bar as #view\'s sibling, hidden until a route applies', () => {
  initSearchBar();
  initSearchBar(); // idempotent
  const bars = document.querySelectorAll('footer.gallery-footer');
  assert.equal(bars.length, 1);
  assert.equal(view().nextElementSibling, bar());
  assert.equal(bar()!.hidden, true);
});

test('applyRoute: search shows the bar + clearance class; none hides both; the route name is exposed', () => {
  applySearchBarRoute('search', 'gallery');
  assert.equal(bar()!.hidden, false);
  assert.ok(view().classList.contains('has-search-footer'));
  assert.equal(currentSearchRoute(), 'gallery');
  applySearchBarRoute('none', 'tool');
  assert.equal(bar()!.hidden, true);
  assert.ok(!view().classList.contains('has-search-footer'));
  assert.equal(currentSearchRoute(), 'tool');
  applySearchBarRoute('search', 'gallery');
});

test('claim writes placeholder + value, ✕ visibility tracks the value, autoFocus lands', () => {
  const release = claimSearchBar({ placeholder: 'Search tools…', value: 'qr', autoFocus: true });
  assert.equal(input().placeholder, 'Search tools…');
  assert.equal(input().value, 'qr');
  assert.equal(clearBtn().hidden, false);
  assert.equal(document.activeElement, input());
  release();
  // Released → the unclaimed default, and no leftover query.
  assert.equal(input().placeholder, 'Search Lolly…');
  assert.equal(input().value, '');
  assert.equal(clearBtn().hidden, true);
});

test('a stale release cannot clobber the next view\'s claim', () => {
  const releaseA = claimSearchBar({ placeholder: 'A…', value: 'aaa' });
  const releaseB = claimSearchBar({ placeholder: 'B…', value: 'bbb' });
  releaseA(); // stale - B claimed after A
  assert.equal(input().placeholder, 'B…');
  assert.equal(input().value, 'bbb');
  releaseB();
});

test('typing reaches onQuery with the RAW value, once, after the debounce', async () => {
  const calls: string[] = [];
  const release = claimSearchBar({ placeholder: 'T…', onQuery: (q) => calls.push(q) });
  type('Q');
  type('QR '); // two keystrokes inside one debounce window
  assert.deepEqual(calls, []);
  await settle();
  assert.deepEqual(calls, ['QR ']); // raw - no trim, no lowercase (views normalise)
  release();
});

test('the ✕ clears, notifies immediately and refocuses', () => {
  const calls: string[] = [];
  const release = claimSearchBar({ placeholder: 'T…', value: 'abc', onQuery: (q) => calls.push(q) });
  clearBtn().click();
  assert.equal(input().value, '');
  assert.deepEqual(calls, ['']);
  assert.equal(clearBtn().hidden, true);
  assert.equal(document.activeElement, input());
  release();
});

test('Escape ladder: text clears (handled, stops propagating), empty blurs and falls through', async () => {
  const calls: string[] = [];
  const release = claimSearchBar({ placeholder: 'T…', value: 'abc', onQuery: (q) => calls.push(q) });
  let leaked = 0;
  const leakCounter = (): void => { leaked++; };
  document.addEventListener('keydown', leakCounter);
  const esc = () => input().dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  input().focus();
  esc();
  assert.equal(input().value, '');
  assert.deepEqual(calls, ['']);
  assert.equal(document.activeElement, input()); // kept focus for more typing
  assert.equal(leaked, 0);                       // handled → private to the field
  esc();
  assert.notEqual(document.activeElement, input()); // empty → blur
  assert.equal(leaked, 1);                          // unhandled → falls through
  document.removeEventListener('keydown', leakCounter);
  release();
});

test('setSearchBarValue writes the field without notifying the claim', async () => {
  const calls: string[] = [];
  const release = claimSearchBar({ placeholder: 'T…', value: 'abc', onQuery: (q) => calls.push(q) });
  setSearchBarValue('');
  assert.equal(input().value, '');
  assert.equal(clearBtn().hidden, true);
  await settle();
  assert.deepEqual(calls, []);
  release();
});

test('clearSearchBar without focus leaves focus where it was', () => {
  const release = claimSearchBar({ placeholder: 'T…', value: 'abc' });
  input().blur();
  clearSearchBar();
  assert.notEqual(document.activeElement, input());
  release();
});

// ── The spotlight seams (plans/99 M2) ────────────────────────────────────────

test('clearSearchBar: onQuery(\'\') wins when both taps exist; onClear fires when there is no onQuery', () => {
  const both: string[] = [];
  const releaseA = claimSearchBar({
    placeholder: 'A…', value: 'abc',
    onQuery: (q) => both.push(`query:${q}`),
    onClear: () => both.push('clear'),
  });
  clearSearchBar();
  assert.deepEqual(both, ['query:']); // the live tap heard it; onClear did NOT
  releaseA();
  const overlayOnly: string[] = [];
  const releaseB = claimSearchBar({ placeholder: 'B…', value: 'abc', onClear: () => overlayOnly.push('clear') });
  clearSearchBar();
  assert.deepEqual(overlayOnly, ['clear']); // no onQuery → the onClear fallback
  releaseB();
});

test('the kbd hint chip advertises ⌃␣, and hides the moment the field has text', () => {
  const chip = (): HTMLElement => document.querySelector<HTMLElement>('.gallery-search-kbd')!;
  const release = claimSearchBar({ placeholder: 'T…' });
  assert.ok(chip(), 'the chip renders inside the search box');
  assert.equal(chip().textContent, '⌃␣'); // ⌃ only - ⌘ is never advertised (plans/99 section 2f)
  assert.equal(chip().hidden, false);
  type('q');
  assert.equal(chip().hidden, true);  // text → the ✕ takes the corner
  clearSearchBar();
  assert.equal(chip().hidden, false); // cleared → the hint returns
  release();
});

// One controllable fake hook for the remaining tests. Registering it upgrades
// the field to the combobox pattern; the earlier tests above deliberately ran
// hook-free (the M1 behaviour must not depend on the overlay existing).
const hookLog: string[] = [];
let consumeKeys = false;

test('registerSpotlightHook upgrades the field to an ARIA combobox', () => {
  registerSpotlightHook({
    onQueryChanged: (raw) => hookLog.push(`q:${raw}`),
    onKeydown: (e) => { hookLog.push(`k:${e.key}`); return consumeKeys; },
    onRouteChanged: (name, mode) => hookLog.push(`r:${name}:${mode}`),
    openModal: (seed) => hookLog.push(`m:${seed ?? ''}`),
  }, { listboxId: 'test-listbox' });
  assert.equal(input().getAttribute('role'), 'combobox');
  assert.equal(input().getAttribute('aria-autocomplete'), 'list');
  assert.equal(input().getAttribute('aria-expanded'), 'false');
  assert.equal(input().getAttribute('aria-controls'), 'test-listbox');
});

test('typing notifies the hook after the debounce, alongside the claim tap', async () => {
  const calls: string[] = [];
  const release = claimSearchBar({ placeholder: 'T…', onQuery: (q) => calls.push(q) });
  hookLog.length = 0;
  type('qr');
  await settle();
  assert.deepEqual(calls, ['qr']);
  assert.deepEqual(hookLog, ['q:qr']);
  release();
});

test('a consumed hook keydown short-circuits the Escape ladder', () => {
  const release = claimSearchBar({ placeholder: 'T…', value: 'abc' });
  hookLog.length = 0;
  const esc = () => input().dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  consumeKeys = true; // "overlay open" - the hook consumes
  esc();
  assert.equal(input().value, 'abc'); // ladder skipped: the text survives
  consumeKeys = false; // "overlay closed" - falls through to the ladder
  esc();
  assert.equal(input().value, '');    // ladder ran: text cleared
  assert.deepEqual(hookLog.filter((x) => x.startsWith('k:')), ['k:Escape', 'k:Escape']); // hook saw both
  release();
});

test('route transitions reach the hook', () => {
  hookLog.length = 0;
  applySearchBarRoute('none', 'tool');
  applySearchBarRoute('search', 'projects');
  assert.deepEqual(hookLog, ['r:tool:none', 'r:projects:search']);
});

test('the summon chords (⌘K, Ctrl+K, ⌃Space, ⌘Space) summon Spotlight across browse AND tool routes', () => {
  const release = claimSearchBar({ placeholder: 'T…', value: 'qr' });
  const spaceChord = (init: KeyboardEventInit) => {
    const e = new dom.window.KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true, ...init });
    document.dispatchEvent(e);
    return e;
  };
  const kChord = (init: KeyboardEventInit) => {
    const e = new dom.window.KeyboardEvent('keydown', { key: 'k', code: 'KeyK', bubbles: true, cancelable: true, ...init });
    document.dispatchEvent(e);
    return e;
  };
  input().blur();

  // Editing/tool route ('none'): both ⌘K and ⌃Space summon the Spotlight modal!
  applySearchBarRoute('none', 'tool');
  hookLog.length = 0;
  const toolK = kChord({ metaKey: true });
  assert.equal(toolK.defaultPrevented, true);
  assert.deepEqual(hookLog, ['m:qr']);

  hookLog.length = 0;
  const toolSpace = spaceChord({ ctrlKey: true });
  assert.equal(toolSpace.defaultPrevented, true);
  assert.deepEqual(hookLog, ['m:qr']);

  // Browse route ('search') on desktop: summons Spotlight modal with current value.
  applySearchBarRoute('search', 'gallery');
  hookLog.length = 0;
  const handled = spaceChord({ ctrlKey: true });
  assert.equal(handled.defaultPrevented, true);
  assert.deepEqual(hookLog, ['m:qr']);

  // ⌘Space and Ctrl+K are bound too.
  hookLog.length = 0;
  spaceChord({ metaKey: true });
  kChord({ ctrlKey: true });
  assert.deepEqual(hookLog, ['m:qr', 'm:qr']);

  // Modifier soup (e.g. Shift+Ctrl+Space or Ctrl+Meta+Space emoji viewer) is never stolen.
  hookLog.length = 0;
  const shifted = spaceChord({ ctrlKey: true, shiftKey: true });
  const both = spaceChord({ ctrlKey: true, metaKey: true });
  assert.equal(shifted.defaultPrevented, false);
  assert.equal(both.defaultPrevented, false);
  assert.deepEqual(hookLog, []);
  release();
});

// ── A held remount (the gallery redrawn when the full catalog arrives) ────────
// One cycle as navigate() runs it: hold, the outgoing release, the route change,
// then the incoming claim. A claim's own `value` stands in for the ?q= the new
// mount reads back from the address.

/** Hold, release, re-apply the same route; returns nothing - the caller claims next. */
function remount(release: () => void, route = 'gallery'): void {
  prepareSearchBarNavigation(true);
  release();
  applySearchBarRoute('search', route);
}

test('a held remount keeps the typed text, the field, its focus and caret, and the new view hears the text', async () => {
  applySearchBarRoute('search', 'gallery');
  const outgoing: string[] = [];
  const releaseA = claimSearchBar({ placeholder: 'Search tools…', autoFocus: true, onQuery: (q) => outgoing.push(q) });
  const field = input();
  field.focus();
  type('Chart'); // typed during the first paint: its debounce has not fired
  field.setSelectionRange(3, 3);
  hookLog.length = 0;
  remount(releaseA);
  const incoming: string[] = [];
  const releaseB = claimSearchBar({ placeholder: 'Search tools…', value: '', autoFocus: true, onQuery: (q) => incoming.push(q) });
  assert.equal(input(), field, 'the same field, never rebuilt');
  assert.equal(field.value, 'Chart');
  assert.equal(document.activeElement, field);
  assert.deepEqual([field.selectionStart, field.selectionEnd], [3, 3]);
  await settle();
  assert.deepEqual(outgoing, [], 'the torn-down view never hears the text');
  assert.deepEqual(incoming, ['Chart'], 'the remounted view filters by what was typed');
  assert.deepEqual(hookLog, ['q:Chart'], 'the overlay stays open and hears the interrupted keystroke once');
  releaseB();
});

test('a held remount after the debounce fired keeps the exact text and tells the overlay nothing new', async () => {
  applySearchBarRoute('search', 'gallery');
  const releaseA = claimSearchBar({ placeholder: 'Search tools…', onQuery: () => {} });
  type('QR Code ');
  await settle();
  hookLog.length = 0;
  remount(releaseA);
  const incoming: string[] = [];
  // The address holds the gallery's normalised copy, lowercased and trimmed.
  const releaseB = claimSearchBar({ placeholder: 'Search tools…', value: 'qr code', onQuery: (q) => incoming.push(q) });
  assert.equal(input().value, 'QR Code ', 'the field keeps what was typed, not the normalised copy');
  await settle();
  assert.deepEqual(incoming, ['QR Code ']);
  assert.deepEqual(hookLog, [], 'no route change and no repeated query reach the overlay');
  releaseB();
  // Nothing to hand over when the field already matches the claim.
  const releaseC = claimSearchBar({ placeholder: 'Search tools…', onQuery: () => {} });
  type('logo');
  await settle();
  remount(releaseC);
  const quiet: string[] = [];
  const releaseD = claimSearchBar({ placeholder: 'Search tools…', value: 'logo', onQuery: (q) => quiet.push(q) });
  await settle();
  assert.deepEqual(quiet, []);
  releaseD();
});

test('a held remount whose claim brings a new placeholder rebuilds the field with text, focus and caret kept', () => {
  applySearchBarRoute('search', 'gallery');
  const releaseA = claimSearchBar({ placeholder: 'Search tools…', onQuery: () => {} });
  input().focus();
  type('Kart');
  input().setSelectionRange(1, 3, 'backward');
  remount(releaseA);
  // A locale arrival re-mounts the same view with translated chrome.
  const releaseB = claimSearchBar({ placeholder: 'Buscar herramientas…', onQuery: () => {} });
  assert.equal(input().placeholder, 'Buscar herramientas…');
  assert.equal(input().value, 'Kart');
  assert.equal(document.activeElement, input());
  assert.deepEqual([input().selectionStart, input().selectionEnd, input().selectionDirection], [1, 3, 'backward']);
  assert.equal(clearBtn().hidden, false);
  releaseB();
});

test('a held remount does not pull focus back into the field', () => {
  applySearchBarRoute('search', 'gallery');
  const releaseA = claimSearchBar({ placeholder: 'Search tools…', autoFocus: true, onQuery: () => {} });
  type('qr');
  input().blur();
  remount(releaseA);
  const releaseB = claimSearchBar({ placeholder: 'Search tools…', autoFocus: true, onQuery: () => {} });
  assert.notEqual(document.activeElement, input(), 'a redraw leaves focus where the user put it');
  assert.equal(input().value, 'qr');
  releaseB();
});

test('a hold that meets another route resets the bar as an ordinary release would', () => {
  applySearchBarRoute('search', 'gallery');
  const releaseA = claimSearchBar({ placeholder: 'Search tools…', value: 'qr' });
  hookLog.length = 0;
  prepareSearchBarNavigation(true);
  releaseA();
  applySearchBarRoute('none', 'tool');
  assert.equal(input().placeholder, 'Search Lolly…');
  assert.equal(input().value, '');
  assert.deepEqual(hookLog, ['r:tool:none'], 'a real route change still reaches the overlay');
  // The next claim is ordinary again: its own value wins.
  applySearchBarRoute('search', 'gallery');
  const releaseB = claimSearchBar({ placeholder: 'Search tools…', value: 'gradient' });
  assert.equal(input().value, 'gradient');
  releaseB();
});

test('a hold left by a remount that never claimed gives way to the next ordinary navigation', () => {
  applySearchBarRoute('search', 'gallery');
  const releaseA = claimSearchBar({ placeholder: 'Search tools…', onQuery: () => {} });
  type('chart');
  remount(releaseA); // the remounted view fails before it claims the bar
  assert.equal(input().value, 'chart', 'the field waits for the claim that never came');
  // A #/?q=gradient hand-off on the same route is a new query, not a redraw.
  prepareSearchBarNavigation(false);
  applySearchBarRoute('search', 'gallery');
  const releaseB = claimSearchBar({ placeholder: 'Search tools…', value: 'gradient', onQuery: () => {} });
  assert.equal(input().value, 'gradient');
  releaseB();
});

// ── The route table (static scan of main.ts - see the header) ────────────────

const MAIN_SRC = readFileSync(fileURLToPath(new URL('../main.ts', import.meta.url)), 'utf8');

const EXPECTED_FOOTER: Record<string, 'search' | 'none'> = {
  gallery: 'search', utilities: 'search', projects: 'search', catalog: 'search',
  dashboard: 'search', profile: 'search', docs: 'search',
  tool: 'none', pro: 'none', start: 'none', multi: 'none', data: 'none', script: 'none',
  verify: 'none', convert: 'none', lab: 'none', pdf: 'none', components: 'none',
};

test('ROUTES: every route declares footer:, browse routes search, editing/utility routes none', () => {
  const block = MAIN_SRC.slice(MAIN_SRC.indexOf('const ROUTES:'), MAIN_SRC.indexOf('};', MAIN_SRC.indexOf('const ROUTES:')));
  for (const [name, expected] of Object.entries(EXPECTED_FOOTER)) {
    const row = block.match(new RegExp(`^  ${name}: \\{(.*)\\},?$`, 'm'));
    assert.ok(row, `ROUTES has a single-line entry for '${name}'`);
    const m = row![1]!.match(/footer: '(search|none)'/);
    assert.ok(m, `ROUTES.${name} declares footer: explicitly`);
    assert.equal(m![1], expected, `ROUTES.${name} footer mode`);
  }
});

test('navigate() applies the route footer mode + name; boot mounts the singleton once, then the overlay', () => {
  assert.ok(MAIN_SRC.includes("applySearchBarRoute(ROUTES[route.name].footer ?? 'none', route.name)"));
  assert.equal(MAIN_SRC.match(/initSearchBar\(\)/g)?.length, 1);
  // The overlay registers into the bar, so it must boot AFTER it (plans/99 M2).
  // Since plans/155 WP-3 what boots is the SHIM (components/spotlight-boot.ts),
  // which registers a hook synchronously and fetches the overlay on the first
  // query - the ordering rule is unchanged, and a bar left with no hook at all is
  // the failure both this pin and spotlight-boot.test.ts exist to catch.
  const barAt = MAIN_SRC.indexOf('initSearchBar()');
  const spotAt = MAIN_SRC.indexOf('initSpotlightBoot(host)');
  assert.ok(spotAt > barAt && barAt > 0, 'initSpotlightBoot(host) boots directly after initSearchBar()');
});

test('navigate() holds the bar for a forced remount of the same search route, before the outgoing cleanup', () => {
  const navAt = MAIN_SRC.indexOf('async function navigate(');
  const holdAt = MAIN_SRC.indexOf("prepareSearchBarNavigation(opts.force === true && routeSig === prevSig && ROUTES[route.name].footer === 'search');");
  const cleanupAt = MAIN_SRC.indexOf("try { view._cleanup?.(); } catch (e) { console.error('[nav] outgoing view cleanup threw:', e); }");
  assert.ok(navAt > 0 && holdAt > navAt, 'navigate() holds the bar for a same-signature forced remount');
  assert.ok(cleanupAt > holdAt, 'the hold is in place before the outgoing view releases its claim');
  assert.equal(MAIN_SRC.match(/prepareSearchBarNavigation\(/g)?.length, 1, 'navigate() is the one caller');
});

test('mobile bottom bar tracks the active browse route and expands/compacts search on focus and text', () => {
  applySearchBarRoute('search', 'catalog');
  const footer = bar()!;
  const nav = footer.querySelector<HTMLElement>('.gallery-footer-views')!;
  assert.ok(nav, 'mobile bottom browse nav lives in the singleton footer');
  assert.equal(nav.querySelector('[data-vt="catalog"]')?.getAttribute('aria-current'), 'page');
  assert.equal(nav.querySelector('[data-vt="tools"]')?.getAttribute('aria-current'), null);

  // At rest (unfocused, empty), search is collapsed.
  input().blur();
  footer.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
  assert.equal(footer.classList.contains('is-search-open'), false);

  // Focusing search expands it (compacting the 4 view tabs to icons via CSS).
  input().focus();
  input().dispatchEvent(new dom.window.FocusEvent('focusin', { bubbles: true }));
  assert.equal(footer.classList.contains('is-search-open'), true);

  // Typing keeps search expanded even after blur so the active query remains visible.
  type('qr');
  input().blur();
  input().dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
  assert.equal(footer.classList.contains('is-search-open'), true);

  // Clearing and blurring collapses search back to resting state.
  clearSearchBar();
  input().blur();
  input().dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
  assert.equal(footer.classList.contains('is-search-open'), false);

  // Navigating to projects updates the active tab in place without losing the nav element
  // and keeps data-persist-over-fade set so the bar stays solid above .view-fade.
  applySearchBarRoute('search', 'projects');
  assert.equal(footer.querySelector('.gallery-footer-views'), nav);
  assert.equal(nav.querySelector('[data-vt="projects"]')?.getAttribute('aria-current'), 'page');
  assert.equal(nav.querySelector('[data-vt="catalog"]')?.getAttribute('aria-current'), null);
  assert.equal(footer.hasAttribute('data-persist-over-fade'), true);

  // Crossing search <-> none clears data-persist-over-fade.
  applySearchBarRoute('none', 'tool');
  assert.equal(footer.hasAttribute('data-persist-over-fade'), false);
  applySearchBarRoute('search', 'gallery');
  assert.equal(footer.hasAttribute('data-persist-over-fade'), false);
  applySearchBarRoute('search', 'utilities');
  assert.equal(footer.hasAttribute('data-persist-over-fade'), true);
});

test('autoFocus skips mobile widths, coarse pointers, and open modal dialogs', () => {
  const savedMatchMedia = window.matchMedia;
  const savedWidth = window.innerWidth;
  try {
    // Mobile viewport width (<= 640px) via media query: never auto-focus or expand mobile search.
    input().blur();
    (window as { matchMedia: (q: string) => { matches: boolean } }).matchMedia =
      (q: string) => ({ matches: q.includes('pointer: fine') || q.includes('max-width: 640px') });
    let release = claimSearchBar({ placeholder: 'Search Assets…', autoFocus: true });
    assert.notEqual(document.activeElement, input(), 'narrow media skips autoFocus');
    assert.equal(bar()!.classList.contains('is-search-open'), false, 'mobile search stays collapsed');
    release();

    // Narrow innerWidth (<= 640px) even with desktop media stub.
    input().blur();
    (window as { matchMedia: (q: string) => { matches: boolean } }).matchMedia = desktopMatchMedia;
    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    release = claimSearchBar({ placeholder: 'Search projects…', autoFocus: true });
    assert.notEqual(document.activeElement, input(), 'narrow innerWidth skips autoFocus');
    release();
    Object.defineProperty(window, 'innerWidth', { value: savedWidth, configurable: true });

    // Coarse pointer (touch): never auto-focus.
    input().blur();
    (window as { matchMedia: (q: string) => { matches: boolean } }).matchMedia =
      (q: string) => ({ matches: q.includes('pointer: coarse') });
    release = claimSearchBar({ placeholder: 'Search tools…', autoFocus: true });
    assert.notEqual(document.activeElement, input(), 'coarse pointer skips autoFocus');
    release();

    // Open modal dialog on desktop: never steal focus from the dialog.
    input().blur();
    (window as { matchMedia: (q: string) => { matches: boolean } }).matchMedia = desktopMatchMedia;
    const dlg = document.createElement('dialog');
    dlg.setAttribute('open', '');
    document.body.appendChild(dlg);
    try {
      release = claimSearchBar({ placeholder: 'Search Assets…', autoFocus: true });
      assert.notEqual(document.activeElement, input(), 'open modal dialog blocks autoFocus');
      release();
    } finally {
      dlg.remove();
    }

    // Loading card dialog.view-loading[open] on lazy routes: defers focus until it closes.
    input().blur();
    const loadingDlg = document.createElement('dialog');
    loadingDlg.className = 'modal view-loading';
    loadingDlg.setAttribute('open', '');
    document.body.appendChild(loadingDlg);
    try {
      release = claimSearchBar({ placeholder: 'Search Assets…', autoFocus: true });
      assert.equal(document.activeElement, input(), 'dialog.view-loading does not block desktop autoFocus');
      release();
    } finally {
      loadingDlg.remove();
    }
  } finally {
    (window as { matchMedia: typeof savedMatchMedia }).matchMedia = savedMatchMedia;
    Object.defineProperty(window, 'innerWidth', { value: savedWidth, configurable: true });
  }
});

test('autoFocus defers until beginViewLoading closes on lazy browse routes', async () => {
  const { beginViewLoading } = await import('./view-loading.ts');
  const g = globalThis as Record<string, unknown>;
  const saved = {
    MutationObserver: g.MutationObserver,
    HTMLElement: g.HTMLElement,
    Element: g.Element,
    Node: g.Node,
  };
  g.MutationObserver = dom.window.MutationObserver;
  g.HTMLElement = dom.window.HTMLElement;
  g.Element = dom.window.Element;
  g.Node = dom.window.Node;
  // Polyfill dialog.showModal/close in jsdom so beginViewLoading mounts its real modal.
  const proto = dom.window.HTMLDialogElement.prototype as HTMLDialogElement;
  const origShowModal = proto.showModal;
  const origClose = proto.close;
  proto.showModal = function () { this.setAttribute('open', ''); };
  proto.close = function () { this.removeAttribute('open'); this.dispatchEvent(new dom.window.Event('close')); };
  try {
    input().blur();
    const loading = beginViewLoading(Infinity);
    loading.show();
    assert.ok(document.querySelector('dialog.view-loading[open]'), 'loading card is open');
    const release = claimSearchBar({ placeholder: 'Search projects…', autoFocus: true });
    assert.notEqual(document.activeElement, input(), 'focus waits while loading card is open');
    loading.close();
    assert.equal(document.activeElement, input(), 'focus lands on search as soon as loading card closes');
    release();
  } finally {
    proto.showModal = origShowModal;
    proto.close = origClose;
    Object.assign(g, saved);
  }
});
