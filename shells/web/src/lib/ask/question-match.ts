// SPDX-License-Identifier: MPL-2.0
/**
 * Everyday questions, matched before ranking.
 *
 * docs/ask-questions.json lists the questions people ask most, the guide section each
 * one opens and the tool or place that does the job. Ask reads the list before
 * lib/ask/retrieve.ts ranks anything, and the /info search bundles this same module
 * through lib/search/docs-rank.ts, so both open the same section for the same words.
 *
 * Matching is an equality test, never a score. A question is reduced to the set of words
 * that matter: small words go, and words that mean the same become one. The question
 * matches only when that set equals the set of a listed wording. One word the list does
 * not account for ("a QR code in Rust") is enough to send the question to the ranking.
 *
 * No DOM, no fetch and no locale, so the static site can carry the file.
 */
import { fold } from '../search/match.ts';

/** One question in docs/ask-questions.json. */
export interface AskQuestion {
  /** The question, in the words a person would type. */
  q: string;
  /** The section it opens: `path` or `path#anchor`. */
  open: string;
  /** The bold name of one item or paragraph in that section, when the item is the answer. */
  row?: string;
  /** The tool that does the job, with settings when it must open in one mode. */
  tool?: string;
  /** A view of the app that does the job, with an existing interface label. */
  place?: { href: string; label: string };
  /** Other wordings of the same question. */
  ask: string[];
  /** Wordings that match only as typed, because the words left over are too general. */
  typed?: string[];
}

export interface AskQuestionFile {
  version: number;
  /** Words that carry no meaning of their own in a question. */
  ignore: string[];
  /** A word or phrase, and the others that mean the same. */
  same: Record<string, string[]>;
  questions: AskQuestion[];
}

/** The list with its lookups built once. */
export interface QuestionBook {
  ignore: ReadonlySet<string>;
  same: ReadonlyMap<string, string>;
  longest: number;
  exact: ReadonlyMap<string, AskQuestion>;
  keys: ReadonlyMap<string, AskQuestion>;
}

/** Lower case, no accents, no punctuation, and plurals cut to the singular. */
function words(text: string): string[] {
  return fold(text)
    .replace(/['’]s\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

/** The set of words that matter, sorted, or '' when nothing is left. */
export function questionKey(book: Pick<QuestionBook, 'ignore' | 'same' | 'longest'>, text: string): string {
  const all = words(text);
  const kept = new Set<string>();
  for (let i = 0; i < all.length;) {
    let used = 0;
    // The longest phrase wins, so "bar chart" is one thing and "Lolly Work" is a name.
    for (let n = Math.min(book.longest, all.length - i); n > 0 && !used; n--) {
      const to = book.same.get(all.slice(i, i + n).join(' '));
      if (to) { kept.add(to); used = n; }
    }
    if (!used) {
      if (!book.ignore.has(all[i]!)) kept.add(all[i]!);
      used = 1;
    }
    i += used;
  }
  return [...kept].sort().join('|');
}

/** Build the lookups. Throws when two questions claim one wording, so the list cannot
 *  hold an answer that depends on its order. */
export function prepareQuestions(file: AskQuestionFile): QuestionBook {
  const same = new Map<string, string>();
  for (const [to, list] of Object.entries(file.same)) {
    for (const phrase of [to, ...list]) same.set(words(phrase).join(' '), to);
  }
  const base = {
    ignore: new Set(file.ignore.flatMap(words)),
    same,
    longest: Math.max(1, ...[...same.keys()].map((p) => p.split(' ').length)),
  };
  const exact = new Map<string, AskQuestion>();
  const keys = new Map<string, AskQuestion>();
  for (const question of file.questions) {
    const typed = question.typed ?? [];
    for (const wording of [question.q, ...question.ask, ...typed]) {
      const claims: Array<[Map<string, AskQuestion>, string]> = [[exact, words(wording).join(' ')]];
      const key = questionKey(base, wording);
      // Words that all fall away ("What is Lolly?") are matched as typed too.
      if (key && !typed.includes(wording)) claims.push([keys, key]);
      for (const [map, value] of claims) {
        const owner = map.get(value);
        if (owner && owner !== question) throw new Error(`Ask questions: "${wording}" belongs to both "${owner.q}" and "${question.q}" (${value})`);
        map.set(value, question);
      }
    }
  }
  return { ...base, exact, keys };
}

/** The listed question these words ask, or null. */
export function matchQuestion(book: QuestionBook, text: string): AskQuestion | null {
  return book.exact.get(words(text).join(' ')) ?? book.keys.get(questionKey(book, text)) ?? null;
}

/** The listed question inside a longer one, for words the ranking cannot place: "a flyer
 *  for my garage sale" has all of "a flyer". The wording with the most words wins, and two
 *  different questions with as many words give none. */
export function nearQuestion(book: QuestionBook, text: string): AskQuestion | null {
  const asked = new Set(questionKey(book, text).split('|'));
  let best = 0;
  let found: AskQuestion | null = null;
  for (const [key, question] of book.keys) {
    const parts = key.split('|');
    if (parts.length < best || !parts.every((word) => asked.has(word))) continue;
    if (parts.length > best) { best = parts.length; found = question; } else if (question !== found) found = null;
  }
  return found;
}
