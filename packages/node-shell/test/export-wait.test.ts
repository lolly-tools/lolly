// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { Download, Page } from 'playwright-core';
import { advancingProgress, exportIdleTimeout, waitForExport, type ExportProgress } from '../src/export-wait.ts';

class FakePage extends EventEmitter {
  report!: (report: ExportProgress) => void;
  async exposeFunction(_name: string, fn: (report: ExportProgress) => void) { this.report = fn; }
  asPage() { return this as unknown as Page; }
}

test('the export wait keeps only the browser runtime missing-asset report', async () => {
  const page = new FakePage();
  const waiting = await waitForExport(page.asPage(), 'png');
  page.emit('console', { text: () => '[lolly:assets] not JSON' });
  page.emit('console', { text: () => '[lolly:assets] [{"inputId":"picture","id":"northwind/logo/missing"},null,{}]' });
  assert.deepEqual(waiting.droppedAssets, [{ inputId: 'picture', id: 'northwind/logo/missing' }]);
  page.emit('console', { text: () => '[lolly:assets] []' });
  assert.deepEqual(waiting.droppedAssets, []);
  const download = {} as Download;
  page.emit('download', download);
  assert.equal(await waiting.result, download);
  assert.equal(page.eventNames().length, 0);
});

test('motion gets ten minutes without progress, including animated WebP; overrides are seconds', () => {
  for (const format of ['mp4', 'WEBM', 'gif', 'apng', 'webp-anim']) assert.equal(exportIdleTimeout(format, ''), 600_000);
  assert.equal(exportIdleTimeout('pdf', ''), 90_000);
  assert.equal(exportIdleTimeout('png', ''), 60_000);
  assert.equal(exportIdleTimeout('mp4', '1800'), 1_800_000);
  for (const invalid of ['0', '-1', 'NaN', 'Infinity', '3000000']) assert.equal(exportIdleTimeout('mp4', invalid), 600_000);
});

test('only valid advancing reports refresh the wait', () => {
  const advance = advancingProgress();
  assert.equal(advance({ phase: 'start' }), true);
  assert.equal(advance({ phase: 'start' }), false);
  assert.equal(advance({ phase: 'progress', done: 0, total: 900 }), false);
  assert.equal(advance({ phase: 'progress', done: 10, total: 900 }), true);
  assert.equal(advance({ phase: 'progress', done: 10, total: 900 }), false);
  assert.equal(advance({ phase: 'progress', done: 9, total: 900 }), false);
  assert.equal(advance({ phase: 'progress', done: Infinity, total: 900 }), false);
  assert.equal(advance({ phase: 'progress', done: 901, total: 900 }), false);
  assert.equal(advance({ phase: 'progress', done: 1, total: 48000 }), true);
});

test('a progressing export outlives repeated idle windows and removes listeners after download', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const page = new FakePage(), waiting = await waitForExport(page.asPage(), 'mp4', 1000);
  let failed = false; void waiting.result.catch(() => { failed = true; });
  for (let frame = 1; frame <= 20; frame++) {
    context.mock.timers.tick(900);
    page.report({ phase: 'progress', done: frame, total: 20 });
    await Promise.resolve(); assert.equal(failed, false);
  }
  const download = {} as Download;
  page.emit('download', download);
  assert.equal(await waiting.result, download);
  assert.equal(page.eventNames().length, 0);
  waiting.dispose(); context.mock.timers.tick(2000);
});

test('repeated progress cannot hide a stall; a page crash and cancellation also stop waiting', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const page = new FakePage(), waiting = await waitForExport(page.asPage(), 'mp4', 1000);
  page.report({ phase: 'progress', done: 1, total: 10 });
  context.mock.timers.tick(900);
  page.report({ phase: 'progress', done: 1, total: 10 });
  context.mock.timers.tick(100);
  await assert.rejects(waiting.result, /No export progress or download for 1s/);
  assert.equal(page.eventNames().length, 0);
  for (const event of ['close', 'crash', 'cancel']) {
    const other = new FakePage(), run = await waitForExport(other.asPage(), 'mp4', 1000);
    if (event === 'cancel') run.dispose(); else other.emit(event);
    await assert.rejects(run.result, /closed|crashed|cancelled/);
    assert.equal(other.eventNames().length, 0);
  }
});

