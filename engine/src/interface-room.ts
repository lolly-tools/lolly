// SPDX-License-Identifier: MPL-2.0
/**
 * The interface room (plan 384): the surfaces and inks an app's own screens wear for
 * one design system, worked out and checked without a document, a stylesheet or a
 * browser, so the web shell, the CLI, a pack build and Lolly Work give one answer.
 *
 * A theme's room comes from one of two places.
 *
 *   - Stated: the theme set holds `color.chrome.page`. The other surfaces a pack
 *     leaves out are derived from the page at its own hue and chroma (deriveRoom).
 *   - Derived: no page is stated, so the page is the theme's `color.semantic.surface`
 *     at its own hue, its OKLCH lightness clamped into the theme's band and its
 *     chroma capped at DERIVED_PAGE_MAX_CHROMA. The page is the brand's surface at
 *     low chroma. Plain white or black may take a faint colourway tint. Keep
 *     the canvas separate. A surface more than DERIVED_PAGE_BAND_REACH outside the band
 *     leaves the theme in Lolly's own room. The inks are `semantic.text` and
 *     `semantic.muted`.
 *
 * Then the check (checkRoom). Every surface keeps the theme's lightness band, the ink
 * reads ROOM_TEXT_RATIO on every surface and the muted ink on the resting ones. An ink
 * that fails is walked in OKLCH lightness at its own hue and chroma until it reads, and
 * the room is kept with the walked ink: the theme is never dropped for an ink (plan 384,
 * D3 b). A surface outside its band, an ink no lightness can save, or, under the brand
 * theme with an APCA measure given, a High contrast pair that fails, refuses the room
 * and the theme keeps Lolly's own. The answer is data, one row for each pair, and
 * roomRowSentence words a row for a person (plan 379, M7).
 *
 * Pure: colours in and out as `#rrggbb`. The APCA measure for the brand theme's High
 * contrast pairs arrives as a parameter, because the web shell keeps its own small port
 * on the boot path and the engine's full colour tools are heavier than this module.
 */
import { contrastRatio, hexToOklch, oklchToHex, parseOklch } from './brand-derive.ts';
import { colorToHex, createTokenSet, isAlias } from './tokens.ts';

/** A theme an interface room can dress. */
export type RoomTheme = 'light' | 'dark' | 'brand';

/** The themes in emission order. */
export const ROOM_THEMES: readonly RoomTheme[] = ['light', 'dark', 'brand'];

/** A surface of the room. */
export type RoomSurface = 'page' | 'raised' | 'overlay' | 'muted' | 'hover';

/** The surfaces and inks a room states. */
export type RoomSlot = RoomSurface | 'edge' | 'ink' | 'muted-ink';

/** One theme's room as `#rrggbb`. A null ink means the room states none, so the app's own
 *  ink for the theme stays in force. */
export interface Room {
  page: string;
  raised: string;
  overlay: string;
  muted: string;
  hover: string;
  edge: string;
  ink: string | null;
  mutedInk: string | null;
}

/** OKLCH lightness steps from the page to each surface derived from it: the steps between
 *  Lolly's own light and dark surfaces. Brand takes dark's. */
export const ROOM_DERIVE_STEPS = {
  light: { raised: -0.009, muted: -0.032, hover: -0.048, edge: -0.131 },
  dark: { raised: 0.037, muted: 0.117, hover: 0.155, edge: 0.155 },
} as const;

/** The OKLCH lightness each theme's surfaces keep: a light ground stays light, a dark one
 *  dark and the brand theme mid-dark, because the High contrast brand inks are white. */
export const ROOM_BANDS: Readonly<Record<RoomTheme, readonly [number, number]>> = {
  light: [0.85, 1],
  dark: [0, 0.4],
  brand: [0.2, 0.42],
};

/** Lolly's own ink and muted ink for each theme, which a room is measured against when it
 *  states no ink of its own. The web shell holds these to its stylesheet. */
