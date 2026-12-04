// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { copyFile, link, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { PDFDocument, PDFName, StandardFonts, cmyk, rgb } from 'pdf-lib';
import Ajv from 'ajv/dist/2020.js';
import type { UnpackReportV1 } from '../packages/core/src/unpack-report-v1.ts';
import { makeHandle } from '../packages/node-shell/src/pdf-unpack.ts';
import { NODE_PDF_IMAGE_CODEC, PDF_MAX_VECTORS } from '../packages/node-shell/src/pdf-read.ts';
import { joinPageText } from '../engine/src/pdf-text.ts';
import { generateCompletion } from '../shells/cli/src/completion.ts';
import { RESERVED_SUBCOMMANDS } from '../shells/cli/src/args.ts';
import { needsContentRoot } from '../shells/cli/src/content-root.ts';
import { UNPACK_MAX_BYTES, UNPACK_MAX_PAGES, UNPACK_DEFAULT_MAX_MARKS, UNPACK_MAX_MARKS, unpackPages, unpackPageWords, unpackOutputPath, unpackCli } from '../shells/cli/src/unpack.ts';

const ROOT = resolve(import.meta.dirname, '..');
const BIN = join(ROOT, 'shells/cli/bin/lolly.ts');
const PDF = join(ROOT, 'tests/fixtures/rebrand-pdf/editable.pdf');
const SVG = join(ROOT, 'tests/fixtures/partner-kit/northwind-logo.svg');
let dir: string;
let many: string;
let art: string;
let callCount = 0;

