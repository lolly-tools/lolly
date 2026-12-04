// SPDX-License-Identifier: MPL-2.0
/**
 * Shared vertical flick classifier and rolling-window velocity tracker used by
 * mobile snap sheets, export popups, and phone bottom-sheet modals. Kept free
 * of layout-posture / stylesheet imports so standalone esbuild bundles (such
 * as docs/build.ts importing components/modal.ts) never pull in CSS modules.
 */

export function flickDirection(dy: number, dt: number): number {
  const FAST = 0.35; // px/ms - a quick flick
  const FAR = 48;    // px - a slow but decisive drag still counts
  if (Math.abs(dy) < 18) return 0;
  const v = dt > 0 ? Math.abs(dy) / dt : Infinity;
  if (v < FAST && Math.abs(dy) < FAR) return 0;
  return dy > 0 ? 1 : -1;
}

export interface VelocityReading {
  dy: number;
  dt: number;
  speed: number;
  dir: number;
}

const VELOCITY_WINDOW_MS = 80;
const HOLD_RESET_MS = 90;

/**
 * Rolling vertical velocity tracker over an 80ms sample window.
 * Pausing for longer than 90ms before release resets velocity to zero so a
 * hold-and-release falls back to positional zones rather than a stale flick.
 */
export class DragVelocity {
  private samples: Array<{ y: number; t: number }> = [];

  reset(y: number, t: number): void {
    this.samples = [{ y, t }];
  }

  push(y: number, t: number): void {
    this.samples.push({ y, t });
    while (this.samples.length > 2 && t - this.samples[0]!.t > VELOCITY_WINDOW_MS) {
      this.samples.shift();
    }
  }

  read(endTime: number): VelocityReading {
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    if (!first || !last || endTime - last.t > HOLD_RESET_MS) {
      return { dy: 0, dt: 0, speed: 0, dir: 0 };
    }
    const dt = last.t - first.t;
    if (dt <= 0) return { dy: 0, dt: 0, speed: 0, dir: 0 };
    const dy = last.y - first.y;
    const dir = flickDirection(dy, dt);
    return { dy, dt, speed: Math.abs(dy) / dt, dir };
  }
}
