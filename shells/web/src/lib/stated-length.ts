// SPDX-License-Identifier: MPL-2.0
/**
 * The length a moving piece states for itself. A tool whose loop or material has a length
 * of its own writes the milliseconds as `data-clip-ms` on its stage.
 *
 * Two places read the number and have to agree. The panel's Duration field shows it, and
 * an export that nobody gave a length runs to it (bridge/export-sequence-request.ts). So
 * a link, the command line and the panel all make the same movie.
 */

/** Ceiling in seconds, as in the Duration field. Mirrors timeline-math's MAX_TIME_S. */
const MAX_CLIP_S = 3600;

/** The stated length in seconds, to the centisecond, or null where the piece states none. */
export function statedClipSeconds(root: Element | null | undefined): number | null {
  const stage = root?.matches?.('[data-clip-ms]') ? root : root?.querySelector('[data-clip-ms]');
  const ms = parseFloat(stage?.getAttribute('data-clip-ms') ?? '');
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return Math.min(MAX_CLIP_S, Math.max(0.1, Math.round(ms / 10) / 100));
}
