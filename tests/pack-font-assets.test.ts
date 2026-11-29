// SPDX-License-Identifier: MPL-2.0
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { unzipSync } from 'fflate';
import { validatePackFonts, ingestPackFonts } from '../scripts/lib/pack-font-assets.ts';
import type { ContentRoots } from '../packages/node-shell/src/content-roots.ts';
import { checkBrandDesign } from '../engine/src/brand-check.ts';
import { validateDocument } from '../engine/src/document-api.ts';
import type { ToolManifest } from '../engine/src/loader.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SOURCE = join(ROOT, 'shells/web/public/fonts/Outfit[wght].ttf');
const bytes = readFileSync(SOURCE);
const tokens = { font: { brand: { $type: 'fontFamily', $value: ['Outfit', 'Northwind', 'sans-serif'] } } };
function fixture(t: TestContext) {
  const dir = mkdtempSync(join(ROOT, 'brands/.font-test-'));
  for (const path of ['catalog/assets', 'catalog/fonts', 'catalog/tools', 'tools']) mkdirSync(join(dir, path), { recursive: true });
  copyFileSync(SOURCE, join(dir, 'catalog/fonts/face.ttf'));
  copyFileSync(join(ROOT, 'shells/web/public/fonts/OFL-Outfit.txt'), join(dir, 'catalog/fonts/notice.txt'));
  const row = { id: 'demo/font/body', name: 'Outfit', type: 'font', version: '1.0.0', license: 'OFL-1.1',
    meta: { family: 'Outfit', weight: '100 900', style: 'normal', licenceFile: '/catalog/fonts/notice.txt' },
    formats: [{ format: 'ttf', url: '/catalog/fonts/face.ttf', checksum: `sha256-${createHash('sha256').update(bytes).digest('base64')}`, size: bytes.length }] };
  const roots: ContentRoots = { profile: 'demo', catalogRoot: join(dir, 'catalog'), toolRoots: [], assetRoots: [], exclude: new Set(), unlist: new Set() };
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, row, roots };
}

test('validator compares family, range, style, file, notice and checksum with field-specific failures', async t => {
  const { row, roots } = fixture(t);
  assert.deepEqual(await validatePackFonts([row], roots), { errors: [], warnings: [] });
  const cases: Array<{ field: string; change: (bad: typeof row) => void }> = [
    { field: 'meta.family', change: bad => { bad.meta.family = 'Harbour'; } },
    { field: 'meta.weight', change: bad => { bad.meta.weight = '200 800'; } },
    { field: 'meta.weight', change: bad => { bad.meta.weight = '900 100'; } },
    { field: 'meta.style', change: bad => { bad.meta.style = 'italic'; } },
    { field: 'formats[0].url', change: bad => { bad.formats[0]!.url = '/catalog/fonts/missing.ttf'; } },
    { field: 'meta.licenceFile', change: bad => { bad.meta.licenceFile = '/catalog/fonts/missing.txt'; } },
    { field: 'formats[0].checksum', change: bad => { bad.formats[0]!.checksum = 'sha256-wrong'; } },
  ];
  for (const { field, change } of cases) {
    const bad = structuredClone(row); change(bad);
    const result = await validatePackFonts([bad], roots);
    assert.ok(result.errors.some(error => error.includes(field)), `${field}: ${result.errors.join('\n')}`);
  }
});

test('validator lists an unindexed file and unrecorded licence without disabling legacy fonts', async t => {
  const { row, roots, dir } = fixture(t);
  copyFileSync(SOURCE, join(dir, 'catalog/fonts/extra.ttf'));
  const noLicense = { ...row, license: undefined };
  const result = await validatePackFonts([noLicense], roots);
  assert.deepEqual(result.errors, []);
  assert.ok(result.warnings.some(w => w.includes('extra.ttf') && w.includes('no font row')));
  assert.ok(result.warnings.some(w => w.includes('license:')));
});

test('ingest --font adds a face and notice from metadata without replacing other rows, and repeats safely', async t => {
  const { dir } = fixture(t);
  const indexPath = join(dir, 'catalog/assets/index.json');
  writeFileSync(indexPath, JSON.stringify({ assets: [{ id: 'demo/tokens/brand', type: 'tokens' }] }));
  const run = () => spawnSync(process.execPath, ['scripts/ingest-brand.ts', '--name=demo', `--out=${relative(ROOT, dir)}`, '--font', SOURCE], { cwd: ROOT, encoding: 'utf8' });
  for (let count = 0; count < 2; count++) {
    const result = run(); assert.equal(result.status, 0, result.stderr);
  }
  const index = JSON.parse(readFileSync(indexPath, 'utf8')) as { assets: Array<{ id: string; type: string; meta?: { family: string; weight: string; licenceFile: string }; formats?: Array<{ url: string }> }> };
  assert.equal(index.assets.length, 2);
  assert.equal(index.assets[0]!.id, 'demo/tokens/brand');
  const face = index.assets.find(row => row.type === 'font')!;
  assert.equal(face.meta!.family, 'Outfit'); assert.equal(face.meta!.weight, '100 900');
  assert.deepEqual(readFileSync(join(dir, face.formats![0]!.url.slice(1))), bytes);
  assert.deepEqual(readFileSync(join(dir, face.meta!.licenceFile.slice(1))), readFileSync(join(ROOT, 'shells/web/public/fonts/OFL-Outfit.txt')));
});

