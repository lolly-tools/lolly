// SPDX-License-Identifier: MPL-2.0
/**
 * registry.ts - the design systems this device holds, and which one is active
 * (plans/186 sections 3.1, 3.3 and 4).
 *
 * Before this module a device had one design system and it had no name of its
 * own: it was whatever asset answered to `user/tokens/brand`, or failing that the
 * shipped catalog's tokens asset. This registry gives each design system a
 * RECORD - a slug, a label, a source, a namespace and a head id - and keeps ONE
 * pointer to the active record in the profile KV store. The material itself
 * stays where it lives today (user-asset rows, the pack store); a record is the
 * device's index of it, small on purpose.
 *
 * Two rules the rest of the feature depends on:
 *   - The pre-existing material is never re-keyed. The migrated `default` record
 *     keeps `user/` as its namespace and `user/tokens/brand` as its head, because
 *     saved sessions reference placed asset ids and rewriting them would break
 *     every session on the device. New systems mint under `user/ds/<id>/`.
 *   - `shipped` always exists and is never deleted. It points at the build's own
 *     catalog tokens asset and is what a fresh install runs on. A person can
 *     hide it while another system is on the device ("Remove" on its row); it
 *     stays the fallback, and comes back when nothing else is left or when it is
 *     chosen again (a `ds=shipped` link, "Bring back").
 *
 * DOM-free. The store is opened through the shared connection (bridge/db.ts);
 * the pack meta read for the migration comes from lib/pack-store.ts. Every read
 * of the active record is memoised until `bust()`, because the tokens bridge
 * asks for it on the boot path and the answer only changes on a switch.
 */
import { setTabDesignSystem, tabDesignSystem, tabOr } from './tab-system.ts';
import type { DesignSystemSummary } from '@lolly-tools/core/host-v1';
import {
  DEFAULT_DESIGN_SYSTEM_ID, SHIPPED_DESIGN_SYSTEM_ID, designSystemHeadId, designSystemNamespace,
  isDesignSystemId,
} from '../../../../../engine/src/design-system.ts';
import { getPackMeta } from '../pack-store.ts';

/** The object store (bridge/db.ts, DB v17) and the profile-KV pointer key. */
export const DESIGN_SYSTEMS_STORE = 'design-systems';
export const ACTIVE_DESIGN_SYSTEM_KEY = 'active-design-system';
/** Profile-KV list of the catalog's companion systems this device has already
 *  been given (companions.ts), so one a person removed is not seeded again. */
export const SEEDED_DESIGN_SYSTEMS_KEY = 'seeded-design-systems';

/** Profile-KV mark: the one-time pass that shows a catalog system hidden by an
 *  edit of it has run on this device (showShippedBesideItsCopy). */
export const SHIPPED_SHOWN_KEY = 'shipped-design-system-shown';

/** The signature verdict a pack import recorded (lib/pack-store.ts). */
export type PackSignature = 'verified' | 'unverified' | 'unsigned';

export type DesignSystemSource =
  | { kind: 'shipped' }
  | {
      kind: 'local'; forkedFrom?: { id: string; version?: string };
      /** `app`: a catalog's companion system, seeded on this device (companions.ts).
       *  `shipped`: the person's first edit of the shipped system (bridge/tokens.ts). */
      from?: 'app' | 'shipped';
      /** `from: 'app'` only: the companion's tokens asset and name, which "Reset to
       *  original" brings back (reset.ts). Records seeded before this was kept
       *  have none and reset to the starter under their current name. `instance`
       *  says an instance's catalog offered it, which is what its row then says. */
      companion?: { tokens: string; label: string; instance?: boolean };
    }
  | {
      kind: 'file'; fileName?: string; publisher?: string; version?: string;
      /** An instance pack loaded from disk can still own the catalog base that
       *  travels with this design system. It is cleared when switching away. */
      instance?: string;
      signature: PackSignature;
    }
  | {
      kind: 'hosted';
      /** Catalog face declarations; permitted files are stored in this system's namespace. */
      fontAssets?: unknown[];
      instance: string;
      packUrl: string | null;
      publisher?: string;
      version?: string;
      checksum?: string;
      signature: PackSignature;
      lastCheckedAt?: number;
      lastSyncedAt?: number;
      /** A change was noticed while offline; the row says "Update available when online". */
      stale?: boolean;
    };

