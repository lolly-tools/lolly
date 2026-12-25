// SPDX-License-Identifier: MPL-2.0
/**
 * Build a quick Multi-edit variant pair from one saved session in Projects.
 * Kept in its own leaf module so `views/projects.ts` stays within its size budget.
 */

export interface VariantDeps {
  duplicateSession(slot: string, alsoTaken?: Set<string>): Promise<string | null>;
  folderId: string | null;
  uncatId: string;
}

/** Return selected session slots iff the whole selection is within `[min, max]` single-tool sessions. */
export function selectEditableSlots(
  selected: ReadonlyMap<string, string>,
  min: number,
  max: number,
  isBatch: (slot: string) => boolean,
): string[] | null {
  if (selected.size < min || selected.size > max) return null;
  const slots: string[] = [];
  for (const [ref, kind] of selected) {
    if (kind !== 'session' || isBatch(ref)) return null;
    slots.push(ref);
  }
  return slots;
}

/** Build the `#/multi` hash for an ordered list of session slots and optional project id. */
export function buildMultiEditHash(
  slots: readonly string[],
  folderId: string | null,
  uncatId: string,
): string {
  const from = folderId && folderId !== uncatId ? `&from=${encodeURIComponent(folderId)}` : '';
  return `#/multi?s=${slots.map(encodeURIComponent).join(',')}${from}`;
}

/** Duplicate `slot` beside the original and return the `#/multi` URL for both copies, or null on failure. */
export async function makeVariantsForMultiEdit(
  slot: string,
  deps: VariantDeps,
): Promise<string | null> {
  const copy = await deps.duplicateSession(slot, new Set([slot]));
  if (!copy) return null;
  return buildMultiEditHash([slot, copy], deps.folderId, deps.uncatId);
}
