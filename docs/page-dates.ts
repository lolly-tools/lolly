// SPDX-License-Identifier: MPL-2.0
/**
 * When each documentation source last changed, from the last commit that touched the file.
 *
 * docs/build.ts writes the date as `dateModified` in a page's structured data and as
 * `lastmod` in the sitemap. A search engine uses both to decide what to read again, so a
 * wrong date is worse than none. No date is returned when git cannot give a true one:
 *
 *   - there is no git, or the folder is a source package inside another repository;
 *   - the clone is shallow, where every file looks as old as the first commit it has;
 *   - the file has changes that are not committed.
 */
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

/** Repository-relative path to an ISO date (UTC), newest commit first. */
export function sourceDates(root: string, paths: readonly string[]): ReadonlyMap<string, string> {
  const dates = new Map<string, string>();
  // A git hook exports GIT_DIR, which would answer for the hook's repository instead of `root`.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const git = (...args: string[]): string =>
    execFileSync('git', ['-C', root, '-c', 'core.quotePath=false', ...args], { encoding: 'utf8', env, maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    if (realpathSync(git('rev-parse', '--show-toplevel').trim()) !== realpathSync(root)) return dates;
    if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') return dates;
    let date = '';
    for (const line of git('log', '--format=%x00%cI', '--name-only', '--', ...paths).split('\n')) {
      if (line.startsWith('\0')) date = new Date(line.slice(1)).toISOString().slice(0, 10);
      else if (line && !dates.has(line)) dates.set(line, date);
    }
    for (const line of git('status', '--porcelain', '--untracked-files=no', '--', ...paths).split('\n')) {
      if (line) dates.delete(line.slice(3).split(' -> ').pop()!);
    }
  } catch {
    dates.clear();
  }
  return dates;
}
