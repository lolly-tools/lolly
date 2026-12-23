// SPDX-License-Identifier: MPL-2.0
/**
 * Self-contained personal launcher controller for the Tools and Utilities grids.
 *
 * Mounts onto a `.tool-masonry` / `#gallery-masonry` container and provides:
 * - DOM-preserving slot sync (`gridEl.append(...)`) so live `.gcar` carousels and
 *   decoded preview images never unmount when tiles reorder or enter folders.
 * - `.gtile.gtile--group` folder cards with a 2x2 mini-preview mosaic, title, and
 *   item count pill.
 * - Spring-loaded `.launcher-folder-popover` with inline rename, `Ungroup`, Escape /
 *   backdrop dismissal with focus restore, and 420ms drag-outside unfiling.
 * - Pointer drag (`> 8px` mouse travel or `250ms` touch press-hold), outer-28% slot
 *   reordering, and 380ms center-44% dwell-to-group with `.is-launcher-drop-group`.
 * - Keyboard (`Alt+Shift+Arrow*` instant reorder, `G` group with neighbor) and
 *   keyboard/gamepad spatial Carry Mode (`startCarryMode`, bottom HUD bar, context
 *   menu builders).
 */

import { cardSlotRect, liftCard, moveCardSlots, syncCardOrder } from '../lib/card-drag-motion.ts';
import { tRaw } from '../i18n.ts';
import { trapFocus, type FocusTrap } from '../lib/focus-trap.ts';
import {
  clearLauncherPlayState, createLauncherClickGuard, droppedOutside,
  markLauncherDropTarget, markLauncherLift, markLauncherReturned,
  updateDragOut, updateDropTarget, type LauncherDragOut, type LauncherDropTarget,
} from './gallery-launcher-leave.ts';
import { icon } from '../lib/icons.ts';
import { copyUtilityDualToneVars } from '../lib/utility-icons.ts';
import {
  addItemToLauncherGroup,
  createLauncherGroup,
  createLauncherGroupFromItems,
  dissolveLauncherGroup,
  findItemGroupId,
  launcherSlotKey,
  normalizeLauncherLayout,
  placeLauncherItems,
  removeItemFromLauncherGroup,
  renameLauncherGroup,
  reorderLauncherSlot,
  reorderWithinLauncherGroup,
  resolveLauncherGrid,
  writeLauncherLayout,
  type LauncherGroupV1,
  type LauncherItemRef,
  type LauncherProfileHost,
  type LauncherSlotV1,
  type LauncherSurface,
  type ResolvedLauncherSlot,
  type ToolLauncherLayoutV1,
} from '../lib/launcher-store.ts';

export interface LauncherItemMeta {
  name?: string;
  thumbUrl?: string;
  iconHtml?: string;
}

export interface LauncherTimers {
  /** Touch/pen hold duration before lifting a tile (default 250ms). */
  holdMs?: number;
  /** Center-zone dwell duration before arming folder creation/join (default 380ms). */
  groupDwellMs?: number;
  /** Drag-outside-popover dwell duration before closing popover and unfiling (default 420ms). */
  popoverExitDwellMs?: number;
}

export interface LauncherMenuItem {
  id: string;
  label: string;
  iconName: 'move4' | 'folderPlus' | 'folder' | 'pen' | 'close';
  iconHtml: string;
}

export type LauncherGamepadButton =
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'DPadUp'
  | 'DPadDown'
  | 'DPadLeft'
  | 'DPadRight';

export interface GalleryLauncherOptions {
  gridEl: HTMLElement;
  portalRoot?: HTMLElement;
  surface?: LauncherSurface;
  host?: LauncherProfileHost;
  initialLayout?: ToolLauncherLayoutV1;
  getAvailableRefs?: () => readonly LauncherItemRef[];
  getSelectedRefs?: () => ReadonlySet<string>;
  getHiddenRefs?: () => ReadonlySet<string>;
  getItemMeta?: (ref: LauncherItemRef) => LauncherItemMeta | undefined;
  isEnabled?: () => boolean;
  /** Suspend new preview jobs until the lifted card is dropped or returned. */
  holdPreviews?: () => () => void;
  onDragMove?: () => void;
  /** Called when a stationary touch/pen hold lifts and releases without dragging. */
  onStationaryHold?: (ref: string, el: HTMLElement, coords: { x: number; y: number }) => void;
  /**
   * Lets a mouse drag leave the window with a card. `label` returns the line the
   * lifted card shows while the pointer is outside (null when this card has no file
   * to give), and `drop` runs when the button is released out there.
   */
  dragOut?: LauncherDragOut; dropTarget?: LauncherDropTarget;
  onLayoutChange?: (layout: ToolLauncherLayoutV1) => void;
  onCloseGroup?: () => void;
  onOpenGroup?: (groupId: string, popoverGridEl: HTMLElement) => void;
  t?: (s: string) => string;
  timers?: LauncherTimers;
}

export interface GalleryLauncherSyncOptions {
  availableRefs?: readonly LauncherItemRef[];
  hiddenRefs?: ReadonlySet<string>;
}

export interface OpenLauncherGroupOptions {
  editName?: boolean;
  triggerEl?: HTMLElement | null;
}

export interface GalleryLauncherController {
  sync(opts?: GalleryLauncherSyncOptions): ResolvedLauncherSlot[];
  harvest(): void;
  refreshPreviews(): void;
  restoreFlatDom(): void;
  hasPersonalOrder(): boolean;
  getLayout(): ToolLauncherLayoutV1;
  setLayout(layout: ToolLauncherLayoutV1 | undefined): void;
  groupItems(
    refs: readonly LauncherItemRef[],
    opts?: { name?: string; open?: boolean; editName?: boolean },
  ): string | null;
  openGroup(groupId: string, opts?: OpenLauncherGroupOptions): boolean;
  closeGroup(opts?: { restoreFocus?: boolean }): void;
  getOpenGroupId(): string | null;
  startCarryMode(ref: string): boolean;
  cancelCarryMode(): void;
  isCarrying(): boolean;
  getCarriedRef(): string | null;
  handleGamepadButton(button: LauncherGamepadButton, focusedRef?: string | null): boolean;
  buildLauncherMenuItems(ref: string): LauncherMenuItem[];
  handleMenuAction(actionId: string, ref?: string | null): boolean;
  destroy(): void;
}

const DRAG_SLOP_PX = 8;
const OUTER_EDGE_RATIO = 0.26;
const GROUP_OUTER_EDGE_RATIO = 0.16;
const DEFAULT_HOLD_MS = 250;
const TOUCH_HOLD_SLOP_PX = 12;
const DEFAULT_GROUP_DWELL_MS = 220;
const DEFAULT_POPOVER_EXIT_MS = 420;
const DEFAULT_GRID_COLS = 4;

interface PointerCoords {
  clientX: number;
  clientY: number;
  button: number;
  pointerId: number;
  pointerType: string;
}

function readPointerEvent(ev: Event): PointerCoords {
  const mouse = ev instanceof MouseEvent ? ev : null;
  const rec = ev as Event & {
    clientX?: unknown;
    clientY?: unknown;
    button?: unknown;
    pointerId?: unknown;
    pointerType?: unknown;
  };
  return {
    clientX: typeof rec.clientX === 'number' ? rec.clientX : (mouse?.clientX ?? 0),
    clientY: typeof rec.clientY === 'number' ? rec.clientY : (mouse?.clientY ?? 0),
    button: typeof rec.button === 'number' ? rec.button : (mouse?.button ?? 0),
    pointerId: typeof rec.pointerId === 'number' ? rec.pointerId : 1,
    pointerType: typeof rec.pointerType === 'string' && rec.pointerType ? rec.pointerType : 'mouse',
  };
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function isInteractiveControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      '.tile-check, [data-gallery-menu], .launcher-folder-ungroup, .launcher-folder-close, input, textarea, select, [data-motion-play], [data-motion-controls], [data-motion-action]',
    ),
  );
}

function stripDuplicateIds(root: Element): void {
  if (root.hasAttribute('id')) root.removeAttribute('id');
  for (const child of root.querySelectorAll('[id]')) child.removeAttribute('id');
}

function parseSvgNode(doc: Document, markup: string): Element | null {
  const Parser = doc.defaultView?.DOMParser ?? globalThis.DOMParser;
  if (!Parser) return null;
  const parsed = new Parser().parseFromString(markup, 'image/svg+xml');
  const root = parsed.documentElement;
  if (!root || root.tagName.toLowerCase() === 'parsererror' || parsed.querySelector('parsererror')) {
    return null;
  }
  const imported = doc.importNode(root, true);
  stripDuplicateIds(imported);
  return imported;
}

function slotOfElement(el: HTMLElement): LauncherSlotV1 | null {
  if (el.dataset.launcherGroup) return { kind: 'group', id: el.dataset.launcherGroup };
  if (el.dataset.launcherRef) return { kind: 'item', ref: el.dataset.launcherRef };
  return null;
}

function pointInsideRect(x: number, y: number, rect: DOMRect): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function overFolderBackdrop(panel: HTMLElement | undefined, x: number, y: number): boolean {
  const win = panel?.ownerDocument.defaultView;
  if (!panel || !win || x < 0 || y < 0 || x >= win.innerWidth || y >= win.innerHeight) return false;
  const rect = panel.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && !pointInsideRect(x, y, rect);
}

