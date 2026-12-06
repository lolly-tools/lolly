// SPDX-License-Identifier: MPL-2.0
/**
 * The assets shelf: the asset picker kept beside the work.
 *
 * In a tool the picker is a dialog that fills one slot and goes away. The shelf is
 * the same picker (views/picker.ts, the same sources, filters and rights rules) in a
 * window that stays: floating over the app, or docked in the right-hand column
 * (lib/dock-window.ts, panel `assets`). Choosing a tile hands the asset to whatever
 * is open (lib/asset-placer.ts): Lolly Design places it on the canvas, an ordinary
 * tool fills an asset input. A tile also drags onto a slot or the canvas.
 *
 * Desktop only. On a phone the picker's own sheet is the way to an asset, so
 * `openAssetsShelf` answers false there and the caller keeps its route.
 */
import '../styles/parts/assets-shelf.css';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { editNestedTool, placeAsset } from '../lib/asset-placer.ts';
import { createDockWindow, type DockWindow } from '../lib/dock-window.ts';
import { getHostRef } from '../lib/host-ref.ts';
import { icon } from '../lib/icons.ts';
import { t } from '../i18n.ts';

export const ASSETS_SHELF_STORAGE_KEY = 'lolly:assetsShelf';
/** Whether the shelf lists by name, not by picture: a chrome preference, kept on this device. */
export const ASSETS_SHELF_LIST_KEY = 'lolly:assetsShelfList';
const MOBILE_MQ = '(max-width: 640px)';

interface ShelfPickerOpts {
  embed: HTMLElement;
  signal: AbortSignal;
  type: 'image';
  motion: boolean;
  allowUpload: boolean;
  editTool(toolUrl: string, mode?: 'insert' | 'edit'): Promise<AssetRef | null>;
  collect: {
    assetsOnly: boolean;
    shelfMode: boolean;
    folderName: string;
    onAsset(ref: AssetRef): Promise<{ ok: boolean; label?: string }>;
    onSession(slot: string): Promise<boolean>;
    onOpenTool(toolId: string): void;
    onQuickAddTool(toolId: string): Promise<boolean>;
  };
}

/** The seams a test replaces. */
export const assetsShelfSeams = {
  isMobile: (): boolean =>
    typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia(MOBILE_MQ).matches,
  host: (): HostV1 | null => getHostRef(),
  /** The host's own pick loads the picker (bridge/index.ts), the whole asset browser, when the shelf first opens. */
  openPicker: (host: HostV1, opts: ShelfPickerOpts): Promise<unknown> => {
    // The tool-facing pick names fewer options than the web picker reads (its frame, its
    // stay-open mode, the web-only `image` kind), so those ride along as plain extras.
    const extras: Record<string, unknown> = { ...opts };
    return host.assets.pick(Object.assign({ allowUpload: opts.allowUpload }, extras));
  },
  place: (ref: AssetRef) => placeAsset(ref),
  editTool: (toolUrl: string, mode: 'insert' | 'edit' = 'insert') => editNestedTool(toolUrl, mode),
};

let win: DockWindow | null = null;
let ending: AbortController | null = null;
const watchers = new Set<() => void>();
const changed = (): void => { for (const fn of [...watchers]) fn(); };

/** Hear when the shelf opens or closes, to keep a button's pressed state true. */
export function onAssetsShelfChange(fn: () => void): () => void {
  watchers.add(fn);
  return () => { watchers.delete(fn); };
}

/**
 * A header button that opens and closes the shelf. It wears `aria-pressed` while
 * the shelf is open, and lets go of its listener once it has left the page.
 */
export function createAssetsShelfButton(opts: { className: string }): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = opts.className;
  button.dataset.assetsShelf = '';
  button.setAttribute('aria-label', t('Assets'));
  button.setAttribute('data-tip', t('Assets'));
  // A registry glyph (lib/icons.ts): fixed markup, never text from a document.
  button.innerHTML = icon('photos');
  let seen = false;
  const sync = (): void => {
    if (button.isConnected) seen = true;
    else if (seen) { off(); return; }
    button.setAttribute('aria-pressed', String(isAssetsShelfOpen()));
  };
  const off = onAssetsShelfChange(sync);
  button.addEventListener('click', () => { toggleAssetsShelf(); });
  sync();
  return button;
}

function mountPicker(host: HostV1, frame: DockWindow): void {
  ending?.abort();
  ending = new AbortController();
  void assetsShelfSeams.openPicker(host, {
    embed: frame.body,
    signal: ending.signal,
    // What can be placed on a canvas or in a picture slot: pictures, and the moving ones.
    type: 'image',
    motion: true,
    allowUpload: true,
    editTool: (url, mode) => assetsShelfSeams.editTool(url, mode),
    // The picker's stay-open mode: each choice is handed on and the shelf remains.
    collect: {
      assetsOnly: false,
      shelfMode: true,
      folderName: t('Assets'),
      onAsset: async (ref) => assetsShelfSeams.place(ref),
      onSession: async () => false,
      onOpenTool: () => {},
      onQuickAddTool: async () => false,
    },
  }).catch(() => { /* the picker reports its own failures */ });
}

const listPreferred = (): boolean => {
  try { return localStorage.getItem(ASSETS_SHELF_LIST_KEY) === '1'; } catch { return false; }
};

/** The header button that turns the tiles into rows, for people who find an asset by its name. */
function listToggle(frame: DockWindow): HTMLButtonElement {
  const button = frame.button('list', icon('menuLines'), t('List'));
  const apply = (on: boolean): void => {
    frame.el.classList.toggle('is-list', on);
    button.setAttribute('aria-pressed', String(on));
  };
  button.addEventListener('click', () => {
    const on = !frame.el.classList.contains('is-list');
    apply(on);
    try { localStorage.setItem(ASSETS_SHELF_LIST_KEY, on ? '1' : '0'); } catch { /* private mode */ }
  });
  apply(listPreferred());
  return button;
}

/** Open the shelf, or bring it forward. False on a phone, or before the host exists. */
export function openAssetsShelf(): boolean {
  if (assetsShelfSeams.isMobile()) return false;
  const host = assetsShelfSeams.host();
  if (!host) return false;
  win ??= createDockWindow({
    panelId: 'assets',
    className: 'assets-shelf',
    storageKey: ASSETS_SHELF_STORAGE_KEY,
    dockIcon: () => icon('photos'),
    dockLabel: () => t('Assets'),
    closeLabel: () => t('Close'),
    defaultSize: { w: 400, h: 600 },
    isMobile: () => assetsShelfSeams.isMobile(),
    onClosed: () => { ending?.abort(); ending = null; changed(); },
  });
  if (!win.tools.querySelector('[data-docs-act="list"]')) win.tools.append(listToggle(win));
  win.title.textContent = t('Assets');
  win.el.setAttribute('aria-label', t('Assets'));
  const wasOpen = win.isOpen();
  win.reveal();
  if (!wasOpen) { mountPicker(host, win); changed(); }
  return true;
}

export function closeAssetsShelf(): void { win?.close(); }
export function isAssetsShelfOpen(): boolean { return !!win?.isOpen(); }
/** Open when closed, close when open. False when the shelf is not offered here. */
export function toggleAssetsShelf(): boolean {
  if (isAssetsShelfOpen()) { closeAssetsShelf(); return true; }
  return openAssetsShelf();
}
