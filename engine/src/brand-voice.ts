// SPDX-License-Identifier: MPL-2.0
/**
 * Brand voice (plan 440): how a design system writes, and a check of a piece of text
 * against that record.
 *
 * The record is `$extensions["com.suse.lolly"].voice` on the token document, beside
 * `brandSystem`, `communications` and `sizeSets`. It is not a token: no token path
 * resolves to it, so a reader that does not know the key ignores it, and a preview or a
 * baked cover that is keyed by resolved tokens is unaffected by an edit.
 *
 * Every finding is a suggestion with a range and, where the record states one, a
 * replacement. Nothing here decides whether a piece may be exported.
 *
 * Matching is by whole word, on text folded for case, canonical form, whitespace,
 * apostrophes and hyphens, with every folded unit mapped back to the original. A script
 * written without spaces has no letter boundary to look for, so there the host's word
 * segmenter answers. Web addresses, email addresses, handles, hashtags, file names, code
 * and template placeholders are never matched.
 *
 * Pure: no DOM, no storage, no network, no model.
 */
import { TOKEN_EXT } from './token-ext.ts';

/** Write `use` where somebody wrote one of `instead`. */
export interface VoiceTermV1 { use: string; instead: string[]; reason?: string }
/** A word or phrase to leave out, with what to write in its place when there is one. */
export interface VoiceAvoidV1 { text: string; replace?: string; reason?: string }
export interface BrandVoiceV1 {
  terms?: VoiceTermV1[];
  avoid?: VoiceAvoidV1[];
  /** Names, written exactly as they are to appear. */
  names?: string[];
  maxSentenceWords?: number;
  /** Short passages that show how the brand writes. */
  examples?: string[];
}

export interface BrandVoiceProblem { pointer: string; message: string }
export type BrandVoiceReading =
  | { state: 'absent'; voice: null; problems: [] }
  | { state: 'readable'; voice: BrandVoiceV1; problems: [] }
  | { state: 'unreadable'; voice: null; problems: BrandVoiceProblem[] };

export const VOICE_LIMITS = {
  rows: 500, instead: 20, phrase: 120, reason: 200, examples: 12, example: 500, minSentence: 5, maxSentence: 100,
} as const;

export const VOICE_CODES = ['voice.term', 'voice.avoid', 'voice.name', 'voice.sentence'] as const;
export type VoiceCode = (typeof VOICE_CODES)[number];

/** The English sentence for each message key. A shell translates by key. */
export const VOICE_MESSAGES = {
  replace: 'Write “{use}”, not “{found}”.',
  avoid: 'Avoid “{found}”.',
  sentence: 'This sentence has {count} words. The limit is {max}.',
} as const;
export type VoiceMessageKey = keyof typeof VOICE_MESSAGES;

export interface VoiceFinding {
  code: VoiceCode;
  /** UTF-16 range in the text that was checked. */
  index: number;
  length: number;
  found: string;
  messageKey: VoiceMessageKey;
  params: Record<string, string | number>;
  /** The text to put in the range. Absent when there is nothing to offer. */
  replacement?: string;
  /** The design system's own words about why. */
  reason?: string;
}

// ── Reading the record ───────────────────────────────────────────────────────

type Rec = Record<string, unknown>;
const record = (value: unknown): value is Rec => !!value && typeof value === 'object' && !Array.isArray(value);
const MAX_PROBLEMS = 50;

