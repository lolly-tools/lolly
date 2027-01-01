// SPDX-License-Identifier: MPL-2.0
/**
 * The parts of lib/pose-view.ts that need no graphics chip: what a tool may hand over, the camera, and the parts
 * that keep facing the viewer. The camera and the gaze are held against the mascot tools' own formulas, written out
 * again below: one pixel of difference would show as a jump when the finished picture takes over.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mountPoseView, poseCamera, poseGaze, poseLamp, poseMatrix, poseModelOf, poseRims, poseTurns } from './pose-view.ts';
import type { PoseGaze, PoseLook, PoseModel } from './pose-view.ts';

type V = [number, number, number];
const RAD = Math.PI / 180;
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: number[]): V => { const l = Math.hypot(...v) || 1; return [v[0]! / l, v[1]! / l, v[2]! / l]; };
const near = (got: readonly number[], want: readonly number[], slack: number, what = ''): void => {
  assert.equal(got.length, want.length, what);
  got.forEach((v, i) => { assert.ok(Math.abs(v - want[i]!) <= slack, `${what} number ${i}: ${v} for ${want[i]}`); });
};

/** camera() of the mascot tools (render.js), word for word. */
const FAR = 55;
function camera(o: { yaw: number; pitch: number; at: V; flip: boolean }) {
  const m = o.flip ? -1 : 1, y = o.yaw * m * Math.PI / 180, p = o.pitch * Math.PI / 180, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
  const R: V = [cy * m, 0, sy], U: V = [sy * sp * m, cp, -cy * sp], D: V = [-sy * cp * m, sp, cy * cp], C = o.at;
  return { R, U, D, m, see(q: V): V { const x = q[0] - C[0] * m, yy = q[1] - C[1], z = q[2] - C[2], d = x * D[0] + yy * D[1] + z * D[2], k = FAR / (FAR - d); return [(x * R[0] + yy * R[1] + z * R[2]) * k, (x * U[0] + yy * U[1] + z * U[2]) * k, d]; } };
}

const LIGHT = { key: [-0.55, 0.78, 0.62], k: 0.74, sky: 0.5, fill: 0.12, rim: 0.34, dark: 1, warm: [1.03, 1, 0.95] };

function model(more: Partial<Record<keyof PoseModel, unknown>> = {}): Record<string, unknown> {
  return {
    key: 'k', at: [0, 6, 0], eye: FAR, flip: false,
    position: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1), normal: new Int8Array(16).fill(64), color: new Uint8Array(16).fill(255), finish: new Uint8Array(16),
    index: Uint32Array.of(0, 1, 2, 0, 2, 3),
    light: LIGHT,
    floor: { size: 2, x: -1, z: -1, width: 2, shade: new Uint8Array(4), ink: '#1b2036' },
    ...more,
  };
}

test('a good model comes back whole', () => {
  const m = poseModelOf(model());
  assert.ok(m);
  assert.equal(m.key, 'k');
  assert.deepEqual(m.at, [0, 6, 0]);
  assert.equal(m.index.length, 6);
  assert.equal(m.floor?.ink, '#1b2036');
  assert.equal(m.parts, undefined);
  assert.equal(poseModelOf(model({ floor: null }))?.floor, null);
});

test('a light set up by the tool keeps where its lamps stand, and one that says nothing gets the usual places', () => {
  const own = { ...LIGHT, turned: true, strip: [-0.86, 0.35, -0.12], filler: [-0.9, 0.15, 0.5], behind: [-0.75, 0.5, -0.8] };
  assert.deepEqual(poseModelOf(model({ light: own }))?.light, own);
  assert.deepEqual(poseModelOf(model())?.light, LIGHT);
  assert.deepEqual(poseModelOf(model({ light: { ...LIGHT, strip: null, moon: [1, 1, 1] } }))?.light, LIGHT);
});

