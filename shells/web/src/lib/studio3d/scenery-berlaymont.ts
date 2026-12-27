// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { Batch, v } from './scenery-batch.ts';
import { facade, tower } from './scenery-brisbane.ts';
import type { foliage } from './scenery-foliage.ts';
import type { Scenery } from './scenery-views.ts';

const { sin, cos, abs, max, min, PI } = Math;
type Trees = ReturnType<typeof foliage>;
type Edge = { p: THREE.Vector3; n: THREE.Vector3; u: number };

// One unit is three metres. Four unequal wings sweep out from the middle, so
// every long front is a hollow curve. The roof is 55 metres above the street.
const centre = v(2, 0, -50);
const wings = [
  { a: 157, len: 39 },
  { a: 38, len: 35 },
  { a: -28, len: 31 },
  { a: -122, len: 29 },
] as const;
const half = 4.7,
  first = 2.1,
  storey = 1.19,
  storeys = 12;
const eaves = first + storey * storeys;

/** The outline as four curved fronts, each from one wing tip to the next. */
function fronts(steps: number): Edge[][] {
  return wings.map((from, i) => {
    const to = wings[(i + 1) % wings.length]!;
    const heading = (deg: number) => v(cos((deg * PI) / 180), 0, -sin((deg * PI) / 180));
    const a = heading(from.a),
      b = heading(to.a);
    // Quarter turns towards the front that lies between the two wings.
    const na = v(a.z, 0, -a.x).negate(),
      nb = v(b.z, 0, -b.x);
    const p0 = centre.clone().addScaledVector(a, from.len).addScaledVector(na, half),
      p3 = centre.clone().addScaledVector(b, to.len).addScaledVector(nb, half);
    const p1 = p0.clone().addScaledVector(a, -from.len * 0.76),
      p2 = p3.clone().addScaledVector(b, -to.len * 0.76);
    const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
    const length = curve.getLength();
    return Array.from({ length: steps + 1 }, (_, k) => {
      const t = curve.getTangentAt(k / steps);
      return { p: curve.getPointAt(k / steps), n: v(t.z, 0, -t.x).multiplyScalar(na.dot(v(t.z, 0, -t.x)) + nb.dot(v(t.z, 0, -t.x)) > 0 ? 1 : -1), u: (k / steps) * length };
    });
  });
}
const out = (e: Edge, k: number, y: number) => v(e.p.x + e.n.x * k, y, e.p.z + e.n.z * k);

