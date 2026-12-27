// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { Batch, sceneryRandom, v } from './scenery-batch.ts';
import { facade, tower } from './scenery-brisbane.ts';
import { foliage } from './scenery-foliage.ts';
import { livingWall, meetingChair, placed, plant, screenText, taskChair, turned } from './scenery-furnish.ts';
import { finishRoom, type Finish, type Mood, moods, Room, type RoomView } from './scenery-interior.ts';
import { terrainMaterial } from './scenery-surface.ts';
import type { Scenery } from './scenery-views.ts';

const { sin, cos, abs, max, min, PI } = Math;
type Random = () => number;
type Air = {
  sun: THREE.Vector3;
  phase: { value: number };
  mirror: THREE.Matrix4;
  reflection: THREE.WebGLRenderTarget;
};
type Site = {
  scene: THREE.Scene;
  s: Scenery;
  air: Air;
  mood: Mood;
  rand: Random;
  /** After dark the lamps carry the room. */
  dark: boolean;
};
/** An opening along a wall: centre, half width, sill and head. */
type Hole = { u: number; hu: number; y0: number; y1: number };

const lampTint = (m: Mood, k: number) => new THREE.Color(m.lamp).multiplyScalar(m.power * k);

// A thick wall with openings cut out. The thickness keeps the sun from
// leaking past a corner and gives each window a reveal.
function wall(room: Room, axis: 0 | 2, at: number, out: 1 | -1, from: number, to: number, top: number, colour: number, holes: Hole[] = [], kind: Finish = 'plain', gloss = 0.08) {
  const t = 0.14;
  const piece = (u0: number, u1: number, y0: number, y1: number) => {
    if (u1 - u0 < 0.002 || y1 - y0 < 0.002) return;
    room.as(kind, gloss);
    const u = (u0 + u1) / 2,
      h = (u1 - u0) / 2;
    if (axis === 0) room.box(at + out * t, y0, u, t, y1 - y0, h, colour);
    else room.box(u, y0, at + out * t, h, y1 - y0, t, colour);
  };
  let u = from;
  for (const o of [...holes].sort((a, b) => a.u - b.u)) {
    piece(u, o.u - o.hu, 0, top);
    piece(o.u - o.hu, o.u + o.hu, 0, o.y0);
    piece(o.u - o.hu, o.u + o.hu, o.y1, top);
    u = o.u + o.hu;
    room.windows.push({ axis, at, u: o.u, v: (o.y0 + o.y1) / 2, hu: o.hu, hv: (o.y1 - o.y0) / 2 });
  }
  piece(u, to, 0, top);
}

/** Slim metal frames and a clear pane for each opening. */
function glaze(room: Room, glass: Room, axis: 0 | 2, at: number, out: 1 | -1, holes: Hole[], bays: number, colour: number, transom = 0) {
  for (const o of holes) {
    const bar = (u: number, y: number, hu: number, h: number, depth = 0.045) => {
      room.as('plain', 0.45);
      if (axis === 0) room.box(at + out * 0.1, y, u, depth, h, hu, colour);
      else room.box(u, y, at + out * 0.1, hu, h, depth, colour);
    };
    for (let i = 0; i <= bays; i++) bar(o.u - o.hu + (i * 2 * o.hu) / bays, o.y0, 0.028, o.y1 - o.y0);
    for (const y of [o.y0, o.y1 - 0.055]) bar(o.u, y, o.hu, 0.055);
    if (transom) bar(o.u, transom, o.hu, 0.05);
    glass.as('plain', 0.95);
    const x = at + out * 0.1;
    glass.face(
      axis === 0
        ? [v(x, o.y0, o.u - o.hu), v(x, o.y0, o.u + o.hu), v(x, o.y1, o.u + o.hu), v(x, o.y1, o.u - o.hu)]
        : [v(o.u - o.hu, o.y0, x), v(o.u + o.hu, o.y0, x), v(o.u + o.hu, o.y1, x), v(o.u - o.hu, o.y1, x)],
      0xdfeef2
    );
  }
}

function ground(room: Room, kind: Finish, gloss: number, colour: number) {
  const floor = new Room(room.lo, room.hi, room.shell);
  floor.as(kind, gloss);
  const [x0, , z0] = room.lo,
    [x1, , z1] = room.hi;
  floor.face([v(x0, 0, z1), v(x1, 0, z1), v(x1, 0, z0), v(x0, 0, z0)], colour);
  return floor;
}
const inlay = (floor: Room, x0: number, x1: number, z0: number, z1: number, colour: number, y = 0.003) =>
  floor.face([v(x0, y, z1), v(x1, y, z1), v(x1, y, z0), v(x0, y, z0)], colour);

function ceiling(room: Room, kind: Finish, colour: number, gloss = 0.05) {
  room.as(kind, gloss);
  const y = room.hi[1];
  room.box((room.lo[0] + room.hi[0]) / 2, y, (room.lo[2] + room.hi[2]) / 2, (room.hi[0] - room.lo[0]) / 2 + 0.3, 0.2, (room.hi[2] - room.lo[2]) / 2 + 0.3, colour);
}

// Towers and treetops beyond the windows. The tower shader draws a floor
// every third of a unit, so the city is built small and scaled up.
function skyline(site: Site, drop: number, arc: readonly [number, number], near: number) {
  const { scene, s, rand, air } = site;
  const glass = new Batch(),
    trim = new Batch(),
    lawn = new Batch();
  const steps = 66;
  for (let i = 0; i < steps; i++) {
    const a = arc[0] + ((arc[1] - arc[0]) * (i + rand() * 0.8)) / steps;
    const r = near + (i % 3) * 5 + rand() * 4.6;
    const cluster = 0.5 + 0.5 * sin(a * 4.1 + s.seed);
    tower(glass, trim, -sin(a) * r, cos(a) * r, 0.7 + rand() * 0.7, 0.9 + rand() * 1.2 + (i % 3) * 0.6 + cluster ** 7 * rand() * 7.5, i % 6, rand);
  }
  const city = [glass.mesh(facade(s.light)), trim.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))];
  for (const mesh of city) {
    mesh.scale.setScalar(10);
    mesh.position.y = -drop;
    scene.add(mesh);
  }
  lawn.face([v(-420, -drop, 120), v(120, -drop, 120), v(120, -drop, -420), v(-420, -drop, -420)], 0x5e6b4a);
  scene.add(lawn.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const trees = foliage(false, () => {}, s.shading !== 'illustrated', air.sun);
  for (let i = 0; i < 620; i++) {
    const a = arc[0] - 0.15 + (arc[1] - arc[0] + 0.3) * rand();
    const r = 19 + rand() ** 1.5 * near * 8.4;
    const h = 6.2 + rand() * 4.6;
    trees.add(-sin(a) * r, -drop + h * 0.12, -cos(a) * r, h * 0.92, h, [0x4b7638, 0x5f8a41, 0x3c6636, 0x758f47][i % 4]!);
  }
  scene.add(trees.mesh());
}

