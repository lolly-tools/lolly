// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import {
  __resetJobsForTest, MAX_QUEUED_HEAVY_JOBS, RETENTION, cancelJob, captureData, jobsSnapshot, promoteJob, recordInterruption,
  resourceJobs, runJob, saveJob, schedulingActions, startJob, trackDelivery,
} from './jobs.ts';
import { guardRenderTab } from './render-tab.ts';
import { createPreviewQueue } from './preview-queue.ts';
import { DeliveryResult } from './delivery-result.ts';

const dom = new JSDOM('<main></main>', { url: 'https://example.test/' });
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.document = dom.window.document;
const { startBatchExport, runBatchChild } = await import('./batch-job.ts');
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
const capture = { revision: 'v1', settings: { size: 10 }, destination: 'archive.zip' };
const read = (id: string) => jobsSnapshot().find(job => job.id === id)!;
beforeEach(() => __resetJobsForTest());

test('fake clock: long video, immediate still, promotion and twenty serial rows with one failed retry', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  let active = 0;
  let peak = 0;
  const order: string[] = [];
  const work = async (name: string, ms: number) => {
    peak = Math.max(peak, ++active);
    order.push(name);
    await new Promise(resolve => setTimeout(resolve, ms));
    active--;
  };
  assert.deepEqual(schedulingActions(), ['render_now', 'add_to_queue']);
  const video = runJob({ title: 'video', schedule: 'render_now' }, () => work('video', 1000));
  await tick();
  assert.deepEqual(schedulingActions(), ['queue_next', 'add_to_queue']);
  const still = startJob({ title: 'still', heavy: false });
  assert.equal(read(still.id).status, 'running');
  still.finish();
  const fifo = runJob({ title: 'fifo', schedule: 'add_to_queue' }, () => work('fifo', 1));
  const source = Array.from({ length: 20 }, (_, i) => ({ id: String(i + 1), text: 'original' }));
  const rows = captureData(source);
  const made = new Map<string, string>();
  const group = startBatchExport('batch', async parent => {
    const failed: typeof rows = [];
    const draw = async (row: typeof rows[number], attempt: number) => {
      const value = await runBatchChild(parent, { ...capture, groupId: 'batch', childId: row.id, attempt }, async () => {
        await work(row.id, 1);
        if (row.id === '7' && attempt === 1) throw new Error('disk full');
        return row.text;
      }, row.id === '1' ? 'queue_next' : 'add_to_queue');
      assert.equal(made.has(row.id), false);
      made.set(row.id, value);
    };
    for (const row of rows) {
      try { await draw(row, 1); } catch { failed.push(row); }
      parent.progress(made.size + failed.length, rows.length);
    }
    assert.equal(made.size, 19);
    assert.deepEqual(failed.map(row => row.id), ['7']);
    for (const row of failed) await draw(row, 2);
  }, { coordinator: true, capture });
  await tick();
  source[6]!.text = 'edited';
  assert.deepEqual(order, ['video']);
  assert.equal(read(group.id).heavy, false);
  for (const ms of [1000, ...Array<number>(22).fill(1)]) {
    t.mock.timers.tick(ms);
    await tick();
  }
  assert.equal(resourceJobs().length, 0, 'no deadlock');
  await Promise.all([video, fifo]);
  assert.equal(peak, 1);
  assert.deepEqual(order.slice(0, 3), ['video', '1', 'fifo']);
  assert.equal(made.size, 20);
  assert.equal(made.get('7'), 'original');
  assert.deepEqual(read(group.id).progress, { done: 20, total: 20 });
  assert.deepEqual(jobsSnapshot().filter(j => j.capture?.childId === '7').map(j => [j.attempt, j.status]), [[1, 'failed'], [2, 'done']]);
});

test('pending promotion never interrupts work, double cancel discards late output and holds previews', async () => {
  let stops = 0;
  const first = startJob({ title: 'video', cancel: () => { stops++; } });
  const second = startJob({ title: 'second' });
  const third = startJob({ title: 'third' });
  promoteJob(third.id);
  promoteJob(first.id);
  const pending = new Set<() => void>();
  const queue = createPreviewQueue(fn => { pending.add(fn); return () => pending.delete(fn); });
  let drawn = 0;
  queue.add({ priority: () => 1, draw: true, run: async () => { drawn++; } });
  cancelJob(first.id);
  cancelJob(first.id);
  assert.equal(stops, 1);
  assert.equal(read(third.id).status, 'queued');
  first.finish('late');
  first.fail('also late');
  assert.equal(read(first.id).result, undefined);
  assert.equal(read(first.id).phase, 'cancelled');
  assert.equal(read(third.id).status, 'running');
  third.finish();
  assert.equal(pending.size, 0);
  second.finish();
  assert.equal(pending.size, 1);
  for (const fn of pending) fn();
  await tick();
  assert.equal(drawn, 1);
  queue.destroy();
});

