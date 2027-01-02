// SPDX-License-Identifier: MPL-2.0
/**
 * "Available offline" tool pinning.
 *
 * The offline story is strong but passive: tool files cache network-first only
 * after first use (sw.js), and only core-tier catalog assets prefetch. A pin
 * turns that into a per-tool guarantee:
 *
 *   1. Tool FILES - tool.json, template.html, styles.css, hooks.js, sibling
 *      text templates (template.ics/.vcf/.csv/.md), the gallery preset, the active language's
 *      i18n sidecar, plus any tool-local /tools/<id>/assets/… files referenced
 *      literally from the template/hooks - are fetched into a dedicated
 *      UNVERSIONED Cache Storage bucket (PIN_CACHE). sw.js consults it as the
 *      last-resort fallback on /tools/ requests, and its activate handler never
 *      deletes it, so pins survive service-worker CACHE-generation bumps. The
 *      page owns the bucket's lifecycle (pin writes, unpin deletes).
 *   2. Catalog ASSET refs the manifest declares statically (asset-input
 *      defaults, colour palettes, block asset fields) are prefetched into the
 *      IDB blob cache through catalog/sync.ts's checksum-verified prefetch
 *      path. The caller threads that function in (`PrefetchAssets`) because
 *      sync.ts itself imports THIS module - to exclude pinned assets from its
 *      browsed-but-unsaved prune and to refresh them with the core tier each
 *      boot - so importing sync.ts back would be a cycle.
 *
 * Pin state persists in IndexedDB (its own key in the 'profile' KV store - 
 * never localStorage). It is deliberately NOT on the profile record itself:
 * a pin describes THIS device's cache, so it must not travel in the portable
 * backup (data-transfer.ts exports only the 'me' record).
 */

import { openDB } from '../bridge/db.ts';
import { instancePath } from './instance.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';

/** The Cache Storage bucket pinned tool files live in. Mirrored by sw.js
 *  (PIN_CACHE there) - keep the two literals in sync. */
export const PIN_CACHE = 'lolly-pins';

/** Key of the pin map inside the 'profile' KV store (a sibling of the 'me' record). */
const PIN_KEY = 'offline-pins';

/** Key of the tool-index watermark the pinned FILES were last successfully
 *  refreshed against (sibling of PIN_KEY - deliberately NOT inside the pin map,
 *  whose keys are tool ids). */
const PIN_SYNC_KEY = 'offline-pins-synced';

/** The web shell loads the editor chunks before a pin reports success.
 *  Native shells already include them. */
type PinCodeLoader = (manifest: ToolManifest) => Promise<void>;
let loadPinCode: PinCodeLoader | undefined;
export function setPinCodeLoader(load: PinCodeLoader): void { loadPinCode = load; }

export interface PinRecord {
  /** ISO timestamp of the last (re)pin. */
  at: string;
  /** Measured bytes of the pinned tool FILES (catalog asset blobs are counted
   *  by the storage meter's Asset-cache slice instead - never double-counted). */
  bytes: number;
  /** How many files the pin cached. */
  files: number;
  /** Catalog asset ids the manifest references - sync.ts protects these from
   *  the prune and refreshes them alongside the core tier. */
  assetIds: string[];
}

type PinMap = Record<string, PinRecord>;

/** Prefetch catalog assets by id - catalog/sync.ts's prefetchAssetsById, bound
 *  to a host by the caller (see the module comment for why it's threaded in). */
export type PrefetchAssets = (ids: string[]) => Promise<void>;

async function readPins(): Promise<PinMap> {
  const db = await openDB();
  return ((await db.get('profile', PIN_KEY)) as PinMap | undefined) ?? {};
}

async function writePins(pins: PinMap): Promise<void> {
  const db = await openDB();
  await db.put('profile', pins, PIN_KEY);
}

/** The pinned tool ids (empty when none / Cache Storage unsupported). */
export async function pinnedToolIds(): Promise<Set<string>> {
  return new Set(Object.keys(await readPins()));
}

/** Union of catalog asset ids referenced by any pinned tool - sync.ts adds
 *  their current-version blob keys to the prune keep-set. */
export async function pinnedAssetIds(): Promise<Set<string>> {
  const ids = new Set<string>();
  for (const rec of Object.values(await readPins())) {
    for (const id of rec.assetIds) ids.add(id);
  }
  return ids;
}

/** The download manager shows the sizes and timestamps recorded for each
 *  tool when pinned. pinnedToolBytes() adds up the same sizes. */
export async function pinRecords(): Promise<Record<string, PinRecord>> {
  return readPins();
}

