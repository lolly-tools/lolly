// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.document = dom.window.document;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.localStorage = dom.window.localStorage;
const { renderDocSection, loadDocSection } = await import('./doc-section.ts');
const rec = { p: 'create/chart', a: 'examples' };
const page = (body: string): string => `<main class="docs-content"><p>Intro</p><h2 id="examples">Examples</h2>${body}<span class="md-section-icon">Next icon</span><h2 id="next">Next</h2><p>Not this answer</p></main>`;
const parse = (html: string): Document => new dom.window.DOMParser().parseFromString(html, 'text/html');

test('published section keeps chart screenshots, dark twins, captions and figure styles', () => {
  const out = renderDocSection(page(`<figure class="docs-figure"><div class="docs-figure-art"><style>.chart { color: red }</style><svg viewBox="0 0 20 20"><path d="M0 0h20v20z"/></svg></div><figcaption>A chart</figcaption></figure>
    <span class="shot shot--dual"><img src="/info/shots/chart.svg" width="1200" height="800" alt="Revenue"><img class="shot-alt" src="/info/shots/chart.dark.svg" alt="Revenue"></span>`), rec)!;
  const doc = parse(out);
  assert.equal(doc.querySelectorAll('img').length, 2);
  assert.equal(doc.querySelector('img')?.getAttribute('width'), '1200');
  assert.equal(doc.querySelector('.shot-alt')?.getAttribute('src'), '/info/shots/chart.dark.svg');
  assert.equal(doc.querySelector('figcaption')?.textContent, 'A chart');
  assert.ok(doc.querySelector('.docs-figure-art style'));
  assert.ok(doc.querySelector('svg path'));
  assert.ok(!out.includes('Not this answer'));
  assert.ok(!out.includes('Next icon'), 'the following heading decoration is not answer content');
});

test('nested layout boundaries and intro records match the indexed section', () => {
  const html = '<main class="docs-content"><p>Intro</p><div><h2 id="examples">Examples</h2><p>First</p><div><h3>No index id</h3><p>Figure text</p></div><h3 id="next">Next</h3><p>Other</p></div></main>';
  assert.equal(parse(renderDocSection(html, { ...rec, a: '' })!).body.textContent, 'Intro');
  const text = parse(renderDocSection(html, rec)!).body.textContent;
  assert.ok(text?.includes('First') && text.includes('Figure text'));
  assert.ok(!text.includes('Other'));
  assert.equal(renderDocSection(html, { ...rec, a: 'missing' }), null);
});

test('a disclosure is a section of its own', () => {
  const html = page('<p>Open text.</p><details class="doc-details" id="marks"><summary><span class="doc-details-title">Marks</span></summary><div class="doc-details-body"><p>Set the bleed.</p></div></details><p>After.</p>');
  assert.equal(parse(renderDocSection(html, { ...rec, a: 'marks' })!).body.textContent, 'Set the bleed.');
  assert.match(parse(renderDocSection(html, rec)!).body.textContent!, /Open text\..*After\./s);
});

test('only the guide introduction includes the lead above the article', () => {
  const html = '<div class="guide-copy"><p>Start here</p><a>Open</a></div>' + page('<p>Example</p>');
  assert.equal(parse(renderDocSection(html, { ...rec, a: '' })!).body.textContent, 'Start hereIntro');
  assert.equal(parse(renderDocSection(html, rec)!).body.textContent, 'Example');
});

test('the final answer stops at page furniture', () => {
  const html = '<main class="docs-content"><h2 id="examples">Examples</h2><p>Use a preview.</p><div class="docs-work-scope">Edition notice</div><details class="doc-section-moves">Old bookmarks</details></main>';
  assert.equal(parse(renderDocSection(html, rec)!).body.textContent, 'Use a preview.');
});

