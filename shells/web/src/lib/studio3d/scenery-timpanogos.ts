// SPDX-License-Identifier: MPL-2.0
import { type Batch, v } from './scenery-batch.ts';
import type { foliage } from './scenery-foliage.ts';
import { gable } from './scenery-inland.ts';
import type { Scenery } from './scenery-views.ts';

const { abs, max, min, sin, exp, floor } = Math;
type Field = (x: number, d: number) => number;
type Trees = ReturnType<typeof foliage>;

// The long crest seen from Pleasant Grove, north on the left. The angle
// each summit makes with the valley floor is stretched by about a quarter.
const crest = [
  [-150, 13], [-104, 18], [-82, 25], [-65, 33], [-52, 38.5], [-41, 43.5], [-32, 40], [-19, 42], [-9, 46],
  [0, 50.5], [4, 50], [10, 47.4], [19, 48.6], [27, 43.5], [37, 45], [46, 47.5], [56, 41], [69, 31], [87, 21], [110, 15], [150, 11],
] as const;
// Rounded foothills with Grove Creek and Battle Creek canyons between them.
const hills = [
  [-62, 57, 15, 8], [-38, 54, 9, 9], [-18.5, 52, 8, 8.6], [10.5, 50, 9, 10.4], [31, 53, 8, 8.8], [50, 56, 11, 9], [76, 58, 14, 7],
] as const;

export function timpanogosHeight(s: Scenery, noise: Field) {
  const scale = 0.54 + 0.46 * s.relief;
  const skyline = (x: number) => {
    let i = 1;
    while (i < crest.length - 1 && crest[i]![0] < x) i++;
    const [x0, y0] = crest[i - 1]!,
      [x1, y1] = crest[i]!;
    const t = min(1, max(0, (x - x0) / (x1 - x0)));
    return y0 + (y1 - y0) * t + (noise(x * 0.31, 5.5) - 0.5) * 2.7 + (noise(x * 0.97, 9.5) - 0.5) * 1.1;
  };
  return (x: number, d: number) => {
    const broad = noise(x * 0.055, d * 0.05);
    const plain = 0.5 + 0.35 * noise(x * 0.09, d * 0.11) + 0.012 * max(0, d) + 3.6 * min(1, max(0, (d - 26) / 30)) ** 2;
    let foot = 0;
    for (const [hx, hd, w, top] of hills) {
      const a = (x - hx + (broad - 0.5) * 5) / w,
        b = (d - hd) / 11;
      foot = max(foot, top * exp(-a * a * 0.9 - b * b * (d > hd ? 0.35 : 1)));
    }
    // Shallow draws fan down the front of every hill.
    foot *= 0.86 + 0.34 * noise(x * 0.34, d * 0.07) + 0.1 * noise(x * 0.9, d * 0.3);
    const warp = x + (noise(x * 0.07, d * 0.055) - 0.5) * 9;
    const rib = (f: number, slip: number) => 1 - 2 * abs(noise(warp * f, d * slip) - 0.5);
    // Two deep cirques and the buttresses between them move the wall itself.
    const rim = 96 + 5 * sin(x * 0.047) + (broad - 0.5) * 12 + 0.0016 * x * x + (rib(0.047, 0.004) - 0.72) * 19;
    const run = rim - d;
    const top = skyline(x + (noise(x * 0.12, d * 0.09) - 0.5) * 3);
    let face = run > 0 ? (top + 1.5) * exp(-run / 21) - 1.5 : top + run * 0.9;
    // Ribs and gullies follow the fall line, with finer chutes between them.
    const body = min(1, max(0, (run + 2) / 8)) * min(1, max(0, (50 - run) / 22));
    const alp = min(1, max(0, (top - 12) / 18));
    const gully = (rib(0.115, 0.013) - 0.66) * 17 + (rib(0.27, 0.028) - 0.66) * 8.4 + (rib(0.63, 0.07) - 0.66) * 3.6 + (rib(1.5, 0.21) - 0.66) * 1.2;
    face += body * alp * gully;
    // Beds of limestone and shale weather into cliffs with ledges between.
    // Their thickness and strength change along the wall.
    if (face > 11) {
      const patch = noise(x * 0.06 + 40, face * 0.09),
        step = 5.2;
      const bed = (face + 0.05 * x + 5 * broad + 2 * patch) / step,
        f = bed - floor(bed);
      const cut = f < 0.62 ? f * 0.5 : 0.31 + (f - 0.62) * 1.816;
      face += (cut - f) * step * (0.5 + 0.8 * patch) * min(1, (face - 11) / 8);
    }
    const land = max(plain + foot, face);
    return scale * land + (1 - scale) * 0.6 * min(1, land);
  };
}

