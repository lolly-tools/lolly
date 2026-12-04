// SPDX-License-Identifier: MPL-2.0
/**
 * Found objects, for Percussive (engine/src/lofi-percussive.ts): everyday things struck,
 * shaken, swept and bounced, each worked out sample by sample from how the thing makes its
 * sound. No recording is used.
 *
 * Most of them are one model with different numbers (STRUCK): a blow is a short burst of
 * noise, as long as the two surfaces stay in contact, and the object answers at its own
 * resonances, each with its level and its ring. A soft thing on a hard one (a boot, a
 * palm) is a long, dull contact; a hard thing on a hard one (a stick on a rim, a hammer on
 * steel) a short, bright one. A big hollow thing (a bin, a bucket, an oil drum) also moves
 * air as a whole: a low thump that falls in pitch as it dies.
 *
 *   boots and hands   a boot on a wooden stage, a heel, a clap (the air caught between the
 *                     palms rings near 1.2 kHz), a finger snap, a thigh, a chest.
 *   dustbin           galvanised steel: its side booms, its rim clanks, its lid rings, and
 *                     two lids clashed are a rough cymbal.
 *   bucket            a plastic pail upside down, played with sticks: the centre, the edge,
 *                     the rim, and the sticks on each other.
 *   kitchen           a stockpot, a frying pan, a lid, a wooden spoon on a rim, a glass, a
 *                     knife on a board.
 *   pipe              a steel scaffold tube: a free bar's modes (1, 2.76, 5.4, 8.93).
 *   workshop          a hammer on wood and on steel, an oil drum.
 *   court             a basketball on a wooden floor: the floor's thud and the ball's own
 *                     ring; the backboard.
 *   office            a desk, a typewriter's key and bell, a stapler, a mug, a drawer.
 *
 * The rest are made of many small sounds: a matchbox's matches, a broom's bristles, a
 * saw's teeth, a ratchet's pawl, a trainer's stick and slip on a varnished floor, paper.
 *
 * Three more carry a pitch and play the tune (lead): plastic tubes slapped on a palm,
 * glass bottles struck, and saucepans. Long tubes thumped on the floor play the bass.
 *
 * The generators are pure (no DOM, no Web Audio; the same seed gives the same samples);
 * perc(), lead() and bass() hand a note to the station's audio graph.
 */
import { seededRandom } from './lofi-breath.ts';
import type { VoiceKit } from './lofi-voices.ts';
import { click, edges, partials, ring, send } from './lofi-festive.ts';
import { FOUND, FOUND_PERCUSSION, type FoundKind } from '../../../../engine/src/lofi-percussive.ts';

export { FOUND_PERCUSSION, type FoundKind };
export const FOUND_LEADS: ReadonlySet<string> = new Set(['pipes', 'bottles', 'pans']);
export const FOUND_BASSES: ReadonlySet<string> = new Set(['tubes']);

const TAU = 2 * Math.PI;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);

/** Scale a buffer so its loudest sample is `peak`. */
function level(out: Float32Array, peak: number): void {
  let top = 0;
  for (let i = 0; i < out.length; i++) top = Math.max(top, Math.abs(out[i]!));
  if (top > 0) { const g = peak / top; for (let i = 0; i < out.length; i++) out[i]! *= g; }
}

/** One struck thing. */
interface Body {
  /** The resonances: Hz, level, and the ring's length (s to fall 60 dB). */
  modes: ReadonlyArray<readonly [number, number, number]>;
  /** The contact: how long the surfaces touch (s), and the lowest frequency in its noise (Hz). A hard blow is short and high. */
  contact: readonly [seconds: number, from: number];
  /** The slap or crack heard beside the ring: its length (s), the band's lower edge (Hz) and its level. */
  slap?: readonly [seconds: number, from: number, level: number];
  /** The air a big hollow thing moves: from and to (Hz), how long (s), and its level. */
  thump?: readonly [from: number, to: number, seconds: number, level: number];
  level: number;
}

