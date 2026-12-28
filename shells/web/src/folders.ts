// SPDX-License-Identifier: MPL-2.0
/**
 * Folders - a user-facing way to organize saved work into named groups.
 *
 * A "folder" (the user calls it a group, e.g. "my event") holds references to saved
 * sessions and user images, AND can nest inside another folder: each folder carries an
 * optional `parentId` (null / absent = a top-level folder). The tree is single-rooted - 
 * a folder has exactly one parent and a session/image belongs to exactly one folder - 
 * so it's a strict hierarchy, kept acyclic by `moveFolder` (can't reparent into self or
 * a descendant). A saved *batch* session is itself still a one-directory-deep folder of
 * rows, so a batch under a folder adds one more implicit level inside the zip.
 *
 * Folders live on the single profile record (`profile.folders`), riding the normal
 * profile persistence/sync exactly like `featureFlags`. An item references a saved
 * session by its host.state slot, or a user image by its `user/...` asset id. A ref
 * belongs to at most one folder; anything unreferenced shows at the root. Legacy
 * folders saved before nesting have no `parentId` → treated as top-level.
 *
 * This module is a thin facade over host.profile / host.state / host.assets. It must
 * stay free of DOM, engine, and pro/ imports so it can be used from the (pro-free)
 * gallery and picker as well as from /pro.
 */

export interface FolderItem { type: 'session' | 'image'; ref: string; }
/** Local originals remain available while a shared copy is made and afterwards. */
export interface FolderTeamCopy {
  instance: string;
  projectId: string;
  complete: boolean;
  copied: Record<string, string>;
}
/** A shortcut to a shared project, or a folder inside one, kept among the person's
 *  own folders (lolly plan 299). The folder holds no items of its own; the Projects
 *  view draws it as the shared project. `instance` keeps a shortcut from one
 *  workspace from opening on another. */
export interface FolderLink {
  instance: string;
  projectId: string;
  folderId?: string;
}
export interface Folder {
  id: string;
  name: string;
  /** absent/null = top-level (legacy folders saved before nesting have none). */
  parentId?: string | null;
  items: FolderItem[];
  createdAt: string;
  updatedAt: string;
  /** Optional identity accents (plans/133 WP-1, additive - legacy folders have
   *  neither): a tag colour from the fixed FOLDER_COLORS palette, and a single
   *  emoji shown on the folder cover in place of the generic glyph. */
  color?: string;
  emoji?: string;
  /** Free-form search tags (2026-08-20) - matched by projects search + the
   *  spotlight alongside the name. */
  tags?: string[];
  teamCopy?: FolderTeamCopy;
  link?: FolderLink;
}

/** FALLBACK folder accents only (2026-08-20): the style dialog offers the
 *  ACTIVE design system's palette (lib/live-palette.ts) first; these fixed
 *  hues appear only when no palette resolves at all. */
export const FOLDER_COLORS: readonly string[] = [
  '#e5484d', '#f76b15', '#ffc53d', '#30a46c', '#0090ff', '#8e4ec6', '#8d8d8d',
];

// ── Trash (plans/133 WP-4) ───────────────────────────────────────────────────
// Deleted sessions/folders park here (profile.trash) instead of vanishing: a
// session's state record is MOVED to a `__trash__:`-prefixed slot (so every
// session-listing surface filters it out - see lib/batch-slots.ts), a folder's
// subtree records are lifted out of `profile.folders` wholesale into the entry.
// Restore reverses both; purge (30 days, or Delete forever) does the real
// deletion. Image items ride inside a trashed folder's records as plain refs -
// bytes live in the catalog and are never deleted from here. An upload deleted
// on its own is a third kind of entry (TrashedAsset); lib/trash.ts owns the
// state and asset moves for all three, for every web delete door.

