// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';
import type { foliage } from './scenery-foliage.ts';
import { type Batch, v } from './scenery-batch.ts';

type Settings = NonNullable<StudioSceneV1['scenery']>;
const { sin, cos, min, max, abs, PI } = Math;
const quay = (x: number) => 37 + 8 * sin(x * 0.068) + 0.009 * x * x;
const bank = (d: number, side: number) =>
  side === 1
    ? 10.5 + 4.9 * sin(0.102 * d - 0.28) + max(0, d - 24) * 1.3
    : -12.4 - 3.4 * cos(d * 0.16) - max(0, d - 17) * 1.35;

export function brisbaneHeight(x: number, d: number, r: number, peaks: number) {
  const bluff = max(x - bank(d, 1), bank(d, -1) - x);
  const waterfront = d - quay(x);
  if (waterfront > 0) return 0.66 + min(1.1, waterfront * 0.045) + peaks * 0.16;
  return max(
    -2,
    min(0.63, waterfront * 1.3),
    min(bluff * 1.4, 0.61) + min(4, max(0, bluff - 2.8)) * (0.63 + r * 0.5) + peaks * 0.25
  );
}

// Scaled interpretation of the Story Bridge. Each pair of cantilever arms
// bears on a concrete pier. The two webs are connected above the roadway.
function crossing(steel: Batch, lights: Batch, dusk: boolean, random: () => number) {
  const deck = 3.25;
  const at = (x: number, y: number, side: number) => v(x, y, -15.8 - x * 0.56 + side * 0.73);
  const grey = 0x838d90,
    edge = 0xb6c4c4,
    dark = 0x48555c;
  function beam(a: THREE.Vector3, b: THREE.Vector3, r: number, c = grey) {
    steel.stem(a, b, r, r, c, 4);
  }
  const top = (x: number) => {
    const u = abs(x);
    return (
      deck +
      0.64 +
      (u < 7 ? 2.68 * max(0, (u - 1.4) / 5.6) ** 1.42 : 2.68 * max(0, 1 - (u - 7) / 7) ** 1.3)
    );
  };
  for (const sign of [-1, 1]) {
    for (const offset of [7, 14, 17, 20]) {
      const x = offset * sign,
        z = at(x, 0, 0).z;
      steel.box(x, -0.2, z, 0.37, 0.68, 0.98, 0x605c55);
      steel.box(x, 0.48, z, 0.29, deck - 0.58, 0.84, 0xaea08a);
      steel.box(x, deck - 0.46, z, 0.37, 0.26, 0.98, 0xe0d5b8);
    }
  }
  for (let i = -30; i < 30; i++) {
    const x = i * 0.7,
      u = x + 0.7;
    steel.face([at(x, deck, -1), at(x, deck, 1), at(u, deck, 1), at(u, deck, -1)], 0x545557);
    for (const sign of [-1, 1]) {
      const p = (a: number, y: number) => at(a, y, sign);
      const base = deck - 0.24;
      steel.face([p(x, base), p(u, base), p(u, deck), p(x, deck)], dark);
      beam(p(x, deck + 0.079), p(u, deck + 0.079), 0.024, edge);
      beam(p(x, deck - 0.19), p(u, deck - 0.19), 0.036, grey);
      if (i >= -20 && i < 20) {
        beam(p(x, top(x)), p(u, top(u)), 0.061, edge);
        beam(p(x, base), p(x, top(x)), abs(i) === 10 ? 0.084 : 0.033);
        if (i % 2) beam(p(x, base), p(u, top(u)), 0.037);
        else beam(p(x, top(x)), p(u, base), 0.037);
        if (abs(i) >= 7 && abs(i) <= 13) {
          if (i % 2) beam(p(x, top(x)), p(u, base), 0.026);
          else beam(p(x, base), p(u, top(u)), 0.026);
        }
      }
      if (i % 3 === 0) {
        beam(p(x, deck), p(x, deck + 0.38), 0.011);
        beam(p(x, deck + 0.38), at(x, deck + 0.41, sign * 0.79), 0.013);
        if (dusk)
          lights.box(x, deck + 0.385, p(x, 0).z - sign * 0.15, 0.044, 0.025, 0.023, 0xffca70);
      }
    }
    if (i >= -20 && i < 20) {
      beam(at(x, top(x), 1), at(x, top(x), -1), 0.039);
      beam(at(x, top(x), -1), at(u, top(u), 1), 0.024);
      beam(at(x, top(x), 1), at(u, top(u), -1), 0.024);
      if (dusk) lights.box(x, top(x), at(x, 0, 1).z, 0.028, 0.04, 0.041, 0xae8aff);
    }
    if (random() < 0.66) {
      const z = at(x, 0, random() * 0.99 - 0.5).z;
      steel.box(x, deck, z, 0.13, 0.081, 0.061, i % 3 ? 0xe6ebea : 0x566275);
    }
  }
}

