// SPDX-License-Identifier: MPL-2.0
// node --import ./tests/css-stub.mjs --test shells/web/src/lib/convert-office.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { unzipSync, strFromU8 } from 'fflate';
import { readDocx, writeDocx } from '@lolly/engine';
import { convert, detectKind, targetsFor } from './convert-codecs.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
Object.defineProperty(globalThis, 'DOMParser', {
  configurable: true,
  writable: true,
  value: dom.window.DOMParser,
});

const parseXml = (xml: string): Document =>
  new dom.window.DOMParser().parseFromString(xml, 'application/xml');

test('targetsFor("docx") exposes .md, .html, .odt, .rtf, and .txt while .pptx stays .md', () => {
  assert.deepEqual(
    targetsFor('docx').map((t) => t.id),
    ['md', 'html', 'odt', 'rtf', 'txt'],
  );
  assert.deepEqual(
    targetsFor('pptx').map((t) => t.id),
    ['md'],
  );
});

test('Markdown converts to rich WordprocessingML (.docx) and round-trips through readDocx and all .docx targets', async () => {
  const md = [
    '# Product Brief',
    '',
    'Launch **fast** with [Lolly](https://lolly.tools) and `OOXML`.',
    '',
    '- First milestone',
    '  - Nested check',
    '- Second milestone',
    '',
    '1. Step one',
    '2. Step two',
    '',
    '> Built purely on-device.',
    '',
    '```',
    'pnpm run cli doc-studio --export=docx',
    '```',
    '',
    '| Tier | Price |',
    '| --- | --- |',
    '| Pro | $29 |',
  ].join('\n');

  const mdBytes = new TextEncoder().encode(md);
  const mdFile = new File([mdBytes], 'brief.md', { type: 'text/markdown' });
  assert.equal(detectKind(mdBytes, mdFile), 'text');

  const docxTarget = targetsFor('text').find((t) => t.id === 'docx')!;
  const docxBlob = await convert(mdBytes, 'text', docxTarget, mdFile);
  const docxBytes = new Uint8Array(await docxBlob.arrayBuffer());
  const parts = unzipSync(docxBytes);

  // Rich WordprocessingML includes styles.xml and numbering.xml from engine/src/docx.ts.
  assert.ok(parts['word/styles.xml'], 'rich styles.xml emitted');
  assert.ok(parts['word/numbering.xml'], 'real list numbering.xml emitted');
  const docXml = strFromU8(parts['word/document.xml']!);
  assert.match(docXml, /w:pStyle w:val="Heading1"/);
  assert.match(docXml, /w:pStyle w:val="Quote"/);
  assert.match(docXml, /w:pStyle w:val="Code"/);
  assert.match(docXml, /<w:hyperlink /);
  assert.match(docXml, /<w:tbl>/);

  // Round-trip via readDocx preserves structured blocks.
  const parsed = readDocx(parts, parseXml);
  assert.ok(parsed.blocks.some((b) => b.type === 'heading' && b.level === 1));
  assert.ok(parsed.blocks.some((b) => b.type === 'list' && !b.ordered));
  assert.ok(parsed.blocks.some((b) => b.type === 'list' && b.ordered));
  assert.ok(parsed.blocks.some((b) => b.type === 'quote'));
  assert.ok(
    parsed.blocks.some(
      (b) =>
        b.type === 'para' &&
        b.inlines.some(
          (inl) =>
            (inl.type === 'text' || inl.type === 'code') &&
            inl.text.includes('pnpm run cli doc-studio --export=docx'),
        ),
    ),
  );
  assert.ok(parsed.blocks.some((b) => b.type === 'table'));

  // Now convert that .docx to .md, .html, .odt, .rtf, and .txt!
  const png1x1 = new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1,
    8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 255,
    255, 63, 0, 5, 254, 2, 254, 167, 53, 129, 132, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
  ]);
  const richSourceBytes = writeDocx({
    title: 'Illustrated Memo',
    blocks: [
      ...parsed.blocks,
      { type: 'image', ref: 'media/image1.png', alt: 'Logo' },
    ],
    media: [{ name: 'media/image1.png', bytes: png1x1, width: 32, height: 32 }],
  });
  const docxFile = new File([richSourceBytes as BlobPart], 'Illustrated Memo.docx');

  const outMd = await convert(richSourceBytes, 'docx', targetsFor('docx').find((t) => t.id === 'md')!, docxFile);
  assert.equal(outMd.type, 'application/zip', 'markdown with media packages a zip');

  const outHtml = await (
    await convert(richSourceBytes, 'docx', targetsFor('docx').find((t) => t.id === 'html')!, docxFile)
  ).text();
  assert.match(outHtml, /<!doctype html>/i);
  assert.match(outHtml, /<h1>Product Brief<\/h1>/);
  assert.match(outHtml, /data:image\/png;base64,/);

  const outOdt = await convert(richSourceBytes, 'docx', targetsFor('docx').find((t) => t.id === 'odt')!, docxFile);
  const odtParts = unzipSync(new Uint8Array(await outOdt.arrayBuffer()));
  assert.match(strFromU8(odtParts['content.xml']!), /Product Brief/);

  const outRtf = await (
    await convert(richSourceBytes, 'docx', targetsFor('docx').find((t) => t.id === 'rtf')!, docxFile)
  ).text();
  assert.ok(outRtf.startsWith('{\\rtf1'));
  assert.match(outRtf, /Product Brief/);

  const outTxt = await (
    await convert(richSourceBytes, 'docx', targetsFor('docx').find((t) => t.id === 'txt')!, docxFile)
  ).text();
  assert.match(outTxt, /Product Brief/);
  assert.match(outTxt, /- First milestone/);
  assert.match(outTxt, /Tier\tPrice/);
});
