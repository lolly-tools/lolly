// SPDX-License-Identifier: MPL-2.0
/**
 * A size in a Lolly Design link, in a real Chromium against a served shell.
 *
 * A link's `width` and `height` resize a fixed document's artboard, as the export bar
 * does. Three cases sit beside that rule and each once broke without a test noticing:
 * a link whose artboards differ in size must still open, an export from such a link
 * stops and asks which artboard is meant, and a document with a timeline keeps its
 * artboard, because there the size is the output's size and the composition is scaled.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import type { CanvasCommitEl } from '../shells/web/src/lib/canvas-commit.ts';
import { webGpuLaunchArgs } from '../packages/node-shell/src/webgpu-launch.ts';
import { shellSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_DESIGN_TEST_URL ?? process.env.LOLLY_EXPORT_TEST_URL;
const skip = origin ? false : 'Serve the web shell and set LOLLY_DESIGN_TEST_URL (or LOLLY_EXPORT_TEST_URL).';
const opts = { skip, timeout: 180_000 } as const;

type Row = Record<string, unknown>;
const SIZE = { width: '880', height: '720' };

async function open(browser: Browser, rows: Row[], extra: Record<string, string> = {}): Promise<{ page: Page; logs: string[]; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  const logs: string[] = [], errors: string[] = [];
  page.on('console', (message) => logs.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  const params = new URLSearchParams({ boxes: JSON.stringify(rows), c2pa: '0', imprint: '0', ...SIZE, ...extra });
  await page.goto(`${origin}/t/design?${params}`, { waitUntil: 'networkidle' });
  await shellSettled(page);
  return { page, logs, errors };
}

async function frames(page: Page): Promise<string[]> {
  await page.locator('#tool-canvas [data-box-id]').first().waitFor();
  return page.evaluate(() => {
    const model = (document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!();
    const rows = model.find((input) => input.id === 'boxes')!.value as Record<string, unknown>[];
    return rows.filter((row) => row.kind === 'frame').map((row) => `${String(row.id)} ${Number(row.w)}x${Number(row.h)}`);
  });
}

test('a link\'s size resizes a single artboard and leaves its layers where they are', opts, async () => {
  const browser = await chromium.launch({ headless: true, args: webGpuLaunchArgs('software') });
  try {
    const { page, errors } = await open(browser, [
      { id: 'page', kind: 'frame', x: 60, y: 60, w: 400, h: 220, bg: '#eeeeee' },
      { id: 'a', kind: 'box', frame: 'page', x: 80, y: 80, w: 80, h: 70, bg: '#c0d6fd' },
    ]);
    assert.deepEqual(await frames(page), ['page 880x720']);
    const layer = await page.evaluate(() => {
      const model = (document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!();
      const row = (model.find((input) => input.id === 'boxes')!.value as Record<string, unknown>[]).find((r) => r.id === 'a')!;
      return [row.x, row.y, row.w, row.h].map(Number);
    });
    assert.deepEqual(layer, [80, 80, 80, 70], 'the artboard is reframed, never scaled');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('a sized link opens when its artboards have different sizes, and keeps their sizes', opts, async () => {
  const browser = await chromium.launch({ headless: true, args: webGpuLaunchArgs('software') });
  try {
    const { page, logs, errors } = await open(browser, [
      { id: 'p1', kind: 'frame', x: 0, y: 0, w: 400, h: 220, bg: '#eeeeee' },
      { id: 'p2', kind: 'frame', x: 500, y: 0, w: 300, h: 300, bg: '#dddddd' },
      { id: 'a', kind: 'box', frame: 'p1', x: 20, y: 20, w: 80, h: 70, bg: '#c0d6fd' },
    ]);
    assert.deepEqual(await frames(page), ['p1 400x220', 'p2 300x300']);
    assert.deepEqual(errors, []);
    assert.equal(logs.some((line) => /View mount failed/.test(line)), false, 'the view mounts');
    // With an address, the size is for that artboard alone.
    const addressed = await open(browser, [
      { id: 'p1', kind: 'frame', x: 0, y: 0, w: 400, h: 220, bg: '#eeeeee' },
      { id: 'p2', kind: 'frame', x: 500, y: 0, w: 300, h: 300, bg: '#dddddd' },
      { id: 'a', kind: 'box', frame: 'p1', x: 20, y: 20, w: 80, h: 70, bg: '#c0d6fd' },
    ], { s: 'p2' });
    assert.deepEqual(await frames(addressed.page), ['p1 400x220', 'p2 880x720']);
  } finally { await browser.close(); }
});

test('an export from a sized link with artboards of different sizes stops and asks for the artboard', opts, async () => {
  const browser = await chromium.launch({ headless: true, args: webGpuLaunchArgs('software') });
  try {
    const { page, logs } = await open(browser, [
      { id: 'p1', kind: 'frame', x: 0, y: 0, w: 400, h: 220, bg: '#eeeeee' },
      { id: 'p2', kind: 'frame', x: 500, y: 0, w: 300, h: 300, bg: '#dddddd' },
      { id: 'a', kind: 'box', frame: 'p1', x: 20, y: 20, w: 80, h: 70, bg: '#c0d6fd' },
    ], { format: 'pdf', export: '1' });
    const line = /Auto-export did not start: Error: The artboards have different sizes\. Use s with an id or a position counted from 1 to choose one: p1, p2\./;
    for (let waited = 0; waited < 40 && !logs.some((entry) => line.test(entry)); waited++) await page.waitForTimeout(500);
    assert.ok(logs.some((entry) => line.test(entry)), `the export said why it stopped. Logged: ${logs.filter((entry) => /Auto-export/.test(entry)).join(' | ') || 'nothing about the export'}`);
  } finally { await browser.close(); }
});

test('a link\'s size does not resize the artboard of a document with a timeline', opts, async () => {
  const browser = await chromium.launch({ headless: true, args: webGpuLaunchArgs('software') });
  try {
    const { page, errors } = await open(browser, [
      { id: 'board', kind: 'frame', x: 0, y: 0, w: 400, h: 220, bg: '#ffffff' },
      { id: 'red', kind: 'box', frame: 'board', x: 0, y: 0, w: 400, h: 220, bg: '#ff0000', start: 0, dur: 1, lane: 'seq', enter: 'none', exit: 'none' },
      { id: 'blue', kind: 'box', frame: 'board', x: 0, y: 0, w: 400, h: 220, bg: '#0000ff', start: 1, dur: 1, lane: 'seq', enter: 'none', exit: 'none' },
    ]);
    assert.deepEqual(await frames(page), ['board 400x220'], 'the composition is scaled to the size at export; the artboard is the author\'s');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
