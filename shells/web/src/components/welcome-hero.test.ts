// SPDX-License-Identifier: MPL-2.0
/**
 * The first-visit greeting (components/welcome-hero.ts): it floats over a corner
 * of the gallery and holds no space, offers one action by audience, settles the welcome on any explicit
 * choice, leaves it alone on a
 * route change, moves rather than repeats when the gallery re-mounts, arrives in the
 * gallery's first paint rather than before or after it, and keeps maintenance waiting
 * only while the mark draws.
 *
 * Run directly (the module imports its stylesheet, so the CSS stub is required):
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/welcome-hero.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.history = dom.window.history as unknown as typeof globalThis.history;
globalThis.location = dom.window.location as unknown as typeof globalThis.location;
globalThis.localStorage = dom.window.localStorage;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;

const { showWelcomeHero, closeWelcomeHero, adoptWelcomeHero, languageMayBeWrong } = await import('./welcome-hero.ts');
const { welcomeSettled, isWelcomeDismissed, WELCOME_DISMISSED_KEY } = await import('../lib/welcome-gate.ts');


const gallery = (): HTMLElement => {
  document.body.innerHTML = '<div class="gallery"><section class="featured"></section></div>';
  return document.querySelector<HTMLElement>('.gallery')!;
};
// Back to the gallery's address, letting its hashchange land first: a late one would
// read as a route change and take down the next greeting.
const fresh = async (): Promise<void> => {
  localStorage.clear();
  if (location.hash !== '#/') { location.hash = '#/'; await new Promise((resolve) => setTimeout(resolve, 10)); }
};
const hero = (): HTMLElement | null => document.querySelector<HTMLElement>('.welcome-hero');
const click = (sel: string): void => { hero()!.querySelector<HTMLElement>(sel)!.click(); };

async function maintenanceMayStart(): Promise<boolean> {
  let open = false;
  void welcomeSettled().then(() => { open = true; });
  await new Promise((resolve) => setTimeout(resolve, 5));
  return open;
}

test('the greeting opens in the gallery, one title and one action', async () => {
  await fresh();
  const root = gallery();
  const done = showWelcomeHero(root, { audience: 'demo' });
  assert.equal(root.firstElementChild, hero(), 'the opening frame, above the featured row');
  assert.equal(hero()!.querySelector('h2')!.textContent, 'Make it yours');
  assert.doesNotMatch(hero()!.textContent ?? '', /stays on this device|One colour is enough/, 'no sentences');
  assert.equal(hero()!.querySelector('.welcome-hero-link--quiet')!.getAttribute('href'), '#/docs/trust/privacy', 'What we store is one press away');
  assert.equal(hero()!.querySelectorAll('.welcome-hero-go').length, 1, 'one primary action');
  assert.equal(hero()!.querySelector('.welcome-hero-go')!.getAttribute('data-choice'), 'make');
  assert.equal(hero()!.querySelector('.welcome-hero-go')!.textContent, 'Edit this design');
  assert.ok(hero()!.querySelector('.welcome-specimen'), 'shows the mini poster specimen');
  assert.equal(hero()!.querySelector('.fauna-slot'), null, 'one thing to look at: the mark, no drawing beside the action');
  assert.equal(document.querySelector('dialog'), null, 'no modal');
  closeWelcomeHero();
  await done;
});

test('a blank install is offered Design System Setup, and Lolly Demo Edit this design', async () => {
  await fresh();
  const done = showWelcomeHero(gallery(), { audience: 'blank' });
  assert.equal(hero()!.querySelector('.welcome-hero-go')!.getAttribute('data-choice'), 'brand');
  assert.match(hero()!.querySelector('.welcome-hero-go')!.textContent ?? '', /Open Design System Setup/);
  assert.equal((hero()!.textContent ?? '').match(/Make it yours/g)?.length, 1, 'the title says so once');
  closeWelcomeHero();
  await done;
});

test('a blank install with a host to install through is offered colours in place of the button', async () => {
  await fresh();
  // The row only needs the host to exist until a colour is pressed.
  const brandHost = {} as NonNullable<Parameters<typeof showWelcomeHero>[1]['brandHost']>;
  const done = showWelcomeHero(gallery(), { audience: 'blank', brandHost });
  assert.equal(hero()!.querySelector('.welcome-hero-go'), null, 'no filled button: the colours carry the emphasis');
  assert.equal(hero()!.querySelectorAll('.welcome-hero-swatch[data-colour]').length, 5);
  const own = hero()!.querySelector('button[data-well-own]');
  assert.equal(own?.getAttribute('aria-haspopup'), 'dialog', 'and a colour of the person\'s own, from Lolly\'s picker');
  assert.equal(hero()!.querySelector('input[type="color"]'), null, 'never the browser\'s colour dialog');
  for (const swatch of hero()!.querySelectorAll('.welcome-hero-swatch[data-colour]')) {
    assert.ok(swatch.getAttribute('aria-label'), 'each colour has a name');
    assert.equal(swatch.getAttribute('aria-pressed'), 'false');
  }
  assert.equal(hero()!.querySelector('.welcome-hero-well-label'), null, 'the title is the row\'s label');
  assert.equal(hero()!.querySelector('.welcome-hero-well')!.getAttribute('aria-labelledby'), 'welcome-hero-title');
  assert.equal(hero()!.querySelector('[data-well-undo]'), null, 'nothing to undo before a colour is chosen');
  closeWelcomeHero();
  await done;
});

test('Lolly Demo keeps Edit this design and offers the colours and live specimen above the button', async () => {
  await fresh();
  const brandHost = {} as NonNullable<Parameters<typeof showWelcomeHero>[1]['brandHost']>;
  const done = showWelcomeHero(gallery(), { audience: 'demo', brandHost });
  assert.equal(hero()!.querySelector('.welcome-hero-go')!.getAttribute('data-choice'), 'make');
  assert.equal(hero()!.querySelector('.welcome-hero-go')!.textContent, 'Edit this design');
  assert.equal(hero()!.querySelectorAll('.welcome-hero-swatch[data-colour]').length, 5);
  assert.ok(hero()!.querySelector('.welcome-specimen'));
  const card = hero()!.querySelector<HTMLElement>('.welcome-hero-card')!;
  const blueSwatch = hero()!.querySelector<HTMLElement>('.welcome-hero-swatch[data-colour="#2F62C9"]')!;
  blueSwatch.dispatchEvent(new dom.window.Event('focusin', { bubbles: true }));
  assert.equal(card.style.getPropertyValue('--wh-specimen'), '#2F62C9', 'focusing or hovering a swatch updates the specimen live');
  assert.ok(hero()!.querySelector('button[data-well-own]'));
  assert.equal(hero()!.querySelector('.welcome-hero-link[data-choice="brand"]'), null, 'the row replaces the Make it yours link');
  closeWelcomeHero();
  await done;
});

test('Edit this design or clicking the mini poster specimen opens Design and settles the welcome', async () => {
  await fresh();
  let done = showWelcomeHero(gallery(), { audience: 'demo' });
  click('.welcome-hero-go[data-choice="make"]');
  assert.equal(await done, 'make');
  assert.equal(location.hash, '#/tool/design?template=brand-starter', 'Design, on the starter poster');
  assert.equal(hero(), null);
  assert.equal(isWelcomeDismissed(), true);

  await fresh();
  done = showWelcomeHero(gallery(), { audience: 'demo' });
  click('.welcome-specimen');
  assert.equal(await done, 'make');
  assert.equal(location.hash, '#/tool/design?template=brand-starter');
});

test('the close button and Escape dismiss for good', async () => {
  await fresh();
  let done = showWelcomeHero(gallery(), { audience: 'demo' });
  click('[data-choice="dismiss"]');
  assert.equal(await done, 'dismiss');
  assert.equal(localStorage.getItem(WELCOME_DISMISSED_KEY), '1');
  await fresh();
  done = showWelcomeHero(gallery(), { audience: 'demo' });
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(await done, 'dismiss');
  assert.equal(isWelcomeDismissed(), true);
});

test('dismissing animates the card away, then takes it out of the page', async () => {
  await fresh();
  const done = showWelcomeHero(gallery(), { audience: 'demo' });
  click('[data-choice="dismiss"]');
  assert.equal(await done, 'dismiss');
  assert.equal(hero(), null, 'the greeting counts as gone at once');
  const leaving = document.querySelector<HTMLElement>('.welcome-hero-leaving');
  assert.ok(leaving, 'the card is still leaving');
  await new Promise(r => setTimeout(r, 1000));
  assert.equal(document.querySelector('.welcome-hero-leaving'), null, 'gone once the animation has had its time');
});

test('a route change takes the greeting down without settling anything', async () => {
  await fresh();
  const done = showWelcomeHero(gallery(), { audience: 'demo' });
  window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
  await done;
  assert.equal(hero(), null);
  assert.equal(isWelcomeDismissed(), false, 'navigation is not a dismissal');
});

test('a gallery re-mount moves the same greeting instead of drawing a second', async () => {
  await fresh();
  const first = showWelcomeHero(gallery(), { audience: 'demo' });
  const el = hero();
  const again = showWelcomeHero(gallery(), { audience: 'demo' });
  assert.equal(again, first, 'the same promise');
  assert.equal(hero(), el, 'the same element, now in the new gallery');
  assert.equal(document.querySelectorAll('.welcome-hero').length, 1);
  closeWelcomeHero();
  await first;
});

test('a decision made while the page loads waits out of the page, then arrives with the gallery', async () => {
  await fresh();
  document.body.innerHTML = '<main id="view"><p class="loading">Loading</p></main>';
  const done = showWelcomeHero(null, { audience: 'demo' });
  assert.equal(hero(), null, 'never shown in the loading view, so nothing there is pushed down');
  const root = gallery();
  adoptWelcomeHero(root);
  assert.equal(root.firstElementChild, hero(), 'placed by the gallery mount, in its first paint');
  closeWelcomeHero();
  await done;
});

test('a later visit puts the greeting in the gallery\'s first paint, and the decision can take it away', async () => {
  await fresh();
  const { placeGalleryWelcome, galleryWelcomeStep, WELCOME_AUDIENCE_KEY } = await import('../views/gallery-welcome.ts');
  const host = {} as never;
  placeGalleryWelcome(gallery(), host);
  assert.equal(hero(), null, 'a first visit has nothing remembered: the decision opens it');
  localStorage.setItem(WELCOME_AUDIENCE_KEY, 'demo');
  placeGalleryWelcome(gallery(), host, { classic: true });
  assert.equal(hero(), null, 'the classic dialog is asked for instead');
  localStorage.setItem(WELCOME_DISMISSED_KEY, '1');
  placeGalleryWelcome(gallery(), host);
  assert.equal(hero(), null, 'a dismissed welcome stays dismissed');
  localStorage.removeItem(WELCOME_DISMISSED_KEY);
  placeGalleryWelcome(gallery(), host);
  click('[data-choice="dismiss"]');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(localStorage.getItem('lolly-privacy-ack'), '1', 'the privacy strip does not follow a card the person closed');
  localStorage.clear();
  localStorage.setItem(WELCOME_AUDIENCE_KEY, 'demo');
  const root = gallery();
  placeGalleryWelcome(root, host);
  assert.equal(root.firstElementChild, hero(), 'opened in the same task as the gallery markup');
  // The decision answers later: this install is locked now, so the welcome is not due.
  const lockedHost = { tokens: { isLocked: async () => true } } as never;
  assert.deepEqual(await galleryWelcomeStep(lockedHost, () => true), { unbranded: false });
  assert.equal(hero(), null, 'taken away without settling anything');
  assert.equal(isWelcomeDismissed(), false);
  assert.equal(localStorage.getItem(WELCOME_AUDIENCE_KEY), null, 'and not remembered for the next visit');
  assert.equal(localStorage.getItem('lolly-privacy-ack'), null, 'nor counted as an answer about privacy');
});

/** A stand-in IntersectionObserver whose band comes into view when `show()` is called. */
let show = (): void => {};
class SeenObserver {
  readonly cb: (entries: Array<{ isIntersecting: boolean }>) => void;
  constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) { this.cb = cb; }
  observe(): void { show = () => this.cb([{ isIntersecting: true }]); }
  disconnect(): void {}
}