test('denied picker keeps bytes available, only one confirmed write changes the receipt', async () => {
  let calls = 0;
  const file = { blob: new Blob(['bytes']), filename: 'a', label: 'a' };
  const delivery = new DeliveryResult(file, async () => 'requested', async () => {
    if (++calls === 1) throw new DOMException('Denied', 'NotAllowedError');
    return 'saved';
  });
  const job = startJob({ title: 'download', capture });
  await delivery.retry();
  trackDelivery(job, delivery);
  job.finish();
  const previous = read(job.id);
  assert.equal(previous.phase, 'ready_to_save');
  saveJob(job.id);
  saveJob(job.id);
  await tick();
  assert.equal(calls, 1);
  assert.equal(read(job.id).phase, 'waiting_for_you');
  assert.equal(delivery.file, file);
  saveJob(job.id);
  assert.equal(read(job.id).phase, 'saving');
  await tick();
  saveJob(job.id);
  assert.equal(calls, 2);
  assert.equal(read(job.id).phase, 'saved');
  assert.equal(previous.phase, 'ready_to_save');
});

test('route changes and backgrounding keep work, reload reports an interruption once without a recipe', () => {
  const report = () => recordInterruption('Interrupted render', 'Stopped');
  const stop = guardRenderTab(window, false, report);
  const leave = () => window.dispatchEvent(new dom.window.Event('beforeunload', { cancelable: true }));
  assert.equal(leave(), true);
  const job = startJob({ title: 'private title', capture });
  window.history.pushState({}, '', '/other');
  window.dispatchEvent(new dom.window.Event('pagehide'));
  assert.equal(read(job.id).status, 'running');
  assert.equal(leave(), false);
  assert.equal(window.sessionStorage.length, 1);
  assert.equal(window.sessionStorage.getItem(window.sessionStorage.key(0)!), '1');
  stop();
  __resetJobsForTest();
  guardRenderTab(window, true, report)();
  guardRenderTab(window, true, report)();
  assert.deepEqual(jobsSnapshot().map(j => [j.phase, j.actions]), [['interrupted', []]]);
  assert.equal(leave(), true);
});

test('storage denied still warns, settled work removes the guard', () => {
  const other = new JSDOM('').window;
  const stop = guardRenderTab(other as unknown as Window, false, () => assert.fail());
  const job = startJob({ title: 'offline' });
  const leave = () => other.dispatchEvent(new other.Event('beforeunload', { cancelable: true }));
  assert.equal(leave(), false);
  job.fail('offline');
  assert.equal(leave(), true);
  stop();
});

test('direct still export adds no job and parks pending previews through nested formats', async () => {
  const { beginDirectExport } = await import('../bridge/export-progress.ts');
  const pending = new Set<() => void>();
  const queue = createPreviewQueue(fn => { pending.add(fn); return () => pending.delete(fn); });
  queue.add({ draw: true, priority: () => 0, run: async () => {} });
  const end = beginDirectExport();
  const inner = beginDirectExport();
  assert.equal(pending.size, 0);
  assert.equal(jobsSnapshot().length, 0);
  inner();
  inner();
  assert.equal(pending.size, 0);
  end();
  assert.equal(pending.size, 1);
  queue.destroy();
});

test('a queued child follows promotion and cancellation of the visible group', async () => {
  const blocker = startJob({ title: 'active' });
  const next = startJob({ title: 'next' });
  let ran = false;
  const parent = startBatchExport('rows', async job => {
    await runBatchChild(job, capture, async () => { ran = true; });
  }, { coordinator: true, capture });
  await tick();
  assert.equal(read(parent.id).phase, 'queued');
  assert.ok(read(parent.id).actions.includes('promote'));
  promoteJob(parent.id);
  assert.equal(resourceJobs().find(j => j.status === 'queued')?.parentId, parent.id);
  cancelJob(parent.id);
  await tick();
  blocker.finish();
  assert.equal(ran, false);
  assert.equal(read(next.id).status, 'running');
  assert.equal(read(parent.id).phase, 'cancelled');
  next.finish();
});

