// SPDX-License-Identifier: MPL-2.0
/**
 * host.pdf.compress bridge contract tests.
 *
 * Exercises the web bridge's real pdf.js export (`compressPdf`) directly. Node has
 * no canvas, so the bridge performs its structural pass only (object-stream re-save)
 * and image recompression is covered in the browser; the contract (shape,
 * never-larger guarantee, page and metadata preservation) is checkable in node.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PDFDocument } from 'pdf-lib';

import { compressPdf } from '../shells/web/src/bridge/pdf.ts';

async function tinyPdf(): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  d.addPage([200, 200]);
  d.setAuthor('Jane Doe');
  return d.save();
}

// A doc saved WITHOUT object streams + many pages - so the structural re-save
// (object streams, on by default) reliably shrinks it even with no canvas.
async function compressiblePdf(pages = 40): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  d.setSubject('Quarterly report');
  d.setProducer('Source application');
  for (let i = 0; i < pages; i++) {
    const p = d.addPage([300, 300]);
    p.drawText(`Page ${i} ` + 'lorem ipsum dolor sit amet '.repeat(4), { x: 10, y: 150, size: 8 });
  }
  return d.save({ useObjectStreams: false });
}

// ─── host.pdf.compress bridge ─────────────────────────────────────────────────

test('host.pdf.compress: returns the documented shape and never grows the input', async () => {
  const big = await compressiblePdf(60);
  const res = await compressPdf(big, { level: 'strong' });
  assert.ok(res.bytes instanceof Uint8Array);
  assert.equal(res.before, big.length);
  assert.equal(res.after, res.bytes.length);
  assert.ok(res.after <= res.before);                 // hard guarantee
  assert.ok(res.after < res.before);                  // object streams shrink this one
  assert.equal(res.images, 0);                        // node has no canvas → structural only

  const out = await PDFDocument.load(res.bytes, { updateMetadata: false });
  assert.equal(out.getPageCount(), 60);               // pages preserved
  assert.equal(out.getSubject(), 'Quarterly report'); // source metadata preserved
  assert.equal(out.getProducer(), 'Source application');
});

test('host.pdf.compress: a tiny already-optimised PDF is returned no larger', async () => {
  const tiny = await tinyPdf();
  const res = await compressPdf(tiny, { level: 'balanced' });
  assert.ok(res.after <= res.before);
  assert.equal((await PDFDocument.load(res.bytes, { updateMetadata: false })).getPageCount(), 1);
});
