// SPDX-License-Identifier: MPL-2.0
/**
 * Floating and edge-dockable Documentation Reader window contract tests.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/docs-window.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><main id="view"></main></body></html>', {
  url: 'https://lolly.tools/',
  pretendToBeVisual: true,
});
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.CSS = { escape: (s: string) => s.replace(/([^\w-])/g, '\\$1') } as unknown as typeof CSS;
(globalThis as { location?: Location }).location = dom.window.location as unknown as Location;

globalThis.history = dom.window.history as unknown as History;
const dialogProto = dom.window.HTMLDialogElement.prototype;
dialogProto.showModal = function () { this.open = true; };
dialogProto.close = function () { this.open = false; };

let mobile = false;
const mm = (q: string) => ({
  matches: q.includes('max-width: 640px') ? mobile : (!mobile && (q.includes('pointer: fine') || q.includes('min-width'))),
  media: q,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent() { return false; },
});
(globalThis.window as { matchMedia?: unknown }).matchMedia = mm;
(globalThis as { matchMedia?: unknown }).matchMedia = mm;

const {
  openDocsWindow,
  openAskWindow,
  closeDocsWindow,
  isDocsWindowOpen,
  parseDocsAppHref,
  shareableDocUrl,
  docsWindowSeams,
} = await import('./docs-window.ts');
const { isDocked } = await import('../lib/edge-dock.ts');

const PAGES: Record<string, string> = {
  '/info/create/design.html': `<!doctype html><html><head><title>Design - Lolly</title></head><body>
    <nav class="docs-pathways"><a class="docs-pathway active" href="/info/create/design.html">Create</a>
      <a class="docs-pathway" href="/info/start/start.html">Start</a></nav>
    <aside class="docs-sidebar"><a class="sidebar-pathway" href="/info/create/design.html">Create</a>
      <a href="/info/create/exporting.html#pdf">Export</a></aside>
    <div class="docs-masthead"><h1>Design</h1></div>
    <main class="docs-content">
      <p>Welcome to Design.</p>
      <h2 id="layers">Layers and groups</h2>
      <p>See <a href="/info/create/exporting.html#pdf">Exporting PDFs</a>.</p>
      <script>window.__ranScript = true;</script>
    </main>
  </body></html>`,
  '/info/start/start.html': '<title>Start</title><main class="docs-content"><p>Welcome</p></main>',
  '/info/create/exporting.html': `<!doctype html><html><head><title>Exporting - Lolly</title></head><body>
    <div class="docs-masthead"><h1>Exporting</h1></div>
    <main class="docs-content">
      <h2 id="pdf">Print PDF</h2>
      <p>Bleed and crop marks.</p>
    </main>
  </body></html>`,
};

const copied: string[] = [];
const navigated: string[] = [];

docsWindowSeams.fetch = async (url) => {
  const body = PAGES[url];
  return {
    ok: !!body,
    text: async () => body ?? '',
  };
};
docsWindowSeams.copyText = async (text) => {
  copied.push(text);
};
docsWindowSeams.navigate = (href) => {
  navigated.push(href);
};

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 15));

test('parseDocsAppHref and shareableDocUrl handle slugs, headings, and /info paths', () => {
  assert.deepEqual(parseDocsAppHref('#/docs/create/design?h=layers'), {
    slug: 'create/design',
    heading: 'layers',
    lang: null,
  });
  assert.deepEqual(parseDocsAppHref('/info/create/exporting.html#pdf'), {
    slug: 'create/exporting',
    heading: 'pdf',
    lang: null,
  });
  assert.equal(parseDocsAppHref('#/tool/card-deck'), null);
  assert.equal(
    shareableDocUrl('create/design', 'layers', 'en'),
    'https://lolly.tools/info/create/design.html#layers',
  );
});

test('starts floating on desktop by default, strips scripts, builds TOC, and copies article share link', async () => {
  mobile = false;
  copied.length = 0;
  closeDocsWindow();

  const handled = openDocsWindow('#/docs/create/design?h=layers');
  assert.equal(handled, true);
  assert.equal(isDocsWindowOpen(), true);

  const win = document.querySelector<HTMLElement>('.docs-win')!;
  assert.ok(win, 'docs window mounted');
  assert.equal(win.classList.contains('is-floating'), true, 'starts floating by default');
  assert.equal(isDocked('docs'), false, 'not docked initially');

  await tick();
  assert.equal(win.querySelector('.docs-win-title')?.textContent, 'Design');
  assert.equal(win.querySelector('h1.docs-page-title')?.textContent, 'Design');
  assert.equal(win.querySelector('script'), null, 'scripts stripped');

  // TOC button shown because #layers h2 exists
  const tocBtn = win.querySelector<HTMLButtonElement>('[data-docs-act="toc"]')!;
  assert.equal(tocBtn.hidden, false);

  // Copy link-chain button copies canonical /info URL with #layers anchor
  const copyBtn = win.querySelector<HTMLButtonElement>('[data-docs-act="copy-link"]')!;
  copyBtn.click();
  await tick();
  assert.deepEqual(copied, ['https://lolly.tools/info/create/design.html#layers']);
  assert.equal(copyBtn.dataset.copied, 'true');
  assert.equal(copyBtn.getAttribute('aria-label'), 'Link copied');
});

test('internal doc links navigate inside the reader window with Back/Forward history', async () => {
  navigated.length = 0;
  const win = document.querySelector<HTMLElement>('.docs-win')!;
  const link = win.querySelector<HTMLAnchorElement>('.docs-win-body a[href]')!;
  assert.equal(link.getAttribute('href'), '#/docs/create/exporting?h=pdf');

  link.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  await tick();
  assert.deepEqual(navigated, [], 'did not navigate the outer app away from the tool');
  assert.equal(win.querySelector('.docs-win-title')?.textContent, 'Exporting');

  const backBtn = win.querySelector<HTMLButtonElement>('[data-docs-act="back"]')!;
  const fwdBtn = win.querySelector<HTMLButtonElement>('[data-docs-act="forward"]')!;
  assert.equal(backBtn.disabled, false);
  assert.equal(fwdBtn.disabled, true);

  backBtn.click();
  await tick();
  assert.equal(win.querySelector('.docs-win-title')?.textContent, 'Design');
  assert.equal(fwdBtn.disabled, false);
});

test('docks into edge-dock like Neurospicy and undocks/closes cleanly', async () => {
  const win = document.querySelector<HTMLElement>('.docs-win')!;
  const dockBtn = win.querySelector<HTMLButtonElement>('[data-docs-act="dock"]')!;

  dockBtn.click();
  assert.equal(isDocked('docs'), true);
  assert.equal(win.classList.contains('is-floating'), false);
  assert.ok(document.documentElement.style.getPropertyValue('--dock-w'), '--dock-w reserved');

  // Closing while docked releases edge-dock cleanly
  closeDocsWindow();
  assert.equal(isDocsWindowOpen(), false);
  assert.equal(isDocked('docs'), false);
  assert.equal(document.documentElement.style.getPropertyValue('--dock-w'), '');

  // Re-opening after close starts floating again per desktop default
  openDocsWindow('#/docs/create/design');
  assert.equal(isDocsWindowOpen(), true);
  assert.equal(win.classList.contains('is-floating'), true);
  assert.equal(isDocked('docs'), false);

  // Expand button navigates to full #/docs route and closes floating window
  navigated.length = 0;
  win.querySelector<HTMLButtonElement>('[data-docs-act="expand"]')!.click();
  assert.equal(isDocsWindowOpen(), false);
  assert.deepEqual(navigated, ['#/docs/create/design']);
});

test('an English article opened in Arabic keeps its own language, with an Arabic title over it', async () => {
  mobile = false;
  closeDocsWindow();
  PAGES['/info/ar/build/mcp.html'] = `<!doctype html><html lang="ar" dir="rtl"><head><title>MCP - Lolly</title></head><body>
    <div class="docs-masthead"><h1>خادم MCP</h1></div>
    <div class="docs-strip-band"><div class="docs-untranslated"><p class="docs-untranslated-note" lang="en" dir="ltr">This page is in English for now.</p></div></div>
    <main class="docs-content" lang="en" dir="ltr"><h2 id="one">One</h2><p>a</p></main></body></html>`;
  openDocsWindow('#/docs/ar/build/mcp');
  await tick();
  const article = document.querySelector<HTMLElement>('.docs-win article.docs-content, .docs-win .docs-content')!;
  assert.deepEqual([article.lang, article.dir], ['en', 'ltr']);
  assert.equal(article.querySelector('h1')!.lang, 'ar');
  assert.ok(article.querySelector('h1 + .docs-untranslated'), 'the note is under the title');
  const item = document.querySelector<HTMLElement>('.docs-win-toc-item')!;
  assert.equal(item.lang, 'en');
  closeDocsWindow();
});

test('returns false on mobile viewports so callers use standard #/docs navigation', () => {
  mobile = true;
  assert.equal(openDocsWindow('#/docs/create/design'), false);
  mobile = false;
});

test('crossing into a mobile viewport hands the open article off to the routed #/docs view', async () => {
  mobile = false;
  navigated.length = 0;
  openDocsWindow('#/docs/create/design?h=layers');
  await tick();
  assert.equal(isDocsWindowOpen(), true);

  mobile = true;
  window.dispatchEvent(new dom.window.Event('resize'));
  assert.equal(isDocsWindowOpen(), false);
  assert.deepEqual(navigated, ['#/docs/create/design?h=layers']);
  mobile = false;
});

test('Ask Lolly is a page of the same window: seeded once, asked in place, and Back returns from an article', async () => {
  mobile = false;
  navigated.length = 0;
  closeDocsWindow();

  const seeds: Array<string | undefined> = [];
  const asked: string[] = [];
  let destroyed = 0;
  docsWindowSeams.loadAskPanel = (async () => ({
    mountAskPanel: async (root: HTMLElement, _host: unknown, opts: { seed?: string } = {}) => {
      seeds.push(opts.seed);
      const link = document.createElement('a');
      link.href = '#/docs/create/design?h=layers';
      link.textContent = 'Open in docs';
      root.append(link);
      return { ask: (q: string) => { asked.push(q); }, focus() {}, destroy() { destroyed++; } };
    },
  })) as unknown as typeof docsWindowSeams.loadAskPanel;

  assert.equal(openAskWindow('how do I export'), true);
  await tick();
  const panel = document.querySelector<HTMLElement>('.docs-win')!;
  assert.equal(isDocsWindowOpen(), true);
  assert.ok(panel.closest('dialog[open]'));
  assert.equal(panel.classList.contains('is-ask'), true);
  assert.equal(panel.querySelector('.docs-win-title')!.textContent, 'Ask Lolly');
  assert.equal(panel.querySelector<HTMLElement>('[data-docs-act="copy-link"]')!.hidden, true, 'a conversation has no link to copy');
  assert.deepEqual(seeds, ['how do I export']);

  // A second question goes to the conversation already on screen.
  assert.equal(openAskWindow('and as a PDF'), true);
  await tick();
  assert.deepEqual(asked, ['and as a PDF']);
  assert.equal(seeds.length, 1, 'the panel was not mounted again');

  // A doc link in an answer opens the article in this window.
  panel.querySelector<HTMLAnchorElement>('.docs-win-ask a')!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  await tick();
  assert.equal(panel.classList.contains('is-ask'), false);
  assert.equal(panel.querySelector('.docs-win-title')!.textContent, 'Design');
  assert.equal(destroyed, 1);
  assert.equal(panel.querySelector<HTMLElement>('[data-docs-act="copy-link"]')!.hidden, false);

  // Back returns to the conversation, with no question asked a second time.
  panel.querySelector<HTMLButtonElement>('[data-docs-act="back"]')!.click();
  await tick();
  assert.equal(panel.classList.contains('is-ask'), true);
  assert.deepEqual(seeds, ['how do I export', undefined]);

  // Open full page goes to the routed view.
  panel.querySelector<HTMLButtonElement>('[data-docs-act="expand"]')!.click();
  assert.deepEqual(navigated, ['#/ask']);
  assert.equal(isDocsWindowOpen(), false);
  assert.equal(destroyed, 2);
  assert.equal(document.querySelector('dialog[open]'), null);

  openAskWindow();
  await tick();
  panel.querySelector<HTMLButtonElement>('[data-docs-act="dock"]')!.click();
  assert.equal(isDocked('docs'), true);
  assert.equal(document.querySelector('dialog[open]'), null);
  assert.equal(isDocsWindowOpen(), true);
  panel.querySelector<HTMLAnchorElement>('.docs-win-ask a')!.click();
  await tick();
  const toggle = panel.querySelector<HTMLButtonElement>('[data-docs-act="toc"]')!;
  const contents = panel.querySelector<HTMLElement>('.docs-win-toc')!;
  toggle.click();
  assert.equal(contents.hidden, false);
  assert.equal(contents.querySelector('.docs-win-sections .active')?.textContent, 'Create');
  contents.querySelector<HTMLAnchorElement>('.docs-compact-list a')!.click();
  await tick();
  assert.equal(panel.querySelector('.docs-win-title')!.textContent, 'Exporting');
  assert.equal(contents.hidden, true);
  assert.equal(isDocked('docs'), true);
  panel.querySelector<HTMLButtonElement>('[data-docs-act="back"]')!.click();
  await tick();
  panel.querySelector<HTMLButtonElement>('[data-docs-act="dock"]')!.click();
  assert.equal(isDocked('docs'), false);
  toggle.click();
  contents.querySelector<HTMLAnchorElement>('.docs-win-sections a:last-child')!.click();
  await tick();
  assert.equal(panel.querySelector('.docs-win-title')!.textContent, 'Start');
  assert.equal(toggle.hidden, false, 'a page without headings still offers navigation');
  toggle.click();
  assert.ok(contents.querySelector('a[href="#/docs/index"]'));
  toggle.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(contents.hidden, true);
  assert.equal(document.activeElement, toggle);
  assert.deepEqual(navigated, ['#/ask'], 'the outer route did not change');
  panel.querySelector<HTMLButtonElement>('.docs-win-close')!.click();
  assert.equal(isDocsWindowOpen(), false);

  mobile = true;
  assert.equal(openAskWindow('on a phone'), false, 'a phone keeps the routed view');
  mobile = false;
});
