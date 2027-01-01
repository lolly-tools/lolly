// SPDX-License-Identifier: MPL-2.0
/**
 * verify-tool-browser - Playwright companion to scripts/verify-tool.ts.
 *
 * Checks browser-layout invariants that the browser-free runner explicitly
 * leaves unverified: horizontal overflow across desktop/phone widths, copy-edit
 * framing drift (Pilot 3), long-German/CJK/RTL layout survival and console/page
 * errors. Uses the shared WebGPU launch args from packages/node-shell.
 *
 *   node scripts/verify-tool-browser.ts --base=http://localhost:5173
 *   node scripts/verify-tool-browser.ts --base=http://localhost:5173 --json
 */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { webGpuLaunchArgs } from '../packages/node-shell/src/webgpu-launch.ts';

export interface BrowserCheckResult {
  toolId: string;
  caseName: string;
  viewport: string;
  ok: boolean;
  overflowPx: number;
  consoleErrors: string[];
  canvasHeightPx: number | null;
}

export interface FramingDriftResult {
  toolId: string;
  shortHeightPx: number;
  longHeightPx: number;
  driftPct: number;
  ok: boolean;
}

export interface BrowserVerifyReport {
  baseUrl: string;
  results: BrowserCheckResult[];
  framingChecks: FramingDriftResult[];
  ok: boolean;
}

export function evaluateFramingDrift(
  toolId: string,
  shortHeightPx: number,
  longHeightPx: number,
  maxDriftPct = 5,
): FramingDriftResult {
  if (!(shortHeightPx > 0) || !(longHeightPx > 0)) {
    return { toolId, shortHeightPx, longHeightPx, driftPct: 0, ok: true };
  }
  const driftPct = Math.round((Math.abs(longHeightPx - shortHeightPx) / shortHeightPx) * 1000) / 10;
  return { toolId, shortHeightPx, longHeightPx, driftPct, ok: driftPct <= maxDriftPct };
}

const DEFAULT_CASES = [
  { toolId: 'qr-code', name: 'unicode-url', query: 'url=' + encodeURIComponent('https://example.org/café/日本語') },
  { toolId: 'quote-card', name: 'long-german', query: 'quote=' + encodeURIComponent('Donaudampfschifffahrtsgesellschaftskapitänsmütze und Qualitätssicherung') },
  { toolId: 'quote-card', name: 'rtl-arabic', query: 'quote=' + encodeURIComponent('نظام التصميم والجودة') },
  { toolId: 'chart', name: 'missing-vs-zero', query: 'd=' + encodeURIComponent('Quarter,Coffee,Tea\nQ1,42,0\nQ2,49,\nQ3,55,41') },
] as const;

export async function runBrowserVerify(baseUrl: string): Promise<BrowserVerifyReport> {
  const req = createRequire(import.meta.url);
  const { chromium } = req('playwright') as { chromium: { launch: (opts: { args: string[] }) => Promise<any> } };
  const browser = await chromium.launch({ args: webGpuLaunchArgs('auto') });
  const results: BrowserCheckResult[] = [];
  const framingChecks: FramingDriftResult[] = [];
  const cleanBase = baseUrl.replace(/\/+$/, '');

  try {
    const viewports = [
      { label: 'desktop', width: 1440, height: 900 },
      { label: 'phone', width: 430, height: 900 },
    ];
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      for (const c of DEFAULT_CASES) {
        const errors: string[] = [];
        const onPageErr = (e: Error) => errors.push(String(e));
        const onConsole = (m: { type: () => string; text: () => string }) => {
          if (m.type() === 'error') errors.push(m.text());
        };
        page.on('pageerror', onPageErr);
        page.on('console', onConsole);
        try {
          await page.goto(`${cleanBase}/#/tool/${c.toolId}?${c.query}`, { waitUntil: 'networkidle' });
          await page.waitForTimeout(1600);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(250);
          const metrics = await page.evaluate(() => {
            const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
            const canvas = document.querySelector('#tool-canvas svg, #tool-canvas .qc, #tool-canvas > *');
            const rect = canvas?.getBoundingClientRect();
            return { overflowPx: Math.round(overflowPx), canvasHeightPx: rect ? Math.round(rect.height) : null };
          });
          results.push({
            toolId: c.toolId,
            caseName: c.name,
            viewport: vp.label,
            ok: metrics.overflowPx <= 1 && errors.length === 0,
            overflowPx: metrics.overflowPx,
            consoleErrors: errors,
            canvasHeightPx: metrics.canvasHeightPx,
          });
        } finally {
          page.off('pageerror', onPageErr);
          page.off('console', onConsole);
        }
      }
      await page.close();
    }

    // Pilot 3 framing check on quote-card: short vs slightly longer copy at desktop.
    const fp = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const measureCanvas = async (quote: string): Promise<number> => {
      await fp.goto(`${cleanBase}/#/tool/quote-card?quote=${encodeURIComponent(quote)}`, { waitUntil: 'networkidle' });
      await fp.waitForTimeout(1400);
      await fp.keyboard.press('Escape');
      return fp.evaluate(() => {
        const el = document.querySelector('#tool-canvas .qc, #tool-canvas > *');
        return el ? Math.round(el.getBoundingClientRect().height) : 0;
      });
    };
    const shortH = await measureCanvas('Welcome aboard.');
    const longH = await measureCanvas('Welcome aboard - glad to have you with the team today.');
    framingChecks.push(evaluateFramingDrift('quote-card', shortH, longH, 5));
    await fp.close();
  } finally {
    await browser.close();
  }

  return {
    baseUrl: cleanBase,
    results,
    framingChecks,
    ok: results.every((r) => r.ok) && framingChecks.every((f) => f.ok),
  };
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  const asJson = argv.includes('--json');
  const baseFlag = argv.find((a) => a.startsWith('--base='));
  const baseUrl = baseFlag ? baseFlag.slice('--base='.length) : 'http://localhost:5173';
  const report = await runBrowserVerify(baseUrl);
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const r of report.results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.toolId}/${r.caseName} [${r.viewport}] overflow=${r.overflowPx}px errors=${r.consoleErrors.length}`);
    }
    for (const f of report.framingChecks) {
      console.log(`${f.ok ? 'PASS' : 'FAIL'} framing ${f.toolId}: short=${f.shortHeightPx}px long=${f.longHeightPx}px drift=${f.driftPct}%`);
    }
  }
  return report.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => { process.exitCode = code; });
}
