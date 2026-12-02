// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
const { PDFDocument } = createRequire(new URL('../shells/web/package.json', import.meta.url))('pdf-lib');
import { webGpuLaunchArgs } from '../packages/node-shell/src/webgpu-launch.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');
const doc = await PDFDocument.create();
doc.addPage().drawText('URL import acceptance', { x: 20, y: 200, size: 18 });
const pdf = Buffer.from(await doc.save());

test('URL files reach Design, Verify and Unpack through their native import flows', { skip: !origin, timeout: 300_000 }, async () => {
  const browser = await chromium.launch({ args: webGpuLaunchArgs() });
  try {
    for (const [destination, format, path] of [['design', 'png', '/design'], ['design', 'pdf', '/#/design'], ['verify', 'png', '/verify'], ['verify', 'png', '/#/verify'], ['unpack', 'pdf', '/unpack'], ['unpack', 'pdf', '/#/unpack']] as const) {
      const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 1000 } });
      const page = await context.newPage();
      const source = `https://files.example/source.${format}?signed=a%2Bb&nested=one%26two`;
      let fetches = 0;
      await context.route('https://files.example/**', async route => {
        fetches++;
        assert.equal(route.request().url(), source);
        await route.fulfill({ status: 200, contentType: format === 'png' ? 'image/png' : 'application/pdf', headers: { 'access-control-allow-origin': '*' }, body: format === 'png' ? png : pdf });
      });
      await context.route('**/api/mcp/fetch-file?**', async route => {
        fetches++;
        assert.equal(new URL(route.request().url()).searchParams.get('url'), source);
        await route.fulfill({ status: 200, contentType: format === 'png' ? 'image/png' : 'application/pdf', body: format === 'png' ? png : pdf });
      });
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const downloads: string[] = [];
      page.on('download', download => downloads.push(download.suggestedFilename()));
      try {
        await page.goto(`${origin}${path}?${new URLSearchParams({ open: source, export: 'png' })}`, { timeout: 120_000 });
        if (destination === 'design') {
          await page.waitForFunction(() => {
            const canvas = document.getElementById('tool-canvas') as HTMLElement & { __lollyModel?: () => Array<{ id: string; value: unknown }> } | null;
            const boxes = canvas?.__lollyModel?.().find(row => row.id === 'boxes')?.value;
            return Array.isArray(boxes) && boxes.some(box => box.kind !== 'frame');
          }, undefined, { timeout: 120_000 });
        } else if (destination === 'unpack') {
          await page.getByText('URL import acceptance', { exact: false }).first().waitFor({ timeout: 120_000 });
        } else {
          await page.getByText('source.png', { exact: false }).first().waitFor({ timeout: 120_000 });
        }
        assert.equal(fetches, 1, `${destination} imports once: ${page.url()} ${errors.join('; ')} ${(await page.locator('body').innerText()).slice(-1400)}`);
        assert.doesNotMatch(page.url(), /open=|signed=|export=/);
        assert.deepEqual(downloads, []);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
});

test('a linked multi-page PDF commits every selected artboard after the page picker', { skip: !origin, timeout: 180_000 }, async () => {
  const sourceDoc = await PDFDocument.create();
  for (let i = 1; i <= 38; i++) sourceDoc.addPage().drawText(`Import page ${i}`, { x: 20, y: 200, size: 18 });
  const bytes = Buffer.from(await sourceDoc.save());
  const browser = await chromium.launch({ args: webGpuLaunchArgs() });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    let fetches = 0;
    const respond = async (route: import('playwright').Route): Promise<void> => {
      fetches++;
      await route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'access-control-allow-origin': '*' }, body: bytes });
    };
    await context.route('https://files.example/**', respond);
    await context.route('**/api/mcp/fetch-file?**', respond);
    await page.goto(`${origin}/design?${new URLSearchParams({ open: 'https://files.example/pages.pdf' })}`, { timeout: 120_000 });
    await page.locator('[data-import-mode="artboards"]').click({ timeout: 90_000 });
    await page.locator('.pdfpick-add').waitFor({ timeout: 60_000 });
    assert.match(await page.locator('.pdfpick-add').innerText(), /38 pages/);
    await page.locator('.pdfpick-add').click();
    await page.waitForFunction(() => {
      const canvas = document.getElementById('tool-canvas') as HTMLElement & { __lollyModel?: () => Array<{ id: string; value: unknown }> } | null;
      const boxes = canvas?.__lollyModel?.().find(row => row.id === 'boxes')?.value;
      return Array.isArray(boxes) && boxes.filter(box => box.kind === 'frame').length === 38;
    }, undefined, { timeout: 90_000 });
    assert.equal(fetches, 1);
    assert.equal(await page.locator('.pdfpick-add, .open-progress').count(), 0);
    assert.doesNotMatch(page.url(), /open=/);
  } finally { await browser.close(); }
});
