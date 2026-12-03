// SPDX-License-Identifier: MPL-2.0
/**
 * A colour's second values (plan 381). A brand's standards often give one colour
 * more than one value: the guide's, the website stylesheet's, the logo artwork's.
 * The token's `$value` is the one Lolly paints. The others ride in the vendor
 * extension beside where each came from:
 *
 *   "$extensions": { "com.suse.lolly": {
 *     "source": "Brand guide, page 2",
 *     "alternates": [ { "value": "#133e6c", "source": "Website stylesheet" },
 *                     { "cmyk": [96, 70, 8, 30], "source": "Logo artwork" } ] } }
 *
 * Nothing paints an alternate. The brand check reads a layer painted in one as that
 * colour and says which source the value came from.
 *
 * Read field by field: a bad field is dropped and reported with its JSON pointer,
 * and the rest stands. Pure, and safe on any input.
 */
import type { SpotColor } from './bridge/host-v1.ts';
import { colorToHexString, parseColor } from './css-color.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { colorToHex, printableText, readSpotColor } from './tokens.ts';

type Rec = Record<string, unknown>;
const record = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const pointerKey = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');

/** The most alternates one colour keeps. */
export const MAX_COLOUR_ALTERNATES = 16;
/** The longest `source` kept, in characters. */
export const MAX_COLOUR_SOURCE = 200;

/** One other value a brand's standards give a colour. At least one of `value`, `cmyk` and `spot` is present. */
export interface ColourAlternate {
  /** A screen value, as a lowercase hex string. */
  value?: string;
  /** A CMYK build, four numbers from 0 to 100. */
  cmyk?: number[];
  spot?: SpotColor;
  /** Where this value comes from, as inert text. */
  source?: string;
}

export interface ColourValuesIssue {
  /** JSON pointer to the dropped field. */
  pointer: string;
  message: string;
}

export interface ColourSecondValues {
  /** Where the token's own value comes from, or null when the file does not say. */
  source: string | null;
  alternates: ColourAlternate[];
  issues: ColourValuesIssue[];
}

/** A colour string as a lowercase hex, or null when it is not one Lolly reads. */
function hexOf(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200) return null;
  const direct = colorToHex(value);
  if (typeof direct === 'string' && direct.startsWith('#')) return direct.toLowerCase();
  const parsed = parseColor(value);
  return parsed ? colorToHexString(parsed).toLowerCase() : null;
}

function sourceOf(value: unknown, pointer: string, issues: ColourValuesIssue[]): string | undefined {
  if (value === undefined) return undefined;
  const text = printableText(value);
  if (!text) { issues.push({ pointer, message: 'A source is a line of text. This one is left out.' }); return undefined; }
  if (text.length > MAX_COLOUR_SOURCE) { issues.push({ pointer, message: `A source can have at most ${MAX_COLOUR_SOURCE} characters. This one is left out.` }); return undefined; }
  return text;
}

/**
 * The second values a token's `$extensions` hold. `at` is the token's own JSON pointer,
 * so an issue points into the file. A token with neither field reads as no source and no
 * alternates, with no issues.
 */
export function readColourAlternates(extensions: unknown, at = ''): ColourSecondValues {
  const issues: ColourValuesIssue[] = [];
  const ext = record(extensions) ? extensions[TOKEN_EXT] : undefined;
  if (!record(ext)) return { source: null, alternates: [], issues };
  const base = `${at}/$extensions/${pointerKey(TOKEN_EXT)}`;
  const source = sourceOf(ext.source, `${base}/source`, issues) ?? null;
  const alternates: ColourAlternate[] = [];
  if (ext.alternates !== undefined && !Array.isArray(ext.alternates)) {
    issues.push({ pointer: `${base}/alternates`, message: 'Alternates are a list. This field is left out.' });
  } else if (Array.isArray(ext.alternates)) {
    ext.alternates.forEach((entry: unknown, i: number) => {
      const pointer = `${base}/alternates/${i}`;
      if (i >= MAX_COLOUR_ALTERNATES) {
        if (i === MAX_COLOUR_ALTERNATES) issues.push({ pointer, message: `A colour keeps its first ${MAX_COLOUR_ALTERNATES} alternates. The rest are left out.` });
        return;
      }
      if (!record(entry)) { issues.push({ pointer, message: 'An alternate is an object. This one is left out.' }); return; }
      const alternate: ColourAlternate = {};
      if (entry.value !== undefined) {
        const hex = hexOf(entry.value);
        if (hex) alternate.value = hex;
        else issues.push({ pointer: `${pointer}/value`, message: 'This value is not a colour Lolly reads. It is left out.' });
      }
      if (entry.cmyk !== undefined) {
        const cmyk = entry.cmyk;
        if (Array.isArray(cmyk) && cmyk.length === 4 && cmyk.every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100)) alternate.cmyk = [...cmyk];
        else issues.push({ pointer: `${pointer}/cmyk`, message: 'A CMYK build is four numbers from 0 to 100. This one is left out.' });
      }
      if (entry.spot !== undefined) {
        const spot = readSpotColor(entry.spot);
        if (spot) alternate.spot = structuredClone(spot);
        else issues.push({ pointer: `${pointer}/spot`, message: 'A spot ink needs a name. This one is left out.' });
      }
      const from = sourceOf(entry.source, `${pointer}/source`, issues);
      if (from) alternate.source = from;
      if (!alternate.value && !alternate.cmyk && !alternate.spot) {
        issues.push({ pointer, message: 'An alternate needs a value, a CMYK build or a spot ink. This one is left out.' });
        return;
      }
      alternates.push(alternate);
    });
  }
  return { source, alternates, issues };
}
