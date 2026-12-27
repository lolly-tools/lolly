// SPDX-License-Identifier: MPL-2.0
import { type Batch, v } from './scenery-batch.ts';
import type { Scenery } from './scenery-views.ts';
import { attic, gable } from './scenery-inland.ts';
import { wheel } from './scenery-waterfront.ts';
import type { foliage } from './scenery-foliage.ts';

const { sin, cos, PI, abs, max, min } = Math;
export function oldTownHeight(narrow: boolean, x: number, d: number, r: number) {
  const bank = narrow ? max(abs(x) - 5.4, d - 25) : d - 36;
  return min(1.04, bank * 2) + r * max(0, d - 35) * 0.32;
}

function spire(
  b: Batch,
  x: number,
  y: number,
  z: number,
  h: number,
  w: number,
  stone: number,
  cap: number
) {
  b.box(x, y, z, w, h, w, stone);
  for (const sign of [-1, 1]) {
    b.box(x + sign * w * 0.41, y + h * 0.69, z + w, 0.16 * w, h * 0.21, 0.02, 0x322d27);
    b.box(x + sign * w * 0.89, y, z + w, 0.11 * w, h, 0.079, 0xe3c39f);
  }
  for (let i = 0; i < 4; i++) {
    b.box(x, y + h * (0.12 + i * 0.17), z, w * 1.04, 0.092, w * 1.12, 0xd3b689);
    if (h > 5)
      for (const s of [-1, 1])
        b.box(x + w * s * 0.36, y + h * (0.14 + i * 0.17), z + w, 0.106, 0.62, 0.051, 0x403730);
  }
  b.box(x, y + h, z, w * 1.12, 0.19, w * 1.12, 0xe7c39c);
  b.stem(v(x, y + h, z), v(x, y + h + 3.1 * w, z), 1.5 * w, 0.03, cap, 8);
  b.box(x, y + h + 2.87 * w, z, 0.032, w * 0.82, 0.032, 0xc6a357);
}

function westminster(b: Batch, glow: Batch, blue: boolean) {
  const stone = 0xcfaa72,
    green = 0x455451;
  for (let i = -14; i < 6; i++) {
    const x = i * 2.13,
      z = -36;
    b.box(x, 0, z, 1.09, 5.7, 2.2, stone);
    for (let j = 0; j < 4; j++) {
      b.box(x - 0.8 + j * 0.52, 1.41, z + 2.2, 0.14, 3.42, 0.046, 0x3c443f);
      b.box(x - 0.64 + j * 0.52, 5.67, z + 2.19, 0.083, 0.4, 0.092, stone);
    }
    for (let j = 0; j < 3; j++) b.box(x, j * 1.47 + 2.47, z + 2.21, 1.08, 0.14, 0.12, 0xffdaa1);
    b.box(x - 0.98, 0.97, z + 2.24, 0.16, 5.6, 0.17, stone);
    if (i % 4 === 0) spire(b, x, 4.6, z, 0.9, 0.9, stone, green);
  }
  const x = -5.1,
    z = -30;
  spire(b, x, 0, z, 13.1, 1.46, stone, green);
  for (let j = 0; j < 7; j++) {
    b.box(x - 1.14 + j * 0.38, 1, z + 1.49, 0.119, 7.37, 0.023, 0x705e42);
    b.box(x - 1.14 + j * 0.38, 11.67, z + 1.49, 0.119, 1.09, 0.023, 0x49361d);
  }
  for (const h of [3.8, 6.4, 8.38, 8.83, 11.36, 12.81]) b.box(x, h, z, 1.58, 0.19, 1.64, 0xf8d79a);
  for (const sign of [-1, 1]) spire(b, x + sign * 1.36, 11.3, z + 1.31, 1.91, 0.15, stone, green);
  const clock = (a: number, r: number) => v(x + sin(a) * r, 10.18 + cos(a) * r, z + 1.59);
  for (let i = 0; i < 48; i++) {
    const a = (i * PI) / 24;
    (blue ? glow : b).face([clock(0, 0), clock(a, 1.09), clock(a + PI / 24, 1.09)], 0xffefbf);
    b.stem(clock(a, 1.08), clock(a + PI / 24, 1.08), 0.06, 0.06, 0x382f23, 4);
    if (i % 4 === 0) b.stem(clock(a, 0.8), clock(a, 1.04), 0.038, 0.035, 0x2c291e, 4);
  }
  for (const a of [-1.04, 1.04])
    b.stem(clock(0, 0), clock(a, a < 0 ? 0.62 : 0.88), 0.069, 0.052, 0x242219);
  wheel(b, glow, blue, 14, -36, 6.61);
}

