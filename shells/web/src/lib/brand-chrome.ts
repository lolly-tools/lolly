// SPDX-License-Identifier: MPL-2.0
/**
 * App chrome from a design pack: the model behind brand-vars.ts's pack chrome.
 *
 * A pack may set the colour that marks unsaved work, the interface's own
 * accent and the app's own surfaces, edges and inks with a `color.chrome.*`
 * group inside each theme set, beside its `color.semantic.*` slots. This module
 * reads that group and three semantic slots per theme and hands them to the
 * engine's room model (engine/src/interface-room.ts, plan 384), which states or
 * derives each theme's room and checks that it reads. It is pure: no DOM, no
 * storage and no import of brand-vars.ts, which turns the answer into CSS. The
 * token-value conversion and the APCA measure arrive as parameters, so no import
 * cycle forms.
 *
 * A theme with no `color.chrome.page` takes a room derived from its semantic
 * surface, text and muted. An ink that does not read is walked until it does
 * and the room is kept (plan 384, D3 b); a surface outside its band refuses the
 * room, and the theme keeps Lolly's (the static tokens.css blocks). Every pair
 * is kept as data, and each one that did not pass gives a sentence (plan 379 M7).
 * Light and dark chrome step aside under High contrast (brand-vars.ts's
 * selectors exclude the attribute), so Lolly's measured High contrast room is
 * what every pack shows there. Brand chrome is read only from a document whose
 * `$themes` declares a theme called `brand`: asking for a theme the document
 * does not declare answers with its default sets (engine/src/token-selection.ts),
 * which would hand the brand theme the light values. Brand chrome does not reach
 * two High contrast measurements, the accent repair and the error-text red, which
 * brand-vars.ts still takes against the brand room it builds from the primaries
 * (docs/design-tokens.md lists the limit).
 */
import {
  HC_BRAND_ROOM_INKS, LOLLY_ROOM_INKS, ROOM_BANDS, ROOM_DERIVE_STEPS, ROOM_THEMES, checkRoom, deriveRoom, readInterfaceRoom, roomFindings,
  type LcMeasure as RoomLcMeasure, type Room, type RoomReading, type RoomRow, type RoomSlot, type RoomTheme,
} from '../../../../engine/src/interface-room.ts';

/** A shell theme a pack can dress. */
export type ChromeThemeName = RoomTheme;

/** The themes in emission order. */
export const CHROME_THEMES: readonly ChromeThemeName[] = ROOM_THEMES;

/** A leaf of the `color.chrome` group that sets a surface, an ink or the unsaved colour. */
export type ChromeSlot = RoomSlot | 'unsaved';

/** One theme's resolved chrome, as #rrggbb. A null ink means the pack declares
 *  none, so Lolly's own ink for the theme stays in force. */
export type ChromeTheme = Room;

/** A pack's chrome group, resolved: the themes whose rooms apply (stated or
 *  derived, inks walked where they had to be), the unsaved colour and the
 *  interface's own accent each theme declares, every theme's reading (plan 384
 *  and plan 379 M7) and one sentence for each pair that did not pass. */
export interface PackChrome {
  light?: ChromeTheme;
  dark?: ChromeTheme;
  brand?: ChromeTheme;
  unsaved: Partial<Record<ChromeThemeName, string>>;
  /** `color.chrome.accent` per theme: the interface's own accent (plan 384, D7).
   *  A theme without one takes the semantic primary. */
  accent?: Partial<Record<ChromeThemeName, string>>;
  /** Every theme's room reading, one row for each pair. */
  rooms?: RoomReading[];
  issues: string[];
}

/** How a slot is filled when a pack leaves it out. */
export type ChromeFill = 'required' | 'derived' | 'raised' | 'lolly' | 'warm';

/**
 * The `color.chrome.*` slots, the static custom properties each one sets and
 * what stands in when a pack leaves the slot out: `required` (without a page a
 * theme takes its room from the semantic surface, see engine/src/interface-room.ts),
 * `derived` (from the page, see deriveChrome), `raised` (the raised surface),
 * `lolly` (Lolly's own ink stays) or `warm` (brand-vars.ts's nearestWarmHex pick,
 * else the CSS fallback). Never set from here: `--foreground-canvas`, `--primary`,
 * `--ring`, the destructive fills, `--store-*`, `--radius` and `--space`. The
 * accent (`color.chrome.accent`, else the semantic primary) reaches `--primary`
 * through brand-vars.ts's accent blocks, and the error-text red is recomputed per
 * pack there.
 */
