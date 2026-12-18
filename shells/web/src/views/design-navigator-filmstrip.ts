// SPDX-License-Identifier: MPL-2.0
/**
 * Slide Thumbnail Filmstrip for Design's left navigator column (`.fc-nav`).
 *
 * When Design is in Slide or Scroll view mode (or when the document outcome is Slides),
 * this module upgrades `.fc-nav` into a full-width slide deck filmstrip with a compact
 * `[Slides | Layers]` tab switcher in `.fc-nav-head`, a `+ Slide` split button with
 * layout presets at the top, aspect-accurate live thumbnail cards, drag-and-drop slide
 * reordering via `renumberFrameOrder`, context actions, and deck keyboard shortcuts.
 *
 * Built strictly with DOM nodes (zero raw HTML sinks) and communicating exclusively
 * through `DesignCanvasPorts` so `views/design-navigator.ts` stays untouched.
 */
import { announce } from '../a11y.ts';
import { mountModal } from '../components/modal.ts';
import { t, tRaw } from '../i18n.ts';
import { icon, type IconName, type IconOpts } from '../lib/icons.ts';
import { designHierarchyIndex, designHierarchyPageBoxes } from '../../../../engine/src/design-hierarchy.ts';
import type {
  ArtboardPort,
  DesignPagePort,
  FrameThumb,
  ModelPort,
  NarrationActions,
  NavigatorActions,
  SelectionPort,
} from './design-ports.ts';
import { thumbnailWork } from './design-thumbnail-work.ts';
import { framesInPageOrder, num, renumberFrameOrder, type Box, type BoxFieldConfig, type FrameFields } from './free-canvas-math.ts';

export const FILMSTRIP_THUMB_W = 184;
export const FILMSTRIP_THUMB_H = 124;
const DRAG_SLOP_PX = 5;
const NOTES_FIELD = 'notes';

export type DesignFilmstripTab = 'slides' | 'layers';

export interface DesignSlideFilmstripOpts {
  navEl: HTMLElement;
  stageEl: HTMLElement;
  canvasEl?: HTMLElement;
  model: ModelPort;
  pages?: DesignPagePort;
  selection: SelectionPort;
  artboard: ArtboardPort;
  thumb: FrameThumb;
  actions: NavigatorActions;
  narration?: NarrationActions;
  narrationEnabled?: () => boolean;
  filmstripActive: () => boolean;
  onSelectSlide?: (frameId: string) => void;
  canEdit?: () => boolean;
}

export interface DesignSlideFilmstripHandle {
  el: HTMLElement;
  tab(): DesignFilmstripTab;
  setTab(tab: DesignFilmstripTab): void;
  sync(): void;
  destroy(): void;
}

interface MenuItemSpec {
  id: string;
  label: string;
  glyph: IconName;
  disabled?: boolean;
  danger?: boolean;
  run(): void;
}

interface FilmstripDom {
  tabsEl: HTMLElement;
  slidesTabBtn: HTMLButtonElement;
  layersTabBtn: HTMLButtonElement;
  toolsToggleBtn: HTMLButtonElement;
  root: HTMLElement;
  addMainBtn: HTMLButtonElement;
  addMenuBtn: HTMLButtonElement;
  listEl: HTMLElement;
  emptyEl: HTMLElement;
}

interface FilmstripState {
  opts: DesignSlideFilmstripOpts;
  doc: Document;
  dom: FilmstripDom;
  currentTab: DesignFilmstripTab;
  renamingId: string;
  listSig: string;
  openMenuEl: HTMLElement | null;
  openMenuAnchor: HTMLElement | null;
  suppressClick: boolean;
  destroyed: boolean;
  thumbCache: Map<string, { sig: string; node: HTMLElement }>;
  incompleteThumbs: Set<string>;
  thumbQueue: ReturnType<typeof thumbnailWork<{ id: string; box: Box; w: number; h: number; sig: string }>>;
}

function iconNode(doc: Document, name: IconName, opts?: IconOpts): Element | null {
  const markup = icon(name, opts);
  const parser = doc.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
  if (!markup || !parser) return null;
  const parsed = new parser().parseFromString(markup, 'image/svg+xml').documentElement;
  if (!parsed || parsed.localName === 'parsererror' || parsed.getElementsByTagName('parsererror').length) {
    return null;
  }
  return doc.importNode(parsed, true);
}

function frameFieldsOf(model: ModelPort): FrameFields {
  const cfg = model.cfg as BoxFieldConfig & { kindField?: string };
  const f = model.frame;
  return {
    idField: cfg.idField || 'id',
    kindField: cfg.kindField || 'kind',
    xField: cfg.xField || 'x',
    yField: cfg.yField || 'y',
    wField: cfg.wField || 'w',
    hField: cfg.hField || 'h',
    frameField: f?.frameField || 'frame',
    orderField: f?.orderField || 'order',
    frameKind: f?.frameKind || 'frame',
  };
}

