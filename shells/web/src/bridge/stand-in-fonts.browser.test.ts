// SPDX-License-Identifier: MPL-2.0
// Plan 376 M5: a family with no font file draws the stand-in a font row gives, and the
// preview, a PNG and a PDF agree. Harbour Sans is an invented face: the platform Outfit
// file under another name, given as the stand-in for Arial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, BrowserType } from 'playwright';
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import type { registerPackFonts, ensurePackFonts } from '../lib/register-pack-fonts.ts';
import type { resolveVectorFont } from './font-registry.ts';
import type { createTextAPI } from './text.ts';
import type { createExportAPI } from './export.ts';
import type { _setExportNoticeSink } from './export-notice.ts';

const fontPath = fileURLToPath(new URL('../../public/fonts/Outfit[wght].ttf', import.meta.url));
const wasmPath = fileURLToPath(new URL('../../../../node_modules/harfbuzzjs/dist/harfbuzz.wasm', import.meta.url));

async function chromiumOrSkip(): Promise<BrowserType | string> {
  if (!existsSync(fontPath) || !existsSync(wasmPath)) return 'fixture font or HarfBuzz WASM missing';
  try {
    const { chromium } = await import('playwright');
    return existsSync(chromium.executablePath()) ? chromium : 'no Chromium (pnpm exec playwright install chromium)';
  } catch { return 'playwright not installed'; }
}

interface Harness {
  registerPackFonts: typeof registerPackFonts;
  ensurePackFonts: typeof ensurePackFonts;
  resolveVectorFont: typeof resolveVectorFont;
  setNoticeSink: typeof _setExportNoticeSink;
  text: ReturnType<typeof createTextAPI>;
  exporter: ReturnType<typeof createExportAPI>;
}

/** The shell modules the tests drive, bundled once for the page. */
let bundled: Promise<{ outputFiles: Array<{ text: string }> }> | undefined;
function harnessBundle(): Promise<{ outputFiles: Array<{ text: string }> }> {
  bundled ??= (async () => {
    const { build } = await import('esbuild');
    const entry = (path: string) => JSON.stringify(fileURLToPath(new URL(path, import.meta.url)));
    const bundle = await build({
      stdin: { contents: `
        import { registerPackFonts, ensurePackFonts } from ${entry('../lib/register-pack-fonts.ts')};
        import { resolveVectorFont } from ${entry('./font-registry.ts')};
        import { _setExportNoticeSink } from ${entry('./export-notice.ts')};
        import { createTextAPI } from ${entry('./text.ts')};
        import { createExportAPI } from ${entry('./export.ts')};
        const text = createTextAPI();
        Object.assign(window, { registerPackFonts, ensurePackFonts, resolveVectorFont, setNoticeSink: _setExportNoticeSink, text,
          exporter: createExportAPI({ text, log() {} }) });
      `, resolveDir: fileURLToPath(new URL('.', import.meta.url)), loader: 'ts' },
      bundle: true, write: false, format: 'esm', platform: 'browser', target: 'esnext', loader: { '.css': 'empty' }, logLevel: 'silent',
      plugins: [{ name: 'node-module', setup(builder) {
        builder.onResolve({ filter: /^module$/ }, () => ({ path: 'module', namespace: 'node-module' }));
        builder.onLoad({ filter: /.*/, namespace: 'node-module' }, () => ({ contents: 'export function createRequire(){ return () => ({}); } export default { createRequire };' }));
      } }],
    });
    return bundle;
  })();
  return bundled;
}

