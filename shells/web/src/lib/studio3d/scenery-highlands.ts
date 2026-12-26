// SPDX-License-Identifier: MPL-2.0
import { riverbank } from './scenery-stream.ts';
import type { foliage } from './scenery-foliage.ts';
import type { Batch } from './scenery-batch.ts';
import type { Scenery } from './scenery-views.ts';

const { abs, max, min, sin, cos, hypot, exp } = Math;
type Field = (x: number, d: number) => number;

// Shape the skyline independently of the seed. The folded ridges and
// gullies below each summit can then vary without losing the valley.
export function highlands(s: Scenery, noise: Field) {
  const ice = s.landscape === 'glacier',
    tas = s.landscape === 'cradle',
    lake = s.landscape === 'austria' || tas;
  const scale = 0.54 + 0.46 * s.relief;
  function height(x: number, d: number) {
    const range = hypot(x, d);
    const bend = x + sin(d * 0.088) * 3;
    const shore = abs(bend) - (tas ? 11 : 15) - sin(d * 0.32) * 2.6;
    const valley = lake ? max(shore, d - 34, -d - 13) : abs(bend) - 4;
    const side = min(1, max(0, valley * 0.1));
    const n = noise(x * 0.092, d * 0.089);
    // A pitched spine meets two oblique buttresses. Break up their
    // intersection with a broad warp before carving the small channels.
    const u = x + (noise(x * 0.052, d * 0.048) - 0.5) * 4.8;
    const w = d + (noise(d * 0.07, x * 0.052) - 0.5) * 3.7;
    const spine = (cx: number, cd: number, top: number, fall: number) => {
      const a = u - cx,
        b = w - cd;
      const slope = max(abs(a + b * 0.28) * 0.92, abs(b - a * 0.55) * 0.71, 0.46 * a - 0.79 * b);
      return top - (0.36 * hypot(a, b) + 0.64 * slope) * fall;
    };
    let ridge = max(
      spine(-43, 54, 28, 0.59),
      spine(42, 63, 32, 0.58),
      spine(14, 104, 39, 0.49),
      spine(-18, 91, 37, 0.58),
      spine(64, 17, 29, 0.55),
      spine(-56, -20, 31, 0.55)
    );
    if (tas) {
      // A saddle between two steep dolerite shoulders.
      const mesa = (u: number, y: number, w: number) =>
        y - max(0, abs(x - u) - w) * 1.44 - abs(d - 64) * 0.51;
      ridge = max(mesa(-9, 21, 3), mesa(6, 19, 2), mesa(0, 14, 12), mesa(14, 15, 3), ridge * 0.36);
    } else if (lake) {
      ridge = max(ridge, spine(16, 64, 30, 1.16), spine(-27, 43, 22, 1.1), spine(7, 59, 26, 1.16));
    } else if (ice) {
      ridge = max(ridge, spine(-17, 69, 30, 1.14), spine(6, 73, 25, 1.22), spine(28, 54, 27, 0.93));
    } else {
      ridge = max(
        ridge,
        spine(7, 62, 36, 1.32),
        spine(-19, 66, 25, 0.85),
        spine(29, 48, 23, 1.13),
        spine(-6, 57, 28, 0.99)
      );
    }
    const mountain = min(1, max(0, (range - 19) / 33));
    // Long runnels follow the fall line and split at finer scales.
    const along = u + 0.23 * w + 2.4 * n,
      across = w - 0.19 * u;
    let fold = 0,
      frequency = 0.055,
      gain = 15;
    for (let i = 0; i < 6; i++) {
      const seam = noise(along * frequency, across * frequency * 0.48);
      fold += gain * (0.185 - abs(seam - 0.48));
      frequency *= 2.21;
      gain *= 0.49;
    }
    const scree = noise(x * 0.58, d * 0.43) - 0.5;
    const rock = (ridge + fold + 1.25 * scree + 1.98 * (n - 0.5)) * mountain;
    const flank = valley * (0.18 + 0.31 * n) + side * (fold * 0.39 + 1.67 * n) + 0.38 * scree;
    if (lake) {
      const shoreHeight = flank + min(1, side + 0.12) * (noise(x * 1.1, d * 0.97) - 0.5) * 0.84;
      return scale * max(-3, min(shoreHeight, 9 * scale), rock - (tas ? 1 : 2));
    }
    if (ice) {
      const stream = abs(x + sin(0.13 * d) * 2.5 + 1);
      // Shear opens transverse crevasses where the ice accelerates.
      const warp = 3.9 * noise(x * 0.12, d * 0.11) + 0.43 * noise(x * 0.46, d * 0.38);
      const channel = 0.36 * d + 0.095 * x + warp * 0.68 + 0.19 * stream;
      const shear = noise(x * 0.21 + 0.095 * d, w * 0.14);
      const branch = abs(shear - 0.42);
      const fissure = abs(sin(channel));
      const depth = max(0, 1 - fissure * 2.53) ** 1.8 * (0.74 + 1.92 * noise(x * 0.23, d * 0.12));
      const serac = abs(noise(u * 0.43, w * 0.28) - 0.5);
      const floor =
        8.2 -
        0.26 * d +
        max(0, stream - 3) * 0.46 +
        2.28 * (n - 0.5) +
        1.06 * serac -
        0.24 * scree -
        depth -
        1.02 * max(0, 1 - branch * 8) ** 1.6;
      return max(floor, rock * scale, flank * scale - 2);
    }
    const meadow = max(
      rock * scale,
      flank * scale,
      2.22 + 1.12 * n + 0.21 * noise(0.54 * x, 0.54 * d) + 0.35 * sin(d * 0.33) + 0.046 * d
    );
    return abs(d - 6) < 26 && abs(x) < 9 ? riverbank(x, d, meadow, scree + 0.5) : meadow;
  }
  return height;
}

