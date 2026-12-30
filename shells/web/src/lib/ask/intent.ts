// SPDX-License-Identifier: MPL-2.0
/**
 * Intent classification for the Ask help surface (plans/103 M0).
 *
 * Both the docs and the in-app providers run for every question. Only the
 * latter need a lookup phrase, since their matcher requires every word.
 *
 *  - 'find' - "where is…", "open…", "go to…": lead with in-app navigation hits.
 *  - 'make' - "make…", "create…", "convert…": lead with tool hits.
 *  - 'docs' - a question ("how do I…", "what is…") or anything else: lead with
 *              the extracted documentation section. This is the default, because
 *              the honest answer to an ambiguous query is the docs.
 *
 * Classification is over the shared fold/tokenize, so it is diacritic- and
 * case-insensitive exactly like the matcher.
 */
import { tokenize } from '../search/match.ts';

export type AskIntent = 'docs' | 'find' | 'make';

/** Leading verbs that ask to be TAKEN somewhere already in the app. */
const FIND_LEADS = new Set([
  'find', 'open', 'show', 'get', 'give', 'fetch', 'return', 'where', 'goto', 'go', 'take', 'jump', 'navigate', 'switch',
]);

/** Leading verbs that ask to MAKE or transform an asset (→ a tool). */
const MAKE_LEADS = new Set([
  'make', 'create', 'generate', 'build', 'design', 'convert', 'resize', 'compress',
  'remove', 'strip', 'export', 'render', 'add',
]);

/** Verbs a question starts with. They say what to do and not what it is about, so they
 *  do not count when a section is weighed as an answer. */
export const isLeadVerb = (word: string): boolean => FIND_LEADS.has(word) || MAKE_LEADS.has(word) || CHANGE_LEADS.has(word);

/** Verbs that say as little about the subject, and choose no intent. */
const CHANGE_LEADS = new Set(['change', 'set', 'put', 'turn', 'edit']);

export function queryWords(tokens: readonly string[]): string[] {
  return tokens.map(token => token.replace(/^[¿¡"'“‘(]+|[?？!！。、.,:;”’"')]+$/gu, '')).filter(Boolean);
}

/** Keep the target intact, including words inside names like "On the Road". */
export function askLookup(tokens: readonly string[]): { intent: AskIntent; terms: string[] } {
  const words = queryWords(tokens);
  const terms = [...words];
  if (terms[0] === 'please') terms.shift();
  if (/^(can|could|would|will)$/.test(terms[0] ?? '') && terms[1] === 'you') terms.splice(0, 2);
  if (terms[0] === 'please') terms.shift();
  const head = terms[0] ?? '';
  const intent = FIND_LEADS.has(head) ? 'find' : MAKE_LEADS.has(head) ? 'make' : 'docs';
  if (intent === 'docs') return { intent, terms: words };
  if (intent === 'find' || /^(make|create|generate|build|design|render|add)$/.test(head)) {
    terms.shift();
    if (head === 'where') {
      if (terms[0] === 'is' || terms[0] === 'are') terms.shift();
      if ((terms[0] === 'can' || terms[0] === 'do') && terms[1] === 'i' && terms[2] === 'find') terms.splice(0, 3);
    }
    if (terms[0] === 'me') terms.shift();
    if (terms[0] === 'to') terms.shift();
  }
  if (terms[0] === 'a' || terms[0] === 'an' || terms[0] === 'the' || terms[0] === 'my') terms.shift();
  if (terms.at(-1) === 'please') terms.pop();
  // A URL is input to a tool, never part of the tool's name.
  if (intent === 'make' && terms.at(-2) === 'for' && /^https?:\/\//.test(terms.at(-1) ?? '')) terms.splice(-2);
  return { intent, terms: terms.length ? terms : words };
}

/** What someone asks how to make, for the tools: "certificate" in "How do I make a
 *  certificate for my class?". Empty for any other question. */
export function madeThing(tokens: readonly string[]): string[] {
  const asked = /^(?:how (?:do|can|could|would|should) (?:i|you|we)|can i|i(?: want| need|'d like| would like) to) (?:make|create|design|build|draw|generate) (.+)$/
    .exec(queryWords(tokens).join(' '))?.[1] ?? '';
  const [thing = ''] = asked.split(/ (?:of|for|with|from|in|on|to|about|and|that|as) /);
  return thing.split(' ').filter((word) => word && !/^(?:a|an|the|my|our|some|new)$/.test(word));
}

export function classifyIntent(raw: string): AskIntent {
  return askLookup(tokenize(raw)).intent;
}
