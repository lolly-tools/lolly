// SPDX-License-Identifier: MPL-2.0
// Unit tests for the audio-dock shell: capability gating, collapse, transport
// delegation, the host change-subscription, and the viz static fallback. A mock
// DockHost stands in for the real players - the shell touches no audio itself.
//
// Run: node --test packages/audio-dock/test/dock.test.ts
//
// jsdom with a real origin + pretendToBeVisual (so requestAnimationFrame exists,
// like the web-shell tests). jsdom has no canvas 2d context and no matchMedia, so
// the viz loop falls back to the static background - which is exactly one of the
// cases under test. Assertions stay on the controller API + emitted structure /
// gating attributes, never on computed CSS (jsdom does not lay out).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createAudioDock, DOCK_CSS } from '../src/index.ts';
import type { DockHost, DockNowPlaying, DockSource, DockVolume } from '../src/index.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://lolly.tools/',
  pretendToBeVisual: true,
});
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;

// A configurable mock host. `emit()` fires the change-subscription; `state` is
// mutable so a test can prove the shell re-reads on emit.
interface MockHost extends DockHost {
  emit(): void;
  state: {
    playing: boolean;
    now: DockNowPlaying;
    follow: boolean;
    speed: number;
    currentId: string;
    levels: Record<string, number>;
  };
}

function makeHost(over: Partial<DockHost> = {}, vizSupported = false): MockHost {
  const listeners = new Set<() => void>();
  const state = {
    playing: false,
    now: { title: 'Getting started', subtitle: 'AI narration', kind: 'narration' } as DockNowPlaying,
    follow: true,
    speed: 1.25,
    currentId: '',
    levels: {} as Record<string, number>,
  };
  const base: DockHost = {
    isPlaying: () => state.playing,
    togglePlay: () => { state.playing = !state.playing; },
    onChange: (l) => { listeners.add(l); return () => listeners.delete(l); },
    nowPlaying: () => state.now,
    narration: {
      getFollow: () => state.follow,
      setFollow: (v) => { state.follow = v; },
      getSpeed: () => state.speed,
      setSpeed: (r) => { state.speed = r; },
      speeds: () => [0.5, 0.75, 1, 1.25, 1.5, 2],
      caption: () => 'The current narrated line.',
      disclosure: () => 'AI narration. The page text is the original.',
    },
    sources: {
      list: (): DockSource[] => [
        { id: 'a', title: 'Groove Salad', kind: 'music', group: 'Catalog', mood: 'ambient' },
        { id: 'b', title: 'Focus Beat', kind: 'music', group: 'Catalog' },
        { id: 'r1', title: 'Drone Zone', kind: 'radio', group: 'Internet Radio' },
      ],
      select: (id) => { state.currentId = id; },
      currentId: () => state.currentId,
    },
    atmosphere: {
      layers: () => [
        { id: 'rain', label: 'Rain', group: 'Outside' },
        { id: 'white', label: 'White noise', group: 'Noise' },
      ],
      groups: () => ['Outside', 'Places', 'Noise'],
      getLevel: (id) => state.levels[id] ?? 0,
      setLevel: (id, v) => { state.levels[id] = v; },
    },
    viz: {
      supported: () => vizSupported,
      getAnalyser: () => null,
    },
  };
  const host = { ...base, ...over } as MockHost;
  host.state = state;
  host.emit = () => { for (const l of listeners) l(); };
  return host;
}

test('DOCK_CSS is a scoped, non-empty stylesheet string', () => {
  assert.equal(typeof DOCK_CSS, 'string');
  assert.ok(DOCK_CSS.includes('.audio-dock'));
  assert.ok(DOCK_CSS.includes('--dock-accent'));   // the host-overridable theme token
});

test('narration-only host renders narration, and NO music/atmosphere sections gate on', () => {
  // A host with ONLY a narration adapter and only the narration capability.
  const host = makeHost({ sources: undefined, atmosphere: undefined, viz: undefined });
  const dock = createAudioDock({ host, capabilities: { narration: true } });
  const root = dock.el;

  assert.ok(root.hasAttribute('data-cap-narration'), 'narration capability gate on');
  assert.ok(!root.hasAttribute('data-cap-music'), 'music gate off');
  assert.ok(!root.hasAttribute('data-cap-atmosphere'), 'atmosphere gate off');
  assert.ok(!root.hasAttribute('data-cap-viz'), 'viz gate off');

  // Narration content is actually built: the speed control + the disclosure line.
  const speed = root.querySelector<HTMLSelectElement>('[data-speed]')!;
  assert.equal(speed.options.length, 6);
  assert.equal(root.querySelector('[data-disclosure]')!.textContent,
    'AI narration. The page text is the original.');
  // The music picker never built (no adapter): no source rows.
  assert.equal(root.querySelectorAll('.audio-dock-src').length, 0);
  dock.destroy();
});

test('music-capable host renders the picker, with the radio group when radio is on', () => {
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { music: true, radio: true } });
  const root = dock.el;

  assert.ok(root.hasAttribute('data-cap-music'));
  assert.ok(root.hasAttribute('data-cap-radio'));
  // All three sources (2 music + 1 radio) render, grouped.
  const rows = root.querySelectorAll('.audio-dock-src');
  assert.equal(rows.length, 3);
  const groups = [...root.querySelectorAll('.audio-dock-group')].map((g) => g.textContent);
  assert.ok(groups.includes('Catalog'));
  assert.ok(groups.includes('Internet Radio'));

  // Selecting a row delegates to the host and marks the row current.
  root.querySelector<HTMLButtonElement>('[data-src-id="b"]')!.click();
  assert.equal(host.state.currentId, 'b');
  assert.equal(root.querySelector('[data-src-id="b"]')!.getAttribute('aria-current'), 'true');
  dock.destroy();
});

test('radio group is suppressed when only the music capability is on', () => {
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { music: true } });   // no radio
  const groups = [...dock.el.querySelectorAll('.audio-dock-group')].map((g) => g.textContent);
  assert.ok(groups.includes('Catalog'));
  assert.ok(!groups.includes('Internet Radio'), 'radio group gated off');
  assert.equal(dock.el.querySelectorAll('.audio-dock-src').length, 2);
  dock.destroy();
});

test('setCollapse(mini) sets the mini axis and keeps a mini play control', () => {
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { narration: true, music: true } });
  assert.equal(dock.getCollapse(), 'full');
  assert.equal(dock.el.getAttribute('data-collapse'), 'full');

  dock.setCollapse('mini');
  assert.equal(dock.getCollapse(), 'mini');
  assert.equal(dock.el.getAttribute('data-collapse'), 'mini');
  // The mini play button exists (the body is hidden by CSS, not asserted here).
  assert.ok(dock.el.querySelector('[data-play-mini]'));
  dock.destroy();
});