/** Reads a record whole: one invalid row refuses it, so a check never runs on part of a voice. */
export function brandVoiceReading(value: unknown): BrandVoiceReading {
  if (value === undefined) return { state: 'absent', voice: null, problems: [] };
  const problems: BrandVoiceProblem[] = [];
  const fail = (pointer: string, message: string): void => { if (problems.length < MAX_PROBLEMS) problems.push({ pointer, message }); };
  const phrase = (raw: unknown, pointer: string, max: number, optional = false): string | undefined => {
    if (raw === undefined && optional) return undefined;
    if (typeof raw !== 'string' || !raw.trim()) { fail(pointer, 'Expected some text.'); return undefined; }
    if ([...raw].length > max) { fail(pointer, `Expected at most ${max} characters.`); return undefined; }
    return raw.trim();
  };
  const list = (raw: unknown, pointer: string, max: number): unknown[] => {
    if (raw === undefined) return [];
    if (!Array.isArray(raw)) { fail(pointer, 'Expected a list.'); return []; }
    if (raw.length > max) { fail(pointer, `Expected at most ${max} entries.`); return []; }
    return raw;
  };
  if (!record(value)) return { state: 'unreadable', voice: null, problems: [{ pointer: '/voice', message: 'Expected a voice record.' }] };

  const terms = list(value.terms, '/voice/terms', VOICE_LIMITS.rows).map((raw, i): VoiceTermV1 => {
    const at = `/voice/terms/${i}`;
    if (!record(raw)) { fail(at, 'Expected a preferred term.'); return { use: '', instead: [] }; }
    const instead = list(raw.instead, `${at}/instead`, VOICE_LIMITS.instead);
    if (!instead.length) fail(`${at}/instead`, 'Expected at least one word or phrase to replace.');
    const reason = phrase(raw.reason, `${at}/reason`, VOICE_LIMITS.reason, true);
    return {
      use: phrase(raw.use, `${at}/use`, VOICE_LIMITS.phrase) ?? '',
      instead: instead.map((item, j) => phrase(item, `${at}/instead/${j}`, VOICE_LIMITS.phrase) ?? ''),
      ...(reason ? { reason } : {}),
    };
  });
  const avoid = list(value.avoid, '/voice/avoid', VOICE_LIMITS.rows).map((raw, i): VoiceAvoidV1 => {
    const at = `/voice/avoid/${i}`;
    if (!record(raw)) { fail(at, 'Expected a word to avoid.'); return { text: '' }; }
    const replace = phrase(raw.replace, `${at}/replace`, VOICE_LIMITS.phrase, true);
    const reason = phrase(raw.reason, `${at}/reason`, VOICE_LIMITS.reason, true);
    return {
      text: phrase(raw.text, `${at}/text`, VOICE_LIMITS.phrase) ?? '',
      ...(replace ? { replace } : {}), ...(reason ? { reason } : {}),
    };
  });
  const names = list(value.names, '/voice/names', VOICE_LIMITS.rows).map((raw, i) => phrase(raw, `/voice/names/${i}`, VOICE_LIMITS.phrase) ?? '');
  const examples = list(value.examples, '/voice/examples', VOICE_LIMITS.examples).map((raw, i) => phrase(raw, `/voice/examples/${i}`, VOICE_LIMITS.example) ?? '');
  const max = value.maxSentenceWords;
  if (max !== undefined && !(Number.isInteger(max) && (max as number) >= VOICE_LIMITS.minSentence && (max as number) <= VOICE_LIMITS.maxSentence)) {
    fail('/voice/maxSentenceWords', `Expected a whole number from ${VOICE_LIMITS.minSentence} to ${VOICE_LIMITS.maxSentence}.`);
  }
  if (problems.length) return { state: 'unreadable', voice: null, problems };
  const voice = compactVoice({ terms, avoid, names, examples, ...(max !== undefined ? { maxSentenceWords: max as number } : {}) });
  return voice ? { state: 'readable', voice, problems: [] } : { state: 'absent', voice: null, problems: [] };
}

/** The record without its empty parts, or null when it states nothing. */
export function compactVoice(voice: BrandVoiceV1): BrandVoiceV1 | null {
  const out: BrandVoiceV1 = {
    ...(voice.terms?.length ? { terms: voice.terms } : {}),
    ...(voice.avoid?.length ? { avoid: voice.avoid } : {}),
    ...(voice.names?.length ? { names: voice.names } : {}),
    ...(voice.maxSentenceWords !== undefined ? { maxSentenceWords: voice.maxSentenceWords } : {}),
    ...(voice.examples?.length ? { examples: voice.examples } : {}),
  };
  return Object.keys(out).length ? out : null;
}

export function brandVoiceOf(doc: unknown): BrandVoiceReading {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return brandVoiceReading(record(ext) ? ext.voice : undefined);
}

/**
 * A copy of `doc` that holds `voice`. Every other key stays as it was. A voice that states
 * nothing takes the key away, along with an extension record left empty by that.
 */
export function withBrandVoice(doc: unknown, voice: BrandVoiceV1 | null): Rec {
  const next = structuredClone(record(doc) ? doc : {}) as Rec;
  const extensions = record(next.$extensions) ? next.$extensions : {};
  const vendor = record(extensions[TOKEN_EXT]) ? extensions[TOKEN_EXT] : {};
  const kept = voice ? compactVoice(voice) : null;
  if (kept) {
    const reading = brandVoiceReading(kept);
    if (reading.state === 'unreadable') throw new Error(reading.problems[0]!.message);
    next.$extensions = { ...extensions, [TOKEN_EXT]: { ...vendor, voice: structuredClone(kept) } };
    return next;
  }
  if (!Object.hasOwn(vendor, 'voice')) return next;
  delete vendor.voice;
  if (!Object.keys(vendor).length) delete extensions[TOKEN_EXT];
  if (!Object.keys(extensions).length) delete next.$extensions;
  return next;
}