export const LOLLY_ROOM_INKS: Readonly<Record<RoomTheme, { ink: string; mutedInk: string }>> = {
  light: { ink: '#030711', mutedInk: '#4e5e74' },
  dark: { ink: '#e1e7ef', mutedInk: '#b6c0ce' },
  brand: { ink: '#e4f1ed', mutedInk: '#d5e2dd' },
};

/** The High contrast brand inks and edge. A brand room stays in force under High contrast
 *  and these win over its own, so they have to read on its surfaces too. */
export const HC_BRAND_ROOM_INKS = { ink: '#ffffff', mutedInk: '#e0e0e0', edge: '#b8b8b8' } as const;

/** WCAG 2 ratio body text needs. */
export const ROOM_TEXT_RATIO = 4.5;
/** WCAG 2 ratio a hairline needs. */
export const ROOM_EDGE_RATIO = 3;
/** The High contrast bars in APCA Lc: body text, and the main ink on the page. */
export const ROOM_HC_TEXT_LC = 75;
export const ROOM_HC_PAGE_LC = 90;

/** The most OKLCH chroma a derived page keeps. A starting value. */
export const DERIVED_PAGE_MAX_CHROMA = 0.02;
/** How far outside its theme's band a surface may sit and still give a derived page. A
 *  starting value. */
export const DERIVED_PAGE_BAND_REACH = 0.1;

const SURFACES: readonly RoomSurface[] = ['page', 'raised', 'overlay', 'muted', 'hover'];
const RESTING: readonly RoomSurface[] = ['page', 'raised', 'overlay', 'muted'];
const HEX = /^#[0-9a-f]{6}$/i;

/** |APCA Lc| of text on a ground. */
export type LcMeasure = (text: string, ground: string) => number;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** A derived edge's chroma: half as much again as the page's, at least 0.01 and at most
 *  0.04, so a hairline carries the page's tint. */
const edgeChroma = (c: number): number => Math.min(Math.max(c * 1.5, 0.01), 0.04);

/**
 * One theme's room from the slots stated (`#rrggbb` each, absent when not stated), the
 * missing surfaces derived from the page at its own hue and chroma. Null without a page.
 */
export function deriveRoom(theme: RoomTheme, raw: Partial<Record<RoomSlot, string>>): Room | null {
  const page = raw.page ? hexToOklch(raw.page) : null;
  if (!raw.page || !page) return null;
  const steps = ROOM_DERIVE_STEPS[theme === 'light' ? 'light' : 'dark'];
  const at = (dl: number, c = page.c): string => oklchToHex({ l: clamp01(page.l + dl), c, h: page.h });
  const raised = raw.raised ?? at(steps.raised);
  return {
    page: raw.page,
    raised,
    overlay: raw.overlay ?? raised,
    muted: raw.muted ?? at(steps.muted),
    hover: raw.hover ?? at(steps.hover),
    edge: raw.edge ?? at(steps.edge, edgeChroma(page.c)),
    ink: raw.ink ?? null,
    mutedInk: raw['muted-ink'] ?? null,
  };
}

/**
 * The page a theme takes from a design system's surface when no page is stated: the
 * surface at its own hue, lightness clamped so the page and the surfaces derived from
 * the page stay inside the theme's band, chroma capped at DERIVED_PAGE_MAX_CHROMA. Null
 * when the surface does not parse or sits more than DERIVED_PAGE_BAND_REACH outside the
 * band.
 */
export function derivedPage(theme: RoomTheme, surface: string): string | null {
  const o = HEX.test(surface.trim()) ? hexToOklch(surface) : null;
  if (!o) return null;
  const [lo, hi] = ROOM_BANDS[theme];
  if (o.l < lo - DERIVED_PAGE_BAND_REACH || o.l > hi + DERIVED_PAGE_BAND_REACH) return null;
  const steps = ROOM_DERIVE_STEPS[theme === 'light' ? 'light' : 'dark'];
  const minStep = Math.min(0, steps.raised, steps.muted, steps.hover);
  const maxStep = Math.max(0, steps.raised, steps.muted, steps.hover);
  // Leave 0.003 of headroom for #rrggbb rounding so hover never rounds past the band.
  const pageLo = minStep < 0 ? lo - minStep + 0.003 : lo;
  const pageHi = maxStep > 0 ? hi - maxStep - 0.003 : hi;
  return oklchToHex({ l: Math.min(pageHi, Math.max(pageLo, o.l)), c: Math.min(o.c, DERIVED_PAGE_MAX_CHROMA), h: o.h });
}

