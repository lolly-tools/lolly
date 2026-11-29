// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import assetSchema from '../schemas/asset.schema.json' with { type: 'json' };
import { buildBrandPage } from '../engine/src/brand-page.ts';
import { redistribution } from '../engine/src/asset-rights.ts';
import { readBrandPageKit } from '../packages/node-shell/src/brand-page-read.ts';
import { contentRoots, readAssetIndex, catalogFile } from '../packages/node-shell/src/content-roots.ts';
import { lollyDemoPageInput } from './fixtures/brand-page/lolly-demo.ts';
import type { PartnerKitV1 } from '../packages/core/src/partner-kit-v1.ts';

const BIN = resolve(import.meta.dirname, '../shells/cli/bin/lolly.ts');
let root: string;
let page: string;
let guests: string;
let expected: Awaited<ReturnType<typeof readBrandPageKit>>;

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'lolly-cli-kit-'));
  page = join(root, 'page');
  guests = join(root, 'guests');
  const built = await buildBrandPage(lollyDemoPageInput());
  for (const file of built.files) {
    await mkdir(dirname(join(page, file.path)), { recursive: true });
    await writeFile(join(page, file.path), file.bytes);
  }
  expected = await readBrandPageKit(page, 'guests');
});
after(async () => { if (root) await rm(root, { recursive: true, force: true }); });

function cli(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise(done => {
    execFile(process.execPath, [BIN, ...args], {
      cwd: root, env: { ...process.env, LOLLY_STATE_DIR: join(root, 'state'), LOLLY_PROFILE: 'lolly-start' }, maxBuffer: 8 * 1024 * 1024,
    }, (error, stdout, stderr) => done({ code: error ? Number((error as { code?: number }).code ?? 1) : 0, stdout, stderr }));
  });
}

interface Row {
  id: string; type: string; license?: string;
  formats: Array<{ url: string; checksum: string; size: number }>;
  rights?: { works: Array<{ creators: unknown[]; rights: Array<{ declaration: string; notices?: string[] }>; grants?: unknown[] }> };
  meta?: { source: { reference: string }; usage: unknown };
}

test('kit add, list and show read back Lolly Demo with unchanged marks and recorded terms', async () => {
  const added = await cli(['kit', 'add', page, '--json']);
  assert.equal(added.code, 0, added.stderr);
  assert.deepEqual(JSON.parse(added.stdout).result, expected.kit);
  const listed = await cli(['kit', 'list', '--json']);
  assert.equal(listed.code, 0, listed.stderr);
  assert.deepEqual(JSON.parse(listed.stdout).result, [expected.kit]);
  for (const id of ['lolly-demo', 'guests/lolly-demo/kit']) {
    const shown = await cli(['kit', 'show', id]);
    assert.equal(shown.code, 0, shown.stderr);
    assert.deepEqual(JSON.parse(shown.stdout), expected.kit);
    assert.ok(!shown.stdout.includes('\u001b'));
  }
  const index = JSON.parse(await readFile(join(guests, 'index.json'), 'utf8')) as { assets: Row[] };
  const validate = new Ajv2020({ strict: false }).compile(assetSchema);
  assert.equal(index.assets.length, 4);
  for (const row of index.assets) {
    assert.ok(validate(row), JSON.stringify(validate.errors));
    const format = row.formats[0]!;
    const path = join(guests, format.url.slice('/catalog/packs/guests/'.length));
    const bytes = await readFile(path);
    assert.equal(format.size, bytes.length);
    assert.equal(format.checksum, `sha256-${createHash('sha256').update(bytes).digest('base64')}`);
    if (row.type === 'partner-kit') continue;
    const mark = expected.marks.find(mark => row.id.endsWith(`/${mark.surface}`))!;
    assert.deepEqual(bytes, Buffer.from(mark.bytes));
    assert.equal(row.meta?.source.reference, mark.source);
    assert.deepEqual(row.meta?.usage, expected.kit.usage);
    assert.equal(row.license, undefined);
    assert.deepEqual(row.rights?.works[0]?.rights[0]?.notices, [expected.kit.usage!.statement]);
    assert.equal(row.rights?.works[0]?.grants, undefined);
    assert.equal(redistribution(row).travels, false, 'an imported record does not grant redistribution');
    assert.notEqual(redistribution(row).unrecorded, true, 'the source and terms are recorded');
  }
  assert.deepEqual((await readdir(guests)).sort(), ['index.json', 'lolly-demo']);
});