// Glass louvres hang in front of the windows and turn with the sun. Draw
// each blade while it covers a pixel and settle to its average beyond that.
function louvres(light: Scenery['light']) {
  const after = light === 'blue' || light === 'night';
  const sky = {
    night: ['.020,.034,.075', '.045,.060,.115'],
    blue: ['.055,.075,.185', '.30,.22,.36'],
    dawn: ['.27,.33,.50', '.78,.56,.48'],
    overcast: ['.44,.50,.56', '.62,.66,.70'],
    gold: ['.20,.33,.55', '.86,.58,.34'],
    day: ['.13,.30,.62', '.58,.72,.86'],
  }[light] as [string, string];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'louvres-' + light;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 skin;varying vec3 vSkin,vAt;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSkin=skin;vAt=position;');
    shader.fragmentShader =
      'varying vec3 vSkin,vAt;\nfloat h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      vec3 ray=normalize(vAt-cameraPosition);
      vec3 N=normalize(cross(dFdx(vAt),dFdy(vAt)));
      if(dot(N,ray)>0.)N=-N;
      vec2 bay=vec2(vSkin.x/1.02,(vSkin.y-${first.toFixed(2)})/${storey.toFixed(2)});
      vec2 cell=floor(bay),f=fract(bay),w=fwidth(bay);
      float near=1.-smoothstep(.06,.34,w.y*6.);
      float rail=1.-smoothstep(.030-w.x*.5,.030+w.x,min(f.x,1.-f.x));
      rail=mix(rail,.06,smoothstep(.25,.7,w.x));
      // Groups of bays share a motor. A few stand open or shut.
      float motor=h1(vec2(floor(cell.x/3.),cell.y));
      float turn=motor>.86?.86:motor<.09?.10:.40+.14*h1(vec2(floor(cell.x/9.),2.));
      float blade=fract(f.y*6.);
      float glassy=mix(.62+.24*turn,smoothstep(0.,.10,blade)*(1.-smoothstep(.50+.42*turn,.60+.42*turn,blade)),near);
      float edge=near*(smoothstep(.42+.42*turn,.52+.42*turn,blade)*(1.-smoothstep(.54+.42*turn,.62+.42*turn,blade)));
      vec3 tilted=normalize(N+vec3(0.,.25+turn*.9,0.));
      vec3 bounce=reflect(ray,tilted);
      float fres=.10+.90*pow(1.-clamp(-dot(ray,tilted),0.,1.),3.);
      vec3 mirrored=mix(vec3(${sky[1]}),vec3(${sky[0]}),smoothstep(-.05,.75,bounce.y));
      float room=h1(cell+vec2(3.,11.));
      vec3 inside=diffuseColor.rgb*vec3(.16,.19,.21)*(.55+.6*room);
      vec3 blades=diffuseColor.rgb*(.44+.30*turn);
      float plain=vSkin.z;
      diffuseColor.rgb=mix(mix(inside,blades,glassy*.74),vec3(.62,.64,.64),max(rail*.8,edge*.5));
      float bar=1.-smoothstep(.05-w.x,.05+w.x,abs(fract(vSkin.x/.74)-.5));
      bar=mix(bar,.1,smoothstep(.25,.7,w.x))*step(.5,plain);
      vec3 lobby=mix(vec3(.10,.095,.085),vec3(.028,.034,.038),smoothstep(0.,1.3,vAt.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(lobby,vec3(.42),bar),plain);
      totalEmissiveRadiance+=mirrored*mix(glassy*(.17+.55*fres)*(.75+.5*turn),.05+.42*fres,plain)*(1.-.7*max(rail,bar));
      ${
        after
          ? `
      float floorOn=h1(vec2(cell.y,floor(cell.x/11.)));
      float on=step(${light === 'night' ? '.50' : '.40'},floorOn*.55+h1(floor(cell/vec2(2.,1.)))*.45);
      vec3 lamp=mix(vec3(1.35,.93,.55),vec3(.98,1.05,1.12),step(.55,h1(cell.yy+7.)));
      totalEmissiveRadiance+=lamp*mix(on*(1.-.62*glassy)*(.35+.65*room)*smoothstep(.05,.2,f.y)*(1.-rail)*(.5+.5*h1(cell+5.)),(.30+.34*h1(vec2(floor(vSkin.x/2.96),4.)))*(1.-bar)*(1.-.45*smoothstep(.3,2.,vAt.y)*step(vAt.y,2.5)),plain)*${light === 'night' ? '.86' : '.62'};
      `
          : 'totalEmissiveRadiance+=vec3(.10,.08,.055)*plain*(1.-bar);'
      }`
      );
  };
  return mat;
}

class Skin extends Batch {
  skin: number[] = [];
  pane(a: Edge, b: Edge, k: number, y0: number, y1: number, colour: number, plain = 0) {
    this.face([out(a, k, y0), out(b, k, y0), out(b, k, y1), out(a, k, y1)], colour);
    this.skin.push(a.u, y0, plain, b.u, y0, plain, b.u, y1, plain, a.u, y1, plain);
  }
  override mesh(material: THREE.Material) {
    const mesh = super.mesh(material);
    mesh.geometry.setAttribute('skin', new THREE.Float32BufferAttribute(this.skin, 3));
    return mesh;
  }
}

function building(b: Batch, glass: Skin) {
  const pale = 0xe8e9e6,
    stone = 0xcfcdc6;
  const sides = fronts(46);
  for (const [i, side] of sides.entries()) {
    const next = sides[(i + 1) % sides.length]!;
    const tip = side.at(-1)!,
      turn = next[0]!;
    for (let k = 1; k < side.length; k++) {
      const p = side[k - 1]!,
        q = side[k]!;
      glass.pane(p, q, 0, first, eaves, 0xd4dde0);
      glass.pane(p, q, -2.3, 0, first, 0x59666b, 1);
      glass.pane(p, q, -1.7, eaves, eaves + 1.25, 0x7c8a90, 1);
      const ledge = (y: number, deep: number, thick: number, colour: number) => {
        b.face([out(p, deep, y), out(q, deep, y), out(q, deep, y + thick), out(p, deep, y + thick)], colour);
        b.face([out(p, deep, y + thick), out(q, deep, y + thick), out(q, -0.1, y + thick), out(p, -0.1, y + thick)], colour);
        b.face([out(p, -0.1, y), out(q, -0.1, y), out(q, deep, y), out(p, deep, y)], colour, 0.8);
      };
      for (let f = 0; f <= storeys; f++) ledge(first + f * storey - 0.07, f ? 0.2 : 0.34, f ? 0.13 : 0.3, pale);
      ledge(eaves + 1.2, 0.05, 0.24, pale);
      // The soffit over the open ground floor.
      b.face([out(p, 0.3, first - 0.07), out(q, 0.3, first - 0.07), out(q, -2.4, first - 0.07), out(p, -2.4, first - 0.07)], 0x93a7b6);
      if (k % 3 === 1) b.stem(out(p, -0.55, 0), out(p, -0.55, first), 0.24, 0.24, 0xd9d8d2, 12);
      if (k % 2 === 1) b.stem(out(p, 0.23, first), out(p, 0.23, eaves), 0.035, 0.035, 0xf2f3f1, 4);
    }
    // A plain stone end closes each wing, split by a strip of stair windows.
    const wing = wings[(i + 1) % wings.length]!;
    const d = v(cos((wing.a * PI) / 180), 0, -sin((wing.a * PI) / 180)),
      s = v(-d.z, 0, d.x);
    const mid = tip.p.clone().add(turn.p).multiplyScalar(0.5);
    const at = (across: number, along: number, y: number) => v(mid.x + s.x * across + d.x * along, y, mid.z + s.z * across + d.z * along);
    const slab = (u0: number, u1: number, y0: number, y1: number, proud: number, colour: number) => {
      const ring = [at(u0, -0.6, 0), at(u0, proud, 0), at(u1, proud, 0), at(u1, -0.6, 0)];
      for (let c = 0; c < 3; c++) {
        const m = ring[c]!,
          n = ring[c + 1]!;
        b.face([v(m.x, y0, m.z), v(n.x, y0, n.z), v(n.x, y1, n.z), v(m.x, y1, m.z)], colour);
      }
      b.face(ring.map((r) => v(r.x, y1, r.z)), colour);
    };
    slab(-half - 0.35, -0.85, 0, eaves + 0.75, 0.55, stone);
    slab(0.85, half + 0.35, 0, eaves + 0.75, 0.55, stone);
    for (let f = 0; f < storeys; f++) {
      const y = first + f * storey;
      slab(-0.86, 0.86, y - 0.07, y + 0.1, 0.42, pale);
    }
    const e = (across: number): Edge => ({ p: at(across, 0.2, 0), n: d, u: across });
    glass.pane(e(-0.86), e(0.86), 0, 0, eaves, 0x8b989d);
  }
  // Roofs, one over the terrace and one over the set-back top floor.
  const rim = sides.flat();
  // Seen from the plaza, the overhang needs a cool tone to stay neutral.
  for (let i = 0; i < rim.length; i++) {
    const p = rim[i]!,
      q = rim[(i + 1) % rim.length]!;
    b.face([out(p, 0.03, eaves + 1.19), out(q, 0.03, eaves + 1.19), out(q, -1.8, eaves + 1.19), out(p, -1.8, eaves + 1.19)], 0x5b7288);
  }
  for (const [k, y, colour] of [[-0.05, eaves + 0.06, 0xb7b6b0], [0.04, eaves + 1.44, 0xc9c9c4]] as const)
    for (let i = 0; i < rim.length; i++) b.face([v(centre.x, y, centre.z), out(rim[i]!, k, y), out(rim[(i + 1) % rim.length]!, k, y)], colour);
  b.stem(v(centre.x, eaves + 1.4, centre.z), v(centre.x, eaves + 2.7, centre.z), 4.4, 4.4, 0xd6d7d3, 28);
  b.stem(v(centre.x, eaves + 2.7, centre.z), v(centre.x, eaves + 2.72, centre.z), 4.4, 0.02, 0xbfc0bb, 28);
  return sides[0]!;
}

/** Cloth that ripples a whole number of times per clip, with the twelve stars. */
function flags(phase: { value: number }, poles: [number, number][], tall: number, dim: number) {
  const wide = 2.16,
    drop = 1.44,
    nu = 22,
    nv = 6;
  const pos: number[] = [],
    uv: number[] = [],
    lag: number[] = [],
    index: number[] = [];
  for (const [i, [x, z]] of poles.entries())
    for (let a = 0; a <= nu; a++)
      for (let c = 0; c <= nv; c++) {
        const at = pos.length / 3;
        pos.push(x + 0.06 + (a / nu) * wide, tall - 0.18 - (1 - c / nv) * drop, z);
        uv.push(a / nu, c / nv);
        lag.push(i * 1.93);
        if (a && c) index.push(at - nv - 2, at - 1, at, at - nv - 2, at, at - nv - 1);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('lag', new THREE.Float32BufferAttribute(lag, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'starred-flag';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.phase = phase;
    shader.vertexShader =
      'attribute float lag;uniform float phase;varying vec2 vFlag;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        float loose=uv.x*(1.25-.25*uv.x)*(.8+.45*fract(lag*.37));
        float roll=uv.x*8.4-uv.y*1.7-3.*phase+lag, snap=uv.x*15.+uv.y*2.2-5.*phase+lag*2.;
        float lift=.25*loose*sin(roll)+.07*loose*sin(snap);
        float bend=(.25*loose*cos(roll)*8.4+.07*loose*cos(snap)*15.+.25*sin(roll))/2.16;
        vec3 objectNormal=normalize(vec3(-bend,.18*sin(roll),1.));`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        vFlag=uv;
        transformed.z+=lift;
        transformed.x-=.12*uv.x*(1.+.4*sin(roll));
        transformed.y-=(.16+.34*fract(lag*.61)+.07*sin(phase+lag))*uv.x*uv.x;`
        );
    shader.fragmentShader =
      'varying vec2 vFlag;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 q=(vFlag-.5)*vec2(1.5,1.);
      float slot=floor(atan(q.x,q.y)/.5235988+.5)*.5235988;
      vec2 star=(q-vec2(sin(slot),cos(slot))/3.)*18.;
      float ray=mod(atan(star.x,star.y)+.6283185,1.2566371)-.6283185;
      // Five points, upright, each drawn as two edges of a pentagram.
      float reach=length(star)*cos(abs(ray)-.6283185-.6283185+.3141593)/cos(.6283185+.3141593);
      float aa=fwidth(length(star))+.02;
      float gold=1.-smoothstep(1.-aa,1.+aa,reach);
      diffuseColor.rgb=mix(vec3(.0,.026,.265),vec3(1.,.56,.0),gold);`
        )
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*${dim.toFixed(2)};`);
  };
  return new THREE.Mesh(g, mat);
}

function person(b: Batch, x: number, z: number, facing: number, coat: number, legs: number, rand: () => number) {
  const h = 0.54 + rand() * 0.07,
    stride = 0.06 + rand() * 0.05,
    dx = sin(facing),
    dz = cos(facing);
  const at = (side: number, on: number, y: number) => v(x + dz * side + dx * on, y * h, z - dx * side + dz * on);
  b.stem(at(-0.035, -stride, 0), at(-0.03, 0, 0.48), 0.024, 0.036, legs, 6);
  b.stem(at(0.035, stride, 0), at(0.03, 0, 0.48), 0.024, 0.036, legs, 6);
  b.stem(at(0, 0, 0.44), at(0, 0.005, 0.8), 0.062, 0.076, coat, 8);
  b.stem(at(0, 0.005, 0.8), at(0, 0.005, 0.85), 0.076, 0.028, coat, 8);
  for (const s of [-1, 1]) b.stem(at(s * 0.085, 0, 0.8), at(s * 0.1, s * stride * 0.7, 0.47), 0.024, 0.017, coat, 5);
  const skin = [0xd9a883, 0x8a5a3c, 0xeac3a2, 0x5f3d2a][Math.floor(rand() * 4)]!,
    hair = [0x2a211c, 0x5b4030, 0x8d7355, 0xb9b3aa][Math.floor(rand() * 4)]!;
  b.stem(at(0, 0.008, 0.85), at(0, 0.012, 0.93), 0.03, 0.042, skin, 8);
  b.stem(at(0, 0.008, 0.93), at(0, 0, 1), 0.044, 0.02, hair, 8);
}

export function berlaymont(scene: THREE.Scene, s: Scenery, b: Batch, glow: Batch, trees: Trees, phase: { value: number }, rand: () => number) {
  const dusk = s.light === 'blue' || s.light === 'night';
  const glass = new Skin();
  const front = building(b, glass);
  const skin = glass.mesh(louvres(s.light));
  skin.castShadow = skin.receiveShadow = true;
  scene.add(skin);

  // Granite setts, with paler bands that repeat the curve of the building.
  const tile = 1.5;
  for (let i = -30; i < 30; i++)
    for (let j = -9; j < 34; j++) {
      const x = i * tile,
        z = -j * tile,
        k = rand();
      const p = [v(x, 0.02, z), v(x + tile, 0.02, z), v(x + tile, 0.02, z - tile), v(x, 0.02, z - tile)];
      b.face(p, k < 0.5 ? 0x9f9b92 : k < 0.8 ? 0xaaa69d : 0x928e87, 0.96 + rand() * 0.07);
    }
  const joint = (x0: number, z0: number, x1: number, z1: number) => b.face([v(x0, 0.026, z0), v(x1, 0.026, z0), v(x1, 0.026, z1), v(x0, 0.026, z1)], 0x7f7c75);
  for (let i = -30; i <= 30; i++) joint(i * tile - 0.014, 13.5, i * tile + 0.014, -30);
  for (let j = -9; j < 21; j++) joint(-45, -j * tile + 0.014, 45, -j * tile - 0.014);
  for (const [k, w] of [[4.2, 0.35], [9.4, 0.35], [14.6, 0.35], [19.8, 0.35]] as const)
    for (let i = 1; i < front.length; i++) {
      const p = front[i - 1]!,
        q = front[i]!;
      if (min(out(p, k, 0).z, out(q, k, 0).z) < -48) continue;
      b.face([out(p, k, 0.035), out(q, k, 0.035), out(q, k + w, 0.035), out(p, k + w, 0.035)], 0xcdcac1);
    }

  // Lawns in low granite kerbs on both sides of the way in.
  const bed = (x: number, z: number, rx: number, rz: number, turn: number) => {
    const ring = (k: number, y: number) =>
      Array.from({ length: 40 }, (_, i) => {
        const t = (i * PI) / 20,
          c = Math.sign(cos(t)) * abs(cos(t)) ** 0.8 * (rx + k),
          e = Math.sign(sin(t)) * abs(sin(t)) ** 0.8 * (rz + k);
        return v(x + c * cos(turn) - e * sin(turn), y, z + c * sin(turn) + e * cos(turn));
      });
    const kerb = ring(0.16, 0.03),
      top = ring(0.16, 0.22),
      lip = ring(0, 0.22);
    for (let i = 0; i < 40; i++) {
      const j = (i + 1) % 40;
      b.face([kerb[i]!, kerb[j]!, top[j]!, top[i]!], 0xc9c6bd);
      b.face([top[i]!, top[j]!, lip[j]!, lip[i]!], 0xd6d3ca);
    }
    b.face(ring(0, 0.2), 0x587f38);
    const inside = () => {
      const t = rand() * 2 * PI,
        r = Math.sqrt(rand()) * 0.93;
      const c = cos(t) * r * rx,
        e = sin(t) * r * rz;
      return [x + c * cos(turn) - e * sin(turn), z + c * sin(turn) + e * cos(turn)] as const;
    };
    for (let i = 0; i < rx * rz * 42; i++) {
      const [u, w] = inside(),
        h = 0.05 + rand() * 0.09;
      b.face([v(u - 0.02, 0.18, w), v(u + 0.02, 0.18, w), v(u + (rand() - 0.5) * 0.08, 0.2 + h, w)], i % 3 ? 0x6d9a42 : 0x86ad4e, 0.8 + rand() * 0.4);
    }
    return inside;
  };
  const left = bed(-15.5, -21.5, 8.6, 3.3, 0.36),
    right = bed(18.5, -20.5, 7.6, 3.1, -0.42);
  for (const [inside, n] of [[left, 7], [right, 6]] as const)
    for (let i = 0; i < n; i++) {
      const [x, z] = inside(),
        h = 4 + rand() * 1.7;
      b.stem(v(x, 0.1, z), v(x + 0.1, h * 0.5, z), 0.11, 0.06, 0xd9d4c8, 7);
      for (let k = 0; k < 7; k++) {
        const t = k * 2.4 + rand(),
          r = k ? h * 0.17 : 0,
          size = h * (k ? 0.36 + rand() * 0.12 : 0.6);
        trees.add(x + cos(t) * r, h * (k ? 0.26 + 0.075 * k * rand() : 0.34), z + sin(t) * r, size, size, [0x8db052, 0xa1c063, 0x779f4a][k % 3]!);
      }
    }

  // Twelve flags in a line that leads from the near kerb to the entrance.
  const poles = Array.from({ length: 12 }, (_, i): [number, number] => [12.6 - i * 2.4 - i * i * 0.012, -7.4 - i * 1.3]);
  const tall = 5.5;
  for (const [x, z] of poles) {
    b.stem(v(x, 0, z), v(x, tall, z), 0.062, 0.036, 0xe6e8e8, 8);
    b.stem(v(x, tall, z), v(x, tall + 0.09, z), 0.075, 0.02, 0xdcdfe0, 8);
    b.stem(v(x, 0, z), v(x, 0.16, z), 0.2, 0.17, 0x8f8d87, 12);
    if (dusk) glow.stem(v(x + 0.32, 0.03, z + 0.2), v(x + 0.32, 0.07, z + 0.2), 0.07, 0.07, 0xfff0cf, 8);
  }
  const cloth = flags(phase, poles, tall, dusk ? 0.2 : 0.07);
  cloth.castShadow = true;
  scene.add(cloth);

  // Entrance canopy where the curve is deepest.
  const mid = front[Math.floor(front.length / 2)]!;
  const across = v(-mid.n.z, 0, mid.n.x);
  const spot = (u: number, k: number, y: number) => out(mid, k, y).addScaledVector(across, u);
  for (const [y, h, colour] of [[2.02, 0.16, 0xf1f2f0]] as const) {
    const plate = (at: number) => Array.from({ length: 25 }, (_, i) => spot(-5 + (i * 10) / 24, 1.2 + 2.6 * sin((i * PI) / 24) ** 0.7, at)).concat([spot(5, -0.6, at), spot(-5, -0.6, at)]);
    const low = plate(y),
      high = plate(y + h);
    b.face(high, colour);
    b.face(low, 0xd2d3cf);
    for (let i = 0; i < 24; i++) b.face([low[i]!, low[i + 1]!, high[i + 1]!, high[i]!], colour);
  }
  for (const u of [-3.4, -1.15, 1.15, 3.4]) b.stem(spot(u, 2.6, 0), spot(u, 2.6, 2.02), 0.07, 0.07, 0xb9bdbe, 8);
  for (let i = 0; i < 3; i++) {
    const step = [spot(-4.4 + i * 0.2, 3.9 - i * 0.4, 0.05 + i * 0.07), spot(4.4 - i * 0.2, 3.9 - i * 0.4, 0.05 + i * 0.07), spot(4.4 - i * 0.2, 0, 0.05 + i * 0.07), spot(-4.4 + i * 0.2, 0, 0.05 + i * 0.07)];
    b.face(step, 0xc4c1b8);
  }

  // Lamps, bollards, benches and the people who give the wings their size.
  for (let i = 0; i < 9; i++) {
    const x = -22 + i * 5.4,
      z = -26.5 - 3 * sin((i / 8) * PI);
    b.stem(v(x, 0, z), v(x, 2.9, z), 0.05, 0.034, 0x4a4f52, 7);
    b.box(x, 2.88, z, 0.3, 0.06, 0.1, 0x4a4f52);
    if (dusk) glow.box(x, 2.85, z, 0.26, 0.03, 0.08, 0xffe2ad);
  }
  for (let i = 0; i < 26; i++) b.stem(v(-24 + i * 1.75, 0, 2.6), v(-24 + i * 1.75, 0.34, 2.6), 0.055, 0.05, 0x5d6163, 8);
  for (const [x, z] of [[-6.4, -17.6], [-3.4, -18.2], [8.4, -17.8], [11.2, -17]] as const) {
    b.box(x, 0.13, z, 0.75, 0.05, 0.17, 0x9a7347);
    for (const e of [-0.55, 0.55]) b.box(x + e, 0, z, 0.05, 0.14, 0.13, 0x6d7072);
  }
  const coats = [0x2d3b4e, 0x6e2f2c, 0x8a8f90, 0x3f5a48, 0xc6a15b, 0x23262a, 0x4d6e8e, 0xb9b2a4];
  for (let i = 0; i < 46; i++) {
    const deep = rand();
    const x = (rand() - 0.5) * (16 + deep * 34),
      z = -1.5 - deep * 32;
    if (abs(z + 21) < 4.4 && abs(x) > 7) continue;
    const pair = rand() < 0.4,
      facing = rand() * 2 * PI;
    for (let k = 0; k <= (pair ? 1 : 0); k++) person(b, x + k * 0.27, z + k * 0.08, facing, coats[Math.floor(rand() * 8)]!, rand() < 0.6 ? 0x2a2d33 : 0x5d6470, rand);
  }

  // Street trees and the offices of the quarter close the view on both sides.
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1,
      x = side * (37 + rand() * 30),
      z = 4 - rand() * 62,
      h = 5 + rand() * 3;
    for (let k = 0; k < 4; k++) {
      const t = k * 2.1 + rand(),
        size = h * (k ? 0.5 : 0.72);
      trees.add(x + cos(t) * h * 0.2 * min(1, k), h * (k ? 0.18 + 0.26 * rand() : 0.26), z + sin(t) * h * 0.2 * min(1, k), size, size, [0x7b9c4a, 0x6b9145, 0x8fa955][(i + k) % 3]!);
    }
    b.stem(v(x, 0, z), v(x, h * 0.4, z), 0.15, 0.09, 0x5a4a3c, 6);
  }
  const block = new Batch(),
    trim = new Batch();
  for (let i = 0; i < 34; i++) {
    const a = -1.25 + (i * 2.5) / 33;
    const r = 27 + (i % 3) * 6 + rand() * 4;
    tower(block, trim, sin(a) * r, cos(a) * r, 1.7 + rand() * 1.5, 2.7 + rand() * 1.9 + (i % 3) * 0.5, [3, 2, 5, 0][i % 4]!, rand);
  }
  for (const mesh of [block.mesh(facade(s.light)), trim.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))]) {
    mesh.scale.setScalar(3.7);
    mesh.position.y = -0.9;
    scene.add(mesh);
  }
}

export const berlaymontHeight = (x: number, d: number, r: number) => -0.02 + max(0, Math.hypot(x, d) - 120) * 0.04 * r;