test('font ingest preflights every file before changing an existing index', async t => {
  const { dir } = fixture(t);
  const indexPath = join(dir, 'catalog/assets/index.json');
  const before = JSON.stringify({ assets: [] }); writeFileSync(indexPath, before);
  const bad = join(dir, 'bad.ttf'); writeFileSync(bad, 'not a font');
  await assert.rejects(ingestPackFonts(dir, 'demo', [SOURCE, bad]), /font format/);
  assert.equal(readFileSync(indexPath, 'utf8'), before);
});

test('instance pack uses table rows with arbitrary filenames and no font recipe', t => {
  const { dir, row } = fixture(t);
  writeFileSync(join(dir, 'catalog/assets/tokens.json'), JSON.stringify(tokens));
  const tokenBytes = readFileSync(join(dir, 'catalog/assets/tokens.json'));
  const token = { id: 'demo/tokens/brand', type: 'tokens', formats: [{ format: 'json', url: '/catalog/assets/tokens.json', checksum: `sha256-${createHash('sha256').update(tokenBytes).digest('base64')}` }] };
  writeFileSync(join(dir, 'catalog/assets/index.json'), JSON.stringify({ assets: [row, token] }));
  writeFileSync(join(dir, 'catalog/tools/index.json'), JSON.stringify({ tools: [] }));
  writeFileSync(join(dir, 'pack.json'), JSON.stringify({ name: 'Lolly Demo', publisher: 'Lolly', version: '1.0.0', tokensAsset: token.id, logos: {}, includeAssetFamilies: ['demo/'], excludeAssetFamilies: [] }));
  const brand = relative(join(ROOT, 'brands'), dir);
  const result = spawnSync(process.execPath, ['scripts/build-instance-pack.ts', '--brand', brand, '--out', join(dir, 'out')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const packed = unzipSync(readFileSync(join(dir, 'out', `${brand}-brand-1.0.0.lolly`)));
  const rows = JSON.parse(new TextDecoder().decode(packed['fonts.json'])) as Array<{ file: string; meta: { family: string; weight: string } }>;
  assert.equal(rows[0]!.meta.family, 'Outfit'); assert.equal(rows[0]!.meta.weight, '100 900');
  assert.deepEqual(Buffer.from(packed[rows[0]!.file]!), bytes);
  assert.ok(packed['catalog/fonts/notice.txt']); assert.ok(packed['fonts/notice.txt']);
});

test('check compares every token family and validate admits only supplied families on brandFonts', () => {
  const check = checkBrandDesign([{ id: 'title', text: 'Harbour', font: 'sans' }, { id: 'second', text: 'Northwind', font: 'Northwind' }], tokens);
  assert.equal(check.checked.fonts, 2); assert.deepEqual(check.findings, []);
  assert.equal(checkBrandDesign([{ id: 'title', text: 'Harbour', font: 'Outfit, Absent' }], tokens).findings[0]?.status, 'review');
  const manifest = { inputs: [{ id: 'boxes', type: 'blocks', fields: [
    { id: 'font', type: 'select', brandFonts: true, options: [{ value: 'sans', label: 'Sans' }] },
    { id: 'other', type: 'select', options: [{ value: 'sans', label: 'Sans' }] },
  ] }] } as ToolManifest;
  const value = { boxes: [{ font: 'Outfit' }] };
  // No list given: the caller cannot judge a family, so the value passes. An empty list refuses.
  assert.equal(validateDocument({ kind: 'inputs', manifest, value }).ok, true);
  assert.equal(validateDocument({ kind: 'inputs', manifest, value }, { fontFamilies: [] }).ok, false);
  assert.equal(validateDocument({ kind: 'inputs', manifest, value }, { fontFamilies: ['Outfit'] }).ok, true);
  const refused = validateDocument({ kind: 'inputs', manifest, value: { boxes: [{ font: 'Absent', other: 'Outfit' }] } }, { fontFamilies: ['Outfit'] });
  assert.deepEqual(refused.errors.map(error => error.path), ['/boxes/0/font', '/boxes/0/other']);
});
