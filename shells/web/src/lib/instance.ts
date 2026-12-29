// SPDX-License-Identifier: MPL-2.0
import { setPreviewWorkspace } from './preview-scope.ts';
/**
 * Instance base - point this installed shell at a REMOTE Lolly deployment for
 * its catalog + tools (first-run instance choice). '' (the default) means the
 * bundled same-origin content, and every helper here is a byte-identical
 * passthrough in that state.
 *
 * The base persists in IndexedDB (its own key in the 'profile' KV store, like
 * lib/offline-pins.ts - never localStorage) and is loaded by initInstanceBase()
 * BEFORE the first catalog sync (catalog/sync.ts awaits it at the top of
 * syncCatalog, so no main.ts wiring is needed).
 *
 * Fetch routing: under Tauri (window.__TAURI_INTERNALS__) a cross-origin
 * instance fetch goes through the bounded native `remote_fetch` command - the
 * WebView's own fetch would be CORS-bound. That command accepts only HTTPS,
 * pins public DNS answers, rechecks redirects and caps metadata/body sizes.
 * Everywhere else (browser PWA, or same-origin URLs under Tauri) it is plain
 * window.fetch - which means a browser pointed at a cross-origin instance needs
 * that deployment to serve CORS headers.
 *
 * A "Lolly instance" can be any public deployment the user names, so this is
 * not a fixed host allowlist. Private, loopback, link-local, metadata and
 * reserved address space are deliberately refused at the native boundary. The
 * connect flow still carries the trust warning because public does not mean
 * trustworthy.
 *
 * The native command binding is implemented minimally below via
 * __TAURI_INTERNALS__.invoke rather than imported: this file is bundled by the
 * web shell's Vite (where @tauri-apps/* is not a dependency) AND by the Tauri
 * shells' Vite (which roots at ../web), so a static import would break the web
 * build - and invoke is the only primitive the binding actually uses.
 *
 * OFFLINE / CACHING interplay with a remote base set (verified against
 * public/sw.js, lib/offline-pins.ts and catalog/integrity.ts):
 *   - sw.js returns early for every cross-origin request (`url.origin !==
 *     self.location.origin`), so the /tools/ network-first cache, the
 *     /catalog/previews/ stale-while-revalidate cache and the PIN_CACHE
 *     fallback never see instance traffic (Tauri native requests bypass
 *     the SW entirely, by construction). Remote-instance mode therefore
 *     degrades offline to the SW default for cross-origin: the app shell and
 *     same-origin chrome still load, the tool INDEX falls back to its
 *     localStorage copy and already-cached asset BLOBS still resolve from
 *     IndexedDB, but un-cached tool files / previews / on-demand assets fail
 *     until the network returns.
 *   - Offline pins fetch AND key their PIN_CACHE entries through instancePath,
 *     so a pin made in remote mode caches the remote bytes under the remote URL
 *     (never poisoning the same-origin fallback keys) - but since the SW only
 *     serves PIN_CACHE for same-origin requests, pinned tools are not
 *     offline-servable while a remote base is active.
 *   - Catalog signing (catalog/integrity.ts) fetches its envelope through the
 *     base too: a key-pinned build requires the remote instance to be signed by
 *     the SAME pinned key, or sync fails closed. Asset checksum verification
 *     (verifyAssetChecksum) keeps running on remote bytes unchanged - the
 *     remote index's checksums travel with its format entries.
 */

// Deep engine imports, NOT the `@lolly/engine` barrel: this module is on the
// boot path, and engine/src/index.ts is one shared facade whose retained export
// set is the UNION over every importer - touching it here drags createRuntime
// (Handlebars) + loadTool/validate (Ajv) + c2pa onto first paint. See
// scripts/check-bundle-budget.ts.
import { ENGINE_VERSION } from '../../../../engine/src/version.ts';
import { openDB } from '../bridge/db.ts';
import { markViewEnded, viewAsHeader, viewingAs } from '../org/view-as.ts';
import { isIosAppStoreShell } from './native-shell.ts';
import { initPackStore, packActive, packAssetEntries, packFetch } from './pack-store.ts';

/** Key of the persisted base inside the 'profile' KV store. */
const INSTANCE_KEY = 'instance-base';
/** Key of the per-device install id (org/index.ts mints it for a MEMBER
 *  session only - see setInstallTag below). Cleared by leaveInstance(), so a
 *  device that re-enrolls returns as a NEW install: no identity carries across
 *  enrollments, which is the covenant's privacy default. */
