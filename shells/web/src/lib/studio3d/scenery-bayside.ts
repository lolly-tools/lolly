// SPDX-License-Identifier: MPL-2.0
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
    // Foreshore park & Esplanade seawall near d <= 3; Pandanus Beach sand slope on the right.
    const seawall = 3.6 - d;
    if (seawall > 0) return 0.72 + min(0.55, seawall * 0.04) + r * 0.08;
    // Gentle white-sand beach curving along Pandanus Beach (x > 2.2).
    const beach = x > 2.2 ? (x - 2.2) * 0.06 - (d - 3.6) * 0.085 : -(d - 3.6) * 0.14;
    // Distant Moreton Bay islands: St Helena (left), Green Island (right), North Stradbroke (horizon).
    const stHelena = 5.4 * exp(-((x + 28) ** 2 + (d - 92) ** 2) / 340);
    const green = 3.8 * exp(-((x - 26) ** 2 + (d - 88) ** 2) / 220);
    const straddie =
      max(0, 1 - abs(d - 128) / 26) * (3.2 + r * 4.4 + 1.8 * sin(x * 0.045));
    return max(-1.8, min(0.68, beach), (stHelena + green) * (0.78 + r * 0.45) - 0.5, straddie - 0.6);
  }
  // Moreton Bay: Manly Boat Harbour rock-wall breakwater on the right foreground,
  // wide shallow bay ahead with St Helena, Green Island, and North Stradbroke/Moreton dunes.
  const wallDist = Math.hypot((x - 18) * 0.62, d + 4);
  const breakwater = x > 7.5 && d < 28 ? 1.55 * exp(-(wallDist * wallDist) / 260) : 0;
  const stHelena = 6.2 * exp(-((x + 21) ** 2 + (d - 68) ** 2) / 290);
  const green = 3.9 * exp(-((x - 24) ** 2 + (d - 78) ** 2) / 180);
  const straddie =
    max(0, 1 - abs(d - 114) / 24) * (4.2 + r * 5.8 + 2.2 * sin(x * 0.038 + 0.6));
  return max(
    -2.2,
    breakwater * (0.72 + r * 0.48) - 0.35,
    (stHelena + green) * (0.75 + r * 0.52) - 0.55,
    straddie - 0.7
  );
}

