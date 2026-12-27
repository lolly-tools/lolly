// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { type Batch, v } from './scenery-batch.ts';
import { tower } from './scenery-brisbane.ts';
import type { foliage } from './scenery-foliage.ts';
import type { Scenery } from './scenery-views.ts';

type Trees = ReturnType<typeof foliage>;
type Height = (x: number, d: number) => number;
type Random = () => number;

const { sin, cos, abs, max, min } = Math;

// Sweeping curve of Trans-Canada Highway 1 descending from Scott Lake Hill
// into the Bow River valley toward downtown Calgary.
export function calgaryBend(d: number): number {
  return sin(d * 0.045) * 3.8 + sin(d * 0.019) * 2.2;
}

export function calgaryHeight(x: number, d: number, r: number, relief: number): number {
  const cx = x - calgaryBend(d);
  const edge = abs(cx);
  const grade =
    3.8 * Math.exp(-max(0, d + 12) * 0.042) +
    0.24 * sin(d * 0.055) * (1 - min(1, max(0, d - 58) / 28));
  if (edge <= 6.2) return grade;
  const verge = edge - 6.2;
  const bank = min(1, verge / 8.5);
  const rolling = bank * (1.1 + r * 6.8 * relief + 1.5 * sin(d * 0.06 + x * 0.04));
  // Distant Rocky Mountain foothills & prairie ridge pushed back cleanly beyond the treeline.
  const flank = max(0, abs(x) - 44) / 48;
  const deep = min(1, max(0, d - 58) / 44);
  const mountain = flank * flank * deep * (16 + r * 28) * relief;
  const cityPad = d > 68 && abs(x) < 42 ? min(1, (d - 68) / 14) : 0;
  const h = grade + rolling * (1 - cityPad * 0.88) + mountain;
  return h * (1 - cityPad * 0.68) + 0.3 * cityPad;
}

// Detailed lattice steel overhead highway gantry with catwalk, crash barrier & crisp Trans-Canada #1 guide sign.
function highwaySignGantry(scene: THREE.Scene, b: Batch, glow: Batch, cx: number, y: number, d: number, dusk: boolean) {
  const z = -d;
  const steel = 0x8f989e;
  const dkSteel = 0x677077;
  // Concrete Jersey barrier protecting the median upright.
  b.box(cx + 0.52, y, z + 0.1, 0.34, 0.92, 1.8, 0xaba79c);
  b.box(cx + 0.52, y + 0.92, z + 0.1, 0.22, 0.2, 1.8, 0x9b978c);
  // Twin double-chord lattice steel uprights flanking eastbound lanes.
  for (const sx of [cx + 0.52, cx + 6.95]) {
    for (const dz of [-0.18, 0.18]) {
      b.stem(v(sx, y - 0.15, z + dz), v(sx, y + 6.55, z + dz), 0.095, 0.085, steel, 6);
    }
    for (let h = 0.8; h < 6.4; h += 0.95) {
      b.stem(v(sx, y + h, z - 0.18), v(sx, y + h, z + 0.18), 0.032, 0.032, dkSteel, 4);
      b.stem(v(sx, y + h, z - 0.18), v(sx, y + h + 0.95, z + 0.18), 0.028, 0.028, dkSteel, 4);
    }
    b.box(sx, y + 0.02, z, 0.28, 0.42, 0.32, 0x9c988f);
  }
  // Horizontal box-truss beam with diagonal bracing & front maintenance catwalk.
  for (const dy of [5.68, 6.32]) {
    for (const dz of [-0.2, 0.2]) {
      b.stem(v(cx + 0.45, y + dy, z + dz), v(cx + 7.05, y + dy, z + dz), 0.06, 0.06, steel, 5);
    }
  }
  for (let i = 0; i < 8; i++) {
    const x0 = cx + 0.52 + i * 0.8;
    const x1 = x0 + 0.8;
    b.stem(v(x0, y + 5.68, z - 0.2), v(x1, y + 6.32, z - 0.2), 0.028, 0.028, dkSteel, 4);
    b.stem(v(x0, y + 5.68, z + 0.2), v(x1, y + 6.32, z + 0.2), 0.028, 0.028, dkSteel, 4);
    b.stem(v(x0, y + 5.68, z - 0.2), v(x0, y + 5.68, z + 0.2), 0.028, 0.028, dkSteel, 4);
  }
  // Service catwalk grating & gooseneck sign lamps.
  const sx = cx + 3.72;
  const sy = y + 4.98;
  b.box(sx, sy - 0.18, z + 0.5, 2.75, 0.04, 0.26, 0x5c6469);
  for (const lx of [-1.6, 0, 1.6]) {
    b.stem(v(sx + lx, sy - 0.14, z + 0.72), v(sx + lx, sy + 0.08, z + 0.82), 0.024, 0.024, 0x3b4145, 4);
    if (dusk) glow.box(sx + lx, sy + 0.1, z + 0.76, 0.14, 0.05, 0.08, 0xfff0c8);
  }
  // Crisp green Trans-Canada #1 guide sign.
  b.box(sx, sy, z + 0.22, 2.75, 1.54, 0.05, 0xe8ece8);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#145c34';
      ctx.fillRect(0, 0, 768, 256);
      ctx.strokeStyle = '#f2f4f0';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, 748, 236);
      ctx.fillStyle = '#f4f6f2';
      ctx.fillRect(38, 42, 112, 118);
      ctx.fillStyle = '#145c34';
      ctx.fillRect(46, 50, 96, 102);
      ctx.fillStyle = '#f4f6f2';
      ctx.font = 'bold 76px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1', 94, 104);
      ctx.fillStyle = '#f6f8f4';
      ctx.font = 'bold 88px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CALGARY', 184, 96);
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#e5ebe4';
      ctx.fillText('CITY CENTRE  ·  TRANS-CANADA HWY', 186, 150);
      for (const ax of [340, 590]) {
        ctx.fillStyle = '#f6f8f4';
        ctx.fillRect(ax - 12, 178, 24, 34);
        ctx.beginPath();
        ctx.moveTo(ax - 32, 206);
        ctx.lineTo(ax + 32, 206);
        ctx.lineTo(ax, 236);
        ctx.closePath();
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = dusk
        ? new THREE.MeshBasicMaterial({ map: tex })
        : new THREE.MeshLambertMaterial({ map: tex });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.36, 1.44), mat);
      sign.position.set(sx, sy + 0.77, z + 0.28);
      scene.add(sign);
    }
  }
}