test('viz off / unsupported falls back to the static ground (canvas gated)', () => {
  // No viz capability at all → no gate, static ground.
  const bare = createAudioDock({ host: makeHost(), capabilities: {} });
  assert.ok(!bare.el.hasAttribute('data-cap-viz'));
  assert.equal(bare.el.getAttribute('data-viz'), 'static');
  bare.destroy();

  // viz capability ON but the host reports no WebGL2 → still static.
  const unsup = createAudioDock({ host: makeHost({}, false), capabilities: { viz: true } });
  assert.ok(unsup.el.hasAttribute('data-cap-viz'), 'capability declared');
  assert.equal(unsup.el.getAttribute('data-viz'), 'static', 'but the backdrop stays static');
  unsup.destroy();
});

test('transport delegates to the host and repaints from the change-subscription', () => {
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { narration: true } });
  const play = dock.el.querySelector<HTMLButtonElement>('[data-play]')!;

  assert.equal(play.getAttribute('aria-label'), 'Play');
  play.click();
  assert.equal(host.state.playing, true, 'togglePlay delegated');
  assert.equal(play.getAttribute('aria-label'), 'Pause', 'repainted after the click');

  // An EXTERNAL state change (the host, not a dock click) reaches the UI via emit.
  host.state.now = { title: 'URL mode', subtitle: 'AI narration' };
  host.emit();
  assert.equal(dock.el.querySelector('[data-title]')!.textContent, 'URL mode');
  dock.destroy();
});

test('follow-along + speed delegate to the narration adapter', () => {
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { narration: true } });
  const follow = dock.el.querySelector<HTMLButtonElement>('[data-follow]')!;
  assert.equal(follow.getAttribute('aria-pressed'), 'true');
  follow.click();
  assert.equal(host.state.follow, false);
  assert.equal(follow.getAttribute('aria-pressed'), 'false');

  const speed = dock.el.querySelector<HTMLSelectElement>('[data-speed]')!;
  speed.value = '2';
  speed.dispatchEvent(new dom.window.Event('change'));
  assert.equal(host.state.speed, 2);
  dock.destroy();
});

test('atmosphere mixer renders rows and drives setLevel', () => {
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { atmosphere: true } });
  dock.toggleSection('atmosphere', true);
  const rain = dock.el.querySelector<HTMLInputElement>('[data-atmo-range="rain"]')!;
  assert.ok(rain, 'a row per layer');
  rain.value = '0.4';
  rain.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(host.state.levels.rain, 0.4);
  assert.ok(rain.closest('[data-atmo-row]')!.classList.contains('is-on'));
  dock.destroy();
});

test('setCapabilities re-gates live, and toggleSection opens/closes a panel', () => {
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { narration: true } });
  assert.ok(!dock.el.hasAttribute('data-cap-music'));

  dock.setCapabilities({ narration: true, music: true, radio: true });
  assert.ok(dock.el.hasAttribute('data-cap-music'));
  assert.equal(dock.el.querySelectorAll('.audio-dock-src').length, 3);

  const sec = dock.el.querySelector('[data-section="atmosphere"]')!;
  dock.toggleSection('atmosphere', true);
  assert.equal(sec.getAttribute('data-open'), 'true');
  dock.toggleSection('atmosphere');   // toggle → closed
  assert.equal(sec.getAttribute('data-open'), 'false');
  dock.destroy();
});

test('repeat toggle renders for a music host and flips the mode', () => {
  let repeat = true;
  const host = makeHost({ repeat: { get: () => repeat, set: (v) => { repeat = v; } } });
  const dock = createAudioDock({ host, capabilities: { music: true } });
  const btn = dock.el.querySelector<HTMLButtonElement>('[data-repeat]')!;
  assert.ok(btn, 'repeat button exists');
  assert.equal(btn.hidden, false, 'shown for a music host that offers repeat');
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
  btn.click();
  assert.equal(repeat, false, 'delegated to host.repeat.set');
  assert.equal(btn.getAttribute('aria-pressed'), 'false', 'repainted');
  dock.destroy();
});

test('repeat toggle is hidden for a host that does not offer it', () => {
  const dock = createAudioDock({ host: makeHost(), capabilities: { music: true } });
  assert.equal(dock.el.querySelector<HTMLButtonElement>('[data-repeat]')!.hidden, true);
  dock.destroy();
});

test('volume sliders render and drive set (live) + commit (release)', () => {
  const seen = { music: 0, effects: 0, committed: -1 };
  const host = makeHost({
    volumes: [
      { id: 'music', label: 'Music', get: () => seen.music, set: (v) => { seen.music = v; } },
      { id: 'effects', label: 'Effects', get: () => seen.effects, set: (v) => { seen.effects = v; }, commit: (v) => { seen.committed = v; } },
    ],
  });
  const dock = createAudioDock({ host, capabilities: { music: true } });
  const music = dock.el.querySelector<HTMLInputElement>('[data-vol-id="music"]')!;
  const effects = dock.el.querySelector<HTMLInputElement>('[data-vol-id="effects"]')!;
  assert.ok(music && effects, 'a slider per volume');
  music.value = '0.3';
  music.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(seen.music, 0.3, 'input delegates to set');
  effects.value = '0.8';
  effects.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(seen.committed, 0.8, 'change delegates to commit');
  dock.destroy();
});

test('setCapabilities rebuilds the volume sliders a host gained after the dock was built', () => {
  // The web shell builds ONE dock over a composed host before any music source has
  // registered (lib/audio-dock-singleton.ts), then calls setCapabilities when one does.
  // The volumes block was built once, at creation, so the Effects slider never showed.
  let volumes: DockVolume[] | undefined;
  const host = makeHost();
  Object.defineProperty(host, 'volumes', { get: () => volumes });
  const dock = createAudioDock({ host, capabilities: {} });
  assert.equal(dock.el.querySelectorAll('[data-vol-id]').length, 0, 'nothing to show yet');

  volumes = [{ id: 'effects', label: 'Effects', get: () => 0.4, set: () => {} }];
  dock.setCapabilities({ music: true });
  const effects = dock.el.querySelector<HTMLInputElement>('[data-vol-id="effects"]');
  assert.ok(effects, 'the slider appears once the host has it');
  assert.equal(effects.value, '0.4');
  dock.destroy();
});

