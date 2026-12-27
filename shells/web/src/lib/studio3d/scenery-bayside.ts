// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { type Batch, v } from './scenery-batch.ts';
import type { foliage } from './scenery-foliage.ts';
import type { Scenery } from './scenery-views.ts';

type Trees = ReturnType<typeof foliage>;
type Height = (x: number, d: number) => number;
type Random = () => number;

const { sin, cos, exp, max, min, abs, PI } = Math;

export const isBayside = (k: Scenery['landscape']) => k === 'wynnum' || k === 'moreton-bay';

export function baysideHeight(k: Scenery['landscape'], x: number, d: number, r: number): number {
  if (k === 'wynnum') {
    const seawall = 3.6 - d;
    if (seawall > 0) return 0.72 + min(0.55, seawall * 0.04) + r * 0.08;
    const beach = x > 2.2 ? (x - 2.2) * 0.06 - (d - 3.6) * 0.085 : -(d - 3.6) * 0.14;
    const stHelena = 5.4 * exp(-((x + 28) ** 2 + (d - 92) ** 2) / 360);
    const green = 4.2 * exp(-((x - 26) ** 2 + (d - 88) ** 2) / 240);
    const straddie =
      max(0, 1 - abs(d - 128) / 26) * (3.6 + r * 4.8 + 1.8 * sin(x * 0.045));
    return max(-1.8, min(0.68, beach), (stHelena + green) * (0.78 + r * 0.45) - 0.5, straddie - 0.6);
  }
  // Keep foreground water clear on the right (the rip-rap breakwater is built from boulders, not a naked terrain ramp!).
  const stHelena = 6.4 * exp(-((x + 22) ** 2 + (d - 68) ** 2) / 320);
  const green = 4.4 * exp(-((x - 24) ** 2 + (d - 78) ** 2) / 220);
  const straddie =
    max(0, 1 - abs(d - 114) / 24) * (4.4 + r * 6.0 + 2.2 * sin(x * 0.038 + 0.6));
  return max(-2.2, (stHelena + green) * (0.76 + r * 0.5) - 0.55, straddie - 0.7);
}

