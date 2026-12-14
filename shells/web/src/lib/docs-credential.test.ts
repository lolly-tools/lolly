// SPDX-License-Identifier: MPL-2.0
/**
 * The credential mark's behaviour in the in-app reader (lib/docs-credential.ts), and
 * the stylesheet that makes a closed mark one glyph instead of an open list of facts.
 *
 * Run directly:  node --test shells/web/src/lib/docs-credential.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
const w = dom.window;
Object.assign(globalThis, {
  window: w, document: w.document, Element: w.Element, HTMLElement: w.HTMLElement, AbortController: w.AbortController,
  requestAnimationFrame: (fn: () => void) => { fn(); return 0; },
});

const { enhanceDocsCredentials } = await import('./docs-credential.ts');

function page(count = 2): HTMLElement {
  const root = w.document.createElement('article');
  root.innerHTML = Array.from({ length: count }, (_, i) => `<span class="shot"><img alt="">
    <span class="shot-cred"><button type="button" class="shot-cred-btn" aria-expanded="false" aria-controls="c${i}"></button>
    <span class="shot-cred-line" id="c${i}"><a class="shot-cred-do" href="#">Check it yourself</a></span></span></span>`).join('');
  w.document.body.replaceChildren(root);
  return root;
}
const marks = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>('.shot-cred'));
const expanded = (m: HTMLElement) => m.querySelector('.shot-cred-btn')!.getAttribute('aria-expanded');
const tap = (m: HTMLElement) => m.querySelector<HTMLElement>('.shot-cred-btn')!.click();

test('a tap pins the card open and a second tap closes the card', () => {
  const root = page();
  const release = enhanceDocsCredentials(root);
  const [a] = marks(root);
  tap(a!);
  assert.ok(a!.hasAttribute('data-open'));
  assert.equal(expanded(a!), 'true');
  tap(a!);
  assert.ok(!a!.hasAttribute('data-open'));
  assert.ok(a!.hasAttribute('data-shut'), 'the card stays closed while the pointer rests on the glyph');
  assert.equal(expanded(a!), 'false');
  release();
});

test('opening one mark closes the other, and a click elsewhere closes every card', () => {
  const root = page();
  const release = enhanceDocsCredentials(root);
  const [a, b] = marks(root);
  tap(a!);
  tap(b!);
  assert.ok(!a!.hasAttribute('data-open'));
  assert.ok(b!.hasAttribute('data-open'));
  w.document.body.click();
  assert.ok(!b!.hasAttribute('data-open'));
  assert.equal(expanded(b!), 'false');
  release();
});

test('Escape closes the open card', () => {
  const root = page(1);
  const release = enhanceDocsCredentials(root);
  const [a] = marks(root);
  tap(a!);
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok(!a!.hasAttribute('data-open'));
  assert.equal(expanded(a!), 'false');
  release();
});

test('after release a tap does nothing', () => {
  const root = page(1);
  enhanceDocsCredentials(root)();
  const [a] = marks(root);
  tap(a!);
  assert.ok(!a!.hasAttribute('data-open'));
});

test('the in-app reader loads the mark stylesheet the docs site uses', () => {
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');
  assert.match(read('../styles/parts/docs-credential-app.css'), /@import '\.\/docs-credential\.css' layer\(views\);/);
  for (const view of ['../views/docs.ts', '../views/document-model.ts', '../components/docs-window.ts', '../components/ask-panel.ts']) {
    assert.match(read(view), /import '\.\.\/styles\/parts\/docs-credential-app\.css';/, `${view} loads the mark's stylesheet`);
  }
  assert.match(read('../../../../docs/build.ts'), /docs-credential\.css'/, 'the docs site reads the same file');
  const css = read('../styles/parts/docs-credential.css');
  assert.match(css, /\.shot-cred\{position:absolute/, 'a mark sits on its picture');
  assert.match(css, /\.shot-cred-line\{[^}]*opacity:0;visibility:hidden/, 'a card rests closed');
  assert.doesNotMatch(read('../styles/parts/docs.css'), /\.docs-content \.shot-cred, \.docs-landing \.shot-cred \{/, 'the old inline row is gone');
});
