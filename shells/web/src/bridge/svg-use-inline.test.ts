// SPDX-License-Identifier: MPL-2.0
/**
 * The pass that copies a same-document <use> target in place, so the SVG
 * sanitiser (which removes every <use>) no longer drops each repeat of a shape.
 * Fixtures here are drawn for the test: the kind of markup a generative model
 * writes, one shape defined once and placed many times.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import DOMPurifyFactory from 'dompurify';
import { inlineLocalUse, USE_INLINE_MAX_DEPTH, USE_INLINE_MAX_NODES } from './svg-use-inline.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
const tools = { DOMParser: dom.window.DOMParser, XMLSerializer: dom.window.XMLSerializer };
const parse = (markup: string): Document => new dom.window.DOMParser().parseFromString(markup, 'image/svg+xml');
const NS = 'xmlns="http://www.w3.org/2000/svg"';

/** The app's sanitiser settings (bridge/svg-sanitize.ts), run on jsdom. */
function sanitise(markup: string): string {
  const purify = DOMPurifyFactory(dom.window as unknown as Parameters<typeof DOMPurifyFactory>[0]);
  const out = purify.sanitize(markup, { USE_PROFILES: { svg: true, svgFilters: true }, ADD_ATTR: ['calcMode'], RETURN_DOM: true }) as unknown as ParentNode;
  const svg = out.querySelector('svg');
  return svg ? new dom.window.XMLSerializer().serializeToString(svg) : '';
}

const FLOWERS = `<svg ${NS} viewBox="0 0 200 100">
  <defs><g id="petal"><ellipse cx="0" cy="-6" rx="3" ry="6" fill="#a3d"/><circle r="2" fill="url(#glow)"/></g>
  <radialGradient id="glow"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#a3d"/></radialGradient></defs>
  <g id="g-blossom" data-role="object">
    <use href="#petal" x="20" y="30"/>
    <use href="#petal" x="40" y="30" transform="rotate(45 40 30)" opacity=".8" class="sway"/>
    <use href="#petal"/>
  </g>
</svg>`;

test('the sanitiser alone drops every <use>, which is the loss this pass prevents', () => {
  const clean = sanitise(FLOWERS);
  assert.equal((clean.match(/<use/g) ?? []).length, 0);
  assert.equal((clean.match(/<ellipse/g) ?? []).length, 1, 'only the definition is left');
});

