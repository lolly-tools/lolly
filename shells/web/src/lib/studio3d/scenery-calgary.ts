// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { type Batch, v } from './scenery-batch.ts';
import type { foliage } from './scenery-foliage.ts';
import type { Scenery } from './scenery-views.ts';

type Trees = ReturnType<typeof foliage>;
type Height = (x: number, d: number) => number;
type Random = () => number;

const { sin, cos, abs, max, min } = Math;

// Gentle sweeping curve of Trans-Canada Highway 1 descending from Scott Lake Hill
// into the Bow River valley toward downtown Calgary.
export function calgaryBend(d: number): number {
  return sin(d * 0.045) * 3.8 + sin(d * 0.019) * 2.2;
}

export function calgaryHeight(x: number, d: number, r: number, relief: number): number {
  const cx = x - calgaryBend(d);
  const edge = abs(cx);
  // Elevated crest descending smoothly toward the Bow River valley and downtown terrace.
  const grade =
    3.6 * Math.exp(-max(0, d + 12) * 0.042) +
    0.22 * sin(d * 0.055) * (1 - min(1, max(0, d - 65) / 30));
  // Smooth divided highway prism flat across both carriageways and shoulders.
  if (edge <= 6.2) return grade;
  const verge = edge - 6.2;
  const bank = min(1, verge / 8.5);
  const rolling = bank * (1.2 + r * 6.4 * relief + 1.4 * sin(d * 0.06 + x * 0.04));
  // Subtle Rocky Mountain foothills framing the far left and right flanks, keeping the center horizon open for Calgary's skyline.
  const flank = max(0, abs(x) - 34) / 48;
  const deep = min(1, max(0, d - 42) / 52);
  const mountain = flank * flank * deep * (16 + r * 30) * relief;
  // Flatten the downtown Calgary terrace ahead of the highway.
  const cityPad = d > 82 && abs(x) < 38 ? min(1, (d - 82) / 14) : 0;
  const h = grade + rolling * (1 - cityPad * 0.88) + mountain;
  return h * (1 - cityPad * 0.65) + 0.35 * cityPad;
}

function highwaySignGantry(scene: THREE.Scene, b: Batch, glow: Batch, cx: number, y: number, d: number, dusk: boolean) {
  const z = -d;
  const steel = 0x8f989e;
  const green = 0x176238;
  // Twin galvanized lattice uprights flanking the eastbound lanes.
  for (const sx of [cx + 0.6, cx + 6.9]) {
    b.stem(v(sx, y - 0.15, z), v(sx, y + 6.45, z), 0.16, 0.13, steel, 6);
    b.box(sx, y + 0.02, z, 0.28, 0.42, 0.28, 0x9c988f);
  }
  // Horizontal overhead truss.
  b.box(cx + 3.75, y + 5.7, z, 3.25, 0.14, 0.12, steel);
  b.box(cx + 3.75, y + 6.28, z, 3.25, 0.14, 0.12, steel);
  for (let i = -3; i <= 3; i++) {
    b.stem(
      v(cx + 3.75 + i * 0.92, y + 5.76, z),
      v(cx + 3.75 + (i + 0.5) * 0.92, y + 6.32, z),
      0.035,
      0.035,
      steel,
      4
    );
  }
  // Large Highway Green overhead guide sign ("Trans-Canada 1 / CALGARY").
  const sx = cx + 3.7,
    sy = y + 5.0;
  b.box(sx, sy, z + 0.14, 2.75, 1.52, 0.05, 0xf2f4f0);
  b.box(sx, sy + 0.06, z + 0.18, 2.66, 1.4, 0.04, green);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#156036';
      ctx.fillRect(0, 0, 768, 256);
      ctx.strokeStyle = '#f2f4f0';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, 748, 236);
      // Trans-Canada #1 route shield.
      ctx.fillStyle = '#f4f6f2';
      ctx.fillRect(38, 42, 112, 118);
      ctx.fillStyle = '#156036';
      ctx.fillRect(46, 50, 96, 102);
      ctx.fillStyle = '#f4f6f2';
      ctx.font = 'bold 76px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1', 94, 104);
      // Destination text & City Centre sublabel.
      ctx.fillStyle = '#f6f8f4';
      ctx.font = 'bold 88px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CALGARY', 184, 96);
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#e5ebe4';
      ctx.fillText('CITY CENTRE  ·  TRANS-CANADA HWY', 186, 150);
      // Downward white lane arrows.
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
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.32, 1.42), mat);
      sign.position.set(sx, sy + 0.76, z + 0.23);
      scene.add(sign);
    }
  }
  if (dusk) {
    glow.box(sx - 1.2, sy + 1.58, z + 0.36, 0.16, 0.06, 0.08, 0xfff0c8);
    glow.box(sx + 1.2, sy + 1.58, z + 0.36, 0.16, 0.06, 0.08, 0xfff0c8);
  }
}

