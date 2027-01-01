// SPDX-License-Identifier: MPL-2.0
/** Shared hover, focus and touch-hold help outside scrolling chrome. */
const mounted = new WeakMap<Document, { release(): void; users: number }>();
/** A panel opened from inside an element with a tip, such as a colour field's popover. A tip inside the panel still works. */
const PANEL = '[data-tip-boundary]';
const HOLD_ACTION = [
  'button[data-bulk]', '.projects-create-btn', '.projects-batch-btn',
  '.ctx-bar__main button[aria-label]', 'button[data-ctx-restore]',
].join(',');

// Read the current translated action, including compact labels and the clear
// button. Desktop hover keeps the longer explanation in the native title.
function holdLabel(element: HTMLElement): string | undefined {
  if (!element.matches(HOLD_ACTION)) return element.dataset.tip;
  return element.dataset.holdLabel || element.getAttribute('aria-label') || element.querySelector(':scope > span')?.textContent?.trim();
}
export function mountTooltips(doc: Document = document): () => void {
  const existing = mounted.get(doc);
  if (existing) { existing.users++; return () => release(); }
  const win = doc.defaultView!;
  let bubble: HTMLElement | undefined;
  let target: HTMLElement | undefined;
  let nativeTitle: string | null = null;
  let hold: ReturnType<typeof setTimeout> | undefined;
  let held: HTMLElement | undefined;
  let pending: { target: HTMLElement; id: number; x: number; y: number } | undefined;
  let touchUntil = 0;
  let suppressedPoint: { x: number; y: number } | undefined;
  const listeners: Array<() => void> = [];
  const listen = (node: EventTarget, name: string, handler: EventListener, capture = false): void => {
    node.addEventListener(name, handler, capture); listeners.push(() => node.removeEventListener(name, handler, capture));
  };
  const cancelHold = (): void => { if (hold) clearTimeout(hold); hold = undefined; pending = undefined; };
  const hide = (): void => {
    if (target) {
      delete target.dataset.tooltipManaged;
      if (nativeTitle !== null) target.setAttribute('title', nativeTitle);
      const described = (target.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== bubble?.id);
      if (described.length) target.setAttribute('aria-describedby', described.join(' ')); else target.removeAttribute('aria-describedby');
    }
    target = undefined;
    nativeTitle = null;
    if (bubble) {
      if (typeof bubble.hidePopover === 'function' && bubble.matches(':popover-open')) bubble.hidePopover();
      bubble.remove(); bubble = undefined;
    }
  };
  /** The panel this node sits in, when the tip's own element is outside that panel. A tip says nothing about what a panel holds. */
  const panelInside = (node: EventTarget | null, element: Element): Element | null => {
    const panel = node instanceof win.Element ? node.closest(PANEL) : null;
    return panel && !panel.contains(element) ? panel : null;
  };
  const trigger = (node: EventTarget | null, touch = false): HTMLElement | undefined => {
    const selector = touch ? `[data-tip],${HOLD_ACTION}` : '[data-tip]';
    const element = node instanceof win.Element ? node.closest<HTMLElement>(selector) : null;
    if (!element || element.closest('[inert],[data-tooltip="off"]') || panelInside(node, element)) return;
    return (touch ? holdLabel(element) : element.dataset.tip)?.trim() ? element : undefined;
  };
  const show = (element: HTMLElement, text = element.dataset.tip): void => {
    hide();
    if (!text || !element.isConnected || element.closest('[hidden],[inert]')) return;
    target = element; target.dataset.tooltipManaged = '';
    nativeTitle = element.getAttribute('title'); element.removeAttribute('title');
    bubble = doc.createElement('div'); bubble.className = 'lolly-tooltip'; bubble.id = `lolly-tip-${crypto.randomUUID()}`;
    if (element.matches(HOLD_ACTION)) bubble.classList.add('lolly-tooltip--action');
    bubble.setAttribute('role', 'tooltip'); bubble.textContent = text;
    bubble.style.left = '-9999px'; bubble.style.top = '-9999px';
    target.setAttribute('aria-describedby', [target.getAttribute('aria-describedby'), bubble.id].filter(Boolean).join(' '));
    doc.body.append(bubble);
    if (typeof bubble.showPopover === 'function') { bubble.popover = 'manual'; bubble.showPopover(); }
    else doc.querySelector('dialog[open]')?.append(bubble);
    positionTooltip(bubble, element);
  };
  const dismiss = (): void => { cancelHold(); hide(); };
  listen(doc, 'pointerover', event => {
    const e = event as PointerEvent;
    if (e.pointerType === 'touch' || Date.now() < touchUntil) return;
    if (suppressedPoint && Number.isFinite(e.clientX) && Math.hypot(e.clientX - suppressedPoint.x, e.clientY - suppressedPoint.y) <= 2) return;
    const element = trigger(e.target); if (element && element !== target) show(element);
    else if (target && panelInside(e.target, target)) hide();
  });
  listen(doc, 'pointerout', event => {
    const e = event as PointerEvent;
    if (target && !target.contains(e.relatedTarget as Node | null) && e.pointerType !== 'touch') hide();
  });
  listen(doc, 'focusin', event => { const element = trigger(event.target); if (element && Date.now() >= touchUntil) show(element); });
  listen(doc, 'focusout', () => { if (!held) hide(); });
  listen(doc, 'pointerdown', event => {
    const e = event as PointerEvent;
    const wasPending = !!pending;
    dismiss(); held = undefined;
    if (e.pointerType === 'touch' || (e.target instanceof win.Element && !!e.target.closest(PANEL))) {
      suppressedPoint = { x: e.clientX, y: e.clientY };
    } else {
      suppressedPoint = undefined;
    }
    if (e.pointerType !== 'touch') return;
    touchUntil = Date.now() + 1000;
    const element = trigger(e.target, true);
    if (wasPending || !e.isPrimary || !element?.matches('button,[role="button"],a[href]') || element.closest('[draggable="true"],[data-reorder-handle],.resize-grip,.tl-handle,[data-tooltip-hold="off"]')) return;
    pending = { target: element, id: e.pointerId, x: e.clientX, y: e.clientY };
    hold = setTimeout(() => {
      cancelHold();
      if (!element.isConnected || element.closest('[hidden],[inert]')) return;
      held = element;
      show(element, holdLabel(element));
    }, 500);
  }, true);
  listen(doc, 'pointermove', event => {
    const e = event as PointerEvent;
    if (e.pointerType !== 'touch' && suppressedPoint && Number.isFinite(e.clientX) && Math.hypot(e.clientX - suppressedPoint.x, e.clientY - suppressedPoint.y) > 2) suppressedPoint = undefined;
    if (pending && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > 9) dismiss();
  }, true);
  listen(doc, 'pointerup', event => {
    const e = event as PointerEvent; cancelHold();
    // Gesture trackers still need the release to retire this pointer. Activation
    // is consumed by the click handler below.
    if (held) {
      e.preventDefault();
      touchUntil = Date.now() + 1000;
      if (held.matches(HOLD_ACTION)) hide();
    }
  }, true);
  listen(doc, 'pointercancel', () => { dismiss(); held = undefined; }, true);
  listen(doc, 'click', event => {
    if (!held || !(event.target instanceof win.Node) || !held.contains(event.target)) return;
    event.preventDefault(); event.stopImmediatePropagation(); held = undefined;
  }, true);
  listen(doc, 'contextmenu', event => {
    if (held || pending) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  // Escape takes a tip down and goes no further, unless a panel is open inside the tip's
  // element: that press belongs to the panel as well, or closing it would take two.
  listen(doc, 'keydown', event => {
    if (held && !target) held = undefined;
    if ((event as KeyboardEvent).key !== 'Escape' || !target) return;
    const panelOpen = !!target.querySelector(`${PANEL}:not([hidden])`);
    dismiss(); held = undefined;
    if (!panelOpen) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  listen(doc, 'lolly:tooltip-toast', dismiss);
  listen(doc, 'scroll', dismiss, true); listen(win, 'resize', dismiss);
  if (win.visualViewport) { listen(win.visualViewport, 'resize', dismiss); listen(win.visualViewport, 'scroll', dismiss); }
  const observer = new win.MutationObserver(() => { if (target && (!target.isConnected || target.closest('[inert]'))) dismiss(); if (held && !held.isConnected) held = undefined; });
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['inert'] });
  doc.documentElement.dataset.tooltips = '';
  mounted.set(doc, { users: 1, release() { dismiss(); observer.disconnect(); for (const stop of listeners) stop(); delete doc.documentElement.dataset.tooltips; } });
  return () => release();

  function release(): void {
    const entry = mounted.get(doc); if (!entry || --entry.users) return;
    entry.release(); mounted.delete(doc);
  }
}

/** The same viewport-aware placement for help and short action confirmations. */
function positionTooltip(bubble: HTMLElement, element: HTMLElement): void {
  const win = element.ownerDocument.defaultView!;
  const viewport = win.visualViewport;
  const root = element.ownerDocument.documentElement;
  const rail = (side: string) => root.dataset.nativeViewTabs === 'ios'
    ? Number.parseFloat(root.style.getPropertyValue(`--safe-${side}-fb`)) || 0 : 0;
  const leftEdge = (viewport?.offsetLeft || 0) + 8 + rail('left'), topEdge = (viewport?.offsetTop || 0) + 8;
  const rightEdge = (viewport?.offsetLeft || 0) + (viewport?.width || win.innerWidth) - 8 - rail('right');
  const bottomEdge = topEdge + (viewport?.height || win.innerHeight) - 16;
  bubble.style.maxWidth = `${Math.max(0, Math.min(448, rightEdge - leftEdge))}px`;
  const rect = element.getBoundingClientRect(), size = bubble.getBoundingClientRect();
  bubble.style.left = `${Math.max(leftEdge, Math.min(rect.left + (rect.width - size.width) / 2, rightEdge - size.width))}px`;
  const above = rect.top - size.height - 8;
  bubble.style.top = `${Math.max(topEdge, Math.min(above >= topEdge ? above : rect.bottom + 8, bottomEdge - size.height))}px`;
}

/** A temporary confirmation beside its control, outside clipped or scrolling chrome. */
export function showTooltipToast(anchor: HTMLElement, message: string, duration = 2400): () => void {
  const doc = anchor.ownerDocument, win = doc.defaultView!;
  doc.dispatchEvent(new win.Event('lolly:tooltip-toast'));
  const bubble = doc.createElement('div');
  bubble.className = 'lolly-tooltip lolly-tooltip-toast';
  bubble.setAttribute('role', 'status');
  bubble.setAttribute('aria-live', 'polite');
  doc.body.append(bubble);
  bubble.textContent = message;
  if (typeof bubble.showPopover === 'function') { bubble.popover = 'manual'; bubble.showPopover(); }
  else doc.querySelector('dialog[open]')?.append(bubble);
  positionTooltip(bubble, anchor);
  const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') close(); };
  const observer = new win.MutationObserver(() => { if (!anchor.isConnected) close(); });
  observer.observe(doc.body, { childList: true, subtree: true });
  const timer = setTimeout(close, duration);
  doc.addEventListener('scroll', close, true);
  doc.addEventListener('keydown', onKey);
  win.addEventListener('resize', close);
  win.visualViewport?.addEventListener('resize', close);
  win.visualViewport?.addEventListener('scroll', close);
  function close(): void {
    clearTimeout(timer); observer.disconnect(); bubble.remove();
    doc.removeEventListener('scroll', close, true);
    doc.removeEventListener('keydown', onKey);
    win.removeEventListener('resize', close);
    win.visualViewport?.removeEventListener('resize', close);
    win.visualViewport?.removeEventListener('scroll', close);
  }
  return close;
}
