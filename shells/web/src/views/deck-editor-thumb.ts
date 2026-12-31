// SPDX-License-Identifier: MPL-2.0
/**
 * The filmstrip picture of a slide drawn by one of Deck's looks.
 *
 * Every part of such a slide carries its own place in percentages and its type size in
 * container units, so the live slide's parts can be copied into a thumbnail as they are:
 * the thumbnail is its own size container and the same numbers come out small.
 */

const PARTS = '.sl-field, .sl-pic, .sl-line, .sl-words, .sl-composition, .sl-low';

/** A small copy of a designed slide, or null when the slide on the canvas is not one. */
export function designedThumbFace(live: HTMLElement | null, layout: string): HTMLElement | null {
  if (!live?.classList.contains('sl-look')) return null;
  const face = document.createElement('div');
  face.className = 'deck-thumb__slide deck-thumb__slide--drawn';
  face.dataset.layout = layout;
  face.style.background = live.style.getPropertyValue('--bg') || live.style.background;
  for (const part of live.querySelectorAll<HTMLElement>(PARTS)) {
    if (part.parentElement !== live) continue;
    const copy = part.cloneNode(true) as HTMLElement;
    for (const el of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) {
      // A copy is a picture: nothing in it is edited, picked, fitted or exported.
      for (const name of ['contenteditable', 'role', 'aria-label', 'data-edit', 'data-slot', 'data-fit', 'data-pptx-anim', 'id']) el.removeAttribute(name);
    }
    face.appendChild(copy);
  }
  return face;
}

/**
 * The colours slide `i` was painted with, read from the `--bg` and `--ink` on its live node,
 * so a drawn thumbnail matches the scheme the design system gave. Null when nothing has been
 * painted yet, or where custom properties are not computed.
 */
export function renderedColors(canvasEl: HTMLElement, i: number): { bg: string; ink: string } | null {
  try {
    const view = document.defaultView;
    const el = canvasEl.querySelector<HTMLElement>('.sl-slide--' + i);
    if (!el || !view?.getComputedStyle) return null;
    const cs = view.getComputedStyle(el);
    const bg = cs.getPropertyValue('--bg').trim();
    const ink = cs.getPropertyValue('--ink').trim();
    return bg ? { bg, ink: ink || '#ffffff' } : null;
  } catch { return null; }
}

/**
 * Take the strip's pictures again when the canvas has new content: the tool paints after the
 * strip is built. Only a picture that changed is swapped, which leaves the buttons, the
 * scroll position and the focus alone. Returns the way to stop.
 */
export function keepFacesCurrent(canvasEl: HTMLElement, strip: HTMLElement, draw: () => HTMLElement[]): () => void {
  let due: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const refresh = (): void => {
    if (stopped || !strip.isConnected) return;
    const shown = strip.querySelectorAll<HTMLElement>('.deck-thumb__slide');
    draw().forEach((face, i) => { if (shown[i] && shown[i].outerHTML !== face.outerHTML) shown[i].replaceWith(face); });
  };
  const soon = (): void => { clearTimeout(due); due = setTimeout(refresh, 200); };
  const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(soon);
  observer?.observe(canvasEl, { childList: true, subtree: true });
  // A font that arrives late refits the words without adding or removing anything.
  void document.fonts?.ready?.then(() => { if (!stopped) soon(); });
  return () => { stopped = true; observer?.disconnect(); clearTimeout(due); };
}
