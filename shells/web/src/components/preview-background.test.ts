// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html data-theme="light"><body></body></html>', { url: 'http://localhost/' });
for (const key of ['window', 'document', 'localStorage']) {
  Object.defineProperty(globalThis, key, { value: (dom.window as unknown as Record<string, unknown>)[key], configurable: true });
}
const { createPreviewBackgroundToggle } = await import('./preview-background.ts');

test('preview background cycles locally, retains artwork, and carries across inspected assets', () => {
  localStorage.clear();
  localStorage.setItem('lolly-theme', 'light');
  const preview = document.createElement('div');
  preview.innerHTML = '<img src="/original.svg" style="filter: none">';
  const original = preview.innerHTML;
  const button = createPreviewBackgroundToggle(preview);
  assert.equal(preview.dataset.previewBackground, 'checkerboard');
  assert.match(button.getAttribute('aria-label')!, /Switch to Light/);
  button.click();
  assert.equal(preview.dataset.previewBackground, 'light');
  button.click();
  assert.equal(preview.dataset.previewBackground, 'dark');
  const nextPreview = document.createElement('div');
  const nextButton = createPreviewBackgroundToggle(nextPreview);
  assert.equal(nextPreview.dataset.previewBackground, 'dark');
  nextButton.click();
  assert.equal(nextPreview.dataset.previewBackground, 'checkerboard');
  assert.equal(preview.innerHTML, original);
  assert.equal(document.documentElement.dataset.theme, 'light');
  assert.equal(localStorage.getItem('lolly-theme'), 'light');
});
