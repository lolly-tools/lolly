// SPDX-License-Identifier: MPL-2.0

/** Let a finger move a browse card through the same targets as a system drag. */
export function wireBrowseTouchDrag(root: HTMLElement, selector: string, signal?: AbortSignal): void {
  const doc = root.ownerDocument;
  let held: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let originX = 0, originY = 0;
  let transfer: DataTransfer | null = null;
  let over: Element | null = null;
  let suppressClick = false;
  let moved = false;
  let edgeFrame = 0;
  let position: Touch | null = null;
  function pointAt(touch: Touch) {
    const target = doc.elementFromPoint(touch.clientX, touch.clientY);
    if (over !== target) {
      if (over) fire(over, 'dragleave', touch, target);
      if (target) fire(target, 'dragenter', touch, over);
      over = target;
    }
    if (target) fire(target, 'dragover', touch);
  }
  function scrollEdge() {
    edgeFrame = 0;
    if (!position || !transfer || !root.isConnected) return;
    const y = position.clientY, height = doc.documentElement.clientHeight;
    const distance = y < 52 ? y - 52 : Math.max(0, y - height + 52);
    const scroller = doc.scrollingElement;
    if (!distance || !scroller) return;
    const oldTop = scroller.scrollTop;
    scroller.scrollTop += Math.sign(distance) * Math.min(14, Math.ceil(Math.abs(distance) / 3));
    if (scroller.scrollTop !== oldTop) {
      pointAt(position);
      edgeFrame = requestAnimationFrame(scrollEdge);
    }
  }
  signal?.addEventListener('abort', () => {
    if (position) finish(position, false);
    else reset();
  }, { once: true });
  const fire = (target: Element, type: string, touch: Touch, relatedTarget: Element | null = null): boolean =>
    !target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer,
      clientX: touch.clientX, clientY: touch.clientY, relatedTarget }));
  function reset() {
    clearTimeout(timer);
    cancelAnimationFrame(edgeFrame);
    edgeFrame = 0;
    position = null;
    moved = false;
    held?.classList.remove('is-touch-held');
    held = null;
    over = null;
    transfer = null;
  }
  function finish(touch: Touch, drop: boolean) {
    if (held && transfer) {
      const target = doc.elementFromPoint(touch.clientX, touch.clientY);
      if (drop && target && fire(target, 'dragover', touch)) fire(target, 'drop', touch);
      else if (over) fire(over, 'dragleave', touch);
      fire(held, 'dragend', touch);
    }
    reset();
  }
  root.addEventListener('touchstart', event => {
    if (held) finish(event.changedTouches[0]!, false);
    suppressClick = false;
    const hit = event.target as Element;
    if (event.touches.length !== 1 || hit.closest('.tile-check, .cat-check, .cat-tile-play, .tile-menu-btn, input, select, textarea')) return;
    held = hit.closest<HTMLElement>(selector);
    if (!held) return;
    const touch = event.touches[0]!;
    originX = touch.clientX;
    originY = touch.clientY;
    position = touch;
    moved = false;
    timer = setTimeout(() => {
      if (!held || !position) return;
      held.classList.add('is-touch-held');
      transfer = new DataTransfer();
      if (fire(held, 'dragstart', position)) { reset(); return; }
      suppressClick = true;
    }, 250);
  }, { passive: true, signal });
  root.addEventListener('touchmove', event => {
    if (!held) return;
    const touch = event.changedTouches[0]!;
    if (event.touches.length !== 1) { finish(touch, false); return; }
    const travel = Math.hypot(touch.clientX - originX, touch.clientY - originY);
    if (!held.classList.contains('is-touch-held')) {
      position = touch;
      if (travel > 12) reset();
      return;
    }
    if (!event.cancelable) { finish(touch, false); return; }
    event.preventDefault();
    if (!transfer) {
      transfer = new DataTransfer();
      if (fire(held, 'dragstart', touch)) { reset(); return; }
      suppressClick = true;
    }
    if (travel >= 4) moved = true;
    position = touch;
    pointAt(touch);
    if (!edgeFrame) edgeFrame = requestAnimationFrame(scrollEdge);
  }, { passive: false, signal });
  root.addEventListener('touchend', event => {
    if (!held) return;
    const shouldDrop = moved;
    if (held.classList.contains('is-touch-held')) {
      suppressClick = true;
      if (event.cancelable) event.preventDefault();
    }
    finish(event.changedTouches[0]!, shouldDrop);
  }, { signal });
  root.addEventListener('touchcancel', event => finish(event.changedTouches[0]!, false), { signal });
  root.addEventListener('dragstart', event => {
    if (!event.isTrusted || !held) return;
    if (!transfer) { reset(); return; }
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, signal });
  root.addEventListener('click', event => {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, signal });
}
