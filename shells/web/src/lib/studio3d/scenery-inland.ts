// SPDX-License-Identifier: MPL-2.0
import { type Batch, v } from './scenery-batch.ts';
import type { foliage } from './scenery-foliage.ts';
import type { Landscape } from './scenery-views.ts';
const { sin, cos, max, abs, PI } = Math;

export const isInland = (k: Landscape) =>
  k === 'stuart' || k === 'paddington' || k === 'red-hill' || k === 'andalusia';
export function inlandHeight(
  k: Landscape,
  x: number,
  d: number,
  r: number,
  peaks: number,
  scale: number
) {
  if (k === 'stuart') {
    const verge = max(0, abs(x) - 3.4);
    return (
      0.21 +
      0.26 * sin(d * 0.116) +
      max(0, verge - 1) * (0.016 + r * 0.015) +
      peaks * 0.17 +
      Math.min(1, verge * 0.3) * (0.6 * r - 0.13)
    );
  }
  if (k === 'andalusia')
    return (
      (0.73 + 0.27 * scale) *
        (2.8 + 1.6 * sin(0.14 * x + 0.09 * d) + 1.27 * cos(d * 0.26) + r * 3) +
      peaks * 0.59
    );
  return (
    (0.68 + 0.32 * scale) *
      (3.3 + 1.29 * sin(x * 0.23 + 0.06 * d) + 1.68 * sin(d * 0.21 - 2.9) + 2.3 * r) +
    peaks * 0.29
  );
}
type Trees = ReturnType<typeof foliage>;
type Height = (x: number, d: number) => number;
type Random = () => number;

function highway(b: Batch, trees: Trees, height: Height, rand: Random) {
  // The asphalt and markings share their grade and subdivisions.
  for (let i = 0; i < 500; i++) {
    const d = i * 0.32 - 15;
    function strip(x: number, w: number, y: number, color: number) {
      const p = (u: number, f: number) => v(u, height(0, f) + y, -f);
      b.face([p(x - w, d), p(x + w, d), p(x + w, d + 0.32), p(x - w, d + 0.32)], color);
    }
    strip(0, 3.42, 0.032, 0x504d4c);
    for (const sign of [-1, 1]) strip(sign * 3.1, 0.061, 0.038, 0xe9e9df);
    if (i % 26 < 10) strip(0, 0.066, 0.039, 0xfdf7ed);
    if (i % 31 === 0)
      for (const sign of [-1, 1]) {
        const x = sign * 4.05,
          y = height(x, d);
        b.box(x, y - 0.13, -d, 0.049, 1.05, 0.055, 0xf8f2e6);
        b.box(x, y + 0.68, -d + 0.057, 0.047, 0.126, 0.014, sign < 0 ? 0xcc2517 : 0xbbc1c5);
      }
  }
  for (let i = 0; i < 8; i++) {
    const d = i * 17 + 8,
      x = 9.4,
      y = height(x, d) + 6.2;
    b.box(x, y - 6.5, -d, 0.089, 6.6, 0.085, 0x5e4031);
    b.box(x, y - 0.16, -d, 1.18, 0.098, 0.07, 0x574338);
    for (const off of [-1, 0, 1]) {
      const p = (t: number) =>
        v(
          x + off,
          y + 0.15 - 2.6 * t * (1 - t) + t * (height(x, d + 17) - height(x, d)),
          -d - 17 * t
        );
      b.box(x + off, y - 0.13, -d, 0.046, 0.29, 0.05, 0x303536);
      for (let j = 0; j < 12; j++) b.stem(p(j / 12), p((j + 1) / 12), 0.011, 0.011, 0x342d2b, 3);
    }
  }
  for (let i = 0; i < 2900; i++) {
    const x = (i % 2 ? 1 : -1) * (3.99 + rand() ** 1.72 * 48),
      d = rand() * 93 - 11,
      y = height(x, d);
    const h = 0.18 + rand() ** 3 * 0.53;
    if (i % 19 === 0 && abs(x) > 10) {
      b.stem(v(x, y - 0.14, -d), v(x + 0.18, y + 1.98, -d), 0.12, 0.051, 0x463025);
      trees.add(x, y + 1.41, -d, 3.42, 1.68, 0x69713a);
    } else if (i % 4 === 0) trees.add(x, y - 0.12, -d, h * 2.75, h * 1.89, 0x85732d);
    else
      for (let k = 0; k < 12; k++) {
        b.face(
          [
            v(x - 0.02, y - 0.09, -d),
            v(x + 0.029, y - 0.09, -d),
            v(x + h * sin(k) * 0.78, y + rand() * h, -d + h * cos(k)),
          ],
          0xe3b458,
          0.58 + rand() * 0.58
        );
      }
  }
}

