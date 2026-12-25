// SPDX-License-Identifier: MPL-2.0
/**
 * The landing fragment contract (plans/123): the /info front door renders inside the app
 * at #/docs/index, through the same fragment rehost every other docs page uses.
 *
 * Two halves have to agree, and neither can see the other - docs/build.ts writes the
 * built pages, shells/web reads them - so nothing but a test can hold them
 * together:
 *
 *  1. THE MARKER. Every built index.html wraps its body in `<main class="docs-landing
 *     page-index">`. It is deliberately not a `.docs-content` (that class carries article
 *     typography which would out-specify the landing's band rules), so the reader's
 *     extractor accepts both, and a build that dropped the wrapper would leave
 *     #/docs/index showing "could not be displayed" in all 27 locales.
 *  2. THE NEUTRALIZER. styles/parts/docs-landing.css - the ONE band stylesheet build.ts
 *     inlines and the reader injects - hides every band with `.reveal{opacity:0}` until a
 *     page script adds `.visible`. The reader strips fetched scripts by design, so
 *     lib/docs-landing.ts ships an override. If the `.reveal` rule ever leaves that file
 *     the override becomes dead weight; while it is there, the override is mandatory.
 *
 * Pure file reads, no build step: this runs in `pnpm test` against the committed output.
 */
import { test } from 'node:test';
import { LANGS, LANG_META } from '../engine/src/lang.ts';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INFO = join(ROOT, 'shells/web/public/info');
const WEB_SRC = join(ROOT, 'shells/web/src');

const MARKER = '<main class="docs-landing page-index"';

/** The built English page plus every locale directory that carries an index.html. */
function landingPages(): string[] {
  const out = [join(INFO, 'index.html')];
  for (const name of readdirSync(INFO, { withFileTypes: true })) {
    if (!name.isDirectory() || !/^[a-z]{2}(?:-[a-z]+)?$/.test(name.name)) continue;
    const p = join(INFO, name.name, 'index.html');
    if (existsSync(p)) out.push(p);
  }
  return out;
}

test('every built /info landing wraps its body in the .docs-landing fragment marker', (t) => {
  // Reads the BUILT docs site; the built .html pages are gitignored, so runners
  // that never run build:info (CI) have nothing to check. Skip with a reason -
  // the ship gate and local runs, where the site is built, still enforce this.
  if (!existsSync(join(INFO, 'index.html'))) {
    t.skip('no built /info on disk (run pnpm run build:info) - enforced where the site is built');
    return;
  }
  const pages = landingPages();
  // Non-vacuity: 27 locales ship today (English unprefixed + 26 directories).
  assert.ok(pages.length >= 20, `only ${pages.length} landing pages found under ${INFO}`);
  assert.ok(
    pages.some((p) => p.endsWith('/de/index.html')),
    'the German landing is built (a locale sweep that silently found only English proves nothing)',
  );

  const missing = pages
    .filter((p) => !readFileSync(p, 'utf8').includes(MARKER))
    .map((p) => p.slice(INFO.length + 1));
  assert.deepEqual(missing, [], `landing pages with no ${MARKER}> wrapper: ${missing.join(', ')}`);
});

test('the reader extracts .docs-landing beside .docs-content', () => {
  // The extraction moved into lib/docs-rehost.ts, shared with the specification browser
  // (views/document-model.ts), so the reader is the view and the module it rehosts through.
  const view = readFileSync(join(WEB_SRC, 'views/docs.ts'), 'utf8');
  const rehost = readFileSync(join(WEB_SRC, 'lib/docs-rehost.ts'), 'utf8');
  assert.ok(
    rehost.includes(`DOC_FRAGMENT_SELECTOR = '.docs-content, .docs-landing'`),
    'lib/docs-rehost.ts must accept both fragment markers',
  );
  assert.ok(view.includes('docs-rehost.ts'), 'views/docs.ts rehosts through lib/docs-rehost.ts');
  assert.ok(
    !/slug === 'index' \? 'quickstart'/.test(view),
    'the #/docs/index -> quickstart alias is gone: the landing rehosts for real now',
  );
});

