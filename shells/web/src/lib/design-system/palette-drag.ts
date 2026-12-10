// SPDX-License-Identifier: MPL-2.0
/**
 * The palette handled like folders and files. A swatch is a card that lifts
 * under the pointer the way a tool card does on the gallery: the same ghost,
 * the same slot shifting and the same hold to lift on touch
 * (lib/card-drag-motion.ts). This module decides where a carried swatch may be
 * set down and hands the answer to the palette's own moves (palette-moves.ts),
 * so each drop is one undoable write.
 *
 *  - within a group: the neighbours part and the swatch takes the gap
 *  - onto another group's tiles, its heading or its folder tile: it moves there
 *  - held over the middle of a swatch that is in no group of the person's own:
 *    the two become a new group
 *  - carried clear of every group: it goes back to the heading its token implies
 *  - a heading carried up or down: the groups change places
 *
 * A selection travels together. Escape puts everything back.
 */
import { announce } from '../../a11y.ts';
import { t, tRaw } from '../../i18n.ts';
import { cardSlotRect, liftCard, moveCardSlots } from '../card-drag-motion.ts';
import { groupOntoSwatch, moveSwatches, reorderGroups, type MovableSwatch } from './palette-moves.ts';

export interface PaletteDragContext {
  doc(): unknown;
  swatches(): readonly MovableSwatch[];
  /** Token keys of the current selection, in reading order. */
  selectedKeys(): string[];
  /** Record the state a move can be undone to. */
  before(label: string): void;
  /** Repaint from the document and save. */
  commit(): void;
  /** Repaint from the document, nothing saved: a cancelled carry. */
  repaint(): void;
  /** A touch hold released where it began, with nothing selected: start a selection there. */
  holdSelect(tile: HTMLElement): void;
  /** Hold length before a touch lifts a card. Tests pass a shorter hold. */
  holdMs?: number;
}

const SLOP = 4;
const HOLD_MS = 340;
const DWELL_MS = 280;
const CARD = '.be-pal-card[data-reorder-row]';

type Drop =
  | { kind: 'slot' }
  | { kind: 'group'; el: HTMLElement }
  | { kind: 'onto'; el: HTMLElement }
  | { kind: 'out' }
  | { kind: 'none' };

interface Carry {
  what: 'swatch' | 'group';
  pointerId: number;
  pointerType: string;
  startX: number; startY: number;
  x: number; y: number;
  source: HTMLElement;
  /** Token keys in hand (a swatch carry). */
  keys: string[];
  display: string[];
  originGroup: HTMLElement | null;
  lifted: boolean;
  hold: ReturnType<typeof setTimeout> | null;
  dwell: ReturnType<typeof setTimeout> | null;
  dwellOn: HTMLElement | null;
  drop: Drop;
  lift: ReturnType<typeof liftCard> | null;
  frame: number;
}

const inside = (r: DOMRect, x: number, y: number, pad = 0): boolean =>
  x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;

const groupOf = (el: Element | null): HTMLElement | null => el?.closest<HTMLElement>('.be-pal-group') ?? null;
const nameOf = (group: HTMLElement | null): string => group?.dataset.beGroup ?? '';

