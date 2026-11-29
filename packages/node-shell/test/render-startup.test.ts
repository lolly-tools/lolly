// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { BrowserContext, Page } from 'playwright-core';
import { RenderTierStartupError, webGpuTimeout, withRenderPage } from '../src/render-startup.ts';

class FakePage extends EventEmitter {
  closed = false;
  budget = 0;
  async addInitScript(_script: unknown, budget: number) { this.budget = budget; }
  async close() { this.closed = true; this.emit('close'); }
  asPage(): Page { return this as unknown as Page; }
}
function pages() {
  const made: FakePage[] = [];
  const context: Pick<BrowserContext, 'newPage'> = { newPage: async () => {
    assert.ok(made.every(page => page.closed), 'a failed page closes before the next attempt');
    const page = new FakePage(); made.push(page); return page.asPage();
  } };
  return { made, context };
}
const failed = '[lolly] WebGPU is required and unavailable: WebGPU initialisation timed out.';

test('the WebGPU environment budget is in seconds and only raises the default', () => {
  assert.equal(webGpuTimeout('75'), 75_000);
  for (const value of ['', '0', '10', '-1', 'NaN', 'Infinity', '3000000']) assert.equal(webGpuTimeout(value), 30_000);
});

test('startup failure retries once on a fresh page and returns only its result', async () => {
  const { made, context } = pages();
  const result = await withRenderPage(context, async () => {
    if (made.length === 1) { made[0]!.emit('console', { text: () => failed }); return new Promise<never>(() => {}); }
    return new Uint8Array([3, 7]);
  }, 75_000);
  assert.deepEqual(result, new Uint8Array([3, 7]));
  assert.deepEqual(made.map(page => page.budget), [75_000, 75_000]);
  assert.ok(made.every(page => page.closed && page.listenerCount('console') === 0));
});

test('two failed pages give the typed error with the actual budget and no install advice', async () => {
  const { made, context } = pages();
  await assert.rejects(withRenderPage(context, async () => {
    made.at(-1)!.emit('console', { text: () => failed });
    return new Promise<never>(() => {});
  }, 45_000), error => {
    assert.ok(error instanceof RenderTierStartupError);
    assert.equal(error.code, 'RENDER_TIER_STARTUP');
    assert.equal(error.attempts, 2);
    assert.equal(error.message, 'The browser render tier is installed and did not start in 45 s. The machine may be busy. Tried twice.');
    return true;
  });
  assert.equal(made.length, 2);
  assert.ok(made.every(page => page.closed && page.listenerCount('console') === 0));
});

test('render failures are not retried and successful owned pages can stay open', async () => {
  const { made, context } = pages();
  const failure = new Error('The export failed.');
  await assert.rejects(withRenderPage(context, async () => { throw failure; }), error => error === failure);
  assert.equal(made.length, 1);
  const page = await withRenderPage(context, async page => page, undefined, true);
  assert.equal(page, made[1]!.asPage());
  assert.equal(made[1]!.closed, false);
  assert.equal(made[1]!.listenerCount('console'), 0);
  await page.close();
});
