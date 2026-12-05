// SPDX-License-Identifier: MPL-2.0
/**
 * free-canvas: pointer and touch gestures - press, drag, resize, rubber band, snapping guides.
 *
 * Every function takes the shared `fc: FcCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `fc.<module>.<fn>`. Extracted verbatim
 * from initFreeCanvas() by scripts/split-closure.ts.
 */
import { boxAABB, boxRect, createCanvasSnapIndex, filterMarqueeFrames, moveBoxes, normAngle, normDragRect, num, rectCentre, resizeRect, rotateGroup, seedBox, selectionAABB, snapMove, snapPoint, withRect } from '../free-canvas-math.ts';
import type { AABB as MathAABB, Box, CanvasSnapIndex, Rect as MathRect } from '../free-canvas-math.ts';
import { pickMarquee, pickTopmost } from '../canvas-scene.ts';
import { boxOutlineKind } from '../vector-ops.ts';
import { closesOnClick, convertKind, dragHandle, frameToLocal, kindReadsHandles, lowerAuthored, moveNodes, nearestOnPath, nodeAt, pullHandles } from '../free-canvas-pen.ts';
import { announce } from '../../a11y.ts';
import { isTypingTarget } from '../../lib/typing-target.ts';
import { beginCanvasFeedback, finishCanvasFeedback, cancelCanvasFeedback } from '../../lib/canvas-feedback.ts';
import { t } from '../../i18n.ts';
import { designHierarchyAncestors, designHierarchyFlags, designHierarchyIndex, designStrokeOutset } from '@lolly/engine';
import { boxTransformCss, handleDragPoint, rectsChanged, rotateSnap, transformRules, uniformResize, type BoxPose } from '../free-canvas-transform.ts';
import { SNAP_PX, boolOf, gesturePointers, ownsPointer } from './shared.ts';
import type { AABB, GRotateGesture, GScaleGesture, Gesture, GestureInit, GesturePointer, HandleName, Point, Rect } from './shared.ts';
import { bindOp, type FcCtx } from './context.ts';
import { beginCanvasGesture, canvasGestureReady, finishCanvasGesture, flushCanvasPreview, previewCanvasRect } from './collaboration.ts';

// ── pointer gestures on the canvas ───────────────────────────────────────────
export function beginGesture(fc: FcCtx, e: PointerEvent, g: GestureInit): void {
  if (fc.opts?.canEdit?.() === false && g.type !== 'marquee' || fc.layout && !fc.layout.gestureReady(g.type)) return;
  const { canvasEl } = fc;
  try {
    canvasEl.setPointerCapture(e.pointerId);
  } catch {
    /* older browsers */
  }
  fc.gesture = {
    ...g,
    snapIndex: undefined,
    pointerId: e.pointerId,
    startClient: { x: e.clientX, y: e.clientY },
  } as Gesture;
  fc.edges.setHoverEdge(null); // drop any hover highlight/cursor when a drag begins
  fc.zones?.holdCursor(); // a transform shows its cursor for the whole drag
  document.body.classList.add('fc-manipulating');
  fc.textEdit.setFramesClipped(false);
  fc.frameOffCache = new Map(); // frame offsets are stable during a drag - cache to avoid per-move reflow
  if (REAPPLY_TYPES.has(g.type)) armModifierKeys(fc);
  beginCanvasGesture(fc);
}
/** The gesture's snap index over its `others`, built on the first frame that snaps. */
export function gestureSnapIndex(fc: FcCtx): CanvasSnapIndex | null {
  const gesture = fc.gesture;
  if (!gesture || gesture.type !== 'create' && gesture.type !== 'move' && gesture.type !== 'resize' && gesture.type !== 'gscale') return null;
  if (gesture.snapIndex === undefined) gesture.snapIndex = createCanvasSnapIndex(gesture.others, fc.helpers.canvasWH());
  return gesture.snapIndex;
}
export function endGesture(fc: FcCtx, committed = false): void {
  finishCanvasGesture(fc, committed);
  // After the cancel restore above, which writes through applyLiveRect: the live rects
  // describe this gesture only, and every reader falls back to the DOM and the model.
  fc.liveRects?.clear();
  fc.selectionTransform?.hideLabel();
  fc.gestureKeysOff?.();
  fc.gestureKeysOff = null;
  const { rubber, stageEl } = fc;
  document.body.classList.remove('fc-manipulating');
  delete stageEl.dataset.fcDragging;
  fc.gesture = null;
  rubber.hidden = true;
  // The camera HUD and its mode cursor die WITH the gesture, whichever way it ended -
  // committed, cancelled, or a click that never moved. This one teardown covers every
  // exit path, so no branch has to remember to clear them.
  fc.stage.hideCamHud();
  stageEl.style.cursor = '';
  fc.zones?.releaseCursor();
  clearGuides(fc);
  fc.textEdit.setFramesClipped(true);
  fc.frameOffCache = null; // release the gesture-scoped frame-offset cache
  // The ctx bar's live state dies WITH the gesture: the frozen placement, the cached
  // chrome rects, and - the visible one - the drag readout. Its values come from
  // `liveRects`, so without a repaint of its own the bar keeps showing the coordinates
  // the pointer left behind until the tool's own re-render arrives, which is a second or
  // more away and outlives things as unrelated as a playhead scrub. `commit()` writes
  // the model synchronously, so the frame after this one reads the settled numbers.
  fc.ctxFrozen = null;
  fc.ctxBlockers = null;
  if (!fc.disposed)
    requestAnimationFrame(() => {
      if (!fc.disposed && !fc.gesture) fc.chromeSync.renderChrome();
    });
}
export function cancelGesture(fc: FcCtx): void {
  cancelCanvasFeedback(fc.runtime, 'pointer-commit');
  cancelCanvasFeedback(fc.runtime, 'pointer-preview');
  if (fc.moveRaf) cancelAnimationFrame(fc.moveRaf);
  fc.moveRaf = 0; fc.pendingMove = null;
  for (const pointer of fc.gesture ? gesturePointers(fc.gesture) : []) {
    try { fc.canvasEl.releasePointerCapture(pointer); } catch { /* capture already lost */ }
  }
  fc.connectors.endLiveConnectors();
  if (fc.gesture?.type === 'pencil') fc.pencil.cancel();
  endGesture(fc); fc.chromeSync.renderChrome();
}
export function onDblClick(fc: FcCtx, e: MouseEvent): void {
  const touchState = touchStates.get(fc);
  if (touchState?.lastTouchEditWall) {
    const elapsed = e.timeStamp > 0 && touchState.lastTouchEditEventTs > 0
      ? e.timeStamp - touchState.lastTouchEditEventTs
      : Date.now() - touchState.lastTouchEditWall;
    if (elapsed >= 0 && elapsed <= TOUCH_DBL_GUARD_MS) return;
  }
  const { cfg, vectorCfg } = fc;
  // A double-click ends an open pen path - the polyline-ending gesture every tool with a
  // multi-click primitive uses - and it never falls through to a text edit, because there
  // is no box under the cursor yet to edit.
  if (fc.penDraft) {
    e.preventDefault();
    fc.penTool.penFinishDraw();
    return;
  }
  const groupPoint = fc.stage.clientToNative(e.clientX, e.clientY);
  const groupBoxes = fc.select.getBoxes();
  const groupHit = fc.select.selectHit(groupBoxes, groupPoint.x, groupPoint.y);
  if (groupHit >= 0 && !e.altKey && fc.hierarchy?.drillIn(groupBoxes, fc.select.idOf(groupBoxes[groupHit], groupHit))) { e.preventDefault(); return; }
  // On a committed path box it ENTERS node editing, the same way a double-click enters a
  // text edit on a text box (see startTextEdit); one mode per kind of content.
  if (vectorCfg && !fc.penEdit) {
    const pnat = fc.stage.clientToNative(e.clientX, e.clientY);
    const pboxes = fc.select.getBoxes();
    const phit = pickTopmost(pboxes, pnat.x, pnat.y, cfg, fc.select.seqHiddenSkip(pboxes));
    if (phit >= 0 && boxOutlineKind(pboxes[phit], vectorCfg) === 'path') {
      e.preventDefault();
      fc.penTool.startPenEdit(fc.select.idOf(pboxes[phit], phit));
      return;
    }
  }
  if (fc.penEdit) return; // node-edit mode owns its own double-clicks
  if (!cfg.textField) return;
  // Already editing this box's text → let the browser's native double-click
  // word-selection stand. This listener is on the canvas, so a dblclick inside
  // the editable bubbles up to here; re-entering startTextEdit would commit +
  // restart the edit and collapse the caret to the end - the reported "word
  // flashes selected then vanishes" bug. (Triple-click escaped it only because
  // its third click fires no second dblclick event.) Just refresh the bar.
  if (fc.editing?.el.contains(e.target as Node)) {
    fc.textEdit.refreshFmtStates();
    return;
  }
  const nat = fc.stage.clientToNative(e.clientX, e.clientY);
  const boxes = fc.select.getBoxes();
  const hit = fc.select.selectHit(boxes, nat.x, nat.y); // artboard-aware (a frame has no editable text → startTextEdit no-ops)
  if (hit < 0) return;
  e.preventDefault();
  fc.selection = new Set([fc.select.idOf(boxes[hit], hit)]);
  fc.chromeSync.renderChrome();
  fc.textEdit.startTextEdit(fc.select.idOf(boxes[hit], hit), { point: { x: e.clientX, y: e.clientY } });
} // menu already opened for this touch sequence

const TOUCH_HOLD_MS = 460;
const TOUCH_HOLD_SLOP = 10;
const TOUCH_TAP_MAX_MS = 300;
const TOUCH_DBL_TAP_MS = 300;
const TOUCH_DBL_TAP_DIST = 28;
const TOUCH_DBL_GUARD_MS = 350;
const TOUCH_CLICK_SWALLOW_MS = 600;
const TOUCH_FIRST_HOLD_SLOP = 8;
const TOUCH_SECOND_TAP_MS = 240;
const TOUCH_SECOND_TAP_SLOP = 10;
const STAGE_TOUCH_IGNORE = 'button,input,select,textarea,.tl-panel,.dr-panel,.dr-toolbar,.fc-pop,.fc-popover';
const TOUCH_HOLD_IGNORE = `${STAGE_TOUCH_IGNORE},.fc-text-edit,[contenteditable="true"]`;

interface TouchGestureState {
  holdTimer: ReturnType<typeof setTimeout> | null;
  holdPointerId: number | null;
  holdCtxOff: (() => void) | null;
  holdConsumedId: number | null;
  clickSwallowOff: (() => void) | null;
  clickSwallowTimer: ReturnType<typeof setTimeout> | null;
  singlePointerId: number | null;
  singleDownAt: number;
  hadMultiTouch: boolean;
  lastTap: { boxId: string; x: number; y: number; at: number } | null;
  lastTouchEditEventTs: number;
  lastTouchEditWall: number;
  firstPointerId: number | null;
  firstFingerBoxIds: string[];
  secondTap: { pointerId: number; downAt: number; boxIds: string[]; cancelled: boolean } | null;
}

const touchStates = new WeakMap<FcCtx, TouchGestureState>();

function touchStateOf(fc: FcCtx): TouchGestureState {
  let state = touchStates.get(fc);
  if (!state) {
    state = {
      holdTimer: null,
      holdPointerId: null,
      holdCtxOff: null,
      holdConsumedId: null,
      clickSwallowOff: null,
      clickSwallowTimer: null,
      singlePointerId: null,
      singleDownAt: 0,
      hadMultiTouch: false,
      lastTap: null,
      lastTouchEditEventTs: 0,
      lastTouchEditWall: 0,
      firstPointerId: null,
      firstFingerBoxIds: [],
      secondTap: null,
    };
    touchStates.set(fc, state);
  }
  return state;
}

function unrefTimer(timer: ReturnType<typeof setTimeout>): void {
  if (typeof timer === 'object' && timer !== null && 'unref' in timer && typeof timer.unref === 'function') {
    timer.unref();
  }
}

function clearTouchHoldTimer(state: TouchGestureState): void {
  if (state.holdTimer) clearTimeout(state.holdTimer);
  state.holdTimer = null;
  state.holdPointerId = null;
  state.holdCtxOff?.();
  state.holdCtxOff = null;
}

function clearClickSwallow(state: TouchGestureState): void {
  if (state.clickSwallowTimer) clearTimeout(state.clickSwallowTimer);
  state.clickSwallowTimer = null;
  state.clickSwallowOff?.();
  state.clickSwallowOff = null;
}

/** Clear any pending touch long-press timer and click swallower (called on teardown). */
export function clearTouchHold(fc: FcCtx): void {
  const state = touchStates.get(fc);
  fc.select?.hideLockPill?.();
  if (!state) return;
  clearTouchHoldTimer(state);
  clearClickSwallow(state);
  state.holdConsumedId = null;
  state.firstPointerId = null;
  state.firstFingerBoxIds = [];
  state.secondTap = null;
}

function installHoldLiftSwallow(fc: FcCtx, state: TouchGestureState, pointerId: number): void {
  clearClickSwallow(state);
  const win = fc.stageEl.ownerDocument?.defaultView;
  if (!win) return;
  const finishTouchState = (): void => {
    if (state.holdConsumedId === pointerId) state.holdConsumedId = null;
    fc.touchPts.delete(pointerId);
    if (!fc.touchPts.size) {
      fc.twoTapStart = 0;
      fc.twoTapDone = false;
      state.singlePointerId = null;
      state.hadMultiTouch = false;
    }
  };
  const swallowClick = (ev: MouseEvent): void => {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    clearClickSwallow(state);
  };
  const onPointerFinish = (ev: PointerEvent): void => {
    if (ev.pointerId !== pointerId) return;
    win.removeEventListener('pointerup', onPointerFinish, true);
    win.removeEventListener('pointercancel', onPointerFinish, true);
    finishTouchState();
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (state.clickSwallowTimer) clearTimeout(state.clickSwallowTimer);
    const timer = setTimeout(() => clearClickSwallow(state), TOUCH_CLICK_SWALLOW_MS);
    unrefTimer(timer);
    state.clickSwallowTimer = timer;
  };
  const onTouchEnd = (ev: TouchEvent): void => {
    win.removeEventListener('touchend', onTouchEnd, true);
    win.removeEventListener('touchcancel', onTouchEnd, true);
    finishTouchState();
    if (ev.cancelable) ev.preventDefault();
    if (state.clickSwallowTimer) clearTimeout(state.clickSwallowTimer);
    const timer = setTimeout(() => clearClickSwallow(state), TOUCH_CLICK_SWALLOW_MS);
    unrefTimer(timer);
    state.clickSwallowTimer = timer;
  };
  win.addEventListener('pointerup', onPointerFinish, true);
  win.addEventListener('pointercancel', onPointerFinish, true);
  win.addEventListener('touchend', onTouchEnd, true);
  win.addEventListener('touchcancel', onTouchEnd, true);
  win.addEventListener('click', swallowClick, true);
  state.clickSwallowOff = () => {
    win.removeEventListener('pointerup', onPointerFinish, true);
    win.removeEventListener('pointercancel', onPointerFinish, true);
    win.removeEventListener('touchend', onTouchEnd, true);
    win.removeEventListener('touchcancel', onTouchEnd, true);
    win.removeEventListener('click', swallowClick, true);
  };
}