function calgarySkyline(b: Batch, glow: Batch, dusk: boolean, rand: Random) {
  const baseY = 0.25;
  const glass = 0x7c9eb8;
  const steel = 0xcad3dc;
  const darkTower = 0x3b4855;
  const bronze = 0x5c4c45;
  const winGlow = 0xffe4a8;
  const coolGlow = 0xdbeeff;

  // Surrounding downtown Calgary mid-rise infill along 9th Ave / Eau Claire / Beltline.
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const x = -34 + t * 68 + (rand() - 0.5) * 2.2;
    if (abs(x) < 14.5 && i % 3 !== 0) continue;
    const z = -98 - rand() * 14;
    const w = 1.15 + rand() * 1.45;
    const d = 1.1 + rand() * 1.2;
    const centerBias = Math.exp(-(x * x) / 360);
    const h = 4.2 + centerBias * 8.5 + rand() * 5.2;
    b.box(x, baseY, z, w, h, d, [0x6e8599, 0x586878, 0x8798a6, 0x777674][i % 4]!);
    if (dusk) {
      for (let fl = 1; fl < h - 0.8; fl += 1.4) {
        if (rand() < 0.45)
          glow.box(x + (rand() - 0.5) * w * 0.6, baseY + fl, z + d + 0.03, w * 0.24, 0.22, 0.02, rand() < 0.5 ? winGlow : coolGlow);
      }
    }
  }

  // 1. Brookfield Place East (tallest, 247 m): sleek angled silver-blue glass crown.
  {
    const x = 2.6,
      z = -98.5,
      w = 1.75,
      d = 1.55,
      h = 24.4;
    b.box(x, baseY, z, w, h - 1.4, d, 0x6f92ad);
    b.box(x, baseY + h - 1.4, z, w * 0.94, 1.4, d * 0.94, 0x8eb1ca);
    b.face(
      [
        v(x - w * 0.94, baseY + h, z + d * 0.94),
        v(x + w * 0.94, baseY + h, z + d * 0.94),
        v(x + w * 0.72, baseY + h + 1.5, z),
        v(x - w * 0.72, baseY + h + 1.5, z),
      ],
      steel
    );
    if (dusk) glow.box(x, baseY + h + 0.1, z + d * 0.95, w * 0.92, 0.14, 0.04, coolGlow);
  }

  // 2. The Bow (236 m): Foster + Partners crescent-curved diagrid glass tower.
  {
    const cx = -3.6,
      cz = -95.5,
      h = 23.0,
      segs = 9,
      span = 4.6;
    for (let i = 0; i < segs; i++) {
      const u0 = (i / segs) * 2 - 1;
      const u1 = ((i + 1) / segs) * 2 - 1;
      const x0 = cx + u0 * span * 0.5;
      const x1 = cx + u1 * span * 0.5;
      const z0 = cz + (1 - u0 * u0) * 1.65;
      const z1 = cz + (1 - u1 * u1) * 1.65;
      b.face(
        [v(x0, baseY, z0), v(x1, baseY, z1), v(x1, baseY + h, z1), v(x0, baseY + h, z0)],
        glass,
        0.92 + 0.12 * (1 - abs(u0))
      );
      b.face(
        [
          v(x1, baseY, z1 - 1.35),
          v(x0, baseY, z0 - 1.35),
          v(x0, baseY + h, z0 - 1.35),
          v(x1, baseY + h, z1 - 1.35),
        ],
        0x4c687f
      );
      // Diagrid steel horizontal bands giving The Bow its unmistakable silhouette.
      for (let fl = 2.6; fl < h; fl += 3.1) {
        b.stem(v(x0, baseY + fl, z0 + 0.05), v(x1, baseY + fl, z1 + 0.05), 0.05, 0.05, steel, 4);
      }
      if (dusk && i % 2 === 0) {
        glow.box((x0 + x1) * 0.5, baseY + h - 0.35, (z0 + z1) * 0.5 + 0.06, 0.22, 0.18, 0.02, coolGlow);
      }
    }
    b.box(cx, baseY + h, cz + 0.15, span * 0.45, 0.25, 0.9, steel);
  }

  // 3. Telus Sky (222 m): BIG's twisting stepped pixelated tower profile.
  {
    const x = -8.8,
      z = -99.5,
      tiers = 7,
      total = 21.6;
    for (let i = 0; i < tiers; i++) {
      const k = i / (tiers - 1);
      const y = baseY + i * (total / tiers);
      const th = total / tiers + 0.05;
      const w = 2.05 - k * 0.72;
      const d = 1.15 + k * 0.65;
      const shift = k * 0.32;
      b.box(x + shift, y, z, w, th, d, 0x8ea7ba);
      b.box(x + shift, y + th * 0.92, z + d + 0.03, w, 0.08, 0.04, 0xdbe3ea);
      if (dusk && i >= 3)
        glow.box(x + shift, y + th * 0.5, z + d + 0.05, w * 0.78, 0.1, 0.02, 0xa8d8ff);
    }
  }

  // 4. Suncor Energy Centre (215 m + companion tower): chamfered dark bronze towers.
  b.box(7.8, baseY, -97.5, 1.65, 20.8, 1.65, bronze);
  b.box(7.8, baseY + 20.8, -97.5, 1.42, 0.55, 1.42, 0x453933);
  b.box(10.6, baseY, -100.2, 1.35, 14.8, 1.35, 0x52453e);

  // 5. Eighth Avenue Place (twin opposite-sloped glass shards).
  for (const [tx, th, dir] of [
    [-13.8, 19.8, 1],
    [-17.2, 16.2, -1],
  ] as const) {
    b.box(tx, baseY, -97.0, 1.35, th, 1.25, darkTower);
    b.face(
      [
        v(tx - 1.35, baseY + th, -95.75),
        v(tx + 1.35, baseY + th, -95.75),
        v(tx + dir * 1.35, baseY + th + 1.9, -95.75),
      ],
      0x7ea2bd
    );
  }

  // 6. Calgary Tower (191 m): slim tapered concrete shaft, red/white observation pod, and spire.
  {
    const tx = 13.0,
      tz = -94.0;
    b.stem(v(tx, baseY, tz), v(tx, baseY + 14.4, tz), 0.72, 0.44, 0xd8d2c6, 12);
    // Flared lower collar, iconic red observation band, glass viewing deck & white cap.
    b.stem(v(tx, baseY + 14.0, tz), v(tx, baseY + 14.75, tz), 0.48, 1.18, 0xe8e4da, 12);
    b.stem(v(tx, baseY + 14.75, tz), v(tx, baseY + 15.65, tz), 1.18, 1.18, 0xd43122, 12);
    (dusk ? glow : b).stem(
      v(tx, baseY + 15.65, tz),
      v(tx, baseY + 16.22, tz),
      1.16,
      1.16,
      dusk ? 0xffe6a6 : 0x364a5b,
      12
    );
    b.stem(v(tx, baseY + 16.22, tz), v(tx, baseY + 16.95, tz), 1.22, 0.36, 0xece8df, 12);
    b.stem(v(tx, baseY + 16.95, tz), v(tx, baseY + 19.6, tz), 0.14, 0.03, 0xd43122, 6);
    // Iconic top aviation warning beacon.
    glow.box(tx, baseY + 19.58, tz, 0.14, 0.14, 0.14, 0xff3b2f);
  }
}