/**
 * `ink` walked until it reads `ratio` on every one of `grounds`: its OKLCH hue and chroma
 * held, its lightness at the nearest value that reads. `ink` itself (lower case) when it
 * already reads; null when it does not parse, `grounds` is empty or no lightness reads.
 * Each direction is bisected for the smallest move, and the smaller move wins.
 */
export function walkInk(ink: string, grounds: readonly string[], ratio = ROOM_TEXT_RATIO): string | null {
  const authored = HEX.test(ink.trim()) ? ink.trim().toLowerCase() : null;
  const base = authored ? hexToOklch(authored) : null;
  if (!authored || !base || !grounds.length) return null;
  const reads = (hex: string): boolean => grounds.every((g) => contrastRatio(hex, g) >= ratio);
  if (reads(authored)) return authored;
  const at = (l: number): string => oklchToHex({ l, c: base.c, h: base.h });
  const found: Array<{ hex: string; move: number }> = [];
  for (const bound of [0, 1]) {
    if (!reads(at(bound))) continue;
    let fail = base.l;
    let pass = bound;
    for (let i = 0; i < 24 && Math.abs(pass - fail) > 0.001; i++) {
      const mid = (fail + pass) / 2;
      if (reads(at(mid))) pass = mid; else fail = mid;
    }
    found.push({ hex: at(pass), move: Math.abs(pass - base.l) });
  }
  return found.sort((a, b) => a.move - b.move)[0]?.hex ?? null;
}

/** What one row measures: an ink on a surface, or a surface's lightness against its band. */
export type RoomPair = 'ink' | 'muted-ink' | 'hc-ink' | 'hc-muted-ink' | 'hc-edge' | 'lightness';

/** What became of one pair: it read, its ink was walked, or the room was refused. */
export type RoomRowOutcome = 'passed' | 'repaired' | 'refused';

/**
 * One pair of the check. `stated` is the ink (or, for `lightness`, the surface) the room
 * gave; `measured` the WCAG 2 ratio, the APCA Lc for a High contrast ink, or the OKLCH
 * lightness; `needed` the bar, or for `lightness` the nearest edge of the band; `used`
 * the colour the app paints for this ink once every pair is settled, null when refused.
 */
export interface RoomRow {
  theme: RoomTheme;
  ink: RoomPair;
  ground: RoomSurface;
  stated: string;
  measured: number;
  needed: number;
  outcome: RoomRowOutcome;
  used: string | null;
}

/** One theme's answer: where the room came from, what became of it, the room the app
 *  paints (null when refused) and every pair measured. */
export interface RoomReading {
  theme: RoomTheme;
  source: 'stated' | 'derived';
  outcome: 'applied' | 'repaired' | 'refused';
  room: Room | null;
  rows: RoomRow[];
}

export interface RoomCheckOptions {
  /** |APCA Lc|, for the brand theme's High contrast pairs. Without one those pairs are not measured. */
  lc?: LcMeasure;
  /** The app's own inks, measured when the room states none. */
  inks?: { ink: string; mutedInk: string };
}

const round = (v: number, places: number): number => Number.isFinite(v) ? Number(v.toFixed(places)) : v;

/**
 * Check one theme's room. Inks that fail are walked (D3 b); a surface outside the band,
 * an ink that cannot be walked or a failing High contrast pair refuses the room.
 */
