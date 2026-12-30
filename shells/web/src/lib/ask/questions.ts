// SPDX-License-Identifier: MPL-2.0
/**
 * The everyday questions, as docs/build.ts writes them for each locale
 * (/info[/<lang>]/ask-questions.json, from docs/ask-questions.json).
 *
 * Fetched on the first question and kept for the session. Offline, or on a build without
 * the file, there is no list and every question goes to the ranking.
 */
import { currentLang, type Lang } from '../../i18n.ts';
import { docsBase } from '../search/docs-index.ts';
import { matchQuestion, nearQuestion, prepareQuestions, type AskQuestion, type AskQuestionFile, type QuestionBook } from './question-match.ts';

const cache = new Map<Lang, Promise<QuestionBook | null>>();

async function fetchBook(lang: Lang): Promise<QuestionBook | null> {
  try {
    const res = await fetch(`${docsBase(lang)}/ask-questions.json`);
    return res.ok ? prepareQuestions((await res.json()) as AskQuestionFile) : null;
  } catch {
    return null;
  }
}

function loadBook(): Promise<QuestionBook | null> {
  const lang = currentLang();
  let book = cache.get(lang);
  if (!book) { book = fetchBook(lang); cache.set(lang, book); }
  return book;
}

/** The listed question these words ask, or null when the ranking should answer. */
export async function knownQuestion(raw: string): Promise<AskQuestion | null> {
  const book = await loadBook();
  return book ? matchQuestion(book, raw) : null;
}

/** The listed question inside a longer one, for words the ranking cannot place. */
export async function closeQuestion(raw: string): Promise<AskQuestion | null> {
  const book = await loadBook();
  return book ? nearQuestion(book, raw) : null;
}

/** A listed question that opens exactly this section, for its tool or place. Null when two
 *  questions share the section and open different things. */
export async function questionFor(open: string): Promise<AskQuestion | null> {
  const book = await loadBook();
  const here = [...new Set(book?.exact.values())].filter((q) => q.open === open);
  const target = (q: AskQuestion): string | undefined => q.place?.href ?? q.tool;
  return here.length && here.every((q) => target(q) === target(here[0]!)) ? here[0]! : null;
}

/** Test seam: forget the fetched lists. */
export function _resetQuestions(): void {
  cache.clear();
}