export interface TrashedSession {
  kind: 'session';
  /** The `__trash__:`-prefixed slot the record now lives at. */
  slot: string;
  originalSlot: string;
  label: string;
  /** Folder the session lived in (null = loose) - restore puts it back. */
  parentId: string | null;
  deletedAt: string;
}
export interface TrashedFolder {
  kind: 'folder';
  /** The removed subtree's folder records, root first; item refs keep their
   *  ORIGINAL session slots (the moves map below tracks the trash slots). */
  tree: Folder[];
  rootId: string;
  name: string;
  /** Session slot moves performed when this folder was trashed. */
  sessions: Array<{ originalSlot: string; slot: string }>;
  deletedAt: string;
}
/** One of the person's own uploads, deleted from the web app (plan 277 P3).
 *  Unlike a session, the record stays at its id, marked `trashedAt` by the
 *  assets bridge, so every list skips it while a saved design that uses the
 *  picture still draws. Restore clears the mark; purge deletes the bytes. */
export interface TrashedAsset {
  kind: 'asset';
  /** The user asset id (`user/...`), unchanged while in the Trash. */
  id: string;
  label: string;
  /** The asset's type (raster, vector, audio, video, …), for the row's icon. */
  assetType?: string;
  /** Folder the upload was filed in (null = none) - restore puts it back. */
  parentId: string | null;
  deletedAt: string;
}
/** One of the person's own font families, deleted from the web app's brand
 *  editor (plan 277 P3, fonts decided 2026-09-27). Every face is an upload
 *  marked `trashedAt`, and the entry remembers the roles the family served in
 *  its design system so a restore can set them back. */
export interface TrashedFont {
  kind: 'font';
  family: string;
  label: string;
  /** Every stored face (`user/fonts/<slug>/<n>`), marked while in the Trash. */
  assetIds: string[];
  /** The font roles the family held (the design system's font.* tokens). */
  roles: Array<'brand' | 'mono' | 'display' | 'italic'>;
  /** The design system those roles were in; null on a host with no registry. */
  designSystemId: string | null;
  /** What the delete left in each role (the next family for `brand`, '' for a
   *  cleared role). A restore sets a role back only while it still holds this,
   *  so a choice made after the delete is kept (review S7). */
  released?: Partial<Record<'brand' | 'mono' | 'display' | 'italic', string>>;
  deletedAt: string;
}
export type TrashEntry = TrashedSession | TrashedFolder | TrashedAsset | TrashedFont;

/** The identity an entry is dropped by: a session's trash slot, a folder's
 *  root id, an upload's asset id, a font family's first face. */
export function trashEntryKey(e: TrashEntry): string {
  return e.kind === 'session' ? e.slot : e.kind === 'folder' ? e.rootId : e.kind === 'asset' ? e.id : `font:${e.assetIds[0] ?? e.family}`;
}

/** How long a trash entry survives before the purge sweep removes it for real. */
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

// ── Project templates (plans/133 WP-11a) ────────────────────────────────────
// A folder saved as a reusable starting point. Same split as the trash: the
// folder records travel in the profile entry, the member sessions' state
// records are COPIED to `__ptpl__:`-prefixed slots (lib/batch-slots.ts) by the
// Projects view, which owns state writes. Image items are references with
// single membership, so a template carries sessions only.

export interface ProjectTemplate {
  id: string;
  name: string;
  createdAt: string;
  /** The captured subtree, root first, with its ORIGINAL folder ids (instantiation
   *  mints fresh ones). Session item refs point at the template's `__ptpl__:` slots. */
  tree: Folder[];
}

/** The profile record as this module sees it: folders + whatever else rides
 * along (spread untouched via `{ ...profile }` - no index signature needed, so
 * the host's own Profile type satisfies this slice structurally). */
interface FolderProfile {
  folders?: Folder[];
  /** Explicit Projects references only. The library owns the file bytes. */
  looseProjectAssets?: string[];
  trash?: TrashEntry[];
  projectTemplates?: ProjectTemplate[];
  /** Shared with the host's Profile type so it satisfies this weak slice. */
  custom?: Record<string, string>;
}

