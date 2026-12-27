// SPDX-License-Identifier: MPL-2.0
import type * as THREE from 'three';
import { type Batch, v } from './scenery-batch.ts';
import type { Room } from './scenery-interior.ts';

const { sin, cos, PI, max } = Math;
type Random = () => number;
type Point = THREE.Vector3;

/** Skin a stack of outlines with shared vertices, so the sides shade smoothly. */
export function loft(b: Batch, rings: Point[][], colour: number, caps = true) {
  const n = rings[0]!.length;
  const first = b.positions.length / 3;
  for (const ring of rings) for (const p of ring) b.vertex(p.x, p.y, p.z, colour);
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < n; i++) {
      const a = first + (j - 1) * n + i,
        c = first + (j - 1) * n + ((i + 1) % n);
      b.indices.push(a, c, a + n, c, c + n, a + n);
    }
  if (!caps) return;
  b.face(rings[0]!.slice().reverse(), colour);
  b.face(rings[rings.length - 1]!, colour);
}

/** A turned shape: pots, cups, stools and lampshades from a radius and height profile. */
export function turned(b: Batch, x: number, y: number, z: number, profile: readonly (readonly [number, number])[], colour: number, sides = 18) {
  loft(
    b,
    profile.map(([r, h]) =>
      Array.from({ length: sides }, (_, i) => v(x + cos((i * 2 * PI) / sides) * r, y + h, z + sin((i * 2 * PI) / sides) * r))
    ),
    colour,
    false
  );
}

/** Draw in the local space of an object that stands at x, z and faces `angle`. */
export function placed(b: Room, x: number, y: number, z: number, angle: number) {
  const c = cos(angle),
    s = sin(angle);
  const p = (lx: number, ly: number, lz: number) => v(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
  return {
    p,
    box(lx: number, ly: number, lz: number, w: number, h: number, d: number, colour: number) {
      const ring = (k: number) => [p(lx - w, k, lz + d), p(lx + w, k, lz + d), p(lx + w, k, lz - d), p(lx - w, k, lz - d)];
      const low = ring(ly),
        top = ring(ly + h);
      b.face(top, colour);
      b.face(low.slice().reverse(), colour);
      for (let i = 0; i < 4; i++) b.face([low[i]!, low[(i + 1) % 4]!, top[(i + 1) % 4]!, top[i]!], colour);
    },
    stem(from: readonly [number, number, number], to: readonly [number, number, number], r: number, e: number, colour: number, sides = 8) {
      b.stem(p(...from), p(...to), r, e, colour, sides);
    },
    /** A soft-edged pad. `lean` tips it back, `bow` curves it around the sitter. */
    pad(lx: number, ly: number, lz: number, w: number, h: number, d: number, colour: number, lean = 0, bow = 0, r = 0.06) {
      const rings: Point[][] = [];
      for (const [k, inset] of [[0, 0.7], [0.16, 0.18], [0.42, 0], [0.62, 0], [0.86, 0.2], [1, 0.75]] as const) {
        const i = inset * r;
        const ring: Point[] = [];
        for (let q = 0; q < 4; q++)
          for (let e = 0; e < 4; e++) {
            const a = (q + e / 3) * (PI / 2);
            const ox = (q === 0 || q === 3 ? 1 : -1) * (w - r) + cos(a) * (r - i),
              oy = (q < 2 ? 1 : -1) * (d - r) + sin(a) * (r - i);
            ring.push(
              lean || bow
                ? p(lx + ox, ly + oy + d, lz + (k - 0.5) * h - (oy + d) * lean + bow * ox * ox)
                : p(lx + ox, ly + k * h, lz + oy)
            );
          }
        rings.push(ring);
      }
      loft(b, rings, colour);
    },
  };
}

/** One leaf: a folded blade that bends under its own weight. */
function leaf(
  b: Batch,
  root: Point,
  yaw: number,
  rise: number,
  length: number,
  width: number,
  droop: number,
  colour: number,
  gain: number,
  shape: 'broad' | 'fiddle' | 'lance' | 'split' = 'broad',
  steps = 6
) {
  const side = v(-sin(yaw), 0, cos(yaw));
  const at = root.clone();
  let angle = rise;
  const first = b.positions.length / 3;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const span =
      width *
      (shape === 'fiddle'
        ? max(0.03, sin(PI * t ** 1.25) ** 0.55 * (0.62 + 0.38 * t))
        : shape === 'lance'
          ? max(0.04, sin(PI * (0.08 + 0.92 * t)) ** 0.7)
          : max(0.03, sin(PI * t ** 0.72) ** 0.62));
    const cut = shape === 'split' && i > 1 && i < steps && i % 2 === 0 ? 0.52 : 1;
    const up = v(-cos(yaw) * sin(angle), cos(angle), -sin(yaw) * sin(angle)).multiplyScalar(span * 0.3);
    const l = at.clone().addScaledVector(side, -span * cut).add(up),
      r = at.clone().addScaledVector(side, span * cut).add(up);
    b.vertex(l.x, l.y, l.z, colour, gain);
    b.vertex(at.x, at.y, at.z, colour, gain * 1.22);
    b.vertex(r.x, r.y, r.z, colour, gain * 0.94);
    if (i) {
      const k = first + i * 3;
      b.indices.push(k - 3, k - 2, k + 1, k - 3, k + 1, k, k - 2, k - 1, k + 2, k - 2, k + 2, k + 1);
    }
    at.add(v(cos(yaw) * cos(angle), sin(angle), sin(yaw) * cos(angle)).multiplyScalar(length / steps));
    angle -= droop / steps;
  }
}