export function checkRoom(theme: RoomTheme, room: Room, opts: RoomCheckOptions = {}): Omit<RoomReading, 'source'> {
  const rows: RoomRow[] = [];
  let refused = false;
  let repaired = false;
  const [lo, hi] = ROOM_BANDS[theme];
  for (const s of SURFACES) {
    const l = hexToOklch(room[s])?.l;
    if (l !== undefined && l >= lo && l <= hi) continue;
    refused = true;
    rows.push({ theme, ink: 'lightness', ground: s, stated: room[s], measured: l === undefined ? NaN : round(l, 3), needed: l !== undefined && l > hi ? hi : lo, outcome: 'refused', used: null });
  }
  const inks = opts.inks ?? LOLLY_ROOM_INKS[theme];
  const settle = (pair: 'ink' | 'muted-ink', stated: string, on: readonly RoomSurface[]): string | null => {
    const measured = on.map((s) => contrastRatio(stated, room[s]));
    const fails = measured.some((v) => !(v >= ROOM_TEXT_RATIO));
    const used = fails ? walkInk(stated, on.map((s) => room[s])) : stated.toLowerCase();
    if (fails && used) repaired = true;
    if (!used) refused = true;
    on.forEach((s, i) => {
      const v = measured[i]!;
      const ok = v >= ROOM_TEXT_RATIO;
      rows.push({ theme, ink: pair, ground: s, stated: stated.toLowerCase(), measured: round(v, 2), needed: ROOM_TEXT_RATIO, outcome: ok ? 'passed' : used ? 'repaired' : 'refused', used });
    });
    return used;
  };
  const ink = settle('ink', room.ink ?? inks.ink, SURFACES);
  const mutedInk = settle('muted-ink', room.mutedInk ?? inks.mutedInk, RESTING);
  if (theme === 'brand' && opts.lc) {
    const lc = opts.lc;
    const hc = HC_BRAND_ROOM_INKS;
    const fixed = (pair: RoomPair, stated: string, on: readonly RoomSurface[], measure: (g: string) => number, bar: number, places: number): void => {
      for (const s of on) {
        const v = measure(room[s]);
        const ok = v >= bar;
        if (!ok) refused = true;
        rows.push({ theme, ink: pair, ground: s, stated, measured: round(v, places), needed: bar, outcome: ok ? 'passed' : 'refused', used: ok ? stated : null });
      }
    };
    fixed('hc-ink', hc.ink, ['page'], (g) => lc(hc.ink, g), ROOM_HC_PAGE_LC, 1);
    fixed('hc-ink', hc.ink, SURFACES, (g) => lc(hc.ink, g), ROOM_HC_TEXT_LC, 1);
    fixed('hc-muted-ink', hc.mutedInk, RESTING, (g) => lc(hc.mutedInk, g), ROOM_HC_TEXT_LC, 1);
    fixed('hc-edge', hc.edge, ['page', 'raised', 'overlay'], (g) => contrastRatio(hc.edge, g), ROOM_EDGE_RATIO, 2);
  }
  if (refused) {
    for (const row of rows) if (row.ink === 'ink' || row.ink === 'muted-ink') row.used = row.outcome === 'refused' ? null : row.used;
    return { theme, outcome: 'refused', room: null, rows };
  }
  // A stated ink that read stays as stated; an ink the room left to the app stays
  // unstated when the app's own one read, so the app's stylesheet keeps that ink.
  const kept = (stated: string | null, used: string | null, own: string): string | null =>
    stated ?? (used && used !== own.toLowerCase() ? used : null);
  return {
    theme,
    outcome: repaired ? 'repaired' : 'applied',
    room: { ...room, ink: kept(room.ink ? ink : null, ink, inks.ink), mutedInk: kept(room.mutedInk ? mutedInk : null, mutedInk, inks.mutedInk) },
    rows,
  };
}

/** What a theme's room is read from: its `color.chrome.*` slots and three semantic slots. */
export interface RoomSources {
  chrome: Partial<Record<RoomSlot, string>>;
  /** Selected accent only when the design system offers a choice of colourways. */
  colourwayAccent?: string | null;
  semantic?: { surface?: string | null; text?: string | null; muted?: string | null };
}

