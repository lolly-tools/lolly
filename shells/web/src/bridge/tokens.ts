// SPDX-License-Identifier: MPL-2.0
/**
 * TokensAPI - design tokens for the host UI and token-aware tools.
 *
 * The canonical brand tokens live in the catalog as a `tokens`-type asset (a
 * DTCG document). Discovery is brand-agnostic: the bridge takes the first
 * `type: 'tokens'` asset that is not a published VERSION of another one - the
 * same rule the MCP server's tokens resource and the CLI apply (see
 * pickHeadAssetId, plans/97 section 6a) - rather than pinning a brand-specific id, so a
 * different brand profile's catalog supplies its own tokens with no shell
 * change. The document is handed to engine/src/tokens.js for resolution - so the
 * colour picker can source its swatches from tokens, brand-bound input values can
 * resolve their references, and a token-aware tool can read the whole tree.
 *
 * Versioning (plans/97 section 6a) is layered on top and costs an unversioned install
 * nothing: the head asset IS the edit head, and `forVersion(slug)` opens a
 * read-only surface over a published sibling `<headId>/<slug>`.
 *
 * THE DEFAULT READS ARE THE RENDER SURFACE, not the head. `get`/`colors`/
 * `resolve`/`themes` answer for whatever the section 6a ladder lands on - the `?designv=`
 * override on the current route, else the active version, else the head - because
 * every render on this shell reads them through `host.tokens`: the tool canvas's
 * brand vars, the picker swatches, the engine's token-bound inputs, the export
 * palette. Resolving the ladder at each of those sites instead would be a rule
 * some future call site forgets, and the shell would paint one design system
 * while the tools it frames painted another. `raw()` is the exception and stays
 * the HEAD: it is the document the studio edits and re-installs, and handing an
 * editor a frozen version to write back over the head would destroy the head.
 * With nothing published the ladder answers `latest` and the render surface reads
 * the head document, so an unversioned install resolves exactly as it always did.
 *
 * Loading is offline-safe and degrades gracefully. Discovery prefers the
 * synced asset metadata in IndexedDB (the service worker deliberately BYPASSES
 * /catalog/, so network fetches there fail offline), falling back to a fetch
 * of the catalog index for a cold first load; the document itself prefers the
 * core-prefetched blob in IndexedDB (cached at boot by catalog/sync.js) over a
 * direct fetch of the asset's file. If nothing resolves, an empty set is
 * returned - the picker quietly falls back to its built-in palette - and
 * nothing is memoised, so every subsequent call retries. A brand-ingest flow
 * that installs new tokens must call bust() so the next read re-discovers - 
 * installUserTokens (below) is the canonical write path: it stores the user's
 * own DTCG doc as the `user/tokens/brand` asset, which discovery returns ahead
 * of any catalog tokens (assets._findMetaByType checks the user store first).
 *
 * This is an *additive* v1 capability (HostV1.tokens?), like net/text - a shell
 * that doesn't provide it just doesn't offer token-driven swatches.
 */

// Loaded on demand, not statically: the engine's tokens module carries the colour cluster
// (css-color, brand-derive, color-faces - the whole `engine-util` chunk, 12.9 KB gz), and a
// static edge from this bridge module put all of it on the render-blocking boot payload for
// a resolution step nothing does before first paint (measured 2026-08-26, plans/155 WP-3).
// Both call sites below are already inside async functions, so nothing became more
// asynchronous than it was. Memoised, so the chunk is fetched at most once.
let tokensModPromise: Promise<typeof import('../../../../engine/src/tokens.ts')> | null = null;
const tokensMod = (): Promise<typeof import('../../../../engine/src/tokens.ts')> =>
  (tokensModPromise ??= import('../../../../engine/src/tokens.ts'));
// The versioned design-system model. The ENGINE leaf, not `@lolly/engine` and not
// lib/design-system/versions.ts (its studio re-export): this module is on the boot
// path, and both of those pull the barrel - the same rule the engine imports above
// and below already follow. See scripts/check-bundle-budget.ts.
import {
  DESIGN_VERSION_LATEST, applyPinnedAssets, isVersionSlug, pickHeadAssetId, readVersionIndex,
  resolveDesignVersion, stripVersionIndex, versionAssetId,
} from '../../../../engine/src/design-version.ts';
import { instanceFetch, instancePath } from '../lib/instance.ts';
import { pendingAssetSync } from '../lib/asset-sync.ts';
import { catalogRefused, isAccessRefused, noteCatalogRefused } from '../lib/catalog-access.ts';
import type { BrandRuleV1 } from '@lolly-tools/core/brand-system-v1';
import type { DesignSystemSummary, TokensAPI, TokensSnapshot, TokenSet, TokenResolveOptions } from '@lolly-tools/core/host-v1';
// The design systems this device holds and which one is active (plans/186). A
// type-only import: the registry is handed in through the host slice, so a test's
// narrow stub (no registry) keeps the legacy discovery below byte for byte.
import type { DesignSystemRecord, DesignSystemRegistry } from '../lib/design-system/registry.ts';
import { STARTER_TOKENS_ID } from '../lib/design-system/starter.ts';
import { DEFAULT_DESIGN_SYSTEM_ID, SHIPPED_DESIGN_SYSTEM_ID, designSystemHeadId, designSystemNamespace, slugifyDesignSystemId, withDesignSystemIdentity } from '../../../../engine/src/design-system.ts';
// The exclusion read lives in its own leaf module (not lib/brand-doc.ts, whose
// engine-barrel import would drag studio code into this bridge's boot graph).
import { getExcludedSwatches } from '../lib/brand-exclusions.ts';
import { readRecordedBrandPage, settleBrandPageWrite, withoutRecordedBrandPage, type BrandPageWrite } from '../../../../engine/src/brand-page-address.ts';

/** The catalog-asset slice discovery needs: an id to read the cached blob by,
 *  the file URL to fall back to, and the `brandLock` flag (tokens assets only).
 *  Structurally satisfied both by the asset bridge's stored metadata records and
 *  by raw index.json entries. */
interface TokensAssetMeta {
  id: string;
  formats: Array<{ url: string }>;
  brandLock?: boolean;
}

/** The slice of the host this bridge reads: the asset store's synced metadata
 *  lookup and raw blob access. `catalogOnly` skips the user store - needed to
 *  read the SHIPPED brand's lock flag, which a user asset must not shadow. */
interface TokensHost {
  assets: {
    /** `fetchIfMissing` asks the asset bridge to fetch-and-cache a synced asset
     *  whose blob is not on device yet, instead of answering null - see
     *  readAssetDoc. Declared optional in shape (a stub may take one argument);
     *  every real caller passes it. */
    _getBlob(id: string, opts?: { fetchIfMissing?: boolean }): Promise<Blob | null>;
    _findMetaByType(type: string, opts?: { catalogOnly?: boolean }): Promise<TokensAssetMeta | null>;
  };
  /** Optional: the host log, used once per unreadable version (see forVersion).
   *  Optional so the narrow stub every test builds keeps satisfying this slice. */
  log?(level: string, message: string, ctx?: unknown): void;
  /** Optional: the device's design-system registry (plans/186). With it, the head
   *  is the ACTIVE record's head id; without it, discovery is the legacy
   *  user-first scan, so every existing caller and test is unchanged. */
  designSystems?: DesignSystemRegistry;
}

