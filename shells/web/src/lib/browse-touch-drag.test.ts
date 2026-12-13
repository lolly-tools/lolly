// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { wireBrowseTouchDrag } from './browse-touch-drag.ts';

function setupDom(t: test.TestContext) {
  const dom = new JSDOM(`
    <div id="root">
      <article class="cat-tile" data-id="a1" draggable="true"><button class="cat-tile-open">Asset</button></article>
      <div id="target">Projects</div>
    </div>
  `);
  const { window } = dom;
  const { document } = window;
  const prevDragEvent = globalThis.DragEvent;
  const prevDataTransfer = globalThis.DataTransfer;
  const prevRAF = globalThis.requestAnimationFrame;
  const prevCAF = globalThis.cancelAnimationFrame;

  class FakeDataTransfer {
    data = new Map<string, string>();
    types: string[] = [];
    effectAllowed = 'all';
    dropEffect = 'none';
    setData(type: string, val: string) {
      this.data.set(type, val);
      if (!this.types.includes(type)) this.types.push(type);
    }
    getData(type: string) {
      return this.data.get(type) ?? '';
    }
  }
  class FakeDragEvent extends window.MouseEvent {
    dataTransfer: FakeDataTransfer | null;
    constructor(type: string, init: Record<string, unknown> = {}) {
      super(type, init as MouseEventInit);
      this.dataTransfer = (init.dataTransfer as FakeDataTransfer) ?? null;
    }
  }

  Object.assign(globalThis, {
    DragEvent: FakeDragEvent,
    DataTransfer: FakeDataTransfer,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  });
  t.after(() => {
    Object.assign(globalThis, {
      DragEvent: prevDragEvent,
      DataTransfer: prevDataTransfer,
      requestAnimationFrame: prevRAF,
      cancelAnimationFrame: prevCAF,
    });
    window.close();
  });

  const root = document.getElementById('root')!;
  const tile = document.querySelector<HTMLElement>('.cat-tile')!;
  const openBtn = document.querySelector<HTMLElement>('.cat-tile-open')!;
  const target = document.getElementById('target')!;
  document.elementFromPoint = (x: number) => (x > 200 ? target : tile);

  function touchEvent(type: string, x: number, y: number, active = true) {
    const touch = { clientX: x, clientY: y } as Touch;
    const ev = new window.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'touches', { value: active ? [touch] : [] });
    Object.defineProperty(ev, 'changedTouches', { value: [touch] });
    return ev;
  }

  return { window, document, root, tile, openBtn, target, touchEvent };
}

test('a quarter-second stationary hold lifts the card immediately and settles without dropping when released in place', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { window, root, tile, openBtn, target, touchEvent } = setupDom(t);
  const events: string[] = [];
  tile.addEventListener('dragstart', () => events.push('dragstart'));
  tile.addEventListener('dragend', () => events.push('dragend'));
  target.addEventListener('drop', () => events.push('drop'));
  let clicked = false;
  openBtn.addEventListener('click', () => { clicked = true; });

  wireBrowseTouchDrag(root, '.cat-tile[draggable="true"]');
  openBtn.dispatchEvent(touchEvent('touchstart', 40, 60));
  t.mock.timers.tick(249);
  assert.deepEqual(events, []);
  t.mock.timers.tick(1);
  assert.equal(tile.classList.contains('is-touch-held'), true);
  assert.deepEqual(events, ['dragstart']);

  openBtn.dispatchEvent(touchEvent('touchend', 40, 60, false));
  assert.deepEqual(events, ['dragstart', 'dragend']);
  assert.equal(tile.classList.contains('is-touch-held'), false);

  const trailingClick = new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  openBtn.dispatchEvent(trailingClick);
  assert.equal(trailingClick.defaultPrevented, true);
  assert.equal(clicked, false);
});

test('a flick scroll before 250ms cancels pickup without firing dragstart', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { root, tile, openBtn, touchEvent } = setupDom(t);
  let dragged = false;
  tile.addEventListener('dragstart', () => { dragged = true; });

  wireBrowseTouchDrag(root, '.cat-tile[draggable="true"]');
  openBtn.dispatchEvent(touchEvent('touchstart', 40, 120));
  t.mock.timers.tick(40);
  const move = touchEvent('touchmove', 40, 80);
  openBtn.dispatchEvent(move);
  assert.equal(move.defaultPrevented, false);
  t.mock.timers.tick(300);
  assert.equal(dragged, false);
  assert.equal(tile.classList.contains('is-touch-held'), false);
});

test('sliding after the quarter-second hold carries and drops on the target', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { root, tile, openBtn, target, touchEvent } = setupDom(t);
  let droppedId = '';
  tile.addEventListener('dragstart', event => {
    (event as DragEvent).dataTransfer?.setData('text/lolly-asset', 'a1');
  });
  target.addEventListener('dragover', event => event.preventDefault());
  target.addEventListener('drop', event => {
    event.preventDefault();
    droppedId = (event as DragEvent).dataTransfer?.getData('text/lolly-asset') ?? '';
  });

  wireBrowseTouchDrag(root, '.cat-tile[draggable="true"]');
  openBtn.dispatchEvent(touchEvent('touchstart', 40, 60));
  t.mock.timers.tick(250);
  const move = touchEvent('touchmove', 240, 60);
  openBtn.dispatchEvent(move);
  assert.equal(move.defaultPrevented, true);
  openBtn.dispatchEvent(touchEvent('touchend', 240, 60, false));
  assert.equal(droppedId, 'a1');
});
