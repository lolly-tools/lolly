// SPDX-License-Identifier: MPL-2.0
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { unzipSync } from 'fflate';
import { contentRoots } from '../src/content-roots.ts';
import { readNodeFontTable, tableFont, tableStandIn, packStaticFace, readPackFontFaces } from '../src/pack-fonts.ts';
import { createTextReport, textReportLines, textReportMissingFiles } from '../../../engine/src/export-text-report.ts';
import { createNodeTextAPI } from '../src/text.ts';
import { measureTextNode, measureFontsFromTokens } from '../src/text-measure.ts';
import { createNodeDesignSystem, addNodeDesignResources, activateNodeDesignSystem, exportActiveDesignSystem } from '../src/design-systems.ts';
import { outlineSvgText } from '../../../shells/cli/src/svg-outline.ts';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const bytes = readFileSync(join(ROOT, 'shells/web/public/fonts/Outfit[wght].ttf'));
const faceRow = (family = 'Outfit', url = '/catalog/fonts/face.ttf') => ({
  id: 'demo/font/body', type: 'font', meta: { family, weight: '100 900', style: 'normal' },
  formats: [{ format: 'ttf', url, checksum: `sha256-${createHash('sha256').update(bytes).digest('base64')}` }],
});
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'font-root-'));
  for (const dir of ['tools', 'catalog/assets', 'catalog/fonts/ttf', 'state']) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, 'catalog/fonts/face.ttf'), bytes);
  writeFileSync(join(root, 'catalog/assets/index.json'), JSON.stringify({ assets: [faceRow()] }));
  const oldState = process.env.LOLLY_STATE_DIR;
  process.env.LOLLY_STATE_DIR = join(root, 'state');
  t.after(() => {
    if (oldState === undefined) delete process.env.LOLLY_STATE_DIR; else process.env.LOLLY_STATE_DIR = oldState;
    rmSync(root, { recursive: true, force: true });
  });
  return root;
}

test('a declared variable file resolves every weight without a filename convention and outlines SVG', async t => {
  const root = fixture(t);
  const host = createNodeTextAPI({ repoRoot: root });
  for (const weight of [100, 325, 650, 900]) {
    const face = await host.fontUrl!('Outfit', { weight });
    assert.deepEqual(face, { url: '/catalog/fonts/face.ttf', variations: [`wght=${weight}`] });
    const result = await host.toPath({ text: 'Harbour', fontUrl: face!.url, variations: face!.variations, fontSize: 32 });
    assert.ok(result.d.length > 0);
    assert.equal(result.notdef ?? 0, 0);
  }
  assert.equal(await host.fontUrl!('Outfit', { italic: true }), null);
  const dom = new JSDOM('<!DOCTYPE html><body><svg xmlns="http://www.w3.org/2000/svg"><text font-family="Outfit" font-weight="650" font-size="32" x="0" y="40">Harbour</text></svg></body>');
  t.after(() => dom.window.close());
  const result = await outlineSvgText(dom.window.document.querySelector('svg')!, { text: host } as Parameters<typeof outlineSvgText>[1]);
  assert.equal(result.outlined, 1);
  assert.equal(result.fallbacks.length, 0);
  assert.equal(dom.window.document.querySelectorAll('text').length, 0);
  assert.ok(dom.window.document.querySelector('path'));
});

test('measure uses the pack file, preserves platform metrics, and reports roots on a miss', async t => {
  const root = fixture(t);
  const spec = { text: 'Harbour water', font: 'Outfit', weight: 650, size: 32, width: 420 };
  const fromPack = await measureTextNode(spec, { repoRoot: root });
  const fromPlatform = await measureTextNode(spec, { repoRoot: ROOT });
  assert.equal(fromPack.font.file, '/catalog/fonts/face.ttf');
  assert.deepEqual(fromPack.lines, fromPlatform.lines);
  assert.equal(fromPack.height, fromPlatform.height);
  await assert.rejects(measureTextNode({ ...spec, font: 'Absent Face' }, { repoRoot: root }), error => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /No font file/);
    assert.ok(error.message.includes(join(root, 'catalog')));
    assert.ok(error.message.includes(join(root, 'shells/web/public/fonts')));
    return true;
  });
  const run = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'measure', '--text=Harbour', '--font=Outfit', '--weight=650', '--width=420', '--json'], {
    cwd: ROOT, env: { ...process.env, LOLLY_ROOT: root }, encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(run.stdout).result.font.file, '/catalog/fonts/face.ttf');
});

