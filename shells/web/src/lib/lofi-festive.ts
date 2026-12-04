// SPDX-License-Identifier: MPL-2.0
/**
 * The season's instruments, for Jingle Bells (engine/src/lofi-jingle.ts), each worked out
 * sample by sample from how the instrument makes its sound. No recording is used.
 *
 *   sleigh bells   a strap of small pellet bells (crotals): each a shell with a loose pellet
 *                  that strikes it many times in a shake. Every bell rings at its own high,
 *                  inharmonic pitches, so a strap has no note, only a shimmer.
 *   tubular bell   a hung brass tube struck at its top. Its bending modes go as the squares
 *                  of the odd numbers (9, 25, 49, 81, 121, 169...); the fourth, fifth and
 *                  sixth stand near 2 : 3 : 4, and the ear hears the note an octave under
 *                  the fourth, a note the tube itself does not sound.
 *   timpani        a kettledrum: the head's modes over the kettle stand near
 *                  1 : 1.5 : 1.99 : 2.44 : 2.89, so the drum has a note; a felt stick's
 *                  thump starts the note.
 *   castanets      two hollow hardwood shells clapped together: a dry click with a little
 *                  of the shells' hollow in it; a roll is four fingers, one after another.
 *   whip           the slapstick: two boards slapped shut, a crack of noise with no pitch.
 *   glockenspiel   steel bars struck with a hard mallet: a free bar's modes (1, 2.76, 5.4),
 *                  bright and long.
 *   celesta        steel plates struck by felt hammers, each over a wooden resonator that
 *                  keeps the plate's first mode and little else: soft and round.
 *   music box      a steel comb's teeth plucked by a cylinder's pins: a clamped bar's modes
 *                  (1, 6.27), a tiny pluck, a short thin ring.
 *
 * The generators are pure (no DOM, no Web Audio; the same seed gives the same samples);
 * perc() and lead() hand a note to the station's audio graph.
 */
import { seededRandom } from './lofi-breath.ts';
import type { VoiceKit } from './lofi-voices.ts';

const TAU = 2 * Math.PI;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const FESTIVE_PERCUSSION = ['sleigh', 'chime', 'whip', 'castanets', 'timpani'] as const;
export type FestiveKind = typeof FESTIVE_PERCUSSION[number];
export const FESTIVE_LEADS: ReadonlySet<string> = new Set(['glockenspiel', 'celesta', 'musicbox']);

/** A ringing mode: a two-pole resonator at `hz` that falls 60 dB in `t60` seconds, fed by `x`, added to `out` at `level`. */
export function ring(out: Float32Array, x: Float32Array, sr: number, hz: number, t60: number, level: number): void {
  if (hz >= sr * 0.45) return;
  const r = Math.exp(-6.91 / (t60 * sr));
  const a1 = 2 * r * Math.cos((TAU * hz) / sr), a2 = -r * r;
  // An impulse into the resonator peaks near 1 / sin(w): level it so `level` is the ring's own.
  const g = level * Math.sin((TAU * hz) / sr);
  let y1 = 0, y2 = 0;
  for (let i = 0; i < out.length; i++) {
    const y = (i < x.length ? x[i]! : 0) + a1 * y1 + a2 * y2;
    y2 = y1; y1 = y;
    out[i]! += y * g;
  }
}

/** Partials that start together and fall at their own rates: `[ratio, level, t60]` each, the upper ones brighter with a harder strike. */
export function partials(sr: number, f: number, seconds: number, modes: ReadonlyArray<readonly [number, number, number]>, bright: number, r: () => number): Float32Array {
  const n = Math.round(seconds * sr);
  const out = new Float32Array(n);
  for (const [m, [ratio, level, t60]] of modes.entries()) {
    const hz = f * ratio;
    if (hz >= sr * 0.45) continue;
    const w = (TAU * hz) / sr, fall = Math.exp(-6.91 / (t60 * sr));
    const a = level * (m === 0 ? 1 : bright), phase = r() * TAU;
    let g = 1;
    for (let i = 0; i < n; i++) { out[i]! += a * g * Math.sin(w * i + phase); g *= fall; }
  }
  return out;
}