function gridDropPosition(tiles: HTMLElement[], x: number, y: number, groupId: string): { anchor: LauncherSlotV1; after: boolean } {
  for (const tile of tiles) {
    const rect = cardSlotRect(tile);
    if (rect.width <= 0 || rect.height <= 0 || !pointInsideRect(x, y, rect)) continue;
    const anchor = slotOfElement(tile);
    if (anchor) return { anchor, after: x >= rect.left + rect.width / 2 };
  }
  return { anchor: { kind: 'group', id: groupId }, after: true };
}

interface ActiveDragState {
  refs: string[];
  lastReorder: string | null;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  sourceSlot: LauncherSlotV1;
  sourceEl: HTMLElement;
  originLayout: ToolLauncherLayoutV1;
  inPopoverGroupId: string | null;
  lifted: boolean;
  resumePreviews?: () => void;
  holdTimer: ReturnType<typeof setTimeout> | null;
  dwellTimer: ReturnType<typeof setTimeout> | null;
  dwellTargetKey: string | null;
  pendingGroupTarget: LauncherSlotV1 | null;
  armedGroupTarget: LauncherSlotV1 | null;
  popoverExitTimer: ReturnType<typeof setTimeout> | null;
  lift: ReturnType<typeof liftCard> | null;
  /** The pointer is outside the window and the card offers its file. */
  outside: boolean; onTarget: boolean;
}

function newPointerDrag(pt: PointerCoords, sourceEl: HTMLElement, sourceSlot: LauncherSlotV1, layout: ToolLauncherLayoutV1, openGroupId: string | null): ActiveDragState {
  const inPopover = Boolean(sourceEl.closest('.launcher-folder-popover'));
  return {
    pointerId: pt.pointerId,
    pointerType: pt.pointerType,
    startX: pt.clientX,
    startY: pt.clientY,
    lastX: pt.clientX,
    lastY: pt.clientY,
    refs: sourceSlot.kind === 'item' ? [sourceSlot.ref] : [],
    lastReorder: null,
    sourceSlot,
    sourceEl,
    originLayout: normalizeLauncherLayout(layout),
    inPopoverGroupId: inPopover ? openGroupId : null,
    lifted: false,
    holdTimer: null,
    dwellTimer: null,
    dwellTargetKey: null,
    pendingGroupTarget: null,
    armedGroupTarget: null,
    popoverExitTimer: null,
    lift: null,
    outside: false, onTarget: false,
  };
}

function clearDragTimers(state: ActiveDragState): void {
  if (state.holdTimer !== null) {
    clearTimeout(state.holdTimer);
    state.holdTimer = null;
  }
  if (state.dwellTimer !== null) {
    clearTimeout(state.dwellTimer);
    state.dwellTimer = null;
  }
  state.dwellTargetKey = null;
  if (state.popoverExitTimer !== null) {
    clearTimeout(state.popoverExitTimer);
    state.popoverExitTimer = null;
  }
}

function measureGridColumns(container: HTMLElement, items: readonly HTMLElement[]): number {
  const explicit = Number(container.dataset.launcherCols);
  if (Number.isFinite(explicit) && explicit >= 1) return Math.floor(explicit);
  if (items.length <= 1) return 1;

  const firstRect = items[0]!.getBoundingClientRect();
  if (firstRect.width > 0) {
    let rowCols = 0;
    for (const el of items) {
      const r = el.getBoundingClientRect();
      if (Math.abs(r.top - firstRect.top) < Math.max(12, firstRect.height * 0.35)) {
        rowCols += 1;
      } else {
        break;
      }
    }
    if (rowCols >= 1 && rowCols < items.length) return rowCols;
    if (rowCols === items.length && items.length <= DEFAULT_GRID_COLS) return rowCols;
  }
  return Math.min(DEFAULT_GRID_COLS, items.length);
}

function arrowDelta(key: string, cols: number): number | null {
  if (key === 'ArrowLeft') return -1;
  if (key === 'ArrowRight') return 1;
  if (key === 'ArrowUp') return -cols;
  if (key === 'ArrowDown') return cols;
  return null;
}

interface CarryState {
  slot: LauncherSlotV1;
  inPopoverGroupId: string | null;
  originLayout: ToolLauncherLayoutV1;
  hudEl: HTMLElement;
}

interface OpenPopoverState {
  groupId: string;
  backdropEl: HTMLElement;
  popoverEl: HTMLElement;
  titleInput: HTMLInputElement;
  gridEl: HTMLElement;
  triggerEl: HTMLElement | null;
  focusTrap: FocusTrap;
}

function createFolderDialog(doc: Document, group: LauncherGroupV1, gridEl: HTMLElement, surface: LauncherSurface, tr: (key: string) => string) {
  const backdropEl = doc.createElement('div');
  backdropEl.className = 'launcher-folder-backdrop';
  backdropEl.dataset.exitHint = tr('Move outside group');

  const popoverEl = doc.createElement('div');
  popoverEl.className = 'launcher-folder-popover';
  popoverEl.setAttribute('role', 'dialog');
  popoverEl.setAttribute('aria-modal', 'true');
  popoverEl.setAttribute('aria-label', group.name);
  popoverEl.dataset.launcherPopoverGroup = group.id;

  const headEl = doc.createElement('header');
  headEl.className = 'launcher-folder-head';

  const titleInput = doc.createElement('input');
  titleInput.type = 'text';
  titleInput.className = 'launcher-folder-title-input';
  titleInput.value = group.name;
  titleInput.setAttribute('aria-label', tr('Folder name'));

  const actionsEl = doc.createElement('div');
  actionsEl.className = 'launcher-folder-actions';

  const ungroupBtn = doc.createElement('button');
  ungroupBtn.type = 'button';
  ungroupBtn.className = 'launcher-folder-ungroup';
  ungroupBtn.dataset.launcherUngroup = '';
  ungroupBtn.textContent = tr('Ungroup');

  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'launcher-folder-close';
  closeBtn.dataset.launcherClose = '';
  closeBtn.setAttribute('aria-label', tr('Close folder'));
  const closeSvg = parseSvgNode(doc, icon('close', { size: 16 }));
  if (closeSvg) closeBtn.append(closeSvg);
  else closeBtn.textContent = '×';

  actionsEl.append(ungroupBtn, closeBtn);
  headEl.append(titleInput, actionsEl);

  const folderGridEl = doc.createElement('div');
  folderGridEl.className = 'launcher-folder-grid tool-masonry';
  folderGridEl.classList.toggle('tool-masonry--utility', surface === 'utilities');
  for (const key of ['browseLayout', 'browseDensity', 'cardSize']) {
    if (gridEl.dataset[key]) folderGridEl.dataset[key] = gridEl.dataset[key];
  }

  popoverEl.append(headEl, folderGridEl);
  backdropEl.append(popoverEl);
  return { backdropEl, popoverEl, titleInput, folderGridEl, ungroupBtn, closeBtn };
}

interface LauncherSlotRectEntry {
  el: HTMLElement;
  rect: DOMRect;
}

function createLauncherDragRectCache(
  visibleSlotElements: (inGroupId: string | null) => HTMLElement[],
) {
  let main: LauncherSlotRectEntry[] | null = null;
  let popover: LauncherSlotRectEntry[] | null = null;
  let popoverBox: DOMRect | null = null;
  return {
    invalidate(): void {
      main = null;
      popover = null;
      popoverBox = null;
    },
    mainSlots(): LauncherSlotRectEntry[] {
      main ??= visibleSlotElements(null).map((el) => ({ el, rect: cardSlotRect(el) }));
      return main;
    },
    popoverSlots(groupId: string): LauncherSlotRectEntry[] {
      popover ??= visibleSlotElements(groupId).map((el) => ({ el, rect: el.getBoundingClientRect() }));
      return popover;
    },
    outsidePopover(popoverEl: HTMLElement, x: number, y: number): boolean {
      popoverBox ??= popoverEl.getBoundingClientRect();
      return popoverBox.width > 0 && popoverBox.height > 0 && !pointInsideRect(x, y, popoverBox);
    },
  };
}

function appendLauncherIconOrMonogram(
  cell: HTMLElement,
  itemName: string,
  meta: LauncherItemMeta | undefined,
  tile: HTMLElement | undefined,
): void {
  const doc = cell.ownerDocument;
  copyUtilityDualToneVars(tile, cell);
  if (meta?.iconHtml) {
    const svgNode = parseSvgNode(doc, meta.iconHtml);
    if (svgNode) {
      cell.classList.add('launcher-group-cell--icon');
      cell.append(svgNode);
      return;
    }
  }
  const svgEl =
    tile?.querySelector<SVGElement>('.tool-card-icon svg') ??
    tile?.querySelector<SVGElement>('.gtile-tile-icon svg') ??
    tile?.querySelector<SVGElement>('.gtile-iconfill-base svg') ??
    tile?.querySelector<SVGElement>('svg:not(.tile-check svg)');
  if (svgEl) {
    cell.classList.add('launcher-group-cell--icon');
    const cloned = svgEl.cloneNode(true);
    if (cloned instanceof Element) stripDuplicateIds(cloned);
    cell.append(cloned);
    return;
  }
  const mono = doc.createElement('span');
  mono.className = 'launcher-group-monogram';
  mono.textContent = itemName.slice(0, 1) || '?';
  cell.append(mono);
}