// Meadow, wooded hills and a small wind farm at the end of the data hall.
function windFarm(site: Site) {
  const { scene, s, rand, air } = site;
  const natural = s.shading !== 'illustrated';
  const table = Float32Array.from({ length: 65536 }, rand);
  const noise = (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j;
    const at = (a: number, b: number) => table[(a & 255) + ((b & 255) << 8)]!;
    const u = f * f * (3 - 2 * f),
      w = g * g * (3 - 2 * g);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
  const height = (x: number, d: number) => {
    const far = max(0, d - 90);
    const ridge = 0.35 + noise(x * 0.012 + 3, d * 0.011);
    return -1.6 - 4.2 * min(1, max(0, d - 26) / 60) + min(far * 0.042, 9.5) * ridge + 1.3 * noise(x * 0.05, d * 0.05);
  };
  const land = new Batch(),
    n = 84;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const d = 20 + (j / n) ** 1.6 * 385,
        x = (i / n - 0.5) * (70 + d * 1.1);
      const field = noise(x * 0.03, d * 0.045);
      const a = land.vertex(x, height(x, d), -d, field > 0.58 ? 0x9a9a4c : field > 0.4 ? 0x6f8a41 : 0x5b7f3a, 0.85 + 0.3 * noise(x * 0.4, d * 0.4));
      if (i && j) land.indices.push(a - n - 2, a - n - 1, a, a - n - 2, a, a - 1);
    }
  scene.add(land.mesh(natural ? terrainMaterial('road', new Uint8Array(512 * 512).fill(255), table) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const trees = foliage(false, () => {}, natural, air.sun);
  for (let i = 0; i < 900; i++) {
    const d = 74 + rand() ** 0.8 * 290,
      x = (rand() - 0.5) * (30 + d * 0.62);
    if (noise(x * 0.04 + 9, d * 0.03) < 0.56) continue;
    const h = 2.8 + rand() * 2.6;
    trees.add(x, height(x, d) - 0.4, -d, h * 1.05, h, [0x3f6a35, 0x557f3d, 0x34592f][i % 3]!);
  }
  scene.add(trees.mesh());
  const masts = new Batch(),
    blade = new Batch();
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * PI) / 3;
    const p = (r: number, w: number, z: number) => v(cos(a) * r - sin(a) * w, sin(a) * r + cos(a) * w, z);
    blade.face([p(0.15, -0.2, 0), p(1.8, -0.48, 0.05), p(9.6, -0.06, 0), p(9.6, 0.06, 0), p(1.7, 0.3, 0.1), p(0.15, 0.2, 0.1)], 0xf1f4f5);
  }
  const white = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const rotors: THREE.Mesh[] = [];
  const first = blade.mesh(white);
  for (const [x, d, turn] of [[-9.5, 205, 0.3], [7.4, 172, 1.1], [1.2, 286, 0.7], [-25, 262, 1.6], [25, 248, 0.1], [-17.5, 330, 1.9], [17, 345, 0.5]] as const) {
    const y = height(x, d);
    masts.stem(v(x, y - 1, -d), v(x, y + 17, -d), 0.5, 0.27, 0xeceff0, 14);
    masts.box(x, y + 16.7, -d - 0.4, 0.42, 0.8, 1.2, 0xe7eaec);
    const rotor = rotors.length ? new THREE.Mesh(first.geometry, white) : first;
    rotor.position.set(x, y + 17.1, -d + 1);
    rotor.userData.turn = turn;
    rotors.push(rotor);
    scene.add(rotor);
  }
  const mast = masts.mesh(white);
  scene.add(mast);
  return (t: number) => {
    // Three equal blades match again after a third of a turn, so three
    // turns per clip close the loop.
    for (const rotor of rotors) rotor.rotation.z = rotor.userData.turn - t * 3;
  };
}

function dataCentre(site: Site) {
  const { mood, rand, dark } = site;
  const room = new Room([-5.2, 0, -17.6], [5.2, 3.9, 4.8], { left: 0x3b3f43, right: 0x3b3f43, floor: 0xaeb4b7, ceiling: 0xdfe3e4, back: 0xd5d9da, front: 0xc9cdcf });
  const glass = new Room(room.lo, room.hi, room.shell);
  const floor = ground(room, 'epoxy', 0.86, 0xb9bfc2);
  const accent = new THREE.Color(0x2ff0b4);
  const glow = dark ? 1.9 : 1.15;
  wall(room, 0, room.lo[0], -1, room.lo[2], room.hi[2], room.hi[1], 0x74797d);
  wall(room, 0, room.hi[0], 1, room.lo[2], room.hi[2], room.hi[1], 0x74797d);
  wall(room, 2, room.hi[2], 1, room.lo[0], room.hi[0], room.hi[1], 0xc9cdcf);
  const view: Hole[] = [{ u: 0, hu: 2.9, y0: 0.06, y1: 3.5 }];
  wall(room, 2, room.lo[2], -1, room.lo[0], room.hi[0], room.hi[1], 0xd7dbdc, view);
  glaze(room, glass, 2, room.lo[2], -1, view, 4, 0x23282c, 2.5);
  ceiling(room, 'plain', 0xe3e7e8);
  // Safety lines and tile joints share the floor's reflection.
  for (const side of [-1, 1]) {
    floor.as('epoxy', 0.86);
    inlay(floor, min(side * 1.02, side * 1.07), max(side * 1.02, side * 1.07), room.lo[2] + 0.4, room.hi[2], 0x1ba584);
  }
  floor.as('epoxy', 0.5);
  for (let z = -16.8; z < 4.8; z += 2.4) inlay(floor, -1.25, 1.25, z - 0.006, z + 0.006, 0x7d8487, 0.002);
  const racks = 33;
  for (const side of [-1, 1] as const) {
    const zMid = 4.2 - (racks * 0.6) / 2;
    room.as('plain', 0.25);
    room.solid(side * 1.86, 0, zMid, 0.59, 2.2, (racks * 0.6) / 2, 0x16191c);
    // Backs of the next row over, seen above the first.
    room.solid(side * 4.6, 0, zMid, 0.55, 2.2, (racks * 0.6) / 2, 0x1b1f22);
    for (let i = 0; i < racks; i++) {
      const z = 4.2 - (i + 0.5) * 0.6,
        x = side * 1.262;
      const cooler = i % 9 === 5,
        open = !cooler && rand() < 0.16;
      const tone = cooler ? 0xdfe3e4 : 0x2a2f33;
      room.as('plain', 0.5);
      room.box(x, 0.05, z, 0.012, 0.07, 0.29, tone);
      room.box(x, 2.1, z, 0.012, 0.085, 0.29, tone);
      for (const e of [-1, 1]) room.box(x, 0.12, z + e * 0.274, 0.012, 1.98, 0.016, tone);
      const door = (kind: Finish, colour: number, gloss: number, lift: number) => {
        room.as(kind, gloss);
        const px = side * (1.262 - lift);
        room.face([v(px, 0.12, z - 0.258), v(px, 0.12, z + 0.258), v(px, 2.1, z + 0.258), v(px, 2.1, z - 0.258)], colour);
      };
      if (cooler) {
        door('plain', 0xe6e9ea, 0.5, 0);
        room.as('plain', 0.4);
        for (let k = 0; k < 24; k++) room.box(x - side * 0.012, 0.24 + k * 0.066, z, 0.007, 0.026, 0.225, 0xb8bfc2);
        room.as('plain', 0.9);
        room.box(x - side * 0.014, 1.9, z, 0.006, 0.12, 0.1, 0x11161a);
        room.as('plain', 0, 2.2);
        room.box(x - side * 0.022, 1.935, z - 0.03, 0.002, 0.012, 0.05, 0x35d8ff);
        room.box(x - side * 0.022, 1.965, z - 0.012, 0.002, 0.012, 0.068, 0x35d8ff);
      } else if (open) {
        door('servers', 0x2c3135, 0.5, 0);
        glass.as('plain', 0.95);
        glass.face([v(side * 1.244, 0.12, z - 0.258), v(side * 1.244, 0.12, z + 0.258), v(side * 1.244, 2.1, z + 0.258), v(side * 1.244, 2.1, z - 0.258)], 0xc5dbe0);
      } else door('mesh', 0x33393e, 0.42, 0);
      // Handle, with a slim status light, and a printed label.
      room.as('metal', 0.7);
      room.box(x - side * 0.03, 0.98, z + 0.222, 0.012, 0.3, 0.011, 0xb7bdc0);
      room.as('plain', 0, glow);
      const fault = !cooler && rand() < 0.03;
      room.box(x - side * 0.043, 1.02, z + 0.222, 0.002, 0.22, 0.003, fault ? 0xffa21a : 0x2ff0b4);
      room.as('plain', 0.3);
      room.box(x - side * 0.013, 2.118, z - 0.12, 0.002, 0.05, 0.07, 0xf0f2f2);
      room.box(x - side * 0.016, 2.128, z - 0.155, 0.002, 0.03, 0.022, 0x166b8f);
    }
    // Light along the plinth and the head of the row.
    room.as('plain', 0, glow);
    room.box(side * 1.255, 0.022, zMid, 0.004, 0.011, (racks * 0.6) / 2, 0x2ff0b4);
    room.box(side * 1.262, 2.206, zMid, 0.005, 0.007, (racks * 0.6) / 2, 0x2ff0b4);
    room.lamp(0, side * 1.24, zMid, 0.03, 9.8, 0.02, accent.clone().multiplyScalar(glow * 3.4));
    // Fibre duct, cable ladder and power busway over the row.
    room.as('plain', 0.45);
    for (const e of [-1, 1]) room.box(side * 1.12 + e * 0.1, 2.66, zMid, 0.007, 0.11, 10.6, 0xf0b400);
    room.box(side * 1.12, 2.65, zMid, 0.1, 0.01, 10.6, 0xf0b400);
    room.as('metal', 0.55);
    for (const e of [-1, 1]) room.box(side * 1.72 + e * 0.24, 2.84, zMid, 0.012, 0.09, 10.6, 0xa9b0b4);
    for (let k = 0; k < 53; k++) room.box(side * 1.72, 2.85, 4 - k * 0.4, 0.23, 0.02, 0.014, 0x9fa6aa);
    room.as('plain', 0.35);
    room.box(side * 2.2, 2.72, zMid, 0.06, 0.12, 10.6, 0xcfd4d6);
    for (let k = 0; k < 7; k++) room.box(side * 2.09, 2.62, 3 - k * 3, 0.06, 0.2, 0.13, k % 2 ? 0x2b6fb3 : 0xb93a34);
    for (let c = 0; c < 9; c++) {
      room.as('plain', 0.3);
      const colour = [0x2d74c4, 0x2d74c4, 0x1b8f84, 0xe8eaea, 0x1c1f22, 0x2d74c4, 0x7a4bb0, 0xe8eaea, 0x1b8f84][c]!;
      const path = (t: number) => v(side * 1.72 + (c - 4) * 0.045 + sin(t * 9 + c) * 0.012, 2.9 + 0.012 * (c % 3) + sin(t * 5 + c * 2) * 0.007, 4.4 - t * 21.4);
      for (let k = 0; k < 24; k++) room.stem(path(k / 24), path((k + 1) / 24), 0.017, 0.017, colour, 5);
    }
    for (let k = 0; k < 11; k++) {
      const z = 3.6 - k * 1.8;
      room.as('plain', 0.4);
      const drop = v(side * 1.2, 2.66, z);
      for (let e = 0; e < 5; e++) {
        const p = (t: number) => v(drop.x + side * 0.24 * t * t, 2.66 - 0.45 * t ** 0.8, drop.z + 0.09 * sin(t * 3));
        room.stem(p(e / 5), p((e + 1) / 5), 0.024, 0.024, 0xf0b400, 6);
      }
      room.as('metal', 0.5);
      for (const x of [1.12, 1.48, 1.96, 2.2]) room.stem(v(side * x, 2.7, z - 0.7), v(side * x, 3.9, z - 0.7), 0.007, 0.007, 0xa2a9ad, 5);
    }
  }
  // One continuous line of light over the aisle, hung in sections.
  const strip = lampTint(mood, dark ? 4.5 : 16);
  for (let i = 0; i < 6; i++) {
    const z = 3 - i * 3.4;
    room.as('plain', 0.4);
    room.box(0, 3.3, z, 0.075, 0.07, 1.55, 0xf4f6f6);
    room.as('plain', 0, dark ? 1.9 : 4.2);
    room.box(0, 3.292, z, 0.058, 0.006, 1.53, 0xffffff);
    room.lamp(1, 3.28, 0, z, 0.06, 1.53, strip);
    room.as('metal', 0.5);
    for (const e of [-1, 1]) room.stem(v(0, 3.36, z + e * 1.2), v(0, 3.9, z + e * 1.2), 0.004, 0.004, 0xb0b6b9, 4);
  }
  return { room, floor, glass, accent: new THREE.Color(0x1fbf92), lamps: dark ? 1.7 : 1, update: windFarm(site), view: { x: [-0.86, 0.86], z: [-12, 4.3], start: [0.16, 3.9], top: 2.5, sway: 0.24 } as const };
}

