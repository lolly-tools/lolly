// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { beginDirectExport } from '../bridge/export-progress.ts';
import { __resetJobsForTest, startJob } from '../lib/jobs.ts';
import {
  GALLERY_MOTION_STORAGE_KEY,
  isMotionPreviewsEnabled,
  setMotionPreviewsEnabled,
  stopActiveMotionPlayer,
} from '../lib/motion-preview-gate.ts';
import { beginRender } from '../lib/render-busy.ts';
import {
  armGalleryMotion,
  galleryMotionToggleHtml,
  wireGalleryMotionToggle,
  type MountedTemplateStage,
  type MotionTemplateEntry,
} from './gallery-motion-player.ts';
import { mountGalleryPlay } from './gallery-play.ts';
import { commitPoster } from './gallery-poster.ts';
import { cardMarkup } from './gallery-tiles.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.test/#/' });
const win = dom.window;
const doc = win.document;

Object.assign(globalThis, {
  window: win,
  document: doc,
  localStorage: win.localStorage,
  HTMLElement: win.HTMLElement,
  Element: win.Element,
  Node: win.Node,
  Event: win.Event,
  CustomEvent: win.CustomEvent,
  MutationObserver: win.MutationObserver,
});

// Controllable environment state for deterministic media / pointer / network tests.
const env = {
  fineHover: true,
  reducedMotion: false,
  saveData: false,
  hidden: false,
  canPlayWebm: 'probably',
  autoplayError: null as Error | null,
  videoCreated: 0,
  videoReleased: 0,
  videoPlayCalls: 0,
  maxConcurrentDecoders: 0,
  liveDecoders: 0,
};

Object.defineProperty(doc, 'hidden', {
  configurable: true,
  get: () => env.hidden,
});
Object.defineProperty(doc, 'visibilityState', {
  configurable: true,
  get: () => (env.hidden ? 'hidden' : 'visible'),
});

Object.defineProperty(win.navigator, 'connection', {
  configurable: true,
  get: () => ({ saveData: env.saveData }),
});
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: win.navigator,
});

interface MockMql {
  readonly media: string;
  readonly matches: boolean;
  readonly listeners: Set<() => void>;
  addEventListener(type: string, fn: () => void): void;
  removeEventListener(type: string, fn: () => void): void;
  dispatchChange(): void;
}

const mqls: MockMql[] = [];
const mockMatchMedia = (query: string): MediaQueryList => {
  const listeners = new Set<() => void>();
  const mql: MockMql = {
    media: query,
    get matches() {
      if (query.includes('prefers-reduced-motion')) return env.reducedMotion;
      if (query.includes('hover: hover')) return env.fineHover;
      return false;
    },
    listeners,
    addEventListener(type: string, fn: () => void) {
      if (type === 'change') listeners.add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      if (type === 'change') listeners.delete(fn);
    },
    dispatchChange() {
      for (const fn of [...listeners]) fn();
    },
  };
  mqls.push(mql);
  return mql as unknown as MediaQueryList;
};
win.matchMedia = mockMatchMedia;
(globalThis as { matchMedia?: typeof mockMatchMedia }).matchMedia = mockMatchMedia;

// Deterministic IntersectionObserver and ResizeObserver fakes.
type IoEntry = { target: Element; isIntersecting: boolean };
const ioInstances: Array<{
  cb: (entries: IoEntry[]) => void;
  targets: Set<Element>;
  disconnected: boolean;
}> = [];

class FakeIntersectionObserver {
  targets = new Set<Element>();
  disconnected = false;
  cb: (entries: IoEntry[]) => void;
  constructor(cb: (entries: IoEntry[]) => void) {
    this.cb = cb;
    ioInstances.push(this);
  }
  observe(el: Element): void { this.targets.add(el); }
  unobserve(el: Element): void { this.targets.delete(el); }
  disconnect(): void { this.disconnected = true; this.targets.clear(); }
}

const roInstances: Array<{ disconnected: boolean }> = [];
class FakeResizeObserver {
  disconnected = false;
  cb: () => void;
  constructor(cb: () => void) { this.cb = cb; roInstances.push(this); }
  observe(): void {}
  unobserve(): void {}
  disconnect(): void { this.disconnected = true; }
}

Object.assign(win, { IntersectionObserver: FakeIntersectionObserver, ResizeObserver: FakeResizeObserver });
Object.assign(globalThis, { IntersectionObserver: FakeIntersectionObserver, ResizeObserver: FakeResizeObserver });

// Stub HTMLMediaElement methods (jsdom has no media pipeline).
const activeVideoEls = new Set<HTMLVideoElement>();
win.HTMLMediaElement.prototype.canPlayType = function canPlayType(mime: string) {
  if (mime === 'video/webm') return env.canPlayWebm as CanPlayTypeResult;
  return 'probably';
};
win.HTMLMediaElement.prototype.play = function play(this: HTMLVideoElement) {
  env.videoPlayCalls++;
  if (!activeVideoEls.has(this)) {
    activeVideoEls.add(this);
    env.videoCreated++;
    env.liveDecoders++;
    env.maxConcurrentDecoders = Math.max(env.maxConcurrentDecoders, env.liveDecoders);
  }
  if (env.autoplayError) return Promise.reject(env.autoplayError);
  return Promise.resolve();
};
win.HTMLMediaElement.prototype.pause = function pause() {};
win.HTMLMediaElement.prototype.load = function load(this: HTMLVideoElement) {
  if (!this.hasAttribute('src') && activeVideoEls.has(this)) {
    activeVideoEls.delete(this);
    env.videoReleased++;
    env.liveDecoders = Math.max(0, env.liveDecoders - 1);
  }
};

function trackListeners(target: EventTarget): { count: () => number; restore: () => void } {
  const origAdd = target.addEventListener.bind(target);
  const origRemove = target.removeEventListener.bind(target);
  const entries = new Map<string, Set<EventListenerOrEventListenerObject>>();
  target.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject | null, opts?: boolean | AddEventListenerOptions) => {
    if (listener) {
      let set = entries.get(type);
      if (!set) { set = new Set(); entries.set(type, set); }
      set.add(listener);
    }
    return origAdd(type, listener, opts);
  }) as typeof target.addEventListener;
  target.removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject | null, opts?: boolean | EventListenerOptions) => {
    if (listener) entries.get(type)?.delete(listener);
    return origRemove(type, listener, opts);
  }) as typeof target.removeEventListener;
  return {
    count: () => [...entries.values()].reduce((sum, s) => sum + s.size, 0),
    restore: () => {
      target.addEventListener = origAdd;
      target.removeEventListener = origRemove;
    },
  };
}