const BODIES = {
  // A boot's sole on boards over a hollow stage.
  boot: { modes: [[68, 1, 0.2], [131, 0.55, 0.12], [296, 0.25, 0.07], [540, 0.1, 0.04]], contact: [0.006, 150], slap: [0.02, 600, 0.25], thump: [95, 55, 0.11, 0.9], level: 0.5 },
  heel: { modes: [[112, 1, 0.1], [243, 0.6, 0.07], [610, 0.3, 0.04], [1180, 0.15, 0.025]], contact: [0.002, 500], slap: [0.008, 1200, 0.3], level: 0.42 },
  // Cupped palms: the caught air's ring, and the skin's slap.
  clap: { modes: [[1180, 1, 0.045], [1650, 0.6, 0.035], [2500, 0.4, 0.03]], contact: [0.002, 700], slap: [0.012, 900, 0.9], level: 0.44 },
  snap: { modes: [[2350, 1, 0.03], [3300, 0.5, 0.022], [4700, 0.25, 0.015]], contact: [0.0008, 1500], slap: [0.004, 2500, 0.5], level: 0.42 },
  thigh: { modes: [[185, 1, 0.05], [420, 0.5, 0.035]], contact: [0.006, 120], slap: [0.02, 500, 0.7], level: 0.42 },
  chest: { modes: [[92, 1, 0.13], [176, 0.5, 0.08], [330, 0.2, 0.05]], contact: [0.008, 80], slap: [0.02, 300, 0.25], thump: [120, 75, 0.09, 0.7], level: 0.5 },
  // A galvanised dustbin, about 90 litres.
  binSide: { modes: [[118, 1, 0.38], [203, 0.7, 0.32], [344, 0.5, 0.24], [517, 0.36, 0.19], [790, 0.26, 0.13], [1240, 0.15, 0.09], [1930, 0.08, 0.06]], contact: [0.0025, 300], slap: [0.01, 1500, 0.2], thump: [130, 85, 0.14, 0.6], level: 0.36 },
  binRim: { modes: [[640, 1, 0.28], [985, 0.75, 0.24], [1530, 0.6, 0.2], [2310, 0.42, 0.15], [3400, 0.28, 0.1], [4900, 0.15, 0.07]], contact: [0.0006, 1500], level: 0.32 },
  binLid: { modes: [[410, 1, 0.5], [965, 0.65, 0.42], [1620, 0.5, 0.33], [2480, 0.36, 0.24], [3650, 0.24, 0.17], [5300, 0.14, 0.12]], contact: [0.0008, 1000], slap: [0.02, 3000, 0.25], level: 0.36 },
  // A 20 litre pail upside down, and a pair of sticks.
  bucketCentre: { modes: [[128, 1, 0.17], [212, 0.5, 0.11], [391, 0.3, 0.07], [705, 0.12, 0.04]], contact: [0.002, 400], slap: [0.006, 1500, 0.2], thump: [170, 110, 0.07, 0.8], level: 0.46 },
  bucketEdge: { modes: [[243, 1, 0.1], [468, 0.65, 0.075], [820, 0.4, 0.055], [1420, 0.22, 0.04]], contact: [0.001, 900], slap: [0.005, 2500, 0.3], level: 0.42 },
  bucketRim: { modes: [[885, 1, 0.032], [1910, 0.6, 0.024], [3120, 0.32, 0.016]], contact: [0.0005, 2000], level: 0.4 },
  sticks: { modes: [[1750, 1, 0.045], [2920, 0.5, 0.032], [4480, 0.25, 0.02]], contact: [0.0004, 2500], level: 0.38 },
  // The kitchen.
  pot: { modes: [[221, 1, 0.5], [547, 0.6, 0.4], [1010, 0.42, 0.3], [1630, 0.26, 0.21], [2370, 0.15, 0.15]], contact: [0.0015, 500], thump: [240, 190, 0.05, 0.3], level: 0.36 },
  pan: { modes: [[432, 1, 0.9], [1090, 0.6, 0.7], [2010, 0.4, 0.5], [3150, 0.22, 0.32], [4500, 0.1, 0.2]], contact: [0.0007, 1200], level: 0.32 },
  potLid: { modes: [[690, 1, 1.2], [1620, 0.62, 0.9], [2750, 0.42, 0.62], [4200, 0.26, 0.42], [5900, 0.14, 0.26], [7900, 0.07, 0.16]], contact: [0.0006, 1500], slap: [0.03, 4000, 0.18], level: 0.28 },
  spoon: { modes: [[1920, 1, 0.05], [3310, 0.5, 0.04], [5050, 0.22, 0.025]], contact: [0.0005, 2500], level: 0.36 },
  glass: { modes: [[1480, 1, 0.5], [3530, 0.36, 0.3], [6200, 0.15, 0.16]], contact: [0.0004, 3000], level: 0.24 },
  chop: { modes: [[262, 1, 0.04], [610, 0.55, 0.03], [1340, 0.25, 0.02]], contact: [0.0012, 800], slap: [0.004, 2500, 0.55], level: 0.4 },
  // A hammer on a plank and on a steel block.
  hammerWood: { modes: [[192, 1, 0.055], [480, 0.6, 0.04], [1250, 0.32, 0.025], [2600, 0.15, 0.015]], contact: [0.0012, 700], slap: [0.004, 2000, 0.3], level: 0.42 },
  anvil: { modes: [[1180, 1, 0.36], [2890, 0.7, 0.26], [4730, 0.5, 0.18], [6900, 0.3, 0.11]], contact: [0.0003, 3000], level: 0.32 },
  // A 200 litre steel oil drum.
  drumBoom: { modes: [[62, 1, 0.62], [101, 0.7, 0.5], [148, 0.5, 0.4], [236, 0.32, 0.3], [420, 0.2, 0.2], [730, 0.12, 0.13]], contact: [0.004, 150], slap: [0.012, 900, 0.18], thump: [90, 58, 0.22, 0.9], level: 0.5 },
  drumTop: { modes: [[310, 1, 0.5], [520, 0.7, 0.4], [845, 0.5, 0.3], [1330, 0.32, 0.21], [2100, 0.2, 0.15]], contact: [0.001, 800], level: 0.34 },
  // A basketball on a sprung wooden floor: the floor, then the ball's own ring.
  bounce: { modes: [[74, 0.8, 0.11], [298, 1, 0.085], [612, 0.3, 0.05]], contact: [0.007, 150], slap: [0.012, 500, 0.3], thump: [160, 92, 0.06, 0.9], level: 0.5 },
  backboard: { modes: [[182, 1, 0.3], [395, 0.6, 0.24], [522, 0.5, 0.42], [861, 0.4, 0.36], [1340, 0.3, 0.28], [2250, 0.15, 0.2]], contact: [0.003, 300], slap: [0.05, 1500, 0.2], level: 0.36 },
  // The office.
  desk: { modes: [[112, 1, 0.09], [236, 0.5, 0.065], [520, 0.25, 0.04]], contact: [0.005, 150], slap: [0.012, 500, 0.2], thump: [130, 95, 0.06, 0.6], level: 0.46 },
  typeKey: { modes: [[330, 0.6, 0.02], [2400, 1, 0.012], [4100, 0.6, 0.009]], contact: [0.0004, 2500], slap: [0.003, 3000, 0.5], level: 0.42 },
  typeBell: { modes: [[2100, 1, 0.6], [5650, 0.3, 0.3], [9100, 0.1, 0.15]], contact: [0.0004, 3000], level: 0.2 },
  stapler: { modes: [[305, 1, 0.03], [1700, 0.4, 0.05], [3900, 0.25, 0.02]], contact: [0.001, 1000], slap: [0.006, 2500, 0.6], level: 0.46 },
  mug: { modes: [[1250, 1, 0.25], [3100, 0.4, 0.16], [5600, 0.15, 0.09]], contact: [0.0005, 2500], level: 0.32 },
  drawer: { modes: [[96, 1, 0.12], [205, 0.6, 0.09], [640, 0.3, 0.07], [1500, 0.2, 0.06]], contact: [0.006, 150], slap: [0.07, 800, 0.35], thump: [125, 80, 0.09, 0.8], level: 0.44 },
} as const satisfies Record<string, Body>;
export type BodyName = keyof typeof BODIES;

