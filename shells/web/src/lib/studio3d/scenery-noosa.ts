// SPDX-License-Identifier: MPL-2.0
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';
import type { foliage } from './scenery-foliage.ts';
import { type Batch, v } from './scenery-batch.ts';

type Settings = NonNullable<StudioSceneV1['scenery']>;
type Trees = ReturnType<typeof foliage>;
type Height = (x: number, d: number) => number;
type Random = () => number;
const { sin, cos, exp, max, min, abs, PI } = Math;
const bend = (d: number) => 3.34 * sin(d * 0.12) + 0.68 * sin(d * 0.25);
const width = (d: number) => 4.94 + 0.68 * cos(d * 0.19) + 0.39 * sin(d * 0.43);
const shore = (d: number) => -0.26 - 0.2 * d - 0.0047 * d * d + 0.54 * sin(d * 0.23);
const estuary = (d: number) => 1.54 * sin(d * 0.127) + 9.63 + max(0, d) * 0.24;

export function noosaHeight(kind: string, x: number, d: number, r: number, relief: number) {
  if (kind === 'everglades') {
    const edge = abs(x - bend(d)) - width(d) + (r - 0.5) * 1.07;
    return min(0.29 + 1.72 * r * r * relief, edge * 0.37);
  }
  if (kind === 'river') {
    const sandbar = 2.54 * exp(-(((x + 11) / 12) ** 2 + ((d - 25) / 3.16) ** 2)) - 2.35;
    const bank = max(x - estuary(d), -x - 15.2 - 3 * sin(d * 0.17), d - 50 - 8 * cos(0.17 * x));
    const ridge = exp(-(((x - 10) / 22) ** 2 + ((d - 75) / 14) ** 2));
    return max(sandbar, min(bank * 0.17, 0.73 + r * r * 2.5 * relief) + ridge * 9 * r * relief);
  }
  // The open bay lies to the left. The sandy arc turns into a rocky
  // point, then folds away into lower, wooded ridges.
  const point = exp(-(((x + 7) / 13) ** 2 + ((d - 38) / 9) ** 2));
  const ridge = exp(-(((x - 5) / 27) ** 2 + ((d - 51) / 14) ** 2));
  const edge = x - shore(d);
  const dune = min(edge * 0.128, 0.55 + max(0, edge - 4.1) * (0.14 + 0.35 * r) * relief);
  return max(
    min(dune, (46 - d) * 0.32),
    (ridge * 9 + point * 6) * (0.34 + r * 1.04) * relief - 1.65
  );
}

function paperbark(
  b: Batch,
  trees: Trees,
  rand: Random,
  x: number,
  y: number,
  d: number,
  h: number
) {
  const root = v(x, y - 0.17, -d),
    lean = (rand() - 0.5) * h * 0.54;
  const bark = [0xbfb69d, 0x958770, 0xe5dcc2, 0xa18f76][Math.floor(rand() * 4)]!;
  const fork = root.clone().add(v(lean * 0.39, h * 0.46, h * (rand() - 0.5) * 0.17));
  b.stem(root, fork, h * 0.02, h * 0.013, bark);
  for (let j = 0; j < 3; j++) {
    const angle = j * 2.094 + rand();
    const tip = root
      .clone()
      .add(v(lean + h * 0.18 * cos(angle), h * (0.73 + rand() * 0.32), h * 0.19 * sin(angle)));
    const knee = fork
      .clone()
      .lerp(tip, 0.53)
      .add(v(h * 0.046 * sin(angle), 0.01, 0.01));
    b.stem(fork, knee, h * 0.013, h * 0.007, bark, 4);
    b.stem(knee, tip, h * 0.007, h * 0.002, bark, 4);
    const twig = knee.clone().add(v(h * 0.14 * sin(angle), h * 0.13, h * 0.13 * cos(angle)));
    b.stem(knee, twig, h * 0.006, h * 0.001, bark, 3);
    if (rand() > 0.074) {
      const col = [0x77883b, 0x6c8054, 0x566841, 0x93a451][Math.floor(rand() * 4)]!;
      trees.add(tip.x, tip.y - 0.13 * h, tip.z, 0.48 * h, 0.34 * h, col);
      trees.add(twig.x, twig.y - 0.075 * h, twig.z, 0.26 * h, 0.21 * h, col);
    }
  }
}

