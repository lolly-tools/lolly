// SPDX-License-Identifier: MPL-2.0
/**
 * Retrieval for Ask answers (plans/103 M0).
 *
 * Two independent retrievals, both federating over data the client already
 * holds (plans/99 principle 2):
 *  - `retrieveDocsSections` ranks the /info section index with the shared docs
 *    scorer. This is the ONE place the docs ranking lives; plans/103 M1 swaps in
 *    a lexical+semantic hybrid here and nowhere else.
 *  - `retrieveProviderHits` asks the registered spotlight providers (tools,
 *    settings, places, projects, catalog…) the same tokens, so "where is…" and
 *    "make a…" answers reuse the exact hits the spotlight overlay would show.
 *    The `ask` group is skipped (it would recurse into this surface).
 */
import { GROUP_CAP, searchProviders, type SearchGroupId, type SearchHit } from '../search/registry.ts';
import { isLeadVerb, madeThing, queryWords } from './intent.ts';
import { questionWords } from './stop-words.ts';
import { hasCjk } from '../search/words.ts';
import { currentLang, type Lang } from '../../i18n.ts';
import { scoreHaystack } from '../search/match.ts';
import { loadDocsIndex, type DocsRecord, type PreparedRecord } from '../search/docs-index.ts';
import { cachedEmbedModel, embedAvailable, embedQuery } from './embed.ts';
import { cosineTopK, loadVectors } from './vectors.ts';
import { createDebugLogger } from '../ort.ts';

/** `#/ask?bench` timings (plans/103 section 5) - the Ask view arms the global
 *  flag; `localStorage['lolly:askBench']='1'` works anywhere. */
const bench = createDebugLogger({ tag: 'ask-bench', storageKey: 'lolly:askBench', globalFlag: '__lollyAskBench' });
let embedWarm = false;

/** One ranked documentation section. `coverage` is the share of the question's subject
 *  (its words without the leading verbs) that the section contains, set when only the
 *  words were compared. */
export interface DocsSectionHit { rec: DocsRecord; score: number; coverage?: number }

/**
 * A small English stopword set. A natural-language question ("how do I export a
 * transparent PNG?") is mostly function words that appear in no section, and the
 * spotlight matcher is AND-across-tokens - so scoring the raw question finds
 * nothing. Stripping these focuses the match on the content terms. Every language
 * uses this list, because its index holds the English pages too, and adds its own
 * from stop-words.ts.
 */
const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'be', 'do', 'does', 'did', 'how', 'what', 'why',
  'when', 'where', 'which', 'who', 'can', 'could', 'should', 'would', 'will', 'to', 'of',
  'in', 'on', 'for', 'and', 'or', 'my', 'i', 'me', 'it', 'this', 'that', 'with', 'as',
  'from', 'at', 'by', 'you', 'your', 'we', 'if', 'so', 'get', 'use', 'using',
  'need', 'want', 'there', 'have', 'has', 'please', 'some', 'any', 'im', "i'm",
]);

/** The guides for people who build, host and run Lolly, and the page of each music genre. */
const SPECIAL = /^(?:build|operate|manage|trust|music)\//;

/**
 * Rank the docs section index against the tokens. Unlike the spotlight docs
 * provider (which is AND-across-tokens - right for a short lookup), Ask questions
 * are natural language, so this is ADDITIVE OR: each content token contributes
 * its best-field weight through the shared matcher (a single-token scoreHaystack
 * call, so folding, word-boundary doubling and the heading>title>body ladder are
 * all still the one matcher's), a missing token just scores 0 instead of zeroing
 * the record, and sections are ranked by how many query terms they cover first,
 * then by weight. This is the ONE place docs ranking lives; plans/103 M1 blends a
 * semantic score in here and nowhere else.
 */