const SKIN = { back: 0.92, room: 0.9, glow: [0.3, 0.8, 0.2, 0.005], edge: [0.55, 1, 0.75], edgeSkin: [0.55, 1, 0.75], sheen: [0.6, 0, 0.3] };

test('a stage light keeps its thin rim, the colour of its room, the shadow it throws and how the room fills that', () => {
  const own = { ...LIGHT, thin: 5, room: [0.72, 1, 0.98], cast: 0.42, skin: { ...SKIN, pale: 0.55 } };
  assert.deepEqual(poseModelOf(model({ light: own }))?.light, own);
  assert.deepEqual(poseModelOf(model({ light: { ...LIGHT, skin: SKIN } }))?.light, { ...LIGHT, skin: SKIN }, 'a tool that says none of it keeps its look');
});

test('how much shade and side light a spot takes comes along for every corner, or not at all', () => {
  const lift = Uint8Array.of(0, 223, 0, 255), even = Uint8Array.of(0, 219, 0, 0), m = poseModelOf(model({ lift, even }));
  assert.deepEqual([m?.lift, m?.even], [lift, even]);
  const plain = poseModelOf(model());
  assert.ok(plain && !('lift' in plain) && !('even' in plain));
});

test('a model that does not add up is refused', () => {
  const bad: Array<[string, unknown]> = [
    ['nothing', null], ['a word', 'model'], ['an empty object', {}],
    ['plain numbers for corners', model({ position: [0, 0, 0, 1, 0, 0, 0, 1, 0] })],
    ['half a corner', model({ position: new Float32Array(11) })],
    ['a short list of ways', model({ normal: new Int8Array(12) })],
    ['a short list of colors', model({ color: new Uint8Array(12) })],
    ['a short list of finishes', model({ finish: new Uint8Array(15) })],
    ['a corner that is not there', model({ index: Uint32Array.of(0, 1, 4) })],
    ['two thirds of a triangle', model({ index: Uint32Array.of(0, 1) })],
    ['no triangles', model({ index: new Uint32Array(0) })],
    ['a place that is no number', model({ position: Float32Array.of(0, 0, Number.NaN, 1, 0, 0, 0, 1, 0, 0, 0, 1) })],
    ['a place without end', model({ position: Float32Array.of(0, 0, Infinity, 1, 0, 0, 0, 1, 0, 0, 0, 1) })],
    ['too many corners', model({ position: new Float32Array(200_001 * 3), normal: new Int8Array(200_001 * 4), color: new Uint8Array(200_001 * 4).fill(255), finish: new Uint8Array(200_001 * 4) })],
    ['no middle', model({ at: [0, 6] })], ['a camera in the middle', model({ eye: 0 })],
    ['no light', model({ light: null })], ['a lamp in no direction', model({ light: { key: [0, 0, 0], k: 1, sky: 1, fill: 1, rim: 1, dark: 1, warm: [1, 1, 1] } })],
    ['a side lamp with half a place', model({ light: { ...LIGHT, strip: [1, 0] } })], ['a light behind in no direction', model({ light: { ...LIGHT, behind: [0, 0, 0] } })],
    ['a rim of no width', model({ light: { ...LIGHT, thin: 0 } })], ['a room in two colors', model({ light: { ...LIGHT, room: [1, 1] } })], ['a shadow darker than dark', model({ light: { ...LIGHT, cast: 1.2 } })],
    ['a rim too thin for the chip to count', model({ light: { ...LIGHT, thin: 1e-50 } })], ['an edge of a shadow too soft to count', model({ light: { ...LIGHT, sharp: 1e-50 } })],
    ['a room too bright for the chip to count', model({ light: { ...LIGHT, room: [1e50, 1, 1] } })], ['a lamp too bright to count', model({ light: { ...LIGHT, k: -1e39 } })],
    ['a skin that glows without end', model({ light: { ...LIGHT, skin: { ...SKIN, glow: [1e39, 0, 0, 0] } } })],
    ['a skin whose shadows are no shadows', model({ light: { ...LIGHT, skin: { ...SKIN, pale: 1 } } })],
    ['a short list of lifts', model({ lift: new Uint8Array(3) })], ['plain numbers for the even light', model({ even: [0, 0, 0, 0] })],
    ['a floor of the wrong size', model({ floor: { size: 3, x: 0, z: 0, width: 1, shade: new Uint8Array(4), ink: '#1b2036' } })],
    ['a floor with a strange ink', model({ floor: { size: 2, x: 0, z: 0, width: 1, shade: new Uint8Array(4), ink: 'red' } })],
    ['a part that is not listed', model({ color: new Uint8Array(16).fill(0) })],
    ['parts and no look to start from', model({ parts: [{ at: [0, 9, 0] }] })],
    ['a part without a place', model({ from: [0, 0], parts: [{}] })],
    ['an eye that faces nowhere', model({ from: [0, 0], parts: [{ at: [0, 9, 0], look: { axis: [0, 0, 0], aside: [0, 0], share: 0.6, tip: 0.5, most: 40 } }] })],
    ['a lid with half a place', model({ from: [0, 0], parts: [{ at: [0, 9, 0], look: { axis: [0, 0, 1], aside: [0, 0], share: 1, tip: 1, most: 40, lids: [[0, 1, 0]] } }] })],
    ['a lid that faces nowhere', model({ from: [0, 0], parts: [{ at: [0, 9, 0], look: { axis: [0, 0, 1], aside: [0, 0], share: 1, tip: 1, most: 40, lids: [[0, 0, 0, 70]] } }] })],
    ['too many lids', model({ from: [0, 0], parts: [{ at: [0, 9, 0], look: { axis: [0, 0, 1], aside: [0, 0], share: 1, tip: 1, most: 40, lids: Array.from({ length: 5 }, () => [0, 1, 0, 70]) } }] })],
    ['too many parts', model({ from: [0, 0], parts: Array.from({ length: 65 }, () => ({ at: [0, 9, 0] })) })],
  ];
  for (const [what, value] of bad) assert.equal(poseModelOf(value), null, what);
});

