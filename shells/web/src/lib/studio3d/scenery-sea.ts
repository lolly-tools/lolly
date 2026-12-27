// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { Batch, v } from './scenery-batch.ts';
import type { Scenery } from './scenery-views.ts';
import { field } from './scenery-sky.ts';

const { PI, cos, sin, abs, max } = Math;
const tau = PI * 2;

// Scatter light along the view ray. The same function shades the distant
// water and the last metres between the camera and a reef wall.
const water =
  field +
  `
uniform vec3 tint;
uniform float density;
vec3 scatter(vec3 dir) {
  float up=clamp(dir.y*.84+.46,0.,1.);
  vec3 ray=normalize(vec3(-.31,.58,-1.));
  float shaft=dot(dir,ray);
  vec2 p=dir.xz/max(.07,1.24-dir.y);
  vec2 drift=vec2(sin(phase),cos(phase))*.18;
  float streak=noise2(vec2(29.*p.x+9.*p.y,1.2*p.y)+drift);
  streak+=.46*noise2(vec2(72.*p.x+23.*p.y,1.5*p.y)-drift);
  float rays=pow(max(.0,shaft),4.)*(.36+.76*streak*streak);
  vec3 col=tint*(.052+.73*up*up+.59*rays*up);
  #ifndef ABYSS
    vec2 uv=dir.xz/(.03+max(.01,dir.y))*2.;
    float caustic=turbulence(uv*vec2(1.,1.55)+drift*2.);
    col+=vec3(.36,.76,.78)*pow(max(.0,shaft),35.)*up*(.42+caustic);
    col+=tint*2.7*smoothstep(.48,.83,caustic)*smoothstep(.14,.62,dir.y);
  #endif
  return col;
}
`;

