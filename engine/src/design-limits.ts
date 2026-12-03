// SPDX-License-Identifier: MPL-2.0
/**
 * What `lolly check` stages a template at beyond its samples and the sizes asked
 * (plan 377): each field at its longest allowed value (`--limits`), and a sweep of six
 * aspects (`--sweep`).
 *
 * The longest value of a text field is its sample's words repeated to exactly the
 * field's `max` characters, so the words wrap as real words do; a number field takes its
 * `max`. A field with no `max` has no longest value and is listed as unbounded. A picture,
 * a colour or a choice has no length and keeps its sample.
 *
 * The sweep takes six aspects spaced evenly, by ratio, from 9:16 to 3:1, each at the
 * smallest and the largest area among the sizes asked (the template's reference size
 * when none is asked). An aspect the template does not serve is left out and listed. A
 * sweep size whose short side is under the template's `shortSide` is enlarged, at the
 * same aspect, to the smallest size served.
 *
 * Pure: no DOM, no clock, no network.
 */
import type { DesignInputV1 } from '@lolly-tools/core/design-tool-v1';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import { readDesignResponsive } from './design-stage.ts';
import { toCssPx } from './units.ts';

/** Width over height: 9:16, then evenly by ratio, to 3:1. */
export const DESIGN_SWEEP_ASPECTS: readonly number[] = Object.freeze(
  Array.from({ length: 6 }, (_, i) => Math.round((9 / 16) * (16 / 3) ** (i / 5) * 10000) / 10000),
);

export interface DesignLongestValues {
  /** Field id to its longest allowed value. */
  values: Record<string, unknown>;
  /** Text and number fields with no `max`, so no longest value. */
  unbounded: string[];
}

function longestText(sample: unknown, label: string, max: number): string {
  const source = typeof sample === 'string' && sample.trim() ? sample : label;
  const words = source.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'W'.repeat(max);
  let text = '';
  for (let i = 0; text.length <= max; i++) text += (text ? ' ' : '') + words[i % words.length];
  const cut = text.slice(0, max);
  // A value that ends in a space is one character shorter to the eye.
  return cut.endsWith(' ') ? `${cut.slice(0, -1)}${words[0]![0]}` : cut;
}

/** Each field of a document at its longest allowed value, from its lowered inputs. */
export function designFieldLongestValues(inputs: readonly DesignInputV1[]): DesignLongestValues {
  const values: Record<string, unknown> = {};
  const unbounded: string[] = [];
  for (const { input } of inputs) {
    if (input.type === 'text') {
      if (typeof input.maxLength === 'number' && input.maxLength > 0) values[input.id] = longestText(input.default, input.label ?? input.id, input.maxLength);
      else unbounded.push(input.id);
    } else if (input.type === 'number') {
      if (typeof input.max === 'number' && Number.isFinite(input.max)) values[input.id] = input.max;
      else unbounded.push(input.id);
    }
  }
  return { values, unbounded };
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * The sweep sizes for a `$responsive` document, in px, each with the id
 * `<width>x<height>`, and the aspects left out because the template does not serve them.
 */
export function designSweepSizes(doc: unknown, asked: readonly ResolvedSizeEntryV1[] = []): { sizes: ResolvedSizeEntryV1[]; unserved: number[] } {
  const config = readDesignResponsive(doc);
  if (!config) throw new Error('/$responsive: a sweep needs a $responsive document.');
  const areas = asked.length
    ? asked.map(size => toCssPx({ value: size.width, unit: size.unit }) * toCssPx({ value: size.height, unit: size.unit }))
    : [config.reference[0] * config.reference[1]];
  const ends = [...new Set([Math.min(...areas), Math.max(...areas)])];
  const [low, high] = config.serves.aspect;
  const sizes: ResolvedSizeEntryV1[] = [];
  const unserved: number[] = [];
  for (const aspect of DESIGN_SWEEP_ASPECTS) {
    if (aspect < low || aspect > high) { unserved.push(aspect); continue; }
    for (const area of ends) {
      let width = Math.sqrt(area * aspect), height = Math.sqrt(area / aspect);
      const short = Math.min(width, height);
      if (short < config.serves.shortSide) {
        width *= config.serves.shortSide / short;
        height *= config.serves.shortSide / short;
      }
      // Rounded up to the hundredth, so the short side stays served; then held inside the aspects served.
      height = Math.ceil(height * 100) / 100;
      width = Math.ceil(width * 100) / 100;
      while (width / height > high) width = round2(width - 0.01);
      while (width / height < low) width = round2(width + 0.01);
      const id = `${width}x${height}`;
      if (!sizes.some(size => size.id === id)) sizes.push({ id, width, height, unit: 'px' });
    }
  }
  return { sizes, unserved };
}
