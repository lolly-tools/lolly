// SPDX-License-Identifier: MPL-2.0
/**
 * Teardown steps that wait until the markup they change has left the screen (plan 368).
 *
 * A view's cleanup runs before its markup leaves. The router then lifts the old markup
 * into the cross-view fade (view-fade.ts), where it fades for about half a second, and a
 * tool opened from another tool keeps the old markup in place until its own layout is
 * ready. A cleanup step that changes what the markup looks like (a stylesheet removed, a
 * canvas taken out, a band given back so the picture moves) showed in that time: the
 * picture that faded out was blank, or had jumped.
 *
 * Such a step is handed to {@link afterMarkupLeaves} with the element it belongs to and
 * runs once that element is no longer in the document. Listeners, timers, observers and
 * anything else that could act on the leaving markup are still removed in the cleanup
 * itself; only what changes the picture waits here.
 *
 * Every held step runs exactly once, and never later than {@link releaseLeavingMarkup},
 * which the tool view calls as it writes its own layout: a WebGL context, a band the
 * stage reserved or a global class is never still held when the next tool starts.
 */

interface Held {
  markup: Element;
  run: () => void;
}

const held = new Set<Held>();
let watch: MutationObserver | null = null;

function sweep(all: boolean): void {
  for (const entry of held) {
    if (!all && entry.markup.isConnected) continue;
    // Out of the set before it runs, so a step that throws is never run again.
    held.delete(entry);
    try {
      entry.run();
    } catch (error) {
      console.error('[leave] a held teardown step failed:', error);
    }
  }
  if (!held.size) {
    watch?.disconnect();
    watch = null;
  }
}

/** A function that holds one paint-changing teardown step until the markup has left. */
export type HoldPaint = (paint: () => void) => void;

/**
 * Run `dispose` once `markup` is no longer in the document. It runs at once when the
 * markup is not on screen now, or when this document has no MutationObserver to watch with.
 */
export function afterMarkupLeaves(markup: Element | null | undefined, dispose: () => void): void {
  const doc = markup?.ownerDocument;
  const Observer = doc?.defaultView?.MutationObserver;
  if (!markup?.isConnected || !doc?.body || !Observer) {
    dispose();
    return;
  }
  held.add({ markup, run: dispose });
  if (watch) return;
  // The markup can leave by any of several writes: the incoming view's layout, a
  // loading line, an error card, or the fade layer being taken down. One watch on the
  // body sees them all, and it lasts only while a step is held.
  watch = new Observer(() => sweep(false));
  watch.observe(doc.body, { childList: true, subtree: true });
}

/** The {@link HoldPaint} for steps that belong to `markup`. */
export function holdUntilGone(markup: Element | null | undefined): HoldPaint {
  return (paint) => afterMarkupLeaves(markup, paint);
}

/**
 * Run every held step now. The tool view calls this as it writes its own layout, so
 * nothing the last tool held is still in place when the next one starts.
 */
export function releaseLeavingMarkup(): void {
  sweep(true);
}

/** How many steps are held, for tests. */
export function heldTeardownCount(): number {
  return held.size;
}
