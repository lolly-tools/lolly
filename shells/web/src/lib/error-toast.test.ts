// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.test/' });
const g = globalThis as unknown as Record<string, unknown>;
g.window = dom.window;
g.document = dom.window.document;
g.Element = dom.window.Element;
g.HTMLElement = dom.window.HTMLElement;
g.Node = dom.window.Node;
g.requestAnimationFrame = (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0);

const { showErrorToast } = await import('./error-toast.ts');

test('showErrorToast announces assertively and mounts a dismissible toast', async () => {
  showErrorToast('Could not save that change.', 5000);
  await new Promise((r) => setTimeout(r, 30));

  const toast = document.querySelector<HTMLElement>('.undo-toast');
  assert.ok(toast, 'renders a visible toast');
  assert.equal(toast.querySelector('.undo-toast-msg')?.textContent, 'Could not save that change.');
  assert.equal(toast.querySelector('.undo-toast-btn')?.textContent, 'Dismiss');
  assert.equal(toast.getAttribute('role'), 'status');

  const live = document.getElementById('a11y-live-assertive') ?? document.querySelector('[aria-live="assertive"]');
  assert.ok(live?.textContent?.includes('Could not save that change.'));

  toast.querySelector<HTMLButtonElement>('.undo-toast-btn')?.click();
  assert.equal(document.querySelector('.undo-toast'), null, 'Dismiss removes the toast');
});