export function seabed(
  scene: THREE.Scene,
  s: Scenery,
  sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>,
  phase: { value: number },
  rand: () => number
) {
  const dark = s.landscape === 'abyss';
  const tint = new THREE.Color(
    dark
      ? s.light === 'gold' || s.light === 'dawn'
        ? 0x362655
        : s.light === 'blue' || s.light === 'night'
          ? 0x102244
          : 0x084469
      : s.light === 'gold' || s.light === 'dawn'
        ? 0x0a957e
        : s.light === 'blue' || s.light === 'night'
          ? 0x08336c
          : 0x007da5
  );
  const uniforms = {
    phase,
    tint: { value: tint },
    density: { value: 0.063 },
    variation: { value: s.seed },
  };
  const defines = dark ? { ABYSS: 1 } : {};
  sky.material.uniforms = uniforms;
  sky.material.defines = defines;
  sky.material.fragmentShader =
    water +
    `
    void main(){gl_FragColor=vec4(scatter(normalize(point-cameraPosition)),1.);}`;

  const solid = new Batch(),
    life = new Batch(),
    plankton = new Batch();
  const wall = (x: number, d: number) => {
    const gap = abs(x - 1.56 * sin(d * 0.28)) - 3.65;
    const base =
      sin(d * 0.51 + x) * 0.36 +
      cos(1.84 * x + 0.82 * d) * 0.24 +
      0.19 * sin(3.5 * x) * cos(d * 3.4);
    return (
      (0.72 + 0.28 * s.relief) *
      (base +
        max(0, gap) * (0.87 + 0.31 * cos(x - 0.4 * d)) +
        0.5 +
        2.3 * Math.exp(-0.16 * gap * gap) * (0.96 + 0.54 * cos(d * 0.6 + x)))
    );
  };
  const n = 172;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * 39,
        d = (j / n) * 54 - 15,
        y = wall(x, d);
      const a = solid.vertex(x, y, -d, y < 1 ? 0x79bcb5 : 0x1c555c, 0.61 + 0.48 * rand());
      if (i && j) solid.indices.push(a - n - 2, a - n - 1, a, a - n - 2, a, a - 1);
    }
  // Sea fans split in a plane, with a little branch curl towards the lens.
  function branch(p: THREE.Vector3, a: number, h: number, c: number, depth: number) {
    const q = v(p.x + h * sin(a), p.y + h * cos(a), p.z + h * (rand() - 0.41));
    solid.stem(p, q, h * 0.093, h * 0.052, c, 4);
    if (depth > 0)
      for (const sign of [-1, 1])
        branch(q, a + sign * (rand() * 0.61 + 0.19), h * (0.58 + rand() * 0.25), c, depth - 1);
  }
  for (let i = 0; i < (dark ? 75 : 490); i++) {
    const d = rand() * 25 - 10,
      x = (i % 2 ? 1 : -1) * (2.53 + rand() * 6.3) + 1.56 * sin(d * 0.28),
      y = wall(x, d);
    const color = dark ? 0x206586 : [0xff5b43, 0xdda2e5, 0xf7a942, 0xde3260, 0x3fb588][i % 5]!;
    if (i % 4 === 0) branch(v(x, y - 0.15, -d), rand() - 0.5, 0.26 + 0.51 * rand(), color, 4);
    else
      for (let j = 0; j < 6; j++) {
        const u = x + rand() * 0.58,
          z = -d + rand() * 0.5,
          h = 0.14 + rand() * 0.49,
          r = 0.037 + rand() * 0.099;
        const a = v(u, y - 0.24, z),
          b = v(u + rand() * 0.37 - 0.16, y + h, z + rand() * 0.25);
        solid.stem(a, b, r * 0.74, r, color, 7);
        solid.stem(b, b.clone().add(v(0, 0.024, 0)), r * 0.73, 0.002, 0x24214a, 7);
      }
  }
  const attrs: number[] = [];
  const anchor = (b: Batch, x: number, y: number, z: number, scale: number) => {
    while (attrs.length < (b.positions.length / 3) * 4) attrs.push(x, y, z, scale);
  };
  if (dark) {
    // Rings share vertices. The profile and all eight trailing arms share
    // the same local origin in the vertex shader, including at the loop seam.
    for (let i = 0; i < 24; i++) {
      const [x, y, z, r] =
        i === 0
          ? ([1.18, 6.95, 2, 0.99] as const)
          : i === 1
            ? ([-2.8, 5.7, -2.4, 0.71] as const)
            : ([
                (rand() - 0.5) * 32,
                4.5 + rand() * 8,
                -6 - rand() * 22,
                0.32 + rand() * 0.97,
              ] as const);
      const color = i % 3 === 0 ? 0x4bf4ff : i % 3 === 1 ? 0xfe87d2 : 0xb891ff;
      for (let j = 0; j <= 20; j++)
        for (let k = 0; k <= 48; k++) {
          const a = (tau * k) / 48,
            t = j / 20,
            w = sin(t * 1.87) * r * (1 + 0.033 * sin(12 * a));
          const f = life.vertex(
            x + cos(a) * w,
            y + r * (0.72 * cos(t * 1.82) + t ** 5 * 0.063 * sin(12 * a)),
            z + sin(a) * w,
            color
          );
          if (j && k) life.indices.push(f - 50, f - 49, f, f - 50, f, f - 1);
        }
      for (let j = 0; j < 22; j++) {
        const a = (tau * j) / 22,
          thick = j % 3 === 0;
        const point = (t: number) =>
          v(
            x + r * (cos(a) * (0.68 - 0.38 * t) + 0.13 * sin(a + t * 10)),
            y - r * (0.12 + t * (thick ? 2.85 : 1.54)),
            z + r * 0.64 * sin(a + t)
          );
        for (let k = 0; k < 16; k++) {
          const w = r * (thick ? 0.045 : 0.013) * (1 - k / 17);
          life.stem(point(k / 16), point((k + 1) / 16), w, w * 0.8, color, 4);
        }
      }
      anchor(life, x, y, z, r);
    }
  } else {
    for (let i = 0; i < 170; i++) {
      const close = i < 26;
      const x = (rand() - 0.5) * (close ? 7 : 27),
        y = (close ? 5.34 : 7.62) + sin(x * 0.73) * 0.59 + (rand() - 0.5) * (close ? 1.68 : 4),
        z = close ? rand() * 5 - 3 : -6 - rand() * 15;
      const r = close ? 0.12 + 0.19 * rand() : 0.09 + 0.24 * rand();
      const c = i % 5 === 0 ? 0xffbb25 : i % 2 ? 0x195571 : 0x6acbc9;
      const p = (u: number, w: number, l = 0) => v(x + r * u, y + r * w, z + r * l);
      for (const k of [-1, 1]) {
        for (const m of [-1, 1])
          life.face(
            [p(-0.83, 0), p(-0.06, 0.38 * k), p(0.94, 0), p(0, 0, 0.27 * m)],
            c,
            m > 0 ? 1 : 0.56
          );
        life.face([p(-0.64, 0), p(-1.38, 0.57 * k), p(-1.18, 0)], c);
        life.face([p(-0.43, 0.22 * k), p(-0.59, 0.57 * k), p(0.18, 0.23 * k)], c);
      }
      life.face([p(0.47, 0.17, 0.19), p(0.65, 0.085, 0.19), p(0.47, 0.01, 0.19)], 0x031623);
      anchor(life, x, y, z, r);
    }
  }
  for (let i = 0; i < 1850; i++) {
    const x = rand() * 29 - 14.5,
      y = rand() * 15,
      z = 10 - rand() * 27,
      r = 0.006 + rand() * 0.023;
    plankton.face(
      [v(x - r, y - r, z), v(x + r, y - r, z), v(x, y + r, z)],
      0x79faff,
      0.17 + rand() ** 3
    );
  }
  function layer(b: Batch, mode: 'SOLID' | 'LIFE' | 'DUST') {
    const glow = mode === 'DUST' || (mode === 'LIFE' && dark);
    const mesh = b.mesh(
      new THREE.ShaderMaterial({
        uniforms,
        defines: { ...defines, [mode]: 1 },
        side: THREE.DoubleSide,
        transparent: glow,
        depthWrite: !glow,
        blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexColors: true,
        vertexShader: `
        uniform float phase;
        attribute vec4 origin;
        varying vec3 point, pigment, local, surface;
        void main(){
          point=position; pigment=color; surface=normal;
          local=vec3(0.);
          #ifdef LIFE
            local=(position-origin.xyz)/origin.w;
            float t=phase+origin.x*.42+origin.z*.37;
            #ifdef ABYSS
              float w=max(0.,-local.y);
              point.xz+=local.xz*origin.w*.13*sin(t*2.+local.y*.93);
              point.x+=.48*cos(t)+origin.w*w*.15*sin(local.y*2.3+t*2.);
              point.y+=.44*sin(t)+.11*sin(t*2.);
            #else
              point.z+=sin(phase*4.+local.x*3.+origin.z)*max(0.,-local.x)*origin.w*.33;
              point.y+=.34*sin(t*2.);
              point.x+=.88*sin(phase)+.17*cos(t);
              point.z+=.59*cos(phase);
            #endif
          #endif
          #ifdef DUST
            point+=.24*vec3(sin(phase+position.y),cos(phase+position.x),sin(phase+position.z));
          #endif
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
        fragmentShader:
          water +
          `
        varying vec3 pigment,local,surface;
        void main(){
          vec3 delta=point-cameraPosition;
          vec3 dir=normalize(delta);
          float d=length(delta);
          float visibility=exp(-d*density);
          #if defined(DUST)
            gl_FragColor=vec4(pigment,.35*visibility*visibility);
          #elif defined(LIFE) && defined(ABYSS)
            float edge=1.-abs(dot(normalize(surface),dir));
            float ribs=pow(.5+.5*cos(12.*atan(local.x,local.z)),6.);
            float rim=1.-smoothstep(.0,.08,abs(local.y+.18));
            float fine=local.y<-.19?.59:.054+.16*ribs;
            vec3 glow=pigment*(fine+.47*edge*edge+rim*.63);
            gl_FragColor=vec4(glow,visibility*visibility*.94);
          #else
            vec2 p=point.xz+point.y*vec2(.42,-.47);
            vec2 drift=vec2(cos(phase),sin(phase));
            float l=noise2(p*1.95+drift*.36)+noise2(p*2.21-drift*.57);
            float ripple=1.-smoothstep(.0,.12,abs(l-1.));
            float light=max(.0,dot(normalize(surface),normalize(vec3(-.48,1.,.16))));
            float shade=.4+.65*noise2(p*6.)+.36*noise2(p*29.);
            vec3 col=pigment*vec3(.91,1.,1.16)*(.38+light*(.84+ripple*.94))*shade;
            #ifdef ABYSS
              col*=.12; visibility*=.47;
            #endif
            gl_FragColor=vec4(mix(scatter(dir),col,visibility),1.);
          #endif
        }`,
      })
    );
    if (mode === 'LIFE')
      mesh.geometry.setAttribute('origin', new THREE.Float32BufferAttribute(attrs, 4));
    scene.add(mesh);
  }
  layer(solid, 'SOLID');
  layer(life, 'LIFE');
  layer(plankton, 'DUST');
  return { height: wall, density: uniforms.density };
}