test('parts are kept with the look they were built for', () => {
  const color = new Uint8Array(16).fill(255);
  color[3] = 0; color[7] = 1;
  const look: PoseGaze = { axis: [0, 0, 1], up: [0, 1, 0], aside: [0.1, 0], share: 0.62, tip: 0.55, most: 40 };
  const m = poseModelOf(model({ color, from: [11, 8], parts: [{ at: [0, 9, 0] }, { at: [1, 9, 2], look }] }));
  assert.deepEqual(m?.from, [11, 8]);
  assert.deepEqual(m?.parts, [{ at: [0, 9, 0] }, { at: [1, 9, 2], look }]);
});

test('every lamp has a right and an up of its own, one straight overhead too', () => {
  for (const key of [[0, 1, 0], [0, 1, 1e-5], [0, -1, 0], [1, 0, 0], [0, 0, 1], [-0.55, 0.78, 0.62]].map(unit)) {
    const { ku, kv } = poseLamp(key), dots = [[ku, kv], [ku, key], [kv, key]].map(([a, b]) => a![0] * b![0] + a![1] * b![1] + a![2] * b![2]);
    near([Math.hypot(...ku), Math.hypot(...kv)], [1, 1], 1e-9, `lamp ${key}`); near(dots, [0, 0, 0], 2e-5, `lamp ${key}`);
  }
});

const LOOKS: Array<[number, number]> = [[0, 0], [11, 8], [60, 8], [90, 0], [150, 20], [180, 8], [-35, -12], [-120, 45], [270, 60], [12.5, 89], [359, -30], [720.5, 5]];
const POINTS: V[] = [[0, 0, 0], [1.2, 9.4, 2.1], [-3.3, 4.2, -1.7], [0.4, 12.6, 0.2], [2.8, 0.1, 3]];