/** A short burst of noise above `from` Hz, `seconds` long, added at `at` seconds. */
export function click(out: Float32Array, sr: number, at: number, seconds: number, from: number, level: number, r: () => number): void {
  const n = Math.round(seconds * sr), i0 = Math.round(at * sr), pole = Math.exp((-TAU * from) / sr);
  let lp = 0;
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const x = r() * 2 - 1;
    lp = pole * lp + (1 - pole) * x;
    out[i0 + i]! += (x - lp) * Math.sin((Math.PI * i) / n) * level;
  }
}

/** Ease a buffer's first samples in and its last out, so it starts and stops without a tick. */
export function edges(out: Float32Array, sr: number, attack: number, release: number): Float32Array {
  const a = Math.round(attack * sr), z = Math.round(release * sr), n = out.length;
  for (let i = 0; i < a && i < n; i++) out[i]! *= i / a;
  for (let i = 0; i < z && i < n; i++) out[n - 1 - i]! *= i / z;
  return out;
}

// ── sleigh bells ────────────────────────────────────────────────────────────

/** How many bells are on the strap, and where their lowest modes lie (Hz). */
const BELLS = 12;
const BELL_RANGE = [2300, 5200] as const;
/** A crotal's modes against its lowest, their levels, and how long the lowest rings (s). */
const BELL_MODES = [[1, 1], [1.62, 0.55], [2.41, 0.4], [3.3, 0.22]] as const;
const BELL_RING = 0.22;

/**
 * A shake of the sleigh bells. `strength` 0 to 1; `seconds` how long the shaking goes on (a
 * single shake is about 0.05 s of pellets striking, then the bells ring on); a long shake is
 * shaken back and forth about twelve times a second. The strap is the same strap for a
 * `strap` seed; each shake is its own for `seed`.
 */
export function sleighBells(sr: number, strength: number, seconds: number, seed: number, strap = 1): Float32Array {
  const s = clamp(strength, 0.05, 1);
  const shake = Math.max(0.05, seconds);
  const n = Math.round((shake + BELL_RING * 1.6) * sr);
  const out = new Float32Array(n);
  const which = seededRandom(strap >>> 0), r = seededRandom(seed >>> 0);
  const long = shake > 0.12;
  for (let b = 0; b < BELLS; b++) {
    // Each bell's own pitch, spread over the range and a little off any pattern.
    const f = BELL_RANGE[0] * (BELL_RANGE[1] / BELL_RANGE[0]) ** ((b + which() * 0.8) / BELLS);
    const loud = 0.6 + 0.8 * which();
    // The pellet's strikes: a handful in a single shake, a stream in a long one, thickest as the hand turns.
    const hits = new Float32Array(Math.round(shake * sr) + 1);
    const count = long ? Math.round(shake * (26 + 10 * r())) : 2 + Math.floor(r() * 3);
    for (let h = 0; h < count; h++) {
      const at = long ? r() * shake : shake * (0.08 + 0.92 * r() ** 1.6);
      const swing = long ? 0.45 + 0.55 * Math.abs(Math.sin(Math.PI * 12 * at)) : 1 - 0.5 * (at / shake);
      // A long shake swells until the hand stops.
      const swell = long ? 0.55 + 0.45 * (at / shake) : 1;
      hits[Math.min(hits.length - 1, Math.round(at * sr))]! += (0.4 + 0.6 * r()) * swing * swell;
    }
    for (const [ratio, level] of BELL_MODES) ring(out, hits, sr, f * ratio * (1 + (which() - 0.5) * 0.03), BELL_RING / Math.sqrt(ratio), loud * level * (ratio > 1 ? 0.5 + 0.7 * s : 1));
  }
  // The pellets' rattle against the shells: a little high noise under the ring, while the hand moves.
  const rattle = Math.round(shake * sr), pole = Math.exp((-TAU * 6000) / sr);
  let lp = 0;
  for (let i = 0; i < rattle; i++) {
    const x = r() * 2 - 1;
    lp = pole * lp + (1 - pole) * x;
    out[i]! += (x - lp) * 0.5 * (long ? 0.5 + 0.5 * Math.abs(Math.sin((Math.PI * 12 * i) / sr)) : 1 - i / rattle);
  }
  const g = (0.3 + 0.7 * s) * 0.11;
  for (let i = 0; i < n; i++) out[i]! *= g;
  return edges(out, sr, 0.001, 0.02);
}