test('an explicit export failure reaches the caller immediately and removes listeners', async () => {
  const page = new FakePage(), waiting = await waitForExport(page.asPage(), 'png');
  page.emit('console', { text: () => 'Unrelated browser warning' });
  page.emit('console', { text: () => 'Auto-export failed: Error: Every sample must be before the timeline end (6s).' });
  await assert.rejects(waiting.result, /before the timeline end/);
  assert.equal(page.eventNames().length, 0);
});

test('the web host warning prefix preserves an auto-export refusal and cleans up immediately', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const page = new FakePage(), waiting = await waitForExport(page.asPage(), 'png', 60_000);
  for (const text of ['Unrelated browser warning', 'A message mentioning Auto-export failed: later', '[info] Auto-export failed: unrelated']) {
    page.emit('console', { text: () => text });
  }
  const message = '[warn] Auto-export did not start: RangeError: Every sample must be before the timeline end (3s).';
  page.emit('console', { text: () => message });
  await assert.rejects(waiting.result, { message });
  assert.equal(page.eventNames().length, 0);
  context.mock.timers.tick(60_000);
  waiting.dispose();
});

test('a shell that cannot start WebGPU fails the wait at once with its reason (plan 295)', async () => {
  const page = new FakePage(), waiting = await waitForExport(page.asPage(), 'png');
  page.emit('console', { text: () => '[lolly] WebGPU is required and unavailable: Lolly requires WebGPU. Use an up-to-date browser or app with graphics acceleration enabled.' });
  await assert.rejects(waiting.result, { code: 'RENDER_TIER_STARTUP', budgetMs: 30_000, attempts: 1 });
  assert.equal(page.eventNames().length, 0);
});

test('one page runs several export waits: the progress binding is exposed once and reaches the current wait (plan 291 M4)', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let exposed = 0;
  class StrictPage extends FakePage {
    override async exposeFunction(name: string, fn: (report: ExportProgress) => void) {
      if (exposed++) throw new Error(`page.exposeFunction: Function "${name}" has been already registered`);
      this.report = fn;
    }
  }
  const page = new StrictPage();
  const first = await waitForExport(page.asPage(), 'mp4', 1000);
  page.emit('download', {} as Download);
  await first.result;
  const second = await waitForExport(page.asPage(), 'mp4', 1000);
  let failed = false; void second.result.catch(() => { failed = true; });
  for (let frame = 1; frame <= 3; frame++) {
    context.mock.timers.tick(900);
    page.report({ phase: 'progress', done: frame, total: 3 });
    await Promise.resolve(); assert.equal(failed, false, 'progress reaches the second wait');
  }
  const download = {} as Download;
  page.emit('download', download);
  assert.equal(await second.result, download);
  assert.equal(exposed, 1);
});


test('a raised startup budget is not cut off by the ordinary idle limit', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const previous = process.env.LOLLY_WEBGPU_TIMEOUT;
  process.env.LOLLY_WEBGPU_TIMEOUT = '120';
  try {
    const page = new FakePage(), waiting = await waitForExport(page.asPage(), 'png', 60_000);
    let failed = false;
    void waiting.result.catch(() => { failed = true; });
    context.mock.timers.tick(100_000);
    await Promise.resolve();
    assert.equal(failed, false);
    page.report({ phase: 'start' });
    context.mock.timers.tick(60_000);
    await assert.rejects(waiting.result, /No export progress or download for 60s/);
  } finally {
    if (previous === undefined) delete process.env.LOLLY_WEBGPU_TIMEOUT;
    else process.env.LOLLY_WEBGPU_TIMEOUT = previous;
  }
});
