// SPDX-License-Identifier: MPL-2.0
/**
 * The sizes a design system lists for its own work (`sizeSets` in the token document),
 * as the export panel offers them: one group a set, one option a size, each with its
 * numbers written out.
 *
 * The engine reads and checks the record (engine/src/size-sets.ts). A record that is
 * absent, empty or unreadable gives no groups, so the panel shows nothing new.
 */
import { sizeSetsReadingOf } from '../../../../engine/src/size-sets.ts';

export interface BrandSizeOption {
  /** `<set id>/<size id>`, unique in the menu. */
  value: string;
  label: string;
  width: number;
  height: number;
  unit: string;
  dpi?: number;
}
export interface BrandSizeGroup { label: string; options: BrandSizeOption[] }

/** A built-in size has an id and no label: `social-square` reads "Social square". */
export function sizeName(id: string): string {
  const words = id.replace(/[-_]+/g, ' ').trim();
  // A paper size keeps its capital: "a4 portrait" is "A4 portrait".
  return words.replace(/^([a-z])/, (letter) => letter.toUpperCase());
}

/** "148 × 210 mm": the numbers as the size fields will show them. */
export function sizeText(size: { width: number; height: number; unit: string }): string {
  return `${size.width} × ${size.height} ${size.unit}`;
}

export function brandSizeGroups(doc: unknown): BrandSizeGroup[] {
  const reading = sizeSetsReadingOf(doc);
  if (reading.state !== 'readable') return [];
  return reading.sets.map((set) => ({
    label: set.label,
    options: set.sizes.map((size) => ({
      value: `${set.id}/${size.id}`,
      label: `${size.label ?? sizeName(size.id)} · ${sizeText(size)}`,
      width: size.width, height: size.height, unit: size.unit,
      ...(size.dpi ? { dpi: size.dpi } : {}),
    })),
  })).filter((group) => group.options.length > 0);
}
