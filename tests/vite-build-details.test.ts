// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildDetails, formatBuildRelease, isReleaseTag, resolveBuildDetails } from '../scripts/vite-build-details.ts';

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

test('isReleaseTag accepts strict SemVer release tags and rejects non-release tags', () => {
  for (const valid of ['v1.3.0', 'v2.3.1', 'v0.0.1', 'v1.3.0-rc.1', 'v2.0.0-beta.2']) {
    assert.equal(isReleaseTag(valid), true, valid);
  }
  for (const invalid of ['v2-experiment', 'v1.3-beta', 'v1.3.0_backup', 'v1.3.0.1', 'v01.2.3', '1.3.0', 'release-1.3.0']) {
    assert.equal(isReleaseTag(invalid), false, invalid);
  }
});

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

test('formatBuildRelease ignores non-release described tags and respects explicitRelease', () => {
  assert.equal(
    formatBuildRelease({ describedTag: 'v2-experiment-0-gabcdef1234', packageVersion: '1.3.0' }),
    '1.3.0',
  );
  assert.equal(
    formatBuildRelease({ describedTag: 'v1.3.0_backup-0-gabcdef1234', packageVersion: '1.3.0', dirty: true }),
    '1.3.0 + dev',
  );
  assert.equal(
    formatBuildRelease({ explicitRelease: '2.3.1 + dev', describedTag: 'v1.3.0-0-g7b6552bdad', packageVersion: '1.3.0' }),
    '2.3.1 + dev',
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

test('resolveBuildDetails ignores non-release tags on newer commits in favour of valid SemVer releases', t => {
  const repo = makeTempDir(t);
  writeWebPackageVersion(repo, '1.3.0');
  runGit(repo, ['init']);
  runGit(repo, ['add', '.']);
  runGit(repo, ['commit', '-m', 'Release 1.3.0']);
  runGit(repo, ['tag', 'v1.3.0']);
  runGit(repo, ['tag', 'v1.3.0_backup']);

  // Non-semver tag sharing the release commit must not hide the exact release.
  assert.equal(resolveBuildDetails(repo, 'Web', { command: 'build', env: {} }).release, '1.3.0');

  // Non-release tags on newer commits must not override v1.3.0.
  writeFileSync(join(repo, 'note.txt'), 'experiment 1\n');
  runGit(repo, ['add', 'note.txt']);
  runGit(repo, ['commit', '-m', 'Experiment commit']);
  runGit(repo, ['tag', 'v2-experiment']);
  assert.equal(resolveBuildDetails(repo, 'Web', { command: 'build', env: {} }).release, '1.3.0 + dev');

  writeFileSync(join(repo, 'note.txt'), 'experiment 2\n');
  runGit(repo, ['add', 'note.txt']);
  runGit(repo, ['commit', '-m', 'Backup tag commit']);
  runGit(repo, ['tag', 'v1.3.0.1']);
  runGit(repo, ['tag', 'v9.9.9_draft']);
  assert.equal(resolveBuildDetails(repo, 'Web', { command: 'build', env: {} }).release, '1.3.0 + dev');
});

test('resolveBuildDetails handles shallow clones without misreporting post-release commits and honours LOLLY_BUILD_RELEASE', t => {
  const origin = makeTempDir(t);
  writeWebPackageVersion(origin, '2.3.1');
  runGit(origin, ['init']);
  runGit(origin, ['add', '.']);
  runGit(origin, ['commit', '-m', 'Release 2.3.1']);
  runGit(origin, ['tag', 'v2.3.1']);

  writeFileSync(join(origin, 'post.txt'), 'after release\n');
  runGit(origin, ['add', 'post.txt']);
  runGit(origin, ['commit', '-m', 'Post-release commit']);

  // Shallow clone without tags of a post-release commit cannot verify HEAD is on v2.3.1.
  const shallowPost = join(makeTempDir(t), 'clone');
  runGit(origin, ['clone', '--depth=1', '--no-tags', pathToFileURL(origin).href, shallowPost]);
  assert.equal(resolveBuildDetails(shallowPost, 'Web', { command: 'build', env: {} }).release, '2.3.1 + dev');

  // Explicit LOLLY_BUILD_RELEASE override works in shallow CI compile jobs.
  assert.equal(
    resolveBuildDetails(shallowPost, 'Web', { command: 'build', env: { LOLLY_BUILD_RELEASE: '2.3.1' } }).release,
    '2.3.1',
  );
  assert.equal(
    resolveBuildDetails(shallowPost, 'Web', { command: 'build', env: { LOLLY_BUILD_RELEASE: '2.3.1 + dev' } }).release,
    '2.3.1 + dev',
  );

  // Shallow clone directly on a release tag keeps the clean tag version.
  const shallowTagged = join(makeTempDir(t), 'tagged');
  runGit(origin, ['clone', '--depth=1', '--branch', 'v2.3.1', pathToFileURL(origin).href, shallowTagged]);
  assert.equal(resolveBuildDetails(shallowTagged, 'Web', { command: 'build', env: {} }).release, '2.3.1');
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

  assert.equal(resolveBuildDetails(untaggedRepo, 'Web', { command: 'build', env: {} }).release, '2.3.1');
  writeFileSync(join(untaggedRepo, 'shells', 'web', 'package.json'), JSON.stringify({ name: '@lolly/web', version: '2.3.1', dirty: true }));
  assert.equal(resolveBuildDetails(untaggedRepo, 'Web', { command: 'build', env: {} }).release, '2.3.1 + dev');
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

test('release-frontend workflow resolves build_release with full tag history and guards older commits without resolveBuildDetails', t => {
  const workflow = readFileSync(new URL('../.github/workflows/release-frontend.yml', import.meta.url), 'utf8');
  assert.match(workflow, /fetch-tags:\s*true/);
  assert.match(workflow, /build_release:\s*\$\{\{\s*steps\.plan\.outputs\.build_release\s*\}\}/);
  assert.match(workflow, /LOLLY_BUILD_RELEASE:\s*\$\{\{\s*needs\.plan\.outputs\.build_release\s*\}\}/);

  const cmdMatch = /build_release=\$\(node --input-type=module -e '([^']+)'\)/.exec(workflow);
  assert.ok(cmdMatch?.[1], 'workflow should compute build_release via node --input-type=module');
  const script = cmdMatch[1];

  // Older ancestor commit before scripts/vite-build-details.ts existed.
  const emptyDir = makeTempDir(t);
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: emptyDir, encoding: 'utf8' }).trim(), '');

  // Older ancestor commit where scripts/vite-build-details.ts did not export resolveBuildDetails.
  const legacyDir = makeTempDir(t);
  mkdirSync(join(legacyDir, 'scripts'), { recursive: true });
  writeFileSync(join(legacyDir, 'scripts', 'vite-build-details.ts'), 'export function buildDetails() { return { name: "lolly-build-details" }; }\n');
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: legacyDir, encoding: 'utf8' }).trim(), '');

  // Current revision resolves the release label cleanly.
  const currentOutput = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
  }).trim();
  assert.match(currentOutput, /^\d+\.\d+\.\d+/);
});
