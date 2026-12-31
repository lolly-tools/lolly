// SPDX-License-Identifier: MPL-2.0
/**
 * LOLLY_INFO_LOCALES in the docs build and the web build.
 *
 * docs/build.ts builds the whole site when it is imported, so these checks read its
 * source, as other docs-build tests do. The behaviour behind them (an English-only
 * build writes /info and no locale tree, links every other locale at lolly.tools and
 * lists only its own pages in the sitemap) is the lolly.ing preview build, measured in
 * the change that added the knob. The parser and the shell's links are tested for
 * behaviour in shells/web/src/lib/info-locales.test.ts.
 */
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const build = readFileSync(new URL('../docs/build.ts', import.meta.url), 'utf8');
const vite = readFileSync(new URL('../shells/web/vite.config.js', import.meta.url), 'utf8');

test('the docs build reads the list with the shell\'s own parser, every locale by default', () => {
  assert.match(build, /import \{ parseInfoLocales \} from '\.\.\/shells\/web\/src\/lib\/info-locales\.ts';/);
  assert.match(build, /const BUILT_LANGS: readonly Lang\[\] = parseInfoLocales\(process\.env\.LOLLY_INFO_LOCALES\) \?\? LANGS;/);
  assert.match(build, /const SITE_URL = 'https:\/\/lolly\.tools';/);
});

test('pages, search indexes and redirect stubs are written for built locales only', () => {
  assert.match(build, /for \(const lang of BUILT_LANGS\) \{\n\s+activeCatalog = loadSiteCatalog\(lang\);/);
  assert.match(build, /for \(const lang of BUILT_LANGS\) for \(const original of stubs\) \{/);
  assert.doesNotMatch(build, /for \(const lang of LANGS\) \{\n\s+activeCatalog/);
  // A tree an earlier full build left in the output directory does not ship. A preview of
  // a few pages leaves the rest of the output alone.
  assert.match(build, /if \(!PREVIEW_PAGES\.size && lang !== 'en' && !BUILT_LANGS\.includes\(lang\)\) rmSync\(resolve\(outDir, lang\), \{ recursive: true, force: true \}\);/);
});

test('the language switcher links a locale this build leaves out at lolly.tools', () => {
  assert.match(build, /function localeLink\(lang: Lang, slug: string\): string \{\n\s+return BUILT_LANGS\.includes\(lang\) \? localeHref\(lang, slug\) : `\$\{SITE_URL\}\$\{localeHref\(lang, slug\)\}`;/);
  assert.match(build, /class="lang-menu-item" data-lang="\$\{l\}" data-href="\$\{esc\(localeLink\(l, slug\)\)\}"/);
});

test('HTML and sitemap share the translated locales and the sitemap only lists built pages', () => {
  assert.ok(build.includes('const languages = indexedLanguages(page.slug)'));
  assert.ok(build.includes('const languages = indexedLanguages(slug)'));
  assert.ok(build.includes('languages.filter(lang => BUILT_LANGS.includes(lang))'));
  assert.ok(build.includes("resolvePageSrc(page, lang) !== resolvePageSrc(page, 'en')"));
});

const output = new URL('../shells/web/public/info/', import.meta.url);
test('English fallback pages keep the language menu without claiming a translation', {
  skip: !existsSync(new URL('ja/start/quickstart.html', output))
    ? 'built /info/ja output is absent'
    : false,
}, () => {
  const read = (path: string) => readFileSync(new URL(path, output), 'utf8');
  const sitemap = read('sitemap.xml');
  checkHomepageImages(read('index.html'), sitemap);
  checkLandingPicker(read('index.html'), true);
  checkLandingPicker(read('ja/index.html'), false);
  const chapter = 'https://lolly.tools/info/spec/document-model/conformance.html';
  assert.ok(sitemap.includes(`<loc>${chapter}</loc>`));
  assert.ok(!sitemap.includes('/info/ja/spec/'));
  for (const path of ['formats/pdf/', 'convert/svg-to-pdf/']) {
    const localized = read('ja/' + path + 'index.html');
    assert.ok(localized.includes(`rel="canonical" href="https://lolly.tools/info/${path}"`));
    assert.ok(localized.includes(`"url":"https://lolly.tools/info/${path}"`));
    assert.ok(localized.includes('<meta name="robots" content="noindex, follow">'), path);
    assert.ok(!sitemap.includes(`https://lolly.tools/info/ja/${path}`));
  }
  for (const [slug, path] of [['quickstart', 'start/quickstart.html'], ['mcp', 'build/mcp.html']] as const) {
    const translated = existsSync(new URL(`../docs/i18n/ja/${slug}.md`, import.meta.url));
    const en = 'https://lolly.tools/info/' + path;
    const ja = 'https://lolly.tools/info/ja/' + path;
    const japanese = read('ja/' + path);
    assert.ok(japanese.includes(`rel="canonical" href="${translated ? ja : en}"`));
    assert.ok(japanese.includes(`<meta name="robots" content="${translated ? 'max-image-preview:large' : 'noindex, follow'}">`), path);
    assert.equal(sitemap.includes(`<loc>${ja}</loc>`), translated);
    for (const markup of [japanese, read(path), sitemap]) {
      assert.ok(markup.includes(`hreflang="x-default" href="${en}"`));
      assert.equal(markup.includes(`hreflang="ja" href="${ja}"`), translated);
    }
  }
  const landing = read('index.html');
  assert.ok(landing.includes('<title>Lolly Tools | Open-source design and rendering with MCP</title>'));
  assert.ok(!landing.includes('<title>Lolly Tools | Compare time, cost and AI tokens</title>'));
  assert.match(landing, /<nav aria-label="Info" data-nosnippet>/);
  assert.match(landing, /<form class="ed-form"[^>]*data-nosnippet>/);
  assert.match(landing, /<div class="ed-controls" data-nosnippet>/);
  assert.match(landing, /<div id="ed-settings" hidden data-nosnippet>/);
  assert.match(landing, /<div class="lang-menu"[^>]*data-nosnippet/);
  assert.match(landing, /<div class="form-tools" data-nosnippet>/);
  assert.match(landing, /class="footer-sitemap"[^>]*data-nosnippet/);
  assert.match(landing, /<div class="form-footer wrap" data-nosnippet>/);
  const guide = read('start/quickstart.html');
  assert.match(guide, /<aside class="docs-sidebar" data-nosnippet>/);
  assert.match(guide, /<footer data-nosnippet>/);
  assert.match(guide, /<div class="site-sheet" data-nosnippet>/);
});

test('English comparisons identify their author and last review in search metadata', {
  skip: !existsSync(new URL('create/compare.html', output)) ? 'built English comparisons are absent' : false,
}, () => {
  for (const [pagePath, expectedDate] of [
    ['create/compare.html', '2026-12-31'],
    ['create/compare-canva.html', '2026-12-31'],
    ['create/compare-adobe.html', '2026-12-31'],
    ['create/compare-figma.html', '2026-12-31'],
    ['create/compare-penpot.html', '2026-12-31'],
    ['create/compare-converters.html', '2026-12-31'],
    ['create/compare-render-apis.html', '2026-11-05'],
    ['create/compare-ai-design-mcps.html', '2026-12-25'],
  ] as const) {
    const html = readFileSync(new URL(pagePath, output), 'utf8');
    assert.ok(html.includes(`rel="canonical" href="https://lolly.tools/info/${pagePath}"`), pagePath);
    const tech = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] ?? '{}');
    assert.equal(tech['@type'], 'TechArticle', pagePath);
    assert.equal(tech.dateModified, expectedDate, pagePath);
    assert.equal(tech.author?.name, 'Lolly Tools', pagePath);
  }
});

test('the web build hands the same list to the shell as a build-time constant', () => {
  // Defined only when set, so a build without the list keeps its chunks as they were.
  assert.match(vite, /\.\.\.\(process\.env\.LOLLY_INFO_LOCALES \? \{ 'import\.meta\.env\.VITE_INFO_LOCALES': JSON\.stringify\(process\.env\.LOLLY_INFO_LOCALES\) \} : \{\}\),/);
});

function checkHomepageImages(html: string, sitemap: string) {
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] ?? '{}');
  const find = (type: string) => data['@graph'].find((entry: Record<string, unknown>) => entry['@type'] === type);
  const app = find('SoftwareApplication');
  assert.equal(app.softwareHelp, 'https://lolly.tools/info/');
  const media = 'https://lolly.tools/info/form-media/';
  assert.deepEqual(app.screenshot, [media + 'lab1376.svg', media + 'lab410.svg']);
  assert.equal(app.isRelatedTo.screenshot, media + 'console.svg');
  assert.equal(find('WebPage').primaryImageOfPage, app.screenshot[0]);
  const homepage = sitemap.split('<loc>https://lolly.tools/info/</loc>')[1]?.split('</url>')[0];
  for (const src of [...app.screenshot, app.isRelatedTo.screenshot]) {
    assert.ok(homepage?.includes(`<image:loc>${src}</image:loc>`));
    assert.ok(html.includes(`src="${new URL(src).pathname}"`));
  }
}