/**
 * One blow on a struck thing. `strength` 0 to 1: a harder blow is louder and brighter (its
 * upper resonances come up, its contact shortens). `tune` moves every resonance (1 is the
 * thing as it is), for the same object in another size.
 */
export function strike(name: BodyName, sr: number, strength: number, seed: number, tune = 1): Float32Array {
  const body: Body = BODIES[name];
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const longest = Math.max(...body.modes.map(m => m[2]), body.slap?.[0] ?? 0, body.thump?.[2] ?? 0);
  const n = Math.round((longest * 1.15 + 0.02) * sr);
  const out = new Float32Array(n);
  // The contact: a half-sine of noise, shorter for a harder blow.
  const touch = body.contact[0] * (1.3 - 0.6 * s);
  const x = new Float32Array(Math.max(2, Math.round(touch * sr)));
  const pole = Math.exp((-TAU * body.contact[1]) / sr);
  let lp = 0;
  for (let i = 0; i < x.length; i++) {
    const w = r() * 2 - 1;
    lp = pole * lp + (1 - pole) * w;
    x[i] = ((w - lp) * 0.6 + 0.4) * Math.sin((Math.PI * i) / x.length) / Math.sqrt(x.length);
  }
  // No two blows land on the same spot: each resonance a little off its pitch and its level.
  for (const [m, [hz, level, t60]] of body.modes.entries()) {
    ring(out, x, sr, hz * tune * (1 + (r() - 0.5) * 0.012), t60, level * (m === 0 ? 1 : 0.45 + 0.75 * s) * (0.85 + 0.3 * r()));
  }
  // The ring is levelled to 1 first, so the slap and the thump keep their set balance with the ring.
  level(out, 1);
  if (body.slap) click(out, sr, 0, body.slap[0], body.slap[1], body.slap[2] * (0.4 + 0.8 * s), r);
  if (body.thump) {
    const [from, to, seconds, level] = body.thump;
    const len = Math.round(seconds * 2.2 * sr);
    let phase = 0;
    for (let i = 0; i < len && i < n; i++) {
      const t = i / sr;
      phase += (TAU * tune * (to + (from - to) * Math.exp(-t / (seconds * 0.35)))) / sr;
      out[i]! += Math.sin(phase) * Math.exp(-t / (seconds * 0.5)) * level * (0.6 + 0.4 * s);
    }
  }
  level(out, (0.25 + 0.75 * s) * body.level);
  return edges(out, sr, 0.0004, 0.01);
}

