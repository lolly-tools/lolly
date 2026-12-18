// SPDX-License-Identifier: MPL-2.0
/**
 * Slide Editor View Mode controller for `#/tool/design`.
 *
 * Manages the three stage presentations alongside the infinite 2D pasteboard:
 *   - `'canvas'`: infinite 2D pasteboard (default for general graphic design)
 *   - `'slide'`: single-slide stage fitted cleanly above Speaker Notes, with 1D wheel-detent
 *                and PageDown/PageUp/ArrowDown/ArrowUp stepping while preserving pinch zoom
 *   - `'scroll'`: 1D vertically stacked scrolling slide viewports with zero coordinate drift
 *                 on selection, dragging, resizing or inline text editing, updating the active
 *                 slide automatically as slides cross the viewport centre
 */
import { announce } from '../a11y.ts';
import { onStageViewHold, stageViewHeld } from '../lib/stage-lod.ts';
import { isTypingTarget } from '../lib/typing-target.ts';
import { tRaw } from '../i18n.ts';
import {
  mountDesignSlideFilmstrip,
  type DesignSlideFilmstripHandle,
} from './design-navigator-filmstrip.ts';
import { mountDesignNotesBar, type DesignNotesBarHandle } from './design-notes-bar.ts';
import type { DesignCanvasPorts } from './design-ports.ts';
import {
  designFilmstripActive,
  designViewModeVisible,
  resolveDesignViewMode,
  validDesignViewMode,
  type DesignIntent,
  type DesignViewMode,
} from './design-workspace.ts';
import {
  framesInPageOrder,
  num,
  type Box,
  type BoxFieldConfig,
  type FrameFields,
} from './free-canvas-math.ts';
import { STAGE_FLOATING_SURFACES, type StageNav } from './tool-stage-nav.ts';

export const WHEEL_STEP_DETENT_PX = 48;
export const WHEEL_STEP_COOLDOWN_MS = 220;
const SCROLL_STACK_MIN_GAP = 64;

export interface VerticalStackResult {
  changed: boolean;
  boxes: Box[];
  positions: Map<string, { x: number; y: number; w: number; h: number }>;
}

export interface DesignSlideViewOpts {
  stageEl: HTMLElement;
  canvasEl: HTMLElement;
  design: Pick<DesignCanvasPorts, 'artboard' | 'model' | 'selection' | 'isTimelineOpen'>;
  stageZoom?: Pick<StageNav, 'fit' | 'isUserZoomed' | 'subscribe' | 'viewState' | 'applyView'> | null;
  getIntent: () => DesignIntent;
  savedViewMode?: unknown;
  urlViewParam?: unknown;
  /** Quiet model write (`setInputNoHistory`) so reversible scroll stacking adds no undo steps. */
  quietWrite?: (boxes: Box[]) => void;
  canEdit?: () => boolean;
  onUrlChange?: (mode: DesignViewMode | null) => void;
  onChange?: (mode: DesignViewMode) => void;
}

export interface DesignSlideViewHandle {
  getMode(): DesignViewMode;
  explicitMode(): DesignViewMode | null;
  setMode(mode: DesignViewMode, options?: { explicit?: boolean; syncUrl?: boolean }): void;
  visible(): boolean;
  stepSlide(delta: -1 | 1): boolean;
  selectSlide(frameId: string): void;
  sync(): void;
  destroy(): void;
}

interface SlideViewState {
  opts: DesignSlideViewOpts;
  explicit: DesignViewMode | null;
  activeMode: DesignViewMode;
  savedOrigins: Map<string, { x: number; y: number }>;
  stacked: boolean;
  applyingStack: boolean;
  programmaticScroll: boolean;
  wheelAccum: number;
  lastStepAt: number;
  lastStackOrderKey: string;
  destroyed: boolean;
}

/**
 * Compute clean 1D vertically stacked coordinates for `framesInPageOrder`, translating
 * each frame and its owned children together so frame-local geometry never drifts.
 */
