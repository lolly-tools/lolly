// SPDX-License-Identifier: MPL-2.0
/**
 * The finish plate written onto a Print PDF page (export-finish-plate.ts), on a real
 * pdf-lib document under node: the named /Separation, the overprint state, the image
 * mask and its polarity, and a resource name never replacing one already on the page.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { appendFinishPlate, finishPlateNote } from './export-finish-plate.ts';
import { artworkFinishMask } from '../../../../engine/src/artwork-finish.ts';
import { FINISH_MASK_CMYK } from '../../../../engine/src/cmyk-palette.ts';

const pdfLib = await import('pdf-lib') as any;
const { PDFDocument, PDFName, PDFDict, PDFArray, PDFRawStream } = pdfLib;

async function blankDoc(): Promise<any> {
  const doc = await PDFDocument.create();
  doc.addPage([200, 100]);
  return doc;
}
/** Save, load again, and return page 0's resources and its content as text. */
async function reread(doc: any): Promise<{ bytes: Uint8Array; res: any; content: string; ctx: any }> {
  const bytes = await doc.save({ useObjectStreams: false });
  const back = await PDFDocument.load(bytes);
  const page = back.getPage(0);
  const contents = page.node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((r: any) => back.context.lookup(r)) : [contents];
  const content = streams.map((s: any) => {
    const raw = s instanceof PDFRawStream ? s.contents : s.getContents();
    return s.dict.get(PDFName.of('Filter')) ? inflateSync(raw).toString('latin1') : Buffer.from(raw).toString('latin1');
  }).join('\n');
  return { bytes, res: page.node.Resources(), content, ctx: back.context };
}
const sub = (res: any, key: string): any => res.lookup(PDFName.of(key), PDFDict);

// Three pixels by two: black, white, black over white, black, white. Dark areas take the finish.
const K = [0, 0, 0, 255], W = [255, 255, 255, 255];
const RGBA = Uint8Array.from([...K, ...W, ...K, ...W, ...K, ...W]);
const MASK = artworkFinishMask(RGBA, 3, 2, { kind: 'foil', from: 'dark', threshold: 50 });

