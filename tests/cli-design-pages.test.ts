// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { expandQuery, parseUrlState } from '../engine/src/index.ts';
import type { ToolManifest } from '../engine/src/loader.ts';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const cli = join(root, 'shells/cli/bin/lolly.ts');
const manifest = JSON.parse(await readFile(join(root, 'community/design/tool.json'), 'utf8')) as ToolManifest;
const doc = (unit = 'px', w = 1240, h = 1754) => ({ documentUnit: unit, documentDpi: 300, boxes: [
  { id: 'page', name: 'Lolly Demo', kind: 'frame', x: 0, y: 0, w, h, bg: '#ffffff' },
  { id: 'fill', kind: 'box', frame: 'page', x: 20, y: 20, w: 80, h: 60, bg: '#226688' },
] });
async function run(dir: string, args: string[]) {
  try {
    const result = await exec(process.execPath, [cli, ...args], { cwd: root, env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, 'state') }, maxBuffer: 8 * 1024 * 1024 });
    return { ...result, code: 0 };
  } catch (error) {
    const result = error as { stdout: string; stderr: string; code: number };
    return { stdout: result.stdout, stderr: result.stderr, code: result.code };
  }
}
async function fixture(t: { after(fn: () => Promise<void>): void }, document: unknown) {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-pages-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'page.json');
  await writeFile(file, JSON.stringify(document));
  return { dir, file };
}

test('CLI flags resize fixed px and mm artboards before creating the share link', async t => {
  for (const unit of ['px', 'mm']) {
    const { dir, file } = await fixture(t, doc(unit));
    const result = await run(dir, ['run', 'design', `--document=${file}`, '--width=210', '--height=297', '--unit=mm', '--share']);
    assert.equal(result.code, 0, result.stderr);
    const query = result.stdout.trim().split('?')[1]!;
    const values = parseUrlState(await expandQuery(query), manifest).values;
    const rows = values.boxes as Record<string, unknown>[];
    assert.equal(Number(rows[0]!.w), 793.7);
    assert.equal(Number(rows[0]!.h), 1122.52);
    assert.equal(Number(rows[1]!.x), 20);
    assert.equal(values.documentUnit, 'mm');
  }
});

test('timed layers and artboards keep frame zero and warn once for a still', async t => {
  for (const boxes of [
    doc('px', 400, 300).boxes.map(box => box.id === 'fill' ? { ...box, start: 1, dur: 2 } : box),
    [...doc('px', 400, 300).boxes.map(box => box.id === 'page' ? { ...box, start: 0, dur: 1, lane: 'seq' } : box),
      { id: 'second', kind: 'frame', x: 500, y: 0, w: 400, h: 300, start: 1, dur: 1, lane: 'seq', bg: '#ffffff' }],
  ]) {
    const { dir, file } = await fixture(t, { boxes });
    const args = ['run', 'design', `--document=${file}`, '--s=page', '--export=svg', '--no-provenance'];
    const normal = await run(dir, args);
    assert.equal(normal.code, 0, normal.stderr);
    assert.equal(normal.stderr.split('This document moves.').length - 1, 1);
    assert.match(normal.stderr, /This still is its first frame\. Use --sampletimes=0,1,2/);
    assert.match(normal.stdout, /<svg/);
    const strict = await run(dir, [...args, '--strict']);
    assert.equal(strict.code, 2, strict.stderr);
    assert.equal(strict.stdout, normal.stdout);
    const sampled = await run(dir, [...args, '--sampletimes=0,1']);
    assert.doesNotMatch(sampled.stderr, /This document moves/);
  }
  const { dir, file } = await fixture(t, doc('px', 400, 300));
  const still = await run(dir, ['run', 'design', `--document=${file}`, '--s=page', '--export=svg', '--strict', '--no-provenance']);
  assert.equal(still.code, 0, still.stderr);
  assert.doesNotMatch(still.stderr, /Warning:/);
});

test('CLI refuses mixed sizes with exit 2 and lists what --s accepts: each id, with its name', async t => {
  const document = doc();
  (document.boxes as Record<string, unknown>[]).push({ ...document.boxes[0]!, id: 'second', name: 'Northwind', w: 800 });
  const { dir, file } = await fixture(t, document);
  const result = await run(dir, ['run', 'design', `--document=${file}`, '--width=210', '--unit=mm', '--share']);
  assert.equal(result.code, 2, result.stderr);
  assert.match(result.stderr, /different sizes\. Use --s with an id or a position counted from 1 to choose one: \S+ \(Lolly Demo\), second \(Northwind\)\./);
  const selected = await run(dir, ['run', 'design', `--document=${file}`, '--width=210', '--unit=mm', '--s=second', '--share']);
  assert.equal(selected.code, 0, selected.stderr);
});