export function computeVerticalSlideStack(
  boxes: Box[],
  ff: FrameFields,
  gapRatio = 0.08,
): VerticalStackResult {
  const frames = framesInPageOrder(boxes, ff);
  const positions = new Map<string, { x: number; y: number; w: number; h: number }>();
  if (frames.length === 0) return { changed: false, boxes, positions };

  const maxW = frames.reduce((m, b) => Math.max(m, Math.max(1, Math.round(num(b[ff.wField], 1)))), 1);
  const deltas = new Map<string, { dx: number; dy: number; x: number; y: number }>();
  let cursorY = 0;
  let anyMoved = false;

  for (const frame of frames) {
    const id = String(frame[ff.idField] ?? '');
    if (!id) continue;
    const w = Math.max(1, Math.round(num(frame[ff.wField], 1)));
    const h = Math.max(1, Math.round(num(frame[ff.hField], 1)));
    const targetX = Math.round((maxW - w) / 2);
    const targetY = cursorY;
    cursorY += h + Math.max(SCROLL_STACK_MIN_GAP, Math.round(h * gapRatio));
    positions.set(id, { x: targetX, y: targetY, w, h });
    const dx = targetX - num(frame[ff.xField], 0);
    const dy = targetY - num(frame[ff.yField], 0);
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) anyMoved = true;
    deltas.set(id, { dx, dy, x: targetX, y: targetY });
  }

  if (!anyMoved) return { changed: false, boxes, positions };
  const next = boxes.map((b) => {
    if (!b) return b;
    if (String(b[ff.kindField] ?? '') === ff.frameKind) {
      const d = deltas.get(String(b[ff.idField] ?? ''));
      return d ? { ...b, [ff.xField]: Math.round(d.x), [ff.yField]: Math.round(d.y) } : b;
    }
    const d = deltas.get(String(b[ff.frameField] ?? ''));
    if (!d || (Math.abs(d.dx) <= 0.5 && Math.abs(d.dy) <= 0.5)) return b;
    return { ...b, [ff.xField]: Math.round(num(b[ff.xField], 0) + d.dx), [ff.yField]: Math.round(num(b[ff.yField], 0) + d.dy) };
  });
  return { changed: true, boxes: next, positions };
}

function frameFieldsOf(design: DesignSlideViewOpts['design']): FrameFields {
  const cfg = design.model.cfg as BoxFieldConfig & { kindField?: string };
  const f = design.model.frame;
  return {
    idField: cfg.idField || 'id',
    kindField: cfg.kindField || 'kind',
    xField: cfg.xField || 'x',
    yField: cfg.yField || 'y',
    wField: cfg.wField || 'w',
    hField: cfg.hField || 'h',
    frameField: f?.frameField || 'frame',
    orderField: f?.orderField || 'order',
    frameKind: f?.frameKind || 'frame',
  };
}

function reservePx(stageEl: HTMLElement, prop: string): number {
  const v = Number.parseFloat(stageEl.style.getPropertyValue(prop));
  return Number.isFinite(v) && v > 0 ? v : 0;
}

function orderedFrames(st: SlideViewState): Box[] {
  if (!st.opts.design.model.frame) return [];
  return framesInPageOrder(st.opts.design.model.getBoxes(), frameFieldsOf(st.opts.design));
}

function writeQuietBoxes(st: SlideViewState, nextBoxes: Box[]): void {
  if (st.opts.canEdit?.() === false) return;
  st.applyingStack = true;
  try {
    if (st.opts.quietWrite) st.opts.quietWrite(nextBoxes);
    else st.opts.design.model.commit(nextBoxes);
  } finally {
    st.applyingStack = false;
  }
}