const greens = [0x3f7a35, 0x2f6632, 0x55903c, 0x27583a, 0x6a9d45, 0x386f3c];
export type Plant = 'fiddle' | 'monstera' | 'palm' | 'snake' | 'trailing' | 'fern' | 'olive';

/** A potted plant built from leaves rather than a cutout, `h` metres to its top. */
export function plant(b: Room, kind: Plant, x: number, y: number, z: number, h: number, rand: Random, pot: number | false = 0xe8e4dc) {
  const green = () => greens[Math.floor(rand() * greens.length)]!;
  const tall = kind === 'fiddle' || kind === 'palm' || kind === 'olive' || kind === 'monstera';
  const r = tall ? 0.14 + h * 0.055 : 0.1 + h * 0.08;
  const rim = pot === false ? 0 : r * (tall ? 1.75 : 1.5);
  if (pot !== false) {
    b.as('plain', 0.42);
    turned(b, x, y, z, [[0, 0.004], [r * 0.74, 0.004], [r * 0.8, 0.02], [r, rim - 0.02], [r * 1.02, rim], [r * 0.93, rim], [r * 0.9, rim - 0.05], [0, rim - 0.05]], pot);
    b.as('fabric', 0);
    b.stem(v(x, y + rim - 0.06, z), v(x, y + rim - 0.045, z), r * 0.92, r * 0.9, 0x2f241b, 14);
    turned(b, x, y, z, [[0, rim - 0.045], [r * 0.9, rim - 0.046]], 0x33271d, 14);
    if (y < 0.05) b.contact(x, z, r * 0.6, r * 0.6, 0.75, r * 0.9 + 0.12);
  }
  const base = y + rim - 0.05;
  if (kind === 'fiddle' || kind === 'olive') {
    const trunks = kind === 'olive' ? 1 : 2;
    for (let q = 0; q < trunks; q++) {
      const lean = (rand() - 0.5) * 0.24,
        twist = rand() * 6;
      const top = h - rim - 0.1 * q * h;
      const spine = (t: number) => v(x + lean * t + sin(t * 4 + twist) * 0.03 + q * 0.07, base + t * top, z + cos(t * 3 + twist) * 0.03 - q * 0.05);
      b.as('wood', 0.05);
      for (let i = 0; i < 7; i++) b.stem(spine(i / 7), spine((i + 1) / 7), 0.024 - i * 0.002, 0.022 - i * 0.002, 0x6d5643, 7);
      b.as('leaf', kind === 'olive' ? 0.25 : 0.52);
      const n = kind === 'olive' ? 460 : 34;
      for (let i = 0; i < n; i++) {
        const t = 0.32 + 0.68 * ((i + rand()) / n);
        const yaw = i * 2.39996 + rand() * 0.5;
        const from = spine(t);
        if (kind === 'olive') {
          const out = rand() ** 0.6 * h * 0.21 * sin(PI * (0.12 + 0.8 * t));
          from.add(v(cos(yaw) * out, (rand() - 0.3) * h * 0.13, sin(yaw) * out));
          leaf(b, from, yaw + rand(), 0.7 - rand() * 1.4, 0.075 + rand() * 0.035, 0.011, 0.5, i % 3 ? 0x7f9468 : 0x5c7449, 0.7 + rand() * 0.6, 'lance', 2);
        } else {
          const size = (0.2 + 0.13 * rand()) * (h > 1.5 ? 1.08 : 0.8);
          leaf(b, from, yaw, 0.95 - 0.55 * (1 - t) - rand() * 0.35, size * 1.35, size * 0.42, 1.25 + rand() * 0.5, i % 3 ? 0x3d6f33 : 0x5a8d3f, 0.75 + rand() * 0.5, 'fiddle', 7);
        }
      }
    }
    return;
  }
  if (kind === 'palm') {
    const stems = 11;
    for (let i = 0; i < stems; i++) {
      const yaw = i * 2.39996 + rand() * 0.4,
        reach = h * (0.34 + rand() * 0.24),
        top = (h - rim) * (0.66 + rand() * 0.38);
      const spine = (t: number) =>
        v(x + cos(yaw) * reach * t ** 1.9, base + top * (1.34 * t - 0.42 * t * t * t), z + sin(yaw) * reach * t ** 1.9);
      b.as('leaf', 0.25);
      for (let k = 0; k < 9; k++) b.stem(spine(k / 9), spine((k + 1) / 9), 0.011 - k * 0.001, 0.01 - k * 0.001, 0x6d8a3e, 5);
      b.as('leaf', 0.36);
      const colour = green();
      for (let k = 0; k < 34; k++) {
        const t = 0.36 + 0.64 * (k / 33);
        const s = k % 2 ? 1 : -1;
        const size = h * 0.2 * sin(PI * (0.2 + 0.72 * ((t - 0.36) / 0.64))) + 0.03;
        leaf(b, spine(t), yaw + s * (1.12 - 0.5 * t), 0.34 - 0.5 * t, size, 0.011 + size * 0.025, 0.85, colour, 0.75 + rand() * 0.45, 'lance', 3);
      }
    }
    return;
  }
  if (kind === 'monstera') {
    for (let i = 0; i < 17; i++) {
      const yaw = i * 2.39996 + rand() * 0.5,
        t = 0.35 + 0.65 * rand();
      const reach = h * (0.2 + 0.3 * t * rand() + 0.08),
        top = (h - rim) * (0.98 - 0.5 * (i / 17)) * (0.72 + 0.28 * rand());
      const end = v(x + cos(yaw) * reach, base + top, z + sin(yaw) * reach);
      const mid = v(x + cos(yaw) * reach * 0.3, base + top * 0.66, z + sin(yaw) * reach * 0.3);
      b.as('leaf', 0.3);
      b.stem(v(x, base, z), mid, 0.012, 0.01, 0x557a3a, 5);
      b.stem(mid, end, 0.01, 0.007, 0x5d8440, 5);
      b.as('leaf', 0.6);
      const size = h * (0.22 + 0.1 * rand());
      leaf(b, end, yaw, 0.35 - rand() * 0.4, size, size * 0.46, 1.5, green(), 0.7 + rand() * 0.45, 'split', 11);
    }
    return;
  }
  if (kind === 'snake') {
    b.as('leaf', 0.42);
    for (let i = 0; i < 15; i++) {
      const yaw = i * 2.39996,
        out = r * 0.62 * rand();
      const from = v(x + cos(yaw) * out, base, z + sin(yaw) * out);
      leaf(b, from, yaw, 1.43 - out * 0.7, (h - rim) * (0.62 + rand() * 0.4), 0.026 + h * 0.018, 0.12, i % 3 ? 0x5b7f48 : 0x8b9b4c, 0.72 + rand() * 0.5, 'lance', 7);
    }
    return;
  }
  // Ferns arch outwards. Trailing plants fall below the edge of a shelf.
  const trailing = kind === 'trailing';
  b.as('leaf', 0.34);
  const fronds = trailing ? 12 : 26;
  for (let i = 0; i < fronds; i++) {
    const yaw = i * 2.39996 + rand() * 0.4;
    const length = h * (0.62 + rand() * 0.62);
    const colour = green();
    const spine = (t: number) =>
      trailing
        ? v(x + cos(yaw) * (r + 0.05) * Math.sqrt(t * 2.4), base + 0.06 * sin(PI * min1(t * 2.4)) - length * max(0, t - 0.2) * 1.15, z + sin(yaw) * (r + 0.05) * Math.sqrt(t * 2.4))
        : v(x + cos(yaw) * length * 0.62 * t, base + length * (0.95 * t - 0.92 * t * t), z + sin(yaw) * length * 0.62 * t);
    const n = trailing ? 13 : 20;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const s = k % 2 ? 1 : -1;
      const size = trailing ? 0.06 + 0.03 * rand() : h * 0.15 * sin(PI * (0.1 + 0.85 * t)) + 0.012;
      leaf(b, spine(t), yaw + s * (trailing ? 0.9 : 1.2), trailing ? -0.5 : 0.2 - 0.6 * t, size, trailing ? size * 0.42 : size * 0.16, 0.6, colour, 0.7 + rand() * 0.55, trailing ? 'broad' : 'lance', trailing ? 4 : 2);
    }
  }
}
const min1 = (x: number) => Math.min(1, x);

