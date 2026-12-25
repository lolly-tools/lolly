// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';

import { groundCover, terrainMaterial } from './scenery-surface.ts';
import { foliage } from './scenery-foliage.ts';
type Settings = NonNullable<StudioSceneV1['scenery']>;
const { sin, cos, abs, exp, max, PI } = Math;
const tau = PI * 2;
const saturate = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = saturate(x);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Batch small details as coloured triangles. No object, texture or draw call
// per leaf or building. The fixed loop counts bound the work at every seed.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  tint = new THREE.Color();
  vertex(x: number, y: number, z: number, color: number, gain = 1) {
    const c = this.tint.setHex(color);
    this.positions.push(x, y, z);
    this.colors.push(c.r * gain, c.g * gain, c.b * gain);
    return this.positions.length / 3 - 1;
  }
  face(points: THREE.Vector3[], color: number, gain = 1) {
    const first = this.positions.length / 3;
    for (const a of points) this.vertex(a.x, a.y, a.z, color, gain);
    for (let j = 2; j < points.length; j++) this.indices.push(first, first + j - 1, first + j);
  }
  // Tapered tubes angled in any direction, for trunks, stems and rails.
  stem(a: THREE.Vector3, b: THREE.Vector3, r: number, s: number, c: number, sides = 5) {
    const axis = b.clone().sub(a).normalize();
    const across = v(0, 0, 1).cross(axis).normalize();
    const along = axis.clone().cross(across);
    const first = this.positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const angle = (i * tau) / sides,
        off = across.clone().multiplyScalar(cos(angle)).addScaledVector(along, sin(angle));
      for (const [p, w] of [
        [a, r],
        [b, s],
      ] as const)
        this.vertex(p.x + off.x * w, p.y + off.y * w, p.z + off.z * w, c);
      const j = first + 2 * i,
        k = first + 2 * ((i + 1) % sides);
      this.indices.push(j, k, j + 1, k, k + 1, j + 1);
    }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    const corners = (level: number) => [
      v(x - w, level, z + d),
      v(x + w, level, z + d),
      v(x + w, level, z - d),
      v(x - w, level, z - d),
    ];
    const bottom = corners(y),
      top = corners(y + h);
    this.face(top, c);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face([bottom[i]!, bottom[j]!, top[j]!, top[i]!], c);
    }
  }
  mesh(material: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
}