test('the picker follows list changes from sources a host gained after the dock was built', () => {
  // Same order as the web shell: the dock is built over a host with no sources, a music
  // source registers later, and the library changes after that (a tune saved, a track
  // uploaded). The dock subscribed at creation, to nothing, so the new row never showed.
  let rows: DockSource[] = [{ id: 'a', title: 'Groove Salad', kind: 'music', group: 'Catalog' }];
  const listeners = new Set<() => void>();
  const sources = {
    list: (): DockSource[] => rows,
    select: () => {},
    currentId: () => '',
    onListChange: (l: () => void) => { listeners.add(l); return () => listeners.delete(l); },
  };
  let current: typeof sources | undefined;
  const host = makeHost();
  Object.defineProperty(host, 'sources', { get: () => current });
  const dock = createAudioDock({ host, capabilities: {} });

  current = sources;
  dock.setCapabilities({ music: true });
  assert.deepEqual([...dock.el.querySelectorAll<HTMLElement>('[data-src-id]')].map((b) => b.dataset.srcId), ['a']);

  rows = [...rows, { id: 'user/tune/1', title: 'Lolly Sings · F major · 98 bpm', kind: 'music', group: 'Lolly Sings' }];
  for (const l of listeners) l();
  assert.deepEqual([...dock.el.querySelectorAll<HTMLElement>('[data-src-id]')].map((b) => b.dataset.srcId), ['a', 'user/tune/1'],
    'the saved tune appears without a reload');

  dock.destroy();
  assert.equal(listeners.size, 0, 'destroying the dock unsubscribes');
});

test('searchable picker filters rows and hides empty groups', () => {
  const host = makeHost();
  host.sources!.searchable = true;
  const dock = createAudioDock({ host, capabilities: { music: true, radio: true } });
  const search = dock.el.querySelector<HTMLInputElement>('[data-src-search]')!;
  assert.equal(search.hidden, false, 'search box shown when searchable');
  search.value = 'drone';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  const visible = [...dock.el.querySelectorAll<HTMLElement>('li[data-group]')].filter((li) => !li.hidden);
  assert.equal(visible.length, 1, 'only the matching row remains');
  assert.equal(visible[0]!.querySelector('[data-src-id]')!.getAttribute('data-src-id'), 'r1');
  const catHead = dock.el.querySelector<HTMLElement>('li[data-group-head="Catalog"]')!;
  assert.equal(catHead.hidden, true, 'a group with no visible rows is hidden');
  dock.destroy();
});

test('search box is absent when the host is not searchable', () => {
  const dock = createAudioDock({ host: makeHost(), capabilities: { music: true } });
  assert.equal(dock.el.querySelector<HTMLInputElement>('[data-src-search]')!.hidden, true);
  dock.destroy();
});

test('attribution renders a provider credit with a link', () => {
  const host = makeHost();
  host.sources!.attribution = () => ({ text: 'Internet radio via', href: 'https://somafm.com', linkText: 'SomaFM' });
  const dock = createAudioDock({ host, capabilities: { music: true, radio: true } });
  const attr = dock.el.querySelector<HTMLElement>('[data-src-attr]')!;
  assert.equal(attr.hidden, false);
  const a = attr.querySelector<HTMLAnchorElement>('a')!;
  assert.equal(a.getAttribute('href'), 'https://somafm.com');
  assert.equal(a.textContent, 'SomaFM');
  dock.destroy();
});

test('onClose renders a close button and delegates', () => {
  let closed = false;
  const host = makeHost();
  const dock = createAudioDock({ host, capabilities: { music: true }, onClose: () => { closed = true; } });
  const btn = dock.el.querySelector<HTMLButtonElement>('[data-close-btn]')!;
  assert.equal(btn.hidden, false, 'close button shown when onClose given');
  btn.click();
  assert.equal(closed, true);
  // A host without onClose has no close button.
  const bare = createAudioDock({ host: makeHost(), capabilities: { music: true } });
  assert.equal(bare.el.querySelector<HTMLButtonElement>('[data-close-btn]')!.hidden, true);
  bare.destroy();
  dock.destroy();
});

test('the expand ↗ shows when the visualiser is supported, and NOT in mini', () => {
  // A mount-only viz (host-rendered): hasVizCap + supported ⇒ the fullscreen affordance.
  const host = makeHost({ viz: { supported: () => true, mount: () => {}, unmount: () => {} } }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true } });
  const btn = dock.el.querySelector<HTMLButtonElement>('[data-viz-expand]')!;
  assert.equal(btn.hidden, false, 'expand shown in full when viz supported');
  dock.setCollapse('mini');
  assert.equal(btn.hidden, true, 'mini is the ONLY state without the expand affordance');
  dock.setCollapse('full');
  assert.equal(btn.hidden, false, 'and it comes back on the way up');
  dock.destroy();
});

test('expand with no Fullscreen API falls back to the expanded window', () => {
  // jsdom has no requestFullscreen, so the shell's fallback lands directly in expanded.
  const host = makeHost({ viz: { supported: () => true, mount: () => {}, unmount: () => {} } }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true }, mount: document.body });
  dock.el.querySelector<HTMLButtonElement>('[data-viz-expand]')!.click();
  assert.equal(dock.getCollapse(), 'expanded', 'expand → expanded when there is no Fullscreen API');
  assert.equal(dock.el.getAttribute('data-collapse'), 'expanded');
  dock.destroy();
});

test('exiting fullscreen lands in the expanded (draggable + resizable) state', () => {
  let fsEl: Element | null = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fsEl });
  const host = makeHost({ viz: { supported: () => true, mount: () => {}, unmount: () => {} } }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true }, mount: document.body });
  const root = dock.el;
  // Stub the Fullscreen API: entering stamps fullscreenElement + fires the event.
  (root as unknown as { requestFullscreen: () => Promise<void> }).requestFullscreen = () => {
    fsEl = root;
    document.dispatchEvent(new dom.window.Event('fullscreenchange'));
    return Promise.resolve();
  };
  root.querySelector<HTMLButtonElement>('[data-viz-expand]')!.click();
  assert.ok(root.hasAttribute('data-fullscreen'), 'entered fullscreen');
  // The browser's own exit clears fullscreenElement and fires the event.
  fsEl = null;
  document.dispatchEvent(new dom.window.Event('fullscreenchange'));
  assert.ok(!root.hasAttribute('data-fullscreen'), 'left fullscreen');
  assert.equal(dock.getCollapse(), 'expanded', 'and lands in the expanded window, not compact');
  dock.destroy();
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
});

