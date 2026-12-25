// SPDX-License-Identifier: MPL-2.0
import { type Batch, v } from './scenery-batch.ts';
import type { Landscape } from './scenery-views.ts';
import type { foliage } from './scenery-foliage.ts';
const { sin, cos, PI, min, max, exp } = Math;

// Distance at the origin, slope, curvature and wave amplitude. Pass the
// same curve to the surf shader so the foam follows the exposed sand.
export function shoreline(k: Landscape): [number, number, number, number] {
  switch (k) {
    case 'sunshine':
      return [1.4, 0.062, 0.0018, 0.77];
    case 'mindil':
      return [1.5, 0.31, 0.002, 0.79];
    case 'nightcliff':
      return [1.9, 0.52, 0.001, 0.62];
    case 'algarve':
      return [1.3, 0.083, 0.002, 1.16];
    case 'main-beach':
      return [-0.85, 0.089, -0.005, 0.47];
    case 'noosa':
      return [-0.26, -0.2, -0.0047, 0.54];
    default:
      return [1, 0.13, 0, 2.8];
  }
}
function edge(k: Landscape, d: number) {
  const [a, b, c, w] = shoreline(k);
  return a + b * d + c * d * d + w * sin(0.23 * d);
}
export function coastHeight(k: Landscape, x: number, d: number, r: number, scale: number) {
  const u = (k === 'sunshine' ? -x : x) - edge(k, d);
  const sand = u * (k === 'mindil' ? 0.056 : 0.109);
  const dune = max(0, u - 3.7) * (r * 0.55 + 0.19) * scale;
  if (k === 'mindil') return sand + dune * 0.34;
  if (k === 'algarve' || k === 'nightcliff') {
    const cliff = k === 'algarve' ? 8.8 : 1.47;
    return (
      sand + cliff * scale * min(1, max(0, (u + (r - 0.5) * 7 - 3.3) * 1.42)) * (0.6 + 0.9 * r)
    );
  }
  const head =
    k === 'sunshine'
      ? exp(-(((x + 9) / 12) ** 2 + ((d - 64) / 11) ** 2))
      : exp(-(((x + 12) / 17) ** 2 + ((d - 45) / 7) ** 2));
  return max(
    min(sand + dune, (k === 'sunshine' ? 78 - d : 46 - d) * 0.23),
    head * (5 + r * 8) * scale - 1.4
  );
}
type Field = (x: number, d: number) => number;
type Trees = ReturnType<typeof foliage>;
export function coastProps(
  k: Landscape,
  b: Batch,
  trees: Trees,
  height: Field,
  rand: () => number,
  palm: (x: number, d: number, h: number, lean: number) => void
) {
  const sun = k === 'sunshine';
  if (k === 'nightcliff') {
    // Timber pier on exposed piles, narrowing to a wider fishing platform.
    const line = (t: number, y: number, side: number) =>
      v(6.5 - 13.3 * t + 0.54 * side, y, 5.1 - 18 * t - 0.39 * side);
    for (let j = 0; j < 32; j++) {
      const a = j / 32,
        f = (j + 1) / 32,
        w = j >= 28 ? 2 : 1;
      b.face(
        [line(a, 1.63, -w), line(a, 1.63, w), line(f, 1.63, w), line(f, 1.63, -w)],
        j % 2 ? 0xb99168 : 0xcda276
      );
      for (const sign of [-w, w]) {
        const p = line(a, 0, sign);
        b.box(p.x, -0.46, p.z, 0.066, 2.42, 0.068, 0x675648);
        b.face(
          [line(a, 1.44, sign), line(a, 1.63, sign), line(f, 1.63, sign), line(f, 1.44, sign)],
          0x7b624b
        );
        for (const y of [1.8, 2.01])
          b.stem(line(a, y, sign), line(f, y, sign), 0.023, 0.023, 0xb2c6c9);
        if (j % 3 === 0) b.stem(line(a, 1.57, sign), line(a, 2.02, sign), 0.022, 0.022, 0xd4d7c6);
      }
    }
  }
  if (k === 'algarve') {
    // Fluted limestone stacks capped by a natural arch.
    function stack(x: number, d: number, w: number, h: number) {
      const steps = 24;
      for (let j = 0; j <= 22; j++)
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * 2 * PI,
            t = j / 22;
          const r =
            j === 22
              ? 0
              : w *
                (0.9 + 0.16 * cos(a * 5) + 0.09 * sin(9 * a) + 0.14 * sin(t * 8) + 0.12 * rand());
          const f = b.vertex(
            x + r * cos(a),
            -0.3 + h * t + 0.3 * rand(),
            -d + r * sin(a) * 0.75,
            j < 3 ? 0x79452c : j % 5 === 0 ? 0xba6839 : 0xe59548,
            0.77 + rand() * 0.45
          );
          if (j && i) b.indices.push(f - 26, f - 25, f, f - 26, f, f - 1);
        }
    }
    stack(-8, 15, 2.61, 7.8);
    stack(-0.63, 16, 2, 6.59);
    stack(-14, 36, 3, 12);
    stack(-21, 35, 2.4, 6);
    for (let i = 0; i < 42; i++) {
      const t = i / 41;
      const p = v(-7.7 + 7.1 * t, 4.52 + 1.69 * sin(t * PI), -15 - t);
      b.stem(p, p.clone().add(v(0.28, 0.065, 0)), 1.12 + 0.24 * rand(), 1.17, 0xd98842, 9);
    }
  }
  for (let i = 0; i < 850; i++) {
    const d = rand() * 75 - 12,
      x = (sun ? -1 : 1) * (edge(k, d) + 3.8 + rand() * 16),
      y = height(x, d);
    if (y < 0.45 || (k === 'nightcliff' && d < 6) || (k === 'main-beach' && x - edge(k, d) < 6.1))
      continue;
    const h = (0.65 + rand() * 1.85) * (k === 'algarve' || sun ? 0.49 : 1);
    trees.add(x, y - 0.18, -d, h * 1.5, h, i % 3 ? 0x446137 : 0x75962c);
  }
  if (k === 'mindil' || k === 'nightcliff') {
    for (let i = 0; i < 21; i++) {
      const d = i * 1.8 - 2,
        x = edge(k, d) + (k === 'nightcliff' ? 7.5 : 4.5) + rand() * 2;
      palm(x, d, 3.9 + rand() * 3.5, -1.34 - rand() * 1.1);
    }
    return;
  }
  if (k === 'main-beach') {
    boardwalk(b, height, rand);
    for (let i = 0; i < 340; i++) {
      const d = rand() * 9 + 41,
        x = rand() * 40 - 30,
        y = height(x, d);
      if (y > 0.32) trees.add(x, y - 0.36, -d, 2, 1.8, 0x536938);
    }
    for (const d of [3, 15]) {
      const x = edge(k, d) + 1.79,
        y = height(x, d);
      b.box(x, y - 0.08, -d, 0.017, 2.48, 0.016, 0xfffbee);
      for (let i = 0; i < 8; i++) {
        const p = (j: number, h: number) =>
          v(x + 0.088 * j, y + h - 0.11 * sin(j * 0.41), -d + 0.09 * sin(j));
        for (const top of [0, 0.24])
          b.face(
            [p(i, 1.91 + top), p(i + 1, 1.91 + top), p(i + 1, 2.15 + top), p(i, 2.15 + top)],
            top ? 0xf12719 : 0xffcf0c
          );
      }
    }
    for (let i = 0; i < 17; i++) {
      const d = i * 1.85 + 8,
        x = edge(k, d) + 3.4 + rand() * 1.63,
        y = height(x, d);
      b.box(x, y - 0.04, -d, 0.022, 1.39, 0.022, 0xfdf6e3);
      for (let j = 0; j < 12; j++) {
        const rib = (a: number) =>
          v(x + 0.86 * cos((PI * a) / 6), y + 1.2, -d + 0.86 * sin((PI * a) / 6));
        b.face(
          [rib(j), rib(j + 1), v(x, y + 1.55, -d)],
          j % 2 ? 0xfff7db : [0x13a3d9, 0xf25430, 0xffb122][i % 3]!
        );
      }
    }
  }
  if (sun) {
    for (let i = 0; i < 2300; i++) {
      const d = rand() * 24 - 12,
        x = -edge(k, d) - rand() * 5 - 3.1;
      const y = height(x, d);
      for (let a = 0; a < 7; a++)
        b.face(
          [
            v(x - 0.012, y - 0.11, -d),
            v(x + 0.012, y - 0.11, -d),
            v(x + 0.42 * rand() - 0.19, y + rand() * 0.57, -d + 0.25 * rand()),
          ],
          a % 2 ? 0xbaaa57 : 0x9fac53
        );
    }
  }
}
// Follow the dune back from the sand. The deck and rails use the same
// path, so a low camera can glide past the exposed roots and between posts.
function boardwalk(b: Batch, height: Field, rand: () => number) {
  const path = (d: number) => 0.98 + 0.26 * (d + 7) + 0.53 * sin((d + 6) * 0.54);
  const deck = (d: number) => 0.73 + 0.064 * (d + 6) + 0.17 * sin((d + 6) * 0.36);
  const at = (d: number, x: number, h: number) => v(path(d) + x, deck(d) + h, -d);
  for (let i = 0; i < 186; i++) {
    const d = -13 + i * 0.145;
    const timber = [0xab8462, 0xbf9a77, 0xbb946e, 0xb89070, 0xa17a5c][Math.floor(rand() * 5)]!;
    b.face(
      [at(d, -1.19, 0), at(d, 1.19, 0), at(d + 0.139, 1.19, 0), at(d + 0.139, -1.19, 0)],
      timber
    );
    for (const side of [-1, 1]) {
      const x = side * 1.19;
      b.face([at(d, x, 0), at(d + 0.14, x, 0), at(d + 0.14, x, -0.1), at(d, x, -0.1)], 0x66452f);
      if (i % 10 === 0) {
        const p = at(d, x, 0);
        b.box(p.x, 0.01, p.z, 0.062, p.y + 0.16, 0.062, 0x705039);
        b.box(p.x, p.y + 0.162, p.z, 0.065, 0.015, 0.065, 0xe0b884);
      }
      b.stem(at(d, x, -0.144), at(d + 0.146, x, -0.144), 0.077, 0.077, 0x634634, 4);
      b.box(path(d) + side * 1.04, deck(d) + 0.002, -d - 0.06, 0.009, 0.002, 0.009, 0x4a3825);
    }
    if (i % 10 === 0) {
      const p = at(d, 1.1, 0);
      b.box(p.x, p.y, p.z, 0.061, 0.96, 0.053, 0x775134);
    }
    for (const h of [0.43, 0.68, 0.94]) {
      const r = h > 0.9 ? 0.058 : 0.012;
      b.stem(at(d, 1.1, h), at(d + 0.146, 1.1, h), r, r, h > 0.9 ? 0xbd9670 : 0x72665d, 5);
    }
  }
  function pandanus(x: number, d: number, h: number, lean: number) {
    const root = v(x, height(x, d) - 0.06, -d);
    const fork = root.clone().add(v(lean * 0.36, h * 0.52, 0));
    b.stem(root, fork, h * 0.064, h * 0.049, 0x6b5240, 8);
    for (let j = 0; j < 14; j++) {
      const a = j * 2.4;
      const foot = v(x + 0.71 * cos(a), 0, -d + 0.75 * sin(a));
      foot.y = height(foot.x, -foot.z) - 0.1;
      b.stem(foot, root.clone().lerp(fork, 0.41 + rand() * 0.56), 0.037, 0.081, 0x875940);
    }
    for (let j = 0; j < 4; j++) {
      const end = root
        .clone()
        .add(v(lean + 0.68 * cos(j * 2.4), h * (0.78 + rand() * 0.41), 0.81 * sin(j * 2.4)));
      b.stem(fork, end, 0.135, 0.071, 0x85674e, 8);
      for (let k = 0; k < 87; k++) {
        const a = k * 2.399 + rand() * 0.39;
        const young = k / 86,
          length = (1.31 + rand() * 0.84) * (0.67 + 0.33 * young),
          w = 0.053 + 0.045 * rand();
        const ridge = (t: number, side: number) => {
          const out = t * length * (0.56 + 0.53 * sin(young * PI)),
            width = side * w * (1 - t * t);
          return end
            .clone()
            .add(
              v(
                out * cos(a) - width * sin(a),
                length * t * (young * 1.8 - 0.32 - 0.91 * t) - 0.49 * Math.abs(width),
                out * sin(a) + width * cos(a)
              )
            );
        };
        const c = k < 9 ? 0x976332 : k < 31 ? 0x285139 : k % 2 ? 0x528636 : 0x739a39;
        for (let m = 0; m < 7; m++)
          for (const side of [-1, 1]) {
            const t = m / 7,
              u = (m + 1) / 7;
            b.face(
              [ridge(t, 0), ridge(t, side), ridge(u, side), ridge(u, 0)],
              c,
              (0.46 + 0.72 * young) * (side < 0 ? 0.78 : 1)
            );
          }
      }
    }
  }
  pandanus(2.83, -6.42, 3.21, -1.36);
  pandanus(5.62, -1.9, 3.64, -0.52);
}
