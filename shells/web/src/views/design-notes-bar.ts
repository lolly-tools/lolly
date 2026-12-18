// SPDX-License-Identifier: MPL-2.0
/**
 * Docked, collapsible and vertically resizable Speaker Notes pane at the bottom of
 * `.tool-stage` in Slide and Scroll view modes.
 *
 * The bar owns no copy of the notes: every keystroke writes straight to the active
 * frame's `notes` field through `ModelPort.setField`, keeping PowerPoint import/export,
 * Presenter speaker view, PDF Notes Handout and the Inspector's Present section in sync.
 * Its measured height feeds `--stage-reserve-bottom` on `.tool-stage` (equality-guarded)
 * and dispatches `canvas-resize` on `#tool-canvas` so `StageNav` fits the active slide
 * cleanly in the space above the notes pane.
 */
import { phoneDesignPanel } from '../lib/design-panel-layout.ts';
import { icon, type IconName, type IconOpts } from '../lib/icons.ts';
import { t, tRaw } from '../i18n.ts';
import type { ArtboardPort, ModelPort, NarrationActions } from './design-ports.ts';
import type { DesignViewMode } from './design-workspace.ts';
import { framesInPageOrder, type Box, type BoxFieldConfig, type FrameFields } from './free-canvas-math.ts';

export const NOTES_BAR_COLLAPSED_KEY = 'lolly-design-notes-collapsed';
export const NOTES_BAR_HEIGHT_KEY = 'lolly-design-notes-h';
export const NOTES_BAR_COLLAPSED_H = 32;
export const NOTES_BAR_DEFAULT_H = 136;
export const NOTES_BAR_MIN_H = 112;
export const NOTES_BAR_MAX_H = 280;
const NOTES_KEY_STEP = 16;
const FRAME_NOTES_FIELD = 'notes';

export interface DesignNotesBarOpts {
  stageEl: HTMLElement;
  canvasEl: HTMLElement;
  model: ModelPort;
  artboard: ArtboardPort;
  narration?: NarrationActions;
  narrationEnabled?: () => boolean;
  isTimelineOpen: () => boolean;
  viewMode: () => DesignViewMode;
  canEdit?: () => boolean;
}

export interface DesignNotesBarHandle {
  el: HTMLElement;
  isOpen(): boolean;
  setOpen(open: boolean): void;
  isVisible(): boolean;
  height(): number;
  setHeight(px: number): void;
  sync(): void;
  focusInput(): void;
  destroy(): void;
}

interface NotesDom {
  root: HTMLElement;
  grip: HTMLElement;
  toggleBtn: HTMLButtonElement;
  chevronSlot: HTMLElement;
  slideMeta: HTMLElement;
  narrateBtn: HTMLButtonElement;
  narrateLabel: HTMLElement;
  body: HTMLElement;
  textarea: HTMLTextAreaElement;
}

