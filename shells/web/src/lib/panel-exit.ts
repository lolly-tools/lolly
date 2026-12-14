// SPDX-License-Identifier: MPL-2.0
/**
 * How a Design panel leaves on a phone. A panel that closes by being removed or hidden is
 * gone in one frame, which reads as a flash next to the sheets that rise from the tab bar.
 * Two ways to leave smoothly, both off when the person asked for less motion:
 *
 * - `fallAway` for a panel that is removed or hidden at once: a copy of the panel stays
 *   where the panel was and falls away. The copy has no listeners and no ids and takes no input.
 * - `settleClose` for a panel that sits inside the phone panel while the phone panel's own
 *   height shrinks: the contents stay visible until the shrinking stops.
 */

/** How long the copy lives: a little longer than the stylesheet's fall, so the fall can finish. */
export const EXIT_MS = 220;
/** The phone panel's height transition (--ui-motion-navigation). */
export const PANEL_SETTLE_MS = 320;

export function motionAllowed(): boolean {
  if (document.documentElement.dataset.a11yMotion === 'reduce') return false;
  try { return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return true; }
}

/** Show `el` falling away in its place. Call it BEFORE `el` is removed or hidden. */
export function fallAway(el: HTMLElement): void {
  if (!el.isConnected || !el.parentNode || !motionAllowed()) return;
  const ghost = el.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('id');
  for (const node of ghost.querySelectorAll('[id]')) node.removeAttribute('id');
  ghost.classList.add('is-leaving');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.setAttribute('inert', '');
  ghost.style.pointerEvents = 'none';
  el.parentNode.insertBefore(ghost, el.nextSibling);
  const done = (): void => ghost.remove();
  ghost.addEventListener('animationend', done, { once: true });
  setTimeout(done, EXIT_MS + 180);
}

const pending = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/**
 * Apply `paint` for `el` opening or closing. Opening, and any panel outside the phone
 * panel, paints at once. A close inside the phone panel waits for the panel's height to
 * finish shrinking, and a reopening in the meantime cancels the wait.
 */
export function settleClose(el: HTMLElement, open: boolean, paint: () => void): void {
  const waiting = pending.get(el);
  if (waiting !== undefined) { clearTimeout(waiting); pending.delete(el); }
  if (open || !motionAllowed() || !el.closest('.design-phone-panel')) { paint(); return; }
  pending.set(el, setTimeout(() => { pending.delete(el); paint(); }, PANEL_SETTLE_MS));
}
