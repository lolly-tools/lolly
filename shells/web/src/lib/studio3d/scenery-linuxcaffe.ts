// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { type Batch, v } from './scenery-batch.ts';
import type { foliage } from './scenery-foliage.ts';
import { gable } from './scenery-inland.ts';
import type { Scenery } from './scenery-views.ts';

type Trees = ReturnType<typeof foliage>;
type Height = (x: number, d: number) => number;
type Random = () => number;

const { sin, cos, max } = Math;

// 326 Harbord St sits on the northeast corner of Harbord St (running east-west)
// and Grace St (running north-south), directly across from Bickford Park.
export function linuxcaffeHeight(x: number, d: number, r: number): number {
  const park = d < 3.6 && x > -5.5 && x < 24;
  if (park) return 0.24 + max(0, 3.2 - d) * 0.02 + r * 0.08;
  const harbord = d >= 4.0 && d <= 13.4;
  const grace = d > 13.4 && x >= -11.8 && x <= -5.6;
  if (harbord || grace) return 0.14;
  return 0.28;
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
  opts: {
    cw?: number;
    ch?: number;
    emissive?: boolean;
    alpha?: boolean;
    double?: boolean;
    repeatX?: number;
    repeatY?: number;
    rotX?: number;
  } = {}
) {
  if (typeof document === 'undefined') return undefined;
  const cw = opts.cw ?? 512;
  const ch = opts.ch ?? 256;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  draw(ctx, cw, ch);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (opts.repeatX || opts.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  const side = opts.double ? THREE.DoubleSide : THREE.FrontSide;
  const mat = opts.emissive
    ? new THREE.MeshBasicMaterial({
        map: tex,
        transparent: Boolean(opts.alpha),
        alphaTest: opts.alpha ? 0.25 : 0,
        side,
      })
    : new THREE.MeshLambertMaterial({
        map: tex,
        transparent: Boolean(opts.alpha),
        alphaTest: opts.alpha ? 0.25 : 0,
        side,
      });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  if (opts.rotX) mesh.rotation.x = opts.rotX;
  mesh.receiveShadow = !opts.emissive;
  scene.add(mesh);
  return mesh;
}

// Running-bond weathered Toronto red-brown brick texture with mortar and soot variation.
function paintBrick(ctx: CanvasRenderingContext2D, w: number, h: number, baseRgb: [number, number, number], seed: number) {
  let st = seed;
  const rnd = () => {
    st = (Math.imul(st, 1664525) + 1013904223) >>> 0;
    return st / 4294967296;
  };
  ctx.fillStyle = '#a3998b';
  ctx.fillRect(0, 0, w, h);
  const rows = 20;
  const cols = 8;
  const rh = h / rows;
  const cw = w / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = 0.78 + rnd() * 0.36;
      const warm = (rnd() - 0.5) * 18;
      const rr = Math.min(255, Math.max(0, Math.round(baseRgb[0] * shade + warm)));
      const gg = Math.min(255, Math.max(0, Math.round(baseRgb[1] * shade)));
      const bb = Math.min(255, Math.max(0, Math.round(baseRgb[2] * shade - warm * 0.4)));
      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
      // Slight mottled texture inside each brick.
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(30,18,12,0.12)' : 'rgba(240,220,200,0.08)';
      ctx.fillRect(c * cw + off + 3 + rnd() * cw * 0.4, r * rh + 3, cw * 0.35, rh * 0.5);
    }
  }
}

// Coherent concrete sidewalk panel texture with joints, subtle oil marks, and grit.
function paintSidewalk(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#b9b4a8';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 650; i++) {
    const a = (i * 97) % w;
    const b = (i * 53) % h;
    ctx.fillStyle = i % 2 ? 'rgba(85,82,76,0.1)' : 'rgba(240,236,226,0.12)';
    ctx.fillRect(a, b, 3 + (i % 7), 3 + (i % 5));
  }
  ctx.strokeStyle = 'rgba(72,68,62,0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.lineTo(w * 0.5, h);
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.stroke();
}

// Warm cafe interior back-wall canvas painted distinctly per window bay (espresso bar, booths, or books/pastries).
function paintCafeInterior(ctx: CanvasRenderingContext2D, w: number, h: number, dusk: boolean, bay = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, dusk ? '#3f2818' : '#58412c');
  g.addColorStop(0.55, dusk ? '#7a4d24' : '#856241');
  g.addColorStop(1, '#2b1e15');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,212,148,0.16)';
  ctx.fillRect(0, 0, w, h * 0.14);
  ctx.strokeStyle = 'rgba(28,16,10,0.28)';
  for (let x = 0; x < w; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.62);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  if (bay === 0) {
    // Espresso bar & lower chalkboard menu placed cleanly below the upper transom rail.
    ctx.fillStyle = '#1e221e';
    ctx.fillRect(w * 0.22, h * 0.34, w * 0.56, h * 0.24);
    ctx.strokeStyle = '#6f4a2d';
    ctx.lineWidth = 5;
    ctx.strokeRect(w * 0.22, h * 0.34, w * 0.56, h * 0.24);
    ctx.fillStyle = '#efe7d2';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ESPRESSO · CORTADO', w * 0.5, h * 0.44);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#c8dfb8';
    ctx.fillText('POUR OVER · PASTRIES', w * 0.5, h * 0.52);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(w * 0.08, h * 0.66, w * 0.84, h * 0.34);
    ctx.fillStyle = '#c9b08a';
    ctx.fillRect(w * 0.06, h * 0.64, w * 0.88, 9);
    ctx.fillStyle = '#bcc4c9';
    ctx.fillRect(w * 0.4, h * 0.56, w * 0.2, h * 0.09);
  } else if (bay === 1) {
    // Framed art prints, wood wall shelving & warm cafe seating silhouettes.
    ctx.fillStyle = '#4c3522';
    ctx.fillRect(w * 0.14, h * 0.32, w * 0.28, h * 0.22);
    ctx.fillRect(w * 0.56, h * 0.34, w * 0.28, h * 0.2);
    ctx.fillStyle = '#d9ccb2';
    ctx.fillRect(w * 0.17, h * 0.35, w * 0.22, h * 0.16);
    ctx.fillStyle = '#b4c2a8';
    ctx.fillRect(w * 0.59, h * 0.37, w * 0.22, h * 0.14);
    ctx.fillStyle = '#6c492d';
    ctx.fillRect(w * 0.12, h * 0.72, w * 0.34, 8);
    ctx.fillRect(w * 0.54, h * 0.72, w * 0.34, 8);
    ctx.fillStyle = '#2d231b';
    ctx.fillRect(w * 0.28, h * 0.73, 8, h * 0.27);
    ctx.fillRect(w * 0.7, h * 0.73, 8, h * 0.27);
  } else {
    // Oak bookshelves & glass pastry counter.
    for (const sy of [0.36, 0.48]) {
      ctx.fillStyle = '#7e5430';
      ctx.fillRect(w * 0.1, h * sy, w * 0.8, 6);
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k % 3 === 0 ? '#c9b394' : k % 3 === 1 ? '#425d42' : '#854632';
        ctx.fillRect(w * 0.13 + k * 24, h * sy - 20, 14, 20);
      }
    }
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(w * 0.12, h * 0.68, w * 0.76, h * 0.32);
    ctx.fillStyle = 'rgba(255,244,218,0.28)';
    ctx.fillRect(w * 0.18, h * 0.58, w * 0.64, h * 0.1);
  }

  for (const lx of [0.25, 0.75]) {
    const glow = ctx.createRadialGradient(w * lx, h * 0.24, 6, w * lx, h * 0.3, 105);
    glow.addColorStop(0, dusk ? 'rgba(255,222,150,0.92)' : 'rgba(255,228,170,0.58)');
    glow.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(w * lx - 105, 0, 210, h * 0.72);
  }
}

