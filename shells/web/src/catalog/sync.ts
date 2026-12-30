// SPDX-License-Identifier: MPL-2.0
/**
 * Catalog sync.
 *
 * On boot, fetch the tool catalog manifest and asset catalog manifest from
 * known URLs. Diff against IndexedDB. Update meta. Prefetch core-tier assets.
 *
 * The catalog base defaults to same-origin /catalog/, and every fetch here goes
 * through lib/instance.ts (instancePath/instanceFetch): when the user points
 * the shell at a remote Lolly deployment, the same sync runs against that
 * instance's catalog - checksum verification included. See lib/instance.ts's
 * module header for the offline/SW/signing consequences of a remote base.
 *
 * Sync is idempotent and resumable. Network failure ≠ broken app - we fall back
 * to whatever is in cache and flip `networkStatus.offline`, which surfaces a small
 * self-contained "offline" chip (and is readable by views that want their own
 * indicator). A 401/403 is not a network failure: the instance keeps its catalog
 * for signed-in people, so it stops the sync quietly with no chip
 * (lib/catalog-access.ts).
 */

import { AssetChecksumError } from '../bridge/assets.ts';
import { duringAssetSync } from '../lib/asset-sync.ts';
import { assertToolIndexIntegrity, catalogVerificationRequired, catalogVerificationAvailable, getCatalogSnapshot, getWorkspaceCatalogSnapshot, isCatalogTrustFailure, noteCatalogIntegrityFailure, setCatalogTrustRecovery } from './integrity.ts';
import { currentLang, t } from '../i18n.ts';
import { pinnedAssetIds, refreshPinnedToolFiles } from '../lib/offline-pins.ts';
import { setBrandTrustedSites } from '../lib/trusted-sites.ts';
import { runBackgroundTasks } from '../lib/background-tasks.ts';
// The "Available offline" download manager is DYNAMICALLY imported: this module is
// on the boot path (main.ts syncs the catalog), but both reads below happen inside
// `syncCorePrefetch`, which already runs on the idle pass AFTER first paint - and
// they are the only two edges to a ~7.9 KB module that also drags the upscale/matte
// model tables along. Both call sites are async, so the import is invisible.
const offlineManager = () => import('../lib/offline-manager.ts');
import { adoptBootFetch, getInstanceBase, initInstanceBase, instanceFetch, instancePath, suspendInstanceBase, toolsAreBundled, usesBrowserCors } from '../lib/instance.ts';
import { CatalogRefusedError, catalogRefused, catalogRefusedBefore, isAccessRefused, noteCatalogAllowed, noteCatalogRefused } from '../lib/catalog-access.ts';
import type { RenditionSpec } from '../../../../packages/core/src/delivery-v1.ts';
import type { CompanionHost } from '../lib/design-system/companions.ts';
import { readCompanionAssets } from '../lib/design-system/asset-scope.ts';
import { viewingAs } from '../org/view-as.ts';
import { keepOffered, offeredTools, rememberedOfferedTools, rememberOfferedTools, type OfferedTool } from '../lib/workspace-tools.ts';
import { offerSetAsideInstance } from '../lib/instance-set-aside-prompt.ts';
import { readFullToolIndexJson, writeFullToolIndexJson } from './tool-index-cache.ts';

/** One resolvable file for a catalog asset (an entry in an asset's `formats`).
 *  Structurally matches the bridge's AssetFormat so it flows into
 *  _ensureBlob unchanged. */
interface AssetFormat {
  format: string;
  url: string;
  checksum?: string;
  /** Byte size stamped by scripts/build-catalog-index.ts - what the offline
   *  download UI prices tags/scopes with before fetching anything. */
  size?: number;
  /** The full source digest preserves attribution across responsive variants. */
  rendition?: { of: string; spec: RenditionSpec };
}

/** A catalog asset's stored metadata, as it arrives in /catalog/assets/index.json
 *  and flows straight into host.assets._syncFromIndex. */
interface AssetMetaRecord {
  id: string;
  version?: string;
  tier?: string;
  /** Generative-AI provenance disclosure - flows verbatim into the asset-meta store. */
  aiGenerated?: 'full' | 'partial';
  formats: AssetFormat[];
  [key: string]: unknown;
}

/** The tool catalog index as fetched from /catalog/tools/index.json. */
export interface ToolIndex {
  version?: string;
  /** Rolls only when the tool set actually changes (build-catalog-index.ts keeps
   *  it stable on idempotent regeneration) - the pin-refresh watermark. */
  generatedAt?: string;
  /** Each entry may carry `en` - the pristine English name/description, stashed
   *  by localizeToolIndex before it overlays a translation (in-memory only, never
   *  serialized) so search haystacks can keep matching the English name in whatever
   *  session (plans/99 section 2e). */
  tools: Array<{ id: string; en?: { name: unknown; description: unknown } } & Record<string, unknown>>;
}

/** The asset catalog index as fetched from /catalog/assets/index.json. */
interface AssetIndex {
  pagedProviders?: Array<{ id: string; label: string; count: number }>;
  pendingProviders?: string[];
  brandTokens?: string | null;
  assets: AssetMetaRecord[];
  /** Curated asset ids every user starts with favourited (seeded once, on first run -
   *  see boot() in main.ts). SUSE-specific content, so it's authored here in the catalog
   *  data, not in shell code. */
  defaultFavourites?: string[];
  /** TOOL ids hidden from the gallery grid by default (the "Hide tool" state, pre-applied).
   *  Merged into the user's hidden-tools overlay until they first edit it - the tool twin of
   *  DEFAULT_HIDDEN_ASSETS. Authored in the brand catalog data so it's per-brand (SUSE-scoped;
   *  omitted from lolly-start), never in shell code. See lib/hidden-tools.ts + gallery.ts. */
  defaultHiddenTools?: string[];
  /** Template refs (`"<toolId>:<tid>"`) a brand ships hidden for a fresh profile (plans/226) -
   *  the template twin of `defaultHiddenTools`, merged by lib/hidden-templates.ts until seeded. */
  defaultHiddenTemplates?: string[];
  /** Sites a brand lets its people contact without asking (plan 288): the Sandbox's web
   *  fonts and scripts, a Design web page box. Merged into the person's trusted sites
   *  until they first edit that list (lib/trusted-sites.ts). */
  defaultTrustedSites?: string[];
  /** Design systems this catalog offers beside its own, `[{ tokens, label }]`
   *  (lib/design-system/companions.ts): each is seeded once per device as an
   *  editable, removable system. Checked by scripts/validate-catalog.ts. */
  companionDesignSystems?: unknown;
}

