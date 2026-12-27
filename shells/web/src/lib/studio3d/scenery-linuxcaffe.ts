// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { type Batch, v } from './scenery-batch.ts';
import type { foliage } from './scenery-foliage.ts';
import { gable } from './scenery-inland.ts';
import type { Scenery } from './scenery-views.ts';

type Trees = ReturnType<typeof foliage>;
type Height = (x: number, d: number) => number;
type Random = () => number;

const { sin, max } = Math;

// 326 Harbord St sits on the northeast corner of Harbord St (running east-west)
// and Grace St (running north-south), directly across from Bickford Park.
export function linuxcaffeHeight(x: number, d: number, r: number): number {
  const park = d < 3.6 && x > -5.5 && x < 24;
  if (park) return 0.24 + max(0, 3.2 - d) * 0.02 + r * 0.08;
  // Harbord St runs across d in [4, 13.4]; Grace St runs north from d >= 13.4 at x in [-11.8, -5.6].
  const harbord = d >= 4.0 && d <= 13.4;
  const grace = d > 13.4 && x >= -11.8 && x <= -5.6;
  if (harbord || grace) return 0.14;
  return 0.28;
}

// Toronto Victorian semi-detached / rowhouse block bordering Harbord and Grace.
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
  const y = 0.28;
  if (faceX === 0) {
    gable(b, x, y, z, w, h, d, brick, roof);
    const fz = z + d + 0.02;
    // Limestone base, cornice band, and front porch roof.
    b.box(x, y, z, w + 0.04, 0.42, d + 0.04, 0xa89f93);
    b.box(x, y + h - 0.18, fz, w + 0.06, 0.14, 0.1, trim);
    b.box(x, y + 2.55, fz + 0.34, w * 0.92, 0.12, 0.56, roof);
    b.box(x, y + 2.5, fz + 0.62, w * 0.94, 0.08, 0.05, trim);
    for (const sx of [-0.72, 0.72])
      b.box(x + sx * w, y + 0.32, fz + 0.72, 0.06, 2.2, 0.06, trim);
    for (let st = 0; st < 3; st++)
      b.box(x - w * 0.28, y + st * 0.11, fz + 0.85 - st * 0.22, w * 0.38, 0.12, 0.14, 0x9e9589);
    // Front door and tall sash windows.
    b.box(x - w * 0.34, y + 0.38, fz + 0.01, 0.36, 1.55, 0.04, 0x2c4237);
    for (const dx of [-w * 0.34, w * 0.32]) {
      for (const wy of [y + 0.95, y + 3.15]) {
        if (dx < 0 && wy < y + 2) continue;
        const on = lit && rand() < 0.48;
        b.box(x + dx, wy - 0.08, fz + 0.03, 0.44, 0.08, 0.08, trim);
        b.box(x + dx, wy + 1.05, fz + 0.03, 0.46, 0.12, 0.07, trim);
        (on ? glow : b).box(x + dx, wy, fz + 0.01, 0.34, 1.05, 0.03, on ? 0xffcb82 : glass);
        b.box(x + dx, wy + 0.5, fz + 0.03, 0.36, 0.04, 0.02, trim);
      }
    }
    // Brick chimney on ridge.
    b.box(x + w * 0.55, y + h + 0.4, z, 0.28, 1.4, 0.28, 0x6f3b2e);
    return;
  }
  // Rowhouse facing east (+x) or west (-x) along Grace Street.
  b.box(x, y, z, w, h, d, brick);
  b.box(x, y + h, z, w + 0.08, 0.16, d + 0.08, trim);
  b.face(
    [
      v(x - w - 0.08, y + h + 0.12, z + d + 0.1),
      v(x + w + 0.08, y + h + 0.12, z + d + 0.1),
      v(x, y + h + 1.35, z + d + 0.1),
    ],
    brick
  );
  for (const s of [-1, 1])
    b.face(
      [
        v(x + s * (w + 0.12), y + h + 0.08, z + d + 0.12),
        v(x + s * (w + 0.12), y + h + 0.08, z - d - 0.12),
        v(x, y + h + 1.4, z - d - 0.12),
        v(x, y + h + 1.4, z + d + 0.12),
      ],
      roof
    );
  const fx = x + faceX * (w + 0.02);
  for (const dz of [-d * 0.45, d * 0.45]) {
    for (const wy of [y + 1.0, y + 3.15]) {
      const on = lit && rand() < 0.45;
      b.box(fx, wy - 0.07, z + dz, 0.07, 0.08, 0.42, trim);
      b.box(fx, wy + 1.05, z + dz, 0.06, 0.11, 0.44, trim);
      (on ? glow : b).box(fx, wy, z + dz, 0.03, 1.05, 0.34, on ? 0xffcb82 : glass);
    }
  }
}