function fireTouchHold(fc: FcCtx, pointerId: number): void {
  const state = touchStates.get(fc);
  if (!state) return;
  clearTouchHoldTimer(state);
  if (fc.disposed || fc.editing || fc.penDraft || fc.armedKind || fc.touchPts.size !== 1) return;
  const p = fc.touchPts.get(pointerId);
  if (!p || p.moved > TOUCH_HOLD_SLOP) return;
  fc.zones?.dropPress?.();
  if (fc.gesture) cancelGesture(fc);
  if (!fc.penEdit) {
    const nat = fc.stage.clientToNative(p.cx, p.cy), boxes = fc.select.getBoxes(), hit = fc.select.selectHit(boxes, nat.x, nat.y);
    if (hit >= 0 && !fc.selection.has(fc.select.idOf(boxes[hit], hit))) {
      if (fc.selection.size > 0 && !isFrameRow(fc, boxes[hit])) {
        for (const id of fc.select.selectionForHit(boxes, hit, false)) fc.selection.add(id);
        fc.multiTapMode = true; fc.ctxSelKey = null; fc.chromeSync.renderChrome();
        state.holdConsumedId = pointerId; state.lastTap = null; installHoldLiftSwallow(fc, state, pointerId);
        return;
      }
      fc.selection = new Set(fc.select.selectionForHit(boxes, hit, false));
      fc.ctxSelKey = null; fc.chromeSync.renderChrome();
    }
  }
  fc.menus.contextMenuAt(p.cx, p.cy, false);
  state.holdConsumedId = pointerId;
  state.lastTap = null;
  installHoldLiftSwallow(fc, state, pointerId);
}

function armTouchHold(fc: FcCtx, state: TouchGestureState, e: PointerEvent): void {
  clearTouchHoldTimer(state);
  if (fc.disposed || fc.editing || fc.penDraft || fc.armedKind) return;
  const targetEl = e.target as Element | null;
  if (targetEl?.closest?.(TOUCH_HOLD_IGNORE)) return;
  state.holdPointerId = e.pointerId;
  const win = fc.stageEl.ownerDocument?.defaultView;
  if (win) {
    const onNativeCtx = (): void => clearTouchHoldTimer(state);
    win.addEventListener('contextmenu', onNativeCtx, true);
    state.holdCtxOff = () => win.removeEventListener('contextmenu', onNativeCtx, true);
  }
  const timer = setTimeout(() => fireTouchHold(fc, e.pointerId), TOUCH_HOLD_MS);
  unrefTimer(timer);
  state.holdTimer = timer;
}

function tryTouchDoubleTapEdit(
  fc: FcCtx,
  state: TouchGestureState,
  e: PointerEvent,
  pt: { moved: number } | undefined,
  when: number
): boolean {
  if (
    e.type !== 'pointerup' ||
    e.pointerType !== 'touch' ||
    state.hadMultiTouch ||
    state.singlePointerId !== e.pointerId ||
    !pt ||
    pt.moved > TOUCH_HOLD_SLOP ||
    when - state.singleDownAt > TOUCH_TAP_MAX_MS
  ) {
    return false;
  }
  if (
    fc.editing ||
    fc.mode !== 'select' ||
    fc.opts?.canEdit?.() === false ||
    fc.penDraft ||
    fc.penEdit ||
    fc.armedKind
  ) {
    state.lastTap = null;
    return false;
  }
  const nat = fc.stage.clientToNative(e.clientX, e.clientY);
  const boxes = fc.select.getBoxes();
  const hit = fc.select.selectHit(boxes, nat.x, nat.y);
  if (hit < 0) {
    state.lastTap = null;
    return false;
  }
  const box = boxes[hit];
  const boxId = fc.select.idOf(box, hit);
  const prev = state.lastTap;
  if (
    prev &&
    prev.boxId === boxId &&
    when - prev.at <= TOUCH_DBL_TAP_MS &&
    Math.hypot(e.clientX - prev.x, e.clientY - prev.y) <= TOUCH_DBL_TAP_DIST
  ) {
    const consumeDoubleTap = (): void => {
      state.lastTap = null;
      state.lastTouchEditEventTs = e.timeStamp || 0;
      state.lastTouchEditWall = Date.now();
      fc.zones?.dropPress?.();
      if (fc.gesture) cancelGesture(fc);
      e.preventDefault();
      e.stopPropagation();
    };
    // 1. Drill into a Group scope one level at a time, matching desktop double-click.
    if (fc.hierarchy?.drillIn(boxes, boxId)) {
      consumeDoubleTap();
      return true;
    }
    // 2. Vector path box: enter pen node editing.
    if (fc.vectorCfg && !fc.penEdit && boxOutlineKind(box, fc.vectorCfg) === 'path') {
      consumeDoubleTap();
      fc.penTool?.startPenEdit(boxId);
      return true;
    }
    // 3. Image / media slot: open framing when populated, or the asset picker when empty.
    if (fc.cfg.imageField && String(box?.[fc.cfg.kindField] ?? '') === 'image') {
      consumeDoubleTap();
      fc.selection = new Set([boxId]);
      fc.chromeSync.renderChrome();
      const imgVal = box?.[fc.cfg.imageField];
      const hasImage =
        typeof imgVal === 'string'
          ? imgVal.trim().length > 0
          : Boolean(
              (imgVal as { id?: string; url?: string } | null)?.id ||
                (imgVal as { id?: string; url?: string } | null)?.url
            );
      const framingHook = (fc as FcCtx & { startFraming?: (id: string) => void }).startFraming;
      if (hasImage) {
        if (framingHook) framingHook(boxId);
        else if (fc.inspectorPort) fc.inspectorPort.reveal('image');
        else void fc.objects?.pickImage?.();
      } else {
        void fc.objects?.pickImage?.({ initialTab: 'library' });
      }
      return true;
    }
    // 4. Text / text-capable shapes: enter inline text editing with the focus-steal guard.
    if (!fc.cfg.textField) {
      state.lastTap = null;
      return false;
    }
    consumeDoubleTap();
    fc.selection = new Set([boxId]);
    fc.chromeSync.renderChrome();
    // Prevent the browser's trailing touchend compatibility mousedown from blurring
    // the newly focused inline editor or story-text input right after startTextEdit.
    const win = fc.stageEl.ownerDocument?.defaultView;
    if (win) {
      let guardTimer: ReturnType<typeof setTimeout> | null = null;
      const clearGuard = (): void => {
        if (guardTimer !== null) { clearTimeout(guardTimer); guardTimer = null; }
        win.removeEventListener('touchend', preventFocusSteal, true);
        win.removeEventListener('mousedown', preventFocusSteal, true);
      };
      const preventFocusSteal = (ev: Event): void => {
        if (ev.cancelable) ev.preventDefault();
        if (ev.type === 'mousedown') clearGuard();
      };
      win.addEventListener('touchend', preventFocusSteal, true);
      win.addEventListener('mousedown', preventFocusSteal, true);
      guardTimer = setTimeout(clearGuard, TOUCH_DBL_GUARD_MS);
      unrefTimer(guardTimer);
    }
    fc.textEdit.startTextEdit(boxId, { point: { x: e.clientX, y: e.clientY } });
    return true;
  }
  state.lastTap = { boxId, x: e.clientX, y: e.clientY, at: when };
  return false;
}

