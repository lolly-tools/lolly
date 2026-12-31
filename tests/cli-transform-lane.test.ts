// SPDX-License-Identifier: MPL-2.0
/**
 * Transform tools on the real catalog: the `lolly smoke` transform lane and `lolly batch`
 * rows for a transform (shells/cli/src/smoke.ts, shells/cli/src/batch.ts).
 *
 * A transform (hooks.exportFile: file in, file out) has nothing to render at defaults,
 * so smoke runs it over a committed fixture picked by the types its file input accepts
 * and checks the magic bytes of what came back. A batch row names the input file in the
 * tool's file-input column and gets no export format, since run.ts refuses one for a
 * transform. Both are exercised here on real community tools, under the lolly-start
 * profile (the one CI resolves on a public clone), with the browser tier pointed at a
 * directory that holds no built shell so nothing here can start Chromium.
 *
 * Run with: node --test tests/cli-transform-lane.test.ts
 */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { copyFile, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.LOLLY_PROFILE = 'lolly-start';
process.env.LOLLY_WEB_DIST = join(tmpdir(), 'lolly-no-such-web-dist');
delete process.env.LOLLY_WEB_BASE;

const { smokeCli, TRANSFORM_FIXTURES } = await import('../shells/cli/src/smoke.ts');
const { runBatchCli } = await import('../shells/cli/src/batch.ts');

const fixture = (...parts: string[]): string => fileURLToPath(new URL(`./fixtures/${parts.join('/')}`, import.meta.url));
const PDF = fixture('rebrand', 'flattened.pdf');
const PNG = fixture('public-journeys', 'welcome.png');

const work = await mkdtemp(join(tmpdir(), 'lolly-transform-lane-'));
after(() => rm(work, { recursive: true, force: true }));

/** Quiet stderr for one call: runToolCli notes each transform there. */
async function quietly<T>(fn: () => Promise<T>): Promise<T> {
  const write = process.stderr.write.bind(process.stderr);
  process.stderr.write = (() => true) as typeof process.stderr.write;
  try { return await fn(); } finally { process.stderr.write = write; }
}

test('smoke runs pages and redact over their fixtures and checks the bytes', async () => {
  let out = '';
  const code = await smokeCli({ only: 'pages,redact', out: (line: string) => { out += line; } });
  assert.equal(code, 0, out);
  assert.match(out, /✓ pages\s+pdf\s+[\d,]+ B .*\(transform over flattened\.pdf\)/);
  assert.match(out, /✓ redact\s+png\s+[\d,]+ B .*\(transform over welcome\.png\)/);
  assert.match(out, /smoke: 2 ✓ {2}0 ✗/);
  const directory = /outputs in (.+)\n/.exec(out)![1]!;
  const pdf = await readFile(join(directory, 'pages.pdf'));
  assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  const png = await readFile(join(directory, 'redact.png'));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], 'a png carries the PNG signature');
});

test('every transform fixture is a file this checkout holds', () => {
  assert.ok(TRANSFORM_FIXTURES.length >= 5, 'a source checkout lists the lane fixtures');
  for (const f of TRANSFORM_FIXTURES) assert.ok(existsSync(f.path), `${f.kind} fixture missing at ${f.path}`);
});

test('smoke --format=svg stays green: a transform whose fixture is not svg is skipped', async () => {
  let out = '';
  const code = await smokeCli({ only: 'redact', format: 'svg', out: (line: string) => { out += line; } });
  assert.equal(code, 0, out);
  assert.match(out, /– redact\s+-\s+skipped: runs over a png fixture, so it writes png, not "svg"/);
});

test('text-helper is checked for the change it made; darkroom renders, since it also exports a still of its canvas', async () => {
  let out = '';
  const code = await smokeCli({ only: 'text-helper,darkroom', out: (line: string) => { out += line; } });
  assert.equal(code, 0, out);
  assert.match(out, /✓ text-helper\s+html\s+18 B/);
  assert.doesNotMatch(out, /not verifiable/);
  // The shared rule (isFileTransform): a tool that also exports a still of its canvas
  // is smoked as a render, as every other surface treats such a tool. darkroom is one,
  // so smoke renders darkroom at its defaults, as svg or (under load) as html, a
  // layout tool's pass. It is never skipped for its file input.
  assert.match(out, /[✓~] darkroom\s+svg/);
  assert.doesNotMatch(out, /darkroom\s+-\s+skipped/);
});

test('a transform input type with no committed fixture is a skip, never a pass', async () => {
  let out = '';
  const code = await smokeCli({ only: 'trim', out: (line: string) => { out += line; } });
  assert.equal(code, 0);
  assert.match(out, /– trim\s+-\s+skipped: transform tool with no committed fixture for its input/);
  assert.match(out, /smoke: 0 ✓ {2}0 ✗ {2}0 ~ \(layout tools rendered as html\) {2}1 skipped/);
});

test('batch runs a transform tool over a two-row CSV, one named file per row', async () => {
  const csv = join(work, 'rows.csv');
  await writeFile(csv, `toolId,source,filename\npages,${PDF},\nredact,${PNG},cleaned\n`);
  const outDir = join(work, 'out');
  const code = await quietly(() => runBatchCli(csv, { outDir }));
  assert.equal(code, 0);
  assert.deepEqual((await readdir(outDir)).sort(), ['01-flattened.pdf', '02-cleaned.png']);
  const pdf = await readFile(join(outDir, '01-flattened.pdf'));
  assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  const png = await readFile(join(outDir, '02-cleaned.png'));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});

test('a format cell on a transform row gets the transform refusal; other rows still run', async () => {
  const csv = join(work, 'format.csv');
  await writeFile(csv, `toolId,source,format\npages,${PDF},pdf\npages,${PDF},\n`);
  const outDir = join(work, 'format-out');
  const code = await quietly(() => runBatchCli(csv, { outDir, keepGoing: true }));
  assert.equal(code, 2, 'the refused row is a usage error');
  assert.deepEqual(await readdir(outDir), ['02-flattened.pdf']);
});

test('batch: a relative source path resolves cleanly for a transform tool', async () => {
  const dir = join(work, 'relative');
  const { mkdir } = await import('node:fs/promises');
  await mkdir(dir, { recursive: true });
  await copyFile(PNG, join(dir, 'welcome.png'));
  const rel = relative(process.cwd(), join(dir, 'welcome.png'));
  const csv = join(work, 'relative.csv');
  await writeFile(csv, `toolId,source\nredact,${rel}\n`);
  const outDir = join(work, 'relative-out');
  const code = await quietly(() => runBatchCli(csv, { outDir }));
  assert.equal(code, 0);
  assert.deepEqual(await readdir(outDir), ['01-welcome.png']);
  const png = await readFile(join(outDir, '01-welcome.png'));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});
