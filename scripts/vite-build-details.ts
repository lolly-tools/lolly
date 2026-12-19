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
  /** Output of `git describe --tags --match 'v[0-9]*' --long` when available. */
  describedTag?: string;
  /** Version string from `shells/web/package.json` when git tags are absent. */
  packageVersion?: string;
  /** True when tracked files have uncommitted edits or HEAD differs from the fallback release tag. */
  dirty?: boolean;
  /** True when Vite is running its live dev server (`env.command === 'serve'`). */
  development?: boolean;
}

/**
 * Format the release indicator shown in Settings build details.
 *
 * When a `v*` git release tag is reachable, an exact clean checkout in a build
 * produces the tag version (such as `1.3.0`), while commits ahead of the tag,
 * local tracked edits, or a live dev server append ` + dev` (`1.3.0 + dev`).
 * When git tags are unavailable, falls back to the package version.
 */
export function formatBuildRelease(input: ReleaseLabelInput): string {
  const described = input.describedTag?.trim() ?? '';
  const match = /^v(\d[^\s]*)-(\d+)-g[0-9a-f]+$/i.exec(described);
  const base = match?.[1];
  if (base) {
    const commitsAhead = Number(match[2]);
    const hasDevWork = commitsAhead > 0 || Boolean(input.dirty) || Boolean(input.development);
    return hasDevWork ? `${base} + dev` : base;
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

function readWebPackageVersion(root: string): string {
  try {
    const raw = readFileSync(resolve(root, 'shells/web/package.json'), 'utf8');
    const parsed = JSON.parse(raw) as { version?: unknown };
    return typeof parsed.version === 'string' ? parsed.version.trim() : '';
  } catch {
    return '';
  }
}

/** Resolve the build identity payload embedded into a frontend bundle. */
export function resolveBuildDetails(
  root: string,
  shell: string,
  options: { command?: string; env?: NodeJS.ProcessEnv; now?: () => Date } = {},
): BuildDetailsPayload {
  const development = options.command === 'serve';
  const source = gitStdout(root, ['rev-parse', 'HEAD']) ?? '';
  const revision = /^[a-f0-9]{40}$/.test(source) ? source.slice(0, 12) : '';
  const describedTag = gitStdout(root, ['describe', '--tags', '--match', 'v[0-9]*', '--long']) ?? '';
  // Match `git describe --dirty`: only tracked edits mark the tree dirty, so
  // untracked build outputs do not taint a clean tagged release.
  const status = gitStdout(root, ['status', '--porcelain', '--untracked-files=no']);
  const dirty = status !== null && status.length > 0;
  const packageVersion = describedTag ? '' : readWebPackageVersion(root);
  let offReleaseTag = false;
  if (!describedTag && packageVersion && source) {
    const tagCommit = gitStdout(root, ['rev-parse', '--verify', '-q', `refs/tags/v${packageVersion}^{commit}`]);
    offReleaseTag = tagCommit !== null && tagCommit !== source;
  }
  const release = formatBuildRelease({
    describedTag,
    packageVersion,
    dirty: dirty || offReleaseTag,
    development,
  });
  const env = options.env ?? process.env;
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
