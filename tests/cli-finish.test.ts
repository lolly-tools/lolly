// SPDX-License-Identifier: MPL-2.0
/**
 * `--finish=<value>` on the command line (engine 1.407): the CLI spelling of a link's
 * `_finish=`. Browser-free: the share link and the refusals. The plate is written by the
 * browser tier (shells/web/src/bridge/export-finish-plate.test.ts covers its bytes).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const entry = fileURLToPath(new URL('../shells/cli/bin/lolly.ts', import.meta.url));
const env = { ...process.env, LOLLY_PROFILE: 'lolly-demo', NO_COLOR: '1' };
const linkParams = (stdout: string): URLSearchParams => new URLSearchParams(stdout.trim().split('?')[1] ?? '');

test('--finish and --_finish both ride the share link in the shortest form; the default writes nothing', async () => {
  const base = [entry, 'run', 'qr-code', '--url=https://lolly.tools', '--export=pdf-cmyk', '--share'];
  assert.equal(linkParams((await run(process.execPath, [...base, '--finish=FOIL:dark:50'], { env })).stdout).get('_finish'), 'foil:dark:50');
  assert.equal(linkParams((await run(process.execPath, [...base, '--finish=spot-uv:whole:20'], { env })).stdout).get('_finish'), 'spot-uv');
  assert.equal(linkParams((await run(process.execPath, [...base, '--_finish=emboss:colour:20:ff8800'], { env })).stdout).get('_finish'), 'emboss:colour:20:ff8800');
  const plain = linkParams((await run(process.execPath, base, { env })).stdout);
  assert.equal(plain.get('_finish'), null);
  assert.equal(plain.get('finish'), null);
});

test('a finish value that does not read is a usage error, never a file with no plate', async () => {
  for (const flag of ['--finish=gold', '--finish', '--finish=foil:colour', '--_finish=foil:middle']) {
    await assert.rejects(
      run(process.execPath, [entry, 'run', 'qr-code', '--url=https://lolly.tools', '--export=pdf-cmyk', '--share', flag], { env }),
      (error: { code?: number; stderr?: string }) => error.code === 2 && /finish/.test(error.stderr ?? ''),
      flag,
    );
  }
});

test('a tool with an input of its own called finish keeps --finish for that input', async () => {
  const out = await run(process.execPath, [entry, 'run', 'finish-preview', '--finish=silver-foil', '--share'], { env });
  const link = linkParams(out.stdout);
  assert.equal(link.get('_finish'), null);
  assert.notEqual([...link.keys()].length, 0, out.stdout);
});
