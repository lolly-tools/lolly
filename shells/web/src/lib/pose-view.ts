// SPDX-License-Identifier: MPL-2.0
/**
 * A posed figure on the graphics chip - what a person sees while a finger turns, zooms or moves a figure
 * whose tool paints it with a slow and careful renderer of its own (the mascot tools: one ray for each
 * pixel, seconds for a picture). The tool hands over the same figure as triangles, once for each pose, and
 * this module draws them at the full resolution of the screen on every frame until the finished picture is
 * ready. It has to look so much like that picture that a person sees the figure sharpen, never change, so
 * the camera, the light and the curve at the end are the tool's own, line for line.
 *
 * Raw WebGL2 and no library: three small programs and one model, modelled on lib/loupe-gl.ts (one guarded
 * context, mount/draw/dispose, context loss, forced loseContext on teardown). It knows nothing about any
 * particular figure, starts no loop of its own and draws only when it is asked to.
 *
 * One frame is four steps:
 *   1. the figure as the lamp sees it: how near the lamp every spot is and how squarely it faces the lamp;
 *   2. from that, still in the lamp's own view, how much of the lamp each of those spots can see. The lamp
 *      is a wide one, so a spot near the edge of a shadow sees part of the lamp. Whatever step 1 did
 *      not see is in the dark, and has none;
 *   3. the soft shadow on the ground, a small picture that came with the model;
 *   4. the figure itself.
 */

/** A posed figure in three dimensions, as its tool hands it over. */
export interface PoseModel {
  /** Same key, same figure: nothing to upload again. The caller sets this. */
  key: string;
  /**
   * The point the camera turns about. A tool whose camera looks past that point adds two numbers: how far to the right
   * of it and above it, as the viewer sees that, the camera looks. The look's x and y are then the place of that spot.
   */
  at: [number, number, number];
  /** How far the camera stands from that point. */
  eye: number;
  /** The picture is the mirror image. */
  flip: boolean;
  /** x y z of every vertex in the tool's units: y up, z to the viewer. */
  position: Float32Array;
  /** The way each vertex faces, scaled to 127, then the room light that reaches it (0 to 127; below 0 for hair, which throws no shadow). */
  normal: Int8Array;
  /** r g b in sRGB, then the part the vertex belongs to (255 is the body). */
  color: Uint8Array;
  /** Four numbers of the material: spec (x128), soft (x255), skin (x255), fill (x255). */
  finish: Uint8Array;
  /** One number a vertex (x255): how little notice the shade takes of it, such as the inside of a mouth that stays bright. */
  lift?: Uint8Array;
  /** One number a vertex (x255): how evenly light falls there, whichever way it faces, so what is painted shows as painted. */
  even?: Uint8Array;
  /** Triangles. */
  index: Uint32Array;
  light: PoseLight;
  /** The soft shadow on the ground: size x size, 255 is darkest; the corner and the width are in units. */
  floor: { size: number; x: number; z: number; width: number; shade: Uint8Array; ink: string } | null;
  /** The look the figure was built for: orbit and elevation in degrees. Only parts need this. */
  from?: [number, number];
  /** What does not simply turn with the body, by the fourth byte of a color. */
  parts?: PosePart[];
}

/**
 * A piece of a figure with a way of its own when the camera moves, always about the point `at`. Without `look`
 * it is a flat board that keeps facing the viewer. With `look` it is an eye that keeps its gaze on the viewer. A part
 * that is `still` turns with the body after all and is there for its `edge`: a colour for where it curves away from the viewer.
 */
export interface PosePart { at: [number, number, number]; look?: PoseGaze; still?: boolean; edge?: string }

/** Where an eye looks: part of the way to the viewer, part of the way the head faces. */
export interface PoseGaze {
  /** The way the socket faces. */
  axis: [number, number, number];
  /** Up in the socket, square to `axis`. Without this the world's up serves, which is right for a head held straight. */
  up?: [number, number, number];
  /** How far the gaze is moved to the right and down, seen by the viewer. */
  aside: [number, number];
  /** The viewer's share of the gaze, 0 to 1. */
  share: number;
  /** How much of the viewer's height the gaze follows, 0 to 1. */
  tip: number;
  /** The most degrees the gaze leaves `axis` by. */
  most: number;
  /** Lids that lie over the eye. For each the way it faces (x, y, z) and the least number of degrees the gaze keeps from there, so no pupil slides out of sight under a heavy lid. */
  lids?: Array<[number, number, number, number]>;
}

/** The tool's lamp: the way to the lamp (right, up, front) and how strong each kind of light is. */
export interface PoseLight {
  key: number[]; k: number; sky: number; fill: number; rim: number; dark: number; warm: number[];
  /** How sharp the edge of a shadow is. */
  sharp?: number;
  /** A mirrored picture has its light mirrored as well. */
  turned?: boolean;
  /** Where the long lamp in a shine, the even light from the side and the light behind come from, for a set-up of the tool's own: right, up and front. */
  strip?: number[]; filler?: number[]; behind?: number[];
  /** How closely the light behind keeps to the edge of a thing: the higher, the thinner its line. */
  thin?: number;
  /** Red, green and blue shares of the light the room gives back. */
  room?: number[];
  /** How dark the shadow is that falls away from the lamp over the ground, 0 to 1. Without this there is only the soft shade underneath. */
  cast?: number;
  /** For a tool whose folds are darker and whose skin colours the light in them. Without this the numbers of the first mascots serve. */
  skin?: PoseSkin;
}

/** Red, green and blue shares each, unless one number is named. */
export interface PoseSkin {
  /** How much light that is kept out of a fold comes back in the colour of what is there, 0 to 1. */
  back: number;
  /** How much of the room's red reaches skin. */
  room: number;
  /** Light from inside the skin, then a little red of its own. */
  glow: number[];
  /** The rim of light round a thing, and round skin. */
  edge: number[];
  edgeSkin: number[];
  /** How much of a mirrored light skin keeps back in the shade. */
  sheen: number[];
  /** How much of a shadow the room fills again where the thing that throws it stands well away, 0 to 1. With this a shadow is also darker the further in a spot lies. */
  pale?: number;
}

/** How to look at the model: angles in degrees; k picture pixels to a unit; x, y the place of the point `at` in the picture, y down. */
export interface PoseLook { orbit: number; elevation: number; k: number; x: number; y: number }

export interface PoseView {
  /** Transparent, for the caller to place over the picture. */
  readonly canvas: HTMLCanvasElement;
  /** False when the model is not usable. */
  load(model: PoseModel): boolean;
  /** Draw at once. `width` and `height` are the size of the picture in the same pixels as the look; `ratio` device pixels for each of them. `bare` leaves out the shadow on the ground. */
  draw(look: PoseLook, width: number, height: number, ratio: number, bare?: boolean): void;
  /** True once the graphics chip is gone for good: this view will never draw again. */
  readonly lost: boolean;
  dispose(): void;
}

type Vec3 = [number, number, number];

/** The most a tool may hand over: a figure is about 50,000 vertices. */
const MAX_VERTICES = 200_000;
const MAX_TRIANGLES = 400_000;
const MAX_PARTS = 64;
const MAX_LIDS = 4;
/** The part number of whatever turns with the body. */
const BODY = 255;
/** The lamp's view of the figure, in pixels a side, and the coarser one that holds how much of the lamp a spot sees. */
const LAMP = 1024;
const SHADE = 512;
/** How sharp the edge of a shadow is when the tool does not say. */
const SHARP = 3.6;
/** The ground seen from the lamp, the sheet its shadow is worked out on, and over how many units of the picture that fades at the sides. */
const UNDER = 512;
const CAST = 128;
const RAYS = 24;
const AWAY = 3;
/** The darkest the ground gets. */
const DARKEST = 0.72;
/** The colour of the light a room gives back when the tool does not say. */
const ROOM: Vec3 = [0.97, 1, 1.05];
/** The biggest canvas worth filling while something moves. */
const MAX_PIXELS = 6_000_000;
/** A chip that has been away this long (in milliseconds), or this many times, is not waited for again. */
const LONG_GONE = 4000;
const MAX_LOSSES = 3;

// ── checking what a tool handed over ────────────────────────────────────────

const HEX = /^#[0-9a-f]{6}$/i;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numbers = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(finite);
/** A share or a place in a light. The chip counts in smaller numbers than the page, and one past its end would spoil every colour it touches. */
const amount = (v: unknown): v is number => finite(v) && Math.abs(v) < 1e4;
const amounts = (v: unknown, n: number): v is number[] => numbers(v, n) && v.every(amount);
/** A number the shading divides by or raises to. */
const measure = (v: unknown): v is number => amount(v) && v >= 1e-3;