// Sculpted highway vehicle (car/SUV) for authentic road scale & depth.
function vehicle(
  b: Batch,
  glow: Batch,
  x: number,
  y: number,
  z: number,
  heading: number,
  paint: number,
  away: boolean,
  dusk: boolean,
  suv = false
) {
  const c = cos(heading);
  const s = sin(heading);
  const pt = (lx: number, ly: number, lz: number) => v(x + lx * c - lz * s, y + ly, z + lx * s + lz * c);
  const h = suv ? 0.68 : 0.52;
  const W = 0.82;
  const L = 1.9;
  b.face([pt(-W, 0.05, -L), pt(W, 0.05, -L), pt(W, 0.05, L), pt(-W, 0.05, L)], 0x161719);
  b.face([pt(-W, 0.3, -L), pt(W, 0.3, -L), pt(W, 0.3 + h, -L), pt(-W, 0.3 + h, -L)], paint);
  b.face([pt(W, 0.3, L), pt(-W, 0.3, L), pt(-W, 0.3 + h, L), pt(W, 0.3 + h, L)], paint);
  b.face([pt(-W, 0.3, L), pt(-W, 0.3, -L), pt(-W, 0.3 + h, -L), pt(-W, 0.3 + h, L)], paint);
  b.face([pt(W, 0.3, -L), pt(W, 0.3, L), pt(W, 0.3 + h, L), pt(W, 0.3 + h, -L)], paint);
  b.face([pt(-W * 0.86, 0.3 + h, -0.85), pt(W * 0.86, 0.3 + h, -0.85), pt(W * 0.86, 0.8 + h, -0.7), pt(-W * 0.86, 0.8 + h, -0.7)], 0x263848);
  b.face([pt(W * 0.86, 0.3 + h, 0.9), pt(-W * 0.86, 0.3 + h, 0.9), pt(-W * 0.86, 0.8 + h, 0.65), pt(W * 0.86, 0.8 + h, 0.65)], 0x263848);
  b.face([pt(-W * 0.84, 0.8 + h, -0.7), pt(W * 0.84, 0.8 + h, -0.7), pt(W * 0.84, 0.8 + h, 0.65), pt(-W * 0.84, 0.8 + h, 0.65)], paint);
  // Subtle tapered bumpers, rear backlight strip, wheel wells & tires.
  b.face([pt(-W, 0.28, L + 0.04), pt(W, 0.28, L + 0.04), pt(W, 0.44, L + 0.02), pt(-W, 0.44, L + 0.02)], 0x202326);
  for (const wx of [-W + 0.05, W - 0.05]) {
    for (const wz of [-L * 0.62, L * 0.62]) {
      const p = pt(wx, 0.26, wz);
      b.stem(v(p.x - 0.14 * c, p.y, p.z - 0.14 * s), v(p.x + 0.14 * c, p.y, p.z + 0.14 * s), 0.26, 0.26, 0x16171a, 8);
    }
  }
  for (const sx of [-0.56, 0.56]) {
    const col = away ? 0xff2b22 : dusk ? 0xfff0c2 : 0xeef2f4;
    glow.box(pt(sx, 0.48, away ? L + 0.03 : -L - 0.03).x, pt(sx, 0.48, away ? L + 0.03 : -L - 0.03).y, pt(sx, 0.48, away ? L + 0.03 : -L - 0.03).z, 0.15, 0.075, 0.04, col);
  }
}