export function attic(b: Batch, x: number, y: number, z: number, w: number) {
  for (const side of [-1, 1]) {
    b.box(x + side * w * 0.18, y + 0.04, z, 0.106, 0.35, 0.022, 0x393636);
    b.box(x + side * w * 0.18, y + 0.17, z + 0.026, 0.115, 0.026, 0.016, 0xe9d8b4);
  }
  b.box(x, y - 0.071, z, w * 1.07, 0.1, 0.1, 0x927459);
  b.box(x, y - 0.04, z, 0.42, 0.072, 0.17, 0xf6ddc3);
}
export function gable(
  b: Batch,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  paint: number,
  roof: number
) {
  b.box(x, y, z, w, h, d, paint);
  const e = y + h,
    r = w * 0.68;
  for (const side of [-1, 1]) {
    b.face(
      [v(x - w, e, z + side * d), v(x + w, e, z + side * d), v(x, e + r, z + side * d)],
      paint
    );
    const u = x + side * (w + 0.11);
    b.face(
      [
        v(u, e - 0.064, z + d + 0.14),
        v(u, e - 0.064, z - d - 0.14),
        v(x, e + r, z - d - 0.14),
        v(x, e + r, z + d + 0.14),
      ],
      roof
    );
    b.stem(v(u, e - 0.064, z + d + 0.14), v(x, e + r, z + d + 0.14), 0.045, 0.045, paint);
  }
}

function verandah(b: Batch, x: number, y: number, z: number, paint: number, roof: number) {
  const e = 0xfff4d6;
  for (let i = -3; i <= 3; i++) {
    b.box(x + i * 0.42, y - 1.45, z + 1, 0.045, 2.02, 0.049, 0x644738);
    if (i % 2 === 0) b.box(x + i * 0.42, y + 0.53, z + 1.44, 0.039, 1.15, 0.04, e);
    for (let k = 0; k < 3; k++)
      b.box(x + i * 0.4 + k * 0.114, y + 0.51, z + 1.44, 0.018, 0.45, 0.021, e);
  }
  b.box(x, y + 0.51, z + 0.5, 1.39, 0.094, 1.04, e);
  b.box(x, y + 0.96, z + 1.43, 1.36, 0.044, 0.036, e);
  gable(b, x, y + 0.54, z, 1.29, 1.27, 0.93, paint, roof);
  for (const dx of [-0.79, 0, 0.79]) {
    b.box(x + dx, y + 0.74, z + 0.942, 0.24, 0.89, 0.018, e);
    b.box(x + dx, y + 0.76, z + 0.969, 0.201, 0.78, 0.018, 0x284150);
  }
  b.face(
    [
      v(x - 1.47, y + 1.83, z + 0.88),
      v(x + 1.47, y + 1.83, z + 0.88),
      v(x + 1.47, y + 1.58, z + 1.67),
      v(x - 1.47, y + 1.58, z + 1.67),
    ],
    roof
  );
  b.box(x, y + 1.51, z + 1.67, 1.47, 0.088, 0.03, e);
  attic(b, x, y + 1.91, z + 0.94, 1.3);
  for (let i = 0; i < 7; i++)
    b.box(x - 0.83, y + 0.51 - 0.126 * i, z + 1.59 + i * 0.17, 0.33, 0.086, 0.088, 0x988279);
}

