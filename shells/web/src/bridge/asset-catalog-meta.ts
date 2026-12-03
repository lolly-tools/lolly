// SPDX-License-Identifier: MPL-2.0
/**
 * Keys a catalog entry's free-form `meta` blob may never answer. `name`, `tags`
 * and the rights keys are validated top-level fields of the entry, and the blob
 * beside them is validated no further than "is an object", so a blob that
 * carried its own `license` could state a licence nothing checked and disagree
 * with the same asset's resolved ref. Every one of these is written from the
 * entry's own field, after this.
 */
const RESERVED_META_KEYS: ReadonlySet<string> = new Set(['name', 'tags', 'license', 'attribution', 'rights', 'expired', 'brandLock', 'renditions', 'originalChecksum']);

export function withoutReservedMeta(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!RESERVED_META_KEYS.has(key)) out[key] = entry;
  }
  return out;
}

/** Rights and lifecycle facts supplied on the catalog entry. */
export function catalogRightsMeta(entry: { rights?: unknown; expired?: unknown }): Record<string, unknown> {
  return { ...(entry.rights ? { rights: entry.rights } : {}), ...(entry.expired === true ? { expired: true } : {}) };
}
