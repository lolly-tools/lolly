// SPDX-License-Identifier: MPL-2.0
/**
 * The docs search ranking (plan 354 D4): one ranking over one index, for both places
 * a reader searches the docs. The app's spotlight (providers/docs.ts) imports this
 * module, and docs/build.ts bundles the same file into the /info site's script
 * (`LollyDocsRank`), so the two searches cannot drift. It holds no DOM, no fetch and
 * no locale, so the static site can carry the same file.
 *
 * The index has one record per page section, plus one for each page's intro (its
 * heading is ''). A page is the answer a reader usually wants first and its sections
 * are one press away inside it, so pages lead:
 *  - a page record matched in its title outranks any section matched in its heading
 *    (PAGE_TITLE_WEIGHT over HEADING_WEIGHT);
 *  - a page record also matches on its whole contents (every heading and snippet of
 *    the page), weakly. The intro snippet is short, so without this "export svg"
 *    found no page at all: the Export page's intro never says SVG.
 *
 * A locale's index also holds the pages with no translation yet, in English and marked
 * `e`. Pages in the reader's language come first (`ownLanguageFirst`).
 *
 * Ask (lib/ask/retrieve.ts) ranks the same records differently on purpose: it wants
 * the section that answers a question, not the page. It reads `fields`, which this
 * module leaves at the original heading > title > body ladder, with a page's keywords at
 * the title's weight.
 */
import { docsPageAddress } from '../docs-paths.ts';
import { fold, foldIndexText, scoreHaystack, type SearchField } from './match.ts';
import { hasCjk } from './words.ts';

/** One /info page section, as docs/build.ts's indexSections writes the record. Keys are
 *  short because the file ships once per locale and is fetched by readers:
 *  p=page slug, t=page title, h=heading ('' for the page intro), a=anchor
 *  ('' for the page intro), x=body snippet, i=page sidebar-icon key (optional -
 *  absent in indices built before plans/103; the consumer falls back), e=1 when the
 *  body is English inside another language's index, k=words people search for that the
 *  page itself does not use (the manifest's `keywords`: optional, on a page's intro record
 *  alone, matched here and never shown). */
export interface DocsRecord { p: string; t: string; h: string; a: string; x: string; i?: string; e?: 1; k?: string }

/** A record with its haystacks folded once at load, not per keystroke. `fields` is
 *  the record on its own (Ask reads these); `search` is what the docs search ranks,
 *  which for a page record adds the page title's weight and the page's contents. */
export interface PreparedRecord { rec: DocsRecord; fields: SearchField[]; search: SearchField[] }

/** A ranked search result. */
export interface RankedDocsRecord { rec: DocsRecord; score: number }

/** The docs scorer's field weights (heading > page title > body). */
export const HEADING_WEIGHT = 8;
export const TITLE_WEIGHT = 3;
export const BODY_WEIGHT = 1;
/** A page's own record matched in its title: above any heading, so pages lead. */
export const PAGE_TITLE_WEIGHT = 10;
/** A page's own record matched in its keywords: a page that is about the word, so above any
 *  heading, but below a page with the word in its title. */
export const KEYWORDS_WEIGHT = 9;
/** A page's own record matched somewhere in its contents: below any section's own
 *  text, so a section that uses the term still outranks a page that only contains the term. */
export const PAGE_CONTENTS_WEIGHT = 0.5;

/** Fold a raw record list into the prebuilt-haystack shape once. */
export function prepareRecords(records: unknown): PreparedRecord[] {
  const list = Array.isArray(records) ? (records as DocsRecord[]) : [];
  const contents = new Map<string, string[]>();
  for (const rec of list) {
    const parts = contents.get(rec.p) ?? [];
    parts.push(String(rec.h ?? ''), String(rec.x ?? ''));
    contents.set(rec.p, parts);
  }
  // A page's title is on each of its records, so it is folded once.
  const titles = new Map<string, string>();
  const foldTitle = (raw: string): string => {
    const known = titles.get(raw);
    if (known !== undefined) return known;
    const folded = foldIndexText(raw);
    titles.set(raw, folded);
    return folded;
  };
  return list.map((rec): PreparedRecord => {
    const heading = { text: foldIndexText(String(rec.h ?? '')), weight: HEADING_WEIGHT };
    const title = foldTitle(String(rec.t ?? ''));
    const body = { text: foldIndexText(String(rec.x ?? '')), weight: BODY_WEIGHT };
    const keywords = rec.k ? foldIndexText(rec.k) : '';
    const fields = [
      heading,
      { text: title, weight: TITLE_WEIGHT },
      body,
      ...(keywords ? [{ text: keywords, weight: TITLE_WEIGHT }] : []),
    ];
    const search = rec.h
      ? fields
      : [
          heading,
          { text: title, weight: PAGE_TITLE_WEIGHT },
          body,
          ...(keywords ? [{ text: keywords, weight: KEYWORDS_WEIGHT }] : []),
          { text: fold((contents.get(rec.p) ?? []).join(' ')), weight: PAGE_CONTENTS_WEIGHT },
        ];
    return { rec, fields, search };
  });
}

