// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { Batch, v } from './scenery-batch.ts';
import type { Scenery } from './scenery-views.ts';

const { sin, cos, abs, max, min, sqrt, PI } = Math;
type Triple = readonly [number, number, number];

// Surface finishes. The number selects a branch in the room shader, so every
// surface in a room shares one material and one draw call.
export const finish = {
  plain: 0,
  epoxy: 1,
  tile: 2,
  wood: 3,
  mesh: 4,
  carpet: 5,
  ceiling: 6,
  metal: 7,
  fabric: 8,
  servers: 9,
  leaf: 10,
  concrete: 11,
  lamps: 12,
} as const;
export type Finish = keyof typeof finish;

type Slab = { lo: Triple; hi: Triple; colour: THREE.Color };
// A flat opening or lamp. Axis 0 faces along x with u=z and v=y, axis 1 faces
// along y with u=x and v=z, axis 2 faces along z with u=x and v=y.
type Opening = {
  axis: 0 | 1 | 2;
  at: number;
  u: number;
  v: number;
  hu: number;
  hv: number;
  colour?: THREE.Color;
};

/** Where the camera can go, and what the draw pass needs from a finished room. */
export type RoomView = {
  x: readonly [number, number];
  z: readonly [number, number];
  top: number;
  start: readonly [number, number];
  sway: number;
  floor: THREE.Mesh;
  update(t: number): void;
  dispose(): void;
};

/** Light arriving from outside and from the ceiling for each time of day. */
export function moods(light: Scenery['light']) {
  const table = {
    day: { sky: 0x9cc4ee, low: 0xe3edf4, ground: 0x6f7a5c, gain: 3.6, sun: 0xfff1d8, beam: 6.5, lamp: 0xfff4e4, power: 1.35 },
    overcast: { sky: 0xb9c5d1, low: 0xdde3e8, ground: 0x6c7264, gain: 4.2, sun: 0xffffff, beam: 0, lamp: 0xfff2de, power: 1.6 },
    dawn: { sky: 0x8f9cc4, low: 0xf6bfa2, ground: 0x66605c, gain: 2.6, sun: 0xffb183, beam: 6, lamp: 0xffe6c4, power: 1.05 },
    gold: { sky: 0x7fa0cd, low: 0xffc58c, ground: 0x6b5f47, gain: 2.7, sun: 0xffa95c, beam: 8, lamp: 0xffe2ba, power: 1.05 },
    blue: { sky: 0x3b4a86, low: 0x9a7ca3, ground: 0x262a40, gain: 1.9, sun: 0xa9b8ff, beam: 0, lamp: 0xffd6a0, power: 2.1 },
    night: { sky: 0x0e1730, low: 0x27304e, ground: 0x10131f, gain: 0.8, sun: 0xa9b8ff, beam: 0, lamp: 0xffd09a, power: 2 },
  } as const;
  return table[light];
}
export type Mood = ReturnType<typeof moods>;

/** Geometry with a finish, a gloss and a glow beside each vertex. */
export class Room extends Batch {
  traits: number[] = [];
  slabs: Slab[] = [];
  windows: Opening[] = [];
  lamps: Opening[] = [];
  contacts: number[][] = [];
  private trait: Triple = [0, 0.1, 0];
  lo: Triple;
  hi: Triple;
  /** Paint on the four walls, the floor and the ceiling as bounced light sees them. */
  shell: { left: number; right: number; floor: number; ceiling: number; back: number; front: number };
  constructor(lo: Triple, hi: Triple, shell: Room['shell']) {
    super();
    this.lo = lo;
    this.hi = hi;
    this.shell = shell;
  }
  as(kind: Finish, gloss = 0.1, glow = 0) {
    this.trait = [finish[kind], gloss, glow];
    return this;
  }
  override vertex(x: number, y: number, z: number, color: number, gain = 1) {
    this.traits.push(...this.trait);
    return super.vertex(x, y, z, color, gain);
  }
  // Overhead trays and lamps are seen from below, so a box here has all six sides.
  override box(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    super.box(x, y, z, w, h, d, c);
    if (y > 0.002)
      this.face([v(x - w, y, z - d), v(x + w, y, z - d), v(x + w, y, z + d), v(x - w, y, z + d)], c);
  }
  /** A box that also blocks and bounces light. */
  solid(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    this.box(x, y, z, w, h, d, c);
    this.block(x, y, z, w, h, d, c);
  }
  block(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    this.slabs.push({ lo: [x - w, y, z - d], hi: [x + w, y + h, z + d], colour: new THREE.Color(c) });
    if (y < 0.4) this.contact(x, z, w, d, y < 0.05 ? 0.62 : 0.4);
  }
  /** Soft shade on the floor under an object. */
  contact(x: number, z: number, w: number, d: number, strength: number, soft = 0.22) {
    this.contacts.push([x, z, w, d, strength, soft]);
  }
  lamp(axis: 0 | 1 | 2, at: number, u: number, w: number, hu: number, hv: number, colour: THREE.Color) {
    this.lamps.push({ axis, at, u, v: w, hu, hv, colour });
  }
  override mesh(material: THREE.Material) {
    const mesh = super.mesh(material);
    mesh.geometry.setAttribute('trait', new THREE.Float32BufferAttribute(this.traits, 3));
    return mesh;
  }
}