/**
 * Overlay a tool's translated name/description/featured.blurb (the `i18n` block
 * scripts/build-catalog-index.ts folds into each index entry from the tool's own
 * `i18n/<lang>.json` sidecar - see engine/src/loader.ts's applyManifestI18n for
 * the full-manifest counterpart used when a tool is actually opened) onto the
 * flat index entries every tool-listing view reads via window.__toolIndex.
 * Mutates in place. Called at every point that assigns window.__toolIndex (below,
 * and main.ts's synchronous cache-priming path) so gallery/catalog/projects/
 * dashboard/picker all get the active language for free - no per-view changes.
 * No-op for English (the index's own fields already are English) and for whatever
 * tool whose sidecar doesn't cover the active language (English fallback).
 */
export function localizeToolIndex(index: ToolIndex): void {
  const lang = currentLang();
  if (lang === 'en') return;
  for (const tool of index.tools) {
    const i18n = tool.i18n as Record<string, { name?: string; description?: string; blurb?: string }> | undefined;
    const overlay = i18n?.[lang];
    if (!overlay) continue;
    // Stash the pristine English strings BEFORE overlaying - once (the guard keeps
    // a second localize pass from stashing already-localized strings) - so a search
    // in whatever language still finds "Compress PDF" by "compress" (plans/99 section 2e). The
    // localStorage index cache is unaffected: it stores the pre-localize JSON.
    if (!tool.en) tool.en = { name: tool.name, description: tool.description };
    if (overlay.name) tool.name = overlay.name;
    if (overlay.description) tool.description = overlay.description;
    if (overlay.blurb && tool.featured && typeof tool.featured === 'object') {
      (tool.featured as Record<string, unknown>).blurb = overlay.blurb;
    }
  }
}

declare global {
  interface Window {
    /** In-memory tool catalog index, populated at boot by syncTools. */
    __toolIndex?: ToolIndex;
    /** The slim FIRST-PAINT index (plans/155 Task 3.8), populated by
     *  loadSlimToolIndex on a cold visit only. Deliberately a SEPARATE global from
     *  __toolIndex: ~30 surfaces read that one for descriptions, templates, formats
     *  and i18n, and none of them may ever be handed a cut-down entry. The gallery
     *  is the single reader here, and only while __toolIndex is still absent. */
    __toolIndexSlim?: ToolIndex;
  }
}

/** The slice of the host bridge catalog sync drives. */
interface SyncHost {
  log(level: string, msg: string, data?: Record<string, unknown>): void;
  assets: {
    /** The catalog's own tokens asset as stored now (bridge/assets.ts). */
    _findMetaByType?(type: 'tokens', opts: { catalogOnly: true }): Promise<{ id: string; brandLock?: boolean; formats?: Array<{ url?: string }> } | null>;
    _syncFromIndex(assets: AssetMetaRecord[], source?: { origin: string; tokensHead?: string | null; companions?: unknown }): Promise<unknown>;
    _pruneStale(assets: AssetMetaRecord[], sessionRefs: Set<string>, keepIds?: Set<string>, deferredProviders?: readonly string[]): Promise<{ blobs: number; meta: number }>;
    /** Whether any catalog asset's metadata is on this device. */
    _hasCatalogMeta?(): Promise<boolean>;
    _hasBlob(key: string): Promise<boolean>;
    _cacheBlob(key: string, blob: Blob): Promise<unknown>;
    /** Fetch-and-cache one format's bytes, sharing whatever download already in
     *  flight for them; null when they are already on device. See prefetchAsset. */
    _ensureBlob(meta: AssetMetaRecord, format: AssetFormat): Promise<Blob | null>;
  };
  state: { _getAssetRefs(): Promise<Set<string>> };
}

/** Stored conditional-request validators for a catalog resource. */
interface CatalogMeta {
  etag?: string | null;
  lastModified?: string | null;
}

const CATALOG_BASE = '/catalog';
const LS_PREFIX = 'sbt-catalog:';

/**
 * Set true whenever a catalog/asset sync falls back to cache instead of fresh
 * network data (offline or a failed fetch). Exported as a live, mutable object so
 * views can read `networkStatus.offline` without importing a getter.
 */
export const networkStatus: { offline: boolean; cause: 'network' | 'server' | null } = { offline: false, cause: null };

/** A catalog fetch the server answered with an error status other than a refusal:
 *  the device is online and the server is the problem. */
class CatalogHttpError extends Error {
  readonly status: number;
  constructor(status: number, url: string) { super(`HTTP ${status} fetching ${url}`); this.status = status; }
}

/** `error` is what made the sync fall back. A server that answered with an error is
 *  not "Offline" (plan 320 J8): saying so sends people to check their connection. */
function setOffline(value: boolean, error?: unknown): void {
  networkStatus.offline = value;
  networkStatus.cause = value ? (error instanceof CatalogHttpError ? 'server' : 'network') : null;
  renderOfflineChip(value, networkStatus.cause);
}

/**
 * Minimal, self-contained offline chip. Non-interactive (pointer-events:none) so
 * it can never steal focus or intercept clicks - a richer indicator belongs in a
 * view, which can read networkStatus.offline directly.
 */
function renderOfflineChip(offline: boolean, cause: 'network' | 'server' | null = 'network'): void {
  if (typeof document === 'undefined' || !document.body) return;
  let chip = document.getElementById('sbt-offline-chip');
  if (!offline) {
    if (chip) chip.hidden = true;
    return;
  }
  const text = cause === 'server' ? t('The server could not send the latest tools - showing saved content') : t('Offline - showing saved content');
  if (chip) chip.textContent = text;
  if (!chip) {
    chip = document.createElement('div');
    chip.id = 'sbt-offline-chip';
    chip.setAttribute('role', 'status');
    chip.setAttribute('aria-live', 'polite');
    chip.textContent = text;
    chip.style.cssText = [
      'position:fixed', 'left:12px', 'bottom:12px', 'z-index:2147483647',
      'pointer-events:none', 'padding:6px 10px', 'border-radius:999px',
      'font:500 12px/1.2 var(--font-brand,system-ui),sans-serif', 'color:#fff',
      'background:rgba(20,20,20,.82)', 'box-shadow:0 1px 4px rgba(0,0,0,.3)',
    ].join(';');
    document.body.appendChild(chip);
  }
  chip.hidden = false;
}

// The tool index is the one fetch the whole gallery depends on. A single
// transient failure on a cold first load would otherwise leave a brand-new user
// (no localStorage fallback) with an empty gallery and no recovery short of a
// manual hard refresh - so retry a few times with linear backoff before giving up.
const CATALOG_FETCH_ATTEMPTS = 3;
const CATALOG_RETRY_BASE_MS = 400; // waits ~400ms, ~800ms between attempts
const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function getCatalogMeta(key: string): CatalogMeta | null {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? (JSON.parse(raw) as CatalogMeta) : null;
  } catch {
    return null;
  }
}

function setCatalogMeta(key: string, value: CatalogMeta): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded - non-fatal, ETags are a perf hint only.
  }
}

// Stash the parsed asset index from the most recent fresh (200) fetch so
// syncCorePrefetch can consume the core subset without re-fetching index.json.
let cachedAssetIndex: AssetIndex | null = null;