test('audio and video keep local captions and posters with deliberate playback', () => {
  const doc = parse(renderDocSection(page('<video src="/info/media/demo.mp4" poster="/info/media/demo.jpg" autoplay loop><track kind="captions" src="/info/media/demo.vtt" srclang="en" default></video><audio src="/info/media/demo.opus" autoplay></audio>'), rec)!);
  for (const media of doc.querySelectorAll('audio, video')) {
    assert.ok(media.hasAttribute('controls'));
    assert.equal(media.getAttribute('preload'), 'none');
    assert.ok(!media.hasAttribute('autoplay'));
    assert.ok(!media.hasAttribute('loop'));
  }
  assert.equal(doc.querySelector('track')?.getAttribute('src'), '/info/media/demo.vtt');
  assert.equal(doc.querySelector('video')?.getAttribute('poster'), '/info/media/demo.jpg');
});

test('scripts, event handlers, embeds and external media cannot enter an answer', () => {
  const out = renderDocSection(page('<script>alert(1)</script><iframe src="https://evil.test"></iframe><img src="https://evil.test/track.png" onerror="alert(1)" srcset="//evil.test/x 2x"><style>body{display:none}</style><div class="docs-figure-art"><style>@import "https://evil.test";</style></div><svg><image href="https://evil.test/image.svg"/><foreignObject><p>bad</p></foreignObject></svg><p style="background:url(https://evil.test)">Words</p>'), rec)!;
  assert.ok(!/evil\.test|onerror|<script|<iframe|<style|srcset|foreignObject/i.test(out));
  assert.ok(out.includes('Words'));
});

test('icons come from the docs sprite and nowhere else', () => {
  const use = (href: string): string => `<svg><use href="${href}"/></svg>`;
  const doc = parse(renderDocSection(page(`<p>Icons ${use('/info/docs-icons.e7804b2ef97b58d6.svg#eti-lock')}${use('https://evil.test/a.svg#x')}${use('/info/shots/a.svg#x')}${use('data:image/svg+xml,x#x')}${use('#paint')}<svg><use xlink:href="//evil.test/a.svg#x"/></svg></p>`), rec)!);
  assert.deepEqual([...doc.querySelectorAll('use')].map((el) => el.getAttribute('href')), ['/info/docs-icons.e7804b2ef97b58d6.svg#eti-lock', '#paint']);
});

test('SVG paint references keep local gradients and refuse remote resources', () => {
  const doc = parse(renderDocSection(page('<figure class="docs-figure"><div class="docs-figure-art"><style>.bar { fill: url(#paint) }</style><svg><defs><linearGradient id="paint"><stop offset="0" stop-color="red"/></linearGradient></defs><rect fill="url(#paint)"/><path fill="url(https://evil.test/paint.svg)" style="filter:url(https://evil.test/filter.svg)"/></svg></div></figure>'), rec)!);
  assert.equal(doc.querySelector('rect')?.getAttribute('fill'), 'url(#paint)');
  assert.ok(doc.querySelector('style')?.textContent?.includes('url(#paint)'));
  assert.ok(!doc.querySelector('path')?.hasAttribute('fill'));
  assert.ok(!doc.querySelector('path')?.hasAttribute('style'));
});

test('documentation anchors open the source reader and external links become text', () => {
  const doc = parse(renderDocSection(page('<a href="#source">Source</a><a href="/info/create/exporting.html#png">PNG</a><a href="/#/tool/chart">Chart</a><a href="//evil.test">Outside</a><a href="javascript:alert(1)">Unsafe</a>'), rec)!);
  assert.deepEqual([...doc.querySelectorAll('a')].map((a) => a.getAttribute('href')), ['#/docs/create/chart?h=source', '#/docs/create/exporting?h=png', '#/tool/chart']);
  assert.ok(doc.body.textContent?.includes('OutsideUnsafe'));
});

