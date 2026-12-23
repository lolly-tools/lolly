// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const root = new URL('../', import.meta.url).pathname;

test('lolly system palette prints a palette and writes each kind by its extension', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lolly-palette-'));
  const run = (...args: string[]) => spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'system', 'palette', ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, LOLLY_PROFILE: 'lolly-demo', LOLLY_STATE_DIR: dir, HOME: dir, NO_COLOR: '1' },
  });
  try {
    const printed = run();
    assert.equal(printed.status, 0, printed.stderr);
    assert.match(printed.stdout, /^GIMP Palette\nName: Lolly Demo\n/);
    for (const [name, start] of [['b.gpl', 'GIMP'], ['b.ase', 'ASEF'], ['b.zip', 'PK']] as const) {
      const done = run(`--output=${join(dir, name)}`);
      assert.equal(done.status, 0, done.stderr);
      assert.equal(readFileSync(join(dir, name)).subarray(0, start.length).toString('latin1'), start);
    }
    const wrong = run(`--output=${join(dir, 'b.png')}`);
    assert.notEqual(wrong.status, 0);
    assert.equal(existsSync(join(dir, 'b.png')), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