test('CLI prints one saved-size note without changing an unflagged artboard', async t => {
  const { dir, file } = await fixture(t, { ...doc('px', 400, 300), __export_width: 10, __export_height: 20, __export_unit: 'mm' });
  const result = await run(dir, ['run', 'design', `--document=${file}`, '--share']);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stderr.split('The artboard is the size;').length - 1, 1);
  const values = parseUrlState(await expandQuery(result.stdout.trim().split('?')[1]!), manifest).values;
  assert.equal(Number((values.boxes as Record<string, unknown>[])[0]!.w), 400);
});

test('CLI check reports the print-page note as information', async t => {
  const { dir, file } = await fixture(t, doc());
  const result = await run(dir, ['check', file, '--browser=off', '--json']);
  const report = JSON.parse(result.stdout);
  assert.match(JSON.stringify(report), /This page is 1240 by 1754 px, which prints 328 by 464 mm\. For A4 set the document unit to mm\./);
  assert.match(JSON.stringify(report), /"severity":"info"/);
});

test('CLI unflagged PDF readback preserves existing px and mm page sizes', async t => {
  for (const [document, expected] of [
    [doc('px', 400, 300), { width: 300, height: 225 }],
    [doc('mm', 793.7, 1122.52), { width: 595.5, height: 842.25 }],
  ] as const) {
    const { dir, file } = await fixture(t, document);
    const output = join(dir, 'page.pdf');
    const result = await run(dir, ['run', 'design', `--document=${file}`, '--export=pdf', '--convertPaths=true', '--no-provenance', `--output=${output}`]);
    assert.equal(result.code, 0, result.stderr);
    const pdf = await PDFDocument.load(await readFile(output));
    assert.deepEqual(pdf.getPage(0).getSize(), expected);
  }
});

test('CLI A4 flags give an A4 page to within half a point, in whole pixels as every Design PDF is', async t => {
  // A Design PDF page is its artboard in whole pixels at 0.75 pt to the px, with or without
  // flags: 210 by 297 mm is 793.7 by 1122.5 px, drawn as 794 by 1123. True A4 is 595.28 by
  // 841.89 pt. Carrying the fraction through would change the bytes of every existing PDF
  // from a document with a paper-size artboard, so that is a decision of its own.
  const { dir, file } = await fixture(t, doc());
  const output = join(dir, 'page.pdf');
  const result = await run(dir, ['run', 'design', `--document=${file}`, '--width=210', '--height=297', '--unit=mm', '--export=pdf', '--convertPaths=true', '--no-provenance', `--output=${output}`]);
  assert.equal(result.code, 0, result.stderr);
  const pdf = await PDFDocument.load(await readFile(output));
  const size = pdf.getPage(0).getSize();
  assert.deepEqual([size.width, size.height], [595.5, 842.25]);
  assert.ok(Math.abs(size.width - 595.276) < 0.5 && Math.abs(size.height - 841.89) < 0.5, `${size.width} by ${size.height} pt`);
});

function pngSize(bytes: Buffer) {
  let density: number | undefined;
  for (let at = 8; at + 12 <= bytes.length; at += bytes.readUInt32BE(at) + 12) {
    if (bytes.toString('ascii', at + 4, at + 8) === 'pHYs' && bytes[at + 16] === 1) density = bytes.readUInt32BE(at + 8);
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), density };
}

test('CLI PNG dimensions and pHYs use document DPI and the run override', async t => {
  for (const [unit, documentDpi, dpi, width, height] of [['px', 300, undefined, 400, 300], ['mm', 300, undefined, 2480, 3508], ['mm', 200, undefined, 1654, 2339], ['mm', 300, 150, 1240, 1754]] as const) {
    const { dir, file } = await fixture(t, { ...(unit === 'px' ? doc('px', 400, 300) : doc('mm', 793.7, 1122.52)), documentDpi });
    const output = join(dir, 'page.png');
    const result = await run(dir, ['run', 'design', `--document=${file}`, '--export=png', '--s=page', '--no-provenance', `--output=${output}`, ...(dpi ? [`--dpi=${dpi}`] : [])]);
    assert.equal(result.code, 0, result.stderr);
    const actual = pngSize(await readFile(output));
    assert.equal(actual.width, width);
    assert.equal(actual.height, height);
    if (unit !== 'px') assert.equal(actual.density, Math.round((dpi ?? documentDpi) / 0.0254));
  }
});