function enterScrollStack(st: SlideViewState): void {
  if (st.opts.canEdit?.() === false || !st.opts.design.model.frame) return;
  const ff = frameFieldsOf(st.opts.design);
  const boxes = st.opts.design.model.getBoxes();
  const frames = framesInPageOrder(boxes, ff);
  if (frames.length === 0) return;
  if (!st.stacked) {
    st.savedOrigins.clear();
    for (const f of frames) {
      const id = String(f[ff.idField] ?? '');
      if (id) st.savedOrigins.set(id, { x: num(f[ff.xField], 0), y: num(f[ff.yField], 0) });
    }
    st.stacked = true;
  } else {
    for (const f of frames) {
      const id = String(f[ff.idField] ?? '');
      if (!id || st.savedOrigins.has(id)) continue;
      const w = Math.max(1, Math.round(num(f[ff.wField], 1920)));
      let maxRight = 0;
      for (const prev of st.savedOrigins.values()) maxRight = Math.max(maxRight, prev.x + w);
      const nextX = st.savedOrigins.size ? maxRight + Math.max(40, Math.round(w * 0.08)) : 0;
      st.savedOrigins.set(id, { x: nextX, y: 0 });
    }
  }
  st.lastStackOrderKey = frames.map((f) => `${String(f[ff.idField] ?? '')}:${num(f[ff.wField])}:${num(f[ff.hField])}`).join('|');
  const computed = computeVerticalSlideStack(boxes, ff);
  if (computed.changed) writeQuietBoxes(st, computed.boxes);
}

function leaveScrollStack(st: SlideViewState): void {
  if (!st.stacked) return;
  st.stacked = false;
  st.lastStackOrderKey = '';
  if (st.opts.canEdit?.() === false || !st.opts.design.model.frame || st.savedOrigins.size === 0) {
    st.savedOrigins.clear();
    return;
  }
  const ff = frameFieldsOf(st.opts.design);
  const boxes = st.opts.design.model.getBoxes();
  const deltas = new Map<string, { dx: number; dy: number; x: number; y: number }>();
  let changed = false;
  for (const b of boxes) {
    if (!b || String(b[ff.kindField] ?? '') !== ff.frameKind) continue;
    const id = String(b[ff.idField] ?? '');
    const saved = st.savedOrigins.get(id);
    if (!saved) continue;
    const dx = saved.x - num(b[ff.xField], 0);
    const dy = saved.y - num(b[ff.yField], 0);
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) changed = true;
    deltas.set(id, { dx, dy, x: saved.x, y: saved.y });
  }
  st.savedOrigins.clear();
  if (!changed) return;
  const restored = boxes.map((b) => {
    if (!b) return b;
    if (String(b[ff.kindField] ?? '') === ff.frameKind) {
      const d = deltas.get(String(b[ff.idField] ?? ''));
      return d ? { ...b, [ff.xField]: Math.round(d.x), [ff.yField]: Math.round(d.y) } : b;
    }
    const d = deltas.get(String(b[ff.frameField] ?? ''));
    if (!d || (Math.abs(d.dx) <= 0.5 && Math.abs(d.dy) <= 0.5)) return b;
    return { ...b, [ff.xField]: Math.round(num(b[ff.xField], 0) + d.dx), [ff.yField]: Math.round(num(b[ff.yField], 0) + d.dy) };
  });
  writeQuietBoxes(st, restored);
}

function paintStageAttrs(st: SlideViewState): void {
  const frames = orderedFrames(st);
  const held = stageViewHeld(st.opts.stageEl);
  if (held || st.activeMode === 'canvas' || frames.length === 0) {
    delete st.opts.stageEl.dataset.designViewMode;
  } else {
    st.opts.stageEl.dataset.designViewMode = st.activeMode;
  }
  const ff = frameFieldsOf(st.opts.design);
  let activeId = st.opts.design.artboard.active();
  if ((!activeId || !frames.some((f) => String(f[ff.idField] ?? '') === activeId)) && frames[0]) {
    activeId = String(frames[0][ff.idField] ?? '');
    if (activeId && st.activeMode !== 'canvas') st.opts.design.artboard.setActive?.(activeId);
  }
  const pages = st.opts.canvasEl.querySelectorAll<HTMLElement>('.lolly-frame-page');
  pages.forEach((page) => {
    if (st.activeMode !== 'canvas' && page.dataset.frameId === activeId) {
      page.setAttribute('data-slide-active', '1');
    } else {
      page.removeAttribute('data-slide-active');
    }
  });
}

