// SPDX-License-Identifier: MPL-2.0
import { type Batch, v } from './scenery-batch.ts';
import type { Scenery } from './scenery-views.ts';
import { tower } from './scenery-brisbane.ts';
import type { foliage } from './scenery-foliage.ts';

const { sin, cos, PI, abs, max, min } = Math;
const tau = PI * 2;
export function wheel(b: Batch, lamps: Batch, dusk: boolean, x: number, z: number, r: number) {
  const hub = r + 1.32;
  const point = (a: number, off: number, ratio = 1) =>
    v(x + cos(a) * r * ratio, hub + sin(a) * r * ratio, z + off);
  const white = 0xe9edee;
  b.box(x, -0.5, z, r * 0.85, 1.39, 1.2, 0x8d8273);
  for (const sign of [-1, 1]) {
    const center = v(x, hub, z + sign * 0.55);
    for (const side of [-1, 1])
      b.stem(v(x + side * r * 0.36, 0.74, z + sign * 0.94), center, 0.13, 0.1, white);
    for (let j = 0; j < 96; j++) {
      const a = (j * tau) / 96,
        q = ((j + 1) * tau) / 96;
      const band = dusk ? lamps : b;
      band.stem(
        point(a, 0.19 * sign),
        point(q, 0.19 * sign),
        0.043,
        0.043,
        dusk ? 0x7bf4ff : white
      );
      b.stem(point(a, 0.19 * sign, 0.93), point(q, 0.19 * sign, 0.93), 0.026, 0.026, white);
      b.stem(point(a, 0.19 * sign, 0.93), point(q, 0.19 * sign), 0.017, 0.017, white);
      if (j % 3 === 0) {
        const p = point(a, 0.21 * sign);
        b.stem(center, p, 0.016, 0.011, white);
        if (sign === 1) {
          b.box(p.x, p.y - 0.33, z, 0.154, 0.31, 0.29, 0xc1d7d9);
          (dusk ? lamps : b).box(
            p.x,
            p.y - 0.26,
            z + 0.302,
            0.138,
            0.13,
            0.018,
            dusk ? 0xffab71 : 0x24415a
          );
        }
      }
    }
  }
  b.stem(v(x, hub, z - 0.61), v(x, hub, z + 0.61), 0.34, 0.34, white, 12);
}

export function harbourHeight(hk: boolean, x: number, d: number, r: number, relief: number) {
  const coast = d - 37 - 3 * cos(x * 0.13);
  if (coast < 0) return max(-3, coast * 2);
  return (
    0.47 + (hk ? min(1, max(0, coast - 13) / 17) * (10 + r * 21 + sin(x * 0.17) * 4) * relief : 0)
  );
}

export function harbour(
  s: Scenery,
  b: Batch,
  glass: Batch,
  lamps: Batch,
  trees: ReturnType<typeof foliage>,
  rand: () => number
) {
  const hk = s.landscape === 'hong-kong',
    blue = s.light === 'blue' || s.light === 'night';
  for (let i = -17; i <= 17; i++) {
    const x = i * 2.8,
      d = 37 + 3 * cos(x * 0.13);
    b.box(x, -0.23, -d, 1.44, 0.98, 1.18, 0x8a8481);
    for (let j = 0; j < 4; j++) {
      const h = 1.68 + rand() ** 2 * (hk ? 11 : 10) + j * 0.54;
      if (!hk && abs(x - 4) < 4.5) continue;
      tower(
        glass,
        b,
        x + rand() - 0.5,
        d + j * 3.69 + 2.86,
        1.01 + 0.24 * rand(),
        h,
        (i + j + 18) % 6,
        rand
      );
    }
    for (let j = 0; j < 6; j++) {
      trees.add(x + rand() * 2 - 1, 0.68, -d + rand(), 0.91, 0.58 + rand() * 0.79, 0x43744a);
      if (blue) lamps.box(x + j * 0.45 - 0.96, 0.72, 1.21 - d, 0.074, 0.057, 0.069, 0xffaf59);
    }
  }
  if (hk) {
    tower(glass, b, -8, 41, 1.81, 21, 1, rand);
    tower(glass, b, 9.4, 39, 1.52, 17, 0, rand);
    // A red junk with a raked mast and stiff battens across each sail.
    const x = 1.3,
      z = -5.9;
    b.box(x, 0.01, z, 1.73, 0.27, 0.36, 0x402b26);
    b.box(x - 0.29, 0.28, z, 0.79, 0.26, 0.28, 0xa77943);
    for (const sign of [-1, 1]) {
      b.face(
        [
          v(x + 1.68 * sign, 0, z + 0.37),
          v(x + 2.24 * sign, 0.49, z + 0.37),
          v(x + 1.32 * sign, 0.28, z + 0.37),
        ],
        0x4d2517
      );
      const u = x + 0.73 * sign,
        h = sign < 0 ? 2.74 : 3.62;
      b.stem(v(u, 0.21, z), v(u - 0.19, h + 0.22, z), 0.032, 0.024, 0x583b2a);
      function sail(t: number, side: number) {
        return v(
          u - 0.19 * t + side * (0.58 + 0.24 * sin(t * PI) - 0.34 * t),
          0.61 + (h - 0.61) * t + 0.28 * side * t,
          z + 0.06 + 0.24 * sin(t * PI)
        );
      }
      for (let i = 0; i < 8; i++) {
        const a = i / 8,
          c = a + 0.125;
        b.face([sail(a, -1), sail(a, 1), sail(c, 1), sail(c, -1)], i % 2 ? 0xdd2a0c : 0xf53c17);
        b.stem(sail(a, -1), sail(a, 1), 0.016, 0.016, 0x5a2413);
      }
    }
    return;
  }
  // Two sets of straight generators form the narrowing lattice on the Pearl River.
  const x = 4,
    z = -37;
  const pole = (a: number, t: number) =>
    v(
      x + 2.33 * cos(a) * (1 - t) + 1.86 * cos(a + 2.24) * t,
      0.68 + 19 * t,
      z + 2.33 * sin(a) * (1 - t) + 1.86 * sin(a + 2.24) * t
    );
  const lights = blue ? lamps : b;
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32;
    b.stem(pole(a, 0), pole(a, 1), 0.055, 0.055, 0xefebe6);
    for (let j = 0; j <= 56; j++) {
      const t = j / 56;
      lights.stem(
        pole(a, t),
        pole(a + tau / 32, t),
        0.037,
        0.037,
        blue ? [0x29bff2, 0xac75fc, 0xec499b, 0xff9254][Math.floor(t * 3.99)]! : 0xb9c2cb,
        4
      );
    }
  }
  b.stem(v(x, 0.8, z), v(x, 19.6, z), 0.72, 0.53, 0x39738a, 16);
  b.stem(v(x, 19.5, z), v(x, 25, z), 0.41, 0.054, 0xc1c6cc, 12);
  lights.box(x, 24.89, z, 0.095, 0.175, 0.092, 0xff4b35);
  for (let i = 0; i < 7; i++) {
    const u = i * 2.28 - 11;
    b.box(u, -0.21, -18, 0.18, 1.89, 0.25, 0xb9b1ab);
    b.box(u, 1.64, -18, 1.16, 0.19, 0.45, 0x626a6b);
    lights.box(u, 1.88, -17.6, 1.16, 0.043, 0.055, 0xffb762);
  }
}