/** A model that is safe to draw, or null. Everything a tool says is checked: lengths, ranges, sizes and every index. */
export function poseModelOf(value: unknown): PoseModel | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Partial<Record<keyof PoseModel, unknown>>;
  const { position, normal, color, finish, index, lift, even } = v;
  if (!(position instanceof Float32Array) || !(normal instanceof Int8Array) || !(color instanceof Uint8Array)
    || !(finish instanceof Uint8Array) || !(index instanceof Uint32Array)) return null;
  const n = position.length / 3;
  if (!Number.isInteger(n) || n < 3 || n > MAX_VERTICES) return null;
  if (normal.length !== n * 4 || color.length !== n * 4 || finish.length !== n * 4) return null;
  for (const list of [lift, even]) if (list != null && !(list instanceof Uint8Array && list.length === n)) return null;
  if (index.length % 3 !== 0 || index.length < 3 || index.length > MAX_TRIANGLES * 3) return null;
  for (const i of index) if (i >= n) return null;
  for (const p of position) if (!(Math.abs(p) < 1e4)) return null;
  if (!(numbers(v.at, 3) || numbers(v.at, 5)) || !finite(v.eye) || v.eye <= 0) return null;
  const light = lightOf(v.light);
  if (!light) return null;
  const floor = v.floor == null ? null : floorOf(v.floor);
  if (floor === undefined) return null;
  const parts = v.parts == null ? [] : partsOf(v.parts), from = v.from;
  if (!parts || (parts.length > 0 && !numbers(from, 2))) return null;
  for (let i = 3; i < color.length; i += 4) if (color[i] !== BODY && color[i]! >= parts.length) return null;
  return {
    key: typeof v.key === 'string' ? v.key : '', at: v.at.slice() as Vec3, eye: v.eye, flip: v.flip === true,
    position, normal, color, finish, index, light, floor, ...(lift instanceof Uint8Array ? { lift } : {}), ...(even instanceof Uint8Array ? { even } : {}),
    ...(numbers(from, 2) && parts.length > 0 ? { from: [from[0]!, from[1]!] as [number, number], parts } : {}),
  };
}

function lidsOf(value: unknown): NonNullable<PoseGaze['lids']> | null {
  if (!Array.isArray(value) || value.length > MAX_LIDS) return null;
  const good = (value as unknown[]).every((lid) => numbers(lid, 4) && Math.hypot(lid[0]!, lid[1]!, lid[2]!) > 1e-6);
  return good ? (value as Array<[number, number, number, number]>).map(([x, y, z, least]) => [...unit([x, y, z]), least]) : null;
}

function partsOf(value: unknown): PosePart[] | null {
  if (!Array.isArray(value) || value.length > MAX_PARTS) return null;
  const out: PosePart[] = [];
  for (const one of value as unknown[]) {
    if (typeof one !== 'object' || one === null) return null;
    const { at, look, still, edge } = one as Partial<Record<keyof PosePart, unknown>>;
    if (!numbers(at, 3)) return null;
    if (edge != null && !(typeof edge === 'string' && HEX.test(edge))) return null;
    const part: PosePart = { at: [at[0]!, at[1]!, at[2]!], ...(still === true ? { still } : {}), ...(typeof edge === 'string' ? { edge } : {}) };
    if (look != null) {
      if (typeof look !== 'object') return null;
      const { axis, up, aside, share, tip, most, lids } = look as Partial<Record<keyof PoseGaze, unknown>>;
      if (!numbers(axis, 3) || !numbers(aside, 2) || !finite(share) || !finite(tip) || !finite(most) || !(Math.hypot(...axis) > 1e-6)) return null;
      if (up != null && !numbers(up, 3)) return null;
      const over = lids == null ? [] : lidsOf(lids);
      if (!over) return null;
      part.look = { axis: [axis[0]!, axis[1]!, axis[2]!], aside: [aside[0]!, aside[1]!], share, tip, most, ...(numbers(up, 3) ? { up: [up[0]!, up[1]!, up[2]!] as Vec3 } : {}), ...(over.length ? { lids: over } : {}) };
    }
    out.push(part);
  }
  return out;
}

function lightOf(value: unknown): PoseLight | null {
  if (typeof value !== 'object' || value === null) return null;
  const { key, k, sky, fill, rim, dark, warm, sharp, turned, strip, filler, behind, thin, room, cast, skin } = value as Partial<Record<keyof PoseLight, unknown>>;
  if (!amounts(key, 3) || !amounts(warm, 3) || !amount(k) || !amount(sky) || !amount(fill) || !amount(rim) || !amount(dark)) return null;
  const own = skin == null ? undefined : skinOf(skin);
  if (!(Math.hypot(...key) > 1e-6) || (sharp != null && !measure(sharp)) || own === null) return null;
  if ((thin != null && !measure(thin)) || (room != null && !amounts(room, 3)) || (cast != null && !(finite(cast) && cast >= 0 && cast <= 1))) return null;
  const others: Partial<Pick<PoseLight, 'strip' | 'filler' | 'behind' | 'thin' | 'room' | 'cast'>> = { ...(measure(thin) ? { thin } : {}), ...(amounts(room, 3) ? { room } : {}), ...(finite(cast) ? { cast } : {}) };
  for (const [name, from] of [['strip', strip], ['filler', filler], ['behind', behind]] as const) {
    if (from == null) continue;
    if (!amounts(from, 3) || !(Math.hypot(...from) > 1e-6)) return null;
    others[name] = from;
  }
  return { key, k, sky, fill, rim, dark, warm, ...(finite(sharp) ? { sharp } : {}), ...(turned === true ? { turned } : {}), ...others, ...(own ? { skin: own } : {}) };
}

function skinOf(value: unknown): PoseSkin | null {
  if (typeof value !== 'object') return null;
  const { back, room, glow, edge, edgeSkin, sheen, pale } = value as Partial<Record<keyof PoseSkin, unknown>>;
  if (pale != null && !(finite(pale) && pale >= 0 && pale < 1)) return null;
  return amount(back) && back < 1 && amount(room) && amounts(glow, 4) && amounts(edge, 3) && amounts(edgeSkin, 3) && amounts(sheen, 3) ? { back, room, glow, edge, edgeSkin, sheen, ...(finite(pale) ? { pale } : {}) } : null;
}

/** Undefined when there is a floor and it is broken. */
function floorOf(value: unknown): PoseModel['floor'] | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { size, x, z, width, shade, ink } = value as Partial<Record<keyof NonNullable<PoseModel['floor']>, unknown>>;
  if (!finite(size) || !Number.isInteger(size) || size < 2 || size > 1024 || !finite(x) || !finite(z) || !finite(width) || width <= 0) return undefined;
  if (!(shade instanceof Uint8Array) || shade.length !== size * size || typeof ink !== 'string' || !HEX.test(ink)) return undefined;
  return { size, x, z, width, shade, ink };
}

// ── where things are ────────────────────────────────────────────────────────

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** What is right and what is up for a lamp that shines from `key`. Straight overhead it has no side of its own, and takes that of the world. */
export function poseLamp(key: Vec3): { ku: Vec3; kv: Vec3 } {
  const ku: Vec3 = Math.hypot(key[0], key[2]) > 1e-4 ? unit(cross([0, 1, 0], key)) : [1, 0, 0];
  return { ku, kv: cross(key, ku) };
}

/** The tool's camera: right, up and towards the viewer, the way the figure's room faces, and the point it all turns about. */
export interface PoseCamera { right: Vec3; up: Vec3; back: Vec3; front: Vec3; at: Vec3 }

/** The same picture in a mirror is a mirrored world, seen from the mirrored side. */
export function poseCamera(model: Pick<PoseModel, 'at' | 'flip'>, look: Pick<PoseLook, 'orbit' | 'elevation'>): PoseCamera {
  const m = model.flip ? -1 : 1, yaw = look.orbit * m * Math.PI / 180, pitch = look.elevation * Math.PI / 180;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const right: Vec3 = [cy * m, 0, sy], up: Vec3 = [sy * sp * m, cp, -cy * sp], [x, y, z, across = 0, above = 0] = model.at as readonly number[] as [number, number, number, number?, number?];
  return {
    right, up, back: [-sy * cp * m, sp, cy * cp], front: [-sy * m, 0, cy],
    at: [x * m + right[0] * m * across + up[0] * above, y + up[1] * above, z + right[2] * m * across + up[2] * above],
  };
}

/**
 * From the tool's units to clip space, column by column. A point `u` right, `v` up and `d` nearer than the
 * middle stands at (x + k*u/(1 - d/eye), y - k*v/(1 - d/eye)) in the picture; `reach` is how far the figure
 * goes from the middle, which sets the depth range.
 */