// Capture phase on the STAGE, so this runs before onCanvasPointerDown (bound to the
// canvas, a descendant) and that handler can see the second finger has arrived.
export function onStageTouchDown(fc: FcCtx, e: PointerEvent): void {
  const { touchPts } = fc;
  if (e.pointerType === 'mouse') return;
  const state = touchStateOf(fc);
  clearClickSwallow(state);
  const targetEl = e.target as Element | null;
  if (targetEl?.closest?.(STAGE_TOUCH_IGNORE)) {
    clearTouchHoldTimer(state);
    return;
  }
  touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, cx: e.clientX, cy: e.clientY, touch: e.pointerType === 'touch' });
  if (touchPts.size === 1) {
    state.singlePointerId = e.pointerId;
    state.singleDownAt = e.timeStamp || Date.now();
    state.hadMultiTouch = false;
    state.holdConsumedId = null;
    state.firstPointerId = e.pointerId;
    state.firstFingerBoxIds = [];
    state.secondTap = null;
    if (
      e.pointerType === 'touch' &&
      fc.mode === 'select' &&
      !fc.editing &&
      !fc.penDraft &&
      !fc.penEdit &&
      !fc.armedKind &&
      fc.opts?.canEdit?.() !== false
    ) {
      const nat = fc.stage.clientToNative(e.clientX, e.clientY);
      const boxes = fc.select.getBoxes();
      const hit = fc.select.selectHit(boxes, nat.x, nat.y);
      if (hit >= 0) state.firstFingerBoxIds = fc.select.selectionForHit(boxes, hit, false);
    }
    if (e.pointerType === 'touch') armTouchHold(fc, state, e);
  } else {
    state.hadMultiTouch = true;
    state.lastTap = null;
    clearTouchHoldTimer(state);
  }
  if (touchPts.size === 2) {
    fc.twoTapStart = e.timeStamp || Date.now();
    fc.twoTapDone = false;
    // Keynote-style 2nd-finger tap-to-multi-select: while finger 1 holds an object
    // cleanly (< 8px travel), arm a quick tap on a second selectable object.
    state.secondTap = null;
    if (
      e.pointerType === 'touch' &&
      state.firstPointerId !== null &&
      state.firstFingerBoxIds.length > 0 &&
      fc.mode === 'select' &&
      !fc.editing &&
      !fc.penDraft &&
      !fc.penEdit &&
      !fc.armedKind &&
      fc.opts?.canEdit?.() !== false
    ) {
      const p1 = touchPts.get(state.firstPointerId);
      if (p1 && p1.moved < TOUCH_FIRST_HOLD_SLOP) {
        const nat2 = fc.stage.clientToNative(e.clientX, e.clientY);
        const boxes = fc.select.getBoxes();
        const hit2 = fc.select.selectHit(boxes, nat2.x, nat2.y);
        if (hit2 >= 0) {
          const secondBoxIds = fc.select.selectionForHit(boxes, hit2, false);
          if (!secondBoxIds.every((id) => state.firstFingerBoxIds.includes(id))) {
            state.secondTap = {
              pointerId: e.pointerId,
              downAt: e.timeStamp || Date.now(),
              boxIds: secondBoxIds,
              cancelled: false,
            };
          }
        }
      }
    }
  } else if (touchPts.size > 2) {
    fc.twoTapStart = 0; // three fingers is not a tap
    state.secondTap = null;
  }
  // A pair on the selection is a pinch; any other pair is the stage's (pinch.ts).
  fc.pinch.press(e);
}
export function onStageTouchMove(fc: FcCtx, e: PointerEvent): void {
  const { TWO_TAP_MS, TWO_TAP_SLOP, touchPts } = fc;
  const p = touchPts.get(e.pointerId);
  if (!p) return;
  p.cx = e.clientX;
  p.cy = e.clientY;
  p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.x, e.clientY - p.y));
  const state = touchStates.get(fc);
  if (state && state.holdPointerId === e.pointerId && p.moved > TOUCH_HOLD_SLOP) {
    clearTouchHoldTimer(state);
  }
  if (state?.secondTap && !state.secondTap.cancelled) {
    const p1 = state.firstPointerId !== null ? touchPts.get(state.firstPointerId) : undefined;
    const p2 = touchPts.get(state.secondTap.pointerId);
    if ((p1 && p1.moved >= TOUCH_SECOND_TAP_SLOP) || (p2 && p2.moved >= TOUCH_SECOND_TAP_SLOP)) {
      state.secondTap.cancelled = true;
    }
  }
  if (p.moved > TWO_TAP_SLOP) fc.twoTapStart = 0; // a pan or a pinch, not a tap
  // A pair held past the tap's window is no tap either (the lift would not open the
  // menu), so a pinch on the selection may engage from here (pinch.ts).
  else if (fc.twoTapStart && (e.timeStamp || Date.now()) - fc.twoTapStart > TWO_TAP_MS) fc.twoTapStart = 0;
}
export function onStageTouchUp(fc: FcCtx, e: PointerEvent): void {
  const { TWO_TAP_MS, TWO_TAP_SLOP, touchPts } = fc;
  if (e.pointerType === 'mouse') return;
  const state = touchStates.get(fc);
  if (state && state.holdPointerId === e.pointerId) clearTouchHoldTimer(state);
  if (state && state.holdConsumedId === e.pointerId) {
    state.holdConsumedId = null;
    touchPts.delete(e.pointerId);
    if (!touchPts.size) {
      fc.twoTapStart = 0;
      fc.twoTapDone = false;
      state.singlePointerId = null;
      state.hadMultiTouch = false;
      state.firstPointerId = null;
      state.firstFingerBoxIds = [];
      state.secondTap = null;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  const pts = [...touchPts.values()];
  const pt = touchPts.get(e.pointerId);
  const when = e.timeStamp || Date.now();
  // Keynote-style 2nd-finger tap-to-multi-select: quick clean tap toggles the 2nd object
  // into fc.selection while keeping the 1st held object selected.
  if (state?.secondTap && state.secondTap.pointerId === e.pointerId) {
    const secondTap = state.secondTap;
    state.secondTap = null;
    const p1 = state.firstPointerId !== null ? touchPts.get(state.firstPointerId) : undefined;
    const elapsed = when - secondTap.downAt;
    if (
      !secondTap.cancelled &&
      pt &&
      pt.moved < TOUCH_SECOND_TAP_SLOP &&
      (!p1 || p1.moved < TOUCH_SECOND_TAP_SLOP) &&
      elapsed >= 0 &&
      elapsed < TOUCH_SECOND_TAP_MS
    ) {
      clearTouchHoldTimer(state);
      fc.twoTapStart = 0;
      fc.twoTapDone = true;
      if (fc.gesture) cancelGesture(fc);
      for (const id of state.firstFingerBoxIds) fc.selection.add(id);
      const allIn = secondTap.boxIds.every((id) => fc.selection.has(id));
      for (const id of secondTap.boxIds) {
        if (allIn) fc.selection.delete(id);
        else fc.selection.add(id);
      }
      fc.ctxSelKey = null;
      fc.chromeSync.renderChrome();
      e.preventDefault();
      e.stopPropagation();
      touchPts.delete(e.pointerId);
      return;
    }
  }
  if (
    fc.twoTapStart &&
    !fc.twoTapDone &&
    pts.length === 2 &&
    when - fc.twoTapStart <= TWO_TAP_MS &&
    pts.every((p) => p.moved <= TWO_TAP_SLOP)
  ) {
    fc.twoTapDone = true; // the OTHER finger's up must not re-open the menu
    fc.twoTapStart = 0;
    if (fc.gesture) cancelGesture(fc); // neither finger commits a (zero-delta) drag
    fc.menus.contextMenuAt((pts[0]!.x + pts[1]!.x) / 2, (pts[0]!.y + pts[1]!.y) / 2, false);
  } else if (state) {
    tryTouchDoubleTapEdit(fc, state, e, pt, when);
  }
  touchPts.delete(e.pointerId);
  if (state && state.firstPointerId === e.pointerId) {
    state.firstPointerId = null;
    state.firstFingerBoxIds = [];
    state.secondTap = null;
  }
  if (!touchPts.size) {
    fc.twoTapStart = 0;
    fc.twoTapDone = false;
    if (state) {
      state.singlePointerId = null;
      state.hadMultiTouch = false;
      state.firstPointerId = null;
      state.firstFingerBoxIds = [];
      state.secondTap = null;
    }
  }
}
// Pen-DRAW placement and armed-CREATE, factored out so BOTH the in-frame handler
// (onCanvasPointerDown, bound to canvasEl) and the off-frame handler
// (onBackdropPointerDown, bound to the stage) share one implementation. The frame is
// canvasEl's own hit box, so without this a click on the empty stage OUTSIDE the frame
// never reaches the pen/create logic - you couldn't start a node or add an object off
// the artboard even though clientToNative maps such points fine and the gesture, once
// begun, already captures the pointer anywhere. Each returns true when it handled the
// event (the caller then stops propagation).
export function tryPenDrawAt(fc: FcCtx, e: PointerEvent, nat: Point): boolean {
  if (fc.opts?.canEdit?.() === false) return false;
  if (fc.mode !== 'pen') return false;
  const tol = fc.penTool.penTol();
  if (fc.penDraft && closesOnClick(fc.penDraft.nodes, nat.x, nat.y, tol)) {
    fc.penDraft = { ...fc.penDraft, closed: true };
    fc.penTool.penFinishDraw();
    return true;
  }
  // A press on an open end of an existing path, before anything is drawn, carries that
  // path on instead of starting a new one (pen-assist.ts).
  if (!fc.penDraft && fc.penAssist.tryResume(e, nat)) return true;
  // Grid, guides and the draft's own nodes; or, under Shift, a 15 degree step.
  fc.penTool.penPlaceNode(e, fc.penAssist.drawPoint(e, nat), e.altKey);
  return true;
}
export function tryArmedCreateAt(fc: FcCtx, e: PointerEvent, nat: Point): boolean {
  if (fc.opts?.canEdit?.() === false) return false;
  const { rubber } = fc;
  if (!fc.armedKind) return false;
  const after=fc.armedKind.seed?.__textContinue;
  if(typeof after==='string'){const boxes=fc.select.getBoxes(),hit=fc.select.selectHit(boxes,nat.x,nat.y);if(hit>=0 && fc.storyFlow.target(after,fc.select.idOf(boxes[hit],hit)))return true;}
  // The sentence has been acted on - take it down at the START of the gesture, not at
  // its commit, or it sits over the rubber band describing something already happening.
  fc.stage.hideArmHint();
  beginGesture(fc, e, {
    type: 'create',
    origin: nat,
    seed: fc.armedKind.seed || {},
    others: otherAABBs(fc, fc.select.getBoxes(), new Set<number>()),
  });
  rubber.hidden = false;
  return true;
}
// Line tool press: start a line at the pressed point. The drag previews the rubber;
// release commits a two-node path box (see onGestureEnd). Snapped and grid-rounded the
// same way a pen node and a created box are, so a line ends up on the guides the rest of
// the editor draws. Alt opts out of both, exactly as it does for the pen.
export function tryLineDrawAt(fc: FcCtx, e: PointerEvent, nat: Point): boolean {
  if (fc.opts?.canEdit?.() === false) return false;
  const { cfg } = fc;
  if (fc.mode !== 'line' || !cfg.pathField) return false;
  const at = lineSnap(fc, nat, e.altKey);
  beginGesture(fc, e, { type: 'line', origin: at });
  fc.connectors.drawLineRubber(at, at);
  return true;
}
/** A line endpoint's landing spot: grid first (when the grid is on), then the smart
 *  guides, whose guide lines are drawn as a side effect - the same order tryPenDrawAt
 *  uses, so the two gestures agree about where "here" is. */
export function lineSnap(fc: FcCtx, nat: Point, alt: boolean): Point {
  let px = nat.x,
    py = nat.y;
  if (fc.gridOn && !alt) {
    px = fc.stage.gridRound(px);
    py = fc.stage.gridRound(py);
  }
  if (alt) {
    clearGuides(fc);
    return { x: px, y: py };
  }
  const snap = snapPoint(
    px,
    py,
    otherAABBs(fc, fc.select.getBoxes(), new Set<number>()) as MathAABB[],
    fc.helpers.canvasWH(),
    snapThreshNative(fc),
    fc.authoringGuides?.snapTargets()
  );
  drawGuides(fc, snap.guides);
  return { x: snap.x, y: snap.y };
}
export function onFrameLabelPointerDown(fc: FcCtx, e: PointerEvent): void {
  if (e.button > 0 || fc.spacePan || fc.gesture || (e.target as Element).closest('input')) return;
  const label = (e.target as Element).closest<HTMLElement>('.fc-frame-label');
  if (!label) return;
  const boxes = fc.select.getBoxes();
  const index = boxes.findIndex((box, i) => fc.select.idOf(box, i) === label.dataset.frameId);
  if (index < 0) return;
  fc.edges.deselectEdge();
  fc.selection = new Set(fc.select.selectionForHit(boxes, index, true));
  fc.chromeSync.renderChrome();
  if (fc.frameCfg?.lockedField && boolOf(boxes[index]?.[fc.frameCfg.lockedField], false)) return;
  const sel = fc.hierarchy?.transformIndices(boxes) || fc.select.selIndices(boxes);
  beginGesture(fc, e, { type: 'move', sel, start: new Map(sel.map(i => [i, boxRect(boxes[i], fc.cfg)])),
    selAABB: selectionAABB(boxes, sel, fc.cfg), others: otherAABBs(fc, boxes, new Set(sel)) });
  e.stopPropagation();
}

/** `replay` is a zone press released short of a drag (zones.ts), run again as a click. */
export function onCanvasPointerDown(fc: FcCtx, e: PointerEvent, replay = false): void {
  const { PEN_CURVE_PX, cfg, connectCfg, rubber, vectorCfg } = fc;
  if (e.button > 0) return; // primary button / touch only
  if (e.pointerType === 'mouse' && fc.spacePan) return;
  fc.lastPointerKind = e.pointerType || '';
  // A second finger belongs to a stage gesture (pan / pinch / two-finger tap), never to
  // a box drag. Two fingers on the selection are a pinch, which the stage's capture
  // listener claims before this runs (pinch.ts).
  if (secondFinger(fc, e)) return;
  const wasEditing = !!fc.editing; // the press that ends a text edit is never a zone press
  if (fc.editing) {
    if (fc.editing.el.contains(e.target as Node)) return; // let the caret move within the text
    fc.textEdit.commitTextEdit(); // clicked elsewhere → commit, then select
  }
  fc.toolbox.closePopover();
  const nat = fc.stage.clientToNative(e.clientX, e.clientY);
  const boxes = fc.select.getBoxes();

  // Line tool: press starts a line (drag → release attaches to a card or floats free).
  if (tryLineDrawAt(fc, e, nat) || fc.pencil.tryPencilAt(e, nat)) {
    e.stopPropagation();
    e.preventDefault();
    return;
  }

  // Pen - DRAWING. Click places a node; the drag that follows pulls its handles out
  // symmetrically; a click on the first node closes the path. Nothing about the box
  // selection model runs here, which is why Alt is free to mean "corner". Shared with
  // the off-frame handler so a path can be started/extended outside the artboard.
  if (tryPenDrawAt(fc, e, nat)) {
    e.stopPropagation();
    e.preventDefault();
    return;
  }

  // Pen - NODE EDITING. Handles first (smaller, and outside the curve), then nodes, then
  // the curve itself (a click on it inserts), and only then a marquee over the nodes.
  if (fc.penEdit) {
    const fr = fc.penEdit.frame;
    const loc = frameToLocal(fr, nat.x, nat.y);
    const tol = fc.penTool.penTol();
    const hh = fc.penTool.penHandleAt(loc.x, loc.y, tol);
    if (hh) {
      const key = `${hh.index}:${hh.which}`;
      // Shift/⌘-click a control point TOGGLES it into the point selection (for align /
      // distribute) rather than dragging it - the handle equivalent of shift-clicking a
      // node. A plain click drags it (a direct edit), and clears any point selection.
      if (e.shiftKey || e.metaKey || e.ctrlKey) {
        fc.penHandleSel.has(key) ? fc.penHandleSel.delete(key) : fc.penHandleSel.add(key);
        fc.ctxSelKey = null;
        fc.chromeSync.renderChrome();
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      // A plain click makes this handle THE selection, as a plain click on a node does,
      // so Delete straight after it retracts the handle rather than deleting a node.
      fc.penHandleSel = new Set([key]);
      fc.penSel = new Set<number>();
      fc.ctxSelKey = null;
      fc.penTool.setPathSvgHidden(true);
      beginGesture(fc, e, { type: 'penhandle', origin: nat, index: hh.index, which: hh.which });
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const ni = nodeAt(fc.penEdit.path, loc.x, loc.y, tol);
    if (ni >= 0) {
      if (e.shiftKey || e.metaKey || e.ctrlKey) {
        fc.penSel.has(ni) ? fc.penSel.delete(ni) : fc.penSel.add(ni);
      } else if (!fc.penSel.has(ni)) {
        fc.penSel = new Set([ni]);
        fc.penHandleSel = new Set<string>();
      }
      fc.penTool.setPathSvgHidden(true);
      const indices = fc.penSel.size ? [...fc.penSel] : [ni];
      beginGesture(fc, e, {
        type: 'pennode',
        origin: nat,
        indices,
        start: fc.penEdit.path.nodes.map((n) => ({ ...n })),
        // plan 96 P3: dragging exactly ONE of the path's two ends is the bind gesture.
        // Two nodes at once is a reshape, and an interior node has no end to attach.
        bindEnd: fc.penTool.bindEndFor(indices),
        anchor: indices.includes(ni) ? ni : indices[0],
      });
      fc.ctxSelKey = null; // the continuity control reflects the new pick
      fc.chromeSync.renderChrome();
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    // Is the click on ANY contour's curve? Lower each on its own (lowering the combined run
    // as one path would draw - and hit - a phantom segment joining one glyph to the next),
    // and take the nearest across all. penInsertAt then reshapes whichever contour that was.
    const contours = fc.penTool.penContours();
    let hitD = Infinity;
    for (const p of contours) {
      const low = lowerAuthored(p, contours.length === 1 ? fc.penWarm : null);
      const h = low.cubics.length ? nearestOnPath(low.cubics, loc.x, loc.y) : null;
      if (h && h.distance < hitD) hitD = h.distance;
    }
    if (hitD <= PEN_CURVE_PX / fc.penTool.penScale()) {
      fc.penTool.penInsertAt(loc.x, loc.y);
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    beginGesture(fc, e, { type: 'penmarquee', origin: nat, additive: e.shiftKey || e.metaKey });
    rubber.hidden = false;
    e.stopPropagation();
    e.preventDefault();
    return;
  }

  if (tryArmedCreateAt(fc, e, nat)) {
    e.stopPropagation();
    e.preventDefault();
    return;
  }

  // Node tool: a click on a PATH box jumps straight into editing its nodes (the click
  // that would otherwise just select it). Non-path boxes fall through to normal select,
  // so the tool doesn't trap you on a shape it can't edit. Runs only when no node-edit
  // session is live (that case is handled by the penEdit block above).
  if (fc.nodeToolActive && vectorCfg && !fc.penEdit) {
    const nh = pickTopmost(boxes, nat.x, nat.y, cfg, fc.select.seqHiddenSkip(boxes));
    if (nh >= 0 && boxOutlineKind(boxes[nh], vectorCfg) === 'path') {
      fc.penTool.startPenEdit(fc.select.idOf(boxes[nh], nh));
      e.stopPropagation();
      e.preventDefault();
      return;
    }
  }

  // The selection's edge strips, corners and rotate zones (plan 311) hold the press until
  // it travels; a click there replays through this path with `replay` set.
  if (!replay && !wasEditing && fc.zones.press(e, 'canvas')) {
    e.stopPropagation();
    return;
  }
  let hit = fc.select.selectHit(boxes, nat.x, nat.y); // artboard-aware: a child over a frame wins; the frame takes an empty-area/edge click
  // The band the zones leave round a selected hairline or tiny box belongs to the selection
  // (zones.ts), over empty space, an artboard or another object alike: a drag there moves
  // the box. Over another object the press stays a click on that object until it travels.
  let under: number | undefined;
  if (!replay && !wasEditing && !(e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || fc.multiTapMode)) {
    const other = hit >= 0 && !isFrameRow(fc, boxes[hit]);
    const band = other && fc.select.selectionForHit(boxes, hit, false).some((id) => fc.selection.has(id)) ? -1 : fc.zones.moveBand(boxes, e.clientX, e.clientY);
    if (band >= 0) {
      if (other) under = hit;
      hit = band;
    }
  }
  if (hit >= 0) {
    fc.edges.deselectEdge(); // picking a card drops any connector selection
    if (fc.hierarchyScope && fc.hierarchy?.enabled()) {
      const hitId = fc.select.idOf(boxes[hit], hit);
      const hierarchy = designHierarchyIndex(boxes, fc.opts?.getDesignPages?.());
      const ancestors = designHierarchyAncestors(hierarchy, hitId);
      if (hitId !== fc.hierarchyScope && !ancestors.includes(fc.hierarchyScope)) {
        fc.hierarchyScope = '';
        fc.hierarchy.syncScopeCrumb?.();
      }
    }
    const additive = e.shiftKey || e.metaKey || e.ctrlKey || fc.multiTapMode;
    const hitSel = fc.select.selectionForHit(boxes, hit, e.altKey); // whole group, or Alt = just this box
    // A plain click on a box that is ALREADY in a multi-selection means "just this one"
    // (plan 179 C4) - but the same press is also the start of a drag of everything
    // selected, and narrowing here would make every group move impossible. So the
    // intention is recorded and settled at pointerup, once we know whether the pointer
    // moved. Nothing is narrowed when the click ends up on the only thing selected.
    let narrow: string[] | undefined;
    if (additive) {
      const anyIn = hitSel.some((x) => fc.selection.has(x));
      for (const x of hitSel) anyIn ? fc.selection.delete(x) : fc.selection.add(x);
    } else if (!hitSel.some(selected => fc.selection.has(selected))) {
      fc.selection = new Set(hitSel);
    } else if (fc.selection.size > hitSel.length) {
      narrow = hitSel;
    }
    // A band press over another object that never travels selects that object, as the
    // click would have without the band.
    if (under !== undefined) narrow = fc.select.selectionForHit(boxes, under, false);
    fc.chromeSync.renderChrome();
    // A zone click (zones.ts) has already been released, so the press is settled here as
    // the move below settles a click, without a move that would first wait on a lease.
    if (replay) {
      if (narrow?.length) {
        fc.selection = new Set(narrow);
        fc.ctxSelKey = null;
        fc.chromeSync.renderChrome();
      }
      e.stopPropagation();
      return;
    }
    // Start a move for the whole current selection.
    const start = new Map<number, Rect>();
    const sel = fc.hierarchy?.transformIndices(boxes) || fc.select.selIndices(boxes);
    for (const i of sel) start.set(i, boxRect(boxes[i], cfg));
    beginGesture(fc, e, {
      type: 'move',
      start,
      sel,
      narrow,
      selAABB: selectionAABB(boxes, sel, cfg),
      others: otherAABBs(fc, boxes, new Set(sel)),
    });
    e.stopPropagation();
    return;
  }

  // No card under the pointer - try a connector line (they render behind the cards).
  if (connectCfg) {
    const eid = fc.edges.edgeAt(nat.x, nat.y);
    if (eid) {
      fc.edges.selectEdge(eid, e.shiftKey || e.metaKey || e.ctrlKey);
      e.stopPropagation();
      return;
    }
  }
  fc.edges.deselectEdge(); // clicked empty → drop any connector selection

  // Empty canvas - or the CAMERA's, when one is selected and running (plans/104 section 8).
  // The camera takes the drag the marquee would have had: there is nothing on the
  // empty stage for a marquee to catch that a camera user is reaching for, and
  // clicking any box hands the gesture straight back by ordinary selection.
  // SHIFT IS THE TILT (P2 - section 8 reserved the chord at M2.5 and this milestone spends
  // it). The additive marquee keeps shift everywhere else, including on this very
  // canvas the moment no camera is armed: `camModeId()` is a selection state the user
  // can see, so the chord is never quietly reassigned under them.
  if (e.pointerType === 'mouse' && fc.contextBar.camModeId()) {
    beginGesture(fc, e, {
      type: e.shiftKey ? 'camtilt' : 'campan',
      client: { x: e.clientX, y: e.clientY },
      dx: 0,
      dy: 0,
    });
    fc.stage.startCamHud(e.shiftKey);
    e.stopPropagation();
    return;
  }
  if (e.pointerType === 'mouse') {
    beginGesture(fc, e, { type: 'marquee', origin: nat, additive: e.shiftKey || e.metaKey });
    rubber.hidden = false;
    e.stopPropagation();
  } else {
    // Let stageNav own touch pan/pinch on empty canvas; arm a tap-to-deselect.
    fc.gesture = {
      type: 'tap',
      pointerId: e.pointerId,
      startClient: { x: e.clientX, y: e.clientY },
    };
  }
}
// Clicking the stage/view backdrop OUTSIDE the artboard deselects, just like clicking the
// empty canvas inside it (onCanvasPointerDown is bound to canvasEl, so those clicks never
// reached it). Guarded to a DIRECT hit on the backdrop element (target === currentTarget)
// so a bubbled event from a box, toolbar, popover or the canvas never triggers it. Doesn't
// stopPropagation, so stageNav's pan on a backdrop drag is unaffected.
export function onBackdropPointerDown(fc: FcCtx, e: PointerEvent, replay = false): void {
  const { rubber } = fc;
  if (e.button > 0 || (!replay && e.target !== e.currentTarget)) return;
  if (secondFinger(fc, e)) return; // the stage's, as on the canvas: nothing deselects
  const wasEditing = !!fc.editing;
  if (fc.editing) fc.textEdit.commitTextEdit();
  // Off-frame click while DRAWING places/extends a node (not "finish"), and off-frame
  // click while an Add is armed starts the create - the same as inside the artboard, so
  // the whole stage is usable, not just the export frame. These come FIRST, before the
  // "clicking off the artboard means I'm done" fallbacks below.
  const natBd = fc.stage.clientToNative(e.clientX, e.clientY);
  if (tryPenDrawAt(fc, e, natBd)) {
    e.stopPropagation();
    e.preventDefault();
    return;
  }
  if (tryArmedCreateAt(fc, e, natBd)) {
    e.stopPropagation();
    e.preventDefault();
    return;
  }
  if (tryLineDrawAt(fc, e, natBd) || fc.pencil.tryPencilAt(e, natBd)) {
    e.stopPropagation();
    e.preventDefault();
    return;
  }
  // Clicking right off the artboard is the natural "I'm done" for a node-edit session,
  // and it matches what the same click already does to a selection. (A pen DRAFT is no
  // longer finished here - an off-frame click extends it, handled above.)
  if (fc.penEdit) {
    fc.penTool.endPenEdit();
    return;
  }
  // A mouse press in a zone that reaches past the artboard (see onCanvasPointerDown).
  // Like the marquee below, the press keeps propagating.
  if (!replay && !wasEditing && fc.zones.press(e, 'backdrop')) return;
  fc.toolbox.closePopover();
  fc.edges.deselectEdge();
  // A SHIFT/⌘ drag is additive, so it must not wipe what is already selected - same
  // rule the in-artboard marquee follows.
  const additive = e.shiftKey || e.metaKey;
  if (!additive && fc.hierarchyScope) {
    fc.hierarchy?.leaveScope();
  } else {
    if (fc.selection.size && !additive) fc.selection = new Set<string>();
    fc.chromeSync.renderChrome();
  }
  // …and a plain left-drag out here MARQUEES, exactly as it does over the artboard.
  // Nothing claimed that gesture before: stageNav pans on middle-drag or Space+drag
  // and lets plain left-clicks through, while the marquee lived on canvasEl - so a
  // left-drag on the backdrop fell between the two and did nothing at all, which is
  // what made the whole area outside the artboard feel inert.
  // Touch is left alone: stageNav owns one-finger pan there, as it does inside.
  if (e.pointerType !== 'mouse' || fc.spacePan) return;
  // …and the CAMERA takes it first when one is armed (plans/104 section 8), exactly as it
  // does over the artboard: the backdrop is empty stage too, and a camera pan that
  // stopped at the artboard's edge would be a gesture with an invisible boundary.
  if (fc.contextBar.camModeId()) {
    beginGesture(fc, e, {
      type: e.shiftKey ? 'camtilt' : 'campan',
      client: { x: e.clientX, y: e.clientY },
      dx: 0,
      dy: 0,
    });
    fc.stage.startCamHud(e.shiftKey);
    return;
  }
  beginGesture(fc, e, { type: 'marquee', origin: fc.stage.clientToNative(e.clientX, e.clientY), additive });
  rubber.hidden = false;
  // The gesture captures the pointer on canvasEl, so the move/up handlers bound there
  // keep receiving it even though the drag started outside.
}
/** Right-click on the backdrop opens the SAME menu as right-click on empty artboard -
 *  guarded to a direct hit so a bubbled event from a box or the toolbar can't reach it. */
export function onBackdropContextMenu(fc: FcCtx, e: MouseEvent): void {
  if (e.target !== e.currentTarget) return;
  fc.menus.onContextMenu(e);
}
export function onSpaceKey(fc: FcCtx, e: KeyboardEvent): void {
  if (e.code === 'Space' && !isTypingTarget()) fc.spacePan = e.type === 'keydown';
}
export function onGestureMove(fc: FcCtx, e: PointerEvent): void {
  if (!fc.gesture || !ownsPointer(fc.gesture, e.pointerId)) return;
  if (fc.gesture.type === 'tap') return; // stageNav owns it; only checked on up
  if (fc.gesture.type === 'pinch') fc.pinch.track(e); // either finger, kept from the stage's pinch
  e.preventDefault(); // must be synchronous to suppress scroll/text-select
  // A pencil stroke wants EVERY sample, not one per frame, so it records them here and
  // repaints on its own frame (pencil.ts).
  if (fc.gesture.type === 'pencil') { fc.pencil.sample(e); return; }
  fc.pendingMove = e;
  beginCanvasFeedback(fc.runtime, 'pointer-preview', e.timeStamp);
  if (!fc.moveRaf) fc.moveRaf = requestAnimationFrame(fc.gestures.flushGestureMove);
}
export function flushGestureMove(fc: FcCtx): void {
  fc.moveRaf = 0;
  const e = fc.pendingMove;
  fc.pendingMove = null;
  if (e) {
    applyGestureMove(fc, e);
    if (fc.gesture && canvasGestureReady(fc)) finishCanvasFeedback(fc.runtime, 'pointer-preview');
  }
}
export function applyGestureMove(fc: FcCtx, e: GesturePointer): void {
  const { CAM_TILT_DEG_PER_PX, PEN_PULL_MIN, cfg, minSize } = fc;
  if (!fc.gesture || !ownsPointer(fc.gesture, e.pointerId)) return;
  fc.gesture.lastMove = e;
  const touchState = touchStates.get(fc);
  if (
    touchState?.holdTimer &&
    fc.gesture.type !== 'tap' &&
    Math.hypot(e.clientX - fc.gesture.startClient.x, e.clientY - fc.gesture.startClient.y) > TOUCH_HOLD_SLOP
  ) {
    clearTouchHoldTimer(touchState);
  }
  if (!canvasGestureReady(fc, e)) return;
  if (fc.opts?.canEdit?.() === false && fc.gesture.type !== 'marquee') { cancelGesture(fc); return; }
  if ((fc.gesture.type === 'move' || fc.gesture.type === 'resize' || fc.gesture.type === 'rotate' || fc.gesture.type === 'gscale' || fc.gesture.type === 'grotate' || fc.gesture.type === 'pinch')
    && (!fc.gesture.startClient || Math.hypot(e.clientX - fc.gesture.startClient.x, e.clientY - fc.gesture.startClient.y) > 4)) {
    fc.stageEl.dataset.fcDragging = '1';
  }
  const nat = fc.stage.clientToNative(e.clientX, e.clientY);
  const dxN = nat.x - (fc.gesture.origin?.x ?? fc.stage.clientToNative(fc.gesture.startClient.x, fc.gesture.startClient.y).x);
  const dyN = nat.y - (fc.gesture.origin?.y ?? fc.stage.clientToNative(fc.gesture.startClient.x, fc.gesture.startClient.y).y);

  if (fc.gesture.type === 'marquee' || fc.gesture.type === 'penmarquee') {
    drawRubber(fc, fc.gesture.origin, nat);
    return;
  }
  // CAMERA PAN (plans/104 section 8). Accumulate in NATIVE px and write nothing: the
  // projection is applied by the sequence DOM applier off the model, so the one
  // honest preview is the commit itself - which is why section 8's gesture law for the
  // camera is "drags commit on release", not "on move".
  //
  // Native, not client, because the model is native: `camX` is stage px, and the
  // picture it displaces is on screen at the canvas zoom. Accumulating client px and
  // writing them as model px made a 200 px drag move the shot 100 screen px at 50 %
  // zoom and 400 at 200 % - the picture sliding out from under the cursor, which is
  // the opposite of the direct manipulation the release handler promises and every
  // other drag here performs (`marquee`, `move`, `resize`, `pen` all convert first).
  if (fc.gesture.type === 'campan') {
    const prev = fc.stage.clientToNative(fc.gesture.client.x, fc.gesture.client.y);
    fc.gesture.dx += nat.x - prev.x;
    fc.gesture.dy += nat.y - prev.y;
    fc.gesture.client = { x: e.clientX, y: e.clientY };
    fc.stage.showCamPanHud(fc.gesture.dx, fc.gesture.dy);
    return;
  }
  // …and its shifted twin, in CLIENT px (see CamTiltGesture: an angle has no length
  // in stage space, so a zoom-relative gearing would be gearing by accident).
  if (fc.gesture.type === 'camtilt') {
    fc.gesture.dx += e.clientX - fc.gesture.client.x;
    fc.gesture.dy += e.clientY - fc.gesture.client.y;
    fc.gesture.client = { x: e.clientX, y: e.clientY };
    // The HUD shows the ABSOLUTE landing tilt, so it maps the drag to the same deltas
    // the release will (`rx = -dy·K`, `ry = dx·K`) and asks the panel to compose+clamp.
    fc.stage.showCamTiltHud(-fc.gesture.dy * CAM_TILT_DEG_PER_PX, fc.gesture.dx * CAM_TILT_DEG_PER_PX);
    return;
  }
  // Pen: pull the just-placed node's handles out, the universal click-and-drag idiom.
  // Symmetrically by default; Alt BREAKS the pair and steers only the outgoing arm, which
  // is the gesture tracing lives on - it is how a curve turns a corner into a new curve
  // without giving up the one already drawn. Alt with no drag still places a hard corner,
  // because the break only takes effect past `PEN_PULL_MIN`.
  if (fc.gesture.type === 'pendraw') {
    if (!fc.penDraft) return;
    const i = fc.gesture.index;
    const n = fc.penDraft.nodes[i];
    if (!n) return;
    const pulled =
      Math.hypot(nat.x - fc.gesture.origin.x, nat.y - fc.gesture.origin.y) > PEN_PULL_MIN / fc.penTool.penScale();
    // A click-DRAG is the Bézier idiom: it names a direction AND a length. `hyperbezier`
    // can only honour the direction, and only within a right angle of its chord - past
    // that `hbArm`'s signed shape function puts the control arm on the far side of the
    // node, so the curve leaves in the OPPOSITE direction to the drag, and approaching
    // 90° the arm collapses to zero so the drag stops mattering at all. That is
    // deliberate in the solver (see `hbArm`'s comment: clamping costs convergence), so
    // the fix belongs here: the first real pull promotes the draft to `cubic`, whose
    // lowering honours the handle exactly. The bake is lossless (see `convertKind`), so
    // the shape drawn so far does not move, and the kind pill flips to say what happened.
    if (fc.penDraft.kind === 'hyperbezier' && pulled) {
      fc.penDraft = convertKind(fc.penDraft, 'cubic', fc.penWarm).path;
      fc.penWarm = null;
      announce(t('Switched to Bezier handles - this curve kind honours the handle you drag.'));
      fc.chromeSync.renderChrome();
    }
    const nodes = fc.penDraft.nodes.slice();
    const cur = nodes[i] ?? n; // re-read: the promotion above rebuilds the node array
    // Shift holds the pulled handle to 15 degree steps round its node.
    const { x: dx, y: dy } = fc.penAssist.pullOffset(nat.x - fc.gesture.origin.x, nat.y - fc.gesture.origin.y, e.shiftKey);
    const at = { ...cur, x: fc.gesture.origin.x, y: fc.gesture.origin.y };
    // Whichever branch runs owns the node's continuity outright: `pullHandles` refuses a
    // `corner` node, and `defaultContinuity` is `'corner'` for every kind except
    // `hyperbezier` - so without this a click-drag in a `cubic` draft silently did nothing.
    // Breaking keeps `hIn` exactly where it is: on the first broken frame that is the arm
    // the bake left holding the segment already drawn, so "keep what is behind me, aim what
    // is ahead" needs no recomputation.
    if (e.altKey) fc.penPullBroken = true;
    nodes[i] = !pulled
      ? at
      : fc.penPullBroken
        ? { ...at, continuity: 'corner', hOutX: dx, hOutY: dy }
        : pullHandles({ ...at, continuity: 'smooth' }, dx, dy);
    fc.penDraft = { ...fc.penDraft, nodes };
    fc.penTool.paintPen();
    fc.penTool.positionPenChrome();
    return;
  }
  if (fc.gesture.type === 'pennode') {
    if (!fc.penEdit) return;
    // The pressed node snaps against sibling boxes, the artboard and the path's own still
    // nodes, with the helper and the `.fc-guides` layer a create or resize drag uses; Alt
    // suppresses the snap, as it does for a move, and Shift steps the angle from a
    // neighbouring node instead (pen-assist.ts).
    const { x: sx, y: sy } = fc.penAssist.nodeDragPoint(fc.gesture, nat, e);
    const fr = fc.penEdit.frame;
    const a = frameToLocal(fr, fc.gesture.origin.x, fc.gesture.origin.y);
    const b = frameToLocal(fr, sx, sy);
    fc.gesture.moved = Math.hypot(sx - fc.gesture.origin.x, sy - fc.gesture.origin.y) > 0.01;
    fc.penEdit = {
      ...fc.penEdit,
      path: moveNodes(fc.penEdit.path, fc.gesture.indices, b.x - a.x, b.y - a.y, fc.gesture.start),
    };
    // plan 96 P3 - the bind affordance. The ring follows the pointer, not the node: the
    // node is under the finger and the box is what the drop acts on.
    if (fc.gesture.bindEnd) fc.penTool.setBindHover(fc.penTool.bindableAt(sx, sy, fc.penEdit.id));
    fc.penTool.paintPen();
    fc.penTool.positionPenChrome();
    return;
  }
  if (fc.gesture.type === 'penhandle') {
    if (!fc.penEdit) return;
    // No snapping: a handle is not an object edge, so an alignment guide would be a lie.
    // Shift steps it round its own node. `dragHandle` re-applies the node's continuity on
    // EVERY move, which is what `enforceContinuity` exists for.
    const at = fc.penAssist.handleDragPoint(fc.gesture.index, nat, e.shiftKey);
    const loc = frameToLocal(fc.penEdit.frame, at.x, at.y);
    fc.gesture.moved = true;
    fc.penEdit = {
      ...fc.penEdit,
      path: dragHandle(fc.penEdit.path, fc.gesture.index, fc.gesture.which, loc.x, loc.y),
    };
    fc.penTool.paintPen();
    fc.penTool.positionPenChrome();
    return;
  }
  if (fc.gesture.type === 'create') {
    let px = nat.x,
      py = nat.y;
    if (fc.gridOn && !e.altKey) {
      px = fc.stage.gridRound(px);
      py = fc.stage.gridRound(py);
    } // land on grid
    const snap = snapPoint(
      px,
      py,
      fc.gesture.others as MathAABB[],
      fc.helpers.canvasWH(),
      snapThreshNative(fc),
      fc.authoringGuides?.snapTargets(),
      gestureSnapIndex(fc)
    );
    const corner = { x: snap.x, y: snap.y };
    drawGuides(fc, snap.guides);
    fc.gesture.corner = corner;
    drawRubber(fc, fc.gesture.origin, corner);
    return;
  }
  if (fc.gesture.type === 'line') {
    const to = lineSnap(fc, nat, e.altKey);
    fc.gesture.to = to;
    fc.connectors.drawLineRubber(fc.gesture.origin, to);
    return;
  }
  fc.liveRects?.clear(); // each transform frame below writes every rect it moves afresh
  if (fc.gesture.type === 'pinch') {
    fc.pinch.frame(); // both fingers' spread, twist and travel (pinch.ts)
    flushCanvasPreview(fc);
    fc.chromeSync.renderChromeLive();
    fc.connectors.liveConnUpdate();
    return;
  }
  if (fc.gesture.type === 'move') {
    let mdx = dxN,
      mdy = dyN;
    // Alt and ⌘/Ctrl both drop the guides and the grid (the modifier table).
    if (fc.gesture.selAABB && transformRules('move', e).snap) {
      // Smart guides win: snap the RAW drag to any sibling/artboard edge or centre
      // first, so dragging a card onto another's vertical/horizontal line locks it
      // into alignment (even off-grid). The grid then only rounds whichever axis
      // did NOT catch a guide, so cards stay tidy without fighting alignment.
      const cand = {
        minX: fc.gesture.selAABB.minX + dxN,
        minY: fc.gesture.selAABB.minY + dyN,
        maxX: fc.gesture.selAABB.maxX + dxN,
        maxY: fc.gesture.selAABB.maxY + dyN,
      };
      const snap = snapMove(
        cand as MathAABB,
        fc.gesture.others as MathAABB[],
        fc.helpers.canvasWH(),
        snapThreshNative(fc),
        fc.authoringGuides?.snapTargets(),
        gestureSnapIndex(fc)
      );
      mdx = dxN + snap.dx;
      mdy = dyN + snap.dy;
      if (fc.gridOn) {
        // An angled guide constrains both coordinates; grid rounding either
        // coordinate afterwards would pull the object back off the line.
        const diagonal = snap.guides.some((g) => g.x1 !== g.x2 && g.y1 !== g.y2);
        const xAligned = diagonal || snap.guides.some((g) => g.x1 === g.x2);
        const yAligned = diagonal || snap.guides.some((g) => g.y1 === g.y2);
        if (!xAligned) mdx = fc.stage.gridRound(fc.gesture.selAABB.minX + dxN) - fc.gesture.selAABB.minX;
        if (!yAligned) mdy = fc.stage.gridRound(fc.gesture.selAABB.minY + dyN) - fc.gesture.selAABB.minY;
      }
      drawGuides(fc, snap.guides);
    } else clearGuides(fc);
    fc.gesture.moveDelta = { dx: mdx, dy: mdy };
    for (const [i, r] of fc.gesture.start) applyLiveRect(fc, i, { ...r, x: r.x + mdx, y: r.y + mdy });
    flushCanvasPreview(fc);
    fc.chromeSync.renderChromeLive();
    fc.connectors.liveConnUpdate();
    return;
  }
  if (fc.gesture.type === 'resize') {
    let sdx = dxN,
      sdy = dyN;
    // The modifier table: Shift keeps the aspect from the axis that moved further, Alt
    // works from the centre with the dragged edge on the pointer and the guides still on,
    // and ⌘/Ctrl suspends the guides and the grid. A Scale is uniform whatever Shift says.
    const rules = transformRules(fc.gesture.content ? 'scale' : 'resize', e);
    if ((fc.gesture.startRect.rot || 0) === 0 && rules.snap) {
      // The dragged edge or corner snaps, not the pointer, so a press off the handle's
      // centre (or in an edge strip) still puts the edge on the guide. An axis the
      // handle does not drive snaps the pointer, as it always did.
      const sr = fc.gesture.startRect;
      const hp = handleDragPoint({ minX: sr.x, minY: sr.y, maxX: sr.x + sr.w, maxY: sr.y + sr.h }, fc.gesture.handle, dxN, dyN);
      const ax = hp.x ?? nat.x,
        ay = hp.y ?? nat.y;
      let px = ax,
        py = ay;
      if (fc.gridOn) {
        px = fc.stage.gridRound(px);
        py = fc.stage.gridRound(py);
      }
      const snap = snapPoint(
        px,
        py,
        fc.gesture.others as MathAABB[],
        fc.helpers.canvasWH(),
        snapThreshNative(fc),
        fc.authoringGuides?.snapTargets(),
        gestureSnapIndex(fc)
      );
      sdx += snap.x - ax;
      sdy += snap.y - ay;
      drawGuides(fc, snap.guides);
    } else clearGuides(fc);
    // Scale mode forces the aspect, and the element previews the content at k (plan 311).
    const sc = fc.gesture.content
      ? uniformResize(fc.gesture.startRect, fc.gesture.handle, sdx, sdy, { fromCentre: rules.fromCentre, minSize })
      : null;
    // A circle stays a circle: lock its aspect (1:1) through the resize, as if Shift
    // were held. Its startRect is already square, so any handle keeps w === h.
    const nr = sc ? sc.rect : resizeRect(fc.gesture.startRect, fc.gesture.handle, sdx, sdy, {
      minSize,
      keepAspect: rules.keepAspect || fc.fieldPanels.isCircle(fc.select.getBoxes()[fc.gesture.index]),
      aspectFrom: 'dominant',
      fromCentre: rules.fromCentre,
      mirror: true,
      keepThin: true,
    });
    if (sc) fc.gesture.k = sc.k;
    applyLiveRect(fc, fc.gesture.index, { ...nr, rot: fc.gesture.startRect.rot }, sc?.k);
    fc.gesture.liveRect = { ...nr, rot: fc.gesture.startRect.rot };
    flushCanvasPreview(fc);
    fc.chromeSync.renderChromeLive();
    fc.connectors.liveConnUpdate();
    return;
  }
  if (fc.gesture.type === 'rotate') {
    const c = fc.gesture.centerClient;
    let deg =
      (Math.atan2(e.clientY - c.y, e.clientX - c.x) * 180) / Math.PI -
      fc.gesture.pointerStartDeg +
      fc.gesture.startRect.rot!;
    deg = normAngle(deg); // keep stored rotation in [-180, 180)
    deg = rotateSnap(deg, transformRules('rotate', e).rotate); // magnet, Shift steps, or free
    const live = { ...fc.gesture.startRect, rot: deg };
    applyLiveRect(fc, fc.gesture.index, live);
    fc.gesture.liveRect = live;
    flushCanvasPreview(fc);
    fc.chromeSync.renderChromeLive();
    return;
  }
  if (fc.gesture.type === 'gscale') {
    // The travel from the PRESS, so nothing changes at the press. The modifier table, the
    // uniform fallback and the edge snapping live in selection-transform.ts.
    const { next, k, guides } = fc.selectionTransform.scaleFrame(fc.gesture, e, dxN, dyN);
    drawGuides(fc, guides);
    if (fc.gesture.content) fc.selectionTransform.previewScale(fc.gesture, next, k);
    else for (const i of fc.gesture.sel) applyLiveRect(fc, i, boxRect(next[i], cfg));
    fc.gesture.k = k;
    fc.gesture.liveBoxes = next;
    flushCanvasPreview(fc);
    fc.chromeSync.renderChromeLive();
    fc.connectors.liveConnUpdate();
    return;
  }
  if (fc.gesture.type === 'grotate') {
    const { centre, startBoxes } = fc.gesture;
    let deg = (Math.atan2(nat.y - centre.y, nat.x - centre.x) * 180) / Math.PI - fc.gesture.pointerStartDeg;
    deg = rotateSnap(deg, transformRules('rotate', e).rotate);
    // An artboard never turns (the render draws pages upright), and it does not orbit
    // the pivot either: it stays exactly where it is while the rest of the set turns.
    const turning = fc.gesture.sel.filter((i) => !isFrameRow(fc, startBoxes[i]));
    const next = rotateGroup(startBoxes, turning, centre, deg, cfg);
    for (const i of fc.gesture.sel) applyLiveRect(fc, i, boxRect(next[i], cfg));
    fc.gesture.deg = deg;
    fc.gesture.liveBoxes = next;
    flushCanvasPreview(fc);
    fc.chromeSync.renderChromeLive();
    fc.connectors.liveConnUpdate();
    return;
  }
}
export function onGestureEnd(fc: FcCtx, e: PointerEvent): void {
  const { CAM_TILT_DEG_PER_PX, canvasEl, cfg, frameCfg, minSize, timeCfg } = fc;
  if (!fc.gesture || !ownsPointer(fc.gesture, e.pointerId)) return;
  if (e.type === 'pointercancel' || !canvasGestureReady(fc) || fc.opts?.canEdit?.() === false && fc.gesture.type !== 'marquee' || fc.layout && !fc.layout.gestureReady(fc.gesture.type)) {
    if (fc.gesture.type === 'pinch') { cancelGesture(fc); fc.pinch.release(); return; } // the fingers left go to the stage (pinch.ts)
    cancelGesture(fc); return;
  }
  const g = fc.gesture;
  if (g.type !== 'tap' && g.type !== 'marquee' && g.type !== 'penmarquee') beginCanvasFeedback(fc.runtime, 'pointer-commit', e.timeStamp);
  // Apply any pending (coalesced) move first so the drop commits the final pointer
  // position, then drop the scheduled frame.
  if (fc.moveRaf) {
    cancelAnimationFrame(fc.moveRaf);
    fc.moveRaf = 0;
  }
  if (fc.pendingMove) {
    const pe = fc.pendingMove;
    fc.pendingMove = null;
    applyGestureMove(fc, pe);
    finishCanvasFeedback(fc.runtime, 'pointer-preview');
  }
  try {
    canvasEl.releasePointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  fc.connectors.endLiveConnectors(); // restore the tool's committed connector layer after a drag
  if (g.type === 'pinch') { fc.pinch.end(); return; } // either finger's lift ends it (pinch.ts)

  if (g.type === 'tap') {
    const moved = Math.hypot(e.clientX - g.startClient.x, e.clientY - g.startClient.y);
    if (moved < 6) {
      const natTap = fc.stage.clientToNative(e.clientX, e.clientY);
      const tapBoxes = fc.select.getBoxes();
      const lockedHit = fc.select.lockedHitAt?.(tapBoxes, natTap.x, natTap.y) ?? -1;
      if (lockedHit >= 0) {
        fc.select.showLockPill?.(tapBoxes, lockedHit, e.clientX, e.clientY);
      } else if (fc.hierarchyScope) {
        fc.hierarchy?.leaveScope();
        fc.modes.toPointer();
      } else {
        fc.selection = new Set<string>();
        fc.modes.toPointer();
        fc.chromeSync.renderChrome();
      }
    }
    fc.gesture = null;
    return;
  }

  const nat = fc.stage.clientToNative(e.clientX, e.clientY);
  if (g.type === 'line') {
    const moved = Math.hypot(e.clientX - g.startClient.x, e.clientY - g.startClient.y);
    const to = g.to ?? lineSnap(fc, nat, e.altKey);
    endGesture(fc);
    fc.connectors.hideConnectLayer();
    clearGuides(fc);
    // A tap is a mis-click, and a zero-length line is not a shape: neither commits - the
    // same floor `penFinishDraw` puts under a one-node draft.
    if (moved < 6 || (Math.abs(to.x - g.origin.x) < 0.5 && Math.abs(to.y - g.origin.y) < 0.5)) {
      fc.modes.toPointer();
      return;
    }
    fc.penTool.commitPathBox(
      {
        kind: 'line',
        closed: false,
        nodes: [
          { x: g.origin.x, y: g.origin.y, continuity: 'corner' },
          { x: to.x, y: to.y, continuity: 'corner' },
        ],
      },
      fc.modes.lineBoxSeed()
    );
    fc.modes.toPointer();
    return;
  }
  const boxes = fc.select.getBoxes();

  if (g.type === 'pencil') {
    endGesture(fc);
    fc.pencil.finish(nat);
    return;
  }
  // Pen: placing a node commits NOTHING - the draft is a draft until the path ends, which
  // is what makes the whole drawing one undo step (see `penFinishDraw`).
  if (g.type === 'pendraw') {
    endGesture(fc);
    fc.penCursor = nat;
    fc.penTool.paintPen();
    fc.penTool.syncPenChrome();
    fc.penTool.penCtxBar();
    return;
  }
  if (g.type === 'pennode' || g.type === 'penhandle') {
    const moved = g.moved === true;
    const next = fc.penEdit ? fc.penEdit.path : null;
    // plan 96 P3 - landing an end node ON a box attaches it; landing it anywhere else
    // detaches it. Read BEFORE endGesture(), which clears the hover.
    const bindTo =
      g.type === 'pennode' && g.bindEnd && moved
        ? { which: g.bindEnd, id: fc.bindHover ?? '' }
        : null;
    const editId = fc.penEdit?.id ?? '';
    fc.penTool.setPathSvgHidden(false);
    fc.penTool.setBindHover(null);
    endGesture(fc);
    if (moved && next) fc.penTool.penEditWrite(next);
    else fc.chromeSync.renderChrome();
    if (bindTo && editId) fc.penTool.applyBinding(editId, bindTo.which, bindTo.id);
    return;
  }
  if (g.type === 'penmarquee') {
    const moved = Math.hypot(e.clientX - g.startClient.x, e.clientY - g.startClient.y);
    if (fc.penEdit) {
      if (moved < 6) {
        if (!g.additive) {
          fc.penSel = new Set<number>();
          fc.penHandleSel = new Set<string>();
        }
      } else {
        const r = normDragRect(g.origin.x, g.origin.y, nat.x, nat.y, 0);
        const inR = (p: Point): boolean =>
          p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
        const pts = fc.penTool.penNodePoints();
        const nodeHits = pts.reduce<number[]>(
          (acc, pt, i) => (inR(pt.at) ? (acc.push(i), acc) : acc),
          []
        );
        // In "nodes + control points" mode, a marquee also grabs any handle whose point
        // falls in the box - the direct-selection behaviour Illustrator/Inkscape users
        // expect. Nodes-only mode (the default) leaves handles alone.
        const handleHits: string[] = [];
        if (fc.penSelectHandles && fc.penEdit && kindReadsHandles(fc.penEdit.path.kind)) {
          pts.forEach((pt, i) => {
            if (pt.hIn && inR(pt.hIn)) handleHits.push(`${i}:in`);
            if (pt.hOut && inR(pt.hOut)) handleHits.push(`${i}:out`);
          });
        }
        if (g.additive) {
          for (const i of nodeHits) fc.penSel.add(i);
          for (const k of handleHits) fc.penHandleSel.add(k);
        } else {
          fc.penSel = new Set(nodeHits);
          fc.penHandleSel = new Set(handleHits);
        }
      }
    }
    endGesture(fc);
    fc.ctxSelKey = null;
    fc.chromeSync.renderChrome();
    return;
  }

  if (g.type === 'create') {
    const moved = Math.hypot(e.clientX - g.startClient.x, e.clientY - g.startClient.y);
    // A circle seed must be born square (seedBox takes its geometry from the drawn
    // rect, not the seed's w/h), so a tap uses one default diameter and a drag squares
    // to its smaller side (anchored at the drag's top-left).
    const circleSeed = cfg.shapeField && String(g.seed?.[cfg.shapeField]) === 'circle';
    // A tap with the Artboard tool means "a page here" - size it to the export/page
    // dimensions, not the tiny generic default. Dragging still sizes it freely.
    const frameSeed = !!frameCfg && String(g.seed?.[cfg.kindField]) === frameCfg.frameKind;
    let rect: Rect;
    if (moved < 6) {
      // A tap (no drag) drops a default-sized box centred on the point.
      const cd = fc.helpers.canvasWH();
      const w = frameSeed ? cd.w : circleSeed ? 400 : 320;
      const h = frameSeed ? cd.h : circleSeed ? 400 : 200;
      rect = { x: g.origin.x - w / 2, y: g.origin.y - h / 2, w, h };
    } else {
      const c = g.corner || nat;
      rect = normDragRect(g.origin.x, g.origin.y, c.x, c.y, minSize);
      if (circleSeed) {
        const s = Math.max(minSize, Math.min(rect.w, rect.h));
        rect = { x: rect.x, y: rect.y, w: s, h: s };
      }
    }
    const id = fc.select.freshId(boxes);
    let box = seedBox(cfg, {}, g.seed, rect as MathRect, id);
    box = fc.document.clampToWorkArea(box);
    if (fc.gridOn && !e.altKey)
      box = {
        ...box,
        [cfg.xField]: fc.stage.gridRound(num(box[cfg.xField], 0)),
        [cfg.yField]: fc.stage.gridRound(num(box[cfg.yField], 0)),
      };
    fc.selection = new Set([id]);
    // The Animation and Video add-kinds both seed kind:'image' (they render through
    // the image field), so they also match wasImage - check them FIRST and open the
    // type-constrained picker instead of the general image one.
    const wasLottie = fc.armedKind?.id === 'lottie';
    const wasVideo = fc.armedKind?.id === 'video';
    // Sequence Studio's kinds. `clip` seeds kind:'image' too, so - like Animation and
    // Video - it must be recognised BEFORE wasImage or it would open the general image
    // picker. `tool` also seeds kind:'image', and it still opens the UNTYPED picker -
    // that is where the Lolly-link / saved-session path lives, and the picker is
    // already handed `editTool` so a chosen tool opens its inputs first - but it asks
    // for the Tools pane, so the tool grid is what the user ends up on. Same idea as the
    // typed kinds above: the pane matches the kind that was added.
    // `card` seeds kind:'box' and takes no asset at all - it is authored like text.
    // An add-kind id this switch doesn't know keeps its seed-derived behaviour.
    const wasClip = fc.armedKind?.id === 'clip';
    const wasAudio = fc.armedKind?.id === 'audio' || g.seed?.[cfg.kindField] === 'audio';
    const wasCard = fc.armedKind?.id === 'card';
    const wasTool = fc.armedKind?.id === 'tool';
    const wasCamera = fc.armedKind?.id === 'camera' || g.seed?.[cfg.kindField] === 'camera';
    // A 3D SCENE (plan 265 milestone 3). Read off the seeded kind as well as the add-kind
    // id, exactly like `camera` above: it is a kind of its own, so the seed alone
    // identifies it wherever the gesture came from.
    const wasScene = fc.armedKind?.id === '3d' || g.seed?.[cfg.kindField] === '3d';
    // A WEB PAGE box (plan 288) arrives with no link, so the inspector opens on it with
    // the link field ready for a paste.
    const wasWeb = fc.armedKind?.id === 'web' || g.seed?.[cfg.kindField] === 'web';
    const wasImage =
      !wasLottie &&
      !wasVideo &&
      !wasClip &&
      !wasAudio &&
      !wasTool &&
      (g.seed?.[cfg.kindField] === 'image' || fc.armedKind?.id === 'image');
    const wasText = g.seed?.[cfg.kindField] === 'text' || fc.armedKind?.id === 'text' || wasCard;
    // Read BEFORE toPointer(): exitCreate clears the pending time with the armed kind.
    const addAtMs = fc.pendingAddAtMs;
    fc.modes.toPointer(); // the gesture consumed the armed kind - back to the pointer
    endGesture(fc);
    // A card is authored like text, so it takes the same legibility pass.
    if (wasText) box = fc.select.withLegibleInk(box, boxes);
    // Containment-on-create: the new box ends up in whatever frame its centre falls in
    // (dead unless frameCfg). It is the last element of the array, so index boxes.length.
    // A DRAWN artboard also takes the next explicit page order (plans/179 A9), which is
    // why the commit reads the pair back rather than `boxes`: seeding a legacy doc's
    // order rewrites frame rows, and both halves belong in this one commit.
    const made = fc.document.withNewFrameOrder(boxes, box);
    const created = fc.select.assignFrames([...made.boxes, made.box], new Set([made.boxes.length]));
    if (wasText && !wasCard && fc.storyText?.available()) {
      if (moved < 6) { created[created.length - 1]![cfg.xField] = g.origin.x; created[created.length - 1]![cfg.yField] = g.origin.y; }
      void fc.storyText.create(created, id, moved < 6 && g.seed?.[fc.cv.textFrameField!] !== 'fixed' ? 'auto-width' : 'fixed', addAtMs);
      return;
    }
    fc.select.commit(created);
    // Added from the timeline, so it arrives TIMED at the playhead instead of as scenery
    // (the rail's plus keeps that default). The panel's promote() owns the write - one
    // commit through moveOverlay + setDuration - so no timing arithmetic lives here.
    // `dur: null` is deliberate and load-shifting: this box was created a moment ago
    // and its asset picker has not even opened, so nothing on the canvas knows how long
    // its media is. Authoring a length HERE would pin a 45s audio track to 3s and would
    // overwrite the `card` kind's own seeded 2.5s. Unauthored, the seq pack derives it
    // from the media and an overlay runs to the sequence end - same as a canvas add.
    // (One exception, owned by promoteRows: at/after the sequence end - where the
    // playhead parks after a play-through, and where an untimed doc always is - an
    // open window would be EMPTY, so promote authors a real length there instead.)
    if (addAtMs != null) fc.timelinePanel?.promote(id, { start: addAtMs / 1000, dur: null });
    // A new timed box is only useful next to a timeline, so creating one opens it - and
    // a CAMERA needs the timeline up too, because camera mode (and with it the shift-drag
    // tilt / drag-pan gestures, plans/104 section 8) only arms while `cameraModeId()` sees an
    // OPEN timeline. Without this, adding a camera left the timeline shut and a shift-drag
    // fell through to the marquee - "tilt doesn't work" until you happened to open it.
    if (timeCfg && (wasClip || wasCard || wasAudio || wasCamera)) fc.timeline.openTimeline();
    // A scene box arrives carrying the manifest's seeded scene, which is the same badge
    // for everyone, so the studio opens straight away - the same promise the media kinds
    // make by opening a picker. It is the SCENE editor rather than an asset picker, and
    // it is deferred by a macrotask for the same reason they are: the commit above has to
    // reach the model (and the box has to exist) before a modal reads it back.
    if (wasScene) setTimeout(() => { void fc.objects.openStudio([id]); }, 0);
    else if (wasWeb) setTimeout(() => {
      fc.inspectorPort?.reveal('web');
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('input[data-fld="web"]')?.focus());
    }, 0);
    else if (wasLottie) setTimeout(() => fc.objects.pickImage({ pickType: 'lottie', initialTab: 'library' }), 0);
    else if (wasVideo || wasClip)
      setTimeout(() => fc.objects.pickImage({ pickType: 'video', initialTab: 'library' }), 0);
    else if (wasAudio)
      setTimeout(() => fc.objects.pickImage({ pickType: 'audio', initialTab: 'library' }), 0);
    else if (wasTool) setTimeout(() => fc.objects.pickImage({ initialTab: 'tools' }), 0);
    else if (wasImage) setTimeout(() => fc.objects.pickImage({ initialTab: 'library' }), 0);
    else if (wasText && cfg.textField) fc.textEdit.editAfterPaint(id, { selectAll: true });
    return;
  }
  if (g.type === 'campan') {
    const { dx, dy } = g;
    endGesture(fc);
    // ONE commit on release, and only when the shot actually moved. `cameraWrite`
    // resolves WHICH keyframe it ends up on (the latch, section 8) and returns the array
    // unchanged when there is nowhere honest to put it.
    //
    // NEGATED, because the content follows the hand: the projection subtracts camX
    // (`cx' = W/2 + (cx − camX − W/2)·eff`), so a camera moving right slides the
    // scene left. Dragging right has to move the picture right, which is the direct
    // manipulation every other drag in this canvas performs - and `dx`/`dy` arrive in
    // NATIVE px for the same reason (see CamPanGesture), so the shot keeps up with the
    // hand at every canvas zoom instead of only at 100 %.
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      const next = fc.timelinePanel?.cameraWrite(boxes, { x: -dx, y: -dy });
      if (next && next !== boxes) fc.select.commit(next);
    }
    return;
  }
  if (g.type === 'camtilt') {
    const { dx, dy } = g;
    endGesture(fc);
    // DIRECT MANIPULATION, like every other drag here: you are turning the ARTWORK,
    // not aiming the lens. Drag DOWN and the near edge comes toward you at the bottom
    // of frame - which is `rx` NEGATIVE in the engine's convention (see
    // `surfaceMatrix`: negative Tilt X pitches the camera nose-down over the surface,
    // far edge receding to a horizon at the top). Drag RIGHT and the right-hand edge
    // comes nearer, which is `ry` positive. Aiming the lens instead would invert both
    // and put the horizon where the hand did not ask for it.
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      const next = fc.timelinePanel?.cameraWrite(boxes, {
        rx: -dy * CAM_TILT_DEG_PER_PX,
        ry: dx * CAM_TILT_DEG_PER_PX,
      });
      if (next && next !== boxes) fc.select.commit(next);
    }
    return;
  }
  if (g.type === 'marquee') {
    const moved = Math.hypot(e.clientX - g.startClient.x, e.clientY - g.startClient.y);
    if (moved < 6) {
      const lockedHit = fc.select.lockedHitAt?.(boxes, nat.x, nat.y) ?? -1;
      if (lockedHit >= 0) {
        fc.select.showLockPill?.(boxes, lockedHit, e.clientX, e.clientY);
      } else if (fc.hierarchyScope && !g.additive) {
        fc.hierarchy?.leaveScope();
        fc.edges.deselectEdge();
      } else {
        fc.selection = new Set<string>();
        fc.edges.deselectEdge();
      }
    } else {
      // A marquee grabs cards AND any connector lines it crosses - a mixed selection
      // (card handles + the connector panel editing every selected line at once).
      const rect = normDragRect(g.origin.x, g.origin.y, nat.x, nat.y, 0);
      // plans/179 A13: an ARTBOARD joins the selection only when the band encloses it
      // whole (Figma's rule). Rubber-banding over two cards used to grab the page they
      // sit on as well, so the next Fill recoloured the slide and Delete removed it.
      // Children keep the ordinary "touched by the band" rule.
      const raw = pickMarquee(boxes, rect, cfg, fc.select.seqHiddenSkip(boxes));
      const kept = frameCfg
        ? filterMarqueeFrames(boxes, raw, rect, { ...cfg, frameKind: frameCfg.frameKind })
        : raw;
      const hits = fc.hierarchy?.selectionIds(boxes, kept) || kept.map((i: number) => fc.select.idOf(boxes[i], i));
      const edgeHits = fc.edges.edgesInRect(rect);
      if (g.additive) {
        for (const id of hits) fc.selection.add(id);
        for (const id of edgeHits) fc.selectedEdges.add(id);
      } else {
        fc.selection = new Set(hits);
        fc.selectedEdges = new Set(edgeHits);
      }
      if (fc.selectedEdges.size) fc.edges.setHoverEdge(null);
    }
    endGesture(fc);
    fc.chromeSync.renderChrome(); // card chrome + edge highlights (via renderChrome)
    if (fc.selectedEdges.size) fc.edges.openEdgePanel();
    else fc.edges.closeEdgePanel();
    return;
  }
  if (g.type === 'move') {
    const d = g.moveDelta || { dx: 0, dy: 0 };
    const sel = g.sel;
    const narrow = g.narrow;
    endGesture(fc, true);
    if (Math.abs(d.dx) > 0.5 || Math.abs(d.dy) > 0.5) {
      // PLAYHEAD-CONTEXTUAL WRITES (plans/104 section 8). The gesture is untouched - the
      // preview path never knew about this and still does not - and the redirection
      // happens HERE, at the one commit, which is what keeps a keyframed drag one
      // undo step exactly like an ordinary one.
      //
      // A MIXED selection is split rather than refused: the boxes parked on a
      // keyframe are posed, the rest are moved, and both halves compose into ONE
      // array committed once. Refusing the whole gesture because one box in five is
      // not animated would make the feature feel like a mode, which is the thing
      // this model exists to avoid.
      const kfIds = new Set(
        fc.timelinePanel?.kfPoseIds([...sel].map((i) => fc.select.idOf(boxes[i], i))) ?? []
      );
      const moveIdx = [...sel].filter((i) => !kfIds.has(fc.select.idOf(boxes[i], i)));
      let next = moveIdx.length ? moveBoxes(boxes, moveIdx, d.dx, d.dy, cfg) : boxes;
      if (kfIds.size && fc.timelinePanel)
        next = fc.timelinePanel.kfPoseWrite(next, [...kfIds], { x: d.dx, y: d.dy });
      // Containment-on-drop: the moved boxes re-bucket into the frame their centre
      // now ends up in. moveBoxes preserves index order, so g.sel indices stay valid -
      // and only the boxes that actually MOVED are re-bucketed: a posed box's own
      // geometry never changed, so it cannot have crossed a frame edge.
      fc.select.commit(fc.layout.drop(boxes, fc.select.assignFrames(fc.select.cascadeFrameChildren(boxes, next, moveIdx), new Set(moveIdx)), moveIdx, e.altKey));
    } else {
      // The press never became a drag, so honour the click's own meaning: narrow the
      // multi-selection to the box that was clicked (plan 179 C4). `ctxSelKey` is reset
      // because the object bar's controls are gated by what is selected, and the bar
      // must not survive a selection it no longer describes.
      if (narrow?.length) {
        fc.selection = new Set(narrow);
        fc.ctxSelKey = null;
      }
      fc.chromeSync.renderChrome();
    }
    return;
  }
  if (g.type === 'resize' || g.type === 'rotate') {
    const live = g.liveRect || g.startRect;
    const idx = g.index;
    const rotId = fc.select.idOf(boxes[idx], idx);
    // BOTH gestures are pose channels now. Rotate always was (`r`); RESIZE became one
    // at P1 (plans/104 section 5.2, REVERSED - Andy, 2026-08-12 hands-on: "I can't change
    // width and height of elements and have them tween"), so a resize ON a diamond
    // writes `w`/`h` and a resize anywhere else still writes the box itself.
    //
    // The two channels compose differently and the difference is not cosmetic: `w`/`h`
    // are ABSOLUTE px that replace the box's own size for their segment, so they are
    // written with 'set' - a dragged handle produces the new WIDTH, not a change to it
    // - while the origin shift an nw/n/w handle also produces is a `x`/`y` DELTA and
    // is written with 'add', because those channels are offsets from the authored
    // position. Two folds over one array, one commit, one undo step.
    //
    // ZERO DELTA IS NOT A POSE. `liveRect` is only ever assigned in pointermove, so a
    // press-and-release on a handle leaves `live === g.startRect` and every delta
    // exactly 0 - and a redirected write of `{ r: 0 }` is not a no-op: `kfActiveChannels`
    // ADDS `r` to the box's channel set, so on a track that does not already animate
    // rotation (a URL-authored `t0_x0*t1000_x40`, or one built from the inspector's
    // z/s/o/b fields) a click on the handle rewrites the wire and spends an undo step on
    // a gesture that moved nothing. The move branch above is guarded for the same reason
    // (0.5px there); below the tolerance this falls through to the base write, which is
    // the identical no-op an unkeyframed box already gets - the two stay in step.
    const dr = g.type === 'rotate' ? num(live.rot, 0) - num(g.startRect.rot, 0) : 0;
    const dw = num(live.w, 0) - num(g.startRect.w, 0);
    const dh = num(live.h, 0) - num(g.startRect.h, 0);
    const onDiamond = (fc.timelinePanel?.kfPoseIds([rotId]).length ?? 0) > 0;
    const rotKf = g.type === 'rotate' && Math.abs(dr) > 0.01 && onDiamond;
    const sizeKf = g.type === 'resize' && (Math.abs(dw) > 0.5 || Math.abs(dh) > 0.5) && onDiamond;
    // A Scale press that never grew or shrank the box is a click, and writes nothing.
    if (g.type === 'resize' && g.content && Math.abs(dw) <= 0.5 && Math.abs(dh) <= 0.5) {
      endGesture(fc);
      fc.chromeSync.renderChrome();
      return;
    }
    endGesture(fc, true);
    if (rotKf && fc.timelinePanel) {
      fc.select.commit(fc.timelinePanel.kfPoseWrite(boxes, [rotId], { r: dr }));
      return;
    }
    if (sizeKf && fc.timelinePanel) {
      let next = fc.timelinePanel.kfPoseWrite(boxes, [rotId], { w: live.w, h: live.h }, 'set');
      // An nw/n/w handle moves the ORIGIN as well as the size. Without this the box
      // would grow from its top-left in the preview (which is what the fold does with
      // `w`/`h` alone) while the handle the user is holding says it grew from the
      // opposite corner.
      const dx = num(live.x, 0) - num(g.startRect.x, 0);
      const dy = num(live.y, 0) - num(g.startRect.y, 0);
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        next = fc.timelinePanel.kfPoseWrite(next, [rotId], { x: dx, y: dy });
      }
      // A Scale's content goes to the base row; the size stays the pose written above.
      const scaled = fc.selectionTransform.withScale(g, next);
      fc.select.commit(scaled.boxes, scaled.patch, scaled.label, scaled.frames);
      return;
    }
    // Containment-on-resize: a resize/rotate can move the box's centre across a frame
    // edge, so re-bucket the single edited box. An nw/n/w handle on a FRAME moves its
    // origin too - cascade members with it (Figma semantics: children keep their
    // frame-local position), exactly like the move and group-transform commits.
    const resized = boxes.map((b, i) => (i === idx ? withRect(b, live, cfg) : b));
    const scaled = fc.selectionTransform.withScale(g, fc.select.assignFrames(fc.select.cascadeFrameChildren(boxes, resized, [idx]), new Set([idx])));
    fc.select.commit(scaled.boxes, scaled.patch, scaled.label, scaled.frames);
    return;
  }
  if (g.type === 'gscale' || g.type === 'grotate') {
    // ZERO DELTA IS A CLICK, as for move and resize: a press and release on a group
    // handle that moved nothing past the tolerance writes nothing and spends no undo
    // step, and the preview is put back on the model.
    const next = groupTransformChanged(fc, g) ? g.liveBoxes : undefined;
    const sel = g.sel;
    endGesture(fc, !!next);
    // Containment-on-group-transform: every scaled/rotated box re-buckets. g.liveBoxes
    // is a full index-aligned array, so g.sel indices stay valid.
    if (next) {
      // Only this gesture's geometry is final. Keep content another editor changed
      // after the last pointer frame, and address rows by their stable identity.
      const byId = new Map(sel.map(i => [fc.select.idOf(next[i], i), boxRect(next[i], cfg)]));
      const merged = boxes.map((box, i) => { const rect = byId.get(fc.select.idOf(box, i)); return rect ? withRect(box, rect, cfg) : box; });
      const selected = boxes.flatMap((box, i) => byId.has(fc.select.idOf(box, i)) ? [i] : []);
      // Scale mode adds each member's content, on its current row, by the same k.
      const scaled = fc.selectionTransform.withScale(g, fc.select.assignFrames(fc.select.cascadeFrameChildren(boxes, merged, selected), new Set(selected)));
      fc.select.commit(scaled.boxes, scaled.patch, scaled.label, scaled.frames);
    }
    else fc.chromeSync.renderChrome();
    return;
  }
  endGesture(fc);
}
/**
 * Apply a rect to a live box DOM element during a gesture (no model write), and record
 * it in `fc.liveRects` for the chrome, connectors and readouts. A group row has no
 * element, so the record is made before the element lookup.
 *
 * The transform is rebuilt from the box's OWN fields (flip, tilt) with the live
 * rotation, in the order the Design hook composes them, and never read back from
 * `el.style`, where the sequence applier writes its poses. `k` is Scale mode's live
 * preview: the element keeps its start size, centred on the live centre, and
 * `scale(k)` grows its content exactly as the committed scale will. `paint` false
 * records the rect without writing the element, for a box drawn inside a page that
 * is itself scaling.
 */
export function applyLiveRect(fc: FcCtx, index: number, r: Rect, k = 1, paint = true): void {
  previewCanvasRect(fc, index, r);
  const { FLIP_H_FIELD, FLIP_V_FIELD, canFlip, cv, frameCfg, pages } = fc;
  const boxes = fc.select.getBoxes();
  const box = boxes[index];
  const id = fc.select.idOf(box, index);
  fc.liveRects ??= new Map();
  fc.liveRects.set(id, r);
  const el = paint ? fc.stage.liveBoxEl(id) : null;
  if (!el) return;
  const kk = Number.isFinite(k) && k > 0 ? k : 1;
  const w = r.w / kk, h = r.h / kk;
  // r is in GLOBAL native coords; the element positions relative to its page frame.
  const fo = fc.stage.frameOffsetOfEl(el);
  // A centred or outside stroke draws the element grown past its frame by this much on
  // each side (the Design renderer's boxCss), so the live element keeps the same reach.
  const out = box && !isFrameRow(fc, box) ? designStrokeOutset(box) : [0, 0, 0, 0];
  el.style.left = Math.round(r.x + (r.w - w) / 2 - fo.x) - out[3]! + 'px';
  el.style.top = Math.round(r.y + (r.h - h) / 2 - fo.y) - out[0]! + 'px';
  el.style.width = Math.max(1, Math.round(w)) + out[1]! + out[3]! + 'px';
  el.style.height = Math.max(1, Math.round(h)) + out[0]! + out[2]! + 'px';
  // An artboard's page carries no transform of its own in the render, so only the
  // rotation it always previewed with is written there, never a flip or a tilt that
  // would turn every member riding inside the page.
  const pose: BoxPose = { rot: r.rot };
  if (box && !isFrameRow(fc, box)) {
    if (canFlip) { pose.flipH = box[FLIP_H_FIELD]; pose.flipV = box[FLIP_V_FIELD]; }
    if (cv.rxField) pose.rx = box[cv.rxField];
    if (cv.ryField) pose.ry = box[cv.ryField];
  }
  el.style.transform = boxTransformCss(pose, kk);
  // Multi-page: a box dragged toward a higher-index page spills (unclipped) into that
  // page's rectangle, but the later frame's opaque background paints OVER it (same
  // stacking context, tree order). A positive z-index hoists the live box above every
  // later frame for the duration of the drag; endGesture clears it (and the next paint
  // rebuilds the element clean). No-op for single-page editors (Design).
  if (pages || frameCfg) el.style.zIndex = '9999';
}
/** Did a group scale or turn change anything? A member moving or resizing by more than
 *  0.5 px counts, the tolerance the move and resize commits use; a turn needs more than
 *  0.01 degree, the rotate commit's own. */
function groupTransformChanged(fc: FcCtx, g: GScaleGesture | GRotateGesture): boolean {
  const { cfg } = fc;
  const next = g.liveBoxes;
  if (!next) return false;
  if (g.type === 'grotate') return Math.abs(g.deg ?? 0) > 0.01;
  return rectsChanged(g.sel.map((i) => [boxRect(g.startBoxes[i], cfg), boxRect(next[i], cfg)] as const));
}
/** Is this row an artboard (the frame kind)? */
export function isFrameRow(fc: FcCtx, box: Box | undefined): boolean {
  return !!fc.frameCfg && String(box?.[fc.cfg.kindField] ?? '') === fc.frameCfg.frameKind;
}
/**
 * Does the set hold a LOCKED row, by its own layer flag or by a locked group above the
 * row? A locked layer draws normally and refuses every pointer transform, so a
 * selection holding one (the navigator can select a locked row) gets no handles.
 */
export function selectionLocked(fc: FcCtx, boxes: Box[], indices: readonly number[]): boolean {
  const lockF = fc.frameCfg?.lockedField;
  if (lockF && indices.some((i) => boolOf(boxes[i]?.[lockF], false))) return true;
  if (!fc.hierarchy?.enabled()) return false;
  const index = designHierarchyIndex(boxes, fc.opts?.getDesignPages?.());
  return indices.some((i) => designHierarchyFlags(index, fc.select.idOf(boxes[i], i)).locked);
}
/** The gestures a modifier key re-applies mid-drag. */
// The pen's three drags read Shift for their 15 degree steps, so they replay too.
const REAPPLY_TYPES = new Set<Gesture['type']>(['move', 'resize', 'rotate', 'gscale', 'grotate', 'pendraw', 'pennode', 'penhandle']);
const MODIFIER_KEYS = new Set(['Shift', 'Alt', 'Meta', 'Control']);
/** Listen for modifier keys for the life of one transform gesture; endGesture removes them. */
function armModifierKeys(fc: FcCtx): void {
  const win = fc.canvasEl.ownerDocument?.defaultView;
  if (!win || fc.gestureKeysOff) return;
  const on = (e: KeyboardEvent): void => onGestureModifierKey(fc, e);
  win.addEventListener('keydown', on, true);
  win.addEventListener('keyup', on, true);
  fc.gestureKeysOff = () => {
    win.removeEventListener('keydown', on, true);
    win.removeEventListener('keyup', on, true);
  };
}
/**
 * Shift, Alt, ⌘ or Ctrl pressed or released while a transform is live re-runs the last
 * pointer frame with the new modifier state, so holding Shift locks the aspect at
 * once rather than on the next pointer move. Only a bare modifier key is taken, which
 * no canvas shortcut is bound to.
 */
export function onGestureModifierKey(fc: FcCtx, e: KeyboardEvent): void {
  // An editor torn down mid-drag never reaches endGesture, so the listeners go here.
  if (fc.disposed) { fc.gestureKeysOff?.(); fc.gestureKeysOff = null; return; }
  const g = fc.gesture;
  if (!g || e.repeat || !MODIFIER_KEYS.has(e.key) || !REAPPLY_TYPES.has(g.type)) return;
  // A move still waiting for its frame is the newest position: take it here instead.
  const pending = fc.pendingMove;
  if (fc.moveRaf) cancelAnimationFrame(fc.moveRaf);
  fc.moveRaf = 0;
  fc.pendingMove = null;
  const at = pending ?? g.lastMove;
  if (!at) return;
  e.preventDefault();
  applyGestureMove(fc, {
    pointerId: at.pointerId, clientX: at.clientX, clientY: at.clientY,
    shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, ctrlKey: e.ctrlKey,
  });
  if (pending && fc.gesture && canvasGestureReady(fc)) finishCanvasFeedback(fc.runtime, 'pointer-preview');
}
/**
 * A second finger belongs to the stage (pan, pinch, two-finger tap), on the canvas, the
 * backdrop and a handle alike. Whatever the first finger started is CANCELLED, as Escape
 * cancels a drag: its feedback lanes, queued frame, pointer capture and live connectors
 * all go, and the boxes it was previewing return to the model, so no drag commits. A pen
 * node the first finger placed is retracted, not just abandoned: a two-finger pan must
 * not litter the shape being drawn with the point it started on.
 */
export function secondFinger(fc: FcCtx, e: PointerEvent): boolean {
  if (e.pointerType === 'mouse' || fc.touchPts.size < 2) return false;
  const pen = fc.gesture?.type === 'pendraw';
  if (fc.gesture) cancelGesture(fc);
  if (pen) fc.penTool.penUndoNode();
  return true;
}
export function drawRubber(fc: FcCtx, origin: Point, nat: Point): void {
  const { rubber } = fc;
  const a = fc.stage.nativeToStage(Math.min(origin.x, nat.x), Math.min(origin.y, nat.y));
  const { scale } = fc.stage.metrics();
  rubber.style.left = a.x + 'px';
  rubber.style.top = a.y + 'px';
  rubber.style.width = Math.abs(nat.x - origin.x) * scale + 'px';
  rubber.style.height = Math.abs(nat.y - origin.y) * scale + 'px';
}
// ── handle interactions ──────────────────────────────────────────────────────
export function onHandlePointerDown(fc: FcCtx, e: PointerEvent, handle: HandleName | 'rotate'): void {
  const { cfg } = fc;
  if (secondFinger(fc, e)) return;
  e.stopPropagation();
  if (e.button > 0) return;
  fc.lastPointerKind = e.pointerType || '';
  // With the Pen or the Pencil out, every press draws, a press on a handle of the shape
  // just drawn included: that handle sits on the path's end, which is exactly where a
  // press carries the path on.
  if (fc.mode === 'pen' || fc.mode === 'pencil') {
    const nat = fc.stage.clientToNative(e.clientX, e.clientY);
    if (tryPenDrawAt(fc, e, nat) || fc.pencil.tryPencilAt(e, nat)) e.preventDefault();
    return;
  }
  // Under large grab zones the zone beneath a resize handle takes the press (zones.ts).
  if (handle !== 'rotate' && fc.zones?.handlePress(e)) return;
  const boxes = fc.select.getBoxes();
  const idx = fc.select.selIndices(boxes);
  if (idx.length !== 1) return;
  const index = idx[0]!;
  // The chrome draws no handles for either, so these only guard a stale handle.
  if (selectionLocked(fc, boxes, idx) || (handle === 'rotate' && isFrameRow(fc, boxes[index]))) return;
  const startRect = boxRect(boxes[index], cfg);
  if (handle === 'rotate') {
    const m = fc.stage.metrics();
    const c = rectCentre(startRect);
    const cs = fc.stage.nativeToStage(c.x, c.y, m);
    const centerClient = { x: cs.x + m.sr.left, y: cs.y + m.sr.top };
    const pointerStartDeg =
      (Math.atan2(e.clientY - centerClient.y, e.clientX - centerClient.x) * 180) / Math.PI;
    beginGesture(fc, e, { type: 'rotate', index, startRect, centerClient, pointerStartDeg });
  } else {
    beginGesture(fc, e, {
      type: 'resize',
      index,
      handle,
      startRect,
      others: otherAABBs(fc, boxes, new Set([index])),
      ...(fc.scaleContent && { content: true, startBox: boxes[index] }),
    });
  }
}
// AABBs of every box NOT in `exclude` (snap targets), + the snap threshold in
// native px (a fixed SCREEN distance regardless of zoom).
export function otherAABBs(fc: FcCtx, boxes: Box[], exclude: Set<number>): AABB[] {
  const { cfg, frameCfg } = fc;
  const out: AABB[] = [];
  // A HIDDEN layer (plans/179 M4) is not drawn, so it must not pull a guide either: a
  // drag snapping to an edge nobody can see reads as the canvas fighting back. A LOCKED
  // one still snaps - it is on screen, and "can't be moved" is not "isn't there".
  const hideF = frameCfg?.hiddenField;
  for (let i = 0; i < boxes.length; i++) {
    if (exclude.has(i)) continue;
    if (hideF && boolOf(boxes[i]?.[hideF], false) || fc.hierarchy && !fc.hierarchy.selectable(boxes, fc.select.idOf(boxes[i], i))) continue;
    out.push(boxAABB(boxes[i], cfg));
  }
  return out;
}
export const snapThreshNative = (fc: FcCtx): number => SNAP_PX / (fc.stage.metrics().scale || 1);
export function drawGuides(fc: FcCtx, list: any[] | null | undefined): void {
  const { guidesEl } = fc;
  guidesEl.innerHTML = '';
  if (!list?.length) return;
  const m = fc.stage.metrics();
  for (const g of list) {
    const a = fc.stage.nativeToStage(g.x1, g.y1, m),
      b = fc.stage.nativeToStage(g.x2, g.y2, m);
    const el = document.createElement('div');
    el.className = 'fc-guide';
    el.style.left = a.x + 'px';
    el.style.top = a.y + 'px';
    el.style.width = Math.hypot(b.x - a.x, b.y - a.y) + 'px';
    el.style.transform = `rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI}deg)`;
    guidesEl.appendChild(el);
  }
}
export const clearGuides = (fc: FcCtx): void => {
  const { guidesEl } = fc;
  guidesEl.innerHTML = '';
};
export function gesturesOps(fc: FcCtx) {
  return {
    beginGesture: bindOp(fc, beginGesture),
    endGesture: bindOp(fc, endGesture),
    cancelGesture: bindOp(fc, cancelGesture),
    onDblClick: bindOp(fc, onDblClick),
    onStageTouchDown: bindOp(fc, onStageTouchDown),
    onStageTouchMove: bindOp(fc, onStageTouchMove),
    onStageTouchUp: bindOp(fc, onStageTouchUp),
    clearTouchHold: bindOp(fc, clearTouchHold),
    tryPenDrawAt: bindOp(fc, tryPenDrawAt),
    tryArmedCreateAt: bindOp(fc, tryArmedCreateAt),
    tryLineDrawAt: bindOp(fc, tryLineDrawAt),
    lineSnap: bindOp(fc, lineSnap),
    onFrameLabelPointerDown: bindOp(fc, onFrameLabelPointerDown),
    onCanvasPointerDown: bindOp(fc, onCanvasPointerDown),
    onBackdropPointerDown: bindOp(fc, onBackdropPointerDown),
    onBackdropContextMenu: bindOp(fc, onBackdropContextMenu),
    onSpaceKey: bindOp(fc, onSpaceKey),
    onGestureMove: bindOp(fc, onGestureMove),
    flushGestureMove: bindOp(fc, flushGestureMove),
    applyGestureMove: bindOp(fc, applyGestureMove),
    onGestureEnd: bindOp(fc, onGestureEnd),
    applyLiveRect: bindOp(fc, applyLiveRect),
    gestureSnapIndex: bindOp(fc, gestureSnapIndex),
    isFrameRow: bindOp(fc, isFrameRow),
    selectionLocked: bindOp(fc, selectionLocked),
    onGestureModifierKey: bindOp(fc, onGestureModifierKey),
    secondFinger: bindOp(fc, secondFinger),
    drawRubber: bindOp(fc, drawRubber),
    onHandlePointerDown: bindOp(fc, onHandlePointerDown),
    otherAABBs: bindOp(fc, otherAABBs),
    snapThreshNative: bindOp(fc, snapThreshNative),
    drawGuides: bindOp(fc, drawGuides),
    clearGuides: bindOp(fc, clearGuides),
  };
}
