// SPDX-License-Identifier: MPL-2.0
/**
 * In-app documentation reader (views/docs.ts) - the fragment-rehost mount path.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/docs.test.ts
 *
 * docs.ts imports a CSS module (../styles/parts/docs.css), so the run MUST use the
 * --import ./tests/css-stub.mjs hook or Node throws ERR_UNKNOWN_FILE_EXTENSION.
 *
 * What is covered: the reader fetches the built /info page, extracts its .docs-content,
 * rehosts the children into a fresh <article> inside [data-content], strips script +
 * .docs-edition-bar while keeping <style>, rewrites internal doc links toward #/docs, fills the
 * pathways / sidebar / sitemap / TOC nav slots, honours a ?h= deep link, and renders a
 * .docs-status message on a 404 or a fetch throw.
 *
 * Plus LANDING MODE (plans/123): slug 'index' fetches the real /info/index.html instead of
 * the old quickstart alias, rehosts its `.docs-landing` body, drops the rails, hydrates the
 * audience tabs without touching location.hash, opens a deep-linked FAQ <details>, points
 * the app links back into this SPA, and injects the scoped band stylesheet once.
 *
 * The last case checks that the reader, which no longer offers page narration, leaves
 * the shared music player alone across page changes.
 * With lang 'de' the fetch URL becomes /info/de/<slug>.html.
 */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';

// jsdom's CSS parser predates @scope, so appending the landing stylesheet raises a
// "Could not parse CSS stylesheet" jsdomError that dumps the whole sheet into the test
// log. Nothing here reads computed style (jsdom applies no layout anyway), so that one
// error is swallowed and every other page error still prints.
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (err: Error) => {
  if (!/Could not parse CSS stylesheet/.test(err.message)) process.stderr.write(`[jsdom] ${err.message}\n`);
});

