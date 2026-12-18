// SPDX-License-Identifier: MPL-2.0
// Headless CLI, node-shell, and MCP parity for .docx and .xlsx Office documents.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import Ajv2020 from 'ajv/dist/2020.js';
import { unzipSync } from 'fflate';
import { JSDOM } from 'jsdom';
import { readDocx, writeDocx, writeXlsxWorkbook } from '@lolly/engine';
import { readContentInventory } from '@lolly-tools/node-shell/content-inventory';
import inventorySchema from '../schemas/content-inventory-v1.schema.json' with { type: 'json' };
import { readFlowRows } from '../shells/cli/src/flow-rows.ts';
import { callRead } from '../services/mcp/src/read.ts';

const run = promisify(execFile);
const cliEntry = fileURLToPath(new URL('../shells/cli/bin/lolly.ts', import.meta.url));
const noBrowserEnv = {
  ...process.env,
  LOLLY_PROFILE: 'lolly-start',
  LOLLY_WEB_DIST: '/nonexistent/lolly-web-dist',
};
delete (noBrowserEnv as Record<string, string | undefined>).LOLLY_WEB_BASE;

const dom = new JSDOM('');
const parseXml = (xml: string): Document =>
  new dom.window.DOMParser().parseFromString(xml, 'application/xml') as unknown as Document;

const ajv = new Ajv2020({ strict: true, allErrors: true });
const validateInventory = ajv.compile(inventorySchema);

