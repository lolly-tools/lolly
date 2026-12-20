// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { __resetJobsForTest, jobsSnapshot, subscribe, jobPhase, startJob, trackDelivery, type JobHandle } from '../lib/jobs.ts';
import { attachRenderBatch, selectRenderTray, type RenderRow } from '../lib/render-tray-model.ts';
import { DeliveryResult } from '../lib/delivery-result.ts';

const dom = new JSDOM('<main></main>', { url: 'https://lolly.tools/' });
const globals: Record<string, unknown> = globalThis;
Object.assign(globals, { window: dom.window, document: dom.window.document, Element: dom.window.Element, HTMLElement: dom.window.HTMLElement,
  requestAnimationFrame: (fn: FrameRequestCallback) => { fn(0); return 1; },
  Event: dom.window.Event, CustomEvent: dom.window.CustomEvent });
const { mountRenderTray } = await import('./render-tray.ts');
const { mountJobToast } = await import('../lib/job-toast.ts');
const { mountDownloadRecovery } = await import('../lib/download-recovery.ts');
const { directRender } = await import('../lib/direct-render.ts');
const capture = { revision: 'summit-7', settings: { format: 'png' }, destination: 'Summit.zip' };
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const press = (name: string, root: ParentNode = document) => {
  const control = Array.from(root.querySelectorAll('button')).find(b => b.textContent === name);
  assert.ok(control, name);
  control.click();
};
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
let stop: () => void;
let allow = false;
let asked = 0;
beforeEach(() => {
  __resetJobsForTest();
  allow = false;
  asked = 0;
  stop = mountRenderTray(async () => { asked++; return allow; });
});
afterEach(() => { stop(); __resetJobsForTest(); });

test('fast still downloads once and offers Open inline without a queue or a second announcement', async () => {
  let downloads = 0;
  const file = { filename: 'poster.png', label: 'Poster', blob: new Blob(['image'], { type: 'image/png' }) };
  const result = new DeliveryResult(file, async () => { downloads++; return 'requested'; });
  const direct = directRender('Poster', 'png');
  const line = document.createElement('p');
  const release = mountDownloadRecovery(line, result, { ready: 'Ready', saved: 'Saved' });
  assert.equal(direct.delivery(false), undefined);
  await result.retry();
  direct.close();
  assert.equal(downloads, 1);
  assert.match(line.textContent, /Open/);
  assert.equal(find('.render-tray').hidden, true);
  assert.equal(find('.render-tray [aria-live]').textContent, '');
  release();
});

test('one live change per milestone, quiet work stays inline and the toast excludes renders', async () => {
  mountJobToast();
  const live = find('.render-tray [aria-live]');
  const changes: string[] = [];
  const observer = new dom.window.MutationObserver(() => changes.push(live.textContent));
  observer.observe(live, { childList: true, subtree: true });
  startJob({ title: 'Inline only', capture, quiet: true, heavy: false });
  assert.equal(find('.render-tray').hidden, true);
  const video = startJob({ title: 'Video', capture });
  await tick();
  assert.equal(find('.job-toast').hidden, true);
  jobPhase(video, 'rendering');
  for (let i = 1; i <= 20; i++) video.progress(i, 0);
  find('.render-toggle').click();
  assert.equal(find('.render-sheet').hidden, false);
  assert.equal(find('.render-sheet progress').hasAttribute('value'), false);
  assert.match(find('.render-sheet').textContent, /Keep this tab open/);
  press('Close');
  assert.equal(jobsSnapshot().at(-1)?.status, 'running');
  await tick();
  assert.equal(changes.length, 1);
  video.finish();
  await tick();
  video.finish();
  find('.render-toggle').click();
  await tick();
  observer.disconnect();
  assert.equal(changes.length, 2);
  assert.match(changes[1]!, /Ready/);
  assert.doesNotMatch(live.textContent, /Inline/);
  assert.equal(find('.job-toast').hidden, true);
});

