// SPDX-License-Identifier: MPL-2.0
/**
 * The records of the docs search index (search-index.json), cut from a rendered page.
 *
 * One record per SECTION, not per page: a page like Export a file has more than twenty
 * sections, and the paragraph is what a reader wants. The records are built from the
 * RENDERED HTML rather than the Markdown, so the anchors are the ids that exist on the
 * page. docs/build.ts writes one file per language, for the /info search, the app's
 * spotlight and Ask Lolly. shells/web/src/lib/search/docs-rank.ts ranks the records.
 */
import type { DocsRecord } from '../shells/web/src/lib/search/docs-rank.ts';

export type SearchRecord = DocsRecord & { i: string };

/** Longest section body kept per record. The lead of a section carries almost all
 *  of its search signal, and an uncapped index is ~4x the size for the tail. */
export const SEARCH_SNIPPET_MAX = 200;
/** The same budget in UTF-8 bytes. A script that spends three bytes on a
 *  character (Bengali, Hindi, Japanese, Chinese) would otherwise carry an index
 *  three times the size of the English one for the same reading, and the
 *  per-locale ceiling tests/docs-search-index.test.ts holds is in bytes. */
export const SEARCH_SNIPPET_MAX_BYTES = 76;
const utf8 = new TextEncoder();

/** A section body cut to the character budget, then to the byte budget on a
 *  code-point boundary, so no snippet ends in half a character. */
export function clipSnippet(text: string): string {
  const chars = Array.from(text.slice(0, SEARCH_SNIPPET_MAX));
  while (chars.length && utf8.encode(chars.join('')).length > SEARCH_SNIPPET_MAX_BYTES) chars.pop();
  return chars.join('');
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ',
};

/** Rendered HTML as the plain text a person reads, on one line. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, (e) => HTML_ENTITIES[e.toLowerCase()] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface PageRecordOpts {
  /** The page's sidebar glyph, so the app's search can show it beside a result. */
  icon?: string;
  /** The manifest's `keywords`: matched, never shown. */
  keywords?: string;
  /** The text shown under the page's own result, in place of its first words. The /info
   *  entrance opens with a menu, so it uses its description. */
  intro?: string;
  /** The text is English inside another language's index. */
  english?: boolean;
  /** One record for the page and none for its sections. The generated format, conversion
   *  and hub pages use it: their headings are the same on every page. */
  pageOnly?: boolean;
}

/** A section heading (h2 to h4), or a disclosure: a `::: details` block, or a question on the
 *  Questions & answers page. A disclosure has its own address and its title is a <summary>,
 *  so without the second form nothing inside one could be found. */
const SECTION = /<h([2-4])\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/h\1>|<details class="[^"]*\bdoc-details\b[^"]*" id="([^"]*)"[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>/g;
/** The page's own title and trail. Both repeat what the result already shows. */
const REPEATED = /<h1\b[^>]*>[\s\S]*?<\/h1>|<ol class="docs-crumbs[^>]*>[\s\S]*?<\/ol>/g;

/** Split one rendered page into search records: its introduction, then each section. */
export function indexSections(html: string, slug: string, title: string, opts: PageRecordOpts = {}): SearchRecord[] {
  const records: SearchRecord[] = [];
  const i = opts.icon ?? '';
  const k = opts.keywords ?? '';
  const english = opts.english ? { e: 1 as const } : {};
  const marks = [...html.matchAll(SECTION)].map((m) => ({
    h: htmlToText(m[3] ?? m[5]!), a: m[2] ?? m[4]!, start: m.index, end: m.index + m[0].length,
  }));

  // Everything above the first heading belongs to the page itself - on most pages
  // that intro is the best one-line answer to "what is this page".
  const lead = opts.intro?.slice(0, SEARCH_SNIPPET_MAX)
    ?? clipSnippet(htmlToText(html.slice(0, marks.length ? marks[0]!.start : html.length).replace(REPEATED, ' ')));
  if (lead || k) records.push({ p: slug, t: title, h: '', a: '', x: lead, i, ...(k ? { k } : {}), ...english });

  if (opts.pageOnly) return records;
  marks.forEach((mark, n) => {
    const x = clipSnippet(htmlToText(html.slice(mark.end, marks[n + 1]?.start ?? html.length)));
    // A heading with no prose under it is still worth finding - it is a place in
    // the document. One with neither heading nor body is not.
    if (mark.h || x) records.push({ p: slug, t: title, h: mark.h, a: mark.a, x, i, ...english });
  });
  return records;
}