test('each same-document <use> becomes a copy that survives the sanitiser', () => {
  const r = inlineLocalUse(FLOWERS, tools);
  assert.equal(r.inlined, 3);
  assert.equal(r.left, 0);
  const clean = sanitise(r.markup);
  assert.equal((clean.match(/<ellipse/g) ?? []).length, 4, 'the definition and three copies');
  assert.equal((clean.match(/url\(#glow\)/g) ?? []).length, 4, 'a copy keeps its paint reference');
});

test('x and y follow the own transform, and the other attributes stay on the wrapper', () => {
  const doc = parse(inlineLocalUse(FLOWERS, tools).markup);
  const wrappers = Array.from(doc.querySelectorAll('#g-blossom > g'));
  assert.equal(wrappers.length, 3);
  assert.equal(wrappers[0]!.getAttribute('transform'), 'translate(20 30)');
  assert.equal(wrappers[1]!.getAttribute('transform'), 'rotate(45 40 30) translate(40 30)');
  assert.equal(wrappers[1]!.getAttribute('opacity'), '.8');
  assert.equal(wrappers[1]!.getAttribute('class'), 'sway');
  assert.equal(wrappers[2]!.hasAttribute('transform'), false);
  for (const w of wrappers) assert.equal(w.hasAttribute('href'), false);
});

test('ids stay unique: a copy drops the ids it was cloned with', () => {
  const doc = parse(inlineLocalUse(FLOWERS, tools).markup);
  const ids = Array.from(doc.querySelectorAll('[id]')).map((el) => el.getAttribute('id'));
  assert.deepEqual([...ids].sort(), [...new Set(ids)].sort());
  assert.ok(ids.includes('petal'));
});

test('a <symbol> target becomes a nested svg that keeps its viewBox at the stated size', () => {
  const src = `<svg ${NS} viewBox="0 0 100 100"><symbol id="leaf" viewBox="0 0 10 10"><path d="M0 0L10 10"/></symbol>
    <use href="#leaf" x="5" y="6" width="40" height="20"/><use href="#leaf"/></svg>`;
  const doc = parse(inlineLocalUse(src, tools).markup);
  const nested = Array.from(doc.querySelectorAll('g > svg'));
  assert.equal(nested.length, 2);
  assert.equal(nested[0]!.getAttribute('viewBox'), '0 0 10 10');
  assert.equal(nested[0]!.getAttribute('width'), '40');
  assert.equal(nested[0]!.getAttribute('height'), '20');
  assert.equal(nested[1]!.getAttribute('width'), '100%');
  assert.equal(nested[0]!.parentElement!.getAttribute('transform'), 'translate(5 6)');
});

test('xlink:href is read the same way as href', () => {
  const src = `<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink"><rect id="r" width="4" height="4"/><use xlink:href="#r" x="9"/></svg>`;
  const r = inlineLocalUse(src, tools);
  assert.equal(r.inlined, 1);
  assert.equal((r.markup.match(/<rect/g) ?? []).length, 2);
  assert.doesNotMatch(r.markup, /xlink:href/);
});

test('a <use> that names another document, a data URL or nothing is left for the sanitiser', () => {
  const src = `<svg ${NS}><rect id="r" width="4" height="4"/>
    <use href="https://example.com/a.svg#x"/><use href="data:image/svg+xml,%3Csvg/%3E#x"/>
    <use href="other.svg#r"/><use href="#missing"/><use href="#"/><use/><use href="#r" x="10%"/></svg>`;
  const r = inlineLocalUse(src, tools);
  assert.equal(r.inlined, 0);
  assert.equal(r.markup, src, 'nothing rewritten means the input comes back as given');
  assert.equal((sanitise(r.markup).match(/<use/g) ?? []).length, 0);
});

test('a cycle and a self reference stop instead of growing', () => {
  const src = `<svg ${NS}><g id="a"><circle r="1"/><use href="#b"/></g><g id="b"><use href="#a"/></g><g id="c"><use href="#c"/></g></svg>`;
  const r = inlineLocalUse(src, tools);
  assert.ok(r.markup.length < src.length * 6);
  assert.ok(r.inlined <= USE_INLINE_MAX_DEPTH * 4);
});

test('a doubling chain stops at the node budget', () => {
  let defs = '<g id="d0"><circle r="1"/></g>';
  for (let i = 1; i <= 30; i += 1) defs += `<g id="d${i}"><use href="#d${i - 1}"/><use href="#d${i - 1}"/></g>`;
  const r = inlineLocalUse(`<svg ${NS}><defs>${defs}</defs><use href="#d30"/></svg>`, tools);
  assert.ok(r.inlined < 100, 'the chain stopped long before 2^30 copies');
  assert.ok((r.markup.match(/<circle/g) ?? []).length <= USE_INLINE_MAX_NODES);
});

test('what a copy carries is still sanitised: script, handlers, foreignObject and script URLs go', () => {
  const src = `<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink"><defs><g id="bad">
      <script>window.__ran = 1</script><rect width="5" height="5" onclick="window.__ran = 2"/>
      <foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml" onmouseover="x()">hi</div></foreignObject>
      <a xlink:href="javascript:alert(1)"><circle r="2"/></a>
    </g></defs><use href="#bad" x="3" onload="window.__ran = 3"/></svg>`;
  const r = inlineLocalUse(src, tools);
  assert.equal(r.inlined, 1);
  const clean = sanitise(r.markup);
  assert.doesNotMatch(clean, /<script|onclick|onload|onmouseover|foreignObject|javascript:/i);
  assert.equal((clean.match(/<rect/g) ?? []).length, 2, 'the drawable part of the copy is kept');
});

test('markup with no <use>, markup that is not XML and a missing DOM all pass through unchanged', () => {
  const plain = `<svg ${NS}><rect width="1" height="1"/></svg>`;
  assert.equal(inlineLocalUse(plain, tools).markup, plain);
  const broken = '<svg><use href="#a"><rect id="a"></svg';
  assert.equal(inlineLocalUse(broken, tools).markup, broken);
  const withUse = `<svg ${NS}><rect id="a" width="1" height="1"/><use href="#a"/></svg>`;
  assert.equal(inlineLocalUse(withUse, { DOMParser: undefined, XMLSerializer: undefined }).markup, withUse);
});

test('a very long number in a position is read in one pass', () => {
  const src = `<svg ${NS}><rect id="a" width="1" height="1"/><use href="#a" x="${'1'.repeat(200_000)}q"/></svg>`;
  const started = performance.now();
  inlineLocalUse(src, tools);
  assert.ok(performance.now() - started < 5000, 'a long run of digits must not take quadratic time');
});
