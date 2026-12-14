// SPDX-License-Identifier: MPL-2.0
/** The canvas half of click-to-focus: the engine's comment markers become attributes. */

const SVG_NS = 'http://www.w3.org/2000/svg';

// Walk the canvas DOM for HTML comment markers left by annotateTemplate, convert
// them into data-canvas-input attributes, then remove the comments.
// Block-element outputs (e.g. <p> from {{markdown}}) are marked directly.
// Plain text outputs get wrapped in a transparent <span> so they're clickable.
export function resolveCanvasAnnotations(canvasEl: HTMLElement, fixed?: (id: string) => boolean): void {
  const comments: Comment[] = [];
  const walker = document.createTreeWalker(canvasEl, NodeFilter.SHOW_COMMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) comments.push(node as Comment);

  for (const comment of comments) {
    if (!comment.parentNode) continue;
    const text = (comment.nodeValue ?? '').trim();
    const m = text.match(/^ci:(.+)$/);
    if (!m) continue;
    const id = m[1]!;

    // Collect siblings until the matching closing comment.
    const between: Node[] = [];
    let closing: ChildNode | null = null;
    let cur: ChildNode | null = comment.nextSibling;
    while (cur) {
      if (cur.nodeType === Node.COMMENT_NODE && (cur.nodeValue ?? '').trim() === `/ci:${id}`) {
        closing = cur;
        break;
      }
      between.push(cur);
      cur = cur.nextSibling;
    }

    const elements = between.filter((n) => n.nodeType === Node.ELEMENT_NODE);
    const isFixed = fixed?.(id) ?? false;
    if (elements.length > 0) {
      for (const el of elements) { (el as HTMLElement).dataset.canvasInput = id; if (isFixed) (el as HTMLElement).dataset.canvasFixed = ''; }
    } else {
      // Pure text - wrap in a span so it's individually clickable. Inside an SVG an HTML
      // span is not drawn, which hid the text: there the wrapper is a <tspan>, and text
      // outside a text element (a <title>, a <desc>) is left as it is.
      const parent = comment.parentNode as Element;
      const inSvg = parent.namespaceURI === SVG_NS;
      const span = inSvg
        ? (/^(text|tspan|textPath)$/.test(parent.localName) ? document.createElementNS(SVG_NS, 'tspan') : null)
        : document.createElement('span');
      if (span) {
        span.dataset.canvasInput = id;
        if (isFixed) span.dataset.canvasFixed = '';
        parent.insertBefore(span, comment);
        for (const n of between) span.appendChild(n);
      }
    }

    comment.remove();
    closing?.remove();
  }
}