/** The slice of the host bridge the folder store reads/writes. */
export interface FolderHost {
  profile: {
    get(): Promise<FolderProfile>;
    set(profile: FolderProfile): Promise<unknown>;
  };
  state: { list(): Promise<ReadonlyArray<{ slot: string }>> };
  assets: {
    _listUserAssets(): Promise<ReadonlyArray<{ id: string }>>;
    /** Catalog asset base ids - optional so minimal hosts (tests, CLI) still satisfy
     *  the shape; when absent, a folder can only hold user-owned image refs. Present
     *  on the web host so catalog assets referenced (not copied) into a folder survive
     *  reconciliation. */
    _listCatalogAssetIds?(): Promise<ReadonlyArray<string>>;
  };
}

/** A catalog reference stored in a folder may carry image modifiers (?theme=…,
 *  ?treatment=…); its persistence is decided by the plain catalog base id, so strip
 *  any modifier before comparing against the catalog set. Kept engine-free (a bare
 *  `?`/`#` cut) so this module stays importable from the pro-free surfaces. */
const catalogBaseId = (ref: string): string => ref.split('?')[0]!.split('#')[0]!;

// ── Tree helpers (pure; operate on a plain folders array) ───────────────────
// A folder's parent is `parentId` (absent/undefined === top-level). These are exported
// so the Projects view can render the hierarchy without re-deriving the walk each place.

const parentOf = (f: Folder): string | null => f?.parentId ?? null;

/**
 * Direct children of `parentId` (null → top level). An ORPHAN - a folder whose parent
 * no longer exists (e.g. a soft-removed ancestor synced from elsewhere) - surfaces at
 * the top level so it can never vanish from the tree.
 */
export function childFolders(folders: readonly Folder[], parentId: string | null): Folder[] {
  const ids = new Set(folders.map(f => f.id));
  return folders.filter(f => {
    const p = parentOf(f);
    return parentId == null ? (p == null || !ids.has(p)) : p === parentId;
  });
}

/** The chain of folder objects from the top-level ancestor down to `id` (inclusive). */
export function folderPath(folders: readonly Folder[], id: string): Folder[] {
  const byId = new Map(folders.map(f => [f.id, f]));
  const path: Folder[] = [];
  const seen = new Set<string>();
  let cur: Folder | null | undefined = byId.get(id);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    path.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : null;
  }
  return path;
}

/** Every folder id strictly beneath `id` (its whole subtree, excluding `id` itself). */
export function descendantFolderIds(folders: readonly Folder[], id: string): string[] {
  const out: string[] = [];
  const stack: string[] = [id];
  while (stack.length) {
    const pid = stack.pop();
    for (const f of folders) {
      if (parentOf(f) === pid && f.id !== id && !out.includes(f.id)) { out.push(f.id); stack.push(f.id); }
    }
  }
  return out;
}

