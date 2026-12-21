// SPDX-License-Identifier: MPL-2.0
/**
 * mountModal - the shared native-`<dialog>` lifecycle every app dialog needs:
 * body mount, `showModal()`, Escape via the `cancel` event, backdrop-hit-test
 * dismissal, initial focus, and teardown. Extracted from confirm-dialog.ts,
 * whose four dialog kinds (confirm/choice/notice/prompt) were the closest
 * thing to a shared modal component already - that behaviour is the spec
 * this primitive codifies for every other dialog to build on.
 *
 * `content` is opaque HTML; the caller wires its own listeners onto the
 * returned `.el` (data-act buttons, inputs, …) - this primitive only owns
 * the shell around it: create, mount, open, dismiss, close.
 *
 * Two things the caller never has to wire, because the dialog is mounted on
 * `document.body` - OUTSIDE the router's `#view`, which is the only thing a route
 * change replaces:
 *   - a route change under an open dialog (a hash link, navigateTo) tears it down,
 *     so it can't be left stranded in the top layer over the next view. Same
 *     NAV_EVENTS safety net body-popover.ts has for the same reason.
 *   - system Back (Android's key, iOS's edge swipe, the browser button) closes the
 *     topmost dialog INSTEAD of navigating the view out from under it: opening
 *     pushes one same-URL history entry per dialog for Back to consume, and any
 *     other close path consumes its own entry again. Both live in
 *     lib/overlay-back.ts, the ONE Back stack dialogs share with the anchored
 *     popovers, so a menu opened over a dialog closes before the dialog does.
 *
 * Focus containment is native: `showModal()` traps Tab inside the dialog and
 * `close()` restores focus to whatever was focused beforehand (the HTML
 * dialog-closing steps) - so there's no need for lib/focus-trap.ts here,
 * which exists for `role="dialog"` DIV overlays the browser doesn't trap for
 * free. `close()` always calls the native `.close()` before removing the
 * node so that restore step actually runs.
 */

export interface ModalHandle<T> {
  /** The mounted `<dialog>` element - wire content-specific listeners onto it. */
  el: HTMLDialogElement;
  /** Close (if not already closed/removed) and resolve `onClose` with `result`. Idempotent. */
  close(result?: T, options?: { immediate?: boolean }): void;
  /**
   * Turn the same open dialog into a modal or a non-modal one, in place: the node,
   * its focus and its scroll stay (a fold that brings two panes in or out must not
   * re-create a dialog the person is working in).
   */
  setModal(modal: boolean): void;
}

export interface ModalOptions<T> {
  /** Mount in a styled container instead of body; navigation still tears the dialog down. */
  container?: HTMLElement;
  /** Class name(s) set on the `<dialog>` element, e.g. `'modal'`, `'share-dialog'`. */
  className: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  /** Element to focus once mounted (called right after `showModal()`). Omit to
   *  leave focus wherever the browser's default (first autofocus/focusable) goes. */
  initialFocus?: (el: HTMLDialogElement) => HTMLElement | null | undefined;
  /** Value to resolve with on Escape, a backdrop click, or system Back. Fixed value,
   *  or computed from the dialog element at dismiss time. */
  cancelValue?: T | ((el: HTMLDialogElement) => T);
  /** Fired exactly once, after the dialog is closed + removed - however it closed
   *  (Escape, backdrop, Back, or a caller-driven `close(result)`). A route change
   *  under the dialog resolves `undefined`, never cancelValue: nobody dismissed it. */
  onClose?: (result: T | undefined) => void;
  /** Join the shared system-Back stack (lib/overlay-back.ts): a history entry for Back
   *  to consume, and teardown on a route change. Default true. False only for a dialog
   *  that opens while the router is still settling a route: the "Opening…" card opens
   *  during a tool mount, and a tool open fires a late popstate the stack would read as
   *  a Back press. Such a caller closes the dialog on navigation itself. */
  backStack?: boolean;
  /** Close with cancelValue on a click outside the content box. Default true. */
  dismissOnBackdrop?: boolean;
  /** Allow downward swipe-to-dismiss on phones when the dialog is docked near the
   *  bottom of the screen. Defaults to `dismissOnBackdrop !== false`. */
  swipeToDismiss?: boolean;
  /** Escape runs this INSTEAD of closing, for a dialog whose Escape starts an action
   *  that closes it later (the "Opening…" card's Cancel, which waits for the mount to
   *  stop). Omitted, Escape closes with cancelValue. */
  onEscape?: (el: HTMLDialogElement) => void;
  /** Open as a modal (`showModal()`, the default) or, when false, as a non-modal
   *  dialog in the page (`show()`): no backdrop, nothing made inert, and Escape
   *  still closes the dialog. */
  modal?: boolean;
  /** Play the CSS entrance transition on open. Default true. False suppresses
   *  @starting-style entrance (for example when paging between assets in place). */
  animateEntrance?: boolean;
}