export function insertSlideOrder(ids: string[], movingId: string, beforeIndex: number): string[] {
  const from = ids.indexOf(movingId);
  if (from < 0) return ids.slice();
  const rest = ids.slice(0, from).concat(ids.slice(from + 1));
  const at = Math.max(0, Math.min(rest.length, beforeIndex > from ? beforeIndex - 1 : beforeIndex));
  rest.splice(at, 0, movingId);
  return rest;
}

function thumbDimensions(frame: Box, ff: FrameFields): { w: number; h: number } {
  const fw = Math.max(1, num(frame[ff.wField], 1920));
  const fh = Math.max(1, num(frame[ff.hField], 1080));
  const ratio = Math.max(0.56, Math.min(3.2, fw / fh));
  let w = FILMSTRIP_THUMB_W;
  let h = Math.round(w / ratio);
  if (h > FILMSTRIP_THUMB_H) {
    h = FILMSTRIP_THUMB_H;
    w = Math.max(68, Math.round(h * ratio));
  }
  return { w, h };
}

function isEditable(st: FilmstripState): boolean {
  if (st.opts.canEdit?.() === false) return false;
  if (st.opts.pages?.canEdit?.() === false) return false;
  return true;
}

function visibleBoxes(st: FilmstripState): Box[] {
  if (!st.opts.pages) return st.opts.model.getBoxes();
  const boxes = st.opts.pages.getBoxes();
  const pages = st.opts.pages.get();
  return designHierarchyPageBoxes(designHierarchyIndex(boxes, pages), st.opts.pages.active()) as Box[];
}

function orderedFrames(st: FilmstripState): Box[] {
  if (!st.opts.model.frame) return [];
  return framesInPageOrder(visibleBoxes(st), frameFieldsOf(st.opts.model));
}

function activeSlideId(st: FilmstripState, frames = orderedFrames(st)): string {
  const ff = frameFieldsOf(st.opts.model);
  const cur = st.opts.artboard.active();
  if (cur && frames.some((b) => String(b[ff.idField] ?? '') === cur)) return cur;
  return frames[0] ? String(frames[0][ff.idField] ?? '') : '';
}

function boxContentHash(seed: number, box: Box): number {
  let h = seed >>> 0;
  const push = (str: string): void => {
    for (let i = 0; i < str.length; i++) h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0;
  };
  for (const key of Object.keys(box).sort()) {
    const val = (box as Record<string, unknown>)[key];
    if (val == null) continue;
    push(key);
    push(typeof val === 'object' ? JSON.stringify(val) : String(val));
  }
  return h;
}

function slideContentDigest(frame: Box, id: string, allBoxes: Box[], frameField: string): string {
  let h = boxContentHash(5381, frame);
  for (const box of allBoxes) {
    if (box && String(box[frameField] ?? '') === id) h = boxContentHash(h, box);
  }
  return h.toString(36);
}

function paintActiveCards(st: FilmstripState, reveal = false): void {
  const activeId = activeSlideId(st);
  const cards = Array.from(st.dom.listEl.querySelectorAll<HTMLElement>('.dsn-card'));
  for (const card of cards) {
    const on = card.dataset.slideId === activeId;
    card.classList.toggle('is-active', on);
    card.setAttribute('aria-selected', on ? 'true' : 'false');
    card.tabIndex = on ? 0 : -1;
    if (on && reveal) card.scrollIntoView?.({ block: 'nearest' });
  }
}

function selectSlide(st: FilmstripState, id: string, focusCard = false): void {
  if (!id) return;
  if (st.opts.onSelectSlide) st.opts.onSelectSlide(id);
  else {
    st.opts.selection.set([]);
    st.opts.artboard.focus(id);
  }
  paintActiveCards(st, true);
  if (focusCard) {
    const card = Array.from(st.dom.listEl.querySelectorAll<HTMLElement>('.dsn-card')).find(
      (el) => el.dataset.slideId === id,
    );
    card?.focus();
  }
}

function closeFilmstripMenu(st: FilmstripState, restoreFocus = false): void {
  if (!st.openMenuEl) return;
  const anchor = st.openMenuAnchor;
  st.openMenuEl.remove();
  st.openMenuEl = null;
  st.openMenuAnchor = null;
  if (anchor) {
    if (anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'false');
    if (restoreFocus) anchor.focus();
  }
}

