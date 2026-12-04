// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 383 M5 (The page's face, D4a):
 * - A run asking for an unregistered family with no stand-in exports in PDF as a 300 DPI
 *   picture matching the page with deterministic invisible searchable text, and reports
 *   `{ asked, drawn, how: 'pictured', why: 'no-file', runs }`.
 * - The same run in SVG stays live `<text>` and reports
 *   `{ asked, drawn, how: 'live', why: 'no-file', runs }`.
 * - Registered faces and `standsInFor` stand-ins stay 100% vector with zero drift.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import {
  isUnregisteredAskedFace,
  shapedAdvanceDisagrees,
  shouldUsePageFaceForNoFile,
} from '../shells/web/src/bridge/export-page-face.ts';
import type { VectorFont } from '../shells/web/src/bridge/font-registry.ts';
import { createTextReport, textReportLines, textReportMissingFiles } from '../engine/src/export-text-report.ts';
import { recordTextEmission } from '../packages/node-shell/src/text-report-emission.ts';

const run = promisify(execFile);
const REPO = fileURLToPath(new URL('../', import.meta.url));
const BRIDGE = join(REPO, 'shells/web/src/bridge');
const OUTFIT_TTF = join(REPO, 'shells/web/public/fonts/Outfit[wght].ttf');
const HB_WASM = join(REPO, 'node_modules/harfbuzzjs/dist/harfbuzz.wasm');

// ── pure unit tests ──────────────────────────────────────────────────────────

test('isUnregisteredAskedFace never flags registered faces, stand-ins, generics or glyph fallbacks', () => {
  const outfit: VectorFont = { url: '/fonts/Outfit[wght].ttf', face: { family: 'Outfit', weight: '100 900', style: 'normal', source: 'platform' } };
  const suse: VectorFont = { url: '/fonts/SUSE[wght].ttf', face: { family: 'SUSE', weight: '100 900', style: 'normal', source: 'platform' } };
  const standIn: VectorFont = { url: '/fonts/Harbour.ttf', standIn: 'Harbour Sans', face: { family: 'Arial', weight: '400', style: 'normal', source: 'catalog' } };
  const glyphFallback: VectorFont = { url: '/fonts/Arabic.ttf', reportWhy: 'no-glyph', face: { family: 'Arabic', weight: '400', style: 'normal', source: 'catalog' } };

  assert.equal(isUnregisteredAskedFace('Outfit, sans-serif', outfit), false);
  assert.equal(isUnregisteredAskedFace('SUSE, sans-serif', suse), false);
  assert.equal(isUnregisteredAskedFace('Arial, sans-serif', standIn), false);
  assert.equal(isUnregisteredAskedFace('sans-serif', suse), false);
  assert.equal(isUnregisteredAskedFace('monospace', suse), false);
  assert.equal(isUnregisteredAskedFace('Outfit, Arabic', glyphFallback), false);
  assert.equal(isUnregisteredAskedFace('Inter, sans-serif', { url: 'lolly-font:%7B%22family%22%3A%22Inter%22%7D' }), false);

  assert.equal(isUnregisteredAskedFace("'No Such Family', serif", null), true);
  assert.equal(isUnregisteredAskedFace('Georgia, Outfit', { ...outfit, reportWhy: 'no-file' }), true);
  assert.equal(isUnregisteredAskedFace('Courier New, sans-serif', suse), true);
});

test('shapedAdvanceDisagrees ignores small rounding drift and catches substituted faces', () => {
  assert.equal(shapedAdvanceDisagrees(180, 181.5, 24), false);
  assert.equal(shapedAdvanceDisagrees(180, 185, 24), false);
  assert.equal(shapedAdvanceDisagrees(0, 100, 24), false);
  assert.equal(shapedAdvanceDisagrees(100, 0, 24), false);
  assert.equal(shapedAdvanceDisagrees(160, 210, 24), true);
  assert.equal(shapedAdvanceDisagrees(210, 160, 24), true);
});

