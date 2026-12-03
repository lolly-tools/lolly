// SPDX-License-Identifier: MPL-2.0
/**
 * The colour table in a standards document (plan 380): swatches read from the
 * positioned lines of text a page prints, with the filled rectangle each one sits
 * beside.
 *
 * A guidelines file states its colours as text: a name, then values such as
 * `C 72 M 0 Y 55 K 0`, `R 47 G 181 B 140`, `HEX #2FB58C` and `PMS 3405 C`, usually
 * beside a rectangle painted in the colour. This module reads those statements
 * back as swatches with the standards' own names and print values, so nobody has
 * to retype them from the page.
 *
 * The rules (plan 380, rule 4.4):
 *   - A swatch is a group of lines near one filled rectangle, or, where a page has
 *     no such rectangle, consecutive lines: a name line, then its value lines.
 *   - Values recognised: `HEX #RRGGBB` (or a bare `#RRGGBB`), `R n G n B n` (or
 *     `RGB n n n`), `C n M n Y n K n` (or `CMYK n n n n`), and `PMS` or `Pantone`
 *     with a code.
 *   - The name is the nearest line in the group that is not a value.
 *   - `hexFrom` says where the hex came from: `stated` (the page prints it),
 *     `from-rgb` (the page prints RGB) or `drawn` (the rectangle's fill). A stated
 *     value wins over a drawn fill; a group with neither has no hex and is left out.
 *   - The same name with different values on two pages gives two rows, each with
 *     its page. The same name with the same values is one row, at its first page.
 *
 * Bias: a group with no value line is never a swatch, however colourful its
 * rectangle, and a group with no name is left out. A palette with a wrong name is
 * worse than a short one.
 *
 * Untrusted input: the lines come from a document a person dropped. Every count
 * and length is capped by a named constant below, the work is linear in what the
 * caps allow, and `readColorTable` never throws: a page it cannot make sense of
 * gives no swatches.
 *
 * Pure: no DOM, no clock, no IO, no brand.
 */

// ── caps ──────────────────────────────────────────────────────────────────────

/** Pages read in one call. Unpack's own page limit. */
export const COLOR_TABLE_MAX_PAGES = 400;
/** Lines read on one page; a dense page holds a few hundred. */
export const COLOR_TABLE_MAX_LINES = 1_000;
/** Filled rectangles considered on one page. With the line cap, a page costs at most
 *  200,000 line-to-rectangle distances. */
export const COLOR_TABLE_MAX_FILLS = 200;
/** Characters of one line read; a value line is a few dozen. */
export const COLOR_TABLE_MAX_LINE_CHARS = 400;
/** Swatches returned in all. */
export const COLOR_TABLE_MAX_SWATCHES = 200;
/** Characters kept of a name. */
export const COLOR_TABLE_MAX_NAME_CHARS = 60;
/** A name line holds at most this many words; a longer line is prose. */
const NAME_MAX_WORDS = 6;
/** A line with more words than this beside its values is prose that mentions a colour. */
const VALUE_LINE_MAX_WORDS = 12;
/** How far a line may sit from its rectangle, in points, at the least… */
const NEAR_MIN = 24;
/** …or as a multiple of the rectangle's short side, whichever is more. */
const NEAR_FACTOR = 0.75;
/** A rectangle smaller than this on either side is a rule or a bullet, not a chip. */
const CHIP_MIN_SIDE = 6;
/** A gap between consecutive lines wider than this many line heights ends a group. */
const GROUP_GAP_LINES = 1.8;
/** Stated and drawn CMYK agree within this, per channel (0 to 1). */
const AGREE_CMYK = 0.015;
/** Stated and drawn hex agree within this, per channel (0 to 255). */
const AGREE_RGB = 6;

// ── shapes ────────────────────────────────────────────────────────────────────

/** One positioned line of text, in the page's top-left, y-down point space. */
export interface ColorTableLine { text: string; x: number; y: number; w: number; h: number }

/** A colour as the document stated it (the interpreter's `PdfPaintSource`). */
export interface ColorTablePaint { space: string; values: number[]; spot?: string }

/** One filled rectangle on the page: a chip, perhaps. */
export interface ColorTableFill {
  x: number; y: number; w: number; h: number;
  /** `#rrggbb`, the colour the screen paints. */
  hex: string;
  /** The print colour the hex was converted from, when it was. */
  source?: ColorTablePaint;
}

export interface ColorTablePage {
  /** One-based page number. */
  page: number;
  lines: readonly ColorTableLine[];
  fills?: readonly ColorTableFill[];
}