test('dragging the header moves the dock and persists the position', () => {
  const saved: Record<string, number> = {};
  const placement = {
    get: () => (Object.keys(saved).length ? saved : null),
    set: (p: Record<string, number>) => Object.assign(saved, p),
  };
  const dock = createAudioDock({ host: makeHost(), capabilities: { music: true }, mount: document.body, placement });
  const head = dock.el.querySelector<HTMLElement>('[data-drag-head]')!;
  const P = (type: string, x: number, y: number): void =>
    { head.dispatchEvent(new dom.window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); };
  P('pointerdown', 100, 100);
  P('pointermove', 100, 100);   // under the threshold - not yet a drag
  P('pointermove', 160, 140);   // now it moves
  P('pointerup', 160, 140);
  assert.equal(typeof saved.x, 'number', 'x persisted');
  assert.equal(typeof saved.y, 'number', 'y persisted');
  assert.ok(dock.el.style.left !== '', 'switched to left/top positioning');
  dock.destroy();
});

test('the expanded window resizes from the SE grip and persists the expanded size', () => {
  const saved: Record<string, number> = {};
  const placement = {
    get: () => (Object.keys(saved).length ? saved : null),
    set: (p: Record<string, number>) => Object.assign(saved, p),
  };
  const dock = createAudioDock({ host: makeHost(), capabilities: { music: true }, mount: document.body, placement });
  dock.setCollapse('expanded');
  const grip = dock.el.querySelector<HTMLElement>('[data-rz="se"]')!;
  const P = (type: string, x: number, y: number): void =>
    { grip.dispatchEvent(new dom.window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); };
  P('pointerdown', 0, 0);
  P('pointermove', 120, 90);
  P('pointerup', 120, 90);
  assert.equal(typeof saved.ew, 'number', 'expanded width persisted');
  assert.equal(typeof saved.eh, 'number', 'expanded height persisted');
  assert.ok(dock.el.style.width !== '', 'the window took an explicit size');
  dock.destroy();
});

test('the FULL window is resizable too (per-state size), and mini is not', () => {
  const saved: Record<string, number> = {};
  const placement = {
    get: () => (Object.keys(saved).length ? saved : null),
    set: (p: Record<string, number>) => Object.assign(saved, p),
  };
  const dock = createAudioDock({ host: makeHost(), capabilities: { music: true }, mount: document.body, placement });
  assert.equal(dock.getCollapse(), 'full');
  assert.ok(dock.el.hasAttribute('data-resizable'), 'full is resizable');
  // Resize from the west EDGE handle - moves the left edge / anchor.
  const w = dock.el.querySelector<HTMLElement>('[data-rz="w"]')!;
  const P = (type: string, x: number, y: number): void =>
    { w.dispatchEvent(new dom.window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); };
  P('pointerdown', 100, 100);
  P('pointermove', 40, 100);
  P('pointerup', 40, 100);
  assert.equal(typeof saved.fw, 'number', 'FULL width persisted (fw, not ew)');
  assert.equal(typeof saved.fh, 'number', 'FULL height persisted');
  assert.equal(saved.ew, undefined, 'the expanded size is untouched by a full-state resize');
  // Mini has no resize affordance.
  dock.setCollapse('mini');
  assert.ok(!dock.el.hasAttribute('data-resizable'), 'mini is fixed-size');
  dock.destroy();
});

test('in fullscreen the ↗ becomes an exit control and leaves fullscreen', () => {
  let fsEl: Element | null = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fsEl });
  const host = makeHost({ viz: { supported: () => true, mount: () => {}, unmount: () => {} } }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true }, mount: document.body });
  const root = dock.el;
  (root as unknown as { requestFullscreen: () => Promise<void> }).requestFullscreen = () => {
    fsEl = root;
    document.dispatchEvent(new dom.window.Event('fullscreenchange'));
    return Promise.resolve();
  };
  const btn = root.querySelector<HTMLButtonElement>('[data-viz-expand]')!;
  btn.click();   // enter fullscreen
  assert.ok(root.hasAttribute('data-fullscreen'), 'entered fullscreen');
  assert.equal(btn.getAttribute('aria-label'), 'Exit fullscreen', 'the ↗ is now an exit control');
  // jsdom has no document.exitFullscreen → the fallback removes the state + lands expanded.
  btn.click();
  assert.ok(!root.hasAttribute('data-fullscreen'), 'left fullscreen from the button');
  assert.equal(dock.getCollapse(), 'expanded');
  dock.destroy();
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
});

test('the viz stays the ambient backdrop (no inline reparent) and right-click opens its menu', () => {
  const richViz = {
    supported: () => true, getAnalyser: () => null, enabled: () => true, setEnabled: () => {},
    mount: () => {}, unmount: () => {}, resize: () => {},
    presets: () => [{ id: 'a', name: 'Aurora' }], currentPreset: () => 'a', selectPreset: () => {},
    themes: () => [{ id: 't1', name: 'Jungle' }], currentTheme: () => 't1', selectTheme: () => {},
  };
  const host = makeHost({ viz: richViz }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true }, mount: document.body });
  const root = dock.el;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-viz-canvas]')!;
  const menu = root.querySelector<HTMLElement>('[data-vizmenu]')!;
  assert.equal(canvas.parentElement, root, 'the canvas is the backdrop, a direct child of the dock (never reparented)');
  assert.ok(root.hasAttribute('data-cap-vizmenu'), 'the right-click menu is available for a rich viz');
  assert.equal(menu.hidden, true, 'menu closed by default');
  // Right-click a passive surface → open the settings menu.
  root.querySelector<HTMLElement>('[data-drag-head]')!.dispatchEvent(
    new dom.window.MouseEvent('contextmenu', { clientX: 20, clientY: 20, bubbles: true }));
  assert.equal(menu.hidden, false, 'right-click opened the viz settings menu');
  dock.destroy();
});