function selectSlideInView(st: SlideViewState, frameId: string): void {
  if (!frameId) return;
  st.opts.design.selection.set([]);
  st.opts.design.artboard.setActive?.(frameId);
  paintStageAttrs(st);
  if (st.activeMode === 'scroll' && st.opts.stageZoom) {
    const page = Array.from(st.opts.canvasEl.querySelectorAll<HTMLElement>('.lolly-frame-page')).find(
      (el) => el.dataset.frameId === frameId,
    );
    const rect = page?.getBoundingClientRect();
    const sr = st.opts.stageEl.getBoundingClientRect();
    if (rect && rect.height > 0 && sr.height > 0) {
      const topBand = sr.top + reservePx(st.opts.stageEl, '--stage-reserve-top');
      const bottomBand = sr.bottom - reservePx(st.opts.stageEl, '--stage-reserve-bottom');
      const dy = (topBand + bottomBand) / 2 - (rect.top + rect.height / 2);
      const vs = st.opts.stageZoom.viewState();
      st.programmaticScroll = true;
      try {
        st.opts.stageZoom.applyView({ scale: vs.scale, x: vs.x, y: vs.y + dy });
      } finally {
        st.programmaticScroll = false;
      }
      return;
    }
  }
  if (st.activeMode === 'slide' && st.opts.stageZoom) {
    st.opts.stageZoom.fit({ animate: false });
    return;
  }
  st.opts.design.artboard.focus(frameId);
}

function stepSlideInView(st: SlideViewState, delta: -1 | 1): boolean {
  const frames = orderedFrames(st);
  if (frames.length < 2) return false;
  const ff = frameFieldsOf(st.opts.design);
  const ids = frames.map((b) => String(b[ff.idField] ?? ''));
  const at = Math.max(0, ids.indexOf(st.opts.design.artboard.active()));
  const to = Math.max(0, Math.min(ids.length - 1, at + delta));
  if (to === at) return false;
  selectSlideInView(st, ids[to]!);
  const labelField = st.opts.design.model.frame?.labelField || 'name';
  const rawName = String(frames[to]?.[labelField] ?? '').trim();
  announce(rawName || tRaw('Slide {n}', { n: to + 1 }));
  return true;
}

function applyModeTransition(st: SlideViewState, next: DesignViewMode, syncUrl: boolean): void {
  const prev = st.activeMode;
  st.activeMode = next;
  if (next === 'scroll') enterScrollStack(st);
  else if (prev === 'scroll') leaveScrollStack(st);
  paintStageAttrs(st);
  if (prev !== next) {
    st.wheelAccum = 0;
    if (st.opts.stageZoom) st.opts.stageZoom.fit({ animate: false });
    else {
      const activeId = st.opts.design.artboard.active();
      if (activeId && st.activeMode !== 'canvas') st.opts.design.artboard.focus(activeId);
    }
    if (syncUrl) st.opts.onUrlChange?.(st.explicit);
    st.opts.onChange?.(st.activeMode);
  }
}

function syncSlideView(st: SlideViewState): void {
  if (st.destroyed) return;
  const resolved = resolveDesignViewMode({ intent: st.opts.getIntent(), explicit: st.explicit });
  if (resolved !== st.activeMode) {
    applyModeTransition(st, resolved, false);
    return;
  }
  if (st.activeMode === 'scroll' && !st.applyingStack && st.opts.design.model.frame) {
    const ff = frameFieldsOf(st.opts.design);
    const frames = orderedFrames(st);
    const key = frames.map((f) => `${String(f[ff.idField] ?? '')}:${num(f[ff.wField])}:${num(f[ff.hField])}`).join('|');
    if (key !== st.lastStackOrderKey) enterScrollStack(st);
  }
  paintStageAttrs(st);
}

function updateScrollActiveSlide(st: SlideViewState): void {
  if (st.destroyed || st.activeMode !== 'scroll' || st.programmaticScroll) return;
  const pages = Array.from(st.opts.canvasEl.querySelectorAll<HTMLElement>('.lolly-frame-page'));
  if (pages.length < 2) return;
  const sr = st.opts.stageEl.getBoundingClientRect();
  if (!(sr.height > 0)) return;
  const topBand = sr.top + reservePx(st.opts.stageEl, '--stage-reserve-top');
  const bottomBand = sr.bottom - reservePx(st.opts.stageEl, '--stage-reserve-bottom');
  const centreY = (topBand + bottomBand) / 2;
  let bestId = '';
  let bestDist = Number.POSITIVE_INFINITY;
  for (const page of pages) {
    const r = page.getBoundingClientRect();
    if (!(r.height > 0)) continue;
    const dist = Math.abs(r.top + r.height / 2 - centreY);
    if (dist < bestDist && page.dataset.frameId) {
      bestDist = dist;
      bestId = page.dataset.frameId;
    }
  }
  if (bestId && bestId !== st.opts.design.artboard.active()) {
    st.opts.design.artboard.setActive?.(bestId);
    paintStageAttrs(st);
  }
}

