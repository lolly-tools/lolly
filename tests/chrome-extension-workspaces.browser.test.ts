// SPDX-License-Identifier: MPL-2.0
/**
 * A self-hosted Lolly added on the extension's Workspaces page, in a real browser: the
 * production package announces itself at that address after a reload, a request from
 * there opens the approval window, and removing the address stops both.
 *
 * Site access is pre-granted in the fixture manifest because automation cannot answer
 * Chrome's permission prompt. Everything after the prompt is the shipped code.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { chromium, type Page } from 'playwright-core';
import { packChromeExtension } from '../scripts/pack-chrome-extension.ts';

const announced = (page: Page): Promise<boolean> => page.evaluate(() => !!(window as unknown as Record<string, unknown>).__lollyCapture);

test('a person adds a self-hosted workspace, uses the extension there and removes it', {
  skip: existsSync(chromium.executablePath()) ? false : 'Install Playwright Chromium for extension workspace coverage',
  timeout: 60_000,
}, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lolly-extension-workspaces-'));
  const extension = join(directory, 'extension');
  await packChromeExtension({ outputDir: extension });
  const manifestPath = join(extension, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.host_permissions = ['http://127.0.0.1/*'];
  await writeFile(manifestPath, JSON.stringify(manifest));
  const server = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<main>Workspace fixture</main>'); });
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const context = await chromium.launchPersistentContext(join(directory, 'profile'), {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const lolly = await context.newPage();
    await lolly.goto(origin);
    assert.equal(await announced(lolly), false, 'an address nobody added gets nothing');

    const settings = await context.newPage();
    await settings.goto(`${new URL('workspaces.html', worker.url()).href}?origin=${encodeURIComponent(origin)}`);
    assert.equal(await settings.getByLabel('Workspace address').inputValue(), origin);
    await settings.getByRole('button', { name: 'Add workspace' }).click();
    await settings.getByText(`Added ${origin}.`).waitFor();
    if (process.env.LOLLY_SHOT) await settings.screenshot({ path: process.env.LOLLY_SHOT });

    await lolly.reload();
    assert.equal(await announced(lolly), true, 'the same page is announced to after a reload');
    const approvalOpened = context.waitForEvent('page');
    await lolly.evaluate(() => window.postMessage({ source: 'lolly-capture/page', type: 'capture', id: 'one', spec: { url: 'https://target.example.test/page' } }, location.origin));
    const approval = await approvalOpened;
    await approval.waitForFunction(() => !(document.getElementById('approve') as HTMLButtonElement).disabled);
    assert.equal(await approval.locator('#caller').textContent(), origin, 'the approval names the workspace that asked');
    await approval.close();

    await settings.getByRole('button', { name: `Remove ${origin}` }).click();
    await settings.getByText(`Removed ${origin}.`).waitFor();
    await lolly.reload();
    assert.equal(await announced(lolly), false, 'a removed address gets nothing again');
  } finally {
    await context.close();
    server.close();
    await rm(directory, { recursive: true, force: true });
  }
});
