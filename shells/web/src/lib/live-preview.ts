// SPDX-License-Identifier: MPL-2.0

const SVG_NS = 'http://www.w3.org/2000/svg';
const pending = new WeakMap<Element, object>();
const frameAttrs: Record<string, readonly string[]> = {
  svg: ['viewBox'], image: ['href', 'width', 'height'], polygon: ['points'],
};

/**
 * Patch an opted-in SVG camera preview without replacing its decoded image or
 * surrounding controls. Only frame attributes may differ; a result, source,
 * script or structural change still takes the ordinary full render path.
 */
export function patchLivePreview(container: HTMLElement, previous: string | null, next: string): boolean {
  if (!previous?.includes('data-live-preview') || !next.includes('data-live-preview')) return false;
  const doc = container.ownerDocument;
  const before = doc.createElement('template');
  const after = doc.createElement('template');
  before.innerHTML = previous;
  after.innerHTML = next;
  const oldRoots = before.content.querySelectorAll('svg[data-live-preview]');
  const newRoots = after.content.querySelectorAll('svg[data-live-preview]');
  const liveRoots = container.querySelectorAll('svg[data-live-preview]');
  if (oldRoots.length !== 1 || newRoots.length !== 1 || liveRoots.length !== 1) return false;
  const oldRoot = oldRoots[0]!;
  const newRoot = newRoots[0]!;
  const liveRoot = liveRoots[0]!;
  const oldNodes = [oldRoot, ...oldRoot.querySelectorAll('*')];
  const newNodes = [newRoot, ...newRoot.querySelectorAll('*')];
  const liveNodes = [liveRoot, ...liveRoot.querySelectorAll('*')];
  if (oldNodes.length !== newNodes.length || oldNodes.length !== liveNodes.length) return false;
  const updates: Array<{ node: Element; name: string; value: string | null }> = [];
  let imageSrc = '';
  for (let i = 0; i < oldNodes.length; i++) {
    const oldNode = oldNodes[i]!;
    const newNode = newNodes[i]!;
    const liveNode = liveNodes[i]!;
    if ([oldNode, newNode, liveNode].some(node => node.namespaceURI !== SVG_NS || node.localName !== oldNode.localName)) return false;
    for (const name of frameAttrs[oldNode.localName] ?? []) {
      const oldValue = oldNode.getAttribute(name);
      const value = newNode.getAttribute(name);
      if (oldValue === value && liveNode.getAttribute(name) === value) continue;
      // A live image is local camera data, never a URL to fetch or an SVG script.
      if (name === 'href') {
        if (!value || !/^data:image\/(?:jpeg|png|webp);base64,/.test(value)) return false;
        imageSrc = value;
      }
      updates.push({ node: liveNode, name, value });
      if (value === null) oldNode.removeAttribute(name);
      else oldNode.setAttribute(name, value);
    }
  }
  // Compare the complete template, not the live DOM: Copy feedback and revealed
  // secrets are local UI state and must survive camera ticks.
  if (before.innerHTML !== after.innerHTML) return false;
  const ticket = {};
  pending.set(liveRoot, ticket);
  const apply = () => {
    if (!container.contains(liveRoot) || pending.get(liveRoot) !== ticket) return;
    for (const { node, name, value } of updates) {
      if (value === null) node.removeAttribute(name);
      else node.setAttribute(name, value);
    }
  };
  if (imageSrc && doc.defaultView) {
    // Keep the last decoded frame visible while WebKit decodes the next JPEG.
    // A late load must never overwrite a newer frame or a newly mounted result.
    const image = new doc.defaultView.Image();
    image.onload = apply;
    image.src = imageSrc;
  } else apply();
  return true;
}

/** The longest a drawing waits for its picture, in milliseconds. */
const HOLD = 300;
const holds = new WeakMap<HTMLElement, { next: string; image: HTMLImageElement; since: number }>();

/**
 * Whether the next drawing of a posed figure can go up without a gap. Its picture travels
 * inside the drawing, and WebKit shows nothing at all while it decodes one it has not met
 * before, so the figure would blink with every frame of a drag. Asked once a frame: the
 * last picture stays up until the new one is decoded, or until the wait has been long enough.
 */
export function pictureReady(container: HTMLElement, next: string): boolean {
  if (!next.includes('data-pose-live') || !container.querySelector('svg[data-pose-live] image')) return true;
  const view = container.ownerDocument.defaultView;
  if (!view) return true;
  const now = view.performance.now();
  let hold = holds.get(container);
  if (hold?.next !== next) {
    const href = /<image\b[^>]*\shref="(data:image\/(?:png|webp|jpeg);base64,[^"]+)"/.exec(next)?.[1];
    if (!href) return true;
    // Frames that overtake each other share one wait, so a busy drawing still moves.
    const since = hold && !hold.image.complete ? hold.since : now;
    const image = new view.Image();
    image.src = href;
    hold = { next, image, since };
    holds.set(container, hold);
  }
  return hold.image.complete || now - hold.since > HOLD;
}