/** Several of one thing a few milliseconds apart: a company's stomp or clap. Each is its own size. */
export function company(name: BodyName, sr: number, strength: number, seed: number, people = 5): Float32Array {
  const r = seededRandom(seed >>> 0);
  const one = Array.from({ length: people }, () => ({ at: r() * 0.028, x: strike(name, sr, strength * (0.7 + 0.3 * r()), Math.floor(r() * 4294967296), 0.88 + 0.26 * r()) }));
  const n = Math.max(...one.map(o => Math.round(o.at * sr) + o.x.length));
  const out = new Float32Array(n);
  for (const o of one) { const i0 = Math.round(o.at * sr); for (let i = 0; i < o.x.length; i++) out[i0 + i]! += o.x[i]! / Math.sqrt(people) * 1.25; }
  return out;
}

/** Noise between `lo` and `hi` Hz shaped by `env(t)` over `seconds`: what a sweep, a rustle and a rattle are made of. */
function hiss(sr: number, seconds: number, lo: number, hi: number, env: (t: number, u: number) => number, r: () => number): Float32Array {
  const n = Math.round(seconds * sr);
  const out = new Float32Array(n);
  const a = Math.exp((-TAU * lo) / sr), b = Math.exp((-TAU * hi) / sr);
  let low = 0, top = 0;
  for (let i = 0; i < n; i++) {
    const x = r() * 2 - 1;
    top = b * top + (1 - b) * x;      // below `hi`
    low = a * low + (1 - a) * top;    // below `lo`
    out[i] = (top - low) * env(i / sr, i / n);
  }
  return out;
}