// ── the tubular bell ────────────────────────────────────────────────────────

/**
 * A tube's bending modes against the note it is heard at (half its fourth mode), with each
 * mode's level and ring (s): the low modes hum under the note, the fourth to sixth carry
 * it, the ones above are the strike's brightness and fade first.
 */
const TUBE: ReadonlyArray<readonly [number, number, number]> = [
  [2, 1, 5.5], [2 * 121 / 81, 0.8, 4.4], [2 * 169 / 81, 0.6, 3.4],
  [2 * 49 / 81, 0.35, 6], [2 * 25 / 81, 0.14, 6.5], [2 * 225 / 81, 0.4, 2.4], [2 * 289 / 81, 0.26, 1.7], [2 * 361 / 81, 0.16, 1.2],
];

/** One stroke of a tubular bell heard at `f` Hz. */
export function tubularBell(sr: number, f: number, strength: number, seed: number): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const out = partials(sr, f, 4.2, TUBE, 0.45 + 0.75 * s, r);
  // The rawhide mallet on the tube's cap: a knock, not a click.
  click(out, sr, 0, 0.004, 1200, 0.5 * (0.5 + s), r);
  const g = (0.3 + 0.7 * s) * 0.16;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, 0.0008, 0.25);
}

// ── the timpani ─────────────────────────────────────────────────────────────

/** A kettledrum's modes against its note, the (1,1) mode: level and ring (s). */
const KETTLE: ReadonlyArray<readonly [number, number, number]> = [[1, 1, 2.6], [1.5, 0.6, 1.9], [1.99, 0.4, 1.3], [2.44, 0.22, 0.9], [2.89, 0.14, 0.6], [0.85, 0.25, 0.12]];

/** One stroke of a timpani tuned to `f` Hz. */
export function timpani(sr: number, f: number, strength: number, seed: number): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const seconds = 2.4, n = Math.round(seconds * sr);
  const out = new Float32Array(n);
  // A hard stroke stretches the head: its modes start a little sharp and settle.
  const sharp = 0.012 * s;
  for (const [m, [ratio, level, t60]] of KETTLE.entries()) {
    const fall = Math.exp(-6.91 / (t60 * sr)), a = level * (m === 0 ? 1 : 0.45 + 0.8 * s);
    let g = 1, phase = r() * TAU;
    for (let i = 0; i < n; i++) {
      phase += (TAU * f * ratio * (1 + sharp * Math.exp(-i / (0.06 * sr)))) / sr;
      out[i]! += a * g * Math.sin(phase);
      g *= fall;
    }
  }
  // The felt on the head: a low thump of noise.
  const thump = Math.round(0.02 * sr), pole = Math.exp((-TAU * 500) / sr);
  let lp = 0;
  for (let i = 0; i < thump; i++) { lp = pole * lp + (1 - pole) * (r() * 2 - 1); out[i]! += lp * 2.2 * (0.5 + s) * Math.sin((Math.PI * i) / thump); }
  const g = (0.25 + 0.75 * s) * 0.3;
  for (let i = 0; i < n; i++) out[i]! *= g;
  return edges(out, sr, 0.002, 0.2);
}

// ── castanets and the whip ──────────────────────────────────────────────────

/** A castanet's hollow: the shells' resonances (Hz), their levels and rings (s). */
const SHELL = [[1650, 1, 0.035], [2550, 0.7, 0.028], [4100, 0.4, 0.02]] as const;

