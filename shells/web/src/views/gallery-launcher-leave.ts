// SPDX-License-Identifier: MPL-2.0
/**
 * Where a lifted launcher card can go besides the grid: past the edge of the
 * window, where it saves its file, and onto the Projects tab, where it becomes a
 * saved session. In both places the card waits and says what releasing does.
 */
import type { CarriedLift } from '../lib/projects-tab-drop.ts';
import type { LauncherItemRef, LauncherSlotV1 } from '../lib/launcher-store.ts';
import { clearPlayState, flashPlayState, playHaptic, setPlayState } from '../lib/shell-play.ts';

const MENU_OVERLAY_SELECTOR = '[role="menu"], .ctx-menu, .ctx-sheet-host, [data-play-strip]';

/** Scoped click suppressor for pointer drags and stationary touch holds. */
export function createLauncherClickGuard() {
  let active = false;
  let fromHold = false;
  let originEl: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = (): void => {
    active = false;
    fromHold = false;
    originEl = null;
    if (timer !== null) { clearTimeout(timer); timer = null; }
  };
  return {
    arm(el: HTMLElement): void { clear(); active = true; originEl = el; },
    armStationaryHold(el: HTMLElement, ms = 400): void { clear(); active = true; fromHold = true; originEl = el; timer = setTimeout(clear, ms); },
    clear,
    onKeyDown(key: string): void { if (active && (key === 'Enter' || key === ' ')) clear(); },
    shouldSwallow(ev: MouseEvent): boolean {
      if (!active) return false;
      if (fromHold && ev.detail === 0) return false;
      const target = ev.target instanceof Element ? ev.target : null;
      if (target?.closest(MENU_OVERLAY_SELECTOR)) { clear(); return false; }
      const matchesOrigin = !originEl || Boolean(target && originEl.contains(target));
      clear();
      return matchesOrigin;
    },
  };
}

export function markLauncherLift(el: HTMLElement, label: string, win: Window | null): void {
  setPlayState(el, 'carrying', { label });
  playHaptic('lift', { win: win ?? undefined });
}

export function markLauncherDropTarget(el: HTMLElement, label: string, win: Window | null): void {
  setPlayState(el, 'valid-target', { label });
  playHaptic('target', { win: win ?? undefined });
}

export function clearLauncherPlayState(el: HTMLElement | null | undefined): void {
  clearPlayState(el);
}

export function markLauncherReturned(el: HTMLElement, focus: () => void): void {
  focus();
  flashPlayState(el, 'returned');
}

export interface LauncherDragOut { label(ref: LauncherItemRef): string | null; drop(ref: LauncherItemRef): void }

/** A place outside the grid that takes the dragged cards (lib/projects-tab-drop.ts). */
export interface LauncherDropTarget {
  hover(count: number, x: number, y: number, take: () => { refs: string[]; lift: CarriedLift | null; pointerId: number } | null): { label: string; beside: { top: number; bottom: number } } | null;
  leave(): void;
  release(refs: string[]): HTMLElement | null;
}

export interface LeavingDrag {
  refs: string[];
  pointerType: string;
  sourceSlot: LauncherSlotV1;
  lift: CarriedLift | null;
  pendingGroupTarget: LauncherSlotV1 | null;
  armedGroupTarget: LauncherSlotV1 | null;
  /** The pointer is outside the window and the card offers its file. */
  outside: boolean;
  /** The card is over the drop target. */
  onTarget: boolean;
}

interface LeaveHooks { clearTimers(): void; announce(msg: string): void; clearHighlight(): void }

/** The card a drag released outside the window, when that card offers its file. The caller
 *  puts the card back where it was: leaving the window saves a file and moves nothing. */
export function droppedOutside(state: LeavingDrag): LauncherItemRef | null {
  return state.outside && state.sourceSlot.kind === 'item' ? state.sourceSlot.ref : null;
}

function wait(state: LeavingDrag, key: 'outside' | 'onTarget', label: string | null, x: number, y: number, hooks: LeaveHooks, beside?: { top: number; bottom: number }): boolean {
  if (label === null) {
    if (state[key]) { state[key] = false; state.lift?.caption(null); }
    return false;
  }
  if (!state[key]) {
    state[key] = true;
    hooks.clearTimers();
    state.pendingGroupTarget = null;
    state.armedGroupTarget = null;
    hooks.clearHighlight();
    state.lift?.caption(label);
    hooks.announce(label);
  }
  state.lift?.move(x, y, beside);
  return true;
}

/**
 * A mouse can carry a card past the edge of the window. Out there the card waits at
 * the edge and says what releasing will save. Returns true while the pointer is outside.
 */
export function updateDragOut(state: LeavingDrag, dragOut: LauncherDragOut | undefined, win: Window | null, x: number, y: number, hooks: LeaveHooks): boolean {
  const label = win && dragOut && state.refs.length === 1 && state.pointerType === 'mouse' && state.sourceSlot.kind === 'item'
    && (x < 0 || y < 0 || x > win.innerWidth || y > win.innerHeight)
    ? dragOut.label(state.sourceSlot.ref) : null;
  return wait(state, 'outside', label, x, y, hooks);
}

/** Tool cards over the place that takes them. Returns true while the pointer is there. */
export function updateDropTarget(state: LeavingDrag, target: LauncherDropTarget | undefined, x: number, y: number, take: () => ReturnType<Parameters<LauncherDropTarget['hover']>[3]>, hooks: LeaveHooks): boolean {
  if (!target || state.sourceSlot.kind !== 'item') return false;
  const over = target.hover(state.refs.length, x, y, take);
  return wait(state, 'onTarget', over?.label ?? null, x, y, hooks, over?.beside);
}