test('legacy catalog filenames still answer and a row takes precedence over platform files', async t => {
  const root = fixture(t);
  writeFileSync(join(root, 'catalog/fonts/ttf/Northwind-Regular.ttf'), bytes);
  const host = createNodeTextAPI({ repoRoot: root });
  assert.deepEqual(await host.fontUrl!('Northwind'), { url: '/catalog/fonts/ttf/Northwind-Regular.ttf' });
  const table = await readNodeFontTable(root);
  assert.equal(tableFont(table, 'Outfit', { weight: 650 })?.url, '/catalog/fonts/face.ttf');
  assert.equal(packStaticFace('Outfit-Medium.ttf', contentRoots({ root })), false, 'a variable file is not a named static face');
  const row = faceRow(); row.meta.weight = '500';
  writeFileSync(join(root, 'catalog/assets/index.json'), JSON.stringify({ assets: [row] }));
  assert.equal(packStaticFace('Outfit-Medium.ttf', contentRoots({ root })), true, 'static metadata works with an arbitrary filename');
});

test('the active terminal system overrides the pack, exports fonts and unloads on a switch', async t => {
  const root = fixture(t);
  await createNodeDesignSystem({ label: 'Northwind', tokens: { font: { brand: { $type: 'fontFamily', $value: ['Outfit'] } } } });
  await addNodeDesignResources([{ name: 'body.ttf', bytes }]);
  const table = await readNodeFontTable(root);
  assert.equal(table.system.length, 1);
  assert.match(tableFont(table, 'Outfit', { weight: 575 })!.url, /^file:/);
  const result = await measureTextNode({ text: 'Harbour', font: 'Outfit', width: 420, weight: 575 }, { repoRoot: root });
  assert.match(result.font.file, /^file:/);
  const packed = unzipSync((await exportActiveDesignSystem()).bytes);
  const rows = JSON.parse(new TextDecoder().decode(packed['fonts.json'])) as Array<{ file: string; meta: { family: string; weight: string } }>;
  assert.equal(rows.length, 1);
  assert.equal(rows[0]!.meta.weight, '100 900');
  assert.deepEqual(Buffer.from(packed[rows[0]!.file]!), bytes);
  assert.equal(Object.keys(packed).filter(file => file.endsWith('.ttf')).length, 1, 'one file serves both the font and retained-resource rows');
  const other = await createNodeDesignSystem({ label: 'Harbour', tokens: null });
  await activateNodeDesignSystem(other.id);
  assert.equal((await readNodeFontTable(root)).system.length, 0);
  assert.equal((await createNodeTextAPI({ repoRoot: root }).fontUrl!('Outfit'))!.url, '/catalog/fonts/face.ttf');
  assert.equal(measureFontsFromTokens({ font: { brand: { $type: 'fontFamily', $value: ['Outfit', 'sans-serif'] } } }).brand, 'Outfit');
});


test('shared faces join the table while an inactive companion stays out', async t => {
  const root = fixture(t);
  const companion = { ...faceRow('Harbour'), id: 'harbour/font/body' };
  writeFileSync(join(root, 'catalog/assets/index.json'), JSON.stringify({ assets: [faceRow(), companion],
    companionDesignSystems: [{ tokens: 'harbour/tokens/brand', label: 'Harbour', assets: ['harbour/'] }] }));
  const sharedDir = join(root, 'shared'); mkdirSync(sharedDir);
  writeFileSync(join(sharedDir, 'index.json'), JSON.stringify({ assets: [{ ...faceRow('Northwind'), id: 'shared/font/body' }] }));
  const roots = { ...contentRoots({ root }), assetRoots: [{ name: 'shared', dir: sharedDir }] };
  assert.deepEqual(readPackFontFaces(roots).map(face => face.family), ['Northwind', 'Outfit']);
});

test('a declared woff2 face supplies decoded outlines and vertical metrics', async t => {
  const root = fixture(t);
  const source = readFileSync(join(ROOT, 'shells/web/public/fonts/Outfit-latin[wght].woff2'));
  writeFileSync(join(root, 'catalog/fonts/body.woff2'), source);
  const row = faceRow('Outfit', '/catalog/fonts/body.woff2'); row.formats[0]!.format = 'woff2';
  row.formats[0]!.checksum = `sha256-${createHash('sha256').update(source).digest('base64')}`;
  writeFileSync(join(root, 'catalog/assets/index.json'), JSON.stringify({ assets: [row] }));
  const result = await measureTextNode({ text: 'Harbour', font: 'Outfit', width: 420, weight: 500 }, { repoRoot: root });
  assert.equal(result.font.file, '/catalog/fonts/body.woff2');
  assert.equal(result.uncovered?.length ?? 0, 0);
  assert.ok(!result.notes.some(note => /no vertical metrics/.test(note)));
});