export function calgary(
  scene: THREE.Scene,
  s: Scenery,
  b: Batch,
  buildings: Batch,
  glow: Batch,
  trees: Trees,
  height: Height,
  rand: Random
) {
  const dusk = s.light === 'blue' || s.light === 'night' || s.light === 'dawn' || s.light === 'gold';

  // Divided 4-lane Trans-Canada Highway 1 carriageways following calgaryBend(d).
  for (let i = 0; i < 310; i++) {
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
    // Westbound (left) and eastbound (right) asphalt decks separated by a grassy median.
    strip(-3.2, 2.55, 0.035, 0x454547);
    strip(3.2, 2.55, 0.035, 0x454547);
    // Yellow inner edge lines, white outer fog lines, dashed white lane dividers.
    strip(-1.02, 0.065, 0.045, 0xe8b93a);
    strip(1.02, 0.065, 0.045, 0xe8b93a);
    strip(-5.42, 0.065, 0.045, 0xf0efe8);
    strip(5.42, 0.065, 0.045, 0xf0efe8);
    if (i % 16 < 7) {
      strip(-3.22, 0.055, 0.045, 0xf2f2ec);
      strip(3.22, 0.055, 0.045, 0xf2f2ec);
    }
    // W-beam steel guardrail along the outer shoulders on the elevated Scott Lake Hill crest.
    if (d0 >= -8 && d0 <= 56) {
      for (const side of [-1, 1]) {
        const gx0 = c0 + side * 6.08,
          gx1 = c1 + side * 6.08;
        b.stem(v(gx0, y0 + 0.56, -d0), v(gx1, y1 + 0.56, -d1), 0.055, 0.055, 0xb8bfc4, 4);
        if (i % 8 === 0)
          b.box(gx0, y0 - 0.1, -d0, 0.05, 0.72, 0.05, 0x62503e);
      }
    }
    // Subtle shoulder delineator posts beyond the guardrail.
    if (d0 > 56 && i % 24 === 0) {
      for (const side of [-1, 1]) {
        const dx = c0 + side * 6.25;
        b.box(dx, y0 - 0.08, -d0, 0.04, 0.9, 0.04, 0xf0ede6);
        b.box(dx, y0 + 0.62, -d0 + 0.045, 0.036, 0.12, 0.015, side < 0 ? 0xe6b229 : 0xf4f4f0);
      }
    }
  }

  // Overhead Trans-Canada Highway 1 green guide gantry sign in the near midground.
  highwaySignGantry(scene, b, glow, calgaryBend(19), height(calgaryBend(19), 19), 19, dusk);

  // Subtle distant highway traffic (red taillights eastbound toward Calgary, amber headlights westbound).
  if (dusk) {
    for (const [d, laneOff, tail] of [
      [34, 2.3, true],
      [54, 4.1, true],
      [68, 2.4, true],
      [44, -2.2, false],
      [62, -4.0, false],
    ] as const) {
      const cx = calgaryBend(d) + laneOff;
      const y = height(cx, d) + 0.42;
      for (const sx of [-0.36, 0.36])
        glow.box(cx + sx, y, -d, 0.09, 0.07, 0.08, tail ? 0xff2b22 : 0xfff0c2);
    }
  }

  // High-mast highway light standards near the approaching interchange.
  for (const d of [36, 52, 68, 82]) {
    const cx = calgaryBend(d) + 6.95;
    const y = height(cx, d);
    b.stem(v(cx, y - 0.15, -d), v(cx, y + 6.4, -d), 0.11, 0.055, 0x9aa2a8, 6);
    b.stem(v(cx, y + 6.3, -d), v(cx - 1.35, y + 6.45, -d), 0.05, 0.04, 0x9aa2a8, 5);
    if (dusk) glow.box(cx - 1.35, y + 6.34, -d, 0.18, 0.08, 0.12, 0xffdf9e);
  }

  // Wooden 4-rail Alberta ranch fences flanking the golden prairie pastures.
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

  // Alberta foothills lodgepole pines, spruce, golden trembling aspens, and prairie grass tufts.
  for (let i = 0; i < 520; i++) {
    const side = i % 2 ? 1 : -1;
    const d = rand() * 88 - 8;
    const x = calgaryBend(d) + side * (11.5 + rand() ** 1.45 * 48);
    const y = height(x, d);
    if (i % 4 === 0 && abs(x - calgaryBend(d)) > 14.5) {
      const h = 2.6 + rand() * 4.8;
      const aspen = rand() < 0.34;
      b.stem(v(x, y - 0.18, -d), v(x, y + h * 0.62, -d), 0.14, 0.05, aspen ? 0xcfc9bc : 0x4b382a, 5);
      trees.add(
        x,
        y + h * (aspen ? 0.38 : 0.24),
        -d,
        h * (aspen ? 0.44 : 0.34),
        h * (aspen ? 0.68 : 0.88),
        aspen ? (rand() < 0.5 ? 0xd9a83c : 0xc09b38) : 0x355031
      );
    } else {
      const gh = 0.2 + rand() ** 2.4 * 0.55;
      for (let k = 0; k < 5; k++) {
        b.face(
          [
            v(x - 0.03, y - 0.08, -d),
            v(x + 0.03, y - 0.08, -d),
            v(x + sin(k * 1.4) * gh * 0.65, y + gh * (0.6 + rand() * 0.5), -d + cos(k * 1.4) * gh * 0.5),
          ],
          rand() < 0.6 ? 0xc7a75d : 0x8e8644
        );
      }
    }
  }

  // Subtle warm downtown podium glow band grounding the skyline at dusk/blue/night.
  if (dusk) {
    for (let x = -28; x <= 28; x += 2.2) {
      if (rand() < 0.72) glow.box(x, 0.75, -94.0, 0.45, 0.18, 0.1, 0xffd58a);
    }
  }
  // Iconic Calgary skyline rising on the eastern horizon ahead of Highway 1.
  calgarySkyline(buildings, glow, dusk, rand);
}