function bridge(
  b: Batch,
  glow: Batch,
  z: number,
  r: number,
  c: number,
  blue: boolean,
  london: boolean
) {
  for (let i = -4; i <= 4; i++) {
    const x = (i + 0.5) * r * 2;
    const y = 1.21 + r * 0.48;
    const inner = (t: number, d: number) =>
      v(x - r * 0.92 * cos(t * PI), 0.21 + r * 0.48 * sin(t * PI), z + d);
    for (let j = 0; j < 18; j++) {
      const a = j / 18,
        f = (j + 1) / 18,
        p = inner(a, 0.72),
        q = inner(f, 0.72);
      b.face([p, q, v(q.x, y, z + 0.72), v(p.x, y, z + 0.72)], c, 0.86 + 0.14 * (j % 2));
      b.face([p, q, inner(f, -0.72), inner(a, -0.72)], 0x493c30);
      b.stem(p, q, 0.085, 0.085, london ? 0x6e947e : 0xe0ccad, 4);
      b.box(p.x, y + 0.17, z + 0.69, 0.021, 0.37, 0.022, 0x534c3b);
    }
    b.box(x, y - 0.12, z, r, 0.25, 0.81, c);
    b.box(x, y + 0.49, z + 0.71, r, 0.07, 0.059, c);
    b.box(x - r, -0.31, z, r * 0.13, y + 0.54, 0.97, 0x867154);
    b.box(x - r, y + 0.12, z, 0.08, 1.31, 0.08, 0x352f29);
    (blue ? glow : b).box(x - r, y + 1.41, z, 0.16, 0.31, 0.15, blue ? 0xffb65c : 0xe9e5d9);
  }
}