test('busy video, still and two queued renders support keyboard order and dismissal', () => {
  const video = startJob({ title: 'Rendering poster', capture });
  const first = startJob({ title: 'First', capture });
  const second = startJob({ title: 'Second', capture });
  const still = startJob({ title: 'Still', capture, heavy: false });
  still.finish();
  assert.equal(find('.render-toggle').textContent, 'Rendering poster · 2 waiting');
  find('.render-toggle').click();
  const up = Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Up')!;
  up.focus();
  up.click();
  const queue = () => selectRenderTray(jobsSnapshot()).queue;
  assert.deepEqual(queue(), [second.id, first.id]);
  assert.equal(document.activeElement?.closest('section')?.querySelector('h3')?.textContent, 'Second');
  press('Down');
  assert.deepEqual(queue(), [first.id, second.id]);
  assert.equal(document.querySelectorAll('.render-group[draggable="true"]').length, 2);
  find('.render-sheet').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(document.activeElement, find('.render-toggle'));
  video.finish();
  assert.equal(jobsSnapshot().find(j => j.id === first.id)?.status, 'running');
});

test('500 rows mount a small window, preserve scroll, focused control and the frozen revision', () => {
  const job = startJob({ title: 'Rendering Summit', capture, heavy: false });
  const rows: RenderRow[] = Array.from({ length: 500 }, (_, i) => ({
    id: String(i), title: 'Poster ' + i, phase: 'done', revisionPath: '/t/poster?z=original-' + i,
  }));
  rows[499]!.phase = 'rendering';
  attachRenderBatch(jobsSnapshot()[0]!.capture!, { rows });
  job.progress(499, 500);
  find('.render-toggle').click();
  const list = find('.render-list');
  list.scrollTop = 28000;
  list.dispatchEvent(new dom.window.Event('scroll'));
  const control = find('[data-index="250"] button');
  control.focus();
  rows[499]!.phase = 'done';
  job.finish();
  assert.equal(document.activeElement, control);
  assert.equal(list.scrollTop, 28000);
  assert.ok(list.children.length < 20);
  assert.match(find('.render-count').textContent, /500 of 500 ready/);
  assert.equal(find('[data-index="250"]').getAttribute('aria-posinset'), '251');
  list.scrollTop = 0;
  list.dispatchEvent(new dom.window.Event('scroll'));
  assert.equal(document.activeElement, control);
  assert.equal(control.textContent, 'Open revision');
});

test('mixed success keeps errors and a single retry after navigation without re-delivering successes', async () => {
  const job = startJob({ title: 'Rendering Summit', capture, heavy: false });
  const attempts: string[] = [];
  const rows: RenderRow[] = [
    { id: 'a', title: 'Poster', phase: 'done' },
    { id: 'b', title: 'Badge', phase: 'failed', error: 'Font missing', retry: () => attempts.push('b') },
  ];
  attachRenderBatch(jobsSnapshot()[0]!.capture!, { rows, retryFailed: () => attempts.push('all') });
  let downloads = 0;
  const result = new DeliveryResult({ label: 'Summit', filename: 'Summit.zip', blob: new Blob() },
    async () => { downloads++; return 'requested'; });
  await result.retry();
  trackDelivery(job, result);
  job.finish();
  find('main').replaceChildren();
  find('.render-toggle').click();
  assert.equal(find('.render-count').textContent, '1 of 2 ready · 1 needs attention');
  assert.match(find('.render-sheet').textContent, /Font missing/);
  assert.match(find('.render-sheet').textContent, /Retry failed/);
  press('Retry');
  assert.deepEqual(attempts, ['b']);
  assert.equal(downloads, 1);
  press('Save ready');
  await tick();
  assert.equal(downloads, 2);
  assert.match(find('.render-sheet').textContent, /Download requested/);
});

test('discard protects unsaved bytes and expiry removes save and open actions', async () => {
  const make = (job: JobHandle) => {
    const d = new DeliveryResult({ label: 'Poster', filename: 'poster.png', blob: new Blob(['png'], { type: 'image/png' }) }, async () => 'saved');
    trackDelivery(job, d);
    job.finish();
    return d;
  };
  const result = make(startJob({ title: 'Poster', capture }));
  find('.render-toggle').click();
  press('Remove');
  await tick();
  assert.equal(asked, 1);
  assert.equal(result.disposed, false);
  allow = true;
  press('Remove');
  await tick();
  assert.equal(result.disposed, true);
  assert.equal(jobsSnapshot().length, 0);
  const expired = make(startJob({ title: 'Next', capture }));
  find('.render-toggle').click();
  expired.dispose();
  assert.match(find('.render-sheet').textContent, /Output expired/);
  assert.doesNotMatch(find('.render-sheet').textContent, /Save ready|Open/);
});