// ── Folding ──────────────────────────────────────────────────────────────────

interface Folded { text: string; start: number[]; end: number[] }

const plainMarks = (s: string): string => s
  .replace(/[\u2018\u2019\u02BC\uFF07]/g, "'")
  .replace(/[\u2010\u2011]/g, '-');

/** Case kept, everything else that two spellings of one word may differ in made equal. */
const strictForm = (s: string): string => plainMarks(s.normalize('NFC')).replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();

/** The folded text, with the original range each folded unit came from. */
function fold(source: string): Folded {
  let text = '';
  const start: number[] = [], end: number[] = [];
  let space = false;
  for (const match of source.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const at = match.index, raw = match[0];
    if (raw === '\u00AD') continue;
    if (/^\s$/u.test(raw)) {
      if (space) { end[end.length - 1] = at + raw.length; continue; }
      space = true;
      text += ' '; start.push(at); end.push(at + raw.length);
      continue;
    }
    space = false;
    const unit = plainMarks(raw.normalize('NFC').toLowerCase()).replace(/ς/g, 'σ');
    text += unit;
    for (let i = 0; i < unit.length; i++) { start.push(at); end.push(at + raw.length); }
  }
  return { text, start, end };
}

// ── Where a word starts and ends ─────────────────────────────────────────────

const WORD = /[\p{L}\p{N}\p{M}_]/u;
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u30FC\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const KATAKANA = /[\p{Script=Katakana}\u30FC]/u;
const HANGUL = /\p{Script=Hangul}/u;
/** Korean writes a particle against the word before it, so a word with one is still that word. */
const PARTICLES: ReadonlySet<string> = new Set([
  '은', '는', '이', '가', '을', '를', '의', '에', '와', '과', '도', '만', '로', '으로', '에서', '에게', '까지', '부터', '처럼', '보다', '이나', '나', '랑', '이랑',
]);

const before = (s: string, i: number): string => {
  if (i <= 0) return '';
  const low = s.charCodeAt(i - 1);
  return low >= 0xdc00 && low <= 0xdfff && i > 1 ? s.slice(i - 2, i) : s[i - 1]!;
};
const after = (s: string, i: number): string => (i < s.length ? String.fromCodePoint(s.codePointAt(i)!) : '');

/** One text, prepared once and then searched for every phrase. */
class Page {
  readonly folded: Folded;
  readonly skip: Array<[number, number]>;
  #breaks: Set<number> | null | undefined;
  #sentences: Array<[number, number]> | undefined;
  readonly source: string;
  constructor(source: string) {
    this.source = source;
    this.folded = fold(source);
    this.skip = skipped(source);
  }