const INSTALL_ID_KEY = 'install-id';
/** Key of the stored instance session cookie pair (`lw_session=…`) - the
 *  NATIVE shells' session store. A browser keeps the deployment's cookie in
 *  its own jar; the Tauri Rust client has no jar, so the device-code sign-in
 *  (org/index.ts) parks the pair here and tauriRemoteFetch attaches it - to the
 *  instance base origin ONLY, never to any other URL this transport fetches. */
const INSTANCE_SESSION_KEY = 'instance-session';
/** The IndexedDB 'profile' key for the catalog key the person accepted when they
 *  connected the app to an instance: the instance's origin and the key's id (an RFC
 *  7638 thumbprint). catalog/integrity.ts lets that one key, and no other, verify
 *  the instance's catalog beside the key this build pins. */
const INSTANCE_CATALOG_KEY = 'instance-catalog-key';

/**
 * The iOS App Store app takes tool code from its own signed bundle and from nowhere
 * else (App Review Guideline 2.5.2). A connected workspace still gives the app its
 * sign-in, projects, assets and design system: those are data. The rule sits here, in
 * the two functions all instance traffic passes through, so no caller can forget it:
 * {@link instancePath} keeps these paths on the app, and {@link instanceFetch} refuses a
 * tool file asked of the instance by its full address.
 */
const BUNDLED_TOOL_PATH = /^\/?(?:tools|catalog\/tools|catalog\/previews)(?:\/|$)/;

/** True when tools come only from this app, whatever instance is connected. */
export function toolsAreBundled(): boolean {
  return isIosAppStoreShell();
}

let base = '';
/** The 'profile' store opener. Replaced only by {@link _setProfileDbForTests}. */
type ProfileDb = Pick<Awaited<ReturnType<typeof openDB>>, 'get' | 'put' | 'delete'>;
let openProfileDb: () => Promise<ProfileDb> = openDB;
let initPromise: Promise<void> | null = null;
/** The install token riding x-lolly-client, or null (untagged - the default).
 *  Set ONLY by org/index.ts when a member session is confirmed: an anonymous
 *  or signed-out shell never speaks an install id. */
let installTag: string | null = null;
/** The stored session cookie pair for native shells, or null. */
interface InstanceSession {
  origin: string;
  cookiePair: string;
}
let instanceSession: InstanceSession | null = null;
/** The catalog key id accepted for the connected instance, or null. */
let instanceCatalogKey: { origin: string; keyId: string } | null = null;
const KEY_ID = /^[A-Za-z0-9_-]{43}$/;

function instanceOrigin(value = base): string | null {
  try {
    return value ? new URL(value).origin : typeof location === 'undefined' ? null : location.origin;
  } catch { return null; }
}

/** An instance set aside for this page load (suspendInstanceBase), or ''. */
let suspended = '';

/**
 * Stop using the saved instance for this page load and return its base. The saved
 * choice stays in storage, so the next start asks that instance again. Only the
 * person leaving the instance (lib/instance-leave.ts) removes the choice. catalog/sync.ts calls this
 * when the instance's catalog is signed by a key this build does not trust, so the
 * app shows the tools built into it instead of none.
 */
export function suspendInstanceBase(): string {
  const was = base;
  if (was) { setPreviewWorkspace(''); suspended = was; base = ''; instanceSession = null; }
  return was;
}

/** The instance set aside for this page load, or '' when none was. */
export function suspendedInstanceBase(): string {
  return suspended;
}

/** The active instance base URL ('' = bundled same-origin content). */
export function getInstanceBase(): string {
  return base;
}