// A computer room as it looked before the web: cream cabinets, tape, a
// raised floor and green text, with thirty years of cable added on top.
function serverRoom(site: Site) {
  const { mood, rand, dark } = site;
  const room = new Room([-6, 0, -12.5], [6, 2.86, 5.2], { left: 0xb7a98c, right: 0xb7a98c, floor: 0x9d9685, ceiling: 0xcfcabb, back: 0x9a7a55, front: 0xb7a98c });
  const glass = new Room(room.lo, room.hi, room.shell);
  const floor = ground(room, 'tile', 0.5, 0xb9b19c);
  const cream = 0xe0d6bd,
    grey = 0x8d8a80,
    blue = 0x31618c,
    orange = 0xc8622a;
  const holes: Hole[] = [-8.6, -4.7, -0.8].map((u) => ({ u, hu: 1.45, y0: 1.02, y1: 2.34 }));
  wall(room, 0, room.lo[0], -1, room.lo[2], room.hi[2], room.hi[1], 0xc2b596, holes);
  glaze(room, glass, 0, room.lo[0], -1, holes, 2, 0x6d675a);
  wall(room, 0, room.hi[0], 1, room.lo[2], room.hi[2], room.hi[1], 0xc2b596);
  wall(room, 2, room.hi[2], 1, room.lo[0], room.hi[0], room.hi[1], 0xc2b596);
  wall(room, 2, room.lo[2], -1, room.lo[0], room.hi[0], room.hi[1], 0x8a6238, [], 'wood', 0.42);
  ceiling(room, 'ceiling', 0xe0dbcb);
  // Venetian blinds, half open and never quite level.
  room.as('plain', 0.35);
  for (const [k, o] of holes.entries()) {
    const drop = [1, 0.55, 0.82][k]!;
    const n = Math.floor(27 * drop);
    for (let i = 0; i < n; i++) {
      const y = o.y1 - 0.05 - i * 0.047,
        skew = (k - 1) * 0.02;
      room.face([v(-5.93, y - 0.012, o.u - 1.42), v(-5.93, y - 0.012 + skew, o.u + 1.42), v(-5.965, y + 0.018 + skew, o.u + 1.42), v(-5.965, y + 0.018, o.u - 1.42)], 0xd9d0b8);
    }
    room.box(-5.94, o.y1 - 0.04, o.u, 0.03, 0.045, 1.45, 0xcfc5aa);
  }
  // Fluorescent troffers in the ceiling grid. One tube is on its way out.
  let k = 0;
  for (const x of [-3.9, 0.3, 4.5])
    for (const z of [2.1, -1.5, -5.1, -8.7]) {
      const weak = ++k === 6;
      const level = (weak ? 0.22 : 1) * (dark ? 0.85 : 1);
      room.as('plain', 0, 3.1 * level);
      room.box(x, 2.846, z, 0.29, 0.01, 0.59, weak ? 0xf2dcae : 0xf6f4e2);
      room.as('plain', 0.3);
      for (let q = -2; q <= 2; q++) room.box(x, 2.832, z + q * 0.24, 0.29, 0.02, 0.006, 0xd6d2c2);
      room.lamp(1, 2.84, x, z, 0.29, 0.59, lampTint(mood, 7.2 * level * (dark ? 1 : 1.2)));
    }
  const cabinet = (x: number, z: number, angle: number, w: number, h: number, d: number, body: number) => {
    const o = placed(room, x, 0, z, angle);
    room.as('plain', 0.34);
    o.box(0, 0.09, 0, w, h - 0.09, d, body);
    room.as('plain', 0.1);
    o.box(0, 0, 0, w * 0.96, 0.09, d * 0.94, 0x34322d);
    const turned90 = abs(sin(angle)) > 0.7;
    room.block(x, 0, z, turned90 ? d : w, h, turned90 ? w : d, body);
    return o;
  };
  // Tape drives along the back wall.
  const reel = (o: ReturnType<typeof placed>, lx: number, ly: number, lz: number, r: number, wound: number, hub: number) => {
    const spin = rand() * 6;
    room.as('plain', 0.4);
    o.stem([lx, ly, lz], [lx, ly, lz + 0.012], r, r, 0xd8d4c8, 28);
    o.stem([lx, ly, lz + 0.012], [lx, ly, lz + 0.02], r * wound, r * wound, 0x3a2b22, 28);
    o.stem([lx, ly, lz + 0.02], [lx, ly, lz + 0.034], r * 0.36, r * 0.34, hub, 18);
    o.stem([lx, ly, lz + 0.034], [lx, ly, lz + 0.04], r * 0.15, r * 0.13, 0xe9e5da, 12);
    room.as('plain', 0.5);
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * 2 * PI) / 3;
      o.stem([lx + cos(a) * r * 0.4, ly + sin(a) * r * 0.4, lz + 0.03], [lx + cos(a) * r * 0.97, ly + sin(a) * r * 0.97, lz + 0.03], r * 0.075, r * 0.1, 0xe4e0d4, 6);
    }
    const disc = (z: number, radius: number, colour: number) =>
      room.face(Array.from({ length: 28 }, (_, i) => o.p(lx + cos((i * PI) / 14) * radius, ly + sin((i * PI) / 14) * radius, z)), colour);
    room.as('plain', 0.4);
    disc(lz + 0.0125, r, 0xcfcabd);
    disc(lz + 0.0205, r * wound, 0x4a372b);
    disc(lz + 0.0345, r * 0.35, hub);
  };
  for (let i = 0; i < 8; i++) {
    const x = -5.2 + i * 0.86;
    const o = cabinet(x, -11.85, 0, 0.41, 1.84, 0.4, cream);
    room.as('plain', 0.5);
    o.box(0, 1.62, 0.4, 0.4, 0.2, 0.012, i % 3 === 1 ? orange : blue);
    room.as('plain', 0.3);
    o.box(-0.2, 1.7, 0.413, 0.13, 0.035, 0.002, 0xe9e3d2);
    room.as('lamps', 0.4);
    room.face([o.p(0.06, 1.68, 0.414), o.p(0.34, 1.68, 0.414), o.p(0.34, 1.764, 0.414), o.p(0.06, 1.764, 0.414)], 0x1a1816);
    room.as('plain', 0.3);
    o.box(0, 0.86, 0.401, 0.36, 0.72, 0.004, 0x2b2824);
    reel(o, -0.165, 1.36, 0.41, 0.15, 0.55 + rand() * 0.35, i % 2 ? 0xb9442c : 0x2f6fa5);
    reel(o, 0.17, 1.12, 0.41, 0.15, 0.5 + rand() * 0.3, 0x2c2b29);
    room.as('metal', 0.5);
    o.box(0, 0.94, 0.415, 0.05, 0.1, 0.02, 0xb8b4a8);
    for (const [cx, cy] of [[-0.28, 1.1], [-0.05, 0.98], [0.06, 0.98]] as const) o.stem([cx, cy, 0.4], [cx, cy, 0.44], 0.018, 0.018, 0xc9c5ba, 10);
    room.as('plain', 0.25);
    for (let q = 0; q < 6; q++) o.box(0, 0.2 + q * 0.09, 0.402, 0.33, 0.03, 0.004, 0xb5aa8d);
    glass.as('plain', 0.95);
    glass.face([o.p(-0.36, 0.86, 0.468), o.p(0.36, 0.86, 0.468), o.p(0.36, 1.58, 0.468), o.p(-0.36, 1.58, 0.468)], 0xdfe6e0);
  }
  // Processor cabinets with a panel of indicator lamps.
  for (let i = 0; i < 4; i++) {
    const o = cabinet(2.5 + i * 0.94, -11.7, 0, 0.455, 2.02, 0.5, i === 1 ? blue : cream);
    room.as('plain', 0.3);
    o.box(0, 1.16, 0.5, 0.41, 0.72, 0.008, 0x211f1c);
    room.as('lamps', 0.4);
    room.face([o.p(-0.364, 1.24, 0.51), o.p(0.364, 1.24, 0.51), o.p(0.364, 1.772, 0.51), o.p(-0.364, 1.772, 0.51)], 0x171614);
    room.as('plain', 0.4);
    for (let q = 0; q < 12; q++) o.box(-0.34 + q * 0.062, 1.185, 0.512, 0.012, 0.03, 0.008, q % 4 ? 0xdcd6c6 : orange);
    room.as('plain', 0.2);
    for (let q = 0; q < 13; q++) o.box(0, 0.2 + q * 0.07, 0.502, 0.36, 0.028, 0.004, 0xa99e82);
    o.box(0, 1.92, 0.502, 0.41, 0.05, 0.004, 0xb8ae94);
  }
  // Later racks down the right-hand side, patched by many hands.
  for (let i = 0; i < 6; i++) {
    const z = -8.6 + i * 1.02;
    const o = placed(room, 5.0, 0, z, -PI / 2);
    room.block(5.0, 0, z, 0.42, 2.1, 0.36, 0x4b4a46);
    room.as('plain', 0.4);
    for (const e of [-1, 1]) {
      o.box(e * 0.3, 0, 0.38, 0.03, 2.1, 0.03, grey);
      o.box(e * 0.3, 0, -0.38, 0.03, 2.1, 0.03, grey);
      o.box(e * 0.3, 0, 0, 0.03, 0.06, 0.42, grey);
    }
    o.box(0, 2.06, 0, 0.33, 0.04, 0.41, grey);
    room.as('servers', 0.35);
    room.face([o.p(-0.27, 0.1, 0.35), o.p(0.27, 0.1, 0.35), o.p(0.27, 2.02, 0.35), o.p(-0.27, 2.02, 0.35)], 0x9a9484);
    room.as('plain', 0.2);
    o.box(0, 0.1, 0.1, 0.27, 1.92, 0.24, 0x2f2d2a);
    const tones = [0xb7b2a4, 0x2f66a8, 0xd9a521, 0xa9352b, 0x3c7d46, 0xb7b2a4, 0x2f66a8, 0xe6e2d6];
    for (let c = 0; c < 26; c++) {
      const x0 = -0.24 + rand() * 0.48,
        x1 = -0.27 + rand() * 0.56,
        y0 = 0.5 + rand() * 1.45,
        y1 = 0.25 + rand() * 1.55,
        sag = 0.12 + rand() * 0.4,
        out = 0.05 + rand() * 0.13;
      const path = (t: number) => o.p(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t) * 0.6, 0.36 + out * sin(PI * t));
      room.as('plain', 0.35);
      const tone = tones[Math.floor(rand() * tones.length)]!;
      for (let q = 0; q < 9; q++) room.stem(path(q / 9), path((q + 1) / 9), 0.0062, 0.0062, tone, 5);
    }
  }
  // The operator's desk, with two terminals and a listing that runs onto the floor.
  const desk = (x: number, z: number, angle: number, w: number, d: number) => {
    const o = placed(room, x, 0, z, angle);
    room.as('wood', 0.4);
    o.box(0, 0.7, 0, w, 0.035, d, 0x9a6b3f);
    room.as('plain', 0.3);
    for (const e of [-1, 1]) o.box(e * (w - 0.03), 0, 0, 0.02, 0.7, d - 0.04, 0xcfc4a8);
    o.box(w * 0.62, 0.3, -0.04, w * 0.32, 0.4, d - 0.08, 0xcfc4a8);
    room.as('metal', 0.5);
    for (const y of [0.42, 0.6]) o.box(w * 0.62, y, d - 0.11, 0.07, 0.014, 0.012, 0x8c887c);
    room.block(x, 0.66, z, abs(cos(angle)) * w + abs(sin(angle)) * d, 0.08, abs(sin(angle)) * w + abs(cos(angle)) * d, 0x9a6b3f);
    room.contact(x, z, w * 0.8, d * 0.7, 0.42, 0.5);
    return o;
  };
  const terminal = (o: ReturnType<typeof placed>, lx: number, lz: number, tone: number, glowTone: readonly number[]) => {
    room.as('plain', 0.35);
    o.pad(lx, 0.735, lz, 0.17, 0.045, 0.15, tone, 0, 0, 0.03);
    o.pad(lx, 0.79, lz + 0.01, 0.23, 0.35, 0.18, tone, 0, 0, 0.045);
    o.box(lx, 0.84, lz - 0.24, 0.15, 0.24, 0.1, tone);
    room.as('plain', 0.2);
    o.box(lx, 0.825, lz + 0.178, 0.188, 0.28, 0.012, 0x37342e);
    // A bulged tube: a grid of slightly domed facets catches the ceiling lights.
    room.as('plain', 0.94, 0.16);
    const tube = (u: number, w: number) => o.p(lx + u * 0.16, 0.965 + w * 0.118, lz + 0.192 + 0.02 * (1 - u * u * 0.7 - w * w * 0.6));
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 6; j++) {
        const u = i / 4 - 1,
          w = j / 3 - 1;
        room.face([tube(u, w), tube(u + 0.25, w), tube(u + 0.25, w + 1 / 3), tube(u, w + 1 / 3)], 0x0c1a12);
      }
    screenText(room, (px, py, pz) => o.p(lx + px, 0.965 + py, lz + 0.213 + pz - 0.02 * ((px / 0.16) ** 2 * 0.7 + (py / 0.118) ** 2 * 0.6)), 0.27, 0.2, 14, glowTone, dark ? 2.6 : 1.9, rand);
    room.as('plain', 0.3);
    o.box(lx, 0.737, lz + 0.36, 0.215, 0.028, 0.085, tone);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) o.box(lx - 0.182 + c * 0.028, 0.765, lz + 0.31 + r * 0.03, 0.0115, 0.009, 0.012, c > 11 || r === 3 ? 0x6e6a5f : 0x3b3833);
  };
  const a = desk(-0.55, -2.7, 0, 1.15, 0.42);
  terminal(a, -0.5, -0.12, 0xd9cfb4, [0x56ff8a, 0x35e06c]);
  terminal(a, 0.28, -0.14, 0xc9bfa6, [0xffb545, 0xff9d24]);
  const b = desk(1.02, -3.42, -PI / 2, 0.82, 0.36);
  room.as('plain', 0.2);
  for (let i = 0; i < 9; i++) a.box(0.86 + (i % 2) * 0.006, 0.736 + i * 0.012, 0.1, 0.15, 0.011, 0.2, i % 2 ? 0xe9efe2 : 0xcfe0c8);
  // Mugs, a handset and binders.
  room.as('plain', 0.55);
  const mug = a.p(-0.98, 0.735, 0.12);
  turned(room, mug.x, mug.y, mug.z, [[0, 0], [0.036, 0], [0.041, 0.09], [0.036, 0.088], [0.033, 0.012]], 0xb5432c, 14);
  room.as('plain', 0.4);
  b.pad(-0.42, 0.735, 0.06, 0.1, 0.06, 0.12, 0xc4552a, 0, 0, 0.03);
  b.stem([-0.52, 0.82, 0.02], [-0.32, 0.82, 0.02], 0.022, 0.022, 0xc4552a, 10);
  for (let i = 0; i < 7; i++) b.box(0.05 + i * 0.076, 0.736, -0.14, 0.034, 0.31 - (i % 3) * 0.012, 0.13, [0x8c2f28, 0x2c4f7a, 0x2c4f7a, 0x3c6b45, 0xc9a13a, 0x8c2f28, 0x37342e][i]!);
  taskChair(room, -0.72, -1.72, PI + 0.42, 0xc4602c, 0x4a4740);
  // Line printer and its paper.
  const pr = cabinet(-3.55, -4.2, PI / 2 - 0.12, 0.62, 1.06, 0.4, cream);
  room.as('plain', 0.6);
  pr.box(0, 1.06, 0, 0.55, 0.12, 0.3, 0x55524a);
  room.as('plain', 0.3);
  pr.box(-0.35, 0.86, 0.401, 0.2, 0.12, 0.006, blue);
  room.as('plain', 0.15);
  const paper = (t: number) => (t < 0.45 ? [1.06 - t * 1.9, 0.42 + 0.05 * sin(t * 7)] : [0.21 + 0.03 * sin(t * 40), 0.42 + (t - 0.45) * 0.62]) as [number, number];
  for (let i = 0; i < 44; i++) {
    const [y0, z0] = paper(i / 44),
      [y1, z1] = paper((i + 1) / 44);
    room.face([pr.p(-0.24, y0, z0), pr.p(0.24, y0, z0), pr.p(0.24, y1, z1), pr.p(-0.24, y1, z1)], i % 2 ? 0xf1f3ea : 0xc4dcc0);
  }
  for (let i = 0; i < 12; i++) pr.box(0.01 * sin(i * 2), 0.002 + i * 0.012, 0.6, 0.24, 0.01, 0.15, i % 2 ? 0xeef1e6 : 0xd3e4cd);
  // Washing-machine disk drives, with their packs on show.
  for (let i = 0; i < 4; i++) {
    const o = cabinet(-5.2, -9.4 + i * 1.0, PI / 2, 0.42, 0.98, 0.42, i === 2 ? orange : cream);
    room.as('plain', 0.5);
    o.box(0, 0.78, 0.421, 0.4, 0.12, 0.006, 0x37342e);
    room.as('lamps', 0.3);
    room.face([o.p(0.06, 0.8, 0.43), o.p(0.34, 0.8, 0.43), o.p(0.34, 0.884, 0.43), o.p(0.06, 0.884, 0.43)], 0x1a1816);
    const c = o.p(0, 0.98, 0);
    room.as('metal', 0.7);
    for (let q = 0; q < 5; q++) turned(room, c.x, c.y + 0.02 + q * 0.026, c.z, [[0.03, 0], [0.18, 0], [0.18, 0.006], [0.03, 0.006]], 0xb9a98c, 22);
    glass.as('plain', 0.95);
    turned(glass, c.x, c.y, c.z, [[0.2, 0], [0.2, 0.15], [0.17, 0.17], [0, 0.175]], 0xe5e2d2, 20);
  }
  // A floor panel lifted for the electrician, and the reason it was lifted.
  floor.as('plain', 0.05);
  inlay(floor, 2.1, 2.7, -1.2, -0.6, 0x14120f, 0.004);
  room.as('tile', 0.4);
  const tip = placed(room, 3.12, 0, -0.92, -PI / 2);
  room.face([tip.p(-0.3, 0.0, 0.1), tip.p(0.3, 0.0, 0.1), tip.p(0.3, 0.57, -0.1), tip.p(-0.3, 0.57, -0.1)], 0xb9b19c);
  room.face([tip.p(-0.3, 0.0, 0.07), tip.p(0.3, 0.0, 0.07), tip.p(0.3, 0.57, -0.13), tip.p(-0.3, 0.57, -0.13)], 0x7a766a);
  for (let c = 0; c < 9; c++) {
    room.as('plain', 0.35);
    const tone = [0x2b2926, 0x8a8678, 0x2f66a8, 0x2b2926, 0xd9a521, 0x2b2926, 0x8a8678, 0xa9352b, 0x2b2926][c]!;
    const path = (t: number) => v(2.2 + c * 0.052 + t * (1.1 + c * 0.1) * t, 0.012 + 0.2 * sin(PI * min(1, t * 1.7)) * max(0, 1 - t), -0.9 + sin(t * 5 + c) * 0.18 - t * (0.5 + c * 0.16));
    for (let q = 0; q < 16; q++) room.stem(path(q / 16), path((q + 1) / 16), 0.013, 0.013, tone, 6);
  }
  room.contact(2.4, -0.9, 0.34, 0.34, 0.5, 0.2);
  // Wall clock, extinguisher, notice and a hardy office plant.
  room.as('plain', 0.4);
  room.stem(v(1.86, 2.36, -12.49), v(1.86, 2.36, -12.44), 0.17, 0.17, 0x2c2a26, 26);
  room.face(Array.from({ length: 26 }, (_, i) => v(1.86 + cos((i * PI) / 13) * 0.152, 2.36 + sin((i * PI) / 13) * 0.152, -12.436)), 0xf1ecdd);
  for (const [ang, len, w] of [[0.62, 0.115, 0.006], [2.36, 0.08, 0.008]] as const)
    room.stem(v(1.86, 2.36, -12.432), v(1.86 + sin(ang) * len, 2.36 + cos(ang) * len, -12.432), w, w * 0.7, 0x23211d, 5);
  room.as('plain', 0.6);
  turned(room, 5.72, 0.5, -1.6, [[0, 0], [0.075, 0], [0.075, 0.42], [0.05, 0.48], [0.02, 0.52]], 0xb52a20, 16);
  plant(room, 'snake', -5.45, 0, 1.2, 1.05, rand, 0xa4583a);
  plant(room, 'trailing', 4.72, 2.1, -4.5, 0.5, rand, 0xc9bfa6);
  // Trays of loose cable over the racks.
  room.as('metal', 0.4);
  for (const e of [-1, 1]) room.box(5.0 + e * 0.2, 2.42, -6, 0.01, 0.07, 3.6, 0x8f8b80);
  for (let q = 0; q < 24; q++) room.box(5.0, 2.42, -9.4 + q * 0.3, 0.2, 0.012, 0.012, 0x8f8b80);
  for (let c = 0; c < 8; c++) {
    room.as('plain', 0.3);
    const path = (t: number) => v(4.86 + c * 0.04 + sin(t * 7 + c) * 0.03, 2.45 + 0.02 * (c % 3) + 0.012 * sin(t * 13 + c), -9.6 + t * 7.2);
    for (let q = 0; q < 22; q++) room.stem(path(q / 22), path((q + 1) / 22), 0.015, 0.015, [0x2b2926, 0x8a8678, 0x2f66a8, 0xb7b2a4][c % 4]!, 5);
  }
  skyline(site, 5.5, [0.7, 2.5], 14);
  return { room, floor, glass, accent: new THREE.Color(0x36d46a), lamps: dark ? 1.5 : 1.05, worn: 1, view: { x: [-3.1, 3.4], z: [-0.9, 4.6], start: [0.5, 1.75], top: 2.4, sway: 0.36 } as const };
}

