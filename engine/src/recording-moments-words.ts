// SPDX-License-Identifier: MPL-2.0
/**
 * Optional word lists for recording-moments.ts, one per language.
 *
 * The ranking works without a list: punctuation, pauses, digits and repeated words
 * need no vocabulary. A list adds what only vocabulary can tell: an opening word that
 * leans on the sentence before, a word of contrast, a filler, an abbreviation whose
 * full stop does not end a sentence. To add a language, add an entry here. The ranking
 * code never tests for a language by itself.
 */

/** Words in lower case, with a straight apostrophe. */
export interface MomentWordList {
  /** Very common words, used to recognise the language when nobody stated one. */
  common: readonly string[];
  /** Opening words that depend on an earlier sentence. */
  openers: readonly string[];
  /** Words that set one idea against another. */
  contrast: readonly string[];
  /** Hesitation sounds. */
  fillers: readonly string[];
  /** Words of greeting, thanks and announcements, which mean little outside the event. */
  housekeeping: readonly string[];
  /** Number words a person would say in place of digits. */
  numbers: readonly string[];
  /** Shortened words written with a full stop, without the full stop. */
  abbreviations: readonly string[];
}

/** Lists by primary language subtag. */
export const MOMENT_WORDS: ReadonlyMap<string, MomentWordList> = new Map([
  ['en', {
    common: ['the', 'and', 'of', 'to', 'that', 'is', 'it', 'you', 'was', 'for', 'with', 'this', 'are', 'we', 'have', 'they'],
    openers: [
      'and', 'but', 'so', 'or', 'because', 'which', 'then', 'also', 'like', 'right', 'well', 'yeah', 'yes', 'yep', 'no', 'okay', 'ok',
      'it', 'its', "it's", 'that', "that's", 'this', 'these', 'those', 'he', "he's", 'she', "she's", 'they', "they're", 'them', 'him', 'her',
      'such', 'therefore', 'though', 'anyway',
    ],
    contrast: ['but', 'not', 'instead', 'rather', 'however', 'yet', 'although', 'despite', 'whereas', 'unlike', 'never'],
    fillers: ['um', 'uh', 'er', 'erm', 'hmm', 'mm', 'mhm'],
    housekeeping: ['welcome', 'hello', 'hi', 'goodbye', 'bye', 'thanks', 'thank', 'subscribe', 'sponsor', 'sponsors'],
    numbers: [
      'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'twenty', 'thirty', 'forty', 'fifty',
      'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'hundreds', 'thousand', 'thousands', 'million', 'millions', 'billion', 'billions',
      'half', 'percent', 'twice', 'double',
    ],
    abbreviations: ['dr', 'mr', 'mrs', 'ms', 'prof', 'st', 'sr', 'jr', 'vs', 'etc', 'e.g', 'i.e', 'inc', 'ltd'],
  }],
]);