// Small black-and-white Linux penguin mascot figure evocative of Linuxcaffe's corner Tux.
function tuxFigure(b: Batch, x: number, y: number, z: number) {
  b.stem(v(x, y, z), v(x, y + 0.42, z), 0.17, 0.19, 0x16191e, 10);
  b.stem(v(x, y + 0.42, z), v(x, y + 0.72, z), 0.18, 0.11, 0x16191e, 10);
  b.stem(v(x, y + 0.72, z), v(x, y + 0.88, z), 0.12, 0.04, 0x16191e, 10);
  // White belly facing Harbord St (+z).
  b.face(
    [
      v(x - 0.12, y + 0.12, z + 0.185),
      v(x + 0.12, y + 0.12, z + 0.185),
      v(x + 0.13, y + 0.48, z + 0.195),
      v(x - 0.13, y + 0.48, z + 0.195),
    ],
    0xf4f2ec
  );
  // Head patch, orange beak, and feet.
  b.box(x, y + 0.65, z + 0.135, 0.055, 0.045, 0.04, 0xe89b1f);
  for (const s of [-1, 1]) {
    b.box(x + s * 0.055, y + 0.72, z + 0.115, 0.025, 0.032, 0.02, 0xf6f4ee);
    b.box(x + s * 0.09, y, z + 0.12, 0.065, 0.045, 0.09, 0xe89b1f);
  }
}

function cafePatio(b: Batch, x0: number, z0: number, z1: number) {
  const y = 0.28;
  const iron = 0x202528;
  // Wrought-iron low railing along the Grace Street sidewalk patio.
  b.box(x0, y + 0.82, (z0 + z1) * 0.5, 0.03, 0.04, (z0 - z1) * 0.5, iron);
  b.box(x0, y + 0.12, (z0 + z1) * 0.5, 0.03, 0.04, (z0 - z1) * 0.5, iron);
  for (let z = z1; z <= z0 + 0.05; z += 0.42) b.box(x0, y, z, 0.024, 0.86, 0.024, iron);
  // Return rails at north and south ends.
  for (const z of [z0, z1]) {
    b.box(x0 + 0.75, y + 0.82, z, 0.75, 0.03, 0.03, iron);
    b.box(x0 + 1.5, y, z, 0.03, 0.86, 0.03, iron);
  }
  // Cedar planter boxes with leafy shrubs tucked along the patio edge.
  for (const z of [z0 - 0.65, (z0 + z1) * 0.5, z1 + 0.65]) {
    b.box(x0 + 0.18, y, z, 0.16, 0.36, 0.42, 0x6f4a2d);
    b.box(x0 + 0.18, y + 0.36, z, 0.13, 0.22, 0.38, 0x3b6331);
  }
  // Three sidewalk bistro tables, chairs, and canvas patio umbrellas.
  const tables = [z0 - 1.3, (z0 + z1) * 0.5, z1 + 1.3];
  for (let i = 0; i < tables.length; i++) {
    const tz = tables[i]!,
      tx = x0 + 0.86;
    b.stem(v(tx, y, tz), v(tx, y + 0.72, tz), 0.03, 0.03, iron, 6);
    b.stem(v(tx, y + 0.72, tz), v(tx, y + 0.76, tz), 0.36, 0.36, 0x8b6240, 10);
    for (const side of [-1, 1]) {
      const cz = tz + side * 0.46;
      b.box(tx, y + 0.42, cz, 0.17, 0.04, 0.16, 0x262c2b);
      b.box(tx, y + 0.46, cz + side * 0.14, 0.17, 0.38, 0.03, 0x262c2b);
      b.box(tx - 0.13, y, cz, 0.02, 0.42, 0.02, iron);
      b.box(tx + 0.13, y, cz, 0.02, 0.42, 0.02, iron);
    }
    if (i !== 1) {
      b.stem(v(tx, y + 0.75, tz), v(tx, y + 2.28, tz), 0.025, 0.025, 0x4b3b2d, 6);
      b.stem(
        v(tx, y + 2.02, tz),
        v(tx, y + 2.42, tz),
        1.05,
        0.06,
        i === 0 ? 0x265938 : 0xebe1cf,
        8
      );
    }
  }
}

