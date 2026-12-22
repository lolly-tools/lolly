// SPDX-License-Identifier: MPL-2.0
/**
 * Words for chat edits: reading a typed instruction into tokens, comparing words with
 * tolerance for spelling, and finding a colour by name in the active design system.
 */
import { NAMED_COLORS } from './css-color.ts';
import type { ChatColour } from './chat-edits.ts';

/** One word or mark of an instruction, with its place in the text as typed. */
export interface ChatToken {
  /** Folded for matching: lower case, no accents. A quotation is `QUOTED`. */
  t: string;
  start: number;
  end: number;
  /** The words inside the quotation marks, when the token is a quotation. */
  quote?: string;
}

export const QUOTED = '~q~';

export function fold(s: string): string {
  return s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’‘]/g, "'");
}

const TOKEN = /"[^"]*"|“[^”]*”|«[^»]*»|(?<=^|\s)'[^']+'(?=$|[\s,.;!?])|https?:\/\/[^\s"“”]+|#[0-9a-f]{3,8}\b|[^\s,;:"“”]+|[,;:]/giu;

/** Split text into tokens. A hyphen separates words, except in a web address or a number, where it can be a minus sign. */
export function tokenise(src: string): ChatToken[] {
  const out: ChatToken[] = [];
  for (const m of src.matchAll(TOKEN)) {
    const raw = m[0];
    const at = m.index;
    if (/^["“«']/.test(raw) && raw.length > 1 && /["”»']$/.test(raw)) {
      out.push({ t: QUOTED, start: at, end: at + raw.length, quote: raw.slice(1, -1).trim() });
      continue;
    }
    if (/^https?:/i.test(raw)) {
      const url = raw.replace(/[.,!?;)]+$/, '');
      out.push({ t: url.toLowerCase(), start: at, end: at + url.length });
      continue;
    }
    const minus = /^[-–−](\d+(?:\.\d+)?(?:%|°|px|deg)?)[.,!?)]*$/iu.exec(raw);
    if (minus) {
      out.push({ t: `-${fold(minus[1]!)}`, start: at, end: at + 1 + minus[1]!.length });
      continue;
    }
    for (const part of raw.matchAll(/^[^-–—]*\d[^\s]*$|[^-–—]+/gu)) {
      const body = part[0];
      const word = body.replace(/^[("]+/, '').replace(/[)"!?]+$/, '');
      const lead = body.length - body.replace(/^[("]+/, '').length;
      const from = at + part.index + lead;
      const bare = word.replace(/\.+$/, '');
      if (bare) out.push({ t: fold(bare), start: from, end: from + bare.length });
      if (bare && bare.length < word.length) out.push({ t: '.', start: from + bare.length, end: from + word.length });
    }
  }
  return out;
}

const SPELLINGS: Record<string, string> = {
  color: 'colour', colors: 'colour', coloured: 'colour', colored: 'colour', center: 'centre', centered: 'centre', centred: 'centre',
  grey: 'gray', bg: 'background', backdrop: 'background', gridline: 'gridlines',
};

/** One form for a word's common spellings, its plural and its -ise or -ize ending. */
export function stem(word: string): string {
  let w = word.replace(/'s$/, '');
  if (Object.hasOwn(SPELLINGS, w)) return SPELLINGS[w]!;
  if (w.length > 4) w = w.replace(/i[sz](e|es|ed|ing)$/, 'is');
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  return Object.hasOwn(SPELLINGS, w) ? SPELLINGS[w]! : w;
}

/** The same few names are folded for every reading of an instruction, so the results are kept. */
function remembered<T>(work: (s: string) => T): (s: string) => T {
  const seen = new Map<string, T>();
  return s => {
    const known = seen.get(s);
    if (known !== undefined) return known;
    const made = work(s);
    if (seen.size >= 4000) seen.clear();
    if (s.length <= 80) seen.set(s, made);
    return made;
  };
}

/** The words of a name such as `Badge text`, `bullet-1` or `frameText`. */
export const nameWords: (name: string) => readonly string[] = remembered(name =>
  (fold(name.replace(/([a-z])([A-Z])/g, '$1 $2')).match(/[\p{L}\p{N}]+/gu) ?? []).map(stem));

export const compact: (s: string) => string = remembered(s => fold(s).replace(/[^\p{L}\p{N}]+/gu, ''));

/** Edits between two words, where swapping two neighbouring letters counts as one. */
export function editDistance(a: string, b: string, limit = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2]! + 1);
      next.push(d);
    }
    before = row;
    row = next;
  }
  return row[b.length]!;
}