test('the actual batch runner keeps errors, separates retry attempts and silences inline announcements', async () => {
  const { runBatchWithProgress } = await import('../pro/run-overlay.ts');
  const mount = find('main');
  const announcements: string[] = [];
  const host = { log: () => {}, export: { download: () => assert.fail() } } as never;
  const rows = ['one', 'two'].map(uid => ({ toolId: 'missing', uid, values: { text: 'Original' } }));
  const corrected: string[] = [];
  await runBatchWithProgress(host, rows, { mount, zipBaseName: 'Event', announce: s => announcements.push(s),
    corrected: async uid => { corrected.push(uid); },
  });
  rows[1]!.uid = 'edited';
  assert.equal(mount.hidden, true);
  assert.deepEqual(announcements, []);
  find('.render-toggle').click();
  assert.match(find('.render-count').textContent, /2 needs attention/);
  press('Review corrected row', find('[data-index="1"]'));
  await tick();
  assert.deepEqual(corrected, ['two']);
  assert.equal(jobsSnapshot().filter(j => j.parentId).length, 2);
  press('Retry', find('[data-index="1"]'));
  await tick();
  const attempts = jobsSnapshot().filter(j => j.parentId && j.attempt === 2);
  assert.deepEqual(attempts.map(j => j.capture?.childId), ['two']);
  assert.equal(attempts[0]?.capture?.revision, jobsSnapshot()[0]?.capture?.revision);
});

test('a transfer from the inline bar stays silent and opens the captured revision after edits', () => {
  const result = new DeliveryResult({
    label: 'Poster', filename: 'poster.png', blob: new Blob(),
    revisionPath: '/t/poster?title=Original&format=png',
  }, async () => 'requested');
  result.recordOutcome('requested');
  const job = startJob({ title: 'Poster', capture, recovered: true, heavy: false });
  trackDelivery(job, result);
  job.finish();
  assert.equal(find('.render-tray [aria-live]').textContent, '');
  dom.window.history.replaceState(null, '', '/t/poster?title=Edited');
  globals.history = dom.window.history;
  try {
    find('.render-toggle').click();
    const target = find('main');
    target.hidden = false;
    target.tabIndex = -1;
    target.focus();
    press('Open revision');
    assert.equal(document.activeElement, target);
    assert.equal(dom.window.location.search, '?title=Original&format=png');
  } finally { delete globals.history; }
});

test('revoking access removes thumbnails and controls, even while the panel is open', () => {
  let permitted = true;
  const result = new DeliveryResult({
    label: 'Poster', filename: 'poster.png', blob: new Blob(['png'], { type: 'image/png' }),
    permitted: () => permitted, revisionPath: '/t/poster?z=original',
  }, async () => 'requested');
  const job = startJob({ title: 'Poster', capture });
  trackDelivery(job, result);
  job.finish();
  find('.render-toggle').click();
  assert.ok(find('.render-row img[src]'));
  assert.match(find('.render-sheet').textContent, /Open revision/);
  permitted = false;
  window.dispatchEvent(new dom.window.Event('focus'));
  assert.equal(document.querySelector('.render-row img[src]'), null);
  assert.doesNotMatch(find('.render-sheet').textContent, /Save ready|Open/);
  assert.match(find('.render-sheet').textContent, /Output expired/);
});

test('individual saves remain explicit if packaging failed, a confirmed write clears only that file', async () => {
  const job = startJob({ title: 'Summit', capture, heavy: false });
  const writes: string[] = [];
  const rows: RenderRow[] = ['Poster', 'Badge'].map(title => {
    const delivery = new DeliveryResult({ label: title, filename: title, blob: new Blob() },
      async () => 'requested', async (_, filename) => { writes.push(filename); return 'saved'; });
    return { id: title, title, phase: 'ready_to_save', delivery };
  });
  attachRenderBatch(jobsSnapshot()[0]!.capture!, { rows });
  job.finish();
  find('.render-toggle').click();
  assert.match(find('.render-sheet').textContent, /Save each file separately/);
  assert.deepEqual(writes, []);
  press('Save', find('[data-index="1"]'));
  await tick();
  window.dispatchEvent(new dom.window.Event('focus'));
  assert.deepEqual(writes, ['Badge']);
  assert.equal(document.querySelectorAll('.render-row button').length, 1);
  press('Remove');
  await tick();
  assert.equal(asked, 1);
});