function resetAll(): void {
  stopActiveMotionPlayer();
  __resetJobsForTest();
  win.localStorage.clear();
  env.fineHover = true;
  env.reducedMotion = false;
  env.saveData = false;
  env.hidden = false;
  env.canPlayWebm = 'probably';
  env.autoplayError = null;
  env.videoCreated = 0;
  env.videoReleased = 0;
  env.videoPlayCalls = 0;
  env.maxConcurrentDecoders = 0;
  env.liveDecoders = 0;
  activeVideoEls.clear();
  ioInstances.length = 0;
  roInstances.length = 0;
  mqls.length = 0;
  delete doc.documentElement.dataset.theme;
  delete doc.documentElement.dataset.a11yMotion;
  delete doc.documentElement.dataset.a11yPreviews;
  delete doc.documentElement.dataset.motionPreviews;
  doc.body.innerHTML = '';
}

function makePointerEvent(type: string, init: { pointerType?: string; relatedTarget?: EventTarget | null } = {}): Event {
  const ev = new win.MouseEvent(type, { bubbles: true, cancelable: true, relatedTarget: init.relatedTarget ?? null });
  Object.defineProperty(ev, 'pointerType', { value: init.pointerType ?? 'mouse' });
  return ev;
}

function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function flushMicrotasks(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}

function buildPilotGrid() {
  const grid = doc.createElement('div');
  grid.className = 'tool-masonry';

  // 1. Animated template tile (Design with 2 slides: 1 animated + 1 static).
  const designTool = {
    id: 'design',
    name: 'Design',
    description: 'Design animated graphics.',
    status: 'official',
    category: 'designer',
    formats: ['png', 'webm'],
    examples: [
      {
        label: 'Title reveal',
        templateId: 'launch-snap',
        values: {},
        motion: { collection: 'Launch', recipe: 'snap', durationMs: 1200, posterMs: 600, beats: ['Arrive', 'Hold'] },
      },
      {
        label: 'Static card',
        templateId: 'still-poster',
        values: {},
      },
    ],
  };

  // 2. Static control tile (no motion metadata).
  const staticTool = {
    id: 'qr-code',
    name: 'QR Code',
    description: 'Make a QR code.',
    status: 'official',
    category: 'everyone',
    formats: ['svg', 'png'],
    examples: [{ label: 'Default QR', values: {} }],
  };

  grid.innerHTML = cardMarkup(designTool, undefined, [], false) + cardMarkup(staticTool, undefined, [], false);

  // Set poster src on both tiles to simulate loaded Plan 419 posters.
  const designTile = grid.querySelector<HTMLElement>('.gtile[data-tool-id="design"]')!;
  const templateSlide = designTile.querySelector<HTMLElement>('.gcar-slide[data-motion-template="launch-snap"]')!;
  const templatePoster = templateSlide.querySelector<HTMLImageElement>('.gcar-img')!;
  templatePoster.src = 'https://lolly.test/posters/launch-snap.png';
  templateSlide.classList.add('is-loaded');

  const staticTile = grid.querySelector<HTMLElement>('.gtile[data-tool-id="qr-code"]')!;
  const staticSlide = staticTile.querySelector<HTMLElement>('.gcar-slide')!;
  staticSlide.querySelector<HTMLImageElement>('.gcar-img')!.src = 'https://lolly.test/posters/qr.png';
  staticSlide.classList.add('is-loaded');

  // 3. Timeline clip tile (bounded video preview over a static poster).
  const clipTile = doc.createElement('article');
  clipTile.className = 'gtile gtile--has-preview';
  clipTile.dataset.toolId = 'timeline-demo';
  const gcar = doc.createElement('div');
  gcar.className = 'gcar has-art';
  gcar.dataset.tool = 'timeline-demo';
  const track = doc.createElement('ol');
  track.className = 'gcar-track';
  const clipSlide = doc.createElement('li');
  clipSlide.className = 'gcar-slide gcar-slide--ex is-loaded';
  clipSlide.dataset.exIndex = '0';
  clipSlide.dataset.motionDuration = '2000';
  const openA = doc.createElement('a');
  openA.className = 'gcar-open';
  openA.href = '#/tool/timeline-demo?example=0';
  openA.title = 'Timeline sample';
  const clipPoster = doc.createElement('img');
  clipPoster.className = 'gcar-img';
  clipPoster.src = 'https://lolly.test/posters/timeline.png';
  clipPoster.dataset.motion = 'video';
  clipPoster.dataset.motionSrc = 'https://lolly.test/clips/timeline.webm';
  clipPoster.dataset.motionPoster = 'https://lolly.test/posters/timeline.png';
  openA.append(clipPoster);
  clipSlide.append(openA);
  track.append(clipSlide);
  gcar.append(track);
  clipTile.append(gcar);
  grid.append(clipTile);

  doc.body.append(grid);
  return { grid, designTile, templateSlide, templatePoster, staticTile, staticSlide, clipTile, clipSlide, clipPoster };
}

function makeTemplateHarness(opts: { throwOnMount?: boolean; throwOnSeek?: boolean; delayMs?: number } = {}) {
  let loadCalls = 0;
  let mountCalls = 0;
  let liveStages = 0;
  const soughtMs: number[] = [];
  let pendingMountResolve: (() => void) | null = null;

  const loadTemplate = async (_id: string): Promise<MotionTemplateEntry> => {
    loadCalls++;
    if (opts.delayMs) await wait(opts.delayMs);
    return {
      values: { headline: 'Hello' },
      motion: { collection: 'Launch', recipe: 'snap', durationMs: 1200, posterMs: 600, beats: ['Arrive', 'Hold'] },
    };
  };

  const mountTemplate = async (): Promise<MountedTemplateStage> => {
    mountCalls++;
    if (opts.throwOnMount) throw new Error('Mount failed');
    if (opts.delayMs) {
      await new Promise<void>(resolve => { pendingMountResolve = resolve; setTimeout(resolve, opts.delayMs); });
    }
    const stage = doc.createElement('div');
    const canvas = doc.createElement('div');
    stage.append(canvas);
    liveStages++;
    env.liveDecoders++;
    env.maxConcurrentDecoders = Math.max(env.maxConcurrentDecoders, env.liveDecoders);
    let destroyed = false;
    return {
      stage,
      canvas,
      width: 320,
      height: 240,
      seek(ms: number) {
        if (opts.throwOnSeek) throw new Error('First frame seek failed');
        soughtMs.push(ms);
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        stage.remove();
        liveStages = Math.max(0, liveStages - 1);
        env.liveDecoders = Math.max(0, env.liveDecoders - 1);
      },
    };
  };

  const fakeHost = {} as unknown as import('@lolly-tools/core/host-v1').HostV1;

  return {
    fakeHost,
    loadTemplate,
    mountTemplate,
    get loadCalls() { return loadCalls; },
    get mountCalls() { return mountCalls; },
    get liveStages() { return liveStages; },
    soughtMs,
    releaseMount: () => pendingMountResolve?.(),
  };
}

