// SPDX-License-Identifier: MPL-2.0
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { memoryDb } from '../bridge/idb-memory.test-utils.ts';
import { createStateAPI } from '../bridge/state.ts';
import { reportingDownload } from '../bridge/download.ts';
import { currentAccountScopeKey, setAccountScope } from './account-scope.ts';
import { setPreviewPrincipal } from './preview-scope.ts';
import { __resetJobsForTest, jobsSnapshot } from './jobs.ts';
import { digest } from './render-recovery.ts';
import { mountSavedRenders, renderSaved } from './session-render.ts';

// Keep the real session, tray, dialog and delivery paths. Replace only tool
// loading and the offscreen renderer so a test can pause before delivery.
registerHooks({
  load(url, context, next) {
    if (url.endsWith('/pro/render-export.ts')) return { shortCircuit: true, format: 'module', source: `
      export const getTool = async () => ({ manifest: { version: '1', inputs: [], render: {} } });
      export const chooseFormat = () => 'png';
      export const isExportable = () => true;` };
    if (url.endsWith('/pro/folder-export.ts')) return { shortCircuit: true, format: 'module', source: `
      export const renderSessionToFile = (host, slot, options) => host.render(options.deliver);` };
    return next(url, context);
  },
});

const { window } = new JSDOM('<html data-perf-ui></html>', { url: 'https://example.test/' });
Object.assign(globalThis, { window, document: window.document, Element: window.Element, location: window.location });
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new window.Event('close'));
};
let stop: (() => void) | undefined;
let uploads = 0;
let reads = 0;
globalThis.fetch = async (_, init) => {
  if (init?.method === 'POST') uploads++;
  else reads++;
  return Response.json({ instance: 'North', delegation: true, durability: 'durable', retentionDays: 1, jobs: [] });
};
afterEach(() => {
  stop?.();
  setAccountScope(null);
  setPreviewPrincipal('');
  __resetJobsForTest();
  uploads = reads = 0;
});

async function until(ready: () => boolean) {
  for (let n = 0; n < 200 && !ready(); n++) await new Promise(resolve => setTimeout(resolve, 5));
  assert.ok(ready());
}

async function setup(mode: 'rendering' | 'saving' | 'saved') {
  const db = memoryDb().db as unknown as Parameters<typeof createStateAPI>[0];
  const state = createStateAPI(db);
  await state.save('slot', { __toolId: 'card' });
  const scope = await digest(JSON.stringify([currentAccountScopeKey(), '']));
  const counts = { renders: 0, downloads: 0, writes: 0 };
  const store = state.renderRecipes!;
  const put = store.put;
  store.put = async row => { counts.writes++; await put(row); };
  let release!: () => void;
  const paused = new Promise<void>(resolve => { release = resolve; });
  const host = {
    state,
    async render(deliver: (blob: Blob, name: string) => Promise<void>) {
      counts.renders++;
      if (mode === 'rendering') await paused;
      await deliver(new Blob(['file']), 'card.png');
    },
    export: { download: reportingDownload(async () => {
      counts.downloads++;
      return mode === 'saved' ? 'saved' : 'requested';
    }) },
  } as unknown as HostV1;
  stop = mountSavedRenders(host);
  return { host, counts, release, recipes: () => createStateAPI(db).renderRecipes!.list(scope) };
}

for (const phase of ['rendering', 'saving'] as const) {
  test('switching accounts preserves the ' + phase + ' checkpoint', async () => {
    const { host, counts, release, recipes } = await setup(phase);
    const run = renderSaved(host, 'slot', 'Card');
    await until(() => phase === 'rendering' ? counts.renders === 1 : jobsSnapshot().some(job => job.status === 'done'));
    assert.equal((await recipes())[0]?.phase, phase);
    setAccountScope({ kind: 'member', instance: 'same-origin', subject: 'other' });
    release();
    await run;
    assert.equal((await recipes())[0]?.phase, phase);
    assert.equal(counts.downloads, phase === 'saving' ? 1 : 0);
  });
}

for (const action of ['cancel', 'switch']) {
  test(action + ' closes Work choice without upload or local render', async () => {
    setAccountScope({ kind: 'member', instance: 'same-origin', subject: 'maker' });
    setPreviewPrincipal('maker');
    const { host, counts } = await setup('saved');
    await until(() => reads > 0);
    const run = renderSaved(host, 'slot', 'Card');
    const dialog = () => document.querySelector('[data-dialog-tag="work-render"]');
    await until(() => !!dialog());
    if (action === 'cancel') dialog()!.querySelector<HTMLElement>('[data-act="cancel"]')!.click();
    else setAccountScope(null);
    await run;
    assert.equal(dialog(), null);
    assert.equal(uploads, 0);
    assert.deepEqual(counts, { renders: 0, downloads: 0, writes: 0 });
  });
}

test('guest renders only the current visit locally without recipe writes', async () => {
  const guest = { kind: 'guest' as const, instance: 'same-origin', guestId: 'invitation' };
  setAccountScope(guest);
  setPreviewPrincipal(crypto.randomUUID());
  const { host, counts } = await setup('saved');
  await renderSaved(host, 'slot', 'Card');
  assert.deepEqual(counts, { renders: 1, downloads: 1, writes: 0 });
  assert.equal(reads + uploads, 0);
  setAccountScope(null);
  setAccountScope(guest);
  await assert.rejects(renderSaved(host, 'slot', 'Card'), /access revoked/);
});
