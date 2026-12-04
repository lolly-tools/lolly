// SPDX-License-Identifier: MPL-2.0
/**
 * Canvas stage navigation for the tool view: pinch-zoom + drag-pan on touch,
 * trackpad-native zoom/pan on desktop, a Fit/% HUD, and keyboard shortcuts - 
 * all layered on top of the fitCanvas scale via a transform on the OUTER wrapper.
 * Extracted verbatim from views/tool.ts (was a standalone module-level factory
 * there); `isTyping` moved with it because it was used only by this controller.
 * The HUD widget itself (markup/click-delegation/disabled-state) now lives in
 * components/zoom-hud.ts, shared with multi-edit and the catalog inspector/crop
 * dialog - this module keeps the pinch/pan/wheel/keyboard math, which is real
 * per-canvas behaviour, not accidental duplication.
 *
 * Fit is content-aware (plan 179 C5). The mounting view may hand this controller two
 * rect providers - the union of the document's artboards and loose layers, and the
 * current selection's AABB - and Fit then frames the WORK rather than the export box,
 * while Shift+2 frames the selection. Both providers are optional and may answer null,
 * and in that state every fit is byte-for-byte what it was before: a tool with no
 * artboards cannot tell the difference. The content answer may also carry the page's
 * whole extent, which lets a hand zoom out far enough to see all of a large page.
 */
import { mountZoomHud } from '../components/zoom-hud.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { stageBottomReserve, stageSideReserve, toolPaletteAtFoot, toolRailOnEdge } from '../lib/design-panel-layout.ts';
import type { ZoomHud } from '../components/zoom-hud.ts';
import { deepActiveElement, isTypingTarget } from '../lib/typing-target.ts';
import { icon } from '../lib/icons.ts';
import { endCanvasCost, startCanvasCost } from '../lib/canvas-feedback.ts';
import { ownsStageGestures } from '../lib/stage-gestures.ts';
import { publishStageScale } from '../lib/stage-scale.ts';
import { t } from '../i18n.ts';
import {
  requestDock, releaseDock, isDocked, dockedFullCount, onDockChange,
  edgeDockHitTest, edgeDockPreview, edgeDockAvailable,
} from '../lib/edge-dock.ts';

/**
 * This module's ONE raw-markup sink. Every caller passes a trusted constant - `icon()`
 * output from lib/icons.ts - with nothing interpolated.
 */
function setGlyph(el: HTMLElement, markup: string): void { el.innerHTML = markup; }

/**
 * The editor's floating surfaces that the free canvas mounts INSIDE the stage: menus
 * (`.fc-popover`, the context menu included), panels (`.fc-panel`) and the text
 * controls (`.fc-text-popover`), the navigator and the tool rail (`.fc-toolbar-dock`). A
 * plain wheel scrolls these surfaces.
 */
export const STAGE_FLOATING_SURFACES = '.fc-popover, .fc-panel, .fc-text-popover, .fc-nav, .fc-toolbar-dock, .collab-comments-panel';

/**
 * ── TRACKPAD PINCH: THE FINGERS' OWN RATIO, PLUS ACCELERATION ──────────────────
 *
 * Chrome and Firefox deliver a trackpad pinch as a ctrl+wheel whose deltaY is
 * -100·ln(scale), so exp(-deltaY / 100) is exactly how far the fingers spread. The
 * wheel handler used to answer with exp(-deltaY · 0.0015): 15% of that, so a whole
 * pinch barely moved the view (Andy, 2026-10-02: "way too insensitive").
 *
 * A pinch now starts from the fingers' ratio and earns extra gain the faster it goes,
 * the way Figma's does: a slow pinch places the zoom precisely, a quick one crosses
 * from Fit to 800% in a single stroke. Speed is measured against the clock, not per
 * event, so a 120 Hz trackpad and a 60 Hz one give the same answer for the same hand.
 *
 * A wheel that clicks (a mouse with Ctrl or Cmd held) is not a pinch. Its deltas are
 * whole lines, or whole pixels far larger than one pinch frame, and it keeps the step
 * it always had. Safari's gesture events are converted to the same units first.
 */
const PINCH_UNITS = 100;        // ctrl+wheel units per e-fold of zoom (Chrome's -100·ln(scale))
const PINCH_ACCEL = 2;          // extra gain a fast pinch can earn, so the gain runs from 1 to 3
const PINCH_ACCEL_RATE = 3;     // e-folds per second at which about 63% of that extra is earned
const PINCH_SMOOTH_MS = 50;     // speed is averaged over about this long, so one jittery event cannot spike it
const PINCH_GAP_MS = 120;       // a pause this long starts a new pinch
const PINCH_FRAME_MS = 1000 / 60; // the interval assumed for the first event of a pinch
const PINCH_MAX_STEP = 0.7;     // one event never zooms by more than e^0.7, about 2x
const NOTCH_STEP = 0.0015;      // per pixel for a clicking wheel: a 100px click is about 16%

/** The speed a pinch is moving at, carried from one event to the next. */
export interface PinchTracker { rate: number; at: number }
export const createPinchTracker = (): PinchTracker => ({ rate: 0, at: Number.NEGATIVE_INFINITY });

/**
 * A wheel that clicks rather than glides: line or page units, or a whole number of
 * pixels too large to be one frame of a pinch (Chrome's pinch deltas are fractional),
 * or any delta of 50 or more, which would be a 1.6x spread inside a single frame.
 */
export function isNotchedWheel(e: Pick<WheelEvent, 'deltaMode' | 'deltaY'>): boolean {
  const d = Math.abs(e.deltaY);
  return e.deltaMode !== 0 || d >= 50 || (Number.isInteger(e.deltaY) && d >= 10);
}

/** The zoom a clicking wheel asks for, as a natural log (positive zooms in). */
export function notchLogZoom(e: Pick<WheelEvent, 'deltaMode' | 'deltaY'>): number {
  const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (globalThis.innerHeight || 800) : 1);
  return Math.max(-PINCH_MAX_STEP, Math.min(PINCH_MAX_STEP, -px * NOTCH_STEP));
}

/**
 * The zoom one pinch event asks for, as a natural log (positive zooms in, and exp() of
 * it is the factor). `raw` is in ctrl+wheel units and `timeStamp` in ms. Updates `t`.
 */
export function pinchLogZoom(t: PinchTracker, raw: number, timeStamp: number): number {
  const gap = timeStamp - t.at;
  const continuing = gap >= 0 && gap < PINCH_GAP_MS;
  const dt = continuing ? Math.min(50, Math.max(4, gap)) : PINCH_FRAME_MS;
  const rate = (Math.abs(raw) / PINCH_UNITS) / (dt / 1000);
  t.rate = continuing ? t.rate + (rate - t.rate) * (1 - Math.exp(-dt / PINCH_SMOOTH_MS)) : rate;
  t.at = timeStamp;
  const gain = 1 + PINCH_ACCEL * (1 - Math.exp(-t.rate / PINCH_ACCEL_RATE));
  return Math.max(-PINCH_MAX_STEP, Math.min(PINCH_MAX_STEP, (-raw / PINCH_UNITS) * gain));
}

/** A client-space point. */
export interface Point { x: number; y: number; }
/** A client-space rect, the shape both fit targets answer in. */
export interface StageRect { x: number; y: number; w: number; h: number }
/**
 * The Fit-all target, which may also carry the page's whole extent: every visible layer on
 * the current page, read from the model, artboard children included. That extent sets how
 * far a hand may zoom out (see pageFloor). Absent, the floor is what it always was.
 */
export interface ContentRect extends StageRect { extent?: StageRect }
/**
 * The two rects the stage can zoom to, supplied by whoever mounted the canvas (tool.ts
 * asks the free-canvas overlay for both). CLIENT coords, deliberately - see focusRect.
 * Absent, or answering null, means "this document has no such thing", and every fit
 * behaves exactly as it did before plan 179.
 */