function office(site: Site) {
  const { mood, rand, dark } = site;
  const room = new Room([-7.4, 0, -17], [7.4, 3.5, 7], { left: 0xe7e4dc, right: 0xb99a72, floor: 0xa08a6d, ceiling: 0xe9e7e0, back: 0xc9c7c1, front: 0xe7e4dc });
  const glass = new Room(room.lo, room.hi, room.shell);
  const floor = ground(room, 'wood', 0.62, 0xbf9b6e);
  const oak = 0xcaa06c,
    white = 0xeceae5,
    ink = 0x24282b;
  const side: Hole[] = [-14.6, -9.8, -5, -0.2, 4.6].map((u) => ({ u, hu: 2.3, y0: 0.08, y1: 3.2 }));
  const end: Hole[] = [{ u: -4.7, hu: 2.6, y0: 0.08, y1: 3.2 }, { u: 0.75, hu: 2.6, y0: 0.08, y1: 3.2 }];
  wall(room, 0, room.lo[0], -1, room.lo[2], room.hi[2], room.hi[1], 0xe7e4dc, side);
  wall(room, 2, room.lo[2], -1, room.lo[0], room.hi[0], room.hi[1], 0xc2c0ba, end, 'concrete', 0.12);
  wall(room, 0, room.hi[0], 1, room.lo[2], room.hi[2], room.hi[1], 0xe4e0d6);
  wall(room, 2, room.hi[2], 1, room.lo[0], room.hi[0], room.hi[1], 0xe7e4dc);
  glaze(room, glass, 0, room.lo[0], -1, side, 2, ink);
  glaze(room, glass, 2, room.lo[2], -1, end, 2, ink);
  ceiling(room, 'plain', 0xefede7);
  // Carpet under each block of desks keeps the timber aisle clear.
  floor.as('carpet', 0);
  inlay(floor, -6.3, -0.35, -14.9, 0.2, 0x6f7c7a);
  inlay(floor, 1.75, 5.7, -14.9, 0.2, 0x6f7c7a);
  // Timber fins across the ceiling.
  room.as('wood', 0.25);
  for (let i = 0; i < 25; i++) room.box(-6.4 + i * 0.52, 3.2, -5.4, 0.022, 0.2, 11.2, 0xdcb887);
  const strip = lampTint(mood, dark ? 17 : 10);
  const screens = [0xe8edf0, 0x7fd6b8, 0x8bb8ff, 0xf3b272, 0xc6a5f5];
  const rows = [-1.2, -4.9, -8.6, -12.3];
  const bench = (cx: number, z: number, seats: number) => {
    const w = 0.8 * seats;
    room.as('wood', 0.42);
    room.box(cx, 0.715, z, w, 0.028, 0.8, 0xd9b98a);
    room.block(cx, 0.7, z, w, 0.05, 0.8, 0xd9b98a);
    room.contact(cx, z, w * 0.94, 0.6, 0.34, 0.6);
    room.as('plain', 0.4);
    for (let i = 0; i <= seats; i++) {
      const x = cx - w + 0.05 + (i * (2 * w - 0.1)) / seats;
      for (const e of [-1, 1]) room.box(x, 0, z + e * 0.62, 0.025, 0.71, 0.025, white);
      room.box(x, 0.66, z, 0.025, 0.05, 0.64, white);
    }
    // A felt screen between facing desks.
    room.as('fabric', 0);
    room.box(cx, 0.74, z, w - 0.02, 0.36, 0.014, 0x55746a);
    for (let i = 0; i < seats; i++)
      for (const face of [1, -1] as const) {
        const x = cx - w + 0.8 + i * 1.6;
        const o = placed(room, x, 0.743, z + face * 0.42, face > 0 ? 0 : PI);
        const wide = 0.31 + (rand() < 0.35 ? 0.09 : 0);
        const tilt = (rand() - 0.5) * 0.1;
        room.as('metal', 0.55);
        o.stem([tilt, 0, -0.22], [tilt, 0.32, -0.22], 0.014, 0.012, 0xa9aeb1, 8);
        o.box(tilt, 0, -0.22, 0.11, 0.012, 0.08, 0xa9aeb1);
        room.as('plain', 0.5);
        o.pad(tilt, 0.22, -0.19, wide, 0.36, 0.014, 0x1b1e20, 0, 0, 0.012);
        room.as('plain', 0.9, 0.5);
        o.box(tilt, 0.231, -0.177, wide - 0.012, 0.338, 0.002, rand() < 0.75 ? 0x0e1418 : 0x14303a);
        const style = rand();
        if (face > 0) {
          const local = (px: number, py: number, pz: number) => o.p(tilt + px, 0.4 + py, -0.1735 + pz);
          if (style < 0.68) {
            screenText(room, (px, py, pz) => local(px + wide * 0.16, py, pz), wide * 1.5, 0.3, 22, screens, dark ? 1.5 : 1.15, rand);
            room.as('plain', 0, 0.35);
            o.box(tilt - wide * 0.82, 0.235, -0.1745, wide * 0.14, 0.33, 0.001, 0x3b4650);
          } else {
            // A dashboard: bars, a line and a few tiles.
            room.as('plain', 0, dark ? 1.4 : 1.1);
            for (let q = 0; q < 14; q++) {
              const h = 0.03 + rand() * 0.11;
              room.face([local(-wide * 0.85 + q * 0.026, -0.13, 0), local(-wide * 0.85 + q * 0.026 + 0.017, -0.13, 0), local(-wide * 0.85 + q * 0.026 + 0.017, -0.13 + h, 0), local(-wide * 0.85 + q * 0.026, -0.13 + h, 0)], q % 5 === 2 ? 0xf3b272 : 0x49c7a0);
            }
            for (let q = 0; q < 3; q++) room.face([local(-wide * 0.85 + q * wide * 0.6, 0.06, 0), local(-wide * 0.42 + q * wide * 0.6, 0.06, 0), local(-wide * 0.42 + q * wide * 0.6, 0.14, 0), local(-wide * 0.85 + q * wide * 0.6, 0.14, 0)], [0x2f7fd0, 0x275f58, 0x74518f][q]!);
          }
        }
        room.as('plain', 0.35);
        o.box(tilt - 0.03, 0, 0.12, 0.2, 0.014, 0.06, rand() < 0.5 ? 0xdfe1e0 : 0x2b2f32);
        o.pad(tilt + 0.24, 0, 0.13, 0.028, 0.026, 0.045, 0xe6e7e5, 0, 0, 0.02);
        const extra = rand();
        const spot = o.p(tilt + 0.55, 0, -0.02);
        if (extra < 0.36) plant(room, rand() < 0.5 ? 'fern' : 'snake', spot.x, spot.y, spot.z, 0.27, rand, [0xe8e4dc, 0xb7694a, 0x2f3a3c][Math.floor(rand() * 3)]!);
        else if (extra < 0.72) {
          room.as('plain', 0.6);
          turned(room, spot.x, spot.y, spot.z, [[0, 0], [0.034, 0], [0.039, 0.088], [0.034, 0.086], [0.03, 0.01]], [0xe9e5dc, 0x2f6a5c, 0xd08a3c, 0x30363a][Math.floor(rand() * 4)]!, 14);
        } else {
          room.as('plain', 0.2);
          o.box(0.56, 0, 0, 0.1, 0.02, 0.14, 0x2f6a5c);
          o.box(0.555, 0.02, 0.005, 0.09, 0.016, 0.13, 0xd9c9a6);
        }
        if (rand() < 0.9)
          taskChair(room, x + (rand() - 0.5) * 0.2, z + face * (1.2 + rand() * 0.24), (face > 0 ? PI : 0) + (rand() - 0.5) * 0.9, [0x3c5f58, 0x4c5358, 0x3c5f58, 0xb0703c][Math.floor(rand() * 4)]!);
      }
    // A slim pendant over the bench.
    room.as('plain', 0.4);
    room.box(cx, 2.32, z, w * 0.86, 0.05, 0.035, ink);
    room.as('plain', 0, dark ? 3.4 : 2.6);
    room.box(cx, 2.313, z, w * 0.85, 0.006, 0.027, 0xfff0d6);
    room.lamp(1, 2.3, cx, z, w * 0.85, 0.05, strip);
    room.as('metal', 0.4);
    for (const e of [-1, 1]) room.stem(v(cx + e * w * 0.6, 2.36, z), v(cx + e * w * 0.6, 3.5, z), 0.004, 0.004, 0x4a4f52, 4);
  };
  for (const z of rows) {
    bench(-3.35, z, 3);
    bench(3.75, z, 2);
    // Planting along both sides of the aisle.
    for (const [x, half] of [[-0.62, 0.17], [1.86, 0.17]] as const) {
      room.as('plain', 0.3);
      room.solid(x, 0, z, half, 0.62, 0.8, 0x2f3b3b);
      for (let i = 0; i < 6; i++) plant(room, (['fern', 'fern', 'snake', 'monstera', 'fern', 'fern'] as const)[(i + abs(Math.round(z))) % 6]!, x, 0.6, z - 0.66 + i * 0.265, 0.5 + rand() * 0.3, rand, false);
    }
  }
  // Open shelving on the right, with books and trailing plants.
  room.as('wood', 0.35);
  for (let i = 0; i < 8; i++) room.box(7.2, 0, -14 + i * 2, 0.2, 2.75, 0.022, oak);
  room.block(7.2, 0, -7, 0.2, 2.75, 7, oak);
  for (let r = 0; r < 6; r++) {
    room.as('wood', 0.35);
    room.box(7.2, 0.1 + r * 0.53, -7, 0.2, 0.028, 7, oak);
    if (r === 5) continue;
    for (let i = 0; i < 7; i++) {
      const z = -13 + i * 2,
        y = 0.13 + r * 0.53,
        what = rand();
      if (what < 0.5) {
        let at = z - 0.88;
        const n = 8 + Math.floor(rand() * 14);
        for (let q = 0; q < n; q++) {
          const t = 0.012 + rand() * 0.022;
          room.as('plain', 0.18);
          room.box(7.14, y, at + t, 0.09 + rand() * 0.03, 0.2 + rand() * 0.12, t * 0.94, [0xe8e2d4, 0x2f6a5c, 0x33464f, 0xc9793f, 0xd8c39a, 0x7a8f86, 0x9f3f34][Math.floor(rand() * 7)]!);
          at += t * 2;
        }
      } else if (what < 0.82) plant(room, r > 2 ? 'trailing' : 'fern', 7.12, y, z + (rand() - 0.5), 0.34 + rand() * 0.16, rand, [0xe8e4dc, 0xb7694a, 0x2f3a3c][Math.floor(rand() * 3)]!);
      else {
        room.as('plain', 0.5);
        turned(room, 7.12, y, z, [[0, 0], [0.07, 0], [0.11, 0.08], [0.09, 0.19], [0.04, 0.25], [0.05, 0.29]], [0xd9c9a6, 0x2f6a5c, 0xc9793f][Math.floor(rand() * 3)]!, 16);
      }
    }
  }
  // Notes on the concrete wall at the far end.
  room.as('plain', 0.5);
  room.box(5.5, 0.85, -16.97, 1.35, 1.7, 0.02, 0xf3f3f0);
  room.as('plain', 0.1);
  for (let i = 0; i < 38; i++) {
    const col = i % 4;
    room.box(4.5 + col * 0.64 + (rand() - 0.5) * 0.28, 1.0 + Math.floor(i / 4) * 0.15 + rand() * 0.02, -16.945, 0.055, 0.11, 0.003, [0xf6cf57, 0x7fc8b4, 0xf09a6a, 0x9cc1ea][(col + Math.floor(rand() * 2)) % 4]!);
  }
  // Big plants by the glass and beside the lens.
  plant(room, 'fiddle', -6.75, 0, 0.6, 2.35, rand);
  plant(room, 'palm', -6.7, 0, -7, 2.3, rand, 0x2f3a3c);
  plant(room, 'fiddle', -6.8, 0, -15.6, 2.4, rand);
  plant(room, 'monstera', 3.55, 0, -16.2, 1.7, rand);
  plant(room, 'palm', 3.05, 0, 2.05, 2.0, rand, 0xd9d4c8);
  plant(room, 'monstera', -2.3, 0, 1.7, 1.25, rand, 0xb7694a);
  skyline(site, 24, [-0.55, 2.1], 15);
  return { room, floor, glass, accent: new THREE.Color(0x36d4a0), lamps: 1, view: { x: [-5.6, 6], z: [-14, 6.2], start: [0.72, 5.1], top: 2.9, sway: 0.6 } as const };
}