interface NotesState {
  opts: DesignNotesBarOpts;
  doc: Document;
  dom: NotesDom;
  open: boolean;
  expandedH: number;
  lastReserve: string;
  writingSelf: boolean;
  destroyed: boolean;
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

function clampHeight(px: number): number {
  return Math.max(NOTES_BAR_MIN_H, Math.min(NOTES_BAR_MAX_H, Math.round(px)));
}

function readSavedCollapsed(): boolean {
  try {
    return localStorage.getItem(NOTES_BAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSavedCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(NOTES_BAR_COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    /* storage can be unavailable in private browsing or test hosts */
  }
}

function readSavedHeight(): number {
  try {
    const raw = Number(localStorage.getItem(NOTES_BAR_HEIGHT_KEY));
    if (Number.isFinite(raw) && raw >= NOTES_BAR_MIN_H) return clampHeight(raw);
  } catch {
    /* use default height */
  }
  return NOTES_BAR_DEFAULT_H;
}

function writeSavedHeight(px: number): void {
  try {
    localStorage.setItem(NOTES_BAR_HEIGHT_KEY, String(clampHeight(px)));
  } catch {
    /* best effort */
  }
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

function orderedFrames(model: ModelPort): Box[] {
  if (!model.frame) return [];
  return framesInPageOrder(model.getBoxes(), frameFieldsOf(model));
}

function activeSlide(st: NotesState, frames: Box[]): { frame: Box | undefined; id: string; index: number } {
  const idField = st.opts.model.cfg.idField || 'id';
  const wanted = st.opts.artboard.active();
  let idx = wanted ? frames.findIndex((b) => String(b[idField] ?? '') === wanted) : -1;
  if (idx < 0 && frames.length > 0) idx = 0;
  const frame = idx >= 0 ? frames[idx] : undefined;
  return { frame, id: frame ? String(frame[idField] ?? '') : '', index: idx };
}

function slideDisplayTitle(frame: Box | undefined, index: number, labelField: string): string {
  const raw = String(frame?.[labelField] ?? '').trim();
  const base = tRaw('Slide {n}', { n: index + 1 });
  return raw && raw !== base ? `${base} · ${raw}` : base;
}

function buildNotesDom(doc: Document): NotesDom {
  const root = doc.createElement('section');
  root.className = 'design-notes-bar';
  root.setAttribute('aria-label', tRaw('Speaker notes'));
  root.setAttribute('data-export-hide', '');
  root.setAttribute('data-live-hide', '');
  root.setAttribute('data-canvas-keys', 'off');

  const grip = doc.createElement('div');
  grip.className = 'design-notes-grip resize-grip';
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-orientation', 'horizontal');
  grip.setAttribute('aria-label', tRaw('Resize speaker notes'));
  grip.setAttribute('aria-valuemin', String(NOTES_BAR_MIN_H));
  grip.setAttribute('aria-valuemax', String(NOTES_BAR_MAX_H));
  grip.tabIndex = 0;

  const head = doc.createElement('div');
  head.className = 'design-notes-head';

  const toggleBtn = doc.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'design-notes-toggle';
  toggleBtn.setAttribute('data-notes-toggle', '');

  const chevronSlot = doc.createElement('span');
  chevronSlot.className = 'design-notes-chevron';
  chevronSlot.setAttribute('aria-hidden', 'true');

  const heading = doc.createElement('span');
  heading.className = 'design-notes-title';
  heading.textContent = t('Speaker notes');

  const slideMeta = doc.createElement('span');
  slideMeta.className = 'design-notes-slide';
  slideMeta.setAttribute('data-notes-slide', '');

  toggleBtn.append(chevronSlot, heading, slideMeta);
  head.appendChild(toggleBtn);

  const narrateBtn = doc.createElement('button');
  narrateBtn.type = 'button';
  narrateBtn.className = 'design-notes-narrate';
  narrateBtn.setAttribute('data-notes-narrate', '');
  const speechIc = iconNode(doc, 'speech');
  if (speechIc) narrateBtn.appendChild(speechIc);
  const narrateLabel = doc.createElement('span');
  narrateLabel.className = 'design-notes-narrate-label';
  narrateLabel.textContent = t('Narrate');
  narrateBtn.appendChild(narrateLabel);
  head.appendChild(narrateBtn);

  const body = doc.createElement('div');
  body.className = 'design-notes-body';
  const textarea = doc.createElement('textarea');
  textarea.className = 'design-notes-input';
  textarea.setAttribute('data-notes-input', '');
  textarea.setAttribute('aria-label', tRaw('Speaker notes'));
  textarea.placeholder = tRaw('Add speaker notes for this slide…');
  body.appendChild(textarea);

  root.append(grip, head, body);
  return { root, grip, toggleBtn, chevronSlot, slideMeta, narrateBtn, narrateLabel, body, textarea };
}

function applyNotesReserve(st: NotesState, px: number): void {
  const next = px > 0 ? `${Math.round(px)}px` : '';
  if (next === st.lastReserve) return;
  const current = st.opts.stageEl.style.getPropertyValue('--stage-reserve-bottom');
  if (!next && (st.opts.isTimelineOpen() || (current && current !== st.lastReserve))) {
    st.lastReserve = '';
    return;
  }
  st.lastReserve = next;
  if (next) st.opts.stageEl.style.setProperty('--stage-reserve-bottom', next);
  else st.opts.stageEl.style.removeProperty('--stage-reserve-bottom');
  st.opts.canvasEl.dispatchEvent(new Event('canvas-resize'));
}

function syncNotesNarrate(st: NotesState, activeId: string, notesText: string): void {
  const narration = st.opts.narrationEnabled?.() === false ? undefined : st.opts.narration;
  if (!narration || !activeId) {
    st.dom.narrateBtn.hidden = true;
    return;
  }
  st.dom.narrateBtn.hidden = false;
  const status = narration.status(activeId);
  const hasText = notesText.trim().length > 0;
  const editable = st.opts.canEdit?.() !== false;
  if (!hasText || !editable) st.dom.narrateBtn.setAttribute('aria-disabled', 'true');
  else st.dom.narrateBtn.removeAttribute('aria-disabled');
  st.dom.narrateBtn.dataset.narrationStatus = status;
  const text = status === 'stale' ? t('Re-narrate') : status === 'current' ? t('Narrated') : t('Narrate');
  st.dom.narrateLabel.textContent = text;
  st.dom.narrateBtn.title = !hasText ? t('Add speaker notes to narrate this slide.') : text;
}

function syncNotesBar(st: NotesState): void {
  if (st.destroyed) return;
  const frames = orderedFrames(st.opts.model);
  const mode = st.opts.viewMode();
  const visible = (mode === 'slide' || mode === 'scroll')
    && !st.opts.isTimelineOpen()
    && frames.length > 0
    && st.opts.stageEl.dataset.designLayout !== 'compact'
    && !phoneDesignPanel();
  st.dom.root.hidden = !visible;
  if (!visible) {
    applyNotesReserve(st, 0);
    return;
  }
  const { frame, id, index } = activeSlide(st, frames);
  const labelField = st.opts.model.frame?.labelField || 'name';
  st.dom.slideMeta.textContent = frame ? slideDisplayTitle(frame, index, labelField) : '';
  st.dom.root.classList.toggle('is-collapsed', !st.open);
  st.dom.body.hidden = !st.open;
  st.dom.grip.hidden = !st.open;
  st.dom.toggleBtn.setAttribute('aria-expanded', st.open ? 'true' : 'false');
  st.dom.toggleBtn.setAttribute(
    'aria-label',
    st.open ? tRaw('Collapse speaker notes') : tRaw('Expand speaker notes'),
  );
  const ic = iconNode(st.doc, st.open ? 'chevronDown' : 'chevronRight');
  if (ic) st.dom.chevronSlot.replaceChildren(ic);
  else st.dom.chevronSlot.textContent = st.open ? '▾' : '▴';

  const notesVal = String(frame?.[FRAME_NOTES_FIELD] ?? '');
  st.dom.textarea.readOnly = st.opts.canEdit?.() === false;
  st.dom.textarea.dataset.frameId = id;
  if (!st.writingSelf && st.dom.textarea.value !== notesVal) st.dom.textarea.value = notesVal;
  syncNotesNarrate(st, id, notesVal);

  const h = st.open ? st.expandedH : NOTES_BAR_COLLAPSED_H;
  st.dom.root.style.height = `${h}px`;
  st.dom.grip.setAttribute('aria-valuenow', String(st.expandedH));
  applyNotesReserve(st, h);
}

function wireNotesGrip(st: NotesState): () => void {
  let drag: { startY: number; startH: number } | null = null;
  const win = st.doc.defaultView;
  const onMove = (e: PointerEvent): void => {
    if (!drag) return;
    const wanted = drag.startH + (drag.startY - e.clientY);
    if (wanted < NOTES_BAR_MIN_H - 28) {
      if (st.open) {
        st.open = false;
        writeSavedCollapsed(true);
        syncNotesBar(st);
      }
      return;
    }
    if (!st.open) {
      st.open = true;
      writeSavedCollapsed(false);
    }
    st.expandedH = clampHeight(wanted);
    writeSavedHeight(st.expandedH);
    syncNotesBar(st);
  };
  const onUp = (): void => {
    if (!drag) return;
    drag = null;
    st.dom.root.classList.remove('is-resizing');
    win?.removeEventListener('pointermove', onMove);
    win?.removeEventListener('pointerup', onUp);
  };
  st.dom.grip.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    drag = { startY: e.clientY, startH: st.open ? st.expandedH : NOTES_BAR_MIN_H };
    st.dom.root.classList.add('is-resizing');
    win?.addEventListener('pointermove', onMove);
    win?.addEventListener('pointerup', onUp);
  });
  st.dom.grip.addEventListener('keydown', (e: KeyboardEvent) => {
    const step = e.shiftKey ? NOTES_KEY_STEP * 2 : NOTES_KEY_STEP;
    const delta = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
    if (!delta) return;
    e.preventDefault();
    e.stopPropagation();
    st.expandedH = clampHeight(st.expandedH + delta);
    writeSavedHeight(st.expandedH);
    syncNotesBar(st);
  });
  return onUp;
}

export function mountDesignNotesBar(opts: DesignNotesBarOpts): DesignNotesBarHandle {
  const doc = opts.stageEl.ownerDocument;
  const dom = buildNotesDom(doc);
  opts.stageEl.appendChild(dom.root);
  const st: NotesState = {
    opts,
    doc,
    dom,
    open: !readSavedCollapsed(),
    expandedH: readSavedHeight(),
    lastReserve: '',
    writingSelf: false,
    destroyed: false,
  };

  dom.toggleBtn.addEventListener('click', () => {
    st.open = !st.open;
    writeSavedCollapsed(!st.open);
    syncNotesBar(st);
    if (st.open) dom.textarea.focus();
  });
  dom.narrateBtn.addEventListener('click', () => {
    if (dom.narrateBtn.getAttribute('aria-disabled') === 'true') return;
    const { id } = activeSlide(st, orderedFrames(opts.model));
    if (id) opts.narration?.narrateFrame(id);
  });
  dom.textarea.addEventListener('input', () => {
    if (opts.canEdit?.() === false) return;
    const { id } = activeSlide(st, orderedFrames(opts.model));
    if (!id) return;
    st.writingSelf = true;
    try {
      opts.model.setField([id], FRAME_NOTES_FIELD, dom.textarea.value);
    } finally {
      st.writingSelf = false;
    }
  });

  const stopGrip = wireNotesGrip(st);
  const onRootKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && doc.activeElement === dom.textarea) {
      e.preventDefault();
      e.stopPropagation();
      dom.textarea.blur();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.key === 'Escape') return;
    e.stopPropagation();
  };
  dom.root.addEventListener('keydown', onRootKey);