function checkLandingPicker(html: string, detectLanguage: boolean) {
  const header = html.match(/<header class="wrap">[\s\S]*?<\/header>/)?.[0] ?? '';
  assert.match(header, /class="site-fab site-fab--lang"/);
  assert.equal(html.match(/class="site-fab site-fab--lang"/g)?.length, 1);
  assert.ok(html.indexOf('class="lang-menu"') > html.indexOf('</main>'));
  assert.ok(html.indexOf('class="lang-menu"') < html.indexOf('class="form-tools"'));
  assert.equal(html.includes(' data-locales='), detectLanguage);
}

test('landing language respects overrides, storage denial, installed languages and anchors', () => {
  const script = buildSync({
    entryPoints: [fileURLToPath(new URL('../docs/landing-language.ts', import.meta.url))],
    bundle: true, write: false, format: 'iife', platform: 'browser',
  }).outputFiles[0]!.text;
  const choose = (query: string, saved?: string, locales = 'en,fr,ja') => {
    let target = '';
    runInNewContext(script, {
      URL,
      document: { currentScript: { getAttribute: () => locales } },
      navigator: { languages: ['fi', 'fr-CA', 'ja'] },
      localStorage: { getItem: () => {
        if (saved === undefined) throw new Error('storage disabled');
        return saved;
      } },
      location: { href: 'https://example.org/info/' + query, replace: (href: string) => { target = href; } },
    });
    return target;
  };
  assert.equal(choose('?campaign=42#savings'), 'https://example.org/info/fr/?campaign=42#savings');
  assert.equal(choose('', 'ja'), 'https://example.org/info/ja/');
  assert.equal(choose('?lang=en', 'ja'), '');
  assert.equal(choose('', 'en'), '');
  assert.equal(choose('', undefined, 'en,ja'), 'https://example.org/info/ja/');
  assert.equal(choose('', undefined, 'en'), '');
});