test('shouldUsePageFaceForNoFile enforces D4a while keeping registered faces and stand-ins vector', () => {
  const outfit: VectorFont = { url: '/fonts/Outfit[wght].ttf', face: { family: 'Outfit', weight: '100 900', style: 'normal', source: 'platform' } };
  const standIn: VectorFont = { url: '/fonts/Harbour.ttf', standIn: 'Harbour Sans', face: { family: 'Arial', weight: '400', style: 'normal', source: 'catalog' } };
  const fallback: VectorFont = { ...outfit, reportWhy: 'no-file' };

  assert.equal(shouldUsePageFaceForNoFile('Outfit', outfit, 120, 240, 24), false, 'registered face stays vector');
  assert.equal(shouldUsePageFaceForNoFile('Arial', standIn, 120, 240, 24), false, 'declared stand-in stays vector');
  assert.equal(shouldUsePageFaceForNoFile("'No Such Family', serif", null, null, 180, 24), true, 'missing file with no fallback uses page face');
  assert.equal(shouldUsePageFaceForNoFile('Absent, Outfit', fallback, 180, 181, 24), false, 'matching fallback advance stays vector');
  assert.equal(shouldUsePageFaceForNoFile('Courier New, Outfit', fallback, 160, 220, 24), true, 'disagreeing fallback advance uses page face');
});

test('recordTextEmission records no-file why on pictured and live D4a runs', () => {
  const pdfSink = createTextReport('embed');
  recordTextEmission(pdfSink, "'No Such Family', serif", 'pictured', { reportWhy: 'no-file' });
  const pdfReport = pdfSink.report();
  assert.deepEqual(pdfReport.faces, [
    { asked: 'No Such Family', drawn: 'No Such Family', how: 'pictured', why: 'no-file', runs: 1 },
  ]);
  assert.deepEqual(textReportMissingFiles(pdfReport).map((f) => f.asked), ['No Such Family']);
  assert.deepEqual(textReportLines(pdfReport), [
    'No Such Family has no font file in this design system. 1 line was drawn as a picture.',
  ]);

  const svgSink = createTextReport('outline');
  recordTextEmission(svgSink, "'No Such Family', serif", 'live', { reportWhy: 'no-file' });
  const svgReport = svgSink.report();
  assert.deepEqual(svgReport.faces, [
    { asked: 'No Such Family', drawn: 'No Such Family', how: 'live', why: 'no-file', runs: 1 },
  ]);
  assert.deepEqual(textReportMissingFiles(svgReport).map((f) => f.asked), ['No Such Family']);
  assert.deepEqual(textReportLines(svgReport), [
    'No Such Family has no font file in this design system. 1 line was kept as live text.',
  ]);
});

// ── browser + Poppler end-to-end tests ───────────────────────────────────────

async function have(bin: string): Promise<boolean> {
  try { await run('which', [bin]); return true; } catch { return false; }
}

async function chromiumOrSkip(): Promise<{ chromium: any } | string> {
  if (!existsSync(OUTFIT_TTF)) return `missing ${OUTFIT_TTF}`;
  if (!existsSync(HB_WASM)) return 'harfbuzzjs wasm not installed';
  let chromium: any;
  try { ({ chromium } = await import('playwright')); } catch { return 'playwright not installed'; }
  try {
    const p = chromium.executablePath();
    if (!p || !existsSync(p)) return 'no Chromium installed';
  } catch { return 'no Chromium installed'; }
  return { chromium };
}

const browser = await chromiumOrSkip();
const SKIP = typeof browser === 'string'
  ? browser
  : !(await have('pdftoppm')) || !(await have('pdftotext'))
    ? 'no poppler binaries (needs pdftoppm and pdftotext)'
    : false;