/** Only an uncoloured white or black ground borrows the accent. Preserve tinted paper,
 *  dark brand grounds and monochrome palettes. Brand has its own stronger treatment. */
function colourwayPage(theme: RoomTheme, surface: string, accent?: string | null): string | null {
  if (!accent || theme === 'brand' || surface.toLowerCase() !== (theme === 'light' ? '#ffffff' : '#000000')) return null;
  const lead = HEX.test(accent) ? hexToOklch(accent) : null;
  if (!lead || lead.c < 0.025) return null;
  if (theme === 'dark') return oklchToHex({ l: 0.185, c: Math.min(lead.c * 0.1, 0.015), h: lead.h });
  // Ease blue towards neutral and warm pink towards peach on white.
  const cool = lead.h >= 200 && lead.h <= 285;
  const c = Math.min(lead.c * 0.1, 0.015) * (cool ? 0.35 : 1);
  return oklchToHex({ l: 0.972, c, h: lead.h >= 315 ? 25 : lead.h });
}

/**
 * One theme's room: stated when the theme holds `color.chrome.page`, else derived from its
 * semantic surface, text and muted. Null when there is nothing to make a room from, or a
 * derived page would leave the theme's band, so the theme keeps Lolly's own room.
 */
export function readInterfaceRoom(theme: RoomTheme, sources: RoomSources, opts: RoomCheckOptions = {}): RoomReading | null {
  if (sources.chrome.page) {
    const room = deriveRoom(theme, sources.chrome);
    return room ? { source: 'stated', ...checkRoom(theme, room, opts) } : null;
  }
  const surface = sources.semantic?.surface;
  const tint = surface && colourwayPage(theme, surface, sources.colourwayAccent);
  const page = tint || (surface ? derivedPage(theme, surface) : null);
  if (!page) return null;
  const room = deriveRoom(theme, {
    page,
    ...(tint && theme === 'light' ? { raised: '#ffffff' } : {}),
    ...(sources.semantic?.text ? { ink: sources.semantic.text } : {}),
    ...(sources.semantic?.muted ? { 'muted-ink': sources.semantic.muted } : {}),
  });
  return room ? { source: 'derived', ...checkRoom(theme, room, opts) } : null;
}

const THEME_WORD: Record<RoomTheme, string> = { light: 'Light', dark: 'Dark', brand: 'Brand' };
const SURFACE_WORD: Record<RoomSurface, string> = { page: 'page', raised: 'cards', overlay: 'menus', muted: 'muted surface', hover: 'hover surface' };
const PAIR_WORD: Record<Exclude<RoomPair, 'lightness'>, string> = {
  ink: 'the ink', 'muted-ink': 'the muted ink', 'hc-ink': 'the High contrast ink', 'hc-muted-ink': 'the High contrast muted ink', 'hc-edge': 'the High contrast edge',
};

/**
 * One row as a sentence for a person, or '' for a row that passed. Repaired rows say what
 * the app paints instead; refused rows say the theme keeps Lolly's own room.
 */
export function roomRowSentence(row: RoomRow): string {
  if (row.outcome === 'passed') return '';
  const look = `${THEME_WORD[row.theme]} look`;
  const keeps = 'The app keeps its own room in this look.';
  if (row.ink === 'lightness') {
    const side = row.needed === ROOM_BANDS[row.theme][1] ? 'too light' : 'too dark';
    return `${look}: the ${SURFACE_WORD[row.ground]} ${row.stated} is ${side} for this look (OKLCH lightness ${row.measured}, the look takes ${ROOM_BANDS[row.theme].join(' to ')}). ${keeps}`;
  }
  const lc = row.ink === 'hc-ink' || row.ink === 'hc-muted-ink';
  const fmt = (v: number): string => (lc ? `Lc ${v}` : `${v} to 1`);
  const head = `${look}: ${PAIR_WORD[row.ink]} ${row.stated} reads ${fmt(row.measured)} on the ${SURFACE_WORD[row.ground]}, under ${fmt(row.needed)}.`;
  return row.outcome === 'repaired' && row.used ? `${head} The app uses ${row.used} instead.` : `${head} ${keeps}`;
}