/** A document-shaped token surface: the HostV1 reads plus the raw document and
 *  the cache-buster. What `createTokensAPI` returns for the head, and what
 *  `forVersion` returns for a published version - one implementation, so a
 *  version can never resolve by different rules from the head. */
export type TokenDocSurface = TokensAPI & Required<Pick<TokensAPI, 'axes' | 'family'>> & {
  rules?(filter?: { kind?: string; toolId?: string; mode?: string }): Promise<BrandRuleV1[]>;
  raw(): Promise<unknown>;
  bust(): void;
};

/** The web shell's tokens surface: HostV1's TokensAPI plus the cache-buster, the
 *  brand-lock query and the version reads (plans/97 section 6a). */
export interface WebTokensAPI extends TokensAPI {
  /** Approved design-system rules matching an optional filter (plan 385 M3). */
  rules?(filter?: { kind?: string; toolId?: string; mode?: string }): Promise<BrandRuleV1[]>;
  /** Drop caches (e.g. after the user imports their own tokens). */
  bust(): void;
  /**
   * The raw effective DTCG document of the EDIT HEAD - the user install if
   * selected in the registry, else the shipped catalog brand. Handed back
   * unresolved so the brand editor can mutate a colour
   * leaf's `$value` and re-install it. Null when no tokens are reachable yet.
   * Memoised alongside the token sets, so a bust() (after installUserTokens)
   * makes the next call re-load the new doc.
   *
   * Deliberately the head, NOT what get()/resolve() answer for: under an active
   * version those read the version (see the module header), and an editor that
   * wrote a frozen version back over the head would erase the head.
   */
  raw(): Promise<unknown>;
  /**
   * The asset id the head document was discovered at (`user/tokens/brand` for a
   * user install, `<ns>/tokens/brand` for a pack), or null when none is
   * reachable. A published version is addressed RELATIVE to it - the studio's
   * version IO reads `<headId>/<slug>`, which is not always a `user/` id.
   */
  headId(): Promise<string | null>;
  /**
   * True when the active design system is read-only. The shipped system reads
   * `brandLock` from its catalog asset; other systems use their own record's
   * lock. Without a registry, retains the shipped catalog's lock verdict.
   */
  isLocked(): Promise<boolean>;
  /**
   * The version this page resolves against right now: the whole section 6a ladder - the
   * `?designv=` override on the current route, else the active version, else
   * `latest` (the head). This is what the default reads already answer for; it is
   * exposed so a caller can NAME the answer (a banner, a log line) without
   * re-deriving the rule. Nothing published and no override ⇒ always `latest`,
   * which is what makes an unversioned system behave exactly as it did before section 6a.
   */
  activeSlug(): Promise<string>;
  /**
   * A read-only surface over ONE named document. `latest` returns the head
   * surface, so a caller that resolved the ladder can use the answer
   * unconditionally without branching.
   *
   * Memoised per slug and cleared by bust(). Asset tokens are rewritten through
   * the version's pins at load (applyPinnedAssets), so `{asset.logo.x}` resolves
   * to the preserved bytes wherever the head's have since changed. A version
   * whose asset or bytes are unreadable falls back to the HEAD document and logs
   * once: a missing version must degrade to today's behaviour, never to a blank
   * render.
   */
  forVersion(slug: string): TokenDocSurface;
  /** The design systems on this device (plans/186). Without a registry, one entry
   *  describing the discovered head, so a caller never has to branch. */
  list(): Promise<DesignSystemSummary[]>;
  /** The active design system (plans/186); null only before anything resolves. */
  active(): Promise<DesignSystemSummary | null>;
  /** One immutable snapshot of the render context - render document, active system,
   *  resolved version, theme selection (plans/222). What the `.penpot` exporter
   *  carries so the file matches the render. Always present on the web shell. */
  snapshot(): Promise<TokensSnapshot>;
  /** The active record itself - the web shell's full shape, for the studio and the
   *  switcher. Null without a registry. */
  activeRecord(): Promise<DesignSystemRecord | null>;
  /** Drop caches. `lock: true` also drops the memoised build-lock verdict, which a
   *  plain bust keeps on purpose (a build fact) - a design-system SWITCH is the one
   *  event that must reset it. */
  bust(opts?: { lock?: boolean }): void;
}

const ASSET_INDEX_URL = '/catalog/assets/index.json?paged=1';

/** The user-installed brand tokens' well-known asset id. Its presence flips
 *  discovery away from the catalog's tokens (e.g. `lolly/tokens/brand`) - the
 *  shell's branded/unbranded signal (plans/archive/brand-token-contract.md section 5). */
export const USER_TOKENS_ID = 'user/tokens/brand';

/**
 * The meta key a head record keeps Brand Studio's writer stamp under: the page load
 * that wrote the head and the edit it holds (lib/design-system/edit-journal.ts
 * `WriterStamp`). Every other head write leaves it out, so a stamp is only ever on the
 * bytes that page wrote.
 */
export const JOURNAL_WRITER_META = 'journalWriter';

/** The host slice installUserTokens needs: the asset store's user-upload writer
 *  plus (when wired) this module's own live tokens instance, to bust its caches
 *  and honour the brand lock. The record parameter mirrors bridge/assets.ts's
 *  UserAssetRecord for the fields we set - the same contract the picker's
 *  uploads write. */
export interface InstallTokensHost {
  assets: {
    _uploadUserAsset(record: {
      id: string;
      type: 'tokens';
      format: string;
      blob: Blob;
      version?: string;
      meta?: Record<string, unknown>;
    }, opts?: { skipQuota?: boolean }): Promise<void>;
    /** Required for a VERSION write, and only for that: immutability cannot be
     *  enforced without reading the ledger the head already carries. Optional so
     *  every existing (head-only) caller keeps satisfying this slice. */
    _getBlob?(id: string): Promise<Blob | null>;
    /** Read for its `meta.name` when a head write names no label - see the
     *  install below. Optional: a host without it just falls back to the default
     *  name, which is what every caller got before. */
    _getUserRecord?(id: string): Promise<{ meta?: Record<string, unknown> } | null>;
  };
  tokens?: TokensAPI & { bust?(): void; isLocked?(): Promise<boolean> };
  /** Optional: the design-system registry (plans/186). With it a head write goes
   *  to the ACTIVE system's head (or `opts.system`'s), and a first install while
   *  the shipped system is active creates the `default` record - which is what a
   *  first install always did, now with a record to show for it. */
  designSystems?: DesignSystemRegistry;
}

