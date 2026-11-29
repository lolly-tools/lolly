// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PDFDocument, PDFName } from 'pdf-lib';
import ts from 'typescript';
import { analyseIsolation } from '../../../scripts/tool-isolation.ts';
import { loadPdfDocument, NODE_PDF_IMAGE_CODEC } from '../src/pdf-read.ts';
import { makeHandle } from '../src/pdf-unpack.ts';

const fixture = (name: string): Uint8Array => readFileSync(new URL(`../../../tests/fixtures/${name}`, import.meta.url));
const open = async (name: string) => makeHandle(await loadPdfDocument(fixture(name)), NODE_PDF_IMAGE_CODEC);

test('the shared handle reads the existing editable PDF with the Node codec', async () => {
  const handle = await open('rebrand-pdf/editable.pdf');
  assert.equal(handle.pageCount, 3);
  assert.deepEqual(handle.listFonts!(), [], 'the fixture uses unembedded base-14 fonts');
  const text = handle.pageToText!(0);
  assert.equal(text.scanned, false);
  assert.deepEqual((text.lines ?? []).map(line => line.text), [
    'ACME QUARTERLY REVIEW',
    'Revenue growth',
    'Body line one at sixteen points',
    'Second line holds a coloured run inside it',
    'A smaller note at eleven points',
    'Confidential - ACME Corp 1',
  ]);
  assert.equal(text.blocks[1]!.bold, true);
  assert.equal(text.blocks[1]!.size, 28);
  assert.strictEqual(handle.pageToText!(0), text, 'text remains cached');
  const marks = await handle.listVectors!();
  assert.equal(marks.length, 1, 'the repeated mark is listed once');
  assert.deepEqual(marks.map(({ svg: _svg, ...facts }) => facts), [{
    width: 58, height: 32, page: 0, shapes: 2,
    fills: ['#1f4e79', '#d65a28'], reason: 'curved shapes',
  }]);
  assert.match(marks[0]!.svg, /^<svg[^>]*viewBox="[\d. ]+"/);
  assert.deepEqual(await handle.listVectors!({ maxPages: 0 }), []);
  const page = await handle.pageToSvg(0);
  assert.equal(page.width, 720);
  assert.equal(page.height, 405);
  assert.equal(page.elementCount, 15);
  assert.match(page.svg, /data:image\/png;base64,/);
  assert.strictEqual(await handle.pageToSvg(0), page, 'page SVG remains cached');
  const images = await handle.listImages!();
  assert.equal(images.skipped, 0);
  assert.deepEqual(images.skippedFilters, []);
  assert.deepEqual(images.images.map(({ bytes: _bytes, ...facts }) => facts), [
    { mime: 'image/png', width: 120, height: 68, colorSpace: 'DeviceRGB', page: 0 },
    { mime: 'image/png', width: 120, height: 68, colorSpace: 'DeviceRGB', page: 1 },
  ]);
  const pixels = await NODE_PDF_IMAGE_CODEC.decode!(images.images[0]!.bytes, 'image/png');
  assert.equal(pixels?.width, 120);
  assert.equal(pixels?.height, 68);
  assert.equal(pixels?.data[3], 255);
  assert.equal((await handle.listImages!({ max: 1 })).images.length, 1);
  assert.deepEqual(handle.findHiddenText!({ maxPages: 0 }), { findings: [], scanned: 0 });
});

test('the existing flattened PDF stays a three-page scan with no fonts, marks or text', async () => {
  const handle = await open('rebrand/flattened.pdf');
  assert.equal(handle.pageCount, 3);
  assert.deepEqual(handle.listFonts!(), []);
  assert.deepEqual(await handle.listVectors!(), []);
  for (let index = 0; index < handle.pageCount; index++) {
    assert.equal(handle.pageToText!(index).scanned, true);
    assert.equal(handle.pageToText!(index).text, '');
    const page = await handle.pageToSvg(index);
    assert.equal(page.elementCount, 1);
    assert.match(page.svg, /data:image\/(png|jpeg);base64,/);
  }
});