function makeFrameClock() {
  let currentMs = 1000;
  let nextId = 1;
  const pending = new Map<number, FrameRequestCallback>();
  return {
    now: () => currentMs,
    raf: (cb: FrameRequestCallback) => {
      const id = nextId++;
      pending.set(id, cb);
      return id;
    },
    cancelRaf: (id: number) => { pending.delete(id); },
    step(deltaMs: number) {
      currentMs += deltaMs;
      const entries = [...pending.entries()];
      pending.clear();
      for (const [, cb] of entries) cb(currentMs);
    },
    get pendingCount() { return pending.size; },
  };
}

test('pilot setup: motion tiles get Play preview and zero payload before interaction; static control stays untouched', () => {
  resetAll();
  const { grid, templateSlide, staticTile, clipSlide } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
  });

  // Animated template slide carries metadata and Play preview button.
  const tplBtn = templateSlide.querySelector<HTMLButtonElement>('[data-motion-play]');
  assert.ok(tplBtn, 'animated template has Play preview button');
  assert.equal(tplBtn.textContent, 'Play preview');
  assert.equal(templateSlide.dataset.motionDuration, '1200');
  assert.equal(templateSlide.dataset.motionPosterMs, '600');

  // Timeline clip slide gets an injected sibling Play preview button and NO <video> yet.
  const clipBtn = clipSlide.querySelector<HTMLButtonElement>('[data-motion-play]');
  assert.ok(clipBtn, 'timeline clip slide gets Play preview button');
  assert.equal(clipBtn.closest('a, button:not([data-motion-play])'), null, 'button is never nested inside a link');
  assert.equal(clipSlide.querySelector('video'), null, 'no <video> before interaction');

  // Static control tile stays completely untouched.
  assert.equal(staticTile.querySelector('[data-motion-play]'), null, 'static tile has no motion control');
  assert.equal(tpl.loadCalls, 0, 'zero template fetches before interaction');
  assert.equal(env.videoCreated, 0, 'zero decoders before interaction');

  player.destroy();
  assert.equal(clipSlide.querySelector('[data-motion-injected]'), null, 'injected buttons clean up on destroy');
});

test('unsupported codec keeps poster visible with zero blank frame and zero decoders', async () => {
  resetAll();
  env.canPlayWebm = '';
  const { grid, clipSlide, clipPoster } = buildPilotGrid();
  const player = armGalleryMotion(grid);

  clipSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!.click();
  await flushMicrotasks();

  assert.equal(player.getState(), 'idle');
  assert.equal(env.videoPlayCalls, 0, 'play() is never called for an unsupported codec');
  assert.equal(clipSlide.querySelector('video'), null, 'no blank <video> mounted');
  assert.equal(clipPoster.hidden, false, 'poster remains visible underneath');
  assert.equal(player.getStats().activeDecoders, 0);
  assert.match(clipSlide.querySelector('.gcar-motion-status')?.textContent ?? '', /not supported/i);

  player.destroy();
});

test('failed first frame (video error, first-frame timeout, and template mount error) never shows a blank frame', async () => {
  resetAll();
  const { grid, clipSlide, clipPoster, templateSlide, templatePoster } = buildPilotGrid();
  const tpl = makeTemplateHarness({ throwOnSeek: true });
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    firstFrameTimeoutMs: 35,
  });

  // Case 1: video emits error before first frame.
  clipSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!.click();
  await flushMicrotasks();
  const video1 = clipSlide.querySelector<HTMLVideoElement>('video')!;
  assert.ok(video1);
  assert.equal(video1.parentElement?.dataset.motionReady, 'false', 'layer stays transparent until first frame');
  assert.equal(clipPoster.hidden, false, 'poster stays visible underneath');
  video1.dispatchEvent(new win.Event('error'));
  assert.equal(player.getState(), 'idle');
  assert.equal(clipSlide.querySelector('video'), null);
  assert.equal(clipPoster.hidden, false);
  assert.equal(player.getStats().activeDecoders, 0);

  // Case 2: video stalls and hits first-frame timeout.
  clipSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!.click();
  await flushMicrotasks();
  assert.equal(clipSlide.querySelector<HTMLElement>('.gcar-motion-layer')?.dataset.motionReady, 'false');
  await wait(55);
  assert.equal(player.getState(), 'idle');
  assert.equal(clipSlide.querySelector('video'), null);
  assert.equal(clipPoster.hidden, false);
  assert.equal(player.getStats().activeDecoders, 0);

  // Case 3: template first seek(0) throws.
  templateSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!.click();
  await flushMicrotasks();
  assert.equal(player.getState(), 'idle');
  assert.equal(tpl.liveStages, 0, 'failed stage is destroyed immediately');
  assert.equal(templatePoster.hidden, false, 'template poster stays visible');
  assert.equal(player.getStats().activeDecoders, 0);

  player.destroy();
});

test('blocked autoplay tears down cleanly, preserves poster, and keeps explicit Play ready', async () => {
  resetAll();
  env.autoplayError = new Error('NotAllowedError');
  const { grid, clipSlide, clipPoster } = buildPilotGrid();
  const player = armGalleryMotion(grid, { hoverDwellMs: 25 });

  clipSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'mouse' }));
  await wait(45);
  await flushMicrotasks();

  assert.equal(player.getState(), 'idle');
  assert.equal(clipSlide.querySelector('video'), null, 'blocked video is removed');
  assert.equal(clipPoster.hidden, false, 'poster stays visible underneath');
  assert.equal(player.getStats().activeDecoders, 0);
  const restBtn = clipSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!;
  assert.equal(restBtn.hidden, false, 'explicit Play button remains available');

  // Once autoplay is permitted again, explicit click plays muted.
  env.autoplayError = null;
  restBtn.click();
  await flushMicrotasks();
  const video = clipSlide.querySelector<HTMLVideoElement>('video')!;
  assert.ok(video);
  assert.equal(video.muted, true, 'always muted');
  assert.equal(video.volume, 0, 'no stray audio');
  video.dispatchEvent(new win.Event('loadeddata'));
  assert.equal(player.getState(), 'playing');

  player.destroy();
});