/** Two lids clashed: both lids' rings and the rattle of their edges on each other. */
export function clash(sr: number, strength: number, seed: number): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const a = strike('binLid', sr, s, Math.floor(r() * 4294967296), 1), b = strike('binLid', sr, s, Math.floor(r() * 4294967296), 1.19);
  const rattle = hiss(sr, 0.55, 2200, 9000, t => Math.exp(-t / 0.13) * (0.6 + 0.4 * Math.abs(Math.sin(TAU * 43 * t))), r);
  const out = new Float32Array(Math.max(a.length, b.length, rattle.length));
  for (let i = 0; i < a.length; i++) out[i]! += a[i]!;
  for (let i = 0; i < b.length; i++) out[i]! += b[i]! * 0.9;
  for (let i = 0; i < rattle.length; i++) out[i]! += rattle[i]! * 0.5 * (0.3 + 0.7 * s);
  return edges(out, sr, 0.0004, 0.03);
}

/** A broom's sweep, `seconds` long: bristles dragged over boards, loudest in the middle of the stroke. */
export function sweep(sr: number, strength: number, seconds: number, seed: number): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const len = clamp(seconds, 0.08, 1.2);
  // The bristles catch and let go: the hiss is grainy, not smooth.
  let grain = 1;
  const out = hiss(sr, len, 1800, 7500, (_t, u) => { if (r() < 0.02) grain = 0.55 + 0.45 * r(); return Math.sin(Math.PI * u) ** 1.5 * grain; }, r);
  const g = (0.3 + 0.7 * s) * 0.5;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, 0.004, 0.01);
}

/** A broom's bristles stabbed at the floor. */
export function bristles(sr: number, strength: number, seed: number): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const out = hiss(sr, 0.09, 1500, 8500, t => Math.exp(-t / 0.018), r);
  const hit = new Float32Array(2); hit[0] = 1;
  ring(out, hit, sr, 165, 0.05, 0.5);
  const g = (0.3 + 0.7 * s) * 0.55;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, 0.0005, 0.01);
}

/** Small things knocking in a small space, `count` of them over `seconds`: a matchbox's matches, a ratchet's pawl. */
function grains(sr: number, seconds: number, count: number, hz: number, t60: number, from: number, even: boolean, rise: number, r: () => number): Float32Array {
  const n = Math.round((seconds + t60 * 1.5 + 0.01) * sr);
  const out = new Float32Array(n);
  for (let c = 0; c < count; c++) {
    // A ratchet's clicks are evenly spaced and may speed up; a shaken box's fall where they fall.
    const u = even ? (c / count) ** (1 / (1 + rise)) : r() ** 1.3;
    const at = u * seconds;
    const hit = new Float32Array(Math.round(at * sr) + 2);
    hit[hit.length - 2] = 0.5 + 0.5 * r();
    ring(out, hit, sr, hz * (0.9 + 0.2 * r()), t60, 1);
    click(out, sr, at, 0.0015, from, 0.6, r);
  }
  return out;
}

/** A matchbox shaken once: a dozen matches against the cardboard. */
export function matchbox(sr: number, strength: number, seed: number, accent = false): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const out = grains(sr, accent ? 0.05 : 0.035, accent ? 14 : 9, 1450, 0.014, 3000, false, 0, r);
  const g = (0.3 + 0.7 * s) * (accent ? 0.2 : 0.17);
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, 0.0005, 0.008);
}

