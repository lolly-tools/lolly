// SPDX-License-Identifier: MPL-2.0
import { type Batch, v } from './scenery-batch.ts';
import type { Scenery } from './scenery-views.ts';

const { abs, max, min, sin, cos, hypot } = Math;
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
    const spine = (u: number, w: number, top: number, fall: number) =>
      top - hypot(x - u, (d - w) * 0.82) * fall;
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
      ridge = max(ridge, spine(17, 61, 31, 0.78), spine(-25, 38, 23, 0.87), spine(9, 50, 24, 1.09));
    } else if (ice) {
      ridge = max(ridge, spine(-18, 70, 36, 1.1), spine(4, 72, 28, 0.92), spine(31, 53, 34, 0.92));
    } else {
      ridge = max(ridge, spine(6, 63, 38, 1.17), spine(-20, 59, 25, 0.72), spine(26, 49, 26, 0.96));
    }
    const mountain = min(1, max(0, (range - 19) / 33));
    let fold = 0,
      a = 0.036;
    for (let i = 0; i < 6; i++) {
      const r = noise((x + 0.31 * d + 3 * n) * a, (d - 0.21 * x) * a * 0.64);
      fold += (0.28 - abs(r - 0.5)) / a;
      a *= 2.19;
    }
    const rock =
      (ridge + fold * 0.64 + 3.2 * abs(noise(x * 0.24, d * 0.084) - 0.48) + 2.5 * (n - 0.5)) *
      mountain;
    const flank = valley * (0.24 + 0.42 * n) + side * (fold * 0.32 + 2.6 * n);
    if (lake) return scale * max(-3, min(flank, 12 * scale), rock - 2) + 0.37 * (noise(x, d) - 0.5);
    if (ice) {
      const stream = abs(x + sin(0.13 * d) * 2.5 + 1);
      const slot = abs(sin(0.43 * d + 0.075 * x + 0.88 * noise(0.29 * x, 0.53 * d) + 0.55 * n));
      const crack = max(0, 1 - slot * 2.8) ** 1.4;
      const floor =
        8.1 -
        0.26 * d +
        max(0, stream - 3) * 0.49 +
        3.1 * (n - 0.5) +
        0.55 * (noise(0.78 * x, 0.58 * d) - 0.5) -
        crack * (1.9 + noise(x * 0.2, d) * 2.4);
      return max(floor, rock * scale, flank * scale - 2);
    }
    return max(
      rock * scale,
      flank * scale,
      2.3 + 1.12 * n + 0.43 * noise(0.54 * x, 0.54 * d) + 0.6 * sin(d * 0.33) - 0.064 * d
    );
  }
  return height;
}

// Individual sprays near the lens give way to closed crowns in the distance.
export function conifers(b: Batch, height: Field, random: () => number, swiss: boolean) {
  for (let i = 0; i < 4800; i++) {
    const x = random() * 84 - 42,
      d = random() * 62 - 13,
      y = height(x, d);
    if (y < 0.03 || y > 10 + random() * 3 || (swiss && abs(x) < 3.2 + sin(d * 0.27) * 2.1))
      continue;
    const h = (0.54 + random() * 1.78) * min(1, 1.45 - y * 0.065);
    const green = i % 3 === 0 ? 0x153c33 : i % 3 === 1 ? 0x285136 : 0x426337;
    if (d < 15)
      b.stem(v(x, y - 0.18, -d), v(x, y + h * 0.76, -d), h * 0.028, h * 0.009, 0x47342a, 4);
    const count = d < 14 && abs(x) < 18 ? 15 : 5;
    for (let j = 0; j < count; j++) {
      const k = j / count,
        angle = j * 2.4,
        w = h * (1 - k) * (0.14 + 0.13 * random());
      const edge = (a: number) =>
        v(x + cos(a) * w, y + h * (k * 0.85 - 0.06 + random() * 0.15), -d + sin(a) * w);
      const tip = v(x, y + h * min(1, 0.48 + k * 0.8), -d);
      const gain = (0.42 + k * 0.8) * (0.68 + 0.5 * random());
      b.face([edge(angle), edge(angle + 1.44), tip], green, gain);
      b.face([edge(angle + 3.14), edge(angle + 4.58), tip], green, gain);
    }
  }
}

// Snow collects in sheltered hollows. Exposed stone has tilted bedding
// and narrower vertical seams. Use the same filtered field as the ground.
export const highlandSurface = (ice: boolean, tas: boolean) => `
  float strata = ground.y*.78 + ground.x*.21 + clump*.34 + rock*.12;
  float seam = abs(fract(strata)-.5);
  float band = (1.-smoothstep(.01,.08,seam)) * (1.-smoothstep(.08,.65,fwidth(strata)));
  float cracks=texture2D(map,vec2(ground.x+.31*ground.y,ground.z)*vec2(.024,.002)).g;
  vec3 cliff=mix(vec3(.041,.047,.06),vec3(.34,.325,.31),smoothstep(.14,.82,roughness));
  cliff*= (.56+.84*cracks)*(.64+grain*.59)*(1.-.49*band);
  float cover=smoothstep(5.,13.,ground.y+4.*clump-2.);
  float snow=smoothstep(.04,.16,.39-slope+.87*(roughness-.45)+.31*(cracks-.5)+.009*max(0.,ground.y-16.));
  vec3 grass=mix(vec3(.042,.079,.022),vec3(.45,.36,.112),smoothstep(.25,.7,roughness));
  grass*=.45+grain*.62+dust*.44;
  float slip=smoothstep(.15,.44,slope+.17*rock);
  vec3 ice=mix(vec3(.006,.09,.16),vec3(.37,.68,.84),smoothstep(.24,1.18,abs(face.y)+roughness*.31));
  vec3 powder=mix(vec3(.56,.69,.81),vec3(1.,1.,1.),roughness);
  ${
    ice
      ? `
    float glacier=1.-smoothstep(10.,17.,ground.y);
    base=mix(cliff,ice*(.66+.45*grain),glacier);
    base=mix(base,powder,snow*(.48+.4*clump));
  `
      : tas
        ? `
    base=mix(grass,cliff,max(cover,slip));
  `
        : `
    base=mix(mix(grass,cliff,max(cover,slip)),powder,snow*smoothstep(9.,19.,ground.y+5.*clump));
  `
  }
`;
