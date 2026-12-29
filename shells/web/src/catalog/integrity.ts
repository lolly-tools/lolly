// SPDX-License-Identifier: MPL-2.0
/**
 * Catalog integrity - web wiring for engine/src/catalog-integrity.ts.
 *
 * UNSIGNED DEVELOPMENT BY DEFAULT: everything here no-ops unless the build pins a catalog
 * public key via the VITE_CATALOG_PUBLIC_KEY_JWK env var (a P-256 public JWK
 * JSON string - printed by `node scripts/sign-catalog.ts --gen-key`). No key
 * ships in this repo; pinning one is a per-deployment decision, made where the
 * catalog is actually signed (sign-catalog.ts writes /catalog/tools/index.sig.json).
 *
 * When a key IS pinned, this fails CLOSED: a missing/unfetchable envelope or an
 * index.json that doesn't match its signed hash throws, and the signed envelope
 * + imported key are exposed (getToolIntegrity) for loadTool call sites to pass
 * as `integrity` opts so per-tool-file digests are enforced before hooks run.
 *
 * One more key can verify, and only in one place: a web app served by a Lolly Work
 * instance accepts that instance's own catalog key, read from the same origin, for
 * envelopes carrying its keyId (catalog/instance-key.ts has the rules). Everywhere
 * else, static hosts and the desktop and mobile apps included, the pinned key is
 * the only key, as before.
 */

// The verifier itself is DYNAMICALLY imported (see `crypto()` below), not because
// it is slow but because it is inert: with no key pinned neither function is ever
// called, yet a static edge from here put engine/src/catalog-integrity.ts - and,
// through its pemToDer import, x509.ts + der-read.ts - on the web shell's boot
// chunk set. This module is reached at boot (bridge/tool-loader.ts, catalog/sync.ts),
// so the import has to be the lazy one. Both public functions below are already
// async, so the await is invisible to callers.
import type { ToolIntegrityOpts } from '../../../../engine/src/loader.ts';
import { getInstanceBase, instanceCatalogKeyId, instanceFetch, instancePath, toolsAreBundled } from '../lib/instance.ts';
import type { CatalogSnapshot } from './snapshot.ts';
import { t } from '../i18n.ts';
import { CatalogRefusedError, isAccessRefused, noteCatalogRefused } from '../lib/catalog-access.ts';

declare global {
  // Merge the optional pin into vite-env.d.ts's minimal ImportMetaEnv - Vite
  // only exposes VITE_-prefixed vars, and this one is unset by default.
  interface ImportMetaEnv {
    readonly VITE_CATALOG_PUBLIC_KEY_JWK?: string;
    readonly VITE_CATALOG_TRUST_MODE?: 'verified' | 'unsigned-dev';
  }
}

// Optional-chained on `env`, not just the var: under plain Node (the test
// runner imports this module via tool-loader.ts → picker.ts) `import.meta.env`
// itself is undefined and the bare read throws at module scope, killing every
// test file whose import graph touches the picker. Vite statically replaces
// `import.meta.env.VITE_*` either way, so the built app still gets the pin.
const PINNED_KEY: string = import.meta.env?.VITE_CATALOG_PUBLIC_KEY_JWK ?? '';
const TRUST_MODE = import.meta.env?.VITE_CATALOG_TRUST_MODE ?? (PINNED_KEY ? 'verified' : 'unsigned-dev');

if (TRUST_MODE !== 'verified' && TRUST_MODE !== 'unsigned-dev') {
  throw new Error(`catalog integrity: unsupported trust mode "${String(TRUST_MODE)}"`);
}
if (TRUST_MODE === 'verified' && !PINNED_KEY) {
  throw new Error('catalog integrity: verified mode has no pinned public key');
}
if (TRUST_MODE === 'unsigned-dev' && PINNED_KEY) {
  throw new Error('catalog integrity: unsigned-dev mode must not carry a catalog public key');
}

interface LoadedCatalog { snapshot: CatalogSnapshot; integrity: ToolIntegrityOpts }
let cached: Promise<LoadedCatalog | null> | null = null;
export const catalogVerificationAvailable = (): boolean => catalogVerificationRequired() && !!globalThis.crypto?.subtle;

