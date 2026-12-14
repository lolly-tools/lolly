// SPDX-License-Identifier: MPL-2.0
/**
 * The head every room of the design system editor opens with.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test "shells/web/src/lib/design-system/room-head.test.ts"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { roomHead } from './room-head.ts';

const parse = (html: string): Element => new JSDOM(`<!doctype html><body>${html}</body>`).window.document.body.firstElementChild!;

test('a bare head is a header holding one h2', () => {
  const head = parse(roomHead({ title: 'Logos' }));
  assert.equal(head.tagName, 'HEADER');
  assert.equal(head.className, 'room-head');
  assert.equal(head.children.length, 1);
  assert.equal(head.querySelector('h2.room-title')?.textContent, 'Logos');
});

test('the order is title, tip button, count, actions, then the tip popover', () => {
  const head = parse(roomHead({
    title: 'Colours', count: '41 colours', countClass: 'be-pal-count', className: 'be-pal-top', titleClass: 'x-title', titleAttrs: 'id="colours-title"',
    tip: { button: '<button class="help-tip-btn"></button>', pop: '<span class="help-tip-pop" hidden></span>' },
    actions: '<button class="be-btn">Add swatch</button>',
  }));
  assert.equal(head.className, 'room-head help-tip-host be-pal-top');
  assert.deepEqual([...head.children].map(el => el.className), ['room-title x-title', 'help-tip-btn', 'room-count be-pal-count', 'room-actions', 'help-tip-pop']);
  assert.equal(head.querySelector('h2')?.id, 'colours-title');
});