/** How many wrong letters a word of this length may have and still be read. */
export const slack = (length: number): number => (length < 5 ? 0 : length < 8 ? 1 : 2);

/** The entries nearest to `word` within its slack: one when it is clear, several when it is not. */
export function nearest<T>(word: string, entries: readonly T[], nameOf: (entry: T) => string): T[] {
  const limit = slack(word.length);
  if (!limit) return [];
  let best = limit;
  const found: { entry: T; d: number }[] = [];
  for (const entry of entries) {
    const name = nameOf(entry);
    if (name.length < 4) continue;
    const d = editDistance(word, name, limit);
    if (d > limit) continue;
    found.push({ entry, d });
    best = Math.min(best, d);
  }
  // A name one letter further off is still a rival when the best is itself a misspelling.
  return found.filter(f => f.d <= best).map(f => f.entry);
}

export type ColourMatch =
  | { kind: 'one'; colour: string; exact: boolean }
  | { kind: 'many'; colours: ChatColour[] }
  | null;

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/;
const INTENSITY = new Set(['bright', 'vivid', 'pure', 'plain', 'solid']);
const NOT_COLOURS = new Set(['link', 'text', 'transparent']);

const cssHex = (name: string): string | null =>
  Object.hasOwn(NAMED_COLORS, name) && !NOT_COLOURS.has(name) ? `#${NAMED_COLORS[name]!.toString(16).padStart(6, '0')}` : null;

/**
 * A colour by name: the design system's own names first, then CSS names, each exact
 * before misspelt. Two names equally near come back as `many`, for a question.
 * Every word has to belong to the colour, so "sparkle honey rainbow" is no colour.
 */
export function findColour(words: readonly string[], palette: readonly ChatColour[], brandOnly = false): ColourMatch {
  let list = words.filter(w => !['the', 'a', 'an', 'our', 'brand', 'shade', 'of', 'colour', 'color', 'coloured', 'colored'].includes(w));
  if (!list.length || list.length > 4) return null;
  if (list.length === 1 && HEX.test(list[0]!)) {
    const h = list[0]!;
    const hex = h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h;
    const own = palette.find(p => p.value.toLowerCase() === hex);
    return own ? { kind: 'one', colour: own.name, exact: true } : brandOnly ? null : { kind: 'one', colour: hex, exact: true };
  }
  const named = (all: readonly ChatColour[], exact: boolean): ColourMatch => {
    // Two names for one colour are one answer.
    const distinct = all.filter((p, i) => all.findIndex(q => q.value.toLowerCase() === p.value.toLowerCase()) === i);
    if (distinct.length === 1) return { kind: 'one', colour: distinct[0]!.name, exact };
    return distinct.length ? { kind: 'many', colours: distinct } : null;
  };
  const joined = list.map(compact).join('');
  const own = named(palette.filter(p => compact(p.name) === joined), true);
  if (own) return own;
  if (list.length > 1 && INTENSITY.has(list[0]!)) list = list.slice(1);
  const plain = list.map(compact).join('');
  const css = cssHex(plain);
  const cssIn = css ? palette.find(p => p.value.toLowerCase() === css) : undefined;
  const stems = list.map(stem);
  const part = named(palette.filter(p => { const n = nameWords(p.name); return stems.every(w => n.includes(w)); }), true);
  if (cssIn) return { kind: 'one', colour: cssIn.name, exact: true };
  if (part) return part;
  if (css) return brandOnly ? null : { kind: 'one', colour: css, exact: true };
  const cssNames: ChatColour[] = brandOnly ? [] : Object.keys(NAMED_COLORS).filter(n => cssHex(n)).map(n => ({ name: cssHex(n)!, value: cssHex(n)!, spoken: n }));
  return named(nearest(plain, [...palette, ...cssNames], p => compact(p.spoken ?? p.name)), false);
}

