// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Browser, BrowserType } from 'playwright';
import type { registerPackFonts, ensurePackFonts } from '../lib/register-pack-fonts.ts';
import type { brandFontFamilies } from '../lib/register-user-fonts.ts';
import type { resolveVectorFont } from './font-registry.ts';
import type { createTextAPI } from './text.ts';
import type { createExportAPI } from './export.ts';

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
  brandFontFamilies: typeof brandFontFamilies;
  resolveVectorFont: typeof resolveVectorFont;
  text: ReturnType<typeof createTextAPI>;
  exporter: ReturnType<typeof createExportAPI>;
}

const chromium = await chromiumOrSkip();
test('a same-origin fixture pack loads through CSS, exports PNG and outlines from the same font file', { skip: typeof chromium === 'string' ? chromium : false }, async t => {
  if (typeof chromium === 'string') return;
  let browser: Browser;
  try { browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] }); }
  catch (error) { t.skip(`Chromium could not start: ${String(error).split('\n')[0]}`); return; }
  try {
    const { build } = await import('esbuild');
    const entry = (path: string) => JSON.stringify(fileURLToPath(new URL(path, import.meta.url)));
    const bundle = await build({
      stdin: { contents: `
        import { registerPackFonts, ensurePackFonts } from ${entry('../lib/register-pack-fonts.ts')};
        import { brandFontFamilies } from ${entry('../lib/register-user-fonts.ts')};
        import { resolveVectorFont } from ${entry('./font-registry.ts')};
        import { createTextAPI } from ${entry('./text.ts')};
        import { createExportAPI } from ${entry('./export.ts')};
        const text = createTextAPI();
        Object.assign(window, { registerPackFonts, ensurePackFonts, brandFontFamilies, resolveVectorFont, text,
          exporter: createExportAPI({ text, log() {} }) });
      `, resolveDir: fileURLToPath(new URL('.', import.meta.url)), loader: 'ts' },
      bundle: true, write: false, format: 'esm', platform: 'browser', target: 'esnext', loader: { '.css': 'empty' }, logLevel: 'silent',
      plugins: [{ name: 'node-module', setup(builder) {
        builder.onResolve({ filter: /^module$/ }, () => ({ path: 'module', namespace: 'node-module' }));
        builder.onLoad({ filter: /.*/, namespace: 'node-module' }, () => ({ contents: 'export function createRequire(){ return () => ({}); } export default { createRequire };' }));
      } }],
    });
    const page = await browser.newPage();
    const bytes = readFileSync(fontPath);
    const fontRequests: string[] = [];
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/catalog/fonts/northwind.ttf') {
        fontRequests.push(route.request().resourceType());
        return route.fulfill({ contentType: 'font/ttf', body: bytes });
      }
      if (path.endsWith('.wasm')) return route.fulfill({ contentType: 'application/wasm', body: readFileSync(wasmPath) });
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
      return route.fulfill({ status: 404, body: '' });
    });
    await page.goto('http://localhost/');
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text, type: 'module' });
    await page.waitForFunction(() => 'registerPackFonts' in window);
    const row = {
      id: 'demo/font/northwind', type: 'font',
      formats: [{ format: 'ttf', url: '/catalog/fonts/northwind.ttf', checksum: `sha256-${createHash('sha256').update(bytes).digest('base64')}` }],
      meta: { family: 'Northwind', weight: '100 900', style: 'normal' },
    };
    await page.evaluate(row => (window as unknown as Harness).registerPackFonts([row]), row);
    assert.equal(fontRequests.length, 0, 'registration fetched no font bytes');
    assert.equal(await page.evaluate(() => document.head.querySelector('style[data-pack-fonts]')?.textContent),
      '@font-face{font-family:"Northwind";src:url("/catalog/fonts/northwind.ttf");font-weight:100 900;font-style:normal;font-display:swap}');
    assert.equal(await page.evaluate(() => [...document.fonts].find(face => face.family.replaceAll('"', '') === 'Northwind')?.status), 'unloaded');
    assert.deepEqual(await page.evaluate(() => (window as unknown as Harness).brandFontFamilies()), ['Northwind']);
    await page.evaluate(async () => {
      const h = window as unknown as Harness;
      const root = document.createElement('div');
      root.id = 'fixture';
      root.style.cssText = 'width:400px;height:80px;font:650 32px Northwind;background:white;color:black';
      root.textContent = 'Northwind Aa';
      document.body.append(root);
      await h.ensurePackFonts(root);
      await document.fonts.ready;
    });
    assert.deepEqual(fontRequests, ['font'], 'the browser loads the stylesheet face when text uses the family');
    assert.equal(await page.evaluate(() => document.fonts.check('650 32px Northwind', 'Northwind Aa')), true);
    const result = await page.evaluate(async () => {
      const h = window as unknown as Harness;
      const root = document.getElementById('fixture')!;
      const content = root.textContent ?? '';
      const resolved = await h.resolveVectorFont(getComputedStyle(root), content);
      if (!resolved) throw new Error('The pack face did not resolve');
      const reference = new FontFace('Reference', await (await fetch(resolved.url)).arrayBuffer(), { weight: '100 900' });
      await reference.load(); document.fonts.add(reference);
      const ink = (family: string): string => {
        const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 80;
        const ctx = canvas.getContext('2d')!; ctx.font = `650 32px ${family}`; ctx.fillText('Northwind Aa', 0, 40);
        return canvas.toDataURL();
      };
      const opts = { convertPaths: true, rasterFallback: false, watermark: false, imprint: false };
      const png = await h.exporter.render(root, 'png', opts);
      const svg = await (await h.exporter.render(root, 'svg', opts)).text();
      const shaped = await h.text.toPath({ text: content, fontUrl: resolved.url, fontSize: 32, variations: resolved.variations });
      return { family: resolved.face?.family, source: resolved.face?.source, file: resolved.face?.file, variations: resolved.variations,
        packInk: ink('Northwind'), referenceInk: ink('Reference'), fallbackInk: ink('monospace'),
        svg, shaped: shaped.d, notdef: shaped.notdef, pngType: png.type, pngSize: png.size };
    });
    assert.equal(result.family, 'Northwind');
    assert.equal(result.source, 'catalog');
    assert.equal(result.file, row.formats[0]!.url);
    assert.deepEqual(result.variations, ['wght=650']);
    assert.equal(result.packInk, result.referenceInk, 'the preview draws the actual pack file');
    assert.notEqual(result.packInk, result.fallbackInk, 'the fixture distinguishes a fallback font');
    assert.ok(result.shaped.length > 0);
    assert.ok(!result.notdef);
    assert.match(result.svg, /<path\b/);
    assert.doesNotMatch(result.svg, /<text\b/);
    assert.equal(result.pngType, 'image/png'); assert.ok(result.pngSize > 100);
    assert.equal(fontRequests.filter(type => type === 'font').length, 1);
    assert.ok(fontRequests.includes('fetch'), 'the vector path verifies its own byte fetch');
    await page.evaluate(() => (window as unknown as Harness).registerPackFonts([]));
    assert.deepEqual(await page.evaluate(() => (window as unknown as Harness).brandFontFamilies()), []);
    assert.equal(await page.evaluate(() => [...document.fonts].some(face => face.family.replaceAll('"', '') === 'Northwind')), false);
    assert.equal(await page.evaluate(() => document.querySelectorAll('style[data-pack-fonts]').length), 0);
  } finally { await browser.close(); }
});