function wetland(b: Batch, trees: Trees, height: Height, rand: Random, scale: number) {
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 210; i++) {
      const d = rand() * 71 - 13,
        x = bend(d) + sign * (width(d) + 0.22 + rand() ** 2 * 9);
      paperbark(b, trees, rand, x, height(x, d), d, (2.5 + rand() * 5.3) * scale);
    }
    for (let i = 0; i < 610; i++) {
      const d = rand() * 65 - 12,
        x = bend(d) + sign * (width(d) + rand() * 14);
      const y = height(x, d);
      trees.add(
        x,
        y - 0.35,
        -d,
        1.35 + rand() * 2,
        0.94 + rand() * 1.86,
        i % 3 ? 0x455626 : 0x728044
      );
    }
    for (let i = 0; i < 1150; i++) {
      const d = rand() * 40 - 11,
        x = bend(d) + sign * (width(d) + rand() * 0.88 - 0.52);
      const y = height(x, d) - 0.07;
      const h = 0.13 + rand() ** 2 * 0.62;
      for (let j = 0; j < 8; j++) {
        const u = x + rand() * 0.13,
          z = -d + rand() * 0.17;
        b.face(
          [
            v(u - 0.012, y, z),
            v(u + 0.012, y, z),
            v(u + h * (rand() - 0.5) * 0.82, y + h * (0.55 + 0.45 * rand()), z + 0.056),
          ],
          j % 2 ? 0xb29846 : 0x788336
        );
      }
    }
  }
  // Weathered timber dipping into the tannin-stained water.
  const log = v(-3.66, 0.19, -3.22);
  b.stem(v(-6.4, 0.43, -4.24), log, 0.23, 0.121, 0x544335);
  b.stem(log, v(-2.23, -0.17, -3.03), 0.124, 0.06, 0x725948);
  b.stem(log, v(-3.18, 0.61, -3.65), 0.08, 0.018, 0xb5a587);
}

function yacht(b: Batch, x: number, d: number, k: number, yaw: number, sails: boolean) {
  const p = (a: number, h: number, w = 0) =>
    v(x + k * (a * cos(yaw) - w * sin(yaw)), h * k, -d + k * (a * sin(yaw) + w * cos(yaw)));
  const white = 0xf7f6ea;
  for (const s of [-1, 1]) {
    const edge = (i: number) => p(i, 0.18 + 0.042 * i * i, s * 0.26 * (1 - i * i));
    for (let i = 0; i < 10; i++) {
      const a = i * 0.2 - 1,
        c = a + 0.2;
      b.face(
        [
          p(a, -0.042, s * 0.17 * (1 - a * a)),
          p(c, -0.042, s * 0.17 * (1 - c * c)),
          edge(c),
          edge(a),
        ],
        white
      );
      b.stem(edge(a), edge(c), 0.017 * k, 0.017 * k, 0x2d5470, 3);
    }
    b.face(
      [
        p(-0.5, 0.18, s * 0.2),
        p(0.41, 0.18, s * 0.2),
        p(0.23, 0.34, s * 0.14),
        p(-0.42, 0.34, s * 0.14),
      ],
      0x375e71
    );
  }
  b.face(
    [p(-0.53, 0.35, 0.164), p(0.29, 0.35, 0.164), p(0.29, 0.35, -0.164), p(-0.53, 0.35, -0.164)],
    white
  );
  const tip = p(0.08, 2.28);
  b.stem(p(0.08, 0.12), tip, 0.018 * k, 0.009 * k, white);
  for (const a of [-1, 1]) b.stem(p(a, 0.22), tip, 0.005 * k, 0.004 * k, 0xa7b6b9, 3);
  b.stem(p(-0.82, 0.47), p(0.08, 0.47), 0.038 * k, 0.032 * k, 0x2c4569);
  if (sails) {
    b.face([p(0.04, 0.51), p(-0.81, 0.53), p(0.042, 2.22)], white);
    b.face([p(0.15, 0.42), p(0.87, 0.37), p(0.15, 1.93)], 0xf9efd9);
  }
}

