// SPDX-License-Identifier: MPL-2.0
/**
 * Targeted client recovery when a server restore or repair serves a validly signed
 * catalog whose sequence sits below this browser's stored watermark.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { resetCatalogTrustKeys } from './trust-store.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.sandlea.nohost.me/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
Object.defineProperty(globalThis, 'location', { value: dom.window.location, configurable: true });
const dlgProto = dom.window.HTMLDialogElement.prototype as unknown as {
  showModal(): void;
  close(): void;
};
dlgProto.showModal = function showModal(this: HTMLDialogElement) { this.open = true; };
dlgProto.close = function close(this: HTMLDialogElement) { this.open = false; };

const {
  isCatalogRollbackFailure, noteCatalogIntegrityFailure, setCatalogTrustRecovery,
} = await import('./integrity.ts');

test('only signature-verified rollback refusals qualify for watermark recovery', () => {
  assert.equal(isCatalogRollbackFailure(new Error('Catalog refused: the catalog offered is older than one already trusted')), true);
  assert.equal(isCatalogRollbackFailure(new Error('Catalog refused: signature does not verify against the pinned key')), false);
  assert.equal(isCatalogRollbackFailure(new Error('Catalog refused: the trusted catalog has expired')), false);
  assert.equal(isCatalogRollbackFailure(new Error('catalog integrity: tool index rejected - hash mismatch')), false);
});

test('resetCatalogTrustKeys removes only this origin sequence watermarks and preserves user data and other origins', async () => {
  const entries = new Map<string, unknown>([
    ['user-profile', { theme: 'dark', name: 'Alice' }],
    ['catalog-instance-key-v1:https://lolly.sandlea.nohost.me', { v: 1, keyId: 'keep' }],
    ['catalog-trust-v1:https://lolly.sandlea.nohost.me:scope-a', { watermark: { seq: 2 } }],
    ['catalog-trust-v1:https://lolly.sandlea.nohost.me:scope-b', { watermark: { seq: 4 } }],
    ['catalog-trust-latest-v1:https://lolly.sandlea.nohost.me', 'scope-b'],
    ['catalog-trust-v1:https://other.example.org:scope-a', { watermark: { seq: 9 } }],
    ['catalog-trust-latest-v1:https://other.example.org', 'scope-a'],
  ]);
  const removed = await resetCatalogTrustKeys({
    getAllKeys: async () => [...entries.keys()],
    delete: async (k: string) => { entries.delete(k); },
  }, 'https://lolly.sandlea.nohost.me');
  assert.equal(removed, 3);
  assert.deepEqual([...entries.keys()], [
    'user-profile',
    'catalog-instance-key-v1:https://lolly.sandlea.nohost.me',
    'catalog-trust-v1:https://other.example.org:scope-a',
    'catalog-trust-latest-v1:https://other.example.org',
  ]);
});

test('signature failures never offer a trust reset button; rollback refusals confirm, reset the origin watermark and retry sync', async () => {
  document.body.innerHTML = '';
  noteCatalogIntegrityFailure(new Error('Catalog refused: signature does not verify against the pinned key'));
  const badSigBadge = document.getElementById('lolly-catalog-refused');
  assert.ok(badSigBadge);
  assert.equal(badSigBadge.querySelector('[data-catalog-trust-reset]'), null);
  assert.equal(badSigBadge.style.pointerEvents, 'none');

  const clearedOrigins: string[] = [];
  let retried = 0;
  setCatalogTrustRecovery(
    () => { retried++; },
    async (origin) => { clearedOrigins.push(origin); },
  );

  noteCatalogIntegrityFailure(new Error('Catalog refused: the catalog offered is older than one already trusted'));
  const badge = document.getElementById('lolly-catalog-refused')!;
  const btn = badge.querySelector<HTMLButtonElement>('[data-catalog-trust-reset]');
  assert.equal(badge.querySelector('span')?.textContent, 'Older catalog blocked');
  assert.ok(btn);
  assert.equal(btn.textContent, 'Review');
  assert.equal(badge.style.pointerEvents, 'auto');

  const waitForDialog = async (): Promise<HTMLDialogElement> => {
    for (let i = 0; i < 40; i++) {
      const dlg = document.querySelector<HTMLDialogElement>('dialog.modal');
      if (dlg) return dlg;
      await new Promise(r => setTimeout(r, 10));
    }
    throw new Error('confirm dialog did not open');
  };

  // Cancelling the confirmation leaves the watermark untouched.
  btn.click();
  const cancelDlg = await waitForDialog();
  assert.equal(badge.hidden, true);
  assert.match(cancelDlg.textContent!, /Trust the older catalog/);
  cancelDlg.querySelector<HTMLButtonElement>('[data-act="cancel"]')!.click();
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(clearedOrigins, []);
  assert.equal(retried, 0);
  assert.equal(badge.hidden, false);
  assert.ok(document.getElementById('lolly-catalog-refused'));

  // Confirming clears only this origin's watermark, removes the refusal badge and triggers sync.
  btn.click();
  const okDlg = await waitForDialog();
  okDlg.querySelector<HTMLButtonElement>('[data-act="ok"]')!.click();
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(clearedOrigins, ['https://lolly.sandlea.nohost.me']);
  assert.equal(retried, 1);
  assert.equal(document.getElementById('lolly-catalog-refused'), null);
});