test('the visualiser menu carries brand themes + brand influence + presets + transition timing, all delegating', async () => {
  let enabled = true;
  let picked = '';
  let theme = 't1';
  let timing = '0';
  let influence = 'strong';
  const richViz = {
    supported: () => true,
    getAnalyser: () => null,
    enabled: () => enabled,
    setEnabled: (on: boolean) => { enabled = on; },
    mount: () => {},
    unmount: () => {},
    presets: () => [{ id: 'a', name: 'Aurora' }, { id: 'b', name: 'Nova', group: 'Geiss' }],
    currentPreset: () => 'a',
    selectPreset: (id: string) => { picked = id; },
    themes: () => [{ id: 't1', name: 'Jungle' }, { id: 't2', name: 'Waterhole' }],
    currentTheme: () => theme,
    selectTheme: (id: string) => { theme = id; },
    transitions: () => [{ id: '0', name: 'Off' }, { id: '20', name: '20s' }],
    currentTransition: () => timing,
    selectTransition: (id: string) => { timing = id; },
    influences: () => [{ id: 'off', name: 'Off' }, { id: 'subtle', name: 'Subtle' }, { id: 'strong', name: 'Strong' }, { id: 'full', name: 'Full' }],
    currentInfluence: () => influence,
    selectInfluence: (id: string) => { influence = id; },
  };
  const host = makeHost({ viz: richViz }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true }, mount: document.body });
  const root = dock.el;
  // rebuildVisualiser awaits the (here-sync) themes/transitions/presets; flush microtasks.
  await new Promise((r) => setTimeout(r, 0));
  const menu = root.querySelector<HTMLElement>('[data-vizmenu]')!;

  const themePills = [...menu.querySelectorAll<HTMLElement>('[data-viz-theme]')].map((b) => b.textContent);
  assert.deepEqual(themePills, ['Jungle', 'Waterhole'], 'brand-tint colour-scheme pills built');
  const transitionPills = [...menu.querySelectorAll<HTMLElement>('[data-viz-transition]')].map((b) => b.textContent);
  assert.deepEqual(transitionPills, ['Off', '20s'], 'transition-timing pills built');
  const influencePills = [...menu.querySelectorAll<HTMLElement>('[data-viz-influence]')].map((b) => b.textContent);
  assert.deepEqual(influencePills, ['Off', 'Subtle', 'Strong', 'Full'], 'brand influence pills built');
  assert.equal(menu.querySelector('[data-viz-influence="strong"]')!.getAttribute('aria-pressed'), 'true', 'the current influence reads as pressed');
  const presetRows = [...menu.querySelectorAll<HTMLElement>('[data-viz-preset]')].map((b) => b.dataset.vizPreset);
  assert.deepEqual(presetRows, ['a', 'b'], 'preset rows built');

  menu.querySelector<HTMLButtonElement>('[data-viz-preset="b"]')!.click();
  assert.equal(picked, 'b', 'preset selection delegates');
  menu.querySelector<HTMLButtonElement>('[data-viz-theme="t2"]')!.click();
  assert.equal(theme, 't2', 'brand colour theme delegates');
  menu.querySelector<HTMLButtonElement>('[data-viz-transition="20"]')!.click();
  assert.equal(timing, '20', 'transition timing delegates');
  menu.querySelector<HTMLButtonElement>('[data-viz-influence="full"]')!.click();
  assert.equal(influence, 'full', 'brand influence delegates');
  assert.equal(menu.querySelector('[data-viz-influence="full"]')!.getAttribute('aria-pressed'), 'true', 'and the menu marks the new level');

  const toggle = menu.querySelector<HTMLButtonElement>('[data-viz-toggle]')!;
  assert.equal(toggle.hidden, false);
  toggle.click();
  assert.equal(enabled, false, 'viz on/off delegated to setEnabled');
  dock.destroy();
});

test('the narration block collapses from its own header, folding its body to the title row', () => {
  const narrationBlock = {
    isPlaying: () => false,
    togglePlay: () => {},
    currentTime: () => 0,
    duration: () => 30,
    nowPlaying: () => ({ title: 'Quickstart', subtitle: 'AI narration', kind: 'narration' } as DockNowPlaying),
    onChange: () => () => {},
    narration: {
      getFollow: () => true, setFollow: () => {}, getSpeed: () => 1, setSpeed: () => {},
      speeds: () => [1, 1.5], caption: () => 'A line.', disclosure: () => 'AI narration.',
    },
  };
  const host = makeHost({ narrationBlock });
  const dock = createAudioDock({ host, capabilities: { music: true } });
  const block = dock.el.querySelector<HTMLElement>('[data-narrblock]')!;
  const toggle = dock.el.querySelector<HTMLButtonElement>('[data-narr-collapse]')!;
  assert.equal(block.getAttribute('data-narrblock-open'), 'true', 'open by default');
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  toggle.click();
  assert.equal(block.getAttribute('data-narrblock-open'), 'false', 'collapsed - body folds to the header (CSS)');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  // The title row (and its own play button) stay; the body is what the CSS folds.
  assert.ok(dock.el.querySelector('[data-narr-title]'), 'title row stays');
  assert.ok(dock.el.querySelector('[data-narr-play]'), 'play stays in the header');
  toggle.click();
  assert.equal(block.getAttribute('data-narrblock-open'), 'true', 'expands again');
  dock.destroy();
});

test('narrationBlock renders a SECOND coexisting player above the music player', () => {
  let voicePlaying = false;
  let follow = true;
  let speed = 1.25;
  const narrationBlock = {
    isPlaying: () => voicePlaying,
    togglePlay: () => { voicePlaying = !voicePlaying; },
    currentTime: () => 3,
    duration: () => 60,
    seekable: () => true,
    seek: () => {},
    nowPlaying: () => ({ title: 'Getting started', subtitle: 'AI narration', kind: 'narration' } as DockNowPlaying),
    onChange: () => () => {},
    narration: {
      getFollow: () => follow, setFollow: (v: boolean) => { follow = v; },
      getSpeed: () => speed, setSpeed: (r: number) => { speed = r; },
      speeds: () => [0.75, 1, 1.25, 1.5],
      caption: () => 'The current narrated line.',
      disclosure: () => 'AI narration. The page text is the original.',
    },
  };
  // Music base + a coexisting narration block.
  const host = makeHost({ narrationBlock });
  const dock = createAudioDock({ host, capabilities: { music: true } });
  const root = dock.el;
  const block = root.querySelector<HTMLElement>('[data-narrblock]')!;
  assert.equal(block.hidden, false, 'the narration block is shown');
  assert.equal(root.querySelector('[data-narr-title]')!.textContent, 'Getting started');
  assert.equal(root.querySelector<HTMLSelectElement>('[data-narr-speed]')!.options.length, 4, 'narration speeds built');
  // Its play is INDEPENDENT of the music transport.
  root.querySelector<HTMLButtonElement>('[data-narr-play]')!.click();
  assert.equal(voicePlaying, true, 'narration play delegates to narrationBlock (not the music host)');
  assert.equal(host.state.playing, false, 'the music transport is untouched - they coexist');
  // Its follow-along delegates to the block's own narration adapter.
  root.querySelector<HTMLButtonElement>('[data-narr-follow]')!.click();
  assert.equal(follow, false);
  // The music player is still present below.
  assert.equal(root.querySelector<HTMLElement>('[data-musicblock]')!.hidden, false, 'music block coexists');
  dock.destroy();
});

test('a narration-block-only dock hides the music block', () => {
  const narrationBlock = {
    isPlaying: () => false,
    togglePlay: () => {},
    nowPlaying: () => ({ title: 'Page voice', kind: 'narration' } as DockNowPlaying),
    onChange: () => () => {},
    narration: {
      getFollow: () => true, setFollow: () => {}, getSpeed: () => 1, setSpeed: () => {},
      speeds: () => [1, 1.5], caption: () => '', disclosure: () => '',
    },
  };
  const host = makeHost({ narrationBlock });
  const dock = createAudioDock({ host, capabilities: {} });   // no music caps
  const root = dock.el;
  assert.equal(root.querySelector<HTMLElement>('[data-narrblock]')!.hidden, false, 'narration block shown');
  assert.equal(root.querySelector<HTMLElement>('[data-musicblock]')!.hidden, true, 'music block hidden when there is no music');
  dock.destroy();
});

