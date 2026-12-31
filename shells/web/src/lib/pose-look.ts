// SPDX-License-Identifier: MPL-2.0
/**
 * Where a hand has a posed figure: the maths behind the gestures in pose-turn.ts, kept pure so
 * the wrap, the limits and the point under a pinch are tested without a browser.
 *
 * A tool that lets a hand turn, move and size its figure says how the figure lies in its
 * picture, on the root of the drawing:
 *
 *   data-pose-view="orbit elevation k x y ax ay scale dx dy"
 *
 * The angles are in degrees. `k` is picture pixels to a unit of the figure, `x y` is where the
 * point the camera looks at sits in the picture, and `ax ay` is the point that stays put when
 * the figure is made larger. The last three are the size and the place the drawing was made
 * with: the scale, and the shift in percent of the picture, as the tool's own inputs hold them.
 */
import { wheelZoomFactor } from './studio3d/camera-nav.ts';
import type { PoseLook } from './pose-view.ts';

export { wheelZoomFactor };
export type { PoseLook };

/** What a hand can change. */
export interface PoseHold {
  orbit: number;
  elevation: number;
  scale: number;
  x: number;
  y: number;
}

/** How the figure lies in the picture, and what it was drawn with. */
export interface PoseFrame extends PoseLook {
  /** The point that stays put when the figure is made larger or smaller. */
  ax: number;
  ay: number;
  hold: PoseHold;
  /** The size of the picture, in the same pixels. */
  width: number;
  height: number;
}