/** A planted wall. Species grow in drifts, so the colour changes in patches. */
export function livingWall(b: Room, side: 1 | -1, x: number, z0: number, z1: number, y0: number, y1: number, count: number, rand: Random) {
  const drift = (z: number, y: number) => sin(z * 1.7 + 2.1 * sin(y * 1.3)) + 0.8 * sin(y * 2.6 - z * 0.9 + 1.4);
  for (let i = 0; i < count; i++) {
    const z = z0 + (z1 - z0) * rand(),
      y = y0 + (y1 - y0) * rand();
    const patch = drift(z, y);
    const yaw = (side > 0 ? 0 : PI) + (rand() - 0.5) * 2.3;
    const root = v(x + side * rand() * 0.06, y, z);
    const gain = 0.55 + rand() * 0.75;
    b.as('leaf', patch > 0.7 ? 0.55 : 0.32);
    if (patch > 0.75) leaf(b, root, yaw, 0.35, 0.21 + rand() * 0.1, 0.062, 1.8, i % 4 ? 0x3e7a34 : 0x5c9a40, gain, 'broad', 4);
    else if (patch > -0.25) leaf(b, root, yaw, 0.8, 0.22 + rand() * 0.16, 0.018, 2.2, i % 5 ? 0x5f9440 : 0x89ad4c, gain, 'lance', 4);
    else if (patch > -1) leaf(b, root, yaw, 0.1, 0.12 + rand() * 0.07, 0.044, 1.1, i % 3 ? 0x2c5f36 : 0x3f7a41, gain, 'broad', 3);
    else leaf(b, root, yaw, 0.5, 0.16 + rand() * 0.08, 0.036, 1.5, i % 4 ? 0x7d8f3e : 0x8c4b55, gain, 'broad', 3);
  }
}

