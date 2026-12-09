// SPDX-License-Identifier: MPL-2.0
/** Asset rows use metadata already loaded for the grid, without extra reads. */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { assetModifiedAt, type CatSort } from '../assets-filter.ts';
import { fmtBytes, relativeTime } from '../../lib/format.ts';
import { escape as escapeHtml } from '../../utils.ts';
import { t } from '../../i18n.ts';

export const assetDetailsId = (ref: AssetRef): string => `cat-details-${encodeURIComponent(ref.id)}`;

export function assetRowDetails(ref: AssetRef): string {
  const at = assetModifiedAt(ref);
  const bytes = Number(ref.meta?.bytes ?? ref.meta?.size);
  const cells = [ref.format?.toUpperCase() || ref.type, Number.isFinite(bytes) && bytes > 0 ? fmtBytes(bytes) : '', at ? relativeTime(new Date(at).toISOString()) : ''];
  return `<span class="cat-tile-details" id="${escapeHtml(assetDetailsId(ref))}">${cells.map((value, i) => `<span class="cat-tile-detail cat-tile-detail--${['type', 'size', 'modified'][i]}">${escapeHtml(value)}</span>`).join('')}</span>`;
}

export function assetListHead(sort: CatSort = 'modified', rev = false): string {
  const cols: ReadonlyArray<{ key: CatSort; label: string; cls?: string }> = [
    { key: 'name', label: t('Name') },
    { key: 'type', label: t('Type') },
    { key: 'size', label: t('Size'), cls: 'cat-listhead-size' },
    { key: 'modified', label: t('Last modified'), cls: 'cat-listhead-modified' },
  ];
  // Natural order: Name/Type ascending first; Modified/Size newest or largest first.
  const ascByDefault = (k: CatSort) => k === 'name' || k === 'type';
  return `<div class="cat-listhead" role="row">${cols.map(col => {
    const active = sort === col.key;
    const isAsc = ascByDefault(col.key) ? !rev : rev;
    const ariaSort = active ? (isAsc ? 'ascending' : 'descending') : 'none';
    const arrow = active ? `<span class="cat-listhead-dir" aria-hidden="true">${isAsc ? '↑' : '↓'}</span>` : '';
    return `<span role="columnheader" aria-sort="${ariaSort}"${col.cls ? ` class="${col.cls}"` : ''}><button type="button" class="cat-listhead-btn${active ? ' is-active' : ''}" data-catsort="${col.key}">${escapeHtml(col.label)}${arrow}</button></span>`;
  }).join('')}</div>`;
}