export type PreparedAssetFetch =
  | { origin: string; response: Response | null }
  | { origin: string; error: unknown }
  | null;

/** Overlap the conditional asset request with bridge startup, without writing asset metadata.
 *  Refusals and validators follow the normal sync; errors wait for its error handler. */
export async function prepareAssetCatalogFetch(signInRequired?: () => Promise<boolean>): Promise<PreparedAssetFetch> {
  await initInstanceBase();
  if (catalogRefused()) return null;
  let origin = getInstanceBase() || window.location.origin;
  if (catalogVerificationAvailable()) return null; // Signed sync fetches the envelope first.
  try {
    if (signInRequired && catalogRefusedBefore() && await signInRequired().catch(() => false)) {
      noteCatalogRefused();
      return null;
    }
    origin = getInstanceBase() || window.location.origin;
    return { origin, response: await conditionalFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`), 'assets-index', false) };
  } catch (error) { return { origin, error }; }
}

/**
 * Sync the tool and asset indexes. `onAssetsReady` fires as soon as the asset
 * metadata is stored (before the stale-asset prune), so first-run guidance can open
 * early. `maintenanceGate`, when given, holds the prune back: it runs detached once
 * the gate's promise resolves, and this sync resolves without waiting for it.
 * main.ts passes the first-run welcome's gate (lib/welcome-gate.ts); injected rather
 * than imported so this module stays free of welcome wiring. Without a gate the
 * prune runs inline, as every other caller expects.
 *
 * `signInRequired`, when given, is asked only when this instance refused its
 * catalog on an earlier page load (lib/catalog-access.ts); resolving true skips
 * the sync, so a visitor who is still signed out sends no catalog requests at
 * all. main.ts passes the control-plane probe's sign-in gate. Without it, or with
 * no remembered refusal, the sync starts at once as it always has.
 * A prepared conditional asset response can overlap bridge startup; only the same
 * instance may adopt it, and its validator is stored once the assets themselves are.
 */
export async function syncCatalog(
  host: SyncHost,
  onAssetsReady?: () => unknown,
  maintenanceGate?: () => Promise<unknown>,
  signInRequired?: () => Promise<boolean>,
  preparedAssets?: Promise<PreparedAssetFetch>,
): Promise<void> {
  // Load the persisted instance base BEFORE the first fetch. Wired here (not in
  // main.ts) so the sync bootstrap is self-contained: every entry point that
  // syncs gets the right base with no boot-order coordination. Never throws.
  await initInstanceBase();
  if (catalogRefused()) return;
  // The sign-in answer and the asset sync after it are ONE pending asset sync, so a
  // cold token read (bridge/tokens.ts) waits for the answer and then reads either
  // the refusal or the synced metadata, instead of fetching the asset index ahead
  // of the decision. A probe that fails says nothing: the sync goes ahead and the
  // catalog itself answers.
  const allowed = signInRequired && catalogRefusedBefore()
    ? signInRequired().then(gated => { if (gated) noteCatalogRefused(); return !gated; }, () => true)
    : null;
  setCatalogTrustRecovery(() => { void syncCatalog(host, onAssetsReady, maintenanceGate, signInRequired); });
  try {
    // Token readers need the metadata, not the welcome decision. That decision can
    // itself await an early token read, so including it in the pending sync deadlocks
    // both the welcome and any tool opened while the catalog was still arriving.
    let metadataReady!: () => void;
    duringAssetSync(new Promise<void>(resolve => { metadataReady = resolve; }));
    const assetsStored = (): unknown => { metadataReady(); return onAssetsReady?.(); };
    const runSync = (): Promise<void> => catalogVerificationAvailable()
      ? syncVerifiedCatalog(host, assetsStored, maintenanceGate)
      : syncAssets(host, assetsStored, maintenanceGate, preparedAssets);
    const assetsReady = (allowed ? allowed.then(go => go ? runSync() : undefined) : runSync()).finally(metadataReady);
    if (allowed && !await allowed) return;
    setOffline(false);
    await Promise.all([
      assetsReady,
      catalogVerificationAvailable() ? Promise.resolve() : onAssetsReady ? assetsReady.catch(() => {}).then(() => syncTools(host)) : syncTools(host),
    ]);
  } catch (e) {
    if (e instanceof CatalogRefusedError || catalogRefused()) {
      host.log('info', 'Catalog needs sign-in; not synced');
      return;
    }
    if (catalogVerificationAvailable()) {
      // Never paint an unverified localStorage fallback after rejecting a signed pair.
      delete window.__toolIndex;
      delete window.__toolIndexSlim;
      // A remote instance signed by a key this build does not trust used to leave the
      // app with no tools at all. Nothing of that instance's is used: the instance is
      // set aside for this page load and the bundled catalog, which this build's own
      // key signed, goes through the same verification. A second refusal ends below.
      if (isCatalogTrustFailure(e) && getInstanceBase()) {
        const setAside = suspendInstanceBase();
        host.log('warn', 'Instance catalog not trusted; using the bundled catalog', { instance: setAside, error: String(e) });
        // The note, and in the apps the connect step, where the person sees the
        // instance's key before accepting that key (lib/instance-set-aside-prompt.ts).
        void offerSetAsideInstance(setAside, (level, msg, ctx) => host.log(level, msg, ctx as Record<string, unknown> | undefined));
        return syncCatalog(host, onAssetsReady, maintenanceGate, signInRequired);
      }
      noteCatalogIntegrityFailure(e);
      host.log('warn', 'Catalog verification failed', { error: String(e) });
      return;
    }
    setOffline(true, e);
    host.log('warn', 'Catalog sync failed; using cached', { error: String(e) });
  }
}

/** Apply only the complete, durably accepted signed pair; no unsigned offline fallback. */
async function syncVerifiedCatalog(host: SyncHost, onAssetsReady?: () => unknown, maintenanceGate?: () => Promise<unknown>): Promise<void> {
  const snapshot = await getCatalogSnapshot(true);
  if (!snapshot) return;
  if (toolsAreBundled() && getInstanceBase()) return syncWorkspaceData(host, snapshot.toolText, onAssetsReady, maintenanceGate);
  // Legacy envelopes do not cover asset bytes; their transition path stays visibly unchecked.
  const assets = snapshot.assetText !== undefined ? new Response(snapshot.assetText, { headers: { 'Content-Type': 'application/json' } })
    : await instanceFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`), { cache: 'no-cache' });
  if (!assets.ok) throw notOk(assets, '/catalog/assets/index.json?paged=1');
  await syncAssets(host, onAssetsReady, maintenanceGate, Promise.resolve({ origin: getInstanceBase() || window.location.origin, response: assets }));
  await applyVerifiedTools(host, snapshot.toolText, null);
}

