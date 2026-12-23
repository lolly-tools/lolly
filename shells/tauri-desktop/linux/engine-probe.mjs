// SPDX-License-Identifier: MPL-2.0
/**
 * Start the Linux app built with `linux-engine-probe` under several graphics settings, and
 * check the window draws tools with WebGPU. The machine's own Chrome runs first, so a
 * fault in the machine is told apart from a fault in the app.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(new URL('../../../package.json', import.meta.url))('playwright');

const [binary, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const soft = ['--use-webgpu-adapter=swiftshader'];
const SETTINGS = {
  plain: [],
  blocklist: [...soft, '--ignore-gpu-blocklist'],
};

async function look(browser, page) {
  const session = await browser.newBrowserCDPSession();
  const info = await session.send('SystemInfo.getInfo').catch((e) => ({ error: String(e) }));
  const seen = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter();
    const { vendor, architecture, device, description } = adapter?.info ?? {};
    return { address: location.href, api: !!navigator.gpu, adapter: adapter ? { vendor, architecture, device, description } : null };
  });
  return { ...seen, features: info.gpu?.featureStatus, gpus: info.gpu?.devices, problems: info.error };
}

async function chromeControl(args) {
  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--enable-unsafe-webgpu', ...args] });
  try {
    const page = await browser.newPage();
    await page.goto('http://localhost:9444/');
    return await look(browser, page);
  } finally { await browser.close(); }
}

async function start(name, args) {
  const home = mkdtempSync(join(tmpdir(), 'lolly-probe-'));
  const log = [];
  const app = spawn(binary, [], { detached: true, env: { ...process.env, LOLLY_ENGINE_SWITCHES: args.join(' '), HOME: home, XDG_CACHE_HOME: `${home}/cache`, XDG_CONFIG_HOME: `${home}/config`, XDG_DATA_HOME: `${home}/data` } });
  for (const stream of [app.stdout, app.stderr]) stream.on('data', (d) => log.push(String(d)));
  let exited = null;
  app.on('exit', (code, signal) => { exited = { code, signal }; });
  const report = { errors: [] };
  let browser;
  try {
    for (let i = 0; i < 40 && !browser && !exited; i++) {
      browser = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null);
      if (!browser) await wait(500);
    }
    if (!browser) throw new Error(`no window; exit ${JSON.stringify(exited)}`);
    const page = browser.contexts().flatMap((c) => c.pages())[0];
    page.on('pageerror', (e) => report.errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });
    await wait(5000);
    Object.assign(report, await look(browser, page));
    await page.screenshot({ path: `${out}/${name}-start.png` });
    if (report.adapter) {
      for (const tool of ['qr-code', 'design']) {
        await page.evaluate((id) => { location.hash = `#/tool/${id}`; }, tool);
        await page.getByText('Blank canvas', { exact: true }).first().click({ timeout: 15000 });
        await wait(6000);
        await page.screenshot({ path: `${out}/${name}-${tool}.png` });
        const text = await page.evaluate(() => document.body.innerText);
        if (/didn.t finish loading/.test(text)) throw new Error(`${tool} did not load`);
        if (!await page.locator('#tool-canvas, .tool-canvas').first().isVisible()) throw new Error(`${tool} has no canvas`);
      }
      report.drew = true;
    }
  } catch (error) { report.failure = String(error); }
  await browser?.close().catch(() => {});
  try { process.kill(-app.pid, 'SIGKILL'); } catch { /* already closed */ }
  await wait(1000);
  writeFileSync(`${out}/${name}.log`, log.join(''));
  return report;
}

const { createServer } = await import('node:http');
const server = createServer((_, res) => res.end('<!doctype html><title>control</title>')).listen(9444);
const results = {};
for (const [name, args] of Object.entries(SETTINGS)) {
  results[`chrome ${name}`] = await chromeControl(args).catch((e) => ({ failure: String(e).slice(0, 300) }));
  results[`lolly ${name}`] = await start(name, args);
}
server.close();
writeFileSync(`${out}/report.json`, JSON.stringify(results, null, 2));
for (const [name, r] of Object.entries(results)) console.log(name, JSON.stringify({ adapter: r.adapter, webgpu: r.features?.webgpu, drew: r.drew, failure: r.failure }));
process.exit(Object.entries(results).some(([name, r]) => name.startsWith('lolly') && r.drew) ? 0 : 1);
