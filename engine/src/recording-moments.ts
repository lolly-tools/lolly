// SPDX-License-Identifier: MPL-2.0
/**
 * Recording moments: the timed words of a talk, interview or podcast in, a ranked list
 * of passages someone could share out.
 *
 * Everything is counted from the words and their times. There is no model, clock,
 * network or random choice, so the same words always give the same moments in every
 * shell.
 *
 * How a moment is found:
 *   1. The words are cut into sentences, at sentence punctuation in any script or at a
 *      long silence. A sentence too long to share is cut again at its longest pauses.
 *   2. Every run of whole sentences between the shortest and longest allowed length is
 *      a candidate.
 *   3. Each candidate is scored on length, on being a complete thought, on pauses at its
 *      edges, and on numbers, questions, contrast and words of its own.
 *   4. The best are taken in order, and none share a word.
 *
 * Two promises, for every caller:
 *   - `quote` is the recording's own words, joined. Nothing is reworded or left out: a
 *     word without a usable time ends the passage, because dropping it could turn the
 *     meaning round.
 *   - `start` and `end` come from the word times.
 *
 * `findQuote` lets a caller hold text from anywhere else, such as a language model, to
 * the same promises: a quote the recording does not hold is refused, and the times of
 * one it does hold are read from the words.
 *
 * Language: sentence ends, digits, question marks and letter case are read through
 * Unicode properties. Scripts written without spaces are joined without spaces.
 * Vocabulary is optional and lives in recording-moments-words.ts.
 */
import type { SpeechWordTiming } from './bridge/host-v1.ts';
import { MOMENT_WORDS, type MomentWordList } from './recording-moments-words.ts';

/** Why a moment ranked where it did. Stable codes for a shell to word. */
export type MomentReason = 'complete' | 'number' | 'question' | 'contrast' | 'distinctive';

/** A passage of the recording: whole words, with their own times. */
export interface MomentSpan {
  /** Index of the first word, into the list the caller passed. */
  from: number;
  /** Index of the last word, inclusive. */
  to: number;
  /** Seconds from the start of the recording. */
  start: number;
  end: number;
  duration: number;
  /** The words as spoken. */
  quote: string;
}

export interface Moment extends MomentSpan {
  /** 0 to 1, for ordering moments of one recording. Not comparable between recordings. */
  score: number;
  reasons: MomentReason[];
}

export interface MomentOpts {
  /** Most moments to return, 1 to 50. Default 8. */
  limit?: number;
  /** Shortest moment in seconds. Default 3. */
  minS?: number;
  /** Longest moment in seconds. Default 40. */
  maxS?: number;
  /** BCP 47 tag. Without one, or with `und`, a word list is used only when the words match that language. */
  lang?: string;
}

const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 50;
/** The length band, in seconds, that scores full marks. */
const IDEAL_MIN_S = 5;
const IDEAL_MAX_S = 14;
/** A silence this long ends a sentence whatever the punctuation. */
const LONG_PAUSE_S = 1.2;
/** The silence that ends a sentence in a recording written with almost no punctuation. */
const PAUSE_S = 0.5;
/** Fewer sentence ends than one in this many words counts as almost no punctuation. */
const WORDS_PER_END = 60;
/** Most sentences in one moment, so words that share one time cannot make endless candidates. */
const MAX_SENTENCES = 40;
/** A longer piece than this is cut near its middle word, which bounds the work of cutting. */
const FREE_CUT_WORDS = 512;
/** What a candidate scores when every part of the count is at its best. */
const FULL_SCORE = 1.1;
/** A moment scoring under this share of the best one is left out: fewer good ones beat a full list. */
const KEEP_SHARE = 0.5;