// Organic potted leafy plant cutout painted on an alpha canvas (replaces boxy green rectangles).
function paintLeafyPlant(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  let st = seed;
  const rnd = () => {
    st = (Math.imul(st, 1664525) + 1013904223) >>> 0;
    return st / 4294967296;
  };
  ctx.clearRect(0, 0, w, h);
  // Terracotta pot with rim.
  ctx.fillStyle = '#9a4f32';
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.74);
  ctx.lineTo(w * 0.66, h * 0.74);
  ctx.lineTo(w * 0.61, h * 0.99);
  ctx.lineTo(w * 0.39, h * 0.99);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b46240';
  ctx.fillRect(w * 0.31, h * 0.7, w * 0.38, h * 0.06);
  // Arching stems and natural pointed leaves.
  for (let i = 0; i < 16; i++) {
    const spread = (i / 15 - 0.5) * 1.4;
    const len = h * (0.28 + rnd() * 0.34);
    const tx = w * 0.5 + spread * w * 0.34;
    const ty = h * 0.71 - len;
    ctx.strokeStyle = '#385726';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.72);
    ctx.quadraticCurveTo(w * 0.5 + spread * w * 0.14, h * 0.56, tx, ty);
    ctx.stroke();
    ctx.fillStyle = i % 3 === 0 ? '#4d7a31' : i % 3 === 1 ? '#365f26' : '#658f3a';
    ctx.beginPath();
    ctx.ellipse(tx, ty, 12 + rnd() * 10, 6 + rnd() * 5, spread * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Sculpted parked Toronto car (sedan/hatchback) to anchor the street scale and realism.
function parkedCar(
  b: Batch,
  glow: Batch,
  x: number,
  y: number,
  z: number,
  dir: 1 | -1,
  paint: number,
  dusk: boolean
) {
  const L = 2.08;
  const W = 0.86;
  const dark = 0x1e2226;
  const glass = 0x263846;
  const trim = 0x8f969c;
  // Soft contact shadow pad under chassis.
  b.box(x, y + 0.012, z, L * 0.96, 0.012, W * 0.96, 0x18191b);
  // Lower sculpted body, rocker panel, and front/rear bumpers.
  b.box(x, y + 0.24, z, L, 0.44, W, paint);
  b.box(x + dir * (L - 0.12), y + 0.2, z, 0.16, 0.24, W * 0.98, dark);
  b.box(x - dir * (L - 0.12), y + 0.2, z, 0.16, 0.26, W * 0.98, dark);
  // Hood & trunk slope, upper cabin roof, pillars, and tinted windows.
  b.box(x - dir * 0.2, y + 0.68, z, 1.12, 0.48, W * 0.88, glass);
  b.box(x - dir * 0.2, y + 1.14, z, 0.94, 0.08, W * 0.84, paint);
  // Subtle roof rails and side pillars.
  for (const s of [-1, 1]) {
    b.box(x - dir * 0.2, y + 0.68, z + s * W * 0.89, 0.05, 0.46, 0.03, paint);
    b.box(x + dir * 0.62, y + 0.68, z + s * W * 0.91, 0.1, 0.08, 0.1, paint);
  }
  // Windshield slopes connecting hood/trunk to roof.
  b.face(
    [
      v(x + dir * 1.18, y + 0.68, z - W * 0.84),
      v(x + dir * 1.18, y + 0.68, z + W * 0.84),
      v(x + dir * 0.72, y + 1.18, z + W * 0.8),
      v(x + dir * 0.72, y + 1.18, z - W * 0.8),
    ],
    glass
  );
  b.face(
    [
      v(x - dir * 1.56, y + 0.68, z + W * 0.84),
      v(x - dir * 1.56, y + 0.68, z - W * 0.84),
      v(x - dir * 1.14, y + 1.18, z - W * 0.8),
      v(x - dir * 1.14, y + 1.18, z + W * 0.8),
    ],
    glass
  );
  // Wheels with dark tires and bright alloy hubs.
  for (const wx of [-1.28, 1.24]) {
    for (const wz of [-W + 0.02, W - 0.02]) {
      const side = wz < 0 ? -1 : 1;
      b.stem(
        v(x + wx, y + 0.3, z + wz - side * 0.16),
        v(x + wx, y + 0.3, z + wz + side * 0.05),
        0.31,
        0.31,
        0x17181b,
        12
      );
      b.stem(
        v(x + wx, y + 0.3, z + wz + side * 0.04),
        v(x + wx, y + 0.3, z + wz + side * 0.06),
        0.19,
        0.19,
        trim,
        10
      );
    }
  }
  // Headlights and red taillights.
  for (const sz of [-0.64, 0.64]) {
    (dusk ? glow : b).box(x + dir * (L + 0.01), y + 0.48, z + sz, 0.02, 0.12, 0.16, dusk ? 0xffecc0 : 0xe8edf0);
    (dusk ? glow : b).box(x - dir * (L + 0.01), y + 0.5, z + sz, 0.02, 0.12, 0.17, 0xb82420);
  }
}

// Detailed Toronto Victorian rowhouse with bay window, gable dormer, brick chimneys, porch steps, and wrought-iron railing.
function rowhouse(
  b: Batch,
  glow: Batch,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  brick: number,
  roof: number,
  lit: boolean,
  rand: Random,
  faceX = 0
) {
  const trim = 0xe8dcc4;
  const glass = 0x263542;
  const iron = 0x1e2226;
  const y = 0.28;
  if (faceX === 0) {
    gable(b, x, y, z, w, h, d, brick, roof);
    const fz = z + d + 0.02;
    b.box(x, y, z, w + 0.05, 0.55, d + 0.05, 0x9b9287);
    b.box(x, y + h - 0.18, fz, w + 0.08, 0.18, 0.14, trim);
    // Projecting Victorian bay window on one side.
    b.box(x + w * 0.36, y + 0.55, fz + 0.26, w * 0.34, h - 1.15, 0.32, brick);
    b.box(x + w * 0.36, y + h - 0.62, fz + 0.3, w * 0.38, 0.18, 0.36, trim);
    // Front porch canopy, turned posts, stone steps, and wrought-iron handrail.
    b.box(x - w * 0.22, y + 2.68, fz + 0.36, w * 0.56, 0.13, 0.58, roof);
    b.box(x - w * 0.22, y + 2.62, fz + 0.66, w * 0.58, 0.09, 0.06, trim);
    for (const sx of [-0.66, 0.22])
      b.box(x + sx * w, y + 0.38, fz + 0.72, 0.055, 2.26, 0.055, trim);
    for (let st = 0; st < 4; st++)
      b.box(x - w * 0.22, y + st * 0.11, fz + 0.92 - st * 0.2, w * 0.42, 0.11, 0.12, 0x9b9286);
    b.box(x - w * 0.22, y + 0.42, fz + 0.01, 0.38, 1.65, 0.05, 0x2a3f34);
    for (const wy of [y + 1.05, y + 3.25]) {
      const on = lit && rand() < 0.52;
      b.box(x + w * 0.36, wy - 0.08, fz + 0.62, 0.52, 0.09, 0.08, trim);
      b.box(x + w * 0.36, wy + 1.12, fz + 0.62, 0.54, 0.15, 0.08, trim);
      (on ? glow : b).box(x + w * 0.36, wy, fz + 0.59, 0.42, 1.12, 0.03, on ? 0xffc878 : glass);
      b.box(x + w * 0.36, wy + 0.54, fz + 0.62, 0.44, 0.04, 0.02, trim);
    }
    b.box(x - w * 0.22, y + 3.25, fz + 0.03, 0.44, 1.1, 0.03, lit && rand() < 0.42 ? 0xffc674 : glass);
    b.box(x - w * 0.22, y + 4.35, fz + 0.05, 0.5, 0.14, 0.07, trim);
    // Low front wrought-iron fence marking the Toronto front yard setback.
    b.box(x + w * 0.42, y + 0.65, fz + 1.28, w * 0.52, 0.03, 0.03, iron);
    for (let fx = x; fx <= x + w * 0.9; fx += 0.36)
      b.box(fx, y, fz + 1.28, 0.022, 0.72, 0.022, iron);
    // Brick chimney with clay flue pots.
    b.box(x + w * 0.55, y + h + 0.38, z, 0.32, 1.48, 0.32, 0x6b382b);
    for (const dx of [-0.1, 0.1])
      b.stem(v(x + w * 0.55 + dx, y + h + 1.86, z), v(x + w * 0.55 + dx, y + h + 2.08, z), 0.06, 0.055, 0xb26d47, 6);
    // Downspout pipe.
    b.stem(v(x + w - 0.08, y, fz + 0.06), v(x + w - 0.08, y + h - 0.1, fz + 0.06), 0.04, 0.04, 0x3b3d40, 5);
    return;
  }
  b.box(x, y, z, w, h, d, brick);
  b.box(x, y + h, z, w + 0.09, 0.18, d + 0.09, trim);
  b.face(
    [
      v(x - w - 0.08, y + h + 0.12, z + d + 0.1),
      v(x + w + 0.08, y + h + 0.12, z + d + 0.1),
      v(x, y + h + 1.45, z + d + 0.1),
    ],
    brick
  );
  for (const s of [-1, 1])
    b.face(
      [
        v(x + s * (w + 0.12), y + h + 0.08, z + d + 0.12),
        v(x + s * (w + 0.12), y + h + 0.08, z - d - 0.12),
        v(x, y + h + 1.5, z - d - 0.12),
        v(x, y + h + 1.5, z + d + 0.12),
      ],
      roof
    );
  const fx = x + faceX * (w + 0.02);
  b.box(fx + faceX * 0.36, y + 2.58, z, 0.42, 0.12, d * 0.6, roof);
  b.box(fx, y + 0.02, z, 0.12, 0.48, d + 0.05, 0x9b9287);
  for (const dz of [-d * 0.48, d * 0.48]) {
    for (const wy of [y + 1.0, y + 3.2]) {
      const on = lit && rand() < 0.45;
      b.box(fx, wy - 0.07, z + dz, 0.08, 0.08, 0.44, trim);
      b.box(fx, wy + 1.08, z + dz, 0.08, 0.13, 0.46, trim);
      (on ? glow : b).box(fx, wy, z + dz, 0.03, 1.08, 0.36, on ? 0xffcb82 : glass);
      b.box(fx + faceX * 0.03, wy + 0.52, z + dz, 0.02, 0.035, 0.38, trim);
    }
  }
  b.box(x + faceX * 0.4, y + h + 0.4, z - d * 0.3, 0.28, 1.25, 0.28, 0x6b382b);
}

function cafePatio(scene: THREE.Scene, b: Batch, x0: number, z0: number, z1: number) {
  const y = 0.28;
  const iron = 0x202528;
  b.box(x0, y + 0.84, (z0 + z1) * 0.5, 0.03, 0.04, (z0 - z1) * 0.5, iron);
  b.box(x0, y + 0.12, (z0 + z1) * 0.5, 0.03, 0.04, (z0 - z1) * 0.5, iron);
  for (let z = z1; z <= z0 + 0.05; z += 0.34) b.box(x0, y, z, 0.022, 0.88, 0.022, iron);
  for (const z of [z0, z1]) {
    b.box(x0 + 0.82, y + 0.84, z, 0.82, 0.03, 0.03, iron);
    b.box(x0 + 1.64, y, z, 0.03, 0.88, 0.03, iron);
  }
  // Cedar planter boxes topped with organic leafy alpha cutouts.
  for (let i = 0; i < 3; i++) {
    const pz = z0 - 0.8 - i * 3.1;
    b.box(x0 + 0.22, y, pz, 0.2, 0.4, 0.48, 0x6c462b);
    b.box(x0 + 0.22, y + 0.38, pz, 0.22, 0.05, 0.5, 0x825738);
    texPlane(scene, 0.72, 0.72, x0 + 0.22, y + 0.68, pz, Math.PI / 2, (c, w, h) => paintLeafyPlant(c, w, h, 31 + i * 17), {
      cw: 192,
      ch: 192,
      alpha: true,
      double: true,
    });
  }
  // Bistro tables with coffee mugs, curved chairs, and ribbed canvas umbrellas.
  const tables = [z0 - 1.4, (z0 + z1) * 0.5, z1 + 1.4];
  for (let i = 0; i < tables.length; i++) {
    const tz = tables[i]!;
    const tx = x0 + 0.94;
    b.stem(v(tx, y, tz), v(tx, y + 0.72, tz), 0.03, 0.03, iron, 6);
    b.stem(v(tx, y + 0.72, tz), v(tx, y + 0.76, tz), 0.38, 0.38, 0x8b6240, 12);
    // Ceramic mug resting on table.
    b.stem(v(tx + 0.1, y + 0.76, tz + 0.08), v(tx + 0.1, y + 0.85, tz + 0.08), 0.04, 0.044, 0xf2eee4, 7);
    for (const side of [-1, 1]) {
      const cz = tz + side * 0.52;
      b.box(tx, y + 0.44, cz, 0.18, 0.035, 0.17, 0x262c2b);
      b.box(tx, y + 0.47, cz + side * 0.15, 0.18, 0.38, 0.025, 0x262c2b);
      for (const lx of [-0.14, 0.14]) {
        b.box(tx + lx, y, cz - side * 0.1, 0.02, 0.44, 0.02, iron);
        b.box(tx + lx, y, cz + side * 0.12, 0.02, 0.44, 0.02, iron);
      }
    }
    if (i !== 1) {
      b.stem(v(tx, y + 0.75, tz), v(tx, y + 2.38, tz), 0.026, 0.026, 0x4b3b2d, 6);
      b.stem(v(tx, y + 2.02, tz), v(tx, y + 2.48, tz), 1.12, 0.06, i === 0 ? 0x215233 : 0xebe1cf, 10);
      b.stem(v(tx, y + 1.96, tz), v(tx, y + 2.02, tz), 1.12, 1.12, i === 0 ? 0x183d26 : 0xd9cdb8, 10);
    }
  }
}

function bikeRack(b: Batch, x: number, y: number, z: number) {
  const metal = 0x1e2226;
  b.stem(v(x, y, z), v(x, y + 0.96, z), 0.044, 0.044, metal, 8);
  for (let i = 0; i < 14; i++) {
    const a0 = (i / 14) * Math.PI * 2;
    const a1 = ((i + 1) / 14) * Math.PI * 2;
    b.stem(
      v(x + cos(a0) * 0.25, y + 0.62 + sin(a0) * 0.25, z),
      v(x + cos(a1) * 0.25, y + 0.62 + sin(a1) * 0.25, z),
      0.018,
      0.018,
      metal,
      5
    );
  }
  // Detailed road bicycle locked to the ring.
  const bz = z + 0.17;
  for (const dx of [-0.52, 0.5]) {
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2;
      const a1 = ((i + 1) / 14) * Math.PI * 2;
      b.stem(
        v(x + dx + cos(a0) * 0.31, y + 0.32 + sin(a0) * 0.31, bz),
        v(x + dx + cos(a1) * 0.31, y + 0.32 + sin(a1) * 0.31, bz),
        0.021,
        0.021,
        0x17181b,
        4
      );
      if (i % 2 === 0) {
        b.stem(
          v(x + dx, y + 0.32, bz),
          v(x + dx + cos(a0) * 0.29, y + 0.32 + sin(a0) * 0.29, bz),
          0.005,
          0.005,
          0x9ea5aa,
          3
        );
      }
    }
  }
  b.stem(v(x - 0.52, y + 0.32, bz), v(x - 0.14, y + 0.72, bz), 0.02, 0.02, 0xb8382c, 5);
  b.stem(v(x - 0.52, y + 0.32, bz), v(x - 0.04, y + 0.34, bz), 0.018, 0.018, 0xb8382c, 5);
  b.stem(v(x - 0.04, y + 0.34, bz), v(x - 0.14, y + 0.72, bz), 0.02, 0.02, 0xb8382c, 5);
  b.stem(v(x - 0.14, y + 0.72, bz), v(x + 0.36, y + 0.74, bz), 0.02, 0.02, 0xb8382c, 5);
  b.stem(v(x - 0.04, y + 0.34, bz), v(x + 0.36, y + 0.74, bz), 0.02, 0.02, 0xb8382c, 5);
  b.stem(v(x + 0.5, y + 0.32, bz), v(x + 0.36, y + 0.92, bz), 0.02, 0.02, 0xb8382c, 5);
  b.stem(v(x + 0.28, y + 0.94, bz - 0.16), v(x + 0.42, y + 0.94, bz + 0.16), 0.016, 0.016, 0x26262a, 5);
  b.box(x - 0.17, y + 0.79, bz, 0.12, 0.03, 0.06, 0x2a2420);
}

