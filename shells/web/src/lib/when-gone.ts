// SPDX-License-Identifier: MPL-2.0
/**
 * Let go of page-wide listeners once the element they serve has left the page.
 *
 * A component inside a view often listens to something that outlives the view: `document`,
 * or a store's subscriber set. The listener holds the component's element, and through
 * its parents the whole view that was left. Checking `isConnected` when the event next
 * fires is not enough: many of these events never fire, and each visit then left a page
 * behind in memory.
 *
 * The router calls {@link releaseGone} after each view has mounted. An element that has
 * been on the page and is no longer there is released then. One that has not been on the
 * page yet gets one more round, for a component wired before its view was put in place.
 */
interface Watched { el: Node; release: () => void; seen: boolean }
const watched = new Set<Watched>();

/** Run `release` once, after `el` has left the page. Returns a call that runs it now. */
export function whenGone(el: Node, release: () => void): () => void {
  const entry: Watched = { el, release, seen: el.isConnected };
  watched.add(entry);
  return () => { if (watched.delete(entry)) release(); };
}

/** Release everything whose element has left the page. */
export function releaseGone(): void {
  for (const entry of [...watched]) {
    if (entry.el.isConnected) { entry.seen = true; continue; }
    if (!entry.seen) { entry.seen = true; continue; }
    watched.delete(entry);
    try { entry.release(); } catch (error) { console.error('[when-gone] release failed:', error); }
  }
}
