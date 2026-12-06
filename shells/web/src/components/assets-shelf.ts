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
import { placeAsset } from '../lib/asset-placer.ts';
import { createDockWindow, type DockWindow } from '../lib/dock-window.ts';
import { getHostRef } from '../lib/host-ref.ts';
import { icon } from '../lib/icons.ts';
import { t } from '../i18n.ts';

export const ASSETS_SHELF_STORAGE_KEY = 'lolly:assetsShelf';
const MOBILE_MQ = '(max-width: 640px)';

interface ShelfPickerOpts {
  embed: HTMLElement;
  signal: AbortSignal;
  type: 'image';
  motion: boolean;
  allowUpload: boolean;
  collect: {
    assetsOnly: boolean;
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
};

let win: DockWindow | null = null;
let ending: AbortController | null = null;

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
    // The picker's stay-open mode: each choice is handed on and the shelf remains.
    collect: {
      assetsOnly: true,
      folderName: t('Assets'),
      onAsset: async (ref) => assetsShelfSeams.place(ref),
      onSession: async () => false,
      onOpenTool: () => {},
      onQuickAddTool: async () => false,
    },
  }).catch(() => { /* the picker reports its own failures */ });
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
    onClosed: () => { ending?.abort(); ending = null; },
  });
  win.title.textContent = t('Assets');
  win.el.setAttribute('aria-label', t('Assets'));
  const wasOpen = win.isOpen();
  win.reveal();
  if (!wasOpen) mountPicker(host, win);
  return true;
}

export function closeAssetsShelf(): void { win?.close(); }
export function isAssetsShelfOpen(): boolean { return !!win?.isOpen(); }
/** Open when closed, close when open. False when the shelf is not offered here. */
export function toggleAssetsShelf(): boolean {
  if (isAssetsShelfOpen()) { closeAssetsShelf(); return true; }
  return openAssetsShelf();
}