/** Thrown when a brand override is attempted on a locked (authoritative) brand.
 *  UI should gate on host.tokens.isLocked() so this stays a defence-in-depth
 *  backstop rather than a path users reach. */
export class BrandLockedError extends Error {
  constructor() {
    super('This design system is fixed and can’t be changed.');
    this.name = 'BrandLockedError';
  }
}

/**
 * Thrown when a publish names a version the head's ledger already lists. A
 * published version is a permanent contract - the same rule the asset schema
 * states for every id - so the name is refused rather than the bytes replaced.
 *
 * The LEDGER is what makes a version permanent, not the asset: an orphan asset
 * left by a half-finished publish (the version written, the ledger write lost)
 * names nothing and is reclaimable, which is why this check reads the head.
 */
export class VersionExistsError extends Error {
  constructor(slug: string) {
    super(`A version named “${slug}” already exists, and a published version can’t be replaced.`);
    this.name = 'VersionExistsError';
  }
}

/**
 * Install the user's own brand tokens (plans/archive/brand-token-contract.md section 5):
 * validate + write the DTCG document as the well-known `user/tokens/brand`
 * asset, then bust the tokens caches so the very next get()/resolve() re-runs
 * discovery - which now returns the user asset ahead of the shipped brand.
 *
 * Refuses edits to the active system when it is locked. An explicit `system`
 * targets a separate record for creation, import or sync, even while a locked
 * system is active. The shipped catalog's material is never written here.
 * Every studio, import and font edit goes through this write path.
 *
 * `versionSlug` switches to the VERSION path (plans/97 section 6a): the document is
 * written as the immutable sibling `user/tokens/brand/<slug>` instead of the
 * head. Immutability is enforced HERE, at the same chokepoint, because that is
 * the only place no caller can go around. Everything about the head write below
 * is unchanged, so a system that never publishes writes the same bytes it always
 * did.
 */
export async function installUserTokens(
  host: InstallTokensHost, doc: unknown,
  opts: {
    /** Renames the target design system. Pass it only for an explicit rename or
     *  a create; a routine write that passes one renames whatever is active. */
    label?: string;
    /** The name a design system gets if this write has to CREATE one (the first
     *  write on a device still on the shipped system). Never renames an existing
     *  system, so an edit or an import that wants a name for a fresh system uses
     *  this, not `label`. */
    labelIfNew?: string;
    versionSlug?: string; allowVersionWrite?: boolean;
    /** Which design system to write (plans/186). Default: the active one. */
    system?: string;
    /**
     * Skip the quota guard on this write. For ONE caller: the copy-on-write
     * preserver repointing pins while a delete is in flight
     * (bridge/version-assets.ts). That write is a few KB of JSON replacing a few
     * KB of JSON at the same id, inside an operation that is net-freeing space - 
     * charging it full size lets a near-full device refuse the delete, which
     * leaves the user unable to free the storage the refusal is about.
     */
    skipQuota?: boolean;
    /**
     * How this write treats a brand page address (plan 351 B5, settleBrandPageWrite).
     * Absent, this head's own setting stands, so a new head from a copy or a fork has none.
     */
    brandPage?: BrandPageWrite;
    /** Brand Studio's stamp for the edit this head write holds (JOURNAL_WRITER_META).
     *  A head write only; a version write never carries one. */
    journalWriter?: { writer: string; seq: number };
  } = {},
): Promise<void> {
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
    throw new Error('installUserTokens: expected a DTCG token document (a plain object)');
  }
  const target = await writeTarget(host, opts.system, opts.label || opts.labelIfNew);
  const headId = target.headId;

  if (!opts.versionSlug) {
    const settled = settleBrandPageWrite(doc, opts.brandPage ? null : await readJsonBlob(await host.assets._getBlob?.(headId).catch(() => null) ?? null), opts.brandPage);
    await host.assets._uploadUserAsset({
      id: headId,
      type: 'tokens',
      format: 'json',
      blob: new Blob([JSON.stringify(settled)], { type: 'application/json' }),
      version: '1.0.0',
      meta: {
        name: await headName(host, headId, opts.label ?? target.label),
        ...(opts.journalWriter ? { [JOURNAL_WRITER_META]: { writer: opts.journalWriter.writer, seq: opts.journalWriter.seq } } : {}),
      },
    }, { skipQuota: opts.skipQuota });
    if (target.record && opts.label && opts.label !== target.record.label) {
      await host.designSystems?.put({ ...target.record, label: opts.label }).catch(() => { /* label is cosmetic */ });
    }
    // The web tokens API memoises the doc + per-theme sets (see createTokensAPI);
    // bust so nothing keeps serving the outgoing brand. Optional-chained: a host
    // without the tokens capability just installs for the next boot.
    host.tokens?.bust?.();
    return;
  }

  const slug = opts.versionSlug;
  // Publishing is deliberate, so it has to be asked for in words: a caller that
  // merely passed a slug through from somewhere cannot mint a permanent version.
  if (!opts.allowVersionWrite) {
    throw new Error('installUserTokens: a version write must be explicit (allowVersionWrite)');
  }
  if (!isVersionSlug(slug)) {
    throw new Error(`installUserTokens: “${slug}” is not a usable version name`);
  }
  // Fail closed. Without a read there is no ledger, and without the ledger this
  // write could silently replace a published version - the one thing versioning
  // promises it never does.
  if (!host.assets._getBlob) {
    throw new Error('installUserTokens: a version write needs assets._getBlob to check the ledger');
  }
  const headDoc = await readJsonBlob(await host.assets._getBlob(headId).catch(() => null));
  if (readVersionIndex(headDoc).versions.some(v => v.slug === slug)) throw new VersionExistsError(slug);
  // A version is a leaf of the head's history and never carries a ledger of its
  // own - a stale copy of the list would be a second source of truth the moment
  // the next version lands. Callers pass stripVersionIndex output.
  if (readVersionIndex(doc).versions.length) {
    throw new Error('installUserTokens: a version payload must not carry a version ledger');
  }

  await host.assets._uploadUserAsset({
    id: versionAssetId(headId, slug),
    type: 'tokens',
    format: 'json',
    blob: new Blob([JSON.stringify(doc)], { type: 'application/json' }),
    version: '1.0.0',
    meta: { name: opts.label ?? slug, kind: 'design-version', slug },
  });
  // No bust(): the head document is untouched, so every cache still holds what
  // the app is actually rendering. The ledger write that follows busts.
}

/**
 * What a head write should call the design system.
 *
 * A caller's own `label` wins. With none, the name already on the record is kept
 * rather than reset: every head write is a read-modify-write of the SAME asset,
 * and the machinery that writes it for its own reasons (copy-on-write pin
 * repointing, publish, activate, restore) has no business renaming a system
 * somebody called "Acme". 'Brand tokens' is only the name of a system that never
 * had one - which is exactly what an unlabelled write produced before, so a
 * first install is unchanged.
 */
