// SPDX-License-Identifier: MPL-2.0
/**
 * A colourway's face on the canvas (plan 381). The web chrome paints the four font slots
 * (`--font-brand`, `--font-mono`, `--font-display`, `--font-italic`) on the page from the
 * canonical colourway, and a tool's canvas inherits them. A design system whose colourways
 * set a font slot of their own needs the canvas to carry that slot in the piece's
 * selection, so both shells' canvas painters call `canvasFontVars`.
 *
 * Only a slot a colourway's own set declares is painted. A design system with no such slot
 * gets no font variable on its canvas, so its pieces keep the bytes they had.
 *
 * Pure: no DOM, no clock, no network.
 */
import { colourwayAxis, enabledSets, groupOf, nodeAt, themeEntries } from './colourway.ts';
import { inspectTokenDocument } from './token-inspect.ts';
import { isAlias, typographyFamilies } from './tokens.ts';

type Rec = Record<string, unknown>;
const record = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);

/** The four font slots, each with its CSS variable and the platform tail a stack ends in (the web chrome's own). */
export const CANVAS_FONT_SLOTS: ReadonlyArray<readonly [slot: string, cssVar: string, tail: string]> = Object.freeze([
  ['brand', '--font-brand', "'SUSE', ui-sans-serif, system-ui, sans-serif"],
  ['mono', '--font-mono', "'SUSE Mono', 'Roboto Mono', ui-monospace, monospace"],
  ['display', '--font-display', 'var(--font-brand)'],
  ['italic', '--font-italic', 'var(--font-brand)'],
] as const);

/** A family name a stack may carry: letters, digits, spaces, `_` and `-`. */
const FONT_FAMILY_RE = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/;

/**
 * A resolved `font.*` value as a CSS font-family stack ending in `tail`, or null when
 * nothing usable resolved. Takes a string or an array; strips quotes; leaves out any
 * family that is not a plain name; leaves out a tail family the value already gives.
 */
export function canvasFontStack(value: unknown, tail: string): string | null {
  const fams = (Array.isArray(value) ? value : [value])
    .filter((f): f is string => typeof f === 'string' && !isAlias(f))
    .map(f => f.trim().replace(/^['"]+|['"]+$/g, '').trim())
    .filter(f => FONT_FAMILY_RE.test(f));
  if (!fams.length) return null;
  const named = new Set(fams.map(f => f.toLowerCase()));
  const restTail = tail.split(',')
    .filter(part => !named.has(part.trim().replace(/^['"]+|['"]+$/g, '').trim().toLowerCase()))
    .map(part => part.trim()).join(', ');
  return `${fams.map(f => `'${f}'`).join(', ')}${restTail ? `, ${restTail}` : ''}`;
}

/** The font slots (`brand`, `display`, ...) a colourway's own token set declares. Empty without colourways. */
export function colourwayFontSlots(doc: unknown): string[] {
  if (!record(doc)) return [];
  const axis = colourwayAxis(doc);
  if (!axis) return [];
  const sets = new Set(themeEntries(doc).filter(entry => groupOf(entry) === axis.group).flatMap(entry => enabledSets(entry)));
  return CANVAS_FONT_SLOTS.map(([slot]) => slot).filter(slot => [...sets].some(set => !!nodeAt(doc[set], `font.${slot}`)));
}

/**
 * The font variables a canvas carries in the piece's selection: one per slot a colourway
 * sets, resolved through `resolve` (a host's `tokens.resolve`, which carries the selection).
 * A slot that does not resolve to a family is left out.
 */
export async function canvasFontVars(doc: unknown, resolve: (ref: string) => unknown): Promise<Array<[string, string]>> {
  const slots = colourwayFontSlots(doc);
  const out: Array<[string, string]> = [];
  for (const [slot, cssVar, tail] of CANVAS_FONT_SLOTS) {
    if (!slots.includes(slot)) continue;
    let value: unknown;
    try { value = await resolve(`{font.${slot}}`); } catch { value = undefined; }
    const stack = canvasFontStack(value, tail);
    if (stack) out.push([cssVar, stack]);
  }
  return out;
}

/**
 * Every family a font token of the document declares, in any set or colourway, first
 * mention first. The document API accepts these for a font field (plan 381), whether or
 * not a file is registered yet; a face draws once its file is.
 */
export function declaredFontFamilies(doc: unknown): string[] {
  const out = new Map<string, string>();
  for (const token of inspectTokenDocument(doc).tokens) {
    if (token.type !== 'fontFamily' && token.type !== 'fontFamilies' && token.type !== 'typography') continue;
    for (const source of token.candidates) {
      for (const family of typographyFamilies(source.value)) {
        if (!isAlias(family) && FONT_FAMILY_RE.test(family) && !out.has(family.toLowerCase())) out.set(family.toLowerCase(), family);
      }
    }
  }
  return [...out.values()];
}