export const CHROME_SLOTS: ReadonlyArray<{ slot: ChromeSlot; key: keyof ChromeTheme | null; names: readonly string[]; fill: ChromeFill }> = [
  { slot: 'page', key: 'page', names: ['--background'], fill: 'required' },
  { slot: 'raised', key: 'raised', names: ['--card'], fill: 'derived' },
  { slot: 'overlay', key: 'overlay', names: ['--popover'], fill: 'raised' },
  { slot: 'muted', key: 'muted', names: ['--muted', '--secondary'], fill: 'derived' },
  { slot: 'hover', key: 'hover', names: ['--accent'], fill: 'derived' },
  { slot: 'edge', key: 'edge', names: ['--border', '--input'], fill: 'derived' },
  { slot: 'ink', key: 'ink', names: ['--foreground', '--card-foreground', '--popover-foreground', '--secondary-foreground', '--accent-foreground'], fill: 'lolly' },
  { slot: 'muted-ink', key: 'mutedInk', names: ['--muted-foreground'], fill: 'lolly' },
  { slot: 'unsaved', key: null, names: ['--brand-warn', '--brand-warn-ink'], fill: 'warm' },
];

/** OKLCH lightness steps from the page to each surface derived from that page
 *  (engine/src/interface-room.ts). */
export const DERIVE_STEPS = ROOM_DERIVE_STEPS;

/** One theme's chrome from the slots a pack declares, the undeclared surfaces
 *  derived from the page at its own hue and chroma. Null without a page. */
export function deriveChrome(theme: ChromeThemeName, raw: Partial<Record<ChromeSlot, string>>): ChromeTheme | null {
  return deriveRoom(theme, raw);
}

/** The OKLCH lightness each theme's surfaces must keep (engine/src/interface-room.ts). */
export const CHROME_BANDS = ROOM_BANDS;

/** Lolly's own ink and muted ink per theme (styles/tokens.css, as hex), which a
 *  pack's surfaces are measured against when the pack declares no ink. */
export const STATIC_INKS = LOLLY_ROOM_INKS;

/** The High contrast brand block's inks and edge (styles/tokens.css). */
export const HC_BRAND_INKS = HC_BRAND_ROOM_INKS;

/** |APCA Lc| of text on a ground (brand-vars.ts's apcaLcAbs). */
export type LcMeasure = RoomLcMeasure;

const ISSUE_PAIR: Record<RoomRow['ink'], string> = {
  ink: 'ink', 'muted-ink': 'muted ink', 'hc-ink': 'High contrast ink', 'hc-muted-ink': 'High contrast muted ink', 'hc-edge': 'High contrast edge', lightness: '',
};

/**
 * Every pair one theme's chrome fails, in order, as a short technical line (the
 * theme, the pair and the measurement); empty means every pair reads as stated.
 * The rows come from the engine's checkRoom, which walks a failing ink rather
 * than refusing the room: a line here is a pair that did not read as stated,
 * repaired or not.
 */
export function chromeIssues(theme: ChromeThemeName, chrome: ChromeTheme, lc: LcMeasure, inks = STATIC_INKS[theme]): string[] {
  const ratio = (v: number): string => `${v.toFixed(2)}:1`;
  const apca = (v: number): string => `Lc ${v.toFixed(1)}`;
  return checkRoom(theme, chrome, { lc, inks }).rows.filter((row) => row.outcome !== 'passed').map((row) => {
    if (row.ink === 'lightness') {
      const [lo, hi] = CHROME_BANDS[theme];
      return `${theme}: ${row.ground} ${row.stated} has OKLCH lightness ${Number.isFinite(row.measured) ? row.measured.toFixed(3) : 'unknown'}, outside ${lo} to ${hi}`;
    }
    const fmt = row.ink === 'hc-ink' || row.ink === 'hc-muted-ink' ? apca : ratio;
    return `${theme}: ${ISSUE_PAIR[row.ink]} ${row.stated} on ${row.ground} ${chrome[row.ground]} reads ${fmt(row.measured)}, under ${fmt(row.needed)}`;
  });
}

/** The tokens surface read here: brand-vars.ts's BrandTokens, which the web bridge answers. */
export interface ChromeTokens {
  resolve(ref: string, opts?: { theme?: string }): Promise<unknown>;
  themes?(): Promise<Array<{ name: string; kind?: string }>>;
}