export function poseMatrix(cam: PoseCamera, eye: number, look: PoseLook, width: number, height: number, reach: number): number[] {
  const { right, up, back, at } = cam, X = 2 * look.x / width - 1, Y = 1 - 2 * look.y / height, a = 2 * look.k / width, b = 2 * look.k / height;
  const near = Math.max(0.02, 1 - reach / eye), far = 1 + reach / eye, p = (far + near) / (far - near), q = -2 * far * near / (far - near);
  // Each row as a plain weight for x, y and z, then the constant that puts the middle at nought.
  const w: Vec3 = [-back[0] / eye, -back[1] / eye, -back[2] / eye];
  const rows = [
    [a * right[0] + X * w[0], a * right[1] + X * w[1], a * right[2] + X * w[2]],
    [b * up[0] + Y * w[0], b * up[1] + Y * w[1], b * up[2] + Y * w[2]],
    [p * w[0], p * w[1], p * w[2]],
    w,
  ] as [Vec3, Vec3, Vec3, Vec3];
  const last = [X - dot(rows[0], at), Y - dot(rows[1], at), p + q - dot(rows[2], at), 1 - dot(rows[3], at)];
  const out: number[] = [];
  for (let c = 0; c < 3; c++) for (const r of rows) out.push(r[c]!);
  return out.concat(last);
}

/** Up in an eye's socket and the way to its right. */
function socket(eye: PoseGaze): [Vec3, Vec3, Vec3] {
  const axis = unit(eye.axis), right = unit(cross(eye.up ?? [0, 1, 0], axis));
  return [right, cross(axis, right), axis];
}

/** Where an eye looks for one camera, as the tool works that out: a direction of length one. */
export function poseGaze(cam: Pick<PoseCamera, 'right' | 'back'>, flip: boolean, eye: PoseGaze): Vec3 {
  const [right, up, axis] = socket(eye), [gx, gy] = eye.aside, rad = Math.PI / 180;
  const flat = Math.hypot(cam.back[0], cam.back[2]) || 1, p = Math.asin(Math.max(-1, Math.min(1, cam.back[1]))) * eye.tip;
  const to: Vec3 = [cam.back[0] / flat * Math.cos(p), Math.sin(p), cam.back[2] / flat * Math.cos(p)], down = cross(to, cam.right).map((v) => (flip ? v : -v));
  const seen = unit([0, 1, 2].map((k) => to[k]! + cam.right[k]! * gx + down[k]! * gy) as Vec3);
  let g = unit([0, 1, 2].map((k) => seen[k]! * eye.share + (axis[k]! + right[k]! * gx - up[k]! * gy) * (1 - eye.share)) as Vec3);
  // Never out of sight: inside what the socket leaves open and clear of the lids. Meeting one of these can break another, so
  // they take turns. Each step is a small lean, which keeps the pupil from jumping while the camera moves.
  for (let turn = 0; turn < 12; turn++) {
    const was = g;
    if (dot(g, axis) < Math.cos(eye.most * rad) - 1e-9) g = leaning(axis, g, eye.most * rad, up);
    for (const [x, y, z, least] of eye.lids ?? []) if (dot(g, [x, y, z]) > Math.cos(least * rad) + 1e-9) g = leaning([x, y, z], g, least * rad, axis, up);
    if (g === was) break;
  }
  return g;
}

/** The direction that leans away from `from` by an angle, on the side where `to` lies. With `to` right on `from` the first of `spare` that lies to a side says which way. */
function leaning(from: Vec3, to: Vec3, angle: number, ...spare: Vec3[]): Vec3 {
  for (const way of [to, ...spare]) {
    const along = dot(way, from), out = [0, 1, 2].map((k) => way[k]! - along * from[k]!) as Vec3, l = Math.hypot(...out);
    if (l > 1e-6) return unit([0, 1, 2].map((k) => from[k]! * Math.cos(angle) + out[k]! * Math.sin(angle) / l) as Vec3);
  }
  return from;
}

/**
 * Where each part goes when the camera has moved from the look the figure was built for: three rows of four numbers
 * a part, a turn and a shift.
 */
export function poseTurns(model: Pick<PoseModel, 'at' | 'flip' | 'from' | 'parts'>, look: Pick<PoseLook, 'orbit' | 'elevation'>): Float32Array {
  const { parts = [], from = [0, 0], flip } = model, was = poseCamera(model, { orbit: from[0], elevation: from[1] }), now = poseCamera(model, look), out = new Float32Array(parts.length * 12);
  parts.forEach(({ at, look: eye, still }, i) => {
    if (still) { for (let r = 0; r < 3; r++) out[i * 12 + r * 5] = 1; return; }
    let a: Vec3[] = [was.right, was.up, was.back], b: Vec3[] = [now.right, now.up, now.back];
    if (eye) {
      // The iris keeps its top towards the top of the socket.
      const up = socket(eye)[1], stand = (g: Vec3): Vec3[] => { const x = unit(cross(up, g)); return [x, cross(g, x), g]; };
      a = stand(poseGaze(was, flip, eye)); b = stand(poseGaze(now, flip, eye));
    }
    for (let r = 0; r < 3; r++) {
      const row = [0, 1, 2].map((c) => b[0]![r]! * a[0]![c]! + b[1]![r]! * a[1]![c]! + b[2]![r]! * a[2]![c]!) as Vec3;
      out.set([...row, at[r]! - dot(row, at)], i * 12 + r * 4);
    }
  });
  return out;
}

/** What the graphics chip needs of each part: where that goes, then the colour of its edge and how much of that colour shows there. */
function partRows(model: PoseModel, look: PoseLook): Float32Array {
  const turns = poseTurns(model, look), out = new Float32Array(turns.length / 3 * 4), light = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  (model.parts ?? []).forEach(({ edge }, i) => {
    out.set(turns.subarray(i * 12, i * 12 + 12), i * 16);
    if (edge) out.set([...[1, 3, 5].map((c) => light(parseInt(edge.slice(c, c + 2), 16) / 255)), 0.75], i * 16 + 12);
  });
  return out;
}

// ── programs ────────────────────────────────────────────────────────────────

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;
/**
 * A program in full. What only some figures ask for stands between `#ifdef OWN` and is left out for the others. So those are
 * drawn by the words they always had: a chip rounds differently as soon as a sum is written in another way.
 */
const told = (words: string, own: boolean): string => HEAD + (own ? '#define OWN\n' : '') + words;

// Heights towards the lamp travel in two bytes: a texture of whole bytes can be drawn into everywhere.
const PACK = `
vec2 pack(float h) { float v = clamp(h, 0.0, 1.0) * 65535.0, a = floor(v / 256.0); return vec2(a, floor(v - a * 256.0 + 0.5)) / 255.0; }
float open(vec2 p) { return (p.x * 65280.0 + p.y * 255.0) / 65535.0; }`;

// A corner with a part number is turned and shifted by that part's row before anything else.
const PART = `
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec4 a_way;
layout(location = 2) in vec4 a_ink;
uniform sampler2D u_parts;
vec3 at, way;
vec4 edge;
vec3 turned(vec3 v) {
  int part = int(a_ink.w * 255.0 + 0.5);
  if (part == ${BODY}) return v;
  return vec3(dot(texelFetch(u_parts, ivec2(0, part), 0).xyz, v), dot(texelFetch(u_parts, ivec2(1, part), 0).xyz, v), dot(texelFetch(u_parts, ivec2(2, part), 0).xyz, v));
}
void place() {
  int part = int(a_ink.w * 255.0 + 0.5); at = a_at; way = a_way.xyz; edge = vec4(0.0);
  if (part == ${BODY}) return;
  vec4 r = texelFetch(u_parts, ivec2(0, part), 0), s = texelFetch(u_parts, ivec2(1, part), 0), t = texelFetch(u_parts, ivec2(2, part), 0);
  edge = texelFetch(u_parts, ivec2(3, part), 0);
  at = vec3(dot(r.xyz, a_at) + r.w, dot(s.xyz, a_at) + s.w, dot(t.xyz, a_at) + t.w);
  way = vec3(dot(r.xyz, a_way.xyz), dot(s.xyz, a_way.xyz), dot(t.xyz, a_way.xyz));
}`;

const LAMP_VERT = `${HEAD}${PART}
uniform vec3 u_ku, u_kv, u_key;
uniform vec3 u_lo, u_span;   // the box round the figure as the lamp sees it
out float v_h;
out vec3 v_lean;
void main() {
  place();
  vec3 p = (vec3(dot(at, u_ku), dot(at, u_kv), dot(at, u_key)) - u_lo) / u_span;
  v_h = p.z; v_lean = vec3(dot(way, u_ku), dot(way, u_kv), dot(way, u_key));
  gl_Position = a_way.w < -0.001 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(p.xy * 2.0 - 1.0, 1.0 - 2.0 * p.z, 1.0);
}`;