test('fast pointer sweeps trigger zero fetches or decoders; deliberate dwell plays once and leave restores poster immediately', async () => {
  resetAll();
  const { grid, templateSlide, templatePoster, clipSlide } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    hoverDwellMs: 50,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  // Fast sweeps across tiles (< 50ms dwell).
  for (let i = 0; i < 4; i++) {
    templateSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'mouse' }));
    await wait(12);
    templateSlide.dispatchEvent(makePointerEvent('pointerout', { pointerType: 'mouse', relatedTarget: doc.body }));
    clipSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'mouse' }));
    await wait(12);
    clipSlide.dispatchEvent(makePointerEvent('pointerout', { pointerType: 'mouse', relatedTarget: doc.body }));
  }
  await wait(70);
  assert.equal(tpl.loadCalls, 0, 'fast sweeps load zero templates');
  assert.equal(env.videoCreated, 0, 'fast sweeps create zero video decoders');
  assert.equal(player.getStats().playCount, 0);

  // Deliberate hover dwell starts muted sample playback.
  templateSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'mouse' }));
  await wait(75);
  await flushMicrotasks();
  assert.equal(player.getState(), 'playing');
  assert.equal(tpl.liveStages, 1);
  assert.equal(templatePoster.hidden, false, 'poster remains underneath while playing');

  // Leaving restores poster immediately.
  templateSlide.dispatchEvent(makePointerEvent('pointerout', { pointerType: 'mouse', relatedTarget: doc.body }));
  assert.equal(player.getState(), 'idle');
  assert.equal(tpl.liveStages, 0);
  assert.equal(templateSlide.querySelector('.gcar-motion-layer'), null);
  assert.equal(templatePoster.hidden, false);

  player.destroy();
});

test('rapid theme changes mid-play and mid-load stop playback immediately without losing the poster', async () => {
  resetAll();
  const { grid, templateSlide, templatePoster } = buildPilotGrid();
  const tpl = makeTemplateHarness({ delayMs: 25 });
  const clock = makeFrameClock();
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  // Start playing and wait for mount.
  const firstPlay = player.play(templateSlide, 'explicit');
  await wait(70);
  await firstPlay;
  assert.equal(player.getState(), 'playing');
  assert.equal(tpl.liveStages, 1);

  // Flip themes rapidly mid-play.
  for (const theme of ['dark', 'light', 'brand', 'dark', 'light']) {
    doc.documentElement.dataset.theme = theme;
  }
  await flushMicrotasks();

  assert.equal(player.getState(), 'idle');
  assert.equal(tpl.liveStages, 0);
  assert.equal(player.getStats().activeDecoders, 0);
  assert.equal(templatePoster.hidden, false);
  assert.equal(templatePoster.getAttribute('src'), 'https://lolly.test/posters/launch-snap.png');

  // Also test theme change mid-async-load: late stage is discarded immediately.
  const midLoad = player.play(templateSlide, 'explicit');
  await wait(10);
  doc.documentElement.dataset.theme = 'dark';
  await wait(70);
  await midLoad;

  assert.equal(player.getState(), 'idle');
  assert.equal(tpl.liveStages, 0, 'late-resolving stage was destroyed without mounting');
  assert.equal(player.getStats().activeDecoders, 0);

  player.destroy();
});

