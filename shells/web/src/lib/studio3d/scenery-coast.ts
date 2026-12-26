// SPDX-License-Identifier: MPL-2.0
import { Batch, v } from './scenery-batch.ts';
import * as THREE from 'three';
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
      return [-2.45, 0.204, -0.0068, 0.211];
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
  if (k === 'main-beach') {
    // Level promenade, sand almost flush with its edge, then a shallow
    // intertidal shelf. Leave the headland independent of the promenade.
    const bank = x - path(d);
    const sand =
      min(0.59, u * 0.159 + max(0, bank + 2.35) * 0.18) +
      min(1, max(0, u * 0.9)) * (r - 0.5) * 0.095;
    const rise = max(0, bank - 1.77) * (0.22 + 0.35 * r) * scale;
    const bluff = exp(-(((x + 12) / 18) ** 2 + ((d - 47) / 8) ** 2));
    return max(min(sand + rise, (46 - d) * 0.31), bluff * (3.8 + 6 * r) * scale - 1.34);
  }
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
    // Continuous lofted limestone arch replaces stepped cylinder discs.
    const archSteps = 28,
      ringSides = 16;
    for (let i = 0; i <= archSteps; i++) {
      const t = i / archSteps;
      const cx = -7.8 + 7.2 * t;
      const cy = 4.65 + 1.85 * sin(t * PI);
      const cz = -15.05 - 0.9 * t;
      const radY = 1.05 + 0.35 * (1 - sin(t * PI)) + 0.14 * sin(t * 9);
      const radZ = 1.25 + 0.25 * cos(t * 5);
      for (let j = 0; j <= ringSides; j++) {
        const a = (j / ringSides) * 2 * PI;
        const n = 0.08 * sin(a * 4 + t * 11) + 0.06 * cos(a * 7 - t * 6);
        const vy = cy + sin(a) * radY * (1 + n);
        const vz = cz + cos(a) * radZ * (1 + n);
        const strata = Math.floor(vy * 2.5) % 4 === 0 ? 0xc0723b : 0xde914d;
        const f = b.vertex(cx, vy, vz, strata, 0.85 + 0.22 * (0.5 + 0.5 * sin(vy * 6.5 + t * 4)));
        if (i && j) {
          const stride = ringSides + 1;
          b.indices.push(f - stride - 1, f - stride, f, f - stride - 1, f, f - 1);
        }
      }
    }
    // Grounded, capped limestone boulders tucked along the base of the cliff.
    for (let i = 0; i < 42; i++) {
      const d = rand() * 52 - 6;
      const x = edge(k, d) + 2.8 + rand() * 1.1;
      const by = height(x, d);
      if (by > 2.2) continue;
      const r = 0.22 + rand() * 0.52;
      const h = r * (0.55 + rand() * 0.35);
      const col = i % 2 ? 0x9b623b : 0xbd814f;
      const sides = 7;
      const topR = r * 0.68;
      b.stem(v(x, by - 0.14, -d), v(x, by + h, -d), r, topR, col, sides);
      b.face(
        Array.from({ length: sides }, (_, j) => {
          const a = (j * 2 * PI) / sides;
          return v(x + cos(a) * topR, by + h, -d + sin(a) * topR);
        }),
        col,
        1.08
      );
    }
  }
  for (let i = 0; i < 850; i++) {
    const d = rand() * 75 - 12,
      x = (sun ? -1 : 1) * (edge(k, d) + 3.8 + rand() * 16),
      y = height(x, d);
    if (y < 0.45 || (k === 'nightcliff' && d < 6) || (k === 'main-beach' && x < path(d) + 2.47))
      continue;
    // Keep shrubs off steep vertical Algarve limestone cliff faces.
    if (k === 'algarve' && y < 7.8) continue;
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
    pandanusGrove(b, height, rand);
    for (let i = 0; i < 670; i++) {
      const d = rand() * 14 + 38,
        x = rand() * 40 - 30,
        y = height(x, d);
      if (y > 0.32) trees.add(x, y - 0.36, -d, 2, 1.8, 0x536938);
    }
    for (const d of [8, 24]) {
      const x = edge(k, d) + 0.73,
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
    // Windblown pandanus leaf litter where the timber meets the sand.
    for (let j = 0; j < 92; j++) {
      const d = rand() * 25 - 10,
        x = path(d) - 1.54 - rand() ** 3 * 0.82;
      const y = height(x, d) + 0.016;
      const theta = rand() * PI * 2,
        l = 0.03 + rand() * 0.109;
      const tip = (t: number, w: number) =>
        v(
          x + l * cos(theta) * t - w * sin(theta),
          y + 0.012 * (1 - t * t),
          -d + l * sin(theta) * t + w * cos(theta)
        );
      b.face(
        [tip(-1, 0), tip(0.16, -0.021), tip(1, 0), tip(0.19, 0.016)],
        j % 3 ? 0x946535 : 0x646131
      );
    }
    for (let i = 0; i < 7; i++) {
      const d = 3.42 + i * 4.41 + rand() * 1.38,
        x = path(d) - 2.36 - rand() * 1.24,
        y = height(x, d);
      b.box(x, y - 0.04, -d, 0.022, 1.39, 0.022, 0xfdf6e3);
      for (let j = 0; j < 12; j++) {
        const rib = (a: number) =>
          v(x + 0.72 * cos((PI * a) / 6), y + 1.2, -d + 0.72 * sin((PI * a) / 6));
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
// The Hastings Street path runs along the beach at sand level.
// Continuous timber edges avoid gaps as the deck follows the curve.
const path = (d: number) => 1.22 + 0.152 * (d + 7) + 0.18 * sin(0.25 * d);
export function mainBeachDeck(natural: boolean) {
  const deck = new Batch();
  const width = 1.57,
    pitch = 0.146;
  const at = (d: number, side: number, y: number) => v(path(d) + side * width, y, -d);
  const uv: number[] = [];
  for (let i = 0; i < 312; i++) {
    const a = i * pitch - 14,
      b = a + pitch;
    const colour = [0xd5bd99, 0xded0b4, 0xd0bc9f, 0xe1cfb1, 0xcbb595, 0xdac6a4, 0xcab695][
      Math.floor(31 * sin(i * 3.7) + 35) % 7
    ]!;
    deck.face([at(a, -1, 0.65), at(a, 1, 0.65), at(b, 1, 0.65), at(b, -1, 0.65)], colour);
    uv.push(0, i, 1, i, 1, i + 1, 0, i + 1);
    for (const sign of [-1, 1]) {
      deck.face(
        [at(a, sign, 0.65), at(b, sign, 0.65), at(b, sign, 0.49), at(a, sign, 0.49)],
        0xb89f7c
      );
      uv.push(0, i, 0, i + 1, 0.04, i + 1, 0.04, i);
    }
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (natural)
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec2 plank;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n plank=uv;'
        );
      shader.fragmentShader =
        'varying vec2 plank;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float board=floor(plank.y), t=fract(plank.y);
      float footprint=max(.001,fwidth(plank.y));
      float edge=min(t,1.-t);
      float join=(1.-smoothstep(0.,.018+footprint*.6,edge))*.062/(.062+footprint);
      float fibre=t*67.+board*23.+sin(plank.x*7.+board)*1.8;
      float grain=sin(fibre)+.57*sin(fibre*2.16)+.39*cos(fibre*4.39);
      float warp=plank.x*9.+board;
      float ray=t*18.+sin(warp)+.7*sin(warp*.68)+.45*sin(fibre);
      float grainLine=sin(ray)+.65*cos(ray*1.86)+.39*sin(warp*4.87);
      float patina=(1.-smoothstep(.05,.24,footprint))*grainLine;
      float screw=length(vec2((min(plank.x,1.-plank.x)-.037)*21.5,t-.5));
      float head=1.-smoothstep(.021,.048+footprint*.5,screw);
      diffuseColor.rgb*=.82-1.21*join+.055*patina+(grain*.045-head*.61)*(1.-smoothstep(.03,.12,footprint));
    `
        );
    };
  const mesh = deck.mesh(mat);
  mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return mesh;
}

function pandanusGrove(b: Batch, height: Field, rand: () => number) {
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
  pandanus(3.62, -6.28, 3.36, -2.49);
  pandanus(4.71, -2.6, 4.26, -3.8);
  pandanus(5.38, 3.8, 4.07, -1.95);
  pandanus(7.4, 13.6, 4.86, -1.45);
}
