// SPDX-License-Identifier: MPL-2.0
/**
 * The dates in the documentation's structured data and sitemap (docs/page-dates.ts): the
 * last commit that touched the file, and no date where git cannot give a true one.
 *
 * Run directly: node --test tests/docs-page-dates.test.ts
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sourceDates } from '../docs/page-dates.ts';

const dir = mkdtempSync(join(tmpdir(), 'lolly-page-dates-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const repo = join(dir, 'repo');
const run = (cwd: string, args: string[], date?: string): void => {
  // A hook or a wrapper can export GIT_DIR, which would point these commits at another repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  if (date) Object.assign(env, { GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date });
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, env, stdio: 'ignore' });
};
const commit = (path: string, text: string, date: string): void => {
  writeFileSync(join(repo, path), text);
  run(repo, ['add', '-A']);
  run(repo, ['commit', '-m', path], date);
};
mkdirSync(join(repo, 'docs'), { recursive: true });
run(repo, ['init', '-b', 'main']);
commit('docs/old.md', 'one', '2026-01-02T12:00:00Z');
commit('docs/new.md', 'one', '2026-02-03T12:00:00Z');
// Late in the evening of 4 March in Brisbane is still the morning of 4 March in UTC.
commit('docs/new.md', 'two', '2026-03-04T22:00:00+10:00');

test('each file has the date of the last commit that touched the file', () => {
  assert.deepEqual([...sourceDates(repo, ['docs'])].sort(), [['docs/new.md', '2026-03-04'], ['docs/old.md', '2026-01-02']]);
});

test('a file with uncommitted changes has no date', () => {
  const dirty = join(dir, 'dirty');
  cpSync(repo, dirty, { recursive: true });
  writeFileSync(join(dirty, 'docs/new.md'), 'three');
  assert.deepEqual([...sourceDates(dirty, ['docs']).keys()], ['docs/old.md']);
});

test('a shallow clone, a folder without git and a package inside another repository have no dates', () => {
  const shallow = join(dir, 'shallow');
  run(dir, ['clone', '--depth', '1', `file://${repo}`, shallow]);
  assert.equal(sourceDates(shallow, ['docs']).size, 0);
  const plain = join(dir, 'plain');
  mkdirSync(plain);
  assert.equal(sourceDates(plain, ['docs']).size, 0);
  const nested = join(repo, 'vendor');
  mkdirSync(nested);
  assert.equal(sourceDates(nested, ['docs']).size, 0);
});
