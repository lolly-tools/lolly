// SPDX-License-Identifier: MPL-2.0
/** `lolly assets <folder>` (shells/cli/src/library.ts), driven as a script drives the command. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../shells/cli/bin/lolly.ts', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'lolly-cli-library-'));
after(() => rmSync(root, { recursive: true, force: true }));
mkdirSync(join(root, 'logo'));
writeFileSync(join(root, 'logo', 'cube.obj'), 'v 0 0 0\nv 10 5 20\nf 1 2 1\n');
writeFileSync(join(root, 'logo', 'mark.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"/>');
const lolly = (...args: string[]) => spawnSync(process.execPath, [CLI, 'assets', ...args], { encoding: 'utf8', cwd: root, env: { ...process.env, LOLLY_PROFILE: 'lolly-start' } });

test('a path lists the folder and a bare word searches the catalog', () => {
  const run = lolly('./logo', '--json');
  assert.equal(run.status, 0, run.stderr);
  const { result } = JSON.parse(run.stdout) as { result: { total: number; files: Array<{ id: string; type: string; millimetres?: number[]; width?: number }> } };
  assert.deepEqual(result.files.map(file => [file.id, file.type, file.millimetres ?? file.width]), [['cube.obj', 'model', [10, 20, 5]], ['mark.svg', 'vector', 40]]);
  assert.match(lolly('logo').stdout, /^Catalog assets matching "logo"/);
});

test('an unknown sort or kind and a folder flag without a folder are usage errors', () => {
  for (const args of [['./logo', '--sort=colour'], ['./logo', '--type=photo'], ['logo', '--duplicates']]) assert.equal(lolly(...args).status, 2, args.join(' '));
});