/** Words that carry no meaning of their own beside a name. */
export const FILLER = new Set(['the', 'a', 'an', 'my', 'our', 'your', 'its', 'layer', 'layers', 'please', 'of', 'just']);
export const PRONOUNS = new Set(['it', 'this', 'that', 'them', 'these', 'those', 'selection', 'selected', 'this one', 'that one', 'selected one', 'selected layer', 'this layer', 'current one', 'current selection']);

const GROUPS: readonly (readonly string[])[] = [
  ['title', 'heading', 'headline', 'header'],
  ['subtitle', 'subhead', 'subheading', 'subheader', 'tagline', 'strapline'],
  ['photo', 'picture', 'image', 'pic', 'photograph'],
  ['button', 'cta'],
  ['background'],
  ['logo', 'logotype'],
  ['caption'], ['footer'], ['chart', 'graph'], ['video'], ['icon'], ['badge'], ['body', 'paragraph'], ['date'], ['quote'], ['name'],
];
const CANON = new Map(GROUPS.flatMap(g => g.map(w => [w, g[0]!] as const)));

/** One word for the names people use for the same part of a piece. */
export const canon = (word: string): string => CANON.get(stem(word)) ?? stem(word);
/** Whether a word is a usual name for a part of a piece, present here or not. */
export const isPartNoun = (word: string): boolean => CANON.has(stem(word));

/** Closing and opening courtesies, which say nothing about the change. */
export function stripCourtesy(src: string): string {
  let s = src.trim();
  const lead = /^(?:(?:hey|hi|ok|okay|now|so|then|please|kindly|just|lolly|and)\b[\s,]*|(?:can|could|would|will) (?:you|we)(?: please)?(?: just)?\s+|(?:i(?:'d| would|’d) (?:like|love|prefer)(?: you)?(?: to)?|i (?:want|need)(?: you)?(?: to)?|let(?:'s|’s| us|s))\s+)/i;
  for (let n = 0; n < 5; n++) {
    const next = s.replace(lead, '');
    if (next === s) break;
    s = next;
  }
  // "can the venue be blue"
  s = s.replace(/^(?:can|could) (?=(?:the|my|our|it|this|that) .*\bbe\b)/i, '');
  return s.replace(/[\s,]*\b(?:please|thanks|thank you|cheers)\b[\s.!?]*$/i, '').trim();
}

const QUESTION = /^(?:how|what|what's|whats|why|where|where's|when|who|which|whose|is|are|am|do|does|did|can i|could i|may i|should|would it|will it|has|have you|tell me|explain|help)\b/;

/** A question belongs to the guides, not to the piece. */
export function isQuestion(src: string): boolean {
  const s = fold(src.trim());
  return QUESTION.test(s) || (/\?\s*$/.test(s) && !/^(?:please |hey |ok(?:ay)? )?(?:can|could|would|will) (?:you|we)\b/.test(s));
}

/** A real day as `2026-06-03`: 31 February is not one. */
export function isDate(s: string): boolean {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : null;
  return !!day && !Number.isNaN(day.getTime()) && day.toISOString().startsWith(s);
}

export const say = (tokens: readonly ChatToken[]): string => tokens.map(k => k.t).join(' ');

/** The words exactly as typed, without the quotation marks around them. */
export function wordsOf(src: string, tokens: readonly ChatToken[]): string {
  if (!tokens.length) return '';
  if (tokens.length === 1 && tokens[0]!.quote !== undefined) return tokens[0]!.quote;
  return src.slice(tokens[0]!.start, tokens.at(-1)!.end).trim();
}
