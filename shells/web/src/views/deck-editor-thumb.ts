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
