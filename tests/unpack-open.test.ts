// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 380 M6 tests: open/refusal diagnostics, Scribus-style undecodable font
 * encoding, font family share ordering, and folded vs redaction-like hidden-text
 * disclosure (D5, D7).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName, type PDFDict, type PDFArray } from 'pdf-lib';
import { zipSync } from 'fflate';
import { openPdfFile } from '../shells/web/src/views/pdf-import.ts';
import { groupFontsByFamily, isSystemFont } from '../packages/node-shell/src/pdf-unpack/fonts.ts';
import { findHiddenText } from '../engine/src/pdf-redaction.ts';
import {
  openDesignFile,
  isEpsBytes,
  isAseBytes,
  isLegacyAiBytes,
  isOdfZip,
  classifyPenpotZip,
} from '../shells/web/src/views/unpack-open.ts';
import { hiddenNoticeMarkup, hasRedactionLikeCover } from '../shells/web/src/views/pdf-extract-panels.ts';

function fakeFile(name: string, bytes: Uint8Array | string, type = ''): File {
  const raw = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  return new File([raw as BlobPart], name, { type });
}

test('EPS refusal uses the exact plain sentence for PostScript and binary EPS', async () => {
  const epsText = '%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 100 100\nshowpage\n';
  assert.equal(isEpsBytes(new TextEncoder().encode(epsText)), true);
  await assert.rejects(
    () => openDesignFile(fakeFile('northwind-mark.eps', epsText)),
    (err: Error) => err.message === 'This is an EPS file. Unpack reads PDF and SVG. Save the file as PDF or SVG in the app that made it, then open that file.',
  );

  const epsBin = Uint8Array.from([0xc5, 0xd0, 0xd3, 0xc6, 0x1e, 0x00, 0x00, 0x00]);
  assert.equal(isEpsBytes(epsBin), true);
  await assert.rejects(
    () => openDesignFile(fakeFile('harbour-mark.eps', epsBin)),
    (err: Error) => err.message === 'This is an EPS file. Unpack reads PDF and SVG. Save the file as PDF or SVG in the app that made it, then open that file.',
  );
});

test('ASE swatch exchange file gives a plain refusal sentence', async () => {
  const ase = Uint8Array.from([0x41, 0x53, 0x45, 0x46, 0x00, 0x01, 0x00, 0x00]);
  assert.equal(isAseBytes(ase), true);
  await assert.rejects(
    () => openDesignFile(fakeFile('northwind.ase', ase)),
    /Adobe Swatch Exchange/,
  );
});

test('Illustrator file saved without PDF content gives a plain refusal sentence', async () => {
  const legacyAi = '%!PS-Adobe-3.0\n%%Creator: Adobe Illustrator\n';
  assert.equal(isLegacyAiBytes(new TextEncoder().encode(legacyAi)), true);
  await assert.rejects(
    () => openDesignFile(fakeFile('northwind-logo.ai', legacyAi)),
    /no PDF content/i,
  );
});

test('ODF zip gives a plain OpenDocument refusal sentence', async () => {
  const entries = {
    mimetype: new TextEncoder().encode('application/vnd.oasis.opendocument.text'),
    'content.xml': new TextEncoder().encode('<office:document-content/>'),
  };
  assert.equal(isOdfZip(entries), true);
  await assert.rejects(
    () => openDesignFile(fakeFile('guidelines.odt', zipSync(entries))),
    /OpenDocument/,
  );
});

test('older Penpot export gives a plain Penpot export refusal sentence', async () => {
  const entries = {
    'manifest.json': new TextEncoder().encode(JSON.stringify({ type: 'penpot/export', files: [{ id: 'f1' }] })),
  };
  assert.equal(classifyPenpotZip(entries, 'northwind.penpot'), 'older');
  await assert.rejects(
    () => openDesignFile(fakeFile('northwind.penpot', zipSync(entries))),
    /older export format/i,
  );
});

test('damaged PDF states damage without blaming a password', async () => {
  const damaged = '%PDF-1.7\nthis is not a valid xref table\n';
  await assert.rejects(
    () => openDesignFile(fakeFile('broken.pdf', damaged, 'application/pdf')),
    (err: Error) => /damaged/i.test(err.message) && !/password/i.test(err.message),
  );
});

