// SPDX-License-Identifier: MPL-2.0
/**
 * Smooth, bounds-clamped drag and keyboard-move controller for the floating
 * contextual bar.
 *
 * Moves `.ctx-bar` via CSS custom properties (`--ctx-drag-x`, `--ctx-drag-y`)
 * applied to `translate3d(...)`, clamped inside `.tool-stage` safe bounds
 * (respecting `--stage-reserve-*`, `--safe-*`, and `--vv-bottom`), re-clamped
 * via ResizeObserver and window resize, and resettable via double-click, Home,
 * Enter, Space, or `reset()`.
 */

export interface CtxBarDragOpts {
  stageEl: HTMLElement;
  barEl: HTMLElement;
  gripEl: HTMLElement;
  onMove?(): void;
  onReset?(): void;
}

export interface CtxBarDragHandle {
  isMoved(): boolean;
  getOffset(): { x: number; y: number };
  clamp(): void;
  reset(): void;
  destroy(): void;
}

const EDGE_PAD = 8;
const KEY_STEP = 16;
const KEY_STEP_LARGE = 48;

function readPxProp(styles: ReadonlyArray<CSSStyleDeclaration | null>, prop: string, fallback = 0): number {
  for (const style of styles) {
    if (!style) continue;
    const raw = style.getPropertyValue(prop).trim();
    if (!raw) continue;
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function clampValue(val: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, val));
}

