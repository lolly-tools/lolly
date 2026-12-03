// SPDX-License-Identifier: MPL-2.0
/**
 * Tool catalog index cache.
 *
 * Stores the full /catalog/tools/index.json payload (~692 KB) in IndexedDB
 * (reusing the shared 'profile' store from bridge/db.ts) instead of synchronous
 * localStorage. Keeps only a compact slim projection in localStorage under
 * 'sbt-catalog:tool-index-slim' so repeat visits can still paint the gallery
 * synchronously while the full index hydrates asynchronously from IndexedDB or
 * the network.
 *
 * Migrates and deletes any legacy 'sbt-tool-index' localStorage entry on first
 * read or write. When IndexedDB is unavailable (private browsing, jsdom, or a
 * blocked database), falls back to an in-memory cache without throwing.
 */

import { openDB } from '../bridge/db.ts';
import type { ToolIndex } from './sync.ts';

export const LEGACY_TOOL_INDEX_LS_KEY = 'sbt-tool-index';
export const SLIM_TOOL_INDEX_LS_KEY = 'sbt-catalog:tool-index-slim';
export const IDB_TOOL_INDEX_KEY = 'sbt-tool-index';

// Mirrors scripts/build-catalog-index.ts SLIM_FIELDS so the cached slim copy
// has the exact shape the gallery grid paints with.
const SLIM_FIELDS = [
  'id', 'name', 'description', 'category', 'tags', 'status',
  'capabilities', 'requires', 'new', 'listed', 'galleryArt',
  'icon', 'preview', 'featured', 'openWith',
] as const;

interface ToolIndexIdb {
  get(store: 'profile', key: string): Promise<unknown>;
  put(store: 'profile', value: unknown, key: string): Promise<unknown>;
  delete(store: 'profile', key: string): Promise<unknown>;
}

let memoryFullJson: string | null = null;
let dbProvider: (() => Promise<ToolIndexIdb>) | null = null;

function hasIndexedDb(): boolean {
  return dbProvider !== null || typeof indexedDB !== 'undefined';
}

async function getDb(): Promise<ToolIndexIdb | null> {
  if (!hasIndexedDb()) return null;
  try {
    return await (dbProvider ? dbProvider() : openDB());
  } catch {
    return null;
  }
}

function safeLsGet(key: string): string | null {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null; } catch { return null; }
}

function safeLsSet(key: string, value: string): void {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, value); } catch { /* quota or storage off */ }
}

function safeLsRemove(key: string): void {
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(key); } catch { /* storage off */ }
}

/** Derive the compact first-paint slim index from a full ToolIndex. */
export function projectSlimToolIndex(index: ToolIndex): ToolIndex {
  const tools = index.tools.map((entry) => {
    const slim: Record<string, unknown> = {};
    for (const field of SLIM_FIELDS) {
      if (entry[field] !== undefined) slim[field] = entry[field];
    }
    return slim as ToolIndex['tools'][number];
  });
  return {
    ...(index.version !== undefined ? { version: index.version } : {}),
    ...(index.generatedAt !== undefined ? { generatedAt: index.generatedAt } : {}),
    tools,
  };
}

/**
 * Migrate any legacy full 'sbt-tool-index' localStorage entry out of
 * localStorage. Removes the legacy key immediately, caches the full JSON in
 * memory, writes the slim projection to localStorage, and persists the full
 * JSON to IndexedDB asynchronously.
 */
function takeLegacyLocalStorageEntry(): { fullJson: string; parsed: ToolIndex } | null {
  const legacy = safeLsGet(LEGACY_TOOL_INDEX_LS_KEY);
  if (!legacy) return null;
  // Delete the legacy full entry immediately so subsequent boots never pay the
  // synchronous ~692 KB localStorage read again.
  safeLsRemove(LEGACY_TOOL_INDEX_LS_KEY);
  try {
    const parsed = JSON.parse(legacy) as ToolIndex;
    if (!Array.isArray(parsed?.tools)) return null;
    memoryFullJson = legacy;
    safeLsSet(SLIM_TOOL_INDEX_LS_KEY, JSON.stringify(projectSlimToolIndex(parsed)));
    void persistFullToIdb(legacy);
    return { fullJson: legacy, parsed };
  } catch {
    return null;
  }
}

