// SPDX-License-Identifier: MPL-2.0
/** An installed or remote tool draws on the page and runs nothing there (untrusted-template.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { scopedStyleTag } from './scope-css.ts';

const { window } = new JSDOM('<!doctype html><body></body>');
Object.assign(globalThis, { window, document: window.document });
const { untrustedTemplateCleaner, withCleanMarkup } = await import('./untrusted-template.ts');
const clean = await untrustedTemplateCleaner();
const root = (html: string): HTMLElement => { const el = window.document.createElement('div'); el.innerHTML = html; return el; };

test('nothing that runs code survives', () => {
  for (const html of [
    '<script>globalThis.ran = 1</script><p>a</p>',
    '<script type="module">1</script><p>a</p>',
    '<img src="x" onerror="globalThis.ran = 1">',
    '<svg onload="1"><script>1</script><image href="data:," onerror="1"/></svg>',
    '<a href="javascript:alert(1)">a</a><a href=" java\nscript:alert(1)">b</a>',
    '<svg><a xlink:href="javascript:alert(1)"><text>a</text></a></svg>',
    '<iframe srcdoc="<script>1</script>"></iframe><object data="x"></object><embed src="x">',
    '<svg><foreignObject><img src=x onerror=1></foreignObject></svg>',
    '<svg><animate attributeName="href" to="javascript:alert(1)"/><set attributeName="onclick" to="1"/></svg>',
    '<style>@import "x"</style><style><img src=x onerror=1></style>',
    '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=alert(1)&gt;">',
    '<!-- ci:a --><img src=x onerror=1><!-- /ci:a -->',
    '<svg><use href="data:image/svg+xml,<svg id=a onload=1>#a"/><use xlink:href="https://x.test/a.svg#a"/></svg>',
    '<base href="https://x.test/"><meta http-equiv="refresh" content="0;url=javascript:1"><link rel="stylesheet" href="x">',
  ]) {
    const el = root(clean(html));
    assert.equal(el.querySelectorAll('script,iframe,object,embed,foreignObject,base,meta,link,animate,set').length, 0, html);
    for (const node of el.querySelectorAll('*')) for (const attr of node.attributes) {
      assert.doesNotMatch(attr.name, /^on/i, html);
      // A picture may be data; a link may not.
      if (/href$/i.test(attr.name) && node.localName !== 'image') assert.doesNotMatch(attr.value.replace(/\s/g, ''), /^(?:javascript|data|vbscript):/i, html);
    }
    for (const use of el.querySelectorAll('use')) assert.equal(use.attributes.length, 0, html);
  }
});

test('an ordinary drawing keeps its parts', () => {
  const html = '<style>.card { color: var(--ink); }</style><div class="card" data-canvas-input="name" style="width:10px"><!-- ci:name -->Ada<!-- /ci:name -->'
    + '<svg viewBox="0 0 10 10"><defs><linearGradient id="g"><stop offset="0"></stop></linearGradient><path id="p" d="M0 0L1 1"></path></defs>'
    + '<use href="#p" x="2"></use><rect width="5" height="5" fill="url(#g)"></rect><text x="1" y="2">a</text></svg>'
    + '<img class="md-image" src="data:image/png;base64,AAAA" alt="a"><a href="https://suse.com">b</a><canvas width="4"></canvas></div>';
  const el = root(clean(html));
  assert.equal(el.innerHTML, root(html).innerHTML);
});

test('every way to read the markup returns the cleaned form', async () => {
  const dirty = '<p>a</p><script>1</script>';
  let emit: (state: any) => void = () => {};
  const runtime = withCleanMarkup({
    getHydrated: () => dirty,
    subscribe: (fn: any) => { emit = fn; return () => {}; },
    applyFrameForExport: async (frame: any) => (frame ? dirty : null),
  } as any, clean);
  assert.equal(runtime.getHydrated(), '<p>a</p>');
  let seen: any;
  runtime.subscribe((state: any) => { seen = state; });
  emit({ model: [1], notices: { a: null }, hydrated: dirty });
  assert.equal(seen.hydrated, '<p>a</p>');
  assert.deepEqual([seen.model, seen.notices], [[1], { a: null }]);
  assert.equal(await runtime.applyFrameForExport({} as any), '<p>a</p>');
  assert.equal(await runtime.applyFrameForExport(null as any), null);
});

test('both runtime factories apply the pass to the tools whose hooks are held in the strict Worker', () => {
  const src = readFileSync(new URL('./mount-runtime.ts', import.meta.url), 'utf8');
  assert.equal([...src.matchAll(/withAssetUseNotices\(await withMarkupPolicy\(tool, runtime\)\)/g)].length, 2);
  assert.match(src, /return needsStrictIsolation\(tool\) \? withCleanMarkup\(/);
});

test('a sheet cannot end its own style tag', () => {
  const el = root(scopedStyleTag('.a{color:red}</style><img src=x onerror=1>', '#s'));
  assert.equal(el.querySelector('img'), null);
  assert.equal(el.children.length, 1);
  assert.match(scopedStyleTag('.a{color:red}', '#s'), /^<style>#s \.a\s*\{color:red\}<\/style>$/);
});