export function attachCtxBarDrag(opts: CtxBarDragOpts): CtxBarDragHandle {
  const { stageEl, barEl, gripEl } = opts;
  const doc = stageEl.ownerDocument;
  const win = doc.defaultView;

  let offsetX = 0;
  let offsetY = 0;
  let moved = false;
  let dragging = false;
  let swallowClick = false;
  let captureTarget = barEl;
  const strip = barEl.querySelector<HTMLElement>('.ctx-bar__strip');
  let activePointerId: number | null = null;
  let startClientX = 0;
  let startClientY = 0;
  let startOffsetX = 0;
  let startOffsetY = 0;
  let naturalLeft = 0;
  let naturalTop = 0;
  let barW = 0;
  let barH = 0;
  let destroyed = false;

  const isInline = (): boolean => barEl.getAttribute('data-ctx-dock') === 'inline';

  const applyOffset = (x: number, y: number, notify = true): void => {
    const nextX = Math.round(x);
    const nextY = Math.round(y);
    const changed = nextX !== offsetX || nextY !== offsetY;
    offsetX = nextX;
    offsetY = nextY;
    moved = offsetX !== 0 || offsetY !== 0;
    if (moved) {
      barEl.setAttribute('data-ctx-moved', '1');
      barEl.style.setProperty('--ctx-drag-x', `${offsetX}px`);
      barEl.style.setProperty('--ctx-drag-y', `${offsetY}px`);
    } else {
      barEl.removeAttribute('data-ctx-moved');
      barEl.style.removeProperty('--ctx-drag-x');
      barEl.style.removeProperty('--ctx-drag-y');
    }
    if (notify && changed) opts.onMove?.();
  };

  const clampToStage = (
    rawX: number,
    rawY: number,
    natLeft: number,
    natTop: number,
    w: number,
    h: number,
  ): { x: number; y: number } => {
    const stageRect = stageEl.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) {
      return { x: rawX, y: rawY };
    }
    const stageStyle = win?.getComputedStyle ? win.getComputedStyle(stageEl) : null;
    const rootStyle = win?.getComputedStyle && doc.documentElement ? win.getComputedStyle(doc.documentElement) : null;
    const styles = [stageStyle, rootStyle];

    const reserveTop = readPxProp([stageStyle], '--stage-reserve-top', 0);
    const reserveBottom = readPxProp([stageStyle], '--stage-reserve-bottom', 0);
    const reserveLeft = readPxProp([stageStyle], '--stage-reserve-left', 0);
    const reserveRight = readPxProp([stageStyle], '--stage-reserve-right', 0);
    const safeTop = readPxProp(styles, '--safe-top', 0);
    const safeBottom = readPxProp(styles, '--safe-bottom', 0);
    const safeLeft = readPxProp(styles, '--safe-left', 0);
    const safeRight = readPxProp(styles, '--safe-right', 0);
    const vvBottom = readPxProp(styles, '--vv-bottom', 0);

    // The resolved insets include max(env(...), fallback), the editor tabs
    // and the keyboard. Custom properties alone can still contain CSS math.
    const style = win?.getComputedStyle(barEl);
    const minLeft = stageRect.left + Math.max(readPxProp([style ?? null], 'left'), reserveLeft + safeLeft + EDGE_PAD);
    const maxLeft = stageRect.right - Math.max(readPxProp([style ?? null], 'right'), reserveRight + safeRight + EDGE_PAD) - w;
    const minTop = stageRect.top + reserveTop + Math.max(safeTop, readPxProp(styles, '--safe-top-fb')) + EDGE_PAD;
    const maxTop = stageRect.bottom - Math.max(readPxProp([style ?? null], 'bottom'), reserveBottom + safeBottom + vvBottom + EDGE_PAD) - h;

    const clampedLeft = clampValue(natLeft + rawX, minLeft, maxLeft);
    const clampedTop = clampValue(natTop + rawY, minTop, maxTop);
    return {
      x: clampedLeft - natLeft,
      y: clampedTop - natTop,
    };
  };

  const clampCurrent = (): void => {
    if (destroyed || barEl.hidden || isInline()) return;
    if (strip) strip.toggleAttribute('data-overflow', strip.scrollWidth > strip.clientWidth + 1);
    if (!moved) return;
    const barRect = barEl.getBoundingClientRect();
    const natLeft = barRect.left - offsetX;
    const natTop = barRect.top - offsetY;
    const clamped = clampToStage(offsetX, offsetY, natLeft, natTop, barRect.width, barRect.height);
    applyOffset(clamped.x, clamped.y, true);
  };

  const endDrag = (e?: PointerEvent): void => {
    const id = activePointerId;
    if (id === null || (e && e.pointerId !== id)) return;
    activePointerId = null;
    dragging = false;
    barEl.classList.remove('is-dragging');
    if (captureTarget.hasPointerCapture?.(id)) captureTarget.releasePointerCapture(id);
  };

  const reset = (): void => {
    endDrag();
    applyOffset(0, 0, false);
    opts.onReset?.();
  };

  const startDrag = (e: PointerEvent): void => {
    dragging = true;
    barEl.classList.add('is-dragging');
    try {
      captureTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* Synthetic events have no active pointer. */
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    const dx = e.clientX - startClientX;
    const dy = e.clientY - startClientY;
    if (!dragging) {
      if (Math.hypot(dx, dy) <= 9) return;
      // Let the native scroller take horizontal swipes across a long row.
      if (e.pointerType === 'touch' && strip?.hasAttribute('data-overflow') && Math.abs(dx) > Math.abs(dy)) return;
      startDrag(e);
    }
    swallowClick = true;
    e.preventDefault();
    const clamped = clampToStage(startOffsetX + dx, startOffsetY + dy, naturalLeft, naturalTop, barW, barH);
    applyOffset(clamped.x, clamped.y, true);
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (destroyed || isInline() || e.button !== 0 || e.isPrimary === false || activePointerId !== null) return;
    swallowClick = false;
    const target = e.target as Element;
    if (target.closest('input, textarea, select, [contenteditable], .ctx-bar__details, .ctx-bar__warnings')) return;
    e.stopPropagation();
    const barRect = barEl.getBoundingClientRect();
    naturalLeft = barRect.left - offsetX;
    naturalTop = barRect.top - offsetY;
    barW = barRect.width;
    barH = barRect.height;
    startClientX = e.clientX;
    startClientY = e.clientY;
    startOffsetX = offsetX;
    startOffsetY = offsetY;
    activePointerId = e.pointerId;
    captureTarget = gripEl.contains(target) ? gripEl : barEl;
    if (captureTarget === gripEl) {
      e.preventDefault();
      startDrag(e);
    }
  };

  const onClick = (e: MouseEvent): void => {
    if (!swallowClick || !e.detail) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const onDoubleClick = (e: MouseEvent): void => {
    if (destroyed || isInline()) return;
    e.preventDefault();
    e.stopPropagation();
    reset();
  };

  const onGripKeyDown = (e: KeyboardEvent): void => {
    if (destroyed || isInline()) return;
    const step = e.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else if (e.key === 'Home' || e.key === 'Enter' || e.key === ' ') {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        reset();
      }
      return;
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const barRect = barEl.getBoundingClientRect();
    const natLeft = barRect.left - offsetX;
    const natTop = barRect.top - offsetY;
    const clamped = clampToStage(offsetX + dx, offsetY + dy, natLeft, natTop, barRect.width, barRect.height);
    applyOffset(clamped.x, clamped.y, true);
  };

  // Touch implicitly captures on the pressed button. Its lost capture
  // bubbles when a drag transfers ownership to the bar.
  const onCaptureLost = (e: PointerEvent): void => {
    if (e.target === captureTarget) endDrag(e);
  };
  const onResize = (): void => {
    clampCurrent();
  };

  let resizeObserver: ResizeObserver | null = null;
  const RO = win?.ResizeObserver ?? (globalThis as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
  if (typeof RO === 'function') {
    resizeObserver = new RO(() => {
      clampCurrent();
    });
    resizeObserver.observe(stageEl);
    resizeObserver.observe(barEl);
    if (strip) resizeObserver.observe(strip);
  }

  barEl.addEventListener('pointerdown', onPointerDown);
  barEl.addEventListener('click', onClick, true);
  barEl.addEventListener('lostpointercapture', onCaptureLost);
  gripEl.addEventListener('dblclick', onDoubleClick);
  gripEl.addEventListener('keydown', onGripKeyDown);
  stageEl.addEventListener('canvas-resize', onResize, true);
  win?.addEventListener('pointermove', onPointerMove);
  win?.addEventListener('pointerup', endDrag);
  win?.addEventListener('pointercancel', endDrag);
  win?.addEventListener('resize', onResize);
  win?.addEventListener('canvas-resize', onResize);

  return {
    isMoved: () => moved,
    getOffset: () => ({ x: offsetX, y: offsetY }),
    clamp: clampCurrent,
    reset,
    destroy() {
      destroyed = true;
      endDrag();
      resizeObserver?.disconnect();
      resizeObserver = null;
      barEl.removeEventListener('pointerdown', onPointerDown);
      barEl.removeEventListener('click', onClick, true);
      barEl.removeEventListener('lostpointercapture', onCaptureLost);
      gripEl.removeEventListener('dblclick', onDoubleClick);
      gripEl.removeEventListener('keydown', onGripKeyDown);
      stageEl.removeEventListener('canvas-resize', onResize, true);
      win?.removeEventListener('pointermove', onPointerMove);
      win?.removeEventListener('pointerup', endDrag);
      win?.removeEventListener('pointercancel', endDrag);
      win?.removeEventListener('resize', onResize);
      win?.removeEventListener('canvas-resize', onResize);
    },
  };
}