/** The ground colours for the illustrated look, which has no surface shader. */
export const timpanogosPaint = (h: number, d: number) =>
  h > 36 ? 0xe9ebee : h > 17 ? 0x8d857b : h > 3.2 || d > 40 ? 0x8e8b52 : 0x6f9145;

// Snow keeps to the ledges and gullies, so the beds read as pale lines
// across the face. Loose scree gathers below the cliffs.
export const timpanogosSurface = `
  float skyAccess=vColor.r;
  float hollow=vColor.g-.5;
  vec3 slopeNormal=normalize(vSlope);
  float incline=1.-abs(slopeNormal.y);
  float bed=ground.y+.035*ground.x+1.5*(clump-.5)+.22*(rock-.5);
  float thick=texture2D(map,vec2(bed*.0031,ground.x*.00011+.31)).g;
  float thin=texture2D(map,vec2(bed*.0117,ground.x*.00023+.73)).g;
  float sharp=1.-smoothstep(.25,1.1,fwidth(bed)*3.);
  float beds=mix(.5,smoothstep(.22,.78,thick*.66+thin*.34),.4+.6*sharp);
  float chute=texture2D(map,vec2(ground.x*.0052+.0016*ground.z,ground.y*.0009)).g;
  vec3 stone=mix(vec3(.085,.080,.084),vec3(.47,.415,.355),smoothstep(.24,.86,beds*.70+roughness*.34));
  stone=mix(stone,vec3(.43,.30,.22),.30*smoothstep(.62,.80,clump*.6+beds*.4));
  stone*=.62+.42*grain+.26*dust;
  vec3 scree=vec3(.36,.335,.31)*(.60+.40*roughness+.24*grit);
  vec3 dry=mix(vec3(.30,.27,.115),vec3(.47,.40,.21),smoothstep(.30,.72,roughness));
  vec3 oak=mix(vec3(.055,.088,.032),vec3(.135,.17,.062),grain);
  float brush=smoothstep(.46,.60,clump*.46+rock*.42+grain*.20-.55*hollow);
  vec3 hill=mix(dry*(.72+.38*grain+.2*grit),oak,brush*.82);
  float level=1.-smoothstep(.02,.10,incline);
  vec3 field=mix(vec3(.105,.175,.045),vec3(.255,.30,.095),smoothstep(.26,.76,clump*.7+rock*.3));
  field*=.66+.38*grain+.30*dust+.16*grit;
  float plain=(1.-smoothstep(3.,6.,ground.y))*level;
  base=mix(hill,field,plain);
  float high=smoothstep(12.,21.,ground.y+7.*(roughness-.5)-3.*hollow);
  float cliff=smoothstep(.20,.42,incline+.14*(rock-.5));
  vec3 upper=mix(mix(scree,oak*1.5,.55*brush*(1.-smoothstep(22.,34.,ground.y))),stone,cliff);
  base=mix(mix(base,stone,.7*smoothstep(.34,.50,incline)*smoothstep(4.,8.,ground.y)),upper,high);
  float line=smoothstep(19.,46.,ground.y+8.*(chute-.5)+7.*(roughness-.5));
  float rest=.10*smoothstep(.45,.75,beds)-.02+.40*line+.95*hollow+.42*(chute-.5)+.20*(grain-.5);
  float snow=smoothstep(-.045,.045,rest-incline)*smoothstep(.12,.40,line+.6*hollow);
  vec3 powder=mix(vec3(.55,.68,.86),vec3(1.,.985,.96),clamp(.8*roughness+.42-.5*hollow,0.,1.));
  base=mix(base,powder,snow);
  base*=mix(vec3(.38,.47,.62),vec3(1.12),skyAccess);
`;

const letter = [' ### ', '#   #', '#    ', '# ###', '#   #', '#   #', ' ### '];