test('a mask plate is a named overprinting Separation painted through an image mask', async () => {
  const doc = await blankDoc();
  const names = appendFinishPlate(doc, pdfLib, {
    mask: { bits: MASK.bits, rowBytes: MASK.rowBytes, width: 3, height: 2 },
    rect: { x: 10, y: 20, w: 150, h: 60 }, inkName: 'Spot UV', altCmyk: FINISH_MASK_CMYK,
  });
  assert.deepEqual(names, { colorSpace: 'CSfinish', extGState: 'GSfo', xObject: 'ImFinish' });
  const { bytes, res, content, ctx } = await reread(doc);
  const text = Buffer.from(bytes).toString('latin1');

  // The colour space: /Separation, the ink name, DeviceCMYK and a tint function to 100% K.
  const cs = sub(res, 'ColorSpace').lookup(PDFName.of('CSfinish'), PDFArray);
  assert.equal(String(cs.get(0)), '/Separation');
  assert.equal(cs.get(1).decodeText(), 'Spot UV');
  assert.equal(String(cs.get(2)), '/DeviceCMYK');
  const fn = ctx.lookup(cs.get(3), PDFDict);
  assert.equal(String(fn.get(PDFName.of('FunctionType'))), '2');
  assert.equal(String(fn.get(PDFName.of('C0'))), '[ 0 0 0 0 ]');
  assert.equal(String(fn.get(PDFName.of('C1'))), '[ 0 0 0 1 ]');
  assert.match(text, /\/Separation \/Spot#20UV \/DeviceCMYK/);

  // Fill overprint, in overprint mode 1.
  const gs = sub(res, 'ExtGState').lookup(PDFName.of('GSfo'), PDFDict);
  assert.equal(String(gs.get(PDFName.of('op'))), 'true');
  assert.equal(String(gs.get(PDFName.of('OPM'))), '1');

  // The image mask.
  const image = sub(res, 'XObject').lookup(PDFName.of('ImFinish'));
  const d = image.dict;
  assert.equal(String(d.get(PDFName.of('Subtype'))), '/Image');
  assert.equal(String(d.get(PDFName.of('ImageMask'))), 'true');
  assert.equal(String(d.get(PDFName.of('BitsPerComponent'))), '1');
  assert.equal(String(d.get(PDFName.of('Width'))), '3');
  assert.equal(String(d.get(PDFName.of('Height'))), '2');
  assert.equal(String(d.get(PDFName.of('Filter'))), '/FlateDecode');
  assert.equal(d.get(PDFName.of('ColorSpace')), undefined, 'an image mask has no colour space of its own');
  assert.match(text, /\/ImageMask true/);

  // Polarity. A PDF image mask paints where a sample DECODES to 0 (ISO 32000-1, 8.9.6.2).
  // /Decode [1 0] maps a stored 1 to 0, so a stored 1 paints. The mask stores 1 where
  // the finish applies, so the dark pixels paint and the white ones are left alone.
  assert.equal(String(d.get(PDFName.of('Decode'))), '[ 1 0 ]');
  const decode = d.lookup(PDFName.of('Decode'), PDFArray).asArray().map((n: any) => n.asNumber());
  const stored = inflateSync(image.contents);
  assert.deepEqual([...stored], [0b10100000, 0b01000000]);
  const paints = (x: number, y: number): boolean => {
    const sample = (stored[y * MASK.rowBytes + (x >> 3)]! >> (7 - (x & 7))) & 1;
    const decoded = decode[0] + sample * (decode[1] - decode[0]);
    return decoded === 0;
  };
  assert.deepEqual([paints(0, 0), paints(1, 0), paints(2, 0)], [true, false, true]);
  assert.deepEqual([paints(0, 1), paints(1, 1), paints(2, 1)], [false, true, false]);

  // The plate's own content: overprint, the Separation at full tint, the image over the artwork box.
  assert.match(content, /q\n\/GSfo gs\n\/CSfinish cs\n1 scn\n150 0 0 60 10 20 cm\n\/ImFinish Do\nQ/);
});

test('the whole artwork is a filled rectangle, with no image', async () => {
  const doc = await blankDoc();
  const names = appendFinishPlate(doc, pdfLib, { rect: { x: 8.5, y: 8.5, w: 183, h: 83 }, inkName: 'Foil', altCmyk: FINISH_MASK_CMYK });
  assert.equal(names.xObject, null);
  const { bytes, res, content } = await reread(doc);
  assert.match(content, /q\n\/GSfo gs\n\/CSfinish cs\n1 scn\n8\.5 8\.5 183 83 re f\nQ/);
  assert.equal(res.lookupMaybe(PDFName.of('XObject'), PDFDict)?.get(PDFName.of('ImFinish')), undefined);
  const text = Buffer.from(bytes).toString('latin1');
  assert.match(text, /\/Separation \/Foil \/DeviceCMYK/);
  assert.doesNotMatch(text, /\/ImageMask/);
});

test('with bleed the mask sits on the artwork box and is clipped to the trim', async () => {
  const doc = await blankDoc();
  appendFinishPlate(doc, pdfLib, {
    mask: { bits: MASK.bits, rowBytes: MASK.rowBytes, width: 3, height: 2 },
    rect: { x: 0, y: 0, w: 200, h: 100 }, clip: { x: 9, y: 9, w: 182, h: 82 }, inkName: 'Emboss', altCmyk: FINISH_MASK_CMYK,
  });
  const { content } = await reread(doc);
  assert.match(content, /1 scn\n9 9 182 82 re W n\n200 0 0 100 0 0 cm\n\/ImFinish Do/);
});

test('names already on the page are kept, and the plate takes free ones', async () => {
  const doc = await blankDoc();
  const page = doc.getPage(0);
  const ctx = doc.context;
  const res = page.node.Resources() || ctx.obj({});
  page.node.set(PDFName.of('Resources'), res);
  const theirs = { cs: ctx.obj(['Separation', 'Theirs', 'DeviceCMYK', ctx.obj({})]), gs: ctx.obj({ Type: 'ExtGState', OP: true }), im: ctx.obj({}) };
  res.set(PDFName.of('ColorSpace'), ctx.obj({ CSfinish: theirs.cs }));
  res.set(PDFName.of('ExtGState'), ctx.obj({ GSfo: theirs.gs }));
  res.set(PDFName.of('XObject'), ctx.obj({ ImFinish: theirs.im }));
  const names = appendFinishPlate(doc, pdfLib, {
    mask: { bits: MASK.bits, rowBytes: MASK.rowBytes, width: 3, height: 2 },
    rect: { x: 0, y: 0, w: 200, h: 100 }, inkName: 'Deboss', altCmyk: FINISH_MASK_CMYK,
  });
  // GSfo was there without fill overprint, so the plate takes a state of its own.
  assert.deepEqual(names, { colorSpace: 'CSfinish_2', extGState: 'GSfinish', xObject: 'ImFinish_2' });
  assert.equal(sub(res, 'ColorSpace').get(PDFName.of('CSfinish')), theirs.cs);
  assert.equal(sub(res, 'ExtGState').get(PDFName.of('GSfo')), theirs.gs);
  assert.equal(sub(res, 'XObject').get(PDFName.of('ImFinish')), theirs.im);
  const { content } = await reread(doc);
  assert.match(content, /\/GSfinish gs\n\/CSfinish_2 cs\n1 scn\n200 0 0 100 0 0 cm\n\/ImFinish_2 Do/);
});

test('a page that already wires fill overprint as GSfo shares it', async () => {
  const doc = await blankDoc();
  const page = doc.getPage(0);
  const ctx = doc.context;
  const res = page.node.Resources() || ctx.obj({});
  page.node.set(PDFName.of('Resources'), res);
  const shared = ctx.obj({ Type: 'ExtGState', op: true, OPM: 1 });
  res.set(PDFName.of('ExtGState'), ctx.obj({ GSfo: ctx.register(shared) }));
  const names = appendFinishPlate(doc, pdfLib, { rect: { x: 0, y: 0, w: 200, h: 100 }, inkName: 'Foil', altCmyk: FINISH_MASK_CMYK });
  assert.equal(names.extGState, 'GSfo');
  assert.equal(sub(res, 'ExtGState').lookup(PDFName.of('GSfo'), PDFDict), shared);
});

test('the plate comes after the page content already there', async () => {
  const doc = await blankDoc();
  doc.getPage(0).drawRectangle({ x: 1, y: 2, width: 3, height: 4 });
  appendFinishPlate(doc, pdfLib, { rect: { x: 0, y: 0, w: 200, h: 100 }, inkName: 'Foil', altCmyk: FINISH_MASK_CMYK });
  const { content } = await reread(doc);
  assert.ok(content.length > 80 && content.trimEnd().endsWith('1 scn\n0 0 200 100 re f\nQ'), 'the plate is the last thing drawn');
});

test('the Info note lists each plate once, in the wording the palette finishes use', () => {
  assert.equal(
    finishPlateNote(['Gold (foil)', 'Foil (foil)', 'Gold (foil)']),
    'Finish plates emitted as overprinting named /Separation plates (100% K process fallback): Gold (foil); Foil (foil)',
  );
});