/**
 * The sentences a reading gives: one for each kind of pair that did not pass, worded
 * from its worst row (every row stays on `rows`). A refused room speaks only of what
 * refused it, and of the page alone when the page left its band, since every other
 * pair follows from the page.
 */
export function roomFindings(reading: Pick<RoomReading, 'rows'> & { outcome?: RoomReading['outcome'] }): string[] {
  const refused = reading.outcome === 'refused' || reading.rows.some((r) => r.outcome === 'refused');
  const failing = reading.rows.filter((r) => (refused ? r.outcome === 'refused' : r.outcome !== 'passed'));
  const page = failing.find((r) => r.ink === 'lightness' && r.ground === 'page');
  if (page) return [roomRowSentence(page)];
  const worst = new Map<string, RoomRow>();
  for (const row of failing) {
    if (row.ink === 'lightness') {
      worst.set(`lightness:${row.ground}`, row);
      continue;
    }
    const key = `${row.ink}:${row.stated}`;
    const held = worst.get(key);
    if (!held || row.measured < held.measured) worst.set(key, row);
  }
  return [...worst.values()].map(roomRowSentence).filter(Boolean);
}

const ROOM_SLOTS: readonly RoomSlot[] = ['page', 'raised', 'overlay', 'muted', 'hover', 'edge', 'ink', 'muted-ink'];

function resolvedToHex(value: unknown): string | null {
  if (typeof value === 'string' && /^(oklch|lch)\(/i.test(value.trim())) {
    const o = parseOklch(value);
    return o ? oklchToHex(o) : null;
  }
  const hex = colorToHex(typeof value === 'string' && isAlias(value) ? null : value);
  return typeof hex === 'string' && /^#[0-9a-f]{6}/i.test(hex) ? hex.slice(0, 7).toLowerCase() : null;
}

/** A token document's room readings and the sentences for any stated or refused room. */
export interface DocumentRoomReport {
  rooms: RoomReading[];
  issues: string[];
}

/**
 * Read every shell theme's room from a token document (`light`, `dark`, and `brand` when
 * declared), without a host. `issues` lists findings for stated rooms and any refused
 * room; a derived room's routine ink walk stays on `rooms[].rows` without a warning.
 */
export function interfaceRoomOf(doc: unknown, opts: { lc?: LcMeasure } = {}): DocumentRoomReport {
  const out: DocumentRoomReport = { rooms: [], issues: [] };
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return out;
  const themes: RoomTheme[] = ['light', 'dark'];
  let hasColourways = false;
  try {
    const options = createTokenSet(doc).themes();
    hasColourways = options.filter(t => t.kind === 'colourway').length > 1;
    if (options.some((t) => t.name === 'brand')) themes.push('brand');
  } catch { return out; }
  for (const theme of themes) {
    let set: ReturnType<typeof createTokenSet>;
    try { set = createTokenSet(doc, { theme }); } catch { continue; }
    const chrome: Partial<Record<RoomSlot, string>> = {};
    for (const slot of ROOM_SLOTS) {
      const hex = resolvedToHex(set.resolve(`{color.chrome.${slot}}`));
      if (hex) chrome[slot] = hex;
    }
    const semantic = {
      surface: resolvedToHex(set.resolve('{color.semantic.surface}')),
      text: resolvedToHex(set.resolve('{color.semantic.text}')),
      muted: resolvedToHex(set.resolve('{color.semantic.muted}')),
    };
    const colourwayAccent = hasColourways && !chrome.page
      ? resolvedToHex(set.resolve('{color.chrome.accent}')) ?? resolvedToHex(set.resolve('{color.semantic.primary}'))
      : null;
    const reading = readInterfaceRoom(theme, { chrome, semantic, colourwayAccent }, opts);
    if (!reading) continue;
    out.rooms.push(reading);
    if (reading.source === 'stated' || reading.outcome === 'refused') out.issues.push(...roomFindings(reading));
  }
  return out;
}