function showFilmstripMenu(
  st: FilmstripState,
  anchor: HTMLElement,
  items: MenuItemSpec[],
  point?: { x: number; y: number },
): void {
  if (st.openMenuAnchor === anchor && !point) {
    closeFilmstripMenu(st, true);
    return;
  }
  closeFilmstripMenu(st);
  const menu = st.doc.createElement('div');
  menu.className = 'dsn-menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('data-export-hide', '');
  menu.setAttribute('data-canvas-keys', 'off');

  for (const spec of items) {
    const btn = st.doc.createElement('button');
    btn.type = 'button';
    btn.className = 'dsn-menu-item' + (spec.danger ? ' is-danger' : '');
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('data-menu-item', spec.id);
    if (spec.disabled) btn.setAttribute('aria-disabled', 'true');
    const ic = iconNode(st.doc, spec.glyph);
    if (ic) btn.appendChild(ic);
    const lbl = st.doc.createElement('span');
    lbl.textContent = spec.label;
    btn.appendChild(lbl);
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-disabled') === 'true') return;
      closeFilmstripMenu(st, true);
      spec.run();
    });
    menu.appendChild(btn);
  }

  menu.addEventListener('keydown', (e: KeyboardEvent) => {
    const buttons = Array.from(menu.querySelectorAll<HTMLButtonElement>('.dsn-menu-item'));
    const at = buttons.indexOf(st.doc.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFilmstripMenu(st, true); }
    else if (e.key === 'Tab') closeFilmstripMenu(st, true);
    else if (e.key === 'ArrowDown') { e.preventDefault(); buttons[(at + 1 + buttons.length) % buttons.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); buttons[(at - 1 + buttons.length) % buttons.length]?.focus(); }
  });

  st.doc.body.appendChild(menu);
  const ar = anchor.getBoundingClientRect();
  const vw = st.doc.defaultView?.innerWidth || 1280;
  const vh = st.doc.defaultView?.innerHeight || 800;
  const left = Math.max(8, Math.min(point ? point.x : ar.left, vw - (menu.offsetWidth || 196) - 8));
  const top = Math.max(8, Math.min(point ? point.y : ar.bottom + 4, vh - (menu.offsetHeight || 220) - 8));
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
  st.openMenuEl = menu;
  st.openMenuAnchor = anchor;
  if (anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'true');
  menu.querySelector<HTMLButtonElement>('.dsn-menu-item')?.focus();
}

function openMarkdownSlidesDialog(doc: Document, onSubmit: (markdown: string) => Promise<void>): void {
  const body = doc.createElement('div');
  body.className = 'dsn-md-dialog';
  const heading = doc.createElement('h3');
  heading.className = 'dsn-md-title';
  heading.textContent = t('Slides from Markdown');
  const hint = doc.createElement('p');
  hint.className = 'dsn-md-hint';
  hint.textContent = t('Separate slides with --- or # headings. Bullet points and speaker notes become structured slides.');
  const field = doc.createElement('textarea');
  field.className = 'dsn-md-input';
  field.rows = 8;
  field.placeholder = '# Quarterly review\nKey highlights\n\n---\n\n## Growth\n- Revenue up 24%\n- Retention at 97%';
  field.setAttribute('aria-label', tRaw('Markdown slide content'));

  const actions = doc.createElement('div');
  actions.className = 'dsn-md-actions';
  const cancelBtn = doc.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn btn--ghost btn--sm';
  cancelBtn.textContent = t('Cancel');
  const createBtn = doc.createElement('button');
  createBtn.type = 'button';
  createBtn.className = 'btn btn--primary btn--sm';
  createBtn.setAttribute('data-md-submit', '');
  createBtn.textContent = t('Create slides');
  actions.append(cancelBtn, createBtn);
  body.append(heading, hint, field, actions);

  const modal = mountModal<boolean>('', {
    className: 'modal dsn-md-modal',
    ariaLabel: tRaw('Slides from Markdown'),
    initialFocus: () => field,
  });
  modal.el.appendChild(body);
  cancelBtn.addEventListener('click', () => modal.close(false));
  createBtn.addEventListener('click', () => {
    const text = field.value.trim();
    if (!text) {
      field.focus();
      return;
    }
    createBtn.disabled = true;
    void onSubmit(text).finally(() => modal.close(true));
  });
}

function insertArchetypeOrBlank(st: FilmstripState, archetypeId: string): void {
  if (!isEditable(st)) return;
  const afterId = activeSlideId(st);
  if (!archetypeId || !st.opts.actions.addSlideFromArchetype) {
    st.opts.actions.addArtboardAfter(afterId);
    return;
  }
  void Promise.resolve(st.opts.actions.addSlideFromArchetype(archetypeId, afterId)).then((made) => {
    if (!made) st.opts.actions.addArtboardAfter(afterId);
    else selectSlide(st, made);
  });
}