export interface StageNavOpts {
  /**
   * What Fit all frames: every artboard page plus the loose layers on the pasteboard;
   * null when there is nothing beyond the plain Fit to frame. May carry `extent`.
   */
  contentRect?: () => ContentRect | null;
  /** The current artboard. On compact touch screens Fit favours this over the
   * unreadably small union of every page. */
  activeRect?: () => StageRect | null;
  /** The current selection's AABB; null when nothing is selected. */
  selectionRect?: () => StageRect | null;
  /**
   * Build the floating zoom HUD? Default true, which is every caller but the Design
   * editor: its top bar carries the same verbs (plan 179 M1), and two zoom controls on
   * one stage is one too many. False builds no `.stage-nav` node at all - so nothing is
   * appended to the stage, nothing docks to the edge, and `themeToggle`/`soundToggle`/
   * `profileToggle` are NOT adopted (the caller re-homes them itself). Every gesture
   * binding - pinch, wheel, space-pan, the 0/1/+/- keys - is untouched: the HUD was only
   * ever a second way to reach them.
   */
  hud?: boolean;
  /**
   * EDITOR LAYOUT (the Design editor). The app has one right sidebar - the dock column
   * in lib/edge-dock.ts - and in this layout the zoom HUD belongs IN it: while a panel
   * is docked there the HUD rides along as the column's compact bar (zoom,
   * zoom out / Fit / zoom in, theme and sound), and while the sidebar holds nothing the
   * HUD is hidden and the top bar owns zoom. Andy, 2026-09-02: "if the right sidebar is
   * open the lolly zoom controls theme switcher menu element etc go there too".
   *
   * It implies the HUD is BUILT (it overrides `hud: false`), because the docked bar is
   * the same widget; what it changes is where it lives and when it is visible. A drag
   * out of the column by hand wins for the rest of the session - the pill then floats,
   * as it does in every other layout.
   */
  editorLayout?: boolean;
  /**
   * AUTO-DOCK THE HUD for an ordinary canvas tool (Timezone, Darkroom, every stage tool
   * that is NOT the Design editor). Andy, 2026-09-07: "the right sidebar tabs we have in
   * the design tool are not reflected in other tools like the timezone or darkroom" - so
   * these tools consolidate their right side into the same one column too. Like
   * `editorLayout` the zoom controls FOLLOW the sidebar: while a full panel is docked the
   * HUD rides in it as the compact bar, and it leaves with the panel.
   *
   * Unlike `editorLayout` the floating pill is NOT hidden while undocked: an ordinary tool
   * has no top bar carrying the zoom verbs, so the stage pill stays its everyday control
   * (see paintHudVisible, which is editor-only on purpose). Mutually exclusive with
   * `editorLayout` in practice - the Design editor uses that path, everyone else this one.
   */
  autoDockHud?: boolean;
}
/** The canvas pan/zoom handle setupStageNav returns. */
export interface StageNav {
  /** Restore the editor's view after a temporary authoring workspace. */
  preserveView?(): () => void;
  viewState(): { scale: number; x: number; y: number };
  applyView(state: { scale: number; x: number; y: number }): void;
  /** Hold view transforms during capture. Release after restoring the preview layout. */
  suspend(): () => void;
  isSuspended(): boolean;
  /**
   * Hear the view start and stop MOVING (A5 of the canvas performance review). Motion
   * starts with the first wheel, trackpad pinch, touch pinch or pan, or mouse/Space drag,
   * and ends when the burst goes quiet (BURST_IDLE_MS), the pointer lifts, the gesture
   * ends, or the stage is suspended for a capture. Keys and fits are single steps, not
   * motion. Returns the unsubscribe, which ends the motion for that listener.
   */
  onMotion(start: () => void, end: () => void): () => void;
  reset(): void;
  isZoomed(): boolean;
  /**
   * True only when the view was moved by a PERSON (pinch, wheel, drag, a zoom key, or a
   * navigator focus). A Fit-all framing reads false: it is still a fit, so a resize is
   * free to recompute it rather than treating it as a view the user chose.
   */
  isUserZoomed(): boolean;
  sync(): void;
  /** Fit: the canvas, then the content union on top of it when the document has one. */
  fit(options?: { animate?: boolean }): void;
  /** Zoom to the current selection's AABB (Shift+2). No-op when nothing is selected. */
  fitSelection(): void;
  focusRect(x: number, y: number, w: number, h: number): void;
  /** Pan just enough to expose a native caret, preserving the person's zoom. */
  revealRect?(rect: StageRect, viewport: StageRect): void;
  /**
   * Bring the selection into the visible band when a panel has just covered part of the
   * stage, or the active artboard (else the whole work) when nothing is selected: no move when it is already in
   * view, the smallest pan that brings it in when it fits, and a framing of it when it is
   * larger than the band. A fit already frames the active artboard, so this moves the view
   * only when the person has zoomed, or when the tool's own fit ignores the bands (a page
   * strip, as Record's).
   */
  revealSelection?(): void;
  /**
   * Multiply the current zoom about the stage centre - the zoom buttons' verb (the `+`/`-`
   * keys spend the same step about the pointer). A MULTIPLIER (1.25 in, 0.8 out), not an
   * absolute.
   */
  zoomBy(factor: number): void;
  /**
   * Zoom to an ABSOLUTE ratio of native export pixels: 1 is true 100%, 0.5 is half size.
   * The same units `actual()` and `subscribe()` report - see the note on absScale().
   */
  zoomTo(abs: number): void;
  /** The current absolute ratio of native pixels (1 === 100%). 0 before the canvas is laid out. */
  actual(): number;
  /**
   * Fire `cb` with the absolute ratio after applied view changes, at most once per
   * animation frame and before that frame paints (and once, now, with the current one,
   * so a readout is never born blank). Returns the unsubscribe.
   */
  subscribe(cb: (abs: number) => void): () => void;
  /**
   * Where the profile avatar goes while this HUD is the right dock's compact bar
   * (editor layout). There is ONE avatar node in the editor and two surfaces that can
   * show it - this bar and the Design top bar - so it is handed over rather than
   * copied: the top bar gives it up when the column takes the zoom controls and takes
   * it back when the column gives them up. Null when no HUD was built, which is the
   * top bar's signal to keep the avatar itself.
   */
  profileHome(): HTMLElement | null;
  destroy(): void;
}

// True when focus is in a text field, so global canvas shortcuts don't hijack typing.
// Shadow-aware (lib/typing-target.ts): the sidebar's fields are <jelly-input> custom
// elements whose real <input> is in a shadow root, and a host-only test used to read
// as "not typing" - which is why `0` and `1` could not be typed into any text field.
const isTyping = (): boolean => isTypingTarget();

/**
 * Touch pinch-to-zoom + pan for the canvas stage.
 *
 * The page itself can be pinch-zoomed in every shell (WCAG 1.4.4), so the stage
 * keeps the pinch for the canvas on its own element: touch-action: none, and on
 * touch WebKit its gesture events refused there. Elsewhere a pinch zooms the page.
 * The canvas zoom applies a transform to the OUTER wrapper - fitCanvas only ever
 * touches the inner canvas's width/height/transform, so the two layers compose
 * cleanly (fit-to-screen, then pinch on top of that).
 *
 * Returns { reset } so callers can snap back to the fitted view.
 */