// Crisp moored or sailing yacht typical of Manly Boat Harbour and Moreton Bay.
function sailboat(b: Batch, glow: Batch, x: number, z: number, yaw: number, scale: number, sailsUp: boolean, dusk: boolean) {
  const c = cos(yaw),
    s = sin(yaw);
  const pt = (lx: number, ly: number, lz: number) =>
    v(x + (lx * c - lz * s) * scale, ly * scale, z + (lx * s + lz * c) * scale);
  // Tapered white hull with dark navy boot-stripe and cabin coachroof.
  const deck = 0.52;
  const bow = pt(0, deck + 0.14, -2.55);
  const sternL = pt(-0.68, deck, 1.9);
  const sternR = pt(0.68, deck, 1.9);
  const midL = pt(-0.82, deck, -0.3);
  const midR = pt(0.82, deck, -0.3);
  const keelB = pt(0, 0.02, -2.15);
  const keelML = pt(-0.56, 0.02, -0.3);
  const keelMR = pt(0.56, 0.02, -0.3);
  const keelSL = pt(-0.52, 0.02, 1.85);
  const keelSR = pt(0.52, 0.02, 1.85);
  b.face([bow, midR, sternR, sternL, midL], 0xf2f0ea);
  b.face([midL, bow, keelB, keelML], 0xe9e6df);
  b.face([bow, midR, keelMR, keelB], 0xe9e6df);
  b.face([sternL, midL, keelML, keelSL], 0x203b58);
  b.face([midR, sternR, keelSR, keelMR], 0x203b58);
  b.face([sternR, sternL, keelSL, keelSR], 0x1e354f);
  // Coachroof cabin and tinted window band.
  b.face([pt(-0.46, deck, 0.9), pt(0.46, deck, 0.9), pt(0.36, deck + 0.42, 0.8), pt(-0.36, deck + 0.42, 0.8)], 0xf5f4ef);
  b.face([pt(-0.36, deck + 0.42, -0.65), pt(0.36, deck + 0.42, -0.65), pt(0.36, deck + 0.42, 0.8), pt(-0.36, deck + 0.42, 0.8)], 0xf5f4ef);
  b.face([pt(-0.42, deck + 0.14, -0.7), pt(0.42, deck + 0.14, -0.7), pt(0.36, deck + 0.38, -0.65), pt(-0.36, deck + 0.38, -0.65)], 0x1f3040);
  // Tall aluminum mast, boom, forestay, and optional crisp white mainsail + jib.
  const mastTop = pt(0, deck + 5.1, -0.35);
  const mastBase = pt(0, deck + 0.38, -0.35);
  const boomEnd = pt(0, deck + 0.92, 1.85);
  b.stem(mastBase, mastTop, 0.045 * scale, 0.025 * scale, 0xd4dae0, 6);
  b.stem(pt(0, deck + 0.92, -0.35), boomEnd, 0.032 * scale, 0.028 * scale, 0xd4dae0, 5);
  b.stem(bow, pt(0, deck + 4.75, -0.35), 0.012 * scale, 0.012 * scale, 0x9aa4ad, 3);
  if (sailsUp) {
    // Gentle billowing mainsail & headsail catching the Moreton Bay seabreeze.
    b.face([pt(0, deck + 0.95, -0.32), pt(0.28, deck + 2.4, 0.72), pt(0, deck + 4.9, -0.32)], 0xfaf7ef);
    b.face([pt(0, deck + 0.95, -0.32), pt(0.36, deck + 1.0, 1.78), pt(0.28, deck + 2.4, 0.72)], 0xf4f0e6);
    b.face([pt(0, deck + 0.7, -2.35), pt(0.24, deck + 1.4, -0.82), pt(0, deck + 4.6, -0.4)], 0xfaf8f2);
  } else {
    // Blue boom sail cover typical of moored Manly marina yachts.
    b.stem(pt(0, deck + 1.04, -0.3), pt(0, deck + 1.04, 1.72), 0.1 * scale, 0.08 * scale, 0x1e4d7a, 6);
  }
  if (dusk) glow.box(mastTop.x, mastTop.y + 0.04, mastTop.z, 0.06, 0.06, 0.06, 0xffefbe);
}

// Queensland lateral channel marker beacon on steel piling in Moreton Bay.
function beacon(b: Batch, glow: Batch, x: number, z: number, port: boolean, dusk: boolean) {
  const col = port ? 0xc92c24 : 0x1e7d43;
  b.stem(v(x, -0.4, z), v(x, 2.75, z), 0.14, 0.11, 0x5c6469, 6);
  b.box(x, 2.65, z, 0.34, 0.52, 0.34, col);
  b.box(x, 3.17, z, 0.18, 0.14, 0.18, 0xd8dce0);
  if (dusk) glow.box(x, 3.36, z, 0.1, 0.1, 0.1, port ? 0xff4136 : 0x3ddc84);
}

// Norfolk Island pine typical along the Wynnum-Manly Esplanade.
function norfolkPine(b: Batch, trees: Trees, x: number, y: number, z: number, h: number) {
  b.stem(v(x, y - 0.15, z), v(x, y + h, z), 0.18, 0.06, 0x4b3b30, 6);
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);
    const ty = y + h * (0.28 + k * 0.68);
    const spread = (1 - k * 0.72) * h * 0.28;
    trees.add(x, ty, z, spread, h * 0.17, i % 2 ? 0x2f5332 : 0x3b6338);
  }
}