/** What resolvePackChrome borrows from brand-vars.ts. */
export interface ChromeMeasures {
  /** A resolved token value to #rrggbb, or null when it is not a colour (tokenValueToHex). */
  toHex(value: unknown): string | null;
  /** |APCA Lc| (apcaLcAbs), for the High contrast brand check. */
  lc: LcMeasure;
}

/** The leaves read from each theme set: the chrome slots and the interface's own accent. */
const READ_SLOTS: readonly string[] = [...CHROME_SLOTS.map(({ slot }) => slot), 'accent'];

/** One theme set's `color.chrome.*` slots and accent, plus the three semantic
 *  slots a derived room is made from, as lower-case #rrggbb. */
async function readSlots(tokens: ChromeTokens, theme: ChromeThemeName, toHex: ChromeMeasures['toHex']): Promise<{
  raw: Partial<Record<ChromeSlot | 'accent', string>>;
  semantic: { surface?: string; text?: string; muted?: string };
}> {
  const raw: Partial<Record<ChromeSlot | 'accent', string>> = {};
  const semantic: { surface?: string; text?: string; muted?: string } = {};
  const read = async (ref: string): Promise<string | null> => {
    try {
      const hex = toHex(await tokens.resolve(ref, { theme }));
      return hex ? hex.toLowerCase() : null;
    } catch { return null; /* a slot that does not resolve is absent */ }
  };
  await Promise.all([
    ...READ_SLOTS.map(async (slot) => {
      const hex = await read(`{color.chrome.${slot}}`);
      if (hex) raw[slot as ChromeSlot | 'accent'] = hex;
    }),
    ...(['surface', 'text', 'muted'] as const).map(async (slot) => {
      const hex = await read(`{color.semantic.${slot}}`);
      if (hex) semantic[slot] = hex;
    }),
  ]);
  return { raw, semantic };
}

/**
 * Resolve a pack's chrome: the slots in the light and dark theme sets, and in
 * the brand set only when the document declares a theme called `brand`. Each
 * theme's room is stated (`color.chrome.page`) or derived from its semantic
 * surface, text and muted (engine/src/interface-room.ts), and every pair is
 * kept as data on `rooms`, with one sentence on `issues` for each pair that did
 * not pass. Never throws: a slot that does not resolve, or is not a colour, is
 * absent.
 */
export async function resolvePackChrome(tokens: ChromeTokens | undefined, measures: ChromeMeasures): Promise<PackChrome> {
  const out: PackChrome = { unsaved: {}, accent: {}, rooms: [], issues: [] };
  if (!tokens) return out;
  const themes: ChromeThemeName[] = ['light', 'dark'];
  let hasColourways = false;
  try {
    const options = await tokens.themes?.() ?? [];
    hasColourways = options.filter(t => t.kind === 'colourway').length > 1;
    if (options.some((t) => t.name === 'brand')) themes.push('brand');
  } catch { /* a document whose themes cannot be listed has no brand chrome */ }
  const read = await Promise.all(themes.map(async (theme) => {
    const slots = await readSlots(tokens, theme, measures.toHex);
    let colourwayAccent = slots.raw.accent ?? null;
    if (hasColourways && !slots.raw.page && !colourwayAccent) {
      try { colourwayAccent = measures.toHex(await tokens.resolve('{color.semantic.primary}', { theme })); }
      catch { /* A missing primary leaves the surface neutral. */ }
    }
    return { ...slots, colourwayAccent: hasColourways ? colourwayAccent : null };
  }));
  themes.forEach((theme, i) => {
    const { raw, semantic, colourwayAccent } = read[i]!;
    if (raw.unsaved) out.unsaved[theme] = raw.unsaved;
    if (raw.accent) out.accent![theme] = raw.accent;
    const { accent: _accent, unsaved: _unsaved, ...slots } = raw;
    const reading = readInterfaceRoom(theme, { chrome: slots, semantic, colourwayAccent }, { lc: measures.lc });
    if (!reading) return;
    out.rooms!.push(reading);
    if (reading.source === 'stated' || reading.outcome === 'refused') out.issues.push(...roomFindings(reading));
    if (reading.room) out[theme] = reading.room;
  });
  return out;
}

/** Does the pack declare an unsaved colour for any theme? Then the colour moves
 *  from brand-vars.ts's inline warm pick into the per-theme sheet. */
export function declaresUnsaved(chrome: PackChrome | null | undefined): boolean {
  return !!chrome && CHROME_THEMES.some((t) => !!chrome.unsaved[t]);
}