// Unified canvas navigation for the stage: pinch-zoom + drag-pan on touch, and
// trackpad-native zoom/pan (+ a Fit/% HUD and keyboard shortcuts) on desktop.
// One module so both pointer types share a single transform model and never drift.
// The transform sits on the OUTER wrapper, layered on top of the fitCanvas scale;
// `scale` is a multiplier where 1 == the fitted view ("Fit").
export function setupStageNav(stageEl: HTMLElement, outerEl: HTMLElement, canvasEl: HTMLElement | null, nativeW: number, onFit: (() => void) | null | undefined, themeToggle?: HTMLElement, soundToggle?: HTMLElement, profileToggle?: HTMLElement, opts?: StageNavOpts): StageNav {
  const MAX_ABS = 16;             // zoom-IN ceiling: 16× native export pixels (≈1600% in the HUD)
  const MIN_ABS = 0.2;            // zoom-out floor: 20% of native export pixels
  const PINCH_DEADZONE = 0.02;    // ignore <2% finger-spread wobble so a pan ≠ zoom
  const FIT_MARGIN = 0.94;        // Fit-all leaves a gutter, matching fitCanvas's own ~32px
  const SEL_MARGIN = 0.85;        // Zoom-to-selection sits back further - context around the box
  // A Fit-all within this much of the plain fit is NOT applied. Two reasons: a doc whose
  // single artboard IS the export frame must keep the fit it has always had (the union
  // then differs from the canvas only by fitCanvas's gutter), and a transform for a <5%
  // move would make isZoomed() true for nothing.
  const FIT_SNAP = 0.05;
  const FIT_FLOOR = 0.05;         // a fit-multiplier: 5% of the plain Fit scale, not of native pixels
  const ABS_FLOOR = 0.02;         // 2% of native pixels, the far end of the zoom-out range
  // How far out the whole page may go before the floor stops it: until its model extent
  // fills half of the visible band, so a large document is seen whole with room to spare.
  const PAGE_MARGIN = 0.5;
  const GLIDE_MS = 190;
  const DOUBLE_TAP_MS = 300;
  const DOUBLE_TAP_RADIUS = 36;
  const TAP_MOVE_LIMIT = 12;
  const INERTIA_WINDOW_MS = 80;
  const INERTIA_MIN_SPEED = 0.25;
  const INERTIA_MAX_SPEED = 3.5;
  const INERTIA_THROW_MS = 140;
  interface CameraPose { scale: number; tx: number; ty: number }
  interface TouchTap { x: number; y: number; at: number }
  interface PendingTap { id: number; x: number; y: number; at: number; moved: number }
  let scale = 1, tx = 0, ty = 0;
  let glideRaf = 0, glideStart = -1;
  let glideFrom: CameraPose | null = null;
  let glideTarget: CameraPose | null = null;
  let suspensions = 0, pendingFit = false, pendingApply = false, destroyed = false;
  let originX = 0, originY = 0;   // outer's natural (untransformed) top-left, client coords
  const pts = new Map<number, Point>();          // pointerId -> { x, y }   (touch / pen)
  let pinchDist = 0;              // finger separation at the previous move
  let lastMid: Point | null = null;             // previous pinch midpoint (client coords)
  let panPt: Point | null = null;               // previous single-finger point (client coords)
  let lastTap: TouchTap | null = null;
  let pendingTap: PendingTap | null = null;
  const panSamples: TouchTap[] = [];
  let spaceDown = false;          // desktop: hold Space to drag-pan
  let mousePanPt: Point | null = null;          // desktop: previous mouse point while panning
  // The current transform is a framing the app chose (not a view a person chose). Set by
  // fitContent, and kept by revealSelection; cleared by reset() and by every user-driven
  // zoom/pan below.
  let contentFit = false;
  // Zoom-out floor widened by the last Fit-all, as a fit-multiplier. 1 = no widening.
  let contentFloor = 1;
  // The page floor (see pageFloor) held for one wheel burst or one touch pinch, so a
  // gesture asks the overlay for the page extent once rather than on every event.
  let heldPageFloor: number | null = null;
  // Where a mouse or pen last rested over the stage itself (not over a floating panel),
  // in client coords; null once it leaves. The + and - keys zoom about this point.
  let hoverPt: Point | null = null;

  // transform-origin must be the top-left for the focal-point math below to hold
  // (CSS defaults to centre). fitCanvas never sets a transform on the outer wrapper.
  outerEl.style.transformOrigin = '0 0';

  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid  = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  /**
   * ── THE VISIBLE BAND, not the whole stage ────────────────────────────────────
   *
   * A view may reserve edges of the stage for docked chrome (`--stage-reserve-top` /
   * `-bottom` / `-left` / `-right`): the Design top bar writes the top band, and the
   * overlay's column arbiter writes the two sides for the navigator, the inspector and
   * the docked tool rail. `fitCanvas` honours them as MARGINS on the canvas wrapper, so
   * the artboard is already laid out inside the bands - which means every fit and every
   * framing here has to measure and centre against the same box.
   *
   * Measuring the full stage instead is not a small error: with both columns open it
   * scales the artwork up by their combined width and slides its centre under them (a
   * 1400px stage with a 232px navigator and a 280px inspector fits the artboard into
   * 856px and then, from the full width, computes `want` ≈ 1.54 - which also defeats the
   * FIT_SNAP dead zone that is supposed to leave a single-artboard document alone).
   *
   * Read off the stage's own INLINE style, not `getComputedStyle`: every writer of these
   * properties sets them on this element's style attribute (design-topbar's `measure`,
   * free-canvas's `syncStageReserves` / `reserveBottom`), and a computed read would cost
   * a style recalc on a path a wheel tick reaches.
   */
  const compactTouch = (): boolean => toolPaletteAtFoot();
  function stageBox(): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
    const sr = stageEl.getBoundingClientRect();
    const left = sr.left + stageSideReserve(stageEl.style, 'left');
    const right = sr.right - stageSideReserve(stageEl.style, 'right');
    const top = sr.top + stageSideReserve(stageEl.style, 'top');
    let bottom = sr.bottom - stageBottomReserve(stageEl.style);
    // The compact tool rail becomes a horizontal palette at the foot of a touch
    // screen. It intentionally remains draggable chrome rather than claiming the
    // timeline's reserve property, so account for its actual visible rectangle here.
    if (compactTouch()) {
      const rail = stageEl.querySelector<HTMLElement>('.fc-toolbar-dock');
      if (rail && getComputedStyle(rail).display !== 'none') {
        const rr = rail.getBoundingClientRect();
        if (rr.height > 0 && rr.top < bottom && rr.bottom > sr.top) bottom = Math.min(bottom, rr.top - 8);
      }
    }
    // In two panes the rail stands along the canvas pane's outer edge, so the artwork
    // is fitted in the band between the rail and the far edge of the pane.
    let sideLeft = left;
    let sideRight = right;
    if (toolRailOnEdge()) {
      const rail = stageEl.querySelector<HTMLElement>('.fc-toolbar-dock > .fc-toolbar');
      const rr = rail?.getBoundingClientRect();
      if (rr && rr.width > 0 && getComputedStyle(rail!.parentElement!).display !== 'none') {
        if (rr.left + rr.width / 2 > sr.left + sr.width / 2) sideRight = Math.min(right, rr.left - 8);
        else sideLeft = Math.max(left, rr.right + 8);
      }
    }
    // A stage narrower than the bands it carries (a phone with every panel open) would
    // hand back an inverted box, and a fit computed from it is nonsense. Fall back to the
    // whole stage - which is exactly what this module measured before the bands existed.
    if (!(sideRight - sideLeft > 0) || !(bottom - top > 0)) {
      return { left: sr.left, top: sr.top, right: sr.right, bottom: sr.bottom, width: sr.width, height: sr.height };
    }
    return { left: sideLeft, top, right: sideRight, bottom, width: sideRight - sideLeft, height: bottom - top };
  }

  // Readouts that want to follow the view (the Design top bar's NN%). Scheduled from
  // apply(), the ONE place a transform is written, so no zoom path can forget to announce
  // itself.
  const zoomListeners = new Set<(abs: number) => void>();
  // The readout is told once per frame, in the frame's animation callback, rather than
  // inside apply(). absScale() measures the canvas, and measuring straight after the
  // transform write made every wheel tick force a layout of its own. The callback runs
  // before that frame paints, so the number still changes in the same frame as the view.
  let zoomNotifyPending = false;
  let zoomNotifyRaf = 0;

  function notifyZoom(): void {
    zoomNotifyPending = false;
    zoomNotifyRaf = 0;
    const started = startCanvasCost();
    // Measured once and shared: the event carries the same absolute zoom the readouts
    // get, so a listener on the stage (the canvas level of detail) needs no read of its own.
    const abs = absScale();
    // The same measure for tools that draw their own controls (lib/stage-scale.ts):
    // screen pixels per canvas pixel, against the canvas's laid-out width, which is the
    // page strip's rather than one page's on a carousel.
    if (canvasEl && abs > 0) publishStageScale(canvasEl, (abs * nativeW) / (canvasEl.offsetWidth || nativeW));
    const EventType = stageEl.ownerDocument.defaultView?.CustomEvent;
    if (EventType) stageEl.dispatchEvent(new EventType('lolly:stage-view', { detail: { abs } }));
    for (const cb of zoomListeners) { try { cb(abs); } catch { /* a bad readout must not break the view */ } }
    endCanvasCost('stage-view', started);
  }

  function writeTransform(): void {
    outerEl.style.transform = (scale === 1 && tx === 0 && ty === 0)
      ? '' : `translate(${tx}px, ${ty}px) scale(${scale})`;
    syncHud();
  }

  function apply(): void {
    if (suspensions) { pendingApply = true; return; }
    writeTransform();
    if (!zoomNotifyPending && !glideRaf) {
      // No animation frames (a test harness, a detached document): tell them now.
      if (typeof requestAnimationFrame !== 'function') { notifyZoom(); return; }
      zoomNotifyPending = true;
      zoomNotifyRaf = requestAnimationFrame(notifyZoom);
    }
  }

  const shouldGlide = (): boolean =>
    !suspensions &&
    !destroyed &&
    typeof requestAnimationFrame === 'function' &&
    !prefersReducedMotion() &&
    !(typeof document !== 'undefined' && document.documentElement.hasAttribute('data-perf-ui'));

  function cancelGlide(endMotion = true): void {
    if (!glideTarget) return;
    if (glideRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(glideRaf);
    glideRaf = 0;
    glideStart = -1;
    glideFrom = null;
    glideTarget = null;
    if (endMotion && !burstHeld && !mousePanPt && pts.size === 0) motionEnd();
  }

  function stepGlide(now?: number): void {
    glideRaf = 0;
    if (!glideFrom || !glideTarget || suspensions || destroyed) {
      cancelGlide();
      return;
    }
    let t: number;
    if (typeof now !== 'number' || !Number.isFinite(now)) {
      t = 1;
    } else {
      if (glideStart < 0) glideStart = now;
      t = Math.min(1, Math.max(0, (now - glideStart) / GLIDE_MS));
    }
    if (t >= 1) {
      scale = glideTarget.scale;
      tx = glideTarget.tx;
      ty = glideTarget.ty;
      glideFrom = null;
      glideTarget = null;
      glideStart = -1;
      writeTransform();
      if (!burstHeld && !mousePanPt && pts.size === 0) motionEnd();
      notifyZoom();
      return;
    }
    const p = 1 - (1 - t) ** 3;
    scale = glideFrom.scale + (glideTarget.scale - glideFrom.scale) * p;
    tx = glideFrom.tx + (glideTarget.tx - glideFrom.tx) * p;
    ty = glideFrom.ty + (glideTarget.ty - glideFrom.ty) * p;
    writeTransform();
    notifyZoom();
    glideRaf = requestAnimationFrame(stepGlide);
  }

  function startGlide(from: CameraPose, target: CameraPose): void {
    const moved =
      Math.abs(target.scale - from.scale) > 1e-4 ||
      Math.abs(target.tx - from.tx) > 0.5 ||
      Math.abs(target.ty - from.ty) > 0.5;
    if (!moved || !shouldGlide()) {
      cancelGlide();
      scale = target.scale;
      tx = target.tx;
      ty = target.ty;
      apply();
      return;
    }
    if (zoomNotifyRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(zoomNotifyRaf);
    zoomNotifyPending = false;
    zoomNotifyRaf = 0;
    glideFrom = { scale: from.scale, tx: from.tx, ty: from.ty };
    glideTarget = { scale: target.scale, tx: target.tx, ty: target.ty };
    glideStart = -1;
    scale = from.scale;
    tx = from.tx;
    ty = from.ty;
    writeTransform();
    motionStart();
    if (!glideRaf) glideRaf = requestAnimationFrame(stepGlide);
  }

  /**
   * The view's ABSOLUTE zoom: on-screen canvas pixels per native export pixel, so 1 is
   * true 100% regardless of how much of the ratio came from fitCanvas's scale and how
   * much from this module's transform. Measured, not derived, for exactly that reason.
   * 0 before the canvas has a laid-out box (a caller shows "Fit" rather than "0%").
   */
  function absScale(): number {
    const w = canvasEl ? canvasEl.getBoundingClientRect().width : 0;
    return w > 0 ? w / nativeW : 0;
  }

  // Recover the wrapper's natural top-left from its current rect + transform, so
  // the math works regardless of the flex centring that positions it in the stage.
  function captureOrigin(): void {
    const r = outerEl.getBoundingClientRect();
    originX = r.left - tx;
    originY = r.top  - ty;
  }

  /**
   * ── ONE MEASURE PER WHEEL BURST OR MOUSE PAN ─────────────────────────────────
   *
   * The wrapper's natural origin, the visible band, the wrapper's own size and the
   * fitted canvas width do not move when only this module's transform changes: the
   * transform is applied on top of layout, and the origin is recovered with the
   * translation taken off. So a wheel burst or a middle-drag pan measures them on its
   * first event and reuses them until it ends, instead of reading layout straight after
   * the previous event's transform write. Anything that can change the layout under
   * them releases the hold: the burst going quiet, the pan's pointerup, a fit or reset,
   * a window or stage resize, and fitCanvas's `canvas-resize`.
   */
  const BURST_IDLE_MS = 150;
  let burstHeld = false;
  let burstBox: ReturnType<typeof stageBox> | null = null;
  let burstOuter: { w: number; h: number } | null = null;
  let burstFitW = 0;
  let burstTimer: ReturnType<typeof setTimeout> | null = null;

  function holdBurstGeometry(): void {
    if (burstHeld) return;
    captureOrigin();
    burstHeld = true;
  }
  function releaseBurstGeometry(): void {
    burstHeld = false;
    burstBox = null;
    burstOuter = null;
    burstFitW = 0;
    heldPageFloor = null;
    if (burstTimer !== null) { clearTimeout(burstTimer); burstTimer = null; }
    motionEnd();
  }
  // Wheel events carry no "end": hold for the burst and release once it goes quiet.
  function holdForWheel(): void {
    holdBurstGeometry();
    motionStart();
    if (burstTimer !== null) clearTimeout(burstTimer);
    burstTimer = setTimeout(releaseBurstGeometry, BURST_IDLE_MS);
  }

  // ── MOTION (canvas performance review A5) ─────────────────────────────────────
  // While the view moves, the mounting view marks the stage (lib/stage-lod.ts) and
  // editor.css lets the compositor scale the wrapper's last raster instead of
  // re-rastering every layer each frame: soft for the length of the gesture, sharp on
  // release. Every gesture path calls motionStart; everything that ends a burst, a pan
  // or a pinch ends it, and so does a suspend, so no capture ever runs mid-motion.
  const motionListeners = new Set<{ start: () => void; end: () => void }>();
  let moving = false;
  function motionStart(): void {
    if (moving || suspensions || destroyed) return;
    moving = true;
    for (const l of motionListeners) { try { l.start(); } catch { /* a listener must not stop the view */ } }
  }
  function motionEnd(): void {
    if (!moving) return;
    moving = false;
    for (const l of motionListeners) { try { l.end(); } catch { /* see motionStart */ } }
  }
  // The canvas width at Fit (the on-screen width with this module's zoom divided out).
  function fitWidth(): number {
    if (burstHeld && burstFitW > 0) return burstFitW;
    const w = canvasEl ? canvasEl.getBoundingClientRect().width : 0;
    const fw = w > 0 ? w / scale : 0;
    if (burstHeld) burstFitW = fw;
    return fw;
  }

  // Design has a free pasteboard, including objects outside every artboard. Other
  // tools keep an edge reachable while allowing every corner to reach the centre.
  function clampPan(): void {
    if (opts?.editorLayout) return;
    const sr = burstBox ?? stageBox();
    const outer = burstOuter ?? { w: outerEl.offsetWidth, h: outerEl.offsetHeight };
    if (burstHeld) { burstBox = sr; burstOuter = outer; }
    const w  = outer.w * scale;
    const h  = outer.h * scale;
    const cx = (sr.left + sr.right) / 2;
    const cy = (sr.top + sr.bottom) / 2;
    tx = Math.max(cx - originX - w, Math.min(cx - originX, tx));
    ty = Math.max(cy - originY - h, Math.min(cy - originY, ty));
  }

  // Zooming OUT past Fit is allowed down to an absolute floor of MIN_ABS (so
  // objects parked off the artboard stay reachable in editor tools) - or Fit
  // itself when a huge canvas already fits below that floor.
  //
  // `contentFloor` is the same carve-out one step further out. The floor exists so a
  // person cannot zoom into nothingness; a COMPUTED fit is meaningful by construction,
  // so the last Fit-all's scale is never above the floor either. Without this a 3-slide
  // deck's Fit-all would clamp at 20% of native and cut the last slide in half - i.e. the
  // rule would forbid the view it just calculated. Read from a cached value, not by
  // re-measuring the artboards, so a wheel tick stays free of DOM work.
  //
  // `pageFloor` is the third carve-out: a large document may be zoomed out by hand until
  // its whole page is in view, however far below MIN_ABS that is, down to the hard stop.
  function minScale(): number {
    const fw = fitWidth();
    if (!(fw > 0)) return 1;
    const fitAbs = fw / nativeW;   // absolute zoom the Fit view shows
    return Math.min(1, contentFloor, MIN_ABS / fitAbs, pageFloor());
  }

  // The hard stop, as a fit-multiplier: the lower of FIT_FLOOR (5% of the plain Fit) and
  // ABS_FLOOR (2% of native pixels). Taking the lower keeps every view the old stop allowed.
  function hardFloor(): number {
    const fw = fitWidth();
    return fw > 0 ? Math.min(FIT_FLOOR, ABS_FLOOR / (fw / nativeW)) : FIT_FLOOR;
  }

  /**
   * The zoom at which the page's whole model extent fills PAGE_MARGIN of the visible
   * band, as a fit-multiplier, never below the hard stop. Infinity (no carve-out) when the
   * mounting view reports no extent: every tool but the Design editor, and a Design
   * document with no artboards and nothing outside its export box. Those keep exactly the
   * floor they always had. On a small page MIN_ABS is usually the lower of the two.
   *
   * The extent rides on the content answer (`ContentRect.extent`) in client coords at the
   * current transform, so its size at Fit is that size over `scale`. A wheel burst or a
   * touch pinch asks once and holds the answer until the gesture ends.
   */
  function pageFloor(): number {
    const held = burstHeld || pts.size >= 2;
    if (!held) heldPageFloor = null;
    else if (heldPageFloor !== null) return heldPageFloor;
    let floor = Number.POSITIVE_INFINITY;
    const e = opts?.contentRect?.()?.extent;
    if (e && e.w > 0 && e.h > 0) {
      const sr = burstBox ?? stageBox();
      if (sr.width > 0 && sr.height > 0) {
        floor = Math.max(hardFloor(), PAGE_MARGIN * Math.min(sr.width / (e.w / scale), sr.height / (e.h / scale)));
      }
    }
    if (held) heldPageFloor = floor;
    return floor;
  }

  // Zoom-IN ceiling as a fit-multiplier - the `scale` that renders at MAX_ABS× native
  // pixels, so the HUD tops out at a consistent ~1600% regardless of stage/canvas size
  // (MAX_ABS is an ABSOLUTE cap; the fit ratio varies, so a fixed multiplier wouldn't).
  // Never below 1, so a tiny canvas already shown large still zooms to at least Fit.
  function maxScale(): number {
    const fw = fitWidth();
    if (!(fw > 0)) return MAX_ABS;
    const fitAbs = fw / nativeW;
    return Math.max(1, MAX_ABS / fitAbs);
  }

  function isZoomed(): boolean { return Math.abs(scale - 1) > 0.001 || tx !== 0 || ty !== 0; }
  function isUserZoomed(): boolean { return isZoomed() && !contentFit; }
  function reset(): void { cancelGlide(); releaseBurstGeometry(); scale = 1; tx = 0; ty = 0; contentFit = false; contentFloor = 1; apply(); }

  /**
   * Fit the WORK, not the canvas (plan 179 C5).
   *
   * `r` is the union of the document's artboard pages and loose layers in CLIENT coords,
   * measured at the plain fit that has just been applied. A slide deck lays its artboards
   * out side by side on the pasteboard, so that union is several times the 1920x1080
   * export box: Fit used to frame the box and leave slides 2 and 3 off-screen with nothing
   * saying they existed. Framing the union instead makes "every artboard is visible" the
   * thing Fit guarantees, and it cuts both ways - a document whose artboards are SMALLER
   * than the canvas zooms in on them rather than showing acres of empty pasteboard.
   *
   * Not applied when the answer is within FIT_SNAP of the plain fit: the overwhelmingly
   * common single-artboard-is-the-export-frame document keeps exactly the fit it had.
   */
  function fitContent(r: StageRect, applyNow = true): void {
    const sr = stageBox();
    if (!(r.w > 0) || !(r.h > 0) || !(sr.width > 0) || !(sr.height > 0)) return;
    const want = FIT_MARGIN * Math.min(sr.width / r.w, sr.height / r.h);
    if (!(want > 0) || Math.abs(want - 1) <= FIT_SNAP) return;
    // Widen the zoom-out floor BEFORE focusRect clamps against it (see minScale).
    contentFloor = Math.min(1, Math.max(scale * want, hardFloor()));
    focusRectTarget(r.x, r.y, r.w, r.h, FIT_MARGIN);
    contentFit = true;             // focusRect cleared it; this framing is a fit, not a gesture
    if (applyNow) apply();
  }

  // "Fit" = clear any zoom/pan, then recompute the fit for the current layout
  // (so it accounts for e.g. the mobile sheet's current coverage). reset() first
  // so isZoomed() is false and onFit's fitCanvas isn't skipped. Then, in a document
  // that HAS artboards, frame all of them (fitContent). No artboards - or no provider,
  // which is every tool but the canvas editors - and this is byte-for-byte what Fit
  // has always been.
  function fit(options?: { animate?: boolean }): void {
    if (suspensions) { pendingFit = true; return; }
    const from: CameraPose = { scale, tx, ty };
    const animate = options?.animate !== false && shouldGlide();
    cancelGlide(false);
    releaseBurstGeometry();
    scale = 1; tx = 0; ty = 0; contentFit = false; contentFloor = 1;
    if (animate) writeTransform();
    else apply();
    onFit?.();
    const r = (compactTouch() ? opts?.activeRect?.() : null) ?? opts?.contentRect?.();
    if (r) fitContent(r, !animate);
    if (animate) {
      const target: CameraPose = { scale, tx, ty };
      startGlide(from, target);
    }
  }

  // Pan just enough to bring a client rect into a client viewport, keeping the zoom. A
  // caret that the soft keyboard would cover, and a selection a panel has just covered.
  function revealRect(rect: StageRect, viewport: StageRect): void {
    if (![rect.x, rect.y, rect.w, rect.h, viewport.x, viewport.y, viewport.w, viewport.h].every(Number.isFinite) || viewport.w <= 0 || viewport.h <= 0) return;
    cancelGlide();
    const dx = rect.x < viewport.x ? viewport.x - rect.x : rect.x + rect.w > viewport.x + viewport.w ? viewport.x + viewport.w - rect.x - rect.w : 0;
    const dy = rect.y < viewport.y ? viewport.y - rect.y : rect.y + rect.h > viewport.y + viewport.h ? viewport.y + viewport.h - rect.y - rect.h : 0;
    if (Math.abs(dx) < .5 && Math.abs(dy) < .5) return;
    captureOrigin(); tx += dx; ty += dy; contentFit = false; apply();
  }

  // A panel just covered part of the stage (Design's phone panel opening): bring the
  // selection, else the active artboard, else the whole work, into the band left.
  function revealSelection(): void {
    // Last, the canvas itself: a page strip (Record) has no artboards to ask about.
    const whole = (): StageRect => { const o = canvasEl?.getBoundingClientRect() ?? outerEl.getBoundingClientRect(); return { x: o.left, y: o.top, w: o.width, h: o.height }; };
    const r = opts?.selectionRect?.() ?? opts?.activeRect?.() ?? opts?.contentRect?.() ?? whole();
    if (!r || !(r.w > 0) || !(r.h > 0)) return;
    const sr = stageBox();
    const pad = 12;
    const view = { x: sr.left + pad, y: sr.top + pad, w: sr.width - 2 * pad, h: sr.height - 2 * pad };
    if (!(view.w > 0) || !(view.h > 0)) return;
    // The app moves the view here, not a person. A view that was a fit stays one, so the
    // next change of stage size frames the work again: unfolding a phone used to keep
    // the phone's framing, because this pan had marked the view as the person's own.
    const wasFit = !isUserZoomed();
    if (r.w > view.w || r.h > view.h) focusRect(r.x, r.y, r.w, r.h, SEL_MARGIN);
    else revealRect(r, view);
    if (wasFit) contentFit = true;
  }

  // Zoom to the current selection's AABB. Deliberately the same framing routine the
  // Artboards navigator gets, at its usual 85% - a selected box wants context around it,
  // where Fit-all wants the tightest honest gutter. Nothing selected = nothing to frame,
  // so the view is left exactly as it is rather than snapping somewhere arbitrary.
  function fitSelection(): void {
    const r = opts?.selectionRect?.();
    if (!r || !(r.w > 0) || !(r.h > 0)) return;
    focusRect(r.x, r.y, r.w, r.h, SEL_MARGIN);
  }

  // Zoom by `factor`, keeping the client point (fx, fy) pinned under the cursor.
  // Inside a held wheel burst the origin measured at its start still holds.
  function zoomAbout(factor: number, fx: number, fy: number, animate = false): void {
    if (!animate) {
      cancelGlide(false);
      if (!burstHeld) captureOrigin();
      const next = Math.max(minScale(), Math.min(maxScale(), scale * factor));
      if (next === scale) return;
      const r = next / scale;
      const lx = fx - originX, ly = fy - originY;
      tx = lx - (lx - tx) * r;
      ty = ly - (ly - ty) * r;
      scale = next;
      contentFit = false;   // a hand on the wheel/keys owns the view from here
      clampPan();
      apply();
      return;
    }
    const from: CameraPose = { scale, tx, ty };
    const base: CameraPose = glideTarget ?? from;
    if (!burstHeld) captureOrigin();
    const minS = minScale();
    const maxS = maxScale();
    const next = Math.max(minS, Math.min(maxS, base.scale * factor));
    if (next === base.scale) return;
    const r = next / base.scale;
    const lx = fx - originX, ly = fy - originY;
    scale = next;
    tx = lx - (lx - base.tx) * r;
    ty = ly - (ly - base.ty) * r;
    contentFit = false;
    clampPan();
    const target: CameraPose = { scale, tx, ty };
    startGlide(from, target);
  }

  function stageCentre(): Point {
    const sr = stageBox();
    return { x: (sr.left + sr.right) / 2, y: (sr.top + sr.bottom) / 2 };
  }

  // The point the `+` and `-` keys zoom about: the pointer while it rests over the visible
  // band of the stage, as a wheel zoom does, and the band's centre otherwise (no pointer,
  // a pointer over a docked column or the top bar, or a keyboard-only session).
  function keyZoomPoint(): Point {
    if (hoverPt) {
      const sr = stageBox();
      if (hoverPt.x >= sr.left && hoverPt.x <= sr.right && hoverPt.y >= sr.top && hoverPt.y <= sr.bottom) return hoverPt;
    }
    return stageCentre();
  }

  // Multiply the current zoom about the stage centre - the zoom buttons' verb, exported so
  // a button (the Design top bar's +/- pair) zooms about the centre rather than the pointer
  // resting on the button.
  function zoomBy(factor: number): void {
    const c = stageCentre();
    zoomAbout(factor, c.x, c.y, true);
  }

  // Zoom to an ABSOLUTE ratio of native pixels about the stage centre: the factor that
  // takes today's absScale() to `abs`. Clamped by zoomAbout like every other zoom, so a
  // menu offering 400% on a canvas that cannot reach it stops at the ceiling, not nowhere.
  function zoomTo(abs: number): void {
    const cur = glideTarget ? (fitWidth() * glideTarget.scale) / nativeW : absScale();
    if (!(cur > 0) || !(abs > 0)) return;
    zoomBy(abs / cur);
  }

  // Jump to true 100% (1 CSS px per export px) about the stage centre.
  function zoomActual(): void { zoomTo(1); }

  function focusRectTarget(cx: number, cy: number, cw: number, ch: number, margin: number): void {
    captureOrigin();
    const sr = stageBox();
    const fcx = cx + cw / 2;   // frame centre, client coords, at the CURRENT transform
    const fcy = cy + ch / 2;
    // Factor that makes the frame fill `margin` of the stage, letterboxed to its aspect.
    const want = margin * Math.min(sr.width / cw, sr.height / ch);
    const next = Math.max(minScale(), Math.min(maxScale(), scale * want));
    const r = next / scale;
    // Zoom about the frame centre (pin it), exactly like zoomAbout.
    const lx = fcx - originX, ly = fcy - originY;
    tx = lx - (lx - tx) * r;
    ty = ly - (ly - ty) * r;
    scale = next;
    contentFit = false;   // a framed artboard/selection is a chosen view; fitContent re-sets it
    // Centre the target in the visible band. A target may sit outside the wrapper,
    // so this explicit framing does not constrain its position to that wrapper.
    const sc = stageCentre();
    tx += sc.x - fcx;
    ty += sc.y - fcy;
  }

  // Zoom + pan so a CLIENT-space rect (an artboard's live on-screen box) fills `margin` of
  // the stage, centred. The Artboards navigator reads the frame element's getBoundingClientRect
  // and passes it through an `fc-focus-rect` event - client coords, deliberately, so this is
  // immune to how the canvas is sized (a frames tool's canvas overflows its nominal width
  // with pasteboard frames, so a native->screen scale derived from `nativeW` is wrong by the
  // pasteboard ratio). Clamped to the same min/max as every other zoom; clampPan keeps it
  // reachable.
  function focusRect(cx: number, cy: number, cw: number, ch: number, margin = SEL_MARGIN): void {
    if (!(cw > 0) || !(ch > 0)) return;
    const from: CameraPose = { scale, tx, ty };
    cancelGlide(false);
    focusRectTarget(cx, cy, cw, ch, margin);
    const target: CameraPose = { scale, tx, ty };
    startGlide(from, target);
  }

  // ── Touch / pen: pinch-zoom + drag-pan (mouse stays free for click-to-focus) ──
  const eventTime = (ts: number): number => (ts > 0 ? ts : performance.now());

  const recordPanSample = (x: number, y: number, at: number): void => {
    panSamples.push({ x, y, at });
    while (panSamples.length > 2 && at - panSamples[0]!.at > INERTIA_WINDOW_MS * 2) {
      panSamples.shift();
    }
  };

  const takePanInertia = (upAt: number): { vx: number; vy: number } | null => {
    const samples = panSamples.splice(0);
    if (samples.length < 2 || !shouldGlide()) return null;
    const last = samples[samples.length - 1]!;
    if (upAt < last.at || upAt - last.at > INERTIA_WINDOW_MS) return null;
    let first = samples[0]!;
    for (let i = samples.length - 2; i >= 0; i--) {
      if (upAt - samples[i]!.at > INERTIA_WINDOW_MS) break;
      first = samples[i]!;
    }
    const dt = last.at - first.at;
    if (!(dt > 0)) return null;
    let vx = (last.x - first.x) / dt;
    let vy = (last.y - first.y) / dt;
    const speed = Math.hypot(vx, vy);
    if (speed < INERTIA_MIN_SPEED) return null;
    if (speed > INERTIA_MAX_SPEED) {
      const k = INERTIA_MAX_SPEED / speed;
      vx *= k;
      vy *= k;
    }
    return { vx, vy };
  };

  const startPanGlide = (vx: number, vy: number): void => {
    const from: CameraPose = { scale, tx, ty };
    captureOrigin();
    tx = from.tx + vx * INERTIA_THROW_MS;
    ty = from.ty + vy * INERTIA_THROW_MS;
    contentFit = false;
    clampPan();
    const target: CameraPose = { scale, tx, ty };
    startGlide(from, target);
  };

  /** A lone finger's clean tap: a second one within 300 ms and 36 px toggles Fit and 2x. */
  const handleTouchTap = (x: number, y: number, at: number): void => {
    if (
      lastTap &&
      at >= lastTap.at &&
      at - lastTap.at < DOUBLE_TAP_MS &&
      Math.hypot(x - lastTap.x, y - lastTap.y) <= DOUBLE_TAP_RADIUS
    ) {
      lastTap = null;
      // Dismiss any inline stage field popover opened by the first tap and swallow
      // the second tap's trailing synthetic click so it cannot reopen over the zoom.
      const doc = stageEl.ownerDocument;
      for (const el of doc?.querySelectorAll('.canvas-input-popover') ?? []) {
        el.remove();
      }
      const win = doc?.defaultView;
      if (win) {
        let timer: ReturnType<typeof setTimeout> | null = null;
        const cleanup = (): void => {
          if (timer !== null) { clearTimeout(timer); timer = null; }
          win.removeEventListener('click', swallowClick, true);
        };
        const swallowClick = (ev: MouseEvent): void => {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          cleanup();
        };
        win.addEventListener('click', swallowClick, true);
        timer = setTimeout(cleanup, 350);
        if (typeof timer === 'object' && timer !== null && 'unref' in timer && typeof timer.unref === 'function') {
          timer.unref();
        }
      }
      if (isZoomed()) {
        fit();
      } else {
        const from: CameraPose = { scale, tx, ty };
        captureOrigin();
        const targetScale = Math.min(maxScale(), Math.max(scale * 2, 2));
        if (targetScale === scale) return;
        const r = targetScale / scale;
        const fx = x - originX;
        const fy = y - originY;
        scale = targetScale;
        tx = fx - (fx - from.tx) * r;
        ty = fy - (fy - from.ty) * r;
        contentFit = false;
        clampPan();
        const target: CameraPose = { scale, tx, ty };
        startGlide(from, target);
      }
      return;
    }
    lastTap = { x, y, at };
  };

  /** A finger joins: two make a pinch, one a pan. `tapAt` is the press time the
   *  double-tap reads, or null for a finger handed over after its press. */
  const touchDown = (id: number, x: number, y: number, tapAt: number | null): void => {
    cancelGlide();
    pts.set(id, { x, y });
    captureOrigin();
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinchDist = dist(a!, b!);
      lastMid   = mid(a!, b!);
      panPt     = null;
      pendingTap = null;
      lastTap = null;
      panSamples.length = 0;
      heldPageFloor = null;        // a new pinch measures the page afresh
    } else if (pts.size === 1) {
      panPt = { x, y };
      panSamples.length = 0;
      pendingTap = tapAt !== null ? { id, x, y, at: tapAt, moved: 0 } : null;
      if (isZoomed()) recordPanSample(x, y, tapAt ?? performance.now());
    }
  };
  // Fingers that went down on an element that handles its own presses. Their release is
  // not the stage's either: the settle check below would read "scale 1" as "back at fit"
  // and recentre a stage the person had panned.
  const ownedTouches = new Set<number>();
  stageEl.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    // A press on an element that handles its own presses (a 3-D canvas, the stage kit)
    // is not tracked: that finger never pans the stage and never makes half a pinch.
    if (ownsStageGestures(e.target)) { ownedTouches.add(e.pointerId); return; }
    touchDown(e.pointerId, e.clientX, e.clientY, eventTime(e.timeStamp));
  });
  // A finger the Design canvas kept for an object press, handed back when a second
  // finger makes the pair a view pinch (free-canvas `fc-touch-handoff`). Without it a
  // pinch that began on an object reached this stage as one finger, and panned.
  const onTouchHandoff = (event: Event): void => {
    const d = (event as CustomEvent<{ pointerId?: unknown; x?: unknown; y?: unknown }>).detail;
    if (typeof d?.pointerId !== 'number' || typeof d.x !== 'number' || typeof d.y !== 'number' || pts.has(d.pointerId)) return;
    touchDown(d.pointerId, d.x, d.y, null);
  };
  stageEl.addEventListener('fc-touch-handoff', onTouchHandoff);
  // A finger's tap on empty space that the Design canvas held as a grab zone press, and
  // let go as a tap (free-canvas `fc-touch-tap`): it never reached this stage as a press,
  // so it is counted here, at its press time, toward bidirectional double-tap zoom.
  const onTouchTap = (event: Event): void => {
    const d = (event as CustomEvent<{ at?: unknown; x?: unknown; y?: unknown }>).detail;
    if (typeof d?.at !== 'number' || pts.size) return;
    const c = stageCentre();
    const x = typeof d.x === 'number' && Number.isFinite(d.x) ? d.x : c.x;
    const y = typeof d.y === 'number' && Number.isFinite(d.y) ? d.y : c.y;
    handleTouchTap(x, y, eventTime(d.at));
  };
  stageEl.addEventListener('fc-touch-tap', onTouchTap);

  stageEl.addEventListener('pointermove', e => {
    const prevPt = pts.get(e.pointerId);
    if (!prevPt) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pts.size >= 2) {
      pendingTap = null;
      panSamples.length = 0;
      const [a, b] = [...pts.values()];
      const d = dist(a!, b!);
      const m = mid(a!, b!);
      motionStart();
      contentFit = false;                                             // fingers own the view now
      if (lastMid) { tx += m.x - lastMid.x; ty += m.y - lastMid.y; }  // two-finger pan
      // Pinch-zoom with a dead-zone: ignore small finger-spread wobble so a
      // two-finger PAN doesn't register as zoom. (Without this, every frame
      // applied a tiny zoom about the moving midpoint and the jitter compounded - 
      // "zooms like crazy" - while also fighting the pan so it felt sluggish.)
      // Hold pinchDist as the reference until we actually zoom, so a slow,
      // deliberate pinch still accumulates past the threshold and applies smoothly.
      if (pinchDist > 0 && Math.abs(d / pinchDist - 1) > PINCH_DEADZONE) {
        const next = Math.max(minScale(), Math.min(maxScale(), scale * (d / pinchDist)));
        const r = next / scale;
        const fx = m.x - originX, fy = m.y - originY;
        tx = fx - (fx - tx) * r;   // zoom about the pinch midpoint
        ty = fy - (fy - ty) * r;
        scale = next;
        pinchDist = d;             // reset the reference only when we actually zoom
      }
      lastMid = m;
      clampPan();
      apply();
      e.preventDefault();
    } else if (pts.size === 1) {
      if (pendingTap && pendingTap.id === e.pointerId) {
        pendingTap.moved += Math.hypot(e.clientX - prevPt.x, e.clientY - prevPt.y);
        if (pendingTap.moved > TAP_MOVE_LIMIT) {
          pendingTap = null;
          lastTap = null;
        }
      }
      if (isZoomed() && panPt) {
        motionStart();
        contentFit = false;
        tx += e.clientX - panPt.x;
        ty += e.clientY - panPt.y;
        panPt = { x: e.clientX, y: e.clientY };
        recordPanSample(e.clientX, e.clientY, eventTime(e.timeStamp));
        clampPan();
        apply();
        e.preventDefault();
      }
    }
  });

  const endTouch = (e: PointerEvent) => {
    // Mouse pointerups belong to the desktop pan path (endMouse below). Without
    // this guard - the pointerdown/move handlers have it, this one didn't - a
    // middle-drag PAN at Fit fell through to the settle check: pan never changes
    // `scale`, so "scale ≈ 1" read as "back at fit" and the release snapped the
    // canvas straight back to centre. The fit lock is released by the pan itself
    // (tx/ty ≠ 0 → isZoomed() → fitCanvas preserves the view); letting go of the
    // button must not re-engage it.
    if (e.pointerType === 'mouse') return;
    if (ownedTouches.delete(e.pointerId)) return;
    if (!pts.delete(e.pointerId)) return;
    const isCancel = e.type === 'pointercancel';
    if (pts.size < 2) { lastMid = null; pinchDist = 0; }
    if (pts.size === 1) {
      const [p] = [...pts.values()];
      panPt = { x: p!.x, y: p!.y };
      pendingTap = null;
      panSamples.length = 0;
      if (isZoomed()) recordPanSample(p!.x, p!.y, eventTime(e.timeStamp));
    } else if (pts.size === 0) {
      const tap = pendingTap;
      pendingTap = null;
      panPt = null;
      const upAt = eventTime(e.timeStamp);
      const flick = isCancel ? null : takePanInertia(upAt);
      if (isCancel) panSamples.length = 0;
      motionEnd();
      if (!isCancel && tap && tap.id === e.pointerId && tap.moved <= TAP_MOVE_LIMIT) {
        handleTouchTap(e.clientX, e.clientY, upAt);
      } else if (flick) {
        startPanGlide(flick.vx, flick.vy);
      } else if (Math.abs(scale - 1) <= 0.001 && Math.hypot(tx, ty) < 0.5) {
        // Settled back AT fit with no pan offset - clear the transform.
        reset();
      }
    }
  };
  stageEl.addEventListener('pointerup', endTouch);
  stageEl.addEventListener('pointercancel', endTouch);

  // Suppress native scroll/zoom on the stage so the gestures above own the touch.
  // Scoped here (not in CSS) so scrollable no-canvas tools keep normal touch scroll.
  stageEl.style.touchAction = 'none';
  // Touch WebKit also sends a pinch as gesture events, and the page itself may zoom, so
  // those are refused on the stage too. A fine pointer's are answered in the block below.
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (isTouch) for (const type of ['gesturestart', 'gesturechange'] as const) stageEl.addEventListener(type, e => e.preventDefault());

  // ── Desktop: trackpad-native zoom/pan + a Fit/% HUD + keyboard shortcuts ──────
  let hud: ZoomHud | null = null;

  // The HUD's "zoomed" state is what it says on the tin - the view is somewhere the USER
  // put it - so a Fit-all reads as not-zoomed: it IS the fit. In a document with no
  // artboards the two are the same predicate, so this is inert for every other tool.
  function syncHud(): void {
    hud?.setZoomed(isUserZoomed());
  }

  const onKeyDown = (e: KeyboardEvent) => {
    // CHORDS BELONG TO THE BROWSER. Cmd/Ctrl+= and Cmd/Ctrl+- are the browser's
    // whole-UI zoom (Cmd/Ctrl+0 its reset), and this handler used to catch their
    // bare `key` values ('=', '-', '0') and preventDefault them - so native page
    // zoom could never fire on any canvas tool. Canvas zoom answers only the bare
    // keys and their Shift siblings ('+' is Shift+'=' and '_' is Shift+'-' on
    // most layouts); the moment Meta/Ctrl/Alt is down the key is the browser's,
    // the same rule timeline-panel.ts's onKey applies to its bindings.
    // The desktop shell now answers those chords itself (plans/202 WP4.1). A wry
    // webview ships no page-zoom UI, so Cmd/Ctrl += - 0 used to fall through to
    // nothing there; the View > Zoom menu items in
    // shells/tauri-desktop/src-tauri/src/menu.rs carry the accelerators and call
    // bridge-overrides/zoom.ts, which drives WebviewWindow.setZoom under the
    // core:webview:allow-set-webview-zoom capability, clamps to 0.5-3 and saves
    // the factor in the profile. The mobile shell still has no zoom hook. Nothing
    // changes here either way: the chords stay the host's, and this handler must
    // never re-capture them.
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    // Focused controls own their activation keys, including Space on disclosures. A box on
    // the canvas is the exception: it takes focus as a role="button" when it is selected,
    // but it has no activation key of its own, so Space-pan and the zoom keys still apply.
    // The view chords (Shift+1, Shift+2, Shift+0) are no control's activation keys, so a
    // control on the stage itself, such as an artboard title just clicked, lets them through.
    const control = deepActiveElement()?.closest('button, summary, a[href], [role="button"], [role="slider"]');
    const viewChord = e.shiftKey && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit0');
    if (control && !(control.hasAttribute('data-box-id') && canvasEl?.contains(control))
      && !(viewChord && stageEl.contains(control))) return;
    if (e.code === 'Space' && !isTyping()) { e.preventDefault(); spaceDown = true; stageEl.classList.add('is-grabbable'); return; }
    if (isTyping()) return;
    // Shift+1 / Shift+2 are matched on `code`, not `key`: the shifted digits are '!' and
    // '@' on a US layout and something else on every other, while Digit1/Digit2 name the
    // physical key on all of them. The bare keys above stay on `key` - they are unshifted,
    // so the two readings agree there, and the existing bindings are not worth churning.
    // Shift+0 is 100% on the same terms (Figma's chord). On a layout where Shift+0 types
    // '0' or '=' this takes precedence over those bare readings, exactly as Shift+1 does.
    if (e.shiftKey && e.code === 'Digit1')   fit();                                              // Fit all
    else if (e.shiftKey && e.code === 'Digit2') fitSelection();                                  // Zoom to selection
    else if (e.shiftKey && e.code === 'Digit0') zoomActual();                                    // 100%
    else if (e.key === '0')                  fit();                                              // Fit
    else if (e.key === '1')                  zoomActual();                                       // 100%
    else if (e.key === '+' || e.key === '=') { const c = keyZoomPoint(); zoomAbout(1.25, c.x, c.y, true); }
    else if (e.key === '-' || e.key === '_') { const c = keyZoomPoint(); zoomAbout(0.8,  c.x, c.y, true); }
    else return;
    e.preventDefault();
  };
  const onKeyUp = (e: KeyboardEvent) => { if (e.code === 'Space') { spaceDown = false; stageEl.classList.remove('is-grabbable'); } };

  // Zoom HUD (−  [NN%]  +  Fit) - created for EVERY pointer type. On touch it's the
  // primary way to snap to exact zoom levels and Fit (a pinch is imprecise); on
  // desktop it complements the trackpad/keyboard. The desktop-only wheel, mouse-pan
  // and keyboard wiring stays gated behind !isTouch further below.
  //
  // `opts.hud === false` (the Design editor, whose top bar carries the same verbs) builds
  // NOTHING here: no node on the stage, no adopted theme/sound/profile controls, no edge
  // dock. Everything below this block is guarded on `hudEl`, and every gesture path is
  // outside it, so a HUD-less stage still pinches, wheels, space-pans and answers the keys.
  // Editor layout still BUILDS the HUD - it is the dock column's compact bar there -
  // so it overrides `hud: false`; what changes is where it lives (see paintHudVisible).
  const editorLayout = !!opts?.editorLayout;
  // Ordinary canvas tools that consolidate the HUD into the one right column too (but keep
  // the floating pill visible when undocked - they have no top bar to carry zoom). The two
  // flags share the autoDock/onDockChange wiring; only paintHudVisible stays editor-only.
  const followSidebar = editorLayout || !!opts?.autoDockHud;
  const hudEl = (opts?.hud === false && !editorLayout) ? null : document.createElement('div');
  if (hudEl) {
    // The editor's pill is the dock column's compact bar, not a floating canvas pill: it
    // takes the avatar on loan from the top bar, so the
    // fold-anchor dressing (the enlarged avatar, ordered first) must not apply to it.
    // The modifier is what editor.css keys those two exceptions on.
    hudEl.className = editorLayout ? 'stage-nav stage-nav--editor' : 'stage-nav';
    // The canvas-keyboard opt-out, the same statement the Design top bar, the right edge
    // dock and the navigator make. This pill sits OVER the canvas with eight focusable
    // buttons (mark, fit, ±, theme, sound, avatar), and the canvas editor binds its
    // bare-key verbs on `window` - so Delete pressed on "Zoom in" deleted the selected
    // box and the arrows nudged it. Docked in the column the pill inherited the marker
    // from the column; floating (a dragged-out pill, a touch device, any window under
    // 640px where the dock does not exist) it carried none.
    hudEl.setAttribute('data-canvas-keys', 'off');
    // Hidden for the duration of a live-capture take: the HUD hovers over the stage,
    // and the element-crop recording tiers capture anything inside the stage box.
    // The rule ships in live-capture.ts's injected <style>, scoped to the take.
    hudEl.setAttribute('data-live-hide', '');
    stageEl.appendChild(hudEl);
    // Dock the theme cycle + sound toggles and the profile avatar at the end of the
    // HUD (a hairline separator sets them apart from the zoom controls), so every canvas
    // tool carries theme/sound/profile without cluttering the sidebar. Profile sits last
    // (right of the sound/mute toggle).
    //
    // In editor layout the HUD is hidden while it floats and docks whole into the
    // right sidebar's compact bar. There is ONE avatar node in that layout and the top
    // bar holds it while nothing is docked, so it arrives here by handover rather than
    // at build time: the top bar moves it into `profileHome()` (this pill) when the
    // column takes the zoom controls and takes it back when the column gives them up
    // (design-topbar syncDock). That is what keeps exactly one avatar on screen - never
    // a second one over the bar's Export button, and never none at all (Andy's
    // screenshots, 2026-09-02 and 09-03).
    const extras = [themeToggle, soundToggle, profileToggle]
      .filter((el): el is HTMLElement => !!el);
    hud = mountZoomHud(hudEl, {
      ariaLabel: 'Zoom',
      // editor.css's mobile stacked-order rules key off the literal `data-nav`
      // attribute (`.stage-nav [data-nav="in"]` etc.) - opt into it explicitly;
      // every other caller gets the component's private, collision-proof default.
      navAttr: 'data-nav',
      classes: { btn: 'stage-nav-btn', pct: 'stage-nav-pct', fit: 'stage-nav-fit', sep: 'stage-nav-sep' },
      // No percent readout (it doubled as a Fit/100% toggle, reading as a second Fit
      // control); a single Fit button sits BETWEEN − and + as the reset, shown as an
      // icon. True 100% still lives on the keyboard (`1`); double-tap still fits.
      noReadout: true,
      fitPosition: 'middle',
      onZoom: (dir) => { const c = stageCentre(); zoomAbout(dir > 0 ? 1.25 : 0.8, c.x, c.y, true); },
      onFit: fit,
      outAriaLabel: 'Zoom out',
      inAriaLabel: 'Zoom in',
      fitAriaLabel: 'Fit to window',
      fitTitle: 'Fit to window',
      fitContent: icon('resize'),
      extras,
    });
  }

  // #3: fold the zoom/theme/sound controls behind the lolly swirl so a cluttered tool
  // canvas becomes one unobtrusive anchor. Collapsed by default (persisted per device);
  // a LONG-PRESS on the swirl toggles the fold, while a short TAP still opens the profile
  // menu (kept behaving as it was). The swirl is enlarged + ordered first in editor.css.
  // The fold hides everything but the swirl (`.stage-nav.is-collapsed > :not(.profile-link)`),
  // so it needs the avatar to fold BEHIND. In editor layout the avatar is only on loan
  // from the top bar (see profileHome) and is gone from this pill whenever the column
  // gives the zoom controls up, so the anchor cannot be relied on and a fold would leave
  // an empty pill in the dock column. Neither the start state nor the gesture is offered
  // there - the block below is skipped, so the avatar keeps its plain click.
  const COLLAPSE_KEY = 'lolly:stage-nav-collapsed';
  const startCollapsed = (() => { try { return localStorage.getItem(COLLAPSE_KEY) !== '0'; } catch { return true; } })();
  if (startCollapsed && !editorLayout) hudEl?.classList.add('is-collapsed');
  const profileEl = hudEl?.querySelector<HTMLElement>('.stage-nav-profile') ?? null;
  if (profileEl && hudEl && !editorLayout) {
    // iOS fires a native long-press callout/context menu that would fight the hold-to-fold
    // gesture (and pop text/image selection). Suppress it on the anchor only.
    profileEl.style.touchAction = 'none';
    profileEl.addEventListener('contextmenu', (e) => e.preventDefault());
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let held = false;
    const clearHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
    profileEl.addEventListener('pointerdown', () => {
      held = false;
      clearHold();
      holdTimer = setTimeout(() => {
        held = true;
        const collapsed = hudEl.classList.toggle('is-collapsed');
        try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* best-effort */ }
      }, 450);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) profileEl.addEventListener(ev, clearHold);
    // A hold ends in a click; swallow it so the profile menu / #/profile nav doesn't fire too.
    profileEl.addEventListener('click', (e) => {
      if (held) { e.preventDefault(); e.stopImmediatePropagation(); held = false; }
    }, true);
  }

  // ── Drag the HUD (by its grip) to reposition it over the canvas, or onto the
  //    inline-end edge to dock it into the desktop dock column (lib/edge-dock.ts),
  //    exactly like the export/player panels. Desktop only: the dock does not exist
  //    below the mobile breakpoint, and the vertical touch capsule stays put. State
  //    (floated position, or docked) persists per this device. ──────────────────────
  const HUD_STATE_KEY = 'lolly:stage-nav-dock';
  const HUD_DRAG_THRESHOLD = 4;   // px travel before a press counts as a drag
  let hudDragCleanup: (() => void) | null = null;
  /** setupHudDrag's own dock verb, published so the auto-dock below spends the same one. */
  let hudDockEdge: (() => void) | null = null;
  /** A deliberate drag OUT of the column, for this session: the auto-dock stands down. */
  let hudUserUndocked = false;

  type HudState = { mode?: 'edge'; left?: number; top?: number };
  const loadHudState = (): HudState => {
    try { return (JSON.parse(localStorage.getItem(HUD_STATE_KEY) || 'null') as HudState) || {}; }
    catch { return {}; }
  };
  const saveHudState = (s: HudState): void => {
    try { localStorage.setItem(HUD_STATE_KEY, JSON.stringify(s)); } catch { /* best-effort */ }
  };

  function setupHudDrag(hudEl: HTMLElement): () => void {
    // The pill is all buttons, so a dedicated grip is the drag surface (the rest keeps
    // clicking through to zoom). It rides along in the mobile stacked capsule too.
    const grip = document.createElement('div');
    grip.className = 'stage-nav-grip';
    grip.setAttribute('aria-hidden', 'true');
    setGlyph(grip, icon('grip', { filled: true }));
    hudEl.prepend(grip);

    // No wobble spring here (unlike the URL gauge): docking re-parents the HUD into the
    // dock column mid-drag, which orphans the wobble's GPU layer as a stuck ghost. The
    // drag itself needs no spring.

    // Stage-relative bounds (the HUD is position:absolute in #tool-stage), matching the
    // URL gauge's offsetLeft/offsetParent model, so a drag can never leave it off-screen.
    const bounds = (): { maxL: number; maxT: number } => {
      const par = (hudEl.offsetParent as HTMLElement | null);
      const pw = par?.clientWidth ?? stageEl.clientWidth;
      const ph = par?.clientHeight ?? stageEl.clientHeight;
      return { maxL: Math.max(4, pw - hudEl.offsetWidth - 4), maxT: Math.max(4, ph - hudEl.offsetHeight - 4) };
    };

    // Float the HUD at an explicit stage-relative position (or clear back to the CSS
    // default top-right when no coords are given, e.g. after undocking).
    const applyFloat = (left?: number, top?: number): void => {
      hudEl.removeAttribute('data-docked');
      if (typeof left === 'number' && typeof top === 'number') {
        const { maxL, maxT } = bounds();
        hudEl.style.right = 'auto';
        hudEl.style.left = `${Math.min(Math.max(left, 4), maxL)}px`;
        hudEl.style.top = `${Math.min(Math.max(top, 4), maxT)}px`;
      } else {
        hudEl.style.left = hudEl.style.top = hudEl.style.right = '';
      }
    };

    // edge-dock moved the HUD back into the stage (drag-out, or the mobile-breakpoint
    // guard): just restore its float look. Persistence is driven by the user gesture
    // (onUp / dockEdge), NOT here, so a breakpoint bounce doesn't wipe the 'edge' pref.
    const onUndock = (): void => { applyFloat(); paintHudVisible(); };

    const dockEdge = (): void => {
      if (!requestDock('zoom', hudEl, { compact: true, onRelease: onUndock, icon: icon('resize'), label: t('Zoom') })) return;
      hudEl.setAttribute('data-docked', '');
      hudEl.hidden = false;                 // in the column it is always shown
      hudEl.style.left = hudEl.style.top = hudEl.style.right = '';
      hudUserUndocked = false;              // back in the column by choice
      saveHudState({ mode: 'edge' });
    };
    hudDockEdge = dockEdge;

    let dragging = false, moved = false, sx = 0, sy = 0, bl = 0, bt = 0;
    const onMove = (e: PointerEvent): void => {
      if (!dragging) return;
      if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > HUD_DRAG_THRESHOLD) moved = true;
      if (!moved) return;
      // Grabbing a docked HUD drags it out; re-baseline so it continues from the pointer
      // (its stage-relative home) rather than jumping by the dock's body-level coords.
      // The flag goes up BEFORE the release, or the auto-dock would hear the change and
      // put the bar straight back in the column mid-drag.
      if (isDocked('zoom')) {
        hudUserUndocked = true;
        releaseDock('zoom');
        sx = e.clientX; sy = e.clientY; bl = hudEl.offsetLeft; bt = hudEl.offsetTop;
      }
      const dx = e.clientX - sx, dy = e.clientY - sy;
      const { maxL, maxT } = bounds();
      hudEl.style.right = 'auto';
      hudEl.style.left = `${Math.min(Math.max(bl + dx, 4), maxL)}px`;
      hudEl.style.top = `${Math.min(Math.max(bt + dy, 4), maxT)}px`;
      edgeDockPreview(edgeDockHitTest(e.clientX));   // light the drop zone near the edge
    };
    const onUp = (e: PointerEvent): void => {
      if (!dragging) return;
      dragging = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      edgeDockPreview(false);
      if (!moved) return;
      if (edgeDockHitTest(e.clientX)) dockEdge();
      else saveHudState({ left: hudEl.offsetLeft, top: hudEl.offsetTop });
    };
    const onDown = (e: PointerEvent): void => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      dragging = true; moved = false;
      sx = e.clientX; sy = e.clientY;
      bl = hudEl.offsetLeft; bt = hudEl.offsetTop;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };
    grip.addEventListener('pointerdown', onDown);

    // Restore last session's placement. When the HUD follows the sidebar (editor layout,
    // or an ordinary canvas tool with autoDockHud) the column decides instead (autoDock
    // below): docking the bar there while the sidebar holds no panel would reserve a slice
    // of the canvas for a row of zoom buttons and nothing else.
    const saved = loadHudState();
    if (saved.mode === 'edge' && edgeDockAvailable() && !followSidebar) dockEdge();
    else if (typeof saved.left === 'number' && typeof saved.top === 'number') applyFloat(saved.left, saved.top);

    return () => {
      grip.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      edgeDockPreview(false);
      hudDockEdge = null;
      if (isDocked('zoom')) releaseDock('zoom');   // return the HUD to the stage before teardown removes it
    };
  }

  /**
   * Editor layout: the pill is HIDDEN while it is out of the sidebar, because the top bar
   * carries the same verbs there and two zoom controls on one stage is one too many. Shown
   * again the moment it is docked - or when the user has deliberately pulled it out, which
   * is them asking for the floating pill. Every other layout keeps the pill it always had.
   */
  function paintHudVisible(): void {
    if (!hudEl || !editorLayout) return;
    const dockable = !!hudDockEdge && edgeDockAvailable();
    hudEl.hidden = dockable && !isDocked('zoom') && !hudUserUndocked;
  }

  /**
   * Follow the one right sidebar: while it holds a full panel the zoom controls ride in
   * it as the compact bar, and when it empties they leave with it. A hand-dragged pill
   * (hudUserUndocked) is left alone for the rest of the session.
   */
  function autoDock(): void {
    if (!hudEl || !followSidebar) return;
    const wanted = dockedFullCount() > 0;
    if (wanted && !isDocked('zoom') && !hudUserUndocked) hudDockEdge?.();
    else if (!wanted && isDocked('zoom')) releaseDock('zoom');
    paintHudVisible();
  }
  const offDockChange = followSidebar ? onDockChange(() => autoDock()) : null;

  if (!isTouch) {
    if (hudEl) hudDragCleanup = setupHudDrag(hudEl);
    // Now that the dock verb exists, take the sidebar's current state into account: a
    // panel may already be docked (the inspector opens from a device preference).
    autoDock();

    // Cmd/Ctrl-wheel (and trackpad pinch, which the browser delivers as ctrl+wheel)
    // zooms about the cursor; a plain wheel pans, but only once zoomed in (nothing
    // to pan at Fit). passive:false so we can preventDefault the page zoom/scroll.
    //
    // A plain wheel over a menu or panel that floats on the stage is that surface's
    // own scroll, not a pan. They are children of the stage, so their wheel reaches this
    // listener too, and panning under them cancelled the scroll: the tail of a long context menu
    // (the stacking-order and align grids) could not be reached at all. The tool rail is one
    // of them: in a short window it scrolls, and a pan stole the wheel from Invite and the swatch.
    // The pinch curve itself (gain and acceleration) is pinchLogZoom, above.
    const pinch = createPinchTracker();
    let gesturing = false, gestureScale = 1;
    stageEl.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        if (gesturing) return; // Safari's gesture events below are already zooming
        cancelGlide(false);
        holdForWheel();
        const step = isNotchedWheel(e) ? notchLogZoom(e) : pinchLogZoom(pinch, e.deltaY, e.timeStamp);
        zoomAbout(Math.exp(step), e.clientX, e.clientY);
      } else if ((e.target as Element | null)?.closest?.(STAGE_FLOATING_SURFACES) || ownsStageGestures(e.target)) {
        // A floating surface scrolls, and an element that handles its own wheel (a 3-D
        // canvas zooming its camera) keeps it: neither is a pan.
        return;
      } else if (isZoomed() || opts?.editorLayout) {
        e.preventDefault();
        cancelGlide(false);
        holdForWheel();
        contentFit = false;
        tx -= e.deltaX; ty -= e.deltaY;
        clampPan(); apply();
      }
    }, { passive: false });

    // Safari, and the WebKit view the macOS desktop app runs in, send a trackpad pinch as
    // gesturestart/gesturechange/gestureend with a cumulative `scale`, not as ctrl+wheel.
    // Left alone, that pinch zoomed the whole page instead of the canvas. Each change is
    // converted to ctrl+wheel units and spends the same curve. Only on a fine pointer
    // (this block): touch Safari sends these alongside the touches the pointer handlers
    // above already pinch with, and answering both would zoom twice.
    type PinchGesture = Event & { scale?: number; clientX?: number; clientY?: number };
    stageEl.addEventListener('gesturestart', e => {
      e.preventDefault();
      cancelGlide();
      gesturing = pts.size < 2;
      gestureScale = 1;
    });
    stageEl.addEventListener('gesturechange', e => {
      e.preventDefault();
      const g = e as PinchGesture;
      if (!gesturing || !(g.scale! > 0)) return;
      const raw = -PINCH_UNITS * Math.log(g.scale! / gestureScale);
      gestureScale = g.scale!;
      holdForWheel();
      const c = typeof g.clientX === 'number' && typeof g.clientY === 'number' ? { x: g.clientX, y: g.clientY } : stageCentre();
      zoomAbout(Math.exp(pinchLogZoom(pinch, raw, e.timeStamp)), c.x, c.y);
    });
    // The fingers are off the trackpad, so the burst is over now rather than 150 ms later.
    stageEl.addEventListener('gestureend', e => { e.preventDefault(); gesturing = false; releaseBurstGeometry(); });

    // Pan with middle-drag or Space+left-drag; plain left-clicks stay free so the
    // canvas click-to-focus behaviour keeps working.
    stageEl.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return;
      if (!(e.button === 1 || (e.button === 0 && spaceDown))) return;
      if (ownsStageGestures(e.target)) return;
      e.preventDefault();
      cancelGlide();
      stageEl.setPointerCapture(e.pointerId);
      mousePanPt = { x: e.clientX, y: e.clientY };
      stageEl.classList.add('is-grabbing');
    });
    stageEl.addEventListener('pointermove', e => {
      if (!mousePanPt || e.pointerType !== 'mouse') return;
      holdBurstGeometry();
      motionStart();
      contentFit = false;
      tx += e.clientX - mousePanPt.x;
      ty += e.clientY - mousePanPt.y;
      mousePanPt = { x: e.clientX, y: e.clientY };
      clampPan(); apply();
    });
    const endMouse = () => {
      if (!mousePanPt) return;
      mousePanPt = null;
      releaseBurstGeometry();
      stageEl.classList.remove('is-grabbing');
      if (!isZoomed()) reset();
    };
    stageEl.addEventListener('pointerup', endMouse);
    stageEl.addEventListener('pointercancel', endMouse);

    // Remember where the pointer rests for the + and - keys (keyZoomPoint). A pointer over
    // a menu or panel that floats on the stage is not pointing at the artwork.
    stageEl.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      hoverPt = (e.target as Element | null)?.closest?.(STAGE_FLOATING_SURFACES) ? null : { x: e.clientX, y: e.clientY };
    });
    stageEl.addEventListener('pointerleave', () => { hoverPt = null; });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  let textFocusView:{scale:number;tx:number;ty:number;contentFit:boolean;contentFloor:number}|undefined;
  const onTextFocus=(event:Event)=>{const active=(event as CustomEvent<{active:boolean}>).detail?.active;if(active){cancelGlide();textFocusView??={scale,tx,ty,contentFit,contentFloor};}else if(textFocusView){cancelGlide();({scale,tx,ty,contentFit,contentFloor}=textFocusView);textFocusView=undefined;captureOrigin();apply();}};
  stageEl.addEventListener('fc-text-focus',onTextFocus);
  stageEl.addEventListener('fc-reveal-selection', revealSelection);
  syncHud();

  // A layout change under a held burst releases it, so the next event measures afresh.
  const onLayoutChange = (): void => releaseBurstGeometry();
  window.addEventListener('resize', onLayoutChange);
  canvasEl?.addEventListener('canvas-resize', onLayoutChange);
  const stageRo = typeof ResizeObserver === 'function' ? new ResizeObserver(onLayoutChange) : null;
  stageRo?.observe(stageEl);

  function destroy(): void {
    destroyed = true;
    cancelGlide();
    stageEl.removeEventListener('fc-text-focus',onTextFocus);
    stageEl.removeEventListener('fc-reveal-selection', revealSelection);
    stageEl.removeEventListener('fc-touch-handoff', onTouchHandoff);
    stageEl.removeEventListener('fc-touch-tap', onTouchTap);
    window.removeEventListener('resize', onLayoutChange);
    canvasEl?.removeEventListener('canvas-resize', onLayoutChange);
    stageRo?.disconnect();
    releaseBurstGeometry();
    if (zoomNotifyRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(zoomNotifyRaf);
    zoomNotifyPending = false;
    zoomNotifyRaf = 0;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    offDockChange?.();    // before the undock below, so the auto-dock can't answer its own release
    hudDragCleanup?.();   // undock (return the HUD to the stage) + drop drag listeners first
    hud?.destroy();
    hudEl?.remove();
    zoomListeners.clear();
    motionListeners.clear();
  }

  return {
    viewState: () => glideTarget
      ? { scale: glideTarget.scale, x: glideTarget.tx, y: glideTarget.ty }
      : { scale, x: tx, y: ty },
    applyView(state) {
      if (![state.scale, state.x, state.y].every(Number.isFinite) || state.scale < .01 || state.scale > 1000 || Math.abs(state.x) > 1e7 || Math.abs(state.y) > 1e7) return;
      cancelGlide();
      scale = state.scale; tx = state.x; ty = state.y; contentFit = false; apply();
    },
    preserveView() {
      const saved = glideTarget
        ? { scale: glideTarget.scale, tx: glideTarget.tx, ty: glideTarget.ty, contentFit, contentFloor }
        : { scale, tx, ty, contentFit, contentFloor };
      let restored = false;
      return () => {
        if (restored || destroyed) return;
        restored = true;
        reset(); onFit?.();
        ({ scale, tx, ty, contentFit, contentFloor } = saved);
        apply();
      };
    },
    suspend() {
      suspensions++;
      cancelGlide(false);
      motionEnd();   // a capture never runs with the stage marked as moving
      let released = false;
      return () => {
        if (released) return;
        released = true;
        if (--suspensions || destroyed) return;
        const refit = pendingFit, repaint = pendingApply;
        pendingFit = pendingApply = false;
        if (refit) fit();
        else if (repaint) apply();
      };
    },
    isSuspended: () => suspensions > 0,
    onMotion(start, end) {
      const listener = { start, end };
      motionListeners.add(listener);
      if (moving) { try { start(); } catch { /* see motionStart */ } }
      return () => {
        if (!motionListeners.delete(listener) || !moving) return;
        try { end(); } catch { /* see motionStart */ }
      };
    },
    reset, isZoomed, isUserZoomed, sync: syncHud, fit, fitSelection, focusRect,
    revealRect,
    revealSelection,
    zoomBy, zoomTo, actual: absScale,
    // Called back once immediately so a fresh readout paints the current view rather than
    // waiting for the first gesture (the bar mounts before anything has been zoomed).
    subscribe: (cb) => { zoomListeners.add(cb); try { cb(absScale()); } catch { /* see apply() */ } return () => { zoomListeners.delete(cb); }; },
    profileHome: () => hudEl,
    destroy,
  };
}
