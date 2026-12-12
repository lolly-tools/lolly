// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { startCardDrag } from './card-drag-motion.ts';

test('an iPhone pointer move during native drag keeps the card beneath the fingertip until dragend', t => {
  const dom = new JSDOM('<article class="cat-tile"><div class="cat-tile-fig"></div><span class="cat-tile-name">Harbour</span></article>');
  const { window } = dom;
  const { document } = window;
  const oldDocument = globalThis.document;
  Object.assign(globalThis, { document });
  t.after(() => { Object.assign(globalThis, { document: oldDocument }); window.close(); });
  Object.defineProperty(window, 'matchMedia', { value: (query: string) => ({ matches: query === '(pointer: coarse)' }) });
  const source = document.querySelector<HTMLElement>('article')!;
  const payload = new Map<string, string>();
  const transfer = { setData: (type: string, value: string) => payload.set(type, value), setDragImage() {} };
  source.addEventListener('dragstart', event => startCardDrag(event, source, 'copy', { 'text/lolly-asset': 'harbour' }));
  const start = new window.MouseEvent('dragstart', { bubbles: true, clientX: 30, clientY: 40 });
  Object.defineProperty(start, 'dataTransfer', { value: transfer });
  source.dispatchEvent(start);
  const move = new window.MouseEvent('pointermove', { bubbles: true, clientX: 80, clientY: 100 });
  Object.defineProperty(move, 'pointerType', { value: 'touch' });
  source.dispatchEvent(move);
  const card = document.querySelector<HTMLElement>('.launcher-drag-ghost');
  assert.ok(card);
  assert.match(card.style.transform, /118px/);
  assert.equal(payload.get('text/lolly-asset'), 'harbour');
  source.dispatchEvent(new window.Event('dragend', { bubbles: true }));
  assert.equal(document.querySelector('.launcher-drag-ghost'), null);
});