test('font programs keep their bytes, subset facts and embedding permissions', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  const bytes = readFileSync(new URL('../../../shells/web/public/fonts/Outfit[wght].ttf', import.meta.url));
  const ctx = doc.context;
  const program = ctx.register(ctx.flateStream(bytes));
  for (const name of ['ABCDEF+LollySans', 'GHIJKL+LollySans']) {
    ctx.register(ctx.obj({ Type: 'FontDescriptor', FontName: name, FontFile2: program }));
  }
  ctx.register(ctx.obj({ Type: 'FontDescriptor', FontName: 'Broken', FontFile2: 42 }));
  const handle = makeHandle(await loadPdfDocument(await doc.save()), NODE_PDF_IMAGE_CODEC);
  const fonts = handle.listFonts!();
  assert.equal(fonts.length, 1, 'shared font streams are deduplicated, malformed streams skipped');
  assert.deepEqual(fonts[0], {
    name: 'ABCDEF+LollySans', family: 'LollySans', ext: 'ttf', bytes: new Uint8Array(bytes),
    subset: true, installable: true,
    embedding: { permission: 'installable', noSubsetting: false, bitmapOnly: false, fsType: 0 },
  });
});

test('only embedded attachment bytes are returned; linked resources stay untouched', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  await doc.attach(new TextEncoder().encode('Lolly Demo notes'), 'notes.txt', { mimeType: 'text/plain' });
  const ctx = doc.context;
  doc.catalog.set(PDFName.of('AF'), ctx.obj([
    ctx.register(ctx.obj({ Type: 'Filespec', F: 'https://example.invalid/linked.txt', FS: 'URL' })),
  ]));
  const handle = makeHandle(await loadPdfDocument(await doc.save()), NODE_PDF_IMAGE_CODEC);
  assert.deepEqual(handle.listAttachments!(), [{
    name: 'notes.txt', mime: 'text/plain', bytes: new TextEncoder().encode('Lolly Demo notes'),
  }]);
});

test('function-based fills use the supplied codec and retain the raster opt-out', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([64, 64]);
  const ctx = doc.context;
  const fn = ctx.register(ctx.flateStream('{ dup mul exch dup mul add 2 div }', {
    FunctionType: 4, Domain: [0, 1, 0, 1], Range: [0, 1],
  }));
  const shading = ctx.register(ctx.obj({
    ShadingType: 1, ColorSpace: 'DeviceGray', Domain: [0, 1, 0, 1],
    Matrix: [64, 0, 0, 64, 0, 0], Function: fn,
  }));
  page.node.set(PDFName.of('Resources'), ctx.obj({ Shading: { S: shading } }));
  page.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream('0 0 64 64 re W n /S sh')));
  let encoded = 0;
  const codec = {
    ...NODE_PDF_IMAGE_CODEC,
    encodePng: async (pixels: Parameters<typeof NODE_PDF_IMAGE_CODEC.encodePng>[0]) => {
      encoded++;
      assert.equal(pixels.width, 64);
      assert.equal(pixels.height, 64);
      return NODE_PDF_IMAGE_CODEC.encodePng(pixels);
    },
  };
  const native = await makeHandle(doc, codec).pageToSvg(0);
  assert.equal(encoded, 1);
  assert.match(native.svg, /<pattern.*data:image\/png;base64,/);
  const flat = await makeHandle(doc, codec).pageToSvg(0, { rasterFallback: false });
  assert.equal(encoded, 1);
  assert.doesNotMatch(flat.svg, /data:image\/png/);
  let tiled = 0;
  const caller = await makeHandle(doc, {
    ...codec,
    rasterizeTile: (_src, size) => { tiled++; assert.equal(size, 64); return null; },
  }).pageToSvg(0);
  assert.equal(tiled, 1);
  assert.equal(encoded, 1, 'the caller owns tile encoding when supplied');
  assert.doesNotMatch(caller.svg, /data:image\/png/);
});

test('the moved source and collectors reference no DOM globals, network API or web-shell import', () => {
  const root = new URL('../src/pdf-unpack/', import.meta.url);
  const files = [new URL('../src/pdf-unpack.ts', import.meta.url), ...readdirSync(root).filter(name => name.endsWith('.ts')).map(name => new URL(name, root))];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    // The source guard used by sales-docs.test.ts ignores prose and string literals.
    assert.deepEqual(analyseIsolation(source).realmBound, [], file.pathname);
    const parsed = ts.createSourceFile(file.pathname, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const visit = (node: ts.Node): void => {
      if (ts.isIdentifier(node)) assert.ok(!['fetch', 'ImageData', 'createImageBitmap', 'OffscreenCanvas', 'XMLHttpRequest'].includes(node.text), `${file.pathname}: ${node.text}`);
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        const spec = node.moduleSpecifier;
        if (spec && ts.isStringLiteral(spec)) assert.doesNotMatch(spec.text, /shells\/web|node:|canvas|jsdom/);
      }
      node.forEachChild(visit);
    };
    visit(parsed);
  }
});