async function headName(host: InstallTokensHost, headId: string, label?: string): Promise<string> {
  if (label) return label;
  try {
    const prev = (await host.assets._getUserRecord?.(headId))?.meta?.name;
    if (typeof prev === 'string' && prev) return prev;
  } catch { /* unreadable store - fall through to the default */ }
  return 'Brand tokens';
}

/**
 * Where a head write goes (plans/186 section 3.3). Without a registry: the legacy
 * id, as always. With one: `opts.system`'s head, else the active record's - and
 * when the active record is the SHIPPED system (nothing of the person's yet),
 * the `default` record is created and activated first, which is exactly what a
 * first install used to mean when it shadowed the catalog. A record whose
 * material is read-only (the material lock, section 3.5) refuses the write.
 *
 * When the shipped system is a real brand (Lolly Demo, an ingested one), that
 * first `default` is a copy the person owns: it is named "<name> copy" and the
 * catalog's own system stays listed, unchanged. The blank starter is
 * different: a first edit there is someone starting their own brand, so it keeps
 * a placeholder name for the studio to ask about (views/start/brand.ts).
 *
 * A `default` that is already here is the person's earlier work. An edit made
 * with the shipped system active starts a new copy, so that earlier work is
 * first kept as a system of its own (keepEarlierDefault) and is never written over.
 *
 * A system that came with the app or an instance beside the catalog's own (a
 * companion, companions.ts) is treated the same way: the first edit turns the
 * edited record into the person's copy, and an untouched twin takes its place
 * (keepCompanionOriginal). The blank starter companion is edited in place.
 */
async function writeTarget(
  host: InstallTokensHost, system: string | undefined, label: string | undefined,
): Promise<{ headId: string; label?: string; record: DesignSystemRecord | null }> {
  const reg = host.designSystems;
  if (!reg) {
    if (await host.tokens?.isLocked?.()) throw new BrandLockedError();
    return { headId: USER_TOKENS_ID, record: null };
  }
  let record = system ? await reg.get(system) : await reg.active();
  if (system && !record) throw new Error(`installUserTokens: no design system “${system}” on this device`);
  if (!record || record.source.kind === 'shipped') {
    if (system) throw new Error('installUserTokens: the shipped design system is read-only');
    if (record?.locked || await host.tokens?.isLocked?.()) throw new BrandLockedError();
    const existing = await reg.get(DEFAULT_DESIGN_SYSTEM_ID);
    const now = Date.now();
    // A real shipped brand; never the blank starter (see above).
    const shipped = record && record.catalog?.available !== false && record.headId !== STARTER_TOKENS_ID ? record : null;
    if (existing) await keepEarlierDefault(host, reg, existing);
    record = {
      id: DEFAULT_DESIGN_SYSTEM_ID,
      label: label || (shipped ? copyLabel(shipped.label) : 'My design system'),
      ns: designSystemNamespace(DEFAULT_DESIGN_SYSTEM_ID),
      headId: designSystemHeadId(DEFAULT_DESIGN_SYSTEM_ID),
      source: shipped ? { kind: 'local', from: 'shipped' } : { kind: 'local' },
      locked: false,
      createdAt: now,
      lastUsedAt: now,
    };
    await reg.put(record);
    await reg.setActive(record.id);
  } else if (!system && isCompanionOriginal(record)) {
    record = await keepCompanionOriginal(host, reg, record);
  }
  // The material lock guards the ACTIVE-system write path - the studio's, which
  // names no system. A write that names its target is the import, the sync or
  // the copy bringing a system's own material down, and those are how a locked
  // system gets its bytes in the first place.
  if (record.locked && !system) throw new BrandLockedError();
  return { headId: record.headId, label: record.label, record };
}

/** The name a person's copy of a system gets. Plain English: a name the person can change. */
function copyLabel(name: string): string {
  return `${name} copy`;
}

/** A system offered beside the catalog's own that still stands for its original. */
function isCompanionOriginal(record: DesignSystemRecord): boolean {
  const source = record.source;
  return source.kind === 'local' && source.from === 'app' && !!source.companion && source.companion.tokens !== STARTER_TOKENS_ID && !record.locked;
}

/** A JSON document from a stored blob, or null when there is none to read. */
async function storedDoc(host: InstallTokensHost, id: string): Promise<Record<string, unknown> | null> {
  try {
    const blob = await host.assets._getBlob?.(id);
    const doc: unknown = blob ? JSON.parse(await blob.text()) : null;
    return typeof doc === 'object' && doc !== null && !Array.isArray(doc) ? doc as Record<string, unknown> : null;
  } catch { return null; }
}

/**
 * A new system holding `doc`, with a free id made from `label`. The pointer is
 * untouched. A logo the document borrows from another system gets a row of its
 * own at the next ownership pass (logo-ownership.ts ensureOwnLogos).
 */
async function addSystem(
  host: InstallTokensHost, reg: DesignSystemRegistry,
  opts: { label: string; doc: Record<string, unknown>; source: DesignSystemRecord['source']; createdAt: number },
): Promise<DesignSystemRecord> {
  const taken = new Set((await reg.list()).map(r => r.id));
  taken.add(DEFAULT_DESIGN_SYSTEM_ID); taken.add(SHIPPED_DESIGN_SYSTEM_ID);
  const base = slugifyDesignSystemId(opts.label);
  let id = base;
  for (let n = 2; taken.has(id) && n < 1000; n++) id = `${base.slice(0, 48 - String(n).length - 1)}-${n}`;
  if (taken.has(id)) throw new Error('design systems: no free id for that name');
  const record: DesignSystemRecord = {
    id, label: opts.label, ns: designSystemNamespace(id), headId: designSystemHeadId(id),
    source: opts.source, locked: false, createdAt: opts.createdAt, lastUsedAt: Date.now(),
  };
  await reg.put(record);
  await installUserTokens(host, withDesignSystemIdentity(stripVersionIndex(opts.doc), { id, label: opts.label }), { system: id, label: opts.label });
  return record;
}

/**
 * Keep the work in `default` as a system of its own before a new copy takes the
 * `default` id. A default with no stored document has nothing to keep.
 */
async function keepEarlierDefault(host: InstallTokensHost, reg: DesignSystemRegistry, existing: DesignSystemRecord): Promise<void> {
  const doc = await storedDoc(host, existing.headId);
  if (doc) await addSystem(host, reg, { label: existing.label, doc, source: existing.source, createdAt: existing.createdAt });
}

/**
 * The first edit of a companion: an untouched twin takes the companion's name,
 * place and "came with" line, and the edited record becomes the person's copy.
 * The record keeps its id, so the edit being saved and its journal still point there.
 */