function openAddLayoutMenu(st: FilmstripState): void {
  const canWrite = isEditable(st);
  const afterId = activeSlideId(st);
  const rows: MenuItemSpec[] = [
    { id: 'title', label: t('Title'), glyph: 'monitor', disabled: !canWrite, run: () => insertArchetypeOrBlank(st, 'title') },
    { id: 'section', label: t('Section'), glyph: 'document', disabled: !canWrite, run: () => insertArchetypeOrBlank(st, 'section') },
    { id: 'two-column', label: t('Two columns'), glyph: 'dock', disabled: !canWrite, run: () => insertArchetypeOrBlank(st, 'two-column') },
    { id: 'big-number', label: t('Big number'), glyph: 'sparkle', disabled: !canWrite, run: () => insertArchetypeOrBlank(st, 'big-number') },
    { id: 'blank', label: t('Blank'), glyph: 'fitArtboard', disabled: !canWrite, run: () => insertArchetypeOrBlank(st, '') },
  ];
  if (st.opts.actions.openSlideLayoutPicker) {
    rows.push({
      id: 'more-layouts',
      label: t('All slide layouts…'),
      glyph: 'grid',
      disabled: !canWrite,
      run: () => st.opts.actions.openSlideLayoutPicker?.(st.dom.addMenuBtn, afterId),
    });
  }
  if (st.opts.actions.slidesFromMarkdown) {
    rows.push({
      id: 'markdown',
      label: t('Slides from Markdown…'),
      glyph: 'font',
      disabled: !canWrite,
      run: () => openMarkdownSlidesDialog(st.doc, async (md) => {
        await st.opts.actions.slidesFromMarkdown?.(md);
      }),
    });
  }
  showFilmstripMenu(st, st.dom.addMenuBtn, rows);
}

function openSlideContextMenu(
  st: FilmstripState,
  id: string,
  anchor: HTMLElement,
  point?: { x: number; y: number },
): void {
  const canWrite = isEditable(st);
  const rows: MenuItemSpec[] = [
    { id: 'add-after', label: t('Add slide after'), glyph: 'plus', disabled: !canWrite, run: () => st.opts.actions.addArtboardAfter(id) },
    { id: 'duplicate', label: t('Duplicate slide'), glyph: 'duplicate', disabled: !canWrite, run: () => st.opts.actions.duplicateFrame(id) },
  ];
  if (st.opts.actions.present) {
    rows.push({ id: 'present', label: t('Present from here'), glyph: 'play', run: () => st.opts.actions.present?.(id) });
  }
  rows.push({ id: 'delete', label: t('Delete slide'), glyph: 'trash', disabled: !canWrite, danger: true, run: () => st.opts.actions.deleteFrame(id) });
  showFilmstripMenu(st, anchor, rows, point);
}

function commitSlideOrder(st: FilmstripState, nextIds: string[], movedId: string): void {
  if (!isEditable(st) || !st.opts.model.frame) return;
  const ff = frameFieldsOf(st.opts.model);
  const currentIds = orderedFrames(st).map((b) => String(b[ff.idField] ?? ''));
  if (nextIds.join('|') === currentIds.join('|')) return;
  const all = st.opts.pages ? st.opts.pages.getBoxes() : st.opts.model.getBoxes();
  const nextBoxes = renumberFrameOrder(all, nextIds, ff);
  if (st.opts.pages) st.opts.pages.commit(st.opts.pages.get(), nextBoxes, t('Reorder slides'));
  else st.opts.model.commit(nextBoxes, undefined, t('Reorder slides'));
  const idx = nextIds.indexOf(movedId);
  if (idx >= 0) announce(tRaw('Slide moved to {n} of {total}', { n: idx + 1, total: nextIds.length }));
}

function startInlineRename(st: FilmstripState, id: string, titleEl: HTMLElement, current: string): void {
  if (!isEditable(st) || st.renamingId) return;
  st.renamingId = id;
  const labelField = st.opts.model.frame?.labelField || 'name';
  const input = st.doc.createElement('input');
  input.type = 'text';
  input.className = 'dsn-rename-input';
  input.value = current;
  input.setAttribute('aria-label', tRaw('Slide title'));
  titleEl.replaceWith(input);
  input.focus();
  input.select();
  let finished = false;
  const finish = (save: boolean): void => {
    if (finished) return;
    finished = true;
    st.renamingId = '';
    if (save) st.opts.model.setField([id], labelField, input.value.trim());
    st.listSig = '\u0000';
    syncFilmstrip(st);
  };
  input.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
}

function wireCardDrag(st: FilmstripState, card: HTMLElement, id: string): void {
  card.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || e.pointerType === 'touch' || !isEditable(st)) return;
    if ((e.target as HTMLElement | null)?.closest('button, input')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let dropBefore = 0;
    const cards = (): HTMLElement[] => Array.from(st.dom.listEl.querySelectorAll<HTMLElement>('.dsn-card'));
    const clearDropMarks = (): void => {
      for (const c of cards()) c.classList.remove('is-drop-before', 'is-drop-after');
    };
    const onMove = (ev: PointerEvent): void => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) >= DRAG_SLOP_PX) {
        dragging = true;
        card.classList.add('is-dragging');
        st.dom.listEl.classList.add('is-reordering');
      }
      if (!dragging) return;
      const list = cards();
      dropBefore = list.length;
      for (let k = 0; k < list.length; k++) {
        const r = list[k]!.getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) {
          dropBefore = k;
          break;
        }
      }
      clearDropMarks();
      if (dropBefore < list.length) list[dropBefore]?.classList.add('is-drop-before');
      else list[list.length - 1]?.classList.add('is-drop-after');
    };
    const onUp = (): void => {
      st.doc.defaultView?.removeEventListener('pointermove', onMove);
      st.doc.defaultView?.removeEventListener('pointerup', onUp);
      if (!dragging) return;
      st.suppressClick = true;
      setTimeout(() => { st.suppressClick = false; }, 0);
      card.classList.remove('is-dragging');
      st.dom.listEl.classList.remove('is-reordering');
      clearDropMarks();
      const ids = cards().map((c) => c.dataset.slideId || '').filter(Boolean);
      commitSlideOrder(st, insertSlideOrder(ids, id, dropBefore), id);
    };
    st.doc.defaultView?.addEventListener('pointermove', onMove);
    st.doc.defaultView?.addEventListener('pointerup', onUp);
  });
}

