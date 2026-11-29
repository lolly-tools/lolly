// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMockHost } from '../packages/core/src/mock-host.ts';
import { currentQuery, modelValues, mountTool } from '../shells/tui/src/engine-render.ts';
import { readLollyFile } from '../packages/node-shell/src/lolly-file.ts';
import { designSessionOf, render } from '../services/mcp/src/render.ts';

const root = join(import.meta.dirname, '..');
const query = 'url=https%3A%2F%2Fexample.com%2Fnotice&emoji=none&c2pa=0&meta=off&_madewith=0';

test('TUI keeps the stated kind in both its session and its share query', async () => {
  const mounted = await mountTool('qr-code', createMockHost(), `${query}&_comm=service-notice`);
  try {
    assert.equal(mounted.runtime.communication, 'service-notice');
    assert.equal(modelValues(mounted.runtime).__communication, 'service-notice');
    assert.equal(new URLSearchParams(currentQuery(mounted.runtime)).get('_comm'), 'service-notice');
  } finally { mounted.runtime.destroy(); }
});

test('MCP browser-free exports report unknown kinds and keep the same bytes', async () => {
  const plain = await render('qr-code', query, { format: 'svg', noBrowser: true });
  const stated = await render('qr-code', `${query}&_comm=service-notice`, { format: 'svg', noBrowser: true });
  assert.equal(stated.tier, 'A');
  assert.deepEqual(stated.bytes, plain.bytes);
  assert.ok(stated.warnings.some(message => /Communication "service-notice" is not declared/.test(message)), stated.warnings.join('\n'));
  const session = await designSessionOf('boxes=[]&_comm=service-notice');
  assert.equal(readLollyFile(session.bytes).session.__communication, 'service-notice');
});

test('CLI forwards _comm to a render and a share link without changing SVG bytes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'communication-cli-'));
  const cli = (args: string[]) => spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', ...args], {
    cwd: root, encoding: 'utf8', timeout: 60_000,
    env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, 'state'), NO_COLOR: '1' },
  });
  try {
    const args = ['qr-code', '--url=https://example.com/notice', '--emoji=none', '--c2pa=0', '--meta=off', '--_madewith=0'];
    const plain = cli([...args, `--output=${join(dir, 'plain.svg')}`]);
    assert.equal(plain.status, 0, plain.stderr);
    const stated = cli([...args, '--_comm=service-notice', `--output=${join(dir, 'stated.svg')}`]);
    assert.equal(stated.status, 0, stated.stderr);
    assert.match(stated.stderr, /Communication "service-notice" is not declared/);
    assert.deepEqual(readFileSync(join(dir, 'stated.svg')), readFileSync(join(dir, 'plain.svg')));
    const link = cli([...args, '--_comm=service-notice', '--share']);
    assert.equal(link.status, 0, link.stderr);
    assert.match(link.stdout, /_comm=service-notice/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