async function keepCompanionOriginal(host: InstallTokensHost, reg: DesignSystemRegistry, record: DesignSystemRecord): Promise<DesignSystemRecord> {
  const source = record.source;
  if (source.kind !== 'local' || !source.companion) return record;
  // The catalog's own document when it can still be read. Otherwise what this
  // record holds, which is the original for a record nobody has edited.
  const doc = await storedDoc(host, source.companion.tokens) ?? await storedDoc(host, record.headId);
  if (!doc) return record;
  const twin = await addSystem(host, reg, { label: source.companion.label, doc, source, createdAt: record.createdAt });
  const copy: DesignSystemRecord = { ...record, label: copyLabel(record.label), source: { kind: 'local', forkedFrom: { id: twin.id } }, createdAt: Date.now() };
  await reg.put(copy);
  return copy;
}

/** Parse a JSON blob, or null when there is nothing readable there. */
/**
 * The user's own design system as a document, with its name - for a `.lolly` share file
 * to carry (lib/lolly-pack.ts `designSystem`). Null when this device has installed none:
 * the brand pack's tokens are the pack's to travel, not the file's.
 */
export async function readUserDesignSystem(
  host: {
    assets: { _getBlob(id: string): Promise<Blob | null>; _getUserRecord?(id: string): Promise<{ meta?: { name?: unknown } } | null> };
    designSystems?: DesignSystemRegistry;
  },
): Promise<{ doc: Record<string, unknown>; label?: string; id?: string; source?: { kind: string; instance?: string } } | null> {
  const record = await host.designSystems?.active().catch(() => null) ?? null;
  if (record && record.source.kind === 'shipped') return null;
  const headId = record?.headId || USER_TOKENS_ID;
  // A share file does not hand on the setting behind a recorded brand page address (plan 351 B5).
  const doc = withoutRecordedBrandPage(await readJsonBlob(await host.assets._getBlob(headId).catch(() => null)));
  if (!doc || typeof doc !== 'object') return null;
  const name = record?.label || (await host.assets._getUserRecord?.(headId).catch(() => null))?.meta?.name;
  // The identity a share file carries (plans/186 section 3.8): the id, and for a
  // hosted system where it came from, so a recipient can add it by link.
  const source = record
    ? { kind: record.source.kind, ...(record.source.kind === 'hosted' ? { instance: record.source.instance } : {}) }
    : undefined;
  return {
    doc: doc as Record<string, unknown>,
    ...(typeof name === 'string' && name ? { label: name } : {}),
    ...(record ? { id: record.id } : {}),
    ...(source ? { source } : {}),
  };
}

async function readJsonBlob(blob: Blob | null): Promise<unknown> {
  if (!blob) return null;
  try { return JSON.parse(await blob.text()); } catch { return null; }
}

/**
 * The read surface over ONE document loader: get/colors/resolve/themes/raw/bust.
 *
 * Factored out so the head and a published version cannot drift - the per-theme
 * memo, the never-cache-an-empty-set rule and the swatch-exclusion filter are
 * written once and both surfaces get them. `loadDoc` is called at most once per
 * successful load; a null result is not memoised, so a document that was not
 * reachable yet (boot sync still running) is retried on the next call.
 */
function tokenSurface(loadDoc: () => Promise<unknown>): TokenDocSurface {
  const setByTheme = new Map<string, TokenSet>(); // theme key ('' = default) → token set, cached once non-empty
  let docPromise: Promise<unknown> | null = null;

  async function doc(): Promise<unknown> {
    // Memoise a successful load; clear on failure so the next call retries
    // (e.g. after boot sync finishes caching the blob).
    if (!docPromise) docPromise = loadDoc().then(d => { if (!d) docPromise = null; return d; });
    return docPromise;
  }

  async function ensure(opts: TokenResolveOptions = {}): Promise<TokenSet> {
    const { tokenSelectionKey } = await import('../../../../engine/src/token-selection.ts');
    const key = tokenSelectionKey(opts);
    if (setByTheme.has(key)) return setByTheme.get(key)!;
    const { createTokenSet } = await tokensMod();
    const set = createTokenSet(await doc(), opts);
    if (set.size > 0) { if (setByTheme.size >= 64) setByTheme.delete(setByTheme.keys().next().value!); setByTheme.set(key, set); } // don't cache an empty (failed) load
    return set;
  }

  return {
    /** The resolved token set for the active (or named) theme. */
    get: (opts = {}) => ensure(opts),
    /** Colour tokens as picker-ready swatches ({ ref, value, name, group, cmyk }).
     *  Swatches on the doc's exclusion list (a "deleted" derived ramp step - 
     *  the studio hides it, the token keeps resolving) are filtered here so
     *  every picker honours the exclusion without each caller re-reading it. */
    colors: async (opts = {}) => {
      const list = (await ensure(opts)).colors();
      const excluded = new Set(getExcludedSwatches(await doc()));
      if (!excluded.size) return list;
      const { aliasPath } = await tokensMod();
      // Exclusion keys are brand-doc keys, which ALWAYS carry a `color.` root
      // (brand-doc.ts prepends one when a doc's colour leaves live under some
      // other top-level group) - the engine's token paths for such docs don't.
      // Match both forms so an exclusion written against the prefixed key
      // still hides that swatch here.
      return list.filter(c => {
        const p = aliasPath(c.ref) ?? c.ref;
        return !excluded.has(p) && !excluded.has(p.startsWith('color.') ? p : `color.${p}`);
      });
    },
    /** Resolve a `{path}` alias (or bare path) to its value. */
    resolve: async (ref, opts = {}) => (await ensure(opts)).resolve(ref),
    /** The raw effective DTCG document (see WebTokensAPI.raw). */
    inspect: async (opts = {}) => { const { inspectTokenDocument } = await import('../../../../engine/src/token-inspect.ts'); return inspectTokenDocument(await doc(), opts); },
    raw: () => doc(),
    /** Theme names declared in the document. */
    themes: async () => (await ensure()).themes(),
    /** Every theme group with its meaning (plans/319); structure only. */
    axes: async () => (await import('../../../../engine/src/token-context.ts')).tokenAxesOf(await doc()),
    /** Every colourway's colour for one role, canonical first (plans/319). Reads
     *  through the per-selection memo above, so a family read and the `get()` of
     *  the same choices share one token set. */
    family: async (role, opts = {}) => {
      const { tokenFamily } = await import('../../../../engine/src/token-context.ts');
      return tokenFamily(await doc(), role, opts, ensure);
    },
    /** Approved design-system rules matching an optional filter (plan 385 M3). */
    rules: async (filter = {}) => {
      const { tokenRulesOf } = await import('../../../../engine/src/brand-rules.ts');
      return tokenRulesOf(await doc(), filter);
    },
    /** Drop the memoised document and per-theme sets. */
    bust() { setByTheme.clear(); docPromise = null; },
  };
}