test('a point is drawn exactly where the tool puts it, mirrored and off the middle too', () => {
  for (const flip of [false, true]) for (const at of [[0, 6.3, 0], [1.7, 5.1, -0.8]] as V[]) for (const [orbit, elevation] of LOOKS) {
    const look: PoseLook = { orbit, elevation, k: 61.5, x: 402.25, y: 395.5 }, W = 800, H = 772, tool = camera({ yaw: orbit, pitch: elevation, at, flip }), what = `orbit ${orbit}, elevation ${elevation}, ${flip ? 'mirrored' : 'plain'}, about ${at}`;
    const cam = poseCamera({ at, flip }, look), m = poseMatrix(cam, FAR, look, W, H, 12);
    near(cam.right, tool.R, 1e-12, what); near(cam.up, tool.U, 1e-12, what); near(cam.back, tool.D, 1e-12, what);
    let lastDepth = -Infinity, lastNear = Infinity;
    for (const q of [...POINTS].sort((a, b) => tool.see(b)[2] - tool.see(a)[2])) {
      const [u, v, d] = tool.see(q), c = [0, 1, 2, 3].map((r) => m[r]! * q[0] + m[4 + r]! * q[1] + m[8 + r]! * q[2] + m[12 + r]!) as [number, number, number, number];
      near([(c[0] / c[3] + 1) / 2 * W, (1 - c[1] / c[3]) / 2 * H], [look.x + look.k * u, look.y - look.k * v], 1e-7, what);
      const depth = c[2] / c[3];
      assert.ok(depth > -1 && depth < 1, `${what}: in front of the camera`);
      if (d < lastNear - 1e-9) assert.ok(depth > lastDepth, `${what}: what is further off is behind`);
      lastDepth = depth; lastNear = d;
    }
  }
});

/** The gaze of the mascot tools (clay.js, balls()), word for word. `f` holds the socket's right, up and front. */
function toolGaze(cam: ReturnType<typeof camera>, f: [V, V, V], gx: number, gy: number): V {
  const axis = f[2], tipUp = cam.D, h = Math.hypot(tipUp[0], tipUp[2]) || 1, p = Math.asin(Math.max(-1, Math.min(1, tipUp[1]))) * 0.55;
  const D: V = [(tipUp[0] / h) * Math.cos(p), Math.sin(p), (tipUp[2] / h) * Math.cos(p)], side = cam.R, U = cross(D, side).map((v) => v * cam.m);
  const out = [0, 1, 2].map((k) => f[0][k]! * gx - f[1][k]! * gy);
  let g = unit([0, 1, 2].map((k) => D[k]! + side[k]! * gx - U[k]! * gy));
  g = unit([0, 1, 2].map((k) => g[k]! * 0.62 + (axis[k]! + out[k]!) * 0.38));
  const dt = g[0] * axis[0] + g[1] * axis[1] + g[2] * axis[2], most = Math.cos(40 * RAD);
  if (dt < most) { const s = unit(g.map((v, k) => v - dt * axis[k]!)), z = Math.sin(40 * RAD); g = axis.map((v, k) => v * most + s[k]! * z) as V; }
  return unit(g);
}

/** A socket turned a little to every side. */
const socket = (yaw: number, pitch: number, roll: number): [V, V, V] => {
  const c = camera({ yaw, pitch, at: [0, 0, 0], flip: false }), a = Math.cos(roll * RAD), b = Math.sin(roll * RAD);
  return [[0, 1, 2].map((k) => c.R[k]! * a + c.U[k]! * b) as V, [0, 1, 2].map((k) => c.U[k]! * a - c.R[k]! * b) as V, c.D];
};

