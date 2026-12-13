// SPDX-License-Identifier: MPL-2.0
import { spawnSync } from 'node:child_process';

/** Embed the frontend's identity so offline guests see the build their tab loaded. */
export function buildDetails(root: string, shell: string) {
  return {
    name: 'lolly-build-details',
    config(_config: unknown, env: { command: string }) {
      const source = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout?.trim();
      const epoch = process.env.SOURCE_DATE_EPOCH;
      const date = epoch && /^\d+$/.test(epoch) ? new Date(Number(epoch) * 1000) : new Date();
      return { define: { __LOLLY_BUILD_DETAILS__: JSON.stringify({
        shell, development: env.command === 'serve',
        revision: source && /^[a-f0-9]{40}$/.test(source) ? source.slice(0, 12) : '',
        date: date.toISOString(),
      }) } };
    },
  };
}