function texPlane(
  scene: THREE.Scene,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  opts: { cw?: number; ch?: number; repeatX?: number; repeatY?: number; rotX?: number; double?: boolean } = {}
) {
  if (typeof document === 'undefined') return;
  const cw = opts.cw ?? 512;
  const ch = opts.ch ?? 256;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  draw(ctx, cw, ch);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (opts.repeatX || opts.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  if (opts.rotX) mesh.rotation.x = opts.rotX;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// Weathered silver-grey Queensland spotted-gum timber planks for Wynnum Jetty.
function paintJettyPlanks(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#5a5046';
  ctx.fillRect(0, 0, w, h);
  const planks = 12;
  const ph = h / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 112 + ((i * 23) % 34) - 16;
    ctx.fillStyle = `rgb(${shade + 12},${shade + 4},${shade - 6})`;
    ctx.fillRect(0, i * ph + 2, w, ph - 4);
    ctx.fillStyle = 'rgba(42,36,30,0.22)';
    for (let g = 0; g < 10; g++) ctx.fillRect(0, i * ph + 4 + ((g * 17) % (ph - 6)), w, 1.5);
    // Subtle bolt heads near edges.
    ctx.fillStyle = 'rgba(32,28,24,0.58)';
    for (const bx of [w * 0.08, w * 0.34, w * 0.66, w * 0.92]) {
      ctx.fillRect(bx, i * ph + ph * 0.45, 4, 4);
    }
  }
}

// Cambered billowing sail mesh built from curved strips so sails catch light like real canvas, not flat triangles.
function camberedSail(
  b: Batch,
  pt: (lx: number, ly: number, lz: number) => THREE.Vector3,
  luffBot: [number, number, number],
  luffTop: [number, number, number],
  clew: [number, number, number],
  belly: number,
  color: number
) {
  const rows = 6;
  const cols = 4;
  const lerp3 = (a: [number, number, number], c: [number, number, number], t: number): [number, number, number] => [
    a[0] + (c[0] - a[0]) * t,
    a[1] + (c[1] - a[1]) * t,
    a[2] + (c[2] - a[2]) * t,
  ];
  for (let r = 0; r < rows; r++) {
    const v0 = r / rows;
    const v1 = (r + 1) / rows;
    const a0 = lerp3(luffBot, luffTop, v0);
    const a1 = lerp3(luffBot, luffTop, v1);
    const b0 = lerp3(clew, luffTop, v0);
    const b1 = lerp3(clew, luffTop, v1);
    for (let c = 0; c < cols; c++) {
      const u0 = c / cols;
      const u1 = (c + 1) / cols;
      const camber = (u: number, tv: number) => belly * sin(u * PI) * (1 - tv * 0.72);
      const q = (p0: [number, number, number], p1: [number, number, number], u: number, tv: number) => {
        const p = lerp3(p0, p1, u);
        return pt(p[0] + camber(u, tv), p[1], p[2]);
      };
      const tint = r % 2 === 0 ? 1 : 0.96;
      b.face([q(a0, b0, u0, v0), q(a0, b0, u1, v0), q(a1, b1, u1, v1), q(a1, b1, u0, v1)], color, tint);
    }
  }
}

// Sculpted cruising sailing yacht typical of Manly Boat Harbour and Moreton Bay.
function sailboat(
  b: Batch,
  glow: Batch,
  x: number,
  z: number,
  yaw: number,
  scale: number,
  sailsUp: boolean,
  dusk: boolean,
  stripeColor = 0x1b3f66
) {
  const c = cos(yaw);
  const s = sin(yaw);
  const pt = (lx: number, ly: number, lz: number) =>
    v(x + (lx * c - lz * s) * scale, ly * scale, z + (lx * s + lz * c) * scale);
  const stations: Array<[number, number, number]> = [
    [-2.75, 0.04, 0.78],
    [-1.7, 0.56, 0.68],
    [-0.3, 0.88, 0.6],
    [1.1, 0.8, 0.58],
    [2.05, 0.64, 0.6],
  ];
  const waterlineY = 0.06;
  for (let i = 0; i < stations.length - 1; i++) {
    const [z0, w0, h0] = stations[i]!;
    const [z1, w1, h1] = stations[i + 1]!;
    // Deck surface.
    b.face([pt(-w0, h0, z0), pt(w0, h0, z0), pt(w1, h1, z1), pt(-w1, h1, z1)], 0xf3f1eb);
    // White upper topsides + coloured boot-stripe along waterline.
    for (const side of [-1, 1]) {
      const m = h0 * 0.42;
      const m1 = h1 * 0.42;
      b.face(
        [pt(side * w0, m, z0), pt(side * w1, m1, z1), pt(side * w1, h1, z1), pt(side * w0, h0, z0)],
        0xf6f4ee
      );
      b.face(
        [
          pt(side * w0 * 0.82, waterlineY, z0),
          pt(side * w1 * 0.82, waterlineY, z1),
          pt(side * w1, m1, z1),
          pt(side * w0, m, z0),
        ],
        stripeColor
      );
    }
  }
  // Transom stern.
  b.face([pt(-0.64, 0.6, 2.05), pt(0.64, 0.6, 2.05), pt(0.52, waterlineY, 2.05), pt(-0.52, waterlineY, 2.05)], stripeColor);
  // Coachroof cabin & dark wrap portlights.
  b.box(pt(0, 0.72, -0.05).x, 0.6 * scale, pt(0, 0.72, -0.05).z, 0.56 * scale, 0.34 * scale, 0.9 * scale, 0xf6f5f0);
  b.face(
    [pt(-0.46, 0.72, -0.82), pt(0.46, 0.72, -0.82), pt(0.4, 0.94, -0.68), pt(-0.4, 0.94, -0.68)],
    0x1e2e3d
  );
  // Mast, twin spreaders, boom, forestay, backstay & shrouds.
  const mastBase = pt(0, 0.94, -0.35);
  const mastTop = pt(0, 6.0, -0.35);
  b.stem(mastBase, mastTop, 0.048 * scale, 0.026 * scale, 0xd4dae0, 6);
  for (const sy of [2.5, 4.1]) {
    b.stem(pt(-0.55, sy, -0.35), pt(0.55, sy, -0.35), 0.014 * scale, 0.014 * scale, 0xcad0d6, 4);
    b.stem(pt(-0.82, 0.62, -0.35), pt(0, 5.8, -0.35), 0.008 * scale, 0.008 * scale, 0x8f98a0, 3);
    b.stem(pt(0.82, 0.62, -0.35), pt(0, 5.8, -0.35), 0.008 * scale, 0.008 * scale, 0x8f98a0, 3);
  }
  b.stem(pt(0, 1.48, -0.35), pt(0, 1.48, 1.98), 0.036 * scale, 0.03 * scale, 0xd4dae0, 5);
  b.stem(pt(0, 0.78, -2.7), pt(0, 5.65, -0.35), 0.011 * scale, 0.011 * scale, 0x8c969f, 3);
  b.stem(pt(0, 0.64, 2.02), mastTop, 0.01 * scale, 0.01 * scale, 0x8c969f, 3);

  if (sailsUp) {
    camberedSail(b, pt, [0, 1.5, -0.32], [0, 5.82, -0.32], [0.22, 1.5, 1.9], 0.44, 0xfaf7ef);
    camberedSail(b, pt, [0, 0.9, -2.56], [0, 5.5, -0.4], [0.28, 1.15, -0.46], 0.34, 0xf6f3ea);
  } else {
    b.stem(pt(0, 1.62, -0.3), pt(0, 1.62, 1.85), 0.11 * scale, 0.09 * scale, 0x1e4d7a, 6);
  }
  if (dusk) glow.box(mastTop.x, mastTop.y + 0.04, mastTop.z, 0.06, 0.06, 0.06, 0xffefbe);
}

// Detailed Queensland maritime steel lattice lateral beacon with topmark, solar panel & caged lantern.
function beacon(b: Batch, glow: Batch, x: number, z: number, port: boolean, dusk: boolean) {
  const col = port ? 0xc92c24 : 0x1e7d43;
  const pile = 0x5c6469;
  b.stem(v(x, -0.4, z), v(x, 0.55, z), 0.24, 0.22, 0x353732, 8);
  b.stem(v(x, 0.55, z), v(x, 2.3, z), 0.18, 0.16, pile, 8);
  // 4-leg upper steel lattice cage & service platform.
  b.box(x, 2.26, z, 0.42, 0.07, 0.42, 0x7c848a);
  for (const sx of [-0.26, 0.26]) {
    for (const sz of [-0.26, 0.26]) {
      b.stem(v(x + sx, 2.3, z + sz), v(x + sx * 0.72, 3.25, z + sz * 0.72), 0.024, 0.024, col, 4);
    }
  }
  // Reflective framed port square or starboard cone/triangle topmark.
  if (port) {
    b.box(x, 2.68, z, 0.34, 0.58, 0.04, col);
    b.box(x, 2.74, z + 0.045, 0.26, 0.46, 0.015, 0xf2f0ea);
    b.box(x, 2.78, z + 0.056, 0.2, 0.38, 0.01, col);
  } else {
    b.face([v(x - 0.34, 2.72, z), v(x + 0.34, 2.72, z), v(x, 3.45, z)], col);
    b.face([v(x - 0.24, 2.82, z + 0.025), v(x + 0.24, 2.82, z + 0.025), v(x, 3.3, z + 0.025)], 0xf2f0ea);
    b.face([v(x - 0.16, 2.88, z + 0.04), v(x + 0.16, 2.88, z + 0.04), v(x, 3.18, z + 0.04)], col);
  }
  // Solar panel & marine LED lantern cap.
  b.box(x + 0.36, 2.52, z, 0.18, 0.03, 0.18, 0x1b2430);
  b.box(x, 3.32, z, 0.18, 0.14, 0.18, 0xd8dce0);
  if (dusk) glow.box(x, 3.5, z, 0.1, 0.12, 0.1, port ? 0xff4136 : 0x3ddc84);
}

// Iconic Wynnum Esplanade Norfolk Island pine rendered with true conifer pine-frond foliage!
function norfolkPine(b: Batch, pines: Trees, x: number, y: number, z: number, h: number) {
  b.stem(v(x, y - 0.15, z), v(x, y + h, z), 0.2, 0.06, 0x4b3b30, 8);
  const tiers = 9;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);
    const ty = y + h * (0.24 + k * 0.68);
    const spread = (1 - k * 0.72) * h * 0.36;
    pines.add(x, ty, z, spread, h * 0.2, i % 2 ? 0x2c4e30 : 0x3a6137);
  }
}