/** Whether catalog reads need signature verification, without fetching the envelope. */
export const catalogVerificationRequired = (): boolean => TRUST_MODE === 'verified';

/** The engine verifier, loaded on first use. Only ever reached past a `PINNED_KEY`
 *  guard, so an unsigned build never fetches the chunk at all. */
const crypto = () => import('../../../../engine/src/catalog-integrity.ts');

/**
 * Load and verify one signed catalog. `tools` is the catalog this app runs tools from:
 * the connected instance's, or the app's own where tools are bundled (the iOS App Store
 * app). `workspace` is read only there: the connected instance's catalog, verified with
 * the key the person accepted, to get its assets and its list of tools.
 */
async function load(source: 'tools' | 'workspace' = 'tools'): Promise<LoadedCatalog | null> {
  if (TRUST_MODE === 'unsigned-dev') {
    markUnsignedDevelopmentBuild();
    return null;
  }
  if (!globalThis.crypto?.subtle) {
    markUncheckedCatalog();
    return null;
  }
  const publicKey = await (await crypto()).importSpkiOrJwkPublicKey(PINNED_KEY);
  const [{ fetchSignedCatalogSnapshot }, store, instanceKeys] = await Promise.all([
    import('./snapshot.ts'), import('./trust-store.ts'), import('./instance-key.ts'),
  ]);
  // A tool index and its asset index are signed together, so both are read from one place.
  const own = source === 'tools' && toolsAreBundled(), base = getInstanceBase();
  const at = (path: string): string => (own ? path : source === 'workspace' ? base + path : instancePath(path));
  const origin = new URL(at('/catalog/tools/index.sig.json'), globalThis.location?.href ?? 'http://localhost/').origin;
  // A fresh selector per load, so each sync reads the instance key again and a
  // rotated key takes effect on the next sync.
  const keyFor = instanceKeys.createCatalogKeySelector({
    pinned: publicKey,
    pinnedKeyId: await instanceKeys.keyIdOf(publicKey),
    instanceKey: own ? null : sameOriginInstanceKey(instanceKeys, store),
  });
  const snapshot = await fetchSignedCatalogSnapshot({
    publicKey,
    keyFor,
    fetch: async (path, init) => {
      const resp = await instanceFetch(at(path + (path.includes('?') ? '&' : '?') + 'paged=1'), init);
      if (isAccessRefused(resp.status)) {
        noteCatalogRefused();
        throw new CatalogRefusedError(resp.status, path);
      }
      return resp;
    },
    read: scope => store.readAcceptedCatalog(origin, scope),
    latest: () => store.readLatestAcceptedCatalog(origin),
    accept: (scope, pair) => store.acceptCatalogSnapshot(origin, scope, pair),
  });
  markAcceptedCatalog(snapshot);
  return { snapshot, integrity: { envelope: snapshot.envelope, publicKey: await keyFor(snapshot.envelope) } };
}

/** The instance key reader for this page, or null when the page may use only the
 *  pinned key: inside the desktop and mobile apps, or with an instance on another
 *  origin. The Tauri bridge object is checked for presence alone, because the apps
 *  on Windows and Android serve their bundled copy from an http origin. */
