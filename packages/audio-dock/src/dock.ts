// SPDX-License-Identifier: MPL-2.0
// createAudioDock: the reusable, dependency-free audio-dock shell.
//
// ONE draggable/resizable window that can carry TWO coexisting players: a NARRATION
// block (page voice, with its own transport + follow/speed/caption) up top, and the MUSIC
// player below (transport + Music/Effects mixer + Tracks/Atmosphere + a butterchurn
// visualiser). Either block is optional, so a music-only, narration-only, or static host
// all render correctly. The visualiser is the ambient BACKDROP behind the controls. It
// EXPANDS to fullscreen via the header ↗, and its settings (theme, preset, on/off) live
// in a RIGHT-CLICK menu on the dock.
//
// Layered back to front: viz canvas backdrop, then scrim (a darkening wash, NO blur),
// then controls face. All audio is delegated to the injected DockHost; the HOST renders the
// rich visualiser through DockViz.mount, so this file imports NOTHING but its own types +
// stylesheet, and the static /info build can bundle it without the SPA module graph.

import type {
  AudioDockOptions,
  DockControl,
  DockBrandMark,
  DockCapabilities,
  DockCollapse,
  DockController,
  DockHost,
  DockNarrationPlayer,
  DockNowPlaying,
  DockPlacement,
  DockPositionText,
  DockSeekGrid,
  DockSectionId,
  DockSource,
  DockSources,
  DockVizPreset,
  DockVizTheme,
  DockVizTransition,
  DockVizInfluence,
} from './types.ts';
import { DOCK_CSS, DOCK_STYLE_ID } from './styles.ts';
import { seekKeyTarget, snapToGrid } from './seek-grid.ts';

// Inline glyphs (currentColor, no external asset). The shell ships no icon
// registry so it stays host-agnostic.
const SVG = (body: string): string =>
  `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${body}</svg>`;
