// SPDX-License-Identifier: MPL-2.0
// A text input printed inside an SVG <text> must stay drawn once it is marked for
// click-to-focus: an HTML <span> there is not rendered, so the wrapper is a <tspan>.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { annotateTemplate } from '../../../../engine/src/template.ts';

const dom = new JSDOM('<!doctype html><html><body><div id="canvas"></div></body></html>');
Object.assign(globalThis, { document: dom.window.document, Node: dom.window.Node, NodeFilter: dom.window.NodeFilter });
const { resolveCanvasAnnotations } = await import('./canvas-annotations.ts');

const SVG_NS = 'http://www.w3.org/2000/svg';
function mount(source: string, ids: string[], values: Record<string, string>): HTMLElement {
  const canvas = dom.window.document.getElementById('canvas')!;
  canvas.innerHTML = annotateTemplate(source, ids).replace(/\{\{(\w+)\}\}/g, (_m, id: string) => values[id] ?? '');
  resolveCanvasAnnotations(canvas as unknown as HTMLElement);
  return canvas as unknown as HTMLElement;
}

test('text in an SVG text element is wrapped in a tspan, in the SVG namespace', () => {
  const canvas = mount('<svg xmlns="http://www.w3.org/2000/svg"><text x="1">{{name}}</text></svg>', ['name'], { name: 'Sam' });
  const marked = canvas.querySelector('[data-canvas-input="name"]')!;
  assert.equal(marked.localName, 'tspan');
  assert.equal(marked.namespaceURI, SVG_NS);
  assert.equal(marked.textContent, 'Sam');
  assert.equal(canvas.querySelector('span'), null, 'no HTML span inside the SVG');
});

test('text in an SVG element that takes no tspan is left bare, markers removed', () => {
  const canvas = mount('<svg xmlns="http://www.w3.org/2000/svg"><desc>{{name}}</desc></svg>', ['name'], { name: 'Sam' });
  assert.equal(canvas.querySelector('desc')!.innerHTML, 'Sam');
  assert.equal(canvas.querySelector('[data-canvas-input]'), null);
});

test('text in HTML keeps its span', () => {
  const canvas = mount('<p>{{name}}</p>', ['name'], { name: 'Sam' });
  const marked = canvas.querySelector('[data-canvas-input="name"]')!;
  assert.equal(marked.localName, 'span');
  assert.equal(marked.textContent, 'Sam');
});

test('text in a foreignObject is HTML again and keeps its span', () => {
  const canvas = mount('<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>{{name}}</div></foreignObject></svg>', ['name'], { name: 'Sam' });
  assert.equal(canvas.querySelector('[data-canvas-input="name"]')!.localName, 'span');
});