async function applyVerifiedTools(host: SyncHost, toolText: string, offered: OfferedTool[] | null): Promise<void> {
  const index = JSON.parse(toolText) as ToolIndex;
  if (!Array.isArray(index.tools)) throw new Error('The signed tool index has no tools list.');
  index.tools = keepOffered(index.tools, offered);
  const json = JSON.stringify(index);
  toolIndexDidChange = await writeFullToolIndexJson(json, index, { writeSlim: false });
  localizeToolIndex(index);
  window.__toolIndex = index;
  host.log('info', `Verified catalog: ${index.tools.length} tools`);
}

/**
 * The iOS App Store app connected to a workspace: the app's own verified tools, and the
 * workspace's verified assets. The tools go in first, so a workspace that is slow, away
 * or signed out never leaves the app without them. A catalog that does not verify, or
 * that asks for a sign-in, is reported to syncCatalog as on every other shell.
 */
async function syncWorkspaceData(host: SyncHost, toolText: string, onAssetsReady?: () => unknown, maintenanceGate?: () => Promise<unknown>): Promise<void> {
  const base = getInstanceBase();
  await applyVerifiedTools(host, toolText, rememberedOfferedTools(base));
  let workspace: Awaited<ReturnType<typeof getWorkspaceCatalogSnapshot>>;
  try {
    workspace = await getWorkspaceCatalogSnapshot();
  } catch (error) {
    if (error instanceof CatalogRefusedError || catalogRefused() || isCatalogTrustFailure(error)) throw error;
    // Bytes that do not match their signature are not a lost connection, so the reason
    // shown is the one that applies. Either way nothing of this answer is used.
    if (/out of step/.test(String(error))) noteCatalogIntegrityFailure(error);
    else setOffline(true, error);
    host.log('warn', 'Workspace catalog not used; keeping the saved copy', { error: String(error) });
    await onAssetsReady?.();
    return;
  }
  if (!workspace || base !== getInstanceBase()) return;
  const offered = offeredTools(workspace.toolText);
  rememberOfferedTools(base, offered);
  await applyVerifiedTools(host, toolText, offered);
  const assets = workspace.assetText !== undefined
    ? new Response(workspace.assetText, { headers: { 'Content-Type': 'application/json' } })
    : await instanceFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`), { cache: 'no-cache' });
  if (!assets.ok) throw notOk(assets, '/catalog/assets/index.json?paged=1');
  await syncAssets(host, onAssetsReady, maintenanceGate, Promise.resolve({ origin: base, response: assets }));
}

/** The error for a catalog response that is not OK: a refusal (401/403) is
 *  recorded as "signed out" and comes back as a CatalogRefusedError, which no
 *  caller retries or reports as offline. */
function notOk(resp: Response, url: string): Error {
  if (!isAccessRefused(resp.status)) return new CatalogHttpError(resp.status, url);
  noteCatalogRefused();
  return new CatalogRefusedError(resp.status, url);
}

/**
 * Conditional (ETag/Last-Modified) fetch of a catalog index, with the validator
 * kept in localStorage rather than left to the browser's HTTP cache - that cache
 * is evictable and small, and this layer exists precisely so a repeat visitor
 * whose disk entry is gone still gets a 304 instead of the whole index.
 *
 * WHICH IS WHY THESE URLS MUST NOT BE PRELOADED. A `<link rel=preload>` looks
 * like free speed here and is the opposite: markup cannot set request headers,
 * so a preloaded request is unconditional by construction. It can only ever
 * spend the bytes the 304 was about to save - 40.3 KB gz for the asset index,
 * 168.8 KB gz for the tool index - on every visitor who has a validator.
 *
 * Nor can the app adopt the preloaded response instead of re-requesting, on two
 * independent counts. (1) `as="fetch"` without `crossorigin` creates a request
 * with mode "no-cors" and credentials "include", while a bare `fetch()` defaults
 * to mode "cors" and credentials "same-origin" - the preload key differs, so the
 * entry is never matched. (2) Even with `crossorigin` it still would not match:
 * instanceFetch stamps every same-origin request with `x-lolly-client`, and
 * Chromium compares request headers when matching a preloaded raw resource
 * (RawResource::CanReuse ignores only Cache-Control, If-Modified-Since,
 * If-None-Match, Origin, Pragma, Purpose, Referer, User-Agent and
 * X-HTTP-Method-Override - a custom header is not on that list). The result is
 * the body downloaded twice, or once plus a must-revalidate round-trip.
 *
 * plans/155 task 3.1 added a preload for `/catalog/assets/index.json` on the
 * reasoning that the fetch started too late; it was removed again once the above
 * was traced. The fetch genuinely does start late - the fix for that is a
 * smaller first-paint payload (loadSlimToolIndex below), not a hint that cannot
 * speak this protocol.
 */
async function conditionalFetch(url: string, etagKey: string, persistValidator = true): Promise<Response | null> {
  // A remote instance reached through the browser's own fetch gets NO validator
  // headers. If-None-Match / If-Modified-Since are not CORS-safelisted, so they turn
  // this simple GET into a preflighted one, and Vercel answers the OPTIONS for a
  // static file with no CORS headers at all: the request fails, every sync after
  // the first "loads from cache (offline)", and a tool added to the instance never
  // shows up (found 2026-09-04 with a dev shell connected to lolly.tools).
  // `cache: 'no-cache'` has the browser revalidate against its own HTTP cache
  // instead - its internal conditional request needs no preflight - so an
  // unchanged index still costs only a 304 on the wire; it just arrives here as a
  // full response rather than the early null. Tauri's transport is CORS-free and
  // keeps the explicit validators.
  if (usesBrowserCors(url)) {
    const fresh = await instanceFetch(url, { cache: 'no-cache' });
    if (!fresh.ok) throw notOk(fresh, url);
    noteCatalogAllowed();
    return fresh;
  }
  const stored = getCatalogMeta(etagKey);
  const headers: Record<string, string> = {};
  if (stored?.etag) headers['If-None-Match'] = stored.etag;
  else if (stored?.lastModified) headers['If-Modified-Since'] = stored.lastModified;

  const assetPath = `${CATALOG_BASE}/assets/index.json?paged=1`;
  const boot = !stored && url === instancePath(assetPath) ? adoptBootFetch(assetPath) : null;
  const resp = await (boot ?? instanceFetch(url, { headers }));
  if (resp.status !== 304 && !resp.ok) throw notOk(resp, url);
  noteCatalogAllowed();
  if (resp.status === 304) return null; // unchanged

  if (persistValidator) storeCatalogValidator(resp, etagKey);
  return resp;
}

function storeCatalogValidator(resp: Response, etagKey: string): void {
  const etag = resp.headers.get('ETag');
  const lastModified = resp.headers.get('Last-Modified');
  if (etag || lastModified) setCatalogMeta(etagKey, { etag, lastModified });
}

// Fetched at most once per page - the cold-visit fast path, not a sync.
let slimPromise: Promise<ToolIndex | null> | null = null;

/**
 * The slim tool index (`/catalog/tools/index.slim.json`) - the gallery's first paint
 * on a COLD visit, where there is no cached index to prime from and the full
 * 551 KB / 168 KB gz download is the only thing between an empty screen and a
 * gallery (plans/155 Task 3.8). It carries one cut-down entry per tool: what the
 * grid paints with, no i18n blocks, no templates, no example bodies.
 *
 * Not a replacement for syncTools and not a cache layer: it never writes
 * `sbt-tool-index`, never touches `window.__toolIndex`, and never moves the
 * toolIndexChanged() watermark - the full sync below owns all three, and it runs
 * unchanged alongside this. main.ts races the two and re-renders when the full
 * index arrives; everything past the first paint reads only the full one.
 *
 * Deliberately NOT a conditionalFetch: with no stored validator we can never be
 * answered 304 with nothing to show, and storing one would mean caching a second
 * copy of the catalog in localStorage for an audience that by definition has no
 * cache. The file is served must-revalidate (vercel.json) and is small enough that
 * a revalidation round-trip is the whole cost.
 *
 * That is also the one reason index.html may start THIS url early and not the two
 * conditional ones above: with no validator in play there is no 304 for an
 * unconditional early request to defeat. It starts the real fetch and parks the
 * promise for adoptBootFetch (lib/instance.ts) to hand back here, so the request
 * begins at HTML parse instead of after the boot chunks execute and the body is
 * used rather than downloaded twice. It was a `<link rel="preload" as="fetch">`
 * until 2026-09-12, and a preloaded response is never ADOPTED by this fetch
 * (conditionalFetch's note has the mechanism) - all that hint bought was a warm
 * HTTP-cache entry, and where the boot fetch outran the revalidation the whole
 * 22.7 KB came down a second time. The gate is unchanged: only visitors with no
 * cached index at all, since nobody else asks for this file.
 *
 * Resolves null - never throws - on anything unusual: an offline/failed fetch, a
 * deployment that predates the file, an empty index, or a build that pins a catalog
 * signing key. That last one matters: the signed envelope binds index.json's bytes,
 * so a slim index has no signature of its own and a key-pinned build must not paint
 * from unverified bytes. It falls back to today's blocking full-index path instead.
 */
export function loadSlimToolIndex(): Promise<ToolIndex | null> {
  slimPromise ??= (async () => {
    try {
      // The base decides WHICH deployment's catalog this is; syncCatalog awaits the
      // same memoised promise, so this costs one shared IndexedDB read, not two.
      await initInstanceBase();
      // An instance that refused its catalog last time waits for the sign-in
      // answer in syncCatalog; this fast path does not run ahead of that answer.
      if (catalogRefusedBefore()) return null;
      // The slim index is unsigned. Read the build policy without downloading the
      // full signature envelope; the verified full-index sync loads it when needed.
      if (catalogVerificationRequired()) {
        const snapshot = await getCatalogSnapshot();
        if (!snapshot?.slimText) return null;
        const index = JSON.parse(snapshot.slimText) as ToolIndex;
        if (!Array.isArray(index.tools) || !index.tools.length) return null;
        window.__toolIndexSlim = index;
        return index;
      }
      // index.html's pre-paint script already started this exact request on a cold
      // visit (see its slim-index note): adopt that response rather than making a
      // second one. Null when there is nothing to adopt - a repeat visitor, a
      // release build with the script stripped, a remote instance or a loaded pack.
      const slimPath = `${CATALOG_BASE}/tools/index.slim.json`;
      const resp = await (adoptBootFetch(slimPath) ?? instanceFetch(instancePath(slimPath)));
      if (!resp.ok) return null;
      const index = await resp.json() as ToolIndex;
      if (!Array.isArray(index?.tools) || !index.tools.length) return null;
      // No localizeToolIndex: the slim entries carry no i18n block by design, so a
      // non-English first paint renders English names and the full index's landing
      // re-runs the overlay - the same trade Task 3.7 already makes while a locale
      // chunk is in flight.
      window.__toolIndexSlim = index;
      return index;
    } catch {
      return null;
    }
  })();
  return slimPromise;
}

/**
 * Hydrate window.__toolIndex from the IndexedDB full tool-index cache (migrating
 * any legacy localStorage copy). Never throws; returns null on cache miss.
 */
export async function primeFullToolIndexFromCache(): Promise<ToolIndex | null> {
  if (window.__toolIndex) return window.__toolIndex;
  try {
    const cached = await readFullToolIndexJson();
    if (!cached || window.__toolIndex) return window.__toolIndex ?? null;
    const primed = JSON.parse(cached) as ToolIndex;
    if (!Array.isArray(primed?.tools)) return null;
    localizeToolIndex(primed);
    window.__toolIndex = primed;
    return primed;
  } catch {
    return null;
  }
}

async function syncTools(host: SyncHost): Promise<void> {
  // Conditional (ETag) fetch, same as syncAssets. Full index bytes live in
  // IndexedDB (catalog/tool-index-cache.ts), while localStorage keeps at most
  // the slim first-paint projection and ETag validators. On a 304 we hydrate
  // window.__toolIndex from IndexedDB if boot has not already done so, or drop
  // the stale validator and refetch if IndexedDB was cleared.
  for (let attempt = 0; attempt < CATALOG_FETCH_ATTEMPTS; attempt++) {
    // Refused (401/403) is not a failure to retry or to cover with the offline copy.
    if (catalogRefused()) return;
    try {
      const resp = await conditionalFetch(instancePath(`${CATALOG_BASE}/tools/index.json`), 'tool-index');
      if (!resp) {
        if (!window.__toolIndex) {
          const cached = await primeFullToolIndexFromCache();
          if (!cached) {
            // Validator survived in localStorage while IndexedDB was cleared:
            // drop the stale validator and refetch unconditionally.
            try { localStorage.removeItem(LS_PREFIX + 'tool-index'); } catch { /* ignore */ }
            continue;
          }
        }
        host.log('info', 'Tool catalog unchanged (304)');
        return;
      }
      const text = await resp.text();
      // Fail closed when this build pins a catalog signing key; inert otherwise
      // (catalog/integrity.ts). Throwing lands in the retry/offline path below.
      await assertToolIndexIntegrity(text);
      const index = JSON.parse(text) as ToolIndex;
      // Cache the PRISTINE (English-keyed, every locale's overlay intact) index -
      // localizeToolIndex runs after, on the in-memory copy only, so a later
      // language switch (or a different device/session) always re-derives from
      // the untranslated source rather than a copy some other language baked in.
      const json = JSON.stringify(index);
      // Record whether the fetched bytes actually differ from the cached copy, reusing
      // this same stringify. boot()'s fast-path reads toolIndexChanged() instead of
      // re-stringifying the index twice on the pre-paint critical path. Must be
      // a content compare, not 200-vs-304: ETag-less hosts serve identical 200s.
      toolIndexDidChange = await writeFullToolIndexJson(json, index);
      localizeToolIndex(index);
      window.__toolIndex = index;
      host.log('info', `Tool catalog: ${index.tools.length} tools`);
      return;
    } catch (e) {
      if (e instanceof CatalogRefusedError || catalogRefused()) return;
      if (attempt < CATALOG_FETCH_ATTEMPTS - 1) {
        await delay(CATALOG_RETRY_BASE_MS * (attempt + 1));
        continue;
      }
      // Every attempt failed - restore from IndexedDB cache if available.
      setOffline(true, e);
      const offlineIndex = await primeFullToolIndexFromCache();
      if (offlineIndex) {
        host.log('info', 'Tool catalog loaded from cache (offline)');
      } else {
        host.log('warn', `Tool catalog fetch failed: ${(e as Error).message}`);
      }
    }
  }
}

// The catalog's curated default-favourite asset ids, captured from the asset index on
// the boot that fetches it (a 304 keeps the prior value). boot() reads this to seed a
// brand-new user's favourites once. Empty until the first non-304 asset sync - which is
// guaranteed the first time this ships, since adding the list changes index.json's bytes.
// True iff the last tool-index sync fetched bytes differing from the cached copy.
// boot()'s fast-path reads this to decide whether to replay the gallery entrance
// cascade - false on a 304 or an offline cache-restore (both leave it untouched).
let toolIndexDidChange = false;
/** Whether the most recent tool-index sync actually changed the catalog data. */
export function toolIndexChanged(): boolean { return toolIndexDidChange; }

let defaultFavouriteIds: readonly string[] = [];
/** Ordered asset ids flagged `defaultFavourites` in the catalog index (empty if the index
 *  hasn't been fetched this session). Read once at boot to seed first-run favourites. */
export function defaultFavouriteAssetIds(): readonly string[] { return defaultFavouriteIds; }

/** The brand's `defaultTrustedSites` as the last full index read left them (plan 288):
 *  catalog data kept beside the ETag caches, never tool state. */
const BRAND_TRUST_MIRROR = 'lolly:brand-trusted-sites';

let defaultHiddenToolIds_: readonly string[] = [];
/** Tool ids flagged `defaultHiddenTools` in the catalog index (empty if the index hasn't been
 *  fetched this session). Merged into a fresh profile's hidden-tools overlay by the gallery. */
export function defaultHiddenToolIds(): readonly string[] { return defaultHiddenToolIds_; }

let defaultHiddenTemplateRefs_: readonly string[] = [];
/** Template refs flagged `defaultHiddenTemplates` in the catalog asset index (empty if the index
 *  hasn't been fetched this session). Merged into a fresh profile's hidden-templates overlay by
 *  the chooser, the gallery and the Projects Templates collection (lib/hidden-templates.ts). */
export function defaultHiddenTemplateRefs(): readonly string[] { return defaultHiddenTemplateRefs_; }

/**
 * With a remote instance base set, rewrite the index's root-relative format
 * URLs to absolute instance URLs BEFORE they reach the asset-meta store - one
 * chokepoint that makes every downstream consumer (prefetch here, on-demand
 * fetchAndCache, picker thumbnail <img>s, tokens doc reads) follow the instance
 * without further threading. Passthrough (byte-identical) when no base is set.
 */
function absolutizeAssetUrls(index: AssetIndex): AssetIndex {
  for (const a of index.assets) {
    for (const f of a.formats) f.url = instancePath(f.url);
  }
  return index;
}

/** Fired on `window` when a sync replaced the catalog's own design system with another. */
export const CATALOG_DESIGN_SYSTEM_EVENT = 'lolly:catalog-design-system';

/** Which design system the stored catalog holds: its id, where it comes from and its lock.
 *  A new version of the same system is not another system. '' when none is stored. */
async function storedDesignSystem(host: SyncHost): Promise<string> {
  const meta = await host.assets._findMetaByType?.('tokens', { catalogOnly: true }).catch(() => null);
  if (!meta) return '';
  const url = meta.formats?.[0]?.url ?? '';
  return [meta.id, /^https?:\/\/[^/]+/.exec(url)?.[0] ?? '', meta.brandLock === true].join(' ');
}

// Counts asset syncs that fetched a fresh index. A prune that waited on a gate checks
// it before starting: when a newer index has arrived since, that sync prunes against
// it, and pruning against the old one would delete the newer index's metadata.
let freshAssetSyncs = 0;

async function syncAssets(host: SyncHost, onAssetsReady?: () => unknown, maintenanceGate?: () => Promise<unknown>, preparedAssets?: Promise<PreparedAssetFetch>): Promise<void> {
  const origin = getInstanceBase() || window.location.origin;
  const prepared = await preparedAssets;
  let resp: Response | null;
  if (prepared?.origin === origin) {
    if ('error' in prepared) throw prepared.error;
    resp = prepared.response;
  } else {
    resp = await conditionalFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`), 'assets-index', false);
  }
  // "Unchanged" only helps a device that holds the assets. One whose first visit was cut
  // short, or whose database was cleared, has the validator without them: ask again in full.
  if (!resp && await host.assets._hasCatalogMeta?.() === false) {
    try { localStorage.removeItem(`${LS_PREFIX}assets-index`); } catch { /* storage off: no validator was sent */ }
    resp = await conditionalFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`), 'assets-index', false);
  }
  if (!resp) {
    host.log('info', 'Asset catalog unchanged (304)');
    // An unchanged index is not parsed again, so its trusted-site defaults come from
    // the copy the last full read left.
    try { setBrandTrustedSites(JSON.parse(localStorage.getItem(BRAND_TRUST_MIRROR) ?? '[]')); } catch { /* storage off */ }
    await onAssetsReady?.();
    return;
  }
  const index = absolutizeAssetUrls(await resp.json() as AssetIndex);
  if (origin !== (getInstanceBase() || window.location.origin)) throw new Error('The instance changed during catalogue refresh.');
  const generation = ++freshAssetSyncs;
  cachedAssetIndex = index; // let syncCorePrefetch reuse this fresh fetch
  if (Array.isArray(index.defaultFavourites)) {
    defaultFavouriteIds = index.defaultFavourites.filter((x): x is string => typeof x === 'string');
  }
  if (Array.isArray(index.defaultHiddenTools)) {
    defaultHiddenToolIds_ = index.defaultHiddenTools.filter((x): x is string => typeof x === 'string');
  }
  if (Array.isArray(index.defaultHiddenTemplates)) {
    defaultHiddenTemplateRefs_ = index.defaultHiddenTemplates.filter((x): x is string => typeof x === 'string');
  }
  const brandTrust = Array.isArray(index.defaultTrustedSites) ? index.defaultTrustedSites.filter((x): x is string => typeof x === 'string') : [];
  setBrandTrustedSites(brandTrust);
  try { localStorage.setItem(BRAND_TRUST_MIRROR, JSON.stringify(brandTrust)); } catch { /* storage off */ }

  // Write metadata into IndexedDB so host.assets.get(id) can resolve whatever asset.
  const companionAssets = readCompanionAssets(index.companionDesignSystems);
  const designSystemBefore = await storedDesignSystem(host);
  await host.assets._syncFromIndex(index.assets, { origin, ...('brandTokens' in index ? { tokensHead: index.brandTokens } : {}), ...(companionAssets.length ? { companions: companionAssets } : {}) });
  // Only now: stored any earlier, a reload in between would leave a validator with no assets.
  storeCatalogValidator(resp, 'assets-index');
  await onAssetsReady?.();
  // Told once the outgoing catalog's rows are gone: until then its tokens asset is still
  // stored beside the new one and can still be the answer. A first sync has nothing read
  // before it to correct, so only a change is told.
  const settle = async (): Promise<void> => {
    await pruneStaleAssets(host, index);
    if (designSystemBefore && designSystemBefore !== await storedDesignSystem(host) && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(CATALOG_DESIGN_SYSTEM_EVENT));
    }
  };
  // The companions come from this app's own catalog only: an instance a person
  // connected to gives its own design systems through its pack. They are seeded
  // after the index is in, so a companion held in the catalog can be read, and
  // never hold up the sync.
  if (index.companionDesignSystems && !getInstanceBase() && 'designSystems' in host) {
    void import('../lib/design-system/companions.ts')
      .then(m => m.seedCompanionDesignSystems(host as SyncHost & CompanionHost, m.readCompanionDesignSystems(index.companionDesignSystems)))
      .catch((e: unknown) => host.log('warn', 'Companion design systems were not added', { error: String(e) }));
  }

  if (maintenanceGate) {
    // Called before any await, so a hold that onAssetsReady just took is seen.
    void (async () => {
      await maintenanceGate();
      if (generation !== freshAssetSyncs) return;
      await settle();
    })().catch((e: unknown) => host.log('warn', 'Stale asset prune failed', { error: String(e) }));
  } else {
    await settle();
  }
  host.log('info', `Asset catalog synced: ${index.assets.length} assets`);
}

async function pruneStaleAssets(host: SyncHost, index: AssetIndex): Promise<void> {
  // Remove stale blobs: old versions, removed assets, and on-demand blobs not
  // referenced by whatever saved session (browsed-but-unsaved fetches don't accumulate).
  const sessionRefs = await host.state._getAssetRefs();
  // Assets referenced by a pinned ("available offline") tool count as referenced
  // too - a pin must survive the browsed-but-unsaved prune. Same for the
  // profile's downloaded catalog scope (tags or 'all'). These go through the
  // ID-level keep-set, not version-exact refs: version-exact would let a
  // catalog version bump prune the downloaded blobs BEFORE syncCorePrefetch's
  // re-fetch has succeeded - the old copy must hold until the new one lands
  // (_pruneStale reclaims it once the current-version blob is on device).
  const keepIds = new Set<string>();
  try {
    const pinned = await pinnedAssetIds();
    const scoped = await offlineScopeFilter();
    if (pinned.size || scoped) {
      for (const a of index.assets) {
        if (pinned.has(a.id) || scoped?.(a)) keepIds.add(a.id);
      }
    }
  } catch { /* pins unreadable - prune with session refs only */ }
  const deferred = [...(index.pagedProviders?.map(provider => provider.id) ?? []), ...(index.pendingProviders ?? [])];
  const pruned = await host.assets._pruneStale(index.assets, sessionRefs, keepIds, deferred);
  if (pruned.blobs || pruned.meta) {
    host.log('info', `Pruned stale assets: ${pruned.blobs} blobs, ${pruned.meta} metadata entries`);
  }
}

async function prefetchAsset(host: SyncHost, meta: AssetMetaRecord, signal?: AbortSignal): Promise<void> {
  for (const fmt of meta.formats) {
    signal?.throwIfAborted();
    // The asset bridge owns the fetch: it checks the cache, verifies the checksum,
    // stores the blob, and - the reason this is not a fetch of its own whatever more -
    // shares a download already in flight for the same bytes. A page reader that
    // needs a core asset before this idle pass reaches it (bridge/tokens.ts and
    // brand.json) used to make its own request, and the two overlapped.
    try {
      await host.assets._ensureBlob(meta, fmt);
    } catch (e) {
      // Corrupt/tampered bytes are worth saying out loud; skip caching rather than
      // storing a bad blob. Anything else is a file we could not reach - on an
      // offline boot that is every asset in the tier, so it rethrows to the
      // allSettled above and stays out of the console, exactly as it did before.
      if (!(e instanceof AssetChecksumError)) throw e;
      host.log('warn', `Skipping prefetch (checksum mismatch): ${fmt.url}`, { error: String(e) });
    }
  }
}

/** The predicate form of the profile's downloaded catalog scope: null when no
 *  catalog download is recorded, else a filter over index entries. 'all' keeps
 *  everything; a tag list keeps whatever asset carrying at least one selected tag. */
async function offlineScopeFilter(): Promise<((a: AssetMetaRecord) => boolean) | null> {
  const scope = await offlineManager().then(m => m.offlineCatalogScope()).catch(() => null);
  if (!scope) return null;
  if (scope === 'all') return () => true;
  const tags = new Set(scope);
  return a => Array.isArray(a.tags) && (a.tags as string[]).some(tg => tags.has(tg));
}

export async function syncCorePrefetch(host: SyncHost): Promise<void> {
  // Not while viewing as a partner: it would refresh this browser's pinned tool files and
  // offline parts from the partner's view.
  if (catalogRefused() || viewingAs()) return;
  try {
    // Reuse the index syncAssets already fetched this boot. Only fall back to a
    // network fetch if it ran a 304 (unchanged) and never stashed one.
    let index = cachedAssetIndex;
    if (!index) {
      const resp = await instanceFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`));
      if (!resp.ok) return;
      index = absolutizeAssetUrls(await resp.json() as AssetIndex);
    }
    // Pinned tool FILES freshen on this idle path - keyed on a PERSISTED index
    // watermark, not this session's toolIndexChanged() flag: the flag is only
    // ever true in the one session that fetched fresh bytes, so a tab closed
    // mid-refresh would strand offline pins on the old deploy across every
    // later 304 boot (offline-pins.ts owns the watermark + retry semantics).
    // Runs BEFORE the asset pass below so a manifest that gained an asset ref
    // prefetches it this boot.
    const toolIndex = window.__toolIndex;
    if (toolIndex?.generatedAt) {
      await refreshPinnedToolFiles(`${toolIndex.version ?? ''}|${toolIndex.generatedAt}`).catch(() => {});
    }
    // Pinned ("available offline") tools' asset refs ride the core prefetch, so
    // a catalog version bump re-fetches them at the new version each boot.
    // The profile's downloaded catalog scope rides it too - same freshness
    // guarantee for a whole-catalogue (or tag-scoped) download.
    const pinned = await pinnedAssetIds().catch(() => new Set<string>());
    const scoped = await offlineScopeFilter().catch(() => null);
    const wanted = index.assets.filter(a => a.tier === 'core' || pinned.has(a.id) || scoped?.(a));
    await runBackgroundTasks(wanted, a => prefetchAsset(host, a));
    // Downloaded app/docs/verify parts re-sync on this same idle path when
    // their manifest watermark moved (a deploy re-downloads only the delta).
    await offlineManager().then(m => m.resyncOfflineParts()).catch(() => {});
  } catch (e) {
    host.log('warn', 'Core prefetch failed', { error: String(e) });
  }
}