test('encrypted PDF stops with an encrypted sentence (D7)', async () => {
  // Minimal PDF with /Encrypt dictionary in trailer so pdf-lib flags isEncrypted.
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  const encryptDict = doc.context.obj({
    Filter: PDFName.of('Standard'),
    V: 1,
    R: 2,
    O: '00000000000000000000000000000000',
    U: '00000000000000000000000000000000',
    P: -4,
  });
  const encryptRef = doc.context.register(encryptDict);
  doc.context.trailerInfo.Encrypt = encryptRef;
  const bytes = await doc.save();
  await assert.rejects(
    () => openDesignFile(fakeFile('locked.pdf', bytes, 'application/pdf')),
    /encrypted/i,
  );
});

test('Scribus-style font with glyph-index Differences flags undecodable page text', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 300]);
  const encoding = doc.context.obj({
    Type: PDFName.of('Encoding'),
    Differences: doc.context.obj([1, PDFName.of('g1'), PDFName.of('g2'), PDFName.of('g3')]),
  });
  const font = doc.context.obj({
    Type: PDFName.of('Font'),
    Subtype: PDFName.of('TrueType'),
    BaseFont: PDFName.of('ABCDEF+NorthwindSans'),
    FirstChar: 1,
    LastChar: 3,
    Widths: doc.context.obj([500, 500, 500]),
    Encoding: encoding,
  });
  const fontRef = doc.context.register(font);
  const resources = page.node.Resources() as PDFDict;
  const fontDict = doc.context.obj({ F1: fontRef });
  resources.set(PDFName.of('Font'), fontDict);
  const stream = doc.context.flateStream('BT /F1 18 Tf 40 200 Td <010203> Tj ET');
  const streamRef = doc.context.register(stream);
  page.node.set(PDFName.of('Contents'), doc.context.obj([streamRef]) as PDFArray);
  const bytes = await doc.save();

  const handle = await openPdfFile(fakeFile('scribus.pdf', bytes, 'application/pdf'));
  const text = handle.pageToText!(0);
  assert.equal(text.blocks.length, 0);
  assert.ok((text.undecodable ?? 0) >= 1, 'Scribus-style glyph-index encoding reported as undecodable');
});

test('font family grouping orders by text share with system faces last', () => {
  const make = (family: string, subset = false) => ({
    name: subset ? `ABCDEF+${family}` : family,
    family,
    ext: 'ttf' as const,
    bytes: new Uint8Array([0, 1, 0, 0]),
    subset,
    installable: true,
    embedding: { fsType: 0, permission: 'installable' as const, noSubsetting: false, bitmapOnly: false },
  });
  const grouped = groupFontsByFamily(
    [make('Helvetica'), make('Harbour Sans'), make('Harbour Sans-Bold'), make('Northwind Serif')],
    new Map([
      ['Helvetica', 500],
      ['Harbour Sans', 120],
      ['Northwind Serif', 40],
    ]),
  );
  assert.equal(grouped.length, 3);
  assert.equal(grouped[0]!.family, 'Harbour Sans');
  assert.equal(grouped[1]!.family, 'Northwind Serif');
  assert.equal(grouped[2]!.family, 'Helvetica');
  assert.equal(grouped[2]!.system, true);
  assert.equal(isSystemFont('Helvetica'), true);
  assert.equal(isSystemFont('Harbour Sans'), false);
});

test('hidden-text notice folds to one line for coloured design shapes, stays open for redaction bars (D5)', () => {
  const brandCover = findHiddenText([
    { kind: 'text', x: 10, y: 10, w: 60, h: 12, rot: 0, text: 'Draft label' },
    { kind: 'box', x: 8, y: 8, w: 80, h: 18, rot: 0, fill: '#0d9488' },
  ]);
  assert.equal(brandCover.length, 1);
  assert.equal(Boolean(brandCover[0]!.redactionLike), false);
  assert.equal(hasRedactionLikeCover(brandCover), false);
  const foldedHtml = hiddenNoticeMarkup(brandCover);
  assert.match(foldedHtml, /<details[^>]*data-hidden-folded/);
  assert.doesNotMatch(foldedHtml, /role="alert"/);

  const blackBar = findHiddenText([
    { kind: 'text', x: 10, y: 10, w: 60, h: 12, rot: 0, text: 'Secret name' },
    { kind: 'box', x: 8, y: 8, w: 80, h: 18, rot: 0, fill: '#000000' },
  ]);
  assert.equal(blackBar.length, 1);
  assert.equal(blackBar[0]!.redactionLike, true);
  assert.equal(hasRedactionLikeCover(blackBar), true);
  const alertHtml = hiddenNoticeMarkup(blackBar);
  assert.match(alertHtml, /role="alert"/);
  assert.doesNotMatch(alertHtml, /data-hidden-folded/);
});