test('keyboard focus never autoplays; explicit Play shows Pause, Replay, and Open this example without navigating', async () => {
  resetAll();
  const { grid, templateSlide, staticTile } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();
  const opened: string[] = [];
  let cardNavigations = 0;
  grid.addEventListener('click', () => { cardNavigations++; });

  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    hoverDwellMs: 25,
    onOpenExample: href => opened.push(href),
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  // Focusing the tile or Play button never autoplays.
  const playBtn = templateSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!;
  playBtn.focus();
  templateSlide.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  await wait(60);
  assert.equal(player.getState(), 'idle');
  assert.equal(tpl.loadCalls, 0);

  // First click on Play preview starts playback and NEVER navigates.
  playBtn.click();
  await flushMicrotasks();
  assert.equal(cardNavigations, 0, 'first click on Play preview never bubbles to card navigation');
  assert.equal(player.getState(), 'playing');

  const controls = templateSlide.querySelector<HTMLElement>('[data-motion-controls]')!;
  const pauseBtn = controls.querySelector<HTMLButtonElement>('[data-motion-action="pause"]')!;
  const replayBtn = controls.querySelector<HTMLButtonElement>('[data-motion-action="replay"]')!;
  const openLink = controls.querySelector<HTMLAnchorElement>('[data-motion-action="open"]')!;
  assert.equal(pauseBtn.textContent, 'Pause');
  assert.equal(replayBtn.textContent, 'Replay');
  assert.equal(openLink.textContent, 'Open this example');
  for (const action of [pauseBtn, replayBtn, openLink]) {
    assert.ok(action.querySelector('svg'));
    assert.equal(action.title, action.textContent);
    assert.ok(action.querySelector('.visually-hidden'));
  }

  // Advance playback halfway, then Pause, Replay, and check Escape + focusout.
  clock.step(600);
  assert.equal(player.getProgress(), 0.5);
  pauseBtn.click();
  assert.equal(player.getState(), 'paused');
  assert.equal(clock.pendingCount, 0, 'paused sample cancels animation frame loop');
  assert.equal(controls.querySelector<HTMLButtonElement>('[data-motion-action="play"]')?.textContent, 'Play preview');

  replayBtn.click();
  assert.equal(player.getState(), 'playing');
  assert.equal(player.getProgress(), 0, 'Replay resets sample to 0');

  // Completing the bounded sample stops the loop and enters ended state.
  clock.step(1250);
  assert.equal(player.getState(), 'ended');
  assert.equal(clock.pendingCount, 0);

  // Escape stops and restores poster + focus to Play preview button.
  controls.querySelector<HTMLButtonElement>('[data-motion-action="play"]')!.focus();
  templateSlide.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(player.getState(), 'idle');
  assert.equal(doc.activeElement, playBtn);

  // Moving focus out of the active tile restores the poster immediately.
  playBtn.click();
  await flushMicrotasks();
  assert.equal(player.getState(), 'playing');
  templateSlide.dispatchEvent(new win.FocusEvent('focusout', { bubbles: true, relatedTarget: staticTile }));
  assert.equal(player.getState(), 'idle');

  // Open this example stops playback and opens that example link.
  playBtn.click();
  await flushMicrotasks();
  templateSlide.querySelector<HTMLAnchorElement>('[data-motion-action="open"]')!.click();
  assert.equal(player.getState(), 'idle');
  assert.equal(opened.length, 1);
  assert.match(opened[0]!, /#\/tool\/design/);

  player.destroy();
});

test('touch scrolling never autoplays; first touch tap never navigates; scroll away stops and releases decoder', async () => {
  resetAll();
  env.fineHover = false;
  const { grid, clipSlide, clipPoster } = buildPilotGrid();
  let navigations = 0;
  grid.addEventListener('click', () => { navigations++; });

  const player = armGalleryMotion(grid, { hoverDwellMs: 20 });

  // Hover/pointerover and touch scroll across tile never start playback.
  clipSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'touch' }));
  const ts = new win.Event('touchstart', { bubbles: true });
  Object.defineProperty(ts, 'touches', { value: [{ clientX: 50, clientY: 100 }] });
  clipSlide.dispatchEvent(ts);
  const tm = new win.Event('touchmove', { bubbles: true });
  Object.defineProperty(tm, 'touches', { value: [{ clientX: 50, clientY: 145 }] });
  clipSlide.dispatchEvent(tm);
  clipSlide.dispatchEvent(new win.Event('touchend', { bubbles: true }));
  await wait(40);
  assert.equal(player.getState(), 'idle');
  assert.equal(env.videoCreated, 0);

  // Trailing synthetic click right after a touch scroll is suppressed.
  const playBtn = clipSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!;
  playBtn.click();
  await flushMicrotasks();
  assert.equal(player.getState(), 'idle', 'scrolled touch gesture does not start playback');

  // Fresh tap on Play preview starts playback without navigating.
  const freshTouch = new win.Event('touchstart', { bubbles: true });
  Object.defineProperty(freshTouch, 'touches', { value: [{ clientX: 50, clientY: 100 }] });
  playBtn.dispatchEvent(freshTouch);
  playBtn.dispatchEvent(new win.Event('touchend', { bubbles: true }));
  playBtn.click();
  await flushMicrotasks();
  assert.equal(navigations, 0, 'first tap on Play never navigates');
  const video = clipSlide.querySelector<HTMLVideoElement>('video')!;
  assert.ok(video);
  video.dispatchEvent(new win.Event('loadeddata'));
  assert.equal(player.getState(), 'playing');

  // Synthetic touch pointerout does NOT kill explicit touch playback.
  clipSlide.dispatchEvent(makePointerEvent('pointerout', { pointerType: 'touch', relatedTarget: doc.body }));
  assert.equal(player.getState(), 'playing');

  // Scrolling the tile out of view stops and releases the decoder immediately.
  const activeIo = ioInstances.at(-1)!;
  activeIo.cb([...activeIo.targets].map(target => ({ target, isIntersecting: false })));
  assert.equal(player.getState(), 'idle');
  assert.equal(player.getStats().activeDecoders, 0);
  assert.equal(clipPoster.hidden, false);

  player.destroy();
});

test('carousel progress (.gcar-dots) stays distinct from playback progress (.gcar-motion-progress)', async () => {
  resetAll();
  const { grid, designTile, templateSlide } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  const track = designTile.querySelector<HTMLElement>('.gcar-track')!;
  Object.defineProperty(track, 'clientWidth', { configurable: true, value: 300 });
  const dots = [...designTile.querySelectorAll<HTMLElement>('.gcar-dot')];
  assert.equal(dots.length, 2, 'carousel has 2 example dots');
  assert.ok(dots[0]!.classList.contains('is-active'));

  await player.play(templateSlide, 'explicit');
  const progressEl = templateSlide.querySelector<HTMLElement>('.gcar-motion-progress')!;
  assert.equal(progressEl.getAttribute('role'), 'progressbar');
  assert.equal(progressEl.dataset.progressKind, 'playback');

  clock.step(600);
  assert.equal(progressEl.getAttribute('aria-valuenow'), '50');
  assert.ok(dots[0]!.classList.contains('is-active'), 'playback progress does not alter carousel dot state');
  assert.equal(dots[1]!.classList.contains('is-active'), false);

  // Swiping carousel to slide 2 stops playback and clears playback progress bar.
  track.scrollLeft = 300;
  track.dispatchEvent(new win.Event('scroll'));
  assert.equal(player.getState(), 'idle');
  assert.equal(templateSlide.querySelector('.gcar-motion-progress'), null);
  assert.equal(designTile.querySelectorAll('.gcar-dot').length, 2, 'carousel dots remain untouched');

  player.destroy();
});

test('foreground render pressure (plan 421 jobs, direct export, render-busy) stops play and blocks new decoders', async () => {
  resetAll();
  const { grid, clipSlide, templateSlide } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  // 1. Plan 421 heavy job stops active playback immediately.
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');
  const job = startJob({ title: 'Exporting video', heavy: true });
  assert.equal(player.getState(), 'idle', 'active playback stops when a heavy job starts');
  assert.equal(player.getStats().activeDecoders, 0);

  // While busy, explicit play is refused.
  await player.play(clipSlide, 'explicit');
  assert.equal(player.getState(), 'idle');
  assert.equal(env.videoCreated, 0);

  job.finish();
  job.settle();

  // 2. Direct export also stops active playback immediately.
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');
  const endDirect = beginDirectExport();
  assert.equal(player.getState(), 'idle');
  endDirect();

  // 3. Legacy beginRender also stops active playback immediately.
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');
  const endRender = beginRender();
  assert.equal(player.getState(), 'idle');
  endRender();

  // Once idle again, playback resumes cleanly.
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');

  player.destroy();
});