// jsdom globals pinned onto globalThis BEFORE the dynamic import of the module under test -
// docs.ts and its import graph expect a browser realm (DOMParser, CSS.escape, localStorage).
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://lolly.tools/#/docs/quickstart',
  pretendToBeVisual: true,
  virtualConsole,
});
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
// jsdom does not ship window.CSS, so provide the one member docs.ts uses (CSS.escape in
// scrollToHeading). A minimal identifier escaper is enough for the plain heading ids here.
globalThis.CSS = (dom.window as unknown as { CSS?: typeof CSS }).CSS ?? ({
  escape: (s: string) => String(s).replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`),
} as unknown as typeof CSS);
globalThis.localStorage = dom.window.localStorage; // currentTheme() reads localStorage
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame;

const { mountDocs } = await import('./docs.ts');

// A minimal host - the reader only touches host.profile when the theme toggle is clicked,
// which no test does, so a get/set pair of no-ops is enough.
const host = {
  profile: { get: async () => ({}), set: async () => {} },
} as unknown as Parameters<typeof mountDocs>[1];

// A full /info page: a .docs-content main with headings, a script + .docs-edition-bar + style to
// exercise sanitisation, and internal doc links to exercise link rewriting - plus the nav
// landmarks (pathways / sidebar / sitemap) that live OUTSIDE .docs-content.
const PAGE_HTML = `<!doctype html><html><head><title>Quickstart - Lolly</title></head>
<body>
  <nav class="nav-group">
    <a href="/info/for-creators.html">For Creators</a>
    <a class="active" href="/info/for-builders.html">For Builders</a>
  </nav>
  <aside class="docs-sidebar">
    <a href="/info/quickstart.html">Quickstart</a>
    <a href="/info/reference.html">Reference</a>
  </aside>
  <main class="docs-content page-quickstart">
    <h1 id="top">Quickstart</h1>
    <p>Intro paragraph with an <a href="/info/quickstart.html">internal link</a> and a
      deeper <a href="/info/reference.html#config">anchored link</a>.</p>
    <a href="/info/de/manage/permissions.html#roles">Organisation roles</a>
    <style>.cmp-fig{--cmp-a:1}</style>
    <div class="docs-edition-bar"><a class="docs-edition" href="/info/editions/quickstart.pdf">PDF</a></div>
    <script>window.__docsShouldNeverRun = true;</script>
    <h2 id="one">Section One</h2>
    <p>Body one.</p>
    <h2 id="two">Section Two</h2>
    <p>Body two.</p>
    <h2 id="some-id">Deep Section</h2>
    <p>Body deep.</p>
  </main>
  <footer class="footer-sitemap">
    <a href="/info/quickstart.html">Quickstart</a>
  </footer>
</body></html>`;

/**
 * The built LANDING page, shaped like the real /info/de/index.html: a `.docs-landing`
 * <main> (never a `.docs-content`), the site-sentence <title>, a print-edition bar,
 * the app links in both built forms (`/?lang=de` for the app root, `/?lang=de#/tool/…`
 * for a seeded tool), the sticky quicknav, the audience jump pills over stacked
 * always-open cards (plan 123 D1), and an FAQ <details>. It ships no `.docs-sidebar`,
 * exactly as the real landing does.
 *
 * Two headings carry ids the real landing does not stamp: with them the "no TOC in
 * landing mode" assertion has teeth (the same two headings fill the TOC on a doc page).
 */
const LANDING_HTML = `<!doctype html><html>
<head><title>Lolly Tools</title></head>
<body>
  <nav class="nav-group">
    <a href="/info/creators.html">For Creators</a>
    <a href="/info/builders.html">For Builders</a>
  </nav>
  <main class="docs-landing page-index"><style>.docs-edition-bar{display:flex}</style>
    <div class="docs-edition-bar"><a class="docs-edition" href="/info/editions/index.pdf">PDF</a></div>
    <section class="hero reveal">
      <a href="/?lang=de" class="hero-logo-link" aria-label="Open Lolly"><img src="/info/icon.svg" alt=""></a>
      <a href="/?lang=de" class="btn btn-primary">Launch App</a>
      <a href="/info/quickstart.html" class="btn">Read the quickstart</a>
    </section>
    <nav class="quicknav" aria-label="On this page">
      <div class="quicknav-inner"><a href="#make">Make something</a><a href="#faq">FAQ</a></div>
    </nav>
    <section class="make-section" id="make">
      <h2 id="make-heading">Make something, right now</h2>
      <a class="make-card" href="/?lang=de#/tool/qr-code?url=https%3A%2F%2Flolly.tools&amp;color=%231a1a2e">QR code</a>
      <a class="make-card" href="/#/u">All the utilities</a>
    </section>
    <section class="audience-section">
      <h2 id="audience-heading">Who is it for?</h2>
      <input class="aud-radio" type="radio" name="audience" id="aud-anyone" checked>
      <input class="aud-radio" type="radio" name="audience" id="aud-press">
      <div class="audience-tabs">
        <label class="audience-tab" for="aud-anyone">Anyone</label>
        <label class="audience-tab" for="aud-press">Press</label>
      </div>
      <div class="audience-panels">
        <div class="audience-card" id="anyone">Everyday jobs.</div>
        <div class="audience-card" id="press">Press kits.</div>
      </div>
      <div class="machines-band">
        <div class="machine-card machine-card--agents" id="ai">Always open, never radio-gated.</div>
      </div>
    </section>
    <section class="faq-section" id="faq">
      <details class="faq-item" id="faq-opt-in"><summary>What happens when I opt in?</summary>
        <div class="faq-a">Nothing leaves the device.</div>
      </details>
    </section>
  </main>
  <footer><div class="footer-sitemap"><a href="/info/index.html">What?</a></div></footer>
</body></html>`;

/** A fresh, DOCUMENT-CONNECTED mount element. mountDocs bails after fetch when the view is
 *  not connected (viewEl.isConnected), so every mount target must be appended to the body. */
function freshView(): HTMLElement {
  const el = document.createElement('main');
  el.id = 'view';
  document.body.appendChild(el);
  return el;
}

let fetchUrls: string[] = [];

/** Stub fetch to serve PAGE_HTML for every request. All URLs are recorded (mountDocs fetches
 *  the page; the fire-and-forget Try-it hydration fetches a manifest), so assertions check
 *  membership rather than the single last URL. `json` returns {} so the manifest hydration is
 *  a clean no-op. */
function stubOkFetch(html = PAGE_HTML): void {
  fetchUrls = [];
  globalThis.fetch = (async (u: unknown) => {
    fetchUrls.push(String(u));
    return { ok: true, text: async () => html, json: async () => ({}) };
  }) as unknown as typeof fetch;
}

test('mounts the .docs-content fragment into a fresh article inside [data-content]', async () => {
  stubOkFetch();
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  // Non-English route => the localized fetch URL.
  assert.ok(
    fetchUrls.includes('/info/de/quickstart.html'),
    `fetched the de-localized page (saw ${JSON.stringify(fetchUrls)})`,
  );

  const article = view.querySelector('[data-content] article.docs-content');
  assert.ok(article, 'a fresh <article class="docs-content ..."> is mounted in the content column');
  // The rehosted class list is kept from the imported fragment.
  assert.ok(article!.classList.contains('page-quickstart'), 'the page-<slug> class rides across');
  // The fragment content came with it.
  assert.ok(article!.querySelector('#one'), 'a heading from the fragment is present');
  assert.ok(article!.textContent?.includes('Body one.'), 'fragment prose is present');
  // No second <main> landmark was introduced (the fragment main became an article).
  assert.equal(article!.querySelector('main'), null, 'the fragment main is rehosted, not nested');

  view.remove();
});

test('strips script and .docs-edition-bar from the fragment but keeps <style>', async () => {
  stubOkFetch();
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  const article = view.querySelector('[data-content] article.docs-content')!;
  assert.equal(article.querySelector('script'), null, 'fetched scripts are removed');
  assert.equal(article.querySelector('.docs-edition-bar'), null, 'the print-edition bar is removed');
  assert.ok(article.querySelector('style'), 'an inner <style> block survives (figure-local tokens)');

  view.remove();
});

test('strips the bar under its old .listen-bar name from a page cached before the rename', async () => {
  // /info pages the service worker cached before 2026-10-08 carry the print edition's
  // PDF chip in a `.listen-bar`. The reader must not show that chip inside the article.
  stubOkFetch(PAGE_HTML.replace('<div class="docs-edition-bar">', '<div class="listen-bar">'));
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  const article = view.querySelector('[data-content] article.docs-content')!;
  assert.equal(article.querySelector('.listen-bar'), null, 'the old-name bar is removed');
  assert.equal(article.querySelector('.docs-edition'), null, 'and its PDF chip with it');

  view.remove();
});

test('rewrites internal /info doc links toward the in-app #/docs reader', async () => {
  stubOkFetch();
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  const article = view.querySelector('[data-content] article.docs-content')!;
  // /info/quickstart.html -> #/docs/de/quickstart (rewriteDocLinks + toReaderHref).
  assert.ok(
    article.querySelector('a[href="#/docs/de/quickstart"]'),
    'a plain internal doc link is rewritten to the reader route',
  );
  // /info/reference.html#config -> #/docs/de/reference?h=config (the anchor rides as ?h=).
  assert.ok(
    article.querySelector('a[href="#/docs/de/reference?h=config"]'),
    'an anchored internal doc link carries its anchor as ?h=',
  );

  assert.ok(article.querySelector('a[href="#/docs/de/manage/permissions?h=roles"]'),
    'organisation guides keep their manage directory when opened in the app');

  view.remove();
});

test('the reader only pins links when a language was explicitly requested', async () => {
  stubOkFetch();
  for (const [params, expected] of [['', '#/docs/quickstart'], ['lang=fr', '#/docs/fr/quickstart']] as const) {
    const view = freshView();
    await mountDocs(view, host, 'quickstart', null, params);
    assert.ok(view.querySelector(`[data-content] a[href="${expected}"]`), expected);
    view.remove();
  }
});

test('fills the pathways, sidebar, sitemap and TOC nav slots', async () => {
  stubOkFetch();
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  const pathways = view.querySelector<HTMLElement>('[data-pathways]')!;
  assert.equal(pathways.hidden, false, 'the pathways slot is shown once filled');
  assert.ok(pathways.querySelector('.docs-pathways'), 'the pathways bar was built from .nav-group');

  const sidebar = view.querySelector<HTMLElement>('[data-sidebar]')!;
  assert.equal(sidebar.hidden, false, 'the sidebar slot is shown once filled');
  assert.ok(sidebar.querySelector('.docs-sidebar'), 'the docs sidebar rail was adopted');

  const sitemap = view.querySelector<HTMLElement>('[data-sitemap]')!;
  assert.equal(sitemap.hidden, false, 'the sitemap slot is shown once filled');
  assert.ok(sitemap.querySelector('.footer-sitemap'), 'the footer sitemap was adopted');

  // The TOC is DERIVED from the rehosted content's h2[id] set (three sections here).
  const toc = view.querySelector<HTMLElement>('[data-toc]')!;
  assert.equal(toc.hidden, false, 'the TOC slot is shown once the content has >= 2 h2 sections');
  const tocLinks = toc.querySelectorAll('.docs-toc a.is-h2[data-contents-target]');
  assert.equal(tocLinks.length, 3, 'one TOC entry per stamped h2 heading');
  // The page bar carries the same contents below 1100px (packages/docs-render contents.ts),
  // at the top of the reader, before the article: no floating button at the bottom.
  const bar = view.querySelector<HTMLElement>('[data-reader] > .doc-pagebar');
  assert.ok(bar, 'no page bar for the narrow layout');
  assert.ok(bar!.nextElementSibling?.classList.contains('docs-reader-grid'), 'the bar sits right above the article grid');
  assert.equal(view.querySelector('.doc-contents:not(.doc-pagebar)'), null, 'a floating Contents control came back');
  assert.equal(bar!.querySelector('.doc-pagebar-btn')?.getAttribute('aria-expanded'), 'false');
  assert.equal(bar!.querySelectorAll('#docContentsPanel .docs-toc-list a[data-contents-target]').length, 3, 'the sheet lists the page\'s sections');
  assert.ok(bar!.querySelector('.doc-sheet-sections a.docs-pathway'), 'the sheet lists the documentation sections');
  assert.ok(bar!.querySelector('.doc-sheet-group .docs-compact-list a'), "the sheet lost the section's pages");
  assert.equal(view.querySelector('.docs-compact-nav'), null, 'the old phone disclosures came back');

  view.remove();
});

test('the article ends with a labelled Check this page link to verify for this page', async () => {
  stubOkFetch();
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  assert.equal(view.querySelector('.docs-pathways .docs-tsig-donut, .docs-pathways .docs-page-check'), null,
    'the score went back into the section strip');
  // Queried by class, href read via getAttribute: nwsapi cannot match an attribute
  // selector whose quoted value carries the '%' of an encoded path.
  const check = view.querySelector<HTMLAnchorElement>('[data-content] a.docs-page-check');
  assert.ok(check, 'the check line closes the content column');
  assert.equal(
    check!.getAttribute('href'),
    `#/verify?src=${encodeURIComponent('/info/de/quickstart.html')}&check=1`,
    'pressing it opens the verify report for the exact served page, credential auto-checked',
  );
  assert.ok(check!.querySelector('svg[data-band][aria-hidden="true"]'), 'the ring carries the band and stays decorative');
  const score = Number(check!.querySelector('.docs-tsig-num')?.textContent);
  assert.ok(Number.isInteger(score) && score >= 0 && score <= 100, 'the score inside the ring is a 0-100 integer');
  assert.equal(check!.querySelector('.docs-page-check-label')?.textContent, 'Check this page');
  assert.match(check!.querySelector('.docs-page-check-score')?.textContent ?? '', /Signal score \d+ of 100/, 'the words name the score');

  view.remove();
});

test('a ?h=<id> deep link mounts cleanly when the heading exists', async () => {
  stubOkFetch();
  const view = freshView();

  // scrollIntoView has no layout in jsdom and is wrapped in try/catch; the mount must not throw.
  await mountDocs(view, host, 'quickstart', 'de', 'h=some-id');

  const article = view.querySelector('[data-content] article.docs-content');
  assert.ok(article, 'the page still mounts with a deep-link heading param');
  assert.ok(article!.querySelector('#some-id'), 'the deep-link target heading is present in the DOM');

  view.remove();
});

// ── Landing mode (#/docs/index, plans/123) ───────────────────────────────────

test('slug index fetches the real landing page, not the old quickstart alias', async () => {
  stubOkFetch(LANDING_HTML);
  const view = freshView();

  await mountDocs(view, host, 'index', 'de', '');

  assert.ok(fetchUrls.includes('/info/de/index.html'), `fetched the landing (saw ${JSON.stringify(fetchUrls)})`);
  assert.ok(
    !fetchUrls.some((u) => u.includes('quickstart')),
    'the index -> quickstart alias is gone',
  );

  const article = view.querySelector<HTMLElement>('[data-content] article.docs-landing');
  assert.ok(article, 'the .docs-landing body is rehosted into an <article>');
  assert.ok(article!.classList.contains('page-index'), 'the page-index class rides across');
  assert.equal(article!.classList.contains('docs-content'), false, 'the landing is NOT a .docs-content');
  assert.ok(article!.querySelector('.hero'), 'the hero band came with it');
  assert.equal(article!.querySelector('script'), null, 'fetched scripts are still stripped');
  assert.equal(article!.querySelector('.docs-edition-bar'), null, 'the print-edition bar is still stripped');

  const reader = view.querySelector<HTMLElement>('[data-reader]')!;
  assert.ok(reader.classList.contains('docs-reader--landing'), 'the reader carries the landing modifier');

  // The landing <title> is the site sentence; the reader keeps its own tab title.
  assert.ok(/Documentation/.test(document.title), `kept the reader title (saw ${document.title})`);
  assert.ok(!/stay the same/.test(document.title), 'did not adopt the marketing sentence as the tab title');

  view.remove();
});

/**
 * A page shaped like the build since plan 277 step 3c: the site bar (with the phone
 * menu's sheet, which holds a compact copy of the rail) ahead of the masthead band,
 * whose first row is the pathways strip and whose title row holds the h1 and a print edition.
 */
const BAND_PAGE_HTML = `<!doctype html><html><head><title>Quickstart - Lolly</title></head>
<body>
  <header class="site-bar"><a class="btn--glass site-home" href="/info/index.html">Lolly</a>
    <details class="site-menu"><summary class="site-fab" aria-label="Menu"></summary><div class="site-sheet">
      <div class="docs-compact-nav"><details class="doc-details" open><summary>Quickstart</summary><div class="doc-details-body">
        <div class="docs-compact-list"><a href="/info/start/install.html">Install Lolly</a></div></div></details></div>
    </div></details>
  </header>
  <div class="docs-masthead"><div class="docs-mast-inner">
    <nav class="docs-pathways" aria-label="Documentation sections"><a class="docs-pathway active" href="/info/de/start/quickstart.html" aria-current="page">Schnellstart</a><a class="docs-pathway" href="/info/de/create/creators.html">Für Kreative</a></nav>
    <div class="mast-title"><h1 id="quickstart">Schnellstart</h1><div class="docs-edition-bar"><a class="docs-edition" href="/info/editions/quickstart.pdf">PDF</a></div></div>
  </div></div>
  <div class="docs-wrap">
    <aside class="docs-sidebar"><a href="/info/de/start/quickstart.html" class="active">Schnellstart</a><a href="/info/de/start/install.html">Lolly installieren</a></aside>
    <main class="docs-content page-quickstart">
      <p>Intro.</p>
      <h2 id="one">Section One</h2><p>Body one.</p>
      <h2 id="two">Section Two</h2><p>Body two.</p>
    </main>
  </div>
</body></html>`;

test('the article is where Skip to content lands, and the app top row replaces the reader buttons', async () => {
  stubOkFetch();
  const view = freshView();
  await mountDocs(view, host, 'quickstart', 'de', '');
  const article = view.querySelector('[data-content] article.docs-content');
  assert.ok(article?.hasAttribute('data-skip-target'), 'the skip link would land on the view, before the top row and the rail');
  // The app's own top row: the four tabs (none current) and the avatar menu.
  const tabs = view.querySelector('.gallery-topbar .view-toggle');
  assert.ok(tabs, 'the reader lost the app top row');
  assert.equal(tabs!.querySelector('[aria-current]'), null, 'reading the docs is none of the four tabs');
  assert.ok(view.querySelector('.gallery-topright .profile-link'), 'no avatar menu');
  assert.equal(view.querySelector('.docs-topright, .docs-top-btn'), null, 'the reader\'s own round buttons came back');
  view.remove();
});

test('a right-to-left page reads right to left in the reader, whatever the app language', async () => {
  // #/docs/ar/... used to lay Arabic out left to right: the reader took the app's direction.
  stubOkFetch(PAGE_HTML.replace('<html>', '<html lang="ar" dir="rtl">'));
  const view = freshView();
  await mountDocs(view, host, 'quickstart', 'ar', '');
  const reader = view.querySelector<HTMLElement>('[data-reader]')!;
  assert.equal(reader.getAttribute('dir'), 'rtl');
  assert.equal(reader.getAttribute('lang'), 'ar');
  view.remove();
  stubOkFetch();
  const ltr = freshView();
  await mountDocs(ltr, host, 'quickstart', 'de', '');
  assert.equal(ltr.querySelector('[data-reader]')!.getAttribute('dir'), 'ltr', 'a left-to-right page states its direction too');
  ltr.remove();
});

test('adopts the built pathways strip, links rewritten, with its current section', async () => {
  stubOkFetch(BAND_PAGE_HTML);
  const view = freshView();

  await mountDocs(view, host, 'start/quickstart', 'de', '');

  const strip = view.querySelector<HTMLElement>('[data-pathways] nav.docs-pathways')!;
  assert.ok(strip, 'the strip is the built element, adopted into the pathways slot');
  const tabs = [...strip.querySelectorAll<HTMLAnchorElement>('a.docs-pathway')];
  assert.deepEqual(tabs.map((a) => a.textContent), ['Schnellstart', 'Für Kreative'], 'the build\'s own tabs and words, not a rebuilt list');
  assert.deepEqual(tabs.map((a) => a.getAttribute('href')), ['#/docs/de/start/quickstart', '#/docs/de/create/creators'], 'the tabs route inside the app');
  assert.ok(tabs[0]!.classList.contains('active') && tabs[0]!.getAttribute('aria-current') === 'page', 'the current section rides across');
  // The bar takes the section from the strip and the page from its title.
  assert.equal(view.querySelector('.doc-pagebar-section')?.textContent, 'Schnellstart');
  // The rail slot takes the real rail, never the phone menu's copy of it (which comes first in the page).
  assert.ok(view.querySelector('[data-sidebar] aside.docs-sidebar'), 'the rail is the aside, not the sheet\'s compact list');
  // The band's title row gives the article its h1 alone: the print edition stays behind.
  const article = view.querySelector('[data-content] article')!;
  assert.equal(article.querySelector('h1.docs-page-title')?.textContent, 'Schnellstart', 'the band h1 opens the article');
  assert.equal(article.querySelector('.docs-edition'), null, 'the band\'s print edition is not carried into the article');

  view.remove();
});

test('a landing that carries its strip in a band of its own shows it once, in the slot', async () => {
  // Since the step 3c review the landing places the strip in a slim band after its hero,
  // inside <main class="docs-landing">; the phone menu's copy is a plain group, not a nav.
  const html = LANDING_HTML
    .replace('<nav class="nav-group">', '<header class="site-bar"><div class="site-sheet-sections" role="group" aria-label="Documentation sections"><a class="docs-pathway" href="/info/de/start/quickstart.html">Schnellstart</a></div></header><nav class="nav-group">')
    .replace('<section class="hero reveal">', '<div class="docs-strip-band docs-strip-band--flow"><div class="docs-mast-inner"><nav class="docs-pathways" aria-label="Documentation sections"><a class="docs-pathway" href="/info/de/start/quickstart.html">Schnellstart</a><a class="docs-pathway" href="/info/de/create/creators.html">Für Kreative</a></nav></div></div><section class="hero reveal">');
  stubOkFetch(html);
  const view = freshView();

  await mountDocs(view, host, 'index', 'de', '');

  const tabs = [...view.querySelectorAll<HTMLAnchorElement>('[data-pathways] a.docs-pathway')].map((a) => a.textContent);
  assert.deepEqual(tabs, ['Schnellstart', 'Für Kreative'], 'the slot adopts the band\'s strip, not the menu\'s rows');
  assert.equal(view.querySelector('.doc-pagebar'), null, 'the landing has its own quicknav and no page bar');
  assert.equal(view.querySelector('[data-content] .docs-strip-band'), null, 'the band is dropped from the rehosted landing, so the strip shows once');
  assert.equal(view.querySelectorAll('nav.docs-pathways').length, 1, 'exactly one strip on screen');

  view.remove();
});

test('landing mode drops the sidebar and TOC rails but keeps pathways + sitemap', async () => {
  stubOkFetch(LANDING_HTML);
  const view = freshView();

  await mountDocs(view, host, 'index', 'de', '');

  // The landing ships no .docs-sidebar, so the slot has nothing to fill.
  assert.equal(view.querySelector<HTMLElement>('[data-sidebar]')!.hidden, true, 'the sidebar slot stays hidden');
  // Two stamped h2 ids are present: on a doc page they would build a TOC.
  assert.equal(view.querySelector<HTMLElement>('[data-toc]')!.hidden, true, 'no TOC is derived in landing mode');
  assert.equal(view.querySelector('[data-toc] .docs-toc'), null, 'the TOC slot is empty, not merely hidden');

  const pathways = view.querySelector<HTMLElement>('[data-pathways]')!;
  assert.equal(pathways.hidden, false, 'the pathways bar still fills from .nav-group');
  const sitemap = view.querySelector<HTMLElement>('[data-sitemap]')!;
  assert.equal(sitemap.hidden, false, 'the footer sitemap still fills');
  assert.ok(
    sitemap.querySelector('a[href="#/docs/de/index"]'),
    'the sitemap "What?" link now routes to the in-app landing rather than the app root',
  );

  view.remove();
});

test('landing app links are rewritten to in-SPA routes (Launch App opens the tools gallery, #/)', async () => {
  stubOkFetch(LANDING_HTML);
  const view = freshView();

  await mountDocs(view, host, 'index', 'de', '');

  const article = view.querySelector<HTMLElement>('[data-content] article.docs-landing')!;
  assert.equal(
    article.querySelectorAll('a[href="#/"]').length, 2,
    'both app-root links (hero mark + Launch App CTA) point at the tools gallery, the main view - not the dashboard (Andy, 2026-09-03)',
  );
  assert.equal(article.querySelector('a[href^="/?lang=de"]'), null, 'no locale-root link survives');
  // Read the seeded links by class: nwsapi (jsdom's selector engine) does not match an
  // attribute selector whose quoted value carries the '?'/'%'/'&' of a real tool link.
  const seeded = article.querySelectorAll<HTMLAnchorElement>('.make-card');
  assert.equal(
    seeded[0]!.getAttribute('href'),
    '#/tool/qr-code?url=https%3A%2F%2Flolly.tools&color=%231a1a2e',
    'a seeded tool link keeps its params and stays in the SPA',
  );
  assert.equal(seeded[1]!.getAttribute('href'), '#/u', 'a bare app route drops the leading slash');
  // The doc links on the landing keep going through the reader rewriter.
  assert.ok(article.querySelector('a[href="#/docs/de/quickstart"]'), 'internal doc links still route to the reader');

  view.remove();
});

test('the audience tabs are CSS-only radios: a pill click checks its radio, never the route', async () => {
  stubOkFetch(LANDING_HTML);
  const view = freshView();

  await mountDocs(view, host, 'index', 'de', '');

  // Plan 123 D1 final form: hidden radio siblings + <label> pills; visibility is the
  // stylesheet's `:checked ~ .audience-panels` pairing, so the rehosted fragment needs
  // no hydration at all - the markup below is what must survive the rehost intact.
  const article = view.querySelector<HTMLElement>('[data-content] article.docs-landing')!;
  const radios = article.querySelectorAll<HTMLInputElement>('input.aud-radio');
  const pills = article.querySelectorAll<HTMLLabelElement>('label.audience-tab');
  assert.equal(radios.length, 2, 'the radio group survives the rehost');
  assert.equal(radios[0]!.checked, true, 'the first tab opens checked');
  assert.equal(pills[1]!.htmlFor, radios[1]!.id, 'each pill labels its radio');
  assert.equal(article.querySelector('[aria-selected]'), null, 'no scripted tab state anywhere');

  const hashBefore = window.location.hash;
  pills[1]!.click();
  assert.equal(radios[1]!.checked, true, 'a pill click checks its radio (native label activation)');
  assert.equal(radios[0]!.checked, false, 'the radio group is exclusive');
  assert.equal(window.location.hash, hashBefore, 'a pill click never writes location.hash (that IS the route)');

  view.remove();
});

test('a ?h= FAQ id opens the <details> before the scroll', async () => {
  stubOkFetch(LANDING_HTML);
  const view = freshView();
  await mountDocs(view, host, 'index', 'de', 'h=faq-opt-in');

  const article = view.querySelector<HTMLElement>('[data-content] article.docs-landing')!;
  const faq = article.querySelector<HTMLDetailsElement>('#faq-opt-in')!;
  assert.equal(faq.open, true, 'a deep-linked FAQ item is opened before the scroll');

  view.remove();
});

test('the scoped landing stylesheet is injected exactly once, with the reveal neutralizer', async () => {
  stubOkFetch(LANDING_HTML);
  const view = freshView();
  await mountDocs(view, host, 'index', 'de', '');
  view.remove();

  const view2 = freshView();
  stubOkFetch(LANDING_HTML);
  await mountDocs(view2, host, 'index', 'de', '');
  view2.remove();

  const tags = document.head.querySelectorAll('style[data-docs-landing]');
  assert.equal(tags.length, 1, 'the <style> is a module singleton across mounts');
  const css = tags[0]!.textContent || '';
  assert.ok(css.includes('@scope (.docs-landing)'), 'the band CSS is wrapped in @scope so it cannot reach the shell');
  assert.ok(
    /\.docs-reader--landing \.reveal[\s\S]*opacity: 1/.test(css),
    'the scroll-reveal neutralizer is present (the observer script is stripped, so bands would be invisible)',
  );
  assert.ok(css.includes('.docs-reader--landing .quicknav'), 'the in-fragment quicknav is hidden in landing mode');
});

test('a non-ok response renders a .docs-status message and mounts no article', async () => {
  fetchUrls = [];
  globalThis.fetch = (async (u: unknown) => {
    fetchUrls.push(String(u));
    return { ok: false, text: async () => '', json: async () => ({}) };
  }) as unknown as typeof fetch;
  const view = freshView();

  await mountDocs(view, host, 'missing-page', 'de', '');

  assert.ok(view.querySelector('.docs-status'), 'a not-found status message is shown');
  assert.equal(view.querySelector('article.docs-content'), null, 'no fragment article is mounted');

  view.remove();
});

test('a fetch throw renders the connection-error .docs-status message', async () => {
  fetchUrls = [];
  globalThis.fetch = (async (u: unknown) => {
    fetchUrls.push(String(u));
    throw new Error('net down');
  }) as unknown as typeof fetch;
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  const status = view.querySelector('.docs-status');
  assert.ok(status, 'a connection-error status message is shown');
  assert.ok(
    /connection|Could not load/i.test(status!.textContent || ''),
    'the message names the connection failure',
  );
  assert.equal(view.querySelector('article.docs-content'), null, 'no fragment article is mounted');

  view.remove();
});

// ── Hero CTA ink (2026-09-03) ────────────────────────────────────────────────
import { inkFor, fitHeroCtaInk } from '../lib/docs-landing.ts';

test('the hero primary button takes the ink that reads on its painted fill', () => {
  // Bright fills take black, dark fills take white; the crossover is where the two
  // WCAG ratios are equal, so the chosen ink is always the better of the two.
  assert.equal(inkFor('rgb(48, 186, 120)'), '#000', 'SUSE green: black (8.6:1 vs 2.4:1)');
  assert.equal(inkFor('rgb(228, 46, 255)'), '#000', 'a bright magenta: black');
  assert.equal(inkFor('rgb(26, 26, 26)'), '#fff', 'the starter\'s ink: white');
  assert.equal(inkFor('rgb(12, 50, 44)'), '#fff', 'SUSE Pine: white');
  assert.equal(inkFor('rgba(0, 0, 0, 0)'), null, 'a transparent fill is not a fill');
  assert.equal(inkFor(''), null, 'jsdom\'s empty computed style leaves the stylesheet fallback');
  assert.equal(inkFor('oklch(67% 0.3 322)'), null, 'an unparsed syntax is left alone rather than guessed');

  const root = document.createElement('div');
  root.innerHTML = '<div class="hero-cta"><a class="btn btn-primary" href="#/">Launch App</a></div>';
  document.body.appendChild(root);
  const btn = root.querySelector<HTMLElement>('.btn-primary')!;
  const realGcs = globalThis.getComputedStyle;
  try {
    (globalThis as { getComputedStyle: typeof getComputedStyle }).getComputedStyle = ((el: Element) =>
      el === btn ? ({ backgroundColor: 'rgb(26, 26, 26)' } as CSSStyleDeclaration) : realGcs(el)) as typeof getComputedStyle;
    fitHeroCtaInk(root);
    assert.equal(btn.style.getPropertyValue('--hero-cta-ink'), '#fff', 'a dark brand fill gets a white label');
  } finally {
    (globalThis as { getComputedStyle: typeof getComputedStyle }).getComputedStyle = realGcs;
    root.remove();
  }
});

/**
 * The page as `docs/build.ts` actually emits it: `docsMasthead` lifts the <h1> OUT of
 * the article and into a full-width band that is a SIBLING of `.docs-wrap`, so the
 * heading sits outside `.docs-content`. PAGE_HTML above keeps its h1 inside the
 * fragment, which is the one shape the real build never produces - and is why the
 * reader could open every page on its first paragraph with no title for so long
 * without a test noticing.
 */
const MASTHEAD_PAGE_HTML = `<!doctype html><html><head><title>Quickstart - Lolly</title></head>
<body>
  <div class="docs-masthead">
    <canvas class="docs-mast-canvas" aria-hidden="true"></canvas>
    <div class="docs-mast-inner"><h1 id="top">Quickstart</h1></div>
  </div>
  <div class="docs-wrap">
    <aside class="docs-sidebar"><a href="/info/quickstart.html">Quickstart</a></aside>
    <main class="docs-content page-quickstart">
      <p>Intro paragraph.</p>
      <h2 id="one">One</h2>
      <p>Body one.</p>
    </main>
  </div>
</body></html>`;

test('the page title comes across from the masthead band, which sits outside .docs-content', async () => {
  stubOkFetch(MASTHEAD_PAGE_HTML);
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  const article = view.querySelector('[data-content] article.docs-content')!;
  const h1 = article.querySelector('h1');
  assert.ok(h1, 'the reader opens on the page title, as the static page does');
  assert.equal(h1!.textContent, 'Quickstart');
  assert.equal(article.firstElementChild, h1, 'and it is the first thing in the article');
  assert.ok(h1!.classList.contains('docs-page-title'), 'marked so docs.css can place it');
  // The band's decoration stays behind: only the heading is lifted.
  assert.equal(article.querySelector('canvas'), null, 'the masthead canvas is not carried across');

  view.remove();
});

test('an English article in another language keeps its lang and dir, and the note over it is adopted', async () => {
  stubOkFetch(`<!doctype html><html lang="ar" dir="rtl" style="--docs-english:'الإنجليزية'"><head><title>MCP - Lolly</title></head><body>
    <div class="docs-masthead"><h1>خادم MCP</h1></div>
    <div class="docs-strip-band"><div class="docs-untranslated"><p class="docs-untranslated-note" lang="en" dir="ltr">This page is in English for now. <a href="/info/ar/build/builders.html">أتمت</a></p></div></div>
    <main class="docs-content" lang="en" dir="ltr"><p>Connect an assistant.</p><h2 id="one">One</h2><p>a</p><h2 id="two">Two</h2><p>b</p></main>
  </body></html>`);
  const view = freshView();
  await mountDocs(view, host, 'build/mcp', 'ar', '');

  const reader = view.querySelector<HTMLElement>('[data-reader]')!;
  assert.equal(reader.lang, 'ar');
  assert.match(reader.getAttribute('style') ?? '', /--docs-english/, 'the spoken name of the EN mark');
  const article = view.querySelector<HTMLElement>('[data-content] article.docs-content')!;
  assert.deepEqual([article.lang, article.dir], ['en', 'ltr']);
  const h1 = article.querySelector('h1')!;
  assert.deepEqual([h1.lang, h1.dir], ['ar', 'rtl'], 'the translated title is Arabic inside the English article');
  const note = h1.nextElementSibling as HTMLElement;
  assert.ok(note.classList.contains('docs-untranslated'), 'the note is under the title');
  assert.equal(note.lang, 'ar');
  assert.match(note.querySelector('a')!.getAttribute('href')!, /^#\/docs\//, 'its link opens in the reader');
  assert.ok(view.querySelector('.docs-toc-list[lang="en"]'), 'the contents list is marked as English');

  view.remove();
});

test('a page whose h1 is already inside the fragment is left alone', async () => {
  // PAGE_HTML's h1 lives in `.docs-content`. Prepending a second one would give the
  // reader two titles, so the lift is conditional on the article having none.
  stubOkFetch();
  const view = freshView();

  await mountDocs(view, host, 'quickstart', 'de', '');

  const article = view.querySelector('[data-content] article.docs-content')!;
  assert.equal(article.querySelectorAll('h1').length, 1, 'exactly one title');

  view.remove();
});

const audioDock = await import('../lib/audio-dock-singleton.ts');
after(() => {
  audioDock.audioDockController()?.destroy();
  dom.window.close();
});

// The page narration (Listen) was removed on 2026-10-08. The reader must not offer it,
// even where the browser has a speech API, and must leave the music player alone.
test('the reader offers no Listen control and leaves an existing music player as it was', async () => {
  Object.assign(dom.window, { speechSynthesis: { speak: () => {}, cancel: () => {}, getVoices: () => [] } });
  const cleanup = (view: HTMLElement): void => {
    (view as HTMLElement & { _cleanup?: () => void })._cleanup?.();
    view.remove();
  };
  try {
    let musicPlaying = true;
    const dock = audioDock.registerMusicSource({
      host: {
        isPlaying: () => musicPlaying,
        togglePlay: () => { musicPlaying = !musicPlaying; },
        nowPlaying: () => ({ title: 'Focus music' }),
        onChange: () => () => {},
      },
      onClose: () => audioDock.unregisterMusicSource(),
    });
    for (const size of ['full', 'mini'] as const) {
      dock.setCollapse(size);
      const page = freshView();
      stubOkFetch();
      await mountDocs(page, host, 'quickstart', 'de', '');
      assert.equal(page.querySelector('.docs-listen, .docs-listen-actions'), null, 'no Listen control is mounted');
      assert.equal(audioDock.isAudioDockVisible(), true, 'an existing Neurospicy player stays visible');
      assert.equal(dock.getCollapse(), size, 'the player keeps the size the user chose');
      assert.equal(musicPlaying, true, 'music continues playing');
      cleanup(page);
      assert.equal(audioDock.isAudioDockVisible(), true, 'leaving docs keeps the music player');
    }
    audioDock.unregisterMusicSource();
  } finally {
    Reflect.deleteProperty(dom.window, 'speechSynthesis');
  }
});
