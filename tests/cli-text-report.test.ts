// SPDX-License-Identifier: MPL-2.0
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, writeFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const repo = fileURLToPath(new URL('../', import.meta.url));
const root = await mkdtemp(join(tmpdir(), 'lolly-text-report-'));
after(() => rm(root, { recursive: true, force: true }));
await mkdir(join(root, 'tools', 'demo-lines'), { recursive: true });
await mkdir(join(root, 'catalog', 'tools'), { recursive: true });
await mkdir(join(root, 'catalog', 'assets'), { recursive: true });
await mkdir(join(root, 'catalog', 'fonts'), { recursive: true });
await copyFile(join(repo, 'shells/web/public/fonts/Outfit[wght].ttf'), join(root, 'catalog/fonts/northwind.ttf'));
await writeFile(join(root, 'catalog/tools/index.json'), '{"version":"1","tools":[{"id":"demo-lines"}]}');
await writeFile(join(root, 'catalog/assets/index.json'), JSON.stringify({ assets: [{
  id: 'demo/font/northwind', type: 'font', name: 'Northwind',
  formats: [{ format: 'ttf', url: '/catalog/fonts/northwind.ttf', checksum: 'sha256-' + createHash('sha256').update(await readFile(join(root, 'catalog/fonts/northwind.ttf'))).digest('hex') }],
  meta: { family: 'Northwind', weight: '100 900', style: 'normal' },
}] }));
await writeFile(join(root, 'tools/demo-lines/tool.json'), JSON.stringify({ id: 'demo-lines', name: 'Lolly Demo', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
  render: { width: 500, height: 500, formats: ['svg', 'emf'] }, inputs: [] }));
await writeFile(join(root, 'tools/demo-lines/template.html'), '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500">' +
  Array.from({ length: 14 }, (_, i) => `<text x="10" y="${20 + i * 30}" font-family="Absent, Northwind" font-size="20">Harbour notice</text>`).join('') + '</svg>');

function cli(...args: string[]) {
  return spawnSync(process.execPath, [join(repo, 'shells/cli/bin/lolly.ts'), 'run', 'demo-lines', '--no-provenance', ...args], {
    encoding: 'utf8', cwd: repo, env: { ...process.env, LOLLY_ROOT: root, LOLLY_STATE_DIR: join(root, 'state'), NO_COLOR: '1' }, maxBuffer: 8 * 1024 * 1024,
  });
}

const SENTENCE = /Absent has no font file in this design system\. 14 lines were drawn in Northwind\./;
const FALLBACK_WARNING = /"Absent" has no font file here\. 14 lines were drawn in Northwind\./;
const REFUSAL = /"Absent" has no font file here, so nothing was written\.[\s\S]*--missing-font=fallback/;

test('by default a face with no font file stops the render, names the family and writes no file', async () => {
  const output = join(root, 'missing.svg');
  const r = cli('--export=svg', `--output=${output}`);
  assert.equal(r.status, 4, r.stderr);
  assert.match(r.stderr, REFUSAL);
  await assert.rejects(access(output));
});

test('with --missing-font=fallback a vector export says on standard error which face drew the words, and standard output is still the file', () => {
  const r = cli('--missing-font=fallback', '--export=svg');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, FALLBACK_WARNING);
  assert.match(r.stdout, /<svg[\s\S]*<path/, 'standard output carries the exported file');
  assert.match(r.stdout.trimEnd(), /<\/svg>$/, 'and nothing after the file');
  assert.doesNotMatch(r.stdout, /font file/);
});

test('strict refuses a face with no font file under fallback too, says why and writes no file', async () => {
  const output = join(root, 'refused.svg');
  const r = cli('--missing-font=fallback', '--strict', '--export=svg', `--output=${output}`);
  assert.equal(r.status, 4, r.stderr);
  assert.match(r.stderr, SENTENCE);
  await assert.rejects(access(output));
});

test('EMF: live text is the reader\'s to draw and is not reported; outlined text is', () => {
  const live = cli('--export=emf', '--text=live', `--output=${join(root, 'live.emf')}`);
  assert.equal(live.status, 0, live.stderr);
  assert.doesNotMatch(live.stderr, /font file/);
  const refused = cli('--export=emf', '--text=outline', `--output=${join(root, 'refused.emf')}`);
  assert.equal(refused.status, 4, refused.stderr);
  assert.match(refused.stderr, REFUSAL);
  const outline = cli('--missing-font=fallback', '--export=emf', '--text=outline', `--output=${join(root, 'outline.emf')}`);
  assert.equal(outline.status, 0, outline.stderr);
  assert.match(outline.stderr, FALLBACK_WARNING);
});

test('--json on a render is still refused: standard output is the file', () => {
  const r = cli('--json', '--export=svg');
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /--json is not available on a render/);
});