function sameOriginInstanceKey(
  keys: typeof import('./instance-key.ts'), store: typeof import('./trust-store.ts'),
): (() => Promise<import('./instance-key.ts').InstanceCatalogKey | null>) | null {
  const pageOrigin = globalThis.location?.origin ?? null;
  const tauri = (globalThis as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ !== undefined;
  // An app connected to an instance: the one key the person accepted at connect, asked
  // of that instance over the app's own instance transport.
  const acceptedKeyId = keys.connectedInstanceKeyId({ pageOrigin, instanceBase: getInstanceBase(), tauri, acceptedKeyId: instanceCatalogKeyId() });
  if (acceptedKeyId) {
    // The instance's address, which may hold a path: the key document sits under that
    // address, and the saved copy is kept under the same string.
    const instance = getInstanceBase();
    return () => keys.resolveInstanceCatalogKey({
      origin: instance,
      fetch: (url, init) => instanceFetch(url, init),
      load: store.readInstanceKey,
      save: store.saveInstanceKey,
      forget: store.forgetInstanceKey,
      expectedKeyId: acceptedKeyId,
    });
  }
  if (!pageOrigin || !keys.instanceKeyAllowed({ pageOrigin, instanceBase: getInstanceBase(), tauri })) return null;
  return () => keys.resolveInstanceCatalogKey({
    origin: pageOrigin,
    fetch: (url, init) => fetch(url, init),
    load: store.readInstanceKey,
    save: store.saveInstanceKey,
    forget: store.forgetInstanceKey,
  });
}

/** Recovery clears the refusal badge only after a complete authenticated pair. */
function markAcceptedCatalog(snapshot: CatalogSnapshot): void {
  if (typeof document === 'undefined' || !document.body) return;
  document.getElementById('lolly-catalog-refused')?.remove();
  document.getElementById('lolly-unchecked-catalog')?.remove();
  document.documentElement.dataset.catalogTrust = snapshot.assetText === undefined ? 'partially-verified' : snapshot.offline ? 'verified-offline' : 'verified';
  if (snapshot.assetText === undefined) trustBadge('lolly-catalog-state', 'Asset catalog integrity unchecked');
  else if (snapshot.offline) trustBadge('lolly-catalog-state', 'Offline · verified saved catalog');
  else document.getElementById('lolly-catalog-state')?.remove();
}

/** A compact status follows the loaded shell theme without shifting its layout. */
function trustBadge(id: string, message: string, alert = false): void {
  if (typeof document === 'undefined' || !document.body) return;
  let badge = document.getElementById(id);
  if (!badge) {
    badge = document.createElement('div');
    badge.id = id;
    badge.style.cssText = [
      'position:fixed', 'right:calc(12px + var(--safe-right, 0px))', 'bottom:calc(12px + var(--safe-bottom, 0px))',
      'z-index:2147483647', 'max-width:calc(100vw - 24px)', 'padding:6px 12px',
      'border-radius:var(--radius-pill, 999px)', 'border:1px solid hsl(var(--border, 210 15% 50%))',
      'background:hsl(var(--popover, 210 20% 12%))', 'color:hsl(var(--popover-foreground, 0 0% 100%))',
      'font:500 12px/1.4 var(--font-brand, system-ui)', 'overflow-wrap:anywhere', 'pointer-events:none',
    ].join(';');
    document.body.appendChild(badge);
  }
  badge.setAttribute('role', alert ? 'alert' : 'status');
  badge.textContent = message;
}

/** Plain HTTP LAN hosts remain usable, with an explicit integrity state. */
function markUncheckedCatalog(): void {
  if (typeof document === 'undefined' || !document.body) return;
  document.documentElement.dataset.catalogTrust = 'unchecked';
  trustBadge('lolly-unchecked-catalog', 'Catalog integrity unchecked on this connection');
}

const UNSIGNED_DISMISSED = 'lolly-unsigned-catalog-dismissed';

/**
 * Tell a tester the catalog of this build is unsigned. The badge closes, and stays closed
 * through reloads until the app is next opened: it covers controls that need testing.
 * A catalog that was refused or could not be checked keeps its badge.
 */
export function showUnsignedBadge(): void {
  try { if (sessionStorage.getItem(UNSIGNED_DISMISSED)) return; } catch { /* storage refused: show the badge */ }
  trustBadge('lolly-unsigned-catalog', 'Unsigned development catalog');
  const badge = document.getElementById('lolly-unsigned-catalog');
  if (!badge) return;
  void import('../lib/close-button.ts').then(({ closeButton }) => {
    if (badge.querySelector('button')) return;
    const close = closeButton({ size: 'sm', inherit: true, label: t('Dismiss') });
    close.style.pointerEvents = 'auto';
    close.addEventListener('click', () => {
      badge.remove();
      try { sessionStorage.setItem(UNSIGNED_DISMISSED, '1'); } catch { /* closed for this page only */ }
    });
    Object.assign(badge.style, { display: 'flex', alignItems: 'center', gap: '4px', paddingRight: '4px' });
    badge.append(close);
  });
}

/** Mark an unsigned production preview, so it is not mistaken for a release. The dev
 * server is already visibly a developer surface, so only built artifacts carry the badge. */
function markUnsignedDevelopmentBuild(): void {
  if (!import.meta.env?.PROD || typeof document === 'undefined' || !document.body) return;
  document.documentElement.dataset.catalogTrust = 'unsigned-dev';
  showUnsignedBadge();
}

/**
 * The signed envelope + imported public key for loadTool's `integrity` opts,
 * or null when no key is pinned (the unsigned/compat path). Cached; a failed
 * fetch clears the cache so the next sync retries instead of pinning failure.
 */
function catalogLoad(refresh = false): Promise<LoadedCatalog | null> {
  if (refresh) cached = null;
  if (!cached) cached = load().catch((error: unknown) => { cached = null; throw error; });
  return cached;
}

export async function getToolIntegrity(): Promise<ToolIntegrityOpts | null> {
  return (await catalogLoad())?.integrity ?? null;
}

/** Sync refreshes the envelope; a cached tool load can reuse the accepted pair. */
export async function getCatalogSnapshot(refresh = false): Promise<CatalogSnapshot | null> {
  return (await catalogLoad(refresh))?.snapshot ?? null;
}

/**
 * The connected workspace's own signed catalog, where this app runs its bundled tools
 * and takes only data from the workspace. Null everywhere else: there
 * {@link getCatalogSnapshot} already is the instance's catalog.
 */
export async function getWorkspaceCatalogSnapshot(): Promise<CatalogSnapshot | null> {
  return toolsAreBundled() && getInstanceBase() ? (await load('workspace'))?.snapshot ?? null : null;
}

/**
 * Verify freshly-fetched /catalog/tools/index.json bytes against the pinned
 * signed envelope. Resolves silently when no key is pinned; throws on ANY
 * mismatch when one is - the caller treats it as a failed sync (fail closed).
 */
export async function assertToolIndexIntegrity(indexText: string): Promise<void> {
  const integrity = await getToolIntegrity();
  if (!integrity) return;
  const result = await (await crypto()).verifyCatalogEnvelope(
    integrity.envelope,
    new TextEncoder().encode(indexText),
    integrity.publicKey,
  );
  if (!result.ok) {
    throw new Error(`catalog integrity: tool index rejected - ${result.reason}`);
  }
}

/** Whether a sync failed because a catalog did not verify, as opposed to a network fault. */
export function isCatalogTrustFailure(error: unknown): boolean {
  return error instanceof Error && /^(Catalog refused: |catalog integrity: )/.test(error.message);
}

/**
 * Whether a signature-verified catalog was refused solely because its sequence or
 * timestamp sits below this browser's stored watermark (for example after a server
 * database restore or repair). Signature and hash mismatches never match this check.
 */
export function isCatalogRollbackFailure(error: unknown): boolean {
  return error instanceof Error && /^Catalog refused: the catalog offered is older than one already trusted\b/.test(error.message);
}

let catalogTrustRecoveryHandler: (() => void) | null = null;
let catalogTrustResetImpl: ((origin: string) => Promise<unknown>) | null = null;

/** Register the live sync retry callback invoked after an explicit catalog trust reset. */
export function setCatalogTrustRecovery(
  handler: (() => void) | null,
  resetImpl?: ((origin: string) => Promise<unknown>) | null,
): void {
  catalogTrustRecoveryHandler = handler;
  if (resetImpl !== undefined) catalogTrustResetImpl = resetImpl;
}

/** Clear only the active catalog origin's sequence watermarks, preserving all local work. */
export async function resetCurrentCatalogTrust(): Promise<void> {
  // Bundled tools never roll back, so this clears the connected workspace's floor there.
  const signature = toolsAreBundled() ? `${getInstanceBase()}/catalog/tools/index.sig.json` : instancePath('/catalog/tools/index.sig.json');
  const origin = new URL(signature, globalThis.location?.href ?? 'http://localhost/').origin;
  cached = null;
  if (catalogTrustResetImpl) {
    await catalogTrustResetImpl(origin);
  } else {
    const store = await import('./trust-store.ts');
    await store.resetCatalogTrust(origin);
  }
  if (typeof document !== 'undefined') {
    document.getElementById('lolly-catalog-refused')?.remove();
  }
}

/** How long the set-aside note stays up when nobody taps it away. */
const SET_ASIDE_NOTE_MS = 9000;
let setAsideNoted = false;

/**
 * An instance whose catalog this build cannot verify was set aside for this page load,
 * and the tools built into the app are shown. Said once: the note leaves after a few
 * seconds or on a tap, because a note that stays covers the controls below. The state
 * stays readable on the root element for any surface that shows the state later.
 * With `reconnect` (the apps), a tap or Enter on the note also calls `reconnect`.
 * `again` shows the note once more, for the apps after the connect step was closed.
 */
export function noteInstanceCatalogSetAside(instanceBase: string, reconnect?: () => void, again = false): void {
  if (typeof document === 'undefined' || !document.body) return;
  document.documentElement.dataset.catalogInstance = 'set-aside';
  if (setAsideNoted && !again) return;
  setAsideNoted = true;
  let host = instanceBase;
  try { host = new URL(instanceBase).host; } catch { /* keep the raw value */ }
  const id = 'lolly-instance-set-aside';
  // A fresh element, so an earlier note's timer cannot take this one away early.
  if (again) document.getElementById(id)?.remove();
  trustBadge(id, `${host} is signed with a key this app has not accepted. Showing the tools built into this app. Connect to it again in Settings to accept its key.`);
  const note = document.getElementById(id);
  if (!note) return;
  note.style.pointerEvents = 'auto';
  note.style.cursor = 'pointer';
  const dismiss = (): void => { note.remove(); };
  // In the apps the note is also the way back: a tap opens the connect step for this
  // instance, where its key is shown and accepting it is the person's own choice.
  let acted = false;
  const act = (): void => { if (acted) return; acted = true; dismiss(); reconnect?.(); };
  note.addEventListener('click', act, { once: true });
  if (reconnect) {
    note.tabIndex = 0;
    note.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
  }
  setTimeout(dismiss, SET_ASIDE_NOTE_MS);
}

/** A trust failure remains visible even when a previously accepted catalog is saved. */
export function noteCatalogIntegrityFailure(error: unknown): void {
  if (typeof document === 'undefined' || !document.body) return;
  document.documentElement.dataset.catalogTrust = 'refused';
  document.getElementById('lolly-catalog-state')?.remove();
  const message = error instanceof Error ? error.message : 'The catalog could not be verified.';
  trustBadge('lolly-catalog-refused', message, true);
  const badge = document.getElementById('lolly-catalog-refused');
  if (!badge) return;
  if (!isCatalogRollbackFailure(error)) {
    badge.style.pointerEvents = 'none';
    return;
  }
  badge.style.pointerEvents = 'auto';
  badge.style.display = 'inline-flex';
  badge.style.alignItems = 'center';
  badge.style.gap = '10px';
  badge.style.flexWrap = 'wrap';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.catalogTrustReset = 'true';
  btn.textContent = t('Trust current catalog');
  btn.style.cssText = [
    'appearance:none', 'cursor:pointer', 'padding:3px 10px',
    'border-radius:var(--radius-pill, 999px)',
    'border:1px solid currentColor', 'background:transparent', 'color:inherit',
    'font:600 12px/1.3 var(--font-brand, system-ui)',
  ].join(';');
  let busy = false;
  let confirming = false;
  btn.addEventListener('click', () => {
    if (busy || confirming) return;
    confirming = true;
    void (async () => {
      try {
        if (typeof document !== 'undefined') {
          const { confirmDialog } = await import('../components/confirm-dialog.ts');
          const ok = await confirmDialog({
            title: t('Trust current catalog?'),
            message: t('This server offered a validly signed catalog with a lower sequence number than this browser stored earlier, such as after a server restore or repair. Accept the current signed catalog and keep your local work?'),
            confirmLabel: t('Trust current catalog'),
          });
          if (!ok) return;
        }
      } finally { confirming = false; }
      busy = true;
      btn.disabled = true;
      try {
        await resetCurrentCatalogTrust();
        if (catalogTrustRecoveryHandler) catalogTrustRecoveryHandler();
        else globalThis.location?.reload?.();
      } catch {
        busy = false;
        btn.disabled = false;
      }
    })();
  });
  badge.appendChild(btn);
}