test('save-data, reduced motion, tab hide, and independent kill switch enforce static defaults while retaining Plan 419 posters', async () => {
  resetAll();
  const { grid, clipSlide, clipPoster, templateSlide, templatePoster } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    hoverDwellMs: 20,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  // Save-Data: hover dwell stays static; explicit Play works and is stoppable.
  env.saveData = true;
  clipSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'mouse' }));
  await wait(45);
  assert.equal(player.getState(), 'idle', 'Save-Data prevents hover autoplay');
  clipSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!.click();
  await flushMicrotasks();
  clipSlide.querySelector<HTMLVideoElement>('video')!.dispatchEvent(new win.Event('loadeddata'));
  assert.equal(player.getState(), 'playing', 'manual playback still works under Save-Data');
  player.stop();
  assert.equal(player.getState(), 'idle');
  env.saveData = false;

  // Reduced motion: hover dwell stays static, mid-play change stops immediately, manual playback stays stoppable.
  env.reducedMotion = true;
  templateSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'mouse' }));
  await wait(45);
  assert.equal(player.getState(), 'idle', 'reduced motion prevents hover autoplay');
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');
  player.pause();
  assert.equal(player.getState(), 'paused', 'manual playback under reduced motion is stoppable');
  player.stop();

  // Mid-play OS reduced-motion change stops immediately.
  env.reducedMotion = false;
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');
  env.reducedMotion = true;
  for (const mql of mqls) if (mql.media.includes('prefers-reduced-motion')) mql.dispatchChange();
  assert.equal(player.getState(), 'idle', 'OS reduced-motion change stops playback immediately');
  env.reducedMotion = false;

  // Tab hide stops immediately.
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');
  env.hidden = true;
  doc.dispatchEvent(new win.Event('visibilitychange'));
  assert.equal(player.getState(), 'idle', 'tab hide stops playback immediately');
  env.hidden = false;

  // Independent kill switch (and View options toggle) disables motion without touching Plan 419 posters.
  const toggleHost = doc.createElement('div');
  toggleHost.innerHTML = galleryMotionToggleHtml();
  doc.body.append(toggleHost);
  const untoggle = wireGalleryMotionToggle(toggleHost);
  const checkbox = toggleHost.querySelector<HTMLInputElement>('[data-gallery-motion-toggle]')!;
  assert.equal(checkbox.checked, true);

  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');
  checkbox.checked = false;
  checkbox.dispatchEvent(new win.Event('change'));

  assert.equal(isMotionPreviewsEnabled(doc), false);
  assert.equal(doc.documentElement.dataset.motionPreviews, 'off');
  assert.equal(win.localStorage.getItem(GALLERY_MOTION_STORAGE_KEY), 'off');
  assert.equal(player.getState(), 'idle', 'kill switch stops active playback immediately');

  // Neither hover nor explicit Play runs while kill switch is off, while posters remain intact.
  await player.play(clipSlide, 'explicit');
  assert.equal(player.getState(), 'idle');
  assert.equal(clipPoster.hidden, false);
  assert.equal(templatePoster.hidden, false);

  // Re-enabling restores playback cleanly.
  setMotionPreviewsEnabled(true, doc);
  assert.equal(checkbox.checked, true);
  assert.equal(doc.documentElement.dataset.motionPreviews, undefined);
  await player.play(templateSlide, 'explicit');
  assert.equal(player.getState(), 'playing');

  untoggle();
  player.destroy();
});

test('single active player enforcement across tiles and across two armed shells never allows a second decoder', async () => {
  resetAll();
  const { grid, templateSlide, clipSlide } = buildPilotGrid();
  const tpl = makeTemplateHarness({ delayMs: 20 });
  const clock = makeFrameClock();
  const playerA = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  // Start async template on tile 1, then immediately start video clip on tile 2.
  const first = playerA.play(templateSlide, 'explicit');
  const second = playerA.play(clipSlide, 'explicit');
  await wait(60);
  await Promise.all([first, second]);

  clipSlide.querySelector<HTMLVideoElement>('video')?.dispatchEvent(new win.Event('loadeddata'));
  assert.equal(playerA.getActiveCard(), clipSlide);
  assert.equal(tpl.liveStages, 0, 'superseded async template stage was discarded');
  assert.equal(env.maxConcurrentDecoders, 1, 'never more than one decoder at a time');

  // A second armed surface stops playerA before starting its own tile.
  const secondGrid = doc.createElement('div');
  const secondTile = doc.createElement('article');
  secondTile.className = 'gtile';
  secondTile.innerHTML = '<div class="gcar"><ol class="gcar-track"><li class="gcar-slide"><a class="gcar-open" href="#/tool/other"><img class="gcar-img" data-motion="video" data-motion-src="https://lolly.test/clips/b.webm" src="https://lolly.test/posters/b.png"></a></li></ol></div>';
  secondGrid.append(secondTile);
  doc.body.append(secondGrid);
  const secondSlide = secondGrid.querySelector<HTMLElement>('.gcar-slide')!;
  const playerB = armGalleryMotion(secondGrid);

  await playerB.play(secondSlide, 'explicit');
  secondSlide.querySelector<HTMLVideoElement>('video')?.dispatchEvent(new win.Event('loadeddata'));
  assert.equal(playerA.getState(), 'idle', 'first surface stopped when second surface started');
  assert.equal(playerB.getState(), 'playing');
  assert.equal(env.maxConcurrentDecoders, 1, 'shell-wide decoder cap stays at 1');

  playerA.destroy();
  playerB.destroy();
});