/** A task chair on five castors. */
export function taskChair(b: Room, x: number, z: number, angle: number, cloth: number, frame = 0x24272a) {
  const o = placed(b, x, 0, z, angle);
  b.contact(x, z, 0.12, 0.12, 0.6, 0.34);
  b.as('plain', 0.45);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5 + 0.3;
    o.stem([0, 0.13, 0], [cos(a) * 0.29, 0.075, sin(a) * 0.29], 0.021, 0.014, frame, 6);
    o.stem([cos(a) * 0.29 - 0.014, 0.03, sin(a) * 0.29], [cos(a) * 0.29 + 0.014, 0.03, sin(a) * 0.29], 0.03, 0.03, 0x17191b, 10);
  }
  b.as('metal', 0.6);
  o.stem([0, 0.12, 0], [0, 0.4, 0], 0.024, 0.02, 0x9da2a6, 10);
  b.as('plain', 0.3);
  o.box(0, 0.39, 0, 0.13, 0.03, 0.16, frame);
  for (const s of [-1, 1]) {
    o.stem([s * 0.16, 0.41, 0.02], [s * 0.285, 0.46, 0.02], 0.013, 0.013, frame, 6);
    o.stem([s * 0.285, 0.46, 0.02], [s * 0.285, 0.655, 0.0], 0.014, 0.013, frame, 6);
    o.pad(s * 0.285, 0.655, 0.03, 0.035, 0.03, 0.12, 0x1d2022, 0, 0, 0.03);
  }
  o.stem([0, 0.42, -0.2], [0, 0.74, -0.285], 0.022, 0.018, frame, 8);
  b.as('fabric', 0.12);
  o.pad(0, 0.42, 0.02, 0.24, 0.075, 0.235, cloth);
  o.pad(0, 0.56, -0.27, 0.215, 0.05, 0.225, cloth, 0.14, 0.62, 0.08);
}

