// SPDX-License-Identifier: MPL-2.0
/**
 * preview-media.ts - the preview element and the ONE motion-playback policy behind it
 * (plans/155 WP-5.3).
 *
 * Run directly:  node --test shells/web/src/lib/preview-media.test.ts
 *
 * The invariant every case here defends is that MOTION COSTS NOTHING UNTIL INTENT. A
 * gallery of 67 tiles that quietly fetches 67 clips is the regression this policy exists
 * to prevent, and it is invisible in a screenshot - so the tests assert on what the markup
 * asks the network for (`src`, `preload`, `autoplay`) rather than on how anything looks.
 *
 * The three off-switches are asserted separately and both ways: with each one on, a play
 * call must leave the element byte-identical to its resting state, and with all of them off
 * the same call must actually start something. A gate that silently stopped gating would
 * otherwise pass every "it plays" test in this file.
 *
 * jsdom with a real origin, matching lib/a11y-prefs.test.ts (this module reads the same
 * <html> data attributes, and prefersReducedMotion needs a controllable matchMedia since
 * jsdom implements none). HTMLMediaElement.play is likewise unimplemented in jsdom, so it
 * is stubbed into a counter - which is exactly what "did this play?" wants to assert.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
const { setFlagMirror, applyPerfUi } = await import('../feature-flags.ts');

// Controllable pointer/motion media queries. `hover: hover` decides which half of the
// policy arms, so every arm test states which device it is describing.
let osReduceMotion = false;
let hoverCapable = true;
(globalThis as { matchMedia?: unknown }).matchMedia = (q: string) => ({
  get matches() {
    if (q.includes('prefers-reduced-motion')) return osReduceMotion;
    return hoverCapable;
  },
  media: q,
  addEventListener() {},
  removeEventListener() {},
});

// jsdom has no media pipeline; play()/pause() are what the policy drives, so count them.
const played: HTMLVideoElement[] = [];
dom.window.HTMLMediaElement.prototype.play = function play(this: HTMLVideoElement) {
  played.push(this);
  return Promise.resolve();
};
dom.window.HTMLMediaElement.prototype.pause = function pause() { /* no pipeline to stop */ };

