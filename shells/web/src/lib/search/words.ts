// SPDX-License-Identifier: MPL-2.0
/**
 * Words in Japanese and Chinese text, which has no spaces between them.
 *
 * The matcher (match.ts) splits a query on whitespace, so a question in Japanese or
 * Chinese used to arrive as one long word that no page contains. This module splits such
 * text with the browser's own dictionary (Intl.Segmenter) and drops the particles and
 * question words around the subject. A browser without Intl.Segmenter gets character
 * pairs instead, which find the same pages with a little less precision.
 *
 * Pure strings, with no DOM, fetch or locale: docs/build.ts bundles the module into the
 * /info search as well (through docs-rank.ts). ICU has one dictionary for both languages, so
 * the text decides the split and the reader's locale does not.
 */

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u;
const HAN_CHAR = /^\p{Script=Han}$/u;
const WORDISH = /[\p{L}\p{N}]/u;
/** Runs of one script, for the split without a dictionary. */
const SCRIPT_RUN = /\p{Script=Han}+|[\p{Script=Katakana}ー]+|\p{Script=Hiragana}+|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+/gu;

/** Japanese particles and endings are one or two hiragana letters. */
const SHORT_KANA = /^\p{Script=Hiragana}{1,2}$/u;
const FILLER = new Set([
  // Japanese
  'どうやって', 'どうすれば', 'ください', 'したい', 'できる', 'できます', 'ません', 'でしょう', 'について', '何', '私', '方法', 'やり方',
  // Chinese, Simplified then Traditional
  '的', '了', '吗', '呢', '怎么', '怎样', '怎么样', '如何', '什么', '为什么', '是', '在', '和', '与', '把', '将', '我', '你', '您',
  '我们', '能', '会', '可以', '要', '想', '请', '给', '一个', '个', '这', '这个', '那', '有', '哪里', '哪个', '做', '用',
  '嗎', '怎麼', '怎樣', '怎麼樣', '什麼', '為什麼', '與', '將', '我們', '會', '請', '給', '一個', '個', '這', '這個', '哪裡', '哪個',
]);

/** True when the text holds a Japanese or Chinese character. */
export function hasCjk(text: string): boolean {
  return CJK.test(text);
}

const isFiller = (word: string): boolean => FILLER.has(word) || SHORT_KANA.test(word);

type Segmenter = { segment(text: string): Iterable<{ segment: string }> };
let segmenter: Segmenter | null | undefined;
function wordSegmenter(): Segmenter | null {
  if (segmenter === undefined) {
    const Ctor = (Intl as { Segmenter?: new (locale: string, options: { granularity: 'word' }) => Segmenter }).Segmenter;
    try { segmenter = Ctor ? new Ctor('ja', { granularity: 'word' }) : null; } catch { segmenter = null; }
  }
  return segmenter;
}

/** The dictionary's own segments. A term the dictionary lacks ("二维码") comes back one
 *  character at a time, so neighbouring single characters are joined again. */
function dictionaryWords(text: string, dictionary: Segmenter): string[] {
  const out: string[] = [];
  let loose = '';
  const flush = (): void => { if (loose) out.push(loose); loose = ''; };
  for (const { segment } of dictionary.segment(text)) {
    if (HAN_CHAR.test(segment) && !isFiller(segment)) { loose += segment; continue; }
    flush();
    if (WORDISH.test(segment)) out.push(segment);
  }
  flush();
  return out;
}

/** The split without a dictionary: one piece per script, and overlapping pairs of
 *  characters inside a long run of Han. */
function pairWords(text: string): string[] {
  const out: string[] = [];
  for (const [run] of text.matchAll(SCRIPT_RUN)) {
    const chars = Array.from(run);
    if (chars.length > 3 && HAN_CHAR.test(chars[0]!)) {
      for (let i = 0; i + 1 < chars.length; i++) out.push(chars[i]! + chars[i + 1]!);
    } else if (WORDISH.test(run)) out.push(run);
  }
  return out;
}

/** Every word of `text`. `dictionary: null` forces the split without Intl.Segmenter. */
export function splitWords(text: string, dictionary: Segmenter | null = wordSegmenter()): string[] {
  return dictionary ? dictionaryWords(text, dictionary) : pairWords(text);
}

/** The words of a query that name its subject, or every word when nothing else is left. */
export function queryTerms(text: string, dictionary?: Segmenter | null): string[] {
  const words = splitWords(text, dictionary);
  const subject = words.filter((w) => !isFiller(w));
  return subject.length ? subject : words;
}