  /** Word breaks from the host's segmenter, or null where there is none and any position counts. */
  #breakAt(offset: number): boolean {
    if (this.#breaks === undefined) {
      this.#breaks = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
        ? new Set([...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(this.source)].map(s => s.index).concat(this.source.length))
        : null;
    }
    return this.#breaks === null || this.#breaks.has(offset);
  }

  #edge(inside: string, outside: string, offset: number): boolean {
    if (!outside || !WORD.test(inside) || !WORD.test(outside)) return true;
    const a = UNSPACED.test(inside), b = UNSPACED.test(outside);
    if (a !== b) return true;
    if (!a) return false;
    return KATAKANA.test(inside) && KATAKANA.test(outside) ? false : this.#breakAt(offset);
  }

  #whole(from: number, to: number, name: boolean): boolean {
    const { text, start, end } = this.folded;
    const previous = before(text, from), first = after(text, from);
    if (previous === '-' && !name && WORD.test(before(text, from - 1))) return false;
    if (!this.#edge(first, previous, start[from]!)) return false;
    const next = after(text, to), last = before(text, to);
    if (next === '-' && !name && WORD.test(after(text, to + 1))) return false;
    if (next === "'" && WORD.test(after(text, to + 1))) {
      // A name keeps its spelling in the possessive. For other words that is a longer word.
      return name && after(text, to + 1) === 's' && !WORD.test(after(text, to + 2));
    }
    if (HANGUL.test(next)) {
      let run = to;
      while (run < text.length && HANGUL.test(text[run]!)) run++;
      return !WORD.test(after(text, run)) && PARTICLES.has(text.slice(to, run));
    }
    return this.#edge(last, next, end[to - 1]!);
  }

  /** Every whole-word occurrence of an already folded phrase, as original ranges. */
  matches(phrase: string, name = false): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    if (!phrase) return out;
    const { text, start, end } = this.folded;
    for (let i = text.indexOf(phrase); i >= 0; i = text.indexOf(phrase, i + 1)) {
      if (!this.#whole(i, i + phrase.length, name)) continue;
      const range: [number, number] = [start[i]!, end[i + phrase.length - 1]!];
      if (!this.skip.some(([a, b]) => range[0] < b && range[1] > a)) out.push(range);
    }
    return out;
  }

  sentences(): Array<[number, number]> {
    this.#sentences ??= sentenceRanges(this.source);
    return this.#sentences;
  }

  /** A heading set in capitals says nothing about how a name is spelled. */
  inCapitals(index: number): boolean {
    const range = this.sentences().find(([a, b]) => index >= a && index < b);
    return !!range && !/\p{Ll}/u.test(this.source.slice(...range));
  }

  startsSentence(index: number): boolean {
    const from = Math.max(0, index - 40);
    const lead = this.source.slice(from, index).replace(/[\s"'“”‘’«»([*_•·>-]+$/u, gap => (/[\n\r]/.test(gap) ? '\n' : /\s/.test(gap) ? ' ' : ''));
    if (!lead.trim()) return from === 0 || /[\n\r]/.test(lead);
    return /\n$/.test(lead) || /[.!?…:]\s$/u.test(lead) || /[。！？]\s?$/u.test(lead);
  }
}

/** Parts of the text that are addresses, handles, code or placeholders, not writing. */
function skipped(source: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const add = (from: number, token: string): void => { out.push([from, from + token.length]); };
  const read = (from: number, token: string): void => {
    if (
      token.includes('://') || /^[("'“‘<[]*(?:www\.|mailto:|tel:|[@#/~]|\.\.?\/)/iu.test(token)
      || /[^@]@[^@]/u.test(token) || (token.match(/\//g)?.length ?? 0) > 1
      || /^[("'“‘<[]*(?:[\p{L}\p{N}_-]+\.)+\p{L}{2,}(?:[/:?#]|[^\p{L}\p{N}]*$)/u.test(token)
    ) add(from, token);
  };
  for (const { 0: token, index } of source.matchAll(/\S+/gu)) {
    if (!UNSPACED.test(token)) { read(index, token); continue; }
    // Text without spaces runs straight on from an address, so only its ASCII part is read.
    for (const run of token.matchAll(/[!-~]+/g)) read(index + run.index, run[0]);
  }
  for (const { 0: token, index } of source.matchAll(/`[^`\n]*`|\{[^{}\n]*\}/g)) add(index, token);
  return out;
}

/** Sentences: ended by a stop with a space after, a full-width stop or a line break. */
function sentenceRanges(source: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const push = (from: number, to: number): void => {
    const text = source.slice(from, to), lead = text.length - text.trimStart().length;
    if (text.trim()) out.push([from + lead, from + text.trimEnd().length]);
  };
  let from = 0;
  for (const match of source.matchAll(/[\n\r]+|[。！？]+[”’」』）)]*|[.!?…؟।]+["'”’»)\]]*(?=\s|$)/gu)) {
    const to = match.index + match[0].length;
    // A stop before a lower-case word ends an abbreviation, not a sentence.
    if (match[0].startsWith('.') && /^\s+\p{Ll}/u.test(source.slice(to, to + 8))) continue;
    push(from, to);
    from = to;
  }
  push(from, source.length);
  return out;
}

function wordCount(text: string): number {
  let count = 0;
  for (const { 0: token } of text.matchAll(/\S+/gu)) {
    if (!/[\p{L}\p{N}]/u.test(token)) continue;
    if (UNSPACED.test(token) && typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      for (const part of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(token)) if (part.isWordLike) count++;
    } else count++;
  }
  return count;
}

// ── Checking ─────────────────────────────────────────────────────────────────

const upperFirst = (s: string): string => {
  const first = after(s, 0);
  return first.toUpperCase() + s.slice(first.length);
};
const isLower = (s: string): boolean => s === s.toLowerCase();
const startsUpper = (s: string): boolean => { const c = after(s, 0); return c !== c.toLowerCase(); };

/** The replacement in the case the text was written in. A replacement with capitals of its own keeps them. */
function inCaseOf(found: string, asked: string, use: string, capitals: boolean): string {
  if (capitals && found === found.toUpperCase() && !isLower(found)) return use.toUpperCase();
  if (!isLower(use) || !startsUpper(found) || startsUpper(asked)) return use;
  const words = found.split(/\s+/);
  return words.length > 1 && words.every(startsUpper) ? use.split(' ').map(upperFirst).join(' ') : upperFirst(use);
}

interface Phrase { folded: string; asked: string; code: VoiceCode; use?: string; reason?: string; caseOnly: boolean; rank: number }
interface Compiled { phrases: Phrase[]; names: Map<string, Set<string>>; uses: string[]; max?: number }

const compiled = new WeakMap<BrandVoiceV1, Compiled>();
const foldedForm = (s: string): string => fold(s.trim()).text;

function compile(voice: BrandVoiceV1): Compiled {
  const known = compiled.get(voice);
  if (known) return known;
  const phrases: Phrase[] = [];
  const add = (asked: string, code: VoiceCode, rank: number, use?: string, reason?: string): void => {
    const folded = foldedForm(asked);
    const same = use !== undefined && strictForm(use) === strictForm(asked);
    if (folded && !same) phrases.push({ folded, asked, code, rank, caseOnly: use !== undefined && foldedForm(use) === folded, ...(use ? { use } : {}), ...(reason ? { reason } : {}) });
  };
  for (const term of voice.terms ?? []) for (const asked of term.instead) add(asked, 'voice.term', 1, term.use, term.reason);
  for (const word of voice.avoid ?? []) add(word.text, 'voice.avoid', 2, word.replace, word.reason);
  const names = new Map<string, Set<string>>();
  for (const name of voice.names ?? []) {
    const folded = foldedForm(name);
    names.set(folded, (names.get(folded) ?? new Set()).add(name));
  }
  const result: Compiled = { phrases, names, uses: (voice.terms ?? []).map(term => foldedForm(term.use)), ...(voice.maxSentenceWords ? { max: voice.maxSentenceWords } : {}) };
  compiled.set(voice, result);
  return result;
}

const MAX_FINDINGS = 200;

/** Where `text` differs from `voice`, in reading order. Rules that meet on the same words give one finding: the longest match. */
export function checkBrandVoice(text: string, voice: BrandVoiceV1 | null | undefined): VoiceFinding[] {
  if (!voice || !text.trim()) return [];
  const { phrases, names, uses, max } = compile(voice);
  const page = new Page(text);
  type Hit = VoiceFinding & { rank: number };
  const hits: Hit[] = [];
  const nameRanges: Array<[number, number]> = [];

  for (const [folded, spellings] of names) {
    for (const [from, to] of page.matches(folded, true)) {
      nameRanges.push([from, to]);
      const found = text.slice(from, to), written = strictForm(found);
      const accepted = [...spellings].some(name => strictForm(name) === written
        || (page.startsSentence(from) && strictForm(upperFirst(name)) === written));
      if (accepted || page.inCapitals(from)) continue;
      const use = [...spellings][0]!;
      hits.push({ code: 'voice.name', index: from, length: to - from, found, messageKey: 'replace', params: { use, found }, replacement: use, rank: 0 });
    }
  }

  // Words inside an approved phrase or a name are part of that phrase, not a use of their own.
  const useRanges = uses.flatMap(use => page.matches(use));
  const covered = (from: number, to: number, caseOnly: boolean): boolean =>
    (!caseOnly && useRanges.some(([a, b]) => a <= from && b >= to))
    || nameRanges.some(([a, b]) => a <= from && b >= to && b - a > to - from);

  for (const phrase of phrases) {
    for (const [from, to] of page.matches(phrase.folded)) {
      if (covered(from, to, phrase.caseOnly)) continue;
      const found = text.slice(from, to), capitals = page.inCapitals(from);
      if (phrase.caseOnly) {
        if (strictForm(found) !== strictForm(phrase.asked) || capitals) continue;
        if (page.startsSentence(from) && strictForm(upperFirst(phrase.use!)) === strictForm(found)) continue;
      }
      const use = phrase.use === undefined ? undefined : phrase.caseOnly ? phrase.use : inCaseOf(found, phrase.asked, phrase.use, capitals);
      hits.push({
        code: phrase.code, index: from, length: to - from, found, rank: phrase.rank,
        ...(use === undefined ? { messageKey: 'avoid', params: { found } } : { messageKey: 'replace', params: { use, found }, replacement: use }),
        ...(phrase.reason ? { reason: phrase.reason } : {}),
      });
    }
  }

  hits.sort((a, b) => b.length - a.length || a.rank - b.rank || a.index - b.index);
  const kept: Hit[] = [];
  for (const hit of hits) if (!kept.some(k => hit.index < k.index + k.length && hit.index + hit.length > k.index)) kept.push(hit);
  const out: VoiceFinding[] = kept.map(({ rank: _rank, ...finding }) => finding);

  if (max) {
    for (const [from, to] of page.sentences()) {
      const found = text.slice(from, to), count = wordCount(found);
      if (count > max) out.push({ code: 'voice.sentence', index: from, length: to - from, found, messageKey: 'sentence', params: { count, max } });
    }
  }
  return out.sort((a, b) => a.index - b.index || a.length - b.length).slice(0, MAX_FINDINGS);
}

/** The parts of an input or block field declaration that say whether a person writes prose there. */
export interface VoiceInputSpec { type?: unknown; pattern?: unknown; display?: unknown; dataSource?: unknown; tableEditor?: unknown; sharePrivacy?: unknown; bindToProfile?: unknown; default?: unknown }

/**
 * Whether an input's value is writing to check. Sample text the tool opened with is not the
 * person's, a field with a pattern, a table or a file behind it holds data, and a name or an
 * address belongs to somebody. Markup and code are told apart by their punctuation.
 */
export function voiceReads(spec: VoiceInputSpec, value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim() || value === spec.default) return false;
  if (spec.type !== undefined && spec.type !== 'text' && spec.type !== 'longtext') return false;
  if (spec.pattern || spec.display || spec.dataSource || spec.tableEditor || spec.bindToProfile || spec.sharePrivacy) return false;
  return !/^\s*[{[<]|=>|<\/|[;{}][ \t]*(?:\n|$)/.test(value);
}

/** The finding as an English sentence, followed by the design system's reason. */
export function voiceMessage(finding: Pick<VoiceFinding, 'messageKey' | 'params' | 'reason'>): string {
  const line = VOICE_MESSAGES[finding.messageKey].replace(/\{(\w+)\}/g, (_, key: string) => String(finding.params[key] ?? ''));
  return finding.reason ? `${line} ${finding.reason}` : line;
}

/** `text` with the replacement in place, or null when the text has changed since the check. */
export function applyVoiceFinding(text: string, finding: VoiceFinding): string | null {
  const end = finding.index + finding.length;
  if (finding.replacement === undefined || text.slice(finding.index, end) !== finding.found) return null;
  return text.slice(0, finding.index) + finding.replacement + text.slice(end);
}

// ── For people and agents who read ───────────────────────────────────────────

const cell = (value: string): string => value.replace(/\s+/g, ' ').replace(/[\\|`*_<>[\]]/g, ch => `\\${ch}`).trim();

/** The voice as Markdown, for a skill folder. Same record, same bytes. */
export function brandVoiceMarkdown(voice: BrandVoiceV1, level = 2): string {
  const h = '#'.repeat(level + 1);
  const out: string[] = [`${'#'.repeat(level)} Writing`, '', 'Follow this in every piece of text for this brand. Lolly checks the words, names and sentence length. The examples are for you to read.', ''];
  const why = (reason?: string): string => (reason ? ` ${cell(reason)}` : '');
  if (voice.terms?.length) out.push(`${h} Preferred terms`, '', ...voice.terms.map(t => `- Write “${cell(t.use)}”, not ${t.instead.map(i => `“${cell(i)}”`).join(' or ')}.${why(t.reason)}`), '');
  if (voice.avoid?.length) out.push(`${h} Words to avoid`, '', ...voice.avoid.map(a => `- “${cell(a.text)}”${a.replace ? `: write “${cell(a.replace)}”` : ''}.${why(a.reason)}`), '');
  if (voice.names?.length) out.push(`${h} Names`, '', 'Keep the capitals exactly as written.', '', ...voice.names.map(n => `- ${cell(n)}`), '');
  if (voice.maxSentenceWords) out.push(`${h} Sentence length`, '', `At most ${voice.maxSentenceWords} words.`, '');
  if (voice.examples?.length) out.push(`${h} Examples`, '', ...voice.examples.flatMap(e => [`> ${cell(e)}`, '']));
  return `${out.join('\n').trimEnd()}\n`;
}