const chromium = await chromiumOrSkip();
test('a family with no file draws its stand-in in the preview, the PNG and the PDF, with one notice each', { skip: typeof chromium === 'string' ? chromium : false }, async t => {
  if (typeof chromium === 'string') return;
  let browser: Browser;
  try { browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] }); }
  catch (error) { t.skip(`Chromium could not start: ${String(error).split('\n')[0]}`); return; }
  try {
    const bundle = await harnessBundle();
    const page = await browser.newPage();
    const bytes = readFileSync(fontPath);
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/catalog/fonts/harbour.ttf') return route.fulfill({ contentType: 'font/ttf', body: bytes });
      if (path.endsWith('.wasm')) return route.fulfill({ contentType: 'application/wasm', body: readFileSync(wasmPath) });
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
      return route.fulfill({ status: 404, body: '' });
    });
    await page.goto('http://localhost/');
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text, type: 'module' });
    await page.waitForFunction(() => 'registerPackFonts' in window);
    const row = {
      id: 'demo/font/harbour-sans', type: 'font',
      formats: [{ format: 'ttf', url: '/catalog/fonts/harbour.ttf', checksum: `sha256-${createHash('sha256').update(bytes).digest('base64')}` }],
      meta: { family: 'Harbour Sans', weight: '100 900', style: 'normal', standsInFor: ['Arial'] },
    };
    await page.evaluate(row => (window as unknown as Harness).registerPackFonts([row]), row);
    assert.match(await page.evaluate(() => document.head.querySelector('style[data-pack-fonts]')?.textContent ?? ''),
      /@font-face\{font-family:"Arial";src:url\("\/catalog\/fonts\/harbour\.ttf"\);font-weight:100 900;font-style:normal;font-display:swap\}/);

    const result = await page.evaluate(async () => {
      const h = window as unknown as Harness;
      const notices: string[] = [];
      h.setNoticeSink(line => notices.push(line));
      const make = (id: string, family: string): HTMLElement => {
        const root = document.createElement('div');
        root.id = id;
        root.style.cssText = `width:400px;height:80px;font:650 32px ${family};background:white;color:black`;
        root.textContent = 'Harbour Aa';
        document.body.append(root);
        return root;
      };
      const arial = make('arial', 'Arial');
      const own = make('own', '"Harbour Sans"');
      const machine = make('machine', 'monospace');
      await h.ensurePackFonts(arial);
      await document.fonts.load('650 32px Arial', 'Harbour Aa');
      await document.fonts.load('650 32px "Harbour Sans"', 'Harbour Aa');
      await document.fonts.ready;
      const reference = new FontFace('Reference', await (await fetch('/catalog/fonts/harbour.ttf')).arrayBuffer(), { weight: '100 900' });
      await reference.load(); document.fonts.add(reference);
      const ink = (family: string): string => {
        const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 80;
        const ctx = canvas.getContext('2d')!; ctx.font = `650 32px ${family}`; ctx.fillText('Harbour Aa', 0, 40);
        return canvas.toDataURL();
      };
      const pixels = async (blob: Blob): Promise<string> => {
        const image = await createImageBitmap(blob);
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
        canvas.getContext('2d')!.drawImage(image, 0, 0);
        return canvas.toDataURL();
      };
      const opts = { convertPaths: true, rasterFallback: false, watermark: false, imprint: false };
      const png = await pixels(await h.exporter.render(arial, 'png', opts));
      const ownPng = await pixels(await h.exporter.render(own, 'png', opts));
      const machinePng = await pixels(await h.exporter.render(machine, 'png', opts));
      const pngNotices = notices.splice(0);
      let report: ExportTextReport | undefined;
      const pdf = await h.exporter.render(arial, 'pdf', { ...opts, onTextReport: (r: ExportTextReport) => { report = r; } });
      const pdfNotices = notices.splice(0);
      const resolved = await h.resolveVectorFont(getComputedStyle(arial), 'Harbour Aa');
      const outline = resolved && await h.text.toPath({ text: 'Harbour Aa', fontUrl: resolved.url, fontSize: 32, variations: resolved.variations });
      const referenceOutline = await h.text.toPath({ text: 'Harbour Aa', fontUrl: '/catalog/fonts/harbour.ttf', fontSize: 32, variations: ['wght=650'] });
      return {
        preview: ink('Arial'), referenceInk: ink('Reference'), machineInk: ink('monospace'),
        png, ownPng, machinePng, pngNotices, pdfNotices, pdfType: pdf.type, pdfSize: pdf.size, report,
        standIn: resolved?.standIn, file: resolved?.face?.file, sameOutline: outline?.d === referenceOutline.d, notdef: outline?.notdef ?? 0,
      };
    });
    assert.equal(result.preview, result.referenceInk, 'the preview draws Arial with the stand-in file');
    assert.notEqual(result.preview, result.machineInk, 'the fixture tells a machine face apart');
    assert.equal(result.png, result.ownPng, 'the PNG draws Arial with the same letters as the stand-in under its own name');
    assert.notEqual(result.png, result.machinePng);
    assert.deepEqual(result.pngNotices, ['Arial is drawn with Harbour Sans, the stand-in this design system gives.'], 'one notice for the PNG of the Arial text');
    assert.equal(result.standIn, 'Harbour Sans');
    assert.equal(result.file, row.formats[0]!.url);
    assert.ok(result.sameOutline, 'the PDF outlines from the stand-in file');
    assert.equal(result.notdef, 0);
    assert.equal(result.pdfType, 'application/pdf'); assert.ok(result.pdfSize > 500);
    assert.deepEqual(result.report?.faces.map(f => [f.asked, f.drawn, f.how]), [['Arial', 'Harbour Sans', 'outlined']]);
    assert.deepEqual(result.pdfNotices, ['Arial is drawn with Harbour Sans, the stand-in this design system gives.'], 'one notice for the PDF');
  } finally { await browser.close(); }
});

