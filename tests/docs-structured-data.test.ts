// SPDX-License-Identifier: MPL-2.0
/**
 * What a search engine or an agent reads from the built /info site besides the text.
 *
 *  - every English article has its breadcrumbs, and each address in them is a page;
 *  - the app's version is the one in shells/web/package.json;
 *  - each date is a day that has passed, and no page has a date that git cannot support;
 *  - no address in agents.md, llms.txt or the well-known file is missing from the site;
 *  - the home page gives the site's name.
 *
 * Run directly: node --test tests/docs-structured-data.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS } from '../engine/src/lang.ts';
import { WORK_VERSION } from '../docs/agents-pages.ts';
import { readAppVersion, readVersionFacts } from '../docs/version-tokens.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BUILT = join(ROOT, 'shells/web/public/info');
const SITE = 'https://lolly.tools/info/';
const read = (path: string): string => readFileSync(join(BUILT, path), 'utf8');
const skip = existsSync(join(BUILT, 'sitemap.xml')) && existsSync(join(BUILT, 'formats/index.html')) ? false : 'no built /info on disk';

type Node = Record<string, unknown>;
const ldOf = (html: string): Node[] =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(m => JSON.parse(m[1]!) as Node)
    .flatMap(d => (d['@graph'] as Node[] | undefined) ?? [d]);

/** The file behind an /info address, or null when it is not one this site serves. */
const fileFor = (url: string): string => {
  const path = url.slice(SITE.length).replace(/[?#].*$/, '');
  return path === '' || path.endsWith('/') ? `${path}index.html` : path;
};

const LOCALE_DIRS = new Set<string>(LANGS.filter(l => l !== 'en'));
const pages = (): string[] => (readdirSync(BUILT, { recursive: true }) as string[])
  .filter(f => f.endsWith('.html') && !LOCALE_DIRS.has(f.split('/')[0]!) && f !== 'index.html')
  .filter(f => /<main\b[^>]*id="docs-main"/.test(read(f)))
  .sort();

test('every English page has breadcrumbs that lead to pages', { skip }, () => {
  for (const page of pages()) {
    const crumbs = ldOf(read(page)).filter(n => n['@type'] === 'BreadcrumbList');
    assert.equal(crumbs.length, 1, `${page} has ${crumbs.length} breadcrumb lists`);
    const items = crumbs[0]!.itemListElement as Array<{ position: number; name: string; item: string }>;
    assert.ok(items.length >= 2, page);
    assert.deepEqual(items.map(i => i.position), items.map((_, i) => i + 1), page);
    for (const { name, item } of items) {
      assert.ok(name, page);
      assert.ok(item.startsWith(SITE) && existsSync(join(BUILT, fileFor(item))), `${page}: ${item} is not a page`);
    }
    assert.equal(fileFor(items.at(-1)!.item), page, 'the last crumb is the page');
  }
});

test('the app and Lolly Work are described with their released versions', { skip }, () => {
  const app = ldOf(read('index.html')).find(n => n['@id'] === 'https://lolly.tools/#software')!;
  assert.equal(app.softwareVersion, readAppVersion(ROOT));
  assert.equal((app.isRelatedTo as Node).softwareVersion, readVersionFacts(ROOT).work.version);
});

test('the version of Lolly Work in the agent files comes from the version facts', () => {
  assert.equal(WORK_VERSION, readVersionFacts(ROOT).work.version);
  for (const file of ['docs/agents-pages.ts', 'docs/build.ts']) {
    const source = readFileSync(join(ROOT, file), 'utf8');
    assert.equal(/Lolly Work \d+\.\d+\S* Helm/.exec(source)?.[0], undefined, `${file} has a typed version`);
  }
});

test('a date in the sitemap or on a page is a day that has passed', { skip }, () => {
  const today = new Date().toISOString().slice(0, 10);
  const dates = [...read('sitemap.xml').matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map(m => m[1]!);
  for (const page of pages()) {
    const article = ldOf(read(page)).find(n => n['@type'] === 'TechArticle');
    if (article?.dateModified) dates.push(String(article.dateModified));
  }
  for (const date of dates) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today, date);
});

test('no address in the agent files is missing from the site', { skip }, () => {
  const missing: string[] = [];
  for (const file of ['agents.md', 'llms.txt', 'well-known-lolly.json', 'agent-instructions.md']) {
    for (const [url] of read(file).matchAll(/https:\/\/lolly\.tools\/info\/[^\s)"'`>\]]*/g)) {
      const clean = url.replace(/[.,;:]+$/, '');
      // A pattern such as tools/<id>/SKILL.md is not an address.
      if (/[{}*<…]/.test(clean)) continue;
      if (!existsSync(join(BUILT, fileFor(clean)))) missing.push(`${file}: ${clean}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});

test('the home page gives the name of the site', () => {
  const site = ldOf(readFileSync(join(ROOT, 'shells/web/index.html'), 'utf8')).find(n => n['@type'] === 'WebSite')!;
  assert.equal(site.name, 'Lolly Tools');
  assert.equal(site.url, 'https://lolly.tools/');
});
