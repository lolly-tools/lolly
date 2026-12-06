// SPDX-License-Identifier: MPL-2.0
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { assetBaseId } from './asset-favourites.ts';

export const RECENTS_KEY = 'lolly:recentAssets';
export const MAX_RECENT_ASSETS = 24;

const NON_RECENT_TYPES = new Set(['profile', 'font', 'tokens', 'ds']);

export function readRecentAssets(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function recordRecentAsset(id: string): void {
  const base = assetBaseId(id);
  if (!base || base.startsWith('user/render/')) return;
  try {
    const next = [base, ...readRecentAssets().filter((x) => x !== base)].slice(0, MAX_RECENT_ASSETS);
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch { /* storage off */ }
}

export function recordUploadedAsset(ref: AssetRef, sourceHint?: string): AssetRef {
  if (sourceHint !== 'auto-render') recordRecentAsset(ref.id);
  return ref;
}

function recencyMs(ref: AssetRef): number {
  const modified = Number(ref.meta?.modifiedAt);
  if (Number.isFinite(modified) && modified > 0) return modified;
  const base = assetBaseId(ref.id);
  if (base.startsWith('user/upload/')) {
    const stamp = Number.parseInt(base.split('/')[2] ?? '', 10);
    if (Number.isFinite(stamp) && stamp > 0) return stamp;
  }
  const provenance = ref.meta?.provenance;
  if (provenance && typeof provenance === 'object' && 'importedAt' in provenance) {
    const parsed = Date.parse(String((provenance as { importedAt?: unknown }).importedAt ?? ''));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

function isExplicitSavedUserAsset(ref: AssetRef): boolean {
  if (NON_RECENT_TYPES.has(ref.type)) return false;
  const base = assetBaseId(ref.id);
  return base.startsWith('user/upload/') || base.startsWith('user/file-result/');
}

/**
 * Merge remembered recent IDs with explicit user uploads and saved file results,
 * newest first, capped for the picker's Recent row. Silent auto-renders and
 * non-visual system records never appear here.
 */
export function recentPickerItems(
  libraryCandidates: readonly AssetRef[],
  userAssets: readonly AssetRef[],
  limit = 8,
): AssetRef[] {
  const byBase = new Map<string, AssetRef>();
  for (const ref of [...libraryCandidates, ...userAssets]) {
    if (NON_RECENT_TYPES.has(ref.type)) continue;
    const base = assetBaseId(ref.id);
    if (base.startsWith('user/render/')) continue;
    if (!byBase.has(base)) byBase.set(base, ref);
  }
  const seen = new Set<string>();
  const out: AssetRef[] = [];
  for (const base of readRecentAssets()) {
    if (seen.has(base) || base.startsWith('user/render/')) continue;
    const ref = byBase.get(base);
    if (!ref) continue;
    seen.add(base);
    out.push(ref);
    if (out.length >= limit) return out;
  }
  const explicitUser = userAssets
    .filter(isExplicitSavedUserAsset)
    .slice()
    .sort((a, b) => recencyMs(b) - recencyMs(a));
  for (const ref of explicitUser) {
    const base = assetBaseId(ref.id);
    if (seen.has(base)) continue;
    seen.add(base);
    out.push(ref);
    if (out.length >= limit) break;
  }
  return out;
}

// Last-used tab per pick type (plans/134 P1) - a default, exactly like initialTab.
const TABMEM_KEY = 'lolly:pickerTab';
export function readTabMemory(kind: string): string | null {
  try { return (JSON.parse(localStorage.getItem(TABMEM_KEY) || '{}') as Record<string, string>)[kind] ?? null; }
  catch { return null; }
}
export function recordTabMemory(kind: string, tab: string): void {
  try {
    const m = JSON.parse(localStorage.getItem(TABMEM_KEY) || '{}') as Record<string, string>;
    m[kind] = tab;
    localStorage.setItem(TABMEM_KEY, JSON.stringify(m));
  } catch { /* storage off */ }
}