/**
 * Prefetch specific catalog assets (by id) through the same checksum-verified
 * path as the core-tier boot prefetch. Offline pinning calls this at pin time - 
 * threaded in by the view, since lib/offline-pins.ts can't import this module
 * without a cycle (syncAssets/syncCorePrefetch read pin state above).
 */
export async function prefetchAssetsById(host: SyncHost, ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  let index = cachedAssetIndex;
  if (!index) {
    const resp = await instanceFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`));
    if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching asset index`);
    index = absolutizeAssetUrls(await resp.json() as AssetIndex);
    cachedAssetIndex = index;
  }
  const want = new Set(ids);
  await Promise.allSettled(index.assets.filter(a => want.has(a.id)).map(a => prefetchAsset(host, a)));
}

/** How the profile's offline section describes the downloadable catalogue
 *  before anything is fetched: per-tag file counts + byte sizes (from the
 *  index's format sizes - no network beyond the index itself), plus the
 *  whole-catalogue total. */
export interface CatalogDownloadSummary {
  totalBytes: number;
  totalAssets: number;
  tags: Array<{ tag: string; assets: number; bytes: number }>;
}

/** The asset index for the download surfaces. `fresh` forces a re-fetch - 
 *  downloadCatalogScope uses it so a user action prices and fetches against
 *  the CURRENT deploy, not whatever this session's boot cached (a mid-session
 *  deploy would otherwise 404 the old format URLs unrecoverably). The cached
 *  copy remains the offline fallback. */