// Estimate the portion of open sky at each vertex from the built mesh.
// Encode exposure and concavity in the ground colours of natural views.
// A separate pass lets us use the complete neighbourhood without resampling terrain.
export function alpineShelter(grid: Batch, n: number) {
  const stride = n + 1,
    p = grid.positions;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const a = 3 * (j * stride + i);
      let horizon = 0,
        hollow = 0;
      for (const delta of [-1, 1, -stride, stride]) {
        let high = 0;
        const steps = delta === 1 ? n - i : delta === -1 ? i : delta > 0 ? n - j : j;
        for (let step = 1; step <= Math.min(steps, 32); step *= 2) {
          const b = a + 3 * delta * step;
          const slope =
            (p[b + 1]! - p[a + 1]!) /
            abs(delta === 1 || delta === -1 ? p[b]! - p[a]! : p[b + 2]! - p[a + 2]!);
          high = max(high, slope);
          if (step === 2) hollow += slope;
        }
        horizon += high / Math.sqrt(1 + high * high);
      }
      grid.colors[a] = exp(-0.35 * horizon);
      grid.colors[a + 1] = min(1, max(0, 0.5 + 0.31 * hollow));
    }
}

export function conifers(
  trees: ReturnType<typeof foliage>,
  height: Field,
  random: () => number,
  swiss: boolean
) {
  // Clusters thin out on the scree and at the tree line. Keep the central
  // trough open and allow a few much closer firs to frame the Swiss valley.
  for (let i = 0; i < 10500; i++) {
    const x = random() * 90 - 45,
      d = random() * 67 - 12,
      y = height(x, d);
    const band = sin(x * 0.34 + d * 0.41) + cos(d * 0.61 - x * 0.23);
    const corridor = abs(x + sin(0.14 * d) * 1.43);
    if (y < 0.03 || y > 9 + 1.5 * band + random() * 2 || (swiss && corridor < 3.58 + 0.75 * band))
      continue;
    if (band < -1.16 && random() < 0.8) continue;
    const near = swiss ? max(0, 1 - d * 0.06) : 0;
    const h = (0.44 + random() ** 1.3 * 1.39) * min(1, 1.6 - y * 0.09) * (1 + 0.42 * near);
    const green = i % 3 === 0 ? 0x184332 : i % 3 === 1 ? 0x295a41 : 0x476039;
    trees.add(x, y - 0.12 * h, -d, h * (0.47 + random() * 0.24), h, green);
  }
}

// Use an interpolated slope for snow rather than the triangle face.
// Snow gathers in gullies while exposed ribs and steep ledges remain dark.
export const highlandSurface = (ice: boolean, tas: boolean) => `
  float skyAccess=vColor.r;
  float hollow=vColor.g-.5;
  vec3 slopeNormal=normalize(vSlope);
  float incline=1.-abs(slopeNormal.y);
  float layers=ground.y*.91+ground.x*.43+clump*.36+rock*.23;
  float seam=abs(fract(layers)-.5);
  float band=(1.-smoothstep(.01,.1,seam))*(1.-smoothstep(.1,.7,fwidth(layers)));
  vec2 ridge=vec2(ground.x+.33*ground.y+.24*ground.z,ground.z-.21*ground.x);
  float fissure=texture2D(map,ridge*vec2(.015,.002)).g;
  float chute=texture2D(map,ridge*vec2(.004,.0009)+.002*rock).g;
  float drift=.41*(chute-.5)+.31*(fissure-.5)+.62*(roughness-.48);
  float limit=.32+drift+max(0.,ground.y-17.)*.012+.34*hollow;
  float snow=smoothstep(-.062,.064,limit-incline);
  vec3 cliff=mix(vec3(.022,.026,.036),vec3(.198,.187,.184),smoothstep(.17,.85,roughness));
  cliff*=(.49+.95*fissure)*(.39+grain*.96)*(1.-.46*band);
  vec3 meadow=mix(vec3(.018,.062,.018),vec3(.32,.29,.065),smoothstep(.29,.67,roughness));
  meadow*=.38+.73*grain+.39*dust;
  float barren=smoothstep(7.,13.,ground.y+4.*drift);
  vec3 grass=mix(meadow,cliff,max(barren,smoothstep(.16,.38,incline+.14*rock)));
  vec3 powder=mix(vec3(.43,.59,.79),vec3(1.,.99,.97),clamp(.92*roughness+.32-.45*hollow,0.,1.));
  ${
    ice
      ? `
    float iceSheet=1.-smoothstep(9.5,15.5,ground.y-.26*ground.z);
    float cleft=smoothstep(.055,.65,incline+hollow*.51+.54*drift+.15*(grain-.5));
    float ribbon=sin(ground.y*28.+ground.z*7.+rock*5.+2.*chute);
    cleft=clamp(cleft*(.94+.06*ribbon),0.,1.);
    powder*=.89+.13*grain+.07*chute;
    vec3 ice=mix(vec3(.43,.72,.93),vec3(.006,.111,.215),cleft);
    base=mix(mix(cliff,powder,snow),mix(powder,ice,.35+.62*cleft),iceSheet);
  `
      : tas
        ? 'base=grass;'
        : `
    float line=smoothstep(11.2,15.6,ground.y+6.*drift+3.*hollow-1.46*slopeNormal.x);
    base=mix(grass,powder,snow*line);
  `
  }
  base*=mix(vec3(.32,.45,.62),vec3(1.12),skyAccess);
`;
