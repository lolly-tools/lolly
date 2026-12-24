// SPDX-License-Identifier: MPL-2.0
/** `lolly system link | update | unlink`, run as the real command over a state folder of its own. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'lolly-parent-'));
after(() => rmSync(root, { recursive: true, force: true }));

const lolly = (...args: string[]) => {
  const run = spawnSync(process.execPath, [resolve(import.meta.dirname, '../shells/cli/bin/lolly.ts'), 'system', ...args, '--json'], {
    encoding: 'utf8', env: { ...process.env, LOLLY_STATE_DIR: join(root, 'state') },
  });
  return { status: run.status, text: run.stdout + run.stderr, json: run.status === 0 ? JSON.parse(run.stdout) : null };
};
const result = (run: ReturnType<typeof lolly>) => run.json.result ?? run.json;

test('a linked copy follows a file, keeps its own change and stops when told', () => {
  const file = join(root, 'group.json');
  const parent = (ink: string, face: string) => writeFileSync(file, JSON.stringify({
    color: { brand: { ink: { $type: 'color', $value: ink } } }, font: { brand: { $type: 'fontFamily', $value: face } },
  }));
  parent('#111111', 'Inter');
  assert.equal(lolly('link', file, '--name=Retail').status, 0);
  assert.equal(result(lolly('update')).state, 'current');

  const tokens = join(root, 'state', 'design-systems', 'retail', 'tokens.json');
  const own = JSON.parse(readFileSync(tokens, 'utf8'));
  own.color.brand.ink.$value = '#0b6e4f';
  writeFileSync(tokens, JSON.stringify(own));
  parent('#222222', 'Outfit');

  const waiting = result(lolly('update'));
  assert.deepEqual([waiting.state, waiting.changes, waiting.applied], ['kept', 1, false]);
  assert.deepEqual(waiting.conflicts.map((c: { location: string }) => c.location), ['/color/brand/ink']);
  assert.equal(JSON.parse(readFileSync(tokens, 'utf8')).font.brand.$value, 'Inter', 'looking takes nothing');

  assert.equal(result(lolly('update', '--apply')).applied, true);
  const taken = JSON.parse(readFileSync(tokens, 'utf8'));
  assert.equal(taken.font.brand.$value, 'Outfit');
  assert.equal(taken.color.brand.ink.$value, '#0b6e4f');
  assert.equal(result(lolly('update')).state, 'current');

  assert.equal(lolly('unlink').status, 0);
  const none = lolly('update');
  assert.equal(none.status, 2);
  assert.match(none.text, /follows no parent/);
});

test('a parent that cannot be found is refused before a copy is made', () => {
  const run = lolly('link', 'no-such-system');
  assert.equal(run.status, 2);
  assert.match(run.text, /no design system/);
});