test('an eye looks where the tool makes it look', () => {
  for (const flip of [false, true]) for (const [orbit, elevation] of LOOKS) for (const [gx, gy] of [[0, 0], [0.2, -0.17], [-0.36, 0.34]] as const) for (const f of [socket(0, 0, 0), socket(-14, 6, 9), socket(25, -10, -20)]) {
    const cam = poseCamera({ at: [0, 6, 0], flip }, { orbit, elevation }), eye: PoseGaze = { axis: f[2], up: f[1], aside: [gx, gy], share: 0.62, tip: 0.55, most: 40 };
    near(poseGaze(cam, flip, eye), toolGaze(camera({ yaw: orbit, pitch: elevation, at: [0, 6, 0], flip }), f, gx, gy), 1e-9, `orbit ${orbit}, elevation ${elevation}, aside ${gx} ${gy}`);
  }
});

test('a pupil stays clear of a heavy lid, whichever way the camera goes', () => {
  const f = socket(8, 4, 12), dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], plain: PoseGaze = { axis: f[2], up: f[1], aside: [0.1, -0.4], share: 1, tip: 1, most: 56 };
  // The upper lid hangs down to the middle of the eye and the lower one stands a little below that.
  const lids: PoseGaze['lids'] = [[...f[1].map((v) => -v) as V, 50], [...f[1], 82]], heavy: PoseGaze = { ...plain, lids };
  assert.deepEqual(poseModelOf(model({ from: [0, 0], parts: [{ at: [0, 9, 0], look: { ...plain, lids: [[0, 3, 0, 70]] } }] }))?.parts?.[0]?.look?.lids, [[0, 1, 0, 70]], 'a lid comes back with a direction of length one');
  let held = 0;
  for (const flip of [false, true]) for (const [orbit, elevation] of LOOKS) {
    const cam = poseCamera({ at: [0, 6, 0], flip }, { orbit, elevation }), was = poseGaze(cam, flip, plain), now = poseGaze(cam, flip, heavy), what = `orbit ${orbit}, elevation ${elevation}`;
    near([Math.hypot(...now)], [1], 1e-9, what);
    assert.ok(dot(now, f[1]) <= Math.cos(82 * RAD) + 1e-9, `${what}: under the upper lid`);
    if (dot(was, f[1]) <= Math.cos(82 * RAD) && -dot(was, f[1]) <= Math.cos(50 * RAD)) near(now, was, 1e-12, `${what}: a free pupil is left alone`); else held++;
  }
  assert.ok(held > 0, 'some of these looks would have gone under the lid');
});

test('clear of one lid is still clear of the other, and still inside the socket', () => {
  const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], open: PoseGaze = { axis: [0, 0, 1], up: [0, 1, 0], aside: [0, 0], share: 1, tip: 1, most: 56 };
  const cases: Array<[string, number, number, NonNullable<PoseGaze['lids']>]> = [
    ['two lids that lean on each other', -45, 30, [[0, 1, 0, 80], [Math.SQRT1_2, -Math.SQRT1_2, 0, 80]]],
    ['a lid that would push the pupil out of the socket', 25, -50, [[0, -Math.sin(62 * RAD), Math.cos(62 * RAD), 42]]],
    ['a lid right in front of the pupil', 0, 0, [[0, 0, 1, 20]]],
    ['a lid right in front of a pupil that looks up', 0, 40, [[0, Math.sin(40 * RAD), Math.cos(40 * RAD), 25]]],
  ];
  for (const [what, orbit, elevation, lids] of cases) {
    const g = poseGaze(poseCamera({ at: [0, 0, 0], flip: false }, { orbit, elevation }), false, { ...open, lids });
    near([Math.hypot(...g)], [1], 1e-9, what);
    assert.ok(dot(g, open.axis) >= Math.cos(56.1 * RAD), `${what}: in the socket`);
    for (const [x, y, z, least] of lids) assert.ok(dot(g, [x, y, z]) <= Math.cos((least - 0.1) * RAD), `${what}: clear of the lid`);
  }
  // Turned past a smiling lid the pupil slides along its edge and never jumps from one side of the lid to the other.
  for (let elevation = -60; elevation <= 60; elevation += 10) {
    let was: V | null = null;
    for (let orbit = -70; orbit <= 70; orbit++) {
      const g = poseGaze(poseCamera({ at: [0, 0, 0], flip: false }, { orbit, elevation }), false, { ...open, lids: cases[1]![3] });
      if (was) assert.ok(dot(g, was) > Math.cos(6 * RAD), `orbit ${orbit}, elevation ${elevation}: no jump`);
      was = g;
    }
  }
});