test('30 play/stop cycles return decoder, observer, animation frame, and listener counts to baseline', async () => {
  resetAll();
  const { grid, templateSlide, clipSlide } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();
  const rootListeners = trackListeners(grid);
  const docListeners = trackListeners(doc);

  const preArmRoot = rootListeners.count();
  const preArmDoc = docListeners.count();

  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  const armedRoot = rootListeners.count();
  const armedDoc = docListeners.count();
  const mqlBaseline = mqls.reduce((sum, m) => sum + m.listeners.size, 0);

  for (let i = 0; i < 30; i++) {
    if (i % 2 === 0) {
      await player.play(templateSlide, 'explicit');
      assert.equal(player.getState(), 'playing');
      clock.step(40);
      player.stop();
    } else {
      await player.play(clipSlide, 'explicit');
      const v = clipSlide.querySelector<HTMLVideoElement>('video')!;
      assert.ok(v);
      assert.equal(v.muted, true);
      v.dispatchEvent(new win.Event('loadeddata'));
      assert.equal(player.getState(), 'playing');
      player.stop();
    }
    assert.equal(player.getState(), 'idle');
  }

  const stats = player.getStats();
  assert.equal(stats.playCount, 30);
  assert.equal(stats.stopCount, 30);
  assert.equal(stats.activeDecoders, 0, 'decoder count returned to 0');
  assert.equal(stats.activeFrames, 0, 'animation frame count returned to 0');
  assert.equal(stats.activePlayObservers, 0, 'per-play observer count returned to 0');
  assert.equal(tpl.liveStages, 0, 'all template stages destroyed');
  assert.equal(env.liveDecoders, 0, 'all video decoders released');
  assert.equal(clock.pendingCount, 0, 'no leaked rAF callbacks');
  assert.equal(rootListeners.count(), armedRoot, 'root listener count returned to armed baseline');
  assert.equal(docListeners.count(), armedDoc, 'document listener count returned to armed baseline');
  assert.equal(mqls.reduce((sum, m) => sum + m.listeners.size, 0), mqlBaseline, 'matchMedia listener count returned to baseline');

  player.destroy();
  assert.equal(rootListeners.count(), preArmRoot, 'destroy removes all root listeners');
  assert.equal(docListeners.count(), preArmDoc, 'destroy removes all document listeners');
  assert.equal(mqls.reduce((sum, m) => sum + m.listeners.size, 0), 0, 'destroy removes all matchMedia listeners');

  rootListeners.restore();
  docListeners.restore();
});

test('keyboard reachability under Plan 418 roving tabindex keeps active card motion controls tabbable and handles Escape', async () => {
  resetAll();
  const { grid, designTile, templateSlide, staticTile } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();

  const viewEl = doc.createElement('div');
  grid.replaceWith(viewEl);
  viewEl.append(grid);

  const play = mountGalleryPlay({
    viewEl,
    gridEl: grid,
    canAddToProjects: () => false,
    onAddToProjects: () => {},
    onOpenOptions: () => {},
  });
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  // Focus the motion-capable card's primary link: Play preview on the active card gets tabindex="0".
  const primary = designTile.querySelector<HTMLElement>('.gtile-name')!;
  const playBtn = templateSlide.querySelector<HTMLButtonElement>('[data-motion-play]')!;
  primary.focus();
  primary.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  assert.equal(playBtn.getAttribute('tabindex'), '0', 'Play preview on active roving card is keyboard-reachable');
  assert.equal(staticTile.querySelector<HTMLElement>('.gtile-name')?.getAttribute('tabindex'), '-1', 'inactive cards stay out of Tab order');

  // Start playback and let Plan 418's MutationObserver re-sync roving tabindex.
  playBtn.click();
  await flushMicrotasks();
  const controls = templateSlide.querySelector<HTMLElement>('[data-motion-controls]')!;
  const pauseBtn = controls.querySelector<HTMLButtonElement>('[data-motion-action="pause"]')!;
  const replayBtn = controls.querySelector<HTMLButtonElement>('[data-motion-action="replay"]')!;
  const openLink = controls.querySelector<HTMLAnchorElement>('[data-motion-action="open"]')!;
  assert.equal(pauseBtn.getAttribute('tabindex'), '0', 'Pause remains keyboard-reachable');
  assert.equal(replayBtn.getAttribute('tabindex'), '0', 'Replay remains keyboard-reachable');
  assert.equal(openLink.getAttribute('tabindex'), '0', 'Open this example remains keyboard-reachable');

  // Escape stops playback in capture phase and returns focus to Play preview (not hijacked by Plan 418).
  pauseBtn.focus();
  pauseBtn.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(player.getState(), 'idle');
  assert.equal(doc.activeElement, playBtn);

  player.destroy();
  play.destroy();
});

test('production gallery cardMarkup emits bounded video clip attributes for catalog tool.anim and survives Plan 419 poster commit', async () => {
  resetAll();
  const grid = doc.createElement('div');
  grid.className = 'tool-masonry';
  const audiogramTool = {
    id: 'audiogram',
    name: 'Audiogram',
    description: 'Turn an audio clip into an animated waveform.',
    status: 'official',
    category: 'everyone',
    formats: ['png', 'webm'],
    anim: '/tools/audiogram/card.webm',
    examples: [{ values: {} }],
  };
  grid.innerHTML = cardMarkup(audiogramTool, undefined, [], false);
  doc.body.append(grid);

  const slide = grid.querySelector<HTMLElement>('.gcar-slide')!;
  assert.equal(slide.dataset.motion, 'video');
  assert.equal(slide.dataset.motionSrc, '/tools/audiogram/card.webm');
  assert.equal(slide.querySelector('[data-motion-play]')?.textContent, 'Play preview');
  assert.equal(grid.querySelector('video'), null, 'zero <video> before interaction');

  // Simulate Plan 419 committing a decoded poster image onto the slide.
  const decodedImg = doc.createElement('img');
  decodedImg.className = 'gcar-img';
  decodedImg.src = 'https://lolly.test/posters/audiogram.png';
  commitPoster(slide, decodedImg, '#/tool/audiogram');
  assert.equal(slide.dataset.motion, 'video', 'Plan 419 commitPoster preserves data-motion');
  assert.equal(slide.dataset.motionSrc, '/tools/audiogram/card.webm', 'Plan 419 commitPoster preserves data-motion-src');

  const player = armGalleryMotion(grid);
  slide.querySelector<HTMLButtonElement>('[data-motion-play]')!.click();
  await flushMicrotasks();
  const video = slide.querySelector<HTMLVideoElement>('video')!;
  assert.ok(video, 'production cardMarkup video clip plays through the video driver');
  assert.equal(video.muted, true);
  assert.equal(decodedImg.hidden, false, 'Plan 419 poster stays visible underneath');
  video.dispatchEvent(new win.Event('loadeddata'));
  assert.equal(player.getState(), 'playing');

  player.destroy();
});