/** One swatch, in the shape `unpack-report-v1` writes. */
export interface ColorSwatch {
  name: string;
  /** `#rrggbb`. */
  hex: string;
  hexFrom: 'stated' | 'from-rgb' | 'drawn';
  page: number;
  /** Stated CMYK, each 0 to 100. */
  cmyk?: [number, number, number, number];
  /** A stated PMS or Pantone code, or a spot ink the rectangle was drawn in. */
  spot?: string;
  /** The rectangle's paint, as the document stated the paint. */
  drawn?: ColorTablePaint;
  /** Whether the stated values agree with the rectangle beside them. */
  agrees?: boolean;
  /** The lines the swatch was read from, as printed. */
  evidence?: string[];
}

// ── values ────────────────────────────────────────────────────────────────────

interface Values {
  hex?: string;
  rgb?: [number, number, number];
  cmyk?: [number, number, number, number];
  spot?: string;
  /** What is left of the line once the values are taken out. */
  rest: string;
}

const NUM = String.raw`(\d{1,3}(?:[.,]\d+)?)`;
const SEP = String.raw`\s*[:=]?\s*`;
const GAP = String.raw`[\s,;/|%]*`;
const HEX_RE = /\b(?:hex|html|web)\s*[:=]?\s*#?([0-9a-f]{6})\b|#([0-9a-f]{6})\b/i;
const RGB_LETTERS_RE = new RegExp(String.raw`\bR${SEP}${NUM}${GAP}G${SEP}${NUM}${GAP}B${SEP}${NUM}\b`, 'i');
const RGB_WORD_RE = new RegExp(String.raw`\bRGB${SEP}${NUM}${GAP}${NUM}${GAP}${NUM}\b`, 'i');
const CMYK_LETTERS_RE = new RegExp(String.raw`\bC${SEP}${NUM}${GAP}M${SEP}${NUM}${GAP}Y${SEP}${NUM}${GAP}K${SEP}${NUM}\b%?`, 'i');
const CMYK_WORD_RE = new RegExp(String.raw`\bCMYK${SEP}${NUM}${GAP}${NUM}${GAP}${NUM}${GAP}${NUM}\b%?`, 'i');
const SPOT_RE = /\b(PMS|Pantone(?:®)?)\s*[:=]?\s*([A-Za-z]{0,12}\s?\d{1,5}(?:\s?-\s?\d{1,4})?\s?(?:XGC|TCX|TPX|CP|UP|C|U|M)?)(?=$|[\s,;|/)])/i;

const num = (s: string): number => Number(s.replace(',', '.'));
const pct = (s: string): number | null => { const v = num(s); return v >= 0 && v <= 100 ? v : null; };
const byte = (s: string): number | null => { const v = num(s); return Number.isInteger(v) && v >= 0 && v <= 255 ? v : null; };