function appendSlideBadges(st: FilmstripState, stageBox: HTMLElement, frame: Box, id: string): void {
  const badges = st.doc.createElement('span');
  badges.className = 'dsn-badges';
  const addBadge = (kind: string, glyph: IconName, tip: string, extraCls = ''): void => {
    const b = st.doc.createElement('span');
    b.className = 'dsn-badge' + (extraCls ? ` ${extraCls}` : '');
    b.setAttribute('data-slide-badge', kind);
    b.title = tip;
    const ic = iconNode(st.doc, glyph);
    if (ic) b.appendChild(ic);
    badges.appendChild(b);
  };
  if (String(frame[NOTES_FIELD] ?? '').trim().length > 0) {
    addBadge('notes', 'document', t('Has speaker notes'));
  }
  const transField = st.opts.model.frame?.transitionField || 'slideTransition';
  const trans = String(frame[transField] ?? '').trim();
  if (trans && trans !== 'none') {
    addBadge('transition', 'sparkle', t('Has slide transition'));
  }
  const narration = st.opts.narrationEnabled?.() === false ? undefined : st.opts.narration;
  const narStatus = narration?.status(id) ?? 'none';
  if (narStatus === 'current' || narStatus === 'stale') {
    addBadge(
      'narration',
      'speech',
      narStatus === 'stale' ? t('Voice narration needs update') : t('Has voice narration'),
      narStatus === 'stale' ? 'is-stale' : '',
    );
  }
  if (badges.childElementCount > 0) stageBox.appendChild(badges);
}

function buildSlideCard(
  st: FilmstripState,
  frame: Box,
  index: number,
  activeId: string,
  allBoxes: Box[],
  pendingThumbs: Array<() => void>,
): HTMLElement {
  const ff = frameFieldsOf(st.opts.model);
  const id = String(frame[ff.idField] ?? '');
  const labelField = st.opts.model.frame?.labelField || 'name';
  const rawName = String(frame[labelField] ?? '').trim();
  const displayName = rawName || tRaw('Slide {n}', { n: index + 1 });
  const isActive = id === activeId;

  const card = st.doc.createElement('div');
  card.className = 'dsn-card' + (isActive ? ' is-active' : '');
  card.setAttribute('role', 'option');
  card.setAttribute('aria-selected', isActive ? 'true' : 'false');
  card.setAttribute('aria-label', `${index + 1}. ${displayName}`);
  card.dataset.slideId = id;
  card.dataset.slideIndex = String(index);
  card.tabIndex = isActive ? 0 : -1;

  const stageBox = st.doc.createElement('div');
  stageBox.className = 'dsn-thumb-stage';
  const dims = thumbDimensions(frame, ff);
  const thumbSlot = st.doc.createElement('div');
  thumbSlot.className = 'dsn-thumb-slot';
  thumbSlot.style.width = `${dims.w}px`;
  thumbSlot.style.height = `${dims.h}px`;

  const digest = slideContentDigest(frame, id, allBoxes, ff.frameField);
  const sig = `${id}:${dims.w}x${dims.h}:${digest}`;
  const cached = st.thumbCache.get(id);
  if (cached?.sig === sig) thumbSlot.replaceChildren(cached.node.cloneNode(true));
  else pendingThumbs.push(() => st.thumbQueue.set(id, { id, box: frame, w: dims.w, h: dims.h, sig }, thumbSlot));

  const badgeNum = st.doc.createElement('span');
  badgeNum.className = 'dsn-index';
  badgeNum.textContent = String(index + 1);
  stageBox.append(thumbSlot, badgeNum);
  appendSlideBadges(st, stageBox, frame, id);

  const foot = st.doc.createElement('div');
  foot.className = 'dsn-foot';
  const titleEl = st.doc.createElement('span');
  titleEl.className = 'dsn-title';
  titleEl.textContent = displayName;
  titleEl.title = displayName;
  titleEl.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    startInlineRename(st, id, titleEl, rawName);
  });

  const moreBtn = st.doc.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'dsn-more';
  moreBtn.tabIndex = -1;
  moreBtn.setAttribute('data-filmstrip-more', id);
  moreBtn.setAttribute('aria-label', tRaw('Actions for {name}', { name: displayName }));
  const moreIc = iconNode(st.doc, 'menuDots', { filled: true });
  if (moreIc) moreBtn.appendChild(moreIc);
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openSlideContextMenu(st, id, moreBtn);
  });

  foot.append(titleEl, moreBtn);
  card.append(stageBox, foot);
  card.addEventListener('click', () => { if (!st.suppressClick) selectSlide(st, id); });
  card.addEventListener('contextmenu', (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openSlideContextMenu(st, id, card, { x: e.clientX, y: e.clientY });
  });
  wireCardDrag(st, card, id);
  return card;
}