// Overlapping organic eucalyptus bushland across Moreton Bay islands (zero isolated square blocks!).
function populateIslandForest(
  trees: Trees,
  height: Height,
  rand: Random,
  cx: number,
  cd: number,
  rx: number,
  rd: number,
  count: number,
  palette: readonly number[]
) {
  for (let i = 0; i < count; i++) {
    const a = rand() * PI * 2;
    const rad = Math.sqrt(rand());
    const x = cx + cos(a) * rx * rad;
    const d = cd + sin(a) * rd * rad;
    const y = height(x, d);
    if (y < 0.72) continue;
    const w = 3.2 + rand() * 3.8;
    const h = 2.0 + rand() * 2.4;
    trees.add(x, y - 0.45, -d, w, h, palette[i % palette.length]!);
  }
}

export function bayside(
  scene: THREE.Scene,
  s: Scenery,
  b: Batch,
  glow: Batch,
  trees: Trees,
  conifers: Trees | undefined,
  height: Height,
  rand: Random
) {
  const dusk = s.light === 'blue' || s.light === 'night' || s.light === 'dawn' || s.light === 'gold';
  const k = s.landscape;
  const pineLayer = conifers ?? trees;
  const islandPalette = [0x3b5835, 0x48663e, 0x526b44, 0x364f33];

  if (k === 'wynnum') {
    // Exposed-aggregate concrete seawall & esplanade promenade with foreshore rip-rap rocks.
    b.box(0, 0.05, -3.55, 42, 0.72, 0.4, 0xb8b0a1);
    b.box(0, 0.77, -3.55, 42, 0.1, 0.46, 0xd5cec0);
    b.box(0, 0.7, -1.6, 42, 0.06, 1.5, 0xcac4b8);
    // Low cast-iron promenade bollards along seawall edge (clear of the foreground bench).
    for (let bx = -14; bx <= 14; bx += 4.6) {
      if (bx > -2.4 && bx < 1.8) continue;
      b.stem(v(bx, 0.76, -3.4), v(bx, 1.48, -3.4), 0.075, 0.065, 0x31363a, 8);
      b.box(bx, 1.44, -3.4, 0.085, 0.05, 0.085, 0xe8d59a);
    }
    // Foreshore granite rip-rap boulders hugging the tidal seawall base.
    for (let rx = -16; rx <= 14; rx += 1.45) {
      if (rx > -3.2 && rx < 2.2) continue;
      b.box(rx + (rand() - 0.5) * 0.5, -0.04, -4.15 - rand() * 0.5, 0.48 + rand() * 0.35, 0.34 + rand() * 0.24, 0.4 + rand() * 0.3, rand() < 0.5 ? 0x58554e : 0x45433e);
    }

    // Wynnum Jetty with weathered spotted-gum deck CanvasTexture, barnacle pilings, stainless wires & life buoy.
    const jx = -0.5;
    const jw = 1.65;
    const deckY = 1.38;
    b.box(jx, deckY - 0.06, -24.7, jw, 0.08, 21.3, 0x5c5044);
    texPlane(scene, jw * 2, 42.6, jx, deckY + 0.032, -24.7, 0, paintJettyPlanks, {
      cw: 256,
      ch: 512,
      repeatX: 1,
      repeatY: 14,
      rotX: -Math.PI / 2,
    });
    for (const side of [-1, 1]) {
      const rx = jx + side * (jw - 0.08);
      b.box(rx, deckY + 0.06, -24.7, 0.08, 0.14, 21.3, 0x625546);
      for (const ry of [0.46, 0.72, 0.98])
        b.stem(v(rx, deckY + ry, -3.5), v(rx, deckY + ry, -45.8), 0.012, 0.012, 0x9aa2a8, 4);
      for (let z = -3.8; z >= -45.8; z -= 2.4) {
        b.box(rx, deckY + 0.12, z, 0.06, 0.96, 0.06, 0x454c50);
        b.stem(v(rx - side * 0.22, -0.4, z), v(rx - side * 0.22, deckY + 0.06, z), 0.16, 0.15, 0x4a3f34, 7);
        b.stem(v(rx - side * 0.22, -0.35, z), v(rx - side * 0.22, 0.45, z), 0.185, 0.17, 0x2a2924, 7);
        if (Math.round(abs(z)) % 7 === 0) {
          b.box(rx, deckY + 1.06, z, 0.08, 0.12, 0.08, 0x353b3f);
          (dusk ? glow : b).box(rx, deckY + 1.13, z, 0.065, 0.08, 0.065, dusk ? 0xffd185 : 0xf4f0e4);
        }
      }
    }
    // Classic red/white torus maritime life buoy mounted neatly beside the jetty entrance.
    const lbx = jx + jw - 0.14;
    const lby = deckY + 0.94;
    const lbz = -7.2;
    for (let k = 0; k < 12; k++) {
      const a0 = (k / 12) * PI * 2;
      const a1 = ((k + 1) / 12) * PI * 2;
      b.stem(
        v(lbx, lby + sin(a0) * 0.2, lbz + cos(a0) * 0.2),
        v(lbx, lby + sin(a1) * 0.2, lbz + cos(a1) * 0.2),
        0.045,
        0.045,
        k % 3 === 0 ? 0xf4f2ec : 0xd83224,
        6
      );
    }
    for (let z = -6.2; z >= -26; z -= 4.8) {
      b.stem(v(jx - 1.35, 0.35, z), v(jx + 1.35, deckY - 0.05, z), 0.06, 0.06, 0x4f4338, 4);
      b.stem(v(jx + 1.35, 0.35, z), v(jx - 1.35, deckY - 0.05, z), 0.06, 0.06, 0x4f4338, 4);
    }
    // T-head fishing/viewing shelter pavilion with hipped corrugated roof & timber bench.
    b.box(jx, deckY, -46.2, 4.4, 0.12, 2.2, 0x766654);
    for (const px of [-3.6, 3.6])
      b.stem(v(jx + px, -0.4, -46.2), v(jx + px, deckY + 0.08, -46.2), 0.18, 0.17, 0x42382f, 7);
    for (const px of [-2.0, 2.0])
      for (const pz of [-45.0, -47.4])
        b.box(jx + px, deckY + 0.12, pz, 0.09, 2.68, 0.09, 0x5c5e5c);
    b.face([v(jx - 2.65, deckY + 2.7, -44.5), v(jx + 2.65, deckY + 2.7, -44.5), v(jx, deckY + 3.9, -46.2)], 0x4e6778);
    b.face([v(jx + 2.65, deckY + 2.7, -44.5), v(jx + 2.65, deckY + 2.7, -47.9), v(jx, deckY + 3.9, -46.2)], 0x3e5463);
    b.face([v(jx + 2.65, deckY + 2.7, -47.9), v(jx - 2.65, deckY + 2.7, -47.9), v(jx, deckY + 3.9, -46.2)], 0x455c6c);
    b.face([v(jx - 2.65, deckY + 2.7, -47.9), v(jx - 2.65, deckY + 2.7, -44.5), v(jx, deckY + 3.9, -46.2)], 0x587182);
    if (dusk) glow.box(jx, deckY + 2.62, -46.2, 0.24, 0.12, 0.24, 0xffd58f);

    // Heritage 1932 Wynnum Wading Pool: smooth 64-segment oval concrete coping wall, tide band & iconic yellow slide!
    const pcx = -11.2;
    const pcz = -16.5;
    const prx = 7.6;
    const prz = 10.6;
    const segs = 64;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * PI * 2;
      const a1 = ((i + 1) / segs) * PI * 2;
      const p0 = v(pcx + cos(a0) * prx, 0.56, pcz + sin(a0) * prz);
      const p1 = v(pcx + cos(a1) * prx, 0.56, pcz + sin(a1) * prz);
      b.stem(p0, p1, 0.32, 0.32, 0xcac3b6, 8);
      b.stem(v(p0.x, 0.14, p0.z), v(p1.x, 0.14, p1.z), 0.4, 0.4, 0x8b8779, 8);
    }
    const poolPts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * PI * 2;
      poolPts.push(v(pcx + cos(a) * (prx - 0.28), 0.23, pcz + sin(a) * (prz - 0.28)));
    }
    b.face(poolPts, 0x4ca9b8);
    // Iconic heritage wading-pool curved blue slide with stainless ladder rails on the far rim.
    b.stem(v(pcx - 0.85, 0.56, pcz - 8.2), v(pcx - 0.85, 2.05, pcz - 8.2), 0.05, 0.05, 0xd8d6cf, 5);
    b.stem(v(pcx - 0.55, 0.56, pcz - 8.2), v(pcx - 0.55, 2.05, pcz - 8.2), 0.05, 0.05, 0xd8d6cf, 5);
    b.stem(v(pcx - 0.7, 2.0, pcz - 8.2), v(pcx + 0.4, 1.32, pcz - 7.6), 0.24, 0.24, 0x2480b5, 6);
    b.stem(v(pcx + 0.4, 1.32, pcz - 7.6), v(pcx + 1.45, 0.65, pcz - 6.95), 0.24, 0.22, 0x2480b5, 6);
    b.stem(v(pcx + 1.45, 0.65, pcz - 6.95), v(pcx + 2.05, 0.42, pcz - 6.55), 0.22, 0.2, 0x2480b5, 6);

    // Pandanus Beach picnic shelter, sand apron & striped coastal umbrella.
    b.box(7.4, 0.78, -0.4, 2.1, 0.12, 1.35, 0xb8b0a1);
    for (const dx of [-1.7, 1.7])
      for (const dz of [-0.95, 0.95])
        b.box(7.4 + dx, 0.85, -0.4 + dz, 0.08, 2.38, 0.08, 0x4a4f52);
    b.face([v(5.2, 3.18, 1.1), v(9.6, 3.18, 1.1), v(9.6, 3.18, -1.9), v(5.2, 3.18, -1.9)], 0x4d6c7d);
    b.face([v(5.2, 3.18, 1.1), v(9.6, 3.18, 1.1), v(7.4, 4.08, -0.4)], 0x5c7c8d);
    b.face([v(9.6, 3.18, -1.9), v(5.2, 3.18, -1.9), v(7.4, 4.08, -0.4)], 0x3e5968);
    b.face([v(2.6, 0.24, -3.6), v(16.0, 0.24, -3.6), v(16.0, 0.12, -10.5), v(2.6, 0.12, -10.5)], 0xeae0c8);
    b.stem(v(5.8, 0.24, -6.2), v(5.8, 2.02, -6.2), 0.032, 0.032, 0x62503e, 6);
    b.stem(v(5.8, 1.74, -6.2), v(5.8, 2.22, -6.2), 1.24, 0.06, 0x1e8ca0, 10);

    // Multi-slat foreground Esplanade bench facing Moreton Bay (clear of seawall bollards).
    for (const dz of [-0.14, -0.04, 0.06, 0.16])
      b.box(2.3, 1.02, -0.8 + dz, 0.92, 0.04, 0.04, 0x825937);
    for (const dy of [1.2, 1.34])
      b.box(2.3, dy, -0.62, 0.92, 0.045, 0.03, 0x825937);
    for (const dx of [-0.74, 0.74])
      b.box(2.3 + dx, 0.68, -0.8, 0.06, 0.42, 0.26, 0x262a2d);

    // Iconic tall Wynnum Esplanade Norfolk Island pines framing both edges with genuine pine boughs.
    for (const [tx, td, th] of [
      [-7.2, 0.8, 10.6],
      [-12.6, 0.2, 12.2],
      [7.6, 0.8, 10.4],
      [13.2, -0.2, 11.8],
    ] as const) {
      norfolkPine(b, pineLayer, tx, height(tx, td), -td, th);
    }

    // Lush dense eucalyptus forest with soft aerial perspective on distant North Stradbroke Island.
    populateIslandForest(trees, height, rand, -28, 92, 22, 14, 520, islandPalette);
    populateIslandForest(trees, height, rand, 26, 88, 17, 11, 380, islandPalette);
    populateIslandForest(trees, height, rand, 0, 128, 72, 16, 860, [0x58716e, 0x4e6664, 0x647d7a]);

    beacon(b, glow, 9.2, -38.0, false, dusk);
    sailboat(b, glow, 14.2, -50.0, 0.72, 1.15, true, dusk, 0x1e4068);
    sailboat(b, glow, -18.0, -58.0, -0.55, 1.0, true, dusk, 0x7c2d28);
    sailboat(b, glow, 26.0, -68.0, 0.35, 0.9, false, dusk, 0x1b5248);
    return;
  }

  // Moreton Bay (Manly Boat Harbour & Brisbane Bay): natural angled basalt rip-rap breakwater, marina masts & beacons.
  for (let i = 0; i < 160; i++) {
    const t = i / 159;
    const x = 5.6 + t * 9.5 + sin(t * 2.5) * 0.9 + (rand() - 0.5) * 2.2;
    const z = 3.2 - t * 24 + (rand() - 0.5) * 2.0;
    const r = 0.42 + rand() * 0.64;
    const h = 0.24 + rand() * 0.62;
    const tx = (rand() - 0.5) * 0.85;
    const tz = (rand() - 0.5) * 0.85;
    b.stem(
      v(x, -0.32, z),
      v(x + tx, h, z + tz),
      r * 1.18,
      r * 0.48,
      i % 3 === 0 ? 0x3b3a38 : i % 3 === 1 ? 0x5c574f : 0x4b4844,
      5
    );
  }
  b.box(10.2, 0.72, -8.8, 0.56, 0.22, 12.2, 0xb2ada2);
  beacon(b, glow, 6.8, -15.5, false, dusk);
  // Dense marina forest of yacht masts, spreaders & boom covers moored behind Manly Boat Harbour breakwater.
  for (let i = 0; i < 38; i++) {
    const x = 8.4 + rand() * 13;
    const z = -1 - rand() * 24;
    const h = 4.8 + rand() * 4.4;
    b.stem(v(x, 0.55, z), v(x, 0.55 + h, z), 0.032, 0.018, 0xd8dfe5, 5);
    b.stem(v(x - 0.35, 0.55 + h * 0.55, z), v(x + 0.35, 0.55 + h * 0.55, z), 0.012, 0.012, 0xc8cfd6, 4);
    b.box(x, 0.3, z, 0.45, 0.28, 1.35, i % 3 === 0 ? 0xf2f0ea : 0x1e3854);
    if (dusk && i % 4 === 0) glow.box(x, 0.6 + h, z, 0.05, 0.05, 0.05, 0xffe9b5);
  }
  // Queensland port/starboard lattice lateral channel beacons.
  beacon(b, glow, 3.6, -21.5, true, dusk);
  beacon(b, glow, -3.4, -24.5, false, dusk);
  beacon(b, glow, 10.2, -40.0, true, dusk);

  // Hero sculpted Moreton Bay cruising yachts with billowing cambered mainsails + genoas.
  sailboat(b, glow, -5.2, -25.0, 0.44, 1.38, true, dusk, 0x1a385c);
  sailboat(b, glow, 4.2, -37.0, -0.62, 1.15, true, dusk, 0x7c2c24);
  sailboat(b, glow, -16.2, -44.0, 0.95, 1.0, false, dusk, 0x1e564a);
  sailboat(b, glow, -0.8, -56.0, 0.25, 0.95, true, dusk, 0x263f63);

  // Rich dense eucalyptus canopy with soft aerial perspective on distant North Stradbroke horizon.
  populateIslandForest(trees, height, rand, -22, 68, 22, 13, 620, islandPalette);
  populateIslandForest(trees, height, rand, 24, 78, 18, 12, 460, islandPalette);
  populateIslandForest(trees, height, rand, 0, 114, 74, 18, 920, [0x58726f, 0x4f6866, 0x637e7b]);
}