export function inland(k: Landscape, b: Batch, trees: Trees, height: Height, rand: Random) {
  if (k === 'stuart') return highway(b, trees, height, rand);
  if (k === 'andalusia') {
    for (let i = -21; i <= 21; i++)
      for (let j = 0; j < 24; j++) {
        const d = j * 2.65 - 8,
          x = i * 2.61 + sin(d * 0.22) * 1.81,
          y = height(x, d);
        if (abs(x + 2) < 8 && d > 9 && d < 25) continue;
        b.stem(v(x, y - 0.34, -d), v(x + 0.14, y + 0.93, -d), 0.13, 0.048, 0x50442c);
        trees.add(x, y + 0.38, -d, 1.74, 1.29, 0x687340);
      }
    for (let i = 0; i < 25; i++) {
      const x = (i % 5) * 2.99 - 7 + rand() * 0.85,
        d = 9 + Math.floor(i / 5) * 3.27 + rand() * 1.36;
      const w = 0.86 + rand() * 0.56,
        y = height(x, d) - 1.12,
        h = 2.72 + rand() * 2.14,
        z = -d + 1.29;
      gable(b, x, y, -d, w, h, 1.26, i % 4 ? 0xfff8da : 0xffdaa3, i % 2 ? 0x973a19 : 0xb94e22);
      attic(b, x, y + h, z, w);
      b.box(x + 0.62, y + h + 0.14, -d, 0.133, 0.96, 0.143, 0xffe2cd);
      for (const side of [-1, 1]) {
        const u = x + side * w * 0.48;
        for (let j = 0; j < 2; j++) {
          const a = y + h - 1.09 - j * 1.24;
          b.box(u, a, z, 0.18, 0.68, 0.041, 0x172936);
          b.box(u, a - 0.08, z, 0.32, 0.09, 0.18, 0xf3c799);
          b.box(u, a + 0.13, z + 0.145, 0.32, 0.046, 0.029, 0x51392e);
        }
      }
      if (i % 3 === 0) {
        const u = x - 1.43;
        trees.add(u, height(u, d) - 0.18, -d, 0.93, 3.68 + rand() * 1.68, 0x314f28);
      }
    }
    return;
  }
  const red = k === 'red-hill';
  for (let i = 0; i < 12; i++) {
    const d = i * 4.6 - 4;
    for (let j = -9; j <= 9; j++) {
      const x = j * 3.86 + sin(i * 1.3) * 1.65 + rand() * 0.66;
      if ((red && abs(x) < 6 && d > 7 && d < 26) || (d < 4 && abs(x) < 3.3)) continue;
      const y = height(x, d);
      verandah(
        b,
        x,
        y,
        -d,
        [0xece4c9, 0x9ec3bd, 0xc5d0e2, 0xffdeae][Math.floor(rand() * 4)]!,
        [0xce6b4b, 0xb9cccb, 0xe4e0ce, 0x718b84, 0x667484][Math.floor(rand() * 5)]!
      );
    }
  }
  if (red) {
    const y = height(0, 16);
    gable(b, 0, y - 1.4, -16, 3.14, 5.16, 4.1, 0xa2492e, 0x59463e);
    for (let j = 0; j < 20; j++) {
      const a = (PI * j) / 10,
        t = a + PI / 10;
      const p = (u: number, r: number) => v(sin(u) * r, y + 4.37 + cos(u) * r, -11.81);
      b.face([p(0, 0), p(a, 0.62), p(t, 0.62)], 0x3d2b2a);
      b.stem(p(a, 0.68), p(t, 0.68), 0.084, 0.084, 0xd6a36d);
      if (j % 2) b.stem(p(a, 0.62), p(0, 0), 0.033, 0.033, 0xdfb380);
    }
    b.box(0, y - 0.47, -11.74, 0.57, 1.41, 0.21, 0x472b29);
    for (const side of [-1, 1]) {
      const x = side * 2.71;
      for (const a of [-0.56, 0.56]) b.box(x + a, y - 0.24, -11.14, 0.099, 6.29, 0.094, 0xe8b676);
      for (const a of [1.74, 3.28, 5.39]) b.box(x, y + a, -11.17, 0.74, 0.071, 0.086, 0xeaca98);
      b.box(side * 1.51, y - 0.63, -11.73, 0.095, 4.54, 0.24, 0xe9b679);
      b.stem(v(side * 1.61, y + 3.75, -11.82), v(0, y + 5.78, -11.82), 0.073, 0.073, 0xffdeb1);
      b.box(x, y - 1, -12, 0.73, 7, 0.79, 0xa84b32);
      b.box(x, y + 5.81, -12, 0.85, 0.25, 0.87, 0xefc79a);
      b.stem(v(x, y + 6, -12), v(x, y + 8, -12), 1.13, 0.02, 0x523633, 4);
      for (let j = 0; j < 3; j++) b.box(x, y + 0.5 + 1.67 * j, -11.2, 0.25, 0.91, 0.036, 0x382a28);
      b.box(side * 0.56, y + 1.43, -11.86, 0.36, 2.27, 0.084, 0x422c30);
    }
  }
  for (let i = 0; i < 1230; i++) {
    const x = rand() * 76 - 38,
      d = rand() * 67 - 7,
      y = height(x, d);
    if ((d < 7 && abs(x) < 3) || (red && abs(x) < 4 && d > 8 && d < 21)) continue;
    const h = 1.18 + rand() * 2.63;
    b.stem(v(x, y - 0.31, -d), v(x, y + h * 0.8, -d), 0.12, 0.044, 0x483429);
    trees.add(
      x,
      y + h * 0.31,
      -d,
      h * 1.08,
      h * 0.86,
      i % 8 === 0 ? 0xa677db : i % 3 === 0 ? 0x2d5630 : 0x6c843d
    );
  }
}