let bundleCache: string | null = null;
async function bundle(): Promise<string> {
  if (bundleCache) return bundleCache;
  const { build } = await import('esbuild');
  const out = await build({
    stdin: {
      contents: `import { createExportAPI } from ${JSON.stringify(join(BRIDGE, 'export.ts'))};
                 import { createTextAPI } from ${JSON.stringify(join(BRIDGE, 'text.ts'))};
                 window.__setup = () => window.__api = createExportAPI({ text: createTextAPI(), log: () => {} });`,
      resolveDir: BRIDGE,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'esnext',
    logLevel: 'silent',
    loader: { '.css': 'empty' },
    plugins: [{
      name: 'stub-node-module',
      setup(b: any) {
        b.onResolve({ filter: /^module$/ }, () => ({ path: 'module', namespace: 'stub-node-module' }));
        b.onLoad({ filter: /.*/, namespace: 'stub-node-module' }, () => ({
          contents: 'export function createRequire(){ return () => ({}); }\nexport default { createRequire };',
          loader: 'js',
        }));
      },
    }],
  });
  bundleCache = out.outputFiles[0]!.text;
  return bundleCache;
}

const FONT_CSS = `@font-face{font-family:Outfit;src:url('/fonts/Outfit[wght].ttf') format('truetype');font-weight:100 900}`;

let shared: any = null;
async function page(): Promise<any> {
  const { chromium } = browser as { chromium: any };
  if (!shared) {
    shared = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] });
    shared.__page = await shared.newPage({ viewport: { width: 700, height: 300 } });
    await shared.__page.route('**/*', async (route: any) => {
      const p = decodeURIComponent(new URL(route.request().url()).pathname);
      if (p === '/fonts/Outfit[wght].ttf') return route.fulfill({ contentType: 'font/ttf', body: readFileSync(OUTFIT_TTF) });
      if (p.endsWith('.wasm')) return route.fulfill({ contentType: 'application/wasm', body: readFileSync(HB_WASM) });
      if (p === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body></body>' });
      return route.fulfill({ status: 404, body: '' });
    });
    await shared.__page.goto('http://localhost/');
  }
  return shared.__page;
}
test.after(async () => { if (shared) await shared.close(); });