function streetLamp(b: Batch, glow: Batch, x: number, y: number, z: number, dusk: boolean) {
  b.stem(v(x, y, z), v(x, y + 0.9, z), 0.14, 0.1, 0x1e2226, 8);
  b.stem(v(x, y + 0.9, z), v(x, y + 4.45, z), 0.08, 0.05, 0x222629, 8);
  b.box(x, y + 4.4, z, 0.13, 0.12, 0.13, 0x222629);
  (dusk ? glow : b).stem(
    v(x, y + 4.5, z),
    v(x, y + 4.94, z),
    0.18,
    0.12,
    dusk ? 0xffd28a : 0xefe9db,
    8
  );
  b.stem(v(x, y + 4.92, z), v(x, y + 5.14, z), 0.16, 0.02, 0x222629, 8);
}

function cornerSign(scene: THREE.Scene, b: Batch, x: number, y: number, z: number) {
  b.stem(v(x, y, z), v(x, y + 3.45, z), 0.042, 0.036, 0x2a3034, 6);
  b.box(x + 0.44, y + 3.16, z, 0.46, 0.13, 0.02, 0x1b4677);
  texPlane(
    scene,
    0.9,
    0.24,
    x + 0.44,
    y + 3.225,
    z + 0.026,
    0,
    (ctx, w, h) => {
      ctx.fillStyle = '#1b4677';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f2f4f6';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#f5f7f9';
      ctx.font = 'bold 62px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('HARBORD ST', w * 0.5, h * 0.53);
    },
    { cw: 512, ch: 128 }
  );
  b.box(x, y + 2.92, z - 0.38, 0.02, 0.13, 0.42, 0x1b4677);
  texPlane(
    scene,
    0.82,
    0.24,
    x + 0.026,
    y + 2.985,
    z - 0.38,
    Math.PI / 2,
    (ctx, w, h) => {
      ctx.fillStyle = '#1b4677';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f2f4f6';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#f5f7f9';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GRACE ST', w * 0.5, h * 0.53);
    },
    { cw: 512, ch: 128 }
  );
  // Small red/white parking regulation sign lower down the pole.
  texPlane(
    scene,
    0.3,
    0.4,
    x + 0.03,
    y + 2.25,
    z + 0.046,
    0,
    (ctx, w, h) => {
      ctx.fillStyle = '#f3f3ef';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#b92c24';
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#b92c24';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('P', w * 0.5, 62);
      ctx.fillStyle = '#1f2326';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('1 HR MAX', w * 0.5, 102);
    },
    { cw: 128, ch: 160 }
  );
}