function riverside(b: Batch, trees: Trees, height: Height, rand: Random, scale: number) {
  for (let i = 0; i < 1440; i++) {
    const d = rand() * 86 - 13,
      x = rand() * 112 - 56,
      y = height(x, d);
    if (y < 0.4) continue;
    trees.add(x, y - 0.39, -d, 2.77, (1.22 + rand() * 3.14) * scale, i % 2 ? 0x466438 : 0x707f3d);
  }
  for (let i = 0; i < 52; i++) {
    const d = rand() * 30 - 9,
      x = estuary(d) + 2.8 + rand() * 7;
    paperbark(b, trees, rand, x, height(x, d), d, 3.44 * scale);
  }
  // Lay planks along the full diagonal into the bank. Drive pairs of
  // piles through the deck and pick out the edge with a timber handrail.
  const platform = (i: number, side: number, y: number) =>
    v(14 - i * 0.243 + side * 0.272, y, -2.96 - i * 0.274 - side * 0.241);
  for (let i = 0; i < 36; i++) {
    b.face(
      [
        platform(i, -1, 0.57),
        platform(i, 1, 0.57),
        platform(i + 1, 1, 0.57),
        platform(i + 1, -1, 0.57),
      ],
      i % 2 ? 0xa38b74 : 0xb49c82
    );
    for (const sign of [-1, 1]) {
      b.face(
        [
          platform(i, sign, 0.57),
          platform(i, sign, 0.43),
          platform(i + 1, sign, 0.43),
          platform(i + 1, sign, 0.57),
        ],
        0x806446
      );
      if (i % 4 === 0) {
        b.stem(platform(i, sign, -0.17), platform(i, sign, 0.92), 0.048, 0.04, 0x624c39);
        b.stem(platform(i, sign, 0.91), platform(i + 4, sign, 0.91), 0.019, 0.019, 0xbda38a);
      }
    }
  }
  const z = -13.9;
  b.box(4, 0.54, z, 1.82, 0.12, 1.13, 0xb39a73);
  for (const x of [2.3, 3.55, 4.9, 5.71]) {
    for (const side of [-1, 1]) {
      b.box(x, -0.18, z + side * 1.07, 0.052, 1.25, 0.052, 0x77604b);
      b.box(x, 1.02, z + side * 1.07, 0.054, 0.16, 0.054, 0xffffff);
    }
  }
  b.box(4.49, 0.66, z, 1.04, 1.16, 0.82, 0xe8e2ce);
  for (const sign of [-1, 1]) {
    b.face(
      [
        v(3.19, 1.79, z + sign * 1.08),
        v(5.78, 1.79, z + sign * 1.08),
        v(5.78, 2.35, z),
        v(3.19, 2.35, z),
      ],
      0x446875
    );
    b.face(
      [
        v(4.49 + sign * 1.04, 1.8, z - 0.82),
        v(4.49 + sign * 1.04, 1.8, z + 0.82),
        v(4.49 + sign * 1.04, 2.34, z),
      ],
      0xe9e7d5
    );
    b.box(4.49 + sign * 0.54, 1.04, z + 0.83, 0.32, 0.49, 0.02, 0x204259);
  }
  for (let i = -7; i <= 7; i++) b.box(4.49 + i * 0.154, 1.78, z, 0.009, 0.02, 1.09, 0x46616e);
  for (const sign of [-1, 1]) {
    b.box(4.49 + sign * 0.54, 1.04, z + 0.86, 0.015, 0.49, 0.018, 0xfffceb);
    b.box(4.49 + sign * 0.54, 1.29, z + 0.86, 0.32, 0.021, 0.018, 0xfffceb);
    b.box(4.49 + sign * 0.54, 1, z + 0.861, 0.39, 0.048, 0.08, 0xf3ead2);
  }
  b.box(3.43, 0.66, z, 0.02, 0.96, 0.28, 0x255268);
  for (const [x, d, size, yaw] of [
    [-5.2, 3.4, 1.37, 0.54],
    [-1.57, 11, 0.96, -0.35],
    [1.93, 4.3, 0.71, 0.49],
    [-10, 8, 1.04, 0.44],
    [6, 20, 1.26, 0.21],
    [1.7, 26, 1.14, 1.23],
  ] as const)
    yacht(b, x, d, size, yaw, false);
  yacht(b, -3.5, 19, 1.23, 0.23, true);
}

