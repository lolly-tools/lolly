// SPDX-License-Identifier: MPL-2.0
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { __resetJobsForTest, cancelJob, jobsSnapshot, moveQueuedJob, startJob, setRenderTrayActive,
  trackDelivery, RETENTION, resourceJobs, dismissJob } from './jobs.ts';
import { attachRenderBatch, revisionPath, selectRenderTray, type RenderRow } from './render-tray-model.ts';
import { guardRenderTab } from './render-tab.ts';
import { JSDOM } from 'jsdom';
import { DeliveryResult } from './delivery-result.ts';
import { directRender, retainInline } from './direct-render.ts';

const capture = { revision: 'rev-17', settings: { format: 'png' }, destination: 'Summit' };
const model = () => selectRenderTray(jobsSnapshot());
const output = () => new DeliveryResult({ label: 'Poster', filename: 'poster.png', blob: new Blob(['png'], { type: 'image/png' }) }, async () => 'requested');
beforeEach(() => { __resetJobsForTest(); setRenderTrayActive(true); });

test('fast still has no queue entry, and transferring recovery never requests another download', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const still = directRender('Poster', 'png');
  t.mock.timers.tick(70);
  assert.equal(still.delivery(false), undefined);
  const result = output();
  await result.retry();
  still.close();
  t.mock.timers.tick(5000);
  assert.equal(jobsSnapshot().length, 0);
  assert.ok(retainInline(result));
  const group = model().groups[0]!;
  assert.equal(group.output, result);
  assert.equal(group.output.state, 'requested');
  assert.equal(group.unsaved, true);
  assert.equal(resourceJobs().length, 0);
});

test('busy video, slow still and queued poster release slots independently of collection', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const video = startJob({ title: 'Video', capture });
  const poster = startJob({ title: 'Poster', capture });
  const still = directRender('Card', 'png');
  t.mock.timers.tick(1000);
  const job = still.delivery(false)!;
  assert.deepEqual(model().queue, [poster.id]);
  trackDelivery(job, output());
  job.finish();
  still.close();
  video.finish();
  assert.equal(resourceJobs()[0]?.id, poster.id);
  poster.finish();
  t.mock.timers.tick(RETENTION.ms * 2);
  assert.equal(model().groups.length, 3);
  assert.equal(resourceJobs().length, 0);
});

test('mixed outcomes count latest child attempts, exclude packaging and ignore parent counters', () => {
  const parent = startJob({ title: 'Summit', heavy: false, capture });
  parent.progress(99, 100);
  const child = (childId: string, attempt = 1) => startJob({
    title: childId, parentId: parent.id, quiet: true, capture: { ...capture, childId, groupId: 'g', attempt },
  });
  child('1').fail('first attempt');
  child('1', 2).finish();
  for (let i = 2; i <= 8; i++) child(String(i)).finish();
  child('9').fail('Missing font');
  child('package');
  for (let i = 10; i <= 12; i++) child(String(i));
  assert.equal(model().groups.length, 1);
  assert.deepEqual(model().groups[0]!.counts, { total: 12, ready: 8, attention: 1, waiting: 3, active: 0, cancelled: 0 });
});

test('all failed and cancelled group keep distinct counts and do not invent ready files', () => {
  const parent = startJob({ title: 'A', heavy: false, capture });
  const rows: RenderRow[] = ['a','b','c'].map(id => ({ id, title: id, phase: 'failed', error: 'Missing font' }));
  attachRenderBatch(jobsSnapshot()[0]!.capture!, { rows });
  parent.fail('Missing font');
  assert.equal(model().groups[0]!.counts.attention, 3);
  const cancelled = startJob({ title: 'B', heavy: false, capture });
  attachRenderBatch(jobsSnapshot()[1]!.capture!, { rows: [
    { id: 'ok', title: 'ok', phase: 'done' }, { id: 'now', title: 'now', phase: 'rendering' },
    { id: 'later', title: 'later', phase: 'queued' },
  ] });
  cancelJob(cancelled.id);
  cancelled.settle();
  assert.deepEqual(model().groups[1]!.counts, { total: 3, ready: 1, attention: 0, waiting: 0, active: 0, cancelled: 2 });
});

test('moving a queued coordinator moves the real reservation and never preempts active work', () => {
  const active = startJob({ title: 'Video', capture });
  const group = startJob({ title: 'Group', heavy: false, capture });
  const next = startJob({ title: 'Next', capture });
  const child = startJob({ title: 'Row', parentId: group.id, quiet: true, capture });
  moveQueuedJob(group.id, next.id);
  moveQueuedJob(next.id, active.id);
  assert.deepEqual(model().queue, [group.id, next.id]);
  active.finish();
  assert.equal(jobsSnapshot().find(j => j.id === child.id)?.status, 'running');
});

test('only exact tool paths can reopen, and Work is distinct from this tab', () => {
  assert.equal(revisionPath('https://lolly.tools/t/poster?z=frozen'), '/t/poster?z=frozen');
  assert.equal(revisionPath('https://other.invalid/t/poster?z=private'), undefined);
  assert.equal(revisionPath('javascript:alert(1)'), undefined);
  assert.equal(revisionPath('/other'), undefined);
  startJob({ title: 'Work render', capture });
  assert.equal(selectRenderTray(jobsSnapshot().map(j => ({ ...j, location: 'work' }))).groups[0]?.location, 'work');
});

test('unsaved output warns on closing the tab without recording an interruption, expiry disarms', () => {
  const window = new JSDOM('', { url: 'https://example.test' }).window;
  const stop = guardRenderTab(window as unknown as Window, false, () => assert.fail());
  const leave = () => window.dispatchEvent(new window.Event('beforeunload', { cancelable: true }));
  const job = startJob({ title: 'Download', capture });
  const result = output();
  trackDelivery(job, result);
  job.finish();
  assert.equal(leave(), false);
  assert.equal(window.sessionStorage.length, 0);
  result.dispose();
  assert.equal(model().groups[0]?.expired, true);
  assert.equal(model().groups[0]?.output, undefined);
  assert.equal(leave(), true);
  dismissJob(job.id);
  stop();
  window.close();
});