test('atmosphere rows render the host-supplied per-layer icon', () => {
  const host = makeHost({
    atmosphere: {
      layers: () => [{ id: 'rain', label: 'Rain', group: 'Outside', icon: '<svg data-glyph></svg>' }],
      groups: () => ['Outside'],
      getLevel: () => 0,
      setLevel: () => {},
    },
  });
  const dock = createAudioDock({ host, capabilities: { atmosphere: true } });
  dock.toggleSection('atmosphere', true);
  const row = dock.el.querySelector<HTMLElement>('[data-atmo-row="rain"]')!;
  assert.ok(row.querySelector('.audio-dock-atmo-icon svg'), 'the layer icon renders beside the slider');
  dock.destroy();
});

test('onCollapse fires on change and collapseSizes controls the step-down', () => {
  const sizes: string[] = [];
  const host = makeHost();
  const dock = createAudioDock({
    host, capabilities: { music: true },
    onCollapse: (s) => sizes.push(s),
    collapseSizes: ['full', 'mini'],   // binary: skip compact
  });
  // Step down via the collapse button: full → mini (compact skipped).
  dock.el.querySelector<HTMLButtonElement>('[data-collapse-btn]')!.click();
  assert.equal(dock.getCollapse(), 'mini');
  assert.deepEqual(sizes, ['mini']);
  // Re-expand via the mini play-face expander.
  dock.el.querySelector<HTMLButtonElement>('[data-mini-expand]')!.click();
  assert.equal(dock.getCollapse(), 'full');
  assert.deepEqual(sizes, ['mini', 'full']);
  dock.destroy();
});

test('the ▾ collapses on a COARSE pointer too (touch reaches the viz menu via two-finger tap)', () => {
  // jsdom has no matchMedia; stub a coarse pointer for this test, then restore. This locks
  // in the fix where the header chevron no longer doubles as the viz-menu opener on touch -
  // it steps the window down to the mini pill, on phones as on desktop. plans/147, Andy.
  const win = dom.window as unknown as { matchMedia?: (q: string) => { matches: boolean } };
  const hadMM = 'matchMedia' in win;
  win.matchMedia = (q: string) => ({ matches: /pointer:\s*coarse/.test(q) });
  try {
    const richViz = {
      supported: () => true, getAnalyser: () => null, enabled: () => true, setEnabled: () => {},
      mount: () => {}, unmount: () => {}, resize: () => {},
      presets: () => [{ id: 'a', name: 'Aurora' }], currentPreset: () => 'a', selectPreset: () => {},
      themes: () => [{ id: 't1', name: 'Jungle' }], currentTheme: () => 't1', selectTheme: () => {},
    };
    const host = makeHost({ viz: richViz }, true);
    const dock = createAudioDock({
      host, capabilities: { music: true, viz: true }, mount: document.body, collapseSizes: ['full', 'mini'],
    });
    const menu = dock.el.querySelector<HTMLElement>('[data-vizmenu]')!;
    dock.el.querySelector<HTMLButtonElement>('[data-collapse-btn]')!.click();
    assert.equal(dock.getCollapse(), 'mini', 'the caret collapses to the mini pill on touch');
    assert.equal(menu.hidden, true, 'the caret does NOT open the viz menu (two-finger tap owns that)');
    dock.destroy();
  } finally {
    if (hadMM) { /* keep the original */ } else { delete win.matchMedia; }
  }
});

test('destroy() unmounts and unsubscribes', () => {
  const host = makeHost();
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const dock = createAudioDock({ host, capabilities: { narration: true }, mount });
  assert.ok(dock.el.isConnected, 'mounted into the given element');

  dock.destroy();
  assert.ok(!dock.el.isConnected, 'removed on destroy');
  // A post-destroy emit must not throw and must not repaint.
  host.state.now = { title: 'gone' };
  host.emit();
  assert.notEqual(dock.el.querySelector('[data-title]')?.textContent, 'gone');
});

test('controls: the current source brings its own choice, switch, slider and action', async () => {
  const st = { mood: 'warm', drums: true, texture: 0.5, shared: 0 };
  let show: 'lofi' | 'none' = 'lofi';
  const host = makeHost({
    controls: () => show === 'none' ? [] : [
      { kind: 'choice', id: 'mood', label: 'Mood', options: [{ id: 'warm', label: 'Warm' }, { id: 'rainy', label: 'Rainy' }], get: () => st.mood, set: (v) => { st.mood = v; } },
      { kind: 'toggle', id: 'drums', label: 'Drums', get: () => st.drums, set: (v) => { st.drums = v; } },
      { kind: 'range', id: 'texture', label: 'Texture', min: 0, max: 1, step: 0.05, get: () => st.texture, set: (v) => { st.texture = v; } },
      { kind: 'action', id: 'share', label: 'Share', run: () => { st.shared++; return 'Link copied'; } },
    ],
  });
  const dock = createAudioDock({ host, capabilities: { music: true }, mount: document.body });
  const block = dock.el.querySelector<HTMLElement>('[data-controls]')!;
  const opt = (id: string): HTMLButtonElement => block.querySelector<HTMLButtonElement>(`[data-ctl="mood"][data-ctl-opt="${id}"]`)!;
  assert.equal(opt('warm').getAttribute('aria-pressed'), 'true', 'the current choice is pressed');
  assert.equal(opt('rainy').getAttribute('aria-pressed'), 'false');

  opt('rainy').click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(st.mood, 'rainy', 'a choice sets the host');
  assert.equal(opt('rainy').getAttribute('aria-pressed'), 'true', 'and repaints');

  const drums = block.querySelector<HTMLButtonElement>('[data-ctl="drums"]')!;
  assert.equal(drums.getAttribute('aria-pressed'), 'true');
  drums.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(st.drums, false, 'a switch flips');

  const range = block.querySelector<HTMLInputElement>('input[data-ctl="texture"]')!;
  range.value = '0.8';
  range.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(st.texture, 0.8, 'a slider sets live');

  const share = block.querySelector<HTMLButtonElement>('[data-ctl="share"]')!;
  share.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(st.shared, 1, 'an action runs');
  assert.equal(share.textContent, 'Link copied', 'and shows what it said for a moment');

  show = 'none';
  host.emit();
  assert.equal(block.innerHTML, '', 'a source with no controls shows no block');
  dock.destroy();
});