export function bayside(
  s: Scenery,
  b: Batch,
  glow: Batch,
  trees: Trees,
  height: Height,
  rand: Random
) {
  const dusk = s.light === 'blue' || s.light === 'night' || s.light === 'dawn' || s.light === 'gold';
  const k = s.landscape;

  if (k === 'wynnum') {
    // Heritage seawall along the Wynnum Esplanade foreshore.
    b.box(0, 0.05, -3.55, 42, 0.72, 0.38, 0xb8b0a1);
    b.box(0, 0.77, -3.55, 42, 0.1, 0.44, 0xd5cec0);
    // Concrete foreshore walking/cycling path.
    b.box(0, 0.7, -1.6, 42, 0.06, 1.5, 0xcac4b8);

    // Iconic weathered hardwood timber Wynnum Jetty with crisp plank gaps stretching into Moreton Bay.
    const jx = -0.4,
      jw = 1.65,
      deckY = 1.38;
    for (let z = -3.4; z >= -46; z -= 0.72) {
      b.box(jx, deckY, z, jw, 0.1, 0.33, Math.round(abs(z) * 1.4) % 2 === 0 ? 0x7c6a57 : 0x6b5b4a);
    }
    // Side timber kerbs and balustrade post-and-wire railings.
    for (const side of [-1, 1]) {
      const rx = jx + side * (jw - 0.08);
      b.box(rx, deckY + 0.1, -24.7, 0.07, 0.12, 21.3, 0x5c4f41);
      for (const ry of [0.46, 0.72, 0.98])
        b.stem(v(rx, deckY + ry, -3.5), v(rx, deckY + ry, -45.8), 0.012, 0.012, 0x9aa2a8, 4);
      for (let z = -3.8; z >= -45.8; z -= 2.4) {
        b.box(rx, deckY + 0.12, z, 0.055, 0.96, 0.055, 0x454c50);
        // Timber pilings with dark intertidal oyster/barnacle waterline banding.
        b.stem(v(rx - side * 0.22, -0.4, z), v(rx - side * 0.22, deckY + 0.06, z), 0.16, 0.15, 0x4a3f34, 7);
        b.stem(v(rx - side * 0.22, -0.35, z), v(rx - side * 0.22, 0.45, z), 0.18, 0.165, 0x2e2d28, 7);
        // Warm bollard lights along the jetty railing.
        if (Math.round(abs(z)) % 7 === 0) {
          b.box(rx, deckY + 1.06, z, 0.075, 0.12, 0.075, 0x353b3f);
          (dusk ? glow : b).box(rx, deckY + 1.12, z, 0.065, 0.08, 0.065, dusk ? 0xffd185 : 0xf4f0e4);
        }
      }
    }
    // Cross-bracing under near jetty bays for structural authenticity.
    for (let z = -6.2; z >= -26; z -= 4.8) {
      b.stem(v(jx - 1.35, 0.35, z), v(jx + 1.35, deckY - 0.05, z), 0.06, 0.06, 0x4f4338, 4);
      b.stem(v(jx + 1.35, 0.35, z), v(jx - 1.35, deckY - 0.05, z), 0.06, 0.06, 0x4f4338, 4);
    }
    // T-head fishing/viewing shelter pavilion at the end of Wynnum Jetty.
    b.box(jx, deckY, -46.2, 4.4, 0.12, 2.2, 0x766654);
    for (const px of [-3.6, 3.6]) {
      b.stem(v(jx + px, -0.4, -46.2), v(jx + px, deckY + 0.08, -46.2), 0.18, 0.17, 0x42382f, 7);
    }
    for (const px of [-2.0, 2.0])
      for (const pz of [-45.0, -47.4])
        b.box(jx + px, deckY + 0.12, pz, 0.08, 2.65, 0.08, 0x5c5e5c);
    b.face(
      [
        v(jx - 2.6, deckY + 2.7, -44.6),
        v(jx + 2.6, deckY + 2.7, -44.6),
        v(jx, deckY + 3.85, -46.2),
      ],
      0x4e6778
    );
    b.face(
      [
        v(jx + 2.6, deckY + 2.7, -44.6),
        v(jx + 2.6, deckY + 2.7, -47.8),
        v(jx, deckY + 3.85, -46.2),
      ],
      0x3e5463
    );
    b.face(
      [
        v(jx + 2.6, deckY + 2.7, -47.8),
        v(jx - 2.6, deckY + 2.7, -47.8),
        v(jx, deckY + 3.85, -46.2),
      ],
      0x455c6c
    );
    b.face(
      [
        v(jx - 2.6, deckY + 2.7, -47.8),
        v(jx - 2.6, deckY + 2.7, -44.6),
        v(jx, deckY + 3.85, -46.2),
      ],
      0x587182
    );
    if (dusk) glow.box(jx, deckY + 2.62, -46.2, 0.24, 0.12, 0.24, 0xffd58f);

    // Heritage-listed Wynnum Wading Pool (1932), curved pale concrete oval seawall enclosing shallow tidal water.
    const pcx = -11.2,
      pcz = -16.5,
      prx = 7.4,
      prz = 10.6;
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * PI * 2;
      const a1 = ((i + 1) / segs) * PI * 2;
      const p0 = v(pcx + cos(a0) * prx, 0.56, pcz + sin(a0) * prz);
      const p1 = v(pcx + cos(a1) * prx, 0.56, pcz + sin(a1) * prz);
      b.stem(p0, p1, 0.34, 0.34, 0xcac3b6, 6);
      b.stem(v(p0.x, 0.14, p0.z), v(p1.x, 0.14, p1.z), 0.42, 0.42, 0x9b9589, 6);
    }
    // Calm bright aqua tidal pool water inside the wading wall.
    const poolPts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * PI * 2;
      poolPts.push(v(pcx + cos(a) * (prx - 0.3), 0.22, pcz + sin(a) * (prz - 0.3)));
    }
    b.face(poolPts, 0x4ca9b8);

    // Pandanus Beach colourful foreshore touches & Esplanade picnic shelter.
    b.box(7.4, 0.78, -0.4, 2.0, 0.12, 1.3, 0xb8b0a1);
    for (const dx of [-1.6, 1.6])
      for (const dz of [-0.9, 0.9])
        b.box(7.4 + dx, 0.85, -0.4 + dz, 0.08, 2.35, 0.08, 0x4a4f52);
    b.face([v(5.3, 3.15, 1.05), v(9.5, 3.15, 1.05), v(9.5, 3.15, -1.85), v(5.3, 3.15, -1.85)], 0x4d6c7d);
    b.face([v(5.3, 3.15, 1.05), v(9.5, 3.15, 1.05), v(7.4, 4.0, -0.4)], 0x5c7c8d);
    b.face([v(9.5, 3.15, -1.85), v(5.3, 3.15, -1.85), v(7.4, 4.0, -0.4)], 0x3e5968);
    // Pandanus Beach white-sand apron and bright coastal umbrella.
    b.face([v(2.6, 0.24, -3.6), v(15.0, 0.24, -3.6), v(15.0, 0.12, -10.5), v(2.6, 0.12, -10.5)], 0xeae0c8);
    b.stem(v(5.8, 0.24, -6.2), v(5.8, 1.95, -6.2), 0.03, 0.03, 0x62503e, 6);
    b.stem(v(5.8, 1.72, -6.2), v(5.8, 2.15, -6.2), 1.15, 0.06, 0x1e8ca0, 8);
    // Esplanade bench tucked cleanly in the foreground lawn looking toward Moreton Bay.
    b.box(-2.9, 0.78, -0.5, 0.85, 0.07, 0.25, 0x7a5638);
    b.box(-2.9, 1.12, -0.34, 0.85, 0.28, 0.05, 0x7a5638);
    for (const dx of [-0.65, 0.65]) b.box(-2.9 + dx, 0.68, -0.5, 0.06, 0.5, 0.24, 0x2a2f33);

    // Iconic Wynnum Esplanade Norfolk Island pines framing left & right of the view.
    for (const [tx, td, th] of [
      [-10.2, 1.8, 10.6],
      [-14.8, 0.6, 11.8],
      [10.2, 1.0, 10.4],
      [14.8, -0.5, 11.6],
    ] as const) {
      norfolkPine(b, trees, tx, height(tx, td), -td, th);
    }
    // Grounded eucalyptus canopy clusters across St Helena & Green Island.
    for (let i = 0; i < 48; i++) {
      const left = i < 24;
      const x = (left ? -34 : 18) + (i % 24) * 1.25 + (rand() - 0.5) * 1.2;
      const d = (left ? 91 : 88) + (rand() - 0.5) * 10;
      const y = height(x, d);
      if (y > 1.2) {
        b.stem(v(x, y - 0.5, -d), v(x, y + 0.65, -d), 0.14, 0.08, 0x453629, 4);
        trees.add(x, y - 0.55, -d, 2.2 + rand() * 1.2, 1.6 + rand() * 0.9, i % 2 ? 0x3b5834 : 0x48653c);
      }
    }

    // Channel beacon & distant sailboats gliding across Moreton Bay.
    beacon(b, glow, 9.2, -38.0, false, dusk);
    sailboat(b, glow, 14.5, -52.0, 0.72, 1.15, true, dusk);
    sailboat(b, glow, -18.0, -58.0, -0.55, 1.0, true, dusk);
    sailboat(b, glow, 26.0, -68.0, 0.35, 0.9, false, dusk);
    return;
  }

  // Moreton Bay (Brisbane Bay): Manly Boat Harbour breakwater, marina masts, channel beacons, and sailing yachts.
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const x = 8.4 + t * 11 + sin(t * 2.4) * 1.8;
    const z = 4 - t * 26;
    const r = 0.65 + rand() * 0.72;
    b.box(x + (rand() - 0.5) * 1.5, -0.2, z + (rand() - 0.5) * 1.5, r, 0.92 + rand() * 0.62, r * 0.9, i % 3 ? 0x4b4c4a : 0x5c5850);
  }
  // Slender forest of marina yacht masts peeking behind Manly Boat Harbour breakwater.
  for (let i = 0; i < 20; i++) {
    const x = 12.2 + rand() * 11;
    const z = -2 - rand() * 22;
    const h = 4.8 + rand() * 3.8;
    b.stem(v(x, 0.6, z), v(x, 0.6 + h, z), 0.032, 0.018, 0xd8dfe5, 5);
    if (dusk && i % 4 === 0) glow.box(x, 0.65 + h, z, 0.05, 0.05, 0.05, 0xffe9b5);
  }
  // Queensland port/starboard lateral beacons marking the boat harbour entrance.
  beacon(b, glow, 5.2, -18.5, true, dusk);
  beacon(b, glow, -3.6, -24.5, false, dusk);
  beacon(b, glow, 12.8, -42.0, true, dusk);

  // Hero Moreton Bay sailing yachts heading out toward St Helena & North Stradbroke Island.
  sailboat(b, glow, -5.2, -26.0, 0.42, 1.38, true, dusk);
  sailboat(b, glow, 7.8, -36.5, -0.64, 1.15, true, dusk);
  sailboat(b, glow, -16.5, -44.0, 0.95, 1.0, false, dusk);
  sailboat(b, glow, 1.4, -56.0, 0.25, 0.95, true, dusk);

  // Grounded eucalyptus canopy clusters across St Helena, Green Island & North Stradbroke horizon.
  for (let i = 0; i < 72; i++) {
    const band = i < 24 ? 0 : i < 44 ? 1 : 2;
    const x = band === 0 ? -28 + i * 1.0 : band === 1 ? 14 + (i - 24) * 1.1 : -48 + (i - 44) * 3.6;
    const d = (band === 0 ? 66 : band === 1 ? 78 : 112) + (rand() - 0.5) * 10;
    const y = height(x, d);
    if (y < 0.85) continue;
    const tx = x + (rand() - 0.5) * 1.2;
    b.stem(v(tx, y - 0.55, -d), v(tx, y + 0.7, -d), 0.14, 0.08, 0x453629, 4);
    trees.add(
      tx,
      y - 0.6,
      -d,
      2.3 + rand() * 1.5,
      1.7 + rand() * 1.0,
      i % 2 ? 0x3b5834 : 0x4b6a3e
    );
  }
}