/** A host name typed without a scheme: `lolly.ing`, `Work.Example.com:8443/path`. */
const BARE_ADDRESS = /^[^/:\s@?#]+\.[^/:\s@?#]+(?::\d+)?(?:[/?#]\S*)?$/;

/**
 * An address as a person types one, completed: the space a phone keyboard leaves
 * around a suggestion goes, and a name with no scheme reads as https. Every field that
 * takes a workspace address goes through here, so `Lolly.ing` works in all of them.
 */
export function completeAddress(input: string): string {
  const typed = input.trim();
  return BARE_ADDRESS.test(typed) ? `https://${typed}` : typed;
}

/**
 * Validate + normalize a user-entered instance URL: https only (assumed when no
 * scheme was typed), no embedded credentials, query/hash dropped (a base is a prefix,
 * not a page), trailing slashes stripped. Throws with a plain message on anything
 * unusable.
 */
export function normalizeInstanceBase(url: string): string {
  let u: URL;
  try {
    u = new URL(completeAddress(url));
  } catch {
    throw new Error(`Not a valid URL: ${url}`);
  }
  if (u.protocol !== 'https:') throw new Error('Instance URL must be https');
  if (u.username || u.password) throw new Error('Instance URL must not contain credentials');
  // origin keeps any explicit port; pathname keeps a sub-path deployment.
  return (u.origin + u.pathname).replace(/\/+$/, '');
}

/**
 * Persist (or with null/'' clear) the instance base. Takes effect for code that
 * reads instancePath()/instanceFetch() from now on; callers should resync or
 * reload so already-fetched catalog data is replaced.
 */
export async function setInstanceBase(url: string | null): Promise<void> {
  const next = url ? normalizeInstanceBase(url) : '';
  setPreviewWorkspace(next);
  // The new choice is compared with the SAVED one. An instance set aside for this page
  // load (suspendInstanceBase) is still the saved choice, though `base` reads '' while
  // it is set aside: connecting to it again is the same instance, so the session the
  // person signed in with, kept in storage, must stay.
  const saved = base || suspended;
  const changedOrigin = instanceOrigin(next) !== instanceOrigin(saved);
  const resumed = !changedOrigin && !!suspended && !!next;
  if (changedOrigin) {
    instanceSession = null;
    installTag = null;
    instanceCatalogKey = null;
  }
  const db = await openProfileDb();
  if (changedOrigin) {
    await db.delete('profile', INSTANCE_CATALOG_KEY);
    await db.delete('profile', INSTANCE_SESSION_KEY);
    await db.delete('profile', INSTALL_ID_KEY);
  }
  if (next) await db.put('profile', next, INSTANCE_KEY);
  else await db.delete('profile', INSTANCE_KEY);
  base = next;
  suspended = '';
  // Setting the instance aside dropped the session from memory only. Read it back for
  // the same instance; a failed read leaves the person signed out, never signed in.
  if (resumed) {
    try { instanceSession = storedSession(await db.get('profile', INSTANCE_SESSION_KEY)); } catch { instanceSession = null; }
  }
  // Drop catalog/sync.ts's conditional-request validators (perf-hint ETags it
  // already keeps in localStorage - not tool state): they validate the PREVIOUS
  // base's copies, and a stale 304 against the new base would skip the first
  // full sync of the instance's index. Also drop the actual cached tool-index
  // CONTENT ('sbt-tool-index', a separate key) - main.ts primes window.__toolIndex
  // from it for the pre-sync fast paint, and catalog/sync.ts falls back to it when
  // every fetch attempt fails, so leaving the PREVIOUS base's bytes in it would
  // resurface a foreign catalog on the next cold/offline boot.
  try {
    localStorage.removeItem('sbt-catalog:tool-index');
    localStorage.removeItem('sbt-catalog:assets-index');
    localStorage.removeItem('sbt-tool-index');
  } catch { /* storage unavailable - sync will just revalidate */ }
}

/** A stored session record, when it is well formed and belongs to the current instance. */
function storedSession(sess: unknown): InstanceSession | null {
  const record = sess as Partial<InstanceSession> | null;
  return record && typeof record === 'object' && record.origin === instanceOrigin()
    && typeof record.cookiePair === 'string' && /^lw_session=[^;\s]+$/.test(record.cookiePair)
    ? { origin: record.origin!, cookiePair: record.cookiePair } : null;
}

/** Load the persisted base. Memoised; never throws (unreadable → bundled).
 *  Also initialises the instance-pack store (plans/131): catalog/sync.ts awaits
 *  this before its first fetch, so the pack overlay below is ready without any
 *  main.ts wiring - the same trick the base itself uses. */
export function initInstanceBase(): Promise<void> {
  initPromise ??= (async () => {
    try {
      const db = await openProfileDb();
      const stored = await db.get('profile', INSTANCE_KEY);
      if (typeof stored === 'string' && stored) base = normalizeInstanceBase(stored);
      // The native-shell session pair, if the device-code sign-in parked one -
      // loaded here so the org probe's very first request already carries it.
      const sess = await db.get('profile', INSTANCE_SESSION_KEY);
      instanceSession = storedSession(sess);
      if (sess && !instanceSession) await db.delete('profile', INSTANCE_SESSION_KEY);
      const accepted = await db.get('profile', INSTANCE_CATALOG_KEY);
      if (accepted && typeof accepted === 'object' && base
        && accepted.origin === instanceOrigin() && typeof accepted.keyId === 'string' && KEY_ID.test(accepted.keyId)) {
        instanceCatalogKey = { origin: accepted.origin, keyId: accepted.keyId };
      } else if (accepted) {
        await db.delete('profile', INSTANCE_CATALOG_KEY);
      }
    } catch {
      base = ''; // unreadable/invalid - fall back to bundled content
    }
    setPreviewWorkspace(base);
    await initPackStore();
  })();
  return initPromise;
}

/** TEST-ONLY: set the in-memory base without persistence (unit tests have no
 *  IndexedDB). Same pattern as the engine's exported-mutable HOOK_BUDGET_MS. */
export function _setBaseForTests(value: string): void {
  setPreviewWorkspace(value);
  base = value;
}

/** TEST-ONLY: stand in for the IndexedDB 'profile' store (null restores the real one)
 *  and forget what this module holds in memory, as a fresh page load would. */
export function _setProfileDbForTests(open: (() => Promise<ProfileDb>) | null): void {
  openProfileDb = open ?? openDB;
  setPreviewWorkspace('');
  base = '';
  suspended = '';
  instanceSession = null;
  instanceCatalogKey = null;
  installTag = null;
  initPromise = null;
}

// ── Install identity (the org covenant's device half) ────────────────────────

/**
 * Turn the install token on (org/index.ts, member session confirmed) or off.
 * While set, x-lolly-client grows an `install/<id>` token on tagged requests,
 * so the deployment's fleet registry can tell installs apart - and because the
 * tag rides only requests the person's own use already makes, there is no
 * heartbeat and nothing to phone home. The value is sanitised to the header
 * grammar's charset; anything else is refused (tag stays off).
 */
export function setInstallTag(id: string | null): void {
  installTag = id && /^[A-Za-z0-9._-]{1,64}$/.test(id) ? id : null;
}

/** The persisted per-device install id, minted on first use. Callers gate WHEN
 *  to call this (member session only); this module only stores the value. */
export async function ensureInstallId(): Promise<string> {
  const db = await openProfileDb();
  const stored = await db.get('profile', INSTALL_ID_KEY);
  if (typeof stored === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(stored)) return stored;
  const minted = crypto.randomUUID();
  await db.put('profile', minted, INSTALL_ID_KEY);
  return minted;
}

/** Forget the install id (leaveInstance): the device returns as a NEW install
 *  if it ever re-enrolls - no identity carries across enrollments. */
export async function clearInstallId(): Promise<void> {
  installTag = null;
  try { await (await openProfileDb()).delete('profile', INSTALL_ID_KEY); } catch { /* best-effort */ }
}

// ── The connected instance's catalog key (native shells) ─────────────────────

/** The id of the catalog key the person accepted for the connected instance, or ''.
 *  Bound to the instance's origin: another instance, or none, answers ''. */
export function instanceCatalogKeyId(): string {
  return base && instanceCatalogKey && instanceCatalogKey.origin === instanceOrigin() ? instanceCatalogKey.keyId : '';
}

/** Record (or with null forget) the catalog key the person accepted for the
 *  connected instance. Refused for anything that is not a key id, and when no
 *  instance is connected. */
export async function setInstanceCatalogKeyId(keyId: string | null): Promise<void> {
  const origin = base ? instanceOrigin() : null;
  instanceCatalogKey = origin && keyId && KEY_ID.test(keyId) ? { origin, keyId } : null;
  const accepted = instanceCatalogKey;
  try {
    const db = await openProfileDb();
    if (accepted) await db.put('profile', accepted, INSTANCE_CATALOG_KEY);
    else await db.delete('profile', INSTANCE_CATALOG_KEY);
  } catch { /* best-effort - the in-memory copy still serves this run */ }
}

// ── Stored instance session (native shells; browsers keep their own cookie) ──

/**
 * What an answer's Set-Cookie headers say about the session: the new pair, null when
 * the instance cleared the cookie (signed out, or an expiry in the past), undefined
 * when they say nothing about the session. Pure, exported for tests.
 */
export function renewedSessionPair(headers: ReadonlyArray<readonly [string, string]>): string | null | undefined {
  let found: string | null | undefined;
  for (const [name, value] of headers) {
    if (name.toLowerCase() !== 'set-cookie') continue;
    const [pair = '', ...attributes] = value.split(';').map((part) => part.trim());
    if (!pair.startsWith('lw_session=')) continue;
    const cleared = pair === 'lw_session=' || attributes.some((a) => /^max-age=(0|-\d+)$/i.test(a))
      || attributes.some((a) => { const m = /^expires=(.+)$/i.exec(a); return !!m && Date.parse(m[1]!) <= Date.now(); });
    found = cleared ? null : /^lw_session=[^;\s]+$/.test(pair) ? pair : found;
  }
  return found;
}

/** Persist (or with null clear) the session cookie pair the device-code
 *  sign-in collected. Loaded by initInstanceBase; attached by tauriRemoteFetch
 *  to instance-base-origin requests only. */
export async function setInstanceSession(cookiePair: string | null, sourceBase = base): Promise<void> {
  const origin = instanceOrigin(sourceBase);
  if (cookiePair && origin !== instanceOrigin()) return;
  instanceSession = origin && cookiePair && /^lw_session=[^;\s]+$/.test(cookiePair)
    ? { origin, cookiePair } : null;
  const session = instanceSession;
  try {
    const db = await openProfileDb();
    if (session) await db.put('profile', session, INSTANCE_SESSION_KEY);
    else await db.delete('profile', INSTANCE_SESSION_KEY);
  } catch { /* best-effort - the in-memory copy still serves this run */ }
}

/** Whether a stored native-shell session exists (the gate uses this only to
 *  decide copy; the server remains the authority on whether it still works). */
export function hasInstanceSession(): boolean {
  return instanceSession !== null && instanceSession.origin === instanceOrigin();
}

/**
 * Prefix a root-relative catalog/tools path with the instance base. Passthrough
 * when no base is set, and for already-absolute URLs (e.g. asset format URLs a
 * remote sync has absolutized once already).
 */
export function instancePath(p: string): string {
  const activeBase = getInstanceBase();
  if (!activeBase) return p;
  if (/^https?:/i.test(p)) return p;
  if (toolsAreBundled() && BUNDLED_TOOL_PATH.test(p)) return p;
  return p.startsWith('/') ? activeBase + p : `${activeBase}/${p}`;
}

declare global {
  interface Window {
    /** Fetches index.html's pre-paint script started, keyed by root-relative
     *  path - see adoptBootFetch. Optional, and every entry is optional: the
     *  scripts are gated (signed releases strip only the slim request), so the usual
     *  state is that this object does not exist. */
    __lollyBootFetch?: Record<string, Promise<Response> | undefined>;
  }
}

/**
 * A fetch index.html's pre-paint script already started for this path, or null.
 *
 * The boot script (see the slim-index note in index.html) begins one request at
 * HTML parse time - well before the boot chunks execute - and parks the promise
 * on `window.__lollyBootFetch` keyed by root-relative path. This is the only way
 * to ADOPT it: a `<link rel="preload" as="fetch">` hint cannot be, because the
 * preload key it creates never matches the request instanceFetch makes (mode,
 * credentials and the x-lolly-client header all differ - the full trace is in
 * that same index.html note), so the body came down twice.
 *
 * Declines when this device points at a remote instance or has a pack loaded:
 * both answer the SAME path with a different body, and the boot script - which
 * cannot read IndexedDB - fetched this origin's copy. The caller then fetches
 * normally and that one early request is wasted, which is exactly what the
 * preload hint did for those visitors too.
 *
 * The adopted request carries no x-lolly-client - markup has no way to set a
 * header - and that costs nothing here: the value is shell kind plus engine
 * version, plus an install tag only a signed-in member session holds, and by the
 * time org/index.ts turns that tag on this fetch is long finished. The one case
 * where the header routes anything is a remote instance, which is exactly the
 * case adoption declines.
 *
 * One-shot: the entry is dropped on the way out, so a retry re-fetches rather
 * than replaying a failed response.
 */
export function adoptBootFetch(path: string): Promise<Response> | null {
  const pending = window.__lollyBootFetch?.[path];
  if (!pending) return null;
  delete window.__lollyBootFetch?.[path];
  if (base || packActive() || viewingAs()) return null;
  return pending;
}

/**
 * fetch() for instance-base traffic: a bounded native command for cross-origin
 * URLs under Tauri (CORS-free, HTTPS/public-address checked in Rust),
 * window.fetch otherwise.
 *
 * A loaded instance pack (lib/pack-store.ts) overlays this - CATALOG paths
 * only: pack asset/font files answer by canonical path BEFORE any transport,
 * and the ASSET index comes back MERGED (pack entries over the underlying
 * source's, pack winning on id - profiles.json's later-roots-win, at
 * runtime). With the underlying source unreachable the pack's own entries
 * still answer. Pack TOOLS are deliberately not served here: they ride the
 * installed-tools sideload path (INSTALLED_CACHE + the sw.js fallback + the
 * boot-time index merge), which keeps the remote TOOL index pristine for the
 * pinned-key signed-envelope check in catalog/integrity.ts.
 */
/** Optional lower native bounds for shell-owned readers. */
export interface InstanceFetchLimits {
  timeoutMs?: number;
  maxResponseBytes?: number;
  fallbackFetch?: typeof fetch;
}

export function instanceFetch(input: string | URL, init?: RequestInit, limits?: InstanceFetchLimits): Promise<Response> {
  const url = String(input);
  if (packActive()) {
    const path = pathOf(url);
    if (path === '/catalog/assets/index.json') return packMergedAssetIndex(url, init, limits);
    if (path.startsWith('/catalog/')) {
      return packFetch(path).then(r => r ?? transportFetch(url, init, limits));
    }
  }
  return transportFetch(url, init, limits);
}

async function transportFetch(url: string, init?: RequestInit, limits?: InstanceFetchLimits): Promise<Response> {
  const crossOrigin = isCrossOrigin(url);
  if (crossOrigin && toolsAreBundled() && isInstanceOrigin(url) && /^\/tools\//.test(pathOf(url))) {
    throw new Error('Tools come only from this app on iOS.');
  }
  const response = await (hasTauriInternals() && crossOrigin
    ? tauriRemoteFetch(url, withClientHeader(init, false), undefined, limits)
    : (limits?.fallbackFetch ?? fetch)(url, crossOrigin ? init : withClientHeader(init)));
  if (!crossOrigin && response.status === 403 && viewingAs()) {
    try {
      const body = await response.clone().json();
      if (body?.error?.code === 'VIEWING_AS_ENDED') markViewEnded();
    } catch { /* non-JSON responses still pass through unchanged */ }
  }
  return response;
}

/** The root-relative path of an instance URL (absolute or already relative).
 *  A sub-path deployment's base prefixes every instancePath URL - strip it so
 *  pack keys stay canonical root-relative paths. */
function pathOf(url: string): string {
  if (!/^https?:/i.test(url)) return url.split(/[?#]/, 1)[0] ?? url;
  let path: string;
  try { path = new URL(url).pathname; } catch { return url; }
  if (base) {
    try {
      const basePath = new URL(base).pathname.replace(/\/+$/, '');
      if (basePath && path.startsWith(`${basePath}/`)) path = path.slice(basePath.length);
    } catch { /* malformed base - leave the path as-is */ }
  }
  return path;
}

/**
 * The asset index, merged: the underlying source's entries (bundled seed or
 * remote instance) with the pack's laid over them. An unreachable underlying
 * index degrades to pack-only entries rather than failing the sync. (The
 * asset index carries no signed envelope - only the TOOL index does, and
 * that one passes through unmerged.)
 */
async function packMergedAssetIndex(url: string, init: RequestInit | undefined, limits?: InstanceFetchLimits): Promise<Response> {
  let baseIndex: Record<string, unknown> | null = null;
  try {
    const resp = await transportFetch(url, init, limits);
    if (resp.ok) baseIndex = await resp.json() as Record<string, unknown>;
  } catch { /* offline / no instance yet - the pack still answers */ }
  const packEntries = await packAssetEntries();
  if (!baseIndex) baseIndex = { version: '1', assets: [] };
  const packIds = new Set(packEntries.map(e => e.id));
  const underlying = Array.isArray(baseIndex.assets) ? baseIndex.assets as Array<{ id: string }> : [];
  baseIndex.assets = [...underlying.filter(e => !packIds.has(e.id)), ...packEntries];
  return new Response(JSON.stringify(baseIndex), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

/**
 * Tag instance traffic with the shell kind + engine version - the same
 * information a User-Agent would carry if browsers let pages set one, so a
 * deployment's operator can tell which Lolly versions are in the field.
 * Same-origin and Tauri-native requests only: a custom header on a browser
 * CROSS-origin fetch forces a CORS preflight, which a plain static host
 * serving a remote instance would fail - those requests stay untagged.
 */
function withClientHeader(init?: RequestInit, sameOrigin = true): RequestInit {
  const headers = new Headers(init?.headers);
  if (!headers.has('x-lolly-client')) headers.set('x-lolly-client', clientHeaderValue());
  const token = sameOrigin ? viewAsHeader() : null;
  if (token && !headers.has('x-lw-view-as')) headers.set('x-lw-view-as', token);
  return { ...init, headers };
}

/** The x-lolly-client value, built in one place so the install token can never
 *  ride an untagged path: shell kind + engine version, plus `install/<id>`
 *  exactly while org/index.ts has turned the tag on (member session only).
 *  Exported for tests - the header site itself stays private. */
export function clientHeaderValue(): string {
  const core = `${hasTauriInternals() ? 'tauri' : 'web'} engine/${ENGINE_VERSION}`;
  return installTag ? `${core} install/${installTag}` : core;
}

// ── Narrow Tauri remote-fetch command binding ───────────────────────────────

interface TauriInternals {
  invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

export function hasTauriInternals(): boolean {
  return typeof window !== 'undefined'
    && typeof (window as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__?.invoke === 'function';
}

export function isCrossOrigin(url: string, pageUrl?: string): boolean {
  // Resolved against the page, so a scheme-relative (`//host/...`) or backslashed URL,
  // which fetch would send to another origin, counts as cross-origin and never carries
  // this tab's headers.
  try {
    const page = new URL(pageUrl ?? location.href ?? location.origin);
    return new URL(url, page).origin !== page.origin;
  } catch {
    return false;
  }
}

/**
 * True when a fetch of `url` from this shell goes through the browser's own CORS
 * checks: a cross-origin URL outside Tauri (whose native transport is
 * CORS-free). A caller that adds request headers uses it to stay within the
 * CORS-safelisted set: a non-safelisted header (If-None-Match, If-Modified-Since,
 * x-lolly-client) turns a simple GET into a preflighted one, and a static host
 * that answers the OPTIONS without CORS headers then fails the whole request.
 */
export function usesBrowserCors(url: string): boolean {
  return isCrossOrigin(url) && !hasTauriInternals();
}

/** The bounded Rust command's serialisable response. */
interface TauriRemoteFetchResponse {
  status: number;
  statusText: string;
  url: string;
  headers: Array<[string, string]>;
  body: number[] | ArrayBuffer;
}

/**
 * Whole-body adapter for the native boundary. Rust owns protocol, redirect,
 * DNS/IP, header and byte validation; this side preserves the browser Response
 * shape used throughout the shared shell.
 */
/** Whether `url` sits on the configured instance base's origin - the ONLY
 *  place the stored session pair may travel. instanceFetch also carries
 *  arbitrary user-supplied URLs (a backup-import link, say), and a session
 *  cookie leaking onto one of those would hand the session to whoever runs
 *  that host. */
function isInstanceOrigin(url: string): boolean {
  const activeBase = getInstanceBase();
  if (!activeBase) return false;
  try {
    return new URL(url).origin === new URL(activeBase).origin;
  } catch {
    return false;
  }
}

/**
 * True when the web view cannot load `url` as an element's `src` by itself: in the
 * apps, an address on the connected instance. The instance is another origin there
 * and the session lives with the native transport, not in the web view's cookies, so
 * a picture that needs the session has to be read with {@link instanceFetch}. Always
 * false in a browser, and for every address that is not the instance's own.
 */
export function needsInstanceTransport(url: string): boolean {
  return hasTauriInternals() && isInstanceOrigin(url) && isCrossOrigin(url);
}

/**
 * `fetch` for an address that is usually local (a blob, a bundled file) and is now and
 * then on the connected instance: only an address {@link needsInstanceTransport} names
 * takes the instance transport and its session. Every other address is the plain fetch
 * the caller made before, with nothing added.
 */
export function fetchMaybeInstance(url: string, init?: RequestInit): Promise<Response> {
  return needsInstanceTransport(url) ? instanceFetch(url, init) : fetch(url, init);
}

/** Connector requests carry an exact-origin restriction through every native redirect. */
export async function nativeConnectorFetch(request: Request, allowedOrigins: readonly string[]): Promise<Response> {
  return tauriRemoteFetch(request.url, {
    method: request.method, headers: request.headers,
    body: request.body ? await request.arrayBuffer() : undefined,
  }, allowedOrigins);
}

/** Public URL imports use the native public-network checks without an instance session. */
export function nativeFileFetch(url: string, signal: AbortSignal, limits: InstanceFetchLimits): Promise<Response> {
  return tauriRemoteFetch(url, { method: 'GET', credentials: 'omit', signal }, undefined, limits);
}

/** `pending`, or a rejection with the signal's reason as soon as it aborts. */
function untilAborted<T>(pending: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => { reject(signal.reason); };
    signal.addEventListener('abort', onAbort, { once: true });
    pending.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

async function tauriRemoteFetch(url: string, init?: RequestInit, allowedOrigins?: readonly string[], limits?: InstanceFetchLimits): Promise<Response> {
  const { invoke } = (window as unknown as { __TAURI_INTERNALS__: TauriInternals }).__TAURI_INTERNALS__;
  init?.signal?.throwIfAborted();
  for (const limit of [limits?.timeoutMs, limits?.maxResponseBytes]) {
    if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1)) throw new Error('Native request limits require positive integers');
  }
  const req = new Request(url, init);
  // The Rust client has no cookie jar: attach the parked session pair to
  // instance-origin requests so a device-code sign-in survives - and to no
  // other host, ever (see isInstanceOrigin).
  // Request's browser header guard silently strips Cookie. Add the native-only
  // credential after extracting the WebView's permitted request headers.
  const nativeHeaders = Array.from(req.headers.entries());
  /** The session pair this request carries, when it carries one. */
  let carried: string | null = null;
  if (init?.credentials !== 'omit' && !allowedOrigins && instanceSession && instanceSession.origin === instanceOrigin()
    && isInstanceOrigin(url) && !nativeHeaders.some(([name]) => name.toLowerCase() === 'cookie')) {
    nativeHeaders.push(['cookie', instanceSession.cookiePair]);
    carried = instanceSession.cookiePair;
  }
  const bodyBuf = await req.arrayBuffer();
  const signal = init?.signal ?? null;
  signal?.throwIfAborted();
  const answered = invoke<TauriRemoteFetchResponse>('remote_fetch', {
    request: {
      method: req.method,
      url: req.url,
      headers: nativeHeaders,
      body: bodyBuf.byteLength ? Array.from(new Uint8Array(bodyBuf)) : null,
      ...(allowedOrigins ? { allowedOrigins: [...allowedOrigins] } : {}),
      ...(limits?.timeoutMs ? { timeoutMs: Math.min(limits.timeoutMs, 60000) } : {}),
      ...(limits?.maxResponseBytes ? { maxResponseBytes: limits.maxResponseBytes } : {}),
    },
  }).then((resp) => {
    // The instance renews the session by sending the cookie again with a later expiry
    // (Work does on its session, org-config and inbox answers). A browser's own jar
    // takes that in; this transport has no jar, so the pair is read here, before the
    // Response below drops the header as the fetch rules require. Only from an answer
    // of the instance itself to a request that carried this session. Read even when
    // the caller has stopped waiting: the instance has already made the change. An
    // answer that arrives after the person signed in again says nothing about the
    // newer session, so the session in use must still be the one the request carried.
    if (!allowedOrigins && carried && instanceSession && instanceSession.cookiePair === carried
      && instanceSession.origin === instanceOrigin() && isInstanceOrigin(url) && isInstanceOrigin(resp.url)) {
      const renewed = renewedSessionPair(resp.headers);
      if (renewed !== undefined && renewed !== instanceSession.cookiePair) void setInstanceSession(renewed);
    }
    return resp;
  });
  // The native command cannot be cancelled from here. A caller's signal used to be
  // read once, before the request, so a 5 s budget waited for the native limit (60 s
  // by default). The wait now ends with the signal; the native request ends at its
  // own limit, which fetchWithin lowers to the same budget.
  const resp = signal ? await untilAborted(answered, signal) : await answered;
  const body = resp.body instanceof ArrayBuffer ? new Uint8Array(resp.body) : Uint8Array.from(resp.body);
  // Null-body statuses (fetch spec) - Response() throws if handed bytes for them.
  const nullBody = [101, 103, 204, 205, 304].includes(resp.status);
  const out = new Response(nullBody ? null : body, {
    status: resp.status,
    statusText: resp.statusText,
    headers: new Headers(resp.headers),
  });
  Object.defineProperty(out, 'url', { value: resp.url, writable: false });
  return out;
}
