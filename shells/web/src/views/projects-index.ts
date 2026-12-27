// SPDX-License-Identifier: MPL-2.0
import type { WebStateAPI } from '../bridge/state.ts';
import type { Folder } from '../folders.ts';
import { isBatchSlot } from '../lib/batch-slots.ts';
import { buildSessionHaystack } from '../lib/search/projects-source.ts';

type Entry = Awaited<ReturnType<WebStateAPI['list']>>[number];

// Rebuild the derived indices from the freshly-loaded folders/entries. One linear pass
// each - everything downstream then reads O(1) instead of re-deriving per call/per tile.
export function projectIndex(entries: Entry[], folders: Folder[], toolName: (id: string) => string) {
  const entryMap = new Map(entries.map(e => [e.slot, e]));
  const ownerByRef = new Map<string, Folder>();
  const claimed = new Set<string>();
  for (const f of folders) {
    for (const it of f.items) {
      // Every item (session OR image) lives in at most one folder (store invariant);
      // map it to its owner so a per-tile "remove"/"move" can find its home in O(1).
      ownerByRef.set(it.ref, f);
      if (it.type === 'session') claimed.add(it.ref);   // only sessions gate the Uncategorised bucket
    }
  }
  const uncatCache = entries.filter(e => !claimed.has(e.slot));
  const searchIndex = new Map(entries.map(e => [e.slot, buildSessionHaystack(e, toolName, isBatchSlot(e.slot))]));
  return { entryMap, ownerByRef, uncatCache, searchIndex };
}
