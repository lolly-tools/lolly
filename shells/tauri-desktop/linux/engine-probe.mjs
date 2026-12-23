// SPDX-License-Identifier: MPL-2.0
/** Start the Linux app built with `linux-engine-probe` and check the window draws a tool with WebGPU. */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../../../package.json', import.meta.url))('playwright');

const [binary, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const app = spawn(binary, [], { stdio: 'inherit' });
let exited = null;
app.on('exit', (code, signal) => { exited = { code, signal }; });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const report = { errors: [] };
let failed = false;
try {
  let browser;
  for (let i = 0; i < 60 && !browser; i++) {
    if (exited) throw new Error(`the app closed before its window opened: ${JSON.stringify(exited)}`);
    browser = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null);
    if (!browser) await wait(1000);
  }
  if (!browser) throw new Error('no window after 60 seconds');
  const page = browser.contexts().flatMap((c) => c.pages())[0];
  if (!page) throw new Error('the app has no page');
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });
  await wait(8000);
  report.start = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter();
    const { vendor, architecture, device, description } = adapter?.info ?? {};
    return { address: location.href, agent: navigator.userAgent, webgpu: !!navigator.gpu, adapter: adapter ? { vendor, architecture, device, description } : null,
      bridge: '__TAURI_INTERNALS__' in window, text: document.body.innerText.slice(0, 300) };
  });
  await page.screenshot({ path: `${out}/start.png` });
  await page.evaluate(() => { location.hash = '#/tool/qr-code'; });
  await page.waitForSelector('#tool-canvas svg, #tool-content svg, .tool-canvas svg', { timeout: 45000 });
  await wait(2000);
  await page.screenshot({ path: `${out}/qr-code.png` });
  await page.evaluate(() => { location.hash = '#/tool/design'; });
  await wait(12000);
  await page.screenshot({ path: `${out}/design.png` });
  report.design = await page.evaluate(() => document.body.innerText.slice(0, 300));
  if (!report.start.adapter) throw new Error('the window has no WebGPU adapter');
} catch (error) {
  failed = true;
  report.failure = String(error);
} finally {
  report.exited = exited;
  writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  app.kill('SIGTERM');
}
process.exit(failed ? 1 : 0);
