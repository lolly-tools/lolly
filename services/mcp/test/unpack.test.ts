// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 380 M8 tests for the `lolly_unpack` MCP tool (`services/mcp/src/unpack.ts`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName, rgb } from 'pdf-lib';
import { callUnpack, UNPACK_TOOL_DEF } from '../src/unpack.ts';
import { TOOL_DEFS } from '../src/tools.ts';

function toFileArg(name: string, bytes: Uint8Array | string, mime?: string) {
  const raw = typeof bytes === 'string' ? Buffer.from(bytes, 'utf8') : Buffer.from(bytes);
  return { base64: raw.toString('base64'), name, ...(mime ? { mime } : {}) };
}

test('lolly_unpack is registered in MCP TOOL_DEFS', () => {
  assert.ok(TOOL_DEFS.some((t) => t.name === 'lolly_unpack'), 'lolly_unpack registered');
  assert.equal(UNPACK_TOOL_DEF.name, 'lolly_unpack');
});

test('lolly_unpack unpacks an SVG with mark resource, font facts (no bytes), and caveats', async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60">
    <title>Northwind Mark</title>
    <rect x="0" y="0" width="120" height="60" fill="#ffffff"/>
    <path d="M12 12h36v36H12z" fill="#0d9488"/>
    <text x="56" y="36" font-family="Harbour Sans">Northwind</text>
  </svg>`;
  const res = await callUnpack({ file: toFileArg('northwind.svg', svg, 'image/svg+xml') });
  assert.equal(res.isError, undefined);
  const out = res.structuredContent as {
    report: {
      format: string;
      source: { kind: string; title?: string; pages: number };
      marks: Array<{ file: string; page: number; fills: Array<{ hex: string }> }>;
      fonts: Array<{ family: string; bytes?: unknown }>;
      notices: Array<{ code: string }>;
    };
    markResources: Array<{ file: string; uri: string; bytes: number }>;
  };
  assert.equal(out.report.format, 'unpack-report-v1');
  assert.equal(out.report.source.kind, 'svg');
  assert.equal(out.report.source.title, 'Northwind Mark');
  assert.equal(out.report.marks.length, 1);
  assert.equal(out.markResources.length, 1);
  assert.ok(out.report.fonts.some((f) => f.family === 'Harbour Sans'));
  for (const f of out.report.fonts) assert.equal('bytes' in f, false, 'font facts never carry font program bytes');
  assert.ok(out.report.notices.some((n) => n.code === 'svg-missing-viewbox'));
  assert.ok(out.report.notices.some((n) => n.code === 'svg-full-background'));

  const svgBlock = res.content.find((b) => b.type === 'resource' && b.resource.mimeType === 'image/svg+xml');
  assert.ok(svgBlock && svgBlock.type === 'resource' && typeof svgBlock.resource.text === 'string');
  assert.ok(svgBlock.resource.text.includes('<svg'));
});

test('lolly_unpack unpacks a PDF with pages and maxMarks', async () => {
  const doc = await PDFDocument.create();
  doc.setTitle('Harbour Shire Guidelines');
  const p1 = doc.addPage([400, 300]);
  p1.drawCircle({ x: 80, y: 180, size: 30, color: rgb(0.05, 0.58, 0.53) });
  p1.drawCircle({ x: 88, y: 180, size: 14, color: rgb(1, 1, 1) });
  doc.addPage([400, 300]);
  const bytes = await doc.save();

  const res = await callUnpack({
    file: toFileArg('guidelines.pdf', bytes, 'application/pdf'),
    pages: '1',
    maxMarks: 5,
  });
  assert.equal(res.isError, undefined);
  const out = res.structuredContent as {
    report: { source: { kind: string; pages: number; title?: string }; scanned: { pages: string } };
  };
  assert.equal(out.report.source.kind, 'pdf');
  assert.equal(out.report.source.pages, 2);
  assert.equal(out.report.source.title, 'Harbour Shire Guidelines');
  assert.equal(out.report.scanned.pages, '1');
});

test('lolly_unpack refuses encrypted PDFs with source.encrypted (D7)', async () => {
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
  doc.context.trailerInfo.Encrypt = doc.context.register(encryptDict);
  const bytes = await doc.save();

  const res = await callUnpack({ file: toFileArg('locked.pdf', bytes, 'application/pdf') });
  assert.equal(res.isError, true);
  const err = res.structuredContent as { error: { code: string; message: string } };
  assert.equal(err.error.code, 'source.encrypted');
});

test('lolly_unpack refuses EPS with the exact plain sentence and rejects unknown args', async () => {
  const eps = '%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 100 100\nshowpage\n';
  const res = await callUnpack({ file: toFileArg('northwind.eps', eps) });
  assert.equal(res.isError, true);
  const err = res.structuredContent as { error: { code: string; message: string } };
  assert.equal(err.error.code, 'source.unsupported');
  assert.equal(err.error.message, 'This is an EPS file. Unpack reads PDF and SVG. Save the file as PDF or SVG in the app that made it, then open that file.');

  const badArg = await callUnpack({ file: toFileArg('a.svg', '<svg/>'), nope: true });
  assert.equal(badArg.isError, true);
  assert.equal((badArg.structuredContent as { error: { code: string } }).error.code, 'request.invalid');
});