/** A ratchet turned for `seconds`, or a typewriter's carriage pushed back (its clicks speed up). */
export function ratchet(sr: number, strength: number, seconds: number, seed: number, carriage = false): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const len = clamp(seconds, 0.06, 0.8);
  const out = grains(sr, len, Math.max(3, Math.round(len * (carriage ? 55 : 34))), carriage ? 3100 : 2300, 0.008, 2500, true, carriage ? 0.8 : 0, r);
  const g = (0.3 + 0.7 * s) * 0.32;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, 0.0005, 0.008);
}

/** A handsaw's stroke through a plank, `seconds` long: the teeth, about 250 a second at the stroke's fastest, and the wood's hiss. */
export function saw(sr: number, strength: number, seconds: number, seed: number): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const len = clamp(seconds, 0.1, 1);
  let phase = 0;
  const out = hiss(sr, len, 900, 5200, (_t, u) => {
    const speed = Math.sin(Math.PI * u);
    phase += (TAU * 250 * speed) / sr;
    return speed * (0.45 + 0.55 * Math.max(0, Math.sin(phase)) ** 2);
  }, r);
  const g = (0.3 + 0.7 * s) * 0.6;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, 0.004, 0.01);
}

/** A trainer's squeak on a varnished floor: the sole sticks and slips a few thousand times a second, the pitch rising as the foot turns. */
export function squeak(sr: number, strength: number, seed: number, long = false): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const len = long ? 0.2 + 0.06 * r() : 0.07 + 0.03 * r();
  const n = Math.round(len * sr);
  const out = new Float32Array(n);
  const f0 = 2300 + 500 * r(), f1 = f0 * (1.15 + 0.25 * r());
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    // The slip is never quite regular.
    phase += (f0 + (f1 - f0) * u) * (1 + (r() - 0.5) * 0.04) / sr;
    const saw1 = 2 * (phase % 1) - 1;
    out[i] = (saw1 * 0.6 + Math.sin(TAU * phase) * 0.4) * Math.sin(Math.PI * u) ** 0.6;
  }
  // The rubber's own band: the squeak is thin, with nothing under 1.5 kHz.
  const pole = Math.exp((-TAU * 1500) / sr);
  let lp = 0;
  const g = (0.3 + 0.7 * s) * 0.6;
  for (let i = 0; i < n; i++) { lp = pole * lp + (1 - pole) * out[i]!; out[i] = (out[i]! - lp) * g; }
  return edges(out, sr, 0.004, 0.012);
}

/** A newspaper: snapped taut (a crack and the sheet's flap), or rustled for `seconds`. */
export function paper(sr: number, strength: number, seconds: number, seed: number, rustle = false): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  let out: Float32Array;
  if (rustle) {
    let crackle = 0;
    out = hiss(sr, clamp(seconds, 0.1, 1), 2500, 9500, (_t, u) => { crackle = r() < 0.004 ? 1 : crackle * 0.9985; return (0.25 + crackle) * Math.sin(Math.PI * u); }, r);
  } else {
    out = hiss(sr, 0.11, 900, 9000, t => Math.exp(-t / 0.006) + 0.25 * Math.exp(-t / 0.035), r);
    const hit = new Float32Array(2); hit[0] = 1;
    ring(out, hit, sr, 210, 0.05, 0.6);
  }
  const g = (0.3 + 0.7 * s) * (rustle ? 0.4 : 0.5);
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, rustle ? 0.004 : 0.0003, 0.01);
}

// ── the objects that carry a pitch ──────────────────────────────────────────