test('page loads follow published redirects, cache successes and retry offline misses', async () => {
  const original = globalThis.fetch;
  const urls: string[] = [];
  let offline = true;
  globalThis.fetch = async (input) => {
    urls.push(String(input));
    if (offline) throw new Error('offline');
    return new Response(String(input) === '/info/chart.html'
      ? '<meta http-equiv="refresh" content="0; url=/info/create/chart.html">'
      : page('<p>Published example</p>'));
  };
  const record = { ...rec, p: 'chart', t: 'Chart', h: 'Examples', x: 'Extract', i: '' };
  try {
    assert.equal(await loadDocSection(record), null);
    offline = false;
    assert.ok((await loadDocSection(record))?.html.includes('Published example'));
    const count = urls.length;
    assert.ok((await loadDocSection(record))?.html.includes('Published example'));
    assert.equal(urls.length, count);
    assert.deepEqual(urls, ['/info/chart.html', '/info/chart.html', '/info/create/chart.html']);
  } finally { globalThis.fetch = original; }
});

test('a section with no picture takes one from its own part of the page, never from another part', async () => {
  const original = globalThis.fetch;
  const shot = (name: string): string => `<p><span class="shot"><img src="/info/shots/${name}.svg" alt="${name}" width="800" height="600"></span></p>`;
  const html = `<html lang="ar" dir="rtl"><main class="docs-content"><p>Intro</p>
    <h2 id="one">One</h2><p>First</p><h3 id="deep">Deep</h3><p>Words only</p>${'<h3 id="near">Near</h3>'}${shot('near')}
    <h2 id="two">Two</h2><p>Second</p><h2 id="three">Three</h2>${shot('far')}</main></html>`;
  globalThis.fetch = async () => new Response(html);
  const section = (a: string): ReturnType<typeof loadDocSection> => loadDocSection({ p: 'pictures', a, t: 'Pictures', h: a, x: '', i: '' });
  try {
    assert.match((await section('deep'))?.picture ?? '', /shots\/near\.svg/);
    assert.equal((await section('two'))?.picture, '');
    assert.match((await section(''))?.picture ?? '', /shots\/near\.svg/, 'the introduction takes the first picture of the page');
    const deep = await section('deep');
    assert.equal(deep?.lang, 'ar');
    assert.equal(deep?.dir, 'rtl');
  } finally { globalThis.fetch = original; }
});

test('a quoted figure keeps its imprint controls and signed file links', () => {
  const html = renderDocSection(`
    <main class="docs-content">
      <figure class="shot"><img src="/info/shots/art.svg">
        <span class="shot-cred">
          <button class="shot-cred-btn" aria-label="Inspect">Inspect</button>
          <span class="shot-cred-line">
            <button class="shot-cred-copy" data-copy-src="/info/shots/art.svg">Copy</button>
            <a href="/#/verify?src=%2Finfo%2Fshots%2Fart.svg">Verify</a>
            <a href="/info/shots/art.svg" download>Download</a>
          </span>
        </span>
      </figure>
      <button>Other control</button>
    </main>`, { p: 'art', a: '' });
  const content = document.createElement('div');
  content.innerHTML = html!;
  assert.equal(content.querySelectorAll('button').length, 2);
  assert.equal(content.querySelector('.shot-cred-btn')?.getAttribute('aria-label'), 'Inspect');
  assert.equal(content.querySelector('a[download]')?.getAttribute('href'), '/info/shots/art.svg');
  assert.equal(content.querySelector('a')?.getAttribute('href'), '#/verify?src=%2Finfo%2Fshots%2Fart.svg');
});

test('a question on the FAQ page answers with what its fold holds', () => {
  const faq = page('<details class="doc-details faq-item" id="faq-a"><summary>First?</summary><p>One answer.</p></details><details class="doc-details faq-item" id="faq-b"><summary>Second?</summary><p>Other.</p></details>');
  const out = renderDocSection(faq, { p: 'start/faq', a: 'faq-a' })!;
  assert.match(out, /One answer\./);
  assert.doesNotMatch(out, /First\?|Other/);
  assert.equal(renderDocSection(faq, { p: 'start/faq', a: 'faq-missing' }), null);
});
