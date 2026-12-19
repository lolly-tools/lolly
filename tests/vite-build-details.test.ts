// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDetails, formatBuildRelease, resolveBuildDetails } from '../scripts/vite-build-details.ts';

function runGit(cwd: string, args: string[]): void {
  execFileSync('git', args, {
    cwd,
    stdio: 'pipe',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test Author',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test Author',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  });
}

function makeTempDir(t: test.TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), 'lolly-build-details-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeWebPackageVersion(dir: string, version: string): void {
  mkdirSync(join(dir, 'shells', 'web'), { recursive: true });
  writeFileSync(join(dir, 'shells', 'web', 'package.json'), JSON.stringify({ name: '@lolly/web', version }, null, 2));
}

test('formatBuildRelease formats exact release tags cleanly', () => {
  assert.equal(
    formatBuildRelease({ describedTag: 'v1.3.0-0-g7b6552bdad', dirty: false, development: false }),
    '1.3.0',
  );
  assert.equal(
    formatBuildRelease({ describedTag: 'v2.3.1-rc.1-0-gabcdef1234', dirty: false, development: false }),
    '2.3.1-rc.1',
  );
});

test('formatBuildRelease marks commits past a release tag as + dev', () => {
  assert.equal(
    formatBuildRelease({ describedTag: 'v1.3.0-7-ge0480fea65', dirty: false, development: false }),
    '1.3.0 + dev',
  );
  assert.equal(
    formatBuildRelease({ describedTag: 'v2.3.1-1-g1234567890', dirty: false, development: false }),
    '2.3.1 + dev',
  );
});

test('formatBuildRelease marks exact release tags as + dev when dirty or running dev server', () => {
  assert.equal(
    formatBuildRelease({ describedTag: 'v1.3.0-0-g7b6552bdad', dirty: true, development: false }),
    '1.3.0 + dev',
  );
  assert.equal(
    formatBuildRelease({ describedTag: 'v1.3.0-0-g7b6552bdad', dirty: false, development: true }),
    '1.3.0 + dev',
  );
});

test('formatBuildRelease falls back to packageVersion when git describe output is absent', () => {
  assert.equal(formatBuildRelease({ packageVersion: '1.3.0', dirty: false, development: false }), '1.3.0');
  assert.equal(formatBuildRelease({ packageVersion: 'v1.3.0', dirty: false, development: false }), '1.3.0');
  assert.equal(formatBuildRelease({ packageVersion: '1.3.0', dirty: true, development: false }), '1.3.0 + dev');
  assert.equal(formatBuildRelease({ packageVersion: '1.3.0', dirty: false, development: true }), '1.3.0 + dev');
  assert.equal(formatBuildRelease({ describedTag: '', packageVersion: '' }), '');
});

test('resolveBuildDetails distinguishes exact tags, commits ahead, dirty tracked edits, and dev serve', t => {
  const repo = makeTempDir(t);
  writeWebPackageVersion(repo, '2.3.1');
  runGit(repo, ['init']);
  runGit(repo, ['add', '.']);
  runGit(repo, ['commit', '-m', 'Release 2.3.1']);
  runGit(repo, ['tag', 'v2.3.1']);

  const fixedEnv = { SOURCE_DATE_EPOCH: '1766178000' };

  const exactBuild = resolveBuildDetails(repo, 'Web', { command: 'build', env: fixedEnv });
  assert.equal(exactBuild.release, '2.3.1');
  assert.equal(exactBuild.shell, 'Web');
  assert.equal(exactBuild.development, false);
  assert.match(exactBuild.revision, /^[a-f0-9]{12}$/);
  assert.equal(exactBuild.date, '2025-12-19T21:00:00.000Z');

  const exactServe = resolveBuildDetails(repo, 'Web', { command: 'serve', env: fixedEnv });
  assert.equal(exactServe.release, '2.3.1 + dev');
  assert.equal(exactServe.development, true);

  // Untracked build outputs should not taint a clean release tag.
  writeFileSync(join(repo, 'scratch.tmp'), 'ephemeral');
  assert.equal(resolveBuildDetails(repo, 'Web', { command: 'build', env: fixedEnv }).release, '2.3.1');

  // A tracked modification marks the build as containing dev work.
  writeFileSync(join(repo, 'shells', 'web', 'package.json'), JSON.stringify({ name: '@lolly/web', version: '2.3.1', private: true }, null, 2));
  assert.equal(resolveBuildDetails(repo, 'Web', { command: 'build', env: fixedEnv }).release, '2.3.1 + dev');

  // Committing past the release tag keeps the previous release + dev indicator.
  runGit(repo, ['add', 'shells/web/package.json']);
  runGit(repo, ['commit', '-m', 'Post-release work']);
  const aheadBuild = resolveBuildDetails(repo, 'Desktop', { command: 'build', env: fixedEnv });
  assert.equal(aheadBuild.release, '2.3.1 + dev');
  assert.equal(aheadBuild.shell, 'Desktop');
  assert.notEqual(aheadBuild.revision, exactBuild.revision);
});

test('resolveBuildDetails falls back to shells/web/package.json when git metadata or tags are unavailable', t => {
  const noGitDir = makeTempDir(t);
  writeWebPackageVersion(noGitDir, '2.3.1');

  const tarballBuild = resolveBuildDetails(noGitDir, 'Web', { command: 'build', env: { SOURCE_DATE_EPOCH: '1766178000' } });
  assert.equal(tarballBuild.release, '2.3.1');
  assert.equal(tarballBuild.revision, '');

  const tarballServe = resolveBuildDetails(noGitDir, 'Web', { command: 'serve', env: { SOURCE_DATE_EPOCH: '1766178000' } });
  assert.equal(tarballServe.release, '2.3.1 + dev');

  const untaggedRepo = makeTempDir(t);
  writeWebPackageVersion(untaggedRepo, '2.3.1');
  runGit(untaggedRepo, ['init']);
  runGit(untaggedRepo, ['add', '.']);
  runGit(untaggedRepo, ['commit', '-m', 'Initial untagged commit']);

  assert.equal(resolveBuildDetails(untaggedRepo, 'Web', { command: 'build' }).release, '2.3.1');
  writeFileSync(join(untaggedRepo, 'shells', 'web', 'package.json'), JSON.stringify({ name: '@lolly/web', version: '2.3.1', dirty: true }));
  assert.equal(resolveBuildDetails(untaggedRepo, 'Web', { command: 'build' }).release, '2.3.1 + dev');
});

test('buildDetails Vite plugin defines JSON-encoded payload including release', t => {
  const repo = makeTempDir(t);
  writeWebPackageVersion(repo, '2.3.1');
  const plugin = buildDetails(repo, 'Mobile');
  const cfg = plugin.config({}, { command: 'build' });
  const parsed = JSON.parse(cfg.define.__LOLLY_BUILD_DETAILS__) as {
    shell: string;
    release: string;
    development: boolean;
    revision: string;
    date: string;
  };
  assert.equal(parsed.shell, 'Mobile');
  assert.equal(parsed.release, '2.3.1');
  assert.equal(parsed.development, false);
});