async function persistFullToIdb(json: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.put('profile', json, IDB_TOOL_INDEX_KEY);
  } catch {
    // Private mode / quota / blocked DB: memoryFullJson still serves this session.
  }
}

/**
 * Synchronously prime a slim ToolIndex from localStorage for instant first
 * paint. If a legacy full 'sbt-tool-index' entry is still present in
 * localStorage, migrates it to IndexedDB + slim localStorage and returns the
 * full index on this one migration boot so nothing regresses.
 */
export function primeToolIndexSync(): { full: ToolIndex | null; slim: ToolIndex | null } {
  const migrated = takeLegacyLocalStorageEntry();
  if (migrated) return { full: migrated.parsed, slim: null };

  const slimRaw = safeLsGet(SLIM_TOOL_INDEX_LS_KEY);
  if (!slimRaw) return { full: null, slim: null };
  try {
    const parsed = JSON.parse(slimRaw) as ToolIndex;
    if (!Array.isArray(parsed?.tools)) return { full: null, slim: null };
    return { full: null, slim: parsed };
  } catch {
    safeLsRemove(SLIM_TOOL_INDEX_LS_KEY);
    return { full: null, slim: null };
  }
}

/**
 * Read the full tool-index JSON string from IndexedDB (falling back to any
 * legacy localStorage entry, which is migrated and deleted, or to the
 * in-memory copy when IndexedDB is unavailable).
 */
export async function readFullToolIndexJson(): Promise<string | null> {
  const migrated = takeLegacyLocalStorageEntry();
  if (migrated) return migrated.fullJson;

  const db = await getDb();
  if (db) {
    try {
      const stored = await db.get('profile', IDB_TOOL_INDEX_KEY);
      if (typeof stored === 'string' && stored.length > 0) {
        memoryFullJson = stored;
        return stored;
      }
    } catch {
      // Fall back to in-memory copy below.
    }
  }
  return memoryFullJson;
}

/**
 * Persist the full tool-index JSON string to IndexedDB and (unless disabled
 * for signed builds) write its compact slim projection to localStorage.
 * Returns true if the full JSON bytes changed relative to the previously
 * cached full copy.
 */
export async function writeFullToolIndexJson(
  json: string,
  index: ToolIndex,
  opts: { writeSlim?: boolean } = {},
): Promise<boolean> {
  const prev = memoryFullJson ?? await readFullToolIndexJson();
  const didChange = prev !== json;
  memoryFullJson = json;

  // Always drop any legacy full localStorage entry.
  safeLsRemove(LEGACY_TOOL_INDEX_LS_KEY);
  if (opts.writeSlim !== false) {
    safeLsSet(SLIM_TOOL_INDEX_LS_KEY, JSON.stringify(projectSlimToolIndex(index)));
  }
  await persistFullToIdb(json);
  return didChange;
}

/** Clear all cached tool-index copies (IndexedDB, slim localStorage, legacy, memory). */
export async function clearToolIndexCache(): Promise<void> {
  memoryFullJson = null;
  safeLsRemove(LEGACY_TOOL_INDEX_LS_KEY);
  safeLsRemove(SLIM_TOOL_INDEX_LS_KEY);
  const db = await getDb();
  if (!db) return;
  try {
    await db.delete('profile', IDB_TOOL_INDEX_KEY);
  } catch { /* ignore */ }
}

/** Test hook: inject a fake IDB or null (simulating IDB unavailable) and reset memory cache. */
export function _setToolIndexCacheForTests(provider: (() => Promise<ToolIndexIdb>) | null): void {
  dbProvider = provider;
  memoryFullJson = null;
}