import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { DragVelocity } from '../lib/drag-velocity.ts';
import { adoptFloatCluster, releaseFloatCluster } from '../lib/float-cluster.ts';
import { registerOverlay, type OverlayEntry, type OverlayRecord } from '../lib/overlay-back.ts';
import { NAV_EVENTS } from '../utils.ts';

function isPhoneModalLayout(): boolean {
  return (
    document.documentElement.dataset.layout !== 'split' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 640px)').matches
  );
}

const MODAL_EXIT_MS = 120;
const MODAL_EXIT_EASE = 'cubic-bezier(.64, 0, .78, 0)';
const SHEET_SWIPE_IGNORE_SEL = 'input, select, textarea, [data-scrub], .custom-slider, .pill-slider, [contenteditable="true"]';

function hasScrolledAncestor(target: EventTarget | null, root: HTMLElement): boolean {
  let el = target instanceof HTMLElement ? target : (target instanceof Node ? target.parentElement : null);
  while (el) {
    if (el.scrollTop > 0) return true;
    if (el === root) break;
    el = el.parentElement;
  }
  return false;
}

function attachBottomSheetSwipe(dlg: HTMLDialogElement, onDismiss: () => void): void {
  let tracking = false;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let sheetHeight = 360;
  let activeSheet: HTMLElement = dlg;
  const velocity = new DragVelocity();

  const onTouchStart = (e: TouchEvent): void => {
    if (!dlg.open || e.touches.length !== 1) return;
    if (!isPhoneModalLayout()) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest?.(SHEET_SWIPE_IGNORE_SEL)) return;
    const sheetEl = dlg.querySelector<HTMLElement>('.tmpl-chooser-panel') ?? dlg;
    const rect = sheetEl.getBoundingClientRect();
    const vh = window.visualViewport?.height ?? window.innerHeight;
    if (rect.bottom < vh - 32) return;
    if (hasScrolledAncestor(target, sheetEl)) return;
    const touch = e.touches[0]!;
    activeSheet = sheetEl;
    tracking = true;
    dragging = false;
    startX = touch.clientX;
    startY = touch.clientY;
    sheetHeight = rect.height || 360;
    velocity.reset(startY, e.timeStamp);
  };

  const onTouchMove = (e: TouchEvent): void => {
    if (!tracking || e.touches.length !== 1) return;
    const touch = e.touches[0]!;
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (!dragging) {
      if (dy < -8 || (Math.abs(dx) > 8 && dy <= Math.abs(dx) * 1.2)) {
        tracking = false;
        return;
      }
      if (!(dy > 8 && dy > Math.abs(dx) * 1.2)) return;
      dragging = true;
      activeSheet.dataset.sheetDragging = '1';
    }
    velocity.push(touch.clientY, e.timeStamp);
    const clamped = Math.max(0, dy);
    e.preventDefault();
    activeSheet.style.transform = clamped > 0 ? `translateY(${clamped}px)` : '';
  };

  const onTouchEnd = (e: TouchEvent): void => {
    if (!tracking) return;
    const wasDragging = dragging;
    const sheetEl = activeSheet;
    tracking = false;
    dragging = false;
    if (!wasDragging) return;
    delete sheetEl.dataset.sheetDragging;
    sheetEl.style.transform = '';
    if (e.type === 'touchcancel') return;
    const dy = (e.changedTouches[0]?.clientY ?? startY) - startY;
    const threshold = Math.min(130, sheetHeight * 0.3);
    const flick = velocity.read(e.timeStamp);
    if (dy > 0 && (dy >= threshold || flick.dir === 1)) onDismiss();
  };

  dlg.addEventListener('touchstart', onTouchStart, { passive: true });
  dlg.addEventListener('touchmove', onTouchMove, { passive: false });
  dlg.addEventListener('touchend', onTouchEnd, { passive: true });
  dlg.addEventListener('touchcancel', onTouchEnd, { passive: true });
}