export function timpanogos(b: Batch, glow: Batch, trees: Trees, pines: Trees, height: Field, rand: () => number, dusk: boolean) {
  // The whitewashed G that the high school built above the town in 1920.
  const cell = 0.5,
    steep = 1.2;
  for (const [r, row] of letter.entries())
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== '#') continue;
      for (let i = 0; i < 4; i++) {
        const x = 8.3 + (c + (i % 2) * 0.5) * cell,
          d = 46.6 - (r + (i >> 1) * 0.5) * cell * steep;
        const at = (u: number, w: number) => v(x + u * cell * 0.5, height(x + u * cell * 0.5, d - w * cell * steep * 0.5) + 0.12, -(d - w * cell * steep * 0.5));
        b.face([at(0, 1), at(1, 1), at(1, 0), at(0, 0)], 0xf4f2ea);
      }
    }
  // A town of low roofs among cottonwoods, with a lane leading in.
  const lane = (d: number) => 8.6 - 0.3 * (d + 10) + 0.0062 * (d + 10) ** 2;
  const plots: [number, number][] = [];
  const paints = [0xd6cfbf, 0x9a7360, 0xc7bca6, 0x8d6c5b, 0xd0c9ba, 0xb8a689, 0x9ba5a5];
  const roofs = [0x5d5550, 0x6f6a66, 0x7a4b3a, 0x4d5358];
  for (let row = 0; row < 7; row++)
    for (let i = -9; i <= 9; i++) {
      const d = 18 + row * 2.9 + rand() * 1.1,
        x = i * 5 + (row % 2) * 2 + (rand() - 0.5) * 1.6;
      if (abs(x - lane(d)) < 2 || rand() < 0.24 || height(x, d) > 3.4) continue;
      plots.push([x, d]);
      const y = height(x, d) - 0.12,
        paint = paints[floor(rand() * paints.length)]!,
        w = 0.78 + rand() * 0.34,
        deep = 0.72 + rand() * 0.4;
      gable(b, x, y, -d, w, 0.95 + rand() * 0.45, deep, paint, roofs[floor(rand() * 4)]!);
      if (d < 28) for (const e of [-1, 1]) (dusk && rand() < 0.7 ? glow : b).box(x + e * w * 0.5, y + 0.52, -d + deep + 0.01, 0.15, 0.32, 0.012, dusk ? 0xffc985 : 0x2f4149);
    }
  // A plain brick meeting house with a white steeple.
  {
    const x = -9.4,
      d = 22.4,
      y = height(x, d) - 0.1;
    plots.push([x, d]);
    gable(b, x, y, -d, 1.35, 1.75, 2.3, 0x96705d, 0x59534f);
    for (const e of [-1, 0, 1]) (dusk && e ? glow : b).box(x + e * 0.72, y + 0.55, -d + 2.32, 0.17, 0.95, 0.02, e ? (dusk ? 0xffd9a0 : 0xeae5d8) : 0x4b382c);
    b.box(x, y + 2.3, -d + 1.7, 0.36, 1.1, 0.36, 0xf3f0e8);
    b.box(x, y + 3.4, -d + 1.7, 0.44, 0.07, 0.44, 0xf3f0e8);
    b.stem(v(x, y + 3.45, -d + 1.7), v(x, y + 6.1, -d + 1.7), 0.36, 0.015, 0xf3f0e8, 8);
  }
  for (let i = 0; i < 76; i++) {
    const d0 = -9.5 + i * 0.5,
      d1 = d0 + 0.5;
    const strip = (o: number, w: number, lift: number, colour: number) =>
      b.face(
        [
          [o - w, d0], [o + w, d0], [o + w, d1], [o - w, d1],
        ].map(([u, d]) => v(lane(d!) + u!, height(lane(d!), d!) + lift, -d!)),
        colour
      );
    strip(0, 0.95, 0.05, 0x8f8a6c);
    strip(0, 0.68, 0.07, 0x7c7a75);
  }
  // Rail fences down both sides of the lane and across the near pasture.
  const fence = (points: [number, number][]) => {
    for (const [i, [x, d]] of points.entries()) {
      const y = height(x, d);
      b.box(x, y - 0.15, -d, 0.05, 0.92, 0.05, 0x786751);
      const next = points[i + 1];
      if (!next) continue;
      const y1 = height(next[0], next[1]);
      for (const h of [0.24, 0.45, 0.66]) b.stem(v(x, y + h, -d), v(next[0], y1 + h, -next[1]), 0.024, 0.024, 0x8b7a62, 4);
    }
  };
  for (const side of [-1, 1]) fence(Array.from({ length: 12 }, (_, i): [number, number] => [lane(-5 + i * 1.7) + side * 1.35, -5 + i * 1.7]));
  fence(Array.from({ length: 14 }, (_, i): [number, number] => [lane(13.7) - 1.35 - i * 2.1, 13.7]));
  fence(Array.from({ length: 14 }, (_, i): [number, number] => [lane(13.7) + 1.35 + i * 2.1, 13.7]));
  // Lombardy poplars planted as windbreaks, then shade trees between homes.
  for (const [x0, d0, dx, dd, n] of [[-27, 16.4, 1.05, 0.1, 9], [15.5, 17, 0.98, 0.16, 8], [-36, 27, 0.95, 0.3, 14], [22, 29, 1, -0.1, 13]] as const)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * dx,
        d = d0 + i * dd,
        h = 3.6 + rand() * 1.3;
      trees.add(x, height(x, d) - 0.1, -d, 0.98 + rand() * 0.2, h, i % 2 ? 0x86a94a : 0x97b554);
      trees.add(x, height(x, d) + h * 0.06, -d, 0.78, h * 0.76, 0x729647);
    }
  for (let i = 0; i < 520; i++) {
    const d = 16 + rand() ** 0.85 * 24,
      x = (rand() - 0.5) * (46 + d * 2.1);
    if (abs(x - lane(d)) < 1.9 || plots.some(([px, pd]) => abs(px - x) < 1.25 && abs(pd - d) < 1.6)) continue;
    const h = 1.5 + rand() ** 1.4 * 2.2,
      y = height(x, d);
    if (y > 4.6) continue;
    b.stem(v(x, y - 0.1, -d), v(x, y + h * 0.4, -d), 0.07, 0.04, 0x5b4a3a, 4);
    trees.add(x, y + h * 0.16, -d, h * 1.05, h * 0.92, [0x7ba24a, 0x90b152, 0x688f44, 0xa3b45a][i % 4]!);
  }
  // Scrub oak in the draws, maple and fir on the shelves above.
  for (let i = 0; i < 9000; i++) {
    const d = 37 + rand() * 40,
      x = (rand() - 0.5) * 170;
    const y = height(x, d);
    if (y > 21 || (abs(x - 9.6) < 3.2 && abs(d - 43.8) < 5)) continue;
    const draw = (height(x - 1.4, d) + height(x + 1.4, d)) * 0.5 - y;
    if (draw < 0.02 + rand() * 0.34 - (y < 4 ? 0.1 : 0)) continue;
    if (y > 11 && rand() < 0.62) {
      const h = 0.9 + rand() * 1.2;
      pines.add(x, y - 0.1, -d, h * 0.5, h, i % 2 ? 0x27482f : 0x35573a);
    } else {
      const h = 0.62 + rand() * 0.8;
      trees.add(x, y - h * 0.3, -d, h * 1.6, h, [0x647f3c, 0x7a9145, 0x8c944a, 0x9f7d43][i % 11 === 0 ? 3 : i % 3]!);
    }
  }
  // Seed heads and balsamroot in the near pasture.
  for (let i = 0; i < 7000; i++) {
    const d = -9 + rand() ** 1.35 * 21,
      x = (rand() - 0.5) * (18 + (d + 10) * 1.5);
    if (abs(x - lane(d)) < 1.05) continue;
    const y = height(x, d),
      flower = d > -5 && i % 5 === 0,
      size = 0.1 + rand() ** 1.6 * 0.3,
      lean = (rand() - 0.5) * size * 0.8;
    const tone = [0x8fa046, 0x6f8c38, 0xb3a861, 0x5d7c33][i % 4]!;
    for (let k = 0; k < 4; k++) {
      const u = x + (rand() - 0.5) * 0.2,
        z = -d + (rand() - 0.5) * 0.2;
      b.face([v(u - 0.009, y - 0.05, z), v(u + 0.009, y - 0.05, z), v(u + lean * (0.4 + rand()), y + size * (0.6 + rand() * 0.5), z + 0.05)], tone, 0.7 + rand() * 0.5);
    }
    if (flower) {
      const at = v(x + lean, y + size * 0.9, -d);
      b.face(Array.from({ length: 6 }, (_, k) => v(at.x + sin(k * 1.047 + 1.57) * 0.045, at.y + sin(k * 1.047) * 0.032, at.z + sin(k * 1.047) * -0.03)), 0xf0c02c);
    }
  }
}