// Chamfered corners, tapered crowns, glass fins and projecting slab edges
// give the riverfront a different silhouette from each camera position.
export function tower(
  glass: Batch,
  trim: Batch,
  x: number,
  d: number,
  w: number,
  h: number,
  style: number,
  rand: () => number
) {
  const rounded = style === 1 || style === 4;
  const steps = rounded ? 16 : 8;
  const angle = rand() * 0.79 - 0.395;
  const radius = w * (0.67 + rand() * 0.39);
  const paint = [0x2f6774, 0x3a6379, 0x6c706e, 0xaaa698, 0x152832, 0x917762][style]!;
  const ring = (y: number, k: number) =>
    Array.from({ length: steps }, (_, i) => {
      const t = ((i + 0.5) * 2 * PI) / steps;
      const u = rounded ? cos(t) : THREE.MathUtils.clamp(cos(t) * 1.68, -1, 1);
      const a = rounded ? sin(t) : THREE.MathUtils.clamp(sin(t) * 1.68, -1, 1);
      return v(
        x + k * (w * u * cos(angle) - radius * a * sin(angle)),
        y,
        -d + k * (w * u * sin(angle) + radius * a * cos(angle))
      );
    });
  const bottom = ring(0.25, 1),
    roof = ring(h, style === 4 ? 0.73 : 1);
  const shell = (b: THREE.Vector3[], t: THREE.Vector3[], batch: Batch, col: number) => {
    for (let i = 0; i < steps; i++) {
      const j = (i + 1) % steps;
      batch.face([b[i]!, t[i]!, t[j]!, b[j]!], col);
    }
    batch.face(t.slice().reverse(), col);
  };
  shell(bottom, roof, glass, paint);
  if (style === 2 || style === 0 || style === 4) {
    for (let i = 0; i < steps; i += style === 4 ? 2 : 1)
      trim.stem(bottom[i]!, roof[i]!, 0.036, 0.045, 0xd3e1e0, 4);
  }
  if (style === 3 || style === 1) {
    for (let y = 2.4; y < h; y += style === 3 ? 0.48 : 1.46) {
      shell(ring(y, 1.045), ring(y + 0.059, 1.045), trim, 0xcad0cf);
    }
  }
  const cap = 0.12 + rand() * 0.38;
  if (style === 1 || style === 5) {
    shell(ring(h - 0.05, 0.86), ring(h + cap, 0.86), trim, 0x667575);
  } else if (style === 3 || h < 12) {
    trim.box(x, h, -d, w * 0.49, cap, radius * 0.44, 0x697880);
  }
  if (h > 12 && style % 2 === 0) {
    shell(ring(h - 0.1, 0.69), ring(h + 1.34, 0.61), glass, paint);
    trim.stem(v(x, h + 1.28, -d), v(x, h + 2.44, -d), 0.041, 0.012, 0xcad6dc);
  }
}

