// SPDX-License-Identifier: MPL-2.0
/** Empty palette groups are document data, not a side effect of moving a colour. */
import { TOKEN_EXT } from '@lolly/engine';
import { paletteOrder, writePaletteOrder } from './palette-order.ts';
import { isRec, setSwatchGroup, walkSwatches } from '../brand-doc.ts';

export const groupName = (name: string): string => name.replace(/\s*·.*$/, '').trim().slice(0, 60);

export function paletteGroups(doc: unknown): string[] {
  if (!isRec(doc) || !isRec(doc.$extensions)) return [];
  const vendor = doc.$extensions[TOKEN_EXT];
  if (!isRec(vendor) || !Array.isArray(vendor.paletteGroups)) return [];
  return [...new Set(vendor.paletteGroups.filter((v): v is string => typeof v === 'string').map(groupName).filter(Boolean))];
}

function writeGroups(doc: unknown, names: string[]): boolean {
  if (!isRec(doc)) return false;
  if (!isRec(doc.$extensions)) doc.$extensions = {};
  const ext = doc.$extensions as Record<string, unknown>;
  if (!isRec(ext[TOKEN_EXT])) ext[TOKEN_EXT] = {};
  (ext[TOKEN_EXT] as Record<string, unknown>).paletteGroups = names;
  return true;
}

/** The order the palette's headings are drawn in. A heading the list does not
 *  name keeps its place after the named ones. */
export function paletteGroupOrder(doc: unknown): string[] {
  if (!isRec(doc) || !isRec(doc.$extensions)) return [];
  const vendor = doc.$extensions[TOKEN_EXT];
  if (!isRec(vendor) || !Array.isArray(vendor.paletteGroupOrder)) return [];
  return [...new Set(vendor.paletteGroupOrder.filter((v): v is string => typeof v === 'string').map(groupName).filter(Boolean))];
}

export function writePaletteGroupOrder(doc: unknown, names: string[]): boolean {
  if (!isRec(doc)) return false;
  if (!isRec(doc.$extensions)) doc.$extensions = {};
  const ext = doc.$extensions as Record<string, unknown>;
  if (!isRec(ext[TOKEN_EXT])) ext[TOKEN_EXT] = {};
  const vendor = ext[TOKEN_EXT] as Record<string, unknown>;
  const order = [...new Set(names.map(groupName).filter(Boolean))];
  if (order.length) vendor.paletteGroupOrder = order;
  else delete vendor.paletteGroupOrder;
  return true;
}

/** Headings in the stored order, the unnamed ones after them as they came. */
export function orderGroups<T>(entries: T[], nameOf: (entry: T) => string, order: string[]): T[] {
  const positions = new Map(order.map((name, i) => [name, i]));
  return entries.map((entry, i) => ({ entry, i })).sort((a, b) =>
    (positions.get(nameOf(a.entry)) ?? Infinity) - (positions.get(nameOf(b.entry)) ?? Infinity) || a.i - b.i).map(x => x.entry);
}

export function addPaletteGroup(doc: unknown, raw: string): string | null {
  const name = groupName(raw);
  if (!name) return null;
  const groups = paletteGroups(doc);
  const existing = groups.find(g => g.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (existing) return existing;
  return writeGroups(doc, [...groups, name]) ? name : null;
}

/**
 * Rename/ungroup leaves in both themes, retaining their token keys and aliases.
 * The walk sees the canonical lead, and that covers every lead: a colourway's
 * own colours are never tiles (brand-doc.ts skips their sets), and a role tile's
 * heading is stored on the slot every lead shares (`setSwatchGroup` writes it
 * there), so each lead files a role under the same heading.
 */
export function changePaletteGroup(doc: unknown, from: string, to: string | null): boolean {
  const name = to == null ? null : groupName(to);
  if (name === '' || !paletteGroups(doc).includes(from)) return false;
  const target = name ? addPaletteGroup(doc, name) : 'Custom';
  for (const theme of ['light', 'dark']) {
    for (const swatch of walkSwatches(doc, theme)) {
      if (groupName(swatch.group) === from) setSwatchGroup(doc, swatch.path, target);
    }
  }
  const placed = paletteGroupOrder(doc);
  if (placed.includes(from)) writePaletteGroupOrder(doc, placed.flatMap(g => g !== from ? [g] : name && target ? [target] : []));
  return writeGroups(doc, paletteGroups(doc).filter(g => g !== from || g === target));
}

/** Carry display organisation through a shade rebuild, including empty groups.
 *  Both themes, each walked for the canonical lead (see `changePaletteGroup`). */
export function carryPaletteGroups(from: unknown, to: unknown): void {
  const order = paletteOrder(from);
  if (order.length) writePaletteOrder(to, order);
  const names = paletteGroups(from);
  for (const name of names) addPaletteGroup(to, name);
  const placed = paletteGroupOrder(from);
  if (placed.length) writePaletteGroupOrder(to, placed);
  for (const theme of ['light', 'dark']) {
    const targets = new Map(walkSwatches(to, theme).map(s => [s.key, s]));
    for (const swatch of walkSwatches(from, theme)) {
      const name = groupName(swatch.group), target = targets.get(swatch.key);
      if (target && names.includes(name)) setSwatchGroup(to, target.path, name);
    }
  }
}