test('CLI check and compose measure the declared pack face', t => {
  const root = fixture(t);
  const tokenFile = join(root, 'tokens.json');
  writeFileSync(tokenFile, JSON.stringify({ font: Object.fromEntries(['brand', 'display', 'mono', 'italic'].map(slot => [slot, { $type: 'fontFamily', $value: ['Outfit'] }])) }));
  const document = join(root, 'document.json');
  writeFileSync(document, JSON.stringify({ boxes: [
    { id: 'page', kind: 'frame', x: 0, y: 0, w: 800, h: 600 },
    { id: 'title', kind: 'text', frame: 'page', x: 20, y: 20, w: 600, h: 100, text: 'Harbour', font: 'Outfit', fontSize: 32, fontWeight: 500 },
  ] }));
  const run = (args: string[]) => spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', ...args, `--file=${tokenFile}`, '--json'], {
    cwd: ROOT, env: { ...process.env, LOLLY_ROOT: root }, encoding: 'utf8', timeout: 90_000,
  });
  const checked = run(['check', document, '--browser=off']);
  assert.ok(checked.status === 0 || checked.status === 5, checked.stderr);
  const report = JSON.parse(checked.stdout).result;
  assert.match(report.families.render.reason, /1 plain text layer.*measured/);
  assert.doesNotMatch(report.families.render.reason, /No font file/);
  const spec = join(root, 'spec.json');
  writeFileSync(spec, JSON.stringify({ slides: [{ archetype: 'title', slots: { title: 'Harbour water', subtitle: 'Northwind team' } }] }));
  const composed = run(['compose', spec]);
  assert.equal(composed.status, 0, composed.stderr);
  const result = JSON.parse(composed.stdout).result;
  assert.ok(result.report.slides[0].fit.length > 0);
  assert.ok(result.report.slides[0].fit.every((fit: { lines: number }) => fit.lines > 0));
  assert.doesNotMatch(JSON.stringify(result.report), /No font file|font\.unavailable/);
});

// Plan 376 M5: a face with no file. Harbour Sans is an invented face (the Outfit file under
// another name) that a fixture pack gives as the stand-in for Arial and Helvetica.
function standInFixture(t: TestContext): string {
  const root = fixture(t);
  writeFileSync(join(root, 'catalog/fonts/harbour.ttf'), bytes);
  const standIn = { ...faceRow('Harbour Sans', '/catalog/fonts/harbour.ttf'), id: 'demo/font/harbour-sans' };
  standIn.meta = { ...standIn.meta, standsInFor: ['Arial', 'Helvetica'] } as typeof standIn.meta;
  // Helvetica has a file of its own, so the stand-in is not used for Helvetica.
  const helvetica = { ...faceRow('Helvetica', '/catalog/fonts/face.ttf'), id: 'demo/font/helvetica' };
  writeFileSync(join(root, 'catalog/assets/index.json'), JSON.stringify({ assets: [faceRow(), standIn, helvetica] }));
  return root;
}

test('the three cases in the terminal: a file, a stand-in, neither', async t => {
  const root = standInFixture(t);
  const host = createNodeTextAPI({ repoRoot: root });
  assert.deepEqual(await host.fontUrl!('Outfit', { weight: 600 }), { url: '/catalog/fonts/face.ttf', variations: ['wght=600'] });
  assert.deepEqual(await host.fontUrl!('Helvetica'), { url: '/catalog/fonts/face.ttf', variations: ['wght=400'] }, 'a family with its own file keeps it');
  assert.deepEqual(await host.fontUrl!('Arial', { weight: 700 }), { url: '/catalog/fonts/harbour.ttf', variations: ['wght=700'], standIn: 'Harbour Sans' });
  assert.equal(await host.fontUrl!('Arial', { italic: true }), null, 'the stand-in has no italic, so an italic run keeps its fallback');
  assert.equal(await host.fontUrl!('Georgia'), null);
  const table = await readNodeFontTable(root);
  assert.equal(tableFont(table, 'Arial'), undefined, 'the table lookup a pack face answers is the family\'s own');
  assert.deepEqual(tableStandIn(table, 'Arial'), { url: '/catalog/fonts/harbour.ttf', variations: ['wght=400'], standIn: 'Harbour Sans' });
  assert.equal(tableStandIn(table, 'Georgia'), undefined);

  const measured = await measureTextNode({ text: 'Harbour Shire Water', font: 'Arial', weight: 650, size: 32, width: 420 }, { repoRoot: root });
  assert.equal(measured.font.file, '/catalog/fonts/harbour.ttf', 'measure reads the stand-in an export draws');

  const dom = new JSDOM(`<!DOCTYPE html><body><svg xmlns="http://www.w3.org/2000/svg">
    <text font-family="Outfit" font-size="32" x="0" y="40">Harbour</text>
    <text font-family="Arial, sans-serif" font-size="32" x="0" y="80">Shire</text>
    <text font-family="Arial" font-weight="700" font-size="32" x="0" y="120">Water</text>
    <text font-family="Georgia" font-size="32" x="0" y="160">Northwind</text>
  </svg></body>`);
  t.after(() => dom.window.close());
  const report = createTextReport('outline');
  const result = await outlineSvgText(dom.window.document.querySelector('svg')!, { text: host } as Parameters<typeof outlineSvgText>[1], { textReport: report });
  assert.equal(result.outlined, 3);
  assert.deepEqual(result.fallbacks.map(f => f.text), ['Northwind'], 'no file and no stand-in keeps today\'s live text and its warning');
  assert.deepEqual(report.report().faces.map(f => [f.asked, f.drawn, f.how, f.runs]), [
    ['Arial', 'Harbour Sans', 'outlined', 2], ['Georgia', 'Georgia', 'live', 1], ['Outfit', 'Outfit', 'outlined', 1],
  ]);
  // Georgia, a named family with no file, is reported as one, as the web walker reports
  // the same run (plan 399); that report is what the missing-font check reads.
  assert.deepEqual(textReportLines(report.report()), [
    'Arial is drawn with Harbour Sans, the stand-in this design system gives.',
    'Georgia has no font file in this design system. 1 line was kept as live text.',
  ]);
  assert.deepEqual(textReportMissingFiles(report.report()).map(f => f.asked), ['Georgia'], 'a strict run accepts a stand-in and refuses only the family with no file');
});