export function brisbane(
  settings: Settings,
  solid: Batch,
  glass: Batch,
  lamps: Batch,
  trees: ReturnType<typeof foliage>,
  height: (x: number, d: number) => number,
  rand: () => number
) {
  const dusk = settings.light === 'blue' || settings.light === 'night';
  if (settings.landscape === 'city') crossing(solid, lamps, dusk, rand);
  const scale = 0.49 + 0.51 * settings.relief;
  // High points of the skyline hold their place when the seed changes.
  const core = [
    [-16, 46, 1.8, 10, 3],
    [-12, 48, 1.55, 15, 2],
    [-9, 41, 1.45, 8, 3],
    [-6, 51, 2.36, 19, 1],
    [-2, 47, 1.67, 13, 0],
    [1, 56, 1.95, 24, 4],
    [3, 45, 2.33, 11, 1],
    [6.8, 51, 1.72, 17, 5],
    [10.6, 54, 1.49, 21, 2],
    [14, 50, 1.72, 12, 1],
    [17, 58, 2.16, 16, 4],
    [20, 50, 1.33, 9, 3],
  ] as const;
  for (const [x, d, w, h, k] of core) tower(glass, solid, x, d, w, h * scale, k, rand);
  for (let i = 0; i < 125; i++) {
    const x = ((i % 25) - 12) * 4.5 + rand() * 1.2;
    const d = 60 + Math.floor(i / 25) * 5 + rand();
    const h =
      (1.2 + rand() ** 2 * 14 * Math.exp((-x * x) / 520) + 4 * Math.exp((-x * x) / 206)) * scale;
    tower(glass, solid, x, d, 1.26 + rand() * 0.68, h, i % 6, rand);
  }
  for (let i = -15; i <= 15; i++) {
    const x = i * 3.27,
      d = quay(x);
    tower(glass, solid, x, d + 2.3, 1.44, 2.6 + rand() * 4.2, i % 2 ? 3 : 0, rand);
    solid.box(x, 0.19, -d, 1.69, 0.56, 1.01, 0x988a78);
    for (let j = 0; j < 6; j++)
      trees.add(
        x + rand() * 3 - 1.5,
        0.61,
        -d + rand(),
        0.68 + rand() * 0.86,
        0.8 + rand() * 0.9,
        0x618042
      );
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 720; i++) {
      const d = rand() * 60 - 14,
        x = bank(d, side) + side * (0.38 + rand() * 10);
      if (abs(d - 15.8 - x * 0.56) < 1.65) continue;
      const h = height(x, d);
      if (side === 1 && d > 5 && d < 22 && x < bank(d, side) + 3) continue;
      trees.add(
        x,
        h - 0.27,
        -d,
        1.33 + rand() * 2,
        1.1 + rand() * 1.94,
        i % 2 ? 0x42613d : 0x718838
      );
    }
    for (let i = 0; i < 18; i++) {
      const d = i * 3.1 - 11,
        x = bank(d, side) + side * (6.35 + rand() * 2);
      if (abs(d - 15.8 - x * 0.56) < 2.6) continue;
      tower(glass, solid, x, d, 1.17, 5.3 + rand() ** 2 * 6.7, 3, rand);
    }
  }
  // Wharves, sawtooth roofs and riverside boardwalk.
  for (let i = 0; i < 8; i++) {
    const d = 5 + i * 2.08,
      x = bank(d, 1) + 0.51;
    solid.box(x, -0.25, -d, 1.78, 0.86, 1.18, 0x77604a);
    solid.box(x, 0.58, -d, 1.82, 0.053, 1.13, 0xaa9781);
    solid.box(x - 1.7, 0.829, -d, 0.014, 0.017, 1.06, 0xb7c5be);
    for (let j = -3; j <= 3; j++) {
      solid.box(x - 1.7, 0.6, -d + j * 0.33, 0.013, 0.24, 0.013, 0xb7c5be);
      solid.box(x - 0.698, 0.661, -d + j * 0.27, 0.037, 0.686, 0.018, 0x676458);
      solid.box(x + 0.314, 1.846, -d + j * 0.27, 0.042, 0.028, 0.034, 0x86887b);
    }
    solid.face(
      [v(x - 0.637, 1.362, -d - 0.92), v(x - 0.637, 1.362, -d + 0.92), v(x - 0.637, 1.85, -d)],
      0x934733
    );
    solid.box(x + 0.41, 0.58, -d, 1.03, 0.79, 0.92, 0xa56d4b);
    for (const sign of [-1, 1]) {
      const z = -d + sign * 1.04;
      solid.face(
        [v(x - 0.79, 1.38, z), v(x + 1.64, 1.38, z), v(x + 1.64, 1.85, -d), v(x - 0.79, 1.85, -d)],
        0x9da9aa
      );
      solid.box(x - 0.63, 0.74, -d + 0.42 * sign, 0.031, 0.59, 0.38, 0x253843);
    }
    for (const z of [-d - 0.8, -d + 0.8]) solid.box(x - 1.68, -0.12, z, 0.066, 1, 0.07, 0x55402f);
  }
  if (settings.landscape === 'riverside') {
    for (let i = 0; i < 8; i++) {
      const x = i * 3.29 - 17,
        d = quay(x);
      tower(glass, solid, x, d - 2.4, 1.5, 7.4 + rand() * 7, i % 3, rand);
    }
    for (let i = 0; i < 20; i++) {
      const d = i * 1.25 - 10,
        x = 4.7 + 0.16 * d;
      solid.box(x, 0.27, -d, 0.85, 0.42, 0.68, 0x947452);
      solid.box(x - 0.8, 0.71, -d, 0.027, 0.57, 0.027, 0xaaa69b);
      solid.stem(v(x - 0.8, 1.28, -d), v(x - 0.6, 1.28, -d - 1.25), 0.03, 0.03, 0xf2e8d3);
      solid.box(x - 0.79, -0.2, -d, 0.084, 0.8, 0.084, 0x59453a);
    }
  }
  // A twin-hulled commuter ferry, with a blue belt and glazed cabin.
  const fx = -2.63,
    fz = -7.8;
  for (const a of [-1, 1]) {
    const z = fz + a * 0.242;
    solid.box(fx, -0.056, z, 0.97, 0.18, 0.082, 0x123158);
    solid.box(fx, 0.072, z, 0.99, 0.039, 0.084, 0x0182ad);
    solid.box(fx - 0.81, 0.48, z, 0.054, 0.145, 0.05, 0x174064);
    solid.face([v(fx + 0.97, 0.019, z), v(fx + 0.97, 0.136, z), v(fx + 1.32, 0.208, z)], 0xe8edeb);
  }
  solid.box(fx, 0.12, fz, 1.06, 0.08, 0.32, 0xefeeee);
  solid.box(fx, 0.19, fz, 0.81, 0.081, 0.29, 0x1667a6);
  solid.box(fx, 0.27, fz, 0.74, 0.16, 0.27, 0x162e40);
  solid.box(fx, 0.43, fz, 0.89, 0.038, 0.32, 0xf8f7f5);
  solid.box(fx + 0.32, 0.46, fz, 0.24, 0.14, 0.23, 0x203749);
  solid.box(fx + 0.32, 0.6, fz, 0.27, 0.041, 0.25, 0xf1ffff);
  solid.box(fx + 0.1, 0.632, fz, 0.015, 0.23, 0.015, 0x193443);
  solid.box(fx + 0.15, 0.789, fz, 0.084, 0.022, 0.025, 0xfafafa);
  solid.box(fx - 0.31, 0.465, fz, 0.24, 0.049, 0.16, 0x30506d);
  for (let i = -4; i <= 4; i++)
    solid.box(fx + i * 0.16, 0.269, fz + 0.27, 0.012, 0.16, 0.02, 0xeeeeee);
}