test('Open this example carries the seeded template route and stays connected for delegated gallery click handlers', async () => {
  resetAll();
  const { grid, templateSlide } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  const clock = makeFrameClock();

  // Delegated gallery click listener without onOpenExample: verifies anchor stays connected during bubble phase.
  let delegatedSlideIndex: string | undefined;
  let delegatedToolId: string | undefined;
  let delegatedHref: string | null = null;
  grid.addEventListener('click', (e) => {
    const target = e.target as Element;
    const slide = target.closest<HTMLElement>('.gcar-slide[data-ex-index]');
    const tile = target.closest<HTMLElement>('.gtile');
    if (slide && tile && target.closest('[data-motion-action="open"]')) {
      e.preventDefault();
      delegatedSlideIndex = slide.dataset.exIndex;
      delegatedToolId = tile.dataset.toolId;
      delegatedHref = target.closest<HTMLAnchorElement>('a')?.getAttribute('href') ?? null;
    }
  });

  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    now: clock.now,
    raf: clock.raf,
    cancelRaf: clock.cancelRaf,
  });

  await player.play(templateSlide, 'explicit');
  const openLink = templateSlide.querySelector<HTMLAnchorElement>('[data-motion-action="open"]')!;
  assert.equal(openLink.getAttribute('href'), '#/tool/design?template=launch-snap', 'Open link carries seeded template route before poster commit');

  openLink.click();
  assert.equal(delegatedToolId, 'design', 'anchor stayed connected for delegated gallery click handler');
  assert.equal(delegatedSlideIndex, '0');
  assert.equal(delegatedHref, '#/tool/design?template=launch-snap');
  await flushMicrotasks();
  assert.equal(player.getState(), 'idle', 'playback stops cleanly after click dispatch');

  player.destroy();
});

test('post-mount async contextSignature rejection destroys mounted stage and exits loading state cleanly', async () => {
  resetAll();
  const { grid, templateSlide, templatePoster } = buildPilotGrid();
  const tpl = makeTemplateHarness();
  let sigCalls = 0;
  const player = armGalleryMotion(grid, {
    host: tpl.fakeHost,
    loadTemplate: tpl.loadTemplate,
    mountTemplate: tpl.mountTemplate,
    contextSignature: async () => {
      sigCalls++;
      if (sigCalls === 2) throw new Error('Token read failed mid-mount');
      return 'sig-1';
    },
  });

  await player.play(templateSlide, 'explicit');
  assert.equal(sigCalls, 2);
  assert.equal(tpl.mountCalls, 1);
  assert.equal(tpl.liveStages, 0, 'mounted stage was destroyed on post-mount error');
  assert.equal(player.getState(), 'idle', 'controls do not stay stuck in loading');
  assert.equal(player.getStats().activeDecoders, 0);
  assert.equal(templatePoster.hidden, false);

  player.destroy();
});

test('Card and List compact layouts suppress hover playback and stop active playback when layout switches', async () => {
  resetAll();
  const { grid, clipSlide, clipPoster } = buildPilotGrid();
  const player = armGalleryMotion(grid, { hoverDwellMs: 20 });

  // Card layout hides controls: hover dwell and explicit play must not run.
  grid.dataset.browseLayout = 'card';
  clipSlide.dispatchEvent(makePointerEvent('pointerover', { pointerType: 'mouse' }));
  await wait(45);
  assert.equal(player.getState(), 'idle');
  assert.equal(env.videoCreated, 0);
  await player.play(clipSlide, 'explicit');
  assert.equal(player.getState(), 'idle');

  // Switch back to Grid, start playback, then switch to List mid-play: stops immediately.
  delete grid.dataset.browseLayout;
  await player.play(clipSlide, 'explicit');
  clipSlide.querySelector<HTMLVideoElement>('video')!.dispatchEvent(new win.Event('loadeddata'));
  assert.equal(player.getState(), 'playing');

  grid.dataset.browseLayout = 'list';
  await flushMicrotasks();
  assert.equal(player.getState(), 'idle', 'switching to List stops playback immediately');
  assert.equal(player.getStats().activeDecoders, 0);
  assert.equal(clipPoster.hidden, false);

  player.destroy();
});

test('raster replay enforces first-frame decode readiness and timeout; pause clears native raster decoder', async () => {
  resetAll();
  const grid = doc.createElement('div');
  grid.className = 'tool-masonry';
  grid.innerHTML = `<article class="gtile gtile--has-preview" data-tool-id="apng-demo"><div class="gcar has-art"><ol class="gcar-track"><li class="gcar-slide gcar-slide--ex is-loaded" data-ex-index="0" data-motion="raster" data-motion-src="https://lolly.test/clips/anim.png" data-motion-duration="1000"><a class="gcar-open" href="#/tool/apng-demo"><img class="gcar-img" src="https://lolly.test/posters/anim.png"></a></li></ol></div></article>`;
  doc.body.append(grid);
  const slide = grid.querySelector<HTMLElement>('.gcar-slide')!;
  const poster = slide.querySelector<HTMLImageElement>('.gcar-img')!;
  const clock = makeFrameClock();

  const origDecode = win.HTMLImageElement.prototype.decode;
  let nextDecode: (() => Promise<void>) = () => Promise.resolve();
  win.HTMLImageElement.prototype.decode = function decode() { return nextDecode(); };

  try {
    const player = armGalleryMotion(grid, {
      firstFrameTimeoutMs: 35,
      now: clock.now,
      raf: clock.raf,
      cancelRaf: clock.cancelRaf,
    });

    // Initial play waits for decode before revealing.
    let resolveFirst!: () => void;
    nextDecode = () => new Promise<void>(resolve => { resolveFirst = resolve; });
    const playPromise = player.play(slide, 'explicit');
    await flushMicrotasks();
    const layer = slide.querySelector<HTMLElement>('.gcar-motion-layer')!;
    assert.equal(layer.dataset.motionReady, 'false', 'raster stays hidden until first frame decodes');
    assert.equal(poster.hidden, false);
    resolveFirst();
    await playPromise;
    assert.equal(layer.dataset.motionReady, 'true');
    assert.equal(player.getState(), 'playing');

    // Pause stops the native raster image decoder by clearing src.
    player.pause();
    assert.equal(player.getState(), 'paused');
    assert.equal(layer.dataset.motionReady, 'false');
    assert.equal(slide.querySelector<HTMLImageElement>('.gcar-motion-raster')?.hasAttribute('src'), false, 'paused raster clears src so native frames stop');

    // Replay re-gates on first-frame readiness and honours timeout on stall.
    nextDecode = () => new Promise<void>(() => {});
    await player.replay();
    assert.equal(player.getState(), 'loading', 'replay enters loading until decoded');
    assert.equal(layer.dataset.motionReady, 'false', 'replay hides raster until first frame is ready');
    await wait(55);
    assert.equal(player.getState(), 'idle', 'stalled replay times out cleanly');
    assert.equal(player.getStats().activeDecoders, 0);
    assert.equal(poster.hidden, false);

    player.destroy();
  } finally {
    win.HTMLImageElement.prototype.decode = origDecode;
  }
});
