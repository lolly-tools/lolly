// SPDX-License-Identifier: MPL-2.0
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';
import { terminalContent } from './helpers/terminal-content.ts';

const root = await mkdtemp(join(tmpdir(), 'lolly-size-sets-'));
after(() => rm(root, { recursive: true, force: true }));
await terminalContent(root);
const entry = fileURLToPath(new URL('../shells/cli/bin/lolly.ts', import.meta.url));
const env = { ...process.env, LOLLY_ROOT: root, LOLLY_STATE_DIR: join(root, 'state') };
const exec = promisify(execFile);
async function run(args: string[], overrides: NodeJS.ProcessEnv = {}) {
  try {
    const result = await exec(process.execPath, [entry, ...args], { cwd: root, env: { ...env, ...overrides }, timeout: 60000 });
    return { ...result, code: 0 };
  } catch (error) {
    const result = error as Error & { stdout: string; stderr: string; code: number };
    return { stdout: result.stdout, stderr: result.stderr, code: result.code };
  }
}
const sizes = [
  { id: 'small', label: 'Small', width: 160, height: 80, unit: 'px' },
  { id: 'social-square' },
  { id: 'print', label: 'Print', width: 25.4, height: 50.8, unit: 'mm', dpi: 150 },
];
const tokens = join(root, 'tokens.json');
await writeFile(tokens, JSON.stringify({ $extensions: { [TOKEN_EXT]: { sizeSets: [{ id: 'notice', label: 'Notice', sizes }] } } }));
const dir = join(root, 'tools/following');
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'tool.json'), JSON.stringify({
  id: 'following', name: 'Following', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
  inputs: [{ id: 'label', type: 'text', default: 'Sample' }], hooks: { onInit: true },
  render: { width: 100, height: 50, formats: ['svg'], followsCanvasSize: true, c2pa: false },
}));
await writeFile(join(dir, 'hooks.js'), 'function onInit(ctx) { return { canvasWidth: ctx.canvasSize?.width ?? 100, canvasHeight: ctx.canvasSize?.height ?? 50 }; }');
await writeFile(join(dir, 'template.html'), '<svg xmlns="http://www.w3.org/2000/svg" width="{{canvasWidth}}" height="{{canvasHeight}}" viewBox="0 0 {{canvasWidth}} {{canvasHeight}}"><title>{{label}}</title><rect width="{{canvasWidth}}" height="{{canvasHeight}}" fill="#123456"/></svg>');

test('run expands a size set through canvasSize, with physical units and ordered filenames', async () => {
  const result = await run(['run', 'following', '--sizes=notice', `--file=${tokens}`, `--output=${join(root, 'card.svg')}`, '--no-provenance']);
  assert.equal(result.code, 0, result.stderr);
  for (const [id, viewBox] of [['small', '0 0 160 80'], ['social-square', '0 0 1080 1080'], ['print', '0 0 96 192']]) {
    const svg = await readFile(join(root, `card-${id}.svg`), 'utf8');
    assert.ok(svg.includes(`viewBox="${viewBox}"`), svg.slice(0, 400));
  }
  assert.match(await readFile(join(root, 'card-print.svg'), 'utf8'), /width="25.4mm"/);
  assert.ok(result.stderr.indexOf('card-small.svg') < result.stderr.indexOf('card-social-square.svg'));
  const unnamed = await run(['run', 'following', '--sizes=notice', `--file=${tokens}`, '--no-provenance']);
  assert.equal(unnamed.code, 0, unnamed.stderr);
  assert.ok((await readdir(root)).includes('1-small.svg'));
  const bad = await run(['run', 'following', '--sizes=missing', `--file=${tokens}`, `--output=${join(root, 'bad.svg')}`]);
  assert.equal(bad.code, 4, bad.stderr);
  assert.match(bad.stderr, /Unknown size set/);
});

