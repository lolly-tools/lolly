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

test('CLI vector envelope carries the report and prints the shared sentence', () => {
  const r = cli('--json', '--export=svg');
  assert.equal(r.status, 0, r.stderr);
  const env = JSON.parse(r.stdout);
  assert.equal(env.ok, true);
  assert.deepEqual(env.result.textReport, { textReport: 1, mode: 'outline', hiddenText: false, tagged: false,
    faces: [{ asked: 'Absent', drawn: 'Northwind', how: 'stand-in', why: 'no-file', runs: 14 }] });
  assert.match(r.stderr, /Absent has no font file in this design system\. 14 lines were drawn in Northwind\./);
  assert.match(Buffer.from(env.result.base64, 'base64').toString(), /<path/);
});

test('strict refuses a stand-in with its report and writes no file', async () => {
  const output = join(root, 'refused.svg');
  const r = cli('--json', '--strict', '--export=svg', `--output=${output}`);
  assert.equal(r.status, 4, r.stderr);
  assert.equal(JSON.parse(r.stdout).result.textReport.faces[0].how, 'stand-in');
  await assert.rejects(access(output));
});

test('EMF live and outline report the actual emitted mode', () => {
  for (const mode of ['live', 'outline']) {
    const r = cli('--json', '--export=emf', `--text=${mode}`);
    assert.equal(r.status, 0, r.stderr);
    const report = JSON.parse(r.stdout).result.textReport;
    assert.equal(report.mode, mode);
    assert.equal(report.faces[0].runs, 14);
    assert.equal(report.faces[0].how, mode === 'live' ? 'live' : 'stand-in');
  }
});