function boardroom(site: Site) {
  const { mood, rand, dark } = site;
  const room = new Room([-4.5, 0, -8.6], [4.5, 3.2, 5.4], { left: 0xe9e4da, right: 0xb58a5c, floor: 0x8f6f4e, ceiling: 0xefece5, back: 0x46653a, front: 0xe9e4da });
  const glass = new Room(room.lo, room.hi, room.shell);
  const floor = ground(room, 'wood', 0.66, 0xa9835a);
  const oak = 0xb98a58,
    ink = 0x23272a;
  const side: Hole[] = [-6.9, -3.7, -0.5, 2.7].map((u) => ({ u, hu: 1.5, y0: 0.05, y1: 2.92 }));
  wall(room, 0, room.lo[0], -1, room.lo[2], room.hi[2], room.hi[1], 0xeae6dd, side);
  glaze(room, glass, 0, room.lo[0], -1, side, 2, ink);
  wall(room, 0, room.hi[0], 1, room.lo[2], room.hi[2], room.hi[1], 0x6b4d30);
  wall(room, 2, room.lo[2], -1, room.lo[0], room.hi[0], room.hi[1], 0x39422f);
  wall(room, 2, room.hi[2], 1, room.lo[0], room.hi[0], room.hi[1], 0xeae6dd);
  ceiling(room, 'plain', 0xf2efe8);
  // Slatted oak and a wall screen on the right.
  room.as('wood', 0.38);
  for (let i = 0; i < 118; i++) {
    const z = 5.3 - i * 0.118;
    if (z > -4.7 && z < -1.3) {
      room.box(4.46, 0, z, 0.03, 0.72, 0.034, oak);
      room.box(4.46, 2.36, z, 0.03, 0.84, 0.034, oak);
    } else room.box(4.46, 0, z, 0.03, 3.2, 0.034, oak);
  }
  room.as('plain', 0.55);
  room.box(4.45, 0.8, -3, 0.03, 1.48, 1.32, 0x121518);
  room.as('plain', 0.9, 0.7);
  room.box(4.415, 0.83, -3, 0.004, 1.42, 1.29, 0x16323a);
  const wallScreen = placed(room, 4.408, 1.54, -3, -PI / 2);
  room.as('plain', 0, dark ? 1.3 : 1);
  for (let i = 0; i < 9; i++) wallScreen.box(-1.0 + i * 0.13, -0.5, 0, 0.042, 0.16 + 0.07 * i + 0.1 * sin(i * 2.3), 0.001, i > 6 ? 0xf3b272 : 0x49c7a0);
  for (let i = 0; i < 5; i++) wallScreen.box(0.62, 0.36 - i * 0.16, 0, 0.42 - 0.07 * (i % 3), 0.035, 0.001, 0xd9e6e6);
  wallScreen.box(-0.62, 0.44, 0, 0.46, 0.07, 0.001, 0xeef4f4);
  // A planted wall behind the head of the table, washed from above.
  room.as('fabric', 0);
  room.box(0, 0.42, -8.52, 3.9, 2.42, 0.07, 0x27331f);
  room.as('wood', 0.38);
  room.box(0, 0.3, -8.42, 4.02, 0.12, 0.2, oak);
  room.box(0, 2.84, -8.42, 4.02, 0.09, 0.2, oak);
  for (const e of [-1, 1]) room.box(e * 3.96, 0.3, -8.42, 0.06, 2.6, 0.2, oak);
  room.box(0, 0, -8.42, 3.9, 0.3, 0.14, 0x59422b);
  const lift = room.positions.length;
  // The planting is laid out along z, then turned to face the table.
  livingWall(room, 1, -8.45, -3.86, 3.86, 0.44, 2.82, 5200, rand);
  for (let i = lift; i < room.positions.length; i += 3) {
    const x = room.positions[i]!;
    room.positions[i] = room.positions[i + 2]!;
    room.positions[i + 2] = x;
  }
  const wash = lampTint(mood, dark ? 9 : 6);
  room.as('plain', 0, dark ? 3 : 2.2);
  room.box(0, 2.826, -8.24, 3.85, 0.008, 0.02, 0xffedcc);
  room.lamp(1, 2.82, 0, -8.2, 3.8, 0.06, wash);
  // The table: a long rounded slab on two drum legs.
  const half = 2.75;
  const outline = (y: number, inset: number) =>
    Array.from({ length: 72 }, (_, i) => {
      const a = (i * 2 * PI) / 72;
      const c = cos(a),
        s = sin(a);
      return v(Math.sign(c) * abs(c) ** 0.62 * (0.74 - inset), y, -2.35 + Math.sign(s) * abs(s) ** 0.36 * (half - inset));
    });
  const lids: [number, number][] = [[0.688, 0.1], [0.7, 0.012], [0.722, 0], [0.737, 0.004], [0.743, 0.014]];
  room.as('wood', 0.9);
  for (let j = 1; j < lids.length; j++) {
    const lo = outline(...lids[j - 1]!),
      hi = outline(...lids[j]!);
    for (let i = 0; i < 72; i++) room.face([lo[i]!, lo[(i + 1) % 72]!, hi[(i + 1) % 72]!, hi[i]!], 0x8a5a34);
  }
  room.face(outline(0.743, 0.014), 0x96643b);
  room.face(outline(0.688, 0.1), 0x5b3c24);
  room.block(0, 0.66, -2.35, 0.7, 0.085, half - 0.05, 0x8a5a34);
  room.contact(0, -2.35, 0.55, half - 0.3, 0.46, 0.6);
  for (const e of [-1, 1]) {
    room.as('wood', 0.4);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * PI) / n;
      room.stem(v(cos(t) * 0.3, 0.02, -2.35 + e * 1.5 + sin(t) * 0.3), v(cos(t) * 0.3, 0.69, -2.35 + e * 1.5 + sin(t) * 0.3), 0.036, 0.036, 0x6b4729, 6);
    }
    room.block(0, 0, -2.35 + e * 1.5, 0.3, 0.68, 0.3, 0x6b4729);
  }
  // Rug, chairs and places set for a meeting.
  floor.as('carpet', 0);
  inlay(floor, -2.35, 2.35, -6.2, 1.5, 0x8f9a8c);
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const z = -4.35 + i * 1.02;
      const pulled = rand() < 0.22 ? 0.26 : 0;
      meetingChair(room, s * (1.2 + pulled + rand() * 0.05), z, s > 0 ? -PI / 2 + (rand() - 0.5) * (0.22 + pulled * 2) : PI / 2 + (rand() - 0.5) * (0.22 + pulled * 2), i % 2 ? 0x7d8f7c : 0x6d8270);
      const seat = placed(room, s * 0.5, 0.744, z, s > 0 ? -PI / 2 + PI : PI / 2 + PI);
      const what = rand();
      if (what < 0.42) {
        room.as('metal', 0.55);
        seat.pad(0, 0, 0.02, 0.155, 0.012, 0.11, 0xb7bbbd, 0, 0, 0.012);
        seat.pad(0, 0.012, -0.13, 0.155, 0.21, 0.006, 0xaeb3b5, 0, 0, 0.006);
        room.as('plain', 0.8, 0.7);
        seat.box(0, 0.024, -0.122, 0.143, 0.18, 0.001, 0x173640);
        room.as('plain', 0.2);
        seat.box(0, 0.0125, 0.0, 0.13, 0.001, 0.05, 0x2b2f32);
      } else if (what < 0.8) {
        room.as('plain', 0.22);
        seat.pad(0, 0, 0.02, 0.08, 0.014, 0.115, i % 2 ? 0x2f4a40 : 0xb7694a, 0, 0, 0.01);
        room.as('metal', 0.6);
        seat.stem([0.11, 0.008, -0.05], [0.13, 0.008, 0.09], 0.0045, 0.0035, 0x33383b, 6);
      }
      const cup = seat.p(-0.2, 0, -0.1);
      glass.as('servers', 0.95);
      turned(glass, cup.x, cup.y, cup.z, [[0, 0.002], [0.03, 0.002], [0.034, 0.105], [0.032, 0.105], [0.0285, 0.01]], 0xe9f4f5, 16);
    }
  meetingChair(room, 0, -5.55, 0, 0x4f5f55);
  // Greenery down the middle of the table.
  for (const [z, kind, tone] of [[-3.7, 'fern', 0xe8e4dc], [-2.35, 'trailing', 0x2f3a3c], [-1.05, 'fern', 0xe8e4dc]] as const) plant(room, kind === 'trailing' ? 'snake' : kind, 0, 0.744, z, 0.38, rand, tone);
  // A long oval pendant.
  const loop = (k: number) => {
    const t = (k * 2 * PI) / 84;
    const c = cos(t),
      s = sin(t);
    return v(Math.sign(c) * abs(c) ** 0.7 * 0.4, 2.26, -2.35 + Math.sign(s) * abs(s) ** 0.42 * 1.95);
  };
  for (let k = 0; k < 84; k++) {
    room.as('plain', 0.5);
    room.stem(loop(k), loop(k + 1), 0.026, 0.026, 0x2a2d2f, 8);
    room.as('plain', 0, dark ? 4 : 2.8);
    const a = loop(k),
      b = loop(k + 1);
    a.y = b.y = 2.231;
    room.stem(a, b, 0.012, 0.012, 0xffe9c4, 5);
  }
  for (const e of [-1, 1]) room.lamp(1, 2.23, e * 0.4, -2.35, 0.04, 1.8, lampTint(mood, dark ? 15 : 10));
  room.as('metal', 0.4);
  for (const z of [-3.9, -0.8]) for (const e of [-1, 1]) room.stem(v(e * 0.38, 2.27, z), v(e * 0.16, 3.2, z), 0.003, 0.003, 0x3a3e41, 4);
  for (const x of [-2.7, 2.7])
    for (const z of [2.4, -1, -4.4]) {
      room.as('plain', 0, dark ? 3 : 2);
      room.stem(v(x, 3.19, z), v(x, 3.199, z), 0.06, 0.06, 0xffe9c4, 14);
      room.face(Array.from({ length: 14 }, (_, i) => v(x + cos((i * PI) / 7) * 0.055, 3.188, z + sin((i * PI) / 7) * 0.055)), 0xffe9c4);
      room.lamp(1, 3.18, x, z, 0.12, 0.12, lampTint(mood, dark ? 15 : 9));
    }
  // Potted plants at the windows, the corners and beside the lens.
  plant(room, 'fiddle', -3.75, 0, -7.4, 2.55, rand);
  plant(room, 'palm', -3.85, 0, -5.1, 2.0, rand, 0x2f3a3c);
  plant(room, 'monstera', -3.8, 0, -2.4, 1.3, rand, 0xb7694a);
  plant(room, 'olive', -3.75, 0, 0.35, 2.25, rand, 0xd9d4c8);
  plant(room, 'fiddle', 3.7, 0, -7.2, 2.45, rand, 0x2f3a3c);
  plant(room, 'snake', 3.95, 0, -5.4, 1.15, rand);
  plant(room, 'palm', 3.55, 0, 0.75, 2.15, rand);
  plant(room, 'fern', 3.9, 0, -0.55, 0.85, rand, 0xb7694a);
  skyline(site, 9, [0.5, 2.7], 17);
  return { room, floor, glass, accent: new THREE.Color(0x36d4a0), lamps: 1, view: { x: [-2.9, 2.9], z: [0.9, 4.9], start: [0.75, 3.4], top: 2.75, sway: 0.5 } as const };
}

const rooms = { 'data-centre': dataCentre, 'server-room': serverRoom, office, boardroom };

/** Build one furnished room, its light and the view outside. */
export function indoors(scene: THREE.Scene, s: Scenery, air: Air): RoomView {
  const mood = moods(s.light);
  const site: Site = { scene, s, air, mood, rand: sceneryRandom(s.seed), dark: s.light === 'night' || s.light === 'blue' };
  const plan = rooms[s.landscape as keyof typeof rooms](site);
  const made = finishRoom(scene, plan.room, { floor: plan.floor, glass: plan.glass }, {
    mood,
    sun: air.sun,
    phase: air.phase,
    mirror: air.mirror,
    reflection: air.reflection,
    accent: plan.accent,
    lamps: plan.lamps,
    worn: 'worn' in plan ? plan.worn : 0,
  });
  return {
    ...plan.view,
    floor: made.floor,
    update: 'update' in plan ? plan.update : () => {},
    dispose: made.dispose,
  };
}