async function loadAssetIndex(fresh = false): Promise<AssetIndex | null> {
  if (cachedAssetIndex && !fresh) return cachedAssetIndex;
  try {
    const resp = await instanceFetch(instancePath(`${CATALOG_BASE}/assets/index.json?paged=1`));
    if (!resp.ok) return cachedAssetIndex;
    cachedAssetIndex = absolutizeAssetUrls(await resp.json() as AssetIndex);
    return cachedAssetIndex;
  } catch {
    return cachedAssetIndex;
  }
}

const assetBytes = (a: AssetMetaRecord): number =>
  a.formats.reduce((n, f) => n + (typeof f.size === 'number' ? f.size : 0), 0);

const scopeFilter = (scope: 'all' | readonly string[]): ((a: AssetMetaRecord) => boolean) => {
  if (scope === 'all') return () => true;
  const tags = new Set(scope);
  return a => Array.isArray(a.tags) && (a.tags as string[]).some(tg => tags.has(tg));
};

/** Size up one scope over ASSETS (a per-tag sum would double-count an asset
 *  carrying two selected tags). Null when the index is unreachable. */
export async function catalogScopeSize(scope: 'all' | readonly string[]): Promise<{ bytes: number; assets: number } | null> {
  const index = await loadAssetIndex();
  if (!index) return null;
  const wanted = index.assets.filter(scopeFilter(scope));
  return { bytes: wanted.reduce((n, a) => n + assetBytes(a), 0), assets: wanted.length };
}

