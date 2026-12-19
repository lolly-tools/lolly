// SPDX-License-Identifier: MPL-2.0
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface BuildDetailsPayload {
  shell: string;
  release: string;
  development: boolean;
  revision: string;
  date: string;
}

export interface ReleaseLabelInput {
  /** Explicit release label override (for example from LOLLY_BUILD_RELEASE in CI). */
  explicitRelease?: string;
  /** Output of `git describe --tags --match 'v[0-9]*.[0-9]*.[0-9]*' --long` when available. */
  describedTag?: string;
  /** Version string from `shells/web/package.json` when git tags are absent. */
  packageVersion?: string;
  /** True when tracked files have uncommitted edits or HEAD cannot be confirmed on a release tag. */
  dirty?: boolean;
  /** True when Vite is running its live dev server (`env.command === 'serve'`). */
  development?: boolean;
}

const RELEASE_TAG_GLOB = 'v[0-9]*.[0-9]*.[0-9]*';

// Strict SemVer 2.0.0 release tag (`vMAJOR.MINOR.PATCH` with optional prerelease).
// Rejects non-release tags such as `v2-experiment`, `v1.3-beta`, `v1.3.0_backup`, or `v1.3.0.1`.
const SEMVER_RELEASE_TAG_RE =
  /^v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*)?)$/;

/** Return true when `tag` is a strict SemVer release tag prefixed with `v`. */
export function isReleaseTag(tag: string): boolean {
  return SEMVER_RELEASE_TAG_RE.test(tag.trim());
}

function parseDescribedRelease(described: string): { base: string; commitsAhead: number } | null {
  const outer = /^(.+)-(\d+)-g[0-9a-f]+$/i.exec(described.trim());
  if (!outer?.[1] || !outer[2]) return null;
  const tagMatch = SEMVER_RELEASE_TAG_RE.exec(outer[1]);
  if (!tagMatch?.[1]) return null;
  return { base: tagMatch[1], commitsAhead: Number(outer[2]) };
}

/**
 * Format the release indicator shown in Settings build details.
 *
 * When `explicitRelease` is set, returns it directly. Otherwise, when a strict
 * SemVer `v*` git release tag is reachable, an exact clean checkout in a build
 * produces the tag version (such as `1.3.0`), while commits ahead of the tag,
 * local tracked edits, or a live dev server append ` + dev` (`1.3.0 + dev`).
 * When git tags are unavailable, falls back to the package version.
 */
export function formatBuildRelease(input: ReleaseLabelInput): string {
  const explicit = input.explicitRelease?.trim() ?? '';
  if (explicit) return explicit;
  const described = parseDescribedRelease(input.describedTag ?? '');
  if (described) {
    const hasDevWork = described.commitsAhead > 0 || Boolean(input.dirty) || Boolean(input.development);
    return hasDevWork ? `${described.base} + dev` : described.base;
  }
  const fallback = (input.packageVersion ?? '').trim().replace(/^v(?=\d)/i, '');
  if (!fallback) return '';
  return input.dirty || input.development ? `${fallback} + dev` : fallback;
}

function gitStdout(root: string, args: string[]): string | null {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (result.error || result.status !== 0) return null;
  return result.stdout.trim();
}

function escapeGitGlob(value: string): string {
  return value.replace(/[\\*?[\]]/g, '\\$&');
}

function resolveDescribedReleaseTag(root: string): string {
  const first = gitStdout(root, ['describe', '--tags', '--match', RELEASE_TAG_GLOB, '--long']);
  if (!first) return '';
  if (parseDescribedRelease(first)) return first;
  // A non-semver tag matched the coarse glob (such as v1.3.0_backup or v1.3.0.1).
  // Exclude all non-semver candidate tags reachable from HEAD and describe again.
  const merged = gitStdout(root, ['tag', '--merged', 'HEAD', '--list', RELEASE_TAG_GLOB]);
  if (!merged) return '';
  const excludes = merged
    .split(/\r?\n/)
    .map(tag => tag.trim())
    .filter(tag => tag.length > 0 && !isReleaseTag(tag))
    .flatMap(tag => ['--exclude', escapeGitGlob(tag)]);
  if (!excludes.length) return '';
  const retry = gitStdout(root, ['describe', '--tags', '--match', RELEASE_TAG_GLOB, ...excludes, '--long']);
  return retry && parseDescribedRelease(retry) ? retry : '';
}

function readWebPackageVersion(root: string): string {
  try {
    const raw = readFileSync(resolve(root, 'shells/web/package.json'), 'utf8');
    const parsed = JSON.parse(raw) as { version?: unknown };
    return typeof parsed.version === 'string' ? parsed.version.trim() : '';
  } catch {
    const fromGit = gitStdout(root, ['show', 'HEAD:shells/web/package.json']);
    if (!fromGit) return '';
    try {
      const parsed = JSON.parse(fromGit) as { version?: unknown };
      return typeof parsed.version === 'string' ? parsed.version.trim() : '';
    } catch {
      return '';
    }
  }
}

/** Resolve the build identity payload embedded into a frontend bundle. */
export function resolveBuildDetails(
  root: string,
  shell: string,
  options: { command?: string; env?: NodeJS.ProcessEnv; now?: () => Date } = {},
): BuildDetailsPayload {
  const env = options.env ?? process.env;
  const development = options.command === 'serve';
  const source = gitStdout(root, ['rev-parse', 'HEAD']) ?? '';
  const revision = /^[a-f0-9]{40}$/.test(source) ? source.slice(0, 12) : '';
  const explicitRelease = env.LOLLY_BUILD_RELEASE?.trim() ?? '';
  let release = explicitRelease;
  if (!release) {
    const describedTag = resolveDescribedReleaseTag(root);
    // Match `git describe --dirty`: only tracked edits mark the tree dirty, so
    // untracked build outputs do not taint a clean tagged release.
    const status = gitStdout(root, ['status', '--porcelain', '--untracked-files=no']);
    const dirty = status !== null && status.length > 0;
    const packageVersion = describedTag ? '' : readWebPackageVersion(root);
    let offReleaseTag = false;
    let unverifiedShallow = false;
    if (!describedTag && packageVersion && source) {
      const tagCommit = gitStdout(root, ['rev-parse', '--verify', '-q', `refs/tags/v${packageVersion}^{commit}`]);
      offReleaseTag = tagCommit !== null && tagCommit !== source;
      // In a shallow checkout without reachable release tags (for example a depth-1 CI
      // checkout or shallow submodule on a post-release commit), HEAD cannot be verified
      // as sitting on the release tag, so report it as containing post-release dev work.
      unverifiedShallow = gitStdout(root, ['rev-parse', '--is-shallow-repository']) === 'true';
    }
    release = formatBuildRelease({
      describedTag,
      packageVersion,
      dirty: dirty || offReleaseTag || unverifiedShallow,
      development,
    });
  }
  const epoch = env.SOURCE_DATE_EPOCH;
  const date = epoch && /^\d+$/.test(epoch) ? new Date(Number(epoch) * 1000) : (options.now ?? (() => new Date()))();
  return {
    shell,
    release,
    development,
    revision,
    date: date.toISOString(),
  };
}

/** Embed the frontend's identity so offline guests see the build their tab loaded. */
export function buildDetails(root: string, shell: string) {
  return {
    name: 'lolly-build-details',
    config(_config: unknown, env: { command: string }) {
      return {
        define: {
          __LOLLY_BUILD_DETAILS__: JSON.stringify(resolveBuildDetails(root, shell, { command: env.command })),
        },
      };
    },
  };
}