/**
 * The `?designv=` render override on the current route, or null.
 *
 * Top rung of the section 6a ladder and the author's testing lever ("check against
 * `latest`, fix, then publish"). It is read HERE, in the bridge, rather than
 * threaded from the view that mounted a tool, for the same reason the rest of
 * the ladder lives here: a render reads `host.tokens`, and a rule applied at
 * each mount site is a rule the next mount site forgets. The reserved name is
 * the engine's (`RESERVED` in url-mode.ts, documented in docs/url-mode.md).
 *
 * A plain hand-written string read, not `parseUrlState`: this is on the boot
 * path, the engine's URL parser wants a manifest it has no business having, and
 * the common answer has to cost an `indexOf` - which is what the `includes`
 * guard buys, since a URL with no `designv` in it never builds a params object.
 * Reading the raw query also cannot miss a packed (`z=`) link, because
 * `serializeUrlState` never writes `designv` into one: a version belongs to the
 * design system it was published in, not to whoever opens the link.
 */
function urlDesignVersion(): string | null {
  try {
    const hash = typeof location === 'undefined' ? '' : (location.hash || '');
    if (!hash.includes('designv=')) return null;
    const q = hash.indexOf('?');
    if (q < 0) return null;
    return new URLSearchParams(hash.slice(q + 1)).get('designv') || null;
  } catch { return null; }   // sandboxed / no location - the head, as always
}

/** What `list()`/`active()` answer WITHOUT a registry: one entry for the discovered
 *  head - `default` for a user install, `shipped` for the catalog - so a caller
 *  written against plans/186 works on a host that predates it. */
function legacySummary(headId: string | null): DesignSystemSummary {
  const user = !!headId && headId.startsWith('user/');
  return {
    id: user ? DEFAULT_DESIGN_SYSTEM_ID : SHIPPED_DESIGN_SYSTEM_ID,
    label: user ? 'My design system' : 'Lolly',
    source: user ? 'local' : 'shipped',
    active: true,
    locked: false,
    headId,
  };
}

/** The active theme selection a render document declares of itself: its
 *  `$metadata.activeThemes`/`activeSets`. This IS the selection that produced the
 *  canvas (the render surface resolves against the doc's own active theme), so an
 *  exporter carries it verbatim rather than reading the chrome light/dark toggle,
 *  which is a different thing (plans/222). Empty when the doc names none. */
function readActiveSelection(doc: unknown): { activeThemes?: string[]; activeSets?: string[] } {
  const meta = doc && typeof doc === 'object' && !Array.isArray(doc)
    ? (doc as { $metadata?: unknown }).$metadata : null;
  if (!meta || typeof meta !== 'object') return {};
  const m = meta as { activeThemes?: unknown; activeSets?: unknown };
  const strs = (v: unknown): string[] | undefined =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined;
  const out: { activeThemes?: string[]; activeSets?: string[] } = {};
  const themes = strs(m.activeThemes); if (themes?.length) out.activeThemes = themes;
  const sets = strs(m.activeSets); if (sets?.length) out.activeSets = sets;
  return out;
}

/**
 * The global an automation driver sets, before the app loads, to give the page a design
 * system for its renders (plan 291 M4): the Node shells' browser tier does so for
 * `lolly run --file`, `lolly check --file` and an active terminal system, so a page
 * resolves token links in the system the caller lowered and checked against. Read once
 * at boot by createTokensAPI and removed.
 */
export const AUTOMATION_DESIGN_SYSTEM_GLOBAL = '__lollyAutomationDesignSystem';

/** Which system that document is (its id, name and source), set beside it. */
export const AUTOMATION_DESIGN_SYSTEM_NAME_GLOBAL = '__lollyAutomationDesignSystemName';

/** Take the automation document's name off the global, once; null when it has none. */
function takeAutomationSummary(): DesignSystemSummary | null {
  const g = globalThis as Record<string, unknown>;
  const value = g[AUTOMATION_DESIGN_SYSTEM_NAME_GLOBAL] as { id?: unknown; label?: unknown; source?: unknown } | undefined;
  try { delete g[AUTOMATION_DESIGN_SYSTEM_NAME_GLOBAL]; } catch { g[AUTOMATION_DESIGN_SYSTEM_NAME_GLOBAL] = undefined; }
  if (!value || typeof value.id !== 'string' || typeof value.label !== 'string') return null;
  return { id: value.id, label: value.label, source: value.source === 'file' ? 'file' : 'local', active: true, locked: false, headId: null };
}

