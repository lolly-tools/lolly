// SPDX-License-Identifier: MPL-2.0
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fontFacesFromAssets, fontStandIn, selectFontFaces, type AssetFontFace } from '../../../engine/src/font-assets.ts';
import { contentRoots, contentUrlFileExact, readAssetIndex, type ContentRoots } from './content-roots.ts';
import { activeNodeDesignSystem, nodeDesignSystemFonts, readActiveDesignSystemTokens } from './design-systems.ts';
import { resolveStateDir } from './state-dir.ts';
import { repoRoot } from './repo-root.ts';

export interface NodeFontTable {
  pack: readonly AssetFontFace[];
  system: readonly AssetFontFace[];
  roots: string[];
}

/** Companions are offered by the catalog but are not the terminal's active pack. */
export function readPackFontFaces(roots: ContentRoots): AssetFontFace[] {
  if (!existsSync(join(roots.catalogRoot, 'assets/index.json'))) return [];
  const index = readAssetIndex(roots);
  const companions = Array.isArray(index.companionDesignSystems)
    ? index.companionDesignSystems as Array<{ assets?: string[] }> : [];
  const owned = new Set(index.assets.filter(row => !companions.some(c => c.assets?.some(prefix =>
    prefix.endsWith('/') || prefix.endsWith('-') ? row.id.startsWith(prefix) : row.id === prefix))).map(row => row.id));
  return fontFacesFromAssets(index.assets, owned).faces;
}

/** Snapshot the active system and pack once per host; declared pack faces need no byte reads. */
export async function readNodeFontTable(root = repoRoot()): Promise<NodeFontTable> {
  let roots: ContentRoots | undefined;
  try { roots = contentRoots({ root }); } catch { /* A content-free shell still has platform faces. */ }
  const system = await activeNodeDesignSystem();
  return {
    pack: roots ? readPackFontFaces(roots) : [],
    system: system ? await nodeDesignSystemFonts(system) : [],
    roots: [...(roots ? [roots.catalogRoot, ...(roots.companions ?? []).map(r => r.catalogDir), ...roots.assetRoots.map(r => r.dir)] : []),
      join(root, 'shells/web/public/fonts'), ...(system ? [join(resolveStateDir().dir, 'design-systems', system.id)] : [])],
  };
}

/** Null means the family is owned here but has no requested slant; undefined permits the legacy lookup. */
export function tableFont(table: NodeFontTable, family: string, opts: { weight?: number; italic?: boolean } = {}):
  { url: string; variations?: string[] } | null | undefined {
  const same = (face: AssetFontFace): boolean => face.family.toLowerCase() === family.trim().toLowerCase();
  const faces = selectFontFaces({ system: table.system.filter(same), pack: table.pack.filter(same) });
  if (!faces.length) return undefined;
  return nearestFace(faces, opts);
}

/**
 * The stand-in a font row gives for a family that has no file (plan 376), with the
 * stand-in's family as `standIn`. Ask only after every other lookup found no file: a
 * family the table, the content root's folders or the platform faces hold draws its own.
 * Null when the stand-in has no face in the requested slant. `fontStandInOf`
 * (text-report-emission.ts) reads `standIn` back from a `host.text.fontUrl` answer.
 */
export function tableStandIn(table: NodeFontTable, family: string, opts: { weight?: number; italic?: boolean } = {}):
  { url: string; variations?: string[]; standIn: string } | null | undefined {
  // The active system's own rows give a stand-in before the pack's, as they give a family's file.
  const standIn = fontStandIn(table.system, family) ?? fontStandIn(table.pack, family);
  if (!standIn) return undefined;
  const face = nearestFace(standIn.faces, opts);
  return face && { ...face, standIn: standIn.family };
}

/**
 * Whether the stand-in this terminal draws for `asked` comes from a shared root, which Lolly
 * supplies, rather than from the design system (plan 376). For the export notice.
 */
export async function nodeStandInFromLolly(root = repoRoot()): Promise<(asked: string) => boolean> {
  const table = await readNodeFontTable(root);
  return asked => (fontStandIn(table.system, asked) ?? fontStandIn(table.pack, asked))?.shared === true;
}

function nearestFace(faces: readonly AssetFontFace[], opts: { weight?: number; italic?: boolean }): { url: string; variations?: string[] } | null {
  const slanted = !!opts.italic;
  const pool = faces.filter(face => (face.style !== 'normal') === slanted);
  if (!pool.length) return null;
  const weight = Math.max(1, Math.min(1000, Number(opts.weight) || 400));
  const distance = (face: AssetFontFace): number => {
    const [lo = 400, hi = lo] = face.weight.split(' ').map(Number);
    return Math.max(lo - weight, weight - hi, 0);
  };
  const variable = pool.filter(face => face.weight.includes(' '));
  const face = [...(variable.length ? variable : pool)].sort((a, b) => distance(a) - distance(b))[0]!;
  const [lo = 400, hi = lo] = face.weight.split(' ').map(Number);
  return { url: face.url, ...(face.weight.includes(' ') ? { variations: [`wght=${Math.max(lo, Math.min(hi, weight))}`] } : {}) };
}

/** A legacy static-face probe first consults the row's family, weight and slant. */
export function packStaticFace(file: string, roots: ContentRoots, system: readonly AssetFontFace[] = []): boolean | undefined {
  const match = /^(.+)-(Thin|ExtraLight|Light|Medium|SemiBold|ExtraBold|Black)(Italic)?\.ttf$/.exec(file);
  if (!match) return undefined;
  const weights: Record<string, string> = { Thin: '100', ExtraLight: '200', Light: '300', Medium: '500', SemiBold: '600', ExtraBold: '800', Black: '900' };
  const family = match[1]!.toLowerCase();
  const same = (face: AssetFontFace): boolean => face.family.replace(/ /g, '').toLowerCase() === family;
  const faces = selectFontFaces({ system: system.filter(same), pack: readPackFontFaces(roots).filter(same) });
  if (!faces.length) return undefined;
  return faces.some(face => face.weight === weights[match[2]!] && (face.style !== 'normal') === !!match[3]
    && (face.url.startsWith('file:') ? existsSync(fileURLToPath(face.url)) : contentUrlFileExact(face.url, roots) !== null));
}

/**
 * Every family the run's design system declares in a font token (plan 381): the terminal's
 * active system, else the content profile's tokens. A font field accepts these whether or
 * not a file is registered yet; a face draws once its file is.
 */
export async function declaredRunFontFamilies(root = repoRoot()): Promise<string[]> {
  let doc: unknown = null;
  try { doc = await readActiveDesignSystemTokens(); } catch { doc = null; }
  if (!doc) {
    try { doc = (await import('./design-brief.ts')).readProfileTokenDocument({ root })?.doc ?? null; } catch { doc = null; }
  }
  if (!doc) return [];
  return (await import('../../../engine/src/canvas-fonts.ts')).declaredFontFamilies(doc);
}