function handleSlideWheel(st: SlideViewState, e: WheelEvent): void {
  if (st.activeMode !== 'slide' || e.ctrlKey || e.metaKey) return;
  if ((e.target as Element | null)?.closest?.(STAGE_FLOATING_SURFACES)) return;
  if (st.opts.stageZoom?.isUserZoomed()) return;
  if (orderedFrames(st).length < 2 || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
  e.preventDefault();
  const now = e.timeStamp > 0 ? e.timeStamp : Date.now();
  if (now - st.lastStepAt < WHEEL_STEP_COOLDOWN_MS) return;
  const px = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaMode === 2 ? e.deltaY * 240 : e.deltaY;
  if ((px > 0 && st.wheelAccum < 0) || (px < 0 && st.wheelAccum > 0)) st.wheelAccum = 0;
  st.wheelAccum += px;
  if (Math.abs(st.wheelAccum) < WHEEL_STEP_DETENT_PX) return;
  const dir: -1 | 1 = st.wheelAccum > 0 ? 1 : -1;
  st.wheelAccum = 0;
  if (stepSlideInView(st, dir)) st.lastStepAt = now;
}

function handleSlideKeyDown(st: SlideViewState, e: KeyboardEvent): void {
  if (st.activeMode !== 'slide' || e.defaultPrevented) return;
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
  const target = e.target as HTMLElement | null;
  if (isTypingTarget(target) || target?.closest?.('[data-canvas-keys="off"]')) return;
  if (e.key === 'PageDown' || e.key === 'PageUp') {
    if (stepSlideInView(st, e.key === 'PageDown' ? 1 : -1)) e.preventDefault();
    return;
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const sel = st.opts.design.selection.get();
    if (sel.length) {
      const ff = frameFieldsOf(st.opts.design);
      const wanted = new Set(sel.map(String));
      const nonFrame = st.opts.design.model.getBoxes().some(
        (b) => b && wanted.has(String(b[ff.idField] ?? '')) && String(b[ff.kindField] ?? '') !== ff.frameKind,
      );
      if (nonFrame) return;
    }
    if (stepSlideInView(st, e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault();
  }
}

export function createDesignSlideView(opts: DesignSlideViewOpts): DesignSlideViewHandle {
  const initialUrl = validDesignViewMode(opts.urlViewParam);
  const initialSaved = validDesignViewMode(opts.savedViewMode);
  const explicit = initialUrl ?? initialSaved;
  const st: SlideViewState = {
    opts,
    explicit,
    activeMode: resolveDesignViewMode({ intent: opts.getIntent(), explicit, urlParam: initialUrl }),
    savedOrigins: new Map(),
    stacked: false,
    applyingStack: false,
    programmaticScroll: false,
    wheelAccum: 0,
    lastStepAt: -Infinity,
    lastStackOrderKey: '',
    destroyed: false,
  };

  const onWheel = (e: WheelEvent): void => handleSlideWheel(st, e);
  const onKeyDown = (e: KeyboardEvent): void => handleSlideKeyDown(st, e);
  const onPainted = (): void => paintStageAttrs(st);
  const win = opts.stageEl.ownerDocument.defaultView;

  opts.stageEl.addEventListener('wheel', onWheel, { passive: false });
  win?.addEventListener('keydown', onKeyDown);
  opts.canvasEl.addEventListener('lolly-canvas-painted', onPainted);

  const offHold = onStageViewHold(opts.stageEl, () => paintStageAttrs(st));
  const offModel = opts.design.model.subscribe(() => { if (!st.applyingStack) syncSlideView(st); });
  const offArtboard = opts.design.artboard.onChange(() => paintStageAttrs(st));
  const offZoom = opts.stageZoom?.subscribe(() => updateScrollActiveSlide(st)) ?? null;

  if (st.activeMode === 'scroll') enterScrollStack(st);
  paintStageAttrs(st);

  return {
    getMode: () => st.activeMode,
    explicitMode: () => st.explicit,
    setMode(mode: DesignViewMode, options?: { explicit?: boolean; syncUrl?: boolean }): void {
      if (options?.explicit !== false) st.explicit = mode;
      applyModeTransition(st, mode, options?.syncUrl !== false);
    },
    visible: () => designViewModeVisible(opts.getIntent(), opts.design.model.getBoxes()),
    stepSlide: (delta) => stepSlideInView(st, delta),
    selectSlide: (frameId) => selectSlideInView(st, frameId),
    sync: () => syncSlideView(st),
    destroy(): void {
      if (st.destroyed) return;
      st.destroyed = true;
      offHold();
      offModel();
      offArtboard();
      offZoom?.();
      opts.stageEl.removeEventListener('wheel', onWheel);
      opts.canvasEl.removeEventListener('lolly-canvas-painted', onPainted);
      win?.removeEventListener('keydown', onKeyDown);
      delete opts.stageEl.dataset.designViewMode;
      opts.canvasEl.querySelectorAll<HTMLElement>('.lolly-frame-page[data-slide-active]').forEach((el) => {
        el.removeAttribute('data-slide-active');
      });
    },
  };
}

export interface MountDesignSlideWorkspaceOpts extends DesignSlideViewOpts {
  navEl: HTMLElement;
  fullDesign: DesignCanvasPorts;
  narrationEnabled?: () => boolean;
  onSyncTopbar?: () => void;
}

export interface DesignSlideWorkspaceHandle {
  slideView: DesignSlideViewHandle;
  notesBar: DesignNotesBarHandle;
  filmstrip: DesignSlideFilmstripHandle;
  sync(): void;
  destroy(): void;
}

/** Mounts the slide view controller, speaker notes bar and navigator filmstrip as one unit. */
export function mountDesignSlideWorkspace(
  opts: MountDesignSlideWorkspaceOpts,
): DesignSlideWorkspaceHandle {
  let notesBar: DesignNotesBarHandle | null = null;
  let filmstrip: DesignSlideFilmstripHandle | null = null;
  const slideView = createDesignSlideView({
    ...opts,
    onChange: (mode) => {
      opts.onChange?.(mode);
      notesBar?.sync();
      filmstrip?.sync();
      opts.onSyncTopbar?.();
    },
  });
  notesBar = mountDesignNotesBar({
    stageEl: opts.stageEl,
    canvasEl: opts.canvasEl,
    model: opts.fullDesign.model,
    artboard: opts.fullDesign.artboard,
    narration: opts.fullDesign.narrationActions,
    narrationEnabled: opts.narrationEnabled,
    isTimelineOpen: opts.fullDesign.isTimelineOpen,
    viewMode: () => slideView.getMode(),
    canEdit: opts.canEdit,
  });
  filmstrip = mountDesignSlideFilmstrip({
    navEl: opts.navEl,
    stageEl: opts.stageEl,
    canvasEl: opts.canvasEl,
    model: opts.fullDesign.model,
    pages: opts.fullDesign.pages,
    selection: opts.fullDesign.selection,
    artboard: opts.fullDesign.artboard,
    thumb: opts.fullDesign.thumb,
    actions: opts.fullDesign.navigatorActions,
    narration: opts.fullDesign.narrationActions,
    narrationEnabled: opts.narrationEnabled,
    filmstripActive: () => designFilmstripActive(opts.getIntent(), slideView.getMode()),
    onSelectSlide: (id) => slideView.selectSlide(id),
    canEdit: opts.canEdit,
  });
  if (slideView.getMode() !== 'canvas') opts.stageZoom?.fit({ animate: false });
  return {
    slideView,
    notesBar,
    filmstrip,
    sync(): void {
      slideView.sync();
      notesBar?.sync();
      filmstrip?.sync();
    },
    destroy(): void {
      filmstrip?.destroy();
      notesBar?.destroy();
      slideView.destroy();
    },
  };
}
