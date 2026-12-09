// SPDX-License-Identifier: MPL-2.0
/**
 * Pack-first gallery ordering (plan 384 M6): when the active pack supplies its
 * own tools, those tools appear ahead of pinned leads and community tools in
 * the default browse order, without breaking explicit sorts or category filters.
 *
 *   node --test shells/web/src/views/gallery-filter.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { compareGalleryTools, galleryPillsHtml, gallerySortKeys, isPackOwnedTool, matchesGalleryFilter, normalizeGallerySort, type SortableGalleryTool } from './gallery-filter.ts';

interface FixtureTool extends SortableGalleryTool {
  fmt?: string;
}

const LEAD_RANK = new Map<string, number>([['design', 0], ['chart', 1]]);
const CAT_RANK = (c: string): number => ({ everyone: 0, designer: 1, event: 2, other: 3 }[c] ?? 9);

function sortWith(
  tools: readonly FixtureTool[],
  opts: Partial<Parameters<typeof compareGalleryTools<FixtureTool>>[2]> = {},
): string[] {
  const orderById = new Map(tools.map((t, i) => [t.id, i]));
  return [...tools].sort((a, b) => compareGalleryTools(a, b, {
    sortKey: 'recent',
    sortDir: 'desc',
    leadRank: LEAD_RANK,
    orderById,
    categoryRank: CAT_RANK,
    primaryFmt: (t) => t.fmt ?? '',
    ...opts,
  })).map(t => t.id);
}

test('pack-owned tools appear first in the default browse order, ahead of pinned leads and community tools', () => {
  const tools: FixtureTool[] = [
    { id: 'poster', name: 'Poster', status: 'community', category: 'everyone' },
    { id: 'design', name: 'Design', status: 'official', category: 'designer' },
    { id: 'chart', name: 'Chart', status: 'official', category: 'everyone' },
    { id: 'harbour-card', name: 'Harbour Card', status: 'brand', category: 'everyone' },
    { id: 'northwind-badge', name: 'Northwind Badge', status: 'community', category: 'event' },
  ];

  // Both status === 'brand' and tools listed in packToolIds lead the default browse order.
  const ordered = sortWith(tools, { packToolIds: new Set(['northwind-badge']) });
  assert.deepEqual(ordered.slice(0, 2), ['northwind-badge', 'harbour-card']);
  assert.deepEqual(ordered.slice(2), ['design', 'chart', 'poster']);
});

test('with no pack tools, default browse order keeps pinned leads and recency unchanged', () => {
  const tools: FixtureTool[] = [
    { id: 'older', name: 'Older', status: 'community', category: 'everyone' },
    { id: 'chart', name: 'Chart', status: 'official', category: 'everyone' },
    { id: 'newer', name: 'Newer', status: 'community', category: 'everyone' },
    { id: 'design', name: 'Design', status: 'official', category: 'designer' },
  ];

  assert.deepEqual(sortWith(tools), ['design', 'chart', 'newer', 'older']);
});

test('explicit sorts and category filters are unaffected by pack-first default ordering', () => {
  const tools: FixtureTool[] = [
    { id: 'zebra-brand', name: 'Zebra Brand', status: 'brand', category: 'event', fmt: 'SVG' },
    { id: 'alpha-community', name: 'Alpha Community', status: 'community', category: 'everyone', fmt: 'PNG' },
    { id: 'middle-official', name: 'Middle Official', status: 'official', category: 'designer', fmt: 'PDF' },
  ];

  assert.deepEqual(sortWith(tools, { sortKey: 'az' }), ['alpha-community', 'middle-official', 'zebra-brand']);
  assert.deepEqual(sortWith(tools, { sortKey: 'za' }), ['zebra-brand', 'middle-official', 'alpha-community']);
  assert.deepEqual(sortWith(tools, { sortKey: 'category' }), ['alpha-community', 'middle-official', 'zebra-brand']);
  assert.deepEqual(sortWith(tools, { sortKey: 'format' }), ['middle-official', 'alpha-community', 'zebra-brand']);

  // Category filter still hides non-matching pack tools cleanly.
  const visible = tools.filter(tool => matchesGalleryFilter(tool, {
    onlyUtilities: false,
    query: '',
    queryTokens: [],
    fields: new Map(),
    category: 'everyone',
    favouriteCategory: 'favourites',
    favourites: new Set(),
  }));
  assert.deepEqual(visible.map(t => t.id), ['alpha-community']);
  assert.equal(isPackOwnedTool(tools[0]!), true);
  assert.equal(isPackOwnedTool(tools[1]!), false);
});

test('normalizeGallerySort migrates legacy za/name-desc to az+asc and omits category in Utilities view', () => {
  assert.deepEqual(gallerySortKeys(false), ['custom', 'recent', 'az', 'format', 'category']);
  assert.deepEqual(gallerySortKeys(true), ['custom', 'recent', 'az', 'format']);
  assert.deepEqual(normalizeGallerySort('za', null, false), { sortKey: 'az', sortDir: 'asc', migrated: true });
  assert.deepEqual(normalizeGallerySort('name-desc', 'desc', false), { sortKey: 'az', sortDir: 'asc', migrated: true });
  assert.deepEqual(normalizeGallerySort('category', 'desc', true), { sortKey: 'recent', sortDir: 'desc', migrated: true });
  assert.deepEqual(normalizeGallerySort('custom', 'desc', false), { sortKey: 'custom', sortDir: 'desc', migrated: false });
  assert.deepEqual(normalizeGallerySort(null, null, true, 'custom'), { sortKey: 'custom', sortDir: 'desc', migrated: false });
  const html = galleryPillsHtml({ activeCat: 'all', favCat: '__fav__', query: '', total: 20, favCount: 3, categories: [] });
  assert.match(html, /data-cat="all"[\s\S]*?>All<span class="ct">20<\/span>/);
  assert.doesNotMatch(html, /data-cat="utility"/);
});