const ICON = {
  play: SVG('<polygon points="6 3 21 12 6 21 6 3" fill="currentColor"/>'),
  pause: SVG('<rect x="5" y="3" width="5" height="18" rx="1" fill="currentColor"/><rect x="14" y="3" width="5" height="18" rx="1" fill="currentColor"/>'),
  prev: SVG('<polygon points="19 20 9 12 19 4 19 20" fill="currentColor"/><rect x="4" y="4" width="3" height="16" rx="1" fill="currentColor"/>'),
  next: SVG('<polygon points="5 4 15 12 5 20 5 4" fill="currentColor"/><rect x="17" y="4" width="3" height="16" rx="1" fill="currentColor"/>'),
  down: SVG('<polyline points="6 9 12 15 18 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  caret: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  follow: SVG('<path d="M12 5v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="m19 12-7 7-7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  close: SVG('<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  // The header ↗: expands the visualiser straight to fullscreen (Fullscreen API).
  expand: SVG('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  // ↙: the header ↗ swaps to this while fullscreen; clicking it exits fullscreen.
  compress: SVG('<path d="M8 3v3a2 2 0 0 1-2 2H3M16 3v3a2 2 0 0 0 2 2h3M8 21v-3a2 2 0 0 0-2-2H3M16 21v-3a2 2 0 0 1 2-2h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  // repeat = loop the current track; forward = play through the list.
  repeat: SVG('<path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  controls: SVG('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="18" r="2" fill="none" stroke="currentColor" stroke-width="2"/>'),
  volume: SVG('<path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  volumeMuted: SVG('<path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor"/><path d="m16 9 5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  forward: SVG('<path d="M12 12H3M16 6H3M12 18H3M16 6l5 6-5 6V6Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  // Logo/brand-mark toggle in the viz menu (plans/147) - a picture glyph.
  image: SVG('<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8.5" cy="9.5" r="1.5" fill="currentColor"/><path d="m21 15-5-5L6 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  // The viz on/off toggle glyph: a little waveform.
  viz: SVG('<path d="M3 12h2l2-6 3 14 3-11 2 5h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  // A magnifier for the preset search box.
  search: SVG('<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  // The bottom-right resize grip (three diagonal ticks).
  grip: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M14 6L6 14M14 10l-4 4M14 2 2 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

const SECTION_LABEL: Record<DockSectionId, string> = {
  narration: 'Narration',
  music: 'Tracks',
  atmosphere: 'Atmosphere',
};

/** Below this drag distance a pointer press is a click, not a move. */
const DRAG_THRESHOLD = 4;

function prefersReducedMotion(win: Window): boolean {
  try {
    if (win.document?.documentElement?.dataset?.a11yMotion === 'reduce') return true;
    return typeof win.matchMedia === 'function'
      && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function ensureStyles(doc: Document): void {
  if (doc.getElementById(DOCK_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = DOCK_STYLE_ID;
  style.textContent = DOCK_CSS;
  (doc.head ?? doc.documentElement).appendChild(style);
}

function fmtTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}


const esc = (s: string): string => s.replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));

/**
 * Build a mounted audio dock. Returns a controller; the audio itself lives in the
 * host, so instantiating this never touches an AudioContext.
 */
export function createAudioDock(opts: AudioDockOptions): DockController {
  const maybeDoc = opts.document ?? (typeof document !== 'undefined' ? document : undefined);
  if (!maybeDoc) throw new Error('createAudioDock: no document available (pass options.document)');
  const doc: Document = maybeDoc;
  const win: Window | null = doc.defaultView ?? (typeof window !== 'undefined' ? window : null);
  const raf = win && typeof win.requestAnimationFrame === 'function'
    ? win.requestAnimationFrame.bind(win) : null;
  const caf = win && typeof win.cancelAnimationFrame === 'function'
    ? win.cancelAnimationFrame.bind(win) : null;

  const host: DockHost = opts.host;
  let caps: DockCapabilities = { ...(opts.capabilities ?? {}) };
  let collapse: DockCollapse = opts.collapse ?? 'full';
  const openState: Record<DockSectionId, boolean> = {
    narration: true,
    music: true,
    atmosphere: false,
    ...(opts.openSections ?? {}),
  };

  let destroyed = false;
  let dragging = false;       // main (music) scrub, mid-drag
  let narrSeeking = false;    // narration scrub
  let vizRaf = 0;
  let tickRaf = 0;
  let vizAmp = 0;
  let freqData: Uint8Array<ArrayBuffer> | null = null;
  let framesUnsub: (() => void) | null = null;
  let hostVizActive = false;
  let sourcesBuilt = false;

  // The narration block subscribes independently (it is a second, coexisting player).
  let narrRef: DockNarrationPlayer | null = null;
  let narrUnsub: (() => void) | null = null;
  // The source list's change subscription, held against the sources object it came from.
  // A host can gain its sources after the dock is built (the web shell builds one dock
  // before any music source registers), so this follows host.sources like narration.
  let listRef: DockSources | null = null;
  let listUnsub: (() => void) | null = null;

  // ── placement (drag position + per-state window size) ───────────────────────
  const MIN_W = 260;
  const MIN_H = 200;
  const placementStore = opts.placement ?? null;
  let pos: { x: number; y: number } | null = null;
  let fsize: { w: number; h: number } | null = null;
  let esize: { w: number; h: number } | null = null;
  if (placementStore) {
    const p = placementStore.get();
    if (p) {
      if (typeof p.x === 'number' && typeof p.y === 'number') pos = { x: p.x, y: p.y };
      if (typeof p.fw === 'number' && typeof p.fh === 'number') fsize = { w: p.fw, h: p.fh };
      if (typeof p.ew === 'number' && typeof p.eh === 'number') esize = { w: p.ew, h: p.eh };
    }
  }
  function savePlacement(): void {
    if (!placementStore) return;
    const p: DockPlacement = {};
    if (pos) { p.x = pos.x; p.y = pos.y; }
    if (fsize) { p.fw = fsize.w; p.fh = fsize.h; }
    if (esize) { p.ew = esize.w; p.eh = esize.h; }
    placementStore.set(p);
  }

  // Viz picker state (feeds the right-click menu), cached so re-marks don't re-fetch.
  let vizPresets: DockVizPreset[] = [];
  let vizThemes: DockVizTheme[] = [];
  let vizTransitions: DockVizTransition[] = [];
  let vizInfluences: DockVizInfluence[] = [];
  // The narration block collapses from its own header (like Tracks/Atmosphere). Session
  // state, matching the sections (which also don't persist across reloads).
  let narrBlockOpen = opts.openSections?.narration ?? true;

  let wasFullscreen = false;
  let immersiveFs = false;   // immersive entered via native fullscreen (desktop / iPad)

  ensureStyles(doc);

  // ── skeleton ────────────────────────────────────────────────────────────────
  const root = doc.createElement('section');
  root.className = 'audio-dock';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', 'Audio player');
  root.innerHTML = `
    <canvas class="audio-dock-viz" data-viz-canvas aria-hidden="true"></canvas>
    <div class="audio-dock-scrim" aria-hidden="true"></div>
    <div class="audio-dock-brandmark-stage"><button type="button" class="audio-dock-brandmark" data-brandmark aria-label="Hide brand mark"></button></div>
    <div class="audio-dock-face">
      <div class="audio-dock-mini" data-drag-mini>
        <button type="button" class="audio-dock-mini-np" data-mini-expand aria-label="Expand player">
          <span class="audio-dock-title" data-mini-title></span>
          <span class="audio-dock-sub" data-mini-sub></span>
        </button>
        <button type="button" class="audio-dock-btn audio-dock-play" data-play-mini aria-label="Play">${ICON.play}</button>
        <span class="audio-dock-mini-progress" data-mini-progress aria-hidden="true"></span>
      </div>
      <div class="audio-dock-main">
        <div class="audio-dock-head" data-drag-head>
          <div class="audio-dock-np">
            <div class="audio-dock-title" data-title></div>
            <div class="audio-dock-sub" data-sub></div>
          </div>
          <button type="button" class="audio-dock-btn" data-viz-expand aria-label="Fullscreen visualiser" hidden>${ICON.expand}</button>
          <button type="button" class="audio-dock-btn" data-collapse-btn aria-label="Collapse player">${ICON.down}</button>
          <button type="button" class="audio-dock-btn" data-close-btn aria-label="Close player" hidden>${ICON.close}</button>
        </div>

        <div class="audio-dock-narrblock" data-narrblock data-narrblock-open="true" hidden>
          <div class="audio-dock-narrblock-head">
            <button type="button" class="audio-dock-narrblock-toggle" data-narr-collapse aria-expanded="true" aria-label="Collapse narration">
              <span class="audio-dock-np">
                <span class="audio-dock-title" data-narr-title></span>
                <span class="audio-dock-sub" data-narr-sub></span>
              </span>
              <span class="audio-dock-caret">${ICON.caret}</span>
            </button>
            <button type="button" class="audio-dock-btn audio-dock-play audio-dock-play-sm" data-narr-play aria-label="Play">${ICON.play}</button>
          </div>
          <div class="audio-dock-narrblock-body">
            <div class="audio-dock-scrub">
              <input type="range" data-narr-scrub min="0" max="1000" step="1" value="0" aria-label="Seek within narration">
              <div class="audio-dock-time"><span data-narr-cur>0:00</span><span data-narr-dur>0:00</span></div>
            </div>
            <div class="audio-dock-caption" data-narr-caption aria-live="off"></div>
            <div class="audio-dock-narr-controls">
              <button type="button" class="audio-dock-toggle" data-narr-follow aria-pressed="true">${ICON.follow}<span>Follow along</span></button>
              <label class="audio-dock-speed">Speed <select data-narr-speed aria-label="Playback speed"></select></label>
            </div>
            <p class="audio-dock-disclosure" data-narr-disclosure></p>
          </div>
        </div>

        <div class="audio-dock-vizspace" data-vizspace aria-hidden="true"></div>

        <div class="audio-dock-musicblock" data-musicblock>
          <div class="audio-dock-transport">
            <button type="button" class="audio-dock-btn audio-dock-volbtn" data-vol-btn aria-label="Volume" aria-haspopup="true" aria-expanded="false" hidden>${ICON.volume}</button>
            <button type="button" class="audio-dock-btn" data-prev aria-label="Previous">${ICON.prev}</button>
            <button type="button" class="audio-dock-btn audio-dock-play" data-play aria-label="Play">${ICON.play}</button>
            <button type="button" class="audio-dock-btn" data-next aria-label="Next">${ICON.next}</button>
            <button type="button" class="audio-dock-btn audio-dock-repeat" data-repeat aria-label="Repeat this track" aria-pressed="false" hidden>${ICON.repeat}</button>
          </div>
          <div class="audio-dock-scrub">
            <div class="audio-dock-seek" data-scrub role="slider" tabindex="0" aria-label="Seek within track" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
              <span class="audio-dock-seek-track"><span class="audio-dock-seek-fill" data-scrub-fill></span><span data-scrub-marks></span></span>
              <span class="audio-dock-seek-thumb" data-scrub-thumb></span>
            </div>
            <div class="audio-dock-time"><span data-time-cur>0:00</span><span class="audio-dock-time-pos" data-time-pos></span><span data-time-dur>0:00</span></div>
          </div>
          <div class="audio-dock-controls" data-controls></div>
          <div class="audio-dock-volumes" data-volumes></div>
          <div class="audio-dock-sections">
            <section class="audio-dock-section" data-section="narration">
              <button type="button" class="audio-dock-section-head" data-sec-head="narration" aria-expanded="true">
                <span>${SECTION_LABEL.narration}</span><span class="audio-dock-caret">${ICON.caret}</span>
              </button>
              <div class="audio-dock-section-body">
                <div class="audio-dock-caption" data-caption aria-live="off"></div>
                <div class="audio-dock-narr-controls">
                  <button type="button" class="audio-dock-toggle" data-follow aria-pressed="true">${ICON.follow}<span>Follow along</span></button>
                  <label class="audio-dock-speed">Speed <select data-speed aria-label="Playback speed"></select></label>
                </div>
                <p class="audio-dock-disclosure" data-disclosure></p>
              </div>
            </section>
            <section class="audio-dock-section" data-section="music">
              <button type="button" class="audio-dock-section-head" data-sec-head="music" aria-expanded="true">
                <span>${SECTION_LABEL.music}</span><span class="audio-dock-caret">${ICON.caret}</span>
              </button>
              <div class="audio-dock-section-body">
                <input type="search" class="audio-dock-search" data-src-search placeholder="Search tracks…" aria-label="Search tracks" hidden>
                <ul class="audio-dock-list" data-src-list aria-label="Sources"></ul>
                <p class="audio-dock-attr" data-src-attr hidden></p>
              </div>
            </section>
            <section class="audio-dock-section" data-section="atmosphere">
              <button type="button" class="audio-dock-section-head" data-sec-head="atmosphere" aria-expanded="false">
                <span>${SECTION_LABEL.atmosphere}</span><span class="audio-dock-caret">${ICON.caret}</span>
              </button>
              <div class="audio-dock-section-body">
                <div data-atmo-rows></div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
    <div class="audio-dock-volpop" data-volpop hidden role="group" aria-label="Volume">
      <div class="audio-dock-volmain">
        <span class="audio-dock-volname" data-vol-name></span>
        <input type="range" class="audio-dock-volrange" data-vol-range min="0" max="1" step="0.01" value="1" aria-label="Volume" aria-orientation="vertical">
        <span class="audio-dock-volpct" data-vol-pct>100%</span>
      </div>
      <div class="audio-dock-popctl" data-pop-controls></div>
    </div>
    <div class="audio-dock-vizmenu" data-vizmenu hidden role="menu" aria-label="Visualiser settings">
      <div class="audio-dock-vizmenu-top">
        <button type="button" class="audio-dock-toggle" data-viz-toggle aria-pressed="true">${ICON.viz}<span>On</span></button>
        <button type="button" class="audio-dock-toggle" data-brandmark-toggle aria-pressed="true" hidden>${ICON.image}<span>Logo</span></button>
      </div>
      <div class="audio-dock-vizmenu-label" data-viz-theme-label hidden>Brand colour</div>
      <div class="audio-dock-viz-themes" data-viz-themes role="group" aria-label="Brand colour scheme"></div>
      <div class="audio-dock-vizmenu-label" data-viz-influence-label hidden>Brand influence</div>
      <div class="audio-dock-viz-transitions" data-viz-influences role="group" aria-label="Brand influence on artist presets"></div>
      <div class="audio-dock-vizmenu-label" data-viz-transition-label hidden>Timing</div>
      <div class="audio-dock-viz-transitions" data-viz-transitions role="group" aria-label="Preset transition timing"></div>
      <div class="audio-dock-vizmenu-label" data-viz-preset-label hidden>Preset</div>
      <label class="audio-dock-viz-searchbox">${ICON.search}<input type="search" class="audio-dock-search" data-viz-search placeholder="Search presets…" aria-label="Search presets"></label>
      <ul class="audio-dock-list audio-dock-viz-presets" data-viz-presets aria-label="Presets"></ul>
    </div>
    <div class="audio-dock-resizers" data-resizers aria-hidden="true">
      <span class="audio-dock-rz audio-dock-rz-n" data-rz="n"></span>
      <span class="audio-dock-rz audio-dock-rz-s" data-rz="s"></span>
      <span class="audio-dock-rz audio-dock-rz-e" data-rz="e"></span>
      <span class="audio-dock-rz audio-dock-rz-w" data-rz="w"></span>
      <span class="audio-dock-rz audio-dock-rz-ne" data-rz="ne"></span>
      <span class="audio-dock-rz audio-dock-rz-nw" data-rz="nw"></span>
      <span class="audio-dock-rz audio-dock-rz-sw" data-rz="sw"></span>
      <span class="audio-dock-rz audio-dock-rz-se" data-rz="se">${ICON.grip}</span>
    </div>`;

  const q = <T extends Element = HTMLElement>(sel: string): T | null => root.querySelector<T>(sel);
  const setText = (sel: string, text: string): void => { const el = q<HTMLElement>(sel); if (el) el.textContent = text; };
  let vizCanvas = q<HTMLCanvasElement>('[data-viz-canvas]')!;
  const scrub = q<HTMLElement>('[data-scrub]')!;
  const scrubFill = q<HTMLElement>('[data-scrub-fill]')!;
  const scrubThumb = q<HTMLElement>('[data-scrub-thumb]')!;
  const scrubMarks = q<HTMLElement>('[data-scrub-marks]')!;
  const miniProgress = q<HTMLElement>('[data-mini-progress]')!;
  const speedSel = q<HTMLSelectElement>('[data-speed]')!;
  const srcList = q<HTMLUListElement>('[data-src-list]')!;
  const srcSearch = q<HTMLInputElement>('[data-src-search]')!;
  const srcAttr = q<HTMLElement>('[data-src-attr]')!;
  const atmoRows = q<HTMLElement>('[data-atmo-rows]')!;
  const volumesEl = q<HTMLElement>('[data-volumes]')!;
  const controlsEl = q<HTMLElement>('[data-controls]')!;
  /**
   * One controls popover (DockHost.controlsPopover): the speaker button opens a panel
   * holding the master volume as a row, the other volumes and the source's switches,
   * choices and sliders, so the window's body is the transport, the actions and the
   * lists. Without it the popover is the upright volume slider alone, as it was.
   */
  const popControlsEl = q<HTMLElement>('[data-pop-controls]')!;
  let popMode = false;
  let controlsSig = '';
  /** Whether the host asks for the one popover now. A host can gain or lose its music source after the dock is built, so this is read each time. */
  function onePopover(): boolean {
    const on = !!host.controlsPopover;
    if (on === popMode) return on;
    popMode = on;
    const pop = q<HTMLElement>('[data-volpop]');
    const range = q<HTMLInputElement>('[data-vol-range]');
    if (on) {
      root.setAttribute('data-ctlpop', 'true');
      pop?.setAttribute('aria-label', 'Controls');
      range?.removeAttribute('aria-orientation');
      popControlsEl.before(volumesEl);
      q<HTMLElement>('.audio-dock-volmain')?.classList.add('audio-dock-vol');
    } else {
      root.removeAttribute('data-ctlpop');
      pop?.setAttribute('aria-label', 'Volume');
      range?.setAttribute('aria-orientation', 'vertical');
      range?.style.removeProperty('--fill');
      controlsEl.after(volumesEl);
      popControlsEl.innerHTML = '';
      q<HTMLElement>('.audio-dock-volmain')?.classList.remove('audio-dock-vol');
      root.removeAttribute('data-ctlpop-open');
    }
    controlsSig = '';
    return on;
  }
  const volBtn = q<HTMLButtonElement>('[data-vol-btn]');
  const volPop = q<HTMLElement>('[data-volpop]');
  const volRange = q<HTMLInputElement>('[data-vol-range]');
  const vizThemesEl = q<HTMLElement>('[data-viz-themes]')!;
  const vizTransitionsEl = q<HTMLElement>('[data-viz-transitions]')!;
  const vizInfluencesEl = q<HTMLElement>('[data-viz-influences]')!;
  const vizPresetsEl = q<HTMLElement>('[data-viz-presets]')!;
  const vizSearchEl = q<HTMLInputElement>('[data-viz-search]')!;
  const vizMenu = q<HTMLElement>('[data-vizmenu]')!;
  const narrBlock = q<HTMLElement>('[data-narrblock]')!;
  const narrScrub = q<HTMLInputElement>('[data-narr-scrub]')!;
  const narrSpeedSel = q<HTMLSelectElement>('[data-narr-speed]')!;

  // ── capability gating ─────────────────────────────────────────────────────────
  function hasNarration(): boolean { return !!caps.narration && !!host.narration; }
  function hasPicker(): boolean { return (!!caps.music || !!caps.radio) && !!host.sources; }
  function hasAtmosphere(): boolean { return !!caps.atmosphere && !!host.atmosphere; }
  function hasVizCap(): boolean {
    return !!caps.viz && !!host.viz
      && (typeof host.viz.getAnalyser === 'function'
        || typeof host.viz.subscribeFrames === 'function'
        || typeof host.viz.mount === 'function');
  }
  // Coarse pointer (touch): no right-click, so touch affordances stand in for the
  // desktop context menu (plans/147).
  function isCoarsePointer(): boolean {
    try { return !!win?.matchMedia?.('(pointer: coarse)').matches; } catch { return false; }
  }
  // A HOST-RENDERED visualiser (butterchurn) with a preset/theme library → the right-click
  // settings menu is available.
  function hasRichViz(): boolean {
    return !!caps.viz && !!host.viz
      && typeof host.viz.mount === 'function' && typeof host.viz.presets === 'function';
  }
  function usesHostRenderer(): boolean {
    return !!caps.viz && !!host.viz && typeof host.viz.mount === 'function';
  }
  function canFullscreen(): boolean {
    return hasVizCap() && !!host.viz && host.viz.supported();
  }
  // ── the two coexisting players ───────────────────────────────────────────────
  function hasMusicCaps(): boolean { return !!caps.music || !!caps.radio || !!caps.atmosphere; }
  function hasNarrationBlock(): boolean { return !!host.narrationBlock; }
  // The MAIN (music/flat) block shows unless the host is a narration-block-only one.
  function showMainBlock(): boolean { return hasMusicCaps() || !hasNarrationBlock(); }
  // What the mini pill + head reflect: the flat host (music) unless this is a narration-
  // block-only dock, in which case the narration player is the primary.
  function primaryPlayer(): { isPlaying(): boolean; togglePlay(): void | Promise<void>; nowPlaying(): DockNowPlaying } {
    if (!showMainBlock() && host.narrationBlock) return host.narrationBlock;
    return host;
  }

  function applyCaps(): void {
    root.toggleAttribute('data-cap-narration', hasNarration());
    root.toggleAttribute('data-cap-music', !!caps.music && !!host.sources);
    root.toggleAttribute('data-cap-radio', !!caps.radio && !!host.sources);
    root.toggleAttribute('data-cap-atmosphere', hasAtmosphere());
    root.toggleAttribute('data-cap-viz', hasVizCap());
    root.toggleAttribute('data-cap-vizmenu', hasRichViz());
    q<HTMLElement>('[data-musicblock]')!.hidden = !showMainBlock();
    syncBrandMark();
  }

  // ── geometry helpers (drag + resize + fullscreen) ───────────────────────────
  function vp(): { w: number; h: number } {
    return { w: win?.innerWidth ?? 1024, h: win?.innerHeight ?? 768 };
  }
  function rootSize(): { w: number; h: number } {
    const r = root.getBoundingClientRect();
    return { w: r.width || 320, h: r.height || 200 };
  }
  function clampXY(x: number, y: number, w: number, h: number): { x: number; y: number } {
    const { w: VW, h: VH } = vp();
    return {
      x: Math.max(0, Math.min(x, Math.max(0, VW - w))),
      y: Math.max(0, Math.min(y, Math.max(0, VH - h))),
    };
  }
  function defaultExpanded(): { w: number; h: number } {
    const { w: VW, h: VH } = vp();
    const w = Math.min(560, Math.max(320, Math.round(VW * 0.42)));
    const h = Math.min(Math.round(w * 0.82), Math.max(260, VH - 96));
    return { w, h };
  }
  function setCurrentSize(w: number, h: number): void {
    if (collapse === 'expanded') esize = { w, h };
    else fsize = { w, h };
  }
  function applyWindowSize(): void {
    if (collapse === 'mini') { root.style.width = ''; root.style.height = ''; root.removeAttribute('data-windowed'); return; }
    const base = collapse === 'expanded' ? (esize ?? defaultExpanded()) : fsize;
    if (!base) { root.style.width = ''; root.style.height = ''; root.removeAttribute('data-windowed'); return; }
    const { w: VW, h: VH } = vp();
    const w = Math.min(Math.max(base.w, MIN_W), VW);
    const h = Math.min(Math.max(base.h, MIN_H), VH);
    root.style.width = `${w}px`;
    root.style.height = `${h}px`;
    root.setAttribute('data-windowed', '');
  }
  function resizable(): boolean {
    return !!placementStore && collapse !== 'mini'
      && !root.hasAttribute('data-fullscreen') && !root.hasAttribute('data-immersive');
  }
  function applyPosition(): void {
    if (root.hasAttribute('data-fullscreen')) return;
    const { w, h } = rootSize();
    if (pos) {
      const c = clampXY(pos.x, pos.y, w, h);
      root.style.left = `${c.x}px`;
      root.style.top = `${c.y}px`;
      root.style.right = 'auto';
      root.style.bottom = 'auto';
    } else if (collapse === 'expanded') {
      const { w: VW, h: VH } = vp();
      root.style.left = `${Math.max(12, VW - w - 24)}px`;
      root.style.top = `${Math.max(12, Math.round(VH * 0.14))}px`;
      root.style.right = 'auto';
      root.style.bottom = 'auto';
    } else {
      root.style.left = '';
      root.style.top = '';
      root.style.right = '';
      root.style.bottom = '';
    }
  }

  // ── collapse ──────────────────────────────────────────────────────────────────
  function applyCollapse(): void {
    root.setAttribute('data-collapse', collapse);
    const btn = q<HTMLButtonElement>('[data-collapse-btn]');
    if (btn) {
      btn.setAttribute('aria-label', collapse === 'mini' ? 'Minimize player' : 'Collapse player');
    }
    applyWindowSize();
    root.toggleAttribute('data-resizable', resizable());
    applyPosition();
    updateExpandVisibility();
    syncViz();
    pickBrandMark();
  }
  const collapseOrder: DockCollapse[] = opts.collapseSizes?.length ? opts.collapseSizes : ['full', 'compact', 'mini'];
  function stepDownCollapse(): void {
    if (collapse === 'expanded') { setCollapse(collapseOrder[0]!); return; }
    const i = collapseOrder.indexOf(collapse);
    const next = i < 0 ? collapseOrder[0]! : collapseOrder[Math.min(i + 1, collapseOrder.length - 1)]!;
    setCollapse(next);
  }
  function updateExpandVisibility(): void {
    const el = q<HTMLButtonElement>('[data-viz-expand]');
    if (!el) return;
    const fs = root.hasAttribute('data-fullscreen') || root.hasAttribute('data-immersive');
    el.hidden = !((canFullscreen() || fs) && collapse !== 'mini');
    el.innerHTML = fs ? ICON.compress : ICON.expand;
    el.setAttribute('aria-label', fs ? 'Exit fullscreen' : 'Fullscreen visualiser');
  }

  // ── fullscreen (Fullscreen API on the dock; exit → EXPANDED) ─────────────────
  function goFullscreen(): void {
    const el = root as HTMLElement & { requestFullscreen?: () => Promise<void> };
    if (typeof el.requestFullscreen === 'function') {
      wasFullscreen = true;
      el.requestFullscreen().catch(() => { wasFullscreen = false; setCollapse('expanded'); });
    } else {
      setCollapse('expanded');
    }
  }
  function exitFullscreen(): void {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      void doc.exitFullscreen().catch(() => { /* closing anyway */ });
    } else {
      root.removeAttribute('data-fullscreen');
      updateExpandVisibility();
      setCollapse('expanded');
    }
  }
  function onFullscreenChange(): void {
    const isFs = doc.fullscreenElement === root;
    root.toggleAttribute('data-fullscreen', isFs);
    if (isFs) wasFullscreen = true;
    else if (wasFullscreen) {
      wasFullscreen = false;
      // Esc'd out of native fullscreen while in the immersive brand player → leave it too.
      if (root.hasAttribute('data-immersive')) {
        root.removeAttribute('data-immersive');
        root.removeAttribute('data-brandmark-off');
        immersiveFs = false;
      }
      setCollapse('expanded');
    }
    root.toggleAttribute('data-resizable', resizable());
    updateExpandVisibility();
    syncViz();
  }

  // ── immersive full-page brand player (plans/147) ─────────────────────────────
  // The clean cast-to-a-big-screen view: fill the display, the CSS hides the controls +
  // sections, leaving the visualiser + the brand silhouette with just a tap-to-exit
  // button. Music-only (hasRichViz-gated), on BOTH desktop and mobile (Andy). Where
  // native fullscreen exists (desktop, iPad) it's used too so it fills the whole DISPLAY,
  // not just the browser viewport; iPhone can't requestFullscreen() a <div>, so there the
  // app-managed position:fixed fill stands alone.
  function enterImmersive(): void {
    root.setAttribute('data-immersive', '');
    root.toggleAttribute('data-resizable', false);
    const el = root as HTMLElement & { requestFullscreen?: () => Promise<void> };
    if (typeof el.requestFullscreen === 'function' && !doc.fullscreenElement) {
      immersiveFs = true;
      el.requestFullscreen().catch(() => { immersiveFs = false; });
    }
    updateExpandVisibility();
    syncViz();
    if (hostVizActive) host.viz?.resize?.();
    pickBrandMark();
  }
  function exitImmersive(): void {
    root.removeAttribute('data-immersive');
    root.removeAttribute('data-brandmark-off');
    if (immersiveFs && doc.fullscreenElement === root && typeof doc.exitFullscreen === 'function') {
      void doc.exitFullscreen().catch(() => { /* closing anyway */ });
    }
    immersiveFs = false;
    root.toggleAttribute('data-resizable', resizable());
    updateExpandVisibility();
    applyPosition();
    syncViz();
    if (hostVizActive) host.viz?.resize?.();
    pickBrandMark();
  }

  // The brand silhouette over the viz (plans/147): resolved from the host ONCE viz is
  // available. Sets --dock-brandmark (a CSS url()) + data-has-brandmark to reveal it;
  // the CSS only paints it for the music player, when a mark resolved, and when the viz
  // is the star (expanded / fullscreen / immersive).
  // Show/hide the silhouette, keeping the on-viz tap, the menu Logo toggle, and the
  // data-brandmark-off state all in step.
  function brandMarkShown(): boolean { return !root.hasAttribute('data-brandmark-off'); }
  function setBrandMarkShown(shown: boolean): void {
    root.toggleAttribute('data-brandmark-off', !shown);
    q<HTMLElement>('[data-brandmark]')?.setAttribute('aria-label', shown ? 'Hide brand mark' : 'Show brand mark');
    q<HTMLElement>('[data-brandmark-toggle]')?.setAttribute('aria-pressed', String(shown));
  }
  let brandMarkDone = false;
  let brandMarkPair: DockBrandMark | null = null;
  // Pick the silhouette orientation that matches the viz SHAPE: horizontal for a wide box,
  // vertical for a tall/square one (plans/147, Andy), falling back to whichever the brand
  // has. Re-run on resize / fullscreen / immersive, since the aspect can flip.
  function pickBrandMark(): void {
    const toggle = q<HTMLButtonElement>('[data-brandmark-toggle]');
    if (!brandMarkPair) {
      root.style.removeProperty('--dock-brandmark');
      root.style.removeProperty('--brandmark-top');
      root.style.removeProperty('--brandmark-h');
      root.removeAttribute('data-has-brandmark');
      root.removeAttribute('data-brandmark-room');
      if (toggle) toggle.hidden = true;
      return;
    }
    // The mark aligns with the VIZSPACE (the clear area between the header and the controls),
    // while living outside .audio-dock-face so WebKit's overflow-y:auto scroll layer does not
    // isolate mix-blend-mode:difference from the visualiser canvas behind the face.
    const space = q<HTMLElement>('[data-vizspace]');
    const rootRect = root.getBoundingClientRect();
    const r = (space ?? root).getBoundingClientRect();
    const top = space && rootRect.height > 0 ? Math.max(0, r.top - rootRect.top) : 0;
    const height = r.height > 0 ? r.height : rootRect.height;
    root.style.setProperty('--brandmark-top', `${Math.round(top)}px`);
    root.style.setProperty('--brandmark-h', `${Math.round(height)}px`);
    root.toggleAttribute('data-brandmark-room', r.height >= 150 && r.width >= 120);
    const wide = r.width >= r.height;
    const url = (wide ? brandMarkPair.horizontal : brandMarkPair.vertical)
      || brandMarkPair.horizontal || brandMarkPair.vertical || null;
    if (url) {
      root.style.setProperty('--dock-brandmark', `url("${url}")`);
      root.setAttribute('data-has-brandmark', '');
      if (toggle) { toggle.hidden = false; toggle.setAttribute('aria-pressed', String(brandMarkShown())); }
    }
  }
  function syncBrandMark(): void {
    if (brandMarkDone || !hasRichViz() || typeof host.viz?.brandMark !== 'function') return;
    brandMarkDone = true;
    void Promise.resolve(host.viz.brandMark()).then((mark) => {
      if (destroyed) return;
      brandMarkPair = mark;
      pickBrandMark();
    }).catch(() => { brandMarkDone = false; });
  }

  // ── sections ──────────────────────────────────────────────────────────────────
  function applySections(): void {
    for (const id of ['narration', 'music', 'atmosphere'] as DockSectionId[]) {
      const sec = q<HTMLElement>(`[data-section="${id}"]`);
      const head = q<HTMLElement>(`[data-sec-head="${id}"]`);
      const open = openState[id];
      sec?.setAttribute('data-open', String(open));
      head?.setAttribute('aria-expanded', String(open));
    }
    pickBrandMark();
  }

  // ── source picker (music + radio) ──────────────────────────────────────────────
  function rebuildSources(): void {
    if (!hasPicker() || !host.sources) return;
    const render = (rows: DockSource[]): void => {
      if (destroyed) return;
      sourcesBuilt = true;
      const groups: string[] = [];
      const byGroup = new Map<string, DockSource[]>();
      for (const r of rows) {
        const g = r.group ?? (r.kind === 'radio' ? 'Internet Radio' : 'Sources');
        if (!byGroup.has(g)) { byGroup.set(g, []); groups.push(g); }
        byGroup.get(g)!.push(r);
      }
      let html = '';
      for (const g of groups) {
        const isRadio = byGroup.get(g)!.every((r) => r.kind === 'radio');
        if (isRadio && !caps.radio) continue;
        if (!isRadio && !caps.music) continue;
        html += `<li class="audio-dock-group" data-group-head="${esc(g)}">${esc(g)}</li>`;
        // A group whose sources all carry an icon is a grid of tiles (a genre each), not rows.
        if (byGroup.get(g)!.every((r) => r.icon)) {
          html += `<li class="audio-dock-tiles" data-tiles="${esc(g)}">` + byGroup.get(g)!.map((r) =>
            `<button type="button" class="audio-dock-src audio-dock-tile" data-src-id="${esc(r.id)}" data-group="${esc(g)}" data-search="${esc(`${r.title} ${r.mood ?? ''} ${g}`.toLowerCase())}"`
            + `${r.also?.length ? ` data-src-also="${esc(r.also.join(' '))}"` : ''}${r.unavailable ? ' disabled' : ''} title="${esc(r.title)}">`
            + `<span class="audio-dock-tile-icon" aria-hidden="true">${r.icon}</span><span class="audio-dock-src-name">${esc(r.title)}</span></button>`).join('') + `</li>`;
          continue;
        }
        for (const r of byGroup.get(g)!) {
          const searchKey = `${r.title} ${r.mood ?? ''}`.toLowerCase();
          html += `<li data-group="${esc(g)}" data-search="${esc(searchKey)}">`
            + `<button type="button" class="audio-dock-src" data-src-id="${esc(r.id)}"`
            + `${r.unavailable ? ' disabled' : ''}>`
            + `<span class="audio-dock-src-name">${esc(r.title)}</span>`
            + (r.mood ? `<span class="audio-dock-src-mood">${esc(r.mood)}</span>` : '')
            + `</button></li>`;
        }
      }
      srcList.innerHTML = html || '<li class="audio-dock-group">No sources</li>';
      srcSearch.hidden = !host.sources?.searchable;
      const attr = host.sources?.attribution?.() ?? null;
      if (attr) {
        srcAttr.innerHTML = `${esc(attr.text)} <a href="${esc(attr.href)}" target="_blank" rel="noopener noreferrer">${esc(attr.linkText)}</a>`;
        srcAttr.hidden = false;
      } else {
        srcAttr.textContent = '';
        srcAttr.hidden = true;
      }
      applySearch();
      paintCurrentSource();
    };
    const out = host.sources.list();
    if (out && typeof (out as Promise<DockSource[]>).then === 'function') {
      void (out as Promise<DockSource[]>).then(render).catch(() => { /* leave empty */ });
    } else {
      render(out as DockSource[]);
    }
  }
  function paintCurrentSource(): void {
    const cur = host.sources?.currentId?.() ?? '';
    for (const b of srcList.querySelectorAll<HTMLElement>('[data-src-id]')) {
      b.setAttribute('aria-current', String(b.dataset.srcId === cur || (b.dataset.srcAlso ?? '').split(' ').includes(cur)));
    }
  }
  function applySearch(): void {
    const query = (srcSearch.hidden ? '' : srcSearch.value.trim().toLowerCase());
    const shown = new Map<string, number>();
    for (const li of srcList.querySelectorAll<HTMLElement>('[data-group][data-search]')) {
      const g = li.dataset.group ?? '';
      const hit = !query || (li.dataset.search ?? '').includes(query);
      li.hidden = !hit;
      shown.set(g, (shown.get(g) ?? 0) + (hit ? 1 : 0));
    }
    for (const head of srcList.querySelectorAll<HTMLElement>('li[data-group-head]')) {
      head.hidden = (shown.get(head.dataset.groupHead ?? '') ?? 0) === 0;
    }
    for (const grid of srcList.querySelectorAll<HTMLElement>('li[data-tiles]')) {
      grid.hidden = (shown.get(grid.dataset.tiles ?? '') ?? 0) === 0;
    }
  }

  // The filled portion before a slider's thumb (WebKit has no native progress fill, so the
  // track gradient reads it from --fill) - so the volume level is clear at a glance. plans/147.
  function setFill(input: HTMLInputElement | null): void {
    if (!input) return;
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 1;
    const pct = max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--fill', `${Math.max(0, Math.min(100, pct))}%`);
  }
  // Remembered level per atmosphere layer, so tapping its icon mutes to 0 and un-mutes back
  // to where it was (plans/147).
  const atmoLastLevel = new Map<string, number>();

  // ── the current source's own controls ─────────────────────────────────────────
  // Rebuilt only when the SET of controls changes (another source, other options);
  // otherwise just repainted in place, so a slider being dragged or a button being
  // pressed is never replaced mid-gesture.
  function controlList(): DockControl[] {
    try { return host.controls?.() ?? []; } catch { return []; }
  }
  function controlHtml(c: DockControl): string {
    const id = esc(c.id);
    switch (c.kind) {
      case 'choice':
        return `<div class="audio-dock-choice" role="group" aria-label="${esc(c.label)}">`
          + c.options.map((o) => `<button type="button" aria-pressed="false" data-ctl="${id}" data-ctl-opt="${esc(o.id)}">${esc(o.label)}</button>`).join('')
          + `</div>`;
      case 'toggle':
        if (c.icon) return `<button type="button" class="audio-dock-btn audio-dock-icon-ctl" aria-pressed="false" data-ctl="${id}" aria-label="${esc(c.label)}" title="${esc(c.label)}" data-tip="${esc(c.label)}">${c.icon}</button>`;
        return `<button type="button" class="audio-dock-toggle" aria-pressed="false" data-ctl="${id}">${esc(c.label)}</button>`;
      case 'range':
        return `<label class="audio-dock-vol"><span>${esc(c.label)}</span><input type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.get()}" data-ctl="${id}" aria-label="${esc(c.label)}"></label>`;
      case 'action':
        if (c.icon) return `<button type="button" class="audio-dock-btn audio-dock-icon-ctl" data-ctl="${id}" aria-label="${esc(c.label)}" title="${esc(c.label)}" data-tip="${esc(c.label)}">${c.icon}</button>`;
        return `<button type="button" class="audio-dock-toggle audio-dock-action" data-ctl="${id}">${esc(c.label)}</button>`;
      default:
        return '';
    }
  }
  function renderControls(): void {
    const list = controlList();
    const inPop = onePopover();
    const iconOf = (c: DockControl): string | undefined => (c.kind === 'toggle' || c.kind === 'action' ? c.icon : undefined);
    const sig = list.map((c) => `${c.kind}:${c.id}:${c.label}${iconOf(c) ? ':icon' : ''}${c.kind === 'choice' ? `:${c.options.map((o) => `${o.id}=${o.label}`).join(',')}` : ''}`).join('|');
    if (sig !== controlsSig) {
      controlsSig = sig;
      // The icon buttons together in one row at the end, with a line for what an action says.
      const icons = list.filter((c) => iconOf(c));
      const plain = list.filter((c) => !iconOf(c)).map(controlHtml).join('');
      if (inPop) popControlsEl.innerHTML = plain;
      controlsEl.innerHTML = (inPop ? '' : plain)
        + (icons.length ? `<div class="audio-dock-icons" role="group" aria-label="Actions"><span class="audio-dock-said" role="status" aria-live="polite" data-said></span>${icons.map(controlHtml).join('')}</div>` : '');
    }
    const active = doc.activeElement;
    for (const el of [...controlsEl.querySelectorAll<HTMLElement>('[data-ctl]'), ...popControlsEl.querySelectorAll<HTMLElement>('[data-ctl]')]) {
      const c = list.find((x) => x.id === el.dataset.ctl);
      if (!c) continue;
      if (c.kind === 'choice') el.setAttribute('aria-pressed', String(el.dataset.ctlOpt === c.get()));
      else if (c.kind === 'toggle') el.setAttribute('aria-pressed', String(c.get()));
      // A slider is left alone while it has focus, so a drag is never pulled back mid-gesture.
      else if (c.kind === 'range' && el !== active && el instanceof doc.defaultView!.HTMLInputElement) { el.value = String(c.get()); setFill(el); }
    }
  }
  function controlFor(el: HTMLElement): DockControl | undefined {
    return controlList().find((c) => c.id === el.dataset.ctl);
  }

  // ── volume sliders ───────────────────────────────────────────────────────────
  function rebuildVolumes(): void {
    const vols = host.volumes;
    if (!vols || !vols.length) { volumesEl.innerHTML = ''; return; }
    volumesEl.innerHTML = vols.map((v) =>
      `<label class="audio-dock-vol"><span>${esc(v.label)}</span>`
      + `<input type="range" min="0" max="1" step="0.05" value="${v.get()}" data-vol-id="${esc(v.id)}" aria-label="${esc(v.label)} volume"></label>`,
    ).join('');
    for (const r of volumesEl.querySelectorAll<HTMLInputElement>('[data-vol-id]')) setFill(r);
  }
  function paintVolumes(): void {
    if (!host.volumes) return;
    const active = doc.activeElement;
    for (const range of volumesEl.querySelectorAll<HTMLInputElement>('[data-vol-id]')) {
      if (range === active) continue;
      const v = host.volumes.find((x) => x.id === range.dataset.volId);
      if (v) { range.value = String(v.get()); setFill(range); }
    }
  }
  function paintRepeat(): void {
    const btn = q<HTMLButtonElement>('[data-repeat]');
    if (!btn) return;
    const show = !!host.repeat && !!caps.music;
    btn.hidden = !show;
    if (!show || !host.repeat) return;
    const repeat = host.repeat.get();
    btn.innerHTML = repeat ? ICON.repeat : ICON.forward;
    btn.classList.toggle('is-active', repeat);
    btn.setAttribute('aria-pressed', String(repeat));
    const label = repeat ? 'Repeat this track' : 'Play through the list';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  }

  // ── master volume (speaker button + vertical slider) ─────────────────────────────
  function paintVolume(): void {
    if (!volBtn) return;
    const show = !!host.volume;
    volBtn.hidden = !show;
    if (!show || !host.volume) { closeVolPop(); return; }
    const v = host.volume.get();
    const muted = v <= 0.001;
    volBtn.innerHTML = onePopover() ? ICON.controls : muted ? ICON.volumeMuted : ICON.volume;
    volBtn.classList.toggle('is-muted', muted);
    const pct = Math.round(v * 100);
    const inPop = onePopover();
    const what = inPop ? `Controls. Volume ${pct}%` : `Volume ${pct}%`;
    volBtn.setAttribute('aria-label', what);
    volBtn.setAttribute('title', what);
    const nameEl = q<HTMLElement>('[data-vol-name]');
    if (nameEl) nameEl.textContent = host.volume.label;
    if (inPop) setFill(volRange);
    // Don't fight the slider while the user is dragging it.
    if (volRange && doc.activeElement !== volRange) volRange.value = String(v);
    const pctEl = q<HTMLElement>('[data-vol-pct]');
    if (pctEl) pctEl.textContent = `${pct}%`;
  }
  function openVolPop(): void {
    if (!host.volume || !volPop || !volBtn) return;
    paintVolume();
    // The panel needs room: a short window grows while the panel is open.
    if (onePopover()) { renderControls(); paintVolumes(); root.setAttribute('data-ctlpop-open', ''); }
    volPop.hidden = false;
    volBtn.setAttribute('aria-expanded', 'true');
    // Sit centred over the button, clamped inside the dock (root is overflow:hidden).
    const r = root.getBoundingClientRect();
    const b = volBtn.getBoundingClientRect();
    const pw = volPop.offsetWidth || 46;
    const ph = volPop.offsetHeight || 150;
    const x = Math.max(6, Math.min(b.left - r.left + b.width / 2 - pw / 2, r.width - pw - 6));
    // The controls panel is taller than the room over the button in a small window: it opens under the button then.
    const over = b.top - r.top - ph - 8;
    const y = over >= 6 || !onePopover() ? Math.max(6, over) : Math.min(b.bottom - r.top + 8, Math.max(6, r.height - ph - 6));
    volPop.style.left = `${x}px`;
    volPop.style.top = `${y}px`;
    volRange?.focus();
  }
  function closeVolPop(): void {
    if (volPop && !volPop.hidden) volPop.hidden = true;
    root.removeAttribute('data-ctlpop-open');
    volBtn?.setAttribute('aria-expanded', 'false');
  }

  // ── atmosphere mixer ────────────────────────────────────────────────────────────
  function rebuildAtmosphere(): void {
    if (!hasAtmosphere() || !host.atmosphere) return;
    const layers = host.atmosphere.layers();
    const groups = host.atmosphere.groups?.() ?? null;
    const order = groups ?? [...new Set(layers.map((l) => l.group ?? ''))];
    let html = '';
    for (const g of order) {
      const items = layers.filter((l) => (l.group ?? '') === g);
      if (!items.length) continue;
      if (g) html += `<div class="audio-dock-group">${esc(g)}</div>`;
      // Each group's rows sit in columns, as many as the dock's width allows.
      html += '<div class="audio-dock-atmo-grid">';
      for (const l of items) {
        const v = host.atmosphere.getLevel(l.id);
        html += `<div class="audio-dock-atmo-row${v > 0 ? ' is-on' : ''}" data-atmo-row="${esc(l.id)}">`
          + (l.icon ? `<button type="button" class="audio-dock-atmo-icon" data-atmo-mute aria-label="${v > 0 ? 'Mute' : 'Unmute'} ${esc(l.label)}">${l.icon}</button>` : '')
          + `<span class="audio-dock-atmo-label">${esc(l.label)}</span>`
          + `<input type="range" min="0" max="1" step="0.01" value="${v}" data-atmo-range="${esc(l.id)}" aria-label="${esc(l.label)} level">`
          + `</div>`;
      }
      html += '</div>';
    }
    atmoRows.innerHTML = html;
    for (const r of atmoRows.querySelectorAll<HTMLInputElement>('input[type="range"]')) setFill(r);
  }

  // ── visualiser right-click settings menu (on/off + theme + preset) ─────────────
  function vizOn(): boolean {
    if (host.viz?.enabled) { try { return host.viz.enabled(); } catch { return true; } }
    return true;
  }
  function paintVizToggle(): void {
    const btn = q<HTMLButtonElement>('[data-viz-toggle]');
    if (!btn) return;
    btn.hidden = typeof host.viz?.setEnabled !== 'function';
    const on = vizOn();
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Visualiser on' : 'Visualiser off');
    const span = btn.querySelector('span');
    if (span) span.textContent = on ? 'On' : 'Off';
  }
  function paintVizThemes(): void {
    const cur = host.viz?.currentTheme?.() ?? '';
    const label = q<HTMLElement>('[data-viz-theme-label]');
    if (label) label.hidden = !vizThemes.length;
    if (!vizThemes.length) { vizThemesEl.innerHTML = ''; return; }
    vizThemesEl.innerHTML = vizThemes.map((t) =>
      `<button type="button" class="audio-dock-pill${t.id === cur ? ' is-on' : ''}" data-viz-theme="${esc(t.id)}" aria-pressed="${t.id === cur}">${esc(t.name)}</button>`,
    ).join('');
  }
  function paintVizTransitions(): void {
    const cur = host.viz?.currentTransition?.() ?? '';
    const label = q<HTMLElement>('[data-viz-transition-label]');
    if (label) label.hidden = !vizTransitions.length;
    if (!vizTransitions.length) { vizTransitionsEl.innerHTML = ''; return; }
    vizTransitionsEl.innerHTML = vizTransitions.map((t) =>
      `<button type="button" class="audio-dock-pill${t.id === cur ? ' is-on' : ''}" data-viz-transition="${esc(t.id)}" aria-pressed="${t.id === cur}">${esc(t.name)}</button>`,
    ).join('');
  }
  function paintVizInfluences(): void {
    const cur = host.viz?.currentInfluence?.() ?? '';
    const label = q<HTMLElement>('[data-viz-influence-label]');
    if (label) label.hidden = !vizInfluences.length;
    if (!vizInfluences.length) { vizInfluencesEl.innerHTML = ''; return; }
    vizInfluencesEl.innerHTML = vizInfluences.map((t) =>
      `<button type="button" class="audio-dock-pill${t.id === cur ? ' is-on' : ''}" data-viz-influence="${esc(t.id)}" aria-pressed="${t.id === cur}">${esc(t.name)}</button>`,
    ).join('');
  }
  function paintVizPresets(query = ''): void {
    const cur = host.viz?.currentPreset?.() ?? '';
    const label = q<HTMLElement>('[data-viz-preset-label]');
    if (label) label.hidden = !vizPresets.length;
    const qq = query.trim().toLowerCase();
    const rows = vizPresets.filter((p) => !qq
      || p.name.toLowerCase().includes(qq) || (p.group ?? '').toLowerCase().includes(qq));
    if (!rows.length) { vizPresetsEl.innerHTML = '<li class="audio-dock-group">No presets match</li>'; return; }
    vizPresetsEl.innerHTML = rows.map((p) =>
      `<li><button type="button" class="audio-dock-src" data-viz-preset="${esc(p.id)}" aria-current="${p.id === cur}">`
      + `<span class="audio-dock-src-name">${esc(p.name)}</span>`
      + (p.group ? `<span class="audio-dock-src-mood">${esc(p.group)}</span>` : '')
      + `</button></li>`,
    ).join('');
  }
  function markVizCurrent(): void {
    const curP = host.viz?.currentPreset?.() ?? '';
    for (const b of vizPresetsEl.querySelectorAll<HTMLElement>('[data-viz-preset]')) {
      b.setAttribute('aria-current', String(b.dataset.vizPreset === curP));
    }
    const mark = (el: HTMLElement, attr: 'vizTheme' | 'vizTransition' | 'vizInfluence', cur: string): void => {
      for (const b of el.querySelectorAll<HTMLElement>(`[data-${attr === 'vizTheme' ? 'viz-theme' : attr === 'vizTransition' ? 'viz-transition' : 'viz-influence'}]`)) {
        const on = b.dataset[attr] === cur;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      }
    };
    mark(vizThemesEl, 'vizTheme', host.viz?.currentTheme?.() ?? '');
    mark(vizTransitionsEl, 'vizTransition', host.viz?.currentTransition?.() ?? '');
    mark(vizInfluencesEl, 'vizInfluence', host.viz?.currentInfluence?.() ?? '');
  }
  async function rebuildVisualiser(): Promise<void> {
    if (!hasRichViz() || !host.viz) return;
    paintVizToggle();
    if (typeof host.viz.themes === 'function') {
      try { const t = await Promise.resolve(host.viz.themes()); if (!destroyed) vizThemes = t; } catch { /* keep */ }
      paintVizThemes();
    }
    if (typeof host.viz.transitions === 'function') {
      try { const t = await Promise.resolve(host.viz.transitions()); if (!destroyed) vizTransitions = t; } catch { /* keep */ }
      paintVizTransitions();
    }
    if (typeof host.viz.influences === 'function') {
      try { const t = await Promise.resolve(host.viz.influences()); if (!destroyed) vizInfluences = t; } catch { /* keep */ }
      paintVizInfluences();
    }
    if (typeof host.viz.presets === 'function') {
      try { const p = await Promise.resolve(host.viz.presets()); if (!destroyed) vizPresets = p; } catch { /* keep */ }
      paintVizPresets(vizSearchEl.value);
    }
  }
  function openVizMenu(clientX: number, clientY: number): void {
    if (!hasRichViz()) return;
    // Always refresh so the brand schemes + presets + timing are current (and recover from
    // a slow first load) every time the menu opens.
    void rebuildVisualiser();
    paintVizToggle();
    markVizCurrent();
    vizMenu.hidden = false;
    // Position within the dock (root is overflow:hidden, so the menu scrolls internally).
    const r = root.getBoundingClientRect();
    const mw = vizMenu.offsetWidth || 240;
    const mh = vizMenu.offsetHeight || 240;
    const x = Math.max(6, Math.min(clientX - r.left, r.width - mw - 6));
    const y = Math.max(6, Math.min(clientY - r.top, r.height - mh - 6));
    vizMenu.style.left = `${x}px`;
    vizMenu.style.top = `${y}px`;
    // Auto-focus the preset search only on fine pointers. On touch the menu opens via the
    // two-finger tap / ▾ chevron, and focusing a text input there summons the on-screen
    // keyboard, which reflows and shakes the dock. The box is still there to tap when the
    // user actually wants to search. (Same rule as pro/index.ts's preset search.)
    if (!isCoarsePointer()) vizSearchEl.focus();
  }
  function closeVizMenu(): void { vizMenu.hidden = true; }

  // ── narration section (FLAT narration host) ────────────────────────────────────
  function rebuildNarration(): void {
    if (!hasNarration() || !host.narration) return;
    const speeds = host.narration.speeds();
    const cur = host.narration.getSpeed();
    speedSel.innerHTML = speeds
      .map((r) => `<option value="${r}"${r === cur ? ' selected' : ''}>${r}×</option>`)
      .join('');
    const disc = q<HTMLElement>('[data-disclosure]');
    if (disc) disc.textContent = host.narration.disclosure?.() ?? '';
  }

  // ── narration BLOCK (coexisting page voice) ────────────────────────────────────
  function rebuildNarrBlock(): void {
    const nb = host.narrationBlock;
    if (!nb) return;
    const speeds = nb.narration.speeds();
    const cur = nb.narration.getSpeed();
    narrSpeedSel.innerHTML = speeds
      .map((r) => `<option value="${r}"${r === cur ? ' selected' : ''}>${r}×</option>`)
      .join('');
  }
  // Collapse the narration block from its own header, like Tracks/Atmosphere fold to their
  // heads. A collapsed block shrinks to its title row, so the viz/free space and the bottom-
  // anchored music controls reflow around it.
  function applyNarrBlockOpen(): void {
    narrBlock.setAttribute('data-narrblock-open', String(narrBlockOpen));
    const btn = q<HTMLButtonElement>('[data-narr-collapse]');
    if (btn) {
      btn.setAttribute('aria-expanded', String(narrBlockOpen));
      btn.setAttribute('aria-label', narrBlockOpen ? 'Collapse narration' : 'Expand narration');
    }
    pickBrandMark();
  }
  function updateNarrScrub(): void {
    const nb = host.narrationBlock;
    if (!nb) return;
    const dur = nb.duration ? nb.duration() : 0;
    const finite = Number.isFinite(dur) && dur > 0;
    const seekable = nb.seekable ? nb.seekable() : typeof nb.seek === 'function';
    narrBlock.setAttribute('data-narr-seekable', String(seekable && finite));
    if (!finite) return;
    const t = nb.currentTime ? nb.currentTime() : 0;
    if (!narrSeeking) { narrScrub.value = String(Math.round((t / dur) * 1000)); setFill(narrScrub); }
    setText('[data-narr-dur]', fmtTime(dur));
    if (!narrSeeking) setText('[data-narr-cur]', fmtTime(t));
  }
  function paintNarrBlock(): void {
    const nb = host.narrationBlock;
    narrBlock.hidden = !nb;
    if (!nb) return;
    const np = nb.nowPlaying();
    setText('[data-narr-title]', np.title);
    setText('[data-narr-sub]', np.subtitle ?? '');
    const playing = nb.isPlaying();
    const play = q<HTMLButtonElement>('[data-narr-play]');
    if (play) {
      play.innerHTML = playing ? ICON.pause : ICON.play;
      play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      play.setAttribute('aria-pressed', String(playing));
    }
    updateNarrScrub();
    const nar = nb.narration;
    setText('[data-narr-caption]', nar.caption?.() ?? '');
    const follow = q<HTMLButtonElement>('[data-narr-follow]');
    if (follow) follow.setAttribute('aria-pressed', String(nar.getFollow()));
    if (narrSpeedSel.value !== String(nar.getSpeed())) narrSpeedSel.value = String(nar.getSpeed());
    setText('[data-narr-disclosure]', nar.disclosure?.() ?? '');
  }
  // (Re)subscribe to the narration block's own change stream when it appears/changes.
  function syncListSub(): void {
    const s = host.sources ?? null;
    if (s === listRef) return;
    listUnsub?.();
    listUnsub = null;
    listRef = s;
    if (s?.onListChange) listUnsub = s.onListChange(rebuildSources);
  }

  function syncNarrationSub(): void {
    const nb = host.narrationBlock ?? null;
    if (nb === narrRef) return;
    narrUnsub?.();
    narrUnsub = null;
    narrRef = nb;
    if (nb) { narrUnsub = nb.onChange(refresh); rebuildNarrBlock(); }
  }

  // ── the viz backdrop ─────────────────────────────────────────────────────────────
  function reduceMotion(): boolean {
    if (win && prefersReducedMotion(win)) return true;
    return doc.documentElement.getAttribute('data-a11y-motion') === 'reduce';
  }
  function canRunViz(): boolean {
    return hasVizCap() && !!host.viz && host.viz.supported() && !reduceMotion() && vizOn()
      && (usesHostRenderer() || !!raf);
  }
  function applyVizMode(): void {
    root.setAttribute('data-viz', canRunViz() ? 'live' : 'static');
  }
  function drawViz(): void {
    const cx = vizCanvas.getContext('2d');
    if (!cx) return;
    const dpr = Math.min((win?.devicePixelRatio ?? 1), 2);
    const cw = vizCanvas.clientWidth || 320;
    const ch = vizCanvas.clientHeight || 96;
    const w = Math.max(1, Math.round(cw * dpr));
    const hgt = Math.max(1, Math.round(ch * dpr));
    if (vizCanvas.width !== w) vizCanvas.width = w;
    if (vizCanvas.height !== hgt) vizCanvas.height = hgt;
    cx.clearRect(0, 0, w, hgt);
    const color = (win ? win.getComputedStyle(vizCanvas).color : '') || 'hsl(145 63% 49%)';
    cx.fillStyle = color;
    const analyser = host.viz?.getAnalyser?.() ?? null;
    if (analyser) {
      const n = analyser.frequencyBinCount;
      if (!freqData || freqData.length !== n) freqData = new Uint8Array(n);
      analyser.getByteFrequencyData(freqData);
      const BARS = 28;
      const usable = Math.max(1, n >> 1);
      const gap = Math.max(1, Math.round(dpr));
      const bw = (w - gap * (BARS - 1)) / BARS;
      for (let i = 0; i < BARS; i++) {
        const b0 = Math.floor((i / BARS) * usable);
        const b1 = Math.max(b0 + 1, Math.floor(((i + 1) / BARS) * usable));
        let sum = 0;
        for (let b = b0; b < b1; b++) sum += freqData[b] ?? 0;
        const level = sum / (b1 - b0) / 255;
        const bh = Math.max(dpr, level * hgt);
        cx.globalAlpha = 0.22 + 0.6 * level;
        cx.fillRect(i * (bw + gap), hgt - bh, bw, bh);
      }
    } else {
      const bh = Math.max(2, vizAmp * hgt);
      cx.globalAlpha = 0.16 + 0.5 * vizAmp;
      cx.fillRect(0, hgt - bh, w, bh);
    }
    cx.globalAlpha = 1;
  }
  // A canvas whose WebGL context the browser took back (it drops the oldest when a page
  // has too many) can't be given a new one: the element keeps returning the lost
  // context. So swap in a fresh canvas and let the renderer mount on that. A few swaps a
  // minute at most, so a GPU that keeps failing can't make the dock thrash.
  const canvasSwaps: number[] = [];
  function onVizContextLost(e: Event): void {
    e.preventDefault();
    if (destroyed) return;
    const now = Date.now();
    while (canvasSwaps.length && now - canvasSwaps[0]! > 60_000) canvasSwaps.shift();
    if (canvasSwaps.length >= 4) return;
    canvasSwaps.push(now);
    const lost = vizCanvas;
    const fresh = lost.cloneNode(false) as HTMLCanvasElement;
    lost.removeEventListener('webglcontextlost', onVizContextLost);
    if (hostVizActive) { try { host.viz?.unmount?.(); } catch { /* already gone */ } hostVizActive = false; }
    vizRo?.unobserve(lost);
    lost.replaceWith(fresh);
    vizCanvas = fresh;
    fresh.addEventListener('webglcontextlost', onVizContextLost);
    vizRo?.observe(fresh);
    setTimeout(syncViz, 250);
  }
  vizCanvas.addEventListener('webglcontextlost', onVizContextLost);

  function syncViz(): void {
    if (destroyed) return;
    applyVizMode();
    if (!canRunViz() || !host.viz) {
      if (vizRaf && caf) { caf(vizRaf); vizRaf = 0; }
      if (framesUnsub) { framesUnsub(); framesUnsub = null; }
      if (hostVizActive) { try { host.viz?.unmount?.(); } catch { /* gone */ } hostVizActive = false; }
      return;
    }
    if (usesHostRenderer()) {
      if (vizRaf && caf) { caf(vizRaf); vizRaf = 0; }
      if (framesUnsub) { framesUnsub(); framesUnsub = null; }
      hostVizActive = true;
      void Promise.resolve(host.viz.mount!(vizCanvas)).catch(() => { /* stays static */ });
      return;
    }
    if (!host.viz.getAnalyser && host.viz.subscribeFrames && !framesUnsub) {
      framesUnsub = host.viz.subscribeFrames((a) => { vizAmp = Math.max(0, Math.min(1, a)); });
    }
    if (vizRaf || !raf) return;
    const loop = (): void => {
      if (destroyed || !canRunViz()) {
        if (vizRaf && caf) caf(vizRaf);
        vizRaf = 0;
        if (framesUnsub) { framesUnsub(); framesUnsub = null; }
        applyVizMode();
        return;
      }
      drawViz();
      vizRaf = raf(loop);
    };
    vizRaf = raf(loop);
  }
  function teardownViz(): void {
    if (vizRaf && caf) caf(vizRaf);
    vizRaf = 0;
    if (framesUnsub) { framesUnsub(); framesUnsub = null; }
    if (hostVizActive) { try { host.viz?.unmount?.(); } catch { /* ignore */ } hostVizActive = false; }
  }

  // ── the scrub: a slider over the host's position, snapping to its seek grid ─────────
  // A slider of the dock's own rather than a native range: a tap on a native range's track
  // does nothing on iOS, and a generated tune seeks by bar, so a drag, a tap and the keys
  // all land on the host's grid. The fill, the thumb and the mini line follow the position;
  // the labels say where it is; the ARIA value says it to a screen reader.
  function hostDuration(): number {
    const d = host.duration ? host.duration() : 0;
    return Number.isFinite(d) && d > 0 ? d : 0;
  }
  function seekGrid(): DockSeekGrid | null {
    try { const g = host.seekGrid?.(); return g?.points.length ? g : null; } catch { return null; }
  }
  /** `seconds` on the host's grid (its nearest point), or within the track on a continuous one. */
  function snap(seconds: number, grid: DockSeekGrid | null, dur: number): number {
    return snapToGrid(seconds, grid, dur);
  }
  function describe(seconds: number): DockPositionText {
    try { return host.describePosition?.(seconds) ?? {}; } catch { return {}; }
  }
  /** Write `text` only when it changed: this runs every frame while the music plays. */
  function putText(sel: string, text: string): void {
    const el = q<HTMLElement>(sel);
    if (el && el.textContent !== text) el.textContent = text;
  }
  function putAttr(el: Element, name: string, value: string): void {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }
  /** Show the scrub at `seconds` of `dur`; `aria` also updates what a screen reader hears. */
  function paintScrub(seconds: number, dur: number, aria: boolean): void {
    const frac = dur > 0 ? Math.min(1, Math.max(0, seconds / dur)) : 0;
    const pct = `${(frac * 100).toFixed(2)}%`;
    scrubFill.style.width = pct;
    scrubThumb.style.left = pct;
    miniProgress.style.setProperty('--dock-progress', frac.toFixed(4));
    const words = describe(seconds);
    putText('[data-time-pos]', words.label ?? '');
    if (host.showScrubTime !== false) {
      putText('[data-time-dur]', fmtTime(dur));
      putText('[data-time-cur]', fmtTime(seconds));
    }
    if (!aria) return;
    putAttr(scrub, 'aria-valuemax', String(Math.round(dur)));
    putAttr(scrub, 'aria-valuenow', String(Math.min(Math.round(dur), Math.round(seconds))));
    putAttr(scrub, 'aria-valuetext', words.spoken ?? `${fmtTime(seconds)} of ${fmtTime(dur)}`);
  }
  /** The part ticks on the scrub, redrawn only when the host hands over other marks. */
  let marksDrawn: { marks: readonly number[] | undefined; dur: number } = { marks: undefined, dur: 0 };
  function paintMarks(grid: DockSeekGrid | null, dur: number): void {
    const marks = grid?.marks;
    if (marksDrawn.marks === marks && marksDrawn.dur === dur) return;
    marksDrawn = { marks, dur };
    scrubMarks.replaceChildren(...(marks ?? []).filter((m) => m > 0 && m < dur).map((m) => {
      const tick = doc.createElement('span');
      tick.className = 'audio-dock-seek-mark';
      tick.style.left = `${((m / dur) * 100).toFixed(3)}%`;
      return tick;
    }));
  }

  // ── progress tick (advance both scrubs while EITHER player is sounding) ─────────
  function updateScrub(): void {
    const seekable = host.seekable ? host.seekable() : typeof host.seek === 'function';
    const dur = hostDuration();
    putAttr(root, 'data-seekable', String(seekable && dur > 0));
    if (!dur) return;
    paintMarks(seekGrid(), dur);
    // A block-based narration keeps the position BAR but hides the M:SS labels: it has
    // no clock, so a time readout would be dishonest.
    const timeEl = q<HTMLElement>('.audio-dock-musicblock .audio-dock-time');
    if (timeEl) timeEl.hidden = host.showScrubTime === false;
    if (dragging) return;   // a drag shows where it will land until it lets go
    const cur = host.currentTime ? host.currentTime() : 0;
    // While the scrub has focus its value holds still between key presses: a focused
    // slider announces every change, and the playing music would change it all the time.
    paintScrub(cur, dur, doc.activeElement !== scrub);
  }
  function anyPlaying(): boolean {
    return host.isPlaying() || (host.narrationBlock?.isPlaying() ?? false);
  }
  function startTick(): void {
    if (tickRaf || !raf) return;
    const loop = (): void => {
      if (destroyed) { tickRaf = 0; return; }
      updateScrub();
      if (host.narrationBlock) updateNarrScrub();
      tickRaf = anyPlaying() ? raf(loop) : 0;
    };
    tickRaf = raf(loop);
  }

  // ── the main repaint ─────────────────────────────────────────────────────────────
  function refresh(): void {
    if (destroyed) return;
    syncNarrationSub();
    syncListSub();
    applyCaps();   // block visibility can change as sources register/unregister
    // main (music/flat) transport + mini
    const playing = host.isPlaying();
    const mainPlay = q<HTMLButtonElement>('[data-play]');
    if (mainPlay) {
      mainPlay.innerHTML = playing ? ICON.pause : ICON.play;
      mainPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      mainPlay.setAttribute('aria-pressed', String(playing));
    }
    const prim = primaryPlayer();
    const primPlaying = prim.isPlaying();
    const miniPlay = q<HTMLButtonElement>('[data-play-mini]');
    if (miniPlay) {
      miniPlay.innerHTML = primPlaying ? ICON.pause : ICON.play;
      miniPlay.setAttribute('aria-label', primPlaying ? 'Pause' : 'Play');
      miniPlay.setAttribute('aria-pressed', String(primPlaying));
    }
    const np = host.nowPlaying();
    setText('[data-title]', np.title);
    setText('[data-sub]', np.subtitle ?? '');
    const primNp = prim.nowPlaying();
    setText('[data-mini-title]', primNp.title);
    setText('[data-mini-sub]', primNp.subtitle ?? '');

    const prev = q<HTMLButtonElement>('[data-prev]');
    const next = q<HTMLButtonElement>('[data-next]');
    if (prev) {
      prev.hidden = typeof host.prev !== 'function';
      prev.disabled = host.canPrev ? !host.canPrev() : false;
    }
    if (next) {
      next.hidden = typeof host.next !== 'function';
      next.disabled = host.canNext ? !host.canNext() : false;
    }
    paintRepeat();
    paintVolume();
    paintVolumes();
    renderControls();
    updateScrub();

    if (hasNarration() && host.narration) {
      setText('[data-caption]', host.narration.caption?.() ?? '');
      const follow = q<HTMLButtonElement>('[data-follow]');
      if (follow) follow.setAttribute('aria-pressed', String(host.narration.getFollow()));
      if (speedSel.value !== String(host.narration.getSpeed())) speedSel.value = String(host.narration.getSpeed());
    }
    if (hasPicker()) {
      if (!sourcesBuilt) rebuildSources();
      else paintCurrentSource();
    }
    if (hasAtmosphere() && host.atmosphere) {
      const active = doc.activeElement;
      for (const row of atmoRows.querySelectorAll<HTMLElement>('[data-atmo-row]')) {
        const id = row.dataset.atmoRow ?? '';
        const v = host.atmosphere.getLevel(id);
        row.classList.toggle('is-on', v > 0);
        const range = row.querySelector<HTMLInputElement>('[data-atmo-range]');
        if (range && range !== active) { range.value = String(v); setFill(range); }
      }
    }
    if (hasRichViz() && !vizMenu.hidden) { paintVizToggle(); markVizCurrent(); }
    paintNarrBlock();
    if (anyPlaying()) startTick();
    syncViz();
  }

  // ── drag + resize (pointer events) ──────────────────────────────────────────────
  let suppressClickUntil = 0;
  root.addEventListener('click', (e) => {
    if (Date.now() < suppressClickUntil) { e.stopPropagation(); e.preventDefault(); suppressClickUntil = 0; }
  }, true);

  function makeDraggable(handle: HTMLElement, exclude: string): void {
    let start: { px: number; py: number; x: number; y: number; w: number; h: number } | null = null;
    let moved = false;
    let lastX = 0, lastY = 0;   // last pointer pos, for the per-move drag-effect deltas
    handle.addEventListener('pointerdown', (e: PointerEvent) => {
      if (root.hasAttribute('data-fullscreen')) return;
      const t = e.target as HTMLElement;
      if (t.closest?.(exclude)) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const r = root.getBoundingClientRect();
      start = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, w: r.width, h: r.height };
      moved = false;
    });
    handle.addEventListener('pointermove', (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.px;
      const dy = e.clientY - start.py;
      if (!moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
        moved = true;
        root.classList.add('is-dragging');
        try { handle.setPointerCapture(e.pointerId); } catch { /* jsdom */ }
        opts.dragEffects?.grab(e.clientX, e.clientY);
      } else {
        opts.dragEffects?.drag(e.clientX - lastX, e.clientY - lastY);
      }
      lastX = e.clientX;
      lastY = e.clientY;
      const c = clampXY(start.x + dx, start.y + dy, start.w, start.h);
      pos = { x: c.x, y: c.y };
      root.style.left = `${c.x}px`;
      root.style.top = `${c.y}px`;
      root.style.right = 'auto';
      root.style.bottom = 'auto';
    });
    const end = (e: PointerEvent): void => {
      if (!start) return;
      const wasMoved = moved;
      start = null;
      moved = false;
      root.classList.remove('is-dragging');
      try { if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      if (wasMoved) { suppressClickUntil = Date.now() + 400; savePlacement(); opts.dragEffects?.release(); }
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  function wireResizeHandle(handle: HTMLElement, dir: string): void {
    let start: { px: number; py: number; x: number; y: number; w: number; h: number } | null = null;
    handle.addEventListener('pointerdown', (e: PointerEvent) => {
      if (!resizable()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const r = root.getBoundingClientRect();
      start = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, w: r.width, h: r.height };
      root.classList.add('is-resizing');
      try { handle.setPointerCapture(e.pointerId); } catch { /* jsdom */ }
    });
    handle.addEventListener('pointermove', (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.px;
      const dy = e.clientY - start.py;
      let x = start.x;
      let y = start.y;
      let w = start.w;
      let h = start.h;
      if (dir.includes('e')) w = start.w + dx;
      if (dir.includes('s')) h = start.h + dy;
      if (dir.includes('w')) { w = start.w - dx; x = start.x + dx; }
      if (dir.includes('n')) { h = start.h - dy; y = start.y + dy; }
      const { w: VW, h: VH } = vp();
      if (w < MIN_W) { if (dir.includes('w')) x = start.x + (start.w - MIN_W); w = MIN_W; }
      if (h < MIN_H) { if (dir.includes('n')) y = start.y + (start.h - MIN_H); h = MIN_H; }
      w = Math.min(w, VW);
      h = Math.min(h, VH);
      x = Math.max(0, Math.min(x, Math.max(0, VW - w)));
      y = Math.max(0, Math.min(y, Math.max(0, VH - h)));
      setCurrentSize(w, h);
      pos = { x, y };
      root.style.width = `${w}px`;
      root.style.height = `${h}px`;
      root.style.left = `${x}px`;
      root.style.top = `${y}px`;
      root.style.right = 'auto';
      root.style.bottom = 'auto';
      root.setAttribute('data-windowed', '');
    });
    const end = (e: PointerEvent): void => {
      if (!start) return;
      start = null;
      root.classList.remove('is-resizing');
      try { if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      savePlacement();
      if (hostVizActive) host.viz?.resize?.();
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  // ── wiring ────────────────────────────────────────────────────────────────────────
  q<HTMLButtonElement>('[data-play]')?.addEventListener('click', () => { void host.togglePlay(); refresh(); });
  q<HTMLButtonElement>('[data-play-mini]')?.addEventListener('click', (e) => { e.stopPropagation(); void primaryPlayer().togglePlay(); refresh(); });
  q<HTMLButtonElement>('[data-prev]')?.addEventListener('click', () => { void host.prev?.(); refresh(); });
  q<HTMLButtonElement>('[data-next]')?.addEventListener('click', () => { void host.next?.(); refresh(); });
  q<HTMLButtonElement>('[data-collapse-btn]')?.addEventListener('click', () => {
    // The ▾ always steps the window down to the mini pill, on touch as on desktop. Touch
    // reaches the visualiser settings (theme / preset / timing) through the two-finger tap
    // on the viz surface instead - and fine pointers via right-click - so the header chevron
    // is free to mean "put the window away" everywhere, and the mini pill is now shown on
    // phones too (audio-dock-singleton). plans/147.
    stepDownCollapse();
  });
  q<HTMLButtonElement>('[data-mini-expand]')?.addEventListener('click', () => setCollapse('full'));
  q<HTMLButtonElement>('[data-viz-expand]')?.addEventListener('click', () => {
    // The music player's ↗ is the brand player (plans/147): the immersive full-page
    // viz + brand silhouette, controls hidden - on desktop AND mobile (Andy). enterImmersive
    // adds native fullscreen where it exists so it fills the whole display for casting.
    // Narration (no rich viz) keeps plain native fullscreen.
    if (hasRichViz()) {
      if (root.hasAttribute('data-immersive')) exitImmersive(); else enterImmersive();
      return;
    }
    if (root.hasAttribute('data-fullscreen')) exitFullscreen();
    else goFullscreen();
  });
  q<HTMLButtonElement>('[data-brandmark]')?.addEventListener('click', () => {
    // Tap the silhouette to fade it away (and back) - the effects show unobstructed.
    setBrandMarkShown(!brandMarkShown());
  });
  // The Logo toggle in the viz menu (plans/147, Andy) - a discoverable show/hide beside
  // the viz On toggle, in sync with the on-viz tap.
  q<HTMLButtonElement>('[data-brandmark-toggle]')?.addEventListener('click', () => {
    setBrandMarkShown(!brandMarkShown());
  });
  q<HTMLButtonElement>('[data-close-btn]')?.addEventListener('click', () => opts.onClose?.());
  q<HTMLButtonElement>('[data-repeat]')?.addEventListener('click', () => {
    if (host.repeat) host.repeat.set(!host.repeat.get());
    refresh();
  });
  volBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (volPop?.hidden) openVolPop(); else closeVolPop();
  });
  volRange?.addEventListener('input', () => {
    host.volume?.set(Number(volRange.value));
    paintVolume();
  });
  volRange?.addEventListener('change', () => host.volume?.commit?.(Number(volRange.value)));
  srcSearch.addEventListener('input', () => applySearch());
  for (const box of [controlsEl, popControlsEl]) {
  box.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest?.<HTMLElement>('button[data-ctl]');
      if (!el) return;
      const c = controlFor(el);
      if (!c) return;
      if (c.kind === 'choice') void Promise.resolve(c.set(el.dataset.ctlOpt ?? '')).then(refresh);
      else if (c.kind === 'toggle') void Promise.resolve(c.set(!c.get())).then(refresh);
      else if (c.kind === 'action') {
        void Promise.resolve(c.run()).then((said) => {
          if (!said || !el.isConnected) return;
          // An icon button keeps its icon; what it said shows beside the row instead.
          const line = c.icon ? controlsEl.querySelector<HTMLElement>('[data-said]') : null;
          const target = line ?? el;
          target.textContent = said;
          setTimeout(() => { if (target.isConnected) target.textContent = line ? '' : c.label; }, 1600);
        });
      }
      refresh();
    });
    box.addEventListener('input', (e) => {
      const range = (e.target as HTMLElement).closest?.<HTMLInputElement>('input[data-ctl]');
      if (!range) return;
      const c = controlFor(range);
      if (c?.kind === 'range') { c.set(Number(range.value)); setFill(range); }
    });
    box.addEventListener('change', (e) => {
      const range = (e.target as HTMLElement).closest?.<HTMLInputElement>('input[data-ctl]');
      if (!range) return;
      const c = controlFor(range);
      if (c?.kind === 'range') c.commit?.(Number(range.value));
    });
  }
  volumesEl.addEventListener('input', (e) => {
    const range = (e.target as HTMLElement).closest?.<HTMLInputElement>('[data-vol-id]');
    if (!range) return;
    host.volumes?.find((v) => v.id === range.dataset.volId)?.set(Number(range.value));
  });
  volumesEl.addEventListener('change', (e) => {
    const range = (e.target as HTMLElement).closest?.<HTMLInputElement>('[data-vol-id]');
    if (!range) return;
    host.volumes?.find((v) => v.id === range.dataset.volId)?.commit?.(Number(range.value));
  });

  // main (music) scrub: a press or a drag snaps to the grid and seeks when it lets go;
  // the keys seek at once.
  function seekTo(seconds: number): void {
    const dur = hostDuration();
    if (!dur || typeof host.seek !== 'function') return;
    const at = snap(seconds, seekGrid(), dur);
    host.seek(at);
    paintScrub(at, dur, true);
  }
  function scrubSecondsAt(clientX: number, dur: number): number {
    const r = scrub.getBoundingClientRect();
    return r.width > 0 ? Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * dur : 0;
  }
  let dragAt = 0;
  function dragTo(clientX: number): void {
    const dur = hostDuration();
    if (!dur) return;
    dragAt = snap(scrubSecondsAt(clientX, dur), seekGrid(), dur);
    paintScrub(dragAt, dur, true);
  }
  scrub.addEventListener('pointerdown', (e) => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || !hostDuration()) return;
    try { scrub.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
    dragging = true;
    scrub.classList.add('is-dragging');
    dragTo(e.clientX);
  });
  scrub.addEventListener('pointermove', (e) => { if (dragging) dragTo(e.clientX); });
  const endDrag = (commit: boolean) => (): void => {
    if (!dragging) return;
    dragging = false;
    scrub.classList.remove('is-dragging');
    if (commit) seekTo(dragAt);
    else updateScrub();
  };
  scrub.addEventListener('pointerup', endDrag(true));
  scrub.addEventListener('pointercancel', endDrag(false));
  scrub.addEventListener('lostpointercapture', endDrag(false));
  scrub.addEventListener('keydown', (e) => {
    const dur = hostDuration();
    if (!dur) return;
    const grid = seekGrid();
    const cur = dragging ? dragAt : (host.currentTime ? host.currentTime() : 0);
    const to = seekKeyTarget(e.key, cur, grid, dur);
    if (to === null) return;
    e.preventDefault();
    e.stopPropagation();
    seekTo(to);
  });

  // narration block: collapse from its header, play / scrub / follow / speed
  q<HTMLButtonElement>('[data-narr-collapse]')?.addEventListener('click', () => {
    narrBlockOpen = !narrBlockOpen;
    applyNarrBlockOpen();
  });
  q<HTMLButtonElement>('[data-narr-play]')?.addEventListener('click', (e) => { e.stopPropagation(); void host.narrationBlock?.togglePlay(); refresh(); });
  narrScrub.addEventListener('pointerdown', () => { narrSeeking = true; });
  narrScrub.addEventListener('change', () => {
    const nb = host.narrationBlock;
    const dur = nb?.duration ? nb.duration() : 0;
    if (nb && Number.isFinite(dur) && dur > 0 && typeof nb.seek === 'function') nb.seek((Number(narrScrub.value) / 1000) * dur);
    narrSeeking = false;
  });
  narrScrub.addEventListener('input', () => {
    const nb = host.narrationBlock;
    const dur = nb?.duration ? nb.duration() : 0;
    if (Number.isFinite(dur)) setText('[data-narr-cur]', fmtTime((Number(narrScrub.value) / 1000) * dur));
  });
  q<HTMLButtonElement>('[data-narr-follow]')?.addEventListener('click', () => {
    const nar = host.narrationBlock?.narration;
    if (nar) nar.setFollow(!nar.getFollow());
    refresh();
  });
  narrSpeedSel.addEventListener('change', () => { host.narrationBlock?.narration.setSpeed(Number(narrSpeedSel.value)); });

  for (const head of root.querySelectorAll<HTMLButtonElement>('[data-sec-head]')) {
    head.addEventListener('click', () => toggleSection(head.dataset.secHead as DockSectionId));
  }
  q<HTMLButtonElement>('[data-follow]')?.addEventListener('click', () => {
    if (host.narration) host.narration.setFollow(!host.narration.getFollow());
    refresh();
  });
  speedSel.addEventListener('change', () => { host.narration?.setSpeed(Number(speedSel.value)); });

  srcList.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest?.<HTMLElement>('[data-src-id]');
    if (!btn || btn.hasAttribute('disabled')) return;
    void host.sources?.select(btn.dataset.srcId ?? '');
    refresh();
  });
  atmoRows.addEventListener('input', (e) => {
    const range = (e.target as HTMLElement).closest?.<HTMLInputElement>('[data-atmo-range]');
    if (!range) return;
    host.atmosphere?.setLevel(range.dataset.atmoRange ?? '', Number(range.value));
    range.closest('[data-atmo-row]')?.classList.toggle('is-on', Number(range.value) > 0);
  });
  // Tap an atmosphere layer's ICON to mute (→0, remembering the level) / un-mute (→ back)
  // - plans/147, Andy. The slider stays the fine control.
  atmoRows.addEventListener('click', (e) => {
    const icon = (e.target as HTMLElement).closest?.<HTMLElement>('[data-atmo-mute]');
    if (!icon || !host.atmosphere) return;
    const row = icon.closest<HTMLElement>('[data-atmo-row]');
    const id = row?.dataset.atmoRow ?? '';
    if (!id) return;
    const cur = host.atmosphere.getLevel(id);
    const next = cur > 0 ? (atmoLastLevel.set(id, cur), 0) : (atmoLastLevel.get(id) ?? 0.5);
    host.atmosphere.setLevel(id, next);
    row?.classList.toggle('is-on', next > 0);
    const label = row?.querySelector('.audio-dock-atmo-label')?.textContent ?? '';
    icon.setAttribute('aria-label', `${next > 0 ? 'Mute' : 'Unmute'} ${label}`.trim());
    const range = row?.querySelector<HTMLInputElement>('[data-atmo-range]');
    if (range) { range.value = String(next); setFill(range); }
  });
  // Keep every slider's filled-track in step while it's dragged (plans/147).
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.type === 'range') setFill(t);
  });

  // ── visualiser right-click menu ────────────────────────────────────────────────
  // Right-click the dock's PASSIVE surface (backdrop / chrome, never a control) → the viz
  // settings menu. Scoped so it never hijacks the native menu over a button/list/slider.
  root.addEventListener('contextmenu', (e) => {
    if (!hasRichViz()) return;
    const t = e.target as HTMLElement;
    if (t.closest?.('button:not([data-brandmark]), input, select, a, [data-src-id], [data-atmo-row], [data-vizmenu]')) return;
    e.preventDefault();
    openVizMenu(e.clientX, e.clientY);
  });
  // Two-finger tap on the passive viz surface → the settings menu, on touch where there is
  // no right-click (plans/147, Andy). Mirrors the contextmenu path; the ▾ header chevron is
  // the other touch route.
  root.addEventListener('touchstart', (e) => {
    if (!hasRichViz() || e.touches.length !== 2) return;
    const t = e.target as HTMLElement;
    if (t.closest?.('button:not([data-brandmark]), input, select, a, [data-src-id], [data-atmo-row], [data-vizmenu]')) return;
    e.preventDefault();
    const x = (e.touches[0]!.clientX + e.touches[1]!.clientX) / 2;
    const y = (e.touches[0]!.clientY + e.touches[1]!.clientY) / 2;
    openVizMenu(x, y);
  }, { passive: false });
  q<HTMLButtonElement>('[data-viz-toggle]')?.addEventListener('click', () => {
    host.viz?.setEnabled?.(!vizOn());
    paintVizToggle();
    syncViz();
  });
  vizThemesEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest?.<HTMLElement>('[data-viz-theme]');
    if (!b) return;
    host.viz?.selectTheme?.(b.dataset.vizTheme ?? '');
    markVizCurrent();
  });
  vizInfluencesEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest?.<HTMLElement>('[data-viz-influence]');
    if (!b) return;
    host.viz?.selectInfluence?.(b.dataset.vizInfluence ?? '');
    markVizCurrent();
  });
  vizTransitionsEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest?.<HTMLElement>('[data-viz-transition]');
    if (!b) return;
    host.viz?.selectTransition?.(b.dataset.vizTransition ?? '');
    markVizCurrent();
  });
  vizPresetsEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest?.<HTMLElement>('[data-viz-preset]');
    if (!b) return;
    host.viz?.selectPreset?.(b.dataset.vizPreset ?? '');
    markVizCurrent();
  });
  vizSearchEl.addEventListener('input', () => paintVizPresets(vizSearchEl.value));
  // Click-away closes the menu.
  root.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement;
    if (!vizMenu.hidden && !t.closest?.('[data-vizmenu]')) closeVizMenu();
    if (volPop && !volPop.hidden && !t.closest?.('[data-volpop]') && !t.closest?.('[data-vol-btn]')) closeVolPop();
  }, true);

  // Escape: close an open popover; else step the dock down. Root-scoped (no global hijack).
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!vizMenu.hidden) { e.stopPropagation(); closeVizMenu(); return; }
    if (volPop && !volPop.hidden) { e.stopPropagation(); closeVolPop(); volBtn?.focus(); return; }
    if (collapse !== 'mini' && !root.hasAttribute('data-fullscreen')) { e.stopPropagation(); stepDownCollapse(); }
  });

  makeDraggable(q<HTMLElement>('[data-drag-head]')!, 'button, input, select, a, [data-scrub]');
  makeDraggable(q<HTMLElement>('[data-drag-mini]')!, '[data-play-mini]');
  for (const h of root.querySelectorAll<HTMLElement>('[data-rz]')) {
    wireResizeHandle(h, h.dataset.rz ?? 'se');
  }

  // Keep the viz backing store matched to the canvas's displayed size × dpr (crisp when
  // enlarged), on any size change. Debounced to one animation frame.
  let vizRoAf = 0;
  let vizRo: ResizeObserver | null = null;
  if (typeof ResizeObserver === 'function' && raf) {
    vizRo = new ResizeObserver(() => {
      if (vizRoAf) return;
      vizRoAf = raf(() => { vizRoAf = 0; if (hostVizActive) host.viz?.resize?.(); pickBrandMark(); });
    });
    vizRo.observe(vizCanvas);
    // Also watch the vizspace: expanding a section shrinks it without resizing the canvas,
    // and that's exactly when the brand mark must re-measure its room (plans/147).
    const vizspaceEl = q<HTMLElement>('[data-vizspace]');
    if (vizspaceEl) vizRo.observe(vizspaceEl);
  }

  const faceEl = q<HTMLElement>('.audio-dock-face');
  faceEl?.addEventListener('scroll', pickBrandMark, { passive: true });
  doc.addEventListener('fullscreenchange', onFullscreenChange);
  const onWinResize = (): void => { applyWindowSize(); applyPosition(); pickBrandMark(); };
  win?.addEventListener('resize', onWinResize);

  // ── controller methods ──────────────────────────────────────────────────────────
  function setCapabilities(next: DockCapabilities): void {
    caps = { ...next };
    applyCaps();
    sourcesBuilt = false;
    syncListSub();
    rebuildNarration();
    rebuildSources();
    rebuildAtmosphere();
    // The volumes come from the host like everything above. A host that gains them
    // after the dock is built (the web shell builds one dock before any music source
    // registers) would otherwise keep the empty block it was born with.
    rebuildVolumes();
    controlsSig = '';
    renderControls();
    void rebuildVisualiser();
    updateExpandVisibility();
    syncViz();
    refresh();
  }
  function setCollapse(size: DockCollapse): void {
    const changed = collapse !== size;
    collapse = size;
    applyCollapse();
    if (changed) opts.onCollapse?.(size);
  }
  function getCollapse(): DockCollapse { return collapse; }
  function toggleSection(id: DockSectionId, open?: boolean): void {
    openState[id] = open ?? !openState[id];
    applySections();
  }
  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    unsub();
    listUnsub?.();
    narrUnsub?.();
    teardownViz();
    vizRo?.disconnect();
    if (vizRoAf && caf) caf(vizRoAf);
    faceEl?.removeEventListener('scroll', pickBrandMark);
    doc.removeEventListener('fullscreenchange', onFullscreenChange);
    win?.removeEventListener('resize', onWinResize);
    if (tickRaf && caf) caf(tickRaf);
    tickRaf = 0;
    root.remove();
  }

  // ── boot ────────────────────────────────────────────────────────────────────────
  const closeBtn = q<HTMLButtonElement>('[data-close-btn]');
  if (closeBtn) closeBtn.hidden = typeof opts.onClose !== 'function';
  applyCaps();
  applyCollapse();
  applySections();
  applyNarrBlockOpen();
  rebuildNarration();
  rebuildSources();
  rebuildAtmosphere();
  rebuildVolumes();
  void rebuildVisualiser();
  const unsub = host.onChange(refresh);
  syncListSub();
  syncNarrationSub();
  refresh();
  syncViz();

  if (opts.mount) opts.mount.appendChild(root);

  return { el: root, setCapabilities, setCollapse, getCollapse, toggleSection, refresh, destroy };
}
