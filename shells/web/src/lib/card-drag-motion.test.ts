// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {
  acceptActiveBrowseDrop,
  liftCard,
  rejectActiveBrowseDrop,
  setActiveBrowseDragVerb,
  startCardDrag,
} from './card-drag-motion.ts';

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

test('a touch carry near the bottom bar flips above the target and stays inside a phone viewport', t => {
  const dom = new JSDOM('<article class="gtile"></article>');
  const { window } = dom;
  const { document } = window;
  const oldDocument = globalThis.document;
  Object.assign(globalThis, { document });
  t.after(() => { Object.assign(globalThis, { document: oldDocument }); window.close(); });
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });
  window.requestAnimationFrame = cb => { cb(32); return 1; };
  window.cancelAnimationFrame = () => {};
  const source = document.querySelector<HTMLElement>('article')!;
  source.getBoundingClientRect = () => new window.DOMRect(16, 200, 358, 220);
  const lift = liftCard(source, document.createElement('span'), 'QR Code', 180, 300, 'touch', 1);
  lift.move(282, 811, { top: 789, bottom: 833 });
  const ghost = document.querySelector<HTMLElement>('.launcher-drag-ghost')!;
  const match = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(ghost.style.transform);
  assert.ok(match, ghost.style.transform);
  const left = Number(match[1]);
  const top = Number(match[2]);
  assert.ok(left >= 8 && left + 210 * 1.035 <= 383, `card stays within 390px width: left=${left}`);
  assert.ok(top >= 8 && top + 190 * 1.035 <= 786, `card sits above the bottom bar: top=${top}`);
  lift.finish();
});

