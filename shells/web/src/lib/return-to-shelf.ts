// SPDX-License-Identifier: MPL-2.0
/**
 * Shared notice and Design handoff when a tool or utility saves a reusable output to Assets.
 *
 * One line where the work happened: what was saved, and Use in Design when Design can
 * place that kind of asset. Built strictly with DOM nodes and textContent.
 */
import '../styles/parts/return-to-shelf.css';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { announce } from '../a11y.ts';
import { t, tRaw } from '../i18n.ts';
import { navigateTo } from '../nav.ts';
import { canPlaceAsset, placeAsset } from './asset-placer.ts';
import { recordRecentAsset } from './picker-memory.ts';

const DESIGN_PLACEABLE_TYPES = new Set(['raster', 'vector', 'video', 'audio', 'lottie']);

export type BlobAssetSaver = (host: HostV1, file: File) => Promise<AssetRef>;

let registeredSaver: BlobAssetSaver | null = null;
let pendingDesignAsset: AssetRef | null = null;

export function registerBlobAssetSaver(saver: BlobAssetSaver | null): void {
  registeredSaver = saver;
}

export function stashPendingDesignAssetRef(ref: AssetRef): void {
  pendingDesignAsset = ref;
}

export function hasPendingDesignAssetRef(): boolean {
  return pendingDesignAsset !== null;
}

export function takePendingDesignAssetRef(): AssetRef | null {
  const ref = pendingDesignAsset;
  pendingDesignAsset = null;
  return ref;
}

export function isDesignPlaceableRef(ref: AssetRef): boolean {
  return DESIGN_PLACEABLE_TYPES.has(ref.type);
}

function isOnDesignRoute(): boolean {
  if (typeof location === 'undefined') return false;
  const hash = location.hash || '';
  const path = location.pathname || '';
  return hash.startsWith('#/tool/design') || path === '/design' || path === '/t/design';
}

export const returnToShelfSeams = {
  isDesignOpen: (): boolean => canPlaceAsset() && isOnDesignRoute(),
  navigate: (href: string): void => { navigateTo(href); },
};

function fallbackAssetType(mime: string, name: string): AssetRef['type'] {
  if (/svg/i.test(mime) || /\.svg$/i.test(name)) return 'vector';
  if (/^video\//i.test(mime) || /\.(mp4|webm|mov|m4v)$/i.test(name)) return 'video';
  if (/^audio\//i.test(mime) || /\.(mp3|wav|ogg|opus|m4a|aac|flac)$/i.test(name)) return 'audio';
  return 'raster';
}

function fallbackFormat(mime: string, name: string): string {
  const ext = name.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  if (ext) return ext === 'jpeg' ? 'jpg' : ext;
  if (/svg/i.test(mime)) return 'svg';
  if (/png/i.test(mime)) return 'png';
  if (/jpe?g/i.test(mime)) return 'jpg';
  if (/webp/i.test(mime)) return 'webp';
  if (/webm/i.test(mime)) return 'webm';
  if (/mp4/i.test(mime)) return 'mp4';
  return 'bin';
}

/**
 * Store a rendered or trimmed Blob in Assets, record its ID in Recent, and announce the save.
 */
export async function saveBlobToAssets(host: HostV1, blob: Blob, filename: string): Promise<AssetRef> {
  const cleanName = (filename.trim() || 'output').replace(/[\\/]/g, '-').slice(0, 200);
  const file = new File([blob], cleanName, { type: blob.type || '' });
  let ref: AssetRef;
  if (registeredSaver) {
    ref = await registeredSaver(host, file);
  } else if (typeof host.assets.add === 'function') {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    ref = await host.assets.add({ name: cleanName, bytes, ...(blob.type ? { mime: blob.type } : {}) });
  } else {
    const assets = host.assets as HostV1['assets'] & {
      _uploadUserAsset?(record: {
        id: string;
        type: AssetRef['type'];
        format: string;
        blob: Blob;
        version: string;
        meta: Record<string, unknown>;
      }): Promise<void>;
    };
    if (typeof assets._uploadUserAsset !== 'function') {
      throw new Error(t('Assets storage is unavailable here.'));
    }
    const safe = cleanName.replace(/[^a-z0-9.-]/gi, '_');
    const id = `user/upload/${Date.now()}-${safe}`;
    await assets._uploadUserAsset({
      id,
      type: fallbackAssetType(blob.type, cleanName),
      format: fallbackFormat(blob.type, cleanName),
      blob,
      version: '1.0.0',
      meta: { name: cleanName, modifiedAt: Date.now() },
    });
    ref = await host.assets.get(id);
  }
  recordRecentAsset(ref.id);
  const label = String(ref.meta?.name ?? cleanName);
  announce(tRaw('Saved {name} to Assets.', { name: label }));
  return ref;
}

/**
 * Place `ref` directly onto an open Design canvas, or stash and navigate to `#/tool/design`.
 */
export async function useAssetInDesign(ref: AssetRef): Promise<void> {
  recordRecentAsset(ref.id);
  if (returnToShelfSeams.isDesignOpen()) {
    const placed = await placeAsset(ref);
    if (placed.ok) return;
  }
  stashPendingDesignAssetRef(ref);
  returnToShelfSeams.navigate('#/tool/design');
}

export interface SavedToAssetsLineOptions {
  ref: AssetRef;
  label?: string;
  /** Optional cleanup hook run right before handing off to Design (for transient banners). */
  onBeforeDesign?(): void;
  /** Optional override for how Use in Design opens the saved asset. */
  onOpenDesign?(ref: AssetRef): void | Promise<void>;
}

/**
 * Mount the shared `"Saved {name} to Assets · Use in Design"` status line inside `container`.
 */
export function mountSavedToAssetsLine(container: HTMLElement, opts: SavedToAssetsLineOptions): HTMLElement {
  if (!container.hasAttribute('role') && !container.hasAttribute('aria-live')) {
    container.setAttribute('role', 'status');
  }
  const displayName = (opts.label?.trim() || String(opts.ref.meta?.name ?? opts.ref.id)).trim();
  const bar = document.createElement('span');
  bar.className = 'return-to-shelf';
  bar.dataset.returnToShelf = '';

  const text = document.createElement('span');
  text.className = 'return-to-shelf-text';
  text.textContent = tRaw('Saved {name} to Assets.', { name: displayName });
  bar.appendChild(text);

  if (opts.onOpenDesign || isDesignPlaceableRef(opts.ref)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--sm btn--primary return-to-shelf-action';
    btn.dataset.returnToDesign = '';
    btn.textContent = t('Use in Design');
    btn.addEventListener('click', () => {
      recordRecentAsset(opts.ref.id);
      opts.onBeforeDesign?.();
      if (opts.onOpenDesign) void opts.onOpenDesign(opts.ref);
      else void useAssetInDesign(opts.ref);
    });
    bar.appendChild(btn);
  }

  container.replaceChildren(bar);
  return bar;
}