export function mountPaletteDrag(palette: HTMLElement | null, ctx: PaletteDragContext): { destroy(): void } {
  if (!palette) return { destroy() {} };
  const doc = palette.ownerDocument;
  const win = doc.defaultView;
  let carry: Carry | null = null;
  let swallowClick = false;

  const cardsIn = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(CARD)];
  /** The headings a person can reorder, in reading order. */
  const sortableNames = (): string[] => [...palette.querySelectorAll<HTMLElement>('.be-pal-group[data-be-sortable]')].map(nameOf);
  const keyOf = (card: HTMLElement): string => card.dataset.reorderRow ?? '';
  const waiting = (c: Carry, root: ParentNode): HTMLElement[] =>
    cardsIn(root).filter(card => card === c.source || !c.keys.includes(keyOf(card)));

  const clearMarks = (): void => {
    for (const el of palette.querySelectorAll('.is-pal-drop-group, .is-pal-drop-onto')) el.classList.remove('is-pal-drop-group', 'is-pal-drop-onto');
  };
  const clearDwell = (c: Carry): void => {
    if (c.dwell) clearTimeout(c.dwell);
    c.dwell = null; c.dwellOn = null;
  };
  const setDrop = (c: Carry, drop: Drop): void => {
    const same = c.drop.kind === drop.kind && ('el' in c.drop ? c.drop.el : null) === ('el' in drop ? drop.el : null);
    if (same) return;
    clearMarks();
    c.drop = drop;
    if (drop.kind === 'group') drop.el.classList.add('is-pal-drop-group');
    if (drop.kind === 'onto') drop.el.classList.add('is-pal-drop-onto');
    c.lift?.caption(drop.kind === 'out' ? t('Release to take out of the group')
      : drop.kind === 'onto' ? t('Release to make a group') : null);
  };

  const scroller = (): HTMLElement | null => {
    for (let node: HTMLElement | null = palette; node; node = node.parentElement) {
      if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
    }
    return doc.scrollingElement as HTMLElement | null;
  };

  function lift(c: Carry): void {
    if (c.lifted) return;
    c.lifted = true;
    swallowClick = true;
    palette!.classList.add('is-pal-dragging');
    c.source.classList.add('is-pal-drag-source');
    if (c.what === 'swatch') {
      const key = keyOf(c.source);
      const selected = ctx.selectedKeys();
      c.keys = selected.includes(key) ? selected : [key];
      c.display = cardsIn(palette!).map(keyOf);
      for (const card of cardsIn(palette!)) if (card !== c.source && c.keys.includes(keyOf(card))) card.classList.add('is-pal-drag-carried');
      const chip = doc.createElement('span');
      chip.className = 'be-pal-ghost-chip';
      chip.style.background = c.source.querySelector<HTMLElement>('.be-swatch')?.style.getPropertyValue('--sw') || 'transparent';
      const name = c.source.querySelector('.be-pal-name')?.textContent ?? '';
      c.lift = liftCard(c.source, chip, name, c.startX, c.startY, c.pointerType, c.keys.length);
    } else {
      const art = c.source.querySelector('.be-pal-folder')?.cloneNode(true) ?? doc.createElement('span');
      const head = c.source.querySelector<HTMLElement>('.be-pal-group-head') ?? c.source;
      c.lift = liftCard(head, art, nameOf(c.source), c.startX, c.startY, c.pointerType);
    }
    c.frame = win?.requestAnimationFrame(() => edgeScroll(c)) ?? 0;
  }

  /** Near the top or bottom of the scrolling pane the page follows the carry. */
  function edgeScroll(c: Carry): void {
    if (carry !== c || !c.lifted || !win) return;
    const pane = scroller();
    if (pane) {
      const box = pane === doc.scrollingElement ? { top: 0, bottom: win.innerHeight } : pane.getBoundingClientRect();
      const step = c.y < box.top + 56 ? -10 : c.y > box.bottom - 56 ? 10 : 0;
      if (step) {
        const at = pane.scrollTop;
        pane.scrollTop = at + step;
        if (pane.scrollTop !== at) hover(c);
      }
    }
    c.frame = win.requestAnimationFrame(() => edgeScroll(c));
  }

  /** Put the carried card in `grid` before `before`, the neighbours sliding to make room. */
  function place(c: Carry, grid: HTMLElement, before: HTMLElement | null): void {
    if (c.source.parentElement === grid && c.source.nextElementSibling === before) return;
    if (before === c.source) return;
    const from = c.source.parentElement;
    const moving = [...new Set([...(from ? cardsIn(from) : []), ...cardsIn(grid)])].filter(card => card !== c.source);
    moveCardSlots(moving, () => { grid.insertBefore(c.source, before); });
  }

  function hoverSwatch(c: Carry): void {
    const { x, y } = c;
    const groups = [...palette!.querySelectorAll<HTMLElement>('.be-pal-group')];
    const group = groups.find(g => inside(g.getBoundingClientRect(), x, y, 4)) ?? null;
    if (!group) {
      clearDwell(c);
      const own = c.keys.some(key => groupOf(cardsIn(palette!).find(card => keyOf(card) === key) ?? null)?.hasAttribute('data-be-own'))
        || !!c.originGroup?.hasAttribute('data-be-own');
      // Clear of every group: the card waits where it came from until it is let go.
      if (own && c.originGroup && c.source.parentElement !== c.originGroup.querySelector('.be-pal-grid')) {
        const home = c.originGroup.querySelector<HTMLElement>('.be-pal-grid');
        if (home) place(c, home, null);
      }
      setDrop(c, own ? { kind: 'out' } : { kind: 'none' });
      return;
    }
    const takes = group.hasAttribute('data-be-drop') || group === c.originGroup;
    if (!takes) { clearDwell(c); setDrop(c, { kind: 'none' }); return; }
    const grid = group.matches('[open]') ? group.querySelector<HTMLElement>('.be-pal-grid') : null;
    if (!grid || !inside(grid.getBoundingClientRect(), x, y, 6)) {
      clearDwell(c);
      setDrop(c, group === groupOf(c.source) && grid ? { kind: 'slot' } : { kind: 'group', el: group });
      return;
    }
    const cards = waiting(c, grid).filter(card => !card.classList.contains('is-pal-drag-carried'));
    const over = cards.find(card => inside(cardSlotRect(card), x, y)) ?? null;
    if (!over) {
      clearDwell(c);
      // Past the last tile of the group: the end of the group.
      const last = cards.filter(card => card !== c.source).at(-1);
      const r = last ? cardSlotRect(last) : null;
      if (!r || y > r.bottom || (y >= r.top && x > r.right)) place(c, grid, null);
      setDrop(c, { kind: 'slot' });
      return;
    }
    if (over === c.source) { clearDwell(c); setDrop(c, { kind: 'slot' }); return; }
    const r = cardSlotRect(over);
    const relX = (x - r.left) / (r.width || 1);
    const rtl = getComputedStyle(grid).direction === 'rtl';
    const mayJoin = !group.hasAttribute('data-be-own') && !c.keys.includes(keyOf(over));
    if (mayJoin && relX > 0.28 && relX < 0.72) {
      if (c.drop.kind === 'onto' && c.drop.el === over) return;
      if (c.dwellOn !== over) {
        clearDwell(c);
        c.dwellOn = over;
        c.dwell = setTimeout(() => { if (carry === c && c.dwellOn === over) setDrop(c, { kind: 'onto', el: over }); }, DWELL_MS);
      }
      if (c.drop.kind !== 'slot') setDrop(c, { kind: 'slot' });
      return;
    }
    clearDwell(c);
    const after = rtl ? relX < 0.5 : relX >= 0.5;
    let before: HTMLElement | null = after ? over.nextElementSibling as HTMLElement | null : over;
    while (before && before !== c.source && before.classList.contains('is-pal-drag-carried')) before = before.nextElementSibling as HTMLElement | null;
    place(c, grid, before);
    setDrop(c, { kind: 'slot' });
  }

  function hoverGroup(c: Carry): void {
    const rows = [...palette!.querySelectorAll<HTMLElement>('.be-pal-group[data-be-sortable]')].filter(g => g !== c.source);
    if (!rows.length) return;
    let best: HTMLElement | null = null, bestD = Infinity;
    for (const row of rows) {
      const r = row.matches('[open]') ? (row.querySelector('.be-pal-group-head') ?? row).getBoundingClientRect() : row.getBoundingClientRect();
      const d = Math.hypot(c.x - (r.left + r.width / 2), c.y - (r.top + r.height / 2));
      if (d < bestD) { bestD = d; best = row; }
    }
    if (!best) return;
    const box = best.getBoundingClientRect();
    const folded = !best.matches('[open]');
    const after = folded ? c.x > box.left + box.width / 2 : c.y > box.top + Math.min(box.height / 2, 120);
    const before = after ? best.nextElementSibling : best;
    if (before === c.source || c.source.nextElementSibling === before) return;
    const all = [...palette!.querySelectorAll<HTMLElement>('.be-pal-group')];
    moveCardSlots(all.filter(g => g !== c.source), () => { best!.parentElement!.insertBefore(c.source, before); });
  }

  function hover(c: Carry): void {
    if (c.what === 'swatch') hoverSwatch(c);
    else hoverGroup(c);
  }

  function tidy(c: Carry, destination?: HTMLElement | null): void {
    if (c.hold) clearTimeout(c.hold);
    clearDwell(c);
    if (c.frame) win?.cancelAnimationFrame(c.frame);
    clearMarks();
    palette!.classList.remove('is-pal-dragging');
    for (const el of palette!.querySelectorAll('.is-pal-drag-source, .is-pal-drag-carried')) el.classList.remove('is-pal-drag-source', 'is-pal-drag-carried');
    c.lift?.finish(destination);
    c.lift = null;
  }

  const cardFor = (key: string): HTMLElement | null => cardsIn(palette).find(card => keyOf(card) === key) ?? null;
  const groupFor = (name: string): HTMLElement | null =>
    [...palette.querySelectorAll<HTMLElement>('.be-pal-group')].find(g => nameOf(g) === name) ?? null;

  function dropSwatch(c: Carry): void {
    const drop = c.drop;
    const n = c.keys.length;
    const first = c.keys[0]!;
    const label = n === 1 ? t('Move swatch') : tRaw('Move {n} swatches', { n });
    if (drop.kind === 'onto') {
      const onto = keyOf(drop.el);
      const headings = sortableNames();
      ctx.before(t('Create group'));
      const name = groupOntoSwatch(ctx.doc(), ctx.swatches(), { moved: c.keys, onto, display: c.display, name: t('Group'), headings });
      ctx.commit();
      tidy(c, cardFor(first));
      if (name) {
        announce(`${tRaw('{group} created with {n} colours.', { group: name, n: n + 1 })} ${t('Undo with Control Z.')}`);
        groupFor(name)?.dispatchEvent(new CustomEvent('be-group-rename', { bubbles: true }));
      }
      return;
    }
    if (drop.kind === 'group') {
      const name = nameOf(drop.el);
      ctx.before(label);
      moveSwatches(ctx.doc(), ctx.swatches(), { moved: c.keys, group: name, before: null, display: c.display, headings: sortableNames() });
      ctx.commit();
      tidy(c, cardFor(first) ?? groupFor(name));
      announce(`${tRaw('{n} moved to {group}.', { n, group: name })} ${t('Undo with Control Z.')}`);
      return;
    }
    if (drop.kind === 'out') {
      ctx.before(label);
      moveSwatches(ctx.doc(), ctx.swatches(), { moved: c.keys, group: null, before: null, display: c.display, headings: sortableNames() });
      ctx.commit();
      tidy(c, cardFor(first));
      announce(`${tRaw('{n} taken out of the group.', { n })} ${t('Undo with Control Z.')}`);
      return;
    }
    // The gap the card is waiting in says where it goes.
    const group = groupOf(c.source);
    let next = c.source.nextElementSibling as HTMLElement | null;
    while (next && c.keys.includes(keyOf(next))) next = next.nextElementSibling as HTMLElement | null;
    const before = next ? keyOf(next) : null;
    const moved = group !== c.originGroup;
    const was = c.display.filter(key => !c.keys.includes(key) || key === first);
    const now = cardsIn(palette!).map(keyOf).filter(key => !c.keys.includes(key) || key === first);
    if (drop.kind === 'none' || (!moved && was.join('\n') === now.join('\n') && n === 1)) {
      ctx.repaint();
      tidy(c, cardFor(first));
      return;
    }
    ctx.before(moved ? label : t('Reorder colours'));
    moveSwatches(ctx.doc(), ctx.swatches(), { moved: c.keys, group: moved ? nameOf(group) : undefined, before, display: c.display, headings: sortableNames() });
    ctx.commit();
    tidy(c, cardFor(first));
    announce(moved ? `${tRaw('{n} moved to {group}.', { n, group: nameOf(group) })} ${t('Undo with Control Z.')}` : t('Colours reordered.'));
  }

  function dropGroup(c: Carry): void {
    const name = nameOf(c.source);
    const names = [...palette!.querySelectorAll<HTMLElement>('.be-pal-group[data-be-sortable]')].map(nameOf);
    ctx.before(t('Reorder groups'));
    reorderGroups(ctx.doc(), names);
    ctx.commit();
    tidy(c, groupFor(name)?.querySelector<HTMLElement>('.be-pal-group-head'));
    announce(tRaw('{group} moved.', { group: name }));
  }

  function abort(): void {
    const c = carry;
    if (!c) return;
    carry = null;
    const lifted = c.lifted;
    const key = c.what === 'swatch' ? keyOf(c.source) : '';
    if (lifted) ctx.repaint();
    tidy(c, lifted ? (key ? cardFor(key) : groupFor(nameOf(c.source))) : null);
    if (lifted) announce(t('Move cancelled.'));
  }

  function onDown(e: PointerEvent): void {
    swallowClick = false;
    if (carry || e.button !== 0 || !e.isPrimary) return;
    const target = e.target as Element;
    const card = target.closest<HTMLElement>(CARD);
    let what: Carry['what'];
    let source: HTMLElement;
    if (card) {
      // The grip keeps its own gesture (components/reorder-list.ts).
      if (target.closest('[data-reorder-handle]')) return;
      what = 'swatch'; source = card;
    } else {
      const head = target.closest<HTMLElement>('.be-pal-group-head');
      const group = groupOf(head);
      if (!head || !group?.hasAttribute('data-be-sortable') || target.closest('button, input, a, select, label')) return;
      what = 'group'; source = group;
    }
    const c: Carry = {
      what, source, pointerId: e.pointerId, pointerType: e.pointerType,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
      keys: [], display: [], originGroup: what === 'swatch' ? groupOf(source) : null,
      lifted: false, hold: null, dwell: null, dwellOn: null, drop: { kind: 'slot' }, lift: null, frame: 0,
    };
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      c.hold = setTimeout(() => { c.hold = null; if (carry === c) lift(c); }, ctx.holdMs ?? HOLD_MS);
    }
    carry = c;
  }

  function onMove(e: PointerEvent): void {
    const c = carry;
    if (!c || e.pointerId !== c.pointerId) return;
    c.x = e.clientX; c.y = e.clientY;
    const travel = Math.hypot(c.x - c.startX, c.y - c.startY);
    if (!c.lifted) {
      if (travel <= SLOP) return;
      // A finger that moves before the hold is a scroll.
      if (c.pointerType === 'touch' || c.pointerType === 'pen') { abort(); return; }
      lift(c);
    }
    if (e.cancelable) e.preventDefault();
    c.lift?.move(c.x, c.y);
    hover(c);
  }

  function onUp(e: PointerEvent): void {
    const c = carry;
    if (!c || e.pointerId !== c.pointerId) return;
    carry = null;
    if (!c.lifted) { tidy(c); return; }
    const travel = Math.hypot(e.clientX - c.startX, e.clientY - c.startY);
    if (travel <= SLOP && c.drop.kind === 'slot') {
      // Held and let go in place. On touch that starts a selection, as a long
      // press always has. The click the release turns into stays swallowed: by
      // then the tile has grown a checkbox under the finger.
      tidy(c, c.source);
      if (c.what === 'swatch' && c.pointerType !== 'mouse') {
        const tile = c.source.querySelector<HTMLElement>('[data-be-tile]');
        if (tile && !ctx.selectedKeys().length) ctx.holdSelect(tile);
        else swallowClick = false;
      }
      return;
    }
    if (c.what === 'swatch') dropSwatch(c);
    else dropGroup(c);
  }

  function onCancel(e: PointerEvent): void {
    if (carry && e.pointerId === carry.pointerId) abort();
  }
  function onKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !carry?.lifted) return;
    e.preventDefault(); e.stopPropagation();
    abort();
  }
  function onClick(e: MouseEvent): void {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault(); e.stopPropagation();
  }
  const onDragStart = (e: DragEvent): void => { if (carry) e.preventDefault(); };
  // A held finger is lifting a card, so the system's own long-press menu stays away.
  const onContext = (e: MouseEvent): void => { if (carry && carry.pointerType !== 'mouse') e.preventDefault(); };

  palette.addEventListener('pointerdown', onDown);
  palette.addEventListener('click', onClick, true);
  palette.addEventListener('dragstart', onDragStart);
  palette.addEventListener('contextmenu', onContext);
  doc.addEventListener('pointermove', onMove, { passive: false });
  doc.addEventListener('pointerup', onUp);
  doc.addEventListener('pointercancel', onCancel);
  doc.addEventListener('keydown', onKey, true);
  return {
    destroy() {
      abort();
      palette.removeEventListener('pointerdown', onDown);
      palette.removeEventListener('click', onClick, true);
      palette.removeEventListener('dragstart', onDragStart);
      palette.removeEventListener('contextmenu', onContext);
      doc.removeEventListener('pointermove', onMove);
      doc.removeEventListener('pointerup', onUp);
      doc.removeEventListener('pointercancel', onCancel);
      doc.removeEventListener('keydown', onKey, true);
    },
  };
}