test('repeat is offered only on a finished supported job and does not repeat a save', () => {
  const job = startJob({ title: 'Video', capture, repeat: () => startJob({ title: 'Repeated', capture }) });
  find('.render-toggle').click();
  assert.doesNotMatch(find('.render-sheet').textContent, /Repeat last settings/);
  job.finish();
  press('Repeat last settings');
  assert.equal(jobsSnapshot().at(-1)?.title, 'Repeated');
  assert.doesNotMatch(find('.render-sheet').textContent, /Save ready/);
});

test('drag changes the same pending order as buttons, and cancelling a group leaves other jobs alone', () => {
  const active = startJob({ title: 'Video', capture });
  const earlier = startJob({ title: 'Earlier', capture });
  let cancelled = 0;
  const later = startJob({ title: 'Later', capture, cancel: () => { cancelled++; } });
  find('.render-toggle').click();
  const [a, b] = document.querySelectorAll<HTMLElement>('.render-group[draggable="true"]');
  const data = new Map<string, string>();
  const dataTransfer = { setData: (key: string, value: string) => data.set(key, value), getData: (key: string) => data.get(key) };
  b!.dispatchEvent(Object.assign(new dom.window.Event('dragstart'), { dataTransfer }));
  a!.dispatchEvent(Object.assign(new dom.window.Event('drop'), { dataTransfer }));
  assert.deepEqual(selectRenderTray(jobsSnapshot()).queue, [later.id, earlier.id]);
  press('Cancel remaining', b);
  assert.equal(cancelled, 1);
  assert.match(b!.textContent, /Cancelled/);
  active.finish();
  assert.equal(jobsSnapshot().find(j => j.id === earlier.id)?.status, 'running');
});

test('replacement disposes inline files, a slow export clears the bar and navigation retains only the last file', async () => {
  dom.window.HTMLCanvasElement.prototype.getContext = () => null;
  const { deliverToBar, releaseDelivery, saveExportToAssets } = await import('./tool-actions/saving.ts');
  const el = document.createElement('div');
  el.innerHTML = '<div data-export-delivery></div>';
  const surface = el.firstElementChild as HTMLElement;
  const ta = { el, host: { assets: { add: async () => ({ id: 'asset', type: 'image' }) }, export: { download: async () => {} } }, experience: {} } as unknown as Parameters<typeof deliverToBar>[0];
  const send = async (name: string, job?: JobHandle) => {
    await deliverToBar(ta, new Blob([name], { type: 'image/png' }), name, name, job);
    return ta.deliveryResult;
  };
  const first = await send('first.png');
  const second = await send('second.png');
  assert.ok(first?.disposed);
  assert.equal(jobsSnapshot().length, 0);
  assert.match(surface.textContent, /second.png ready/);
  assert.equal(await send('slow.png', startJob({ title: 'Slow', capture })), null);
  assert.ok(second?.disposed);
  assert.ok(surface.hidden);
  assert.equal(surface.textContent, '');
  const inline = await send('inline.png');
  await saveExportToAssets(ta, new Blob(['asset']), 'asset.png');
  assert.ok(inline?.disposed);
  assert.match(surface.textContent, /Saved asset.png to Assets/);
  await send('last.png');
  releaseDelivery(ta);
  assert.deepEqual(jobsSnapshot().map(j => j.title), ['Slow', 'last.png']);
});

test('inherited batch without child captures publishes each rendering row', async () => {
  const { runBatchWithProgress } = await import('../pro/run-overlay.ts');
  const job = startJob({ title: 'Folder' });
  const active = new Set<string>();
  const off = subscribe(jobs => {
    for (const row of selectRenderTray(jobs).groups[0]?.rows ?? []) {
      if (row.phase === 'rendering') active.add(row.id);
    }
  });
  try {
    const rows = ['a', 'b'].map(uid => ({ uid, toolId: 'missing', values: {} }));
    await runBatchWithProgress({ log: () => {} } as never, rows, { job, zipBaseName: 'Folder' });
    assert.deepEqual([...active], ['a', 'b']);
  } finally { off(); job.finish(); }
});

test('group actions keep their declared order and focused button after completion', () => {
  const job = startJob({ title: 'Batch', capture, cancel: () => {} });
  attachRenderBatch(jobsSnapshot()[0]!.capture!, {
    rows: [{ id: 'a', title: 'A', phase: 'failed' }], retryFailed: () => {},
  });
  find('.render-toggle').click();
  const controls = find('.render-group > .render-controls');
  const rename = controls.lastElementChild as HTMLElement;
  rename.focus();
  job.finish();
  assert.deepEqual(Array.from(controls.children, b => b.textContent), ['Retry failed', 'Rename group', 'Remove']);
  assert.equal(document.activeElement, rename);
});