const moved = (t: Float32Array, i: number, p: V): V => [0, 1, 2].map((r) => t[i * 12 + r * 4]! * p[0] + t[i * 12 + r * 4 + 1]! * p[1] + t[i * 12 + r * 4 + 2]! * p[2] + t[i * 12 + r * 4 + 3]!) as V;

test('a board keeps its place in the picture and an eye keeps its middle, whatever the camera does', () => {
  const f = socket(8, 4, 12), look: PoseGaze = { axis: f[2], up: f[1], aside: [0.1, 0.05], share: 0.62, tip: 0.55, most: 40 };
  for (const flip of [false, true]) {
    const m = { at: [0.6, 6, 0] as V, flip, from: [11, 8] as [number, number], parts: [{ at: [0, 9.5, 0.5] as V }, { at: [1.1, 9, 2] as V, look }] };
    const stay = poseTurns(m, { orbit: 11, elevation: 8 });
    near(moved(stay, 0, [1, 12, 2]), [1, 12, 2], 1e-5, 'the same look moves nothing'); near(moved(stay, 1, [1.3, 9.4, 2.8]), [1.3, 9.4, 2.8], 1e-5, 'nor does an eye');
    const was = poseCamera(m, { orbit: 11, elevation: 8 });
    for (const [orbit, elevation] of LOOKS) {
      const now = poseCamera(m, { orbit, elevation }), t = poseTurns(m, { orbit, elevation }), on = (c: typeof was, u: number, v: number, d: number): V => [0, 1, 2].map((k) => m.parts[0]!.at[k]! + c.right[k]! * u + c.up[k]! * v + c.back[k]! * d) as V;
      near(moved(t, 0, on(was, 2, 1.5, 0.4)), on(now, 2, 1.5, 0.4), 1e-4, 'a mark on the board');
      near(moved(t, 1, [1.1, 9, 2]), [1.1, 9, 2], 1e-5, 'the middle of the eye');
      const a = poseGaze(was, flip, look), b = poseGaze(now, flip, look), at = m.parts[1]!.at;
      near(moved(t, 1, [at[0] + a[0], at[1] + a[1], at[2] + a[2]]), [at[0] + b[0], at[1] + b[1], at[2] + b[2]], 1e-5, 'the middle of the iris');
    }
  }
});

test('there is no view where the page has no WebGL2', () => {
  assert.equal(mountPoseView({ createElement: () => ({ getContext: () => null }) } as unknown as Document), null);
});

test('corners that share a spot move outward together, so a sharp rim never opens', () => {
  const position = new Float32Array([1, 2, 3, 1, 2, 3, 4, 5, 6, 7, 8, 9, 7, 8, 9, 1, 2, 3]);
  const normal = new Int8Array([127, 0, 0, 9, 0, 127, 0, 9, 0, 0, 127, 9, 127, 0, 0, 9, -127, 0, 0, 9, 0, 0, 127, 9]);
  const color = new Uint8Array(24).fill(255); color[5 * 4 + 3] = 2; // the last corner belongs to a part of its own
  const rim = poseRims({ position, normal, color }), at = (v: number): number[] => [...rim.slice(v * 4, v * 4 + 3)];
  assert.deepEqual(at(0), at(1), 'two corners of a rim');
  assert.deepEqual(at(0), [90, 90, 0]);
  assert.deepEqual(at(2), [0, 0, 127], 'a corner on its own keeps its way');
  assert.deepEqual([at(3), at(4)], [[0, 0, 0], [0, 0, 0]], 'the two faces of a thin sheet stay');
  assert.deepEqual(at(5), [0, 0, 127], 'another part does not pull at it');
});