// High-detail Calgary skyline built with Brisbane's chamfered glass facade() towers + landmark heroes.
function calgarySkyline(b: Batch, buildings: Batch, glow: Batch, trees: Trees, dusk: boolean, rand: Random) {
  const baseY = 0.2;
  const steel = 0xcad3dc;
  const coolGlow = 0xdbeeff;

  // Bow River valley & Eau Claire treeline softening the horizon transition into downtown.
  for (let i = 0; i < 64; i++) {
    const x = -48 + i * 1.55 + (rand() - 0.5) * 1.1;
    const z = -66 - rand() * 8;
    trees.add(x, baseY - 0.2, z, 2.2 + rand() * 1.8, 1.8 + rand() * 1.4, i % 3 ? 0x3b5835 : 0x5c7238);
  }

  // Dense downtown Calgary, Eau Claire & Beltline mid-rise / high-rise infill (uses chamfered glass shader towers).
  for (let i = 0; i < 96; i++) {
    const x = ((i % 24) - 11.5) * 3.1 + (rand() - 0.5) * 1.8;
    const row = Math.floor(i / 24);
    const d = 72 + row * 6.5 + rand() * 4.5;
    if (abs(x) < 16 && row === 0 && i % 2 === 0) continue;
    const centerBias = Math.exp(-(x * x) / 340);
    const h = 3.6 + centerBias * 11.5 + rand() * 5.8;
    tower(buildings, b, x, d, 1.15 + rand() * 0.72, h, i % 6, rand);
  }

  // 1. Brookfield Place East (tallest, 247 m): sleek beveled silver-blue glass crown.
  tower(buildings, b, 2.8, 79, 1.82, 23.6, 4, rand);
  b.face(
    [
      v(2.8 - 1.54, baseY + 23.5, -77.6),
      v(2.8 + 1.54, baseY + 23.5, -77.6),
      v(2.8 + 1.24, baseY + 24.9, -79.0),
      v(2.8 - 1.24, baseY + 24.9, -79.0),
    ],
    0x6e8fa8
  );
  if (dusk) glow.box(2.8, baseY + 23.6, -77.52, 1.32, 0.11, 0.03, coolGlow);

  // 2. The Bow (236 m): Foster + Partners curved crescent diagrid glass tower.
  {
    const cx = -3.6;
    const cz = -76.5;
    const h = 21.8;
    const segs = 12;
    const span = 5.4;
    for (let i = 0; i < segs; i++) {
      const u0 = (i / segs) * 2 - 1;
      const u1 = ((i + 1) / segs) * 2 - 1;
      const x0 = cx + u0 * span * 0.5;
      const x1 = cx + u1 * span * 0.5;
      const z0 = cz + (1 - u0 * u0) * 1.95;
      const z1 = cz + (1 - u1 * u1) * 1.95;
      buildings.face(
        [v(x0, baseY, z0), v(x1, baseY, z1), v(x1, baseY + h, z1), v(x0, baseY + h, z0)],
        0x5a8ca6,
        0.9 + 0.15 * (1 - abs(u0))
      );
      buildings.face(
        [
          v(x1, baseY, z1 - 1.5),
          v(x0, baseY, z0 - 1.5),
          v(x0, baseY + h, z0 - 1.5),
          v(x1, baseY + h, z1 - 1.5),
        ],
        0x3e5d75
      );
      // Refined diagrid X-bracing wrapping The Bow's crescent facade.
      for (let fl = 0; fl < h - 2.4; fl += 3.0) {
        b.stem(v(x0, baseY + fl, z0 + 0.05), v(x1, baseY + fl + 3.0, z1 + 0.05), 0.028, 0.028, 0xa8bac8, 4);
        b.stem(v(x1, baseY + fl, z1 + 0.05), v(x0, baseY + fl + 3.0, z0 + 0.05), 0.028, 0.028, 0xa8bac8, 4);
      }
      if (dusk && i % 2 === 0) {
        glow.box((x0 + x1) * 0.5, baseY + h - 0.35, (z0 + z1) * 0.5 + 0.08, 0.24, 0.18, 0.03, coolGlow);
      }
    }
    b.box(cx, baseY + h, cz + 0.2, span * 0.45, 0.25, 1.0, steel);
  }

  // 3. Telus Sky (222 m): twisting stepped pixel tower.
  {
    const x = -8.9;
    const z = -80.5;
    const tiers = 9;
    const total = 20.6;
    for (let i = 0; i < tiers; i++) {
      const k = i / (tiers - 1);
      const y = baseY + i * (total / tiers);
      const th = total / tiers + 0.04;
      const w = 2.15 - k * 0.78;
      const d = 1.25 + k * 0.65;
      const shift = k * 0.38;
      buildings.box(x + shift, y, z, w, th, d, 0x6f97b0);
      b.box(x + shift, y + th * 0.9, z + d + 0.04, w, 0.09, 0.06, 0xdbe3ea);
      if (dusk && i >= 4) glow.box(x + shift, y + th * 0.5, z + d + 0.05, w * 0.72, 0.1, 0.02, 0xa8d8ff);
    }
  }

  // 4. Suncor Energy Centre (dark bronze twin towers) & Eighth Avenue Place (sloped glass wedges).
  tower(buildings, b, 7.6, 78, 1.72, 19.8, 5, rand);
  tower(buildings, b, 10.6, 81, 1.38, 14.5, 5, rand);
  for (const [tx, th, dir] of [
    [-13.4, 18.8, 1],
    [-16.8, 15.6, -1],
  ] as const) {
    tower(buildings, b, tx, 78, 1.38, th, 0, rand);
    b.face(
      [
        v(tx - 1.3, baseY + th, -76.8),
        v(tx + 1.3, baseY + th, -76.8),
        v(tx + dir * 1.3, baseY + th + 1.85, -76.8),
      ],
      0x9ec0d6
    );
  }

  // 5. Calgary Tower (191 m): slim concrete shaft, flared fluted collar, iconic red ring, warm deck & spire.
  {
    const tx = 13.0;
    const tz = -74.5;
    b.stem(v(tx, baseY, tz), v(tx, baseY + 13.5, tz), 0.72, 0.44, 0xd8d2c6, 16);
    b.stem(v(tx, baseY + 13.1, tz), v(tx, baseY + 13.85, tz), 0.48, 1.24, 0xe8e4da, 16);
    b.stem(v(tx, baseY + 13.85, tz), v(tx, baseY + 14.75, tz), 1.24, 1.24, 0xd43122, 16);
    (dusk ? glow : b).stem(
      v(tx, baseY + 14.75, tz),
      v(tx, baseY + 15.32, tz),
      1.2,
      1.2,
      dusk ? 0xffe6a6 : 0x364a5b,
      16
    );
    b.stem(v(tx, baseY + 15.32, tz), v(tx, baseY + 16.05, tz), 1.26, 0.36, 0xece8df, 16);
    b.stem(v(tx, baseY + 16.05, tz), v(tx, baseY + 18.8, tz), 0.14, 0.03, 0xd43122, 8);
    glow.box(tx, baseY + 18.78, tz, 0.16, 0.16, 0.16, 0xff3b2f);
  }
}