export interface DesignSystemRecord {
  /** Slug, `DESIGN_SYSTEM_ID_RE` - the server's profile-name grammar. */
  id: string;
  label: string;
  /** Optional search terms authored on this device. */
  tags?: string[];
  /** Asset-id namespace prefix: `user/` for the migrated default, `user/ds/<id>/`
   *  for everything minted since, `` for the shipped catalog system. */
  ns: string;
  /** The tokens asset the system resolves against. For `shipped` this is the
   *  catalog asset's id, which the bridge discovers; for every other record it
   *  is `${ns}tokens/brand`. */
  headId: string;
  source: DesignSystemSource;
  /** Read-only material. The shipped record reflects its catalog's brandLock. */
  locked: boolean;
  /** Shipped record only: the person removed it while another system was on
   *  this device. Lists leave it out; it is still the fallback. */
  hidden?: boolean;
  /** A pack's `prefs.theme`, applied on switch when set. */
  appearance?: { theme?: 'light' | 'dark' | 'brand' };
  /** Exact imported face rows for this material revision; older bytes stay recoverable. */
  importedFonts?: string[];
  /** Last observed catalogue metadata; never inferred from a newly selected connection. */
  catalog?: { origin?: string; version?: string; checksum?: string; available: boolean };
  /** An editing copy of what an instance serves, ready to send back to that instance. */
  instanceEdit?: {
    /** The instance base this copy belongs to, '' when the web app is served by that instance. */
    instance: string;
    host: string;
    sourceId: string;
    /** The sha256 of the document this copy last matched on the instance. */
    servedDigest: string;
  };
  /** The design system on this device that this one follows (parent.ts). */
  parent?: {
    id: string;
    /** The parent's name when it was last read, for a parent that has since been removed. */
    label: string;
    /** Token groups that follow; absent for all of them. */
    follow?: string[];
    /** The parent document last taken, with logos as fingerprints of their bytes. */
    base: Record<string, unknown>;
    takenAt: number;
  };
  createdAt: number;
  lastUsedAt: number;
}

/** The slice of the shared IndexedDB connection this module uses (the `idb` shape). */
export interface RegistryDb {
  get(store: string, key: IDBValidKey): Promise<unknown>;
  put(store: string, value: unknown, key?: IDBValidKey): Promise<unknown>;
  delete(store: string, key: IDBValidKey): Promise<void>;
  getAll(store: string): Promise<unknown[]>;
  /** True when the store exists - a DB rebuilt at an older version has no registry. */
  objectStoreNames: { contains(name: string): boolean };
}

/** What the migration reads to name the shipped and the default records. */
export interface RegistryProbe {
  /** The shipped catalog's tokens asset (name + id), or null when nothing is reachable yet. */
  catalogTokens(): Promise<{ id: string; name?: string; brandLock?: boolean; origin?: string; version?: string; checksum?: string } | null>;
  /** The legacy head's user record, or null when this device never installed one. */
  legacyHead(): Promise<{ meta?: Record<string, unknown> } | null>;
}

export interface DesignSystemRegistry {
  /** Run the one-shot migration if the store is empty; memoised. Safe to await twice. */
  ensure(): Promise<void>;
  list(): Promise<DesignSystemRecord[]>;
  /** What a person sees: `list()` without a hidden shipped record. Never empty. */
  visible(): Promise<DesignSystemRecord[]>;
  get(id: string): Promise<DesignSystemRecord | null>;
  /** The active record. Never null after ensure(): falls back to `shipped`. */
  active(): Promise<DesignSystemRecord>;
  activeId(): Promise<string>;
  /** Write or replace a record. The id must pass the grammar. */
  put(record: DesignSystemRecord): Promise<void>;
  /** Remove a record. `shipped` is refused (hide it instead); removing the
   *  active one activates `fallbackId(id)`. */
  remove(id: string): Promise<void>;
  /** The system to land on when `excluding` goes away: the most recently used
   *  visible record other than it, else `shipped`. */
  fallbackId(excluding?: string): Promise<string>;
  /** Hide or show the shipped record. Hiding is refused for a locked build and
   *  when no other system exists; it never changes the active pointer, so the
   *  caller switches away first. */
  setShippedHidden(hidden: boolean): Promise<void>;
  /** The companion systems (companions.ts) this device was already given. */
  seeded(): Promise<string[]>;
  markSeeded(key: string, seeded: boolean): Promise<void>;
  /** Point the device at `id`. Does NOT repaint anything - that is switch.ts's job.
   *  Choosing the shipped system shows it again. */
  setActive(id: string, opts?: { /** This tab only: the device keeps its own (tab-system.ts). */ tab?: boolean }): Promise<void>;
  /** The device's own active system, whatever this tab uses. */
  deviceActiveId(): Promise<string>;
  /** The HostV1 view of one record. */
  summary(record: DesignSystemRecord, activeId: string): DesignSystemSummary;
  /** Drop the memoised reads. */
  bust(): void;
}