test('kit root mounts through the existing shared asset resolver', async () => {
  const catalog = join(root, 'catalog');
  await mkdir(join(catalog, 'assets'), { recursive: true });
  await mkdir(join(root, 'tools'), { recursive: true });
  await writeFile(join(catalog, 'assets/index.json'), JSON.stringify({ assets: [] }));
  await writeFile(join(root, 'profiles.json'), JSON.stringify({ default: 'demo', profiles: { demo: { tools: ['tools'], catalog: 'catalog', assets: ['guests'] } } }));
  const roots = contentRoots({ root, profile: 'demo' });
  assert.ok(readAssetIndex(roots).assets.some(row => row.id === 'guests/lolly-demo/kit'));
  assert.equal(catalogFile('packs/guests/lolly-demo/kit.json', roots), join(guests, 'lolly-demo/kit.json'));
});

test('duplicate imports and bad files leave the existing root unchanged', async () => {
  const before = await readFile(join(guests, 'index.json'));
  const duplicate = await cli(['kit', 'add', page, '--json']);
  assert.equal(duplicate.code, 2, duplicate.stderr);
  assert.equal(JSON.parse(duplicate.stdout).error.kind, 'KIT_EXISTS');
  assert.deepEqual(await readFile(join(guests, 'index.json')), before);
  const bad = expected.marks[0]!;
  const path = join(page, bad.logo.path);
  await writeFile(path, '<svg/>');
  try {
    const failed = await cli(['kit', 'add', page, `--out-dir=${join(root, 'broken', 'guests')}`]);
    assert.notEqual(failed.code, 0);
    assert.match(failed.stderr, /digest/);
    await assert.rejects(readFile(join(root, 'broken', 'guests/index.json')), { code: 'ENOENT' });
  } finally { await writeFile(path, bad.bytes); }
});

test('kit commands refuse malformed arguments and a changed stored kit', async () => {
  for (const args of [['kit', 'add'], ['kit', 'list', 'extra'], ['kit', 'show', '../escape'], ['kit', 'list', '--out-dir'], ['kit', 'list', '--out-dir='], ['kit', 'list', '--unknown']]) {
    const run = await cli([...args, '--json']);
    assert.equal(run.code, 2, `${args}: ${run.stderr}`);
    assert.equal(JSON.parse(run.stdout).ok, false);
  }
  const path = join(guests, 'lolly-demo/kit.json');
  const bytes = await readFile(path);
  await writeFile(path, '{}');
  try {
    const run = await cli(['kit', 'show', 'lolly-demo']);
    assert.equal(run.code, 2);
    assert.match(run.stderr, /checksum/);
  } finally { await writeFile(path, bytes); }
});

test('check accepts repeated kits and refuses any invalid one, including an earlier value', async () => {
  const kits: PartnerKitV1[] = ['northwind', 'harbour'].map(id => ({
    schemaVersion: 1, id, label: id, logos: { mono: { id: `guests/${id}/mono`, version: 1 } }, colours: [], rules: { minSize: { px: 96 } },
  }));
  for (const kit of kits) await writeFile(join(root, `${kit.id}.json`), JSON.stringify(kit));
  await writeFile(join(root, 'design.json'), JSON.stringify(kits.map((kit, i) => ({
    id: kit.id, kind: 'image', image: kit.logos.mono!.id, fit: 'fill', x: i * 300, y: 100, w: 200, h: 48,
  }))));
  const args = ['check', 'design.json', '--browser=off', '--kit=northwind.json', '--kit=harbour.json', '--json'];
  const run = await cli(args);
  assert.equal(run.code, 5, run.stderr);
  const result = JSON.parse(run.stdout).result as { findings: Array<{ message: string }> };
  for (const kit of kits) assert.ok(result.findings.some(f => f.message.includes(`${kit.label}'s mark`)), JSON.stringify(result));
  await writeFile(join(root, 'northwind.json'), '{}');
  const bad = await cli(args);
  assert.equal(bad.code, 2, bad.stderr);
  assert.equal(JSON.parse(bad.stdout).ok, false);
  const empty = await cli(['check', 'design.json', '--kit=', '--kit=harbour.json', '--browser=off', '--json']);
  assert.equal(empty.code, 2);
});