export function linuxcaffe(
  scene: THREE.Scene,
  s: Scenery,
  b: Batch,
  glow: Batch,
  trees: Trees,
  height: Height,
  rand: Random
) {
  const dusk = s.light === 'blue' || s.light === 'night' || s.light === 'dawn';

  // Textured weathered asphalt for Harbord St and Grace St.
  texPlane(
    scene,
    110,
    9.4,
    0,
    0.149,
    -8.7,
    0,
    (ctx, w, h) => {
      ctx.fillStyle = '#3f4246';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(92,95,99,0.22)' : 'rgba(26,28,30,0.24)';
        ctx.fillRect((i * 131) % w, (i * 71) % h, 2 + (i % 5), 2 + (i % 4));
      }
      // Subtle darker worn tire tracks.
      ctx.fillStyle = 'rgba(24,26,28,0.22)';
      ctx.fillRect(0, h * 0.24, w, h * 0.08);
      ctx.fillRect(0, h * 0.68, w, h * 0.08);
    },
    { cw: 512, ch: 256, repeatX: 6, repeatY: 1, rotX: -Math.PI / 2 }
  );
  b.face([v(-11.8, 0.146, -13.4), v(-5.6, 0.146, -13.4), v(-5.6, 0.146, -62), v(-11.8, 0.146, -62)], 0x3f4246);

  // Sidewalk concrete slab grids with subtle kerb bevels.
  const slab = (x0: number, x1: number, z0: number, z1: number) => {
    const w = x1 - x0;
    const d = z0 - z1;
    b.box((x0 + x1) * 0.5, 0.14, (z0 + z1) * 0.5, w * 0.5, 0.15, d * 0.5, 0xb8b2a5);
    texPlane(scene, w, d, (x0 + x1) * 0.5, 0.295, (z0 + z1) * 0.5, 0, paintSidewalk, {
      cw: 256,
      ch: 256,
      repeatX: Math.max(1, Math.round(w / 2.2)),
      repeatY: Math.max(1, Math.round(d / 2.2)),
      rotX: -Math.PI / 2,
    });
  };
  slab(-5.6, 48, -13.4, -22);
  slab(-5.6, -3.2, -22, -58);
  slab(-44, -11.8, -13.4, -58);
  slab(-44, 48, -2.5, -4.0);

  // White crosswalk zebra bars and dashed yellow Harbord centerline + storm grate + manhole.
  for (let i = 0; i < 6; i++) {
    const z = -5.0 - i * 1.45;
    b.face([v(-5.1, 0.156, z), v(-3.6, 0.156, z), v(-3.6, 0.156, z - 0.65), v(-5.1, 0.156, z - 0.65)], 0xe3e0d6);
    b.face([v(-13.8, 0.156, z), v(-12.3, 0.156, z), v(-12.3, 0.156, z - 0.65), v(-13.8, 0.156, z - 0.65)], 0xe3e0d6);
  }
  for (let i = 0; i < 4; i++) {
    const x = -11.0 + i * 1.45;
    b.face([v(x, 0.156, -13.9), v(x + 0.72, 0.156, -13.9), v(x + 0.72, 0.156, -15.3), v(x, 0.156, -15.3)], 0xe3e0d6);
  }
  for (let x = -40; x < 42; x += 3.8) {
    if (x > -14 && x < -3) continue;
    b.face([v(x, 0.155, -8.6), v(x + 1.9, 0.155, -8.6), v(x + 1.9, 0.155, -8.82), v(x, 0.155, -8.82)], 0xd9b341);
  }
  b.stem(v(-1.8, 0.153, -9.8), v(-1.8, 0.16, -9.8), 0.34, 0.34, 0x2c2e30, 12);
  b.box(-2.8, 0.152, -12.9, 0.38, 0.012, 0.24, 0x2a2c2e);

  // Hero Building: Linuxcaffe, 326 Harbord Street (NE corner of Harbord & Grace).
  const cx = 0.6;
  const cz = -20.5;
  const hw = 4.6;
  const hd = 4.7;
  const y0 = 0.28;
  const brickMain = 0x8d4531;
  const brickTrim = 0x672f20;
  const stone = 0xe1d3b8;
  const frame = 0x22302a;
  const signGreen = 0x1e5632;

  // Main brick shell plus textured masonry panels wrapping upper Harbord & Grace facades.
  b.box(cx, y0, cz, hw, 7.6, hd, brickMain);
  const fz = cz + hd + 0.05;
  const fx = cx - hw - 0.05;
  texPlane(scene, hw * 2, 7.5, cx, y0 + 3.75, fz - 0.02, 0, (c, w, h) => paintBrick(c, w, h, [142, 69, 49], 101), {
    cw: 512,
    ch: 512,
    repeatX: 2,
    repeatY: 2,
  });
  texPlane(scene, hd * 2, 7.5, fx + 0.02, y0 + 3.75, cz, -Math.PI / 2, (c, w, h) => paintBrick(c, w, h, [138, 66, 47], 202), {
    cw: 512,
    ch: 512,
    repeatX: 2,
    repeatY: 2,
  });

  // Limestone foundation plinth, dentil parapet cornice, coping, chimney & coffee-roaster vent stack.
  b.box(cx, y0, cz, hw + 0.06, 0.56, hd + 0.06, 0x9d9488);
  b.box(cx, y0 + 7.22, cz, hw + 0.16, 0.28, hd + 0.16, brickTrim);
  for (let dx = -hw + 0.25; dx <= hw - 0.25; dx += 0.52)
    b.box(cx + dx, y0 + 7.12, fz + 0.14, 0.09, 0.14, 0.08, brickTrim);
  b.box(cx, y0 + 7.5, cz, hw + 0.24, 0.16, hd + 0.24, stone);
  b.box(cx, y0 + 7.66, cz, hw + 0.08, 0.44, hd + 0.08, brickMain);
  b.box(cx, y0 + 8.1, cz, hw + 0.16, 0.13, hd + 0.16, stone);
  b.box(cx + 3.2, y0 + 7.8, cz - 2.6, 0.46, 1.38, 0.46, 0x6e3a2c);
  b.stem(v(cx - 1.6, y0 + 7.8, cz - 2.1), v(cx - 1.6, y0 + 9.0, cz - 2.1), 0.14, 0.14, 0x7c8286, 8);
  b.stem(v(cx - 1.6, y0 + 9.0, cz - 2.1), v(cx - 1.6, y0 + 9.28, cz - 2.1), 0.22, 0.06, 0x5c6266, 8);
  // Downspout on east edge.
  b.stem(v(cx + hw - 0.06, y0, fz + 0.04), v(cx + hw - 0.06, y0 + 7.4, fz + 0.04), 0.045, 0.045, 0x2e3335, 6);

  // Storefront fascia sign wrapping Harbord (+z) and Grace (-x) with crisp Tux mark & gooseneck lamps.
  b.box(cx, y0 + 3.45, fz, hw + 0.06, 0.72, 0.09, signGreen);
  b.box(cx, y0 + 3.45, fz + 0.09, hw + 0.08, 0.055, 0.03, stone);
  b.box(cx, y0 + 4.12, fz + 0.09, hw + 0.08, 0.055, 0.03, stone);
  const drawFascia = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#1d5430';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#efe6d0';
    ctx.fillRect(0, 7, w, 5);
    ctx.fillRect(0, h - 12, w, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, h * 0.34, w, 2);
    ctx.fillRect(0, h * 0.67, w, 2);
    // Painted Linux penguin mark (true 1:1 circular proportions for the 14.5:1 fascia canvas).
    const px = w * 0.08;
    ctx.fillStyle = '#f5f2e8';
    ctx.beginPath();
    ctx.arc(px, h * 0.51, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14181c';
    ctx.beginPath();
    ctx.ellipse(px, h * 0.55, 21, 29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f5ec';
    ctx.beginPath();
    ctx.ellipse(px, h * 0.61, 12, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14181c';
    ctx.beginPath();
    ctx.arc(px - 6, h * 0.42, 3, 0, Math.PI * 2);
    ctx.arc(px + 6, h * 0.42, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e89b1f';
    ctx.beginPath();
    ctx.moveTo(px - 7, h * 0.47);
    ctx.lineTo(px + 7, h * 0.47);
    ctx.lineTo(px, h * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7f2e4';
    ctx.font = 'bold 76px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LINUXCAFFE', w * 0.52, h * 0.53);
  };
  texPlane(scene, hw * 1.96, 0.62, cx, y0 + 3.81, fz + 0.11, 0, drawFascia, { cw: 1536, ch: 106, emissive: dusk });
  b.box(fx, y0 + 3.45, cz, 0.09, 0.72, hd + 0.06, signGreen);
  b.box(fx - 0.09, y0 + 3.45, cz, 0.03, 0.055, hd + 0.08, stone);
  b.box(fx - 0.09, y0 + 4.12, cz, 0.03, 0.055, hd + 0.08, stone);
  texPlane(scene, hd * 1.92, 0.62, fx - 0.11, y0 + 3.81, cz, -Math.PI / 2, drawFascia, { cw: 1536, ch: 106, emissive: dusk });

  // Gooseneck brass/black sign lamps illuminating the fascia.
  for (const lx of [cx - 2.9, cx, cx + 2.9]) {
    b.stem(v(lx, y0 + 4.32, fz + 0.02), v(lx, y0 + 4.46, fz + 0.42), 0.024, 0.022, 0x1e2226, 5);
    b.stem(v(lx, y0 + 4.46, fz + 0.42), v(lx, y0 + 4.28, fz + 0.58), 0.024, 0.022, 0x1e2226, 5);
    b.stem(v(lx, y0 + 4.16, fz + 0.58), v(lx, y0 + 4.3, fz + 0.58), 0.13, 0.04, 0x262a2e, 8);
    if (dusk) glow.stem(v(lx, y0 + 4.13, fz + 0.58), v(lx, y0 + 4.18, fz + 0.58), 0.07, 0.07, 0xffe4a0, 8);
  }

  // Hanging projecting round wrought-iron blade sign at the corner.
  b.stem(v(fx, y0 + 4.26, fz + 0.02), v(fx - 0.92, y0 + 4.26, fz + 0.02), 0.024, 0.024, 0x1e2226, 5);
  texPlane(
    scene,
    0.66,
    0.66,
    fx - 0.52,
    y0 + 3.84,
    fz + 0.03,
    0,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#1b4f2d';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#efe5cf';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = '#f5eedc';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COFFEE', w / 2, h * 0.44);
      ctx.font = '22px sans-serif';
      ctx.fillText('326', w / 2, h * 0.68);
    },
    { cw: 192, ch: 192, alpha: true, double: true }
  );

  // Ribbed dark green canvas awning with cream piping & scalloped valance.
  texPlane(
    scene,
    hw * 1.9,
    1.36,
    cx + 0.04,
    y0 + 3.04,
    fz + 0.58,
    0,
    (ctx, w, h) => {
      ctx.fillStyle = '#1b4b2d';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x, 0, 26, h);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x + 26, 0, 4, h);
      }
      ctx.fillStyle = '#efe5ce';
      ctx.fillRect(0, h - 10, w, 6);
    },
    { cw: 512, ch: 128, double: true, rotX: -0.9 }
  );
  b.box(cx + 0.04, y0 + 2.46, fz + 1.07, hw - 0.24, 0.2, 0.025, 0x1b4b2d);
  b.box(cx + 0.04, y0 + 2.46, fz + 1.09, hw - 0.24, 0.04, 0.015, 0xeae1cd);

  // Storefront windows: real painted cafe interior room behind transparent reflective glass + organic hanging plants!
  const winPanels = [cx - 1.5, cx + 1.25, cx + 3.35];
  for (let idx = 0; idx < winPanels.length; idx++) {
    const wx = winPanels[idx]!;
    const ww = wx === cx + 3.35 ? 0.92 : 1.25;
    b.box(wx, y0 + 0.02, fz, ww + 0.12, 0.62, 0.08, frame);
    b.box(wx, y0 + 3.24, fz, ww + 0.12, 0.18, 0.08, frame);
    b.box(wx - ww - 0.04, y0 + 0.62, fz, 0.08, 2.75, 0.08, frame);
    b.box(wx + ww + 0.04, y0 + 0.62, fz, 0.08, 2.75, 0.08, frame);
    texPlane(
      scene,
      ww * 1.96,
      2.56,
      wx,
      y0 + 1.94,
      fz + 0.018,
      0,
      (ctx, w, h) => paintCafeInterior(ctx, w, h, dusk, idx),
      { cw: 384, ch: 320, emissive: dusk }
    );
    // Subtle translucent glass glare overlay with depthWrite disabled so interior plants render clearly.
    if (typeof document !== 'undefined') {
      const glassMat = new THREE.MeshStandardMaterial({
        color: dusk ? 0x60788c : 0x8fb4d0,
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        depthWrite: false,
        opacity: dusk ? 0.14 : 0.2,
      });
      const glassMesh = new THREE.Mesh(new THREE.PlaneGeometry(ww * 1.96, 2.56), glassMat);
      glassMesh.position.set(wx, y0 + 1.94, fz + 0.036);
      scene.add(glassMesh);
    }
    b.box(wx, y0 + 0.66, fz + 0.06, 0.04, 2.58, 0.03, frame);
    b.box(wx, y0 + 2.42, fz + 0.06, ww, 0.04, 0.03, frame);
    // Pendant shade + glowing bulb inside glass.
    for (const dx of [-ww * 0.44, ww * 0.44]) {
      b.stem(v(wx + dx, y0 + 2.15, fz + 0.042), v(wx + dx, y0 + 2.42, fz + 0.042), 0.011, 0.011, 0x221b15, 4);
      b.stem(v(wx + dx, y0 + 2.04, fz + 0.042), v(wx + dx, y0 + 2.18, fz + 0.042), 0.13, 0.03, 0x3b2c1d, 6);
      glow.stem(v(wx + dx, y0 + 2.0, fz + 0.042), v(wx + dx, y0 + 2.05, fz + 0.042), 0.055, 0.045, 0xffe49c, 6);
    }
    // Organic potted plants sitting clearly along the warm window sill.
    for (let p = -1; p <= 1; p++) {
      const px = wx + p * (ww * 0.56);
      texPlane(
        scene,
        0.68 + (p === 0 ? 0.14 : 0),
        0.86 + (p === 0 ? 0.16 : 0),
        px,
        y0 + 1.07,
        fz + 0.042,
        0,
        (c, w, h) => paintLeafyPlant(c, w, h, 77 + idx * 31 + p * 13),
        { cw: 192, ch: 224, alpha: true }
      );
    }
  }
  // Recessed corner timber doorway with warm visible glass window & brass handle placed cleanly outside frame depth.
  b.box(cx - 3.65, y0, fz + 0.01, 0.68, 3.32, 0.08, frame);
  b.box(cx - 3.65, y0 + 0.02, fz + 0.04, 0.52, 2.28, 0.03, 0x4d311d);
  b.box(cx - 3.24, y0 + 1.04, fz + 0.105, 0.03, 0.24, 0.025, 0xc8a45c);
  texPlane(scene, 0.72, 1.08, cx - 3.65, y0 + 1.62, fz + 0.096, 0, (c, w, h) => paintCafeInterior(c, w, h, dusk, 0), {
    cw: 160,
    ch: 240,
    emissive: dusk,
  });
  texPlane(scene, 0.96, 0.58, cx - 3.65, y0 + 2.77, fz + 0.1, 0, (ctx, w, h) => {
    ctx.fillStyle = '#241b13';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8d6ad';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('326', w / 2, h / 2);
  }, { cw: 256, ch: 128, emissive: dusk });

  // Grace St wrap-around cafe windows with painted interior rooms & plants.
  for (let i = 0; i < 3; i++) {
    const wz = [cz + 2.8, cz + 0.2, cz - 2.4][i]!;
    b.box(fx, y0 + 0.02, wz, 0.08, 0.62, 1.18, frame);
    b.box(fx, y0 + 3.24, wz, 0.08, 0.18, 1.18, frame);
    b.box(fx, y0 + 0.62, wz - 1.14, 0.08, 2.75, 0.08, frame);
    b.box(fx, y0 + 0.62, wz + 1.14, 0.08, 2.75, 0.08, frame);
    texPlane(scene, 2.12, 2.56, fx - 0.018, y0 + 1.94, wz, -Math.PI / 2, (c, w, h) => paintCafeInterior(c, w, h, dusk), {
      cw: 320,
      ch: 280,
      emissive: dusk,
    });
    b.box(fx - 0.055, y0 + 0.66, wz, 0.03, 2.58, 0.04, frame);
    b.box(fx - 0.055, y0 + 2.42, wz, 0.03, 0.04, 1.08, frame);
  }

  // Second-storey Victorian sash windows with segmental brick headers, stepped limestone sills, blinds & glazing.
  const drawSash = (ctx: CanvasRenderingContext2D, w: number, h: number, lit: boolean) => {
    ctx.fillStyle = lit ? '#ffcb80' : '#3d586e';
    ctx.fillRect(0, 0, w, h);
    if (!lit) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, 'rgba(182,212,235,0.42)');
      grad.addColorStop(0.5, 'rgba(40,60,78,0.12)');
      grad.addColorStop(1, 'rgba(20,30,40,0.48)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
    // Interior horizontal cream venetian blinds drawn halfway down upper sash.
    ctx.fillStyle = lit ? 'rgba(255,244,214,0.68)' : 'rgba(220,214,198,0.68)';
    for (let y = 8; y < h * 0.46; y += 14) ctx.fillRect(0, y, w, 7);
    ctx.strokeStyle = '#eee6d6';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  };
  for (let i = 0; i < 4; i++) {
    const wx = [cx - 3.2, cx - 1.05, cx + 1.15, cx + 3.25][i]!;
    const lit = dusk && (i === 1 || i === 3);
    b.box(wx, y0 + 4.44, fz + 0.05, 0.66, 0.12, 0.13, stone);
    b.box(wx, y0 + 6.32, fz + 0.06, 0.68, 0.2, 0.11, stone);
    b.box(wx - 0.52, y0 + 4.56, fz + 0.04, 0.06, 1.76, 0.06, 0xe8e0cf);
    b.box(wx + 0.52, y0 + 4.56, fz + 0.04, 0.06, 1.76, 0.06, 0xe8e0cf);
    b.box(wx, y0 + 6.26, fz + 0.04, 0.58, 0.06, 0.06, 0xe8e0cf);
    b.box(wx, y0 + 4.56, fz + 0.04, 0.58, 0.06, 0.06, 0xe8e0cf);
    texPlane(scene, 0.92, 1.62, wx, y0 + 5.42, fz + 0.032, 0, (c, w, h) => drawSash(c, w, h, lit), {
      cw: 160,
      ch: 256,
      emissive: lit,
    });
  }
  for (let i = 0; i < 3; i++) {
    const wz = [cz + 2.6, cz, cz - 2.6][i]!;
    const lit = dusk && i === 0;
    b.box(fx - 0.05, y0 + 4.44, wz, 0.13, 0.12, 0.64, stone);
    b.box(fx - 0.06, y0 + 6.32, wz, 0.11, 0.2, 0.66, stone);
    texPlane(scene, 0.92, 1.62, fx - 0.032, y0 + 5.42, wz, -Math.PI / 2, (c, w, h) => drawSash(c, w, h, lit), {
      cw: 160,
      ch: 256,
      emissive: lit,
    });
  }

  // Sidewalk A-frame chalkboard sign, patio, bicycle rack, newspaper box, hydrant & parked cars.
  b.box(cx - 2.45, y0, fz + 1.55, 0.28, 0.88, 0.06, 0x232629);
  texPlane(
    scene,
    0.48,
    0.66,
    cx - 2.45,
    y0 + 0.46,
    fz + 1.62,
    0,
    (ctx, w, h) => {
      ctx.fillStyle = '#222725';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d4c3a1';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#f2ead6';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COFFEE', w / 2, h * 0.34);
      ctx.fillText('WIFI', w / 2, h * 0.56);
      ctx.font = '22px sans-serif';
      ctx.fillStyle = '#9fd397';
      ctx.fillText('FREE SOFTWARE', w / 2, h * 0.78);
    },
    { cw: 256, ch: 320 }
  );
  cafePatio(scene, b, -5.45, -16.0, -24.5);
  bikeRack(b, cx + 1.8, y0, fz + 1.85);
  cornerSign(scene, b, -4.95, y0, -13.95);
  // Red Toronto fire hydrant & dark green newspaper box on the Harbord corner.
  b.stem(v(5.05, y0, -14.1), v(5.05, y0 + 0.72, -14.1), 0.14, 0.13, 0xb82e24, 8);
  b.stem(v(5.05, y0 + 0.72, -14.1), v(5.05, y0 + 0.86, -14.1), 0.16, 0.08, 0xb82e24, 8);
  b.box(5.05, y0 + 0.48, -14.1, 0.22, 0.08, 0.09, 0x9aa2a6);
  b.box(3.95, y0, -14.4, 0.24, 0.92, 0.22, 0x1b4677);
  b.box(3.95, y0 + 0.46, -14.17, 0.18, 0.32, 0.02, 0xeae6dc);
  // Realistic parked cars along Harbord Street.
  parkedCar(b, glow, 8.6, 0.14, -12.1, 1, 0x354b5e, dusk);
  parkedCar(b, glow, -17.8, 0.14, -12.1, -1, 0x6f757a, dusk);
  parkedCar(b, glow, -16.2, 0.14, -5.3, 1, 0x7c2f2c, dusk);

  streetLamp(b, glow, 5.8, y0, -13.9, dusk);
  streetLamp(b, glow, -12.3, y0, -13.9, dusk);
  streetLamp(b, glow, -5.1, y0, -29.0, dusk);
  streetLamp(b, glow, 7.6, y0, -3.5, dusk);

  // Wooden Toronto hydro poles with insulators, transformer, braces, and catenary cables higher above roofline.
  for (const px of [-14.2, 8.8, 28.0]) {
    b.stem(v(px, y0, -13.85), v(px, y0 + 9.4, -13.85), 0.15, 0.11, 0x5c4636, 7);
    b.box(px, y0 + 8.5, -13.85, 0.14, 0.12, 1.05, 0x523e30);
    b.box(px, y0 + 8.92, -13.85, 0.12, 0.11, 0.84, 0x523e30);
    for (const dz of [-0.74, 0, 0.74]) {
      b.stem(v(px, y0 + 8.6, -13.85 + dz), v(px, y0 + 8.78, -13.85 + dz), 0.045, 0.025, 0xd8dce0, 6);
    }
    if (px === -14.2) b.stem(v(px - 0.25, y0 + 7.1, -13.6), v(px - 0.25, y0 + 7.92, -13.6), 0.26, 0.26, 0x676f74, 8);
  }
  const poles = [-36, -14.2, 8.8, 28.0, 48];
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i]!;
    const c = poles[i + 1]!;
    for (const dz of [-0.74, 0, 0.74]) {
      for (let j = 0; j < 12; j++) {
        const t0 = j / 12;
        const t1 = (j + 1) / 12;
        const p = (t: number) =>
          v(a + (c - a) * t, y0 + 8.72 - 1.15 * t * (1 - t), -13.85 + dz);
        b.stem(p(t0), p(t1), 0.011, 0.011, 0x1d1f22, 3);
      }
    }
  }

  // Victorian brick rowhouses along Harbord & Grace Streets.
  const bricks = [0x8b4430, 0xa87c52, 0x7a3829, 0x99583a, 0xb28759];
  const roofs = [0x3d3b3c, 0x4d423e, 0x343a3d, 0x4e4b45];
  for (let i = 0; i < 6; i++) {
    rowhouse(b, glow, 7.6 + i * 4.45, -20.5, 2.05, 5.6 + (i % 2) * 1.1, 4.1, bricks[i % 5]!, roofs[i % 4]!, dusk, rand);
  }
  for (let i = 0; i < 6; i++) {
    rowhouse(b, glow, -16.0 - i * 4.45, -20.5, 2.05, 5.4 + (i % 2) * 1.0, 4.1, bricks[(i + 2) % 5]!, roofs[(i + 1) % 4]!, dusk, rand);
  }
  for (let i = 0; i < 6; i++) {
    rowhouse(b, glow, -0.6, -29.8 - i * 5.6, 3.6, 5.5 + (i % 2) * 0.9, 2.55, bricks[(i + 1) % 5]!, roofs[(i + 2) % 4]!, dusk, rand, -1);
    rowhouse(b, glow, -17.0, -29.8 - i * 5.6, 3.6, 5.3 + (i % 2) * 1.0, 2.55, bricks[(i + 3) % 5]!, roofs[i % 4]!, dusk, rand, 1);
  }
  // Distant Victorian brick houses closing the horizon vista down Grace Street.
  rowhouse(b, glow, -8.8, -61.5, 4.6, 6.2, 3.4, bricks[2]!, roofs[0]!, dusk, rand);
  rowhouse(b, glow, -14.2, -62.5, 3.8, 5.8, 3.2, bricks[0]!, roofs[2]!, dusk, rand);

  // Bickford Park edge bench (slatted) and lush overlapping street tree canopies arching down Grace & Harbord.
  for (const dz of [-0.14, -0.04, 0.06, 0.16])
    b.box(1.8, height(1.8, 2.5) + 0.44, -2.5 + dz, 0.92, 0.04, 0.04, 0x7a5030);
  for (const dy of [0.66, 0.8])
    b.box(1.8, height(1.8, 2.5) + dy, -2.32, 0.92, 0.05, 0.03, 0x7a5030);
  for (const dx of [-0.74, 0.74])
    b.box(1.8 + dx, height(1.8, 2.5) - 0.02, -2.5, 0.06, 0.56, 0.28, 0x222629);

  // Mature leafy Toronto maples & oaks framing the corner and closing the horizon down Grace St.
  const treeSpots: Array<[number, number, number, number]> = [
    [-11.8, 2.0, 7.6, 4.8],
    [9.4, 2.2, 7.8, 5.0],
    [13.6, 15.8, 7.2, 4.4],
    [-14.2, 16.0, 7.0, 4.4],
    [-4.8, 28.0, 7.2, 4.6],
    [-12.6, 32.0, 7.4, 4.8],
    [-5.2, 40.0, 7.8, 5.2],
    [-12.0, 44.0, 8.2, 5.6],
    [-8.8, 52.0, 8.6, 6.4],
    [22.5, 15.8, 7.4, 4.6],
    [-24.0, 15.6, 7.2, 4.5],
    [-18.5, 2.2, 6.8, 4.2],
    [18.5, 1.8, 7.0, 4.4],
  ];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, td, th, tw] = treeSpots[i]!;
    const ty = height(tx, td);
    b.stem(v(tx, ty - 0.2, -td), v(tx + sin(i) * 0.25, ty + th * 0.52, -td), 0.24, 0.11, 0x4b3b2f, 7);
    trees.add(tx + sin(i) * 0.15, ty + th * 0.28, -td, tw, th * 0.85, i % 3 === 0 ? 0x3e662b : i % 3 === 1 ? 0x507330 : 0x677e33);
    trees.add(tx - cos(i) * 0.55, ty + th * 0.36, -td + sin(i) * 0.4, tw * 0.78, th * 0.68, i % 2 ? 0x4c7030 : 0x5f7d38);
  }
}
