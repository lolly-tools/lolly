// SPDX-License-Identifier: MPL-2.0
/**
 * Translation drafts (plan 439): what must come through a translation unchanged, a check
 * of what came back, and the record of which drafts a person has read.
 *
 * A translator is a function a shell passes in; this module holds no model and makes no
 * request. Each line goes through on its own, because a translator may join lines. The
 * plain line is tried first: a name left in place gives a better sentence. When a link, a
 * placeholder or a name was changed, a second try puts numbered marks in their place, and
 * whatever is still missing after that is reported.
 *
 * A record is kept for each translated row. A field counts as a draft while its text is
 * exactly what the machine wrote and nobody has accepted that text. Editing the text or
 * accepting the draft ends that.
 *
 * Pure: no DOM, no storage, no network, no clock.
 */

export type Translate = (line: string) => Promise<string>;

export type TranslationIssueCode = 'missing-link' | 'missing-placeholder' | 'missing-name' | 'numbers' | 'too-long' | 'empty';
export interface TranslationIssue {
  code: TranslationIssueCode;
  /** The piece of source text that is missing, or the numbers of the source. */
  text?: string;
  /** For `too-long`: the limit and the length. */
  max?: number;
  length?: number;
}

/** One field of a translated row. `draft` is absent until a machine wrote one. */
export interface TranslationField {
  source: string;
  draft?: string;
  /** The text a person accepted. A later edit is checked again. */
  accepted?: string;
  /** The text a translator's file was written with, or last brought back. */
  sent?: string;
}
export interface TranslationRecordV1 {
  v: 1;
  /** Pairs a row with its lines in a translator's file. Unique within a batch. */
  id: string;
  from: string;
  to: string;
  fields: Record<string, TranslationField>;
}

type HeldKind = 'link' | 'placeholder' | 'name';
interface Held { index: number; text: string; kind: HeldKind }

const LINK = /(?:https?:\/\/|www\.)[^\s<>"'“”]+[^\s<>"'“”.,;:!?)\]]|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+|(?<![\p{L}\p{N}_@#])[@#][\p{L}\p{N}_][\p{L}\p{N}_.-]*[\p{L}\p{N}_]/gu;
const PLACEHOLDER = /\{\{\{?[^{}\n]+\}?\}\}|\$\{[^{}\n]+\}|\{[\p{L}\p{N}_.-]+\}|%(?:\d+\$)?[sd@]|<\/?[A-Za-z][^<>\n]*>/gu;
const WORD = /[\p{L}\p{N}_]/u;

/** The pieces of a text that a translation has to keep, in order and without overlap. */
function heldPieces(text: string, names: readonly string[]): Held[] {
  const found: Held[] = [];
  for (const match of text.matchAll(PLACEHOLDER)) found.push({ index: match.index, text: match[0], kind: 'placeholder' });
  for (const match of text.matchAll(LINK)) found.push({ index: match.index, text: match[0], kind: 'link' });
  for (const name of new Set(names)) {
    if (!name.trim()) continue;
    for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + name.length)) {
      const before = [...text.slice(0, at)].at(-1) ?? '';
      const after = [...text.slice(at + name.length)][0] ?? '';
      if (WORD.test(name[0]!) && WORD.test(before)) continue;
      if (WORD.test(name.at(-1)!) && WORD.test(after)) continue;
      found.push({ index: at, text: name, kind: 'name' });
    }
  }
  found.sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  let end = 0;
  return found.filter(piece => {
    if (piece.index < end) return false;
    end = piece.index + piece.text.length;
    return true;
  });
}

function count(text: string, piece: string): number {
  return text.split(piece).length - 1;
}

/**
 * Pieces the translation has fewer of than the source, each reported once. A name has to
 * appear once only: a sentence may say "she" where the source repeats the name.
 */
function missing(text: string, held: readonly Held[]): Held[] {
  const seen = new Map<string, { piece: Held; n: number }>();
  for (const piece of held) {
    const entry = seen.get(piece.text);
    if (entry) entry.n += piece.kind === 'name' ? 0 : 1;
    else seen.set(piece.text, { piece, n: 1 });
  }
  return [...seen.values()].filter(({ piece, n }) => count(text, piece.text) < n).map(({ piece }) => piece);
}

const mark = (n: number): string => `⟦${n}⟧`;

function withMarks(line: string, held: readonly Held[]): string {
  let out = '';
  let at = 0;
  held.forEach((piece, n) => {
    out += line.slice(at, piece.index) + mark(n);
    at = piece.index + piece.text.length;
  });
  return out + line.slice(at);
}

/** The text with every mark put back, or null when a mark was lost, repeated or altered. */
function withoutMarks(text: string, held: readonly Held[]): string | null {
  const seen = new Set<number>();
  let clean = true;
  const out = text.replace(/⟦\s*(\d+)\s*⟧/gu, (whole, digits: string) => {
    const n = Number(digits);
    const piece = held[n];
    if (!piece || seen.has(n)) { clean = false; return whole; }
    seen.add(n);
    return piece.text;
  });
  return clean && seen.size === held.length && !/[⟦⟧]/u.test(out) ? out : null;
}