function syncFilmstrip(st: FilmstripState): void {
  if (st.destroyed || st.renamingId) return;
  const enabled = st.opts.filmstripActive() && !!st.opts.model.frame;
  const pageCount = st.opts.pages ? st.opts.pages.get().length : 0;
  st.opts.navEl.classList.toggle('is-filmstrip-enabled', enabled);
  st.opts.navEl.classList.toggle('is-filmstrip-slides', enabled && st.currentTab === 'slides');
  st.opts.navEl.classList.toggle('is-filmstrip-layers', enabled && st.currentTab === 'layers');
  st.opts.navEl.classList.toggle('is-filmstrip-single-page', pageCount <= 1);
  if (enabled && st.currentTab === 'layers') {
    const layersModeBtn = st.opts.navEl.querySelector<HTMLButtonElement>('.fc-nav-modes button:first-child');
    if (layersModeBtn?.getAttribute('aria-pressed') === 'false') layersModeBtn.click();
  }
  st.dom.tabsEl.hidden = !enabled;
  st.dom.slidesTabBtn.setAttribute('aria-selected', st.currentTab === 'slides' ? 'true' : 'false');
  st.dom.slidesTabBtn.classList.toggle('is-active', st.currentTab === 'slides');
  st.dom.layersTabBtn.setAttribute('aria-selected', st.currentTab === 'layers' ? 'true' : 'false');
  st.dom.layersTabBtn.classList.toggle('is-active', st.currentTab === 'layers');
  st.dom.root.hidden = !enabled || st.currentTab !== 'slides';
  if (st.dom.root.hidden) return;

  const canWrite = isEditable(st);
  st.dom.addMainBtn.disabled = !canWrite;
  st.dom.addMenuBtn.disabled = !canWrite;

  const boxes = visibleBoxes(st);
  const frames = orderedFrames(st);
  const activeId = activeSlideId(st, frames);
  const ff = frameFieldsOf(st.opts.model);
  const labelField = st.opts.model.frame?.labelField || 'name';
  const transField = st.opts.model.frame?.transitionField || 'slideTransition';
  const narration = st.opts.narrationEnabled?.() === false ? undefined : st.opts.narration;

  const sig = frames.map((f) => {
    const id = String(f[ff.idField] ?? '');
    const digest = slideContentDigest(f, id, boxes, ff.frameField);
    return [
      id, String(f[labelField] ?? ''), String(f[ff.wField] ?? ''), String(f[ff.hField] ?? ''),
      String(f.fill ?? ''), String(f[NOTES_FIELD] ?? '').trim() ? '1' : '0',
      String(f[transField] ?? ''), narration?.status(id) ?? 'none', digest,
    ].join(':');
  }).join('|') + `#${boxes.length}#${canWrite ? 1 : 0}`;

  st.dom.emptyEl.hidden = frames.length > 0;
  st.dom.listEl.hidden = frames.length === 0;
  if (sig === st.listSig) {
    paintActiveCards(st, true);
    return;
  }
  st.listSig = sig;
  const frag = st.doc.createDocumentFragment();
  const pendingThumbs: Array<() => void> = [];
  frames.forEach((frame, idx) => {
    frag.appendChild(buildSlideCard(st, frame, idx, activeId, boxes, pendingThumbs));
  });
  st.dom.listEl.replaceChildren(frag);
  for (const enqueue of pendingThumbs) enqueue();
}

function handleFilmstripKeyDown(st: FilmstripState, e: KeyboardEvent): void {
  if (st.renamingId || (e.target as HTMLElement | null)?.tagName === 'INPUT') return;
  const frames = orderedFrames(st);
  if (!frames.length) return;
  const ff = frameFieldsOf(st.opts.model);
  const ids = frames.map((b) => String(b[ff.idField] ?? ''));
  const focusedCard = (e.target as HTMLElement | null)?.closest<HTMLElement>('.dsn-card');
  const curId = focusedCard?.dataset.slideId || activeSlideId(st, frames);
  const at = Math.max(0, ids.indexOf(curId));

  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    e.stopPropagation();
    if (isEditable(st) && curId) st.opts.actions.duplicateFrame(curId);
    return;
  }
  if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    e.preventDefault();
    e.stopPropagation();
    const to = Math.max(0, Math.min(ids.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)));
    if (to !== at) {
      const next = ids.slice();
      next.splice(at, 1);
      next.splice(to, 0, curId);
      commitSlideOrder(st, next, curId);
      selectSlide(st, curId, true);
    }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    e.stopPropagation();
    const nextIdx = e.key === 'Home' ? 0
      : e.key === 'End' ? ids.length - 1
        : Math.max(0, Math.min(ids.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)));
    if (ids[nextIdx]) selectSlide(st, ids[nextIdx]!, true);
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    if (isEditable(st)) st.opts.actions.addArtboardAfter(curId);
    return;
  }
  if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault();
    e.stopPropagation();
    if (isEditable(st) && curId) st.opts.actions.deleteFrame(curId);
    return;
  }
  if (e.key === 'F2') {
    e.preventDefault();
    e.stopPropagation();
    const card = Array.from(st.dom.listEl.querySelectorAll<HTMLElement>('.dsn-card')).find((c) => c.dataset.slideId === curId);
    const titleEl = card?.querySelector<HTMLElement>('.dsn-title');
    const labelField = st.opts.model.frame?.labelField || 'name';
    if (titleEl && frames[at]) startInlineRename(st, curId, titleEl, String(frames[at]![labelField] ?? '').trim());
  }
}

