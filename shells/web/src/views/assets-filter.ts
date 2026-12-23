// SPDX-License-Identifier: MPL-2.0
/**
 * The Catalogue view's selection model - pure, DOM-free, testable.
 *
 * Extracted from views/assets.ts (3,563 lines, one 3,078-line `mountCatalog`)
 * for maintainability-2026-07-29.md item 2: 33 of 45 views have no test, and the
 * ones that DO are exactly the ones whose pure logic was pulled into a sibling
 * module (free-canvas-math.ts, timeline-math.ts, free-canvas-pen.ts). The audit's
 * point was that the technique needs no design debate, only application. This is
 * that, applied to the largest fully-untested view.
 *
 * WHY THIS CLUSTER FIRST. These six functions decide which assets a user can see,
 * search, favourite and bulk-select - and `pruneSelection` is what keeps the
 * "N selected" counter honest when a search hides something that is still ticked.
 * Getting that wrong deletes the wrong files, or reports a count that does not
 * match what a delete will actually touch. It is the highest-consequence pure
 * logic in the file and it had no coverage at all.
 *
 * Everything here takes its state as arguments rather than closing over
 * mountCatalog's locals. That is the whole extraction: the view still owns the
 * mutable state, this module owns the rules.
 */

import type { AssetRef } from '@lolly-tools/core/host-v1';
import { fold, tokenize, scoreHaystack } from '../lib/search/match.ts';
import { TEXT_KINDS } from '../lib/text-kinds.ts';

/** The sticky filetype-filter buckets. 'all' admits everything. */
export type TypeFilter = 'all' | 'image' | 'vector' | 'motion' | '3d' | 'lut' | 'audio' | 'text' | 'font';

/** Which asset `type` values each bucket admits. */
export const TYPE_FILTER_TYPES: Record<Exclude<TypeFilter, 'all'>, ReadonlySet<string>> = {
  image: new Set(['raster']),
  vector: new Set(['vector']),
  motion: new Set(['video', 'lottie']),
  '3d': new Set(['model']),
  lut: new Set(['lut']),
  audio: new Set(['audio']),
  // Every text kind (a brand skill reads as text, lib/text-kinds.ts) plus tabular data.
  text: new Set([...TEXT_KINDS, 'data']),
  font: new Set(['font']),
};

function isEmojiPackAsset(asset: Pick<AssetRef, 'type'> & { meta?: AssetRef['meta'] }): boolean {
  return Boolean((asset.meta as { emoji?: unknown } | undefined)?.emoji);
}

/** Filetype-filter predicate. */
export function matchesType(asset: AssetRef, filter: TypeFilter): boolean {
  if (filter === 'all') return true;
  if (isEmojiPackAsset(asset)) return filter === 'vector';
  return TYPE_FILTER_TYPES[filter]?.has(asset.type as string) ?? false;
}

/** The buckets in the order the filter bar shows them, which is also the Type sort's
 *  order. The bar renders TYPE_FILTERS (views/assets/shared.ts) and the key order of
 *  TYPE_FILTER_TYPES sets this list; assets-filter.test.ts pins the two together. */
export const TYPE_BUCKETS = Object.keys(TYPE_FILTER_TYPES) as Exclude<TypeFilter, 'all'>[];

/**
 * The filter bucket an asset's type falls in, or null for a type no bucket
 * admits (a palette or tokens document). The Type sort orders by this, so the
 * order matches the filter bar and the Kind a list row shows.
 */
export function typeBucket(asset: Pick<AssetRef, 'type'> & { meta?: AssetRef['meta'] }): Exclude<TypeFilter, 'all'> | null {
  if (isEmojiPackAsset(asset)) return 'vector';
  return TYPE_BUCKETS.find((bucket) => TYPE_FILTER_TYPES[bucket].has(asset.type as string)) ?? null;
}

/**
 * Assets the user has not hidden. Hidden-ness is keyed by BASE id, so hiding an
 * asset hides every modified variant of it (`<id>?theme=…`, `<id>?treatment=…`)
 * rather than leaving orphans behind - which is why the caller passes a
 * base-id-extracting function rather than this module guessing at the format.
 */