function uuid(): string {
  // crypto.randomUUID is available in every browser we target; fall back just in
  // case (e.g. a non-secure context) so folder creation never hard-fails.
  // Cast to an optional-method shape so the existence check is meaningful to TS
  // (the lib type declares randomUUID as always-present); runtime is unchanged.
  if ((globalThis.crypto as { randomUUID?: unknown } | undefined)?.randomUUID) return crypto.randomUUID();
  return 'f-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const now = (): string => new Date().toISOString();

/** Strip a ref from every folder's items (used to enforce single-membership). */
function detach(folders: Folder[], ref: string): void {
  for (const f of folders) {
    const before = f.items.length;
    f.items = f.items.filter(it => it.ref !== ref);
    if (f.items.length !== before) f.updatedAt = now();
  }
}

export function createFolderStore(host: FolderHost) {
  // Read-modify-write helper: always operates on the whole profile object so we
  // never clobber sibling fields (featureFlags, headshot, …).
  async function mutate<T>(fn: (folders: Folder[], loose: Set<string>) => T): Promise<T> {
    const profile = await host.profile.get();
    const folders = (profile.folders ?? []).map(f => ({ ...f, items: [...f.items] }));
    const loose = new Set(profile.looseProjectAssets);
    const result = fn(folders, loose);
    // Grouping, moves and restores can all give a loose file a folder.
    if (loose.size) for (const folder of folders) for (const item of folder.items) loose.delete(item.ref);
    await host.profile.set({ ...profile, folders, ...(loose.size || profile.looseProjectAssets ? { looseProjectAssets: [...loose] } : {}) });
    return result;
  }

  return {
    /** All folders, in stored order. */
    async list(): Promise<Folder[]> {
      const profile = await host.profile.get();
      return profile.folders ?? [];
    },

    /** Read both placements together so a file never paints twice during a move. */
    async contents() {
      const { folders = [], looseProjectAssets = [] } = await host.profile.get();
      return { folders, looseProjectAssets };
    },

    async get(folderId: string): Promise<Folder | null> {
      return (await this.list()).find(f => f.id === folderId) ?? null;
    },

    /** Pure helper: which folder (id) a ref currently lives in, or null for root. */
    folderOfRef(folders: readonly Folder[], ref: string): string | null {
      return folders.find(f => f.items.some(it => it.ref === ref))?.id ?? null;
    },

    // ── Folder CRUD ──────────────────────────────────────────────────────────

    /** Group a drop beside its target. Publish the entire tree in one profile write. */
    async groupOnItem(target: FolderItem, members: (FolderItem | { type: 'folder'; ref: string })[], label: string): Promise<Folder | null> {
      if (!members.length || members.some(member => member.ref === target.ref)) return null;
      return mutate(folders => {
        const parentId = this.folderOfRef(folders, target.ref);
        const moving = new Set(members.filter(item => item.type === 'folder').map(item => item.ref));
        const descendants = new Set<string>();
        for (const id of moving) {
          if (!folders.some(folder => folder.id === id && !folder.link)) return null;
          for (const child of descendantFolderIds(folders, id)) descendants.add(child);
        }
        if (parentId && (moving.has(parentId) || descendants.has(parentId))) return null;
        const siblings = new Set(folders.filter(folder => parentOf(folder) === parentId).map(folder => folder.name));
        let name = label;
        for (let n = 2; siblings.has(name); n++) name = label + ' ' + n;
        const stamp = now();
        const group: Folder = { id: uuid(), name, parentId, items: [], createdAt: stamp, updatedAt: stamp };
        const items = new Map([[target.ref, target]]);
        for (const member of members) {
          if (member.type === 'folder') continue;
          const owner = this.folderOfRef(folders, member.ref);
          if (!owner || (!moving.has(owner) && !descendants.has(owner))) items.set(member.ref, member);
        }
        for (const folder of folders) {
          if (moving.has(folder.id) && !descendants.has(folder.id)) {
            folder.parentId = group.id;
            folder.updatedAt = stamp;
          }
          const remaining = folder.items.filter(item => !items.has(item.ref));
          if (remaining.length !== folder.items.length) { folder.items = remaining; folder.updatedAt = stamp; }
        }
        group.items = [...items.values()];
        folders.push(group);
        return group;
      });
    },

    async create(name: string, parentId: string | null = null): Promise<Folder> {
      const label = String(name ?? '').trim();
      if (!label) throw new Error('A folder name is required.');
      const folder: Folder = { id: uuid(), name: label, parentId: parentId ?? null, items: [], createdAt: now(), updatedAt: now() };
      await mutate(folders => folders.push(folder));
      return folder;
    },

    async rename(folderId: string, name: string): Promise<void> {
      const label = String(name ?? '').trim();
      if (!label) throw new Error('A folder name is required.');
      await mutate(folders => {
        const f = folders.find(x => x.id === folderId);
        if (f) { f.name = label; f.updatedAt = now(); }
      });
    },

    /** Make a new folder that is a shortcut to shared work (lolly plan 299). */
    async createLink(name: string, parentId: string | null, link: FolderLink): Promise<Folder> {
      const folder = await this.create(name, parentId);
      await mutate(folders => {
        const made = folders.find(item => item.id === folder.id);
        if (made) made.link = { ...link };
      });
      return { ...folder, link: { ...link } };
    },

    async setTeamCopy(folderId: string, teamCopy: FolderTeamCopy): Promise<void> {
      await mutate(folders => {
        const folder = folders.find(item => item.id === folderId);
        if (!folder) throw Error('Folder no longer exists');
        folder.teamCopy = { ...teamCopy, copied: { ...teamCopy.copied } };
      });
    },

    /** Clear any local teamCopy bindings and remove local shortcut links to a remote shared project
     *  after that shared project is deleted or converted to local-only. */
    async clearSharedBinding(instance: string, projectId: string): Promise<void> {
      await mutate(folders => {
        for (let i = folders.length - 1; i >= 0; i--) {
          const folder = folders[i]!;
          if (folder.link?.instance === instance && folder.link.projectId === projectId) {
            folders.splice(i, 1);
            continue;
          }
          if (folder.teamCopy?.instance === instance && folder.teamCopy.projectId === projectId) {
            delete folder.teamCopy;
            folder.updatedAt = now();
          }
        }
      });
    },

    /** Set/clear the identity accents + tags (plans/133 WP-1). `undefined`
     *  leaves a field alone; `null`/empty clears it. */
    async setStyle(folderId: string, style: { color?: string | null; emoji?: string | null; tags?: string[] | null }): Promise<void> {
      await mutate(folders => {
        const f = folders.find(x => x.id === folderId);
        if (!f) return;
        if (style.color !== undefined) { if (style.color) f.color = style.color; else delete f.color; }
        if (style.emoji !== undefined) { if (style.emoji) f.emoji = style.emoji; else delete f.emoji; }
        if (style.tags !== undefined) {
          const clean = (style.tags ?? []).map(t => t.trim()).filter(Boolean);
          if (clean.length) f.tags = clean; else delete f.tags;
        }
        f.updatedAt = now();
      });
    },

    /**
     * Soft-delete a single folder: its items return to the root (not deleted) and its
     * direct sub-folders are LIFTED to its parent (not orphaned), so the record drops
     * without losing anything. To hard-delete a whole subtree, see removeSubtree.
     */
    async remove(folderId: string): Promise<void> {
      await mutate((folders, loose) => {
        const i = folders.findIndex(f => f.id === folderId);
        if (i < 0) return;
        const removed = folders[i]!;
        const parent = removed.parentId ?? null;
        for (const item of removed.items) {
          if (item.type === 'image') loose.add(item.ref);
        }
        for (const f of folders) if ((f.parentId ?? null) === folderId) f.parentId = parent; // lift children up
        folders.splice(i, 1);
      });
    },

    /** Hard-delete a folder AND its whole subtree of sub-folders (folder records only - 
     * the caller deletes the items/previews via host.state/host.assets first). */
    async removeSubtree(folderId: string): Promise<void> {
      await mutate(folders => {
        const kill = new Set([folderId, ...descendantFolderIds(folders, folderId)]);
        for (let i = folders.length - 1; i >= 0; i--) if (kill.has(folders[i]!.id)) folders.splice(i, 1);
      });
    },

    /**
     * Reparent a folder under `newParentId` (null → top level). No-op when it would
     * create a cycle (moving a folder into itself or one of its own descendants) or the
     * target doesn't exist - the tree stays a strict hierarchy.
     */
    async moveFolder(folderId: string, newParentId: string | null): Promise<void> {
      await mutate(folders => {
        if (folderId === newParentId) return;
        const f = folders.find(x => x.id === folderId);
        if (!f) return;
        if (newParentId != null) {
          if (!folders.some(x => x.id === newParentId)) return;             // target gone
          if (descendantFolderIds(folders, folderId).includes(newParentId)) return; // cycle
        }
        f.parentId = newParentId ?? null;
        f.updatedAt = now();
      });
    },

    // ── Membership ───────────────────────────────────────────────────────────

    /** Add an item to a folder, removing it from any other folder first. */
    async addItem(folderId: string | null, item: FolderItem): Promise<void> {
      await this.moveItem(item.ref, folderId, item.type);
    },

    async removeItem(folderId: string | null, ref: string): Promise<void> {
      await mutate((folders, loose) => {
        if (folderId === null) { loose.delete(ref); return; }
        const f = folders.find(x => x.id === folderId);
        if (!f) return;
        const before = f.items.length;
        f.items = f.items.filter(it => it.ref !== ref);
        if (f.items.length !== before) f.updatedAt = now();
      });
    },

    /**
     * Move an item (by ref) to a folder, or to the root (toFolderId = null). The
     * item's type is preserved from wherever it currently sits; if it isn't in any
     * folder yet, `type` must be supplied.
     */
    async moveItem(ref: string, toFolderId: string | null, type?: FolderItem['type']): Promise<void> {
      await mutate((folders, loose) => {
        const existing = folders.flatMap(f => f.items).find(it => it.ref === ref);
        const kind = type ?? existing?.type ?? (loose.has(ref) ? 'image' : undefined);
        const f = folders.find(x => x.id === toFolderId);
        if (!kind || (toFolderId !== null && !f)) return;
        detach(folders, ref);
        if (f) { f.items.push({ type: kind, ref }); f.updatedAt = now(); }
        else if (kind === 'image') loose.add(ref);
      });
    },

    /**
     * Rename support for batch sessions: their slot encodes the name, so renaming
     * mints a new slot. Rewrite any folder item referencing the old slot in place.
     */
    async swapSessionSlot(oldSlot: string, newSlot: string): Promise<void> {
      await mutate(folders => {
        for (const f of folders) {
          const it = f.items.find(x => x.ref === oldSlot);
          if (it) { it.ref = newSlot; f.updatedAt = now(); }
        }
      });
    },

    // ── Trash (plans/133 WP-4) ───────────────────────────────────────────────
    // The store owns the profile.trash entries and the folder-record halves; the
    // Projects view owns the host.state slot moves (save+remove), since this
    // module's host slice deliberately has no state write access.

    async trashList(): Promise<TrashEntry[]> {
      const profile = await host.profile.get();
      return profile.trash ?? [];
    },

    async trashAdd(entry: TrashEntry): Promise<void> {
      const profile = await host.profile.get();
      await host.profile.set({ ...profile, trash: [entry, ...(profile.trash ?? [])] });
    },

    /** Drop entries by identity key (see trashEntryKey) - after a restore, a
     *  Delete-forever, or the retention sweep. */
    async trashDrop(keys: ReadonlySet<string>): Promise<void> {
      const profile = await host.profile.get();
      const trash = (profile.trash ?? []).filter(e => !keys.has(trashEntryKey(e)));
      await host.profile.set({ ...profile, trash });
    },

    /** Drop exactly one entry: the same key AND the same delete time. An upload
     *  restored and deleted again has a new entry under the same key, and a
     *  stale row acting on the old one must never drop the new one. */
    async trashDropEntry(entry: TrashEntry): Promise<void> {
      const profile = await host.profile.get();
      const key = trashEntryKey(entry);
      const trash = (profile.trash ?? []).filter(e => !(trashEntryKey(e) === key && e.deletedAt === entry.deletedAt));
      if (trash.length !== (profile.trash ?? []).length) await host.profile.set({ ...profile, trash });
    },

    /** Replace exactly one entry (same key and delete time) with a narrower copy. */
    async trashReplaceEntry(entry: TrashEntry, next: TrashEntry): Promise<void> {
      const profile = await host.profile.get();
      const key = trashEntryKey(entry);
      await host.profile.set({ ...profile, trash: (profile.trash ?? []).map(e => (trashEntryKey(e) === key && e.deletedAt === entry.deletedAt ? next : e)) });
    },

    /**
     * Lift a folder subtree OUT of the live records (for trashing): removes the
     * records and returns them (root first, item refs untouched). The inverse of
     * restoreSubtree. Returns null when the folder doesn't exist.
     */
    async detachSubtree(folderId: string): Promise<Folder[] | null> {
      return mutate(folders => {
        const root = folders.find(f => f.id === folderId);
        if (!root) return null;
        const ids = new Set([folderId, ...descendantFolderIds(folders, folderId)]);
        const tree = [root, ...folders.filter(f => f.id !== folderId && ids.has(f.id))];
        for (let i = folders.length - 1; i >= 0; i--) if (ids.has(folders[i]!.id)) folders.splice(i, 1);
        return tree.map(f => ({ ...f, items: [...f.items] }));
      });
    },

    /** Re-insert a trashed subtree's records. A root whose original parent no
     *  longer exists surfaces at the top level via the orphan rule - nothing is
     *  lost. A folder that is live again (an import brought it back) keeps its
     *  record and gains the trashed copy's items (review S4). An item already
     *  filed in a live folder stays where it is: a ref belongs to one folder. */
    async restoreSubtree(tree: readonly Folder[]): Promise<void> {
      await mutate(folders => {
        const filed = new Set(folders.flatMap(f => f.items.map(i => i.ref)));
        const fresh = (items: readonly FolderItem[]): FolderItem[] => {
          const out: FolderItem[] = [];
          for (const i of items) {
            if (filed.has(i.ref)) continue;
            filed.add(i.ref);
            out.push(i);
          }
          return out;
        };
        for (const f of tree) {
          const live = folders.find(x => x.id === f.id);
          if (live) {
            const add = fresh(f.items);
            if (add.length) { live.items.push(...add); live.updatedAt = now(); }
          } else {
            folders.push({ ...f, items: fresh(f.items), updatedAt: now() });
          }
        }
      });
    },

    /** A COPY of a folder's subtree records (root first, items cloned) without
     *  touching the live tree - the capture half of a project template. */
    async snapshotSubtree(folderId: string): Promise<Folder[] | null> {
      const folders = await this.list();
      const root = folders.find(f => f.id === folderId);
      if (!root) return null;
      const ids = new Set(descendantFolderIds(folders, folderId));
      return [root, ...folders.filter(f => ids.has(f.id))].map(f => ({ ...f, items: [...f.items] }));
    },

    /**
     * Insert a template's tree under `parentId` with FRESH ids (so the same
     * template can be used many times), remapping each folder's parentId and
     * its session item refs through `slotMap` (template slot → new live slot).
     * Items whose slot isn't in the map are dropped (a template session that
     * failed to copy must not leave a dangling ref). Returns the new root.
     *
     * Image items are dropped too unless an `assetMap` is given (an imported
     * project file, whose pictures got new ids on import): then a mapped
     * image takes its new id, an unmapped catalog image keeps its ref (this
     * device resolves it), and an unmapped upload is dropped, having no bytes here.
     */
    async instantiateSubtree(tree: readonly Omit<Folder, 'createdAt' | 'updatedAt'>[], parentId: string | null, slotMap: ReadonlyMap<string, string>, assetMap?: ReadonlyMap<string, string>): Promise<Folder | null> {
      if (!tree.length) return null;
      const idMap = new Map(tree.map(f => [f.id, uuid()]));
      const rootId = tree[0]!.id;
      const mapItem = (it: FolderItem): FolderItem | null => {
        if (it.type === 'session') return slotMap.has(it.ref) ? { type: it.type, ref: slotMap.get(it.ref)! } : null;
        if (!assetMap) return null;
        const cut = it.ref.indexOf('?');
        const base = cut < 0 ? it.ref : it.ref.slice(0, cut);
        const mapped = assetMap.get(base);
        if (mapped) return { type: it.type, ref: mapped + (cut < 0 ? '' : it.ref.slice(cut)) };
        return it.ref.startsWith('user/') ? null : { type: it.type, ref: it.ref };
      };
      const created: Folder[] = tree.map(f => ({
        ...f,
        id: idMap.get(f.id)!,
        parentId: f.id === rootId ? (parentId ?? null) : (idMap.get(f.parentId ?? '') ?? idMap.get(rootId)!),
        items: f.items.map(mapItem).filter((it): it is FolderItem => it !== null),
        createdAt: now(), updatedAt: now(),
      }));
      await mutate(folders => { for (const f of created) folders.push(f); });
      return created[0]!;
    },

    // ── Project templates (plans/133 WP-11a) ─────────────────────────────────

    async templateList(): Promise<ProjectTemplate[]> {
      const profile = await host.profile.get();
      return profile.projectTemplates ?? [];
    },

    async templateAdd(input: { name: string; tree: Folder[] }): Promise<ProjectTemplate> {
      const name = String(input.name ?? '').trim();
      if (!name) throw new Error('A template name is required.');
      const tpl: ProjectTemplate = { id: uuid(), name, createdAt: now(), tree: input.tree.map(f => ({ ...f, items: [...f.items] })) };
      const profile = await host.profile.get();
      await host.profile.set({ ...profile, projectTemplates: [tpl, ...(profile.projectTemplates ?? [])] });
      return tpl;
    },

    async templateDrop(id: string): Promise<void> {
      const profile = await host.profile.get();
      await host.profile.set({ ...profile, projectTemplates: (profile.projectTemplates ?? []).filter(t => t.id !== id) });
    },

    /**
     * Dual-source reconciliation: drop item refs that no longer exist in either
     * backing store (a session deleted from the gallery drawer, an image deleted
     * from the picker). Persists only when something actually changed, to avoid
     * needless profile writes / subscriber churn. Returns { removed }.
     */
    async prune(): Promise<{ removed: number }> {
      const [stateList, userAssets, catalogIds] = await Promise.all([
        host.state.list(),
        host.assets._listUserAssets(),
        host.assets._listCatalogAssetIds?.() ?? Promise.resolve([] as ReadonlyArray<string>),
      ]);
      const slots = new Set(stateList.map(e => e.slot));
      const images = new Set(userAssets.map(a => a.id));
      const catalog = new Set(catalogIds);   // catalog base ids referenced into folders

      let removed = 0;
      const profile = await host.profile.get();
      const folders = (profile.folders ?? []).map(f => {
        const items = f.items.filter(it =>
          it.type === 'session'
            ? slots.has(it.ref)
            // An image item is either a user-owned upload (its id in `images`) or a
            // catalog asset referenced by id (its base id in `catalog`).
            : (images.has(it.ref) || catalog.has(catalogBaseId(it.ref))),
        );
        removed += f.items.length - items.length;
        return items.length === f.items.length ? f : { ...f, items, updatedAt: now() };
      });

      const loose = new Set(profile.looseProjectAssets);
      for (const folder of folders) for (const item of folder.items) loose.delete(item.ref);
      const looseProjectAssets = [...loose].filter(id => images.has(id) || catalog.has(catalogBaseId(id)));
      removed += (profile.looseProjectAssets?.length ?? 0) - looseProjectAssets.length;
      if (removed > 0) await host.profile.set({ ...profile, folders, ...(profile.looseProjectAssets ? { looseProjectAssets } : {}) });
      return { removed };
    },
  };
}