function buildFilmstripDom(doc: Document, navEl: HTMLElement, onTab: (tab: DesignFilmstripTab) => void): FilmstripDom {
  const headHost = navEl.querySelector<HTMLElement>('.fc-nav-head') ?? navEl;
  const bodyHost = navEl.querySelector<HTMLElement>('.fc-nav-body') ?? navEl;

  const tabsEl = doc.createElement('div');
  tabsEl.className = 'dsn-tabs';
  tabsEl.setAttribute('role', 'tablist');
  tabsEl.setAttribute('aria-label', tRaw('Navigator mode'));

  const mkTab = (tab: DesignFilmstripTab, label: string): HTMLButtonElement => {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'dsn-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('data-filmstrip-tab', tab);
    btn.textContent = label;
    btn.addEventListener('click', () => onTab(tab));
    return btn;
  };
  const slidesTabBtn = mkTab('slides', t('Slides'));
  const layersTabBtn = mkTab('layers', t('Layers'));
  tabsEl.append(slidesTabBtn, layersTabBtn);
  headHost.insertBefore(tabsEl, headHost.firstChild);

  const toolsToggleBtn = doc.createElement('button');
  toolsToggleBtn.type = 'button';
  toolsToggleBtn.className = 'fc-nav-tools-toggle';
  toolsToggleBtn.setAttribute('data-nav-tools-toggle', '');
  const paintToolsBtn = (shown: boolean): void => {
    toolsToggleBtn.setAttribute('aria-pressed', shown ? 'true' : 'false');
    const lbl = shown ? tRaw('Hide tools') : tRaw('Show tools');
    toolsToggleBtn.setAttribute('aria-label', lbl);
    toolsToggleBtn.title = lbl;
  };
  const toolsIc = iconNode(doc, 'shapes');
  if (toolsIc) toolsToggleBtn.appendChild(toolsIc);
  paintToolsBtn(!navEl.classList.contains('is-tools-collapsed'));
  toolsToggleBtn.addEventListener('click', () => {
    const collapsed = navEl.classList.toggle('is-tools-collapsed');
    paintToolsBtn(!collapsed);
  });
  const navCollapseBtn = headHost.querySelector<HTMLElement>('.fc-nav-toggle');
  if (navCollapseBtn) headHost.insertBefore(toolsToggleBtn, navCollapseBtn);
  else headHost.appendChild(toolsToggleBtn);

  const root = doc.createElement('div');
  root.className = 'dsn-filmstrip';
  root.setAttribute('data-canvas-keys', 'off');

  const addBar = doc.createElement('div');
  addBar.className = 'dsn-add-bar';
  const addSplit = doc.createElement('div');
  addSplit.className = 'dsn-add-split';

  const addMainBtn = doc.createElement('button');
  addMainBtn.type = 'button';
  addMainBtn.className = 'dsn-add-main';
  addMainBtn.setAttribute('data-filmstrip-add', '');
  addMainBtn.setAttribute('aria-label', tRaw('Add slide'));
  const plusIc = iconNode(doc, 'plus');
  if (plusIc) addMainBtn.appendChild(plusIc);
  const addText = doc.createElement('span');
  addText.textContent = t('Slide');
  addMainBtn.appendChild(addText);

  const addMenuBtn = doc.createElement('button');
  addMenuBtn.type = 'button';
  addMenuBtn.className = 'dsn-add-caret';
  addMenuBtn.setAttribute('data-filmstrip-add-menu', '');
  addMenuBtn.setAttribute('aria-label', tRaw('Choose slide layout'));
  addMenuBtn.setAttribute('aria-haspopup', 'menu');
  addMenuBtn.setAttribute('aria-expanded', 'false');
  const caretIc = iconNode(doc, 'chevronDown');
  if (caretIc) addMenuBtn.appendChild(caretIc);

  addSplit.append(addMainBtn, addMenuBtn);
  addBar.appendChild(addSplit);

  const listEl = doc.createElement('div');
  listEl.className = 'dsn-list';
  listEl.setAttribute('role', 'listbox');
  listEl.setAttribute('aria-label', tRaw('Slides'));

  const emptyEl = doc.createElement('p');
  emptyEl.className = 'dsn-empty';
  emptyEl.textContent = t('No slides yet.');
  emptyEl.hidden = true;

  root.append(addBar, listEl, emptyEl);
  bodyHost.insertBefore(root, bodyHost.firstChild);
  return { tabsEl, slidesTabBtn, layersTabBtn, toolsToggleBtn, root, addMainBtn, addMenuBtn, listEl, emptyEl };
}