/** Castanets: one clap of the shells, or a roll of four fingers `seconds` long ending on the clap. */
export function castanets(sr: number, strength: number, seed: number, roll = 0): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const span = roll > 0 ? clamp(roll, 0.06, 0.4) : 0;
  const n = Math.round((span + 0.09) * sr);
  const out = new Float32Array(n);
  const claps = span > 0 ? 4 : 1;
  for (let c = 0; c < claps; c++) {
    const at = claps === 1 ? 0 : (span * c) / (claps - 1) * (1 + (r() - 0.5) * 0.06);
    const hard = claps === 1 ? 1 : 0.45 + 0.55 * (c / (claps - 1));
    const hit = new Float32Array(Math.round(at * sr) + 2);
    hit[hit.length - 2] = hard;
    const tune = 1 + (r() - 0.5) * 0.05;
    for (const [hz, level, t60] of SHELL) ring(out, hit, sr, hz * tune, t60, level);
    click(out, sr, at, 0.0012, 3000, 0.9 * hard * (0.5 + 0.6 * s), r);
  }
  const g = (0.3 + 0.7 * s) * 0.3;
  for (let i = 0; i < n; i++) out[i]! *= g;
  return edges(out, sr, 0.0003, 0.01);
}

/** The whip: two boards slapped shut. A crack, the second board's slap a few milliseconds behind it, and the room's short answer. */
export function whip(sr: number, strength: number, seed: number): Float32Array {
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  const n = Math.round(0.16 * sr);
  const out = new Float32Array(n);
  const pole = Math.exp((-TAU * 900) / sr);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const x = r() * 2 - 1;
    lp = pole * lp + (1 - pole) * x;
    // The crack falls in a few milliseconds; the slap's tail in about thirty.
    const env = Math.exp(-t / 0.004) + 0.5 * (t > 0.006 ? Math.exp(-(t - 0.006) / 0.006) : 0) + 0.12 * Math.exp(-t / 0.03);
    out[i] = (x - lp * 0.85) * env;
  }
  // The boards' own knock: a short wooden resonance under the noise.
  const hit = new Float32Array(2); hit[0] = 1;
  ring(out, hit, sr, 1150, 0.03, 0.7);
  ring(out, hit, sr, 2300, 0.02, 0.4);
  const g = (0.35 + 0.65 * s) * 0.42;
  for (let i = 0; i < n; i++) out[i]! *= g;
  return edges(out, sr, 0.0002, 0.02);
}

// ── the leads: glockenspiel, celesta, music box ─────────────────────────────

interface Struck { modes: ReadonlyArray<readonly [number, number, number]>; seconds: number; click: readonly [seconds: number, from: number, level: number]; attack: number; level: number }
const STRUCK: Record<string, Struck> = {
  // A steel bar free at both ends, a brass or hard plastic mallet.
  glockenspiel: { modes: [[1, 1, 2.6], [2.756, 0.32, 1.1], [5.404, 0.14, 0.5], [8.93, 0.05, 0.25]], seconds: 2.8, click: [0.0012, 4000, 0.5], attack: 0.0004, level: 0.2 },
  // A felt hammer on a steel plate over a wooden box tuned to it: the first mode and the box's octave, little else.
  celesta: { modes: [[1, 1, 1.5], [2, 0.16, 0.9], [2.756, 0.07, 0.4], [4, 0.04, 0.3]], seconds: 1.8, click: [0.004, 900, 0.12], attack: 0.003, level: 0.22 },
  // A comb's tooth, clamped at one end, plucked by a pin: its second mode is far above the first and gone at once.
  musicbox: { modes: [[1, 1, 1.3], [2.01, 0.1, 0.7], [6.267, 0.16, 0.12], [17.55, 0.04, 0.04]], seconds: 1.6, click: [0.0008, 5000, 0.22], attack: 0.0003, level: 0.2 },
};
/** How far above the written note each sounds: a glockenspiel and a music box sing an octave over the tune, a celesta at pitch. */
export const FESTIVE_OCTAVE: Record<string, number> = { glockenspiel: 12, celesta: 0, musicbox: 12 };