const inside = (o: Opening, p: Triple) =>
  o.axis === 0
    ? abs(p[2] - o.u) < o.hu && abs(p[1] - o.v) < o.hv
    : o.axis === 1
      ? abs(p[0] - o.u) < o.hu && abs(p[2] - o.v) < o.hv
      : abs(p[0] - o.u) < o.hu && abs(p[1] - o.v) < o.hv;

/**
 * Light every point of a coarse grid from the windows, the lamps and two
 * bounces off the walls and larger furniture. Four coefficients per colour
 * hold the light and the direction that most of the light comes from. The
 * renderer reads them once per pixel instead of tracing anything itself.
 */
export function bakeLight(room: Room, mood: Mood, sun: THREE.Vector3) {
  const size = [0, 1, 2].map((i) => room.hi[i]! - room.lo[i]!);
  const grid = [
    min(28, max(12, Math.round(size[0]! / 0.52))),
    min(9, max(6, Math.round(size[1]! / 0.44))),
    min(42, max(16, Math.round(size[2]! / 0.62))),
  ] as const;
  const [nx, ny, nz] = grid;
  const cells = nx * ny * nz;
  const rays = 72;
  const dirs = new Float32Array(rays * 3);
  for (let i = 0; i < rays; i++) {
    const y = 1 - (2 * i + 1) / rays,
      r = sqrt(1 - y * y),
      a = i * 2.399963;
    dirs.set([cos(a) * r, y, sin(a) * r], i * 3);
  }
  const count = room.slabs.length;
  const boxes = new Float32Array(count * 6);
  for (const [i, s] of room.slabs.entries()) boxes.set([...s.lo, ...s.hi], i * 6);
  const { shell } = room;
  const paint = [shell.left, shell.right, shell.floor, shell.ceiling, shell.back, shell.front].map((c) => new THREE.Color(c));
  const albedo = [...paint, ...room.slabs.map((s) => s.colour)];
  const sky = new THREE.Color(mood.sky),
    low = new THREE.Color(mood.low),
    ground = new THREE.Color(mood.ground);
  const beam = new THREE.Color(mood.sun).multiplyScalar(mood.beam / PI);
  const at = new Float32Array(3);
  let face = 0,
    owner = 0;
  // Nearest surface along a ray that starts inside the room.
  function cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, limit: number) {
    const ix = 1 / (dx || 1e-9),
      iy = 1 / (dy || 1e-9),
      iz = 1 / (dz || 1e-9);
    const ex = ((dx > 0 ? room.hi[0] : room.lo[0]) - x) * ix,
      ey = ((dy > 0 ? room.hi[1] : room.lo[1]) - y) * iy,
      ez = ((dz > 0 ? room.hi[2] : room.lo[2]) - z) * iz;
    let near = min(ex, ey, ez);
    face = near === ex ? 0 : near === ey ? 1 : 2;
    owner = face === 0 ? (dx > 0 ? 1 : 0) : face === 1 ? (dy > 0 ? 3 : 2) : dz > 0 ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const k = i * 6;
      const x0 = (boxes[k]! - x) * ix,
        x1 = (boxes[k + 3]! - x) * ix,
        y0 = (boxes[k + 1]! - y) * iy,
        y1 = (boxes[k + 4]! - y) * iy,
        z0 = (boxes[k + 2]! - z) * iz,
        z1 = (boxes[k + 5]! - z) * iz;
      const a = x0 < x1 ? x0 : x1,
        b = y0 < y1 ? y0 : y1,
        c = z0 < z1 ? z0 : z1;
      const enter = a > b ? (a > c ? a : c) : b > c ? b : c;
      if (enter <= 1e-4 || enter >= near) continue;
      const p = x0 > x1 ? x0 : x1,
        q = y0 > y1 ? y0 : y1,
        r = z0 > z1 ? z0 : z1;
      if (enter > (p < q ? (p < r ? p : r) : q < r ? q : r)) continue;
      near = enter;
      face = enter === a ? 0 : enter === b ? 1 : 2;
      owner = 6 + i;
      if (near < limit) return near;
    }
    return near;
  }
  const opening = (px: number, py: number, pz: number) => {
    const p: Triple = [px, py, pz];
    return room.windows.some((w) => w.axis === face && abs(p[w.axis] - w.at) < 0.02 && inside(w, p));
  };
  const direct = new Float32Array(cells * rays * 3),
    target = new Int32Array(cells * rays),
    skin = new Uint8Array(cells * rays),
    side = new Int8Array(cells * rays);
  const field = new Float32Array(cells * 12),
    lampField = new Float32Array(cells * 12);
  const valid = new Uint8Array(cells);
  const cellAt = (x: number, y: number, z: number) => {
    const i = min(nx - 1, max(0, Math.floor(((x - room.lo[0]) / size[0]!) * nx))),
      j = min(ny - 1, max(0, Math.floor(((y - room.lo[1]) / size[1]!) * ny))),
      k = min(nz - 1, max(0, Math.floor(((z - room.lo[2]) / size[2]!) * nz)));
    return i + nx * (j + ny * k);
  };
  for (let c = 0; c < cells; c++) {
    const i = c % nx,
      j = Math.floor(c / nx) % ny,
      k = Math.floor(c / (nx * ny));
    const x = room.lo[0] + ((i + 0.5) / nx) * size[0]!,
      y = room.lo[1] + ((j + 0.5) / ny) * size[1]!,
      z = room.lo[2] + ((k + 0.5) / nz) * size[2]!;
    valid[c] = 1;
    for (const s of room.slabs)
      if (x > s.lo[0] && x < s.hi[0] && y > s.lo[1] && y < s.hi[1] && z > s.lo[2] && z < s.hi[2]) valid[c] = 0;
    if (!valid[c]) continue;
    for (let r = 0; r < rays; r++) {
      const dx = dirs[r * 3]!,
        dy = dirs[r * 3 + 1]!,
        dz = dirs[r * 3 + 2]!;
      const t = cast(x, y, z, dx, dy, dz, 0);
      const n = c * rays + r;
      const hitFace = face,
        hit = owner;
      at[0] = x + dx * t;
      at[1] = y + dy * t;
      at[2] = z + dz * t;
      if (hit < 6 && opening(at[0], at[1], at[2])) {
        const h = max(0, dy);
        const tint = dy < -0.03 ? ground : low;
        const blend = dy < -0.03 ? 0 : 1 - Math.exp(-5 * h);
        direct[n * 3] = (tint.r + (sky.r - tint.r) * blend) * mood.gain;
        direct[n * 3 + 1] = (tint.g + (sky.g - tint.g) * blend) * mood.gain;
        direct[n * 3 + 2] = (tint.b + (sky.b - tint.b) * blend) * mood.gain;
        target[n] = -1;
        continue;
      }
      const sign = (hitFace === 0 ? dx : hitFace === 1 ? dy : dz) > 0 ? -1 : 1;
      skin[n] = hit;
      side[n] = sign * (hitFace + 1);
      const px = at[0] + (hitFace === 0 ? sign * 0.03 : 0),
        py = at[1] + (hitFace === 1 ? sign * 0.03 : 0),
        pz = at[2] + (hitFace === 2 ? sign * 0.03 : 0);
      target[n] = cellAt(
        px + (hitFace === 0 ? sign * 0.2 : 0),
        py + (hitFace === 1 ? sign * 0.2 : 0),
        pz + (hitFace === 2 ? sign * 0.2 : 0)
      );
      const facing = (hitFace === 0 ? sun.x : hitFace === 1 ? sun.y : sun.z) * sign;
      if (mood.beam && facing > 0) {
        const s = cast(px, py, pz, sun.x, sun.y, sun.z, 0);
        if (owner < 6 && opening(px + sun.x * s, py + sun.y * s, pz + sun.z * s)) {
          const base = albedo[hit]!;
          direct[n * 3] = beam.r * facing * base.r;
          direct[n * 3 + 1] = beam.g * facing * base.g;
          direct[n * 3 + 2] = beam.b * facing * base.b;
        }
      }
    }
    // Lamps are small, so aim a ray at each one.
    for (const lamp of room.lamps) {
      const long = lamp.hu > lamp.hv;
      for (let q = -1; q <= 1; q++) {
        const u = lamp.u + (long ? q * 0.66 * lamp.hu : 0),
          w = lamp.v + (long ? 0 : q * 0.66 * lamp.hv);
        const dx = (lamp.axis === 0 ? lamp.at : u) - x,
          dy = (lamp.axis === 1 ? lamp.at : w) - y,
          dz = (lamp.axis === 2 ? lamp.at : lamp.axis === 0 ? u : w) - z;
        const r = Math.hypot(dx, dy, dz);
        const lean = abs(lamp.axis === 0 ? dx : lamp.axis === 1 ? dy : dz) / r;
        if (cast(x, y, z, dx / r, dy / r, dz / r, r - 0.09) < r - 0.09) continue;
        // Four coefficients cannot hold a lamp that is almost touching a wall.
        // Fade the last metre, which the drawn glow covers anyway.
        const near = min(1, max(0, (r - 0.2) / 0.8));
        const area = (4 * lamp.hu * lamp.hv) / 3;
        const solidAngle = (near * near * min(2, (area * lean) / (r * r + area * 0.3))) / (4 * PI);
        const tint = lamp.colour!;
        for (let ch = 0; ch < 3; ch++) {
          const e = (ch === 0 ? tint.r : ch === 1 ? tint.g : tint.b) * solidAngle;
          const o = c * 12 + ch * 4;
          lampField[o]! += e;
          lampField[o + 1]! += (e * dx) / r;
          lampField[o + 2]! += (e * dy) / r;
          lampField[o + 3]! += (e * dz) / r;
        }
      }
    }
  }
  for (let bounce = 0; bounce < 3; bounce++) {
    const last = bounce ? field.slice() : undefined;
    for (let c = 0; c < cells; c++) {
      if (!valid[c]) continue;
      for (let ch = 0; ch < 3; ch++) {
        const o = c * 12 + ch * 4;
        let e = 0,
          ex = 0,
          ey = 0,
          ez = 0;
        for (let r = 0; r < rays; r++) {
          const n = c * rays + r;
          let l = direct[n * 3 + ch]!;
          const t = target[n]!;
          if (last && t >= 0) {
            const s = side[n]!;
            const k = t * 12 + ch * 4;
            const base = albedo[skin[n]!]!;
            l +=
              (ch === 0 ? base.r : ch === 1 ? base.g : base.b) *
              max(0, last[k]! + 2 * (s > 0 ? 1 : -1) * last[k + abs(s)]!);
          }
          e += l;
          ex += l * dirs[r * 3]!;
          ey += l * dirs[r * 3 + 1]!;
          ez += l * dirs[r * 3 + 2]!;
        }
        field[o] = e / rays + lampField[o]!;
        field[o + 1] = ex / rays + lampField[o + 1]!;
        field[o + 2] = ey / rays + lampField[o + 2]!;
        field[o + 3] = ez / rays + lampField[o + 3]!;
      }
    }
    // Cells inside furniture take the light of their neighbours, so a
    // cabinet does not draw a dark halo on the floor.
    const open = valid.slice();
    for (let pass = 0; pass < 3; pass++) {
      const was = open.slice();
      for (let c = 0; c < cells; c++) {
        if (was[c]) continue;
        const i = c % nx,
          j = Math.floor(c / nx) % ny,
          k = Math.floor(c / (nx * ny));
        let n = 0;
        const sum = new Float32Array(12);
        for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
          const a = i + di,
            b = j + dj,
            d = k + dk;
          if (a < 0 || b < 0 || d < 0 || a >= nx || b >= ny || d >= nz) continue;
          const o = a + nx * (b + ny * d);
          if (!was[o]) continue;
          n++;
          for (let q = 0; q < 12; q++) sum[q]! += field[o * 12 + q]!;
        }
        if (!n) continue;
        open[c] = 1;
        for (let q = 0; q < 12; q++) field[c * 12 + q] = sum[q]! / n;
      }
    }
  }
  const textures = [0, 1, 2].map((ch) => {
    const data = new Uint16Array(cells * 4);
    for (let c = 0; c < cells; c++)
      for (let q = 0; q < 4; q++) data[c * 4 + q] = THREE.DataUtils.toHalfFloat(field[c * 12 + ch * 4 + q]!);
    const map = new THREE.Data3DTexture(data, nx, ny, nz);
    map.type = THREE.HalfFloatType;
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.unpackAlignment = 1;
    map.needsUpdate = true;
    return map;
  });
  return { textures, grid };
}