// Not `lib/util/guards.ts`'s isRecord: this narrows to a DesignSystemRecord, so it
// also demands a string `id`.
function isRecord(v: unknown): v is DesignSystemRecord {
  return typeof v === 'object' && v !== null && typeof (v as DesignSystemRecord).id === 'string';
}

/** The rows a person sees. A hidden shipped record stays out only while another
 *  system exists, so the list is never empty. */
export function visibleDesignSystems(records: DesignSystemRecord[]): DesignSystemRecord[] {
  // A copy of the catalog's own system kept for a connection (companions.ts
  // keepShippedDesignSystem) is the same system while that catalog is the current
  // one, so only the catalog's row is listed then.
  const shipped = records.find(r => r.source.kind === 'shipped');
  const rows = records.filter(r => !(shipped?.headId && r.source.kind === 'local' && r.source.from === 'app'
    && r.source.companion?.tokens === shipped.headId));
  const others = rows.some(r => r.source.kind !== 'shipped');
  return rows.filter(r => !(others && r.source.kind === 'shipped' && r.hidden));
}

export function createDesignSystemRegistry(db: RegistryDb, probe: RegistryProbe): DesignSystemRegistry {
  let ensured: Promise<void> | null = null;
  let listMemo: Promise<DesignSystemRecord[]> | null = null;
  let activeMemo: Promise<string> | null = null;

  const hasStore = (): boolean => db.objectStoreNames.contains(DESIGN_SYSTEMS_STORE);

  async function readAll(): Promise<DesignSystemRecord[]> {
    if (!hasStore()) return [];
    const rows = await db.getAll(DESIGN_SYSTEMS_STORE);
    return rows.filter(isRecord).sort((a, b) => a.createdAt - b.createdAt);
  }

  async function readActiveId(): Promise<string> {
    const stored = tabOr(await db.get('profile', ACTIVE_DESIGN_SYSTEM_KEY).catch(() => null));
    return typeof stored === 'string' && isDesignSystemId(stored) ? stored : SHIPPED_DESIGN_SYSTEM_ID;
  }

  /** The migration of plans/186 section 4: only ever runs against an EMPTY store. */
  async function migrate(): Promise<void> {
    if (!hasStore()) return;
    const now = Date.now();
    const catalog = await probe.catalogTokens().catch(() => null);
    const shipped: DesignSystemRecord = {
      id: SHIPPED_DESIGN_SYSTEM_ID,
      label: catalog?.name ? stripTokensSuffix(catalog.name) : 'Lolly',
      ns: '',
      headId: catalog?.id ?? '',
      source: { kind: 'shipped' },
      locked: catalog?.brandLock === true,
      createdAt: now,
      lastUsedAt: now,
    };
    await db.put(DESIGN_SYSTEMS_STORE, shipped);

    const legacy = await probe.legacyHead().catch(() => null);
    if (!legacy) {
      await db.put('profile', SHIPPED_DESIGN_SYSTEM_ID, ACTIVE_DESIGN_SYSTEM_KEY);
      return;
    }
    // A loaded instance pack IS the default's material today: its fonts and its
    // tokens were written under `user/`. So the default record takes the pack's
    // identity rather than sitting beside it as a second, empty system.
    const pack = getPackMeta();
    const metaName = typeof legacy.meta?.name === 'string' ? legacy.meta.name : '';
    const label = pack?.name || (metaName && metaName !== 'Brand tokens' ? metaName : '') || 'My design system';
    const source: DesignSystemSource = pack
      ? (pack.instance
          ? { kind: 'hosted', instance: pack.instance, packUrl: null, publisher: pack.publisher, version: pack.version, signature: pack.signature, lastSyncedAt: Date.parse(pack.loadedAt) || now }
          : { kind: 'file', publisher: pack.publisher, version: pack.version, signature: pack.signature })
      : { kind: 'local' };
    const record: DesignSystemRecord = {
      id: DEFAULT_DESIGN_SYSTEM_ID,
      label,
      ns: designSystemNamespace(DEFAULT_DESIGN_SYSTEM_ID),
      headId: designSystemHeadId(DEFAULT_DESIGN_SYSTEM_ID),
      source,
      locked: false,
      createdAt: now,
      lastUsedAt: now,
    };
    await db.put(DESIGN_SYSTEMS_STORE, record);
    await db.put('profile', DEFAULT_DESIGN_SYSTEM_ID, ACTIVE_DESIGN_SYSTEM_KEY);
  }

  /**
   * Once per device: an edit of the catalog's system used to hide the catalog's
   * row behind the edited copy. The catalog's system is now always listed, so a
   * row hidden that way is shown again. A row the person hides afterwards stays
   * hidden, which is what the stored mark is for.
   */
  async function showShippedBesideItsCopy(rows: DesignSystemRecord[]): Promise<void> {
    if (await db.get('profile', SHIPPED_SHOWN_KEY).catch(() => true)) return;
    const edited = rows.some(r => r.source.kind === 'local' && r.source.from === 'shipped');
    const shipped = rows.find(r => r.id === SHIPPED_DESIGN_SYSTEM_ID);
    if (edited && shipped?.hidden) {
      const next: DesignSystemRecord = { ...shipped };
      delete next.hidden;
      await db.put(DESIGN_SYSTEMS_STORE, next);
      listMemo = null;
    }
    await db.put('profile', true, SHIPPED_SHOWN_KEY);
  }

  const api: DesignSystemRegistry = {
    ensure() {
      ensured ??= (async () => {
        const rows = await readAll();
        if (rows.length === 0) await migrate();
        else await showShippedBesideItsCopy(rows);
      })().catch(() => { ensured = null; });
      return ensured;
    },
    async list() {
      listMemo ??= api.ensure().then(readAll);
      const rows = await listMemo;
      const catalog = await probe.catalogTokens().catch(() => null);
      // A fresh registry can precede catalog sync. Read the shipped identity
      // and lock from current metadata, including for records made before sync.
      return rows.map(record => record.source.kind !== 'shipped' ? record : catalog
        ? { ...record, headId: catalog.id, label: catalog.name ? stripTokensSuffix(catalog.name) : record.label, locked: catalog.brandLock === true,
          catalog: { origin: catalog.origin, version: catalog.version, checksum: catalog.checksum, available: true } }
        : { ...record, label: 'Catalogue design system', headId: '', locked: false, catalog: { available: false } });
    },
    async get(id) {
      return (await api.list()).find(r => r.id === id) ?? null;
    },
    async activeId() {
      activeMemo ??= api.ensure().then(readActiveId);
      const id = await activeMemo;
      // A pointer at a record that no longer exists (a half-finished remove)
      // reads as the fallback, which always exists.
      if (await api.get(id)) return id;
      if (tabDesignSystem() !== id) return api.fallbackId();
      // This tab's own system was removed elsewhere, so the tab follows the device again.
      setTabDesignSystem(null); activeMemo = null;
      return api.deviceActiveId();
    },
    async active() {
      const id = await api.activeId();
      const record = await api.get(id) ?? await api.get(SHIPPED_DESIGN_SYSTEM_ID);
      if (record) return record;
      // The store was emptied under us; rebuild the minimum and answer.
      ensured = null; listMemo = null; activeMemo = null;
      await api.ensure();
      const again = await api.get(SHIPPED_DESIGN_SYSTEM_ID);
      if (!again) throw new Error('design systems: no shipped record');
      return again;
    },
    async put(record) {
      if (!isDesignSystemId(record.id)) throw new Error(`design systems: “${record.id}” is not a usable id`);
      await api.ensure();
      await db.put(DESIGN_SYSTEMS_STORE, record);
      listMemo = null;
    },
    async visible() {
      return visibleDesignSystems(await api.list());
    },
    async remove(id) {
      if (id === SHIPPED_DESIGN_SYSTEM_ID) throw new Error('design systems: the shipped system cannot be removed');
      await api.ensure();
      if ((await api.activeId()) === id) await api.setActive(await api.fallbackId(id));
      await db.delete(DESIGN_SYSTEMS_STORE, id);
      listMemo = null;
      // With nothing else left, a hidden shipped record is all there is: show it.
      const rows = await readAll();
      if (!rows.some(r => r.source.kind !== 'shipped') && rows.some(r => r.hidden)) await api.setShippedHidden(false);
    },
    async fallbackId(excluding) {
      // Removal has always switched to a visible shipped record; a hidden one
      // gives way to the system the person used most recently.
      const rows = visibleDesignSystems(await api.list()).filter(r => r.id !== excluding);
      if (rows.some(r => r.source.kind === 'shipped')) return SHIPPED_DESIGN_SYSTEM_ID;
      return rows.sort((a, b) => b.lastUsedAt - a.lastUsedAt)[0]?.id ?? SHIPPED_DESIGN_SYSTEM_ID;
    },
    async setShippedHidden(hidden) {
      await api.ensure();
      const raw = await db.get(DESIGN_SYSTEMS_STORE, SHIPPED_DESIGN_SYSTEM_ID);
      if (!isRecord(raw) || !!raw.hidden === hidden) return;
      if (hidden) {
        const shipped = await api.get(SHIPPED_DESIGN_SYSTEM_ID);
        if (shipped?.locked) throw new Error('design systems: a locked build keeps its design system');
        if (!(await readAll()).some(r => r.source.kind !== 'shipped')) throw new Error('design systems: the only design system cannot be removed');
      }
      const next: DesignSystemRecord = { ...raw };
      if (hidden) next.hidden = true; else delete next.hidden;
      await db.put(DESIGN_SYSTEMS_STORE, next);
      listMemo = null;
    },
    async seeded() {
      const stored = await db.get('profile', SEEDED_DESIGN_SYSTEMS_KEY).catch(() => null);
      return Array.isArray(stored) ? stored.filter((v): v is string => typeof v === 'string') : [];
    },
    async markSeeded(key, seeded) {
      const now = new Set(await api.seeded());
      if (seeded) now.add(key); else now.delete(key);
      await db.put('profile', [...now], SEEDED_DESIGN_SYSTEMS_KEY);
    },
    async deviceActiveId() {
      await api.ensure();
      const stored = await db.get('profile', ACTIVE_DESIGN_SYSTEM_KEY).catch(() => null);
      return typeof stored === 'string' && await api.get(stored) ? stored : api.fallbackId();
    },
    async setActive(id, opts = {}) {
      await api.ensure();
      const record = await api.get(id);
      if (!record) throw new Error(`design systems: no system “${id}” on this device`);
      if (opts.tab) setTabDesignSystem(id);
      else {
        setTabDesignSystem(null);
        await db.put('profile', id, ACTIVE_DESIGN_SYSTEM_KEY);
      }
      // Store the raw row: list() overlays the shipped record with live catalog
      // facts that are not this device's to keep.
      const raw = await db.get(DESIGN_SYSTEMS_STORE, id);
      const row: DesignSystemRecord = { ...(isRecord(raw) ? raw : record), lastUsedAt: Date.now() };
      delete row.hidden;
      await db.put(DESIGN_SYSTEMS_STORE, row);
      listMemo = null;
      activeMemo = Promise.resolve(id);
    },
    summary(record, activeId) {
      return {
        id: record.id,
        label: record.label,
        source: record.source.kind,
        active: record.id === activeId,
        locked: record.locked,
        headId: record.headId || null,
        ...(record.source.kind === 'hosted' ? { instance: record.source.instance } : {}),
      };
    },
    bust() { listMemo = null; activeMemo = null; },
  };
  return api;
}

/** "Lolly Starter Tokens" reads as "Lolly Starter" in a switcher - the same trim
 *  the dashboard hero applies to the catalog asset's name. */
export function stripTokensSuffix(name: string): string {
  return name.replace(/\s+(brand\s+)?(design\s+)?tokens$/i, '').trim() || name;
}