test('removing the last group moves focus to main', () => {
  find('main').hidden = false;
  startJob({ title: 'Last', capture }).finish();
  find('.render-toggle').click();
  find('.render-group > .render-controls button').focus();
  press('Remove');
  assert.equal(document.activeElement, find('main'));
});

test('scrolled rows follow measured height and lose virtual gaps when the list shrinks', () => {
  const job = startJob({ title: 'Large', capture });
  const rows: RenderRow[] = Array.from({ length: 500 }, (_, i) => ({ id: String(i), title: String(i), phase: 'done' }));
  attachRenderBatch(jobsSnapshot()[0]!.capture!, { rows });
  find('.render-toggle').click();
  const list = find('.render-list');
  list.scrollTop = 28000;
  list.dispatchEvent(new Event('scroll'));
  Object.defineProperty(list.firstElementChild!, 'offsetHeight', { value: 224 });
  window.dispatchEvent(new Event('resize'));
  assert.ok(list.querySelector('[data-index="125"]'));
  assert.ok(list.children.length < 20);
  list.scrollTop = 1120;
  list.dispatchEvent(new Event('scroll'));
  rows.length = 20;
  job.finish();
  assert.equal(list.style.getPropertyValue('--render-tail'), '');
  assert.ok(Array.from(list.children).every(row => !(row as HTMLElement).style.marginBlockStart));
});

test('a queued head counts only the other waiting jobs', () => {
  startJob({ title: 'Hidden', quiet: true });
  startJob({ title: 'First', capture });
  assert.equal(find('.render-toggle').textContent, 'First · Waiting');
  startJob({ title: 'Next', capture });
  assert.equal(find('.render-toggle').textContent, 'First · 1 waiting');
});

test('duplicate Remove prompts are suppressed and a pending confirmation cannot discard a saving file', async () => {
  const job = startJob({ title: 'File', capture });
  let finish!: () => void;
  const write = new Promise<'saved'>(resolve => { finish = () => resolve('saved'); });
  const output = new DeliveryResult({ filename: 'a', label: 'A', blob: new Blob() }, () => write);
  trackDelivery(job, output);
  job.finish();
  find('.render-toggle').click();
  allow = true;
  press('Remove');
  press('Remove');
  press('Save ready');
  await tick();
  assert.equal(asked, 1);
  assert.equal(output.disposed, false);
  assert.equal(jobsSnapshot().length, 1);
  finish();
  await tick();
});

test('completion announces the edited group name', async () => {
  const job = startJob({ title: 'Batch', capture });
  attachRenderBatch(jobsSnapshot()[0]!.capture!, { rows: [{ id: 'a', title: 'A', phase: 'done' }] });
  find('.render-toggle').click();
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  await import('../components/confirm-dialog.ts');
  press('Rename group');
  await tick();
  assert.equal(find('.render-sheet > .render-note').textContent, '');
  (find('.modal-input') as HTMLInputElement).value = 'Holiday';
  find('[data-act="ok"]').click();
  await tick();
  job.finish();
  assert.match(find('.render-tray [aria-live]').textContent, /^Holiday · /);
});

test('rejected retry admission restores both retry callbacks', async () => {
  const { runBatchWithProgress } = await import('../pro/run-overlay.ts');
  const settings: Record<string, unknown> = {};
  const rows = [{ toolId: 'missing', uid: 'original', values: {} }];
  await runBatchWithProgress({ log: () => {} } as never, rows, { zipBaseName: 'Event', capture: { ...capture, settings } });
  const group = () => selectRenderTray(jobsSnapshot()).groups[0]!;
  const before = group();
  settings.invalid = new Map();
  await assert.rejects(async () => before.retryFailed!(), /plain data/);
  assert.equal(group().retryFailed, before.retryFailed);
  assert.equal(group().rows[0]!.retry, before.rows[0]!.retry);
  delete settings.invalid;
  await group().rows[0]!.retry!();
  assert.ok(jobsSnapshot().some(j => j.attempt === 2));
});

