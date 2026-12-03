// SPDX-License-Identifier: MPL-2.0
/**
 * The page strip (lib/page-filmstrip.ts) as a tool leaves (plan 368): the router lifts
 * the stage into the cross-view fade after the teardown has run. A held destroy stops the
 * strip at once and keeps the rail, and the room the stage gives it, until the stage has
 * left the screen, so the page does not jump left while the view fades.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/page-filmstrip.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true });
for (const k of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'KeyboardEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}
// jsdom has neither; the strip only needs them to exist.
dom.window.HTMLElement.prototype.scrollIntoView = function scrollIntoView() {};
(globalThis as Record<string, unknown>).IntersectionObserver = class {
  observe(): void {}
  disconnect(): void {}
};

const { mountFilmstrip } = await import('./page-filmstrip.ts');
const { heldTeardownCount, holdUntilGone, releaseLeavingMarkup } = await import('./markup-leave.ts');
const frame = (): Promise<void> => new Promise((resolve) => dom.window.requestAnimationFrame(() => resolve()));
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

async function mount() {
  const stage = document.createElement('div');
  stage.className = 'tool-stage';
  const outer = document.createElement('div');
  const canvas = document.createElement('div');
  canvas.innerHTML = '<section data-pdf-page>One</section><section data-pdf-page>Two</section>';
  outer.append(canvas);
  stage.append(outer);
  document.body.append(stage);
  const strip = mountFilmstrip(outer, canvas, null);
  await frame();
  const rail = stage.querySelector<HTMLElement>('nav.pagestrip')!;
  return { stage, rail, strip };
}

test('a held destroy keeps the rail and its room until the stage has left the screen', async () => {
  const { stage, rail, strip } = await mount();
  assert.equal(stage.classList.contains('has-pagestrip'), true);
  assert.equal(rail.querySelectorAll('.pagestrip-thumb').length, 2);

  strip.destroy(holdUntilGone(stage));
  assert.equal(stage.classList.contains('has-pagestrip'), true, 'the stage keeps the room, so the page stays put');
  assert.equal(rail.isConnected, true);
  assert.equal(rail.querySelectorAll('.pagestrip-thumb').length, 2, 'the thumbnails stay drawn');

  stage.remove();
  await tick();
  assert.equal(stage.classList.contains('has-pagestrip'), false);
  assert.equal(stage.contains(rail), false, 'the rail went with the stage');
  assert.equal(heldTeardownCount(), 0);
});

test('the next tool releases a held strip before its own layout', async () => {
  const { stage, rail, strip } = await mount();
  try {
    strip.destroy(holdUntilGone(stage));
    releaseLeavingMarkup();
    assert.equal(stage.classList.contains('has-pagestrip'), false);
    assert.equal(rail.isConnected, false);
  } finally { stage.remove(); }
});

test('without a hold the strip goes at once, as before', async () => {
  const { stage, rail, strip } = await mount();
  try {
    strip.destroy();
    assert.equal(stage.classList.contains('has-pagestrip'), false);
    assert.equal(rail.isConnected, false);
  } finally { stage.remove(); }
});
