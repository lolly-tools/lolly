// SPDX-License-Identifier: MPL-2.0
/**
 * The palette as folders and files: every move a person can make with a swatch
 * or a heading, as a write to the token document. A move changes where a tile
 * is drawn and in what order. It never changes a token's key or value, so role
 * links, aliases and exports read the same before and after.
 */
import { addPaletteGroup, groupName, paletteGroups, writePaletteGroupOrder } from './palette-groups.ts';
import { paletteOrder, writePaletteOrder } from './palette-order.ts';
import { setSwatchGroup } from '../brand-doc.ts';

/** What a move needs to know about a tile: its stable token key and where its leaf is. */
export interface MovableSwatch { key: string; path: string[] }

/** `display` with the `moved` keys taken out and set down together before `before`
 *  (at the end when `before` is null or is not in the list). The moved keys keep
 *  the order they had on screen. */
export function placeKeys(display: readonly string[], moved: readonly string[], before: string | null): string[] {
  const carried = new Set(moved);
  const block = [...display.filter(key => carried.has(key)), ...moved.filter(key => !display.includes(key))];
  const rest = display.filter(key => !carried.has(key));
  const at = before == null ? -1 : rest.indexOf(before);
  return at < 0 ? [...rest, ...block] : [...rest.slice(0, at), ...block, ...rest.slice(at)];
}

/** Keys the screen does not show (the other look's roles, hidden colours) keep
 *  their stored places after the ones it does. */
function writeDisplayOrder(doc: unknown, display: readonly string[]): void {
  const shown = new Set(display);
  writePaletteOrder(doc, [...display, ...paletteOrder(doc).filter(key => !shown.has(key))]);
}

export interface SwatchMove {
  /** Token keys being carried. */
  moved: readonly string[];
  /** The heading to file them under. `undefined` keeps each one's heading (a
   *  reorder), `null` sends each back to the heading its token implies. */
  group?: string | null;
  /** The tile they are set down in front of, or null for the end. */
  before: string | null;
  /** Every tile's key in reading order before the move. */
  display: readonly string[];
  /** The headings in reading order before the move. A move to another heading
   *  stores this order, so no heading changes place when its first colour leaves. */
  headings?: readonly string[];
}

/** Reorder swatches, move them to a heading, or take them out of a group. */
export function moveSwatches(doc: unknown, swatches: readonly MovableSwatch[], move: SwatchMove): boolean {
  const byKey = new Map(swatches.map(s => [s.key, s]));
  const moved = move.moved.filter(key => byKey.has(key));
  if (!moved.length) return false;
  if (move.group !== undefined) {
    const name = move.group == null ? null : groupName(move.group);
    if (name === '') return false;
    for (const key of moved) setSwatchGroup(doc, byKey.get(key)!.path, name);
    if (move.headings?.length) writePaletteGroupOrder(doc, [...move.headings]);
  }
  writeDisplayOrder(doc, placeKeys(move.display, moved, move.before));
  return true;
}

/** A heading no group or tile heading already uses: "Group", then "Group 2". */
export function freshGroupName(taken: readonly string[], base: string): string {
  const used = new Set(taken.map(name => groupName(name).toLocaleLowerCase()));
  const stem = groupName(base) || 'Group';
  let name = stem;
  for (let i = 2; used.has(name.toLocaleLowerCase()); i++) name = `${stem} ${i}`;
  return name;
}

/**
 * One swatch set down on another makes a group of the two, where the one that
 * was waiting sits. Returns the new group's name, or null when nothing changed.
 */
export function groupOntoSwatch(
  doc: unknown, swatches: readonly MovableSwatch[],
  drop: { moved: readonly string[]; onto: string; display: readonly string[]; name: string; headings?: readonly string[] },
): string | null {
  const byKey = new Map(swatches.map(s => [s.key, s]));
  const moved = drop.moved.filter(key => byKey.has(key) && key !== drop.onto);
  if (!moved.length || !byKey.has(drop.onto)) return null;
  const name = addPaletteGroup(doc, freshGroupName([...paletteGroups(doc), ...(drop.headings ?? [])], drop.name));
  if (!name) return null;
  for (const key of [drop.onto, ...moved]) setSwatchGroup(doc, byKey.get(key)!.path, name);
  const rest = drop.display.filter(key => !moved.includes(key));
  const at = rest.indexOf(drop.onto);
  writeDisplayOrder(doc, [...rest.slice(0, at + 1), ...moved, ...rest.slice(at + 1)]);
  if (drop.headings?.length) writePaletteGroupOrder(doc, [name, ...drop.headings.filter(h => h !== name)]);
  return name;
}

/** Put the palette's headings in `names` order. */
export function reorderGroups(doc: unknown, names: readonly string[]): boolean {
  return writePaletteGroupOrder(doc, [...names]);
}

/** Move one heading a step earlier or later among `names`, the headings on screen. */
export function nudgeGroup(doc: unknown, names: readonly string[], name: string, step: -1 | 1): boolean {
  const from = names.indexOf(name), to = from + step;
  if (from < 0 || to < 0 || to >= names.length) return false;
  const next = [...names];
  next.splice(to, 0, next.splice(from, 1)[0]!);
  return reorderGroups(doc, next);
}
