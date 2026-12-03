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
  /** Families this face draws when no font file for them is found anywhere (plan 376). */
  standsInFor?: string[];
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
  reason: 'inactive-system' | 'duplicate-id' | 'id' | 'family' | 'weight' | 'style' | 'formats' | 'url' | 'checksum' | 'licenceFile' | 'standsInFor';
}

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/;

/** A row's `standsInFor`: absent, or a list of family names. Null when the list cannot be read. */
function standInFamilies(value: unknown, own: string): string[] | null | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.length || value.length > 16 || !value.every(name => typeof name === 'string' && FAMILY.test(name))) return null;
  const seen = new Set([own.toLowerCase()]);
  return (value as string[]).filter(name => !seen.has(name.toLowerCase()) && !!seen.add(name.toLowerCase()));
}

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
    const standsInFor = typeof meta?.family === 'string' ? standInFamilies(meta.standsInFor, meta.family) : undefined;
    if (typeof entry.id !== 'string' || !/^[a-z0-9]+(\/[a-z0-9][a-z0-9-]*)+$/.test(entry.id)) reason = 'id';
    else if (owned && !owned.has(entry.id)) reason = 'inactive-system';
    else if (counts.get(entry.id)! > 1) reason = 'duplicate-id';
    else if (typeof meta?.family !== 'string' || !FAMILY.test(meta.family)) reason = 'family';
    else if (!/^(?:[1-9][0-9]{0,2}|1000)(?: (?:[1-9][0-9]{0,2}|1000))?$/.test(weight) || weights[0]! > weights[weights.length - 1]!) reason = 'weight';
    else if (!['normal', 'italic', 'oblique'].includes(String(meta.style))) reason = 'style';
    else if (!file || !['ttf', 'otf', 'woff2'].includes(String(file.format))) reason = 'formats';
    else if (typeof file.url !== 'string' || !file.url.trim()) reason = 'url';
    else if (typeof file.checksum !== 'string' || !file.checksum.startsWith('sha256-')) reason = 'checksum';
    else if (meta.licenceFile !== undefined && (typeof meta.licenceFile !== 'string' || !meta.licenceFile.trim())) reason = 'licenceFile';
    else if (standsInFor === null) reason = 'standsInFor';
    if (reason) { refused.push({ row, reason }); continue; }
    faces.push({
      id: entry.id as string, family: meta!.family as string, weight,
      style: meta!.style as AssetFontFace['style'], format: file!.format as AssetFontFace['format'],
      url: file!.url as string, checksum: file!.checksum as string,
      redistribution: fontRedistribution(entry),
      ...(typeof entry.license === 'string' ? { license: entry.license } : {}),
      ...(typeof meta!.licenceFile === 'string' ? { licenceFile: meta!.licenceFile } : {}),
      ...(standsInFor?.length ? { standsInFor } : {}),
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

/**
 * Whether a face comes from a shared asset root (profiles.json `assets`), which every
 * profile serves under `/catalog/packs/`, rather than from the design system's own catalog.
 * A connected instance's rows carry the same path after its address.
 */
export function fontFromSharedRoot(face: Pick<AssetFontFace, 'url'>): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:\/\/[^/]*)?\/catalog\/packs\//i.test(face.url);
}

/** The faces that draw a family the table has no file for. */
export interface FontStandIn {
  /** The family a document asks for, spelled as the first row that lists the family. */
  asked: string;
  /** The family that draws in its place. */
  family: string;
  /** The rows of `family` that list `asked`. */
  faces: AssetFontFace[];
  /** True when the rows come from a shared asset root rather than the design system's own catalog. */
  shared: boolean;
}

/**
 * Every stand-in a table declares (plan 376), one per family asked for, in name order.
 * A family the table has a file for is left out. When several rows stand in for one
 * family, the design system's own rows come before a shared root's, then families in
 * name order, so every host chooses the same face. A host that holds files the table
 * does not list (a person's uploads, the platform faces) checks those first.
 */
export function fontStandIns(faces: readonly AssetFontFace[]): FontStandIn[] {
  const own = new Set(faces.map(face => face.family.toLowerCase()));
  const shared = fontFromSharedRoot;
  const asked = new Map<string, string>();
  for (const face of faces) for (const name of face.standsInFor ?? []) {
    if (!own.has(name.toLowerCase()) && !asked.has(name.toLowerCase())) asked.set(name.toLowerCase(), name);
  }
  return [...asked].sort(([a], [b]) => compare(a, b)).map(([key, name]) => {
    const candidates = faces.filter(face => face.standsInFor?.some(item => item.toLowerCase() === key));
    const best = [...candidates].sort((a, b) => Number(shared(a)) - Number(shared(b)) || compare(a.family.toLowerCase(), b.family.toLowerCase()))[0]!;
    const chosen = candidates.filter(face => face.family.toLowerCase() === best.family.toLowerCase() && shared(face) === shared(best));
    return { asked: name, family: best.family, faces: chosen, shared: shared(best) };
  });
}

/** The stand-in for one family, or undefined when the table has the family's file or no row stands in. */
export function fontStandIn(faces: readonly AssetFontFace[], family: string): FontStandIn | undefined {
  const key = family.trim().toLowerCase();
  return key ? fontStandIns(faces).find(item => item.asked.toLowerCase() === key) : undefined;
}

/**
 * The export notice for a family drawn by its stand-in, the same in every shell. A face
 * from a shared root (`shared`) is one Lolly supplies, not one the design system gives.
 */
export function fontStandInNotice(asked: string, family: string, shared = false): string {
  return shared ? `${asked} is drawn with ${family}, a stand-in Lolly supplies.`
    : `${asked} is drawn with ${family}, the stand-in this design system gives.`;
}