test('CLI check reports a family with no file and a family drawn by its stand-in', t => {
  const root = standInFixture(t);
  const tokenFile = join(root, 'tokens.json');
  writeFileSync(tokenFile, JSON.stringify({ font: { brand: { $type: 'fontFamily', $value: ['Arial', 'sans-serif'] } } }));
  const document = join(root, 'document.json');
  writeFileSync(document, JSON.stringify({ boxes: [
    { id: 'page', kind: 'frame', x: 0, y: 0, w: 800, h: 600 },
    { id: 'title', kind: 'text', frame: 'page', x: 20, y: 20, w: 600, h: 100, text: 'Harbour', font: 'sans', fontSize: 32 },
    { id: 'kept', kind: 'text', frame: 'page', x: 20, y: 140, w: 600, h: 100, text: 'Shire', font: 'Outfit', fontSize: 32 },
    { id: 'missing', kind: 'text', frame: 'page', x: 20, y: 260, w: 600, h: 100, text: 'Water', font: 'Georgia', fontSize: 32 },
  ] }));
  const checked = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'check', document, '--browser=off', `--file=${tokenFile}`, '--json'], {
    cwd: ROOT, env: { ...process.env, LOLLY_ROOT: root }, encoding: 'utf8', timeout: 90_000,
  });
  assert.ok(checked.status === 0 || checked.status === 5, checked.stderr);
  const findings = (JSON.parse(checked.stdout).result.findings as Array<{ code: string; severity: string; layerId?: string; message: string }>)
    .filter(f => f.code.startsWith('brand.font.') && !f.code.endsWith('.review') && !f.code.endsWith('.unknown'));
  assert.deepEqual(findings.map(f => [f.code, f.severity, f.layerId, f.message]), [
    ['brand.font.stand-in', 'info', 'title', 'Arial is drawn with Harbour Sans, the stand-in this design system gives.'],
    ['brand.font.no-file', 'warn', 'missing', 'Georgia has no font file in this design system.'],
  ]);
});

test('a family drawn by the shared stand-in root says Lolly supplies the face', t => {
  const dir = mkdtempSync(join(tmpdir(), 'stand-in-check-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const tokenFile = join(dir, 'tokens.json');
  writeFileSync(tokenFile, JSON.stringify({ font: { brand: { $type: 'fontFamily', $value: ['Arial', 'sans-serif'] } } }));
  const document = join(dir, 'document.json');
  writeFileSync(document, JSON.stringify({ boxes: [
    { id: 'page', kind: 'frame', x: 0, y: 0, w: 800, h: 600 },
    { id: 'title', kind: 'text', frame: 'page', x: 20, y: 20, w: 600, h: 100, text: 'Harbour', font: 'sans', fontSize: 32 },
  ] }));
  // The real tree: every profile mounts community/stand-in-fonts.
  const checked = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'check', document, '--browser=off', `--file=${tokenFile}`, '--json'], {
    cwd: ROOT, env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, 'state') }, encoding: 'utf8', timeout: 90_000,
  });
  assert.ok(checked.status === 0 || checked.status === 5, checked.stderr);
  const findings = JSON.parse(checked.stdout).result.findings as Array<{ code: string; message: string }>;
  assert.deepEqual(findings.filter(f => f.code === 'brand.font.stand-in').map(f => f.message), ['Arial is drawn with Arimo, a stand-in Lolly supplies.']);
});
