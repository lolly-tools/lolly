// SPDX-License-Identifier: MPL-2.0
/**
 * The Ask answer orchestrator (plans/103 M0).
 *
 * One question in, one assembled answer out. An everyday question opens the section
 * listed for it (docs/ask-questions.json); any other goes to the ranking. Both
 * retrievals always run; the intent only orders the presentation (answer.ts returns the
 * parts, the view lays them out). The best section keeps its prose and media.
 * If unavailable, the English Markdown twin supplies the full text; the index's
 * 240-char snippet is the last fallback. Every answer links to its source.
 * Answers are verbatim docs content, with nothing generated.
 */
import { LANG_META } from '../../../../../engine/src/lang.ts';
import { currentLang } from '../../i18n.ts';
import { tokenize } from '../search/match.ts';
import { hasCjk } from '../search/words.ts';
import { docsAppHrefFor, docsBase, loadDocsIndex, type DocsRecord } from '../search/docs-index.ts';
import { askLookup, type AskIntent } from './intent.ts';
import { alignPage } from './chunks.ts';
import { renderAnswerMd } from './render-md.ts';
import { retrieveDocsSections, retrieveProviderHits, type ProviderHitGroup } from './retrieve.ts';
import { answerAction, exampleHref, type AskAction } from './action.ts';
import { answerCard, focusSection } from './answer-card.ts';
import { closeQuestion, knownQuestion, questionFor } from './questions.ts';

/** How the primary answer's page/section is named under the extracted text. */
export interface AskCitation { page: string; pageTitle: string; heading: string }

/** The lead of an answer: the extracted (or snippet) section for the top docs hit. */
export interface AskPrimary {
  /** Sanitised published docs, or escape-first Markdown on fallback. */
  html: string;
  /** Published markup uses the same media and reading styles as the docs. */
  fromPage?: boolean;
  citation: AskCitation;
  /** In-app reader deep link to the exact section (`#/docs/<slug>?h=<anchor>`). */
  href: string;
  /** True when only the 240-char index snippet was available (no full section). */
  fromSnippet: boolean;
  /** The language and direction the text is written in. */
  lang?: string;
  dir?: string;
  /** A picture from the same page, when the section has none of its own. */
  picture?: string;
  /** The tool or place that does the job. */
  action?: AskAction | null;
}

/** One assembled answer. */
export interface AskAnswer {
  intent: AskIntent;
  /** The extracted documentation section, or null when nothing matched the docs. */
  primary: AskPrimary | null;
  /** The question was one of the everyday ones, so the section is the listed answer. */
  listed?: boolean;
  /** The question matched an everyday one word for word, and not only nearly. */
  exact?: boolean;
  /** Other matching sections, offered as follow-up links. */
  related: DocsRecord[];
  /** Grouped in-app hits (tools, settings, places…) for navigate/make intents. */
  toolHits: ProviderHitGroup[];
  /** Previous question when this turn deterministically refined it (plan 448). */
  refinedFrom?: string;
  /** Original standalone query to re-run if the person taps "Ask fresh". */
  rawQuery?: string;
}

/** How many related sections to offer under the primary answer. */
const RELATED_MAX = 3;

/** How many ranked sections to choose those from. */
const CANDIDATES = 40;

/** A section with no more than this share of the question's words is a guess. */
const GUESS = 0.5;

// The full-text twins are English-only static files - fetched once each, cached
// for the session (a missing twin resolves to null, never an error).
const twinCache = new Map<string, Promise<string | null>>();
function loadTwin(slug: string): Promise<string | null> {
  let p = twinCache.get(slug);
  if (!p) {
    p = fetch(`/info/${slug}.md`).then((r) => (r.ok ? r.text() : null)).catch(() => null);
    twinCache.set(slug, p);
  }
  return p;
}

/** Test seam - drop the twin cache. */
export function _resetTwinCache(): void {
  twinCache.clear();
}

/** The index cuts a long section, sometimes inside a word. End on a whole one. */
function wholeWords(text: string): string {
  if (/[.!?…。！？؟۔।]\s*$/u.test(text)) return text;
  return `${hasCjk(text) ? text.trimEnd() : text.trimEnd().replace(/\s+\S*$/u, '')}…`;
}