export function visibleAssets(
  assets: readonly AssetRef[],
  hidden: ReadonlySet<string>,
  baseId: (id: string) => string,
): AssetRef[] {
  return assets.filter((a) => !hidden.has(baseId(a.id)));
}

/**
 * The search index: asset id → one FOLDED haystack string (lib/search fold - 
 * lowercase + diacritics stripped, so "café" and "cafe" index identically).
 * Built once and reused across keystrokes (the view memoises it and drops it
 * when the asset list changes), because rebuilding per keystroke is O(assets)
 * per character.
 *
 * `categoryOf` is injected so this module needs neither the category registry nor
 * the user's overrides - it is the only part of the haystack that is not intrinsic
 * to the asset.
 */
export function buildSearchHaystack(
  assets: readonly AssetRef[],
  categoryOf: (asset: AssetRef) => string,
): Map<string, string> {
  const index = new Map<string, string>();
  for (const a of assets) {
    const tags = ((a.meta?.tags as string[] | undefined) ?? []).join(' ');
    // A photo's own embedded keywords, captured at ingest (plans/144 Wave 5:
    // find your photos by what THEY say they are, not just what you named them).
    const prov = a.meta?.provenance as { metaDigest?: { keywords?: string } } | undefined;
    const keywords = prov?.metaDigest?.keywords ?? '';
    index.set(
      a.id,
      fold(`${String(a.meta?.name ?? '')} ${a.id} ${tags} ${keywords} ${a.type === 'font' ? a.meta?.family ?? '' : ''} ${categoryOf(a)} ${a.meta?.providerLabel ?? ''} ${metadataNames(a, 'providerSections').join(' ')} ${metadataNames(a, 'providerCollections').join(' ')} ${a.format ?? a.type}`),
    );
  }
  return index;
}

// ── Structured query prefixes (plans/132 WP-C item 3) ────────────────────────
// `tag:x` / `type:x` / `is:genai` / `is:upload` narrow structurally; everything
// else stays a folded text token (the AND-across-terms default path). A prefix
// with no value (`tag:`) is kept as text so half-typed prefixes never blank the
// grid mid-keystroke.
export interface ParsedCatQuery {
  /** Plain text tokens (folded), matched against the haystack as before. */
  text: string[];
  /** `tag:` values (folded) - each must prefix-match one of the asset's tags. */
  tags: string[];
  exactTags: string[];
  /** `type:` values - a TypeFilter bucket name or a raw format/type string. */
  types: string[];
  /** `is:` values - 'genai' (declared AI origins) and 'upload' are recognised;
   *  anything else matches nothing (a typo narrows to empty, honestly). */
  flags: string[];
  categories: string[];
  collections: string[];
  sources: string[];
}

export type CatalogFacet = 'tag' | 'category' | 'collection' | 'source';