/** Take the automation design system off the global, once; null when none was given. */
function takeAutomationDesignSystem(): Record<string, unknown> | null {
  const g = globalThis as Record<string, unknown>;
  if (!(AUTOMATION_DESIGN_SYSTEM_GLOBAL in g)) return null;
  const value = g[AUTOMATION_DESIGN_SYSTEM_GLOBAL];
  try { delete g[AUTOMATION_DESIGN_SYSTEM_GLOBAL]; } catch { g[AUTOMATION_DESIGN_SYSTEM_GLOBAL] = undefined; }
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function createTokensAPI(host: TokensHost): WebTokensAPI {
  let catalogMetaPromise: Promise<TokensAssetMeta | null> | null = null;
  /**
   * The render document an automation driver started this page with, or null. Only an
   * init script that runs before the app can set it, and it is read here, at boot, then
   * removed, so nothing a file, a link or a tool does later can change the system a page
   * renders in. Memory only: nothing is installed or stored, and the edit head (`raw()`)
   * is untouched.
   */
  const automationDoc = takeAutomationDesignSystem();
  const automationSummary = takeAutomationSummary();

  /** The first catalog asset with `type: 'tokens'`, or null if there is none
   *  reachable. Synced metadata first - present and offline-safe once boot
   *  sync ran - then the network index (cold first load, before sync).
   *  `catalogOnly` reads the SHIPPED brand (skips the user store) - used to read
   *  the un-shadowable `brandLock` flag. */
  async function findTokensAsset(catalogOnly = false): Promise<TokensAssetMeta | null> {
    try {
      const meta = await host.assets._findMetaByType('tokens', { catalogOnly });
      if (meta) return meta;
      const syncing = pendingAssetSync();
      if (syncing) {
        await syncing;
        const synced = await host.assets._findMetaByType('tokens', { catalogOnly });
        if (synced) return synced;
      }
    } catch { /* IDB unavailable / not synced yet - fall through to the index */ }
    // A catalog this instance refused (signed out) is not asked again on every read.
    if (catalogRefused()) return null;
    try {
      // The catalog index carries only shipped assets, so it is catalog-only by
      // construction - the right cold-load source for both callers.
      const resp = await instanceFetch(instancePath(ASSET_INDEX_URL));
      if (isAccessRefused(resp.status)) noteCatalogRefused();
      if (resp.ok) {
        const idx = await resp.json() as { brandTokens?: string | null; assets?: Array<TokensAssetMeta & { type?: string }> };
        // The SAME descendant-exclusion rule _findMetaByType applies (plans/97
        // section 6a): a pack that ships published versions puts several `type:'tokens'`
        // entries in this index, and index order must never decide which of them
        // is the design system. This reader also supplies the un-shadowable
        // brandLock flag, so a mis-pick here would be a mis-picked LOCK too.
        const tokens = (idx.assets ?? []).filter(a => a.type === 'tokens');
        const headId = 'brandTokens' in idx ? idx.brandTokens : pickHeadAssetId(tokens.map(a => a.id));
        return tokens.find(a => a.id === headId) ?? null;
      }
    } catch { /* offline with nothing synced */ }
    return null;
  }

  /** The SHIPPED brand's tokens asset (never a user install). Memoised - its
   *  brandLock flag is a build fact that doesn't change within a session. */
  function catalogTokensAsset(): Promise<TokensAssetMeta | null> {
    if (!catalogMetaPromise) {
      catalogMetaPromise = findTokensAsset(true).then(m => { if (!m) catalogMetaPromise = null; return m; });
    }
    return catalogMetaPromise;
  }

  /** Read + parse one tokens asset's DTCG document (cached blob first, then a
   *  direct fetch of its file). Null when neither is reachable yet. */
  async function readAssetDoc(asset: TokensAssetMeta): Promise<unknown> {
    // 1) The core-prefetched blob - present and offline-safe once boot sync ran.
    //    Read the bytes directly; minting/fetching an object URL just to re-parse
    //    in-memory JSON would pin an unused URL in the asset bridge's cache.
    //    `fetchIfMissing`: on a COLD load this read runs before the idle core
    //    prefetch, so the blob is not there yet. Letting the asset bridge fetch it
    //    means the bytes are checksum-verified and stored under the key that
    //    prefetch checks, so the prefetch skips the file instead of downloading it
    //    again - the duplicate brand.json fetch scripts/check-first-load.ts caught
    //    on 2026-09-12. Step 2 below stays for the case this cannot serve: an asset
    //    whose metadata has not synced yet (nothing to fetch BY), or no IndexedDB.
    try {
      const blob = await host.assets._getBlob(asset.id, { fetchIfMissing: true });
      if (blob) return JSON.parse(await blob.text());
    } catch { /* not cached, or the fetch/checksum failed - fall through */ }
    // 2) Direct fetch of the asset's file - first load, before the blob is cached.
    try {
      const url = asset.formats[0]?.url;
      if (url) {
        // instancePath: cold-load metas come from the raw network index, whose
        // format URLs are root-relative (synced metas are already absolute).
        const resp = await instanceFetch(instancePath(url), { cache: 'no-store' });
        if (resp.ok) return await resp.json();
      }
    } catch { /* offline and not yet prefetched */ }
    return null;
  }

  /** The tokens asset the app resolves against - the HEAD of the design system.
   *  Split out of the document load because a version asset is addressed
   *  relative to it (`<headId>/<slug>`), so both readers need the same answer. */
  async function headAsset(): Promise<TokensAssetMeta | null> {
    const catalog = await catalogTokensAsset();
    // With a registry (plans/186) the head is the ACTIVE record's, no scan: the
    // shipped record means the catalog, any other record means its own head id.
    // A record whose head bytes are gone (a half-finished remove) falls back to
    // the catalog rather than rendering nothing.
    const reg = host.designSystems;
    if (reg) {
      const record = await reg.active().catch(() => null);
      if (record && record.source.kind !== 'shipped' && record.headId) {
        const blob = await host.assets._getBlob(record.headId).catch(() => null);
        if (blob) return { id: record.headId, formats: [] };
      }
      return catalog;
    }
    // Older hosts have no system selector, so their shipped lock still keeps
    // a legacy user override from replacing the catalog document.
    if (catalog?.brandLock) return catalog;
    // Unlocked: a USER install wins. _findMetaByType is user-first AND IDB-only
    // (the index fallback lives here in the bridge, not in it), so consult it for
    // a user asset and otherwise reuse the catalog asset already resolved above - 
    // this avoids a second index fetch on a cold boot.
    let userMeta: TokensAssetMeta | null = null;
    try { userMeta = await host.assets._findMetaByType('tokens'); } catch { /* IDB unavailable */ }
    if (userMeta && userMeta.id.startsWith('user/')) return userMeta;
    return catalog; // no tokens anywhere → empty set, retried next call
  }

  async function loadHeadDoc(): Promise<unknown> {
    const asset = await headAsset();
    return asset ? readAssetDoc(asset) : null;
  }

  const head = tokenSurface(loadHeadDoc);
  /** slug → surface. Cleared by bust(), so a republish/import can't be served
   *  stale. Empty for the whole life of an install that never publishes. */
  const versionSurfaces = new Map<string, TokenDocSurface>();
  /** Slugs already reported unreadable - one warning each, not one per read. */
  const warned = new Set<string>();

  /** The published version's document, with its pinned assets applied. Falls
   *  back to the HEAD document (with a single warning) whenever the version is
   *  not readable: an author's pin to a version this device never imported must
   *  still draw something honest, and the head is the next rung of the ladder. */
  async function loadVersionDoc(slug: string): Promise<unknown> {
    const headDoc = await head.raw();
    const fallback = (why: string): unknown => {
      if (!warned.has(slug)) {
        warned.add(slug);
        host.log?.('warn', `tokens: design version “${slug}” ${why} - rendering the current design system instead`);
      }
      return headDoc;
    };
    const entry = readVersionIndex(headDoc).versions.find(v => v.slug === slug);
    if (!entry) return fallback('is not published on this device');
    const asset = await headAsset();
    if (!asset) return fallback('has no design system to belong to');
    let doc: unknown = null;
    try { doc = await readJsonBlob(await host.assets._getBlob(versionAssetId(asset.id, slug))); }
    catch { /* IDB unavailable - treated as unreadable below */ }
    if (!doc) return fallback('could not be read');
    const pins = entry.assets ?? [];
    if (pins.some(p => p.font)) {
      const { registerReleaseFonts } = await import('./font-registry.ts');
      await registerReleaseFonts(pins, id => host.assets._getBlob(id));
    }
    const { applyPinnedFontFamilies } = await import('../../../../engine/src/token-font-pins.ts');
    return applyPinnedFontFamilies(applyPinnedAssets(doc, pins), pins);
  }

  /** A memoised read surface over one published version. */
  function versionSurface(slug: string): TokenDocSurface {
    let surface = versionSurfaces.get(slug);
    if (!surface) {
      surface = tokenSurface(() => loadVersionDoc(slug));
      versionSurfaces.set(slug, surface);
    }
    return surface;
  }

  /**
   * The section 6a ladder over an already-loaded head document. No `pin` rung: a
   * manifest pin belongs to ONE mounted tool, and this bridge is the whole page's.
   */
  const ladder = (headDoc: unknown): string =>
    resolveDesignVersion({ override: urlDesignVersion(), index: readVersionIndex(headDoc) });

  /**
   * The document every RENDER on this page reads.
   *
   * Both branches go through a memo that already exists - the head surface's, or
   * the named version's - so nothing is loaded twice however many surfaces a
   * caller holds. An unversioned install therefore loads exactly one document and
   * pays one extra `readVersionIndex` over an object already in memory.
   */
  async function loadRenderDoc(): Promise<unknown> {
    const headDoc = automationDoc ?? await head.raw();
    if (!headDoc) return null;
    // An automation document is the whole design system of the page: no version ladder.
    const slug = automationDoc ? DESIGN_VERSION_LATEST : ladder(headDoc);
    const document = await (slug === DESIGN_VERSION_LATEST ? headDoc : versionSurface(slug).raw());
    const choices = await routeChoices();
    if (!choices || !document || typeof document !== 'object') return document;
    const copy = structuredClone(document) as Record<string, unknown>;
    copy.$metadata = { ...(copy.$metadata as object ?? {}), activeThemeSelection: choices };
    return copy;
  }
  const render = tokenSurface(loadRenderDoc);

  /** Which `?designv=` the memoised render surface was built for. The bridge
   *  outlives any one route, so navigating off a `designv` link (or onto one) has
   *  to drop that memo - and only that one, since the head never moved. */
  async function routeChoices(): Promise<Record<string, string> | undefined> {
    const { parseTokenSelection } = await import('../../../../engine/src/token-selection.ts');
    return parseTokenSelection(routeChoiceText());
  }
  function routeChoiceText(): string | null {
    const hash = typeof location === 'undefined' ? '' : location.hash;
    // A tool rewrites its address to the path form (`/design?…`, `/t/<id>?…`), which
    // has no hash: there the query is the route's own (plan 291 W4).
    if (!hash.startsWith('#/') && typeof location !== 'undefined' && location.search) return new URLSearchParams(location.search).get('_themes');
    return new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '').get('_themes');
  }
  let builtFor = JSON.stringify([urlDesignVersion(), routeChoiceText()]);
  function syncOverride(): void {
    const now = JSON.stringify([urlDesignVersion(), routeChoiceText()]);
    if (now === builtFor) return;   // the overwhelmingly common case: both null
    builtFor = now;
    render.bust();
  }

  /** The active design system summary, shared by `active()` and `snapshot()`. */
  async function activeSummary(): Promise<DesignSystemSummary | null> {
    // A driver's document is not the profile's system, so a file never records it as that.
    if (automationDoc) return automationSummary;
    const reg = host.designSystems;
    if (reg) {
      const record = await reg.active().catch(() => null);
      return record ? reg.summary(record, record.id) : null;
    }
    return legacySummary((await headAsset())?.id ?? null);
  }

  const api: WebTokensAPI = {
    // The DEFAULT reads are the render surface, not the head - see the module
    // header. Written out rather than spread so the split is visible here.
    get: async (opts = {}) => { syncOverride(); return render.get(opts); },
    colors: async (opts = {}) => { syncOverride(); return render.colors(opts); },
    resolve: async (ref, opts = {}) => { syncOverride(); return render.resolve(ref, opts); },
    themes: async () => { syncOverride(); return render.themes(); },
    inspect: async (opts = {}) => { syncOverride(); return render.inspect!(opts); },
    axes: async () => { syncOverride(); return render.axes(); },
    family: async (role, opts = {}) => { syncOverride(); return render.family(role, opts); },
    rules: async (filter = {}) => { syncOverride(); return render.rules!(filter); },
    /** The EDIT HEAD's document (see WebTokensAPI.raw). */
    raw: () => head.raw(),
    /** The id the head was discovered at (see WebTokensAPI.headId). */
    async headId() { return (await headAsset())?.id ?? null; },
    /** Whether the selected system can be edited (see WebTokensAPI.isLocked). */
    async isLocked() {
      const record = await host.designSystems?.active().catch(() => null);
      if (record && record.source.kind !== 'shipped') return record.locked;
      return !!(await catalogTokensAsset())?.brandLock;
    },
    /** The version this page resolves against (see WebTokensAPI.activeSlug). */
    async activeSlug() {
      syncOverride();
      if (automationDoc) return DESIGN_VERSION_LATEST;
      return ladder(await head.raw().catch(() => null));
    },
    /** A read-only surface over one named document (see WebTokensAPI.forVersion). */
    forVersion(slug: string): TokenDocSurface {
      // The head surface itself, not a copy: `latest` means the head, and a
      // second surface over the same document would re-read and re-resolve it.
      return slug === DESIGN_VERSION_LATEST ? head : versionSurface(slug);
    },
    /** The device's design systems (see WebTokensAPI.list). */
    async list() {
      const reg = host.designSystems;
      if (reg) {
        // What the person sees in their own lists: a removed shipped system is not offered.
        const [records, activeId] = await Promise.all([reg.visible ? reg.visible() : reg.list(), reg.activeId()]);
        return records.map(r => reg.summary(r, activeId));
      }
      const id = (await headAsset())?.id ?? null;
      return [legacySummary(id)];
    },
    /** The active design system (see WebTokensAPI.active). */
    async active() { return activeSummary(); },
    /**
     * One immutable snapshot of the effective render context (plans/222): the raw
     * RENDER-version document (not the edit head - so gap #2's head/version mix
     * cannot happen), the active design system, the version the ladder resolved,
     * and the theme selection the doc declares of itself. What the `.penpot`
     * exporter carries so the file opens on the theme the canvas was rendered with.
     */
    async snapshot(): Promise<TokensSnapshot> {
      syncOverride();
      const [renderDocument, system] = await Promise.all([render.raw(), activeSummary()]);
      const headDoc = automationDoc ?? await head.raw().catch(() => null);
      const version = ladder(headDoc);
      const pins = readVersionIndex(headDoc).versions.find(v => v.slug === version)?.assets ?? [];
      const { restorePinnedFontFamilies } = await import('../../../../engine/src/token-font-pins.ts');
      // A file that carries the document never carries the setting: only the record does, under its switch.
      const document = withoutRecordedBrandPage(await restorePinnedFontFamilies(renderDocument, pins));
      const choices = (await import('../../../../engine/src/token-selection.ts')).resolveTokenSelection(document).choices;
      // The publisher's opt-in belongs to the brand, so it is read from the head and a
      // pinned version records it too (plan 351 B5). No opt-in, no key.
      const brandPage = readRecordedBrandPage(headDoc);
      return { document: document ?? null, ...(pins.some(p => p.font) ? { renderDocument: withoutRecordedBrandPage(renderDocument) } : {}), system, version, selection: { ...readActiveSelection(document), ...(Object.keys(choices).length ? { choices } : {}) }, ...(brandPage ? { brandPage } : {}) };
    },
    async activeRecord() {
      return host.designSystems ? (await host.designSystems.active().catch(() => null)) : null;
    },
    /** Drop caches (e.g. after the user imports their own tokens). The lock is a
     *  build fact, not user state, so its cache survives a plain bust - but every
     *  version surface goes, since a fresh ledger may repoint or retire one. A
     *  design-system switch passes `lock: true` (see WebTokensAPI.bust). */
    bust(opts: { lock?: boolean } = {}) {
      head.bust();
      render.bust();
      versionSurfaces.clear();
      warned.clear();
      if (opts.lock) catalogMetaPromise = null;
      host.designSystems?.bust();
    },
  };
  return api;
}
