// SPDX-License-Identifier: MPL-2.0
/**
 * Text that shows its box's background through its letters (`background-clip: text`),
 * for the HTML to SVG walk. Lolly Design fills a text layer with a gradient this way.
 *
 * The box's background is painted only inside its text, so the walker leaves the box's
 * own background out (`clipsBackgroundToText`) and each run of the box is filled with the
 * gradient instead of its colour: a real `<linearGradient>` or `<radialGradient>` placed
 * on the box, so the ramp runs across the whole box and not run by run. An outlined run
 * is a path moved to its place by a transform, which moves its paint with it, so each
 * run refers to the box's gradient through one that undoes that move.
 *
 * Only a single linear or radial gradient is carried. Any other background keeps the
 * run's own colour, and the export says so in its log.
 */
import { buildLinearGradientEl, buildRadialGradientEl } from './export-gradients.ts';
import { n2 } from './export-css.ts';
import type { Origin } from './export-origin.ts';

/** Whether a box's background is painted only inside its text. */
export function clipsBackgroundToText(style: CSSStyleDeclaration): boolean {
  const clip = style.backgroundClip || style.getPropertyValue('-webkit-background-clip');
  return /(^|,)\s*text\s*($|,)/.test(clip);
}

/** The nearest box from `from` up to `stop` whose background shows through its text. */
export function textClipHost(from: Element | null, stop: ParentNode): Element | null {
  for (let el = from; el; el = el.parentElement) {
    if (clipsBackgroundToText(getComputedStyle(el))) return el;
    if (el === stop) break;
  }
  return null;
}

/** The paint for one run or mark of a gradient text box, moved by `tx`, `ty` from the page's own frame. */
export type TextClipPaint = (tx?: number, ty?: number) => string;

/**
 * The gradient `host` shows through its text, defined in `defs` on the host's box as the
 * page shows the box from `at`. Null when the background is not one linear or radial gradient.
 */
export function textClipPaint(NS: string, host: Element, at: Origin, defs: Element, nextId: () => string): TextClipPaint | null {
  const image = getComputedStyle(host).backgroundImage;
  if (!image || image === 'none') return null;
  const r = host.getBoundingClientRect();
  const x = r.left - at.left, y = r.top - at.top;
  const base = buildLinearGradientEl(NS, image, x, y, r.width, r.height, 0) || buildRadialGradientEl(NS, image, x, y, r.width, r.height, 0);
  if (!base) return null;
  const id = nextId();
  base.setAttribute('id', id);
  defs.appendChild(base);
  return (tx = 0, ty = 0) => {
    if (!tx && !ty) return `url(#${id})`;
    const moved = document.createElementNS(NS, base.tagName);
    const own = nextId();
    moved.setAttribute('id', own);
    moved.setAttribute('href', `#${id}`);
    const before = base.getAttribute('gradientTransform');
    moved.setAttribute('gradientTransform', `translate(${n2(-tx)},${n2(-ty)})${before ? ` ${before}` : ''}`);
    defs.appendChild(moved);
    return `url(#${own})`;
  };
}
