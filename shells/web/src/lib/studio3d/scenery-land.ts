// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';

import { groundCover, terrainMaterial } from './scenery-surface.ts';
import { Batch, sceneryRandom, v } from './scenery-batch.ts';
import { brisbane, brisbaneHeight, facade } from './scenery-brisbane.ts';
import { noosa, noosaHeight } from './scenery-noosa.ts';
import { coastHeight, coastProps, mainBeachDeck } from './scenery-coast.ts';
import { isHighland, isCoast, isBrisbane, isHarbour, isOldTown } from './scenery-views.ts';
import { banks, stream } from './scenery-stream.ts';
import { highlands, conifers, alpineShelter } from './scenery-highlands.ts';
import { timpanogos, timpanogosHeight, timpanogosPaint } from './scenery-timpanogos.ts';
import { inland, inlandHeight, isInland } from './scenery-inland.ts';
import { harbour, harbourHeight, wheel } from './scenery-waterfront.ts';
import { oldTown, oldTownHeight } from './scenery-old-town.ts';
import { linuxcaffe, linuxcaffeHeight } from './scenery-linuxcaffe.ts';
import { calgary, calgaryHeight } from './scenery-calgary.ts';
import { berlaymont, berlaymontHeight } from './scenery-berlaymont.ts';
import { bayside, baysideHeight, isBayside } from './scenery-bayside.ts';
import { foliage } from './scenery-foliage.ts';
type Settings = NonNullable<StudioSceneV1['scenery']>;
const { sin, cos, abs, exp, max, PI } = Math;
const saturate = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = saturate(x);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export function buildLand(scene: THREE.Scene, settings: Settings, phase: { value: number }, sunDir?: THREE.Vector3) {
  const { landscape: kind, seed, relief } = settings;
  const town = isOldTown(kind);
  const rural = isInland(kind);
  const shore = isCoast(kind);
  const beach = kind === 'beach',
    ocean = kind === 'ocean',
    jungle = kind === 'jungle',
    city = isBrisbane(kind) || isHarbour(kind),
    coastal = kind === 'noosa' || kind === 'river' || kind === 'everglades',
    road = kind === 'road',
    cafe = kind === 'linuxcaffe',
    cal = kind === 'calgary',
    europe = kind === 'berlaymont',
    bay = isBayside(kind);
  const random = sceneryRandom(seed);
  if (kind === 'swell' || kind === 'aerial') return () => -10;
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
  const utah = kind === 'timpanogos';
  const alpine = utah
    ? timpanogosHeight(settings, noise)
    : isHighland(kind)
      ? highlands(settings, noise)
      : undefined;
  const bend = (d: number) => sin(d * 0.14) * 2.95 + sin(d * 0.062) * 3.6 + 2;
  const river = (d: number) => sin(0.12 * d) * 3.2 + sin(d * 0.32) * 0.6;
  const coast = (d: number) => 1 + sin(d * 0.17) * 2.8 + d * 0.13;
  const paving = (d: number) => 1.2 + 0.032 * d + 0.48 * sin(d * 0.18);
  function height(x: number, d: number) {
    if (alpine) return alpine(x, d);
    const range = Math.hypot(x, d),
      r = ridge(x, d),
      mountains = smooth((range - 26) / 62);
    const peaks = relief * mountains * (4 + r * r * 36);
    if (rural) return inlandHeight(kind, x, d, r, peaks, relief);
    if (shore) return coastHeight(kind, x, d, r, relief);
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
    if (town) return oldTownHeight(kind === 'nuremberg', x, d, r);
    if (cafe) return linuxcaffeHeight(x, d, r);
    if (cal) return calgaryHeight(x, d, r, relief);
    if (europe) return berlaymontHeight(x, d, r);
    if (bay) return baysideHeight(kind, x, d, r);
    if (isHarbour(kind)) return harbourHeight(kind === 'hong-kong', x, d, r, relief);
    if (city) return brisbaneHeight(x, d, r, peaks);
    if (coastal) return noosaHeight(kind, x, d, r, relief);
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
  const trees = foliage(road || (!!alpine && !utah), cover.add, natural, sunDir);
  const pines = cal || utah || kind === 'wynnum' ? foliage(true, cover.add, natural, sunDir) : undefined;
  const land = new Batch(),
    plants = new Batch(),
    lights = new Batch(),
    buildings = new Batch();
  // Denser near the lens, with the same mesh at preview and export sizes.
  const N = alpine ? 386 : shore || beach || ocean || kind === 'noosa' ? 266 : city ? 154 : 214,
    coord = (i: number, depth = false) => {
      const p = (2 * i) / N - 1;
      if (kind === 'glacier') {
        if (!depth) return 24 * p + 99 * p ** 3;
        // Most of the visible crevasses sit in the first twenty metres.
        // Spend the rear part of the grid on the ice below the camera.
        if (p < -0.78) return -10 + 470 * (p + 0.78);
        if (p < -0.04) return -10 + 27 * (p + 0.78);
        return 9.98 + (p + 0.04) * (46 + 49 * (p + 0.04));
      }
      if (utah) {
        // Two thirds of the rows cover the face and its foothills.
        if (!depth) return p * 62 + p ** 3 * 88;
        const u = (p + 1) / 2;
        return u < 0.04 ? -52 + 1000 * u : u < 0.3 ? -12 + (u - 0.04) * 184.6 : u < 0.92 ? 36 + (u - 0.3) * 117.7 : 109 + (u - 0.92) * 950;
      }
      if (alpine) {
        if (depth) return 27 + p * 75 + p ** 5 * 81;
        return p * 43 + p ** 3 * 101;
      }
      return p * 25 + p ** 3 * 145;
    };
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = coord(i),
        d = coord(j, true),
        h = height(x, d);
      const high = smooth((Math.hypot(x, d) - 40) / 35);
      let paint = 0x467345,
        brightness = 0.67 + 0.54 * noise(x * 0.7, d * 0.7);
      if (town) paint = 0x6c7946;
      else if (cafe) paint = d < 3.6 ? 0x5c7c41 : d <= 13.4 || (d > 13.4 && x >= -11.8 && x <= -5.6) ? 0x3f4144 : 0x99958c;
      else if (europe) paint = 0x66823f;
      else if (cal) paint = h > 16 ? 0xdde3ea : h > 9 ? 0x68727c : h < 1.2 ? 0xa59254 : 0xb59c5c;
      else if (bay) paint = kind === 'wynnum' && d < 3.6 ? 0x5d7e42 : h < 0.72 ? 0xead8b5 : 0x4b6e3f;
      else if (rural)
        paint = kind === 'stuart' ? 0xd86127 : kind === 'andalusia' ? 0xc59748 : 0x608439;
      else if (shore) paint = h < 0.8 ? 0xffdaa5 : kind === 'algarve' ? 0xc56d31 : 0x556e31;
      else if (kind === 'glacier') paint = h + 0.26 * d < 7.34 ? 0x549fbb : 0xd6ecfa;
      else if (utah) paint = timpanogosPaint(h, d);
      else if (alpine) paint = h > 12 && kind !== 'cradle' ? 0xefefef : h > 7 ? 0x6c665f : 0x819845;
      else if (city) paint = h > 4 ? 0x405a55 : h < 0.42 ? 0x776854 : 0x667b46;
      else if (coastal) paint = kind === 'everglades' ? 0x594731 : h < 0.67 ? 0xf5dcb0 : 0x536537;
      else if (high > 0.5 || ocean) paint = h > 17 ? 0x777d86 : 0x325c62;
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
      trees.add(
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
  for (
    let i = 0;
    i <
    (town || cafe || cal || europe || bay || rural || shore || alpine || coastal || city ? 0 : jungle ? 1550 : road ? 940 : 580);
    i++
  ) {
    const d = random() * 68 - 10,
      x = (random() - 0.5) * 84,
      y = height(x, d),
      gap = abs(x - bend(d));
    if (y < 0.3) continue;
    if (beach || ocean) {
      if (y > 1.5 && d > 14) trees.add(x, y - 0.66, -d, 1.65, 1.6, 0x427341);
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
      trees.add(x, y + size * 0.03, -d, size * 0.67, size * 1.18, green);
    } else {
      trees.add(x, y + size * 0.22, -d, size * 1.16, size, green);
      if (jungle)
        trees.add(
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
      trees.add(x, y - size * 0.47, -d, size * 1.45, size, i % 2 ? 0x4e793a : 0x637631);
    }
  }
  if (kind === 'country') {
    for (let i = 0; i < 42; i++) {
      const d = i * 1.25 - 5,
        x = sin(d * 0.15) * 5 - d * 0.23;
      const h = 1.6 + random() * 1.4;
      trees.add(x, height(x, d) - 0.15, -d, 1.1, h, 0x27563d);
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
  if (utah) timpanogos(plants, lights, trees, pines!, height, random, settings.light === 'blue' || settings.light === 'night');
  else if (alpine && kind !== 'glacier') conifers(trees, height, random, kind === 'swiss');
  if (kind === 'swiss') scene.add(stream(phase, seed, settings.light));
  if (kind === 'swiss' || kind === 'austria' || kind === 'cradle')
    banks(plants, height, random, kind !== 'swiss');
  if (shore) coastProps(kind, plants, trees, height, random, palm);
  if (rural) inland(kind, plants, trees, height, random);
  if (town) oldTown(settings, plants, lights, trees, random);
  if (cafe) linuxcaffe(scene, settings, plants, lights, trees, height, random);
  if (cal) calgary(scene, settings, plants, buildings, lights, trees, pines!, height, random);
  if (europe) berlaymont(scene, settings, plants, lights, trees, phase, random);
  if (bay) bayside(scene, settings, plants, lights, trees, pines, height, random);
  if (!town && !cafe && !cal && !europe && !bay && !rural && !shore && !alpine && !city && !coastal && !ocean) {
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
  if (isHarbour(kind)) harbour(settings, plants, buildings, lights, trees, random);
  if (kind === 'southbank') {
    wheel(plants, lights, settings.light === 'blue', -5.92, -12.3, 4.3);
    plants.box(-12.65, -0.39, -12.4, 10.65, 1.01, 3.3, 0x978672);
    plants.box(-12.65, 0.57, -12.4, 10.82, 0.16, 3.4, 0x99a666);
    for (let j = 0; j < 98; j++) {
      const x = -2.18 - random() * 18,
        z = -9.5 - random() * 1.16;
      trees.add(x, 0.61, z, 1.35, random() * 1.16 + 0.72, j % 6 ? 0x5d8932 : 0xe1448f);
      if (j % 4 === 0) plants.box(x, 0.71, -9.04, 0.029, 0.45, 0.034, 0xe2d4b6);
    }
    plants.box(-12.65, 1.13, -9.01, 10.82, 0.046, 0.037, 0xd9c7bd);
  }
  if (isBrisbane(kind)) brisbane(settings, plants, buildings, lights, trees, height, random);
  if (coastal) noosa(settings, plants, trees, height, random);

  const masonry = town || cafe || (rural && kind !== 'stuart');
  const sealed = road || kind === 'stuart' || cal;
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  // Local detail remains pinned to the surface through a camera move.
  mat.customProgramCacheKey = () => (sealed || europe ? kind : masonry ? 'masonry' : 'plants');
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
      // Smooth interpolated world-space grain avoids blocky integer-floor
      // checkerboard pixels on road markings, cliff walls, and masonry.
      vec3 gi=floor(ground*28.), gf=fract(ground*28.);
      gf=gf*gf*(3.-2.*gf);
      vec3 ga=fract((gi+vec3(0.,0.,0.))*.1031); ga+=dot(ga,ga.yzx+33.33);
      vec3 gb=fract((gi+vec3(1.,0.,0.))*.1031); gb+=dot(gb,gb.yzx+33.33);
      vec3 gc=fract((gi+vec3(0.,0.,1.))*.1031); gc+=dot(gc,gc.yzx+33.33);
      vec3 gd=fract((gi+vec3(1.,0.,1.))*.1031); gd+=dot(gd,gd.yzx+33.33);
      float n00=fract((ga.x+ga.y)*ga.z), n10=fract((gb.x+gb.y)*gb.z);
      float n01=fract((gc.x+gc.y)*gc.z), n11=fract((gd.x+gd.y)*gd.z);
      float dust=mix(mix(n00,n10,gf.x),mix(n01,n11,gf.x),gf.z);
      float macro=sin(ground.x*2.3+sin(ground.z*1.7))*.5+.5;
      float texel=length(fwidth(ground));
      float detailFade=1.-smoothstep(.02,.18,texel);
      diffuseColor.rgb*=1.+.22*(dust-.5)*detailFade+.07*(macro-.5);
      float bark=1.-smoothstep(.016,.14,texel);
      float ring=${europe ? '0.' : '1.'}*sin(ground.y*58.+sin(ground.x*11.)*1.6+ground.z*3.5);
      diffuseColor.rgb*=1.+bark*.095*ring*(1.-abs(normalize(cross(dFdx(ground),dFdy(ground))).y));
      ${
        masonry
          ? `
      vec2 block=vec2(ground.x+ground.z,ground.y)*vec2(3.2,7.);
      block.x+=mod(floor(block.y),2.)*.5;
      float joint=smoothstep(.41,.49,max(abs(fract(block.x)-.5),abs(fract(block.y)-.5)));
      float age=fract(sin(dot(floor(block),vec2(.173,19.33)))*152.91);
      float damp=1.-smoothstep(.0,.55,ground.y);
      diffuseColor.rgb*=1.+(.14*(age-.5)-.15*joint)*(1.-smoothstep(.041,.24,texel));
      diffuseColor.rgb*=1.-damp*vec3(.32,.26,.22);
      `
          : ''
      }
      float leaf=step(diffuseColor.r*1.06,diffuseColor.g);
      diffuseColor.rgb*=1.+leaf*.24;
      ${
        sealed
          ? `
      float asphalt=1.-step(.135,diffuseColor.r);
      float lane=abs(ground.x-${road ? '(-sin(ground.z*.14)*2.95-sin(ground.z*.062)*3.6+2.)' : cal ? '(-sin(ground.z*.045)*3.8-sin(ground.z*.019)*2.2)' : '0.'});
      float track=cos((lane-1.26)*6.5)*.5+.5;
      float aggregate=sin(ground.x*97.+ground.z*83.)*sin(ground.z*113.-ground.x*61.)*.5+.5;
      float wear=smoothstep(3.12,3.45,lane);
      diffuseColor.rgb*=1.+asphalt*(track*.16+.03*sin(lane*26.)*bark+(.5-dust)*bark*.24+(aggregate-.5)*.08*detailFade);
      ${kind === 'stuart' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.22,.11),asphalt*wear*.65);' : ''}
      `
          : ''
      }
    `
      );
  };
  if (alpine && natural) alpineShelter(land, N);
  const ground = land.mesh(natural ? terrainMaterial(kind, cover.shade, table) : mat);
  const surfaces = [ground];
  if (kind === 'main-beach') surfaces.push(mainBeachDeck(natural));
  if (natural && !plants.indices.length) mat.dispose();
  surfaces.push(trees.mesh());
  if (pines) surfaces.push(pines.mesh());
  if (plants.indices.length) surfaces.push(plants.mesh(mat));
  if (city || cal) surfaces.push(buildings.mesh(facade(settings.light)));
  if (city || town || cafe || cal || bay || utah || europe) {
    if (lights.indices.length)
      surfaces.push(lights.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
  }
  for (const mesh of surfaces) {
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
  }
  return height;
}