async function renderBoth(inner: string, pdfOpts: Record<string, unknown> = {}) {
  const pg = await page();
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>${FONT_CSS}</style><body style="margin:0">`
    + `<div id="root" style="position:relative;width:600px;height:120px;background:#fff">${inner}</div></body>`);
  await pg.evaluate(async () => { await Promise.all([...(document as any).fonts].map((f: any) => f.load().catch(() => {}))); });
  await pg.addScriptTag({ content: await bundle(), type: 'module' });
  await pg.waitForFunction(() => !!(window as any).__setup);
  const screen: Buffer = await pg.locator('#root').screenshot();
  const out = await pg.evaluate(async (opts: Record<string, unknown>) => {
    const w = window as any;
    const api = w.__setup();
    const root = document.getElementById('root')!;
    const pdfReports: any[] = [];
    const svgReports: any[] = [];
    const pdfBlob = await api.render(root, 'pdf', { c2pa: false, imprint: false, onTextReport: (r: any) => pdfReports.push(r), ...opts });
    const svgBlob = await api.render(root, 'svg', { convertPaths: true, c2pa: false, imprint: false, onTextReport: (r: any) => svgReports.push(r) });
    const buf = new Uint8Array(await pdfBlob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { pdfB64: btoa(s), pdfReport: pdfReports[0], svg: await svgBlob.text(), svgReport: svgReports[0] };
  }, pdfOpts);

  const bytes = Buffer.from(out.pdfB64, 'base64');
  const dir = await mkdtemp(join(tmpdir(), 'lolly-page-face-'));
  try {
    const file = join(dir, 'out.pdf');
    await writeFile(file, bytes);
    const { stdout: text } = await run('pdftotext', ['-layout', file, '-']);
    await run('pdftoppm', ['-png', '-singlefile', '-r', '96', file, join(dir, 'page')]);
    const png = await readFile(join(dir, 'page.png'));
    const { stdout: list } = await run('pdfimages', ['-list', file]).catch(() => ({ stdout: '' }));
    const images = list.split('\n').filter((l) => /^\s*\d+\s+\d+\s+image\b/.test(l)).length;
    const agreement: number = await pg.evaluate(async ([a, b]: string[]) => {
      const mask = async (data: string) => {
        const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const c = new OffscreenCanvas(im.width, im.height);
        const g = c.getContext('2d')!;
        g.fillStyle = '#fff'; g.fillRect(0, 0, im.width, im.height);
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, im.width, im.height).data;
        const m = new Uint8Array(im.width * im.height);
        for (let i = 0; i < m.length; i++) m[i] = (d[i * 4]! + d[i * 4 + 1]! + d[i * 4 + 2]!) < 384 ? 1 : 0;
        return { m, w: im.width, h: im.height };
      };
      const A = await mask(a!), B = await mask(b!);
      const covered = (p: typeof A, q: typeof A) => {
        let ink = 0, hit = 0;
        for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
          if (!p.m[y * p.w + x]) continue;
          ink++;
          search: for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const yy = y + dy, xx = x + dx;
            if (yy >= 0 && yy < q.h && xx >= 0 && xx < q.w && q.m[yy * q.w + xx]) { hit++; break search; }
          }
        }
        return ink ? hit / ink : 1;
      };
      return Math.min(covered(A, B), covered(B, A));
    }, [screen.toString('base64'), png.toString('base64')]);
    return { bytes, text, images, agreement, pdfReport: out.pdfReport, svg: out.svg, svgReport: out.svgReport };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('unregistered family with no file exports as pictured+hiddenText in PDF and live <text> in SVG', { skip: SKIP }, async () => {
  const r = await renderBoth(`<p style="font-family:'No Such Family',serif;font-size:24px;margin:12px">Harbour timetable 09:30</p>`);
  assert.equal(r.images, 1, 'PDF must draw the no-file run as a 300 DPI picture');
  assert.match(r.text, /Harbour timetable 09:30/, 'PDF hidden text must remain searchable via pdftotext');
  assert.ok(r.agreement > 0.88, `PDF picture must match the page rendering, got ${(r.agreement * 100).toFixed(1)}%`);
  assert.equal(r.pdfReport.hiddenText, true);
  assert.deepEqual(r.pdfReport.faces, [
    { asked: 'No Such Family', drawn: 'No Such Family', how: 'pictured', why: 'no-file', runs: 1 },
  ]);

  assert.match(r.svg, /<text\b[^>]*>Harbour timetable 09:30<\/text>/, 'SVG must keep the no-file run as live <text>');
  assert.equal((r.svg.match(/<path\b/g) ?? []).length, 0, 'SVG must not outline the no-file run in a wrong face');
  assert.deepEqual(r.svgReport.faces, [
    { asked: 'No Such Family', drawn: 'No Such Family', how: 'live', why: 'no-file', runs: 1 },
  ]);
});

test('local system face whose advance disagrees with fallback Outfit uses page face in PDF and <text> in SVG', { skip: SKIP }, async () => {
  const r = await renderBoth(`<p style="font-family:'Courier New',Outfit;font-size:24px;margin:12px">iiiiii llllll 111111</p>`);
  assert.equal(r.images, 1, 'PDF must picture the run instead of outlining in mismatched Outfit');
  assert.match(r.text, /iiiiii llllll 111111/, 'PDF hidden text must extract via pdftotext');
  assert.ok(r.agreement > 0.88, `PDF picture must agree with the page, got ${(r.agreement * 100).toFixed(1)}%`);
  assert.deepEqual(r.pdfReport.faces, [
    { asked: 'Courier New', drawn: 'Courier New', how: 'pictured', why: 'no-file', runs: 1 },
  ]);

  assert.match(r.svg, /<text\b[^>]*>iiiiii llllll 111111<\/text>/, 'SVG must keep the mismatched run as live <text>');
  assert.equal((r.svg.match(/<path\b/g) ?? []).length, 0, 'SVG must not outline in mismatched fallback Outfit');
  assert.deepEqual(r.svgReport.faces, [
    { asked: 'Courier New', drawn: 'Courier New', how: 'live', why: 'no-file', runs: 1 },
  ]);
});

test('registered face stays 100% vector in PDF and SVG with zero picture fallback', { skip: SKIP }, async () => {
  const r = await renderBoth(`<p style="font-family:Outfit;font-size:24px;margin:12px">Harbour timetable 09:30</p>`);
  assert.equal(r.images, 0, 'registered face must stay 100% vector in PDF');
  assert.match(r.text, /Harbour timetable 09:30/, 'PDF words remain searchable');
  assert.ok(r.agreement > 0.93, `registered vector PDF must match the page, got ${(r.agreement * 100).toFixed(1)}%`);
  assert.equal(r.pdfReport.faces.length, 1);
  assert.equal(r.pdfReport.faces[0].asked, 'Outfit');
  assert.equal(r.pdfReport.faces[0].drawn, 'Outfit');
  assert.ok(r.pdfReport.faces[0].how === 'outlined' || r.pdfReport.faces[0].how === 'embedded');
  assert.equal(r.pdfReport.faces[0].why, undefined);

  assert.ok((r.svg.match(/<path\b/g) ?? []).length >= 1, 'registered face outlines in SVG');
  assert.equal((r.svg.match(/<text\b/g) ?? []).length, 0, 'registered face emits no <text> in SVG');
  assert.deepEqual(r.svgReport.faces, [
    { asked: 'Outfit', drawn: 'Outfit', how: 'outlined', runs: 1 },
  ]);
});
