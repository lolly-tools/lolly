// SPDX-License-Identifier: MPL-2.0
/** Stable start order for the timeline preview and its eventual commit. */
import { mulberry32, rankStack, seedFor } from './choreograph.ts';
import { boxTiming, isTimed, type Box, type TimeCfg } from './timeline-math.ts';

export type StaggerOrder = 'forward' | 'reverse' | 'center' | 'random';

export function staggerOrderIds(rows: Box[], cfg: TimeCfg, ids: readonly string[], order: StaggerOrder): string[] {
  const wanted = new Set(ids);
  const sorted = rows.filter(row => wanted.has(String(row[cfg.idField])) && isTimed(row, cfg) && boxTiming(row, cfg).lane !== 'seq')
    .map((row, index) => ({ row, index })).sort((a, b) => {
      if (order === 'random') {
        const x = String(a.row[cfg.idField]), y = String(b.row[cfg.idField]);
        return x < y ? -1 : x > y ? 1 : 0;
      }
      return (boxTiming(a.row, cfg).start ?? 0) - (boxTiming(b.row, cfg).start ?? 0) || a.index - b.index;
    });
  const stack = sorted.map(({ row }, i) => ({ id: String(row[cfg.idField]), cx: i, cy: 0, w: 1, h: 1, z: i }));
  const ranks = rankStack(stack, order === 'forward' ? '' : order, mulberry32(seedFor(stack.map(row => row.id))));
  return stack.map((row, i) => ({ id: row.id, rank: ranks[i]! })).sort((a, b) => a.rank - b.rank).map(row => row.id);
}
