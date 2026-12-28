// SPDX-License-Identifier: MPL-2.0
/**
 * Cards dragged onto the Projects tab. A tool card becomes a saved session and an
 * asset card becomes a reference in a project folder. Holding a card over the tab
 * opens Projects with the card still in hand, so it can go into one folder.
 *
 * The tools grid drags with pointer events and the Assets grid with the system
 * drag, so the tab answers both here and each grid keeps the drag it has.
 */
import { announce } from '../a11y.ts';
import { projectsTabRect, visibleViewTab } from '../components/view-toggle.ts';
import { createFolderStore, type FolderHost } from '../folders.ts';
import { t, tRaw } from '../i18n.ts';
import { planCopies } from './plan-copies.ts';
import { acceptActiveBrowseDrop, rejectActiveBrowseDrop, setActiveBrowseDragVerb } from './card-drag-motion.ts';
import { clearPlayState, playHaptic, setPlayState } from './shell-play.ts';
import { showUndoToast } from './undo-toast.ts';

export const TAB_HOLD_MS = 700;
const FOLDER_HOLD_MS = 650;
const PROJECTS_HASH = '#/p';
const FOLDER_TARGETS = '.folder-tile[data-kind="folder"][data-ref], [data-drop-folder], .projects-crumbs [data-open-folder-nav]';

/** What this module asks of the host. Callers pass their own wider host, typed for their own needs. */
export interface ProjectsDropHost extends Omit<FolderHost, 'state'> {
  state: {
    list(): Promise<ReadonlyArray<{ slot: string; label?: string | undefined }>>;
    save(slot: string, data: Record<string, unknown>, picture?: null): Promise<void>;
    delete(slot: string): Promise<void>;
  };
}

export interface ToolCard { id: string; name: string; seed?: Record<string, unknown> }

/** A name that is taken gets the next free number, starting at 2. */
export function freeNames(names: readonly string[], taken: Iterable<string>): string[] {
  const used = new Set(taken);
  return names.map((name) => {
    let label = name;
    for (let n = 2; used.has(label); n++) label = `${name} ${n}`;
    used.add(label);
    return label;
  });
}

/** One session per card, in card order, each with a slot and a name of its own. */
export function planToolSessions(cards: readonly ToolCard[], taken: Iterable<string>, stamp: number) {
  const slots = planCopies(cards.map((card) => ({ id: card.id, n: 1 })), (id) => id, stamp);
  const labels = freeNames(cards.map((card) => card.name), taken);
  return cards.map((card, i) => ({ slot: slots[i]!.slot, data: { ...card.seed, __toolId: card.id, __label: labels[i]! } }));
}

/** The folder a Projects element stands for: an id, null for the top, undefined for none. */
export function folderOfTarget(el: Element | null): string | null | undefined {
  const hit = el?.closest<HTMLElement>(FOLDER_TARGETS);
  if (!hit) return undefined;
  const raw = hit.dataset.ref ?? hit.dataset.dropFolder ?? hit.dataset.openFolderNav ?? '';
  if (raw === '__templates__') return undefined;
  const top = raw === '' || raw === '__root__' || raw === '__uncategorised__' || raw === '__uncat__';
  return top ? (hit.matches('.folder-tile') ? undefined : null) : raw;
}

/** The device folder open in Projects, or null at the top and in a shared project. */
export function openFolderOfHash(hash: string): string | null {
  const [path = '', query = ''] = hash.split('?');
  if (!path.startsWith('#/p/') || new URLSearchParams(query).has('team')) return null;
  const id = decodeURIComponent(path.slice(4));
  return id && !id.startsWith('__') ? id : null;
}

let refreshProjects: (() => void) | null = null;
/** Projects lends its repaint while it is mounted, so an addition shows at once. */
export function setProjectsRefresh(refresh: (() => void) | null): void { refreshProjects = refresh; }

async function usableFolder(host: ProjectsDropHost, folderId: string | null): Promise<string | null> {
  if (!folderId) return null;
  const folder = await createFolderStore(host).get(folderId);
  return folder && !folder.link ? folderId : null;
}

