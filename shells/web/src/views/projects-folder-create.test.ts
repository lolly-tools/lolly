// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { wireGroupDrop } from './projects-folder-create.ts';

test('a group drag keeps one preview until the pointer leaves or the drag ends', () => {
  const dom = new JSDOM('<main></main>');
  const w = dom.window;
  Object.assign(globalThis, { window: w, document: w.document, Node: w.Node });
  const root = w.document.querySelector('main')!;
  for (const ref of ['a', 'b', 'c']) {
    const tile = w.document.createElement('div');
    tile.className = 'folder-tile';
    tile.dataset.kind = 'session';
    tile.dataset.ref = ref;
    tile.innerHTML = '<span class="tile-figure"><span class="tile-cover tile-cover--empty"></span></span>';
    root.append(tile);
  }
  const source = root.children[0]!, first = root.children[1]!, second = root.children[2]!;
  source.classList.add('is-dragging');
  wireGroupDrop(root, { groupOnItem: async () => assert.fail('hover cannot write') }, new Map(), async () => {});
  const drag = (at: Element, type: string, relatedTarget?: Element, types = ['text/lolly-session']) => {
    const event = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientY: 250, relatedTarget });
    Object.defineProperty(event, 'dataTransfer', { value: { types } });
    at.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(drag(source, 'dragover'), false);
  assert.equal(drag(first, 'dragover', undefined, ['Files']), false);
  assert.equal(drag(first, 'dragover'), true);
  const preview = first.querySelector('.group-drop-cover');
  assert.ok(preview);
  drag(first, 'dragleave', first.firstElementChild!);
  drag(first.firstElementChild!, 'dragover');
  assert.equal(first.querySelector('.group-drop-cover'), preview);
  drag(second, 'dragover');
  assert.equal(first.classList.contains('is-drop'), false);
  assert.equal(root.querySelectorAll('.group-drop-cover').length, 1);
  drag(source, 'dragend');
  assert.equal(root.querySelector('.group-drop-cover, .is-group-drop, .is-drop'), null);
  dom.window.close();
});