function beach(b: Batch, trees: Trees, height: Height, rand: Random, scale: number) {
  for (let i = 0; i < 5200; i++) {
    const d = rand() * 77 - 14,
      x = rand() * 54 - 25,
      y = height(x, d);
    if (y < 0.57 || (d < 25 && x < shore(d) + 5.9)) continue;
    const h = (0.86 + rand() * 2.5) * scale;
    trees.add(x, y - 0.49, -d, h * 1.36, h, i % 3 ? 0x405e3a : 0x698132);
  }
  // Rough blocks of sandstone at the waterline.
  for (let i = 0; i < 375; i++) {
    const d = rand() * 21 + 19,
      x = shore(d) + (rand() - 0.44) * 6,
      y = height(x, d);
    if (y < -0.48 || y > 1.23) continue;
    const r = 0.17 + rand() * 0.83;
    const centre = v(x, y - 0.14, -d),
      top = v(x + 0.06, y + r * 0.56, -d);
    b.stem(centre, top, r, r * 0.72, i % 2 ? 0x584c41 : 0x82644b, 6);
    b.face(
      Array.from({ length: 6 }, (_, j) =>
        top.clone().add(v(-cos((j * PI) / 3) * r * 0.72, 0, sin((j * PI) / 3) * r * 0.72))
      ),
      0x927760
    );
  }
  // Layered crowns of hoop pines break up the headland silhouette.
  for (let i = 0; i < 94; i++) {
    const d = rand() * 25 + 24,
      x = rand() * 23 - 17,
      y = height(x, d);
    if (y < 1) continue;
    const h = (2.25 + rand() * 3.55) * scale;
    b.stem(v(x, y - 0.37, -d), v(x, y + h, -d), 0.084, 0.018, 0x695445);
    for (let j = 0; j < 8; j++) {
      const a = j / 8;
      trees.add(x, y + h * (0.32 + 0.69 * a), -d, h * (0.44 - 0.29 * a), 0.63, 0x254838);
    }
  }
  for (let i = 0; i < 28; i++) {
    const d = rand() * 30 - 9,
      x = shore(d) + 6.2 + rand() * 3;
    paperbark(b, trees, rand, x, height(x, d), d, 4.48 * scale);
  }
  for (let i = 0; i < 730; i++) {
    const d = rand() * 36 - 10,
      x = shore(d) + 4.83 + 0.42 * sin(d * 0.91) + rand() * 3.72;
    const y = height(x, d);
    trees.add(
      x,
      y - 0.13,
      -d,
      0.36 + rand() * 0.53,
      0.21 + rand() * 0.68,
      i % 2 ? 0x889438 : 0x56682a
    );
  }
  // Radial, folding leaves on forked pandanus trunks.
  for (const d of [-3.7, 3, 9, 13, 16]) {
    const x = shore(d) + 4.48 + 0.68 * sin(d),
      root = v(x, height(x, d) - 0.09, -d);
    const fork = root.clone().add(v(-0.49 + 0.44 * sin(d), 1.44 + 0.45 * cos(d), 0.11));
    b.stem(root, fork, 0.18, 0.116, 0x735236);
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4,
        end = fork.clone().add(v(cos(a) * 0.86, 0.34 + rand(), sin(a) * 0.86));
      b.stem(fork, end, 0.118, 0.068, 0x745836);
      b.stem(
        root.clone().add(v(0.55 * sin(a), -0.11, 0.55 * cos(a))),
        fork.clone().lerp(root, 0.57),
        0.058,
        0.043,
        0x855938
      );
      for (let k = 0; k < 42; k++) {
        const angle = k * 2.4,
          w = rand() * 0.75 + 0.56;
        const along = v(cos(angle), 0, sin(angle)),
          side = v(-sin(angle), 0, cos(angle));
        const rise = rand() * 1.25 + 0.11;
        const leaf = (t: number) =>
          end
            .clone()
            .addScaledVector(along, w * t)
            .add(v(0, w * (t * rise - t * t * 0.93), 0));
        for (let m = 0; m < 4; m++) {
          const edge = (i: number, s: number) =>
            leaf(i / 4).addScaledVector(side, 0.063 * (1 - i / 4) * s);
          b.face(
            [edge(m, -1), edge(m, 1), edge(m + 1, 1), edge(m + 1, -1)],
            k % 3 ? 0x607f28 : 0x95ab32
          );
        }
      }
    }
  }
}

export function noosa(s: Settings, b: Batch, trees: Trees, height: Height, rand: Random) {
  const scale = 0.64 + 0.36 * s.relief;
  if (s.landscape === 'everglades') wetland(b, trees, height, rand, scale);
  else if (s.landscape === 'river') riverside(b, trees, height, rand, scale);
  else beach(b, trees, height, rand, scale);
}