test('touch pointermove clears a create button even when pointer capture leaves target on the source card', t => {
  const dom = new JSDOM(`
    <button data-create-btn="file"><span>Duplicate</span></button>
    <div class="folder-tile"><span class="tile-cover"></span><span class="tile-title">Poster</span></div>
  `);
  const { window } = dom;
  const { document } = window;
  const oldDocument = globalThis.document;
  Object.assign(globalThis, { document });
  t.after(() => { Object.assign(globalThis, { document: oldDocument }); window.close(); });
  Object.defineProperty(window, 'matchMedia', { value: (query: string) => ({ matches: query === '(pointer: coarse)' }) });
  const dup = document.querySelector<HTMLElement>('[data-create-btn="file"]')!;
  dup.getBoundingClientRect = () => new window.DOMRect(140, 76, 120, 44);
  document.elementFromPoint = () => dup;
  const source = document.querySelector<HTMLElement>('.folder-tile')!;
  source.getBoundingClientRect = () => new window.DOMRect(20, 220, 180, 160);
  const transfer = { setData() {}, setDragImage() {} };
  source.addEventListener('dragstart', event => startCardDrag(event, source, 'move', { 'text/lolly-session': 'poster:1' }));
  const start = new window.MouseEvent('dragstart', { bubbles: true, clientX: 60, clientY: 260 });
  Object.defineProperty(start, 'dataTransfer', { value: transfer });
  source.dispatchEvent(start);
  const move = new window.MouseEvent('pointermove', { bubbles: true, clientX: 180, clientY: 84 });
  Object.defineProperty(move, 'pointerType', { value: 'touch' });
  source.dispatchEvent(move);
  const ghost = document.querySelector<HTMLElement>('.launcher-drag-ghost')!;
  const match = /translate3d\([-\d.]+px,\s*([-\d.]+)px/.exec(ghost.style.transform);
  assert.ok(match, ghost.style.transform);
  assert.equal(Number(match[1]), 124);
  source.dispatchEvent(new window.Event('dragend', { bubbles: true }));
});

test('setActiveBrowseDragVerb updates the lifted card caption and rejectActiveBrowseDrop returns to the origin card', t => {
  const dom = new JSDOM(`
    <div class="folder-tile" data-kind="folder" data-ref="f1"><span class="tile-cover"></span><span class="tile-title">Winter 2026</span></div>
    <article class="cat-tile"><div class="cat-tile-fig"></div><span class="cat-tile-name">Harbour</span></article>
  `);
  const { window } = dom;
  const { document } = window;
  const oldDocument = globalThis.document;
  const oldWindow = globalThis.window;
  Object.assign(globalThis, { document, window });
  t.after(() => { Object.assign(globalThis, { document: oldDocument, window: oldWindow }); window.close(); });
  Object.defineProperty(window, 'matchMedia', { value: () => ({ matches: false }) });
  window.requestAnimationFrame = cb => { cb(16); return 1; };
  window.cancelAnimationFrame = () => {};

  const folder = document.querySelector<HTMLElement>('.folder-tile')!;
  const source = document.querySelector<HTMLElement>('.cat-tile')!;
  folder.getBoundingClientRect = () => new window.DOMRect(300, 120, 180, 150);
  source.getBoundingClientRect = () => new window.DOMRect(20, 320, 180, 150);

  const animatedFrames: Keyframe[][] = [];
  Reflect.set(window.HTMLElement.prototype, 'animate', (keyframes: Keyframe[] | PropertyIndexedKeyframes | null) => {
    if (Array.isArray(keyframes)) animatedFrames.push(keyframes);
    return { cancel() {}, finished: Promise.resolve() };
  });

  const transfer = { setData() {}, setDragImage() {} };
  source.addEventListener('dragstart', event => startCardDrag(event, source, 'copy', { 'text/lolly-asset': 'harbour' }));

  const start = new window.MouseEvent('dragstart', { bubbles: true, clientX: 40, clientY: 340 });
  Object.defineProperty(start, 'dataTransfer', { value: transfer });
  source.dispatchEvent(start);

  const ghost = document.querySelector<HTMLElement>('.launcher-drag-ghost')!;
  assert.ok(ghost);
  setActiveBrowseDragVerb('Add to Winter 2026');
  assert.equal(ghost.querySelector('span:last-child')?.textContent, 'Add to Winter 2026');

  // Even when a drop listener calls preventDefault, an explicit rejection returns the ghost to source (y ~ 320), not folder (y ~ 120).
  const drop = new window.MouseEvent('drop', { bubbles: true, cancelable: true });
  drop.preventDefault();
  folder.dispatchEvent(drop);
  rejectActiveBrowseDrop();
  animatedFrames.length = 0;
  source.dispatchEvent(new window.Event('dragend', { bubbles: true }));
  const returnEnd = String(animatedFrames[0]?.[1]?.transform ?? '');
  assert.match(returnEnd, /translate3d\(20/);

  // Accepted drop settles into destination folder (x ~ 300).
  const start2 = new window.MouseEvent('dragstart', { bubbles: true, clientX: 40, clientY: 340 });
  Object.defineProperty(start2, 'dataTransfer', { value: transfer });
  source.dispatchEvent(start2);
  const drop2 = new window.MouseEvent('drop', { bubbles: true, cancelable: true });
  drop2.preventDefault();
  folder.dispatchEvent(drop2);
  acceptActiveBrowseDrop(folder);
  animatedFrames.length = 0;
  source.dispatchEvent(new window.Event('dragend', { bubbles: true }));
  const landEnd = String(animatedFrames[0]?.[1]?.transform ?? '');
  assert.match(landEnd, /translate3d\(300/);
});

test('under reduced motion, dragging shows a static verb status pill with zero floating card motion', t => {
  const dom = new JSDOM('<html data-a11y-motion="reduce"><body><article class="cat-tile"><div class="cat-tile-fig"></div><span class="cat-tile-name">Harbour</span></article></body></html>');
  const { window } = dom;
  const { document } = window;
  const oldDocument = globalThis.document;
  const oldWindow = globalThis.window;
  Object.assign(globalThis, { document, window });
  t.after(() => { Object.assign(globalThis, { document: oldDocument, window: oldWindow }); window.close(); });
  Object.defineProperty(window, 'matchMedia', { value: (q: string) => ({ matches: q.includes('reduce') }) });

  const source = document.querySelector<HTMLElement>('article')!;
  const transfer = { setData() {}, setDragImage() {} };
  source.addEventListener('dragstart', event => startCardDrag(event, source, 'copy', { 'text/lolly-asset': 'harbour' }));

  const start = new window.MouseEvent('dragstart', { bubbles: true, clientX: 40, clientY: 50 });
  Object.defineProperty(start, 'dataTransfer', { value: transfer });
  source.dispatchEvent(start);

  assert.equal(document.querySelector('.launcher-drag-ghost'), null, 'no moving ghost card under reduced motion');
  const pill = document.querySelector<HTMLElement>('[data-drag-status-pill]')!;
  assert.ok(pill, 'mounts static status pill');
  assert.equal(pill.textContent, 'Harbour');
  setActiveBrowseDragVerb('Add to Winter 2026');
  assert.equal(pill.textContent, 'Add to Winter 2026');
  source.dispatchEvent(new window.Event('dragend', { bubbles: true }));
  assert.equal(document.querySelector('[data-drag-status-pill]'), null);
});