// The ten shared stand-in files are fetched only when a document asks for a family they
// stand in for, on the same-origin route and on the bytes route (desktop app, connected
// instance, loaded pack, hosted system).
const STAND_INS = JSON.parse(readFileSync(new URL('../../../../community/stand-in-fonts/index.json', import.meta.url), 'utf8')) as { assets: Array<{ formats: Array<{ url: string }> }> };
const standInDir = fileURLToPath(new URL('../../../../community/stand-in-fonts/', import.meta.url));
for (const route of ['same-origin', 'bytes'] as const) {
  test(`shared stand-in files are fetched on first use only (${route} route)`, { skip: typeof chromium === 'string' ? chromium : false }, async t => {
    if (typeof chromium === 'string') return;
    let browser: Browser;
    try { browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] }); }
    catch (error) { t.skip(`Chromium could not start: ${String(error).split('\n')[0]}`); return; }
    try {
      const bundle = await harnessBundle();
      const page = await browser.newPage();
      const fetched: string[] = [];
      const origin = route === 'bytes' ? 'https://instance.invalid' : 'http://localhost';
      await page.route('**/*', async request => {
        const url = new URL(request.request().url());
        if (url.pathname.startsWith('/catalog/packs/stand-in-fonts/')) {
          const name = url.pathname.split('/').pop()!;
          fetched.push(name);
          return request.fulfill({ contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(join(standInDir, name)) });
        }
        if (url.pathname.endsWith('.wasm')) return request.fulfill({ contentType: 'application/wasm', body: readFileSync(wasmPath) });
        if (url.pathname === '/') return request.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
        return request.fulfill({ status: 404, body: '' });
      });
      await page.goto('http://localhost/');
      await page.addScriptTag({ content: bundle.outputFiles[0]!.text, type: 'module' });
      await page.waitForFunction(() => 'registerPackFonts' in window);
      const rows = STAND_INS.assets.map(row => ({ ...row, formats: row.formats.map(file => ({ ...file, url: route === 'bytes' ? origin + file.url : file.url })) }));
      await page.evaluate(rows => (window as unknown as Harness).registerPackFonts(rows), rows);
      const show = async (family: string): Promise<void> => {
        await page.evaluate(async family => {
          const h = window as unknown as Harness;
          const root = document.createElement('div');
          root.style.cssText = `font:400 32px ${family};color:black`;
          root.textContent = 'Harbour Shire Water';
          document.body.append(root);
          await document.fonts.load(`400 32px ${family}`, 'Harbour').catch(() => []);
          await document.fonts.ready;
          await new Promise(resolve => setTimeout(resolve, 50));
          await h.ensurePackFonts(root);
          await document.fonts.ready;
        }, family);
      };
      await show('"Harbour Sans", Georgia, serif');
      await show('monospace');
      assert.deepEqual(fetched, [], 'a document with none of the four families fetches no stand-in file');
      await show('Arial');
      assert.deepEqual(fetched, ['arimo.woff2'], 'Arial upright fetches only the upright Arimo file');
      const drawn = await page.evaluate(async () => {
        const reference = new FontFace('Reference', await (await fetch('/catalog/packs/stand-in-fonts/arimo.woff2')).arrayBuffer(), { weight: '400 700' });
        await reference.load(); document.fonts.add(reference);
        const ink = (family: string): string => {
          const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 60;
          const ctx = canvas.getContext('2d')!; ctx.font = `400 32px ${family}`; ctx.fillText('Harbour Aa', 0, 40);
          return canvas.toDataURL();
        };
        return { arial: ink('Arial'), reference: ink('Reference') };
      });
      assert.equal(drawn.arial, drawn.reference, 'the preview draws Arial with Arimo');
      if (route === 'same-origin') {
        const notices = await page.evaluate(async () => {
          const h = window as unknown as Harness;
          const lines: string[] = [];
          h.setNoticeSink(line => lines.push(line));
          const root = document.createElement('div');
          root.style.cssText = 'width:400px;height:60px;font:400 32px Arial;background:white;color:black';
          root.textContent = 'Harbour';
          document.body.append(root);
          await h.exporter.render(root, 'png', { watermark: false, imprint: false });
          return lines;
        });
        assert.deepEqual(notices, ['Arial is drawn with Arimo, a stand-in Lolly supplies.']);
      }
    } finally { await browser.close(); }
  });
}