test('the mark waits to be seen, draws once, and maintenance waits only for the drawing', async () => {
  await fresh();
  Object.assign(globalThis, { IntersectionObserver: SeenObserver });
  try {
    const done = showWelcomeHero(gallery(), { audience: 'demo' });
    assert.ok(!hero()!.classList.contains('is-drawing') && !hero()!.classList.contains('is-settled'), 'not drawn before the band is seen');
    assert.equal(await maintenanceMayStart(), false, 'held while the mark waits and draws');
    show();
    assert.ok(hero()!.classList.contains('is-drawing'), 'drawing once in view');
    // A gallery re-mount mid-drawing shows the mark finished rather than drawing it twice.
    void showWelcomeHero(gallery(), { audience: 'demo' });
    assert.ok(hero()!.classList.contains('is-settled'));
    assert.equal(localStorage.getItem('lolly-welcome-mark-drawn'), '1', 'a later visit shows the finished mark');
    assert.equal(await maintenanceMayStart(), true, 'released once drawn');
    closeWelcomeHero();
    await done;
  } finally {
    Reflect.deleteProperty(globalThis, 'IntersectionObserver');
  }
});

test('the language chip shows only when the detected language may be wrong', () => {
  Object.defineProperty(dom.window.navigator, 'languages', { value: ['en-AU', 'en'], configurable: true });
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  assert.equal(languageMayBeWrong(), false);
  Object.defineProperty(dom.window.navigator, 'languages', { value: ['de-DE', 'en'], configurable: true });
  assert.equal(languageMayBeWrong(), true);
});