test('ordinary and production batches keep row then size order, filenames and bare output', async () => {
  const csv = join(root, 'rows.csv');
  await writeFile(csv, 'toolId,format,filename,label\nfollowing,svg,First,Alpha\nfollowing,svg,,Beta\n');
  for (const extra of [[], ['--jobs=2']]) {
    const out = join(root, extra.length ? 'production' : 'ordinary');
    const result = await run(['batch', csv, '--sizes=notice', `--file=${tokens}`, `--out-dir=${out}`, '--json', ...extra]);
    assert.equal(result.code, 0, result.stderr + result.stdout);
    const rows = JSON.parse(result.stdout).result.rows as Array<{ row: number; size: string; output: string }>;
    assert.deepEqual(rows.map(row => [row.row, row.size, basename(row.output)]), [
      [1, 'small', 'first-small.svg'], [1, 'social-square', 'first-social-square.svg'], [1, 'print', 'first-print.svg'],
      [2, 'small', '2-small.svg'], [2, 'social-square', '2-social-square.svg'], [2, 'print', '2-print.svg'],
    ]);
    const svg = await readFile(rows[0]!.output, 'utf8');
    assert.match(svg, /Alpha/);
    assert.doesNotMatch(svg, /c2pa|sizeSets|notice|first-small/);
  }
});

test('fixed Design artboards match exactly, and a missing size is refused without a file', async () => {
  const document = join(root, 'fixed.json');
  await writeFile(document, JSON.stringify({ boxes: [
    { id: 'card', $artboard: true, x: 0, y: 0, w: 160, h: 80, bg: '#ffffff' },
    { id: 'box', $in: 'card', x: 10, y: 10, w: 40, h: 40, bg: '#123456' },
  ] }));
  const out = join(root, 'fixed');
  await mkdir(out);
  const overrides = { LOLLY_ROOT: fileURLToPath(new URL('..', import.meta.url)), LOLLY_PROFILE: 'lolly-demo' };
  const result = await run(['run', 'design', `--document=${document}`, '--sizes=notice', `--file=${tokens}`, `--output=${join(out, 'card.svg')}`, '--no-provenance'], overrides);
  assert.equal(result.code, 4, result.stderr);
  assert.match(result.stderr, /social-square.*document has no artboard of that size/);
  assert.match(result.stderr, /print.*document has no artboard of that size/);
  assert.deepEqual(await readdir(out), ['card-small.svg']);
  assert.match(await readFile(join(out, 'card-small.svg'), 'utf8'), /viewBox="0 0 160 80"/);
});

test('document batches select each matching artboard in ordinary and production runs', async () => {
  const document = join(root, 'two-frames.json'), file = join(root, 'matching-tokens.json'), csv = join(root, 'document-rows.csv');
  await writeFile(file, JSON.stringify({ $extensions: { [TOKEN_EXT]: { sizeSets: [{ id: 'fit', label: 'Fit', sizes: sizes.slice(0, 2) }] } } }));
  await writeFile(document, JSON.stringify({ boxes: [
    { id: 'hidden', $artboard: true, x: -200, y: 0, w: 160, h: 80, hidden: true },
    { id: 'small', order: 2, $artboard: true, x: 0, y: 0, w: 160, h: 80, bg: '#ffffff' },
    { id: 'small-box', $in: 'small', x: 10, y: 10, w: 40, h: 40, bg: '#123456' },
    { id: 'square', $artboard: true, x: 200, y: 0, w: 1080, h: 1080, bg: '#ffffff' },
    { id: 'square-box', $in: 'square', x: 10, y: 10, w: 80, h: 80, bg: '#123456' },
  ] }));
  await writeFile(csv, 'filename\ncard\n');
  const overrides = { LOLLY_ROOT: fileURLToPath(new URL('..', import.meta.url)), LOLLY_PROFILE: 'lolly-demo' };
  for (const extra of [[], ['--jobs=2']]) {
    const out = join(root, extra.length ? 'document-production' : 'document-ordinary');
    const result = await run(['batch', csv, `--document=${document}`, '--sizes=fit', `--file=${file}`, `--out-dir=${out}`, '--json', ...extra], overrides);
    assert.equal(result.code, 0, result.stderr + result.stdout);
    const rows = JSON.parse(result.stdout).result.rows as Array<{ row: number; size: string; output: string }>;
    assert.deepEqual(rows.map(row => [row.row, row.size, basename(row.output)]), [[1, 'small', 'card-small.svg'], [1, 'social-square', 'card-social-square.svg']]);
    assert.match(await readFile(rows[0]!.output, 'utf8'), /viewBox="0 0 160 80"/);
    assert.match(await readFile(rows[1]!.output, 'utf8'), /viewBox="0 0 1080 1080"/);
    assert.match(await readFile(join(out, '.lolly-batch.json'), 'utf8'), /sha256/);
  }
});