test('CLI exports doc-studio and write headlessly to rich WordprocessingML (.docx) with no browser', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-office-cli-'));
  try {
    const docStudioOut = join(dir, 'studio.docx');
    await run(
      process.execPath,
      [cliEntry, 'doc-studio', '--docTitle=Quarterly Report', '--export=docx', `--output=${docStudioOut}`],
      { env: noBrowserEnv, maxBuffer: 16 * 1024 * 1024 },
    );
    const studioBytes = new Uint8Array(await readFile(docStudioOut));
    const studioParts = unzipSync(studioBytes);
    assert.ok(studioParts['word/document.xml']);
    assert.ok(studioParts['word/styles.xml']);
    const studioParsed = readDocx(studioParts, parseXml);
    assert.ok(studioParsed.blocks.some((b) => b.type === 'heading'));
    assert.ok(studioParsed.blocks.some((b) => b.type === 'list'));

    const writeOut = join(dir, 'memo.docx');
    const mdBody = [
      '# Launch Checklist',
      '',
      'Ship **native** Office documents.',
      '',
      '- Zero third-party Word/Excel JS dependencies',
      '- Multi-sheet workbooks',
      '',
      '| Surface | Status |',
      '| --- | --- |',
      '| CLI | Ready |',
    ].join('\n');
    await run(
      process.execPath,
      [cliEntry, 'write', `--body=${mdBody}`, '--export=docx', `--output=${writeOut}`],
      { env: noBrowserEnv, maxBuffer: 16 * 1024 * 1024 },
    );
    const writeBytes = new Uint8Array(await readFile(writeOut));
    const writeParts = unzipSync(writeBytes);
    const writeParsed = readDocx(writeParts, parseXml);
    assert.equal(writeParsed.coreProps?.title, 'Launch Checklist');
    assert.ok(writeParsed.blocks.some((b) => b.type === 'heading' && b.level === 1));
    assert.ok(writeParsed.blocks.some((b) => b.type === 'list'));
    assert.ok(writeParsed.blocks.some((b) => b.type === 'table'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('CLI readFlowRows (--rows) accepts .xlsx workbooks directly alongside .csv and .tsv', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-flow-xlsx-'));
  try {
    const xlsxPath = join(dir, 'offers.xlsx');
    const workbook = writeXlsxWorkbook([
      {
        name: 'Offers',
        rows: [
          ['name', 'price'],
          ['Starter', '$9'],
          ['Enterprise', '$99'],
        ],
      },
    ]);
    await writeFile(xlsxPath, workbook);

    const flowDoc = JSON.parse(
      await readFile(new URL('./fixtures/design-flow-catalogue.json', import.meta.url), 'utf8'),
    ) as unknown;
    const items = await readFlowRows(xlsxPath, flowDoc);
    assert.deepEqual(items, [
      { name: 'Starter', price: '$9' },
      { name: 'Enterprise', price: '$99' },
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('readContentInventory, lolly read, and MCP lolly_read extract structured content from .docx and .xlsx', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-read-office-'));
  try {
    const png1x1 = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1,
      8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 255,
      255, 63, 0, 5, 254, 2, 254, 167, 53, 129, 132, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);
    const docxBytes = writeDocx({
      title: 'Architecture Review',
      blocks: [
        { type: 'heading', level: 1, inlines: [{ type: 'text', text: 'Architecture Review' }] },
        { type: 'para', inlines: [{ type: 'text', text: 'Hardened OOXML foundations.' }] },
        {
          type: 'list',
          ordered: false,
          items: [{ level: 0, inlines: [{ type: 'text', text: 'Pure engine codecs' }] }],
        },
        {
          type: 'table',
          header: [{ inlines: [{ type: 'text', text: 'Module' }] }, { inlines: [{ type: 'text', text: 'Role' }] }],
          rows: [[{ inlines: [{ type: 'text', text: 'docx-read' }] }, { inlines: [{ type: 'text', text: 'Parser' }] }]],
        },
        { type: 'image', ref: 'media/diagram.png', alt: 'System diagram' },
      ],
      media: [{ name: 'media/diagram.png', bytes: png1x1, width: 1, height: 1 }],
    });

    const mediaDir = join(dir, 'docx-media');
    const docxInv = await readContentInventory({
      bytes: docxBytes,
      name: 'review.docx',
      mediaDir,
      parseXml,
    });
    assert.equal(validateInventory(docxInv.inventory), true, JSON.stringify(validateInventory.errors));
    assert.equal(docxInv.inventory.source.kind, 'docx');
    assert.equal(docxInv.inventory.source.title, 'Architecture Review');
    assert.equal(docxInv.inventory.slides.length, 1);
    const docSlide = docxInv.inventory.slides[0]!;
    assert.ok(docSlide.text.some((t) => t.plain.includes('Architecture Review')));
    assert.ok(docSlide.text.some((t) => t.plain.includes('Pure engine codecs')));
    assert.equal(docSlide.tables.length, 1);
    assert.deepEqual(docSlide.tables[0]!.rows, [
      ['Module', 'Role'],
      ['docx-read', 'Parser'],
    ]);
    assert.equal(docSlide.pictures.length, 1);
    assert.equal((await readdir(mediaDir)).length, 1);

    // Multi-sheet .xlsx inventory + MCP lolly_read
    const xlsxBytes = writeXlsxWorkbook([
      {
        name: 'Q1 Revenue',
        rows: [
          ['Region', 'ARR'],
          ['EMEA', 120000],
          ['AMER', 180000],
          ['Total', 0],
        ],
        formulas: [
          [null, null],
          [null, null],
          [null, null],
          [null, 'SUM(B2:B3)'],
        ],
      },
      {
        name: 'Headcount',
        rows: [
          ['Team', 'Count'],
          ['Engineering', 24],
        ],
      },
    ]);
    // Also exercise uncached formula recalculation on open:
    const xlsxInv = await readContentInventory({
      bytes: xlsxBytes,
      name: 'metrics.xlsx',
      parseXml,
    });
    assert.equal(validateInventory(xlsxInv.inventory), true, JSON.stringify(validateInventory.errors));
    assert.equal(xlsxInv.inventory.source.kind, 'xlsx');
    assert.equal(xlsxInv.inventory.slides.length, 2);
    assert.equal(xlsxInv.inventory.slides[0]!.layoutName, 'Q1 Revenue');
    assert.equal(xlsxInv.inventory.slides[1]!.layoutName, 'Headcount');
    assert.deepEqual(xlsxInv.inventory.slides[1]!.tables[0]!.rows, [
      ['Team', 'Count'],
      ['Engineering', '24'],
    ]);

    // CLI `lolly read <file.xlsx> --json`
    const xlsxPath = join(dir, 'metrics.xlsx');
    await writeFile(xlsxPath, xlsxBytes);
    const { stdout } = await run(process.execPath, [cliEntry, 'read', xlsxPath, '--json'], {
      env: noBrowserEnv,
      maxBuffer: 16 * 1024 * 1024,
    });
    const envelope = JSON.parse(stdout) as { ok: boolean; result: { source: { kind: string }; slides: unknown[] } };
    assert.equal(envelope.ok, true);
    assert.equal(envelope.result.source.kind, 'xlsx');
    assert.equal(envelope.result.slides.length, 2);

    // MCP `lolly_read` on unnamed .docx bytes sniffs document.docx automatically
    const mcpRes = await callRead({
      file: { base64: Buffer.from(docxBytes).toString('base64') },
    });
    assert.equal(mcpRes.isError, undefined);
    const structured = mcpRes.structuredContent as { source: { kind: string; name: string }; counts: { tables: number; pictures: number } };
    assert.equal(structured.source.kind, 'docx');
    assert.equal(structured.source.name, 'document.docx');
    assert.equal(structured.counts.tables, 1);
    assert.equal(structured.counts.pictures, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
