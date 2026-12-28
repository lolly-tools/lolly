// SPDX-License-Identifier: MPL-2.0
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { announce } from '../a11y.ts';
import { projectsTabRect, visibleViewTab } from '../components/view-toggle.ts';
import { writeIconFileDrag, writeProviderFileDrag } from './asset-file-drag.ts';
import { prefersReducedMotion } from './a11y-prefs.ts';

function motionAllowed(): boolean {
  return !prefersReducedMotion() && !document.documentElement.hasAttribute('data-perf-ui');
}

interface ActiveBrowseDrag {
  setVerb(text: string | null): void;
  acceptDrop(destination?: HTMLElement | null): void;
  rejectDrop(): void;
}

let activeBrowseDrag: ActiveBrowseDrag | null = null;

/** Update the live destination verb caption on the currently dragged card or reduced-motion status pill. */
export function setActiveBrowseDragVerb(text: string | null): void {
  activeBrowseDrag?.setVerb(text);
}

/** Signal that the active browse drag drop was accepted by a valid target. */
export function acceptActiveBrowseDrop(destination?: HTMLElement | null): void {
  activeBrowseDrag?.acceptDrop(destination);
}

/** Signal that the active browse drag drop was rejected so the card returns to its origin. */
export function rejectActiveBrowseDrop(): void {
  activeBrowseDrag?.rejectDrop();
}

function mountStaticDragPill(doc: Document, name: string, count: number, pointerType = 'mouse', nativeDrag = false) {
  const pill = doc.createElement('div');
  pill.className = 'drag-verb-pill';
  pill.setAttribute('data-drag-status-pill', '');
  pill.setAttribute('aria-hidden', 'true');
  const base = count > 1 ? `${name} (${count})` : name;
  pill.textContent = base;
  doc.body.append(pill);
  const keepHeldTouch = (event: TouchEvent) => {
    if (event.touches.length === 1 && event.cancelable) event.preventDefault();
  };
  if (pointerType === 'touch' && !nativeDrag) doc.addEventListener('touchmove', keepHeldTouch, { passive: false });
  let lastAnnounced = '';
  return {
    visible(show: boolean) {
      pill.hidden = !show;
    },
    caption(text: string | null) {
      const next = text ?? base;
      if (pill.textContent !== next) pill.textContent = next;
      pill.classList.toggle('is-armed', text !== null);
      if (text && text !== lastAnnounced) {
        lastAnnounced = text;
        if (typeof globalThis.requestAnimationFrame === 'function') announce(text);
      }
    },
    move() { /* Static under reduced motion: zero floating card movement. */ },
    finish(_destination?: HTMLElement | null) {
      doc.removeEventListener('touchmove', keepHeldTouch);
      pill.remove();
    },
  };
}

function selectionCount(doc: Document, count: number): HTMLElement {
  const badge = doc.createElement('span');
  badge.className = 'launcher-drag-count';
  badge.textContent = String(count);
  badge.setAttribute('aria-hidden', 'true');
  return badge;
}