/** A graphics chip that only keeps count: what it was asked to make and to let go, and the words of its programs. `fits` says which of the sheets to draw into it can finish. */
function countingChip(fits: (sheet: number) => boolean = () => true) {
  const alive = new Map<string, number>(), words: string[] = [];
  let sheets = 0;
  const count = (kind: string, by: number): void => { alive.set(kind, (alive.get(kind) ?? 0) + by); };
  const answers: Record<string, unknown> = {
    getShaderParameter: () => true, getProgramParameter: () => true, isContextLost: () => false, getError: () => 'NO_ERROR', getExtension: () => null,
    checkFramebufferStatus: () => (fits(++sheets) ? 'FRAMEBUFFER_COMPLETE' : 'FRAMEBUFFER_UNSUPPORTED'),
    shaderSource: (_shader: unknown, text: string) => { words.push(text); },
    getUniformLocation: (_program: unknown, name: string) => name, drawingBufferWidth: 256, drawingBufferHeight: 256,
  };
  const gl = new Proxy(answers, { get: (own, name: string) => own[name] ?? (/^[A-Z]/.test(name) ? name
    : name.startsWith('create') ? () => { count(name.slice(6), 1); return { name }; }
    : name.startsWith('delete') ? (one: unknown) => { if (one) count(name.slice(6), -1); } : () => undefined) });
  const canvas = { width: 0, height: 0, getContext: () => gl, addEventListener() {}, removeEventListener() {}, remove() {} };
  return { doc: { createElement: () => canvas, defaultView: null } as unknown as Document, words, alive: () => Object.fromEntries([...alive].filter(([, n]) => n !== 0).sort()) };
}
const STAGE = { ...LIGHT, cast: 0.42, thin: 5 }, VIEWED: PoseLook = { orbit: 0, elevation: 10, k: 20, x: 128, y: 128 };

test('a figure that says nothing new about its light is shaded by the words every figure had before', () => {
  const chip = countingChip(), view = mountPoseView(chip.doc)!, said = (): number => chip.words.filter((w) => w.includes('#define OWN')).length;
  assert.ok(view.load(poseModelOf(model())!)); view.draw(VIEWED, 256, 256, 1);
  assert.deepEqual([chip.words.length, said()], [8, 0]);
  assert.ok(view.load(poseModelOf(model({ key: 'stage', light: STAGE }))!)); view.draw(VIEWED, 256, 256, 1); view.draw(VIEWED, 256, 256, 1);
  assert.equal(said(), 4, 'its corners, its skin, its shade and its ground, each made once');
  for (const text of chip.words) assert.ok(text.startsWith('#version 300 es\n'), 'the version comes first, or no chip takes it');
  const plain = (text: string): string => text.replace(/#ifdef OWN[\s\S]*?#(?:else|endif)/g, '');
  for (const text of chip.words.slice(0, 8)) assert.doesNotMatch(plain(text), /\b(?:u_pale|u_thin|u_room|u_tint|u_cast|u_sides|v_lift|v_even)\b/);
  view.dispose();
  assert.deepEqual(chip.alive(), {}, 'nothing stays behind');
});

test('a chip that cannot finish the shadow on the ground lets go of all it had begun, and draws without', () => {
  for (const broken of [3, 4, 5]) {
    const chip = countingChip((sheet) => sheet !== broken), view = mountPoseView(chip.doc)!;
    assert.ok(view.load(poseModelOf(model({ light: STAGE }))!));
    const before = chip.alive();
    view.draw(VIEWED, 256, 256, 1); view.draw(VIEWED, 256, 256, 1);
    assert.deepEqual(chip.alive(), before, `sheet ${broken}`);
    view.dispose();
    assert.deepEqual(chip.alive(), {});
  }
});
