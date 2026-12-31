// SPDX-License-Identifier: MPL-2.0
import { assertMotionRequest, blurEnabled } from '../../../../engine/src/motion-sampling.ts';
import { statedClipSeconds } from '../lib/stated-length.ts';
import { authoredMotionBlur } from './sequence-range.ts';
import { wantsCuts } from './sequence-cuts.ts';
import type { ExportOpts } from './export.ts';

/** Formats that record a piece as it moves. */
const MOVING: ReadonlySet<string> = new Set(['webm', 'mp4', 'gif', 'apng', 'webp-anim', 'svg-anim']);

export function sequenceExportRequest(node: Element, format: string, opts: ExportOpts, timed: boolean): { opts: ExportOpts; samples: boolean } {
  if (opts.sampleTimes) opts = { ...opts, motionBlur: authoredMotionBlur(node, opts.motionBlur) };
  assertMotionRequest(format, opts);
  if ((blurEnabled(opts.motionBlur) || opts.sequenceRange) && !timed) throw new Error('Motion settings require a timed Sequence composition.');
  if ((opts.sampleTimes !== undefined || (opts.cuts ?? 1) > 1) && !timed) throw new Error('Timeline samples need a timed composition.');
  // The panel always gives a duration. A link, the command line and the MCP server give one
  // only when the person did, and the renderers' own five seconds cut a loop in the middle.
  // A timed composition takes its length from its timeline.
  const stated = opts.duration == null && !timed && MOVING.has(format) ? statedClipSeconds(node) : null;
  if (stated != null) opts = { ...opts, duration: stated };
  return { opts, samples: timed && (opts.sampleTimes !== undefined || wantsCuts(format, opts.cuts, true)) };
}
