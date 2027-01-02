// SPDX-License-Identifier: MPL-2.0
/** Rehearse the public rig with the same inputs and clay renderer as Fauna Mascots.
 * Keep a single camera and crop for the entire shot. Fitting every still separately
 * makes the feet slide and the whole animal shrink when it lifts a paw. */
import { defaults, kit, type Values } from './fauna-mascots.ts';

const shots = {
  koala: { pose: 'waving', orbit: 14 },
  quokka: { pose: 'selfie', orbit: 9, light: 'soft' },
  wallaby: { pose: 'dancing', orbit: 24, wear: 'headphones' },
  quoll: { pose: 'tea', orbit: 7, light: 'soft' },
  cat: { pose: 'listening', orbit: 18 },
  cavoodle: { pose: 'welcoming', orbit: -16, light: 'soft' },
  tako: { pose: 'presenting', orbit: 16, wear: 'headphones' },
  ibis: { pose: 'waving', orbit: -22, light: 'soft' },
};
export type Animal = keyof typeof shots;
export const cast = Object.keys(shots) as Animal[];
type WindowBox = { x: number; y: number; w: number; h: number };
type Frame = { data: Uint8ClampedArray; width: number; height: number };

function pose(animal: Animal, time: number): Values {
  const v = shots[animal];
  // Different start beats keep a group from all blinking at once.
  const t = ((time % 1) + cast.indexOf(animal) * 0.137) % 1;
  const phase = 2 * Math.PI * t;
  const swing = Math.sin(phase);
  const beat = Math.sin(2 * phase + 0.3);
  const dance = v.pose === 'dancing';
  // A short close and slower open. The eyes lead the turn.
  const delta = t - 0.36;
  const blink = Math.max(0, 1 - Math.abs(delta / (delta < 0 ? 0.035 : 0.055)));
  return {
    ...defaults, ...v, animal, medium: 'clay',
    blink: 100 * blink * blink * (3 - 2 * blink),
    headTurn: (animal === 'ibis' ? 6 : 10) * swing,
    headNod: (animal === 'tako' || dance ? 7 : 4) * beat,
    headTilt: 4 * Math.sin(phase - 0.6),
    eyeX: 24 * Math.sin(phase + 0.4),
    lean: (dance ? 6 : 2) * swing,
    tail: 9 * Math.sin(phase - 0.8),
    armFarAngle: v.pose === 'waving' ? 15 * Math.sin(3 * phase) * (0.65 - 0.35 * swing) : 8 * beat,
    armNearAngle: (dance ? -12 : 4) * beat,
  };
}

function sculpt(animal: Animal, t: number) {
  const { CAST, Draw, Page, Stage, Things } = kit;
  const values = pose(animal, t);
  const state = Page.stateOf(values);
  state.orbit = values.orbit;
  state.elevation = values.elevation;
  const brand = animal === 'tako' ? '#0875bc' : '#be146d';
  const sp = CAST[animal];
  return Stage.scene(sp.tako ? Draw.inBrand(sp, brand) : sp, state, {
    W: 800, H: 800, c: Things.tones(brand, '#fffdfa', false), words: '', kind: 'speech',
  });
}

export function shot(animal: Animal, samples = 12) {
  const { Studio } = kit;
  const first = sculpt(animal, 0);
  const { cam, light } = first;
  let l = Infinity, r = -Infinity, b = Infinity, u = -Infinity;
  for (let i = 0; i < samples; i++) {
    const s = i ? sculpt(animal, i / samples) : first;
    const { box } = Studio.mask(s.g, s.m, cam);
    l = Math.min(l, box.x0);
    r = Math.max(r, box.x1);
    b = Math.min(b, box.y0);
    u = Math.max(u, box.y1);
  }
  const size = Math.max(r - l, u - b) * 1.22;
  const win: WindowBox = { x: (l + r - size) / 2, y: (b + u + size) / 2, w: size, h: size };
  return (t: number, width: number, shadow = true): Promise<Frame> => {
    const { g, m, mats } = sculpt(animal, t);
    return Studio.render(g, m, mats, cam, win, width / size, { shadow, light, ink: '#1b2036' });
  };
}

/** Foreground disconnected from the main silhouette is a floating part in
 * these eight poses. Ignore the translucent ground shadow and count diagonal
 * contact. Only flag a missing pixel inside solid paint. A sliver of sky
 * between two fingers or the open halves of the bill is intentional. */
export function inspect({ data, width, height }: Frame) {
  const queue = new Int32Array(width * height);
  const seen = new Uint8Array(width * height);
  const opaque = (i: number) => data[4 * i + 3]!;
  let largest = 0, area = 0, margin = Math.min(width, height), holes = 0;
  const around = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
  for (let p = 0; p < seen.length; p++) {
    if (seen[p]) continue;
    const x = p % width, y = Math.floor(p / width);
    if (opaque(p) < 128) {
      if (opaque(p) < 8 && x && y && x < width - 1 && y < height - 1 &&
        around.every(offset => opaque(p + offset) > 247)) holes++;
      continue;
    }
    let count = 1, solid = false;
    queue[0] = p;
    seen[p] = 1;
    for (let i = 0; i < count; i++) {
      const k = queue[i]!;
      // A contact shadow can exceed half opacity, but has no opaque core.
      if (opaque(k) >= 248) solid = true;
      const cx = k % width, cy = Math.floor(k / width);
      margin = Math.min(margin, cx, cy, width - 1 - cx, height - 1 - cy);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (cx + dx < 0 || cx + dx >= width || cy + dy < 0 || cy + dy >= height) continue;
          const j = k + dy * width + dx;
          if (!seen[j] && opaque(j) >= 128) {
            seen[j] = 1;
            queue[count++] = j;
          }
        }
      }
    }
    if (!solid) continue;
    largest = Math.max(largest, count);
    area += count;
  }
  return { area, margin, holes, detached: area - largest };
}

/** Mean absolute change in premultiplied RGBA, on a 0 to 255 scale. */
export function change(a: Frame, b: Frame): number {
  let delta = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const x = a.data[i + 3]!, y = b.data[i + 3]!;
    delta += Math.abs(x - y);
    for (let j = i; j < i + 3; j++) delta += Math.abs(x * a.data[j]! - y * b.data[j]!) / 255;
  }
  return delta / a.data.length;
}