export interface PoseRange {
  min: number;
  max: number;
  step: number;
}
export type PoseRanges = Partial<Record<keyof PoseHold, PoseRange>>;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Degrees brought into -180 to 180, so a turn goes on past the back. */
export function wrapTurn(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

/** Read `data-pose-view` and the size of the picture. Null when either makes no sense. */
export function readFrame(rig: Element): PoseFrame | null {
  const box = (rig.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const n = (rig.getAttribute('data-pose-view') ?? '').trim().split(/\s+/).map(Number);
  if (box.length !== 4 || !(box[2]! > 0) || !(box[3]! > 0)) return null;
  if (n.length !== 10 || !n.every(Number.isFinite) || !(n[2]! > 0) || !(n[7]! > 0)) return null;
  const [orbit, elevation, k, x, y, ax, ay, scale, dx, dy] = n as [number, number, number, number, number, number, number, number, number, number];
  return { orbit, elevation, k, x, y, ax, ay, hold: { orbit, elevation, scale, x: dx, y: dy }, width: box[2]!, height: box[3]! };
}

/**
 * How the figure looks in a new hold. The scale works about the anchor and the place is a share
 * of the picture, exactly as the tool works its own layout out, so nothing moves when the
 * finished picture takes over.
 */
export function lookFor(frame: PoseFrame, to: PoseHold): PoseLook {
  const from = frame.hold;
  const f = to.scale / from.scale;
  return {
    orbit: to.orbit,
    elevation: to.elevation,
    k: frame.k * f,
    x: frame.ax + (frame.width * to.x) / 100 + f * (frame.x - frame.ax - (frame.width * from.x) / 100),
    y: frame.ay + (frame.height * to.y) / 100 + f * (frame.y - frame.ay - (frame.height * from.y) / 100),
  };
}

/** The move that takes a flat picture from one look to another: a scale, then a shift. */
export function shiftBetween(from: PoseLook, to: PoseLook): { scale: number; x: number; y: number } {
  const scale = to.k / from.k;
  return { scale, x: to.x - from.x * scale, y: to.y - from.y * scale };
}

/** Degrees of turn to a pixel of drag: a swipe across a small picture turns the figure as far as one across a large one. */
export function turnRate(side: number): number {
  return clamp(200 / Math.max(1, side), 0.28, 0.75);
}

function within(range: PoseRange | undefined, value: number): number {
  return range ? clamp(value, range.min, range.max) : value;
}

/** The hold after a turn of so many degrees. The turn wraps all the way round; the height stops at its ends. */
export function turned(hold: PoseHold, across: number, up: number, ranges: PoseRanges): PoseHold {
  return {
    ...hold,
    orbit: ranges.orbit ? wrapTurn(hold.orbit + across) : hold.orbit,
    elevation: ranges.elevation ? within(ranges.elevation, hold.elevation + up) : hold.elevation,
  };
}

/** The hold after the figure is moved by `dx dy` picture pixels. */
export function moved(hold: PoseHold, dx: number, dy: number, frame: PoseFrame, ranges: PoseRanges): PoseHold {
  return {
    ...hold,
    x: ranges.x ? within(ranges.x, hold.x + (dx / frame.width) * 100) : hold.x,
    y: ranges.y ? within(ranges.y, hold.y + (dy / frame.height) * 100) : hold.y,
  };
}

/**
 * The hold after a zoom. With `at`, a point of the picture, whatever is under that point stays
 * there, as it does between two fingers. Without a point the figure grows about its own place.
 */
export function zoomed(hold: PoseHold, factor: number, frame: PoseFrame, ranges: PoseRanges, at?: { x: number; y: number }): PoseHold {
  if (!ranges.scale || !(factor > 0) || !Number.isFinite(factor)) return hold;
  const scale = within(ranges.scale, hold.scale * factor);
  const f = scale / hold.scale;
  if (!at) return { ...hold, scale };
  const place = (now: number, point: number, anchor: number, size: number): number => f * now + (100 * (point - anchor) * (1 - f)) / size;
  return {
    ...hold,
    scale,
    x: ranges.x ? within(ranges.x, place(hold.x, at.x, frame.ax, frame.width)) : hold.x,
    y: ranges.y ? within(ranges.y, place(hold.y, at.y, frame.ay, frame.height)) : hold.y,
  };
}

/** A value on the grid its input keeps. */
export function onStep(range: PoseRange | undefined, value: number): number {
  if (!range || !(range.step > 0)) return Number(value.toFixed(4)) || 0;
  const kept = range.min + Math.round((value - range.min) / range.step) * range.step;
  return Number(clamp(kept, range.min, range.max).toFixed(6)) || 0;
}

/** The hold as the inputs will keep them. */
export function settled(hold: PoseHold, ranges: PoseRanges): PoseHold {
  return {
    orbit: ranges.orbit ? onStep(ranges.orbit, wrapTurn(hold.orbit)) : hold.orbit,
    elevation: ranges.elevation ? onStep(ranges.elevation, hold.elevation) : hold.elevation,
    scale: ranges.scale ? onStep(ranges.scale, hold.scale) : hold.scale,
    x: ranges.x ? onStep(ranges.x, hold.x) : hold.x,
    y: ranges.y ? onStep(ranges.y, hold.y) : hold.y,
  };
}

/** The same hold, give or take what a drawing rounds away. */
export function sameHold(a: PoseHold, b: PoseHold): boolean {
  return Math.abs(wrapTurn(a.orbit - b.orbit)) < 0.06 && Math.abs(a.elevation - b.elevation) < 0.06 &&
    Math.abs(a.scale - b.scale) < 0.002 && Math.abs(a.x - b.x) < 0.02 && Math.abs(a.y - b.y) < 0.02;
}

/** Part of the way from one look to another, the short way round. `t` runs from 0 to 1. */
export function between(from: PoseLook, to: PoseLook, t: number): PoseLook {
  if (t >= 1) return to;
  const mix = (a: number, b: number): number => a + (b - a) * t;
  return {
    orbit: wrapTurn(from.orbit + wrapTurn(to.orbit - from.orbit) * t),
    elevation: mix(from.elevation, to.elevation),
    k: from.k * (to.k / from.k) ** t,
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
  };
}

/** How far apart two looks are, as one number to compare: about 1 for a degree of turn or a picture pixel. */
export function apart(a: PoseLook, b: PoseLook): number {
  return Math.max(
    Math.abs(wrapTurn(a.orbit - b.orbit)), Math.abs(a.elevation - b.elevation),
    Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.k / b.k - 1) * 300,
  );
}

/** A view the tool offers by name, from `data-pose-views="front 0 8 side 90 8 ..."`. */
export interface NamedView { id: string; orbit: number; elevation: number }

export function readViews(rig: Element): NamedView[] {
  const words = (rig.getAttribute('data-pose-views') ?? '').trim().split(/\s+/);
  const out: NamedView[] = [];
  for (let i = 0; i + 2 < words.length; i += 3) {
    const orbit = Number(words[i + 1]), elevation = Number(words[i + 2]);
    if (/^[a-z][a-z-]*$/.test(words[i]!) && Number.isFinite(orbit) && Number.isFinite(elevation)) out.push({ id: words[i]!, orbit, elevation });
  }
  return out;
}