function added(message: string, undo: () => Promise<void>, openHref = PROJECTS_HASH): void {
  refreshProjects?.();
  announce(message);
  showUndoToast({
    message,
    undo: async () => { await undo(); refreshProjects?.(); },
    acceptLabel: t('Open'),
    onAccept: () => { if (window.location.hash !== openHref) window.location.hash = openHref; },
  });
}

function rejectToast(message: string): void {
  rejectActiveBrowseDrop();
  announce(message, { assertive: true });
  showUndoToast({
    message,
    actionLabel: t('Dismiss'),
    undo: () => {},
    duration: 4000,
  });
}

function targetFolderName(el: HTMLElement | null): string {
  const title = el?.querySelector('.tile-title')?.textContent?.trim() || el?.textContent?.trim();
  if (title) return title;
  const openHead = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.projects-head h2')?.textContent?.trim() : '';
  return openHead || t('Folder');
}

/** Save one session per tool card. A linked folder cannot hold one, so those go to the top. */
export async function addToolSessions(on: object, cards: readonly ToolCard[], folderId: string | null = null): Promise<string[]> {
  if (!cards.length) return [];
  const host = on as ProjectsDropHost;
  const store = createFolderStore(host);
  const dest = await usableFolder(host, folderId);
  const rows = await host.state.list().catch(() => []);
  const plan = planToolSessions(cards, rows.flatMap((row) => (row.label ? [row.label] : [])), Date.now());
  for (const item of plan) {
    await host.state.save(item.slot, item.data, null);
    if (dest) await store.moveItem(item.slot, dest, 'session');
  }
  const slots = plan.map((item) => item.slot);
  const destFolder = dest ? await store.get(dest) : null;
  const openHref = dest ? `${PROJECTS_HASH}/${encodeURIComponent(dest)}` : PROJECTS_HASH;
  const msg = destFolder
    ? (plan.length === 1
      ? tRaw('Added “{name}” to {folder}', { name: String(plan[0]!.data.__label || cards[0]!.name), folder: destFolder.name })
      : tRaw('{n} sessions added to {folder}', { n: plan.length, folder: destFolder.name }))
    : (plan.length === 1 ? t('1 session added to Projects') : tRaw('{n} sessions added to Projects', { n: plan.length }));
  added(msg, async () => {
    for (const slot of slots) {
      if (dest) await store.removeItem(dest, slot).catch(() => {});
      await host.state.delete(slot).catch(() => {});
    }
  }, openHref);
  return slots;
}

/** File asset references in a device folder. The files stay in Assets. */
export async function addAssetLinks(on: object, ids: readonly string[], folderId: string): Promise<number> {
  const store = createFolderStore(on as ProjectsDropHost);
  const before = new Set((await store.get(folderId))?.items.map((item) => item.ref));
  const fresh = [...new Set(ids)].filter((id) => !before.has(id));
  for (const id of fresh) await store.addItem(folderId, { type: 'image', ref: id });
  if (!fresh.length) { announce(t('Already in this project')); return 0; }
  const folder = await store.get(folderId);
  const openHref = `${PROJECTS_HASH}/${encodeURIComponent(folderId)}`;
  const msg = folder
    ? (fresh.length === 1 ? tRaw('1 asset added to {folder}', { folder: folder.name }) : tRaw('{n} assets added to {folder}', { n: fresh.length, folder: folder.name }))
    : (fresh.length === 1 ? t('1 asset added to the project') : tRaw('{n} assets added to the project', { n: fresh.length }));
  added(msg, async () => {
    for (const id of fresh) await store.removeItem(folderId, id).catch(() => {});
  }, openHref);
  return fresh.length;
}

const withinRect = (box: DOMRectReadOnly, x: number, y: number, pad = 4): boolean =>
  box.width > 0 && x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;