/** Assemble the answer for one raw question. */
export async function answerQuestion(raw: string, opts?: { refinedFrom?: string; rawQuery?: string }): Promise<AskAnswer> {
  const tokens = tokenize(raw);
  const { intent, terms } = askLookup(tokens);
  const [exact, ranked, toolHits] = await Promise.all([
    knownQuestion(raw),
    retrieveDocsSections(tokens, CANDIDATES, raw),
    retrieveProviderHits(tokens, terms),
  ]);

  const guess = !ranked.length || (ranked[0]!.coverage ?? 1) <= GUESS;
  const known = exact ?? (guess ? await closeQuestion(raw) : null);
  const [path, anchor = ''] = known?.open.split('#') ?? [];
  const found = ranked.map((hit) => hit.rec);
  // When the ranking found another section of the same guide, that section has more of the
  // person's own words.
  const listed = !exact && found[0]?.p === path ? found[0]
    : known ? (await loadDocsIndex()).find((e) => e.rec.p === path && e.rec.a === anchor)?.rec : undefined;
  let top = listed ?? (guess ? undefined : found[0]);

  let primary: AskPrimary | null = null;
  if (top) {
    const { loadDocSection } = await import('./doc-section.ts');
    let section = await loadDocSection(top);
    if (!section && !top.x) {
      // A heading with no text of its own: its first subsection has the answer.
      const records = (await loadDocsIndex()).map((e) => e.rec);
      const next = records[records.indexOf(top) + 1];
      if (next?.p === top.p) { section = await loadDocSection(next); if (section) top = next; }
    }
    if (section && listed && known && listed.a === anchor) section = { ...section, html: focusSection(section.html, known) };
    // Markdown remains available when a published page is missing or offline.
    let sectionMd: string | null = null;
    if (!section && currentLang() === 'en') {
      const twin = await loadTwin(top.p);
      if (twin) {
        const pageRecs = (await loadDocsIndex()).filter((pr) => pr.rec.p === top!.p).map((pr) => pr.rec);
        const idx = pageRecs.findIndex((r) => r.a === top!.a && r.h === top!.h);
        if (idx >= 0) sectionMd = alignPage(twin, pageRecs)[idx] ?? null;
      }
    }

    const html = section?.html ?? renderAnswerMd(sectionMd ?? wholeWords(top.x));
    const lang = section?.lang ?? (docsBase(currentLang()) === '/info' ? 'en' : currentLang());
    const card = section ? answerCard(html, lang) : null;
    primary = {
      html,
      fromPage: !!section,
      citation: { page: top.p, pageTitle: top.t, heading: top.h },
      href: docsAppHrefFor(top),
      fromSnippet: !section && sectionMd === null,
      lang,
      dir: section?.dir ?? (lang === 'en' ? 'ltr' : LANG_META[currentLang()].dir ?? 'ltr'),
      picture: section?.picture ?? '',
      action: await answerAction(
        top,
        known ?? await questionFor(top.a ? `${top.p}#${top.a}` : top.p),
        card?.tryHref ?? '',
        exampleHref(card?.picture || section?.picture || ''),
      ),
    };
  }
  // A person chose the listed section, and the other sections of that guide are nearer to
  // the question than a page that shares one word.
  const near = (rec: DocsRecord): number => Number(!!listed && rec.p !== top?.p);
  const related = found.filter((rec) => rec !== top).sort((a, b) => near(a) - near(b)).slice(0, RELATED_MAX);

  return {
    // A bare matching asset name is a lookup too. Keep questions docs-first.
    intent: intent === 'docs' && toolHits.some(g => g.group === 'catalog')
      && !/^(how|why|what|when|which|who|can|could|is|are|do|does)$/.test(terms[0] ?? '') ? 'find' : intent,
    primary, related, toolHits, listed: !!listed, exact: !!exact,
    ...(opts?.refinedFrom ? { refinedFrom: opts.refinedFrom } : {}),
    ...(opts?.rawQuery ? { rawQuery: opts.rawQuery } : {}),
  };
}