interface Tuned { modes: ReadonlyArray<readonly [number, number, number]>; seconds: number; click: readonly [seconds: number, from: number, level: number]; attack: number; level: number; octave: number }
const TUNED: Record<string, Tuned> = {
  // A plastic tube slapped on a palm: the air inside sounds its length, briefly, with the slap on top.
  pipes: { modes: [[1, 1, 0.16], [2, 0.3, 0.09], [3, 0.2, 0.06], [4.02, 0.08, 0.04]], seconds: 0.3, click: [0.008, 500, 0.5], attack: 0.0015, level: 0.42, octave: 0 },
  // A glass bottle part full of water, struck with a spoon.
  bottles: { modes: [[1, 1, 0.75], [2.32, 0.3, 0.35], [4.25, 0.14, 0.18], [6.63, 0.06, 0.1]], seconds: 1, click: [0.001, 3500, 0.35], attack: 0.0004, level: 0.26, octave: 12 },
  // Saucepans of different sizes, each hit on its base.
  pans: { modes: [[1, 1, 0.6], [2.41, 0.5, 0.42], [4.1, 0.3, 0.27], [6.3, 0.15, 0.16], [8.7, 0.07, 0.1]], seconds: 0.8, click: [0.0012, 2000, 0.3], attack: 0.0005, level: 0.24, octave: 0 },
  // A long, wide tube thumped end down on the floor: its air column's note, and the floor's knock.
  tubes: { modes: [[1, 1, 0.3], [2, 0.22, 0.12], [3, 0.16, 0.08]], seconds: 0.45, click: [0.012, 200, 0.6], attack: 0.002, level: 0.6, octave: 0 },
};

/** One note of a tuned object at `f` Hz (as it sounds). */
export function tuned(kind: string, sr: number, f: number, strength: number, seed: number): Float32Array {
  const spec = TUNED[kind] ?? TUNED.pipes!;
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const modes = spec.modes.map(([ratio, level, t60]) => [ratio * (1 + (r() - 0.5) * 0.004), level, t60] as const);
  const out = partials(sr, f, spec.seconds, modes, 0.4 + 0.8 * s, r);
  click(out, sr, 0, spec.click[0], spec.click[1], spec.click[2] * (0.4 + 0.8 * s), r);
  const g = (0.3 + 0.7 * s) * spec.level;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, spec.attack, 0.03);
}

// ── into the station ────────────────────────────────────────────────────────

/** The stage position of each object (-1 left to 1 right). */
const PAN: Record<FoundKind, number> = { stomp: 0, hands: 0.12, bin: -0.3, bucket: -0.15, broom: 0.35, matchbox: 0.45, pot: 0.25, pipe: -0.45, tool: 0.3, barrel: -0.1, ball: 0.1, squeak: -0.35, paper: 0.4, desk: -0.1 };

/**
 * The objects' level into the drums' lane. With no band over them they are the whole tune, so
 * they sit a little above a kit's drums: a boot's stomp peaks about with a kick.
 */
const LEVEL = 1.3;