let cachedProjectsTab: { el: HTMLElement; rect: DOMRect; at: number } | null = null;
let projectsTabWatchWired = false;
function clearProjectsTabCache(): void { cachedProjectsTab = null; }
function readProjectsTab(): { el: HTMLElement; rect: DOMRect } | null {
  if (!projectsTabWatchWired && typeof window !== 'undefined' && typeof document !== 'undefined') {
    projectsTabWatchWired = true;
    const clearOpts = { capture: true, passive: true } as const;
    window.addEventListener('resize', clearProjectsTabCache, { passive: true });
    window.addEventListener('hashchange', clearProjectsTabCache);
    document.addEventListener('scroll', clearProjectsTabCache, clearOpts);
    document.addEventListener('pointerdown', clearProjectsTabCache, clearOpts);
    document.addEventListener('dragstart', clearProjectsTabCache, clearOpts);
    document.addEventListener('dragend', clearProjectsTabCache, clearOpts);
  }
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (
    cachedProjectsTab?.el.isConnected &&
    !cachedProjectsTab.el.closest('[hidden], [inert]') &&
    document.documentElement.dataset.nativeViewTabs !== 'ios' &&
    now - cachedProjectsTab.at < 150
  ) {
    return cachedProjectsTab;
  }
  const el = visibleViewTab('projects');
  if (!el) { cachedProjectsTab = null; return null; }
  const rect = projectsTabRect(el);
  if (rect.width <= 0) { cachedProjectsTab = null; return null; }
  cachedProjectsTab = { el, rect, at: now };
  return cachedProjectsTab;
}

let litTab: HTMLElement | null = null;
/** The tab takes the same ring a folder takes. Its jelly form lives in a shadow root, so the ring is set inline. */
function lightTab(tab: HTMLElement | null): void {
  if (litTab === tab) return;
  if (litTab) {
    litTab.removeAttribute('data-drop-over');
    clearPlayState(litTab);
    litTab.style.removeProperty('box-shadow');
  }
  litTab = tab;
  if (!tab) return;
  tab.setAttribute('data-drop-over', '');
  setPlayState(tab, 'valid-target', { label: t('Add to Projects') });
  playHaptic('target');
  if (tab.getRootNode() instanceof ShadowRoot) tab.style.setProperty('box-shadow', 'var(--ring-focus-strong)');
}

/** The ghost card a drag already shows (lib/card-drag-motion.ts liftCard). */
export interface CarriedLift {
  caption(text: string | null): void;
  move(x: number, y: number, beside?: { top: number; bottom: number }): void;
  finish(destination?: HTMLElement | null): void;
}
export interface Carry { refs: string[]; lift: CarriedLift | null; pointerId: number }

/**
 * A pointer drag answers to the Projects tab through this. `drop` receives the
 * cards and the folder they were released on (null for the top of Projects).
 */