/** A record's address under its /info base, with its heading: create/using.html#save, or
 *  formats/svg/ for a generated page. */
export function docsRecordAddress(rec: Pick<DocsRecord, 'p' | 'a'>): string {
  return docsPageAddress(rec.p) + (rec.a ? `#${rec.a}` : '');
}

/** Fold a query and split it into tokens, exactly as the app's search does. */
export { tokenize } from './match.ts';

/** The everyday questions, matched before any ranking (lib/ask/question-match.ts). Exported
 *  here so the /info search gets them in the same bundle. */
export { matchQuestion, prepareQuestions } from '../ask/question-match.ts';

/** Every record matching every token, best first. On an equal score a page comes
 *  before a section, and otherwise the index order holds. A question in Japanese or
 *  Chinese is split into words the reader never separated, so when no record has all of
 *  them the records with the most of them answer instead (at least half). */
export function rankDocs(records: readonly PreparedRecord[], tokens: readonly string[]): RankedDocsRecord[] {
  if (!tokens.length) return [];
  const all = rankWith(records, (fields) => scoreHaystack(fields, tokens));
  if (all.length || tokens.length < 2 || !tokens.some(hasCjk)) return all;
  const found = (fields: readonly SearchField[]): number[] => tokens.map((t) => scoreHaystack(fields, [t])).filter((n) => n > 0);
  const most = records.reduce((n, r) => Math.max(n, found(r.search).length), 0);
  if (most * 2 < tokens.length) return [];
  return rankWith(records, (fields) => {
    const hits = found(fields);
    return hits.length === most ? hits.reduce((sum, n) => sum + n, 0) : 0;
  });
}

type ScoreOf = (fields: readonly SearchField[]) => number;

function rankWith(records: readonly PreparedRecord[], scoreOf: ScoreOf): RankedDocsRecord[] {
  const hits: Hit[] = [];
  for (let i = 0; i < records.length; i++) {
    const { rec, search } = records[i]!;
    const score = scoreOf(search);
    if (score > 0) hits.push({ rec, score, search, i });
  }
  hits.sort((a, b) => b.score - a.score || Number(!!a.rec.h) - Number(!!b.rec.h) || a.i - b.i);
  return ownLanguageFirst(hits, scoreOf).map(({ rec, score }) => ({ rec, score }));
}

type Hit = RankedDocsRecord & { search: readonly SearchField[]; i: number };

/** Put the pages in the reader's language ahead of the ones still in English. One
 *  exception: an English page matched in its title comes before the pages that only
 *  mention the term, so a search for MCP on the Arabic site finds the MCP page. The
 *  scores are lowered to follow this order, because the app sorts by score again. */
function ownLanguageFirst(hits: Hit[], scoreOf: ScoreOf): Hit[] {
  const own = hits.filter((hit) => !hit.rec.e);
  const english = hits.filter((hit) => hit.rec.e);
  if (!own.length || !english.length) return hits;
  const inTitle = (hit: Hit): boolean => scoreOf(hit.search.filter((field) => field.weight >= TITLE_WEIGHT)) > 0;
  let named = own.length;
  while (named && !inTitle(own[named - 1]!)) named--;
  const titled = english.filter((hit) => !hit.rec.h && inTitle(hit));
  const order = [...own.slice(0, named), ...titled, ...own.slice(named), ...english.filter((hit) => !titled.includes(hit))];
  let limit = Infinity;
  return order.map((hit) => {
    limit = Math.min(limit, hit.score);
    return { ...hit, score: limit };
  });
}
