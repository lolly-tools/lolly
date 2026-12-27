// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { sceneryRandom } from './scenery-batch.ts';
import { isHighland, type Landscape } from './scenery-views.ts';

type Air = {
  phase: { value: number };
  variation: { value: number };
  sun: { value: THREE.Vector3 };
  glow: { value: THREE.Color };
  horizon: { value: THREE.Color };
};

// Small banks between the viewer and the distant ridges. World-space
// slices let the terrain occlude individual billows and the lake reflect
// them, with one additional draw per view and no depth texture.
export function weather(kind: Landscape, seed: number, relief: number, air: Air, field: string) {
  const alpine = isHighland(kind);
  const glacier = kind === 'glacier';
  const highSea = kind === 'aerial';
  const lake = kind === 'austria' || kind === 'cradle';
  const random = sceneryRandom(seed + 117);
  const vertices: number[] = [],
    coords: number[] = [],
    indices: number[] = [],
    wind: number[] = [];
  function bank(x: number, y: number, z: number, w: number, h: number, opacity: number) {
    const first = vertices.length / 3;
    const offset = random() * 59;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      vertices.push(x + u * w, y + v * h, z);
      coords.push(u, v);
      wind.push(offset, opacity, w);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  // The desert side of the Wasatch keeps only a few wisps under the summit.
  const damp = kind === 'timpanogos' ? 0.34 : 1;
  if (alpine) {
    const scale = (kind === 'cradle' ? 0.63 : 1) * (0.54 + 0.46 * relief);
    // Mountaintop streamers, a broken inversion and thinner valley mist.
    for (let i = 0; i < 8; i++) {
      const x = (random() - 0.5) * 78;
      bank(
        x,
        (18 + 0.11 * x + random() * 7) * scale,
        -57 + random() * 13,
        8 + random() * 13,
        1.78 + random() * 3.3,
        0.42 * damp
      );
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const height = (glacier ? 10 : 7) * scale + random() * 6 + side * 1.08;
        bank(
          side * (14 + random() * 17),
          height,
          -47 + random() * 13,
          9 + random() * 14,
          2.5 + random() * 3.27,
          0.58 * damp
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      bank(
        (random() - 0.5) * 42,
        (lake ? 0.46 : glacier ? 6.7 : 4.3) + random() * 1.68,
        -29 + random() * 10,
        7 + random() * 10,
        1.12 + random() * 1.28,
        0.18 * damp
      );
    }
  } else {
    for (let i = 0; i < 13; i++) {
      bank(
        (random() - 0.5) * 300,
        (highSea ? 43 : 9) + random() * 8,
        -248 + random() * 43,
        28 + random() * 35,
        5 + random() * 6,
        0.61
      );
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  mesh.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  mesh.setAttribute('wind', new THREE.Float32BufferAttribute(wind, 3));
  mesh.setIndex(indices);
  const density = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...air, density },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 wind;
      uniform float phase;
      varying vec3 point,flow;
      varying vec2 local;
      void main(){
        local=uv; flow=wind; point=position;
        point.x+=wind.z*.092*sin(phase+wind.x*.031);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:
      field +
      `
      uniform float density;
      varying vec2 local;
      varying vec3 flow;
      void main(){
        vec2 p=local*vec2(3.8,1.57)+flow.x+variation;
        p+=vec2(.13*cos(phase),.077*sin(phase+flow.x));
        p.y+=.43*noise2(p*1.42);
        float billow=turbulence(p);
        float wisps=noise2(p*vec2(5.2,8.)+billow);
        vec2 q=local+vec2(0.,(billow-.5)*.49+sin(flow.x)*local.x*.33);
        float envelope=(1.-smoothstep(.12,1.,dot(q,q)))*(1.-smoothstep(.72,1.,abs(local.y)));
        float mass=smoothstep(.39,.77,billow+.121*wisps);
        float sunward=clamp(.33+local.y*.52+wisps*.24+.41*local.x*sun.x,0.,1.);
        vec3 lit=mix(horizon*vec3(.52,.67,.94),mix(horizon,glow,.41)*1.65,sunward);
        gl_FragColor=vec4(lit,envelope*mass*flow.y*density);
      }`,
  });
  return { clouds: new THREE.Mesh(mesh, material), density };
}