export function mountDesignSlideFilmstrip(opts: DesignSlideFilmstripOpts): DesignSlideFilmstripHandle {
  const doc = opts.navEl.ownerDocument;
  let st: FilmstripState;
  const dom = buildFilmstripDom(doc, opts.navEl, (tab) => {
    st.currentTab = tab;
    syncFilmstrip(st);
  });
  const thumbCache = new Map<string, { sig: string; node: HTMLElement }>();
  const incompleteThumbs = new Set<string>();
  const hasLiveFramePage = (frameId: string): boolean => {
    if (!opts.canvasEl) return true;
    const pages = opts.canvasEl.querySelectorAll<HTMLElement>('.lolly-frame-page');
    if (!pages.length) return false;
    return Array.from(pages).some((p) => p.dataset.frameId === frameId);
  };
  const thumbQueue = thumbnailWork<{ id: string; box: Box; w: number; h: number; sig: string }>(
    dom.listEl,
    (job) => {
      const node = opts.thumb(job.box, job.w, job.h);
      if (node) {
        node.style.removeProperty('visibility');
        const firstChild = node.firstElementChild as HTMLElement | null;
        if (firstChild?.style.visibility === 'hidden') firstChild.style.removeProperty('visibility');
      }
      return node;
    },
    (id, job, node) => {
      if (!hasLiveFramePage(job.id)) {
        incompleteThumbs.add(id);
        return;
      }
      incompleteThumbs.delete(id);
      thumbCache.delete(id);
      thumbCache.set(id, { sig: job.sig, node });
      if (thumbCache.size > 72) {
        const first = thumbCache.keys().next().value;
        if (first !== undefined) thumbCache.delete(first);
      }
    },
  );

  st = {
    opts,
    doc,
    dom,
    currentTab: 'slides',
    renamingId: '',
    listSig: '\u0000',
    openMenuEl: null,
    openMenuAnchor: null,
    suppressClick: false,
    destroyed: false,
    thumbCache,
    incompleteThumbs,
    thumbQueue,
  };

  dom.addMainBtn.addEventListener('click', () => {
    if (isEditable(st)) opts.actions.addArtboardAfter(activeSlideId(st));
  });
  dom.addMenuBtn.addEventListener('click', () => openAddLayoutMenu(st));
  dom.listEl.addEventListener('keydown', (e) => handleFilmstripKeyDown(st, e));
  dom.root.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.key === 'Escape') return;
    e.stopPropagation();
  });

  const onDocPointer = (e: Event): void => {
    if (!st.openMenuEl) return;
    const tNode = e.target as Node | null;
    if (tNode && (st.openMenuEl.contains(tNode) || st.openMenuAnchor?.contains(tNode))) return;
    closeFilmstripMenu(st);
  };
  doc.addEventListener('pointerdown', onDocPointer, true);

  const sync = (): void => syncFilmstrip(st);
  const onCanvasPainted = (): void => {
    if (st.destroyed) return;
    if (st.incompleteThumbs.size > 0 || st.thumbCache.size === 0) {
      st.incompleteThumbs.clear();
      st.listSig = '\u0000';
      syncFilmstrip(st);
    }
  };
  opts.canvasEl?.addEventListener('lolly-canvas-painted', onCanvasPainted);
  const offModel = opts.model.subscribe(sync);
  const offArtboard = opts.artboard.onChange(() => paintActiveCards(st, true));
  const offPages = opts.pages?.onChange(sync) ?? null;

  sync();

  return {
    el: dom.root,
    tab: () => st.currentTab,
    setTab(next: DesignFilmstripTab): void {
      if (st.currentTab === next) return;
      st.currentTab = next;
      sync();
    },
    sync,
    destroy(): void {
      if (st.destroyed) return;
      st.destroyed = true;
      closeFilmstripMenu(st);
      doc.removeEventListener('pointerdown', onDocPointer, true);
      opts.canvasEl?.removeEventListener('lolly-canvas-painted', onCanvasPainted);
      offModel();
      offArtboard();
      offPages?.();
      thumbQueue.dispose();
      opts.navEl.classList.remove(
        'is-filmstrip-enabled',
        'is-filmstrip-slides',
        'is-filmstrip-layers',
        'is-filmstrip-single-page',
        'is-tools-collapsed',
      );
      dom.toolsToggleBtn.remove();
      dom.tabsEl.remove();
      dom.root.remove();
    },
  };
}