function renderCarryHud(doc: Document, hudEl: HTMLElement, name: string, tr: (key: string) => string): void {
  const makeSep = (): HTMLElement => {
    const sep = doc.createElement('span');
    sep.className = 'launcher-carry-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '·';
    return sep;
  };
  const makeBtn = (act: string, label: string): HTMLButtonElement => {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'launcher-carry-btn';
    btn.dataset.carryAct = act;
    btn.textContent = label;
    return btn;
  };
  const titleEl = doc.createElement('span');
  titleEl.className = 'launcher-carry-title';
  titleEl.textContent = `${tr('Carry')}: ${name}`;
  const hintEl = doc.createElement('span');
  hintEl.className = 'launcher-carry-hint';
  hintEl.textContent = tr('Arrows/D-Pad: Move');
  hudEl.replaceChildren(
    titleEl, makeSep(), hintEl, makeSep(),
    makeBtn('drop', tr('Enter/A: Drop')), makeSep(),
    makeBtn('group', tr('G/X: Group')), makeSep(),
    makeBtn('cancel', tr('Esc/B: Cancel')),
  );
}

export function createGalleryLauncher(opts: GalleryLauncherOptions): GalleryLauncherController {
  const { gridEl, surface = 'tools', host } = opts;
  const doc = gridEl.ownerDocument;
  const portalEl = opts.portalRoot ?? gridEl.closest<HTMLElement>('.gallery') ?? doc.body;
  const tr = opts.t ?? ((s: string) => s);
  const holdMs = opts.timers?.holdMs ?? DEFAULT_HOLD_MS;
  const groupDwellMs = opts.timers?.groupDwellMs ?? DEFAULT_GROUP_DWELL_MS;
  const popoverExitMs = opts.timers?.popoverExitDwellMs ?? DEFAULT_POPOVER_EXIT_MS;
  const enabled = (): boolean => (opts.isEnabled ? opts.isEnabled() : true);

  let layout: ToolLauncherLayoutV1 = normalizeLauncherLayout(opts.initialLayout);
  let destroyed = false;
  const clickGuard = createLauncherClickGuard();

  const tileByRef = new Map<LauncherItemRef, HTMLElement>();
  const watchedTiles = new WeakSet<HTMLElement>();
  const catalogOrderSeen: LauncherItemRef[] = [];
  const catalogSeenSet = new Set<LauncherItemRef>();
  const groupCardById = new Map<string, HTMLElement>();

  let lastResolved: ResolvedLauncherSlot[] = [];
  let openPopover: OpenPopoverState | null = null;
  let drag: ActiveDragState | null = null;
  let carry: CarryState | null = null;

  const liveRegion = doc.createElement('div');
  liveRegion.className = 'visually-hidden';
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('aria-atomic', 'true');
  gridEl.before(liveRegion);

  function announce(msg: string): void {
    liveRegion.textContent = msg;
  }

  function recordSeenRef(ref: LauncherItemRef): void {
    if (!catalogSeenSet.has(ref)) {
      catalogSeenSet.add(ref);
      catalogOrderSeen.push(ref);
    }
  }

  /** Harvest any tile elements currently in `gridEl` or the open popover grid into `tileByRef`. */
  function harvestDomTiles(): void {
    const roots: HTMLElement[] = [gridEl];
    if (openPopover) roots.push(openPopover.gridEl);
    for (const root of roots) {
      for (const child of [...root.children]) {
        if (!(child instanceof HTMLElement)) continue;
        if (child.classList.contains('gtile--group') || child.hasAttribute('data-launcher-group')) {
          continue;
        }
        let ref = child.dataset.launcherRef?.trim();
        if (!ref && child.classList.contains('gtile')) {
          const fallback = child.dataset.selectRef?.trim() || child.dataset.toolId?.trim();
          if (fallback && !fallback.startsWith('group:')) {
            child.dataset.launcherRef = fallback;
            ref = fallback;
          }
        }
        if (ref) {
          tileByRef.set(ref, child);
          recordSeenRef(ref);
          if (!watchedTiles.has(child)) {
            watchedTiles.add(child);
            child.addEventListener(
              'load',
              (ev) => {
                if (destroyed) return;
                const tgt = ev.target;
                if (tgt instanceof Element && tgt.tagName === 'IMG') {
                  refreshPreviews();
                }
              },
              true,
            );
          }
        }
      }
    }
  }

  function currentAvailableRefs(override?: readonly LauncherItemRef[]): readonly LauncherItemRef[] {
    if (override) {
      for (const r of override) recordSeenRef(r);
      return override;
    }
    if (opts.getAvailableRefs) {
      const fromOpt = opts.getAvailableRefs();
      for (const r of fromOpt) recordSeenRef(r);
      return fromOpt;
    }
    return catalogOrderSeen;
  }

  function currentHiddenRefs(override?: ReadonlySet<string>): ReadonlySet<string> | undefined {
    if (override) return override;
    return opts.getHiddenRefs?.();
  }

  function resolveItemName(ref: LauncherItemRef): string {
    const meta = opts.getItemMeta?.(ref);
    if (meta?.name) return meta.name;
    const tile = tileByRef.get(ref);
    const nameEl = tile?.querySelector('.gtile-name');
    const text = nameEl?.textContent?.trim() || tile?.getAttribute('aria-label')?.trim();
    return text || ref;
  }

  function resolveSlotLabel(slot: LauncherSlotV1): string {
    if (slot.kind === 'item') return resolveItemName(slot.ref);
    const grp = layout.groups.find((g) => g.id === slot.id);
    return grp?.name ?? tr('Folder');
  }

  function appendIconOrMonogram(
    cell: HTMLElement,
    ref: LauncherItemRef,
    meta: LauncherItemMeta | undefined,
    tile: HTMLElement | undefined,
  ): void {
    appendLauncherIconOrMonogram(cell, resolveItemName(ref), meta, tile);
  }

  function buildMosaicCell(ref: LauncherItemRef | undefined): HTMLElement {
    const cell = doc.createElement('span');
    cell.className = 'launcher-group-cell';
    cell.setAttribute('aria-hidden', 'true');
    if (!ref) {
      cell.classList.add('launcher-group-cell--empty');
      return cell;
    }

    const meta = opts.getItemMeta?.(ref);
    const tile = tileByRef.get(ref);
    const imgEl = tile?.querySelector<HTMLImageElement>(
      'img.gcar-img[src]:not([src=""]), img.gtile-hero-img[src]:not([src=""]), img[src]:not([src=""])',
    );
    const imgSrc = meta?.thumbUrl?.trim() || imgEl?.getAttribute('src')?.trim() || '';
    if (imgSrc) {
      const img = doc.createElement('img');
      img.className = 'launcher-group-thumb';
      img.src = imgSrc;
      img.alt = '';
      img.decoding = 'async';
      img.addEventListener(
        'error',
        () => {
          img.remove();
          appendIconOrMonogram(cell, ref, meta, tile);
        },
        { once: true },
      );
      cell.append(img);
      return cell;
    }

    appendIconOrMonogram(cell, ref, meta, tile);
    return cell;
  }

  function refreshPreviews(): void {
    if (destroyed || groupCardById.size === 0) return;
    for (const slot of lastResolved) {
      if (slot.kind !== 'group') continue;
      const card = groupCardById.get(slot.group.id);
      const mosaic = card?.querySelector<HTMLElement>('.launcher-group-mosaic');
      if (!mosaic) continue;
      const cells: HTMLElement[] = [];
      for (let i = 0; i < 4; i++) cells.push(buildMosaicCell(slot.visibleItems[i]));
      mosaic.replaceChildren(...cells);
    }
  }

  function ensureGroupCard(group: LauncherGroupV1, visibleItems: LauncherItemRef[]): HTMLElement {
    let card = groupCardById.get(group.id);
    if (!card) {
      card = doc.createElement('article');
      card.className = 'gtile gtile--group is-in';
      card.dataset.launcherGroup = group.id;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-haspopup', 'dialog');

      const well = doc.createElement('div');
      well.className = 'launcher-group-well';
      const mosaicDiv = doc.createElement('div');
      mosaicDiv.className = 'launcher-group-mosaic';
      well.append(mosaicDiv);

      const body = doc.createElement('div');
      body.className = 'gtile-body';
      const cap = doc.createElement('div');
      cap.className = 'gtile-cap launcher-group-cap';
      const emojiSpan = doc.createElement('span');
      emojiSpan.className = 'launcher-group-emoji';
      emojiSpan.hidden = true;
      const titleSpan = doc.createElement('span');
      titleSpan.className = 'gtile-name launcher-group-title';
      const countSpan = doc.createElement('span');
      countSpan.className = 'launcher-group-count';
      cap.append(emojiSpan, titleSpan, countSpan);
      body.append(cap);

      card.append(well, body);
      groupCardById.set(group.id, card);
    }

    const isExpanded = openPopover?.groupId === group.id;
    card.setAttribute('aria-expanded', String(isExpanded));
    card.setAttribute('aria-label', `${group.name}, ${visibleItems.length}`);
    if (group.color) {
      card.dataset.launcherColor = group.color;
    } else {
      delete card.dataset.launcherColor;
    }

    const mosaic = card.querySelector<HTMLElement>('.launcher-group-mosaic');
    if (mosaic) {
      const cells: HTMLElement[] = [];
      for (let i = 0; i < 4; i++) {
        cells.push(buildMosaicCell(visibleItems[i]));
      }
      mosaic.replaceChildren(...cells);
    }

    const emojiEl = card.querySelector<HTMLElement>('.launcher-group-emoji');
    if (emojiEl) {
      if (group.emoji) {
        emojiEl.textContent = group.emoji;
        emojiEl.hidden = false;
      } else {
        emojiEl.textContent = '';
        emojiEl.hidden = true;
      }
    }

    const titleEl = card.querySelector<HTMLElement>('.launcher-group-title');
    if (titleEl) titleEl.textContent = group.name;

    const countEl = card.querySelector<HTMLElement>('.launcher-group-count');
    if (countEl) countEl.textContent = String(visibleItems.length);

    return card;
  }

  function syncOpenPopoverDom(resolved: ResolvedLauncherSlot[]): void {
    if (!openPopover) return;
    const match = resolved.find(
      (s): s is Extract<ResolvedLauncherSlot, { kind: 'group' }> =>
        s.kind === 'group' && s.group.id === openPopover?.groupId,
    );
    if (!match) {
      closeGroup({ restoreFocus: false });
      return;
    }
    if (doc.activeElement !== openPopover.titleInput) {
      openPopover.titleInput.value = match.group.name;
    }
    openPopover.popoverEl.setAttribute('aria-label', match.group.name);
    const memberNodes: HTMLElement[] = [];
    for (const ref of match.visibleItems) {
      const tile = tileByRef.get(ref);
      if (tile) memberNodes.push(tile);
    }
    syncCardOrder(openPopover.gridEl, memberNodes);
    for (const child of [...openPopover.gridEl.children]) {
      if (child instanceof HTMLElement && !memberNodes.includes(child)) {
        child.remove();
      }
    }
  }

  function applyCarryHighlight(): void {
    for (const el of tileByRef.values()) {
      el.classList.remove('is-launcher-carrying');
      el.removeAttribute('data-launcher-carrying');
    }
    for (const el of groupCardById.values()) {
      el.classList.remove('is-launcher-carrying');
      el.removeAttribute('data-launcher-carrying');
    }
    if (!carry) return;
    const targetEl =
      carry.slot.kind === 'item'
        ? tileByRef.get(carry.slot.ref)
        : groupCardById.get(carry.slot.id);
    if (targetEl) {
      targetEl.classList.add('is-launcher-carrying');
      targetEl.setAttribute('data-launcher-carrying', 'true');
    }
  }

  function sync(syncOpts?: GalleryLauncherSyncOptions): ResolvedLauncherSlot[] {
    harvestDomTiles();
    const available = currentAvailableRefs(syncOpts?.availableRefs);
    const hidden = currentHiddenRefs(syncOpts?.hiddenRefs);
    const resolved = resolveLauncherGrid(layout, available, hidden);
    lastResolved = resolved;

    const trailingExtras: HTMLElement[] = [];
    for (const child of [...gridEl.children]) {
      if (!(child instanceof HTMLElement)) continue;
      const isLauncherItem = Boolean(child.dataset.launcherRef);
      const isLauncherGroup = Boolean(child.dataset.launcherGroup);
      if (!isLauncherItem && !isLauncherGroup) {
        trailingExtras.push(child);
      }
    }

    const activeTopNodes = new Set<HTMLElement>();
    const orderedNodes: HTMLElement[] = [];

    for (const slot of resolved) {
      if (slot.kind === 'item') {
        const tile = tileByRef.get(slot.ref);
        if (tile) {
          if (layout.order.length > 0 || layout.groups.length > 0) tile.classList.add('is-in');
          activeTopNodes.add(tile);
          orderedNodes.push(tile);
        }
      } else {
        const groupCard = ensureGroupCard(slot.group, slot.visibleItems);
        activeTopNodes.add(groupCard);
        orderedNodes.push(groupCard);
      }
    }

    // Remove grouped member tiles or retired group cards from the top-level grid before/after append.
    for (const child of [...gridEl.children]) {
      if (!(child instanceof HTMLElement)) continue;
      if (trailingExtras.includes(child)) continue;
      if (!activeTopNodes.has(child)) {
        child.remove();
      }
    }

    // Move existing tiles and group cards in-place without unmounting live nodes.
    syncCardOrder(gridEl, [...orderedNodes, ...trailingExtras]);

    // Clean up cached group cards for dissolved groups.
    const liveGroupIds = new Set(
      resolved
        .filter((s): s is Extract<ResolvedLauncherSlot, { kind: 'group' }> => s.kind === 'group')
        .map((s) => s.group.id),
    );
    for (const [id, card] of groupCardById) {
      if (!liveGroupIds.has(id)) {
        card.remove();
        groupCardById.delete(id);
      }
    }

    syncOpenPopoverDom(resolved);
    applyCarryHighlight();
    invalidateDragRectCache();
    return resolved;
  }

  function commitLayout(next: ToolLauncherLayoutV1, persist = true): void {
    layout = normalizeLauncherLayout(next);
    sync();
    if (persist) {
      opts.onLayoutChange?.(layout);
      if (host) {
        void writeLauncherLayout(host, surface, layout);
      }
    }
  }

  function focusSlotElement(slot: LauncherSlotV1): void {
    const el = slot.kind === 'item' ? tileByRef.get(slot.ref) : groupCardById.get(slot.id);
    if (!el) return;
    const focusTarget =
      slot.kind === 'item'
        ? (el.querySelector<HTMLElement>('a.gtile-name, button, a[href]') ?? el)
        : el;
    if (focusTarget === el && el.tabIndex < 0) el.tabIndex = -1;
    focusTarget.focus();
  }

  // ─── Spring-Loaded Folder Popover ───────────────────────────────────────────

  function openGroup(groupId: string, openOpts?: OpenLauncherGroupOptions): boolean {
    if (destroyed) return false;
    const resolvedGroup = lastResolved.find(
      (s): s is Extract<ResolvedLauncherSlot, { kind: 'group' }> =>
        s.kind === 'group' && s.group.id === groupId,
    );
    if (!resolvedGroup) return false;

    if (openPopover && openPopover.groupId !== groupId) {
      closeGroup({ restoreFocus: false });
    }

    const triggerEl = openOpts?.triggerEl ?? groupCardById.get(groupId) ?? null;

    if (!openPopover) {
      const { backdropEl, popoverEl, titleInput, folderGridEl, ungroupBtn, closeBtn } =
        createFolderDialog(doc, resolvedGroup.group, gridEl, surface, tr);
      portalEl.append(backdropEl);

      const saveTitleIfChanged = (): void => {
        if (!openPopover) return;
        const currentGrp = layout.groups.find((g) => g.id === openPopover?.groupId);
        const trimmed = titleInput.value.trim();
        if (!currentGrp) return;
        if (!trimmed) {
          titleInput.value = currentGrp.name;
          return;
        }
        if (trimmed !== currentGrp.name) {
          commitLayout(renameLauncherGroup(layout, currentGrp.id, trimmed));
        }
      };

      titleInput.addEventListener('blur', () => {
        saveTitleIfChanged();
      });

      titleInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          saveTitleIfChanged();
          const firstTile = folderGridEl.querySelector<HTMLElement>(
            'a.gtile-name, button, [data-launcher-ref]',
          );
          if (firstTile) firstTile.focus();
          else titleInput.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closeGroup({ restoreFocus: true });
        }
      });

      ungroupBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const activeId = openPopover?.groupId;
        if (!activeId) return;
        const grp = layout.groups.find((g) => g.id === activeId);
        const firstMember = grp?.items[0] ?? null;
        closeGroup({ restoreFocus: false });
        commitLayout(dissolveLauncherGroup(layout, activeId));
        if (firstMember) focusSlotElement({ kind: 'item', ref: firstMember });
      });

      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeGroup({ restoreFocus: true });
      });

      backdropEl.addEventListener('click', (e) => {
        if (e.target === backdropEl) {
          e.preventDefault();
          closeGroup({ restoreFocus: true });
        }
      });

      popoverEl.addEventListener('keydown', onContainerKeyDown);
      folderGridEl.addEventListener('pointerdown', onPointerDown);
      folderGridEl.addEventListener('click', onGridClickCapture, true);

      const focusTrap = trapFocus(popoverEl, { inertBackground: false });

      openPopover = {
        groupId,
        backdropEl,
        popoverEl,
        titleInput,
        gridEl: folderGridEl,
        triggerEl,
        focusTrap,
      };
    }

    triggerEl?.setAttribute('aria-expanded', 'true');
    syncOpenPopoverDom(lastResolved);
    invalidateDragRectCache();
    opts.onOpenGroup?.(groupId, openPopover.gridEl);

    if (openOpts?.editName) {
      openPopover.titleInput.focus();
      openPopover.titleInput.select();
    } else {
      const firstFocusable = openPopover.gridEl.querySelector<HTMLElement>(
        'a.gtile-name, button, a[href], [data-launcher-ref]',
      );
      if (firstFocusable) {
        if (firstFocusable.hasAttribute('data-launcher-ref') && firstFocusable.tabIndex < 0) {
          firstFocusable.tabIndex = 0;
        }
        firstFocusable.focus();
      } else {
        openPopover.titleInput.focus();
      }
    }
    return true;
  }

  function closeGroup(closeOpts?: { restoreFocus?: boolean }): void {
    if (!openPopover) return;
    const { groupId, backdropEl, gridEl: folderGridEl, triggerEl, titleInput, focusTrap } =
      openPopover;
    const trimmed = titleInput.value.trim();
    const grp = layout.groups.find((g) => g.id === groupId);
    const shouldRename = Boolean(grp && trimmed && trimmed !== grp.name);

    focusTrap.release();
    // Detach member tile nodes before removing backdrop so live nodes remain intact in tileByRef.
    for (const child of [...folderGridEl.children]) {
      child.remove();
    }
    opts.onCloseGroup?.();
    backdropEl.remove();
    openPopover = null;
    invalidateDragRectCache();

    const card = groupCardById.get(groupId) ?? triggerEl;
    card?.setAttribute('aria-expanded', 'false');

    if (shouldRename && grp) {
      commitLayout(renameLauncherGroup(layout, groupId, trimmed));
    }

    if (closeOpts?.restoreFocus !== false) {
      const targetCard = groupCardById.get(groupId) ?? triggerEl;
      targetCard?.focus();
    }
  }

  // ─── Spatial Carry Mode (Keyboard & Gamepad) ────────────────────────────────

  function updateCarryHud(): void {
    if (!carry) return;
    renderCarryHud(doc, carry.hudEl, resolveSlotLabel(carry.slot), tr);
  }

  function parseRefToSlot(rawRef: string): { slot: LauncherSlotV1; groupId: string | null } | null {
    const trimmed = rawRef.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('group:')) {
      const id = trimmed.slice(6);
      return layout.groups.some((g) => g.id === id) ? { slot: { kind: 'group', id }, groupId: null } : null;
    }
    if (layout.groups.some((g) => g.id === trimmed)) {
      return { slot: { kind: 'group', id: trimmed }, groupId: null };
    }
    const parentGroup = findItemGroupId(layout, trimmed);
    const existsTop = lastResolved.some((s) => s.kind === 'item' && s.ref === trimmed);
    if (!parentGroup && !existsTop && !tileByRef.has(trimmed)) return null;
    return { slot: { kind: 'item', ref: trimmed }, groupId: parentGroup };
  }

  function stopCarryMode(revert: boolean): void {
    if (!carry) return;
    const finishedSlot = carry.slot;
    const origin = carry.originLayout;
    carry.hudEl.remove();
    carry = null;
    if (revert) {
      layout = origin;
      sync();
      announce(tr('Move cancelled'));
    } else {
      commitLayout(layout, true);
      announce(`${tr('Dropped')} ${resolveSlotLabel(finishedSlot)}`);
    }
    focusSlotElement(finishedSlot);
  }

  function startCarryMode(ref: string): boolean {
    if (destroyed || !enabled()) return false;
    sync();
    const parsed = parseRefToSlot(ref);
    if (!parsed) return false;

    if (carry) stopCarryMode(false);
    if (parsed.groupId && openPopover?.groupId !== parsed.groupId) {
      openGroup(parsed.groupId);
    }

    const hudEl = doc.createElement('div');
    hudEl.className = 'launcher-carry-hud';
    hudEl.setAttribute('role', 'status');
    hudEl.setAttribute('aria-live', 'polite');
    hudEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-carry-act]') : null;
      if (!btn || !carry) return;
      e.preventDefault();
      e.stopPropagation();
      const act = btn.dataset.carryAct;
      if (act === 'drop') stopCarryMode(false);
      else if (act === 'cancel') stopCarryMode(true);
      else if (act === 'group' && carry.slot.kind === 'item') {
        groupItemWithNeighbor(carry.slot.ref);
      }
    });
    portalEl.append(hudEl);

    carry = {
      slot: parsed.slot,
      inPopoverGroupId: parsed.groupId,
      originLayout: normalizeLauncherLayout(layout),
      hudEl,
    };
    updateCarryHud();
    applyCarryHighlight();
    focusSlotElement(parsed.slot);
    return true;
  }

  function cancelCarryMode(): void {
    stopCarryMode(true);
  }

  function visibleSlotElements(inGroupId: string | null): HTMLElement[] {
    if (inGroupId && openPopover?.groupId === inGroupId) {
      return [...openPopover.gridEl.children].filter(
        (el): el is HTMLElement => el instanceof HTMLElement && Boolean(el.dataset.launcherRef),
      );
    }
    return [...gridEl.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        (Boolean(el.dataset.launcherRef) || Boolean(el.dataset.launcherGroup)),
    );
  }

  function moveSlotByDelta(
    slot: LauncherSlotV1,
    inGroupId: string | null,
    delta: number,
    persistImmediately: boolean,
  ): boolean {
    if (!enabled()) return false;
    if (inGroupId && slot.kind === 'item') {
      const grp = layout.groups.find((g) => g.id === inGroupId);
      if (!grp) return false;
      const fromIdx = grp.items.indexOf(slot.ref);
      if (fromIdx < 0) return false;
      const toIdx = Math.max(0, Math.min(fromIdx + delta, grp.items.length - 1));
      if (toIdx === fromIdx) return false;
      commitLayout(reorderWithinLauncherGroup(layout, inGroupId, fromIdx, toIdx), persistImmediately);
      focusSlotElement(slot);
      announce(`${resolveSlotLabel(slot)}, ${toIdx + 1} / ${grp.items.length}`);
      return true;
    }

    const fromIdx = lastResolved.findIndex((s) =>
      slot.kind === 'item'
        ? s.kind === 'item' && s.ref === slot.ref
        : s.kind === 'group' && s.group.id === slot.id,
    );
    if (fromIdx < 0) return false;
    const toIdx = Math.max(0, Math.min(fromIdx + delta, lastResolved.length - 1));
    if (toIdx === fromIdx) return false;

    const next = reorderLauncherSlot(
      layout,
      currentAvailableRefs(),
      launcherSlotKey(slot),
      toIdx,
    );
    const changed = visibleSlotElements(null).slice(Math.min(fromIdx, toIdx), Math.max(fromIdx, toIdx) + 1);
    moveCardSlots(changed, () => commitLayout(next, persistImmediately));
    focusSlotElement(slot);
    announce(`${resolveSlotLabel(slot)}, ${toIdx + 1} / ${lastResolved.length}`);
    return true;
  }

  function groupItemWithNeighbor(itemRef: LauncherItemRef): boolean {
    if (!enabled()) return false;
    sync();
    const idx = lastResolved.findIndex((s) => s.kind === 'item' && s.ref === itemRef);
    if (idx < 0 || lastResolved.length < 2) return false;

    const neighbor = lastResolved[idx + 1] ?? lastResolved[idx - 1];
    if (!neighbor) return false;

    if (carry) {
      carry.hudEl.remove();
      carry = null;
    }

    if (neighbor.kind === 'group') {
      const next = addItemToLauncherGroup(
        layout,
        currentAvailableRefs(),
        itemRef,
        neighbor.group.id,
      );
      commitLayout(next, true);
      openGroup(neighbor.group.id, { editName: false });
      return true;
    }

    const existingIds = new Set(layout.groups.map((g) => g.id));
    const next = createLauncherGroup(
      layout,
      currentAvailableRefs(),
      itemRef,
      neighbor.ref,
      { name: tr('Folder') },
    );
    const created = next.groups.find((g) => !existingIds.has(g.id));
    commitLayout(next, true);
    if (created) {
      openGroup(created.id, { editName: true });
    }
    return true;
  }

  function groupItems(
    refs: readonly LauncherItemRef[],
    groupOpts?: { name?: string; open?: boolean; editName?: boolean },
  ): string | null {
    if (destroyed) return null;
    harvestDomTiles();
    const { layout: next, groupId } = createLauncherGroupFromItems(
      layout,
      currentAvailableRefs(),
      refs,
      { name: groupOpts?.name ?? tr('Folder') },
    );
    if (!groupId) return null;
    if (carry) {
      carry.hudEl.remove();
      carry = null;
    }
    commitLayout(next, true);
    if (groupOpts?.open !== false) {
      openGroup(groupId, { editName: groupOpts?.editName ?? true });
    }
    return groupId;
  }

  // ─── Keyboard & Gamepad Dispatch ────────────────────────────────────────────

  function slotFromFocusedTarget(target: EventTarget | null): {
    slot: LauncherSlotV1;
    inGroupId: string | null;
  } | null {
    if (!(target instanceof Element)) return null;
    const groupCard = target.closest<HTMLElement>('[data-launcher-group]');
    if (groupCard?.dataset.launcherGroup) {
      return { slot: { kind: 'group', id: groupCard.dataset.launcherGroup }, inGroupId: null };
    }
    const itemTile = target.closest<HTMLElement>('[data-launcher-ref]');
    if (itemTile?.dataset.launcherRef) {
      const ref = itemTile.dataset.launcherRef;
      const inPopover = Boolean(itemTile.closest('.launcher-folder-popover'));
      return {
        slot: { kind: 'item', ref },
        inGroupId: inPopover ? (openPopover?.groupId ?? findItemGroupId(layout, ref)) : null,
      };
    }
    return null;
  }

  function onDocumentKeyDown(e: KeyboardEvent): void {
    if (destroyed) return;
    clickGuard.onKeyDown(e.key);

    if (drag && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      abortPointerDrag(true);
      return;
    }

    if (carry) {
      if (isEditableElement(e.target)) return;
      const items = visibleSlotElements(carry.inPopoverGroupId);
      const container =
        carry.inPopoverGroupId && openPopover ? openPopover.gridEl : gridEl;
      const cols = measureGridColumns(container, items);
      const delta = arrowDelta(e.key, cols);
      if (delta !== null) {
        e.preventDefault();
        e.stopPropagation();
        moveSlotByDelta(carry.slot, carry.inPopoverGroupId, delta, false);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        stopCarryMode(false);
        return;
      }
      if ((e.key === 'g' || e.key === 'G') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (carry.slot.kind === 'item' && !carry.inPopoverGroupId) {
          e.preventDefault();
          e.stopPropagation();
          groupItemWithNeighbor(carry.slot.ref);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        stopCarryMode(true);
        return;
      }
    }

    if (openPopover && e.key === 'Escape' && !isEditableElement(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      closeGroup({ restoreFocus: true });
    }
  }

  function onContainerKeyDown(e: KeyboardEvent): void {
    if (destroyed || carry || !enabled()) return;
    if (isEditableElement(e.target)) return;

    const focused = slotFromFocusedTarget(e.target);
    if (!focused) return;

    // Activate a `.gtile--group` folder card via Enter or Space.
    if (
      focused.slot.kind === 'group' &&
      (e.key === 'Enter' || e.key === ' ') &&
      !e.altKey &&
      !e.shiftKey &&
      !e.ctrlKey &&
      !e.metaKey
    ) {
      e.preventDefault();
      openGroup(focused.slot.id, { triggerEl: groupCardById.get(focused.slot.id) ?? null });
      return;
    }

    // Alt + Shift + ArrowLeft/Right/Up/Down instant spatial reorder.
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
      const container =
        focused.inGroupId && openPopover ? openPopover.gridEl : gridEl;
      const items = visibleSlotElements(focused.inGroupId);
      const cols = measureGridColumns(container, items);
      const delta = arrowDelta(e.key, cols);
      if (delta !== null) {
        e.preventDefault();
        e.stopPropagation();
        moveSlotByDelta(focused.slot, focused.inGroupId, delta, true);
        return;
      }
    }

    // 'G' groups the focused loose item tile with its neighbor.
    if (
      (e.key === 'g' || e.key === 'G') &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      focused.slot.kind === 'item' &&
      !focused.inGroupId
    ) {
      e.preventDefault();
      e.stopPropagation();
      groupItemWithNeighbor(focused.slot.ref);
    }
  }

  function handleGamepadButton(
    button: LauncherGamepadButton,
    focusedRef?: string | null,
  ): boolean {
    if (destroyed || !enabled()) return false;
    if (button === 'Y') {
      const ref =
        focusedRef ??
        (() => {
          const hit = slotFromFocusedTarget(doc.activeElement);
          if (!hit) return null;
          return hit.slot.kind === 'item' ? hit.slot.ref : `group:${hit.slot.id}`;
        })();
      return ref ? startCarryMode(ref) : false;
    }

    if (!carry) {
      if (button === 'B' && openPopover) {
        closeGroup({ restoreFocus: true });
        return true;
      }
      return false;
    }

    const container =
      carry.inPopoverGroupId && openPopover ? openPopover.gridEl : gridEl;
    const cols = measureGridColumns(container, visibleSlotElements(carry.inPopoverGroupId));

    if (button === 'DPadLeft') return moveSlotByDelta(carry.slot, carry.inPopoverGroupId, -1, false);
    if (button === 'DPadRight') return moveSlotByDelta(carry.slot, carry.inPopoverGroupId, 1, false);
    if (button === 'DPadUp') return moveSlotByDelta(carry.slot, carry.inPopoverGroupId, -cols, false);
    if (button === 'DPadDown') return moveSlotByDelta(carry.slot, carry.inPopoverGroupId, cols, false);
    if (button === 'A') {
      stopCarryMode(false);
      return true;
    }
    if (button === 'X') {
      if (carry.slot.kind === 'item' && !carry.inPopoverGroupId) {
        return groupItemWithNeighbor(carry.slot.ref);
      }
      return false;
    }
    if (button === 'B') {
      stopCarryMode(true);
      return true;
    }
    return false;
  }

  // ─── Pointer Hold-Drag-to-Reorder & Center-Dwell-to-Group ───────────────────

  let highlightedDrop: HTMLElement | null = null;
  const dragRectCache = createLauncherDragRectCache(visibleSlotElements);
  const invalidateDragRectCache = (): void => dragRectCache.invalidate();

  function clearDropGroupHighlight(): void {
    highlightedDrop?.classList.remove('is-launcher-drop-group');
    clearLauncherPlayState(highlightedDrop);
    highlightedDrop = null;
    if (drag && !drag.onTarget && !drag.outside) drag.lift?.caption(null);
  }

  function liftPointerDrag(state: ActiveDragState): void {
    if (state.lifted || destroyed) return;
    state.lifted = true;
    state.resumePreviews = opts.holdPreviews?.();
    invalidateDragRectCache();
    const slot = state.sourceSlot;
    const selection = opts.getSelectedRefs?.();
    if (slot.kind === 'item' && selection?.has(slot.ref)) {
      state.refs = lastResolved.flatMap(slot => slot.kind === 'item' ? [slot.ref] : slot.visibleItems).filter(ref => selection.has(ref));
    }
    clickGuard.arm(state.sourceEl);
    gridEl.classList.remove('reveal-armed');
    gridEl.classList.add('is-launcher-dragging');
    state.sourceEl.classList.add('is-launcher-drag-source');
    markLauncherLift(state.sourceEl, `${tr('Carrying')} ${resolveSlotLabel(slot)}`, doc.defaultView);
    if (state.inPopoverGroupId) openPopover?.backdropEl.classList.add('is-dragging-member');

    const art = slot.kind === 'item' ? buildMosaicCell(slot.ref)
      : state.sourceEl.querySelector('.launcher-group-mosaic')?.cloneNode(true) ?? buildMosaicCell(undefined);
    state.lift = liftCard(state.sourceEl, art, resolveSlotLabel(slot), state.lastX, state.lastY, state.pointerType, state.refs.length);
  }

  function cleanupDragUi(state: ActiveDragState, destination?: HTMLElement | null): void {
    clearDragTimers(state);
    clearDropGroupHighlight();
    invalidateDragRectCache();
    openPopover?.backdropEl.classList.remove('is-dragging-member');
    state.sourceEl.classList.remove('is-launcher-drag-source');
    clearLauncherPlayState(state.sourceEl);
    gridEl.classList.remove('is-launcher-dragging');
    state.resumePreviews?.();
    state.lift?.finish(destination);
    state.lift = null;
  }

  /** The cards leave the grid for the drop target: the grid goes back as it was and the ghost travels on. */
  function handOver(state: ActiveDragState) {
    if (drag !== state) return null;
    drag = null;
    const lift = state.lift;
    state.lift = null;
    layout = state.originLayout;
    sync();
    cleanupDragUi(state);
    return { refs: state.refs, lift, pointerId: state.pointerId };
  }

  function abortPointerDrag(revertLayout: boolean): void {
    if (!drag) return;
    const state = drag;
    drag = null;
    if (revertLayout && state.lifted) {
      layout = state.originLayout;
      sync();
    }
    opts.dropTarget?.leave();
    cleanupDragUi(state, revertLayout ? state.sourceEl : null);
    if (revertLayout && state.lifted) markLauncherReturned(state.sourceEl, () => focusSlotElement(state.sourceSlot));
  }

  function updateMainGridHover(state: ActiveDragState, x: number, y: number): void {
    const entries = dragRectCache.mainSlots();
    let hoveredEl: HTMLElement | null = null;
    let hoveredIdx = -1;
    let hoveredRect: DOMRect | null = null;

    for (let i = 0; i < entries.length; i++) {
      const { el, rect } = entries[i]!;
      if (rect.width > 0 && rect.height > 0 && pointInsideRect(x, y, rect)) {
        hoveredEl = el;
        hoveredIdx = i;
        hoveredRect = rect;
        break;
      }
    }

    const cancelCenterDwell = (): void => {
      if (state.dwellTimer !== null) { clearTimeout(state.dwellTimer); state.dwellTimer = null; }
      state.dwellTargetKey = null; state.pendingGroupTarget = null; state.armedGroupTarget = null;
      clearDropGroupHighlight();
    };
    if (!hoveredEl || !hoveredRect || state.refs.includes(hoveredEl.dataset.launcherRef ?? '')) {
      cancelCenterDwell();
      return;
    }

    const hoveredSlot = slotOfElement(hoveredEl);
    if (!hoveredSlot || launcherSlotKey(hoveredSlot) === launcherSlotKey(state.sourceSlot)) {
      return;
    }

    const relX = (x - hoveredRect.left) / hoveredRect.width;
    const edgeRatio = hoveredSlot.kind === 'group' ? GROUP_OUTER_EDGE_RATIO : OUTER_EDGE_RATIO;
    const inCenterZone = relX >= edgeRatio && relX <= 1 - edgeRatio;

    // Center hit-zone: dropping here groups (or joins folder), and dwelling highlights target.
    if (inCenterZone && state.sourceSlot.kind === 'item') {
      const targetKey = launcherSlotKey(hoveredSlot);
      state.pendingGroupTarget = hoveredSlot;
      if (state.dwellTargetKey !== targetKey) {
        if (state.dwellTimer !== null) clearTimeout(state.dwellTimer);
        state.dwellTargetKey = targetKey; state.armedGroupTarget = null;
        clearDropGroupHighlight();
        const targetNode = hoveredEl;
        state.dwellTimer = setTimeout(() => {
          if (drag !== state || state.dwellTargetKey !== targetKey) return;
          state.armedGroupTarget = hoveredSlot; clearDropGroupHighlight();
          highlightedDrop = targetNode; targetNode.classList.add('is-launcher-drop-group');
          const destName = resolveSlotLabel(hoveredSlot);
          const verb = hoveredSlot.kind === 'group' ? tRaw('Move to {folder}', { folder: destName }) : tRaw('New folder with {name}', { name: destName });
          markLauncherDropTarget(targetNode, verb, doc.defaultView);
          state.lift?.caption(verb);
        }, groupDwellMs);
      }
      return;
    }

    // Outer edges: cancel center dwell and preview/commit slot reorder.
    cancelCenterDwell();

    const slots = entries.map((entry) => entry.el);
    const sourceIdx = slots.findIndex((el) => {
      const s = slotOfElement(el);
      return s ? launcherSlotKey(s) === launcherSlotKey(state.sourceSlot) : false;
    });
    if (sourceIdx < 0) return;

    let toIdx = relX < OUTER_EDGE_RATIO ? hoveredIdx : hoveredIdx + 1;
    if (sourceIdx < toIdx) toIdx -= 1;
    toIdx = Math.max(0, Math.min(toIdx, slots.length - 1));
    if (toIdx !== sourceIdx) {
      layout = state.refs.length > 1 ? placeLauncherItems(layout, currentAvailableRefs(), state.refs, {
        anchor: hoveredSlot, after: relX >= OUTER_EDGE_RATIO,
      }) : reorderLauncherSlot(
        layout,
        currentAvailableRefs(),
        launcherSlotKey(state.sourceSlot),
        toIdx,
      );
      const neighbours = slots.slice(Math.min(sourceIdx, toIdx), Math.max(sourceIdx, toIdx) + 1);
      moveCardSlots(neighbours.filter(tile => tile !== state.sourceEl), () => sync());
      state.sourceEl.classList.add('is-launcher-drag-source');
    }
  }

  function moveOntoGrid(state: ActiveDragState, x: number, y: number): void {
    if (!state.inPopoverGroupId) return;
    const destination = gridDropPosition(visibleSlotElements(null), x, y, state.inPopoverGroupId);
    closeGroup({ restoreFocus: false });
    layout = placeLauncherItems(layout, currentAvailableRefs(), state.refs, destination);
    state.inPopoverGroupId = null;
    sync();
  }

  function updatePopoverDragHover(state: ActiveDragState, x: number, y: number): void {
    if (!openPopover || state.inPopoverGroupId !== openPopover.groupId) return;
    if (dragRectCache.outsidePopover(openPopover.popoverEl, x, y)) {
      if (state.popoverExitTimer === null) {
        state.popoverExitTimer = setTimeout(() => {
          if (drag === state && openPopover) moveOntoGrid(state, state.lastX, state.lastY);
          state.popoverExitTimer = null;
        }, popoverExitMs);
      }
      return;
    }

    if (state.popoverExitTimer !== null) {
      clearTimeout(state.popoverExitTimer);
      state.popoverExitTimer = null;
    }

    if (state.sourceSlot.kind !== 'item') return;
    const members = dragRectCache.popoverSlots(openPopover.groupId);
    for (let i = 0; i < members.length; i++) {
      const { el, rect: r } = members[i]!;
      if (state.refs.includes(el.dataset.launcherRef ?? '')) continue;
      if (r.width > 0 && r.height > 0 && pointInsideRect(x, y, r)) {
        const grp = layout.groups.find((g) => g.id === openPopover?.groupId);
        if (!grp) return;
        const fromIdx = grp.items.indexOf(state.sourceSlot.ref);
        const targetRef = el.dataset.launcherRef!;
        if (state.lastReorder === targetRef) return;
        if (fromIdx >= 0 && fromIdx !== grp.items.indexOf(targetRef)) {
          state.lastReorder = targetRef;
          layout = state.refs.length > 1
            ? placeLauncherItems(layout, currentAvailableRefs(), state.refs, { groupId: grp.id, anchor: { kind: 'item', ref: targetRef }, after: fromIdx < grp.items.indexOf(targetRef) })
            : reorderWithinLauncherGroup(layout, grp.id, fromIdx, grp.items.indexOf(targetRef));
          sync();
          state.sourceEl.classList.add('is-launcher-drag-source');
        }
        break;
      }
    }
  }

  function onPointerDown(ev: Event): void {
    clickGuard.clear();
    if (destroyed || carry || !enabled()) return;
    if (isInteractiveControl(ev.target)) return;
    const pt = readPointerEvent(ev);
    if (pt.button !== 0) return;

    if (drag) {
      if (pt.pointerId !== drag.pointerId) abortPointerDrag(true);
      return;
    }
    if ((ev as PointerEvent).isPrimary === false) return;

    const sourceEl = ev.target instanceof Element
      ? ev.target.closest<HTMLElement>('[data-launcher-group], [data-launcher-ref]') : null;
    if (!sourceEl) return;

    const sourceSlot = slotOfElement(sourceEl);
    if (!sourceSlot) return;

    const state = newPointerDrag(pt, sourceEl, sourceSlot, layout, openPopover?.groupId ?? null);

    if (pt.pointerType === 'touch' || pt.pointerType === 'pen') {
      state.holdTimer = setTimeout(() => {
        if (drag === state && !state.lifted) {
          state.holdTimer = null;
          liftPointerDrag(state);
        }
      }, holdMs);
    }

    drag = state;
  }

  function onNativeDragStart(event: DragEvent): void {
    if (drag && event.target instanceof Node && drag.sourceEl.contains(event.target)) event.preventDefault();
  }

  function onPointerMove(ev: Event): void {
    if (!drag || destroyed) return;
    const pt = readPointerEvent(ev);
    if (pt.pointerId !== drag.pointerId) return;

    drag.lastX = pt.clientX;
    drag.lastY = pt.clientY;
    const travel = Math.hypot(pt.clientX - drag.startX, pt.clientY - drag.startY);

    if (!drag.lifted) {
      if (drag.pointerType === 'touch' || drag.pointerType === 'pen') {
        if (travel > TOUCH_HOLD_SLOP_PX) {
          // User scrolled or swiped before hold timer fired.
          abortPointerDrag(false);
        }
        return;
      }
      if (travel > DRAG_SLOP_PX) {
        liftPointerDrag(drag);
      } else {
        return;
      }
    }

    if (ev.cancelable) ev.preventDefault();
    if (travel > DRAG_SLOP_PX) opts.onDragMove?.();
    const state = drag, leave = { clearTimers: () => clearDragTimers(state), announce, clearHighlight: clearDropGroupHighlight };
    if (updateDragOut(state, opts.dragOut, doc.defaultView, pt.clientX, pt.clientY, leave)) return;
    if (updateDropTarget(state, opts.dropTarget, pt.clientX, pt.clientY, () => handOver(state), leave)) return;
    drag.lift?.move(pt.clientX, pt.clientY);

    if (drag.inPopoverGroupId) {
      updatePopoverDragHover(drag, pt.clientX, pt.clientY);
    } else {
      updateMainGridHover(drag, pt.clientX, pt.clientY);
    }
  }

  function onPointerUp(ev: Event): void {
    if (!drag || destroyed) return;
    const pt = readPointerEvent(ev);
    if (pt.pointerId !== drag.pointerId) return;
    const outRef = droppedOutside(drag);
    if (outRef) {
      abortPointerDrag(true);
      opts.dragOut?.drop(outRef);
      return;
    }
    if (drag.onTarget && opts.dropTarget) {
      const taken = handOver(drag);
      if (taken) taken.lift?.finish(opts.dropTarget.release(taken.refs));
      return;
    }

    const state = drag;
    drag = null;
    if (state.lifted && state.inPopoverGroupId && overFolderBackdrop(openPopover?.popoverEl, pt.clientX, pt.clientY)) {
      moveOntoGrid(state, pt.clientX, pt.clientY);
    }
    const armed = state.armedGroupTarget ?? state.pendingGroupTarget;
    const travel = Math.hypot(pt.clientX - state.startX, pt.clientY - state.startY);
    const destination = armed?.kind === 'group' ? groupCardById.get(armed.id)
      : armed?.kind === 'item' ? tileByRef.get(armed.ref) : state.sourceEl;
    cleanupDragUi(state, destination);

    if (!state.lifted) return;
    if ((state.pointerType === 'touch' || state.pointerType === 'pen') && travel <= DRAG_SLOP_PX) {
      if (doc.querySelector('.ctx-menu')) clickGuard.clear();
      else if (opts.onStationaryHold) {
        opts.onStationaryHold(state.sourceSlot.kind === 'group' ? `group:${state.sourceSlot.id}` : state.sourceSlot.ref, state.sourceEl, { x: pt.clientX, y: pt.clientY });
        clickGuard.armStationaryHold(state.sourceEl);
      }
      return;
    }

    if (armed && state.sourceSlot.kind === 'item') {
      const draggedRef = state.sourceSlot.ref;
      if (armed.kind === 'group') {
        const next = state.refs.length > 1 ? placeLauncherItems(layout, currentAvailableRefs(), state.refs, { groupId: armed.id })
          : addItemToLauncherGroup(layout, currentAvailableRefs(), draggedRef, armed.id);
        commitLayout(next, true);
        openGroup(armed.id, { editName: true });
        return;
      }
      if (armed.kind === 'item' && armed.ref !== draggedRef) {
        if (state.refs.length > 1) {
          groupItems([armed.ref, ...state.refs], { open: true, editName: true });
          return;
        }
        const existingIds = new Set(layout.groups.map((g) => g.id));
        const next = createLauncherGroup(layout, currentAvailableRefs(), draggedRef, armed.ref, { name: tr('Folder') });
        const created = next.groups.find((g) => !existingIds.has(g.id));
        commitLayout(next, true);
        if (created) openGroup(created.id, { editName: true });
        return;
      }
    }

    commitLayout(layout, true);
  }

  function onPointerCancel(ev: Event): void {
    if (!drag) return;
    const pt = readPointerEvent(ev);
    if (pt.pointerId !== drag.pointerId) return;
    abortPointerDrag(true);
  }

  function onGridClickCapture(ev: MouseEvent): void {
    if (clickGuard.shouldSwallow(ev)) { ev.preventDefault(); ev.stopPropagation(); return; }

    if (carry) {
      ev.preventDefault();
      ev.stopPropagation();
      stopCarryMode(false);
      return;
    }

    const target = ev.target instanceof Element ? ev.target : null;
    const groupCard = target?.closest<HTMLElement>('[data-launcher-group]');
    if (groupCard?.dataset.launcherGroup) {
      ev.preventDefault();
      openGroup(groupCard.dataset.launcherGroup, { triggerEl: groupCard });
    }
  }

  // ─── Context Menu Builders & Dispatch ───────────────────────────────────────

  function buildLauncherMenuItems(ref: string): LauncherMenuItem[] {
    sync();
    const parsed = parseRefToSlot(ref);
    if (!parsed) return [];
    const mk = (id: string, label: string, iconName: LauncherMenuItem['iconName']): LauncherMenuItem => ({
      id, label, iconName, iconHtml: icon(iconName, { size: 16 }),
    });
    if (parsed.slot.kind === 'group') {
      return [
        mk('launcher:rename-group', tr('Rename folder'), 'pen'),
        mk('launcher:carry', tr('Move folder'), 'move4'),
        mk('launcher:ungroup', tr('Ungroup folder'), 'close'),
      ];
    }
    const items: LauncherMenuItem[] = [mk('launcher:carry', tr('Move or group'), 'move4')];
    if (parsed.groupId) items.push(mk('launcher:remove-from-group', tr('Remove from folder'), 'folder'));
    else if (lastResolved.length >= 2) items.push(mk('launcher:group-neighbor', tr('Group with neighbor'), 'folderPlus'));
    for (const grp of layout.groups) {
      if (grp.id !== parsed.groupId) items.push(mk(`launcher:move-to-group:${grp.id}`, `${tr('Move to')} ${grp.name}`, 'folder'));
    }
    return items;
  }

  function handleMenuAction(actionId: string, ref?: string | null): boolean {
    if (!ref || !actionId.startsWith('launcher:')) return false;
    const parsed = parseRefToSlot(ref);
    if (!parsed) return false;

    if (actionId === 'launcher:carry') {
      return startCarryMode(ref);
    }
    if (actionId === 'launcher:rename-group' && parsed.slot.kind === 'group') {
      return openGroup(parsed.slot.id, { editName: true });
    }
    if (actionId === 'launcher:ungroup' && parsed.slot.kind === 'group') {
      if (openPopover?.groupId === parsed.slot.id) closeGroup({ restoreFocus: false });
      commitLayout(dissolveLauncherGroup(layout, parsed.slot.id), true);
      return true;
    }
    if (actionId === 'launcher:group-neighbor' && parsed.slot.kind === 'item') {
      return groupItemWithNeighbor(parsed.slot.ref);
    }
    if (actionId === 'launcher:remove-from-group' && parsed.slot.kind === 'item') {
      commitLayout(
        removeItemFromLauncherGroup(layout, currentAvailableRefs(), parsed.slot.ref),
        true,
      );
      focusSlotElement(parsed.slot);
      return true;
    }
    if (actionId.startsWith('launcher:move-to-group:') && parsed.slot.kind === 'item') {
      const targetGroupId = actionId.slice('launcher:move-to-group:'.length);
      commitLayout(
        addItemToLauncherGroup(layout, currentAvailableRefs(), parsed.slot.ref, targetGroupId),
        true,
      );
      return true;
    }
    return false;
  }

  function restoreFlatDom(): void {
    abortPointerDrag(false);
    if (carry) {
      carry.hudEl.remove();
      carry = null;
      applyCarryHighlight();
    }
    const hadOpen = openPopover !== null;
    closeGroup({ restoreFocus: false });
    if (groupCardById.size === 0 && !hadOpen) return;
    harvestDomTiles();
    for (const card of groupCardById.values()) {
      card.remove();
    }
    groupCardById.clear();
    const trailingExtras: HTMLElement[] = [];
    for (const child of [...gridEl.children]) {
      if (
        child instanceof HTMLElement &&
        !child.dataset.launcherRef &&
        !child.dataset.launcherGroup
      ) {
        trailingExtras.push(child);
      }
    }
    for (const tile of tileByRef.values()) tile.classList.add('is-in');
    gridEl.append(...tileByRef.values(), ...trailingExtras);
  }

  // ─── Wire Listeners & Initial Sync ──────────────────────────────────────────

  const onViewportChange = (): void => { if (drag?.lifted) invalidateDragRectCache(); };
  const onOrientationChange = (): void => { if (drag && (drag.pointerType === 'touch' || drag.pointerType === 'pen')) abortPointerDrag(true); };
  gridEl.addEventListener('pointerdown', onPointerDown);
  gridEl.addEventListener('keydown', onContainerKeyDown);
  gridEl.addEventListener('click', onGridClickCapture, true);
  doc.addEventListener('dragstart', onNativeDragStart);
  doc.addEventListener('pointermove', onPointerMove);
  doc.addEventListener('pointerup', onPointerUp);
  doc.addEventListener('pointercancel', onPointerCancel);
  doc.addEventListener('keydown', onDocumentKeyDown, true);
  doc.addEventListener('scroll', onViewportChange, { capture: true, passive: true });
  doc.defaultView?.addEventListener('resize', onViewportChange, { passive: true });
  doc.defaultView?.addEventListener('orientationchange', onOrientationChange);

  function harvest(): void {
    harvestDomTiles();
    lastResolved = resolveLauncherGrid(layout, currentAvailableRefs(), currentHiddenRefs());
  }

  if (enabled() && (layout.order.length > 0 || layout.groups.length > 0)) {
    sync();
  } else {
    harvest();
  }

  return {
    sync,
    harvest,
    refreshPreviews,
    restoreFlatDom,
    hasPersonalOrder: () => layout.order.length > 0 || layout.groups.length > 0,
    getLayout: () => normalizeLauncherLayout(layout),
    setLayout(next) {
      layout = normalizeLauncherLayout(next);
      sync();
    },
    groupItems,
    openGroup,
    closeGroup,
    getOpenGroupId: () => openPopover?.groupId ?? null,
    startCarryMode,
    cancelCarryMode,
    isCarrying: () => carry !== null,
    getCarriedRef: () => {
      if (!carry) return null;
      return carry.slot.kind === 'item' ? carry.slot.ref : `group:${carry.slot.id}`;
    },
    handleGamepadButton,
    buildLauncherMenuItems,
    handleMenuAction,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clickGuard.clear();
      abortPointerDrag(false);
      if (carry) {
        carry.hudEl.remove();
        carry = null;
      }
      closeGroup({ restoreFocus: false });
      gridEl.removeEventListener('pointerdown', onPointerDown);
      gridEl.removeEventListener('keydown', onContainerKeyDown);
      gridEl.removeEventListener('click', onGridClickCapture, true);
      doc.removeEventListener('dragstart', onNativeDragStart);
      doc.removeEventListener('pointermove', onPointerMove);
      doc.removeEventListener('pointerup', onPointerUp);
      doc.removeEventListener('pointercancel', onPointerCancel);
      doc.removeEventListener('keydown', onDocumentKeyDown, true);
      doc.removeEventListener('scroll', onViewportChange, true);
      doc.defaultView?.removeEventListener('resize', onViewportChange);
      doc.defaultView?.removeEventListener('orientationchange', onOrientationChange);
      liveRegion.remove();
    },
  };
}
