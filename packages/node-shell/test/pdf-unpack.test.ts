// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PDFDocument, PDFName, rgb } from 'pdf-lib';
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
    // Plan 380 milestone 3: the kind, the score with the three pages counted, the
    // white ground the mark sits on (not drawn) and what the clean cut left out.
    markKind: 'logo', score: 0.95, why: 'curved shapes, on 3 pages', ground: '#ffffff',
    dropped: { text: 0, background: 1, pictures: 0 }, pictures: 0, index: 0,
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

// Plan 380: a listing reads its pages for marks first, so a repeat is known before
// anything is drawn, and a cursor continues where a listing stopped.
async function repeatsPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const navy = rgb(0.043, 0.239, 0.361);
  for (let i = 0; i < 5; i++) {
    const page = doc.addPage([600, 400]);
    if (i < 4) {
      page.drawSvgPath('M 0 0 C 40 0 60 20 60 50 C 60 80 40 100 0 100 Z', { x: 40, y: 360, color: navy });
      page.drawSvgPath('M 10 10 C 40 10 50 30 50 50 C 50 70 40 90 10 90 Z', { x: 40, y: 360, color: rgb(0.2, 0.7, 0.55) });
    }
    if (i === 1) {
      const cells = [rgb(0.9, 0.2, 0.2), rgb(0.2, 0.6, 0.9), rgb(0.95, 0.8, 0.2)];
      for (let c = 0; c < 3; c++) page.drawRectangle({ x: 300 + c * 60, y: 100, width: 58, height: 18, color: cells[c]! });
    }
    if (i === 4) {
      page.drawCircle({ x: 300, y: 200, size: 30, color: navy });
      page.drawCircle({ x: 320, y: 200, size: 12, color: rgb(1, 1, 1) });
    }
  }
  return doc.save();
}

test('a listing counts repeats across its pages, lists the first copy and continues from a cursor', async () => {
  const handle = makeHandle(await loadPdfDocument(await repeatsPdf()), NODE_PDF_IMAGE_CODEC);
  const all = await handle.listMarks!();
  assert.deepEqual(all.vectors.map((v) => [v.page, v.markKind, v.score, v.why]), [
    [0, 'logo', 1, 'curved shapes, on 4 pages'],
    [1, 'table', 0.6, 'rectangles only, in a multi-colour arrangement'],
    [4, 'logo', 0.75, 'curved shapes'],
  ]);
  assert.equal(all.more, null);
  assert.equal(all.moreMarksFrom, null);
  assert.deepEqual(all.pages, [0, 1, 2, 3, 4]);
  assert.deepEqual((await handle.listVectors!()).map((v) => v.page), [0, 1, 4], 'listVectors gives the same marks');

  const first = await handle.listMarks!({ max: 1 });
  assert.deepEqual(first.vectors.map((v) => v.page), [0]);
  assert.deepEqual(first.more, { page: 0, index: 0 });
  assert.equal(first.moreMarksFrom, 2);
  const second = await handle.listMarks!({ max: 1, after: first.more });
  assert.deepEqual(second.vectors.map((v) => [v.page, v.markKind]), [[1, 'table']], 'a continued listing leaves out the copies the first one did');
  const third = await handle.listMarks!({ max: 5, after: second.more });
  assert.deepEqual(third.vectors.map((v) => v.page), [4]);
  assert.equal(third.more, null);
});

test('a listing reads only the pages asked for, and counts repeats within them', async () => {
  const handle = makeHandle(await loadPdfDocument(await repeatsPdf()), NODE_PDF_IMAGE_CODEC);
  const one = await handle.listMarks!({ pages: [2] });
  assert.deepEqual(one.vectors.map((v) => [v.page, v.why]), [[2, 'curved shapes']]);
  assert.deepEqual(one.pages, [2]);
  assert.deepEqual((await handle.listMarks!({ maxPages: 2 })).vectors.map((v) => [v.page, v.why]), [
    [0, 'curved shapes, on 2 pages'], [1, 'rectangles only, in a multi-colour arrangement'],
  ]);
  const unread = await handle.listMarks!({ pages: [0, 999] });
  assert.deepEqual(unread.unreadPages, [1000], 'a page that cannot be read is reported, the rest kept');
  assert.equal(unread.vectors.length, 1);
});

test('pageToSvg draws only the chosen nodes when asked, and still counts the page', async () => {
  const handle = makeHandle(await loadPdfDocument(await repeatsPdf()), NODE_PDF_IMAGE_CODEC);
  const whole = await handle.pageToSvg(1);
  const none = await handle.pageToSvg(1, { draw: [] });
  assert.equal(none.elementCount, whole.elementCount);
  assert.doesNotMatch(none.svg, /<(path|rect|ellipse)/);
  const one = await handle.pageToSvg(1, { draw: [0] });
  assert.equal((one.svg.match(/<path/g) ?? []).length, 1);
  assert.doesNotMatch(one.svg, /<rect/);
});

test('a running header on every page keeps its kind: a table stays a table, outlined text stays outlined text', async () => {
  const doc = await PDFDocument.create();
  const cells = [rgb(0.9, 0.2, 0.2), rgb(0.2, 0.6, 0.9), rgb(0.95, 0.8, 0.2)];
  for (let i = 0; i < 4; i++) {
    const page = doc.addPage([600, 400]);
    // A three-colour stripe in the top corner and a two-line header set in outlines.
    for (let c = 0; c < 3; c++) page.drawRectangle({ x: 500 + c * 30, y: 370, width: 28, height: 12, color: cells[c]! });
    for (let row = 0; row < 2; row++) {
      let x = 40;
      for (let g = 0; g < 18; g++) {
        const w = 3 + (g * 7) % 5;
        page.drawSvgPath(`M 0 0 C ${w} 0 ${w} 8 0 8 Z`, { x, y: 380 - row * 11, color: rgb(0.2, 0.2, 0.2) });
        x += w + 2;
      }
    }
  }
  const handle = makeHandle(await loadPdfDocument(await doc.save()), NODE_PDF_IMAGE_CODEC);
  const listing = await handle.listMarks!();
  assert.deepEqual(listing.vectors.map((v) => [v.page, v.markKind, v.score, v.why]).sort(), [
    [0, 'outlined-text', 1, 'rows of outlined letters in one colour, on 4 pages'],
    [0, 'table', 0.9, 'rectangles only, in a multi-colour arrangement, on 4 pages'],
  ]);
});