  const sync = (): void => syncNotesBar(st);
  const offModel = opts.model.subscribe(sync);
  const offArtboard = opts.artboard.onChange(sync);
  const onCanvasResize = (): void => {
    if (!st.destroyed && opts.isTimelineOpen() !== dom.root.hidden) sync();
  };
  opts.canvasEl.addEventListener('canvas-resize', onCanvasResize);
  const stageObserver = typeof MutationObserver === 'function' ? new MutationObserver(sync) : null;
  stageObserver?.observe(opts.stageEl, { attributes: true, attributeFilter: ['data-design-layout'] });

  sync();

  return {
    el: dom.root,
    isOpen: () => st.open,
    setOpen(next: boolean): void {
      if (st.open === next) return;
      st.open = next;
      writeSavedCollapsed(!st.open);
      sync();
    },
    isVisible: () => !dom.root.hidden,
    height: () => (dom.root.hidden ? 0 : st.open ? st.expandedH : NOTES_BAR_COLLAPSED_H),
    setHeight(px: number): void {
      st.expandedH = clampHeight(px);
      writeSavedHeight(st.expandedH);
      if (!st.open) {
        st.open = true;
        writeSavedCollapsed(false);
      }
      sync();
    },
    sync,
    focusInput(): void {
      if (!st.open) {
        st.open = true;
        writeSavedCollapsed(false);
        sync();
      }
      if (!dom.root.hidden) dom.textarea.focus();
    },
    destroy(): void {
      if (st.destroyed) return;
      st.destroyed = true;
      stopGrip();
      offModel();
      offArtboard();
      stageObserver?.disconnect();
      opts.canvasEl.removeEventListener('canvas-resize', onCanvasResize);
      dom.root.removeEventListener('keydown', onRootKey);
      applyNotesReserve(st, 0);
      dom.root.remove();
    },
  };
}