const SENTENCE_END = /[\p{Sentence_Terminal}\u2026][\p{Pe}\p{Pf}\p{Pi}"']*$/u;
const FULL_STOP_END = /\.[\p{Pe}\p{Pf}"']*$/u;
const CLAUSE_END = /\p{Terminal_Punctuation}[\p{Pe}\p{Pf}"']*$/u;
const QUESTION = /[?\u037E\u055E\u061F\u1367\u2047-\u2049\uFF1F]/u;
const INITIALS = /^(?:\p{L}\.)+$/u;
const WORD_CHAR = /[\p{L}\p{M}\p{N}]/u;
/** Marks that carry meaning of their own: 50% is not 50 and $5 is not 5. */
const SPOKEN_MARK = /[\p{S}%\u2030\u066A#@&]/u;
/** A minus or a decimal point, when a digit follows. */
const NUMBER_SIGN = /[\p{Pd}.,]/u;
/** Scripts written without spaces between words, and the punctuation set with them. */
const UNSPACED = String.raw`\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\u3001-\u303F\u30FC\uFF01-\uFF0F\uFF1A-\uFF20`;
const UNSPACED_START = new RegExp(`^[${UNSPACED}]`, 'u');
const UNSPACED_END = new RegExp(`[${UNSPACED}]\\p{M}*$`, 'u');

/** One usable word, with its place in the caller's list. */
interface Word {
  i: number; text: string; start: number; end: number; term: string;
  /** A spoken entry with no usable time sits between this word and the one before. */
  hole: boolean;
}

/** One sentence, or a piece of one: positions into the usable words, inclusive. */
interface Unit { a: number; b: number; cleanStart: boolean; end: 'mark' | 'pause' | 'cut'; question: boolean }

function usable(w: SpeechWordTiming | undefined, i: number): Word | null {
  const text = typeof w?.text === 'string' ? w.text.trim() : '';
  if (!w || !text || !Number.isFinite(w.start) || !Number.isFinite(w.end) || w.start < 0) return null;
  return { i, text, start: w.start, end: Math.max(w.start, w.end), term: termOf(text), hole: false };
}

/** An entry that says something but has no usable time. */
const isHole = (w: SpeechWordTiming | undefined): boolean => typeof w?.text === 'string' && w.text.trim() !== '';

/** Where the text starts and ends once its outer marks are off. Read from each end, so the work is linear. */
function inside(text: string, keep: (char: string) => boolean): [number, number] {
  const chars = Array.from(text);
  let a = 0;
  let b = chars.length;
  let from = 0;
  let to = text.length;
  while (a < b && !keep(chars[a]!)) from += chars[a++]!.length;
  while (b > a && !keep(chars[b - 1]!)) to -= chars[--b]!.length;
  return [from, to];
}

/** The part of a word a quote must hold: marks that only punctuate are off, a sign or a unit stays. */
function spoken(text: string): [number, number] {
  const [from, to] = inside(text, (c) => WORD_CHAR.test(c) || SPOKEN_MARK.test(c));
  const signed = from > 0 && from < to && /[\p{N}\p{Sc}]/u.test(text[from]!) && NUMBER_SIGN.test(text[from - 1]!);
  return [signed ? from - 1 : from, to];
}

/** A word as the lists and the counts compare it: no edge marks, lower case. */
function termOf(text: string): string {
  const plain = text.normalize('NFKC').replace(/\u2019/g, "'");
  return plain.slice(...inside(plain, (c) => WORD_CHAR.test(c))).toLowerCase();
}

/** Join words as they are written: spaces between them, except inside scripts that use none. */
function joinWords(words: readonly { text: string }[]): string {
  let out = '';
  for (const { text } of words) {
    const tight = !out || (UNSPACED_END.test(out.slice(-4)) && UNSPACED_START.test(text));
    out += tight ? text : ` ${text}`;
  }
  return out;
}

function spanOf(words: readonly Word[]): MomentSpan | null {
  const first = words[0];
  const last = words[words.length - 1];
  if (!first || !last) return null;
  // Overlapping words are possible in edited or merged word lists, so the last word is
  // not always the one that finishes last.
  let start = first.start;
  let end = last.end;
  for (const w of words) { start = Math.min(start, w.start); end = Math.max(end, w.end); }
  return { from: first.i, to: last.i, start, end, duration: end - start, quote: joinWords(words) };
}

/**
 * The passage from one word to another, inclusive, with its quote and times read from the
 * words. Moving a moment's edge by a word goes through here. Null when the range holds no
 * usable word, or a word whose time is unusable.
 */
export function momentSpan(words: readonly SpeechWordTiming[], from: number, to: number): MomentSpan | null {
  const picked: Word[] = [];
  for (let i = Math.max(0, from); i <= Math.min(words.length - 1, to); i++) {
    const w = usable(words[i], i);
    if (w) picked.push(w);
    else if (isHole(words[i])) return null;
  }
  return spanOf(picked);
}

/** The words of one passage, timed from the passage's own start: what captions for a cut clip need. */
export function momentWords(words: readonly SpeechWordTiming[], from: number, to: number): SpeechWordTiming[] {
  const span = momentSpan(words, from, to);
  if (!span) return [];
  return words.slice(span.from, span.to + 1).flatMap((w, k) => {
    const u = usable(w, k);
    return u ? [{ text: u.text, start: u.start - span.start, end: u.end - span.start }] : [];
  });
}

/**
 * Find a quote in the recording, or refuse it with null.
 *
 * Only spacing, and punctuation at the two ends, may differ. Every letter must match,
 * including its case, a sign or a unit such as the minus in -5 counts as part of its
 * number, and the quote must begin and end on whole words. The result is
 * rebuilt from the recording, so a caller uses the returned quote and times and never
 * the text it asked about. `fromWord` skips earlier occurrences.
 */
export function findQuote(words: readonly SpeechWordTiming[], quote: string, fromWord = 0): MomentSpan | null {
  const squash = (s: string): string => s.normalize('NFC').replace(/\s+/gu, '');
  const asked = squash(quote);
  const needle = asked.slice(...spoken(asked));
  if (!needle) return null;
  let text = '';
  const starts = new Map<number, number>();
  const ends = new Map<number, number>();
  let lastWordEnd = -1;
  let sign = false;
  for (let i = Math.max(0, fromWord); i < words.length; i++) {
    const said = words[i]?.text;
    if (typeof said !== 'string') continue;
    // A word without a usable time still stands in the text, so the words around it never
    // read as neighbours. momentSpan refuses a range holding such a word.
    const piece = squash(said);
    const [from, to] = spoken(piece);
    if (from < to) {
      // Some models time a sign or a unit as an entry of its own: it stays with its number.
      const mark = !WORD_CHAR.test(piece);
      if (mark && lastWordEnd === text.length) ends.delete(lastWordEnd);
      if (!sign) starts.set(text.length + from, i);
      ends.set(text.length + to, i);
      lastWordEnd = text.length + to;
      sign = mark;
    } else if (lastWordEnd >= 0) {
      // Some models time a closing mark as an entry of its own. It belongs to the word before.
      ends.set(lastWordEnd, i);
    }
    text += piece;
  }
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) {
    const from = starts.get(at);
    const to = ends.get(at + needle.length);
    const span = from === undefined || to === undefined ? null : momentSpan(words, from, to);
    if (span) return span;
  }
  return null;
}

/** The word list for a stated language, or the one the words themselves match. */
function wordListFor(words: readonly Word[], lang: string | undefined): MomentWordList | null {
  const tag = (lang ?? '').split('-')[0]!.toLowerCase();
  if (tag && tag !== 'und') return MOMENT_WORDS.get(tag) ?? null;
  let best: MomentWordList | null = null;
  let bestShare = 0.15;
  for (const list of MOMENT_WORDS.values()) {
    const common = new Set(list.common);
    const share = words.reduce((n, w) => n + (common.has(w.term) ? 1 : 0), 0) / Math.max(1, words.length);
    if (share > bestShare) { best = list; bestShare = share; }
  }
  return best;
}

/** Does this word close a sentence, judged by its punctuation and the word after? */
function endsSentence(word: Word, next: Word | undefined, abbreviations: ReadonlySet<string>): boolean {
  if (!SENTENCE_END.test(word.text)) return false;
  if (!next || !FULL_STOP_END.test(word.text)) return true;
  // A full stop also closes initials and short forms, and a sentence does not go on in lower case.
  if (/^\p{Ll}/u.test(next.text)) return false;
  if (INITIALS.test(word.text) && next.start - word.end < PAUSE_S) return false;
  return !abbreviations.has(word.term);
}

function sentences(words: readonly Word[], maxS: number, abbreviations: ReadonlySet<string>): Unit[] {
  const marks = words.map((w, k) => endsSentence(w, words[k + 1], abbreviations));
  const ends = marks.reduce((n, m) => n + (m ? 1 : 0), 0);
  const pauseS = ends * WORDS_PER_END < words.length ? PAUSE_S : LONG_PAUSE_S;
  // A recording written with no capitals at all says nothing by a lower-case opening.
  const capitals = words.some((w) => /\p{Lu}/u.test(w.text));
  const units: Unit[] = [];
  let a = 0;
  for (let k = 0; k < words.length; k++) {
    const next = words[k + 1];
    const mark = marks[k]!;
    if (next && !mark && next.start - words[k]!.end < pauseS) continue;
    const cleanStart = !(capitals && /^\P{L}*\p{Ll}/u.test(words[a]!.text));
    units.push(...splitLong(words, { a, b: k, cleanStart, end: mark ? 'mark' : 'pause', question: mark && QUESTION.test(words[k]!.text) }, maxS));
    a = k + 1;
  }
  return units;
}

/** The time a piece covers. Overlapping words can start before its first or end after its last. */
function timesOf(words: readonly Word[], { a, b }: { a: number; b: number }): { start: number; end: number } {
  let { start, end } = words[a]!;
  for (let k = a + 1; k <= b; k++) { start = Math.min(start, words[k]!.start); end = Math.max(end, words[k]!.end); }
  return { start, end };
}

/** Cut a sentence longer than a moment may be, at its longest pauses and clause marks. */
function splitLong(words: readonly Word[], unit: Unit, maxS: number): Unit[] {
  const out: Unit[] = [];
  const todo = [unit];
  while (todo.length) {
    const u = todo.pop()!;
    const { start: from, end } = timesOf(words, u);
    const length = end - from;
    if (length <= maxS || u.a === u.b) { out.push(u); continue; }
    let best = -Infinity;
    // A very long piece is cut in its middle half, so each cut takes a fair share off.
    const count = u.b - u.a;
    const edge = count > FREE_CUT_WORDS ? Math.floor(count / 4) : 0;
    let cut = u.a + edge;
    for (let k = u.a + edge; k < u.b - edge; k++) {
      const gap = Math.max(0, words[k + 1]!.start - words[k]!.end);
      const middle = 1 - Math.abs((words[k]!.end - from) / length - 0.5) * 2;
      const value = Math.min(gap, 2) + (CLAUSE_END.test(words[k]!.text) ? 0.4 : 0) + middle * 0.5;
      if (value > best) { best = value; cut = k; }
    }
    // Last in, first out, so the earlier half is finished before the later one.
    todo.push({ ...u, a: cut + 1, cleanStart: false }, { ...u, b: cut, end: 'cut', question: false });
  }
  return out;
}

/** What the words of each sentence say about it, counted once and summed for each candidate. */
interface UnitFacts { terms: Set<string>; number: boolean; contrast: boolean; noise: number; aside: boolean }

function factsOf(words: readonly Word[], unit: Unit, list: MomentWordList | null): UnitFacts {
  const facts: UnitFacts = { terms: new Set(), number: false, contrast: false, noise: 0, aside: false };
  const numbers = new Set(list?.numbers);
  const contrast = new Set(list?.contrast);
  const fillers = new Set(list?.fillers);
  const housekeeping = new Set(list?.housekeeping);
  for (let k = unit.a; k <= unit.b; k++) {
    const { text, term } = words[k]!;
    const before = k > unit.a ? words[k - 1]!.term : '';
    if (/\p{N}/u.test(text) || numbers.has(term)) facts.number = true;
    if (contrast.has(term)) facts.contrast = true;
    if (housekeeping.has(term)) facts.aside = true;
    // A word said twice in a row is a stumble in any language.
    if (fillers.has(term) || (term && term === before)) facts.noise++;
    if (!term) continue;
    // In an unspaced script one entry is often a single character, so pairs carry the meaning.
    if (!UNSPACED_START.test(term)) facts.terms.add(term);
    else if ([...term].length > 1) facts.terms.add(term);
    else if (before && UNSPACED_START.test(before)) facts.terms.add(before + term);
  }
  return facts;
}

/** How much each word belongs to a few sentences and not to all of them. */
function termWeights(facts: readonly UnitFacts[]): Map<string, number> {
  const seen = new Map<string, number>();
  for (const f of facts) for (const term of f.terms) seen.set(term, (seen.get(term) ?? 0) + 1);
  const weights = new Map<string, number>();
  for (const [term, n] of seen) weights.set(term, Math.log(1 + n) * Math.log(facts.length / n));
  return weights;
}

function lengthFit(seconds: number, minS: number, maxS: number): number {
  if (seconds < IDEAL_MIN_S) return 0.3 + 0.7 * Math.max(0, (seconds - minS) / Math.max(0.001, IDEAL_MIN_S - minS));
  if (seconds <= IDEAL_MAX_S) return 1;
  return 1 - 0.9 * Math.min(1, (seconds - IDEAL_MAX_S) / Math.max(0.001, maxS - IDEAL_MAX_S));
}

const round = (n: number, places: number): number => Math.round(n * 10 ** places) / 10 ** places;
const seconds = (value: number | undefined, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;

/** The moments of a recording, best first. Empty when it holds nothing long enough to share. */
export function recordingMoments(input: readonly SpeechWordTiming[], opts: MomentOpts = {}): Moment[] {
  const words: Word[] = [];
  let hole = false;
  for (const [i, w] of input.entries()) {
    const word = usable(w, i);
    if (word) { words.push({ ...word, hole }); hole = false; } else hole ||= isHole(w);
  }
  const holeAtEnd = hole;
  const minS = seconds(opts.minS, 3);
  const maxS = Math.max(minS, seconds(opts.maxS, 40));
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(seconds(opts.limit, DEFAULT_LIMIT))));
  // One entry can be a whole segment, so a single one still counts when it holds several words.
  if (!words.length || (words.length === 1 && !/\s/u.test(words[0]!.text) && [...words[0]!.text].length < 12)) return [];

  const list = wordListFor(words, opts.lang);
  const openers = new Set(list?.openers);
  const units = sentences(words, maxS, new Set(list?.abbreviations));
  // A sentence with a word missing is never offered, nor is any passage across that sentence.
  const whole = units.map((u) => {
    for (let k = u.a; k <= u.b; k++) if (words[k]!.hole) return false;
    return u.end === 'mark' || !(words[u.b + 1]?.hole ?? holeAtEnd);
  });
  const times = units.map((u) => timesOf(words, u));
  const facts = units.map((u) => factsOf(words, u, list));
  const weights = termWeights(facts);

  interface Candidate { a: number; b: number; base: number; distinct: number; reasons: MomentReason[] }
  const candidates: Candidate[] = [];
  let mostDistinct = 0;
  for (let i = 0; i < units.length; i++) {
    const first = units[i]!;
    const opening = words[first.a]!;
    const before = first.a > 0 ? opening.start - words[first.a - 1]!.end : LONG_PAUSE_S;
    const terms = new Set<string>();
    let weight = 0;
    let noise = 0;
    let number = false;
    let contrast = false;
    let aside = false;
    let { start, end } = times[i]!;
    for (let j = i; j < Math.min(units.length, i + MAX_SENTENCES) && whole[j]; j++) {
      const last = units[j]!;
      start = Math.min(start, times[j]!.start);
      end = Math.max(end, times[j]!.end);
      const length = end - start;
      // One entry longer than a moment may be cannot be cut, so it is left out.
      if (length > maxS) break;
      const f = facts[j]!;
      for (const term of f.terms) if (!terms.has(term)) { terms.add(term); weight += weights.get(term) ?? 0; }
      noise += f.noise;
      number ||= f.number;
      contrast ||= f.contrast;
      aside ||= f.aside;
      if (length < minS) continue;

      const next = words[last.b + 1];
      const after = next ? next.start - words[last.b]!.end : LONG_PAUSE_S;
      const leans = openers.has(opening.term);
      const complete = first.cleanStart && !leans && last.end === 'mark';
      const answered = first.question && j > i && !last.question;
      // The next sentence opening on "it" or "but" means the thought was not finished here.
      const cutShort = next !== undefined && openers.has(next.term);
      const base = 0.3 * lengthFit(length, minS, maxS)
        + (first.cleanStart ? 0.1 : 0) + (last.end === 'mark' ? 0.1 : last.end === 'pause' ? 0.05 : 0)
        + (leans ? 0 : 0.15)
        + 0.03 * (Math.min(1, Math.max(0, before) / LONG_PAUSE_S) + Math.min(1, Math.max(0, after) / LONG_PAUSE_S))
        + (number ? 0.07 : 0) + (contrast ? 0.05 : 0)
        + (answered ? 0.07 : last.question ? -0.05 : 0)
        - (cutShort ? 0.05 : 0) - (aside ? 0.15 : 0) - Math.min(0.18, noise * 0.06);
      const distinct = terms.size ? weight / terms.size : 0;
      mostDistinct = Math.max(mostDistinct, distinct);
      const reasons: MomentReason[] = [];
      if (complete) reasons.push('complete');
      if (number) reasons.push('number');
      if (answered) reasons.push('question');
      if (contrast) reasons.push('contrast');
      candidates.push({ a: first.a, b: last.b, base, distinct, reasons });
    }
  }

  // Scores are rounded before they are compared, so the last bit of a logarithm cannot
  // order two moments one way in one JavaScript engine and the other way in the next.
  const scored = candidates.map((c) => {
    const share = mostDistinct > 0 ? c.distinct / mostDistinct : 0;
    return { ...c, share, score: round(Math.min(1, Math.max(0, (c.base + 0.2 * share) / FULL_SCORE)), 3) };
  }).sort((x, y) => y.score - x.score || x.a - y.a || x.b - y.b);

  const taken = new Uint8Array(words.length);
  const quotes = new Set<string>();
  const out: Moment[] = [];
  for (const c of scored) {
    if (out.length >= limit || c.score < scored[0]!.score * KEEP_SHARE) break;
    // Every candidate is a run of whole sentences, so an overlap always shows at an edge
    // or, when a longer one swallows a taken one, inside.
    if (taken[c.a] || taken[c.b] || taken.subarray(c.a, c.b + 1).includes(1)) continue;
    const span = spanOf(words.slice(c.a, c.b + 1))!;
    // A jingle or a repeated answer is offered once.
    const key = termOf(span.quote);
    if (quotes.has(key)) continue;
    quotes.add(key);
    taken.fill(1, c.a, c.b + 1);
    out.push({ ...span, score: c.score, reasons: c.share >= 0.9 ? [...c.reasons, 'distinctive'] : c.reasons });
  }
  return out;
}
