// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { Batch, v } from './scenery-batch.ts';
import { field } from './scenery-sky.ts';
import type { Scenery } from './scenery-views.ts';

const { sin, cos, abs, max, min, PI } = Math;
type Height = (x: number, d: number) => number;
export const course = (d: number) =>
  1.69 * sin(0.259 * d + 0.61) + 0.52 * sin(0.57 * d + 0.4) - 0.87 * sin(0.094 * d);
const width = (d: number) => 0.79 + 0.22 * cos(0.52 * d) + 0.14 * sin(0.91 * d);
const level = (d: number) => 2.37 + 0.052 * d + 0.173 * sin(0.26 * d);

// Both the cut in the meadow and the water ribbon use the same section.
// Let the stream run under the landscape at either end.
export function riverbank(x: number, d: number, ground: number, noise: number) {
  const distance = abs(x - course(d)) - width(d);
  const depth = level(d) + 0.31 * max(0, abs(d - 6) - 20);
  const side = min(1, max(0, (distance - 0.19) / 2.38));
  const bank = depth + min(0.51, max(-0.51, distance * 0.66)) + 0.105 * (noise - 0.5);
  const cut = bank + (max(ground, depth + 0.31) - bank) * side * side * (3 - 2 * side);
  const fade = min(1, max(0, (abs(d - 6) - 20) / 6));
  const edge = min(1, max(fade, (abs(x) - 5) / 4));
  return cut + (ground - cut) * edge * edge * (3 - 2 * edge);
}

export function stream(phase: { value: number }, seed: number, light: Scenery['light']) {
  const water = new Batch();
  const uv: number[] = [];
  for (let i = 0; i <= 258; i++) {
    const d = 0.17 * i - 15.94;
    for (const side of [-1, 1]) {
      const x = course(d) + side * (width(d) + 0.27);
      const a = water.vertex(x, level(d), -d, 0xffffff);
      uv.push(side, d);
      if (i && side === 1) water.indices.push(a - 3, a - 2, a, a - 3, a, a - 1);
    }
  }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      phase,
      variation: { value: seed },
      tint: {
        value: new THREE.Color(
          light === 'day'
            ? 0xa3d4ff
            : light === 'overcast'
              ? 0xcbd5df
              : light === 'dawn'
                ? 0xebbda9
                : light === 'gold'
                  ? 0xffbf85
                  : light === 'night'
                    ? 0x26385e
                    : 0x808edf
        ),
      },
    },
    vertexShader: `
      varying vec3 point;
      varying vec2 flow;
      void main(){
        flow=uv;
        point=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:
      field +
      `
      varying vec2 flow;
      uniform vec3 tint;
      void main(){
        float bank=abs(flow.x);
        vec2 p=point.xz*vec2(7.2,8.3)+variation;
        float stone=turbulence(p*.34);
        float run=sin(flow.y*6.6+phase*3.+stone*13.+flow.x*1.4);
        vec2 drift=vec2(cos(phase),sin(phase))*.33;
        float eddy=noise2(p+drift+run*.27);
        float lace=noise2(p*2.86+drift*.82+eddy);
        float ripple=.19*run+.53*eddy+.28*lace;
        float crest=smoothstep(.59,.93,ripple);
        float sky=smoothstep(.31,.84,ripple);
        vec3 bed=mix(vec3(.003,.021,.031),vec3(.021,.209,.185),stone);
        vec3 water=mix(bed,tint*.42,sky*.77);
        water*=1.-.73*smoothstep(.41,.98,bank);
        water+=tint*crest*crest*1.45;
        water*=mix(.4,1.,smoothstep(.2,.99,tint.b));
        float haze=smoothstep(9.,47.,distance(cameraPosition,point));
        gl_FragColor=vec4(mix(water,tint*.32,haze*.64),1.);
      }`,
  });
  const mesh = water.mesh(material);
  mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return mesh;
}

// Rounded stones cut through the water. Grass grows along the banks.
export function banks(batch: Batch, height: Height, random: () => number, lake: boolean) {
  const rock = (x: number, d: number, y: number, r: number) => {
    const c = random() < 0.38 ? 0x958974 : 0x635f55;
    const scale = 0.34 + 0.49 * random();
    for (let i = 0; i <= 4; i++) {
      const a = (PI * i) / 4;
      for (let j = 0; j < 8; j++) {
        const angle = (PI * j) / 4;
        const k = r * sin(a) * (0.78 + 0.38 * random());
        const n = batch.vertex(
          x + cos(angle) * k,
          y + cos(a) * r * scale,
          -d + sin(angle) * k * 0.79,
          c,
          0.55 + random() * 0.45
        );
        const previous = j === 0 ? n + 7 : n - 1;
        if (i) batch.indices.push(previous - 8, n - 8, n, previous - 8, n, previous);
      }
    }
  };
  for (let i = 0; i < (lake ? 75 : 450); i++) {
    const side = lake ? 1 : i % 2 ? -1 : 1;
    const d = lake ? random() * 4 - 7.2 : random() * 34 - 11;
    const x = lake
      ? 2.23 + random() * 1.97 + 0.42 * sin(d * 2.1)
      : course(d) + side * (width(d) - 0.18 + random() ** 2 * 0.86);
    const y = lake ? -0.056 : height(x, d);
    if (y > level(d) + 0.77) continue;
    rock(x, d, y - 0.041, 0.048 + random() ** 3 * (lake ? 0.52 : 0.26));
    if (!lake && y < level(d) + 0.02) continue;

    if (lake && random() < 0.47) continue;
    for (let j = 0; j < 8; j++) {
      const a = x + random() * 0.36 - 0.18,
        b = d + random() * 0.32;
      const base = lake ? -0.11 : height(a, b) - 0.063;
      const h = lake ? 0.26 + random() * 0.53 : 0.15 + random() * 0.28;
      batch.face(
        [
          v(a - 0.017, base, -b),
          v(a + 0.017, base, -b),
          v(a + (random() - 0.5) * 0.27, base + h, -b + random() * 0.14),
        ],
        j % 2 ? 0x6f842c : 0xb4ac53
      );
    }
  }
}