export function rankAskLexical(entries: readonly PreparedRecord[], tokens: readonly string[], lang: Lang = currentLang()) {
  const words = queryWords(tokens);
  const local = questionWords(lang);
  const content = words.filter((t) => !STOPWORDS.has(t) && !local.has(t));
  const use = content.length ? content : words; // never strip a query to nothing
  // The product's name is on every page, so finding it is no evidence.
  const subject = use.filter((t) => !isLeadVerb(t) && t !== 'lolly');
  // A whole word, or its plural, counts for more than a longer word with the same start:
  // "connect" is in "Connect Brandfolder" and not in "SUSE connected Brandfolder".
  const whole = use.map(wholeWord);
  // A match starts a word: "sell" is not in "reseller", or "map" in "amapiano". Chinese and
  // Japanese have no spaces to start a word at.
  const starts = use.map((t) => (hasCjk(t) ? null : wordStart(t)));
  const scored: Array<DocsSectionHit & { matched: number; words: number; i: number }> = [];
  for (let i = 0; i < entries.length; i++) {
    const { rec, fields } = entries[i]!;
    let score = 0;
    let matched = 0;
    let about = 0;
    for (const [n, tok] of use.entries()) {
      const s = !starts[n] || fields.some((f) => starts[n]!.test(f.text)) ? scoreHaystack(fields, [tok]) : 0;
      if (s > 0) { score += s; matched++; about += Number(subject.includes(tok)); }
    }
    const words = whole.filter((re) => fields.some((f) => re.test(f.text))).length;
    if (matched > 0) scored.push({ rec, score, matched, words, coverage: subject.length ? about / subject.length : 1, i });
  }
  // Coverage first (a section hitting more of the question wins), then a page in the
  // reader's language ahead of an English one (`e`), then whole words, then a guide for
  // people who make things, then weight. On an equal score a section comes before its page, and the shortest heading
  // first: "Logos" is nearer to a question about a logo than a longer heading with the word in it.
  scored.sort((a, b) => b.matched - a.matched || Number(a.rec.e ?? 0) - Number(b.rec.e ?? 0)
    || b.words - a.words || Number(SPECIAL.test(a.rec.p)) - Number(SPECIAL.test(b.rec.p)) || b.score - a.score || Number(!a.rec.h) - Number(!b.rec.h)
    || a.rec.h.length - b.rec.h.length);
  return scored;
}

const literal = (token: string): string => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Finds a word that begins with these letters. */
const wordStart = (token: string): RegExp => new RegExp(`(?:^|[^\\p{L}\\p{N}])${literal(token)}`, 'u');