export function createProjectsTabDrop(
  drop: (refs: string[], folderId: string | null) => void,
  hooks?: { onCancel?: (refs: string[], originHash: string) => void },
) {
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  const disarm = (): void => { clearTimeout(holdTimer); holdTimer = undefined; };

  function carry(held: Carry): void {
    const origin = window.location.hash;
    let folderTimer: ReturnType<typeof setTimeout> | undefined;
    let over: HTMLElement | null = null;
    const hover = (el: HTMLElement | null): void => {
      if (over === el) return;
      if (over) {
        over.classList.remove('is-drop');
        clearPlayState(over);
      }
      clearTimeout(folderTimer);
      over = el;
      const id = folderOfTarget(el);
      if (!el || id === undefined) {
        over = null;
        held.lift?.caption(t('Drop on a folder, or anywhere for the top of Projects'));
        return;
      }
      el.classList.add('is-drop');
      const verb = id ? t('Add to {folder}', { folder: targetFolderName(el) }) : t('Add to Projects');
      setPlayState(el, 'valid-target', { label: verb });
      playHaptic('target');
      held.lift?.caption(verb);
      folderTimer = setTimeout(() => { window.location.hash = id ? `${PROJECTS_HASH}/${encodeURIComponent(id)}` : PROJECTS_HASH; }, FOLDER_HOLD_MS);
    };
    const end = (): void => {
      hover(null);
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onCancel, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('orientationchange', onRotate);
    };
    const targetAt = (x: number, y: number): HTMLElement | null =>
      document.elementsFromPoint(x, y).map((el) => el.closest<HTMLElement>(FOLDER_TARGETS)).find((el) => el && folderOfTarget(el) !== undefined) ?? null;
    const onMove = (event: PointerEvent): void => {
      if (event.pointerId !== held.pointerId) return;
      event.preventDefault();
      // The card trails the pointer, so the folder under the pointer stays in view.
      held.lift?.move(event.clientX, event.clientY);
      hover(targetAt(event.clientX, event.clientY));
    };
    const onUp = (event: PointerEvent): void => {
      if (event.pointerId !== held.pointerId) return;
      const target = over;
      const folder = folderOfTarget(target);
      end();
      held.lift?.finish(target);
      drop(held.refs, folder === undefined ? openFolderOfHash(window.location.hash) : folder);
    };
    const cancel = (): void => {
      end();
      held.lift?.finish();
      // Record return focus before hashchange triggers gallery remount.
      hooks?.onCancel?.(held.refs, origin);
      if (window.location.hash !== origin) window.location.hash = origin;
    };
    const onCancel = (event: PointerEvent): void => { if (event.pointerId === held.pointerId) cancel(); };
    const onRotate = (): void => { cancel(); };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onCancel, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('orientationchange', onRotate);
    held.lift?.caption(t('Drop on a folder, or anywhere for the top of Projects'));
    announce(t('Projects opened. Drop on a folder, or press Escape to go back.'));
    window.location.hash = PROJECTS_HASH;
  }

  return {
    /** A lifted card moved. Returns what releasing here does and where the tab is, or null away from the tab.
     *  `take` hands the drag over once the card has been held on the tab. */
    hover(count: number, x: number, y: number, take: () => Carry | null): { label: string; beside: { top: number; bottom: number } } | null {
      const hit = readProjectsTab();
      if (!hit || !withinRect(hit.rect, x, y)) { this.leave(); return null; }
      lightTab(hit.el);
      holdTimer ??= setTimeout(() => {
        holdTimer = undefined;
        const held = take();
        lightTab(null);
        if (held) carry(held);
      }, TAB_HOLD_MS);
      return { label: count === 1 ? t('Drop to add a session to Projects') : tRaw('Drop to add {n} sessions to Projects', { n: count }), beside: hit.rect };
    },
    leave(): void { disarm(); lightTab(null); },
    /** Released on the tab: the cards go to the top of Projects. Returns the tab, for the card to fly to. */
    release(refs: string[]): HTMLElement | null {
      const tab = litTab;
      this.leave();
      drop(refs, null);
      return tab;
    },
  };
}

const ASSET_TYPE = 'text/lolly-asset';
export const ASSETS_TYPE = 'text/lolly-assets';

/** The asset ids a system drag carries: the whole selection when one was dragged. */
export function draggedAssetIds(transfer: DataTransfer | null): string[] {
  if (!transfer) return [];
  try {
    const many: unknown = JSON.parse(transfer.getData(ASSETS_TYPE) || '[]');
    if (Array.isArray(many) && many.length && many.every((id) => typeof id === 'string')) return many as string[];
  } catch { /* One id is the fallback below. */ }
  const one = transfer.getData(ASSET_TYPE);
  return one ? [one] : [];
}

const carriesAsset = (event: DragEvent): boolean => !!event.dataTransfer?.types.includes(ASSET_TYPE);

/**
 * Assets drags with the system drag, so the tab listens for it on the document.
 * Releasing on the tab asks which project. Holding there opens Projects, where the
 * folders take the drop themselves; a drag that ends there with no drop goes back.
 */