function bikeRack(b: Batch, x: number, y: number, z: number) {
  const metal = 0x1e2226;
  // Classic Toronto post-and-ring bicycle lockup.
  b.stem(v(x, y, z), v(x, y + 0.96, z), 0.042, 0.042, metal, 8);
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    b.stem(
      v(x + Math.cos(a0) * 0.24, y + 0.62 + Math.sin(a0) * 0.24, z),
      v(x + Math.cos(a1) * 0.24, y + 0.62 + Math.sin(a1) * 0.24, z),
      0.018,
      0.018,
      metal,
      5
    );
  }
  // Simple parked bicycle silhouette leaning beside the ring.
  for (const dx of [-0.52, 0.48]) {
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2;
      const a1 = ((i + 1) / 12) * Math.PI * 2;
      b.stem(
        v(x + dx + Math.cos(a0) * 0.3, y + 0.31 + Math.sin(a0) * 0.3, z + 0.16),
        v(x + dx + Math.cos(a1) * 0.3, y + 0.31 + Math.sin(a1) * 0.3, z + 0.16),
        0.02,
        0.02,
        0x17181b,
        4
      );
    }
  }
  b.stem(v(x - 0.52, y + 0.31, z + 0.16), v(x - 0.16, y + 0.72, z + 0.16), 0.022, 0.022, 0xb8382c, 5);
  b.stem(v(x - 0.16, y + 0.72, z + 0.16), v(x + 0.34, y + 0.74, z + 0.16), 0.022, 0.022, 0xb8382c, 5);
  b.stem(v(x + 0.48, y + 0.31, z + 0.16), v(x + 0.34, y + 0.9, z + 0.16), 0.022, 0.022, 0xb8382c, 5);
}

function streetLamp(b: Batch, glow: Batch, x: number, y: number, z: number, dusk: boolean) {
  b.stem(v(x, y, z), v(x, y + 4.4, z), 0.085, 0.052, 0x222629, 8);
  b.box(x, y + 4.35, z, 0.12, 0.14, 0.12, 0x222629);
  (dusk ? glow : b).stem(
    v(x, y + 4.48, z),
    v(x, y + 4.92, z),
    0.16,
    0.12,
    dusk ? 0xffd28a : 0xefe9db,
    8
  );
  b.stem(v(x, y + 4.9, z), v(x, y + 5.1, z), 0.14, 0.02, 0x222629, 8);
}

function signMesh(
  scene: THREE.Scene,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  cw = 512,
  ch = 128,
  emissive = false
) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  draw(ctx, cw, ch);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = emissive
    ? new THREE.MeshBasicMaterial({ map: tex })
    : new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  scene.add(mesh);
}

