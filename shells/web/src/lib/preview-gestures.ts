// SPDX-License-Identifier: MPL-2.0

interface Point { clientX: number; clientY: number }
interface Contact extends Point { start: Point; at: number; tap: boolean }

interface PreviewGestures {
  enabled(): boolean;
  pannable(): boolean;
  pan(dx: number, dy: number): void;
  pinch(ratio: number, anchor: Point, dx: number, dy: number): void;
  toggle(point: Point): void;
}

const CONTROL = 'button, input, textarea, select, a, [contenteditable], [role="slider"], [data-stage-gestures="own"]';
const distance = (a: Point, b: Point): number => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const midpoint = (a: Point, b: Point): Point => ({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });

/** Touch inspection leaves a single swipe at fit available to the asset pager. */
export function mountPreviewGestures(stage: HTMLElement, ops: PreviewGestures): { reset(): void; destroy(): void } {
  const contacts = new Map<number, Contact>();
  let previousTap: (Point & { at: number }) | null = null;
  let lastTouch = -Infinity;
  const controller = new AbortController();
  const { signal } = controller;
  const interactive = (target: EventTarget | null): boolean => target instanceof Element && !!target.closest(CONTROL);
  const capture = (id: number): void => { try { stage.setPointerCapture(id); } catch { /* detached or unsupported */ } };
  const release = (id: number): void => { try { stage.releasePointerCapture(id); } catch { /* already released */ } };
  const reset = (): void => {
    const ids = [...contacts.keys()];
    contacts.clear();
    ids.forEach(release);
    previousTap = null;
    stage.classList.remove('is-panning');
  };
  stage.addEventListener('pointerdown', (e) => {
    if (!ops.enabled()) { reset(); return; }
    if (interactive(e.target) || e.button !== 0) return;
    if (e.pointerType === 'touch') lastTouch = e.timeStamp;
    contacts.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY, start: e, at: e.timeStamp, tap: e.pointerType === 'touch' });
    if (contacts.size > 1) {
      previousTap = null;
      for (const [id, contact] of contacts) { contact.tap = false; capture(id); }
    } else if (ops.pannable()) capture(e.pointerId);
  }, { signal });
  stage.addEventListener('pointermove', (e) => {
    const contact = contacts.get(e.pointerId);
    if (!contact) return;
    if (!ops.enabled()) { reset(); return; }
    const pair = [...contacts.values()].slice(0, 2);
    const a = pair[0], b = pair[1];
    const before = a && b ? { span: distance(a, b), centre: midpoint(a, b) } : null;
    const dx = e.clientX - contact.clientX, dy = e.clientY - contact.clientY;
    contact.clientX = e.clientX; contact.clientY = e.clientY;
    if (distance(contact.start, contact) > 10) { contact.tap = false; previousTap = null; }
    if (before && a && b) {
      const span = distance(a, b), centre = midpoint(a, b);
      if (before.span > 0 && span > 0) {
        ops.pinch(span / before.span, before.centre, centre.clientX - before.centre.clientX, centre.clientY - before.centre.clientY);
      }
      e.preventDefault();
      stage.classList.add('is-panning');
    } else if (ops.pannable()) {
      ops.pan(dx, dy);
      e.preventDefault();
      stage.classList.add('is-panning');
    }
  }, { signal });
  const end = (e: PointerEvent): void => {
    const contact = contacts.get(e.pointerId);
    if (!contact) return;
    contacts.delete(e.pointerId);
    release(e.pointerId);
    if (e.pointerType === 'touch') lastTouch = e.timeStamp;
    if (e.type === 'pointerup' && ops.enabled() && contact.tap && contacts.size === 0
      && e.timeStamp - contact.at < 300 && distance(contact.start, e) <= 10) {
      if (previousTap && e.timeStamp - previousTap.at < 320 && distance(previousTap, e) < 32) {
        previousTap = null;
        ops.toggle(e);
      } else previousTap = { clientX: e.clientX, clientY: e.clientY, at: e.timeStamp };
    } else previousTap = null;
    if (contacts.size === 0) stage.classList.remove('is-panning');
  };
  stage.addEventListener('pointerup', end, { signal });
  stage.addEventListener('pointercancel', end, { signal });
  stage.addEventListener('lostpointercapture', (e) => {
    // A child can lose implicit capture while the stage acquires the same pointer.
    if (e.target === stage) end(e);
  }, { signal });
  stage.addEventListener('dblclick', (e) => {
    if (!ops.enabled() || interactive(e.target)) return;
    // Touch browsers may synthesize dblclick after our second pointerup.
    if (e.timeStamp - lastTouch < 700) return;
    e.preventDefault();
    ops.toggle(e);
  }, { signal });
  stage.addEventListener('dragstart', (e) => {
    if (ops.enabled() && !interactive(e.target)) e.preventDefault();
  }, { signal });
  // Safari and macOS WebKit trackpads emit cumulative gesture* scale events rather than ctrl+wheel.
  // Guard with contacts.size < 2 so touch screens never apply a second zoom pass beside pointers.
  let gestureScale = 1;
  let gestureActive = false;
  stage.addEventListener('gesturestart', (e) => {
    if (!ops.enabled() || interactive(e.target)) return;
    e.preventDefault();
    if (contacts.size >= 2) return;
    const ge = e as Event & { scale?: number };
    gestureScale = ge.scale && ge.scale > 0 ? ge.scale : 1;
    gestureActive = true;
  }, { passive: false, signal });
  stage.addEventListener('gesturechange', (e) => {
    if (!ops.enabled()) return;
    e.preventDefault();
    if (!gestureActive || contacts.size >= 2) return;
    const ge = e as Event & { scale?: number; clientX?: number; clientY?: number };
    const next = ge.scale && ge.scale > 0 ? ge.scale : gestureScale;
    if (gestureScale > 0 && next > 0) {
      const rect = stage.getBoundingClientRect();
      const anchor = {
        clientX: typeof ge.clientX === 'number' ? ge.clientX : rect.left + rect.width / 2,
        clientY: typeof ge.clientY === 'number' ? ge.clientY : rect.top + rect.height / 2,
      };
      ops.pinch(next / gestureScale, anchor, 0, 0);
    }
    gestureScale = next;
  }, { passive: false, signal });
  stage.addEventListener('gestureend', (e) => {
    if (gestureActive) e.preventDefault();
    gestureActive = false;
    gestureScale = 1;
  }, { passive: false, signal });
  return { reset, destroy: () => { controller.abort(); reset(); } };
}

/** Refitting follows the clip box, never the zoomed media dimensions. */
export function observePreviewSize(stage: HTMLElement, refit: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  let width = stage.clientWidth, height = stage.clientHeight;
  let frame = 0;
  const observer = new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!stage.isConnected || w === 0 || h === 0 || (w === width && h === height)) return;
    width = w; height = h;
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; refit(); });
  });
  observer.observe(stage);
  return () => { observer.disconnect(); cancelAnimationFrame(frame); };
}