// Shade the floor next to furniture.
function contactMap(room: Room) {
  const n = 384;
  const data = new Uint8Array(n * n).fill(255);
  const w = room.hi[0] - room.lo[0],
    d = room.hi[2] - room.lo[2];
  for (const [x, z, hw, hd, strength, soft] of room.contacts as [number, number, number, number, number, number][]) {
    const u0 = ((x - hw - soft - room.lo[0]) / w) * n,
      u1 = ((x + hw + soft - room.lo[0]) / w) * n,
      v0 = ((z - hd - soft - room.lo[2]) / d) * n,
      v1 = ((z + hd + soft - room.lo[2]) / d) * n;
    for (let j = max(0, Math.floor(v0)); j < min(n, v1); j++)
      for (let i = max(0, Math.floor(u0)); i < min(n, u1); i++) {
        const px = room.lo[0] + ((i + 0.5) / n) * w,
          pz = room.lo[2] + ((j + 0.5) / n) * d;
        const gap = Math.hypot(max(0, abs(px - x) - hw), max(0, abs(pz - z) - hd));
        const k = max(0, 1 - gap / soft);
        data[j * n + i]! *= 1 - strength * k * k;
      }
  }
  const map = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const surface = `
float rh(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+1.),f.x),f.y);}
float line(float x,float w){float d=abs(fract(x+.5)-.5);float a=fwidth(x);return (1.-smoothstep(w,w+a,d))*(1.-smoothstep(.3,.9,a));}
vec4 lightAt(sampler3D t,vec3 q){return texture(t,q);}
vec3 gridAt(vec3 p){return clamp((p-roomLo)/(roomHi-roomLo),vec3(.002),vec3(.998));}
vec3 arriving(vec3 p,vec3 n,float k){
  vec3 q=gridAt(p+n*.24);
  vec4 d=vec4(1.,n*k);
  vec4 r=texture(lightR,q),g=texture(lightG,q),b=texture(lightB,q);
  // A single lamp overhead would leave its own ceiling black. Keep a share of
  // the average, as scattered light would.
  return max(vec3(dot(r,d),dot(g,d),dot(b,d)),vec3(r.x,g.x,b.x)*.38);
}
// Windows and lamps drawn in a reflected ray, wider and dimmer on rough surfaces.
vec3 mirrored(vec3 p,vec3 r,float rough){
  vec3 sum=vec3(0.);
  for(int i=0;i<RECTS;i++){
    vec4 a=rectAt[i]; vec4 h=rectSize[i];
    float along,gap; vec2 q,s;
    if(a.w<.5){along=r.x;gap=a.x-p.x;q=p.zy-a.zy;s=r.zy;}
    else if(a.w<1.5){along=r.y;gap=a.y-p.y;q=p.xz-a.xz;s=r.xz;}
    else{along=r.z;gap=a.z-p.z;q=p.xy-a.xy;s=r.xy;}
    if(abs(along)<.0005)continue;
    float t=gap/along;
    if(t<=.01)continue;
    float soft=.012+rough*t*.75;
    vec2 e=1.-smoothstep(vec2(-soft),vec2(soft),abs(q+s*t)-h.xy);
    sum+=rectTint[i]*e.x*e.y*min(1.,h.x/soft)*min(1.,h.y/soft);
  }
  return sum;
}`;

const finishes = `
  vec3 wn=inverseTransformDirection(normal,viewMatrix);
  vec2 q=abs(wn.y)>.6?ground.xz:abs(wn.x)>.6?ground.zy:ground.xy;
  int kind=int(trait.x+.5);
  float gloss=trait.y, glow=trait.z, metal=0.;
  vec3 light=vec3(0.);
  float px=length(fwidth(ground));
  float cloud=rn(q*1.7)*.6+rn(q*5.3)*.4;
  float fine=rn(q*61.)*(1.-smoothstep(.006,.03,px));
  if(kind==1){
    diffuseColor.rgb*=.93+.11*cloud+.05*fine;
    gloss*=.86+.22*rn(q*2.9);
  }else if(kind==2){
    vec2 c=q/.6; vec2 id=floor(c);
    float seam=max(line(c.x,.006),line(c.y,.006));
    float speck=rn(q*170.)*(1.-smoothstep(.002,.012,px));
    diffuseColor.rgb*=(.9+.13*rh(id)+.10*(cloud-.5)+.12*(speck-.4))*(1.-.62*seam);
    gloss*=.75+.4*rh(id+7.);
  }else if(kind==3){
    vec2 g=abs(wn.y)>.6?ground.xz:abs(wn.x)>.6?ground.zy:ground.xy;
    float plank=floor(g.x/.14);
    float warp=rn(vec2(g.x*7.+plank*3.7,g.y*.55+plank))*.7;
    float rings=sin(g.x*74.+warp*8.+plank*5.)*.5+.5;
    float pores=rn(vec2(g.x*310.,g.y*7.))*(1.-smoothstep(.002,.012,px));
    diffuseColor.rgb*=.80+.16*rings*(1.-smoothstep(.004,.03,px))+.17*warp+.12*(rh(vec2(plank,3.))-.5)-.14*pores;
    gloss*=.95+.06*rings;
  }else if(kind==4){
    vec2 h=q/vec2(.0135,.0117); h.x+=.5*mod(floor(h.y),2.);
    float hole=1.-smoothstep(.26,.40,length(fract(h)-.5));
    float seen=1.-smoothstep(.5,1.6,length(fwidth(h)));
    diffuseColor.rgb*=mix(.62,1.-.86*hole,seen);
    // Small lamps on the machines behind the door, in fixed rows.
    vec2 rack=floor(vec2(q.x/.6,0.));
    vec2 u=vec2(fract(q.x/.6)*46.,q.y/.04445);
    vec2 cell=floor(u);
    float on=rh(cell+rack*31.);
    float busy=rh(vec2(floor(cell.y/4.),rack.x));
    // Two banks of link lights per switch, a lone status lamp on a server.
    float bank=step(.58,busy)*step(3.,mod(cell.x,8.))*step(1.,mod(cell.y,4.))*step(mod(cell.y,4.),2.);
    float lit=mix(step(.982,on),step(.42,on),bank)*step(3.5,cell.x)*step(cell.x,42.);
    float rate=floor(on*517.);
    float blink=.42+.58*step(.36,fract(phase/6.2831853*(2.+mod(rate,9.))+on*47.));
    vec2 dot2=(fract(u)-.5)*vec2(1.,3.4);
    float wide=length(fwidth(u));
    float lampDot=(1.-smoothstep(.24,.36+wide*1.2,length(dot2)))/(1.+wide*wide*2.);
    vec3 hue=rh(cell+3.)>.93?vec3(1.,.42,.06):rh(vec2(busy,9.))>.6?vec3(.12,.55,1.):vec3(.08,1.,.42);
    light+=hue*lit*blink*lampDot*accent.w*mix(2.4,1.25,bank);
    light+=accent.rgb*.012*(.6+.8*busy)*accent.w;
  }else if(kind==5){
    vec2 id=floor(q/.5);
    float pile=rn(q*220.)*(1.-smoothstep(.003,.02,px));
    float weave=rn(q*vec2(38.,9.)+id*3.)*.5+rn(q*vec2(7.,31.))*.5;
    diffuseColor.rgb*=.80+.17*rh(id)+.22*(weave-.4)+.34*(pile-.45);
    gloss=0.;
  }else if(kind==6){
    vec2 c=q/.6;
    float bar=max(line(c.x,.02),line(c.y,.02));
    float pit=smoothstep(.62,.8,rn(q*vec2(90.,120.)))*(1.-smoothstep(.003,.014,px));
    float stain=smoothstep(.93,.99,rh(floor(c)+4.))*smoothstep(.55,.25,length(fract(c)-vec2(.42,.55))+.24*rn(q*9.));
    diffuseColor.rgb*=1.-.26*pit*(1.-bar)-.05*rh(floor(c));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.66,.46),stain*worn);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78),bar*.75);
  }else if(kind==7){
    float brush=rn(vec2(q.x*4.,q.y*420.))*(1.-smoothstep(.002,.015,px));
    diffuseColor.rgb*=.90+.16*brush+.05*cloud;
    metal=1.;
  }else if(kind==8){
    float weave=sin(q.x*900.)*sin(q.y*900.)*(1.-smoothstep(.0008,.004,px));
    diffuseColor.rgb*=.90+.16*(cloud-.4)+.10*weave;
    gloss*=.6;
  }else if(kind==9){
    // Rack units: a plate, a row of drive carriers and a status lamp or two.
    vec2 u=vec2(q.x/.6,q.y/.0889);
    float unit=floor(u.y); float kindOf=rh(vec2(unit,floor(u.x)*7.+3.));
    float gap=max(line(u.y,.045),line(u.x,.035));
    float bays=line(u.x*(kindOf>.55?12.:kindOf>.25?6.:2.),.05);
    vec3 plate=mix(vec3(.05,.055,.06),vec3(.36,.37,.38),step(.7,kindOf));
    diffuseColor.rgb=mix(diffuseColor.rgb,plate,.85)*(1.-.55*bays)*(1.-.75*gap);
    vec2 g=vec2(u.x*24.,u.y*2.); vec2 id=floor(g); float on=rh(id+17.);
    float lampDot=1.-smoothstep(.2,.42+.8*length(fwidth(g)),length((fract(g)-.5)*vec2(1.,1.778)));
    float blink=.35+.65*step(.4,fract(phase/6.2831853*(1.+floor(on*67.))+on*31.));
    light+=(on>.975?vec3(1.,.38,.05):vec3(.12,.95,.36))*step(.88,on)*lampDot*blink*accent.w*1.5/(1.+3.*length(fwidth(g)));
  }else if(kind==10){
    diffuseColor.rgb*=.80+.38*cloud;
    vec3 through=normalize(ground-cameraPosition);
    float back=max(0.,-dot(wn,sunward));
    light+=diffuseColor.rgb*vec3(1.05,1.25,.42)*arriving(ground,-wn,2.)*.34;
    gloss*=.8+.3*cloud;
  }else if(kind==11){
    vec2 c=q/vec2(1.2,2.4);
    float seam=max(line(c.x,.0025),line(c.y,.0014));
    vec2 hole=(fract(c*vec2(1.,2.)+vec2(.25,.25))-.5)*vec2(1.2,1.2);
    float tie=1.-smoothstep(.014,.014+px*1.4,min(length(hole),length(hole-vec2(.6,0.))));
    float blot=rn(q*2.1)*.5+rn(q*7.)*.3+rn(q*23.)*.2;
    diffuseColor.rgb*=(.80+.36*blot+.05*fine)*(1.-.36*seam)*(1.-.55*tie);
  }else if(kind==12){
    // Indicator lamps on an older control panel, one per 28 mm cell.
    vec2 g=q/.028; vec2 id=floor(g); float on=rh(id+5.);
    float d=1.-smoothstep(.26,.34+length(fwidth(g))*.7,length(fract(g)-.5));
    float blink=step(.44,fract(phase/6.2831853*(1.+floor(on*11.))+on*13.));
    vec3 hue=on>.8?vec3(1.,.16,.05):on>.62?vec3(.2,.9,.25):vec3(1.,.66,.22);
    diffuseColor.rgb=mix(diffuseColor.rgb,hue*.3,d*.7);
    light+=hue*d*blink*1.1/(1.+2.*length(fwidth(g)));
  }
`;

const uniformsHead = `
uniform highp sampler3D lightR,lightG,lightB;
uniform sampler2D contact,reflected;
uniform mat4 mirror;
uniform vec3 roomLo,roomHi,sunward;
uniform vec4 accent;
uniform float phase,worn;
uniform vec4 rectAt[RECTS],rectSize[RECTS];
uniform vec3 rectTint[RECTS];
varying vec3 ground,trait;
`;

/** The one material behind every surface in a room, plus a clear variant for glass. */
function roomMaterial(uniforms: Record<string, { value: unknown }>, rects: number, variant: 'solid' | 'floor' | 'glass') {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    ...(variant === 'glass' ? { transparent: true, depthWrite: false } : {}),
  });
  material.customProgramCacheKey = () => `room-${variant}-${rects}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      'attribute vec3 trait;\nvarying vec3 ground;\nvarying vec3 vTrait;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ground=position; vTrait=trait;');
    shader.fragmentShader =
      `#define RECTS ${rects}\n` +
      uniformsHead.replace('varying vec3 ground,trait;', 'varying vec3 ground,vTrait;') +
      shader.fragmentShader
        .replace('void main() {', surface + '\nvoid main() {\n vec3 trait=vTrait;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + finishes)
        .replace(
          '#include <lights_fragment_begin>',
          `#include <lights_fragment_begin>
          vec3 lo=ground-roomLo, hi=roomHi-ground;
          vec3 side3=min(max(lo,vec3(0.)),max(hi,vec3(0.)));
          vec3 off=1.-abs(wn);
          float corner=1.-.30*(off.x*exp(-side3.x*4.2)+off.y*exp(-side3.y*4.2)+off.z*exp(-side3.z*4.2));
          ${variant === 'floor' ? 'corner*=texture2D(contact,lo.xz/(roomHi-roomLo).xz).r;' : ''}
          irradiance=PI*arriving(ground,wn,2.)*corner;`
        )
        .replace(
          '#include <opaque_fragment>',
          `
          vec3 view=normalize(cameraPosition-ground);
          vec3 ray=reflect(-view,wn);
          float edge=pow(1.-clamp(dot(wn,view),0.,1.),5.);
          float rough=1.-gloss;
          vec3 spec=arriving(ground,ray,1.7+1.3*gloss)*.9;
          ${
            variant === 'floor'
              ? `
          vec4 clip=mirror*vec4(ground,1.);
          vec2 at=clip.xy/clip.w*.5+.5;
          float far=length(cameraPosition-ground);
          vec2 wobble=(vec2(rn(ground.xz*9.),rn(ground.zx*9.+4.))-.5)*.006*rough;
          float lod=1.2+rough*5.2;
          vec3 image=vec3(0.);
          for(int i=0;i<5;i++){
            vec2 o=vec2(cos(float(i)*1.2566),sin(float(i)*1.2566)*1.9)*rough*.012;
            image+=textureLod(reflected,clamp(at+wobble+o,.002,.998),lod).rgb*.2;
          }
          spec=mix(spec,image,.88);
          corner=mix(1.,corner,.5);
          `
              : 'spec+=mirrored(ground,ray,rough*rough);'
          }
          vec3 f0=mix(vec3(.04),diffuseColor.rgb,metal);
          float strength=mix(gloss*gloss*.9+.1*gloss,1.,metal);
          outgoingLight=outgoingLight*(1.-.7*metal)+spec*(f0+(1.-f0)*edge)*strength*corner;
          outgoingLight+=light+vColor.rgb*glow;
          ${variant === 'glass' ? 'diffuseColor.a=clamp(.05+edge*.8+.12*step(.5,trait.x),0.,.9);outgoingLight=mix(spec,outgoingLight,.35);' : ''}
          #include <opaque_fragment>`
        );
  };
  return material;
}