export function mountModal<T = void>(content: string | Node, opts: ModalOptions<T>): ModalHandle<T> {
  const dlg = document.createElement('dialog');
  dlg.className = opts.className;
  if (opts.ariaLabel) dlg.setAttribute('aria-label', opts.ariaLabel);
  if (opts.ariaLabelledBy) dlg.setAttribute('aria-labelledby', opts.ariaLabelledBy);
  if (opts.ariaDescribedBy) dlg.setAttribute('aria-describedby', opts.ariaDescribedBy);
  if (opts.animateEntrance === false) dlg.dataset.noEnter = '1';
  if (typeof content === 'string') dlg.innerHTML = content;
  else dlg.append(content);
  (opts.container ?? document.body).appendChild(dlg);

  let settled = false;
  let finished = false;
  let exitAnim: Animation | null = null;
  let exitTimer: ReturnType<typeof setTimeout> | null = null;
  let finishPendingClose: (() => void) | null = null;
  /** This dialog's place on the shared Back stack (lib/overlay-back.ts), set once
   *  the dialog is wired and about to open. */
  let back: OverlayEntry | null = null;
  const cancelResult = (): T | undefined =>
    typeof opts.cancelValue === 'function' ? (opts.cancelValue as (el: HTMLDialogElement) => T)(dlg) : opts.cancelValue;

  const canAnimateExit = (): boolean =>
    typeof dlg.animate === 'function' &&
    !prefersReducedMotion() &&
    !document.documentElement.hasAttribute('data-perf-ui');

  const close = (result?: T, closeOpts?: { immediate?: boolean }): void => {
    if (settled) {
      if (closeOpts?.immediate) finishPendingClose?.();
      return;
    }
    settled = true;
    back?.release(); // pops the entry this dialog pushed, unless a nav/Back disowned it
    releaseFloatCluster(dlg); // rescue the adopted floating cluster BEFORE the node goes away

    let onNavDuringExit: (() => void) | null = null;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      finishPendingClose = null;
      if (onNavDuringExit) {
        for (const ev of NAV_EVENTS) window.removeEventListener(ev, onNavDuringExit);
        onNavDuringExit = null;
      }
      if (exitTimer !== null) { clearTimeout(exitTimer); exitTimer = null; }
      try { exitAnim?.cancel(); } catch { /* animation already finished or detached */ }
      exitAnim = null;
      if (dlg.open) dlg.close(); // runs the native dialog-closing steps (incl. focus restore)
      dlg.remove();
      opts.onClose?.(result);
    };

    if (!closeOpts?.immediate && dlg.open && canAnimateExit()) {
      dlg.dataset.closing = '1';
      dlg.style.pointerEvents = 'none';
      dlg.setAttribute('aria-hidden', 'true');
      finishPendingClose = finish;
      onNavDuringExit = finish;
      for (const ev of NAV_EVENTS) window.addEventListener(ev, onNavDuringExit);
      try {
        exitAnim = dlg.animate(
          [
            { opacity: 0, translate: '0 4px', scale: '.985' },
          ],
          { duration: MODAL_EXIT_MS, easing: MODAL_EXIT_EASE, fill: 'forwards' },
        );
        exitTimer = setTimeout(finish, MODAL_EXIT_MS + 60);
        if (exitAnim.finished && typeof exitAnim.finished.then === 'function') {
          void exitAnim.finished.then(finish, finish);
        }
        return;
      } catch {
        finish();
        return;
      }
    }

    finish();
  };

  const record: OverlayRecord = {
    // Teardown, not a dismissal: resolve with `undefined` rather than cancelValue so
    // a caller can tell a route change from an Escape (welcome-dialog persists the
    // "seen" flag on one and not the other).
    nav: () => { back?.disown(); close(undefined, { immediate: true }); },
    pop: () => { back?.disown(); close(cancelResult(), { immediate: true }); },
  };

  dlg.addEventListener('cancel', (e) => { // Escape
    e.preventDefault();
    if (opts.onEscape) opts.onEscape(dlg);
    else close(cancelResult());
  });
  // Safety net for outside callers that close the <dialog> natively instead of via
  // the handle (confirm-dialog's closeConfirmDialogs teardown does) - without this
  // the stack record and its owed history entry outlive the dialog, and the next
  // Back press gets eaten by the phantom. close() is idempotent, so the event its
  // own `dlg.close()` above fires is a no-op re-entry.
  // A modality switch closes the dialog natively and reopens it at once; the close
  // event it queues is not a dismissal, so it is counted out here.
  let switching = 0;
  dlg.addEventListener('close', () => { if (switching > 0) { switching--; return; } close(undefined, { immediate: true }); });
  // A non-modal dialog gets no `cancel` on Escape, so its Escape is a key listener.
  dlg.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || dlg.matches(':modal')) return;
    e.preventDefault();
    if (opts.onEscape) opts.onEscape(dlg);
    else close(cancelResult());
  });
  dlg.addEventListener('click', (e) => {
    // Click outside the content box (on the ::backdrop) dismisses. A <dialog>'s own
    // click target is the dialog element itself whether the hit lands on its padding
    // or the backdrop, so a plain bounding-rect test is what actually distinguishes
    // them - works regardless of whether the content wraps itself in an inner div.
    // Only rect-test clicks that target the dialog itself: keyboard activation
    // (Enter/Space) of an inner button fires a UA-synthetic click at clientX/Y =
    // 0,0 - outside any centered card - which the bare rect test would misread as
    // a backdrop hit and dismiss as Cancel before the caller's data-act listener
    // (registered after this one) ever sees it. A true backdrop or padding click
    // always targets the <dialog> element, never an inner node.
    if (e.target !== dlg || opts.dismissOnBackdrop === false) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(cancelResult());
  });

  if (opts.swipeToDismiss ?? (opts.dismissOnBackdrop !== false)) {
    attachBottomSheetSwipe(dlg, () => {
      if (opts.onEscape) opts.onEscape(dlg);
      else close(cancelResult());
    });
  }

  // On the stack before showModal(), so open order stays the Back order even if a
  // caller's initialFocus or an adopted float opens something of its own.
  if (opts.backStack !== false) back = registerOverlay(record);

  // The one place this dialog opens, modal or not, at mount and on a switch.
  const open = (modal: boolean, isSwitch: boolean): void => {
    if (modal) {
      dlg.showModal();
      // Everything outside a modal dialog is inert and below the top layer, so the
      // body-level floating cluster (job toast + undo toasts) moves in with us -
      // progress and Undo stay visible and interactive over the dialog.
      adoptFloatCluster(dlg);
    } else {
      // In the page, the cluster is visible where it already lives.
      if (isSwitch) releaseFloatCluster(dlg);
      dlg.show();
    }
  };
  open(opts.modal !== false, false);
  opts.initialFocus?.(dlg)?.focus();

  const setModal = (modal: boolean): void => {
    if (settled || !dlg.open || dlg.matches(':modal') === modal) return;
    const active = document.activeElement;
    const scrolls = [...dlg.querySelectorAll('*')].filter((n) => n.scrollTop).map((n) => [n, n.scrollTop] as const);
    switching++;
    dlg.close();
    open(modal, true);
    for (const [n, top] of scrolls) n.scrollTop = top;
    if (active instanceof HTMLElement && dlg.contains(active)) active.focus({ preventScroll: true });
  };

  return { el: dlg, close, setModal };
}
