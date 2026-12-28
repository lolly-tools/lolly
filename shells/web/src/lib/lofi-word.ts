// SPDX-License-Identifier: MPL-2.0
/** The formant voice shared by the Lolly and Meowee tags. */

/** A sound of the word: its four formants (Hz) and their bandwidths, how voiced it is, and how long it lasts (s). */
export interface Phone { f: readonly [number, number, number, number]; bw: readonly [number, number, number, number]; voice: number; dur: number }
/** "Lolly" as an adult speaker says it: l, the vowel of "lot", l, the "ee" of "happy". */
export const WORD: readonly Phone[] = [
  { f: [360, 1050, 2700, 3500], bw: [70, 110, 160, 230], voice: 0.45, dur: 0.07 },
  { f: [640, 1000, 2500, 3400], bw: [80, 90, 140, 210], voice: 1, dur: 0.14 },
  { f: [340, 1250, 2650, 3450], bw: [70, 120, 160, 230], voice: 0.42, dur: 0.06 },
  { f: [290, 2250, 2950, 3650], bw: [55, 100, 160, 230], voice: 0.92, dur: 0.2 },
];

/** How one speaker says the word: pitch through the word, timing, and the voice's quality. */
export interface Saying {
  /** The pitch (Hz) at each sound's middle, and where the word ends. */
  pitch: readonly number[];
  /** Each sound's length, as a multiple of the spoken one. */
  stretch: readonly number[];
  /** The vocal tract: 1 is an adult man's, about 1.17 a woman's, more for a child or a chipmunk. */
  tract: number;
  /** How long the glottis is open in each period (0.3 pressed, 0.7 breathy). */
  open: number;
  /** Breath in the voice (0 to 1), and the whole as breath with no voice (a whisper). */
  breath: number; whisper?: boolean;
  /** A vibrato on the held "ee" (cents), a monotone robot's held formants, and the level. */
  vibrato?: number; robot?: boolean; level: number;
  /** The speaker's place (-1 left to 1 right) and how late they start (s). */
  pan: number; late: number;
}

/** A two-pole resonator in Klatt's form, run on a sample with its frequency and bandwidth of the moment. */
class Resonator {
  private y1 = 0;
  private y2 = 0;
  run(x: number, f: number, bw: number, sr: number): number {
    const c = -Math.exp((-2 * Math.PI * bw) / sr);
    const b = 2 * Math.exp((-Math.PI * bw) / sr) * Math.cos((2 * Math.PI * f) / sr);
    const y = (1 - b - c) * x + b * this.y1 + c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** A smooth step from 0 to 1. */
export const ease = (u: number): number => u * u * (3 - 2 * u);

/** Render one speaker saying the word (or the sounds in `phones`) into `out` (left, right). */
export function say(out: [Float32Array, Float32Array], sr: number, phones: readonly Phone[], s: Saying, rand: () => number, at: number): void {
  const lens = phones.map((p, i) => p.dur * (s.stretch[i] ?? 1));
  const mids: number[] = [];
  let total = 0;
  for (const len of lens) { mids.push(total + len / 2); total += len; }
  const start = Math.round((at + s.late) * sr);
  const n = Math.min(out[0].length - start, Math.ceil((total + 0.08) * sr));
  const res = [new Resonator(), new Resonator(), new Resonator(), new Resonator()];
  const left = Math.sqrt((1 - s.pan) / 2), right = Math.sqrt((1 + s.pan) / 2);
  let phase = 1, period = 0, strength = 1, tilt = 0;
  const held = { f: [0, 0, 0, 0], bw: [0, 0, 0, 0], until: -1 };
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    // Where the word is: between which two sounds' middles, and how far.
    let k = 0;
    while (k < mids.length - 1 && t > mids[k + 1]!) k++;
    const a = phones[k]!, b = phones[Math.min(k + 1, phones.length - 1)]!;
    const span = Math.max(1e-3, (mids[k + 1] ?? total) - mids[k]!);
    const u = t <= mids[0]! ? 0 : ease(Math.min(1, Math.max(0, (t - mids[k]!) / span)));
    const f = [0, 1, 2, 3].map(j => (a.f[j]! + (b.f[j]! - a.f[j]!) * u) * s.tract);
    const bw = [0, 1, 2, 3].map(j => (a.bw[j]! + (b.bw[j]! - a.bw[j]!) * u) * (s.whisper ? 1.6 : 1));
    // A robot holds each formant for a moment, so the word steps from sound to sound.
    if (s.robot) {
      if (t >= held.until) { held.f = f; held.bw = bw.map(v => v * 0.7); held.until = t + 0.035; }
      for (let j = 0; j < 4; j++) { f[j] = held.f[j]!; bw[j] = held.bw[j]!; }
    }
    const voicing = a.voice + (b.voice - a.voice) * u;
    // The pitch through the word, and the held "ee"'s vibrato.
    const pk = Math.min(s.pitch.length - 2, k);
    let f0 = s.pitch[pk]! + (s.pitch[pk + 1]! - s.pitch[pk]!) * u;
    if (s.vibrato && t > mids[mids.length - 1]! - lens[lens.length - 1]! * 0.2) f0 *= 2 ** ((s.vibrato * Math.sin(2 * Math.PI * 5.4 * t)) / 1200);
    // The glottal pulse: each period a little different in length and strength.
    phase += 1 / Math.max(1, period);
    if (phase >= 1) {
      phase -= 1;
      period = (sr / f0) * (1 + (rand() - 0.5) * (s.robot ? 0 : 0.012));
      strength = 1 + (rand() - 0.5) * (s.robot ? 0 : 0.08);
    }
    const x = phase / s.open;
    const pulse = !s.whisper && x < 1 ? (2 * x - 3 * x * x) * strength : 0;
    // The voice's top falls away (more for a soft, breathy voice); breath rides each opening.
    tilt += (0.35 + (1 - s.open) * 0.6) * (pulse - tilt);
    const air = (rand() * 2 - 1) * (s.whisper ? 0.5 : s.breath * (x < 1 ? 0.35 : 0.12));
    // How loud: in over 15 ms, the word's own shape, out over the last 60 ms.
    const env = Math.min(1, t / 0.015) * Math.min(1, Math.max(0, (total + 0.04 - t) / 0.06));
    let y = (tilt * voicing + air * (s.whisper ? 1 : 0.5 + voicing * 0.5)) * env;
    for (let j = 0; j < 4; j++) y = res[j]!.run(y, Math.min(f[j]!, sr * 0.45), bw[j]!, sr);
    out[0][start + i] = out[0][start + i]! + y * s.level * left;
    out[1][start + i] = out[1][start + i]! + y * s.level * right;
  }
}

/** Both signatures land on the key and hold the same ee for 520 ms. */
export function singWord(out: [Float32Array, Float32Array], sr: number, note: number, tract: number, rand: () => number): void {
  const lo = 440 * 2 ** ((note + 7 - 69) / 12), ly = 440 * 2 ** ((note - 69) / 12);
  say(out, sr, WORD, { tract, level: 1, pan: 0, late: 0, open: 0.55, breath: 0.18,
    stretch: [1, 1.6, 1, 2.6], vibrato: 28, pitch: [lo, lo, ly * 1.01, ly, ly] }, rand, 0);
}