/** The colour values one line states, and what is left of the line. */
function valuesOf(text: string): Values | null {
  let rest = text;
  const out: Values = { rest };
  const hex = HEX_RE.exec(rest);
  if (hex) { out.hex = `#${(hex[1] ?? hex[2])!.toLowerCase()}`; rest = rest.replace(hex[0], ' '); }
  const rgb = RGB_LETTERS_RE.exec(rest) ?? RGB_WORD_RE.exec(rest);
  if (rgb) {
    const v = [byte(rgb[1]!), byte(rgb[2]!), byte(rgb[3]!)];
    if (v.every((x) => x !== null)) out.rgb = v as [number, number, number];
    rest = rest.replace(rgb[0], ' ');
  }
  const cmyk = CMYK_LETTERS_RE.exec(rest) ?? CMYK_WORD_RE.exec(rest);
  if (cmyk) {
    const v = [pct(cmyk[1]!), pct(cmyk[2]!), pct(cmyk[3]!), pct(cmyk[4]!)];
    if (v.every((x) => x !== null)) out.cmyk = v as [number, number, number, number];
    rest = rest.replace(cmyk[0], ' ');
  }
  const spot = SPOT_RE.exec(rest);
  if (spot) {
    out.spot = `${spot[1]!.replace('®', '')} ${spot[2]!.replace(/\s+/g, ' ').trim()}`.trim();
    rest = rest.replace(spot[0], ' ');
  }
  if (!out.hex && !out.rgb && !out.cmyk && !out.spot) return null;
  if (rest.trim().split(/\s+/).length > VALUE_LINE_MAX_WORDS) return null;
  out.rest = rest.replace(/\b(?:hex|html|web|rgb|cmyk|spot|colou?r|values?)\b/gi, ' ').replace(/[^\p{L}\p{N}&'’ -]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return out;
}

/** A line that could be a swatch's name: short, with letters, and not a value. */
function nameOf(text: string): string | null {
  const name = text.replace(/\s+/g, ' ').trim();
  if (!/\p{L}/u.test(name)) return null;
  if (name.split(' ').length > NAME_MAX_WORDS) return null;
  return name.slice(0, COLOR_TABLE_MAX_NAME_CHARS);
}

const toHex = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

function rgbOf(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : null;
}

// ── geometry ──────────────────────────────────────────────────────────────────

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

interface Box { x: number; y: number; w: number; h: number }

/** Edge-to-edge distance between two boxes; 0 when they touch. */
function gap(a: Box, b: Box): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return Math.hypot(dx, dy);
}

const readingOrder = (a: Box, b: Box): number => a.y - b.y || a.x - b.x;

function cleanLines(lines: readonly ColorTableLine[]): ColorTableLine[] {
  const out: ColorTableLine[] = [];
  for (let i = 0; i < lines.length && i < COLOR_TABLE_MAX_LINES; i++) {
    const l = lines[i];
    if (!l || typeof l.text !== 'string' || !finite(l.x) || !finite(l.y) || !finite(l.w) || !finite(l.h)) continue;
    const text = l.text.slice(0, COLOR_TABLE_MAX_LINE_CHARS).trim();
    if (text) out.push({ text, x: l.x, y: l.y, w: Math.max(0, l.w), h: Math.max(0, l.h) });
  }
  return out;
}

function cleanFills(fills: readonly ColorTableFill[] | undefined): ColorTableFill[] {
  const out: ColorTableFill[] = [];
  if (!Array.isArray(fills)) return out;
  for (let i = 0; i < fills.length && i < COLOR_TABLE_MAX_FILLS; i++) {
    const f = fills[i];
    if (!f || !finite(f.x) || !finite(f.y) || !finite(f.w) || !finite(f.h)) continue;
    if (f.w < CHIP_MIN_SIDE || f.h < CHIP_MIN_SIDE || !rgbOf(String(f.hex))) continue;
    out.push(f);
  }
  return out;
}

// ── swatches ──────────────────────────────────────────────────────────────────

/** One group's lines, in reading order, with the rectangle it sits beside. */
interface Group { lines: ColorTableLine[]; fill?: ColorTableFill }

/**
 * Each line, top down, joins the chip it is nearest within reach, or the group whose
 * last line it sits directly under (a stack of values runs on below its chip),
 * whichever is closer; a tie goes to the chip. Every other line stays unclaimed.
 */
function groupByFill(lines: ColorTableLine[], fills: ColorTableFill[]): { groups: Group[]; left: ColorTableLine[] } {
  const groups: Group[] = fills.map((fill) => ({ lines: [], fill }));
  const left: ColorTableLine[] = [];
  for (const line of [...lines].sort(readingOrder)) {
    let host: Group | null = null;
    let hostGap = Number.POSITIVE_INFINITY;
    for (const g of groups) {
      const f = g.fill!;
      const d = gap(line, f);
      if (d <= Math.max(NEAR_MIN, NEAR_FACTOR * Math.min(f.w, f.h)) && d < hostGap) { host = g; hostGap = d; }
    }
    for (const g of groups) {
      const last = g.lines[g.lines.length - 1];
      if (!last) continue;
      const below = line.y - (last.y + last.h);
      const across = Math.min(line.x + line.w, last.x + last.w) - Math.max(line.x, last.x);
      const under = below >= -last.h / 2 && below <= GROUP_GAP_LINES * Math.max(last.h, line.h, 1) && across > 0;
      if (under && Math.max(0, below) < hostGap) { host = g; hostGap = Math.max(0, below); }
    }
    if (host) host.lines.push(line);
    else left.push(line);
  }
  return { groups: groups.filter((g) => g.lines.length), left };
}

/** Consecutive lines with no chip: a name line, then its value lines, then the next name. */
function groupByOrder(lines: ColorTableLine[]): Group[] {
  const sorted = [...lines].sort(readingOrder);
  const groups: Group[] = [];
  let current: ColorTableLine[] = [];
  let sawValue = false;
  let prev: ColorTableLine | null = null;
  for (const line of sorted) {
    const isValue = valuesOf(line.text) !== null;
    const far = prev !== null && line.y - (prev.y + prev.h) > GROUP_GAP_LINES * Math.max(prev.h, line.h, 1);
    if (far || (!isValue && sawValue)) {
      if (current.length) groups.push({ lines: current });
      current = [];
      sawValue = false;
    }
    current.push(line);
    sawValue ||= isValue;
    prev = line;
  }
  if (current.length) groups.push({ lines: current });
  return groups;
}

/** One group as a swatch, or null when it states no value, has no name or has no hex. */
function swatchOf(group: Group, page: number): ColorSwatch | null {
  const values: Values[] = [];
  const evidence: string[] = [];
  const names: ColorTableLine[] = [];
  for (const line of group.lines) {
    const v = valuesOf(line.text);
    if (v) { values.push(v); evidence.push(line.text); } else names.push(line);
  }
  if (!values.length) return null;
  const pick = <K extends 'hex' | 'rgb' | 'cmyk' | 'spot'>(key: K): Values[K] | undefined => values.find((v) => v[key] !== undefined)?.[key];
  const hex = pick('hex');
  const rgb = pick('rgb');
  const cmyk = pick('cmyk');
  const fill = group.fill;
  const spot = pick('spot') ?? fill?.source?.spot;

  // The nearest line that is not a value: to the chip when there is one, else to the
  // first value line, where a later line (just above the values) wins a tie.
  const target: Box = fill ?? group.lines.find((l) => valuesOf(l.text))!;
  const byNearness = [...names].sort((a, b) => gap(a, target) - gap(b, target) || b.y - a.y);
  let name: string | null = null;
  for (const line of byNearness) { name = nameOf(line.text); if (name) { evidence.unshift(line.text); break; } }
  if (!name) name = values.map((v) => nameOf(v.rest)).find(Boolean) ?? null;
  if (!name) return null;

  let out: Pick<ColorSwatch, 'hex' | 'hexFrom'>;
  if (hex) out = { hex, hexFrom: 'stated' };
  else if (rgb) out = { hex: toHex(...rgb), hexFrom: 'from-rgb' };
  else if (fill) out = { hex: String(fill.hex).toLowerCase(), hexFrom: 'drawn' };
  else return null;

  const swatch: ColorSwatch = { name, ...out, page };
  if (cmyk) swatch.cmyk = cmyk;
  if (spot) swatch.spot = spot;
  if (fill) {
    if (fill.source) swatch.drawn = { space: fill.source.space, values: [...fill.source.values], ...(fill.source.spot ? { spot: fill.source.spot } : {}) };
    const agrees = agreement(swatch, fill);
    if (agrees !== undefined) swatch.agrees = agrees;
  }
  swatch.evidence = evidence;
  return swatch;
}

/** Whether what the page states matches the chip it sits beside, when both can be compared. */
function agreement(swatch: ColorSwatch, fill: ColorTableFill): boolean | undefined {
  const drawn = fill.source;
  if (swatch.cmyk && drawn && drawn.values.length === 4 && (drawn.space === 'DeviceCMYK' || drawn.space === 'ICCBased')) {
    return swatch.cmyk.every((v, i) => Math.abs(v / 100 - drawn.values[i]!) <= AGREE_CMYK);
  }
  if (swatch.hexFrom !== 'drawn') {
    const a = rgbOf(swatch.hex);
    const b = rgbOf(String(fill.hex));
    if (a && b) return a.every((v, i) => Math.abs(v - b[i]!) <= AGREE_RGB);
  }
  return undefined;
}

const sameValues = (a: ColorSwatch, b: ColorSwatch): boolean =>
  a.hex === b.hex && a.spot === b.spot && JSON.stringify(a.cmyk ?? null) === JSON.stringify(b.cmyk ?? null);

/**
 * Read the colour table from a document's pages (plan 380, rule 4.4). Swatches come
 * back in page order, and on a page in reading order. Never throws.
 */
export function readColorTable(pages: readonly ColorTablePage[]): ColorSwatch[] {
  const out: ColorSwatch[] = [];
  try {
    if (!Array.isArray(pages)) return out;
    for (let p = 0; p < pages.length && p < COLOR_TABLE_MAX_PAGES && out.length < COLOR_TABLE_MAX_SWATCHES; p++) {
      const page = pages[p];
      if (!page || !Number.isSafeInteger(page.page) || page.page < 1 || !Array.isArray(page.lines)) continue;
      const lines = cleanLines(page.lines);
      const { groups, left } = groupByFill(lines, cleanFills(page.fills));
      const found = [...groups, ...groupByOrder(left)]
        .map((g) => ({ g, s: swatchOf(g, page.page) }))
        .filter((x): x is { g: Group; s: ColorSwatch } => x.s !== null)
        .sort((a, b) => readingOrder(a.g.lines[0]!, b.g.lines[0]!))
        .map((x) => x.s);
      for (const swatch of found) {
        if (out.length >= COLOR_TABLE_MAX_SWATCHES) break;
        // The same colour stated twice is one row; two pages that disagree are two.
        if (out.some((s) => s.name.toLowerCase() === swatch.name.toLowerCase() && sameValues(s, swatch))) continue;
        out.push(swatch);
      }
    }
  } catch { /* a page this reader cannot make sense of gives no swatches */ }
  return out;
}