/** Size up the downloadable catalogue (null when the index is unreachable). */
export async function catalogDownloadSummary(): Promise<CatalogDownloadSummary | null> {
  const index = await loadAssetIndex();
  if (!index) return null;
  const byTag = new Map<string, { assets: number; bytes: number }>();
  let totalBytes = 0;
  for (const a of index.assets) {
    const bytes = assetBytes(a);
    totalBytes += bytes;
    for (const tag of Array.isArray(a.tags) ? (a.tags as string[]) : []) {
      const row = byTag.get(tag) ?? { assets: 0, bytes: 0 };
      row.assets++;
      row.bytes += bytes;
      byTag.set(tag, row);
    }
  }
  return {
    totalBytes,
    totalAssets: index.assets.length,
    tags: [...byTag].map(([tag, row]) => ({ tag, ...row })).sort((x, y) => y.bytes - x.bytes),
  };
}

/**
 * Download the catalogue for offline - whole ('all') or scoped to a tag
 * selection - through the same checksum-verified prefetch as everything else,
 * with per-asset byte progress and cancellation. Returns the measured size for
 * the caller to record via offline-manager's recordCatalogDownload (which is
 * what protects the blobs from the prune and refreshes them each boot).
 * Throws when whatever asset fails, so a "downloaded" catalogue is never silently
 * partial; already-cached blobs skip straight to progress.
 */