test('rechecking permission prevents a retained file from leaving after access changes', async () => {
  let allowed = true;
  let calls = 0;
  const result = new DeliveryResult({
    filename: 'example', label: 'example', blob: new Blob(), permitted: () => allowed,
  }, async () => { calls++; return 'requested'; });
  await result.retry();
  allowed = false;
  await result.retry();
  assert.equal(calls, 1);
  assert.equal(result.state, 'failed');
  assert.ok(result.file);
});

test('disposing a pending save disarms the tab immediately and restarts pruning', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stop = guardRenderTab(window, false, () => assert.fail());
  t.after(stop);
  const leave = () => window.dispatchEvent(new dom.window.Event('beforeunload', { cancelable: true }));
  let finish!: () => void;
  const delivery = new DeliveryResult({ blob: new Blob(), filename: 'a', label: 'a' },
    async () => 'requested', () => new Promise(resolve => { finish = () => resolve('saved'); }));
  const job = startJob({ title: 'download', capture });
  trackDelivery(job, delivery);
  job.finish();
  const saving = delivery.save();
  t.mock.timers.tick(RETENTION.ms + 1);
  assert.equal(read(job.id).phase, 'saving');
  assert.equal(leave(), false);
  assert.equal(window.sessionStorage.getItem('lolly:render-in-progress'), '1');
  delivery.dispose();
  assert.equal(leave(), true);
  assert.equal(window.sessionStorage.getItem('lolly:render-in-progress'), null);
  assert.equal(read(job.id).phase, 'cancelled');
  finish();
  assert.equal(await saving, null);
  assert.equal(read(job.id).phase, 'cancelled');
  t.mock.timers.tick(RETENTION.ms);
  assert.equal(jobsSnapshot().length, 0);
});

test('boot translates the interruption only after language initialization settles', () => {
  const main = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
  assert.match(main, /const i18nReady = initI18n\([\s\S]*?i18nReady\.then\(\(\) => import\('\.\/lib\/jobs\.ts'\)\)\.then\(\(\{ recordInterruption \}\) => \{\s*recordInterruption\(tRaw\('Interrupted render'\), tRaw\('Work in this tab stopped\. Start a new run\.'\)\)/);
});

test('an interruption survives slow toast mounting and shows distinct title and instructions', async t => {
  const { mountJobToast } = await import('./job-toast.ts');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const title = 'Interrupted render';
  const note = 'Work in this tab stopped. Start a new run.';
  recordInterruption(title, note);
  t.mock.timers.tick(10000);
  mountJobToast();
  const toast = document.querySelector<HTMLElement>('.job-toast')!;
  assert.equal(toast.hidden, false);
  assert.equal(toast.querySelector('.job-pill-title')?.textContent, title);
  toast.querySelector<HTMLButtonElement>('[data-act="expand"]')!.click();
  assert.equal(toast.querySelector('.job-row-title')?.textContent, title);
  assert.equal(toast.querySelector('.job-row-note')?.textContent, note);
  t.mock.timers.tick(RETENTION.ms);
  assert.equal(toast.hidden, true);
});

test('a cancelled coordinator rejects before child registration even with a full queue', async () => {
  const parent = startJob({ title: 'rows', heavy: false, capture });
  cancelJob(parent.id);
  const attempt = () => runBatchChild(parent, capture, async () => assert.fail());
  await assert.rejects(attempt(), { name: 'AbortError' });
  assert.equal(jobsSnapshot().length, 1);
  for (let i = 0; i <= MAX_QUEUED_HEAVY_JOBS; i++) startJob({ title: 'busy' });
  await assert.rejects(attempt(), { name: 'AbortError' });
  parent.settle();
});

test('background thumbnail renders skip withDirectExport so sibling posters cannot cancel motion previews', async () => {
  const { directExportActive, withDirectExport } = await import('../bridge/export-progress.ts');
  let sawBusy = false;
  await withDirectExport(async () => { sawBusy = directExportActive(); }, true);
  assert.equal(sawBusy, false);
  const bridge = readFileSync(new URL('../bridge/export.ts', import.meta.url), 'utf8');
  assert.match(bridge, /withDirectExport\([\s\S]{0,180}opts\.thumbnail \|\| opts\.suppressForegroundBusy/);
});