/** Total recorded bytes + count of pinned tools (the storage meter's slice).
 *  Reads the sizes measured at (re)pin time rather than re-reading every cached
 *  blob on each meter open - pins refresh on catalog change, so drift is bounded. */
export async function pinnedToolBytes(): Promise<{ bytes: number; count: number }> {
  const recs = Object.values(await readPins());
  return { bytes: recs.reduce((n, r) => n + (r.bytes || 0), 0), count: recs.length };
}

/**
 * Pin one tool: cache its files (see module comment for the exact set) and
 * prefetch its manifest-declared catalog assets, then record the pin. Re-pinning
 * an already-pinned tool refreshes its cached copies in place. Returns the
 * parsed manifest so the caller can e.g. warm the matching editor view chunk.
 */
export async function pinTool(toolId: string, prefetchAssets?: PrefetchAssets): Promise<ToolManifest> {
  if (!('caches' in globalThis)) throw new Error('offline pin: Cache Storage unavailable');
  const cache = await caches.open(PIN_CACHE);
  const { pinToolFiles } = await import('./offline-pin-files.ts');
  const { manifest, bytes, files, assetIds } = await pinToolFiles(cache, toolId);
  if (assetIds.length && prefetchAssets) await prefetchAssets(assetIds);

  await loadPinCode?.(manifest);
  const pins = await readPins();
  pins[toolId] = { at: new Date().toISOString(), bytes, files, assetIds };
  await writePins(pins);
  return manifest;
}

/** Unpin: evict the tool's files from the pin cache and drop its record.
 *  Prefetched catalog blobs are shared, so they're left for the next catalog
 *  sync's prune to reclaim once no pin or saved session references them. */
export async function unpinTool(toolId: string): Promise<void> {
  if ('caches' in globalThis) {
    const cache = await caches.open(PIN_CACHE);
    const prefix = `/tools/${toolId}/`;
    for (const req of await cache.keys()) {
      if (new URL(req.url).pathname.startsWith(prefix)) await cache.delete(req);
    }
  }
  const pins = await readPins();
  if (pins[toolId]) {
    delete pins[toolId];
    await writePins(pins);
  }
}

/** Remove every pin and the whole pin cache (the storage manager's evict-all). */
export async function unpinAll(): Promise<void> {
  if ('caches' in globalThis) await caches.delete(PIN_CACHE);
  await writePins({});
}

/** Re-pin every pinned tool's FILES when `watermark` (the current tool-index
 *  identity - version|generatedAt) differs from the one the last SUCCESSFUL
 *  refresh recorded. The watermark is PERSISTED, not a session flag: only the
 *  single session that fetches fresh index bytes ever sees a "changed" signal,
 *  and if that tab closes mid-refresh (or a pin fetch fails on a flaky link)
 *  every later 304 boot would leave the unversioned PIN_CACHE serving
 *  deploy-old files offline forever. Best-effort per tool - a failed refresh
 *  keeps the existing cached copy - but the watermark only advances after a
 *  pass in which EVERY pin refreshed, so a partial pass retries next boot.
 *  (Catalog asset blobs refresh separately, with the core tier - sync.ts.) */
export async function refreshPinnedToolFiles(watermark: string): Promise<void> {
  const ids = Object.keys(await readPins());
  if (!ids.length) return;
  const db = await openDB();
  if ((await db.get('profile', PIN_SYNC_KEY)) === watermark) return;
  let allOk = true;
  for (const id of ids) {
    try { await pinTool(id); } catch { allOk = false; /* offline / gone - keep the old pinned copy */ }
  }
  if (allOk) await db.put('profile', watermark, PIN_SYNC_KEY);
}

/** The distinct render.layout values across pinned tools, read from the PINNED
 *  manifests (no network). Lets the gallery warm the matching lazy editor view
 *  chunks (free-canvas / doc-editor / deck-editor) into the SW cache so a
 *  pinned editor-layout tool still boots offline. */
export async function pinnedRenderLayouts(): Promise<Set<string>> {
  const out = new Set<string>();
  if (!('caches' in globalThis)) return out;
  const pins = await readPins();
  if (!Object.keys(pins).length) return out;
  const cache = await caches.open(PIN_CACHE);
  for (const id of Object.keys(pins)) {
    try {
      // Match under the ACTIVE base - a pin made in remote mode is keyed by its
      // remote URL; a miss (e.g. after switching base) just skips the warm-up.
      const resp = await cache.match(instancePath(`/tools/${id}/tool.json`));
      if (!resp) continue;
      const manifest = JSON.parse(await resp.text()) as ToolManifest;
      if (manifest.render?.layout) out.add(manifest.render.layout);
    } catch { /* unreadable manifest - nothing to warm */ }
  }
  return out;
}