const LAMP_FRAG = `${HEAD}${PACK}
in float v_h;
in vec3 v_lean;
uniform vec3 u_span;
uniform vec2 u_cell;
out vec4 o;
void main() {
  // How squarely it faces the lamp, and which way it leans. Where the light only grazes the skin the flat triangle
  // counts, not the round shape it stands for, or the next triangle would be taken for something in the way.
  vec2 rise = -vec2(dFdx(v_h), dFdy(v_h)) * u_span.z / u_cell; vec3 n = normalize(v_lean), flat_ = normalize(vec3(rise, 1.0));
  if (flat_.z < n.z) n = flat_;
  // Nought is kept for where there is nothing.
  o = vec4(pack(v_h), clamp(n.z, 0.0, 1.0), (1.0 + floor(253.0 * (atan(n.y, n.x) / 6.2831853 + 0.5) + 0.5)) / 255.0);
}`;

const WHOLE_VERT = `${HEAD}
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); }`;

// How clear the way to the lamp is past one spot: how near it comes for its length, with nothing further off to the
// side than NEAR in the way. `to` runs from where the way begins to that spot, across, up and towards the lamp.
const WAY = `
const float NEAR = 0.36;
#ifdef OWN
uniform float u_pale;        // how much of a shadow the room fills again where what throws it stands well away
float fills(float t) { return u_pale * smoothstep(1.0, 3.4, t); }
float filled(float w, float t) { return w < 1.0 ? w + (1.0 - w) * fills(t) : w; }
#define FILLED(w, t) filled(w, t)
#else
#define FILLED(w, t) w
#endif
float way(vec3 to, vec2 cell, float own) {
  if (to.z <= 0.0) return 1e4;
  vec2 g = max(abs(to.xy) - 0.5 * cell, 0.0); float e = dot(g, g), t = max(0.1, (e + to.z * to.z) / to.z), d = sqrt(e + (t - to.z) * (t - to.z));
  return FILLED(max(d / (t * own), smoothstep(0.0, NEAR, d)), t);
}`;

// For every spot the lamp sees: which other spot stands most in the way of the lamp. How much that is, every pixel
// of the picture then works out for itself, from where it really is.
const SHADE_FRAG = `${PACK}${WAY}
const int STEP = ${LAMP / SHADE};
uniform sampler2D u_lamp;
uniform vec3 u_span;
uniform vec2 u_cell;         // units to a pixel of the lamp's view
uniform float u_cone;
out vec4 o;
void main() {
  ivec2 end = textureSize(u_lamp, 0) - 1, at = ivec2(gl_FragCoord.xy) * STEP + STEP / 2, best = ivec2(0);
  vec4 me = texelFetch(u_lamp, at, 0); o = vec4(0.0);
  if (me.a == 0.0) return;
  float face = me.z, lie = sqrt(1.0 - face * face), turn = ((me.a * 255.0 - 1.0) / 253.0 - 0.5) * 6.2831853, own = max(0.1, min(face, u_cone)), res = 1e3, here = open(me.xy);
  // The way begins a little off the skin, so that a slope does not stand in its own light.
  vec3 from = vec3(0.03 * lie * vec2(cos(turn), sin(turn)), here * u_span.z + 0.03 * face);
  int far = min(int(ceil(NEAR / (u_cell.x * float(STEP)))), 16);
  // First a wide look round, then closer and closer to the best spot found.
  for (int step = STEP; step > 0; step /= 2) {
    ivec2 mid = best; int most = step == STEP ? far : 1;
    for (int y = -most; y <= most; y++) for (int x = -most; x <= most; x++) {
      ivec2 q = mid + ivec2(x, y) * step; float high = open(texelFetch(u_lamp, clamp(at + q, ivec2(0), end), 0).xy), w = way(vec3(vec2(q) * u_cell, high * u_span.z) - from, u_cell, own);
      if (w >= res) continue;
      // The skin's own rise never stands in its light. Only something with a gap or a dip before it does.
      if (step == STEP && (here + high) * 0.5 - open(texelFetch(u_lamp, clamp(at + q / 2, ivec2(0), end), 0).xy) < 0.01 / u_span.z) continue;
      res = w; best = q;
    }
  }
  if (res < 1e3) o = vec4((vec2(best) + 128.0) / 255.0, texelFetch(u_lamp, clamp(at + best, ivec2(0), end), 0).xy);
}`;

const FLOOR_VERT = `${HEAD}
uniform mat4 u_see;
uniform vec3 u_sheet;        // corner x, corner z, width
out vec2 v_uv;
void main() { v_uv = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = u_see * vec4(u_sheet.x + v_uv.x * u_sheet.z, 0.0, u_sheet.y + v_uv.y * u_sheet.z, 1.0); }`;

// The shadow that falls away from the lamp. The figure is seen once more from there, and the lowest and the highest skin
// is kept for every spot, because what throws a shadow is often under something else.
const UNDER_FRAG = `${HEAD}${PACK}
in float v_h;
out vec4 o;
void main() { o = vec4(pack(v_h), pack(v_h)); }`;

const CAST_FRAG = `${HEAD}${PACK}
uniform sampler2D u_under;
uniform vec3 u_ku, u_kv, u_key, u_lo, u_span, u_sheet;
uniform float u_cone;
out vec4 o;
void main() {
  vec2 spot = u_sheet.xy + (gl_FragCoord.xy - 0.5) / ${CAST - 1}.0 * u_sheet.z, size = vec2(textureSize(u_under, 0)); vec3 at = vec3(spot.x, 0.01, spot.y);
  vec3 p = vec3(dot(at, u_ku), dot(at, u_kv), dot(at, u_key)) - u_lo; float dark = 0.0, turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  // Rays to every part of a lamp that is as wide as the edge of its shadow is soft. Each ends at the first thing in the
  // way, and the further off that is, the more the room has filled the shadow again.
  for (int e = 0; e < ${RAYS}; e++) {
    float a = turn + float(e) * 2.39996323, from = 0.06; vec2 lean = u_cone * sqrt((float(e) + 0.5) / ${RAYS}.0) * vec2(cos(a), sin(a));
    for (int k = 0; k < 15; k++) {
      float to = from * 1.4; vec2 q = (p.xy + lean * 0.5 * (from + to)) / u_span.xy;
      vec4 c = all(equal(q, clamp(q, 0.0, 0.9999))) ? texelFetch(u_under, ivec2(q * size), 0) : vec4(0.0);
      float low = open(c.xy) * u_span.z - p.z;
      if (c.z + c.w > 0.0 && low <= to && open(c.zw) * u_span.z - p.z >= from) { dark += 1.0 - smoothstep(0.0, 1.0, smoothstep(0.5, 9.0, max(from, low))); break; }
      from = to;
    }
  }
  o = vec4(vec3(dark / ${RAYS}.0), 1.0);
}`;

const SOFTEN_FRAG = `${HEAD}
uniform sampler2D u_from;
out vec4 o;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), end = textureSize(u_from, 0) - 1; float w[4] = float[4](20.0, 15.0, 6.0, 1.0), sum = 0.0;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) sum += w[abs(x)] * w[abs(y)] * texelFetch(u_from, clamp(at + ivec2(x, y), ivec2(0), end), 0).r;
  o = vec4(vec3(sum / 4096.0), 1.0);
}`;

const FLOOR_FRAG = `
in vec2 v_uv;
uniform sampler2D u_sheetShade;
uniform vec4 u_ink;
#ifdef OWN
uniform sampler2D u_castShade;
uniform vec2 u_cast;         // how dark the lamp's shadow is, and the darkest there is
uniform vec2 u_sides;        // how wide the picture is, and how long before its sides the shade fades
float under(float a) {
  return min(a + u_cast.x * texture(u_castShade, (v_uv * ${CAST - 1}.0 + 0.5) / ${CAST}.0).r, u_cast.y) * smoothstep(0.0, u_sides.y, min(gl_FragCoord.x, u_sides.x - gl_FragCoord.x));
}
#define UNDER(a) under(a)
#else
#define UNDER(a) a
#endif
out vec4 o;
void main() {
  float n = float(textureSize(u_sheetShade, 0).x), edge = min(min(v_uv.x, v_uv.y), min(1.0 - v_uv.x, 1.0 - v_uv.y));
  float a = UNDER(texture(u_sheetShade, (v_uv * (n - 1.0) + 0.5) / n).r) * smoothstep(0.0, 0.12, edge) * u_ink.a;
  o = vec4(u_ink.rgb * a, a);
}`;