export function wireAssetTabDrop(choose: (ids: string[]) => void, signal: AbortSignal): void {
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  const disarm = (): void => { clearTimeout(holdTimer); holdTimer = undefined; clearProjectsTabCache(); lightTab(null); };
  const tabAt = (event: DragEvent): HTMLElement | null => {
    const hit = carriesAsset(event) ? readProjectsTab() : null;
    return hit && withinRect(hit.rect, event.clientX, event.clientY) ? hit.el : null;
  };
  const spring = (): void => {
    const origin = window.location.hash;
    disarm();
    // The page hears no pointer while a system drag runs, so the first move after it,
    // with no drop before, means the drag was let go or cancelled.
    const settled = new AbortController();
    const back = (): void => { settled.abort(); if (window.location.hash.startsWith(PROJECTS_HASH)) window.location.hash = origin; };
    document.addEventListener('drop', () => settled.abort(), { capture: true, signal: settled.signal });
    document.addEventListener('pointermove', back, { capture: true, signal: settled.signal });
    announce(t('Projects opened. Drop on a folder, or press Escape to go back.'));
    window.location.hash = PROJECTS_HASH;
  };
  document.addEventListener('dragover', (event) => {
    const tab = tabAt(event);
    if (!tab) { if (holdTimer || litTab) disarm(); return; }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    lightTab(tab);
    // The browser can keep a system drag alive across navigation. A touch carry
    // belongs to its mounted view, so keep the chooser available until release.
    if (event.isTrusted) holdTimer ??= setTimeout(spring, TAB_HOLD_MS);
  }, { capture: true, signal });
  document.addEventListener('drop', (event) => {
    if (!tabAt(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const ids = draggedAssetIds(event.dataTransfer);
    disarm();
    if (ids.length) choose(ids);
  }, { capture: true, signal });
  document.addEventListener('dragend', disarm, { capture: true, signal });
  signal.addEventListener('abort', disarm);
}

/**
 * In Projects, an asset dropped on a device folder is filed there as a reference.
 * Dropped on the open folder's own page, the asset goes into that folder.
 */
export function wireAssetFolderDrops(root: HTMLElement, on: object, openFolder: () => string | null, signal: AbortSignal): void {
  const host = on as ProjectsDropHost;
  let lit: HTMLElement | null = null;
  const light = (el: HTMLElement | null): void => {
    if (lit === el) return;
    lit?.classList.remove('is-drop');
    lit = el;
    el?.classList.add('is-drop');
  };
  const destOf = (event: DragEvent): { el: HTMLElement | null; folder: string | null } => {
    const el = (event.target as Element | null)?.closest<HTMLElement>(FOLDER_TARGETS) ?? null;
    const folder = folderOfTarget(el);
    return folder ? { el, folder } : { el: null, folder: openFolder() };
  };
  root.addEventListener('dragover', (event) => {
    if (!carriesAsset(event)) return;
    const dest = destOf(event);
    light(dest.el);
    if (!dest.folder) {
      setActiveBrowseDragVerb(null);
      return;
    }
    setActiveBrowseDragVerb(t('Add to {folder}', { folder: targetFolderName(dest.el) }));
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }, { capture: true, signal });
  root.addEventListener('dragleave', (event) => {
    if (!root.contains(event.relatedTarget as Node | null)) {
      light(null);
      setActiveBrowseDragVerb(null);
    }
  }, { capture: true, signal });
  root.addEventListener('drop', (event) => {
    if (!carriesAsset(event)) return;
    const dest = destOf(event);
    light(null);
    setActiveBrowseDragVerb(null);
    event.preventDefault();
    event.stopPropagation();
    const ids = draggedAssetIds(event.dataTransfer);
    if (!dest.folder) {
      rejectToast(t('Drop onto a project folder to add this asset'));
      return;
    }
    acceptActiveBrowseDrop(dest.el);
    void usableFolder(host, dest.folder).then((folder) => {
      if (!folder) {
        rejectToast(t('Shared projects take copies. Use Add to project in Assets.'));
        return;
      }
      return addAssetLinks(host, ids, folder);
    });
  }, { capture: true, signal });
  signal.addEventListener('abort', () => light(null));
}