// A minimal IntersectionObserver: the coarse branch's only dependency, driven by hand so a
// test can say which tiles are visible without a layout engine.
type IoCb = (entries: Array<{ target: Element; isIntersecting: boolean }>) => void;
const observers: Array<{ cb: IoCb; targets: Set<Element>; disconnected: boolean }> = [];
(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = class {
  targets = new Set<Element>();
  disconnected = false;
  cb: IoCb;
  constructor(cb: IoCb) { this.cb = cb; observers.push(this); }
  observe(el: Element): void { this.targets.add(el); }
  unobserve(el: Element): void { this.targets.delete(el); }
  disconnect(): void { this.disconnected = true; }
};

const {
  previewMedia, motionVideoThumb, motionKind, motionPreviewsSuppressed,
  playMotionPreview, stopMotionPreview, playMotionIn, stopMotionIn, armMotionPreviews,
} = await import('./preview-media.ts');

const POSTER = '/catalog/previews/flythrough.svg';
const WEBM = '/tools/flythrough/card.webm';
const APNG = '/tools/pose-geeko/card.png';

function reset(): void {
  localStorage.clear();
  played.length = 0;
  observers.length = 0;
  osReduceMotion = false;
  hoverCapable = true;
  delete document.documentElement.dataset.a11yMotion;
  delete document.documentElement.dataset.a11yPreviews;
  document.documentElement.removeAttribute('data-webgpu-pending');
  document.body.innerHTML = '';
}

test('performance mode stops live media; pointer and touch previews require the explicit button', () => {
  reset(); hoverCapable = true;
  const root = document.createElement('section');
  root.innerHTML = `<button class="card">${previewMedia(POSTER, 'preview', undefined, false, WEBM)}</button>`;
  document.body.append(root);
  const original = root.firstElementChild;
  const img = root.querySelector<HTMLElement>('img')!;
  const arm = armMotionPreviews(root);
  playMotionPreview(img);
  assert.equal(played.length, 1);
  setFlagMirror('perf-ui', true); applyPerfUi(true);
  assert.equal(root.querySelector('video'), null);
  assert.equal(img.hidden, false);
  playMotionPreview(img);
  assert.equal(played.length, 1, 'automatic hover play stays suppressed in performance mode');
  const button = root.querySelector<HTMLButtonElement>('[data-motion-preview-control]')!;
  assert.ok(button);
  assert.equal(button.parentElement?.closest('button, a'), null, 'no nested interactive control');
  let navigations = 0;
  root.addEventListener('click', () => { navigations++; });
  button.click();
  assert.equal(played.length, 2);
  assert.equal(navigations, 0);
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  button.click();
  assert.equal(root.querySelector('video'), null);
  setFlagMirror('perf-ui', false); applyPerfUi(false);
  assert.ok(root.querySelector('[data-motion-preview-control]'), 'explicit Play remains reachable for keyboard-only desktop users while motion is enabled');
  arm.destroy();
  assert.equal(root.firstElementChild, original, 'destroy restores the same card, with its handlers intact');
  assert.equal(root.querySelector('[data-motion-preview-control]'), null);
});

/** One tile: a card wrapper holding exactly one preview element, which is the shape the
 *  hover/focus walk-up looks for on every surface. */
function tile(html: string): HTMLElement {
  const card = document.createElement('div');
  card.className = 'tile';
  card.innerHTML = html;
  document.body.append(card);
  return card;
}

// ── markup ──────────────────────────────────────────────────────────────────

test('a still preview is unchanged - no motion attributes at all', () => {
  reset();
  const html = previewMedia(POSTER, 'gtile-hero-img');
  assert.ok(html.startsWith('<img '), 'still previews stay a plain <img>');
  assert.ok(!html.includes('data-motion'), 'no marker without an anim file');
  assert.ok(html.includes('loading="lazy"'));
});

test('an animated preview ships the STATIC file as src and parks motion in a data attribute', () => {
  reset();
  const html = previewMedia(POSTER, 'gtile-hero-img', undefined, false, WEBM);
  assert.ok(html.includes(`src="${POSTER}"`), 'src is the poster, never the clip');
  assert.ok(!new RegExp(`\\ssrc="${WEBM}"`).test(html), 'the clip is not requested by the markup');
  assert.ok(html.includes('data-motion="video"'));
  assert.ok(html.includes(`data-motion-src="${WEBM}"`));
  assert.ok(html.includes(`data-motion-poster="${POSTER}"`), 'both URLs are on the element');
});

test('an APNG anim is marked raster - it animates in the <img> and needs the poster to pause', () => {
  reset();
  const html = previewMedia(POSTER, 'x', undefined, false, APNG);
  assert.ok(html.includes('data-motion="raster"'));
  assert.equal(motionKind(APNG), 'raster');
  assert.equal(motionKind(WEBM), 'video');
});

test('eager keeps its LCP hints when a motion file is present', () => {
  reset();
  const html = previewMedia(POSTER, 'x', undefined, true, WEBM);
  assert.ok(html.includes('loading="eager"') && html.includes('fetchpriority="high"'),
    'the poster is still the element racing for LCP');
});

test('an HTML card ignores anim - a sandboxed iframe has no src to swap', () => {
  reset();
  const html = previewMedia('/tools/digi-ad/card.html', 'x', undefined, false, WEBM);
  assert.ok(html.startsWith('<iframe '));
  assert.ok(!html.includes('data-motion'));
});

test('a hostile anim URL is escaped, not emitted verbatim', () => {
  reset();
  const evil = '/x.webm" onerror="alert(1)';
  const html = previewMedia(POSTER, 'x', undefined, false, evil);
  assert.ok(!html.includes('onerror="'), `the quote that would break out is escaped: ${html}`);
  assert.ok(html.includes('&quot;'));
});

test('an asset video thumbnail asks the network for nothing and does not autoplay', () => {
  reset();
  const html = motionVideoThumb('/catalog/assets/clip.mp4', 'cat-thumb');
  assert.ok(html.includes('preload="none"'), 'the pre-WP-5.3 markup was preload="metadata"');
  assert.ok(!html.includes('autoplay'), 'the pre-WP-5.3 markup autoplayed every tile');
  assert.ok(html.includes('muted') && html.includes('loop') && html.includes('playsinline'));
  assert.ok(html.includes('data-motion="video"'), 'so the arm can find and gate it');
});

// ── the off-switches ────────────────────────────────────────────────────────

test('each of the three motion off-switches suppresses playback on its own', () => {
  reset();
  assert.equal(motionPreviewsSuppressed(), false, 'nothing on: motion is allowed');

  osReduceMotion = true;
  assert.equal(motionPreviewsSuppressed(), true, 'OS prefers-reduced-motion');
  osReduceMotion = false;

  document.documentElement.dataset.a11yMotion = 'reduce';
  assert.equal(motionPreviewsSuppressed(), true, 'the app pref');
  delete document.documentElement.dataset.a11yMotion;

  document.documentElement.dataset.a11yPreviews = 'hidden';
  assert.equal(motionPreviewsSuppressed(), true, 'hide colourful previews');
  delete document.documentElement.dataset.a11yPreviews;

  assert.equal(motionPreviewsSuppressed(), false, 'and each one clears again');
});

test('with motion suppressed a play leaves the element byte-identical and loads nothing', () => {
  for (const set of [
    () => { osReduceMotion = true; },
    () => { document.documentElement.dataset.a11yMotion = 'reduce'; },
    () => { document.documentElement.dataset.a11yPreviews = 'hidden'; },
  ]) {
    reset();
    set();
    const card = tile(previewMedia(POSTER, 'x', undefined, false, WEBM));
    const before = card.innerHTML;
    playMotionIn(card);
    assert.equal(card.innerHTML, before, 'no <video> created, no src swapped');
    assert.equal(card.querySelectorAll('video').length, 0);
    assert.equal(played.length, 0);

    // The APNG path is the one that cannot pause itself, so it gets its own assertion.
    reset();
    set();
    const apngCard = tile(previewMedia(POSTER, 'x', undefined, false, APNG));
    playMotionIn(apngCard);
    assert.equal(apngCard.querySelector('img')!.getAttribute('src'), POSTER,
      'the APNG is never swapped in, so its bytes are never fetched');
  }
  reset();
});

// ── play / stop ─────────────────────────────────────────────────────────────

test('a raster (APNG) preview swaps to the motion file and back to the poster', () => {
  reset();
  const card = tile(previewMedia(POSTER, 'x', undefined, false, APNG));
  const img = card.querySelector('img')!;
  playMotionIn(card);
  assert.equal(img.getAttribute('src'), APNG);
  stopMotionIn(card);
  assert.equal(img.getAttribute('src'), POSTER, 'the still sibling IS the pause state');
});

test('a webm preview upgrades to a <video> on play and is torn back down on stop', () => {
  reset();
  const card = tile(previewMedia(POSTER, 'gtile-hero-img', undefined, false, WEBM));
  const img = card.querySelector('img')!;
  playMotionIn(card);
  const video = card.querySelector('video')!;
  assert.ok(video, 'a real video element is created only now');
  assert.equal(video.getAttribute('src'), WEBM);
  assert.equal(video.getAttribute('poster'), POSTER, 'poster = the frame already on screen, so no flash');
  assert.equal(video.className, img.className, 'it inherits the box the img had');
  assert.ok(video.muted && video.loop, 'muted+loop, or a browser refuses to start it');
  assert.ok(img.hidden);
  assert.equal(played.length, 1);
  assert.equal(video.dataset.motion, undefined, 'only the img keeps the marker');

  playMotionIn(card);
  assert.equal(card.querySelectorAll('video').length, 1, 'play is idempotent');

  stopMotionIn(card);
  assert.equal(card.querySelectorAll('video').length, 0, 'the element is removed, not parked');
  assert.equal(img.hidden, false);
  assert.equal(img.getAttribute('src'), POSTER);
});

test('only one preview in the app moves at a time, across surfaces and across drivers', () => {
  reset();
  // The gallery drives hover from its own tile hook while the arm drives focus, and a picker
  // opens over a gallery that is still playing - so the guard cannot live in either one.
  const galleryTile = tile(motionVideoThumb('/gallery.mp4', 'x'));
  const pickerTile = tile(motionVideoThumb('/picker.mp4', 'x'));
  let galleryPaused = 0;
  galleryTile.querySelector('video')!.pause = () => { galleryPaused++; };

  playMotionIn(galleryTile);
  playMotionIn(pickerTile);
  assert.equal(galleryPaused, 1, 'starting the second stopped the first');
  assert.deepEqual(played.map(v => v.getAttribute('src')), ['/gallery.mp4', '/picker.mp4']);
});

test('stopping a never-started asset video does not seek it (a seek would fetch)', () => {
  reset();
  const card = tile(motionVideoThumb('/clip.mp4', 'cat-thumb'));
  const video = card.querySelector('video')!;
  let seeks = 0;
  Object.defineProperty(video, 'currentTime', { get: () => 0, set: () => { seeks++; } });
  stopMotionPreview(video);
  assert.equal(seeks, 0);
});

// ── the arm: hover / focus ──────────────────────────────────────────────────

test('pointer-fine: hovering a tile plays it, leaving stops it, and only one plays at a time', () => {
  reset();
  hoverCapable = true;
  const a = tile(motionVideoThumb('/a.mp4', 'cat-thumb'));
  const b = tile(motionVideoThumb('/b.mp4', 'cat-thumb'));
  const arm = armMotionPreviews(document.body);
  const va = a.querySelector('video')!, vb = b.querySelector('video')!;

  a.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
  assert.deepEqual(played, [va]);

  // Moving inside the SAME card (image to caption) is not a leave.
  const out = new dom.window.Event('pointerout', { bubbles: true });
  Object.defineProperty(out, 'relatedTarget', { value: va });
  a.dispatchEvent(out);
  assert.equal(played.length, 1, 'nothing restarted, nothing stopped');

  b.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
  assert.deepEqual(played, [va, vb], 'the second tile takes over');
  assert.equal(observers.length, 0, 'a hover device arms no observer');
  arm.destroy();
});

test('keyboard focus never autoplays on any device (plan 420 explicit Play)', () => {
  reset();
  hoverCapable = false;
  const card = tile(motionVideoThumb('/a.mp4', 'cat-thumb'));
  const arm = armMotionPreviews(document.body);
  card.dispatchEvent(new dom.window.Event('focusin', { bubbles: true }));
  assert.equal(played.length, 0, 'keyboard focus does not autoplay');
  const btn = document.body.querySelector<HTMLButtonElement>('[data-motion-preview-control]')!;
  assert.ok(btn, 'explicit Play button is mounted for coarse/touch surfaces');
  btn.click();
  assert.equal(played.length, 1, 'explicit Play starts playback');
  arm.destroy();
});

test('hover:false leaves hover to the surface own hook and never autoplays on focus', () => {
  reset();
  hoverCapable = true;
  const card = tile(motionVideoThumb('/a.mp4', 'cat-thumb'));
  const arm = armMotionPreviews(document.body, { hover: false });
  card.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
  assert.equal(played.length, 0, 'no delegated hover, so no double play');
  card.dispatchEvent(new dom.window.Event('focusin', { bubbles: true }));
  assert.equal(played.length, 0, 'focus never autoplays');
  arm.destroy();
});

test('destroy stops whatever is playing and disconnects the observer', () => {
  reset();
  hoverCapable = true;
  const card = tile(motionVideoThumb('/a.mp4', 'cat-thumb'));
  const arm = armMotionPreviews(document.body);
  card.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
  let paused = 0;
  card.querySelector('video')!.pause = () => { paused++; };
  arm.destroy();
  assert.equal(paused, 1);
  card.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
  assert.equal(played.length, 1, 'the listeners are gone');
});

// ── the arm: coarse / touch ─────────────────────────────────────────────────

test('coarse: touch never autoplays on scroll and uses explicit Play with off-screen release', () => {
  reset();
  hoverCapable = false;
  const near = tile(motionVideoThumb('/near.mp4', 'cat-thumb'));
  const far = tile(motionVideoThumb('/far.mp4', 'cat-thumb'));

  const arm = armMotionPreviews(document.body);
  assert.equal(observers.length, 0, 'no scroll-centered autoplay observer on touch');
  assert.equal(played.length, 0, 'nothing autoplays before explicit tap');

  const [btnNear, btnFar] = [...document.body.querySelectorAll<HTMLButtonElement>('[data-motion-preview-control]')];
  assert.ok(btnNear && btnFar);
  btnNear.click();
  assert.deepEqual(played.map(v => v.getAttribute('src')), ['/near.mp4'], 'explicit tap starts one preview');
  assert.equal(observers.length, 1, 'active explicit preview observes visibility for scroll-away release');
  observers[0]!.cb([...observers[0]!.targets].map(target => ({ target, isIntersecting: false })));
  assert.equal(btnNear.getAttribute('aria-pressed'), 'false', 'scrolling off-screen stops explicit playback');

  btnFar.click();
  assert.deepEqual(played.map(v => v.getAttribute('src')), ['/near.mp4', '/far.mp4']);
  arm.destroy();
  assert.equal(observers.at(-1)!.disconnected, true);
  assert.equal(near.isConnected && far.isConnected, true);
});

test('a stale surface never starts a preview after it closed', () => {
  reset();
  hoverCapable = false;
  tile(motionVideoThumb('/a.mp4', 'cat-thumb'));
  let live = true;
  const arm = armMotionPreviews(document.body, { isCurrent: () => live });
  live = false;
  document.body.querySelector<HTMLButtonElement>('[data-motion-preview-control]')!.click();
  assert.equal(played.length, 0);
  arm.destroy();
});

test('an unmarked element is never touched, and a grid gap plays nothing', () => {
  reset();
  hoverCapable = true;
  tile('<img class="x" src="/still.svg">');
  const arm = armMotionPreviews(document.body);
  document.body.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
  assert.equal(played.length, 0);
  arm.destroy();
});


test('verified preview elements remain blank until approved bytes arrive and show refusals', async () => {
  const { hydrateVerifiedPreviews } = await import('./preview-media.ts');
  const root = document.createElement('div');
  root.innerHTML = '<img data-verified-preview="/catalog/previews/fixture.svg"><iframe data-verified-preview="/tools/demo/card.html"></iframe>';
  document.body.appendChild(root);
  let release: (url: string) => void = () => {};
  const result = hydrateVerifiedPreviews(root, async url => {
    if (url.endsWith('.html')) throw new Error('fixture unavailable');
    return new Promise<string>(resolve => { release = resolve; });
  });
  const image = root.querySelector('img')!; const card = root.querySelector('iframe')!;
  assert.equal(image.hasAttribute('src'), false); assert.equal(card.hasAttribute('src'), false);
  release('blob:verified-preview'); await result;
  assert.equal(image.getAttribute('src'), 'blob:verified-preview');
  assert.equal(card.hasAttribute('src'), false); assert.equal(card.dataset.previewRefused, 'true');
  assert.match(root.textContent ?? '', /Preview unavailable/);
  root.remove();
});

test('motion previews hold still while the WebGPU startup check runs, then only the actually hovered tile plays', async () => {
  reset();
  hoverCapable = true;
  document.documentElement.setAttribute('data-webgpu-pending', '');
  assert.equal(motionPreviewsSuppressed(), true, 'held while the check runs');
  const first = tile(motionVideoThumb('/first.mp4', 'cat-thumb'));
  const second = tile(motionVideoThumb('/second.mp4', 'cat-thumb'));
  // Simulate document.body matching :hover (pointer over empty space) while ONLY second is hovered.
  const origMatches = dom.window.Element.prototype.matches;
  const secondVideo = second.querySelector('video')!;
  dom.window.Element.prototype.matches = function matches(this: Element, sel: string) {
    if (sel === ':hover') return this === document.body || this === second || this === secondVideo;
    return origMatches.call(this, sel);
  } as typeof origMatches;
  try {
    const arm = armMotionPreviews(document.body);
    second.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
    assert.equal(played.length, 0, 'the hovered tile waits for the check');
    document.documentElement.removeAttribute('data-webgpu-pending');
    await new Promise(resolve => setTimeout(resolve, 0)); // the attribute observer's delivery
    assert.equal(motionPreviewsSuppressed(), false);
    assert.deepEqual(played.map(v => v.getAttribute('src')), ['/second.mp4'], 'only the genuinely hovered tile plays, not the first tile via ancestor :hover');
    assert.ok(first.isConnected);
    arm.destroy();
  } finally {
    dom.window.Element.prototype.matches = origMatches;
  }
  reset();
});

test('desktop fine-pointer surfaces mount explicit Play controls for keyboard-only users and remove them when motion is disabled', async () => {
  reset();
  hoverCapable = true;
  const { setMotionPreviewsEnabled } = await import('./motion-preview-gate.ts');
  const card = tile(motionVideoThumb('/desk.mp4', 'cat-thumb'));
  const arm = armMotionPreviews(document.body);
  const btn = document.body.querySelector<HTMLButtonElement>('[data-motion-preview-control]');
  assert.ok(btn, 'fine-pointer desktop mounts explicit Play button for keyboard users');
  card.dispatchEvent(new dom.window.Event('focusin', { bubbles: true }));
  assert.equal(played.length, 0, 'focusin never autoplays');
  btn.click();
  assert.equal(played.length, 1, 'explicit Play button starts playback');
  setMotionPreviewsEnabled(false);
  assert.equal(document.body.querySelector('[data-motion-preview-control]'), null, 'disabling motion removes explicit controls');
  setMotionPreviewsEnabled(true);
  arm.destroy();
  reset();
});

test('picker/preview-media obeys motion kill switch, Save-Data, and foreground render pressure', async () => {
  reset();
  hoverCapable = true;
  const { setMotionPreviewsEnabled } = await import('./motion-preview-gate.ts');
  const { beginRender } = await import('./render-busy.ts');
  const card = tile(motionVideoThumb('/a.mp4', 'cat-thumb'));
  const video = card.querySelector('video')!;
  const arm = armMotionPreviews(document.body);

  // Kill switch stops playback and refuses even explicit playback.
  card.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }));
  assert.equal(played.length, 1);
  setMotionPreviewsEnabled(false);
  playMotionPreview(video, true);
  assert.equal(played.length, 1, 'explicit play cannot restart when motion kill switch is off');
  setMotionPreviewsEnabled(true);

  // Foreground render pressure stops playback and refuses explicit restart.
  const endRender = beginRender();
  playMotionPreview(video, false);
  playMotionPreview(video, true);
  assert.equal(played.length, 1, 'foreground render pressure blocks preview-media playback');
  endRender();

  // Save-Data suppresses hover autoplay while allowing explicit Play.
  Object.defineProperty(dom.window.navigator, 'connection', { configurable: true, value: { saveData: true } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
  playMotionPreview(video, false);
  assert.equal(played.length, 1, 'Save-Data suppresses automatic playback');
  playMotionPreview(video, true);
  assert.equal(played.length, 2, 'explicit Play still works under Save-Data');
  Object.defineProperty(dom.window.navigator, 'connection', { configurable: true, value: { saveData: false } });
  arm.destroy();
  reset();
});