test('batch History exposes completed edits only while the capture is permitted', async () => {
  const { automationEdge } = await import('../lib/creative-history-feeds.ts');
  async function toggleHistory() {
    const toggled = new Promise(resolve => find('.creative-history details').addEventListener('toggle', resolve, { once: true }));
    find('.creative-history summary').click();
    await toggled;
  }
  const job = startJob({ title: 'Posters', capture });
  let allowed = true;
  const history = automationEdge({ project: 'batch', revision: 'poster' }, { project: 'batch', revision: 'input' },
    { kept: ['Logo'], changed: ['Size'], evidence: 'row' });
  attachRenderBatch(jobsSnapshot()[0]!.capture!, {
    rows: [{ id: 'row', title: 'Poster', phase: 'done', history }], permitted: () => allowed,
  });
  job.finish();
  find('.render-toggle').click();
  await toggleHistory();
  assert.match(find('.creative-history').textContent, /Kept Logo.*Changed Size/);
  allowed = false;
  await toggleHistory();
  await toggleHistory();
  assert.doesNotMatch(find('.creative-history').textContent, /Logo|Size/);
});

test('Work shows actual durability, queue and provider state with server controls only', async () => {
  const { workAdapter } = await import('../org/work-render-adapter.ts');
  const client = workAdapter(async () => Response.json({ instance: 'Studio', durability: 'ephemeral', delegation: false,
    jobs: [{ id: 'remote', toolId: 'poster', format: 'png', sequence: 6, rendering: 'queued', distribution: 'unresolved',
      queuePosition: 3, scheduled: '2026-12-23', capabilities: { cancel: true, retry: false, deliver: true } }] }), () => assert.fail());
  await client.refresh();
  find('.render-toggle').click();
  const card = find('.render-group');
  for (const word of ['Lolly Work','ephemeral','unresolved','Scheduled','queue position 3']) assert.ok(card.textContent.includes(word));
  assert.deepEqual(Array.from(card.querySelectorAll('button'), b => b.textContent), ['Cancel']);
  client.stop();
  assert.equal(find('.render-tray').hidden, true);
});

test('a reopened bridge shows Resume, checks the missing source only on click and hides on account change', async () => {
  const { mountSavedRenders } = await import('../lib/session-render.ts');
  const { setAccountScope } = await import('../lib/account-scope.ts');
  let reads = 0;
  const state = {
    renderRecipes: {
      async list(scope: string) {
        return [{ scope, id: 'interrupted', slot: 'gone', toolId: 'poster', revision: 'v2', settings: { format: 'pdf' },
          groupId: 'one', phase: 'queued', timestamp: 123, destination: 'download' }];
      },
      async put() {},
    },
    async load() { reads++; return null; },
    async list() { return []; },
  };
  const until = async (ready: () => boolean) => {
    for (let i = 0; i < 100 && !ready(); i++) await new Promise(resolve => setTimeout(resolve, 5));
    assert.ok(ready());
  };
  const unmount = mountSavedRenders({ state } as unknown as Parameters<typeof mountSavedRenders>[0]);
  try {
    await until(() => !find('.render-tray').hidden);
    find('.render-toggle').click();
    assert.equal(reads, 0);
    press('Resume');
    await until(() => find('.render-sheet').textContent.includes('missing or access revoked'));
    assert.equal(reads, 1);
    if (find('.render-sheet').hidden) find('.render-toggle').click();
    assert.ok(find('.render-sheet').textContent.includes('Remove'));
    setAccountScope({ kind: 'guest', instance: 'other', guestId: 'visitor' });
    assert.equal(find('.render-tray').hidden, true);
  } finally { unmount(); setAccountScope(null); }
});

test('Remove dismisses a rejected Work upload and refresh leaves it dismissed', async () => {
  const { workAdapter } = await import('../org/work-render-adapter.ts');
  const info = { instance: 'Studio', durability: 'ephemeral' as const, delegation: true, retentionDays: 7 };
  const client = workAdapter(async (_, init) => init.method ? new Response(null, { status: 422 })
    : Response.json({ ...info, jobs: [] }), () => assert.fail());
  await client.refresh();
  await client.send({ toolId: 'card', format: 'png', inputs: {} }, info);
  assert.equal(jobsSnapshot()[0]!.status, 'failed');
  find('.render-toggle').click();
  press('Remove', find('.render-sheet'));
  await client.refresh();
  assert.deepEqual(jobsSnapshot(), []);
  assert.equal(find('.render-tray').hidden, true);
});