before(async () => {
  // Outside the repository, as the other terminal tests do.
  dir = await mkdtemp(join(await realpath(tmpdir()), 'lolly-unpack-test-'));
  const pdf = await PDFDocument.create();
  pdf.setTitle('Lolly Demo guidelines');
  for (let i = 0; i < 45; i++) {
    const page = pdf.addPage([500, 500]);
    page.drawCircle({ x: 100, y: 100, size: 20 + i, color: rgb(0.1, 0.3, 0.5) });
    page.drawCircle({ x: 115, y: 100, size: 12, color: rgb(0.3, 0.5, 0.2) });
    page.drawText(`Lolly Demo page ${i + 1}`, { x: 30, y: 450, size: 14 });
  }
  many = join(dir, 'guidelines.pdf');
  await writeFile(many, await pdf.save());
  art = join(dir, 'embedded.svg');
  const font = await readFile(join(ROOT, 'shells/web/public/fonts/Outfit[wght].ttf'));
  const png = await NODE_PDF_IMAGE_CODEC.encodePng({ width: 1, height: 1, data: new Uint8ClampedArray([20, 40, 60, 255]) });
  await writeFile(art, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><title>Lolly Demo</title>
    <style>@font-face { font-family: 'Lolly Sans'; src: url(data:font/ttf;base64,${font.toString('base64')}); }</style>
    <symbol id="../../escape" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#2468ac"/></symbol>
    <text x="1" y="50">Lolly Demo words</text>
    <image href="data:image/png;base64,${Buffer.from(png!).toString('base64')}" width="1" height="1"/>
    </svg>`);
});
after(async () => { if (dir) await rm(dir, { recursive: true, force: true }); });

function run(file: string, args: string[] = [], out = join(dir, `out-${++callCount}`)) {
  const result = spawnSync(process.execPath, [BIN, 'unpack', file, `--out-dir=${out}`, ...args], {
    encoding: 'utf8', timeout: 30000, env: { ...process.env, LOLLY_ROOT: join(dir, 'no-catalog'), TMPDIR: dir },
  });
  assert.equal(result.error, undefined);
  return { ...result, out };
}
async function report(out: string): Promise<UnpackReportV1> { return JSON.parse(await readFile(join(out, 'report.json'), 'utf8')) as UnpackReportV1; }
async function tree(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    result[file.slice(root.length + 1)] = createHash('sha256').update(await readFile(file)).digest('hex');
  }
  return result;
}

test('PDF, SVG and PDF-compatible AI read without a catalog; the output validates', async () => {
  const ai = join(dir, 'guidelines.ai');
  await copyFile(many, ai);
  type Validator = ((value: unknown) => boolean) & { errors?: unknown };
  const AjvCtor = Ajv as unknown as new (opts: unknown) => { compile(schema: unknown): Validator };
  const validate = new AjvCtor({ strict: true }).compile(JSON.parse(await readFile(join(ROOT, 'schemas/unpack-report-v1.schema.json'), 'utf8')));
  for (const [file, kind] of [[PDF, 'pdf'], [SVG, 'svg'], [ai, 'ai']]) {
    const got = run(file!);
    assert.equal(got.status, 0, got.stderr);
    assert.match(got.stdout, /Read \d+ pages?\./);
    assert.equal(got.stderr, '');
    const value = await report(got.out);
    assert.equal(value.source.kind, kind);
    const repeated = run(file!);
    assert.equal(repeated.status, 0, repeated.stderr);
    assert.deepEqual(await tree(repeated.out), await tree(got.out));
    assert.equal(validate(value), true, JSON.stringify(validate.errors));
    assert.equal(value.source.sha256, createHash('sha256').update(await readFile(file!)).digest('hex'));
    assert.deepEqual((await readdir(got.out)).sort(), ['fonts.json', 'images', 'marks', 'report.json', 'text.md']);
    assert.equal(value.swatches, undefined);
    // Plan 380 milestones 3 and 6: a PDF's marks add their kind, score, reasons and what
    // was left out, and the ground when one is painted under the mark. An SVG mark states kind.
    const markKeys: Record<string, string[]> = {
      pdf: ['file', 'page', 'fills', 'kind', 'score', 'why', 'ground', 'dropped'],
      ai: ['file', 'page', 'fills', 'kind', 'score', 'why', 'dropped'],
      svg: ['file', 'page', 'fills', 'kind'],
    };
    const keys = markKeys[kind!];
    for (const mark of value.marks) assert.deepEqual(Object.keys(mark), keys);
  }
});

test('page ranges select text, marks and pictures, preserving original page numbers', async () => {
  const got = run(PDF, ['--pages=3,2-3', '--json']);
  assert.equal(got.status, 0, got.stderr);
  const value = JSON.parse(got.stdout) as UnpackReportV1;
  assert.equal(value.scanned.pages, '2-3');
  assert.deepEqual(value.marks.map(mark => mark.page), [2]);
  assert.equal((await readdir(join(got.out, 'images'))).length, 1);
  const handle = makeHandle(await PDFDocument.load(await readFile(PDF)), NODE_PDF_IMAGE_CODEC);
  assert.equal(await readFile(join(got.out, 'text.md'), 'utf8'), joinPageText([handle.pageToText!(1), handle.pageToText!(2)]));
  assert.equal(value.source.pages, 3);
  const late = run(many, ['--pages=41-43,45']);
  assert.equal(late.status, 0, late.stderr);
  assert.deepEqual((await report(late.out)).marks.map(mark => mark.page), [41, 42, 43, 45]);
});

test('the 120 MiB file limit matches the app and refuses a larger sparse file', async () => {
  assert.equal(UNPACK_MAX_BYTES, 120 * 1024 * 1024);
  const app = await readFile(join(ROOT, 'shells/web/src/views/pdf-extract.ts'), 'utf8');
  assert.match(app, /const MAX_BYTES = 120 \* 1024 \* 1024/);
  const file = join(dir, 'huge.pdf');
  await writeFile(file, ''); await truncate(file, UNPACK_MAX_BYTES + 1);
  const got = run(file);
  assert.equal(got.status, 4); assert.match(got.stderr, /120 MiB/);
});

test('the 400-page scan limit matches the app and later ranges remain available', async () => {
  assert.equal(UNPACK_MAX_PAGES, 400);
  assert.match(await readFile(join(ROOT, 'shells/web/src/views/pdf-extract.ts'), 'utf8'), /const MAX_PAGES = 400/);
  assert.equal(unpackPages(undefined, 401).length, 400);
  assert.deepEqual(unpackPages('401', 401), [400]);
  assert.throws(() => unpackPages('1-401', 401), /at most 400/);
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 401; i++) pdf.addPage([100, 100]);
  const file = join(dir, 'long.pdf'); await writeFile(file, await pdf.save());
  const got = run(file);
  assert.equal(got.status, 0, got.stderr);
  const value = await report(got.out);
  assert.equal(value.source.pages, 401); assert.equal(value.scanned.pages, '1-400');
  assert.equal(value.notices[0]?.code, 'page-limit');
  assert.equal(run(file, ['--pages=1-401']).status, 4);
});

test('marks default to 40, never exceed the app cap, and report the first omitted page', async () => {
  assert.equal(UNPACK_DEFAULT_MAX_MARKS, 40); assert.equal(UNPACK_MAX_MARKS, PDF_MAX_VECTORS);
  const got = run(many);
  assert.equal(got.status, 0, got.stderr);
  const value = await report(got.out);
  assert.equal(value.marks.length, 40); assert.equal(value.scanned.moreMarksFrom, 41);
  const short = run(many, ['--pages=4-6,9', '--max-marks=2']);
  assert.equal(short.status, 0, short.stderr);
  const fewer = await report(short.out);
  assert.deepEqual(fewer.marks.map(mark => mark.page), [4, 5]); assert.equal(fewer.scanned.moreMarksFrom, 6);
  const complete = run(many, ['--pages=4-5', '--max-marks=2']);
  assert.equal((await report(complete.out)).scanned.moreMarksFrom, null);
  for (const value of ['0', '41', '1.5', 'no', '']) assert.equal(run(many, [`--max-marks=${value}`]).status, 2);
});

test('same-page continuation is reported when the mark cap cuts a listing', async () => {
  const file = join(dir, 'symbols.svg');
  await writeFile(file, `<svg xmlns="http://www.w3.org/2000/svg">${Array.from({ length: 42 }, (_, i) => `<symbol id="s${i}" viewBox="0 0 20 20"><circle r="${i + 1}" fill="#2468ac"/></symbol>`).join('')}</svg>`);
  const got = run(file);
  assert.equal(got.status, 0, got.stderr);
  assert.equal((await report(got.out)).marks.length, 40);
  assert.equal((await report(got.out)).scanned.moreMarksFrom, 1);
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([1200, 1200]);
  for (let i = 0; i < 42; i++) {
    const x = 80 + (i % 7) * 160;
    const y = 80 + Math.floor(i / 7) * 160;
    page.drawCircle({ x, y, size: 12, color: rgb(i / 42, 0.3, 0.5) });
    page.drawCircle({ x: x + 8, y, size: 6, color: rgb(0.3, 0.5, 0.2) });
  }
  const pdfFile = join(dir, 'many-marks.pdf');
  await writeFile(pdfFile, await pdf.save());
  const pdfRun = run(pdfFile);
  assert.equal(pdfRun.status, 0, pdfRun.stderr);
  assert.equal((await report(pdfRun.out)).marks.length, 40);
  assert.equal((await report(pdfRun.out)).scanned.moreMarksFrom, 1);
});

test('font facts and embedded pictures are written, with no font program or credential', async () => {
  const got = run(art);
  assert.equal(got.status, 0, got.stderr);
  const value = await report(got.out);
  assert.equal(value.fonts[0]?.family, 'Lolly Sans'); assert.equal(value.fonts[0]?.embedding?.fsType, 0);
  assert.deepEqual(JSON.parse(await readFile(join(got.out, 'fonts.json'), 'utf8')), value.fonts);
  assert.equal((await readdir(join(got.out, 'images'))).length, 1);
  assert.equal((await readdir(join(got.out, 'marks'))).length, 1);
  assert.equal(await readFile(join(got.out, 'text.md'), 'utf8'), 'Lolly Demo words');
  assert.doesNotMatch(JSON.stringify(value), /licen[cs]e|credential|imprint|"bytes"/i);
  assert.deepEqual(Object.keys(await tree(got.out)).sort(), ['fonts.json', 'images/image-01.png', 'marks/mark-01.svg', 'report.json', 'text.md']);
});

test('each refusal has its exit family and no files are written', async () => {
  const eps = join(dir, 'mark.eps'); await writeFile(eps, '%!PS');
  const legacy = join(dir, 'legacy.ai'); await writeFile(legacy, '%!PS');
  const corrupt = join(dir, 'broken.pdf'); await writeFile(corrupt, 'Not a PDF');
  // A damaged file can pass the first load and fail at its first read.
  const headerOnly = join(dir, 'header-only.pdf'); await writeFile(headerOnly, '%PDF-1.4 broken');
  const empty = join(dir, 'empty.pdf'); await writeFile(empty, '');
  const cut = join(dir, 'cut.pdf'); await writeFile(cut, (await readFile(PDF)).subarray(0, 2000));
  const encrypted = await PDFDocument.create(); encrypted.addPage();
  encrypted.context.trailerInfo.Encrypt = encrypted.context.register(encrypted.context.obj({ Filter: PDFName.of('Standard'), V: 1, R: 2 }));
  const locked = join(dir, 'locked.pdf'); await writeFile(locked, await encrypted.save());
  const cases: Array<[string, string[], number, RegExp]> = [
    [eps, [], 2, /reads PDF.*\.ai.*SVG/], [legacy, [], 2, /no PDF content/],
    [locked, [], 6, /encrypted/], [corrupt, [], 1, /could not be read as PDF/],
    [headerOnly, [], 1, /could not be read as PDF\. The file may be damaged or incomplete\./], [empty, [], 1, /could not be read as PDF/], [cut, [], 1, /could not be read as PDF/],
    [PDF, ['--pages=4-6'], 2, /3 pages/], [PDF, ['--pages=2-1'], 2, /3 pages/],
    [PDF, ['--pages=0'], 2, /page ranges/], [PDF, ['--pages=1,,2'], 2, /page ranges/],
    [PDF, ['--pages'], 2, /needs a value/], [PDF, ['--max-marks'], 2, /needs a value/],
    [PDF, ['--made-up=1'], 2, /not a flag of lolly unpack/], [join(dir, 'missing.pdf'), [], 2, /could not be opened/],
  ];
  for (const [file, flags, exit, message] of cases) {
    const got = run(file, flags);
    assert.equal(got.status, exit, got.stderr); assert.match(got.stderr, message);
    await assert.rejects(readdir(got.out), { code: 'ENOENT' });
  }
});

test('nonempty folders refuse unless forced, and repeated runs produce identical bytes', async () => {
  const got = run(art, ['--json']);
  assert.equal(got.status, 0, got.stderr);
  assert.deepEqual(JSON.parse(got.stdout), await report(got.out));
  assert.match(got.stderr, /Read 1 page/); assert.doesNotMatch(got.stdout, /The files are in/);
  const first = await tree(got.out);
  const refused = run(art, [], got.out);
  assert.equal(refused.status, 4); assert.match(refused.stderr, /not empty.*--force/);
  const force = run(art, ['--force', '--json'], got.out);
  assert.equal(force.status, 0, force.stderr);
  assert.deepEqual(await tree(got.out), first);
  assert.equal(force.stdout, got.stdout);
  const another = run(art);
  assert.deepEqual(await tree(another.out), first);
  const errorJson = run(art, ['--json'], got.out);
  assert.equal(errorJson.status, 4); assert.equal(JSON.parse(errorJson.stdout).error.code, 'REFUSED');
});

test('path traversal, output symlinks and nested symlinks never change outside files', async () => {
  for (const path of ['../escape.svg', '/absolute.svg', 'marks/../../escape.svg', 'marks\\escape.svg']) {
    assert.throws(() => unpackOutputPath(dir, path), /leave the output folder/);
  }
  const outside = join(dir, 'outside'); await mkdir(outside);
  const sentinel = join(outside, 'report.json'); await writeFile(sentinel, 'keep');
  const rootLink = join(dir, 'linked'); await symlink(outside, rootLink);
  assert.equal(run(art, ['--force'], rootLink).status, 4);
  for (const name of ['marks', 'images', 'report.json', 'fonts.json', 'text.md']) {
    const out = join(dir, `link-${name}`); await mkdir(out);
    await symlink(name.includes('.') ? sentinel : outside, join(out, name));
    const got = run(art, ['--force'], out);
    assert.equal(got.status, 4, got.stderr);
    assert.deepEqual(await readdir(out), [name]);
  }
  const out = join(dir, 'hardlink'); await mkdir(out); await link(sentinel, join(out, 'report.json'));
  assert.equal(run(art, ['--force'], out).status, 0);
  assert.equal(await readFile(sentinel, 'utf8'), 'keep');
  assert.deepEqual(await readdir(outside), ['report.json']);
});

test('linked resources and scripts are not fetched or executed', async t => {
  const unexpected = (): never => { throw new Error('Network access attempted.'); };
  const fetch = t.mock.method(globalThis, 'fetch', unexpected);
  const httpRequest = t.mock.method(http, 'request', unexpected);
  const httpsRequest = t.mock.method(https, 'request', unexpected);
  const file = join(dir, 'linked.svg');
  await writeFile(file, `<svg xmlns="http://www.w3.org/2000/svg"><style>@import url('https://example.invalid/image.png'); @font-face {font-family: Linked; src: url('https://example.invalid/font.ttf');}</style><image href="https://example.invalid/image.png"/><script>fetch('https://example.invalid/script')</script></svg>`);
  const out = join(dir, 'no-network');
  await unpackCli([file], { 'out-dir': out }, false);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(httpRequest.mock.callCount(), 0);
  assert.equal(httpsRequest.mock.callCount(), 0);
  const value = await report(out);
  assert.deepEqual(value.fonts, []); assert.equal(value.notices[0]?.code, 'images-skipped');
});

test('the verb joins help, completion and content-free registration', async () => {
  assert.ok(RESERVED_SUBCOMMANDS.includes('unpack'));
  assert.equal(needsContentRoot('unpack'), false);
  const help = spawnSync(process.execPath, [BIN, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0); assert.match(help.stdout, /lolly unpack <file>/);
  for (const shell of ['bash', 'zsh', 'fish'] as const) {
    const script = await generateCompletion(shell);
    assert.match(script, /unpack/); assert.match(script, /(?:--|-l ")max-marks/); assert.match(script, /(?:--|-l ")pages/); assert.match(script, /(?:--|-l ")force/);
  }
});

test('a page whose marks cannot be read is reported, and the other pages are still read', async () => {
  const { scanUnpackVectors } = await import('../packages/node-shell/src/pdf-unpack.ts');
  const doc = await PDFDocument.load(await readFile(many));
  const handle = makeHandle(doc, NODE_PDF_IMAGE_CODEC);
  // Page 1000 does not exist, so reading its marks fails. Pages 1 and 3 are as written.
  const scan = await scanUnpackVectors(doc, handle, [0, 999, 2], 40);
  assert.deepEqual(scan.unreadPages, [1000]);
  assert.ok(scan.vectors.length >= 1, 'the readable pages still give their marks');
  assert.equal(scan.moreMarksFrom, null);
});

test('each mark states its kind, score, ground and what was left out, and the file holds no stray text (plan 380)', async () => {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Harbour Shire Water guidelines');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const navy = rgb(0.043, 0.239, 0.361);
  for (let i = 0; i < 3; i++) {
    const page = pdf.addPage([600, 400]);
    if (i === 0) page.drawRectangle({ x: 0, y: 0, width: 600, height: 400, color: navy });
    page.drawSvgPath('M 0 0 C 40 0 60 20 60 50 C 60 80 40 100 0 100 Z', { x: 40, y: 360, color: rgb(1, 1, 1), opacity: 0.4 });
    page.drawSvgPath('M 10 10 C 40 10 50 30 50 50 C 50 70 40 90 10 90 Z', { x: 40, y: 360, color: rgb(1, 1, 1) });
    for (let l = 0; l < 6; l++) page.drawText('Harbour Shire Water keeps the rivers clean.', { x: 110, y: 340 - l * 14, size: 11, font });
    if (i === 1) {
      const cells = [rgb(0.9, 0.2, 0.2), rgb(0.2, 0.6, 0.9), rgb(0.95, 0.8, 0.2)];
      for (let c = 0; c < 3; c++) page.drawRectangle({ x: 300 + c * 60, y: 100, width: 58, height: 18, color: cells[c]! });
    }
  }
  const file = join(dir, 'harbour-shire.pdf');
  await writeFile(file, await pdf.save());
  const got = run(file);
  assert.equal(got.status, 0, got.stderr);
  assert.match(got.stdout, /^Logos 1, drawings 1, from pages 1 to 3 of 3\.$/m);
  const value = await report(got.out);
  type Validator = ((value: unknown) => boolean) & { errors?: unknown };
  const AjvCtor = Ajv as unknown as new (opts: unknown) => { compile(schema: unknown): Validator };
  const validate = new AjvCtor({ strict: true }).compile(JSON.parse(await readFile(join(ROOT, 'schemas/unpack-report-v1.schema.json'), 'utf8')));
  assert.equal(validate(value), true, JSON.stringify(validate.errors));
  assert.deepEqual(value.marks.map(({ file: name, fills: _fills, ...facts }) => [name, facts]), [
    ['marks/mark-01.svg', { page: 1, kind: 'logo', score: 0.95, why: 'curved shapes, on 3 pages', ground: '#0b3d5c', dropped: { text: 0, background: 1, pictures: 0 } }],
    ['marks/mark-02.svg', { page: 2, kind: 'table', score: 0.6, why: 'rectangles only, in a multi-colour arrangement', dropped: { text: 0, background: 0, pictures: 0 } }],
  ]);
  const logo = await readFile(join(got.out, 'marks/mark-01.svg'), 'utf8');
  assert.doesNotMatch(logo, /<text|<rect|<image/, 'only the mark: no paragraph, no page rectangle');
  assert.match(logo, /opacity="0\.4"/, 'the tinted member keeps its opacity');
  assert.equal(unpackPageWords([0]), 'page 1');
  assert.equal(unpackPageWords([3, 4, 5, 8]), 'pages 4-6,9');
});

test('a mark painted in print ink keeps its CMYK values beside the converted hex (plan 380)', async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([600, 400]);
  page.drawSvgPath('M 0 0 C 40 0 60 20 60 50 C 60 80 40 100 0 100 Z', { x: 40, y: 360, color: cmyk(1, 0.75, 0, 0) });
  page.drawSvgPath('M 10 10 C 40 10 50 30 50 50 C 50 70 40 90 10 90 Z', { x: 40, y: 360, color: rgb(1, 1, 1) });
  const file = join(dir, 'harbour-shire-ink.pdf');
  await writeFile(file, await pdf.save());
  const got = run(file);
  assert.equal(got.status, 0, got.stderr);
  const [mark] = (await report(got.out)).marks;
  assert.deepEqual(mark!.fills, [
    { hex: '#0040ff', source: { space: 'DeviceCMYK', values: [1, 0.75, 0, 0] } },
    { hex: '#ffffff' },
  ]);
});

test('the colour table a guidelines page prints comes out with the standards\' own names (plan 380)', async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage([600, 400]).drawText('Harbour Shire Water brand guidelines', { x: 40, y: 360, size: 18, font });
  const page = pdf.addPage([600, 400]);
  page.drawText('Colour', { x: 40, y: 370, size: 18, font });
  const rows: Array<[string, ReturnType<typeof cmyk>, string[]]> = [
    ['Harbour Blue', cmyk(1, 0.75, 0, 0), ['C 100 M 75 Y 0 K 0', 'HEX #005DAA', 'PMS 2945 C']],
    ['Reed', cmyk(0.72, 0, 0.55, 0), ['C 72 M 0 Y 55 K 0', 'R 47 G 181 B 140']],
  ];
  rows.forEach(([name, color, values], i) => {
    const x = 40 + i * 200;
    page.drawRectangle({ x, y: 260, width: 120, height: 60, color });
    page.drawText(name, { x, y: 240, size: 11, font });
    values.forEach((value, k) => { page.drawText(value, { x, y: 226 - k * 13, size: 9, font }); });
  });
  const file = join(dir, 'harbour-shire-colour.pdf');
  await writeFile(file, await pdf.save());
  const got = run(file);
  assert.equal(got.status, 0, got.stderr);
  assert.match(got.stdout, /^Found 2 colours in the colour table\.$/m);
  const value = await report(got.out);
  assert.deepEqual(value.swatches!.map(({ evidence: _evidence, ...facts }) => facts), [
    { name: 'Harbour Blue', hex: '#005daa', hexFrom: 'stated', page: 2, cmyk: [100, 75, 0, 0], spot: 'PMS 2945 C', drawn: { space: 'DeviceCMYK', values: [1, 0.75, 0, 0] }, agrees: true },
    { name: 'Reed', hex: '#2fb58c', hexFrom: 'from-rgb', page: 2, cmyk: [72, 0, 55, 0], drawn: { space: 'DeviceCMYK', values: [0.72, 0, 0.55, 0] }, agrees: true },
  ]);
  const only = run(file, ['--pages=1']);
  assert.equal((await report(only.out)).swatches, undefined, 'a page with no colour table writes none');
});