/** Bake the light, then turn the collected geometry into meshes. */
export function finishRoom(
  scene: THREE.Scene,
  room: Room,
  parts: { floor: Room; glass?: Room },
  settings: {
    mood: Mood;
    sun: THREE.Vector3;
    phase: { value: number };
    mirror: THREE.Matrix4;
    reflection: THREE.WebGLRenderTarget;
    /** Colour of status lamps and their brightness. */
    accent: THREE.Color;
    lamps: number;
    worn?: number;
  }
) {
  const { mood } = settings;
  const { textures } = bakeLight(room, mood, settings.sun);
  const contact = contactMap(room);
  // Nearby lamps read as one strip in a reflection. The larger openings come first.
  const rects = [...room.windows, ...room.lamps].slice(0, 14);
  const pane = new THREE.Color(mood.low).lerp(new THREE.Color(mood.sky), 0.45).multiplyScalar(mood.gain * 0.42);
  const uniforms = {
    lightR: { value: textures[0] },
    lightG: { value: textures[1] },
    lightB: { value: textures[2] },
    contact: { value: contact },
    reflected: { value: settings.reflection.texture },
    mirror: { value: settings.mirror },
    roomLo: { value: new THREE.Vector3(...room.lo) },
    roomHi: { value: new THREE.Vector3(...room.hi) },
    sunward: { value: settings.sun },
    accent: { value: new THREE.Vector4(settings.accent.r, settings.accent.g, settings.accent.b, settings.lamps) },
    phase: settings.phase,
    worn: { value: settings.worn ?? 0 },
    rectAt: {
      value: rects.map((r) =>
        r.axis === 0
          ? new THREE.Vector4(r.at, r.v, r.u, 0)
          : r.axis === 1
            ? new THREE.Vector4(r.u, r.at, r.v, 1)
            : new THREE.Vector4(r.u, r.v, r.at, 2)
      ),
    },
    rectSize: { value: rects.map((r) => new THREE.Vector4(r.hu, r.hv, 0, 0)) },
    rectTint: { value: rects.map((r) => r.colour ?? pane) },
  };
  const target = settings.reflection.texture;
  target.generateMipmaps = true;
  target.minFilter = THREE.LinearMipmapLinearFilter;
  const floor = parts.floor.mesh(roomMaterial(uniforms, rects.length, 'floor'));
  const solid = room.mesh(roomMaterial(uniforms, rects.length, 'solid'));
  for (const mesh of [solid, floor]) {
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  if (parts.glass?.indices.length) {
    const glass = parts.glass.mesh(roomMaterial(uniforms, rects.length, 'glass'));
    glass.renderOrder = 2;
    scene.add(glass);
  }
  return {
    floor,
    dispose() {
      for (const map of textures) map.dispose();
      contact.dispose();
    },
  };
}