export function catalogQueryTokens(query: string): string[] {
  return query.match(/(?:[^\s"\\]+|\\.|"(?:\\.|[^"\\])*"?)+/g) ?? [];
}

/** Keep the other search terms when a facet changes, including quoted names. */
export function withCatalogFacet(query: string, facet: CatalogFacet, value: string): string {
  const terms = catalogQueryTokens(query).filter(term => !term.toLowerCase().startsWith(`${facet}:`));
  if (value) terms.push(`${facet}:${JSON.stringify(value)}`);
  return terms.join(' ');
}

function metadataNames(asset: AssetRef, key: string): string[] {
  const value = asset.meta?.[key];
  return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : [];
}

export function parseCatQuery(query: string): ParsedCatQuery {
  const out: ParsedCatQuery = { text: [], tags: [], exactTags: [], types: [], flags: [], categories: [], collections: [], sources: [] };
  for (const raw of catalogQueryTokens(query)) {
    if (!raw) continue;
    const m = /^(tag|type|is|category|collection|source):(.+)$/i.exec(raw);
    if (m) {
      let name = m[2]!;
      if (name.startsWith('"')) {
        try { name = JSON.parse(name) as string; } catch { name = name.slice(1); }
      }
      const value = fold(name);
      const key = m[1]!.toLowerCase();
      if (key === 'tag') {
        out.tags.push(value);
        if (m[2]!.startsWith('"')) out.exactTags.push(value);
      }
      else if (key === 'type') out.types.push(value);
      else if (key === 'is') out.flags.push(value);
      else if (key === 'category') out.categories.push(value);
      else if (key === 'collection') out.collections.push(value);
      else out.sources.push(value);
    } else {
      out.text.push(...tokenize(raw));
    }
  }
  return out;
}

// matchesQuery runs once per asset per keystroke over one unchanging query, so
// the parse (fold + split + prefix carve) is memoised on the last query seen
// rather than recomputed per asset.
let lastQuery = '';
let lastParsed: ParsedCatQuery = parseCatQuery('');
function parsedQuery(query: string): ParsedCatQuery {
  if (query !== lastQuery) {
    lastQuery = query;
    lastParsed = parseCatQuery(query);
  }
  return lastParsed;
}

/** The asset's tags, folded once per call site (small lists; no memo needed). */
function foldedTags(asset: AssetRef): string[] {
  return ((asset.meta?.tags as string[] | undefined) ?? []).map((t) => fold(String(t)));
}

/** Does the asset satisfy every STRUCTURED term of a parsed query? */
function matchesStructured(asset: AssetRef, q: ParsedCatQuery): boolean {
  for (const [values, names] of [
    [q.categories, metadataNames(asset, 'providerSections')],
    [q.collections, metadataNames(asset, 'providerCollections')],
    [q.sources, [String(asset.meta?.providerLabel ?? ''), String(asset.meta?.provider ?? '')]],
  ]) {
    if (!values!.every(value => names!.some(name => fold(name) === value))) return false;
  }
  for (const tag of q.tags) {
    const exact = q.exactTags.includes(tag);
    const tags = exact && Array.isArray(asset.meta?.providerTags)
      ? metadataNames(asset, 'providerTags').map(name => fold(name)) : foldedTags(asset);
    if (!tags.some(t => exact ? t === tag : t.startsWith(tag))) return false;
  }
  for (const ty of q.types) {
    const bucket = TYPE_FILTER_TYPES[ty as Exclude<TypeFilter, 'all'>];
    const own = fold(String(asset.format ?? asset.type ?? ''));
    const kind = fold(String(asset.type ?? ''));
    if (!(bucket ? bucket.has(String(asset.type)) : (own === ty || kind === ty))) return false;
  }
  for (const flag of q.flags) {
    if (flag === 'genai') {
      const ai = asset.meta?.aiGenerated;
      if (ai !== 'full' && ai !== 'partial') return false;
    } else if (flag === 'upload') {
      if (asset.source !== 'user') return false;
    } else return false;
  }
  return true;
}

/**
 * While a search is active: the first thing that matched OUTSIDE the name -
 * a tag, or the category - so a tile can show WHY it is in the result set
 * (plans/132 WP-C item 4). Null when the name itself carries the match (no
 * chip needed) or nothing structured matched.
 */
export function matchContext(
  asset: AssetRef,
  query: string,
  categoryOf: (asset: AssetRef) => string,
): string | null {
  if (!query) return null;
  const q = parsedQuery(query);
  const rawTags = (asset.meta?.tags as string[] | undefined) ?? [];
  for (const t of q.tags) {
    const hit = rawTags.find((raw) => fold(String(raw)).startsWith(t));
    if (hit) return String(hit);
  }
  const name = fold(String(asset.meta?.name ?? asset.id));
  for (const token of q.text) {
    if (name.includes(token)) continue;
    const hit = rawTags.find((raw) => fold(String(raw)).includes(token));
    if (hit) return String(hit);
    const cat = categoryOf(asset);
    if (fold(cat).includes(token)) return cat;
  }
  return null;
}

/**
 * Search predicate - lib/search semantics (plans/99 M3, principle 1): the query
 * is folded + tokenized, and every token must appear in the asset's haystack
 * (AND across terms, so "logo dark" narrows rather than widens; word order is
 * free). An empty query passes everything - the search box is a filter, not a
 * mode, so clearing it must restore the full list.
 *
 * `query` may arrive lowercased and trimmed by the caller (the view still does,
 * harmlessly - fold is idempotent); an asset the index has never seen simply
 * does not match, rather than throwing.
 */
export function matchesQuery(
  asset: AssetRef,
  query: string,
  haystack: ReadonlyMap<string, string>,
): boolean {
  if (!query) return true;
  const q = parsedQuery(query);
  if (!matchesStructured(asset, q)) return false;
  if (!q.text.length) return true;
  const text = haystack.get(asset.id);
  if (text === undefined) return false;
  return scoreHaystack([{ text, weight: 1 }], q.text) > 0;
}

/**
 * Favourited, visible assets - deduped by base id, in catalog-then-user order.
 *
 * The dedupe matters: a user upload can shadow a catalog asset at the same base
 * id, and without this the favourites strip shows the same mark twice. Input
 * order carries the precedence (the view passes catalog assets first), so the
 * FIRST occurrence wins and later duplicates are dropped.
 */
export function favItems(
  visible: readonly AssetRef[],
  favourites: ReadonlySet<string>,
  baseId: (id: string) => string,
): AssetRef[] {
  const seen = new Set<string>();
  const out: AssetRef[] = [];
  for (const a of visible) {
    const b = baseId(a.id);
    if (favourites.has(b) && !seen.has(b)) { seen.add(b); out.push(a); }
  }
  return out;
}

/**
 * The ids a selection may hold: visible, matching the current search AND the
 * current filetype filter. The search and the filter both belong here for the
 * same reason: a bulk action must only ever touch what the user can actually
 * SEE. Anything else acts invisibly.
 *
 * `scope` - 'uploads' restricts to user-owned assets; 'all' admits shared
 * catalog assets too (2026-08-09: every tile is selectable now - people expect
 * a grid to marquee - and the DESTRUCTIVE actions gate per-kind instead:
 * Duplicate/Download/Delete only light up when the whole selection is uploads,
 * since catalog assets are a permanent contract that can only be favourited or
 * hidden). The uploads section's own "Select all" button stays 'uploads'.
 */
export function selectableIds(
  visible: readonly AssetRef[],
  opts: {
    query: string;
    haystack: ReadonlyMap<string, string>;
    typeFilter: TypeFilter;
    scope?: 'uploads' | 'all';
  },
): Set<string> {
  const out = new Set<string>();
  for (const a of visible) {
    if ((opts.scope ?? 'uploads') === 'uploads' && a.source !== 'user') continue;
    if (!matchesQuery(a, opts.query, opts.haystack)) continue;
    if (!matchesType(a, opts.typeFilter)) continue;
    out.add(a.id);
  }
  return out;
}

/**
 * Drop selected ids that are no longer selectable - deleted, or filtered out by a
 * search - so the "N selected" count matches what an action would actually touch.
 * Mutates `selected` in place (the view holds it across renders) and returns the
 * number removed, so a caller can tell whether anything changed without diffing.
 */
export function pruneSelection(selected: Set<string>, selectable: ReadonlySet<string>): number {
  if (!selected.size) return 0;
  let dropped = 0;
  for (const id of [...selected]) {
    if (!selectable.has(id)) { selected.delete(id); dropped++; }
  }
  return dropped;
}

// ── Sort + dates (plans/132 WP-A) ────────────────────────────────────────────

export type CatSort = 'default' | 'name' | 'added' | 'taken' | 'modified' | 'size' | 'type';

/**
 * When an upload was added. Uploads embed their mint time in the id
 * (`user/<kind>/<Date.now()>-…`), so every existing upload has a date with no
 * migration; a stored `meta.addedAt` (future writers) wins. Catalog assets
 * return null here, so the Last modified sort and the tile title leave them in
 * their curated order (Array.sort is stable). Their own date is
 * {@link catalogAddedAt}, which only the Date added sort reads.
 */
export function assetAddedAt(ref: Pick<AssetRef, 'id' | 'meta'>): number | null {
  const meta = Number(ref.meta?.addedAt);
  if (Number.isFinite(meta) && meta > 0) return meta;
  const m = /^user\/[^/]+\/(\d{12,})(?:-|$)/.exec(ref.id);
  return m ? Number(m[1]) : null;
}

/**
 * The day a catalog asset joined its brand pack, as the index carries it
 * (`meta.added`, YYYY-MM-DD, stamped by build:catalog), read at noon UTC so a
 * reader west of UTC is not given the day before. Null when there is none.
 */
export function catalogAddedAt(ref: Pick<AssetRef, 'meta'>): number | null {
  const iso = typeof ref.meta?.added === 'string' ? ref.meta.added : '';
  if (!iso) return null;
  const at = new Date(`${iso}T12:00:00Z`).getTime();
  return Number.isNaN(at) ? null : at;
}

/**
 * The Date added sort's key: an upload's added time, else a catalog asset's
 * pack date. Kept apart from {@link assetAddedAt} so that reading catalog dates
 * stays a choice the person makes by picking this sort. The default sort
 * (Last modified) keeps the curated catalog order (Andy, 2026-08-20).
 */
export function assetAddedSortKey(ref: Pick<AssetRef, 'id' | 'meta'>): number | null {
  return assetAddedAt(ref) ?? catalogAddedAt(ref);
}

/** Last content modification: `meta.modifiedAt` (stamped by the bridge on every
 *  record write - replace/trim/etc.), falling back to the added time. */
export function assetModifiedAt(ref: Pick<AssetRef, 'id' | 'meta'>): number | null {
  const meta = Number(ref.meta?.modifiedAt);
  if (Number.isFinite(meta) && meta > 0) return meta;
  return assetAddedAt(ref);
}

/**
 * An asset's byte length: `meta.bytes` (an upload, stamped from its stored
 * blob) or `meta.size` (a catalog entry, from the index). Each is read only
 * when it is a finite, non-negative number, so a malformed `bytes` falls back
 * to `size`. Null when neither is.
 */
export function assetByteSize(ref: Pick<AssetRef, 'meta'>): number | null {
  for (const n of [ref.meta?.bytes, ref.meta?.size]) {
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0) return n;
  }
  return null;
}

/** When a photo was taken, as its camera wrote the date, or an empty string. */
export function takenAt(a: AssetRef): string {
  const digest = (a.meta?.provenance as { metaDigest?: { captureDate?: unknown } } | undefined)?.metaDigest;
  return typeof digest?.captureDate === 'string' ? digest.captureDate.replace(/^(\d{4})[:/](\d\d)[:/]/, '$1-$2-') : '';
}

/**
 * Sort a section's assets. 'default' preserves the curated manifest order
 * (uploads: newest-first from the bridge). Date sorts are newest-first with
 * dateless assets keeping their relative order after the dated ones: under
 * Last modified that is every catalog asset, and under Date added it is only
 * a catalog entry with no `added` date. Name is A→Z; size is largest-first;
 * type follows the filter bar's buckets, then format, then name. `reversed`
 * (the view-options direction toggle) flips the finished order, dateless
 * assets included.
 */
export function sortAssets(list: readonly AssetRef[], sortBy: CatSort, reversed = false): AssetRef[] {
  const arr = [...list];
  if (sortBy === 'default') return reversed ? arr.reverse() : arr;
  const name = (a: AssetRef): string => String(a.meta?.name ?? a.id).toLowerCase();
  const bucketRank = (a: AssetRef): number => {
    const bucket = typeBucket(a);
    return bucket ? TYPE_BUCKETS.indexOf(bucket) : TYPE_BUCKETS.length;
  };
  switch (sortBy) {
    case 'name': arr.sort((a, b) => name(a).localeCompare(name(b))); break;
    case 'added': arr.sort((a, b) => (assetAddedSortKey(b) ?? -1) - (assetAddedSortKey(a) ?? -1)); break;
    case 'taken': arr.sort((a, b) => takenAt(b).localeCompare(takenAt(a))); break;
    case 'modified': arr.sort((a, b) => (assetModifiedAt(b) ?? -1) - (assetModifiedAt(a) ?? -1)); break;
    case 'size': arr.sort((a, b) => (assetByteSize(b) ?? 0) - (assetByteSize(a) ?? 0)); break;
    case 'type': arr.sort((a, b) => (bucketRank(a) - bucketRank(b))
      || String(a.format ?? a.type).localeCompare(String(b.format ?? b.type))
      || name(a).localeCompare(name(b))); break;
  }
  return reversed ? arr.reverse() : arr;
}
