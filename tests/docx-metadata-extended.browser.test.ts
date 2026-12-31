// SPDX-License-Identifier: MPL-2.0
/** Extended property choices reach copies, comparison and private reports. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, type Download } from 'playwright';
import { openDocxMetadata } from '../engine/src/docx-metadata.ts';
import { shellSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_HISTORY_TEST_URL ?? process.env.LOLLY_EXPORT_TEST_URL;
const skip = origin ? false : 'LOLLY_HISTORY_TEST_URL or LOLLY_EXPORT_TEST_URL not set (serve the web shell locally)';
if (origin) assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname));
const bytes = readFileSync(new URL('./fixtures/docx-metadata/extended-properties.docx', import.meta.url));
const source = { name: 'private-office.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: bytes };
const privateValues = /Private fixture company|Private fixture manager|Private fixture|Private project|Initial Fixture Author|private-office/;

async function downloaded(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  assert.ok(stream);
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

test('Prepare removes Company and Manager with supported properties and compares private results without source values', { skip, timeout: 90_000 }, async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.goto(`${origin}/#/prepare`, { waitUntil: 'networkidle' });
    await shellSettled(page);
    await page.locator('[data-files]').setInputFiles(source);
    await page.locator('button[data-download]').waitFor();
    assert.doesNotMatch(await page.locator('[data-review]').innerText(), privateValues);
    const pending = page.waitForEvent('download');
    await page.locator('button[data-download]').click();
    const copy = await downloaded(await pending);
    const metadata = openDocxMetadata(new Uint8Array(copy), 'copy.docx');
    assert.equal(metadata.supported, true);
    assert.deepEqual(metadata.properties, []);
    await page.locator('[data-compare]').click();
    await page.locator('.compare-summary').waitFor();
    const modal = page.locator('.compare-modal');
    assert.match(await modal.innerText(), /Company and Manager are compared/);
    assert.equal(await modal.locator('.compare-change[open]').count(), 0);
    assert.doesNotMatch(await modal.innerText(), privateValues);
    const report = page.waitForEvent('download');
    await modal.getByRole('button', { name: 'Download comparison report', exact: true }).click();
    assert.doesNotMatch((await downloaded(await report)).toString(), privateValues);
    await modal.getByRole('button', { name: 'Close comparison', exact: true }).click();
    const summary = page.waitForEvent('download');
    await page.locator('button[data-report]').click();
    const text = (await downloaded(await summary)).toString();
    assert.doesNotMatch(text, privateValues);
    assert.equal(JSON.parse(text).stages[0].operation, 'remove-properties');
  } finally { await browser.close(); }
});