export function buildLand(scene: THREE.Scene, settings: Settings) {
  const { landscape: kind, seed, relief } = settings;
  const beach = kind === 'beach',
    ocean = kind === 'ocean',
    jungle = kind === 'jungle',
    city = kind === 'city',
    road = kind === 'road';
  let state = seed;
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const table = Float32Array.from({ length: 65536 }, random);
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      w = smooth(y - j);
    const at = (a: number, b: number) => table[(a & 255) + ((b & 255) << 8)]!;
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), w);
  }
  function ridge(x: number, d: number) {
    return (
      noise(x * 0.038, d * 0.038) * 0.53 +
      noise(x * 0.096, d * 0.096) * 0.28 +
      noise(x * 0.22, d * 0.22) * 0.13 +
      noise(x * 0.6, d * 0.6) * 0.06
    );
  }
  const bend = (d: number) => sin(d * 0.14) * 2.95 + sin(d * 0.062) * 3.6 + 2;
  const river = (d: number) => sin(0.12 * d) * 3.2 + sin(d * 0.32) * 0.6;
  const coast = (d: number) => 1 + sin(d * 0.17) * 2.8 + d * 0.13;
  const paving = (d: number) => 1.2 + 0.032 * d + 0.48 * sin(d * 0.18);
  function height(x: number, d: number) {
    const range = Math.hypot(x, d),
      r = ridge(x, d),
      mountains = smooth((range - 26) / 62);
    const peaks = relief * mountains * (4 + r * r * 36);
    if (ocean || beach) {
      const island = (cx: number, cd: number, w: number) =>
        exp(-((x - cx) ** 2 + (d - cd) ** 2) / (w * w));
      const headland = 12 * island(23, 34, 11) + 20 * island(-34, 55, 14) + 13 * island(8, 84, 17);
      const sand = (x - coast(d)) * 0.155;
      return max(
        ocean ? -10 : sand + max(0, sand - 0.55) * r * 2.2,
        headland *
          (0.12 + r * 1.31 + 0.19 * noise(x * 0.29, d * 0.34) + 0.086 * noise(x * 0.77, d * 0.83)) *
          relief -
          1.8
      );
    }
    if (city) return range < 69 ? -2 : peaks * 0.62 - 4;
    if (jungle) {
      const bank = abs(x - river(d)) - 3.3;
      return bank * 0.32 + smooth(bank / 11) * r * 5 + peaks * 0.75 + (r - 0.5) * 1.3;
    }
    if (road) {
      const verge = abs(x - bend(d));
      return (
        paving(d) +
        (r - 0.46) * 1.3 * smooth((verge - 2.65) / 2) +
        smooth((verge - 3) / 20) * (r * r * 31 - 1.2) * relief +
        peaks
      );
    }
    return (
      relief *
        (0.9 + sin(x * 0.145 + d * 0.06) * 0.85 + sin(d * 0.21 + x * 0.052) * 0.68 + r * 3.8) +
      peaks * 0.76
    );
  }
  const cover = groundCover();
  const natural = settings.shading !== 'illustrated';
  const trees = city ? null : foliage(road, cover.add, natural);
  const land = new Batch(),
    plants = new Batch(),
    lights = new Batch(),
    buildings = new Batch();
  // Denser near the lens, with the same mesh at preview and export sizes.
  const N = beach || ocean ? 266 : 214,
    coord = (i: number) => {
      const p = (2 * i) / N - 1;
      return p * 25 + p ** 3 * 145;
    };
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = coord(i),
        d = coord(j),
        h = height(x, d);
      const high = smooth((Math.hypot(x, d) - 40) / 35);
      let paint = 0x467345,
        brightness = 0.67 + 0.54 * noise(x * 0.7, d * 0.7);
      if (high > 0.5 || ocean || city) paint = h > 17 ? 0x777d86 : 0x325c62;
      else if (beach) paint = h < 0.105 ? 0xbfa26f : h < 1.12 ? 0xffdc9d : 0x55753b;
      else if (jungle) paint = h < 0.28 ? 0x544331 : 0x2d5221;
      else if (road) paint = h > 6 ? 0x616555 : 0x84903e;
      else {
        const field = Math.floor((x + sin(0.16 * d) * 4 + d * 0.41) / 9);
        paint = [0x8d962e, 0xdbaa38, 0x819431, 0xbe7528, 0xc5ac4e, 0x89933e][
          ((field % 6) + 6) % 6
        ]!;
        brightness *= 0.94 + 0.06 * cos((x - 0.55 * d) * 7);
      }
      const a = land.vertex(x, h, -d, paint, brightness);
      if (i && j) land.indices.push(a - N - 2, a - N - 1, a, a - N - 2, a, a - 1);
    }

  function palm(x: number, d: number, h: number, lean: number) {
    const root = v(x, height(x, d) - 0.12, -d);
    cover.add(x, -d, 1.75, 0.44);
    cover.add(x, -d, 0.56, 0.86);
    let prev = root;
    for (let i = 1; i <= 8; i++) {
      const t = i / 8,
        top = root.clone().add(v(lean * t * (1.6 - 0.6 * t), t * h, t * t * 0.42));
      plants.stem(
        prev,
        top,
        h * (0.025 - 0.009 * t),
        h * (0.024 - 0.01 * t),
        i % 2 ? 0x806144 : 0x654832,
        7
      );
      prev = top;
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996 + seed,
        w = h * (0.34 + random() * 0.29),
        rise = 0.2 + 0.095 * (i % 6);
      const out = v(cos(a), 0, sin(a)),
        side = v(-sin(a), 0, cos(a));
      const color = [0x629c2a, 0x30622a, 0x93ad33, 0x205935][i % 4]!;
      function spine(t: number) {
        return prev
          .clone()
          .addScaledVector(out, t * w)
          .add(v(0, w * (rise * 2 * t - (rise + 0.5) * t * t), 0));
      }
      const steps = h > 4 ? 23 : 10;
      for (let k = 0; k < steps; k++) {
        const t = k / steps,
          l = spine(t),
          r = spine(t + 1 / steps),
          span = w * (0.025 + 0.14 * sin(PI * t) ** 0.66);
        for (const sideSign of [-1, 1]) {
          const tip = spine(t + 0.12).addScaledVector(side, sideSign * span);
          tip.y -= span * (0.53 + random() * 0.45);
          const edge = tip.clone().addScaledVector(out, (w * (0.3 + random() * 0.5)) / steps);
          plants.face([l, r, edge, tip], color, 0.85 + 0.3 * random());
        }
      }
    }
  }
  if (beach) {
    palm(4.5, 2, 5.4, -1.9);
    palm(6.2, 4.3, 4.85, 1.2);
    for (let i = 0; i < 13; i++) {
      const d = 9 + random() * 35;
      palm(coast(d) + 1.8 + random() * 3, d, 2.4 + random() * 3.2, random() * 3 - 2);
    }
    for (let i = 0; i < 48; i++) {
      const d = random() * 47 - 12;
      trees?.add(
        coast(d) + 6 + random() * 4,
        height(coast(d) + 6, d) - 0.38,
        -d,
        3.8,
        2.45,
        0x65a238
      );
    }
  }
  if (jungle) {
    for (let i = 0; i < 10; i++) {
      const d = random() * 25 - 5;
      palm(
        river(d) + (i % 2 ? 1 : -1) * (4.3 + random() * 2),
        d,
        3.6 + random() * 5,
        i % 2 ? -1.2 : 1.2
      );
    }
  }
  for (let i = 0; i < (jungle ? 1550 : road ? 940 : 580); i++) {
    const d = random() * 68 - 10,
      x = (random() - 0.5) * 84,
      y = height(x, d),
      gap = abs(x - bend(d));
    if (city || y < 0.3) continue;
    if (beach || ocean) {
      if (y > 1.5 && d > 14) trees?.add(x, y - 0.66, -d, 1.65, 1.6, 0x427341);
      continue;
    }
    if (road && gap < 3.97) continue;
    if (jungle && abs(x - river(d)) < 5.1) continue;
    if (!jungle && !road && (noise(x * 0.18, d * 0.2) < 0.6 || d < 4)) continue;
    const size = (0.47 + random()) * (jungle ? 5 : road ? 4 : 1.8);
    const green = jungle
      ? [0x154b36, 0x2c7533, 0x47782d, 0x103f32][i % 4]!
      : road
        ? 0x407456
        : 0x698338;
    plants.stem(
      v(x, y - 0.3, -d),
      v(x, y + (road ? 0.45 : 0.7) * size, -d),
      size * 0.018,
      size * 0.008,
      0x503629
    );
    if (road) {
      trees?.add(x, y + size * 0.03, -d, size * 0.67, size * 1.18, green);
    } else {
      trees?.add(x, y + size * 0.22, -d, size * 1.16, size, green);
      if (jungle)
        trees?.add(
          x + 0.28 * size,
          y + 0.11 * size,
          -d,
          size * 0.84,
          size * 0.72,
          i % 3 ? 0x509735 : 0x88aa3c
        );
    }
  }
  if (ocean || beach) {
    // Small overlapping crowns trace the headland instead of isolated trees.
    for (let i = 0; i < 5300; i++) {
      const d = random() * 84 + 14,
        x = random() * 99 - 54,
        y = height(x, d);
      if (y < 0.72 || (beach && x > coast(d) && d < 27)) continue;
      const size = 0.58 + random() * 1.41;
      trees?.add(x, y - size * 0.47, -d, size * 1.45, size, i % 2 ? 0x4e793a : 0x637631);
    }
  }
  if (kind === 'country') {
    for (let i = 0; i < 42; i++) {
      const d = i * 1.25 - 5,
        x = sin(d * 0.15) * 5 - d * 0.23;
      const h = 1.6 + random() * 1.4;
      trees?.add(x, height(x, d) - 0.15, -d, 1.1, h, 0x27563d);
    }
    for (const [x, d] of [
      [7, 14],
      [9.5, 16],
      [6, 18],
      [-14, 21],
    ] as const) {
      const z = -d,
        y = height(x, d),
        eaves = y + 1.13;
      cover.add(x, z, 2.46, 0.93);
      plants.box(x, y - 1, z, 1, 2.13, 0.68, 0xffe9bf);
      for (const k of [-1, 1]) {
        const u = x + k;
        plants.face(
          [v(u, eaves, z - 0.68), v(u, eaves, z + 0.68), v(u, eaves + 0.59, z)],
          0xffdfab
        );
        plants.face(
          [
            v(x - 1.18, eaves, z + k * 0.84),
            v(x + 1.18, eaves, z + k * 0.84),
            v(x + 1.18, eaves + 0.62, z),
            v(x - 1.18, eaves + 0.62, z),
          ],
          0xb24a26
        );
        plants.box(x + k * 0.62, y + 0.54, z + 0.69, 0.126, 0.32, 0.013, 0x244947);
      }
      plants.box(x, y - 0.19, z + 0.69, 0.18, 1, 0.018, 0x644331);
      plants.box(x + 0.59, eaves, z - 0.26, 0.12, 0.83, 0.1, 0xa4542d);
    }
  }
  if (road) {
    function strip(start: number, end: number, offset: number, w: number, y: number, c: number) {
      const p = (d: number, o: number) => v(bend(d) + o, paving(d) + y, -d);
      plants.face(
        [p(start, offset - w), p(start, offset + w), p(end, offset + w), p(end, offset - w)],
        c
      );
    }
    for (let i = 0; i < 360; i++) {
      const d = i * 0.22 - 15;
      strip(d, d + 0.22, 0, 2.75, 0.045, 0x555961);
      for (const side of [-1, 1]) {
        strip(d, d + 0.22, side * 2.47, 0.047, 0.052, 0xffffff);
        strip(d, d + 0.22, side * 0.076, 0.031, 0.052, 0xffc446);
        if (i % 18 === 0) {
          const x = bend(d) + side * 2.92;
          plants.box(x, paving(d), -d, 0.055, 0.78, 0.055, 0xffffff);
          plants.box(x, paving(d) + 0.59, -d, 0.059, 0.12, 0.06, 0x303642);
        }
      }
    }
  }
  if (!city && !ocean) {
    // Fine blades on the near banks, coarser scrub where they recede.
    for (let i = 0; i < 3000; i++) {
      const d = random() * 35 - 10;
      const sign = i % 2 ? 1 : -1;
      const x = beach
        ? coast(d) + 4 + random() * 6
        : jungle
          ? river(d) + sign * (3.4 + random() * 2.8)
          : road
            ? bend(d) + sign * (2.82 + random() * 5)
            : random() * 26 - 13;
      const y = height(x, d);
      if (y < 0) continue;
      const size =
        (0.1 + random() ** 1.45 * 0.82) * (beach ? 0.49 : jungle ? 0.9 : road ? 0.38 : 0.29);
      const col = beach ? 0x87a331 : jungle ? 0x4d832e : road ? 0x8a992f : 0xf8be41;
      cover.add(x, -d, size * 0.57 + 0.13, 0.52);
      for (let k = 0; k < 10; k++) {
        const u = x + random() * 0.16 - 0.08,
          z = -d + random() * 0.15;
        const spread = (random() - 0.5) * size,
          tip = y + size * (0.41 + 0.59 * random());
        const w = size * (jungle ? 0.047 : 0.023);
        plants.face(
          [v(u - w, y - 0.09, z), v(u + w, y - 0.09, z), v(u + spread, tip, z + size * 0.23)],
          col,
          0.37 + random() * 0.82
        );
      }
    }
  }
  if (city) {
    plants.box(0, -2, -30, 95, 2.65, 5, 0x273040);
    for (let i = 0; i < 185; i++) {
      const row = Math.floor(i / 37),
        x = ((i % 37) - 18) * 4.1,
        z = -28 - row * 4.7;
      const h =
        (1.1 + random() ** 2 * (row ? 13 : 6) + exp(-(((x - 9) / 8) ** 2)) * random() * 15) *
        relief;
      const c = [0x6d8293, 0x273946, 0x8493ac, 0x455463][i % 4]!;
      buildings.box(x, 0, z, 1.16 + random() * 0.7, h, 1.92, c);
      buildings.box(x, h, z, 0.89, 0.42, 1.45, 0x26313e);
      if (i % 8 === 0) {
        buildings.box(x, h + 0.3, z, 0.72, 1.61, 1.19, c);
        plants.stem(v(x, h + 1.8, z), v(x, h + 4.6, z), 0.119, 0.012, 0x324756);
        lights.box(x, h + 4.6, z, 0.041, 0.048, 0.041, 0xff6521);
      }
      if (i % 5 === 0) plants.stem(v(x, h, z), v(x, h + 1.8, z), 0.032, 0.015, 0x1e3038);
    }
    // A suspended crossing in front of the waterfront.
    plants.box(0, 1.85, -15, 60, 0.26, 0.91, 0x463431);
    for (const x of [-14, 13]) {
      for (const z of [-14.3, -15.7]) plants.box(x, -1, z, 0.23, 10, 0.2, 0x8e4c36);
      plants.box(x, 7.8, -15, 0.26, 0.4, 0.9, 0x85422a);
    }
    for (let i = 0; i < 99; i++) {
      const x = i * 0.64 - 32;
      const cable = (u: number) =>
        v(u, 2.74 + 6 * (abs(((u + 41) % 27) - 13.5) / 13.5) ** 2, -14.3);
      plants.stem(cable(x), cable(x + 0.64), 0.05, 0.05, 0x60352c);
      plants.stem(v(x, 2, -14.3), cable(x), 0.014, 0.014, 0x302833);
      lights.box(x, 2.18, -14.08, 0.07, 0.04, 0.05, 0xffb051);
      if (i % 3 === 0) {
        plants.stem(v(x, 2, -14.2), v(x, 2.8, -14.2), 0.019, 0.016, 0x524339);
        lights.box(x, 2.8, -14.18, 0.12, 0.045, 0.07, 0xffdb92);
      }
    }
  }

  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  // Local detail remains pinned to the surface through a camera move.
  mat.customProgramCacheKey = () => (road ? 'asphalt' : 'plants');
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 ground;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ground=position;'
      );
    shader.fragmentShader =
      'varying vec3 ground;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 q=fract(floor(ground*42.)*.1031);
      q+=dot(q,q.yzx+33.33);
      float dust=fract((q.x+q.y)*q.z);
      float texel=length(fwidth(ground));
      diffuseColor.rgb*=1.+.68*(dust-.5)*(1.-smoothstep(.012,.06,texel));
      float bark=1.-smoothstep(.016,.12,texel);
      float ring=sin(ground.y*73.+sin(ground.x*12.)*1.6+ground.z*4.);
      diffuseColor.rgb*=1.+bark*.125*ring*(1.-abs(normalize(cross(dFdx(ground),dFdy(ground))).y));
      float leaf=step(diffuseColor.r*1.06,diffuseColor.g);
      diffuseColor.rgb*=1.+leaf*.39;
      ${
        road
          ? `
      float asphalt=1.-step(.135,diffuseColor.r);
      float lane=abs(ground.x-(-sin(ground.z*.14)*2.95-sin(ground.z*.062)*3.6+2.));
      float track=cos((lane-1.26)*6.5)*.5+.5;
      diffuseColor.rgb*=1.+asphalt*(track*.18+.048*sin(lane*31.)*bark+(.5-dust)*bark*.48);
      `
          : ''
      }
    `
      );
  };
  const ground = land.mesh(natural ? terrainMaterial(kind, cover.shade, table) : mat);
  const surfaces = [ground];
  if (natural && !plants.indices.length) mat.dispose();
  if (trees) surfaces.push(trees.mesh());
  if (plants.indices.length) surfaces.push(plants.mesh(mat));
  if (city) {
    const glass = mat.clone();
    glass.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 pos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n pos=position;'
        );
      shader.fragmentShader =
        'varying vec3 pos;\n' +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        vec2 coord=vec2((pos.x+pos.z)*4.1,pos.y*3.);
        vec2 edge=abs(fract(coord)-.5);
        vec2 windowMask=1.-smoothstep(vec2(.21,.1),vec2(.32,.21)+min(fwidth(coord),vec2(.18)),edge);
        float pane=windowMask.x*windowMask.y;
        float lit=fract(sin(dot(floor(coord),vec2(.673,91.27)))*342.7);
        diffuseColor.rgb*=.57+.65*pane;
        totalEmissiveRadiance+=vec3(.044,.078,.14)*smoothstep(0.,16.,pos.y)*(.8+.2*sin(pos.x*9.));
        totalEmissiveRadiance+=pane*step(${settings.light === 'day' ? '.985' : '.79'},lit)*vec3(1.6,.83,.26);
      `
        );
    };
    surfaces.push(
      buildings.mesh(glass),
      lights.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }))
    );
  }
  for (const mesh of surfaces) {
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
  }
  return height;
}
