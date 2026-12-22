// SPDX-License-Identifier: MPL-2.0
/**
 * The Writing room's rows, and the voice record they stand for (plan 440).
 *
 * The record keeps preferred terms apart from words to avoid. A person sees one list: what
 * to avoid, and what to use when there is something to use. A row nobody edits goes back
 * as the entry it came from, so opening the room and saving another row rewrites nothing.
 * An edited row stays the kind of entry it was, and a stored phrase with a comma in its
 * text stays one phrase.
 */
import { compactVoice, VOICE_LIMITS, type BrandVoiceV1, type VoiceAvoidV1, type VoiceTermV1 } from '../../../../../engine/src/brand-voice.ts';

export interface WordRow {
  avoid: string;
  use: string;
  reason: string;
  from?: { shown: string; term?: VoiceTermV1; word?: VoiceAvoidV1 };
}
export interface VoiceDraft { words: WordRow[]; names: string[]; limit: string; examples: string[] }

const SEPARATOR = /[,、،;]/;
const shown = (row: Pick<WordRow, 'avoid' | 'use' | 'reason'>): string => JSON.stringify([row.avoid, row.use, row.reason]);
const texts = (list: readonly string[]): string[] => [...new Set(list.map((text) => text.trim()).filter(Boolean))];

export const newWordRow = (): WordRow => ({ avoid: '', use: '', reason: '' });

export function draftOfVoice(voice: BrandVoiceV1 | null): VoiceDraft {
  const words = [
    ...(voice?.terms ?? []).map((term): WordRow => {
      const row = { avoid: term.instead.join(', '), use: term.use, reason: term.reason ?? '' };
      return { ...row, from: { shown: shown(row), term } };
    }),
    ...(voice?.avoid ?? []).map((word): WordRow => {
      const row = { avoid: word.text, use: word.replace ?? '', reason: word.reason ?? '' };
      return { ...row, from: { shown: shown(row), word } };
    }),
  ];
  return { words, names: [...(voice?.names ?? [])], limit: String(voice?.maxSentenceWords ?? ''), examples: [...(voice?.examples ?? [])] };
}

/** The record for a draft. A row with nothing to avoid is unfinished and stays out; null states nothing. */
export function voiceOfDraft(draft: VoiceDraft): BrandVoiceV1 | null {
  const terms: VoiceTermV1[] = [], avoid: VoiceAvoidV1[] = [];
  for (const row of draft.words) {
    if (row.from?.shown === shown(row)) {
      if (row.from.term) terms.push(row.from.term);
      if (row.from.word) avoid.push(row.from.word);
      continue;
    }
    const phrases = phrasesOf(row.avoid, row.from?.term?.instead ?? (row.from?.word ? [row.from.word.text] : [])), use = row.use.trim(), reason = row.reason.trim();
    const why = reason ? { reason } : {};
    if (!phrases.length) continue;
    if (row.from?.word) for (const text of phrases) avoid.push({ text, ...(use ? { replace: use } : {}), ...why });
    else if (use) for (let i = 0; i < phrases.length; i += VOICE_LIMITS.instead) terms.push({ use, instead: phrases.slice(i, i + VOICE_LIMITS.instead), ...why });
    else for (const text of phrases) avoid.push({ text, ...why });
  }
  const limit = limitOf(draft.limit);
  return compactVoice({ terms, avoid, names: texts(draft.names), examples: texts(draft.examples), ...(limit === null ? {} : { maxSentenceWords: limit }) });
}

/** The phrases in a typed list. A stored phrase that has a separator of its own is found first, whole. */
function phrasesOf(typed: string, stored: readonly string[]): string[] {
  let rest = typed;
  const whole = stored.filter((phrase) => {
    const at = SEPARATOR.test(phrase) ? rest.indexOf(phrase) : -1;
    if (at < 0) return false;
    rest = `${rest.slice(0, at)},${rest.slice(at + phrase.length)}`;
    return true;
  });
  const split = texts(rest.split(SEPARATOR));
  const kept = new Set(split);
  return texts([...stored.filter((phrase) => whole.includes(phrase) || kept.has(phrase)), ...split]);
}

/**
 * What to store when somebody else has saved since this draft was read: their record with
 * this draft's changes on top. A row both sides changed is kept twice, and nobody's words
 * are lost.
 */
export function mergeVoice(base: BrandVoiceV1 | null, mine: BrandVoiceV1 | null, now: BrandVoiceV1 | null): BrandVoiceV1 | null {
  const list = <K extends 'terms' | 'avoid' | 'names' | 'examples'>(key: K): NonNullable<BrandVoiceV1[K]> => {
    const of = (voice: BrandVoiceV1 | null): unknown[] => voice?.[key] ?? [];
    const id = (row: unknown): string => JSON.stringify(row);
    const was = new Set(of(base).map(id)), have = new Set(of(mine).map(id)), theirs = new Set(of(now).map(id));
    if (of(now).map(id).join() === of(base).map(id).join()) return of(mine) as NonNullable<BrandVoiceV1[K]>;
    return [...of(now).filter((row) => have.has(id(row)) || !was.has(id(row))), ...of(mine).filter((row) => !was.has(id(row)) && !theirs.has(id(row)))] as NonNullable<BrandVoiceV1[K]>;
  };
  const max = mine?.maxSentenceWords === base?.maxSentenceWords ? now?.maxSentenceWords : mine?.maxSentenceWords;
  return compactVoice({ terms: list('terms'), avoid: list('avoid'), names: list('names'), examples: list('examples'), ...(max === undefined ? {} : { maxSentenceWords: max }) });
}

/** A typed sentence limit, brought inside what the record takes. Null when there is no number. */
export function limitOf(typed: string): number | null {
  const value = Math.round(Number(typed));
  return typed.trim() && Number.isFinite(value) ? Math.min(VOICE_LIMITS.maxSentence, Math.max(VOICE_LIMITS.minSentence, value)) : null;
}