export function facade(light: Settings['light']) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'riverglass-' + light;
  mat.onBeforeCompile = (shader) => {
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
      vec3 ray=normalize(pos-cameraPosition);
      vec3 N=normalize(cross(dFdx(pos),dFdy(pos)));
      vec3 reflected=reflect(ray,N);
      vec2 coord=vec2((pos.x+pos.z)*5.4,pos.y*3.04);
      vec2 cell=floor(coord);
      vec2 edge=abs(fract(coord)-.5);
      vec2 aa=clamp(fwidth(coord)*.46,.01,.37);
      vec2 mask=1.-smoothstep(vec2(.45,.362)-aa,vec2(.45,.362)+aa,edge);
      // Converge to mean window coverage when floors become subpixel.
      vec2 detail=1.-smoothstep(vec2(.52),vec2(1.1),fwidth(coord));
      mask=mix(vec2(.9,.724),mask,detail);
      float pane=mask.x*mask.y;
      float blinds=fract(sin(dot(cell,vec2(.673,91.27)))*342.7);
      // Office floor-band correlation avoids isolated glowing checkerboard pixels.
      float floorHash=fract(sin(cell.y*12.9898+floor(pos.x*.18)*78.233)*43758.5);
      float officeRun=smoothstep(.45,.92,sin(cell.x*.42+floorHash*6.28)*.5+.5);
      float stripe=fract(sin(cell.x*18.41)*3541.);
      blinds=mix(.5,blinds,detail.x*detail.y);
      stripe=mix(.5,stripe,detail.x);
      float sky=smoothstep(-.25,.42,reflected.y+.115*sin(reflected.x*8.));
      float fres=pow(1.-clamp(abs(dot(ray,N)),0.,1.),3.5);
      float glazing=.12+.88*pane;
      diffuseColor.rgb*=.4+glazing*(.22+blinds*.42);
      vec3 skyColor=${light === 'night' ? 'vec3(.028,.052,.115)' : light === 'blue' ? 'vec3(.058,.112,.22)' : light === 'dawn' ? 'vec3(.56,.44,.42)' : light === 'overcast' ? 'vec3(.42,.46,.52)' : light === 'gold' ? 'vec3(.62,.42,.26)' : 'vec3(.30,.50,.72)'};
      totalEmissiveRadiance+=skyColor*(.05+.56*sky+.28*fres)*(.19+min(1.,diffuseColor.g*5.))*glazing*(.44+.26*stripe+.22*blinds);
      ${
        light === 'blue' || light === 'night'
          ? `
        float litMask=step(${light === 'night' ? '.72' : '.76'},floorHash*.62+officeRun*.38)*step(.28,blinds);
        float lobby=step(pos.y,1.15)*.62;
        vec3 temp=mix(vec3(1.52,.86,.38),vec3(.92,1.12,1.34),step(.78,fract(floorHash*13.7)));
        totalEmissiveRadiance+=pane*(litMask+lobby)*temp*${light === 'night' ? '1.22' : '.92'};
      `
          : ''
      }
      float waterLine=1.-smoothstep(0.,.48,pos.y);
      diffuseColor.rgb*=1.-waterLine*.34;
    `
      );
  };
  return mat;
}