export async function downloadCatalogScope(
  host: SyncHost,
  scope: 'all' | readonly string[],
  opts: { signal?: AbortSignal; onProgress?: (p: { loaded: number; total: number; done: number; count: number }) => void } = {},
): Promise<{ bytes: number; files: number }> {
  const { signal, onProgress } = opts;
  // A user action prices and fetches against the current deploy - never a
  // stale boot-time index (see loadAssetIndex).
  const index = await loadAssetIndex(true);
  if (!index) throw new Error('catalog download: asset index unreachable');
  const wanted = index.assets.filter(scopeFilter(scope));
  const total = wanted.reduce((n, a) => n + assetBytes(a), 0);
  let loaded = 0;
  let done = 0;
  onProgress?.({ loaded, total, done, count: wanted.length });
  let failures = 0;
  // Sequential like the pin sweep - parallel fetch storms help nobody on the
  // connections this feature exists for, and progress reads better.
  for (const a of wanted) {
    signal?.throwIfAborted();
    let landed = false;
    try {
      await prefetchAsset(host, a, signal);
      // prefetchAsset degrades quietly (a 404 or checksum mismatch just skips
      // that file) - right for an idle boot prefetch, but a DOWNLOAD must not
      // claim bytes it doesn't hold. Verify every format actually landed.
      landed = true;
      for (const f of a.formats) {
        if (!await host.assets._hasBlob(`${a.id}:${f.format}:${a.version}`)) { landed = false; break; }
      }
    } catch (e) {
      if (signal?.aborted) throw e;
    }
    // Only bytes actually held count as loaded - a bar that reaches 100% by
    // counting failures would contradict the error it's about to throw.
    if (landed) loaded += assetBytes(a);
    else failures++;
    done++;
    onProgress?.({ loaded, total, done, count: wanted.length });
  }
  if (failures) throw new Error(`catalog download: ${failures} of ${wanted.length} assets failed`);
  return { bytes: total, files: wanted.length };
}