test('icon controls: a switch and an action with an icon are small buttons named by their tooltip, in one row', async () => {
  const st = { light: false, shared: 0 };
  const glyph = '<svg viewBox="0 0 24 24"><path d="M0 0h24"/></svg>';
  const host = makeHost({
    controls: () => [
      { kind: 'toggle', id: 'drums', label: 'Drums', get: () => true, set: () => {} },
      { kind: 'toggle', id: 'light', label: 'Light visualiser', icon: glyph, get: () => st.light, set: (v) => { st.light = v; } },
      { kind: 'action', id: 'share', label: 'Share this tune or moment', icon: glyph, run: () => { st.shared++; return 'Link copied'; } },
    ],
  });
  const dock = createAudioDock({ host, capabilities: { music: true }, mount: document.body });
  const block = dock.el.querySelector<HTMLElement>('[data-controls]')!;
  const row = block.querySelector<HTMLElement>('.audio-dock-icons')!;
  assert.ok(row, 'the icon controls sit in one row');
  assert.equal(row.querySelectorAll('[data-ctl]').length, 2, 'both icon controls, and only those, are in the row');
  assert.ok(!row.querySelector('[data-ctl="drums"]'), 'a control without an icon keeps its labelled pill');
  const share = row.querySelector<HTMLButtonElement>('[data-ctl="share"]')!;
  for (const attr of ['aria-label', 'title', 'data-tip']) assert.equal(share.getAttribute(attr), 'Share this tune or moment', `named by ${attr}`);
  assert.equal(share.textContent, '', 'no visible text, only the icon');
  assert.ok(share.querySelector('svg'), 'the icon');

  const light = row.querySelector<HTMLButtonElement>('[data-ctl="light"]')!;
  assert.equal(light.getAttribute('aria-pressed'), 'false');
  light.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(st.light, true, 'an icon switch flips');
  assert.equal(light.getAttribute('aria-pressed'), 'true', 'and shows it is on');

  share.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(st.shared, 1, 'an icon action runs');
  assert.ok(share.querySelector('svg'), 'and keeps its icon');
  assert.equal(row.querySelector('[data-said]')!.textContent, 'Link copied', 'what it said shows beside the row');
  dock.destroy();
});

test('a visualizer canvas whose WebGL context is lost is swapped for a fresh one and mounted again', async () => {
  const mounted: HTMLCanvasElement[] = [];
  let unmounts = 0;
  const host = makeHost({ viz: { supported: () => true, mount: (c) => { mounted.push(c); }, unmount: () => { unmounts++; } } }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true }, mount: document.body });
  const before = dock.el.querySelector<HTMLCanvasElement>('[data-viz-canvas]')!;
  assert.equal(mounted.at(-1), before, 'the renderer mounts on the dock canvas');

  const lost = new dom.window.Event('webglcontextlost', { cancelable: true });
  before.dispatchEvent(lost);
  assert.ok(lost.defaultPrevented, 'the loss is taken (so the browser may restore it)');
  await new Promise((r) => setTimeout(r, 300));
  const after = dock.el.querySelector<HTMLCanvasElement>('[data-viz-canvas]')!;
  assert.notEqual(after, before, 'a fresh canvas element replaces the lost one');
  assert.ok(!before.isConnected, 'the lost canvas is gone');
  assert.ok(unmounts >= 1, 'the old renderer is released');
  assert.equal(mounted.at(-1), after, 'and the renderer mounts again on the fresh canvas');
  dock.destroy();
});

// ── the music scrub: a slider over the host's position ─────────────────────────
// A host whose track is 40 seconds long. With a grid it is a generated tune of twenty
// two-second bars whose parts change at 8 s and 24 s.
function scrubHost(grid: boolean, over: Partial<DockHost> = {}) {
  let at = 5;
  const seeks: number[] = [];
  const points = Array.from({ length: 20 }, (_, i) => i * 2);
  const marks = [8, 24];
  const host = makeHost({
    currentTime: () => at,
    duration: () => 40,
    seekable: () => true,
    seek: (s: number) => { seeks.push(s); at = s; },
    ...(grid ? {
      seekGrid: () => ({ points, marks }),
      describePosition: (s: number) => ({ label: `Bar ${Math.floor(s / 2) + 1} of 20`, spoken: `Bar ${Math.floor(s / 2) + 1} of 20, ${s} seconds` }),
    } : {}),
    ...over,
  });
  const dock = createAudioDock({ host, capabilities: { music: true } });
  const scrub = dock.el.querySelector<HTMLElement>('[data-scrub]')!;
  scrub.getBoundingClientRect = () => ({ left: 0, top: 0, right: 200, bottom: 18, width: 200, height: 18, x: 0, y: 0, toJSON: () => ({}) });
  const key = (k: string): boolean => {
    const e = new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    scrub.dispatchEvent(e);
    return e.defaultPrevented;
  };
  const pointer = (type: string, clientX: number): void => {
    scrub.dispatchEvent(new dom.window.MouseEvent(type, { clientX, button: 0, bubbles: true, cancelable: true }));
  };
  return { host, dock, scrub, seeks, key, pointer, setAt: (s: number) => { at = s; } };
}

test('the music scrub is a slider a screen reader can read, with the bar and part beside the times', () => {
  const { dock, scrub } = scrubHost(true);
  const root = dock.el;
  assert.equal(root.getAttribute('data-seekable'), 'true');
  assert.equal(scrub.getAttribute('role'), 'slider');
  assert.equal(scrub.tabIndex, 0, 'reachable with Tab');
  assert.equal(scrub.getAttribute('aria-label'), 'Seek within track');
  assert.equal(scrub.getAttribute('aria-valuemin'), '0');
  assert.equal(scrub.getAttribute('aria-valuemax'), '40');
  assert.equal(scrub.getAttribute('aria-valuenow'), '5');
  assert.equal(scrub.getAttribute('aria-valuetext'), 'Bar 3 of 20, 5 seconds', 'the host words what a screen reader hears');
  assert.equal(root.querySelector('[data-time-pos]')!.textContent, 'Bar 3 of 20', 'the label between the times');
  assert.equal(root.querySelector('[data-time-cur]')!.textContent, '0:05');
  assert.equal(root.querySelector('[data-time-dur]')!.textContent, '0:40');
  const marks = [...root.querySelectorAll<HTMLElement>('.audio-dock-seek-mark')].map((m) => m.style.left);
  assert.deepEqual(marks, ['20%', '60%'], 'a tick where each part starts');
  assert.equal(root.querySelector<HTMLElement>('[data-scrub-fill]')!.style.width, '12.5%');
  dock.destroy();
});