const SKIN_VERT = `${PART}
layout(location = 3) in vec4 a_stuff;
layout(location = 4) in vec4 a_rim;   // the way this spot moves outward, the same for every corner that sits there
uniform mat4 u_see;
uniform float u_edge;        // the tool's outline runs this far outside the skin
out vec3 v_at, v_way, v_ink;
out float v_room;
out vec4 v_stuff;
out vec4 v_edge;
#ifdef OWN
layout(location = 5) in float a_lift;
layout(location = 6) in float a_even;
out float v_lift, v_even;
#endif
void main() {
  place();
#ifdef OWN
  v_lift = a_lift; v_even = a_even;
#endif
  v_edge = edge; v_at = at; v_way = way; v_room = abs(a_way.w); v_stuff = vec4(a_stuff.x * 255.0 / 128.0, a_stuff.yzw);
  v_ink = mix(a_ink.rgb / 12.92, pow((a_ink.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, a_ink.rgb));
  gl_Position = u_see * vec4(at + turned(a_rim.xyz) * u_edge, 1.0);
}`;

// The tool's own shade(), line for line, but for the shadow, which comes out of the lamp's view.
const SKIN_FRAG = `${PACK}${WAY}
const int STEP = ${LAMP / SHADE};
in vec3 v_at, v_way, v_ink;
in float v_room;
in vec4 v_stuff;
in vec4 v_edge;
uniform vec3 u_eye, u_key, u_ku, u_kv, u_strip, u_fillAt, u_rimAt, u_warm, u_lo, u_span;
uniform vec4 u_power;        // key, sky, fill, rim
uniform bool u_folds;        // the tool's own numbers for skin, below
uniform float u_back, u_roomRed;
uniform vec4 u_glow;
uniform vec3 u_edgeOf, u_edgeSkin, u_sheen;
uniform sampler2D u_lamp, u_shade;
#ifdef OWN
in float v_lift, v_even;
uniform float u_thin;
uniform vec3 u_room, u_tint; // the colour of the light the room gives back, and how far that is from the usual one
#define LIT(s) mix(s, 1.0, v_lift)
#define EVEN(v, all) mix(v, all, v_even)
#define TINT(v) v * u_tint
#define ROOM_R u_room.r
#define ROOM_G u_room.g
#define ROOM_B u_room.b
#define THIN u_thin
#else
#define LIT(s) s
#define EVEN(v, all) v
#define TINT(v) v
#define ROOM_R 0.97
#define ROOM_G 1.0
#define ROOM_B 1.05
#define THIN 2.6
#endif
uniform float u_cone;
out vec4 o;
/** The clearest way there is past the spots noted down round one place of the lamp's view. */
float past(vec2 spot, vec3 p, vec2 cell, float own) {
  ivec2 j = ivec2(floor((spot / cell - 0.5) / float(STEP) - 0.5)), end = textureSize(u_shade, 0) - 1; float res = 1.0;
  for (int e = 0; e < 4; e++) {
    ivec2 r = clamp(j + ivec2(e & 1, e >> 1), ivec2(0), end); vec4 s = texelFetch(u_shade, r, 0);
    if (s.x > 0.0) res = min(res, way(vec3((vec2(r * STEP + STEP / 2) + floor(s.xy * 255.0 + 0.5) - 128.0 + 0.5) * cell - p.xy, open(s.zw) * u_span.z - p.z), cell, own));
  }
  return res;
}
/**
 * What passes close by a spot the light only grazes. There the notes of the lamp's view can miss the edge of
 * something far off, so a few places round the spot are asked, and the edge is then closed in on.
 */
float brush(vec3 p, vec2 cell, float own) {
  ivec2 end = textureSize(u_lamp, 0) - 1; float res = 1.0;
  for (int e = 0; e < 14; e++) {
    float a = float(e) * 2.39996323, from = 0.0, to = 1.0; vec2 v = NEAR * (float(e) + 1.0) / 14.0 * vec2(cos(a), sin(a));
    ivec2 q = clamp(ivec2(floor((p.xy + v) / cell)), ivec2(0), end); float high = open(texelFetch(u_lamp, q, 0).xy) * u_span.z - p.z;
    if (high < 0.4) continue;
    for (int k = 0; k < 4; k++) {
      float mid = 0.5 * (from + to); ivec2 r = clamp(ivec2(floor((p.xy + v * mid) / cell)), ivec2(0), end); float h = open(texelFetch(u_lamp, r, 0).xy) * u_span.z - p.z;
      if (h < 0.4) from = mid; else { to = mid; q = r; high = h; }
    }
    res = min(res, way(vec3((vec2(q) + 0.5) * cell - p.xy, high), cell, own));
  }
  return res;
}
#ifdef OWN
/**
 * What is left of the lamp at a spot that things further off stand over or beside. Seen from there the lamp is a disc. In sixteen
 * directions across it the spots of the lamp's view are walked, the edges of what stands in the way are closed in on, and each
 * stretch hides its share of the disc: the higher up it is, the smaller that share. So nothing jumps, however small a gap is.
 */
float veil(vec3 p, vec2 cell, float own) {
  const float RING[9] = float[9](0.03, 0.065, 0.11, 0.17, 0.25, 0.36, 0.52, 0.75, 1.05);
  ivec2 end = textureSize(u_lamp, 0) - 1; float over = open(texelFetch(u_lamp, clamp(ivec2(floor(p.xy / cell)), ivec2(0), end), 0).xy) * u_span.z - p.z, hid = 0.0, pale = 0.0;
  for (int e = 0; e < 16; e++) {
    float a = float(e) * 0.39269908, last = 0.0, was = over, done = 0.0; vec2 v = vec2(cos(a), sin(a));
    for (int k = 0; k < 9; k++) {
      float r = RING[k], h = open(texelFetch(u_lamp, clamp(ivec2(floor((p.xy + v * r) / cell)), ivec2(0), end), 0).xy) * u_span.z - p.z;
      if (max(h, was) > 0.3) {
        vec2 from = vec2(last, was), to = vec2(r, h);
        if (min(h, was) <= 0.3) {
          for (int j = 0; j < 4; j++) {
            float mid = 0.5 * (from.x + to.x), q = open(texelFetch(u_lamp, clamp(ivec2(floor((p.xy + v * mid) / cell)), ivec2(0), end), 0).xy) * u_span.z - p.z;
            if ((q > 0.3) == (was > 0.3)) from = vec2(mid, q); else to = vec2(mid, q);
          }
          float edge = 0.5 * (from.x + to.x); if (was > 0.3) { to = vec2(edge, from.y); from = vec2(last, was); } else { from = vec2(edge, to.y); to = vec2(r, h); }
        }
        float one = from.x / (own * from.y), two = to.x / (own * to.y), low = max(done, min(one, two)), up = min(1.0, max(one, two));
        if (up > low) { float part = up * up - low * low; hid += part; pale += part * fills(0.5 * (from.y + to.y)); done = up; }
      }
      last = r; was = h;
    }
  }
  if (hid < 1e-4) return 1e4;
  float clear = -2.0 * sin(asin(clamp(hid / 8.0 - 1.0, -1.0, 1.0)) / 3.0); return clear + (1.0 - clear) * pale / hid;
}
#endif
float lamp(vec3 n, float kd) {
  ivec2 end = textureSize(u_lamp, 0) - 1; vec2 cell = u_span.xy / vec2(end + 1); float own = max(0.04, min(kd, u_cone));
  vec3 at = v_at + 0.03 * n, p = vec3(dot(at, u_ku), dot(at, u_kv), dot(at, u_key)) - u_lo;
  float res = min(1.0, past(p.xy, p, cell, own));
  // Where the light only grazes the skin, that place may lie past its rim. A little further in the lamp saw this same skin.
  if (kd < 0.4) res = min(res, past(p.xy - vec2(dot(n, u_ku), dot(n, u_kv)) * (0.03 + 0.7 * float(STEP) * cell), p, cell, own));
  ivec2 i = ivec2(floor(p.xy / cell - 0.5));
  for (int e = 0; e < 4 && res > 0.0; e++) {
    ivec2 q = clamp(i + ivec2(e & 1, e >> 1), ivec2(0), end);
    res = min(res, way(vec3((vec2(q) + 0.5) * cell - p.xy, open(texelFetch(u_lamp, q, 0).xy) * u_span.z - p.z), cell, own));
  }
  if (u_folds) {
    // This tool's shadows start from half of the lamp, and are soft from there on.
#ifdef OWN
    if (u_pale > 0.0) res = max(-1.0, min(res, veil(p, cell, own))); else
#endif
    if (kd < 0.5 && res > 0.0) res = min(res, brush(p, cell, own));
    res = 0.5 + 0.5 * res;
  }
  return res * res * (3.0 - 2.0 * res) * smoothstep(-0.25, 0.03, kd);
}
float env(vec3 r, float soft) {
  float e = 0.03 + soft * 0.9, v = 0.0, kd = dot(r, u_key);
  if (kd > 0.05) { float u = abs(dot(r, u_ku) / kd), w = abs(dot(r, u_kv) / kd); v += 2.6 * (1.0 - smoothstep(0.42 - e * 0.4, 0.42 + e, u)) * (1.0 - smoothstep(0.34 - e * 0.4, 0.34 + e, w)) / (1.0 + soft * 3.0); }
  v += 0.7 * smoothstep(0.93 - e * 0.5, 0.985, dot(r, u_strip));
  return v + 0.10 + 0.16 * clamp(0.5 + 0.6 * r.y, 0.0, 1.0);
}
void main() {
  vec3 n = normalize(v_way), d = normalize(v_at - u_eye), paint = mix(v_ink, v_edge.rgb, v_edge.a * (1.0 - smoothstep(0.05, 0.6, -dot(n, d))));
  float spec = v_stuff.x, soft = v_stuff.y, skin = v_stuff.z, glowing = v_stuff.w, occ = v_room;
  float ndv = clamp(-dot(n, d), 0.0, 1.0), kd = dot(n, u_key), wrap = skin > 0.002 ? 0.22 : 0.08;
  float sh = kd > -wrap ? LIT(lamp(n, kd)) : 0.0, lam = clamp((kd + wrap) / (1.0 + wrap), 0.0, 1.0), key = lam * mix(sh, 1.0, skin > 0.002 ? 0.06 : 0.0);
  float up = 0.5 + 0.5 * n.y, ground = clamp(1.0 - v_at.y / 6.0, 0.0, 1.0) * clamp(-n.y, 0.0, 1.0);
  float sky = EVEN(u_power.y * occ * mix(0.52, 1.12, up), 0.5);
  float fil = EVEN(u_power.z * occ * clamp(0.5 + 0.5 * dot(n, u_fillAt), 0.0, 1.0) + 0.05 * ground * occ + glowing * mix(0.5, 1.0, occ), 0.0);
  float e = u_power.x * key, fres = pow(1.0 - ndv, 4.0); vec3 c;
  // Light that has been inside the skin comes out warmer where the shade begins.
  float glow = skin * (0.10 * smoothstep(-0.35, 0.25, kd) * (1.0 - smoothstep(0.2, 0.8, kd)) * (0.35 + 0.65 * sh) + 0.05 * fres);
  float re = env(d + 2.0 * ndv * n, soft);
  if (u_folds) {
    // Down in a fold only a sliver of the lamp can be seen, and the light in there takes on the colour of the skin.
    float deep = smoothstep(0.28, 0.85, occ), see = sh * smoothstep(-0.05, 0.3, kd), shy = skin * (1.0 - see);
    float mirror = spec * (0.04 + 0.96 * fres * (1.0 - soft * 0.75)) * re * (0.35 + 0.65 * max(see, 0.1)) * mix(0.2, 1.0, occ * deep);
    float halo = u_power.w * spec * pow(1.0 - ndv, THIN) * clamp(0.25 + dot(n, u_rimAt), 0.0, 1.0) * occ * deep * 0.55;
    vec3 back = 1.0 / (1.0 - u_back * min(paint, 1.0) * (1.0 - occ)), warm = vec3(u_warm.x, 1.0, u_warm.z);
    c = paint * (EVEN(e * mix(0.25, 1.0, deep), 0.36) * u_warm + sky * vec3(ROOM_R * (skin > 0.002 ? u_roomRed : 1.0), ROOM_G, ROOM_B) * back + TINT(fil))
      + paint * glow * u_glow.rgb + vec3(glow * u_glow.a, 0.0, 0.0) + (mirror * (1.0 - u_sheen * shy) + halo * mix(u_edgeOf, u_edgeSkin, skin)) * warm;
  } else {
    float sp = spec * (0.04 + 0.96 * fres * (1.0 - soft * 0.75)) * re * (0.35 + 0.65 * max(sh * smoothstep(-0.05, 0.3, kd), 0.1)) * mix(0.25, 1.0, occ * occ);
    float rim = u_power.w * spec * pow(1.0 - ndv, THIN) * clamp(0.25 + dot(n, u_rimAt), 0.0, 1.0) * occ * 0.55;
    c = v_ink * (EVEN(e, 0.36) * u_warm + sky * vec3(ROOM_R, ROOM_G, ROOM_B) + TINT(fil)) + v_ink * glow * vec3(1.5, 0.9, 0.55) + vec3((sp + rim * 0.82) * u_warm.x, sp + rim * 0.88, (sp + rim) * u_warm.z);
  }
  c = mix(c, 0.72 + 0.28 * (1.0 - exp(-(c - 0.72) / 0.28)), step(0.72, c));
  o = vec4(mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) { gl.deleteShader(sh); return null; }
  return sh;
}

interface Program { use(): void; at(name: string): WebGLUniformLocation | null; drop(): void }

function program(gl: WebGL2RenderingContext, vert: string, frag: string): Program | null {
  const vs = compile(gl, gl.VERTEX_SHADER, vert), fs = compile(gl, gl.FRAGMENT_SHADER, frag), prog = gl.createProgram();
  if (!vs || !fs || !prog) { gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteProgram(prog); return null; }
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); return null; }
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(prog),
    at: (name) => { 
      let u = known.get(name);
      if (u === undefined) { u = gl.getUniformLocation(prog, name); known.set(name, u); }
      return u;
    },
    drop: () => gl.deleteProgram(prog),
  };
}

/** A square picture to draw into. */
function target(gl: WebGL2RenderingContext, size: number, deep: boolean): { tex: WebGLTexture; buf: WebGLFramebuffer; drop(): void } | null {
  const tex = gl.createTexture(), buf = gl.createFramebuffer(), depth = deep ? gl.createRenderbuffer() : null;
  const drop = (): void => { gl.deleteTexture(tex); gl.deleteFramebuffer(buf); gl.deleteRenderbuffer(depth); };
  if (!tex || !buf || (deep && !depth)) { drop(); return null; }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size);
  still(gl, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buf);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (depth) {
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) { drop(); return null; }
  return { tex, buf, drop };
}

type Target = NonNullable<ReturnType<typeof target>>;

function still(gl: WebGL2RenderingContext, filter: number): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/**
 * The way each corner moves when the figure is drawn a little fatter, to meet the tool's own outline. At a sharp rim two
 * corners sit on one spot and face different ways. They have to move as one, or the skin opens along the rim and the
 * ground shows through. Where they face opposite ways, as on a sheet with no thickness, neither moves.
 */
export function poseRims(model: Pick<PoseModel, 'position' | 'normal' | 'color'>): Int8Array {
  const { position: p, normal, color } = model, n = p.length / 3, out = normal.slice(), bits = new Int32Array(p.buffer, p.byteOffset, p.length);
  let size = 16; while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), next = new Int32Array(n).fill(-1), part = (v: number): number => color[v * 4 + 3]!;
  for (let v = 0; v < n; v++) {
    const x = bits[v * 3]!, y = bits[v * 3 + 1]!, z = bits[v * 3 + 2]!, mix = Math.imul(Math.imul(Math.imul(x, 73856093) ^ y, 19349663) ^ z, 83492791);
    let i = (mix ^ (mix >>> 15)) & (size - 1);
    for (let w = table[i]!; w >= 0 && (bits[w * 3] !== x || bits[w * 3 + 1] !== y || bits[w * 3 + 2] !== z || part(w) !== part(v)); w = table[i]!) i = (i + 1) & (size - 1);
    next[v] = table[i]!; table[i] = v;
  }
  for (const first of table) {
    if (first < 0 || next[first]! < 0) continue;
    let x = 0, y = 0, z = 0;
    for (let v = first; v >= 0; v = next[v]!) { x += normal[v * 4]!; y += normal[v * 4 + 1]!; z += normal[v * 4 + 2]!; }
    const long = Math.hypot(x, y, z), k = long > 30 ? 127 / long : 0;
    for (let v = first; v >= 0; v = next[v]!) { out[v * 4] = Math.round(x * k); out[v * 4 + 1] = Math.round(y * k); out[v * 4 + 2] = Math.round(z * k); }
  }
  return out;
}

/** Corners of flat slices of the figure: enough of them to box it in tightly from any side. Boards are left out: they move. */
function corners(model: PoseModel): Vec3[] {
  const SLICES = 12, moves = (model.parts ?? []).map((p) => !p.look && !p.still), position = model.position.filter((_, i) => !moves[model.color[Math.floor(i / 3) * 4 + 3]!]);
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < position.length; i += 3) { const y = position[i]!; if (y < lo) lo = y; if (y > hi) hi = y; }
  const step = (hi - lo) / SLICES || 1, box = Array.from({ length: SLICES }, () => [Infinity, -Infinity, Infinity, -Infinity]);
  for (let i = 0; i < position.length; i += 3) {
    const b = box[Math.min(SLICES - 1, Math.floor((position[i + 1]! - lo) / step))]!, x = position[i]!, z = position[i + 2]!;
    if (x < b[0]!) b[0] = x; if (x > b[1]!) b[1] = x; if (z < b[2]!) b[2] = z; if (z > b[3]!) b[3] = z;
  }
  const out: Vec3[] = [];
  box.forEach((b, i) => { if (b[0]! <= b[1]!) for (const y of [lo + i * step, lo + (i + 1) * step]) for (const x of [b[0]!, b[1]!]) for (const z of [b[2]!, b[3]!]) out.push([x, y, z]); });
  return out;
}

/** How far the corners of each board reach from the point it turns about, and whether any of them throws a shadow. */
function boards(model: PoseModel): Array<{ at: Vec3; far: number; dark: boolean }> {
  const all = (model.parts ?? []).map((p) => ({ at: p.at, far: 0, dark: false, board: !p.look && !p.still })), { position: p, normal, color } = model;
  if (all.length) for (let i = 0; i * 4 < color.length; i++) {
    const part = all[color[i * 4 + 3]!];
    if (!part) continue;
    part.far = Math.max(part.far, Math.hypot(p[i * 3]! - part.at[0], p[i * 3 + 1]! - part.at[1], p[i * 3 + 2]! - part.at[2]));
    if (normal[i * 4 + 3]! >= 0) part.dark = true;
  }
  return all.filter((q) => q.board && q.far > 0);
}

/** Everything that lives on the graphics chip. Made again when the page gets its context back. */
interface Chip {
  load(model: PoseModel): boolean;
  draw(model: PoseModel, look: PoseLook, width: number, height: number, ratio: number, bare: boolean): void;
  drop(): void;
}

function chip(gl: WebGL2RenderingContext): Chip | null {
  const pair = (own: boolean): { shading: Program; skin: Program } | null => {
    const shading = program(gl, WHOLE_VERT, told(SHADE_FRAG, own)), skin = program(gl, told(SKIN_VERT, own), told(SKIN_FRAG, own));
    if (shading && skin) return { shading, skin };
    shading?.drop(); skin?.drop();
    return null;
  };
  const lampSide = program(gl, LAMP_VERT, LAMP_FRAG), ground = program(gl, FLOOR_VERT, told(FLOOR_FRAG, false)), usual = pair(false);
  const seen = target(gl, LAMP, true), lit = target(gl, SHADE, false);
  if (!lampSide || !ground || !usual || !seen || !lit) return null;
  // Made when the first figure comes that says more about its light.
  let special: typeof usual | null | undefined, shaders = usual;
  const body = gl.createVertexArray(), empty = gl.createVertexArray(), sheet = gl.createTexture(), turns = gl.createTexture(), indexBuffer = gl.createBuffer(), buffers = [0, 1, 2, 3, 4, 5, 6].map(() => gl.createBuffer());
  let count = 0, box: Vec3[] = [], reach = 1;
  // What the lamp's shadow on the ground needs is made when a light first asks for one. A chip that cannot make it goes without.
  let caster: { under: Program; rays: Program; soften: Program; ground: Program; seen: Target; raw: Target; soft: Target } | null | undefined;
  const castKit = (): NonNullable<typeof caster> | null => {
    if (caster !== undefined) return caster;
    gl.activeTexture(gl.TEXTURE0); // the rows of the parts stay where they are
    const under = program(gl, LAMP_VERT, UNDER_FRAG), rays = program(gl, WHOLE_VERT, CAST_FRAG), soften = program(gl, WHOLE_VERT, SOFTEN_FRAG), sheetToo = program(gl, FLOOR_VERT, told(FLOOR_FRAG, true)), low = target(gl, UNDER, true), raw = target(gl, CAST, false), soft = target(gl, CAST, false);
    if (under && rays && soften && sheetToo && low && raw && soft) {
      gl.bindTexture(gl.TEXTURE_2D, soft.tex); still(gl, gl.LINEAR); caster = { under, rays, soften, ground: sheetToo, seen: low, raw, soft };
    } else {
      for (const made of [under, rays, soften, sheetToo, low, raw, soft]) made?.drop();
      caster = null;
    }
    return caster;
  };

  const load = (m: PoseModel): boolean => {
    const { thin, room, skin } = m.light, own = !!(m.lift || m.even || thin || room || skin?.pale);
    if (own) special ??= pair(true);
    const now = own ? special : usual;
    if (!now) return false;
    shaders = now;
    gl.getError();
    gl.bindVertexArray(body);
    const put = (i: number, data: ArrayBufferView, size: number, type: number, even: boolean): void => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]!); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, even, 0, 0);
    };
    put(0, m.position, 3, gl.FLOAT, false); put(1, m.normal, 4, gl.BYTE, true); put(2, m.color, 4, gl.UNSIGNED_BYTE, true); put(3, m.finish, 4, gl.UNSIGNED_BYTE, true); put(4, poseRims(m), 4, gl.BYTE, true);
    for (const [at, list] of [[5, m.lift], [6, m.even]] as const) if (list) put(at, list, 1, gl.UNSIGNED_BYTE, true); else { gl.disableVertexAttribArray(at); gl.vertexAttrib1f(at, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    count = m.index.length; box = corners(m); reach = 1;
    // A board can swing round to any side, so what throws a shadow from one is boxed in whichever way it turns.
    for (const { at: [x, y, z], far, dark } of boards(m)) {
      reach = Math.max(reach, Math.hypot(x - m.at[0], y - m.at[1], z - m.at[2]) + far + 1);
      if (dark) for (let e = 0; e < 8; e++) box.push([x + (e & 1 ? far : -far), y + (e & 2 ? far : -far), z + (e & 4 ? far : -far)]);
    }
    for (const c of box) reach = Math.max(reach, Math.hypot(c[0] - m.at[0], c[1] - m.at[1], c[2] - m.at[2]) + 1);
    if (m.floor) {
      const { size, x, z, width, shade } = m.floor;
      gl.bindTexture(gl.TEXTURE_2D, sheet); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, shade); still(gl, gl.LINEAR);
      for (const q of [[x, 0, z], [x + width, 0, z], [x, 0, z + width], [x + width, 0, z + width]]) reach = Math.max(reach, Math.hypot(q[0]! - m.at[0], q[1]! - m.at[1], q[2]! - m.at[2]) + 1);
    }
    return gl.getError() === gl.NO_ERROR;
  };

  const draw = (m: PoseModel, look: PoseLook, width: number, height: number, ratio: number, bare: boolean): void => {
    const { shading, skin } = shaders, cam = poseCamera(m, look), { right: R, front: F, back: D, at } = cam, L = m.light, side = m.flip && L.turned ? -1 : 1;
    const aim = (v: number[]): Vec3 => unit([side * v[0]! * R[0] + v[2]! * F[0], v[1]!, side * v[0]! * R[2] + v[2]! * F[2]]);
    const key = aim(L.key), { ku, kv } = poseLamp(key);
    const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (const c of box) for (const [i, a] of [ku, kv, key].entries()) { const q = dot(c, a); if (q < lo[i]!) lo[i] = q; if (q > hi[i]!) hi[i] = q; }
    // Both sides of the view are the same length, so its pixels are square.
    const wide = Math.max(hi[0] - lo[0], hi[1] - lo[1]) + 0.3, span: Vec3 = [wide, wide, hi[2] - lo[2] + 0.4];
    lo[0] -= (wide - (hi[0] - lo[0])) / 2; lo[1] -= (wide - (hi[1] - lo[1])) / 2; lo[2] -= 0.2;

    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, turns);
    if (m.parts?.length) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, m.parts.length, 0, gl.RGBA, gl.FLOAT, partRows(m, look)); still(gl, gl.NEAREST); }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CCW); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, seen.buf); gl.viewport(0, 0, LAMP, LAMP);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    lampSide.use(); gl.uniform1i(lampSide.at('u_parts'), 2);
    gl.uniform3fv(lampSide.at('u_ku'), ku); gl.uniform3fv(lampSide.at('u_kv'), kv); gl.uniform3fv(lampSide.at('u_key'), key);
    gl.uniform3fv(lampSide.at('u_lo'), lo); gl.uniform3fv(lampSide.at('u_span'), span); gl.uniform2f(lampSide.at('u_cell'), wide / LAMP, wide / LAMP);
    gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);

    const grounded = m.floor && !bare && D[1] > -0.02 ? m.floor : null, thrown = grounded && L.cast ? castKit() : null;
    if (grounded && thrown) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, thrown.seen.buf); gl.viewport(0, 0, UNDER, UNDER); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.CULL_FACE);
      thrown.under.use(); gl.uniform1i(thrown.under.at('u_parts'), 2);
      gl.uniform3fv(thrown.under.at('u_ku'), ku); gl.uniform3fv(thrown.under.at('u_kv'), kv); gl.uniform3fv(thrown.under.at('u_key'), key);
      gl.uniform3fv(thrown.under.at('u_lo'), lo); gl.uniform3fv(thrown.under.at('u_span'), span);
      for (const low of [false, true]) {
        gl.colorMask(low, low, !low, !low); gl.depthFunc(low ? gl.GREATER : gl.LESS); gl.clearDepth(low ? 0 : 1);
        gl.clear(gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
      }
      gl.colorMask(true, true, true, true); gl.depthFunc(gl.LESS); gl.clearDepth(1);
    }

    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lit.buf); gl.viewport(0, 0, SHADE, SHADE);
    shading.use(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, seen.tex);
    gl.uniform1i(shading.at('u_lamp'), 0); gl.uniform3fv(shading.at('u_span'), span); gl.uniform2f(shading.at('u_cell'), wide / LAMP, wide / LAMP); gl.uniform1f(shading.at('u_cone'), 1 / (L.sharp ?? SHARP)); gl.uniform1f(shading.at('u_pale'), L.skin?.pale ?? 0);
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (grounded && thrown) {
      const { rays, soften } = thrown;
      gl.viewport(0, 0, CAST, CAST); gl.bindFramebuffer(gl.FRAMEBUFFER, thrown.raw.buf);
      rays.use(); gl.bindTexture(gl.TEXTURE_2D, thrown.seen.tex); gl.uniform1i(rays.at('u_under'), 0); gl.uniform1f(rays.at('u_cone'), 1 / (L.sharp ?? SHARP));
      gl.uniform3fv(rays.at('u_ku'), ku); gl.uniform3fv(rays.at('u_kv'), kv); gl.uniform3fv(rays.at('u_key'), key); gl.uniform3fv(rays.at('u_lo'), lo); gl.uniform3fv(rays.at('u_span'), span);
      gl.uniform3f(rays.at('u_sheet'), grounded.x, grounded.z, grounded.width); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, thrown.soft.buf);
      soften.use(); gl.bindTexture(gl.TEXTURE_2D, thrown.raw.tex); gl.uniform1i(soften.at('u_from'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const see = poseMatrix(cam, m.eye, look, width, height, reach);
    if (grounded) {
      const { x, z, width: w, ink } = grounded, part = (i: number): number => parseInt(ink.slice(i, i + 2), 16) / 255, rise = Math.min(1, Math.max(0, (D[1] + 0.02) / 0.12));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const on = thrown ? thrown.ground : ground;
      on.use();
      if (thrown) {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, thrown.soft.tex); gl.uniform1i(on.at('u_castShade'), 1); gl.uniform2f(on.at('u_cast'), L.cast! * L.dark, DARKEST * L.dark);
        gl.uniform2f(on.at('u_sides'), width * ratio, Math.min(AWAY * look.k, 0.3 * width) * ratio); // looked at closely, the middle keeps its shade
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sheet);
      gl.uniform1i(on.at('u_sheetShade'), 0); gl.uniformMatrix4fv(on.at('u_see'), false, see); gl.uniform3f(on.at('u_sheet'), x, z, w);
      gl.uniform4f(on.at('u_ink'), part(1), part(3), part(5), rise * rise * (3 - 2 * rise));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
    }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(m.flip ? gl.CW : gl.CCW);
    skin.use(); gl.bindTexture(gl.TEXTURE_2D, lit.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, seen.tex);
    gl.uniform1i(skin.at('u_shade'), 0); gl.uniform1i(skin.at('u_parts'), 2); gl.uniform1i(skin.at('u_lamp'), 1); gl.uniform1f(skin.at('u_cone'), 1 / (L.sharp ?? SHARP)); gl.uniform1f(skin.at('u_pale'), L.skin?.pale ?? 0); gl.uniformMatrix4fv(skin.at('u_see'), false, see);
    gl.uniform1f(skin.at('u_edge'), 0.9 / (look.k * ratio));
    gl.uniform3f(skin.at('u_eye'), at[0] + D[0] * m.eye, at[1] + D[1] * m.eye, at[2] + D[2] * m.eye);
    gl.uniform3fv(skin.at('u_ku'), ku); gl.uniform3fv(skin.at('u_kv'), kv); gl.uniform3fv(skin.at('u_key'), key);
    gl.uniform3fv(skin.at('u_lo'), lo); gl.uniform3fv(skin.at('u_span'), span);
    gl.uniform3fv(skin.at('u_strip'), aim(L.strip ?? [0.86, 0.35, -0.12])); gl.uniform3fv(skin.at('u_fillAt'), aim(L.filler ?? [0.9, 0.15, 0.5])); gl.uniform3fv(skin.at('u_rimAt'), aim(L.behind ?? [0.75, 0.55, -0.75]));
    gl.uniform3fv(skin.at('u_warm'), L.warm); gl.uniform4f(skin.at('u_power'), L.k, L.sky, L.fill, L.rim);
    gl.uniform1f(skin.at('u_thin'), L.thin ?? 2.6); gl.uniform3fv(skin.at('u_room'), L.room ?? ROOM); gl.uniform3fv(skin.at('u_tint'), L.room ? L.room.map((v, i) => v / ROOM[i]!) : [1, 1, 1]);
    gl.uniform1i(skin.at('u_folds'), L.skin ? 1 : 0);
    if (L.skin) {
      const { back, room, glow, edge, edgeSkin, sheen } = L.skin;
      gl.uniform1f(skin.at('u_back'), back); gl.uniform1f(skin.at('u_roomRed'), room); gl.uniform4fv(skin.at('u_glow'), glow);
      gl.uniform3fv(skin.at('u_edgeOf'), edge); gl.uniform3fv(skin.at('u_edgeSkin'), edgeSkin); gl.uniform3fv(skin.at('u_sheen'), sheen);
    }
    gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  };

  return {
    load, draw,
    drop: () => {
      for (const p of [lampSide, ground, usual.shading, usual.skin, special?.shading, special?.skin, seen, lit]) p?.drop();
      if (caster) for (const p of Object.values(caster)) p.drop();
      for (const b of [...buffers, indexBuffer]) gl.deleteBuffer(b);
      gl.deleteVertexArray(body); gl.deleteVertexArray(empty); gl.deleteTexture(sheet); gl.deleteTexture(turns);
    },
  };
}

/** A canvas that draws posed figures, or null where WebGL2 is not available. */
export function mountPoseView(doc: Document): PoseView | null {
  const canvas = doc.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false }) as WebGL2RenderingContext | null;
  if (!gl) return null;
  let on = chip(gl), model: PoseModel | null = null, last: [PoseLook, number, number, number, boolean] | null = null, losses = 0, since = 0;
  if (!on) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return null; }

  const now = (): number => (doc.defaultView?.performance ?? performance).now();
  const draw = (look: PoseLook, width: number, height: number, ratio: number, bare = false): void => {
    last = [look, width, height, ratio, bare];
    if (!on || !model || !(width > 0) || !(height > 0)) return;
    const fit = Math.min(ratio, Math.sqrt(MAX_PIXELS / (width * height))), w = Math.max(1, Math.round(width * fit)), h = Math.max(1, Math.round(height * fit));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    on.draw(model, look, width, height, fit, bare);
  };
  const onLost = (e: Event): void => { e.preventDefault(); on = null; losses++; since = now(); };
  // The page has its graphics chip back: put everything there again and carry on where it was.
  const onBack = (): void => {
    on = losses < MAX_LOSSES ? chip(gl) : null;
    if (!on) losses = MAX_LOSSES;
    if (on && model && on.load(model) && last) draw(...last);
  };
  canvas.addEventListener('webglcontextlost', onLost, false);
  canvas.addEventListener('webglcontextrestored', onBack, false);

  return {
    canvas,
    load: (value) => {
      if (model && value.key !== '' && value.key === model.key) return on !== null;
      const next = poseModelOf(value);
      if (!next || !on?.load(next)) return false;
      model = next;
      return true;
    },
    draw,
    get lost() { return on === null && (losses >= MAX_LOSSES || now() - since > LONG_GONE); },
    dispose: () => {
      canvas.removeEventListener('webglcontextlost', onLost, false);
      canvas.removeEventListener('webglcontextrestored', onBack, false);
      on?.drop();
      on = null; model = null; losses = MAX_LOSSES;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
}
