// SPDX-License-Identifier: MPL-2.0
/**
 * What a page in another language needs besides its translation: links that stay in the
 * reader's language, and the note at the top of a page that is still in English.
 *
 * Plain string functions, so tests/docs-locale-page.test.ts can run them without the site
 * build. docs/build.ts passes in the languages, the rail order and the translations.
 */
import { escAttr } from '../packages/docs-render/src/esc.ts';

// ── Links ────────────────────────────────────────────────────────────────────

export interface LocalePage {
  /** The page in the reader's language, without a section. */
  href: string;
  /** The section an old address opens at (manifest `aliasAnchors`). */
  anchor?: string;
  /** English section ids on this page, and the ids a translation gave the same sections. */
  sections?: ReadonlyMap<string, string>;
}

/** Point every documentation link in an article at the reader's own language. `find` has
 *  the page for a path under /info/, or null for a file that all languages share. */
export function localizeLinks(html: string, find: (path: string) => LocalePage | null): string {
  return html.replace(/(\s)href="\/info\/([^"#?]*)(\?[^"#]*)?(?:#([^"]*))?"/g, (link, space: string, path: string, query = '', hash?: string) => {
    const page = find(path);
    if (!page) return link;
    const section = hash ?? page.anchor ?? '';
    const id = page.sections?.get(section) ?? section;
    return `${space}href="${page.href}${query}${id ? `#${id}` : ''}"`;
  });
}

// ── The note on an English page ──────────────────────────────────────────────

export interface RailRow { slug: string; label: string; group: string }

/** The translated page to offer in place of `slug`: the nearest one in its own group of
 *  the section's rail (the later page when two are equally near), then the section's hub,
 *  which is the first row, then the nearest one in the rest of the section. Null when the
 *  section has no other translated page. */
export function nearestTranslated(rows: readonly RailRow[], slug: string, translated: (slug: string) => boolean): RailRow | null {
  // A page outside the rail (a file format, a genre) starts from the hub.
  const at = Math.max(0, rows.findIndex((row) => row.slug === slug));
  const near = rows
    .map((row, i) => ({ row, rank: i && row.group === rows[at]!.group ? 0 : i ? 2 : 1, steps: Math.abs(i - at) + (i < at ? 0.5 : 0) }))
    .filter(({ row }) => row.slug !== slug && translated(row.slug))
    .sort((a, b) => a.rank - b.rank || a.steps - b.steps);
  return near[0]?.row ?? null;
}

type Translate = (s: string) => string;

/** lang and dir for a string that has no translation, or '' when it has one. */
export function englishAttrs(s: string, t: Translate): string {
  return t(s) === s ? ' lang="en" dir="ltr"' : '';
}

/** The note over an English article: the page's description when that has a translation,
 *  one line about the language, and a link to the nearest translated page. */
export function untranslatedNote(htmlLang: string, t: Translate, page: { description?: string; near: { href: string; label: string } | null }): string {
  const { description, near } = page;
  const summary = description && t(description) !== description
    ? `<p class="docs-untranslated-summary">${escAttr(t(description))}</p>` : '';
  const line = t('This page is in English for now.');
  const next = t('In your language: {page}');
  const link = near ? `<a href="${escAttr(near.href)}" lang="${htmlLang}">${escAttr(t(near.label))}</a>` : '';
  const words = escAttr(near ? `${line} ${next}` : line).replace('{page}', () => link);
  return `<div class="docs-untranslated">${summary}<p class="docs-untranslated-note"${englishAttrs('This page is in English for now.', t)}>${words}</p></div>`;
}