/** Only the artwork travels. The original card continues to own focus and its drop slot. */
export function liftCard(source: HTMLElement, art: Node, name: string, x: number, y: number, pointerType: string, count = 1, nativeDrag = false) {
  const doc = source.ownerDocument;
  if (!motionAllowed()) {
    return mountStaticDragPill(doc, name, count, pointerType, nativeDrag);
  }
  const win = doc.defaultView!;
  const rect = source.getBoundingClientRect();
  const width = Math.min(rect.width, 210);
  const height = Math.min(rect.height, 190);
  const anchorX = Math.min(12, width / 2);
  const anchorY = 0;
  const tipGap = pointerType === 'touch' ? 18 : 9;
  const card = doc.createElement('div');
  card.className = 'launcher-drag-ghost';
  card.inert = true;
  card.setAttribute('aria-hidden', 'true');
  const caption = doc.createElement('span');
  caption.textContent = name;
  card.append(art, caption);
  if (count > 1) card.prepend(selectionCount(doc, count));
  card.style.width = width + 'px';
  card.style.height = height + 'px';
  card.style.transformOrigin = anchorX + 'px ' + anchorY + 'px';
  doc.body.append(card);
  // The hold has already won the gesture. A swipe before pickup stays native.
  const keepHeldTouch = (event: TouchEvent) => {
    if (event.touches.length === 1 && event.cancelable) event.preventDefault();
  };
  if (pointerType === 'touch' && !nativeDrag) doc.addEventListener('touchmove', keepHeldTouch, { passive: false });

  const spring = motionAllowed() && typeof win.requestAnimationFrame === 'function';
  let left = x - anchorX, top = y + tipGap;
  let lastLeft = left, angle = 0, velocity = 0;
  let frame = 0, lastTime = 0, isShown = true;
  const paint = () => {
    card.style.transform = `translate3d(${left}px,${top}px,0) rotate(${angle}deg) scale(${spring ? 1.035 : 1})`;
  };
  const tick = (time: number) => {
    frame = 0;
    const dt = Math.min(0.032, Math.max(0.001, (time - lastTime) / 1000));
    lastTime = time;
    const target = Math.max(-6, Math.min(6, (left - lastLeft) * 0.012 / dt));
    lastLeft = left;
    velocity += ((target - angle) * 310 - velocity * 24) * dt;
    angle += velocity * dt;
    if (Math.abs(angle) + Math.abs(velocity) > 0.05) frame = win.requestAnimationFrame(tick);
    else angle = velocity = 0;
    paint();
  };
  paint();
  return {
    visible(show: boolean) {
      if (isShown === show) return;
      isShown = show;
      card.style.visibility = show ? 'visible' : 'hidden';
    },
    /** Swap the caption for a short instruction, or pass null to show the name again. */
    caption(text: string | null) {
      const next = text ?? name;
      if (caption.textContent !== next) caption.textContent = next;
      card.classList.toggle('is-leaving', text !== null);
    },
    /** Keep the tip clear, including the changing label when hovering a drop button. */
    move(px: number, py: number, beside?: { top: number; bottom: number }) {
      const scale = spring ? 1.035 : 1;
      const boxW = width * scale, boxH = height * scale;
      left = px - anchorX;
      top = Math.max(py + tipGap, beside ? beside.bottom + 4 : 0);
      if (pointerType === 'touch' || beside) {
        if (win.innerHeight > boxH + 16 && top + boxH > win.innerHeight - 8) {
          const above = (beside ? Math.min(py - tipGap, beside.top - 4) : py - tipGap) - boxH;
          if (above >= 8 || above > win.innerHeight - 8 - top) top = Math.max(8, above);
        }
        if (win.innerWidth > boxW + 16) {
          const padX = anchorX * (scale - 1);
          left = Math.max(8 + padX, Math.min(win.innerWidth - boxW - 8 + padX, left));
        }
      }
      // Once the pointer has left the window, keep its release instruction readable.
      if (card.classList.contains('is-leaving') && (px < 0 || py < 0 || px >= win.innerWidth || py >= win.innerHeight)) {
        left = Math.max(8, Math.min(win.innerWidth - width - 8, left));
        top = Math.max(8, Math.min(win.innerHeight - height - 8, top));
      }
      if (!spring) { paint(); return; }
      if (!frame) {
        lastTime = win.performance.now() - 16;
        frame = win.requestAnimationFrame(tick);
      }
    },
    finish(destination?: HTMLElement | null) {
      doc.removeEventListener('touchmove', keepHeldTouch);
      if (frame) win.cancelAnimationFrame(frame);
      const end = destination?.isConnected ? destination.getBoundingClientRect() : null;
      if (!end?.width || !spring || !card.animate) { card.remove(); return; }
      const scale = Math.min(end.width / (width || 1), end.height / (height || 1), 1);
      const endX = end.left + (end.width - width) / 2 + (0.5 * width - anchorX) * (1 - scale);
      const endY = end.top + (end.height - height) / 2 + (0.5 * height - anchorY) * (1 - scale);
      const anim = card.animate([
        { transform: card.style.transform, opacity: 1 },
        { transform: `translate3d(${endX}px,${endY}px,0) scale(${scale})`, opacity: 0 },
      ], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
      void anim.finished.then(() => card.remove(), () => card.remove());
    },
  };
}

/** Leave stationary cards connected so their artwork and entrance animations keep their place. */
export function syncCardOrder(grid: HTMLElement, cards: HTMLElement[]): void {
  let next = grid.firstElementChild;
  for (const card of cards) {
    if (card !== next) grid.insertBefore(card, next);
    next = card.nextElementSibling;
  }
}

interface ActiveShift {
  anim: Animation;
  slotRect: DOMRect;
  scrollX: number;
  scrollY: number;
}

const shifts = new WeakMap<HTMLElement, ActiveShift>();

/** A moving neighbour still accepts a drop in its actual layout slot. */
export function cardSlotRect(card: HTMLElement): DOMRect {
  const active = shifts.get(card);
  if (!active) return card.getBoundingClientRect();
  const win = card.ownerDocument.defaultView;
  const dx = (win?.scrollX ?? 0) - active.scrollX;
  const dy = (win?.scrollY ?? 0) - active.scrollY;
  const { slotRect } = active;
  return dx === 0 && dy === 0
    ? slotRect
    : new DOMRect(slotRect.x - dx, slotRect.y - dy, slotRect.width, slotRect.height);
}

export function moveCardSlots(cards: HTMLElement[], change: () => void): void {
  if (!motionAllowed() || !cards[0]?.animate) { change(); return; }
  const before = cards.map(card => cardSlotRect(card));
  for (const card of cards) { shifts.get(card)?.anim.cancel(); shifts.delete(card); }
  change();
  const win = cards[0]!.ownerDocument.defaultView;
  const scrollX = win?.scrollX ?? 0;
  const scrollY = win?.scrollY ?? 0;
  const after = cards.map(card => card.getBoundingClientRect());
  cards.forEach((card, i) => {
    const a = before[i]!, b = after[i]!;
    if (!a.width || !b.width || (a.x === b.x && a.y === b.y)) return;
    const anim = card.animate([{ translate: `${a.x - b.x}px ${a.y - b.y}px` }, { translate: '0px 0px' }],
      { duration: 150, easing: 'cubic-bezier(.2,.8,.2,1)' });
    shifts.set(card, { anim, slotRect: b, scrollX, scrollY });
    const done = () => { if (shifts.get(card)?.anim === anim) shifts.delete(card); };
    void anim.finished.then(done, done);
  });
}

function dropButtonAt(
  doc: Document,
  next: MouseEvent,
  projectsTab: { el: Element | null; box: DOMRect | null },
): Element | null {
  const hit = (next as PointerEvent).pointerType === 'touch' && typeof doc.elementFromPoint === 'function'
    ? doc.elementFromPoint(next.clientX, next.clientY)
    : (next.target as Element | null);
  const create = hit?.closest?.('[data-create-btn], .projects-batch-btn');
  if (create) return create;
  const { el, box } = projectsTab;
  if (!el || !box) return null;
  return box.width > 0 && next.clientX >= box.left - 4 && next.clientX <= box.right + 4
    && next.clientY >= box.top - 4 && next.clientY <= box.bottom + 4 ? el : null;
}

/** The browser carries a small thumbnail between windows. Inside the view, the artwork follows the launcher spring. */
function carryBrowseCard(event: DragEvent, card: HTMLElement, count: number): boolean {
  const doc = card.ownerDocument;
  const win = doc.defaultView!;
  const reduced = !motionAllowed();
  const touch = !event.isTrusted || win.matchMedia?.('(pointer: coarse)').matches;
  const art = card.querySelector<HTMLElement>('.cat-tile-fig, .folder-cover, .tile-cover');
  const title = card.querySelector('.cat-tile-name, .tile-title')?.textContent?.trim();
  if (!art || !title) return false;

  const { clientX: x, clientY: y } = event;
  const lift = reduced
    ? mountStaticDragPill(doc, title, count, touch ? 'touch' : 'mouse', true)
    : liftCard(card, art.cloneNode(true), title, x, y, touch ? 'touch' : 'mouse', count, true);
  let marker: HTMLElement | null = null;
  if (!reduced) {
    marker = doc.createElement('div');
    marker.className = 'browse-drag-marker';
    marker.inert = true;
    marker.setAttribute('aria-hidden', 'true');
    marker.style.left = x + 'px';
    marker.style.top = y + 'px';
    marker.append(art.cloneNode(true));
    doc.body.append(marker);
    event.dataTransfer!.setDragImage(marker, -8, -8);
    win.setTimeout(() => marker?.remove(), 0);
  }

  const controller = new win.AbortController();
  const listeners = { capture: true, signal: controller.signal };
  let drop: DragEvent | null = null;
  let destination: HTMLElement | null = null;
  let accepted: boolean | null = null;
  let rejected = false;

  const handle: ActiveBrowseDrag = {
    setVerb(text) {
      lift.caption(text);
    },
    acceptDrop(dest) {
      if (!rejected) {
        accepted = true;
        if (dest) destination = dest;
      }
    },
    rejectDrop() {
      rejected = true;
      accepted = false;
    },
  };
  activeBrowseDrag = handle;

  function finish() {
    if (controller.signal.aborted) return;
    controller.abort();
    if (activeBrowseDrag === handle) activeBrowseDrag = null;
    marker?.remove();
    const attrAccepted = destination?.dataset.dropAccepted === '1';
    if (attrAccepted && destination) delete destination.dataset.dropAccepted;
    const landed = !rejected && (accepted ?? (attrAccepted || Boolean(drop?.defaultPrevented && destination)));
    lift.finish(landed ? destination : card);
  }
  const tabEl = visibleViewTab('projects');
  const projectsTab = { el: tabEl, box: tabEl ? projectsTabRect(tabEl) : null };
  let lastButton: Element | null = null;
  let lastButtonRect: DOMRect | undefined;
  function move(next: MouseEvent) {
    lift.visible(true);
    const button = dropButtonAt(doc, next, projectsTab);
    if (button !== lastButton) {
      lastButton = button;
      lastButtonRect = button === projectsTab.el ? (projectsTab.box ?? undefined) : button?.getBoundingClientRect();
    }
    lift.move(next.clientX, next.clientY, lastButtonRect);
  }
  doc.addEventListener('dragenter', move, listeners);
  doc.addEventListener('dragover', move, listeners);
  doc.addEventListener('dragleave', next => {
    if (!next.relatedTarget && (next.clientX <= 0 || next.clientX >= win.innerWidth - 1
      || next.clientY <= 0 || next.clientY >= win.innerHeight - 1)) lift.visible(false);
  }, listeners);
  doc.addEventListener('drop', next => {
    drop = next;
    destination = (next.composedPath()[0] as Element)?.closest?.<HTMLElement>(
      '.folder-tile, [data-drop-folder], [data-create-btn], .projects-batch-btn, button, a',
    ) ?? null;
  }, listeners);
  event.target!.addEventListener('dragend', finish, listeners);
  // A spring-opened folder can replace the source before the system sends dragend.
  doc.addEventListener('pointermove', next => {
    if (next.pointerType === 'touch' && card.isConnected && !drop) move(next);
    else finish();
  }, listeners);
  doc.addEventListener('pointerdown', finish, listeners);
  win.addEventListener('pagehide', finish, listeners);
  queueMicrotask(() => { if (event.defaultPrevented) finish(); });
  return !reduced;
}

/** Preserve the system drag across windows. The visible card supplies its image and grab point. */
export function startCardDrag(event: DragEvent, card: HTMLElement, effect: 'copy' | 'move', data: Record<string, string>, count = 1): void {
  const transfer = event.dataTransfer;
  if (!transfer) return;
  transfer.effectAllowed = effect;
  for (const [type, value] of Object.entries(data)) transfer.setData(type, value);
  if (!transfer.setDragImage || !event.target || event.defaultPrevented) return;
  const box = card.getBoundingClientRect();
  const browseLift = card.matches('.cat-tile, .folder-tile') && carryBrowseCard(event, card, count);
  if (!browseLift && count > 1) {
    const badge = selectionCount(card.ownerDocument, count);
    card.append(badge);
    const remove = () => badge.remove();
    card.ownerDocument.defaultView?.setTimeout(remove, 0);
  }
  if (!browseLift) transfer.setDragImage(card, event.clientX - box.left, event.clientY - box.top);
  if (!motionAllowed() || !card.animate) return;
  // Native dragend goes to the initiating element, even when it is a nested grip.
  const lift = card.animate([{ scale: '1' }, { scale: '.97' }], { duration: 140, fill: 'forwards', easing: 'ease-out' });
  const release = () => {
    const scale = card.ownerDocument.defaultView?.getComputedStyle(card).scale || '1';
    lift.cancel();
    if (card.isConnected && motionAllowed()) card.animate([{ scale }, { scale: '1' }], { duration: 160, easing: 'ease-out' });
  };
  const source = event.target;
  source.addEventListener('dragend', release, { once: true });
  queueMicrotask(() => {
    if (event.defaultPrevented) { source.removeEventListener('dragend', release); lift.cancel(); }
  });
}

/** `selection` is every selected asset when the dragged card is one of them. */
export function startAssetCardDrag(event: DragEvent, card: HTMLElement, id: string, selection: readonly string[] = [], ref?: AssetRef): void {
  const many = selection.length > 1 && selection.includes(id);
  if (!many && event.dataTransfer && ref) {
    if (ref.meta?.provider) writeProviderFileDrag(event.dataTransfer, ref, card.ownerDocument.baseURI);
    else writeIconFileDrag(event.dataTransfer, card, ref);
  }
  startCardDrag(event, card, 'copy', { 'text/lolly-asset': id, 'text/plain': id, ...(many ? { 'text/lolly-assets': JSON.stringify(selection) } : {}) }, many ? selection.length : 1);
}

/** The picker delegates drags from the file button or its artwork to the enclosing card. */
export function startPickerAssetDrag(event: DragEvent, candidates: ReadonlyMap<string, AssetRef>): void {
  const button = (event.target as Element | null)?.closest?.<HTMLElement>('[data-asset-id]');
  const id = button?.dataset.assetId;
  if (!button || !id || !event.dataTransfer) return;
  startAssetCardDrag(event, button.closest<HTMLElement>('.asset-picker-card') ?? button, id, [], candidates.get(id));
}
