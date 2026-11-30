// SPDX-License-Identifier: MPL-2.0
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { contentRoots, materializeInto } from '../src/content-roots.ts';
import { createNodeTextAPI } from '../src/text.ts';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const bytes = readFileSync(join(repo, 'shells/web/public/fonts/Outfit[wght].ttf'));
const checksum = `sha256-${createHash('sha256').update(bytes).digest('base64')}`;
const row = (name: string, facts: Record<string, unknown> = { license: 'OFL-1.1' }) => ({
  id: `demo/font/${name}`, type: 'font', ...facts,
  meta: { family: 'Northwind', weight: '100 900', style: 'normal', licenceFile: '/catalog/fonts/NOTICE.txt' },
  formats: [{ format: 'ttf', url: `/catalog/fonts/${name}.ttf`, checksum }],
});
function fixture(t: TestContext, rows = [row('open')]) {
  const dir = mkdtempSync(join(tmpdir(), 'font-delivery-'));
  const root = join(dir, 'owner'), dist = join(dir, 'dist');
  for (const path of ['tools/demo-type', 'catalog/assets', 'catalog/tools', 'catalog/fonts']) mkdirSync(join(root, path), { recursive: true });
  writeFileSync(join(root, 'catalog/assets/index.json'), JSON.stringify({ assets: rows }, null, 4) + '\n');
  writeFileSync(join(root, 'catalog/tools/index.json'), '{"version":"1","tools":[{"id":"demo-type"}]}');
  writeFileSync(join(root, 'catalog/fonts/NOTICE.txt'), 'Northwind notice');
  for (const face of rows) writeFileSync(join(root, face.formats[0]!.url.slice(1)), bytes);
  writeFileSync(join(root, 'tools/demo-type/tool.json'), JSON.stringify({ id: 'demo-type', name: 'Lolly Demo', version: '1.0.0', engineVersion: '^1.0.0', status: 'community', render: { width: 500, height: 100, formats: ['svg'] }, inputs: [] }));
  writeFileSync(join(root, 'tools/demo-type/template.html'), '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="100"><text x="10" y="50" font-size="32" font-family="Northwind">Harbour</text></svg>');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { root, dist, dir };
}
function files(root: string, prefix = ''): Record<string, string> {
  return Object.fromEntries(readdirSync(join(root, prefix), { withFileTypes: true }).flatMap(entry => {
    const path = prefix + entry.name;
    return entry.isDirectory() ? Object.entries(files(root, path + '/')) : [[path, createHash('sha256').update(readFileSync(join(root, path))).digest('hex')]];
  }));
}

test('an open-only pack produces identical files and outlined SVG bytes before and after materialization', t => {
  const { root, dist, dir } = fixture(t);
  const warn = t.mock.method(console, 'warn', () => {});
  materializeInto(dist, contentRoots({ root }));
  assert.deepEqual(files(dist), files(root));
  assert.equal(warn.mock.callCount(), 0);
  const render = (content: string) => spawnSync(process.execPath, [join(repo, 'shells/cli/bin/lolly.ts'), 'run', 'demo-type', '--export=svg', '--text=outline', '--no-provenance'], {
    cwd: repo, env: { ...process.env, LOLLY_ROOT: content, LOLLY_STATE_DIR: join(dir, 'state') }, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  });
  const before = render(root), after = render(dist);
  assert.equal(before.status, 0, before.stderr);
  assert.equal(after.status, 0, after.stderr);
  assert.match(before.stdout, /<path/);
  assert.equal(after.stdout, before.stdout);
});

test('public delivery holds recorded and unreadable rights, warns on unrecorded rights, and leaves the owner able to draw', async t => {
  const rows = [row('open'), row('house', { license: 'Authorised users only' }), row('missing', {}), row('unreadable', { rights: {} }), row('invalid', { license: 9 })];
  const { root, dist } = fixture(t, rows);
  const before = files(root);
  const warn = t.mock.method(console, 'warn', () => {});
  materializeInto(dist, contentRoots({ root }));
  assert.deepEqual(JSON.parse(readFileSync(join(dist, 'catalog/assets/index.json'), 'utf8')).assets.map((asset: { id: string }) => asset.id), ['demo/font/open', 'demo/font/missing']);
  for (const name of ['house', 'unreadable', 'invalid']) assert.equal(existsSync(join(dist, `catalog/fonts/${name}.ttf`)), false);
  assert.equal(existsSync(join(dist, 'catalog/fonts/missing.ttf')), true);
  assert.ok(warn.mock.calls.some(call => String(call.arguments[0]).includes('included with warning; licence not recorded')));
  assert.ok(warn.mock.calls.some(call => /demo\/font\/house.*held.*Authorised users only was not recognised/.test(String(call.arguments[0]))));
  assert.deepEqual(files(root), before);
  const text = createNodeTextAPI({ repoRoot: root });
  const path = await text.toPath({ text: 'Harbour', fontUrl: '/catalog/fonts/house.ttf', fontSize: 32 });
  assert.ok(path.d.length > 0);
});

test('shared and companion font files and every copied index obey the delivery gate', t => {
  const { root, dist, dir } = fixture(t);
  const shared = join(dir, 'shared'), companion = join(dir, 'companion');
  mkdirSync(shared); mkdirSync(join(companion, 'assets'), { recursive: true }); mkdirSync(join(companion, 'fonts'));
  const sharedRow = { ...row('shared', { license: 'House licence' }), formats: [{ format: 'ttf', url: '/catalog/packs/shared/face.ttf', checksum }] };
  const companionRow = row('companion', { license: 'House licence' });
  writeFileSync(join(shared, 'index.json'), JSON.stringify({ assets: [sharedRow] }));
  writeFileSync(join(shared, 'face.ttf'), bytes);
  writeFileSync(join(companion, 'assets/index.json'), JSON.stringify({ assets: [companionRow] }));
  writeFileSync(join(companion, 'fonts/companion.ttf'), bytes);
  writeFileSync(join(companion, 'fonts/NOTICE.txt'), 'Northwind notice');
  t.mock.method(console, 'warn', () => {});
  materializeInto(dist, { ...contentRoots({ root }), assetRoots: [{ name: 'shared', dir: shared }], companions: [{ catalogDir: companion, label: 'Harbour', tokens: 'demo/tokens/companion', assets: ['demo/font/companion'] }] });
  assert.equal(existsSync(join(dist, 'catalog/packs/shared/face.ttf')), false);
  assert.equal(existsSync(join(dist, 'catalog/fonts/companion.ttf')), false);
  assert.deepEqual(JSON.parse(readFileSync(join(dist, 'catalog/packs/shared/index.json'), 'utf8')).assets, []);
  assert.equal(JSON.parse(readFileSync(join(dist, 'catalog/assets/index.json'), 'utf8')).assets.length, 1);
});

test('a restricted font served from a tool directory is also held out of the completed build', t => {
  const face = { ...row('house', { license: 'House licence' }), formats: [{ format: 'ttf', url: '/tools/demo-type/face.ttf', checksum }] };
  const { root, dist } = fixture(t, [face]);
  t.mock.method(console, 'warn', () => {});
  materializeInto(dist, contentRoots({ root }));
  assert.equal(existsSync(join(dist, 'tools/demo-type/face.ttf')), false);
  assert.equal(existsSync(join(root, 'tools/demo-type/face.ttf')), true);
});