async function translateLine(line: string, translate: Translate, names: readonly string[]): Promise<string> {
  const body = line.trim();
  if (!/\p{L}/u.test(body)) return line;
  const held = heldPieces(body, names);
  // Nothing but links, names and punctuation: there are no words to translate.
  if (held.length && !/\p{L}/u.test(withMarks(body, held))) return line;
  const lead = line.slice(0, line.length - line.trimStart().length);
  const tail = line.slice(line.trimEnd().length);
  const plain = (await translate(body)).trim();
  if (!held.length || !missing(plain, held).length) return lead + plain + tail;
  // Marks are only useful when the source has none of its own.
  const marked = /[⟦⟧]/u.test(body) ? null : withoutMarks((await translate(withMarks(body, held))).trim(), held);
  return lead + (marked ?? plain) + tail;
}

/** Translates a text line by line and keeps its line breaks. */
export async function draftTranslation(text: string, translate: Translate, opts: { names?: readonly string[] } = {}): Promise<string> {
  const out: string[] = [];
  for (const part of text.split(/(\r?\n)/)) out.push(/^\r?\n$/.test(part) ? part : await translateLine(part, translate, opts.names ?? []));
  return out.join('');
}

/** Every number as plain digits: grouping, decimal marks and native digits make no difference. */
function numbersOf(text: string): string[] {
  const latin = text.replace(/[^\P{Nd}0-9]/gu, digit => {
    // Decimal digits sit in runs of ten that start at the zero.
    const code = digit.codePointAt(0)!;
    let zero = code;
    while (code - zero < 9 && /\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero--;
    return String(code - zero);
  });
  return (latin.match(/\d+(?:[.,'’\u00a0\u202f\u066b\u066c]\d+)*/gu) ?? []).map(n => n.replace(/\D/g, '')).sort();
}

/** What a reviewer should look at in a translation. An empty list is not approval of its wording. */
export function checkTranslation(
  source: string, text: string, opts: { names?: readonly string[]; maxLength?: number } = {},
): TranslationIssue[] {
  if (!text.trim()) return source.trim() ? [{ code: 'empty' }] : [];
  const held = heldPieces(source, opts.names ?? []);
  const issues: TranslationIssue[] = missing(text, held).map(piece => ({ code: `missing-${piece.kind}` as const, text: piece.text }));
  // Digits inside a link, a placeholder or a name are covered above.
  const strip = (value: string): string => held.reduce((left, piece) => left.replace(piece.text, ' '), value);
  const wanted = numbersOf(strip(source));
  if (wanted.join(' ') !== numbersOf(strip(text)).join(' ')) issues.push({ code: 'numbers', text: wanted.join(', ') });
  const length = [...text].length;
  if (opts.maxLength !== undefined && length > opts.maxLength) issues.push({ code: 'too-long', max: opts.maxLength, length });
  return issues;
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

/** Reads a stored record. Anything that is not one gives null. */
export function readTranslationRecord(value: unknown): TranslationRecordV1 | null {
  if (!isRecord(value) || value.v !== 1 || !isRecord(value.fields)) return null;
  const { id, from, to } = value;
  if (typeof id !== 'string' || !id || typeof from !== 'string' || typeof to !== 'string') return null;
  const fields: [string, TranslationField][] = [];
  for (const [key, field] of Object.entries(value.fields)) {
    if (!isRecord(field) || typeof field.source !== 'string') return null;
    fields.push([key, {
      source: field.source,
      ...(typeof field.draft === 'string' ? { draft: field.draft } : {}),
      ...(typeof field.accepted === 'string' ? { accepted: field.accepted } : {}),
      ...(typeof field.sent === 'string' ? { sent: field.sent } : {}),
    }]);
  }
  return { v: 1, id, from, to, fields: Object.fromEntries(fields) };
}

export type TranslationFieldState = 'untranslated' | 'draft' | 'reviewed';

/** The state of one field, from its record and the text the row holds now. */
export function translationFieldState(field: TranslationField, current: string): TranslationFieldState {
  if (field.accepted !== undefined) return 'reviewed';
  if (field.draft !== undefined && current === field.draft) return 'draft';
  return current === field.source ? 'untranslated' : 'reviewed';
}

/** The record with the given texts accepted as they stand. */
export function acceptTranslation(record: TranslationRecordV1, texts: ReadonlyMap<string, string>): TranslationRecordV1 {
  return {
    ...record,
    fields: Object.fromEntries(Object.entries(record.fields).map(([key, field]) => [key, texts.has(key) ? { ...field, accepted: texts.get(key)! } : field])),
  };
}