/** Finds a word, or its plural, with no letter or digit on either side. */
function wholeWord(token: string): RegExp {
  const word = literal(token);
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${word}(?:s|es)?(?:$|[^\\p{L}\\p{N}])`, 'u');
}

export async function retrieveDocsSections(tokens: readonly string[], limit: number, raw?: string): Promise<DocsSectionHit[]> {
  if (!tokens.length) return [];
  const entries = await loadDocsIndex();
  const scored = rankAskLexical(entries, tokens);

  // Tier 1 (plans/103 M1): blend in cosine similarity when the committed
  // vectors AND the consented embed model are both on-device. Any absence or
  // failure degrades to the lexical ranking above - never a wrong answer, and
  // never an implicit model download.
  const sem = raw ? await semanticTopK(raw, entries.length) : null;
  if (!sem) return scored.slice(0, limit).map(({ rec, score, coverage }) => ({ rec, score, coverage }));
  return blendHybrid(scored, sem, entries, limit);
}

/** How deep each side of the hybrid union reaches (plans/103 section 5). */
export const HYBRID_TOP = 32;

/** Cosine top-32 of the raw question against the committed section vectors, as
 *  index → cosine. Null (lexical-only) when the model isn't consented/cached,
 *  vectors are missing or stale, the count disagrees with the index, or
 *  anything throws - the caller treats every null identically. */
async function semanticTopK(raw: string, indexLength: number): Promise<Map<number, number> | null> {
  try {
    if (!embedAvailable() || !(await cachedEmbedModel())) return null;
    const vecs = await loadVectors();
    if (!vecs || vecs.count !== indexLength) return null;
    const cold = !embedWarm;
    const t0 = performance.now();
    const q = await embedQuery(raw);
    embedWarm = true;
    const t1 = performance.now();
    const top = cosineTopK(q, vecs, HYBRID_TOP);
    const t2 = performance.now();
    bench('semantic', { embedMs: Math.round(t1 - t0), cosineMs: +(t2 - t1).toFixed(2), coldStart: cold, count: vecs.count });
    return new Map(top.map((t) => [t.index, t.cos]));
  } catch {
    return null;
  }
}

/** Union of lexical top-32 and cosine top-32, scored
 *  `0.5 * lexNorm + 0.5 * (cos + 1) / 2` (plans/103 section 5). A side that
 *  didn't surface a candidate contributes 0 - absence of evidence, not a
 *  penalty. Lexical strength ranks term coverage first and field weight second. */
export function blendHybrid(
  scored: ReadonlyArray<DocsSectionHit & { matched: number; i: number }>,
  sem: ReadonlyMap<number, number>,
  entries: ReadonlyArray<{ rec: DocsRecord }>,
  limit: number,
): DocsSectionHit[] {
  const lexTop = scored.slice(0, HYBRID_TOP);
  // Ask sorts by terms matched before field weight. Preserve that order in the
  // blend even when a partial heading match has a larger raw score.
  const fieldScale = 1 + Math.max(0, ...lexTop.map(hit => hit.score));
  const lexicalWeight = (hit: (typeof lexTop)[number]) => hit.matched - 1 + hit.score / fieldScale;
  const maxLex = Math.max(0, ...lexTop.map(lexicalWeight)) || 1;
  const byIndex = new Map<number, { rec: DocsRecord; lex: number; matched: number; cos: number | null }>();
  for (const s of lexTop) byIndex.set(s.i, { rec: s.rec, lex: lexicalWeight(s), matched: s.matched, cos: null });
  for (const [i, cos] of sem) {
    const row = byIndex.get(i);
    if (row) { row.cos = cos; continue; }
    const rec = entries[i]?.rec;
    if (rec) byIndex.set(i, { rec, lex: 0, matched: 0, cos });
  }
  const blended = [...byIndex.values()].map((r) => ({
    rec: r.rec,
    matched: r.matched,
    score: 0.5 * (r.lex / maxLex) + 0.5 * (r.cos === null ? 0 : (r.cos + 1) / 2),
  }));
  blended.sort((a, b) => b.score - a.score || b.matched - a.matched);
  return blended.slice(0, limit).map(({ rec, score }) => ({ rec, score }));
}

/** One provider's contribution to an answer. */
export interface ProviderHitGroup { group: SearchGroupId; hits: SearchHit[] }

/** Ask every registered provider (except `ask`) the tokens; drop empty groups. */
export async function retrieveProviderHits(tokens: readonly string[], terms: readonly string[] = tokens): Promise<ProviderHitGroup[]> {
  if (!tokens.length) return [];
  const thing = madeThing(tokens);
  const groups = await Promise.all(
    searchProviders()
      .filter((p) => p.id !== 'ask')
      .map(async (p): Promise<ProviderHitGroup> => {
        // Preserve literal matches, including names beginning with a verb.
        const search = (words: readonly string[]) => p.searchForAsk
          ? p.searchForAsk(words, GROUP_CAP) : p.search(words, GROUP_CAP);
        let hits = await search(tokens).catch(() => []);
        if (!hits.length && p.id !== 'docs' && terms.length && terms.join(' ') !== tokens.join(' ')) {
          hits = await search(terms).catch(() => []);
        }
        if (!hits.length && thing.length && p.id === 'tools') hits = await search(thing).catch(() => []);
        return { group: p.id, hits };
      }),
  );
  return groups.filter((g) => g.hits.length > 0);
}