function cornerSign(scene: THREE.Scene, b: Batch, x: number, y: number, z: number) {
  b.stem(v(x, y, z), v(x, y + 3.25, z), 0.042, 0.036, 0x2a3034, 6);
  // Blue-and-white Toronto street blade signs: HARBORD ST & GRACE ST.
  b.box(x + 0.44, y + 3.04, z, 0.46, 0.13, 0.02, 0x1b4677);
  signMesh(scene, 0.9, 0.24, x + 0.44, y + 3.105, z + 0.026, 0, (ctx, w, h) => {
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
  });
  b.box(x, y + 2.82, z - 0.38, 0.02, 0.13, 0.42, 0x1b4677);
  signMesh(scene, 0.82, 0.24, x + 0.026, y + 2.885, z - 0.38, Math.PI / 2, (ctx, w, h) => {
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
  });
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
  const warmCafe = true; // Linuxcaffe's big corner windows always glow warmly inside.

  // Paved Harbord Street (east-west) and Grace Street (northward from Harbord).
  b.face([v(-55, 0.145, -4.0), v(55, 0.145, -4.0), v(55, 0.145, -13.4), v(-55, 0.145, -13.4)], 0x3f4144);
  b.face([v(-11.8, 0.145, -13.4), v(-5.6, 0.145, -13.4), v(-5.6, 0.145, -62), v(-11.8, 0.145, -62)], 0x3f4144);
  // Concrete curbs and sidewalks on all four quadrants.
  const slab = (x0: number, x1: number, z0: number, z1: number, c = 0xb8b3a8) => {
    b.box((x0 + x1) * 0.5, 0.14, (z0 + z1) * 0.5, (x1 - x0) * 0.5, 0.15, (z0 - z1) * 0.5, c);
  };
  slab(-5.6, 48, -13.4, -22); // NE sidewalk apron under Linuxcaffe.
  slab(-5.6, -3.2, -22, -58); // East sidewalk along Grace St.
  slab(-44, -11.8, -13.4, -58); // NW corner across Grace St.
  slab(-44, 48, -2.6, -4.0, 0xada79b); // South sidewalk bordering Bickford Park.

  // White crosswalk zebra bars and dashed yellow Harbord centerline.
  for (let i = 0; i < 6; i++) {
    const z = -5.0 - i * 1.45;
    b.face([v(-5.1, 0.155, z), v(-3.6, 0.155, z), v(-3.6, 0.155, z - 0.65), v(-5.1, 0.155, z - 0.65)], 0xeae8e0);
    b.face([v(-13.8, 0.155, z), v(-12.3, 0.155, z), v(-12.3, 0.155, z - 0.65), v(-13.8, 0.155, z - 0.65)], 0xeae8e0);
  }
  for (let i = 0; i < 4; i++) {
    const x = -11.0 + i * 1.45;
    b.face([v(x, 0.155, -13.9), v(x + 0.72, 0.155, -13.9), v(x + 0.72, 0.155, -15.3), v(x, 0.155, -15.3)], 0xeae8e0);
  }
  for (let x = -40; x < 42; x += 3.8) {
    if (x > -14 && x < -3) continue;
    b.face([v(x, 0.154, -8.6), v(x + 1.9, 0.154, -8.6), v(x + 1.9, 0.154, -8.82), v(x, 0.154, -8.82)], 0xd9b341);
  }

  // Hero Building: Linuxcaffe, 326 Harbord Street (NE corner of Harbord & Grace).
  const cx = 0.6,
    cz = -20.5,
    hw = 4.6,
    hd = 4.7,
    y0 = 0.28;
  const brickMain = 0x8d4531;
  const brickTrim = 0x6c3222;
  const stone = 0xe1d3b8;
  const frame = 0x22302a;
  const signGreen = 0x205934;
  // Main 2-storey red-brown brick mass.
  b.box(cx, y0, cz, hw, 7.6, hd, brickMain);
  // Limestone foundation plinth along lower brick wall.
  b.box(cx, y0, cz, hw + 0.06, 0.55, hd + 0.06, 0x9d9488);
  // Corbelled brick parapet cornice & cream limestone roof coping.
  b.box(cx, y0 + 7.25, cz, hw + 0.16, 0.28, hd + 0.16, brickTrim);
  b.box(cx, y0 + 7.53, cz, hw + 0.22, 0.16, hd + 0.22, stone);
  b.box(cx, y0 + 7.69, cz, hw + 0.08, 0.42, hd + 0.08, brickMain);
  b.box(cx, y0 + 8.11, cz, hw + 0.14, 0.12, hd + 0.14, stone);
  // Small rooftop brick chimney + metal coffee-roaster/vent stack.
  b.box(cx + 3.2, y0 + 7.8, cz - 2.6, 0.44, 1.35, 0.44, 0x6e3a2c);
  b.stem(v(cx - 1.6, y0 + 7.8, cz - 2.1), v(cx - 1.6, y0 + 9.0, cz - 2.1), 0.14, 0.14, 0x7c8286, 8);
  b.stem(v(cx - 1.6, y0 + 9.0, cz - 2.1), v(cx - 1.6, y0 + 9.25, cz - 2.1), 0.22, 0.06, 0x5c6266, 8);

  // Storefront fascia sign band wrapping both Harbord (+z) and Grace (-x) sides.
  const fz = cz + hd + 0.05;
  const fx = cx - hw - 0.05;
  b.box(cx, y0 + 3.45, fz, hw + 0.04, 0.68, 0.09, signGreen);
  b.box(cx, y0 + 3.45, fz + 0.09, hw + 0.06, 0.055, 0.03, stone);
  b.box(cx, y0 + 4.08, fz + 0.09, hw + 0.06, 0.055, 0.03, stone);
  const drawFascia = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#1f5632';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#efe6d0';
    ctx.fillRect(0, 6, w, 5);
    ctx.fillRect(0, h - 11, w, 5);
    // Cute penguin mark beside the bold sans wordmark.
    ctx.fillStyle = '#15191d';
    ctx.beginPath();
    ctx.ellipse(92, h * 0.54, 24, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6f2e8';
    ctx.beginPath();
    ctx.ellipse(92, h * 0.6, 14, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e89b1f';
    ctx.beginPath();
    ctx.moveTo(84, h * 0.43);
    ctx.lineTo(100, h * 0.43);
    ctx.lineTo(92, h * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7f2e4';
    ctx.font = 'bold 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LINUXCAFFE', w * 0.53, h * 0.53);
  };
  signMesh(scene, hw * 1.96, 0.6, cx, y0 + 3.79, fz + 0.11, 0, drawFascia, 768, 128, dusk);
  b.box(fx, y0 + 3.45, cz, 0.09, 0.68, hd + 0.04, signGreen);
  b.box(fx - 0.09, y0 + 3.45, cz, 0.03, 0.055, hd + 0.06, stone);
  b.box(fx - 0.09, y0 + 4.08, cz, 0.03, 0.055, hd + 0.06, stone);
  signMesh(scene, hd * 1.92, 0.6, fx - 0.11, y0 + 3.79, cz, -Math.PI / 2, drawFascia, 768, 128, dusk);

  // Green sloped fabric awning over the Harbord storefront windows.
  b.face(
    [
      v(cx - hw + 0.35, y0 + 3.42, fz + 0.06),
      v(cx + hw - 0.25, y0 + 3.42, fz + 0.06),
      v(cx + hw - 0.25, y0 + 2.65, fz + 1.08),
      v(cx - hw + 0.35, y0 + 2.65, fz + 1.08),
    ],
    0x1e4e2f
  );
  b.box(cx + 0.05, y0 + 2.45, fz + 1.07, hw - 0.3, 0.2, 0.025, 0x265e3a);
  b.box(cx + 0.05, y0 + 2.45, fz + 1.09, hw - 0.3, 0.04, 0.015, 0xeae1cd);

  // Huge wrap-around storefront glass windows with warm glowing cafe interior & plants.
  // Front Harbord St facade windows (east of corner door).
  const glassGlow = warmCafe ? glow : b;
  const winPanels = [cx - 1.5, cx + 1.25, cx + 3.35];
  for (const wx of winPanels) {
    const ww = wx === cx + 3.35 ? 0.92 : 1.25;
    // Frame surround and low dark timber bulkhead panel.
    b.box(wx, y0 + 0.02, fz, ww + 0.12, 0.62, 0.08, frame);
    b.box(wx, y0 + 3.24, fz, ww + 0.12, 0.18, 0.08, frame);
    b.box(wx - ww - 0.04, y0 + 0.62, fz, 0.08, 2.75, 0.08, frame);
    b.box(wx + ww + 0.04, y0 + 0.62, fz, 0.08, 2.75, 0.08, frame);
    glassGlow.box(
      wx,
      y0 + 0.66,
      fz + 0.02,
      ww - 0.02,
      2.56,
      0.02,
      dusk ? 0xffbf6b : 0xce9d66
    );
    // Single crisp vertical mullion, transom rail, and subtle hanging pendant lamps.
    b.box(wx, y0 + 0.66, fz + 0.055, 0.04, 2.58, 0.03, frame);
    b.box(wx, y0 + 2.42, fz + 0.055, ww, 0.04, 0.03, frame);
    for (const dx of [-ww * 0.44, ww * 0.44]) {
      b.stem(v(wx + dx, y0 + 2.15, fz + 0.046), v(wx + dx, y0 + 2.42, fz + 0.046), 0.012, 0.012, 0x2b2118, 4);
      b.stem(v(wx + dx, y0 + 2.04, fz + 0.046), v(wx + dx, y0 + 2.18, fz + 0.046), 0.14, 0.03, 0x3b2c1d, 6);
    }
    // Lush indoor plants sitting cleanly along the front window sill.
    for (let p = -1; p <= 1; p++) {
      const px = wx + p * (ww * 0.52);
      const ph = 0.28 + rand() * 0.34;
      b.box(px, y0 + 0.66, fz + 0.048, 0.09, 0.14, 0.022, 0x8d4c30);
      b.box(px, y0 + 0.8, fz + 0.05, 0.16 + rand() * 0.06, ph, 0.024, p === 0 ? 0x3b6e31 : 0x4f8437);
    }
  }
  // Recessed corner doorway on Harbord & Grace SW corner.
  b.box(cx - 3.65, y0, fz + 0.01, 0.68, 3.32, 0.1, frame);
  b.box(cx - 3.65, y0 + 0.02, fz + 0.04, 0.52, 2.28, 0.04, 0x5c3c24);
  glassGlow.box(cx - 3.65, y0 + 1.05, fz + 0.07, 0.36, 1.08, 0.02, dusk ? 0xffc272 : 0xdfb47e);
  glassGlow.box(cx - 3.65, y0 + 2.48, fz + 0.07, 0.48, 0.58, 0.02, dusk ? 0xffcc86 : 0xe3be8c);
  // Grace Street side expansive corner windows + indoor sill plants (no overlapping frame box).
  for (const wz of [cz + 2.8, cz + 0.2, cz - 2.4]) {
    b.box(fx, y0 + 0.02, wz, 0.08, 0.62, 1.18, frame);
    b.box(fx, y0 + 3.24, wz, 0.08, 0.18, 1.18, frame);
    b.box(fx, y0 + 0.62, wz - 1.14, 0.08, 2.75, 0.08, frame);
    b.box(fx, y0 + 0.62, wz + 1.14, 0.08, 2.75, 0.08, frame);
    glassGlow.box(fx - 0.02, y0 + 0.66, wz, 0.02, 2.56, 1.06, dusk ? 0xffbf6b : 0xce9d66);
    b.box(fx - 0.055, y0 + 0.66, wz, 0.03, 2.58, 0.04, frame);
    b.box(fx - 0.055, y0 + 2.42, wz, 0.03, 0.04, 1.08, frame);
    for (let p = -1; p <= 1; p++) {
      const pz = wz + p * 0.48;
      b.box(fx - 0.05, y0 + 0.7, pz, 0.024, 0.32 + rand() * 0.28, 0.18, p ? 0x3b6a30 : 0x4f8039);
    }
  }

  // Second-storey tall Victorian double-hung sash windows with reflective sky-tinted glass & white sashes.
  for (let i = 0; i < 4; i++) {
    const wx = [cx - 3.2, cx - 1.05, cx + 1.15, cx + 3.25][i]!;
    const lit = dusk && (i === 1 || i === 3);
    b.box(wx, y0 + 4.46, fz + 0.05, 0.64, 0.11, 0.12, stone);
    b.box(wx, y0 + 6.32, fz + 0.05, 0.66, 0.18, 0.1, stone);
    b.box(wx - 0.52, y0 + 4.56, fz + 0.04, 0.06, 1.76, 0.06, 0xe8e0cf);
    b.box(wx + 0.52, y0 + 4.56, fz + 0.04, 0.06, 1.76, 0.06, 0xe8e0cf);
    b.box(wx, y0 + 6.26, fz + 0.04, 0.58, 0.06, 0.06, 0xe8e0cf);
    b.box(wx, y0 + 4.56, fz + 0.04, 0.58, 0.06, 0.06, 0xe8e0cf);
    (lit ? glow : b).box(wx, y0 + 4.62, fz + 0.02, 0.46, 1.62, 0.02, lit ? 0xffcf88 : 0x4b6a82);
    b.box(wx, y0 + 5.42, fz + 0.055, 0.48, 0.045, 0.025, 0xeee6d6);
    b.box(wx, y0 + 4.62, fz + 0.055, 0.03, 1.62, 0.025, 0xeee6d6);
  }
  for (let i = 0; i < 3; i++) {
    const wz = [cz + 2.6, cz, cz - 2.6][i]!;
    const lit = dusk && i === 0;
    b.box(fx - 0.05, y0 + 4.46, wz, 0.12, 0.11, 0.62, stone);
    b.box(fx - 0.05, y0 + 6.32, wz, 0.1, 0.18, 0.64, stone);
    b.box(fx - 0.04, y0 + 4.56, wz - 0.52, 0.06, 1.76, 0.06, 0xe8e0cf);
    b.box(fx - 0.04, y0 + 4.56, wz + 0.52, 0.06, 1.76, 0.06, 0xe8e0cf);
    (lit ? glow : b).box(fx - 0.02, y0 + 4.62, wz, 0.02, 1.62, 0.46, lit ? 0xffcf88 : 0x4b6a82);
    b.box(fx - 0.055, y0 + 5.42, wz, 0.025, 0.045, 0.48, 0xeee6d6);
  }

  // Sidewalk A-frame chalkboard sign, corner Tux penguin mascot, and Grace St patio.
  b.box(cx - 2.45, y0, fz + 1.55, 0.28, 0.88, 0.06, 0x232629);
  signMesh(scene, 0.48, 0.64, cx - 2.45, y0 + 0.46, fz + 1.62, 0, (ctx, w, h) => {
    ctx.fillStyle = '#242926';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d4c3a1';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f2ead6';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COFFEE', w / 2, h * 0.34);
    ctx.fillText('WIFI', w / 2, h * 0.56);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#9fd397';
    ctx.fillText('OPEN SOURCE', w / 2, h * 0.78);
  }, 256, 320);
  tuxFigure(b, cx - 4.45, y0, fz + 1.35);
  cafePatio(b, -5.45, -16.0, -24.5);

  // Street furniture: Toronto post-and-ring bike rack, street sign blade, hydro pole & wires, acorn lamps.
  bikeRack(b, cx + 1.8, y0, fz + 1.85);
  cornerSign(scene, b, -4.95, y0, -13.95);
  streetLamp(b, glow, 5.8, y0, -13.9, dusk);
  streetLamp(b, glow, -12.3, y0, -13.9, dusk);
  streetLamp(b, glow, -5.1, y0, -29.0, dusk);
  streetLamp(b, glow, 7.6, y0, -3.5, dusk);

  // Wooden Toronto hydro pole & sagging power cables running down Harbord St.
  for (const px of [-14.2, 8.8, 28.0]) {
    b.stem(v(px, y0, -13.85), v(px, y0 + 8.6, -13.85), 0.15, 0.11, 0x5c4636, 7);
    b.box(px, y0 + 7.75, -13.85, 0.14, 0.12, 1.05, 0x523e30);
    b.box(px, y0 + 8.15, -13.85, 0.12, 0.11, 0.82, 0x523e30);
    if (px === -14.2) b.stem(v(px - 0.25, y0 + 6.4, -13.6), v(px - 0.25, y0 + 7.2, -13.6), 0.26, 0.26, 0x676f74, 8);
  }
  const poles = [-36, -14.2, 8.8, 28.0, 48];
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i]!,
      c = poles[i + 1]!;
    for (const dz of [-0.72, 0, 0.72]) {
      for (let j = 0; j < 10; j++) {
        const t0 = j / 10,
          t1 = (j + 1) / 10;
        const p = (t: number) =>
          v(a + (c - a) * t, y0 + 7.82 - 0.85 * t * (1 - t), -13.85 + dz);
        b.stem(p(t0), p(t1), 0.016, 0.016, 0x1d1f22, 3);
      }
    }
  }

  // Surrounding Toronto Victorian brick rowhouses along Harbord & Grace Streets.
  const bricks = [0x8b4430, 0xa87c52, 0x7a3829, 0x99583a, 0xb28759];
  const roofs = [0x3d3b3c, 0x4d423e, 0x343a3d, 0x4e4b45];
  for (let i = 0; i < 6; i++) {
    rowhouse(b, glow, 7.6 + i * 4.45, -20.5, 2.05, 5.6 + (i % 2) * 1.1, 4.1, bricks[i % 5]!, roofs[i % 4]!, dusk, rand);
  }
  for (let i = 0; i < 6; i++) {
    rowhouse(b, glow, -16.0 - i * 4.45, -20.5, 2.05, 5.4 + (i % 2) * 1.0, 4.1, bricks[(i + 2) % 5]!, roofs[(i + 1) % 4]!, dusk, rand);
  }
  for (let i = 0; i < 5; i++) {
    rowhouse(b, glow, -0.6, -29.8 - i * 5.6, 3.6, 5.5 + (i % 2) * 0.9, 2.55, bricks[(i + 1) % 5]!, roofs[(i + 2) % 4]!, dusk, rand, -1);
    rowhouse(b, glow, -17.0, -29.8 - i * 5.6, 3.6, 5.3 + (i % 2) * 1.0, 2.55, bricks[(i + 3) % 5]!, roofs[i % 4]!, dusk, rand, 1);
  }

  // Bickford Park edge bench and subtle foreground tree framing.
  b.box(3.8, height(3.8, 2.2), -2.2, 0.92, 0.08, 0.28, 0x6f4a2d);
  b.box(3.8, height(3.8, 2.2) + 0.42, -2.02, 0.92, 0.34, 0.06, 0x6f4a2d);
  for (const dx of [-0.72, 0.72])
    b.box(3.8 + dx, height(3.8, 2.2) - 0.1, -2.2, 0.06, 0.56, 0.28, 0x262a2d);

  // Leafy Toronto maples & park trees framing both sides without blocking Linuxcaffe.
  const treeSpots: Array<[number, number, number, number]> = [
    [-10.8, 1.5, 6.2, 3.4],
    [10.2, 2.0, 6.5, 3.6],
    [14.5, 16.2, 5.8, 3.2],
    [-14.6, 16.0, 5.4, 3.0],
    [-4.2, 28.0, 5.2, 2.9],
    [-12.8, 34.0, 5.8, 3.2],
    [22.5, 15.8, 6.0, 3.3],
    [-25.0, 15.6, 5.9, 3.3],
    [-18.5, 2.2, 5.6, 3.1],
    [19.5, 1.8, 5.8, 3.2],
  ];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, td, th, tw] = treeSpots[i]!;
    const ty = height(tx, td);
    b.stem(v(tx, ty - 0.2, -td), v(tx + sin(i) * 0.2, ty + th * 0.56, -td), 0.22, 0.1, 0x4b3b2f, 7);
    trees.add(
      tx + sin(i) * 0.15,
      ty + th * 0.34,
      -td,
      tw,
      th * 0.85,
      i % 3 === 0 ? 0x4d7132 : i % 3 === 1 ? 0x5d7d35 : 0x6f8539
    );
  }
}