/** The sound of one stroke: `stroke` is the note's `midi` (engine/src/lofi-percussive.ts FOUND), `seconds` the note's length. */
export function found(kind: FoundKind, stroke: number, sr: number, vel: number, seconds: number, seed: number): Float32Array {
  const is = <K extends FoundKind>(k: K, name: keyof typeof FOUND[K]): boolean => kind === k && stroke === (FOUND[k][name] as number);
  switch (kind) {
    case 'stomp': return is('stomp', 'company') ? company('boot', sr, vel, seed, 6) : strike(is('stomp', 'heel') ? 'heel' : 'boot', sr, vel, seed);
    case 'hands':
      if (is('hands', 'company')) return company('clap', sr, vel, seed, 6);
      return strike(is('hands', 'snap') ? 'snap' : is('hands', 'thigh') ? 'thigh' : is('hands', 'chest') ? 'chest' : 'clap', sr, vel, seed);
    case 'bin': return is('bin', 'clash') ? clash(sr, vel, seed) : strike(is('bin', 'side') ? 'binSide' : is('bin', 'rim') ? 'binRim' : 'binLid', sr, vel, seed);
    case 'bucket': return strike(is('bucket', 'centre') ? 'bucketCentre' : is('bucket', 'edge') ? 'bucketEdge' : is('bucket', 'rim') ? 'bucketRim' : 'sticks', sr, vel, seed);
    case 'broom': return is('broom', 'sweep') ? sweep(sr, vel, seconds, seed) : is('broom', 'stab') ? bristles(sr, vel, seed) : strike('heel', sr, vel, seed, 2.4);
    case 'matchbox': return matchbox(sr, vel, seed, is('matchbox', 'accent'));
    case 'pot': return strike(is('pot', 'pot') ? 'pot' : is('pot', 'pan') ? 'pan' : is('pot', 'lid') ? 'potLid' : is('pot', 'spoon') ? 'spoon' : is('pot', 'glass') ? 'glass' : 'chop', sr, vel, seed);
    case 'pipe': {
      // A scaffold tube about a metre long, a shorter one, and one held in the fist.
      const f = is('pipe', 'low') ? 392 : 587;
      const ringing = is('pipe', 'muted') ? 0.06 : 1;
      const r = seededRandom(seed >>> 0);
      const out = partials(sr, f, 1.5 * Math.max(0.1, ringing), [[1, 1, 1.4 * ringing], [2.756, 0.6, 0.9 * ringing], [5.404, 0.4, 0.5 * ringing], [8.933, 0.2, 0.3 * ringing]], 0.4 + 0.8 * vel, r);
      click(out, sr, 0, 0.0008, 3000, 0.4 * (0.4 + 0.8 * vel), r);
      const g = (0.3 + 0.7 * clamp(vel, 0.05, 1)) * 0.2;
      for (let i = 0; i < out.length; i++) out[i]! *= g;
      return edges(out, sr, 0.0004, 0.03);
    }
    case 'tool': return is('tool', 'saw') ? saw(sr, vel, seconds, seed) : is('tool', 'ratchet') ? ratchet(sr, vel, Math.max(0.09, seconds), seed) : strike(is('tool', 'wood') ? 'hammerWood' : 'anvil', sr, vel, seed);
    case 'barrel': return strike(is('barrel', 'boom') ? 'drumBoom' : 'drumTop', sr, vel, seed);
    case 'ball': return is('ball', 'backboard') ? strike('backboard', sr, vel, seed) : strike('bounce', sr, is('ball', 'dribble') ? vel * 0.6 : vel, seed, is('ball', 'dribble') ? 1.12 : 1);
    case 'squeak': return squeak(sr, vel, seed, is('squeak', 'long'));
    case 'paper': return paper(sr, vel, seconds, seed, is('paper', 'rustle'));
    case 'desk':
      if (is('desk', 'carriage')) return ratchet(sr, vel, Math.max(0.15, seconds), seed, true);
      return strike(is('desk', 'thump') ? 'desk' : is('desk', 'key') ? 'typeKey' : is('desk', 'bell') ? 'typeBell' : is('desk', 'stapler') ? 'stapler' : is('desk', 'mug') ? 'mug' : 'drawer', sr, vel, seed);
  }
}

/** Play one stroke on a found object into the drums' lane. `seconds` is the note's length, for the strokes that last. */
export function perc(k: VoiceKit, out: AudioNode, t: number, stroke: number, vel: number, kind: FoundKind, seconds: number): void {
  send(k, out, t, found(kind, stroke, k.ctx.sampleRate, vel, seconds, Math.floor(k.rng() * 4294967296)), LEVEL, PAN[kind]);
}

/** Play one note of slapped tubes, struck bottles or saucepans as the lead. */
export function lead(kind: string, k: VoiceKit, out: AudioNode, t: number, midi: number, vel: number): void {
  let sounding = midi + (TUNED[kind]?.octave ?? 0);
  while (sounding > 103) sounding -= 12;
  send(k, out, t, tuned(kind, k.ctx.sampleRate, mtof(sounding), vel, Math.floor(k.rng() * 4294967296)), 1);
}

/** Play one bass note on the long tubes. */
export function bass(k: VoiceKit, out: AudioNode, t: number, midi: number, level: number): void {
  send(k, out, t, tuned('tubes', k.ctx.sampleRate, mtof(midi), clamp(level, 0.05, 1), Math.floor(k.rng() * 4294967296)), Math.max(1, level));
}
