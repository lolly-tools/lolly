// SPDX-License-Identifier: MPL-2.0
import { redistribution, type Redistribution } from './asset-rights.ts';

/** Catalog font declarations, independent of storage and font loading. */
export interface AssetFontFace {
  id: string;
  family: string;
  weight: string;
  style: 'normal' | 'italic' | 'oblique';
  format: 'ttf' | 'otf' | 'woff2';
  url: string;
  checksum: string;
  license?: string;
  licenceFile?: string;
  /** Delivery reads the recorded rights; drawing on the owner's device stays available. */
  redistribution?: Redistribution;
}

/** An unreadable licence field is not an entirely unrecorded work. */
export function fontRedistribution(row: Record<string, unknown>): Redistribution {
  const result = redistribution(row);
  if (result.unrecorded && ((row.license !== undefined && typeof row.license !== 'string')
    || (row.attribution !== undefined && typeof row.attribution !== 'string'))) {
    const { unrecorded: _unrecorded, ...held } = result;
    return { ...held, reason: 'licence record could not be read' };
  }
  return result;
}

export interface RefusedFontAsset {
  row: unknown;
  reason: 'inactive-system' | 'duplicate-id' | 'id' | 'family' | 'weight' | 'style' | 'formats' | 'url' | 'checksum' | 'licenceFile';
}

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

/** `owned`, when supplied, contains the active system's and shared asset ids. */
export function fontFacesFromAssets(rows: readonly unknown[], owned?: ReadonlySet<string>): {
  faces: AssetFontFace[]; refused: RefusedFontAsset[];
} {
  const faces: AssetFontFace[] = [];
  const refused: RefusedFontAsset[] = [];
  const counts = new Map<string, number>();
  for (const row of rows) {
    const entry = object(row);
    if (entry?.type === 'font' && typeof entry.id === 'string') counts.set(entry.id, (counts.get(entry.id) ?? 0) + 1);
  }
  for (const row of rows) {
    const entry = object(row);
    if (entry?.type !== 'font') continue;
    const meta = object(entry.meta);
    const formats = entry.formats;
    const file = Array.isArray(formats) && formats.length === 1 ? object(formats[0]) : null;
    const weight = typeof meta?.weight === 'number' || typeof meta?.weight === 'string' ? String(meta.weight) : '';
    const weights = weight.split(' ').map(Number);
    let reason: RefusedFontAsset['reason'] | undefined;
    if (typeof entry.id !== 'string' || !/^[a-z0-9]+(\/[a-z0-9][a-z0-9-]*)+$/.test(entry.id)) reason = 'id';
    else if (owned && !owned.has(entry.id)) reason = 'inactive-system';
    else if (counts.get(entry.id)! > 1) reason = 'duplicate-id';
    else if (typeof meta?.family !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/.test(meta.family)) reason = 'family';
    else if (!/^(?:[1-9][0-9]{0,2}|1000)(?: (?:[1-9][0-9]{0,2}|1000))?$/.test(weight) || weights[0]! > weights[weights.length - 1]!) reason = 'weight';
    else if (!['normal', 'italic', 'oblique'].includes(String(meta.style))) reason = 'style';
    else if (!file || !['ttf', 'otf', 'woff2'].includes(String(file.format))) reason = 'formats';
    else if (typeof file.url !== 'string' || !file.url.trim()) reason = 'url';
    else if (typeof file.checksum !== 'string' || !file.checksum.startsWith('sha256-')) reason = 'checksum';
    else if (meta.licenceFile !== undefined && (typeof meta.licenceFile !== 'string' || !meta.licenceFile.trim())) reason = 'licenceFile';
    if (reason) { refused.push({ row, reason }); continue; }
    faces.push({
      id: entry.id as string, family: meta!.family as string, weight,
      style: meta!.style as AssetFontFace['style'], format: file!.format as AssetFontFace['format'],
      url: file!.url as string, checksum: file!.checksum as string,
      redistribution: fontRedistribution(entry),
      ...(typeof entry.license === 'string' ? { license: entry.license } : {}),
      ...(typeof meta!.licenceFile === 'string' ? { licenceFile: meta!.licenceFile } : {}),
    });
  }
  faces.sort((a, b) => compare(a.family.toLowerCase(), b.family.toLowerCase()) || compare(a.style, b.style)
    || Number(a.weight.split(' ')[0]) - Number(b.weight.split(' ')[0]) || compare(a.weight, b.weight) || compare(a.id, b.id));
  return { faces, refused };
}

/** Pick a whole family's source; weights and subsets stay within that source. */
export function selectFontFaces<T>(sources: {
  release?: readonly T[]; system?: readonly T[]; pack?: readonly T[]; platform?: readonly T[];
}, locked = false): readonly T[] {
  return [sources.release, ...(locked ? [] : [sources.system]), sources.pack, sources.platform]
    .find(faces => faces?.length) ?? [];
}
