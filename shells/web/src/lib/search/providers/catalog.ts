// SPDX-License-Identifier: MPL-2.0
/**
 * The Catalogue spotlight provider (plans/99 section 2b) - brand assets + the user's
 * own uploads, searched over the SAME haystack the catalogue view builds
 * (views/assets-filter.ts buildSearchHaystack - name, id, tags, category,
 * format/type), so the overlay and the view's live filter agree on recall.
 *
 * The asset set mirrors views/assets.ts's reload: live catalog assets (deprecated
 * entries stay out of the grid and search, while direct asset links still resolve) plus user uploads minus the profile
 * headshot, filtered to what the catalogue actually TILES (visual types, the
 * user's own audio, and neurospicy focus audio) - a hit must land on a visible
 * tile, since the href is a #/a?q= scoped list keyed on the asset's name
 * (plans/99 section 5's locked target - never the per-asset details modal). Categories
 * come from the shared lib/asset-category rules WITHOUT the per-user override
 * layer (that would cost a profile read per search; overrides only reclassify
 * the subtitle/haystack category, never hide an asset).
 *
 * Loads per search call through the same short-lived cache as the projects
 * provider: one query() per 5s window, in-flight promise shared, failure drops
 * the cache and yields [] (registry contract: never throw).
 */

import type { AssetRef } from '@lolly-tools/core/host-v1';
import { t } from '../../../i18n.ts';
import { icon } from '../../icons.ts';
import { fold, scoreHaystack } from '../match.ts';
import { buildSearchHaystack } from '../../../views/assets-filter.ts';
import { categoryLabel, libCategory } from '../../asset-category.ts';
import { thumbSources } from '../../asset-thumb-src.ts';
import type { DesignSystemRecord } from '../../design-system/registry.ts';
import { VISUAL_TYPES } from '../../asset-kinds.ts';
import type { SearchHit, SearchProvider } from '../registry.ts';

/** Minimal structural host slice (repo convention - see SyncHost): the two
 *  asset reads views/assets.ts's reload makes. Never the full HostV1. */
export interface CatalogSearchHost {
  tokens?: { activeRecord?(): Promise<Pick<DesignSystemRecord, 'id' | 'headId' | 'label' | 'source'> | null> };
  assets: {
    query(filter?: unknown): Promise<AssetRef[]>;
    _listUserAssets?(): Promise<AssetRef[]>;
  };
}

// The user's profile headshot is a working asset, not library content - the
// catalogue view filters it out of its grid (views/assets.ts reload) and so
// does this provider. The id is the bridge's fixed slot.
const HEADSHOT_ID = 'user/headshot';

/** What the catalogue view tiles (mirrors views/assets.ts reload): visual
 *  types, plus the user's own audio and catalog focus-music (neurospicy). */
function listable(a: AssetRef): boolean {
  return VISUAL_TYPES.has(a.type)
    || (a.type === 'audio' && (a.source === 'user'
      || (Array.isArray(a.meta?.tags) && (a.meta.tags as string[]).includes('neurospicy'))));
}

const CACHE_TTL_MS = 5000;

interface Row { asset: AssetRef; category: string; haystack: string }

// Ask draws only local images. A remote library, audio or an absent picture
// still gets its normal glyph and can be opened through the asset details.
function assetPreview(asset: AssetRef): SearchHit['preview'] {
  if (asset.type !== 'raster' && asset.type !== 'vector') return;
  const { src } = thumbSources(asset);
  if (!src.startsWith('/catalog/') && !src.startsWith('blob:')) return;
  const tags = asset.meta?.tags;
  return { src, onDark: Array.isArray(tags) && tags.includes('on-dark') };
}

export function createCatalogProvider(host: CatalogSearchHost): SearchProvider {
  let cache: { system: string; promise: Promise<Row[]>; expires: number } | null = null;

  function load(system: string): Promise<Row[]> {
    if (cache?.system === system && Date.now() < cache.expires) return cache.promise;
    const promise = Promise.all([
      host.assets.query({}).catch(() => [] as AssetRef[]),
      host.assets._listUserAssets?.().catch(() => [] as AssetRef[]) ?? Promise.resolve([] as AssetRef[]),
    ]).then(([catalog, user]): Row[] => {
      const assets = [...catalog, ...user.filter((a) => a.id !== HEADSHOT_ID)].filter(listable);
      const categories = new Map(assets.map((a) => [a.id, libCategory(a)]));
      // The shared haystack builder (do NOT re-implement - plans/99 principle
      // 1). fold() the stored value before scoring: idempotent, so it is
      // correct whether assets-filter has migrated to fold() internally yet.
      const haystack = buildSearchHaystack(assets, (a) => categoryLabel(categories.get(a.id) ?? 'other'));
      return assets.map((asset) => ({
        asset,
        category: categories.get(asset.id) ?? 'other',
        haystack: fold(haystack.get(asset.id) ?? ''),
      }));
    });
    const slot = { system, promise, expires: Number.POSITIVE_INFINITY };
    cache = slot;
    promise.then(
      () => { if (cache === slot) slot.expires = Date.now() + CACHE_TTL_MS; },
      () => { if (cache === slot) cache = null; },
    );
    return promise;
  }

  // The row glyph follows the asset's kind, so music reads as music (not a broken
  // image) and video as film - the catalogue tiles visual assets AND the user's
  // own/focus audio, so both must be legible. Built once; unknown types fall back
  // to the generic image glyph.
  const GLYPHS: Record<string, string> = {
    audio: icon('music'), video: icon('filmStrip'), font: icon('font'), image: icon('image'),
  };
  const glyphFor = (type: string): string => GLYPHS[type] ?? GLYPHS.image!;

  async function matches(tokens: readonly string[], limit: number, ask: boolean): Promise<SearchHit[]> {
    const active = await host.tokens?.activeRecord?.().catch(() => null);
    const rows = await load(active?.id ?? '');
    // A companion's displayed name can be longer than the namespace in
    // its asset ids. Only its own listed assets get that additional name.
    const head = active?.source.kind === 'local' ? active.source.companion?.tokens : active?.headId;
    const prefix = head?.slice(0, head.indexOf('/') + 1);
    const label = ask && active ? fold(active.label) : '';
    const scored: Array<{ row: Row; score: number }> = [];
    for (const row of rows) {
      const fields = [{ text: row.haystack, weight: 1 }];
      if (label && prefix && row.asset.id.startsWith(prefix)) fields.push({ text: label, weight: 1 });
      const score = scoreHaystack(fields, tokens);
      if (score > 0) scored.push({ row, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(0, limit)).map(({ row, score }) => ({
      icon: glyphFor(String(row.asset.type)),
      title: String(row.asset.meta?.name ?? row.asset.id),
      // Category where it says something; the catch-all 'other' bucket reads
      // better as the concrete format.
      subtitle: row.category !== 'other'
        ? t(categoryLabel(row.category))
        : String(row.asset.format || row.asset.type),
      href: ask ? `#/a?asset=${encodeURIComponent(row.asset.id)}`
        : `#/a?q=${encodeURIComponent(String(row.asset.meta?.name ?? row.asset.id))}`,
      ...(ask ? { preview: assetPreview(row.asset) } : {}),
      score,
    }));
  }

  return {
    id: 'catalog',
    search: (tokens, limit) => matches(tokens, limit, false),
    searchForAsk: (tokens, limit) => matches(tokens, limit, true),
  };
}