test('the arrow keys step one bar, Page Up and Page Down one part, Home and End go to the ends', () => {
  const { dock, seeks, key, setAt } = scrubHost(true);
  assert.equal(key('ArrowRight'), true, 'the key is the slider\'s');
  assert.deepEqual(seeks, [6], 'from 5 s, in the bar that starts at 4 s, on to the next bar');
  setAt(6.5);
  key('ArrowLeft');
  assert.equal(seeks.at(-1), 4, 'back to the bar before the one playing');
  key('Home');
  assert.equal(seeks.at(-1), 0);
  key('End');
  assert.equal(seeks.at(-1), 38, 'the last bar');
  setAt(0);
  key('PageUp');
  assert.equal(seeks.at(-1), 8, 'the next part');
  key('PageUp');
  assert.equal(seeks.at(-1), 24);
  key('PageDown');
  assert.equal(seeks.at(-1), 8, 'the part before');
  assert.equal(key('a'), false, 'any other key is left alone');
  dock.destroy();
});

test('a press or a drag snaps to the nearest bar, and seeks only when it lets go', () => {
  const { dock, seeks, pointer } = scrubHost(true);
  const root = dock.el;
  pointer('pointerdown', 33);   // 6.6 s: the bar at 6 s is nearest
  assert.deepEqual(seeks, [], 'nothing seeks while the pointer is down');
  assert.equal(root.querySelector('[data-time-pos]')!.textContent, 'Bar 4 of 20', 'the label shows where it will land');
  assert.equal(root.querySelector('[data-time-cur]')!.textContent, '0:06');
  pointer('pointermove', 101);  // 20.2 s
  pointer('pointerup', 101);
  assert.deepEqual(seeks, [20], 'lets go on the bar at 20 s');
  pointer('pointerdown', 150);
  pointer('pointercancel', 150);
  assert.deepEqual(seeks, [20], 'a cancelled drag does not seek');
  dock.destroy();
});

test('a recorded track seeks anywhere: the arrows move 5 seconds and End stops short of the end', () => {
  const { dock, scrub, seeks, key, pointer, setAt } = scrubHost(false);
  assert.equal(scrub.getAttribute('aria-valuetext'), '0:05 of 0:40', 'the times, when the host has no words of its own');
  assert.equal(dock.el.querySelector('[data-time-pos]')!.textContent, '');
  assert.equal(dock.el.querySelectorAll('.audio-dock-seek-mark').length, 0);
  key('ArrowRight');
  assert.deepEqual(seeks, [10]);
  key('End');
  assert.equal(seeks.at(-1), 39, 'a looping track would start again from the top at 40');
  setAt(10);
  pointer('pointerdown', 101);
  pointer('pointerup', 101);
  assert.ok(Math.abs(seeks.at(-1)! - 20.2) < 1e-9, 'where it let go, not snapped');
  dock.destroy();
});

test('the Mini size shows how far through the track it is, and nothing for a live stream', () => {
  const { dock } = scrubHost(true);
  dock.setCollapse('mini');
  const line = dock.el.querySelector<HTMLElement>('[data-mini-progress]')!;
  assert.equal(line.getAttribute('aria-hidden'), 'true', 'to look at; the scrub is the control');
  assert.equal(line.style.getPropertyValue('--dock-progress'), '0.1250');
  dock.destroy();
  const radio = scrubHost(false, { seekable: () => false, duration: () => 0 });
  assert.equal(radio.dock.el.getAttribute('data-seekable'), 'false', 'no scrub and no line for radio');
  radio.dock.destroy();
});

test('brand mark stage blends outside the scrolling face while its button fades and tracks vizspace geometry', async () => {
  const richViz = {
    supported: () => true,
    getAnalyser: () => null,
    enabled: () => true,
    setEnabled: () => {},
    mount: () => {},
    unmount: () => {},
    resize: () => {},
    presets: () => [{ id: 'a', name: 'Aurora' }],
    currentPreset: () => 'a',
    selectPreset: () => {},
    brandMark: () => ({
      horizontal: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"/>',
      vertical: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 300"/>',
    }),
  };
  const host = makeHost({ viz: richViz }, true);
  const dock = createAudioDock({ host, capabilities: { music: true, viz: true }, mount: document.body });
  const root = dock.el;
  const face = root.querySelector<HTMLElement>('.audio-dock-face')!;
  const stage = root.querySelector<HTMLElement>('.audio-dock-brandmark-stage')!;
  const mark = root.querySelector<HTMLButtonElement>('[data-brandmark]')!;
  const space = root.querySelector<HTMLElement>('[data-vizspace]')!;

  assert.equal(stage.parentElement, root, 'brandmark stage is a direct child of .audio-dock');
  assert.ok(!face.contains(mark), 'brandmark stays outside .audio-dock-face so WebKit overflow-y:auto never isolates its blend');
  assert.equal(mark.parentElement, stage);
  assert.match(DOCK_CSS, /\.audio-dock-brandmark-stage\s*\{[^}]*mix-blend-mode:\s*difference;/);
  assert.match(DOCK_CSS, /\.audio-dock-brandmark\s*\{[^}]*transition:\s*opacity/);

  root.getBoundingClientRect = () => ({ left: 10, top: 20, right: 410, bottom: 520, width: 400, height: 500, x: 10, y: 20, toJSON: () => ({}) });
  space.getBoundingClientRect = () => ({ left: 10, top: 68, right: 410, bottom: 328, width: 400, height: 260, x: 10, y: 68, toJSON: () => ({}) });

  await new Promise((r) => setTimeout(r, 0));
  dock.setCollapse('expanded');

  assert.ok(root.hasAttribute('data-has-brandmark'), 'brand mark resolved');
  assert.ok(root.hasAttribute('data-brandmark-room'), 'vizspace has room for the brand mark');
  assert.equal(root.style.getPropertyValue('--brandmark-top'), '48px', 'stage top tracks vizspace offset from root');
  assert.equal(root.style.getPropertyValue('--brandmark-h'), '260px', 'stage height tracks vizspace height');
  assert.ok(root.style.getPropertyValue('--dock-brandmark').includes('300 100'), 'wide vizspace picks horizontal silhouette');

  // Tapping the silhouette toggles data-brandmark-off, while right-clicking over it still opens the viz menu.
  mark.click();
  assert.ok(root.hasAttribute('data-brandmark-off'), 'tap fades silhouette off');
  mark.click();
  assert.ok(!root.hasAttribute('data-brandmark-off'), 'second tap brings silhouette back');

  const menu = root.querySelector<HTMLElement>('[data-vizmenu]')!;
  mark.dispatchEvent(new dom.window.MouseEvent('contextmenu', { clientX: 200, clientY: 180, bubbles: true, cancelable: true }));
  assert.equal(menu.hidden, false, 'right-click over the silhouette still opens the viz menu');

  dock.destroy();
});