export function calgary(
  scene: THREE.Scene,
  s: Scenery,
  b: Batch,
  buildings: Batch,
  glow: Batch,
  trees: Trees,
  conifers: Trees,
  height: Height,
  rand: Random
) {
  const dusk = s.light === 'blue' || s.light === 'night' || s.light === 'dawn' || s.light === 'gold';

  // Divided 4-lane Trans-Canada Highway 1 sweeping down toward downtown Calgary.
  for (let i = 0; i < 290; i++) {
    const d0 = i * 0.36 - 14;
    const d1 = d0 + 0.36;
    const c0 = calgaryBend(d0);
    const c1 = calgaryBend(d1);
    const y0 = height(c0, d0);
    const y1 = height(c1, d1);
    const strip = (off: number, w: number, dy: number, col: number) => {
      b.face(
        [
          v(c0 + off - w, y0 + dy, -d0),
          v(c0 + off + w, y0 + dy, -d0),
          v(c1 + off + w, y1 + dy, -d1),
          v(c1 + off - w, y1 + dy, -d1),
        ],
        col
      );
    };
    const asphalt = 0x48494c;
    strip(-3.2, 2.65, 0.035, asphalt);
    strip(3.2, 2.65, 0.035, asphalt);
    // Darker polished tire track bands.
    strip(-2.35, 0.38, 0.038, 0x3b3c3f);
    strip(-4.05, 0.38, 0.038, 0x3b3c3f);
    strip(2.35, 0.38, 0.038, 0x3b3c3f);
    strip(4.05, 0.38, 0.038, 0x3b3c3f);
    // Shoulder gravel/rumble strip apron.
    strip(-6.0, 0.25, 0.025, 0x767067);
    strip(6.0, 0.25, 0.025, 0x767067);
    // Yellow inner edge lines, white outer fog lines, dashed lane dividers.
    strip(-1.0, 0.068, 0.046, 0xe8b93a);
    strip(1.0, 0.068, 0.046, 0xe8b93a);
    strip(-5.42, 0.068, 0.046, 0xf0efe8);
    strip(5.42, 0.068, 0.046, 0xf0efe8);
    if (i % 16 < 7) {
      strip(-3.22, 0.058, 0.046, 0xf2f2ec);
      strip(3.22, 0.058, 0.046, 0xf2f2ec);
    }
    // W-beam steel guardrails with offset posts along the elevated hill crest.
    if (d0 >= -8 && d0 <= 56) {
      for (const side of [-1, 1]) {
        const gx0 = c0 + side * 6.18;
        const gx1 = c1 + side * 6.18;
        b.stem(v(gx0, y0 + 0.54, -d0), v(gx1, y1 + 0.54, -d1), 0.055, 0.055, 0xb8bfc4, 4);
        b.stem(v(gx0, y0 + 0.42, -d0), v(gx1, y1 + 0.42, -d1), 0.038, 0.038, 0x8e969c, 4);
        if (i % 7 === 0) b.box(gx0, y0 - 0.1, -d0, 0.05, 0.72, 0.05, 0x5c4b3b);
      }
    }
    if (d0 > 56 && i % 20 === 0) {
      for (const side of [-1, 1]) {
        const dx = c0 + side * 6.32;
        b.box(dx, y0 - 0.08, -d0, 0.04, 0.92, 0.04, 0xf0ede6);
        b.box(dx, y0 + 0.64, -d0 + 0.045, 0.036, 0.12, 0.015, side < 0 ? 0xe6b229 : 0xf4f4f0);
      }
    }
  }

  // Overhead Trans-Canada Highway 1 lattice truss gantry sign.
  highwaySignGantry(scene, b, glow, calgaryBend(19), height(calgaryBend(19), 19), 19, dusk);

  // Realistic sculpted vehicles along both carriageways for true highway scale.
  const cars: Array<[number, number, boolean, number, boolean]> = [
    [24, 2.35, true, 0x2c4257, true],
    [35, 4.15, true, 0xc8ccd0, false],
    [48, 2.4, true, 0x8a2c24, false],
    [60, 4.0, true, 0x2c3035, true],
    [29, -2.3, false, 0xd8dce0, false],
    [44, -4.05, false, 0x3b4958, true],
    [56, -2.4, false, 0x585e64, false],
  ];
  for (const [d, laneOff, away, paint, suv] of cars) {
    const cx = calgaryBend(d) + laneOff;
    const heading = Math.atan2(calgaryBend(d + 0.5) - calgaryBend(d - 0.5), 1);
    vehicle(b, glow, cx, height(cx, d), -d, -heading, paint, away, dusk, suv);
  }

  // High-mast double-arm highway light standards near the approaching valley interchange.
  for (const d of [34, 48, 62, 74]) {
    const cx = calgaryBend(d) + 7.1;
    const y = height(cx, d);
    b.stem(v(cx, y - 0.15, -d), v(cx, y + 6.5, -d), 0.11, 0.055, 0x9aa2a8, 6);
    b.stem(v(cx, y + 6.4, -d), v(cx - 1.45, y + 6.58, -d), 0.05, 0.04, 0x9aa2a8, 5);
    if (dusk) glow.box(cx - 1.45, y + 6.46, -d, 0.18, 0.08, 0.12, 0xffdf9e);
  }

  // Wooden 4-rail Alberta ranch fences flanking the golden fescue pastures.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const d0 = i * 4.5 - 6;
      const d1 = d0 + 4.5;
      const x0 = calgaryBend(d0) + side * 12.2;
      const x1 = calgaryBend(d1) + side * 12.2;
      const y0 = height(x0, d0);
      const y1 = height(x1, d1);
      b.box(x0, y0 - 0.15, -d0, 0.075, 1.32, 0.075, 0x6b533d);
      for (const h of [0.34, 0.62, 0.9, 1.16]) {
        b.stem(v(x0, y0 + h, -d0), v(x1, y1 + h, -d1), 0.032, 0.032, 0x7b6248, 4);
      }
    }
  }

  // Dense layered groves of real foothills lodgepole pines & spruce (conifers) plus golden trembling aspens.
  const groveCenters: Array<[number, number, number]> = [
    [-16, 14, 16],
    [-22, 28, 22],
    [-18, 42, 20],
    [-28, 50, 26],
    [16, 16, 14],
    [24, 34, 20],
    [20, 48, 22],
    [30, 56, 24],
    [-34, 62, 24],
    [36, 66, 24],
  ];
  for (const [gx, gd, count] of groveCenters) {
    for (let j = 0; j < count; j++) {
      const x = calgaryBend(gd) + gx + (rand() - 0.5) * 14;
      const d = gd + (rand() - 0.5) * 12;
      if (abs(x - calgaryBend(d)) < 11.2) continue;
      const y = height(x, d);
      const h = 4.2 + rand() * 5.2;
      const aspen = rand() < 0.3;
      if (aspen) {
        b.stem(v(x, y - 0.2, -d), v(x, y + h * 0.58, -d), 0.13, 0.05, 0xd4cec2, 5);
        trees.add(x, y + h * 0.28, -d, h * 0.62, h * 0.72, rand() < 0.5 ? 0xd9a83c : 0xc09b38);
      } else {
        b.stem(v(x, y - 0.2, -d), v(x, y + h * 0.36, -d), 0.14, 0.06, 0x4b382a, 5);
        conifers.add(x, y + h * 0.08, -d, h * 0.56, h * 0.96, j % 2 ? 0x2d4a2d : 0x3b5c34);
      }
    }
  }
  // Scattered foothills glacial boulders and fescue grass tufts along the roadcuts.
  for (let i = 0; i < 360; i++) {
    const side = i % 2 ? 1 : -1;
    const d = rand() * 68 - 8;
    const x = calgaryBend(d) + side * (7.2 + rand() ** 1.3 * 16);
    const y = height(x, d);
    if (i % 14 === 0) {
      const rw = 0.24 + rand() * 0.28;
      const rh = 0.18 + rand() * 0.2;
      b.stem(v(x, y - 0.22, -d), v(x + 0.08, y + rh * 0.65, -d - 0.06), rw, rw * 0.68, i % 2 ? 0x7e7669 : 0x676056, 6);
    } else {
      const gh = 0.2 + rand() ** 2.2 * 0.52;
      for (let k = 0; k < 4; k++) {
        b.face(
          [
            v(x - 0.03, y - 0.08, -d),
            v(x + 0.03, y - 0.08, -d),
            v(x + sin(k * 1.5) * gh * 0.65, y + gh * (0.6 + rand() * 0.5), -d + cos(k * 1.5) * gh * 0.5),
          ],
          rand() < 0.6 ? 0xc2a157 : 0x7f7c40
        );
      }
    }
  }

  // Subtle warm downtown podium glow band grounding the skyline at dusk/blue/night.
  if (dusk) {
    for (let x = -30; x <= 30; x += 2.0) {
      if (rand() < 0.72) glow.box(x, 0.65, -72.0, 0.42, 0.18, 0.1, 0xffd58a);
    }
  }
  calgarySkyline(b, buildings, glow, trees, dusk, rand);
}
