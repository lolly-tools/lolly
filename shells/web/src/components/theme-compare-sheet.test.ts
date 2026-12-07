// SPDX-License-Identifier: MPL-2.0
/**
 * theme-compare-sheet - side-by-side Colourway and Mode compare sheet.
 *
 * Run with: node --import ./tests/css-stub.mjs --test shells/web/src/components/theme-compare-sheet.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><button id="trigger">Compare</button></body></html>', {
  url: 'https://lolly.tools/',
});
for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'HTMLDialogElement', 'Element', 'Node', 'Event', 'MouseEvent']) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
}
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
}

const { COLOURWAY, MODE, fakeThemeController } = await import('../views/__fixtures__/theme-groups.ts');
const { canCompareDocumentThemes, openThemeCompareSheet } = await import('./theme-compare-sheet.ts');

test('canCompareDocumentThemes requires at least one multi-option theme group', () => {
  assert.equal(canCompareDocumentThemes(undefined), false);
  assert.equal(canCompareDocumentThemes(fakeThemeController([]).controller), false);
  assert.equal(canCompareDocumentThemes(fakeThemeController([MODE, COLOURWAY]).controller), true);
});

test('openThemeCompareSheet tiles colourways and modes, applies a chosen look, and cleans up on close', async () => {
  const f = fakeThemeController([COLOURWAY, MODE]);
  const trigger = document.getElementById('trigger') as HTMLButtonElement;
  let chosenCalls = 0;

  const dialog = openThemeCompareSheet(f.controller, {
    trigger,
    doc: document,
    onChosen: () => {
      chosenCalls++;
    },
  });
  assert.ok(dialog, 'compare dialog mounts');
  const cards = [...dialog.querySelectorAll<HTMLButtonElement>('.theme-compare-card')];
  assert.equal(cards.length, COLOURWAY.options.length + MODE.options.length);

  // Pick a non-active colourway card and confirm the controller records the choice and active state updates.
  const inactive = cards.find((c) => c.getAttribute('aria-pressed') === 'false' && c.dataset.compareGroup === COLOURWAY.id)!;
  assert.ok(inactive);
  inactive.click();
  await new Promise((r) => setTimeout(r, 0));

  assert.equal(chosenCalls, 1);
  const updated = dialog.querySelector<HTMLButtonElement>(
    `.theme-compare-card[data-compare-group="${COLOURWAY.id}"][data-compare-option="${inactive.dataset.compareOption}"]`,
  );
  assert.equal(updated?.getAttribute('aria-pressed'), 'true');

  // Closing removes the dialog and unsubscribes its listener.
  const closeBtn = dialog.querySelector<HTMLButtonElement>('.theme-compare-head button')!;
  closeBtn.click();
  assert.equal(document.querySelector('dialog.theme-compare-dialog'), null);
  assert.equal(f.listeners.size, 0);
});