export function oldTown(
  s: Scenery,
  b: Batch,
  lamps: Batch,
  trees: ReturnType<typeof foliage>,
  rand: () => number
) {
  const blue = s.light === 'blue' || s.light === 'night',
    london = s.landscape === 'london',
    narrow = s.landscape === 'nuremberg';
  if (london) westminster(b, lamps, blue);
  else {
    for (let i = 0; i < 64; i++) {
      const side = i % 2 ? 1 : -1;
      const along = narrow && i < 22;
      const z = along
        ? 4 - Math.floor(i / 2) * 2.98
        : (narrow ? -28 : -39) - Math.floor(i / 22) * 4.72 - rand() * 1.26;
      const x = along ? side * 6.42 : ((i % 22) - 10.5) * 3.18;
      const h = 3 + rand() * 3.46 + (along ? 0 : Math.floor(i / 22) * 2.4);
      const cream = [0xefd197, 0xf2ddc4, 0xe79677, 0xd7bb88, 0xfad8c0][i % 5]!;
      gable(b, x, 0.4, z, 1.5, h, 1.46, cream, i % 3 ? 0xac4627 : 0x803421);
      attic(b, x, h + 0.4, z + 1.51, 1.5);
      if (along) {
        b.box(x - side * 1.59, h + 0.38, z, 0.12, 0.15, 1.52, 0x392520);
        b.box(x - side * 1.64, h + 0.31, z, 0.23, 0.14, 1.51, 0x6b3521);
      }
      b.box(x + 0.78, h + 0.3, z, 0.17, 1.28, 0.17, 0x915138);
      for (let j = 0; j < 9; j++) {
        const y = 1.3 + j * 1.21;
        if (y > h - 0.62) break;
        for (const k of [-1, 0, 1]) {
          const lit = blue && rand() > 0.49;
          const mat = lit ? lamps : b,
            col = lit ? 0xffbd75 : 0x37353a;
          mat.box(x + k * 0.91, y, z + 1.49, 0.21, 0.68, 0.028, col);
          b.box(x + k * 0.91, y - 0.062, z + 1.52, 0.29, 0.074, 0.09, cream);
          if (along) {
            mat.box(x - side * 1.52, y, z + k * 0.91, 0.031, 0.68, 0.21, col);
            b.box(x - side * 1.55, y, z + k * 0.91 + 0.41, 0.045, 1.17, 0.047, 0x5c3224);
          }
        }
        if (along) {
          b.box(x - side * 1.55, y - 0.24, z, 0.055, 0.12, 1.48, 0x683c2c);
          b.stem(
            v(x - side * 1.55, y - 0.21, z - 1.4),
            v(x - side * 1.55, y + 0.86, z - 0.52),
            0.057,
            0.057,
            0x5e3523
          );
        }
      }
    }
    if (!narrow) {
      for (const x of [-8, -4, 11]) {
        spire(b, x, 0.4, -36, x > 0 ? 9 : 12, 1.32, 0x98755a, 0x273435);
        for (const sign of [-1, 1])
          spire(b, x + sign, 9, -34.9, x > 0 ? 0.8 : 3, 0.27, 0xb29271, 0x2a3434);
      }
      gable(b, -6, 1, -39, 3.15, 7.93, 2.3, 0xcfa475, 0x516563);
      spire(b, 5, 0, -18.6, 6.36, 1.21, 0x846343, 0x323535);
    } else spire(b, -2, 0, -28, 9.14, 1.17, 0xd0a079, 0xaa4f2a);
  }
  if (narrow) {
    for (const side of [-1, 1]) {
      b.box(side * 6, -0.3, -10, 1.14, 1.73, 18, 0x755f4e);
      for (let j = 0; j < 54; j++) {
        const h = rand() * 0.85;
        trees.add(side * 4.81, 0.86, -rand() * 19, 0.63, h + 0.46, j % 3 ? 0x517837 : 0xd74c52);
      }
    }
  } else {
    b.box(0, -0.43, -34, 38, 1.36, 0.89, 0x96806e);
    for (let j = 0; j < 154; j++)
      trees.add(rand() * 61 - 30, 0.76, -32 + rand(), 1.74, rand() * 2.87 + 1.3, 0x627635);
  }
  const tilt = london ? 0.42 : narrow ? -0.26 : -0.32;
  const start = b.positions.length,
    lit = lamps.positions.length;
  bridge(
    b,
    lamps,
    narrow ? -11 : -17,
    narrow ? 2.75 : 4.27,
    london ? 0x467262 : 0x998569,
    blue,
    london
  );
  for (const [batch, offset] of [
    [b, start],
    [lamps, lit],
  ] as const)
    for (let i = offset; i < batch.positions.length; i += 3)
      batch.positions[i + 2] = batch.positions[i + 2]! + tilt * batch.positions[i]!;
  if (!narrow) {
    // Low passenger launch with tapered bow, warm timber gunwale, and upper rail.
    const x = london ? 2.9 : -3.5,
      z = london ? -4.6 : -5.6;
    b.box(x, -0.14, z, 1.82, 0.36, 0.44, 0x24394a);
    b.face([v(x + 1.82, -0.12, z - 0.44), v(x + 1.82, 0.22, z - 0.44), v(x + 2.48, 0.26, z)], 0x24394a);
    b.face([v(x + 1.82, -0.12, z + 0.44), v(x + 2.48, 0.26, z), v(x + 1.82, 0.22, z + 0.44)], 0x24394a);
    b.face([v(x + 1.82, 0.22, z - 0.44), v(x + 1.82, 0.22, z + 0.44), v(x + 2.48, 0.26, z)], 0xc9b495);
    b.box(x, 0.22, z, 1.86, 0.08, 0.46, 0xded7c5);
    b.box(x - 0.08, 0.30, z, 1.48, 0.42, 0.36, 0x1b3441);
    b.box(x - 0.08, 0.72, z, 1.56, 0.08, 0.42, 0xf7f2e4);
    b.box(x + 0.92, 0.78, z, 0.34, 0.16, 0.28, 0x203948);
    b.box(x + 0.92, 0.94, z, 0.38, 0.04, 0.30, 0xf7f2e4);
    for (let j = -6; j <= 6; j++) {
      b.box(x - 0.08 + 0.22 * j, 0.30, z + 0.37, 0.018, 0.42, 0.022, 0xe8d9c8);
      if (blue && j % 3)
        lamps.box(x - 0.08 + 0.22 * j + 0.10, 0.42, z + 0.37, 0.055, 0.18, 0.015, 0xffb268);
    }
    b.stem(v(x - 1.55, 0.80, z + 0.39), v(x + 1.38, 0.80, z + 0.39), 0.016, 0.016, 0x8f6b47, 4);
  }
}