/** One note of a struck or plucked steel lead at `f` Hz (as it sounds). */
export function struck(kind: string, sr: number, f: number, strength: number, seed: number): Float32Array {
  const spec = STRUCK[kind] ?? STRUCK.glockenspiel!;
  const s = clamp(strength, 0.05, 1), r = seededRandom(seed >>> 0);
  // A high bar rings for less time than a low one.
  const high = clamp(Math.sqrt(880 / f), 0.45, 1.5);
  const modes = spec.modes.map(([ratio, level, t60]) => [ratio * (1 + (r() - 0.5) * 0.001), level, t60 * high] as const);
  const out = partials(sr, f, spec.seconds * Math.min(1, high), modes, 0.4 + 0.8 * s, r);
  click(out, sr, 0, spec.click[0], spec.click[1], spec.click[2] * (0.4 + 0.8 * s), r);
  const g = (0.3 + 0.7 * s) * spec.level;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return edges(out, sr, spec.attack, 0.08);
}

// ── into the station ────────────────────────────────────────────────────────

/**
 * Each instrument's level into the drums' lane. Set from the sounds' own peaks against the
 * voices beside them: a shake of the sleigh bells peaks about with a clapstick's hit, a
 * full timpani stroke a little under a kick, a tubular bell under both, as it rings for seconds.
 */
const LEVEL: Record<FestiveKind, number> = { sleigh: 0.5, chime: 0.6, whip: 0.9, castanets: 0.8, timpani: 0.6 };
const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export function send(k: VoiceKit, out: AudioNode, t: number, x: Float32Array, level: number, pan = 0, stop?: number): void {
  const { ctx } = k;
  const buf = ctx.createBuffer(1, x.length, ctx.sampleRate);
  buf.getChannelData(0).set(x);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = level;
  const at = Math.max(t, ctx.currentTime);
  // A damped note: the hand or the damper closes the ring a little after the note ends.
  if (stop !== undefined && stop < x.length / ctx.sampleRate) g.gain.setTargetAtTime(0, at + stop, 0.09);
  let head: AudioNode = g;
  if (pan && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    head = p;
  }
  src.connect(g);
  head.connect(out);
  src.start(at);
}

/**
 * Play one stroke of the season's percussion. `stroke` is the note's `midi`: the pitch of a
 * tubular bell or a timpani; for the sleigh bells 1 a shake, 2 an accented one, 3 a long
 * shake `seconds` long; for castanets 1 a clap, 2 a roll `seconds` long.
 */
export function perc(k: VoiceKit, out: AudioNode, t: number, stroke: number, vel: number, kind: FestiveKind, seconds: number, strap = 1): void {
  const sr = k.ctx.sampleRate, seed = Math.floor(k.rng() * 4294967296);
  if (kind === 'sleigh') send(k, out, t, sleighBells(sr, stroke === 2 ? Math.min(1, vel * 1.25) : vel, stroke === 3 ? Math.max(0.2, seconds) : 0.05, seed, strap), LEVEL.sleigh, 0.3);
  else if (kind === 'chime') send(k, out, t, tubularBell(sr, mtof(stroke), vel, seed), LEVEL.chime, -0.25);
  else if (kind === 'timpani') send(k, out, t, timpani(sr, mtof(stroke), vel, seed), LEVEL.timpani, 0.15);
  else if (kind === 'castanets') send(k, out, t, castanets(sr, vel, seed, stroke === 2 ? seconds : 0), LEVEL.castanets, -0.35);
  else send(k, out, t, whip(sr, vel, seed), LEVEL.whip, 0.2);
}

/** Play one note of a glockenspiel, a celesta or a music box as the lead; a celesta's dampers close a note when the key is let go. */
export function lead(kind: string, k: VoiceKit, out: AudioNode, t: number, midi: number, vel: number, dur: number): void {
  const sr = k.ctx.sampleRate;
  let sounding = midi + (FESTIVE_OCTAVE[kind] ?? 0);
  // Kept within the instrument: a glockenspiel's top bar is C8, a music box's comb ends about there too.
  while (sounding > 108) sounding -= 12;
  send(k, out, t, struck(kind, sr, mtof(sounding), vel, Math.floor(k.rng() * 4294967296)), 1, 0, kind === 'celesta' ? Math.max(0.25, dur) : undefined);
}
