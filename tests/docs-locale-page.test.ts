// SPDX-License-Identifier: MPL-2.0
/**
 * docs/locale-page.ts: links that stay in the reader's language, and the note on a page
 * that is still in English.
 *
 * Run: node --test tests/docs-locale-page.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { englishAttrs, localizeLinks, nearestTranslated, untranslatedNote, type LocalePage, type RailRow } from '../docs/locale-page.ts';

const PAGES: Record<string, LocalePage> = {
  'create/exporting.html': { href: '/info/fr/create/exporting.html', sections: new Map([['print-pdf', 'pdf-impression']]) },
  'old-export.html': { href: '/info/fr/create/exporting.html', anchor: 'print-pdf', sections: new Map([['print-pdf', 'pdf-impression']]) },
  'build/mcp.html': { href: '/info/fr/build/mcp.html' },
};
const find = (path: string): LocalePage | null => PAGES[path] ?? null;

test('an article link goes to the page in the reader\'s language', () => {
  assert.equal(localizeLinks('<a class="x" href="/info/build/mcp.html">MCP</a>', find), '<a class="x" href="/info/fr/build/mcp.html">MCP</a>');
  assert.equal(localizeLinks('<a href="/info/build/mcp.html?theme=dark#recipes">MCP</a>', find), '<a href="/info/fr/build/mcp.html?theme=dark#recipes">MCP</a>');
});

test('a section link uses the id the translated page has', () => {
  assert.equal(localizeLinks('<a href="/info/create/exporting.html#print-pdf">PDF</a>', find), '<a href="/info/fr/create/exporting.html#pdf-impression">PDF</a>');
  assert.equal(localizeLinks('<a href="/info/old-export.html">PDF</a>', find), '<a href="/info/fr/create/exporting.html#pdf-impression">PDF</a>', 'an old address opens at its section');
});

test('files that every language shares, app links and other sites are unchanged', () => {
  for (const html of ['<a href="/info/shots/design.svg">x</a>', '<a href="/#/tool/chart">x</a>', '<a href="https://example.com/info/build/mcp.html">x</a>', '<a data-href="/info/build/mcp.html">x</a>', '<a href="#here">x</a>']) {
    assert.equal(localizeLinks(html, find), html);
  }
});

const RAIL: RailRow[] = [
  { slug: 'hub', label: 'Create', group: '' },
  { slug: 'a', label: 'A', group: 'Design' },
  { slug: 'b', label: 'B', group: 'Design' },
  { slug: 'c', label: 'C', group: 'Design' },
  { slug: 'd', label: 'D', group: 'Export' },
  { slug: 'e', label: 'E', group: 'Export' },
];
const nearest = (slug: string, ...translated: string[]) => nearestTranslated(RAIL, slug, (s) => translated.includes(s))?.slug ?? null;

test('the note offers the nearest translated page of the group, then the hub, then the section', () => {
  assert.equal(nearest('b', 'hub', 'a', 'c'), 'c', 'the later page when two are equally near');
  assert.equal(nearest('b', 'hub', 'a', 'd'), 'a', 'a page of the same group before a nearer page of another');
  assert.equal(nearest('b', 'hub', 'd'), 'hub');
  assert.equal(nearest('b', 'e', 'd'), 'd');
  assert.equal(nearest('b', 'b'), null, 'never the page itself');
  assert.equal(nearest('not-in-the-rail', 'hub', 'a'), 'hub');
});

const FR: Record<string, string> = {
  'This page is in English for now.': 'Cette page est en anglais pour le moment.',
  'In your language: {page}': 'Dans ta langue : {page}',
  'Draw a chart.': 'Dessine un graphique.',
  Create: 'Créer',
};
const fr = (s: string): string => FR[s] ?? s;
const none = (s: string): string => s;

test('the note has the translated description, one line about the language and a link', () => {
  assert.equal(
    untranslatedNote('fr', fr, { description: 'Draw a chart.', near: { href: '/info/fr/creators.html', label: 'Create' } }),
    '<div class="docs-untranslated"><p class="docs-untranslated-summary">Dessine un graphique.</p>'
      + '<p class="docs-untranslated-note">Cette page est en anglais pour le moment. Dans ta langue : <a href="/info/fr/creators.html" lang="fr">Créer</a></p></div>',
  );
});

test('a string with no translation is marked as English, and an English description is left out', () => {
  const html = untranslatedNote('ar', none, { description: 'Draw a chart.', near: { href: '/info/ar/creators.html', label: 'Create' } });
  assert.doesNotMatch(html, /docs-untranslated-summary/);
  assert.match(html, /<p class="docs-untranslated-note" lang="en" dir="ltr">/);
  assert.equal(englishAttrs('Create', fr), '');
  assert.equal(englishAttrs('Chart', fr), ' lang="en" dir="ltr"');
});

test('a label with markup characters stays text', () => {
  const html = untranslatedNote('fr', none, { near: { href: '/info/fr/x.html', label: 'Q&A <new> $& $1' } });
  assert.match(html, />Q&amp;A &lt;new&gt; \$&amp; \$1<\/a>/);
});

test('the Vietnamese heading face is set beside the default, outside the cascade layers', () => {
  // A rule inside a layer loses to the unlayered :root value, whatever its selector.
  const css = readFileSync(new URL('../docs/build.ts', import.meta.url), 'utf8');
  const value = css.indexOf("--docs-display:'Outfit',var(--font-brand);");
  const rule = css.indexOf('\nhtml:lang(vi){--docs-display:var(--font-brand)}');
  const layer = css.indexOf('\n@layer base {', value);
  assert.ok(value > 0 && value < rule && rule < layer, 'after the default and before the first layer block');
});

// The built site, when it is there: docs/build.ts runs these for real.
const output = new URL('../shells/web/public/info/', import.meta.url);
const page = new URL('ar/build/mcp.html', output);
test('a built English page in Arabic has the note, the EN marks and Arabic links', {
  skip: existsSync(page) ? false : 'built /info/ar output is absent',
}, () => {
  const html = readFileSync(page, 'utf8');
  assert.match(html, /<html lang="ar"[^>]*dir="rtl"[^>]*style="--docs-english:'[^']+'"/);
  const main = /<main[^>]*>/.exec(html)![0];
  assert.match(main, /lang="en" dir="ltr"/);
  const note = html.indexOf('class="docs-untranslated"');
  assert.ok(note > 0 && note < html.indexOf(main), 'the note is before the English article');
  assert.match(html, /<ul class="docs-toc-list" lang="en" dir="ltr">/);
  assert.match(html, /<a href="\/info\/ar\/[^"]+"[^>]*hreflang="en"/);
  const article = html.slice(html.indexOf(main), html.indexOf('</main>'));
  assert.deepEqual([...article.matchAll(/<a\b[^>]*\shref="(\/info\/(?!ar\/)[^"]+\.html[^"]*)"/g)].map((m) => m[1]).filter((href) => !/^\/info\/(figures|spec)\//.test(href!)), []);
});