/** A low-backed meeting chair with a curved shell. */
export function meetingChair(b: Room, x: number, z: number, angle: number, cloth: number) {
  const o = placed(b, x, 0, z, angle);
  b.contact(x, z, 0.1, 0.1, 0.62, 0.34);
  b.as('metal', 0.72);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    o.stem([0, 0.075, 0], [cos(a) * 0.31, 0.03, sin(a) * 0.31], 0.02, 0.013, 0x8f9498, 8);
    o.stem([cos(a) * 0.31, 0.0, sin(a) * 0.31], [cos(a) * 0.31, 0.03, sin(a) * 0.31], 0.02, 0.02, 0x2a2c2e, 8);
  }
  o.stem([0, 0.06, 0], [0, 0.4, 0], 0.027, 0.024, 0x8f9498, 12);
  b.as('fabric', 0.38);
  o.pad(0, 0.39, 0.02, 0.265, 0.1, 0.25, cloth, 0, 0, 0.09);
  o.pad(0, 0.47, -0.235, 0.265, 0.062, 0.215, cloth, 0.12, 1.05, 0.11);
  for (const s of [-1, 1]) {
    o.pad(s * 0.272, 0.48, -0.01, 0.024, 0.15, 0.2, cloth, 0, 0, 0.023);
  }
}

/** Lines of text on a screen, as thin glowing bars with indents like source code. */
export function screenText(
  b: Room,
  p: (lx: number, ly: number, lz: number) => Point,
  w: number,
  h: number,
  rows: number,
  colours: readonly number[],
  glow: number,
  rand: Random
) {
  b.as('plain', 0, glow);
  let indent = 0;
  const pitch = h / rows;
  for (let i = 0; i < rows; i++) {
    if (rand() < 0.12) continue;
    indent = Math.max(0, Math.min(4, indent + Math.floor(rand() * 3) - 1));
    let at = -w / 2 + indent * w * 0.055;
    const words = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < words && at < w * 0.44; k++) {
      const len = Math.min(w * 0.46 - at, w * (0.05 + rand() * 0.2));
      const y = h / 2 - (i + 0.72) * pitch;
      b.face([p(at, y, 0.002), p(at + len, y, 0.002), p(at + len, y + pitch * 0.42, 0.002), p(at, y + pitch * 0.42, 0.002)], colours[Math.floor(rand() * colours.length)]!);
      at += len + w * 0.022;
    }
  }
}