test('the shared landing stylesheet still hides bands until .visible, so the override stays', () => {
  const css = readFileSync(join(WEB_SRC, 'styles/parts/docs-landing.css'), 'utf8');
  assert.ok(css.includes('.reveal{'), 'docs-landing.css declares the scroll-reveal start state');
  assert.ok(
    /\.reveal\{opacity:0/.test(css),
    'the reveal start state is still opacity:0 (what the in-app neutralizer exists to undo)',
  );

  const mod = readFileSync(join(WEB_SRC, 'lib/docs-landing.ts'), 'utf8');
  assert.ok(mod.includes('@scope (.docs-landing)'), 'the band CSS is injected scoped, never loose in the shell');
  assert.ok(
    /\.docs-reader--landing \.reveal/.test(mod),
    'the in-app reveal neutralizer is present (without it every band mounts invisible)',
  );
});

test('the Form homepage and introductory guides share a translated opening and working links', () => {
  for (const lang of LANGS) {
    const copy = JSON.parse(readFileSync(join(ROOT, 'docs/site/form.json'), 'utf8')) as Record<string, string>;
    const catalog = lang === 'en' ? {} : JSON.parse(readFileSync(join(ROOT, 'docs/i18n', lang, 'site.json'), 'utf8'));
    for (const key of Object.values(copy)) {
      if (lang !== 'en') assert.ok(catalog[key]?.trim(), `${lang}: missing ${key}`);
    }
    const prefix = lang === 'en' ? '' : lang + '/';
    if (!existsSync(join(INFO, prefix, 'index.html'))) continue;
    const home = readFileSync(join(INFO, prefix, 'index.html'), 'utf8');
    const meta = LANG_META[lang];
    assert.ok(home.includes(`class="form-page" lang="${meta.htmlLang}" dir="${meta.dir ?? 'ltr'}"`), lang);
    assert.ok(home.includes(`<h1>${catalog[copy.brandLine!] ?? copy.brandLine}<br>`), lang);
    assert.ok(home.includes('data-group="Libraries" aria-pressed="false"'), lang);
    const guides = /<details class="guides">([\s\S]*?)<\/details>/.exec(home)?.[1] ?? '';
    const links = [...guides.matchAll(/href="([^"]+)"/g)].map(m => m[1]!);
    assert.ok(links.includes(`/info/${prefix}start/quickstart.html`), lang);
    assert.ok(links.includes(`/info/${prefix}start/what-is-lolly.html`), lang);
    for (const link of links) {
      assert.ok(link.startsWith('/info/' + prefix) && existsSync(join(INFO, link.slice(6))), link);
    }
    for (const page of ['create/find-your-work', 'trust/privacy']) {
      const html = readFileSync(join(INFO, prefix, page + '.html'), 'utf8');
      const main = /<main[\s\S]*?<\/main>/.exec(html)?.[0] ?? '';
      for (const [, id] of main.matchAll(/href="#([\w-]+)"/g)) {
        assert.ok(html.includes(` id="${id}"`), `${lang} ${page} #${id}`);
      }
    }
    for (const slug of ['quickstart', 'what-is-lolly']) {
      const guide = readFileSync(join(INFO, prefix, 'start', slug + '.html'), 'utf8');
      assert.equal(guide.match(/<h1\b/g)?.length, 1, slug);
      assert.ok(guide.includes('class="guide-opening"'), slug);
      assert.ok(guide.includes(`href="/info/${prefix}create/collaborate.html"`), slug);
      const steps = /<div class="md-steps">([\s\S]*?)<\/ol>/.exec(guide)?.[1] ?? '';
      if (slug === 'quickstart') {
        const anchors = [...steps.matchAll(/href="#([^"]+)"/g)];
        assert.equal(anchors.length, 3, lang);
        for (const [, id] of anchors) assert.ok(guide.includes(`<h2 id="${id}"`), `${lang} #${id}`);
      }
    }
  }
});

test('production examples and search descriptions use the reader’s language', () => {
  const copy = JSON.parse(readFileSync(join(ROOT, 'docs/site/production.json'), 'utf8')) as Record<string,string>;
  for (const lang of LANGS) {
    const catalog = lang === 'en' ? {} : JSON.parse(readFileSync(join(ROOT,'docs/i18n',lang,'site.json'),'utf8'));
    for (const word of Object.values(copy)) {
      if (lang !== 'en') assert.ok(catalog[word]?.trim(), lang + ' · ' + word);
    }
    const index=join(INFO,lang==='en'?'':lang,'index.html');
    if(!existsSync(index))continue;
    const html=readFileSync(index,'utf8');
    const local=(key:string)=>catalog[copy[key]!]??copy[key]!;
    const data=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1]??'{}');
    const graph: Record<string, any>[] = data['@graph'];
    const app = graph.find(node => node['@type'] === 'SoftwareApplication');
    const page = graph.find(node => node['@type'] === 'WebPage');
    assert.ok(app?.description.includes(local('intro')), lang);
    assert.ok(app?.featureList.includes(local('title')), lang);
    assert.equal(page?.url, 'https://lolly.tools/info/' + (lang === 'en' ? '' : lang + '/'));
    assert.equal(app?.url, 'https://lolly.tools/info/');
    assert.equal(page?.about['@id'], app?.['@id']);
    assert.ok(html.includes('id="savings"') && html.includes(local('videos')),lang);
    assert.ok(html.includes('hreflang="x-default"'),lang);
  }
});
