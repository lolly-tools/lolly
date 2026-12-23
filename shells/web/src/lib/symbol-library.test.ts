// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html>');
globalThis.DOMParser = dom.window.DOMParser;
globalThis.XMLSerializer = dom.window.XMLSerializer;
const { symbolLibrary } = await import('./symbol-library.ts');
const { procreateSwatches } = await import('./creative-apps.ts');

const svg = (inner: string, attrs = 'viewBox="0 0 24 24"'): string => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${inner}</svg>`;
const read = (text: string): Document => new DOMParser().parseFromString(text, 'image/svg+xml');

test('rules become attributes, ids and names never collide', () => {
  const icon = svg('<defs><style>.a{fill:#f00}.b{fill:url(#g)}</style><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs><path class="a" d="M0 0h2v2z"/><path class="b" d="M0 0h4v4z"/>');
  const doc = read(symbolLibrary('Demo & Co', [{ name: 'Cloud', svg: icon }, { name: 'Cloud', svg: icon.replace('#f00', '#0f0') }])!);
  const symbols = [...doc.querySelectorAll('symbol')];
  assert.deepEqual(symbols.map(s => s.id), ['lolly-cloud', 'lolly-cloud-2']);
  assert.deepEqual(symbols.map(s => s.querySelector('path')!.getAttribute('fill')), ['#f00', '#0f0']);
  assert.equal(symbols[1]!.querySelectorAll('path')[1]!.getAttribute('fill'), 'url(#lolly-cloud-2.g)');
  assert.ok(doc.getElementById('lolly-cloud-2.g'));
  assert.equal(doc.querySelector('style, [class], [style]'), null);
  assert.equal(doc.documentElement.firstElementChild!.textContent, 'Demo & Co');
});

test('the drawing keeps its own paint order: rule over attribute, style over rule, root paint inherited', () => {
  const doc = read(symbolLibrary('x', [{ name: 'a', svg: svg('<style>.a{fill:red}#i{fill:blue}</style><path id="i" class="a" fill="green" d="M0 0h1v1z"/><path class="a" style="fill:#123456" d="M0 0h1v1z"/>', 'width="10" height="20" fill="none" stroke="#000"') }])!);
  const [one, two] = doc.querySelectorAll('path');
  assert.equal(one!.getAttribute('fill'), 'blue');
  assert.equal(two!.getAttribute('fill'), '#123456');
  assert.equal(doc.querySelector('symbol')!.getAttribute('viewBox'), '0 0 10 20');
  assert.equal(doc.querySelector('symbol > g')!.getAttribute('stroke'), '#000');
});

test('a slight blur, a blend and an animated mark at rest all travel', () => {
  const doc = read(symbolLibrary('x', [{ name: 'a', svg: svg('<style>.s{animation:go 3s;transform-origin:50% 50%}@keyframes go{0%{opacity:0}100%{opacity:1}}</style><filter id="f"><feGaussianBlur stdDeviation=".1"/></filter><path class="s" filter="url(#f)" style="mix-blend-mode:multiply" d="M0 0h1v1z"/>') }])!);
  const shape = doc.querySelector('path')!;
  assert.equal(shape.getAttribute('filter'), 'url(#lolly-a.f)');
  assert.equal(shape.getAttribute('style'), 'mix-blend-mode:multiply');
  assert.equal(shape.hasAttribute('opacity'), false);
});

test('a drawing a symbol cannot hold is left out, and a file of none is no file', () => {
  const path = '<path d="M0 0h1v1z"/>';
  for (const inner of [`<image href="x.png"/>${path}`, `<text>x</text>${path}`, `<filter id="f"><feGaussianBlur stdDeviation="3"/></filter><g filter="url(#f)">${path}</g>`, `<filter id="f"><feFlood/></filter>${path}`, `<g style="filter:drop-shadow(0 0 2px red)">${path}</g>`, '<path fill="var(--x)" d="M0 0h1v1z"/>',
    '<path fill="url(https://a.b/c#d)" d="M0 0h1v1z"/>', `<style>@media print{path{fill:red}}</style>${path}`, '']) {
    assert.equal(symbolLibrary('x', [{ name: 'a', svg: svg(inner) }]), null, inner);
  }
  assert.equal(symbolLibrary('x', [{ name: 'a', svg: svg(path, '') }]), null, 'no size');
  assert.equal(symbolLibrary('x', [{ name: 'a', svg: 'not svg' }]), null);
});

test('an id inside one symbol never becomes the name of another', () => {
  const doc = read(symbolLibrary('x', [
    { name: 'Mark', svg: svg('<linearGradient id="2"><stop offset="0"/></linearGradient><path fill="url(#2)" d="M0 0h1v1z"/>') },
    { name: 'Mark', svg: svg('<path d="M0 0h1v1z"/>') },
  ])!);
  const ids = [...doc.querySelectorAll('[id]')].map(el => el.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('a damaged drawing is refused quickly', () => {
  const start = performance.now();
  assert.equal(symbolLibrary('x', [
    { name: 'a', svg: svg('<path d="M0 0h1v1z"/>', `viewBox="${'1'.repeat(50_000)}x"`) },
    { name: 'b', svg: svg(`<style>${'a'.repeat(200_000)}</style><path d="M0 0h1v1z"/>`) },
  ]), null);
  assert.ok(performance.now() - start < 1000);
});

test('a Procreate palette holds the first 30 colours as HSB', async () => {
  const { strFromU8, unzipSync } = await import('fflate');
  const bytes = await procreateSwatches('Demo', ['#ff0000', '#00ff00', '#0000ff', '#808080', '#000000', ...Array(40).fill('#ffffff')]);
  const [palette] = JSON.parse(strFromU8(unzipSync(bytes)['Swatches.json']!)) as [{ name: string; swatches: Array<{ hue: number; saturation: number; brightness: number }> }];
  assert.equal(palette.name, 'Demo');
  assert.equal(palette.swatches.length, 30);
  const near = (at: number, h: number, s: number, b: number) => assert.deepEqual(Object.values(palette.swatches[at]!).slice(0, 3).map(n => Math.round(n * 100)), [h, s, b].map(n => Math.round(n * 100)));
  near(0, 0, 1, 1); near(1, 1 / 3, 1, 1); near(2, 2 / 3, 1, 1); near(3, 0, 0, 0.5); near(4, 0, 0, 0);
});