test('touch coarse pointer swaps Double-click sample canvas instruction to Double-tap', async () => {
  const { adaptTouchSamplePrompt } = await import('../views/free-canvas/sample-prompt.ts');
  const canvas = document.createElement('div');
  canvas.innerHTML = '<div class="lolly-box"><div class="lolly-box-text">Double-click any text to edit it. Every colour and typeface here comes from your brand.</div></div>';
  const prevMatch = globalThis.matchMedia;
  try {
    globalThis.matchMedia = ((q: string) => ({ matches: false, media: q })) as unknown as typeof globalThis.matchMedia;
    adaptTouchSamplePrompt(canvas, false);
    assert.match(canvas.textContent ?? '', /Double-click any text/);

    globalThis.matchMedia = ((q: string) => ({ matches: q === '(pointer: coarse)', media: q })) as unknown as typeof globalThis.matchMedia;
    adaptTouchSamplePrompt(canvas, false);
    assert.match(canvas.textContent ?? '', /Double-tap any text/);
  } finally {
    globalThis.matchMedia = prevMatch;
  }
});

test('the greeting is fixed over the gallery, so it can never push the page down', () => {
  const css = readFileSync(new URL('../styles/parts/welcome-hero.css', import.meta.url), 'utf8');
  const rule = /\.welcome-hero,\s*\.welcome-hero-leaving \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(rule, /position: fixed;/);
});
