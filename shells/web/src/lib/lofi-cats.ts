// SPDX-License-Identifier: MPL-2.0
/** Pitched cat calls. The mouth and pitch move separately so the resonances
 * stay kitten-sized even when a melody descends. No recordings are needed. */
import type { CatCall, CatLead } from '../../../../engine/src/lofi-meow.ts';

export type CatSound = CatLead | CatCall | 'catChoir' | 'catPluck' | 'tomcat' | 'purr' | 'meowee';
const tau = 2 * Math.PI;
function smooth(a: number, b: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** A vowel is a set of resonant peaks. Interpolate the partials every millisecond,
 * keeping their phase continuous through the pitch bends. */
export function catPcm(kind: CatSound, sr: number, midi: number, seconds: number, seed: number, from?: number, carry = false): Float32Array {
  const tag = kind === 'meowee', kitten = kind === 'kitten' || tag;
  const trill = kind === 'catTrill' || kind === 'mrrp';
  const choir = kind === 'catChoir', pluck = kind === 'catPluck';
  const tom = kind === 'tomcat', low = kind === 'purr' || tom;
  const chatter = kind === 'chatter';
  const pitch = midi + (tag ? 12 : kind === 'meow' || kind === 'reply' ? -12 : 0);
  const hz = 440 * 2 ** ((pitch - 69) / 12);
  const hold = Math.max(0.048, Math.min(pluck ? 0.48 : 8, seconds));
  const tail = carry ? 0.031 : low ? 0.045 : choir ? 0.17 : from !== undefined ? 0.026 : 0.055;
  const pcm = new Float32Array(Math.ceil(sr * (hold + tail)));
  const block = Math.max(8, Math.round(sr / 800));
  const count = Math.max(2, Math.min(low ? 20 : 30, Math.floor(Math.min(6500, sr * 0.35) / hz)));
  const amp = new Float64Array(count), step = new Float64Array(count);
  let phase = 0, flutter = 0, last = 0, peak = 0, noise = seed | 1;
  const colour = 0.98 + ((seed >>> 0) % 13) * 0.005;
  const tract = colour * (kitten ? 1.16 : low ? 0.47 : choir ? 0.8 : 1);
  const joined = from !== undefined && !low && !pluck && !trill;
  const start = kind === 'mrrp' ? -6 : kind === 'reply' ? 2 : joined ? Math.max(-7, Math.min(7, from - midi)) : low ? 0.8 : choir ? -0.7 : -3.8;
  const attack = Math.min(hold * 0.36, joined || low || pluck ? 0.006 : choir ? 0.073 : 0.021);
  let delta = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr, u = t / hold;
    if (i % block === 0) {
      const m = joined ? 1 : smooth(0.048, Math.min(0.33, 0.124 / hold + 0.05), u);
      const open = joined ? 1 : smooth(0.09, 0.42, u);
      const round = carry ? 0 : smooth(0.44, 0.85, u);
      const ee = tag ? smooth(0.57, 0.76, u) : 0;
      const chirp = trill || chatter ? smooth(0.57, 0.99, u) : 0;
      const fall = carry || low || choir || pluck || trill || chatter ? 0 : smooth(0.69, 1.03, u);
      let bend = start * (1 - (joined ? smooth(0, Math.min(0.055, hold * 0.44), t) : m)) + (low || choir ? 0 : 1.2 * m * (1 - open)) + 4 * chirp - 3.7 * fall;
      if (kind === 'mrrp') bend += 2.6 * smooth(0.23, 0.72, u);
      if (kind === 'reply') bend -= 1.6 * Math.sin(Math.PI * Math.min(u, 1));
      if (tag) bend = -4 + 6 * smooth(0, 0.21, u) - 7 * smooth(0.25, 0.55, u) + 5 * ee - smooth(0.93, 1.04, u);
      const vibrato = Math.sin(tau * (5.6 * colour * t + 0.12 * t * t));
      bend += low ? 0 : (trill ? 0.53 * Math.sin(tau * 26 * t) : 0.23 * vibrato * smooth(0.04, 0.23, t));
      delta = tau * hz * 2 ** (bend / 12) / sr;
      const f1 = (330 + 280 * m + 540 * open - 560 * round - 235 * ee) * tract;
      const f2 = (1550 + 1120 * m - 870 * open - 720 * round + 1550 * ee) * tract;
      const f3 = (3650 - 595 * open + 450 * ee) * tract;
      for (let j = 0; j < count; j++) {
        const n = j + 1, f = n * delta * sr / tau;
        const r1 = (f - f1) / (choir ? 260 : 187);
        const r2 = (f - f2) / 228, r3 = (f - f3) / 352;
        const formants = 1.4 / (1 + r1 * r1) + 1.05 / (1 + r2 * r2) + 0.51 / (1 + r3 * r3);
        let a = (j ? 0.045 : 0.39) + formants * (0.15 + 0.85 * m);
        if (low) a = (j ? (tom ? 0.27 : 0.11) : 1.18) + formants * (tom ? 0.84 : 0.31);
        if (pluck) a += j === 2 ? 0.56 : 0.1;
        const target = f > sr * 0.46 ? 0 : a / n ** (choir ? 1.03 : tom ? 0.59 : 0.76);
        step[j] = (target - amp[j]!) / block;
      }
    }
    phase += delta;
    if (phase > tau) phase -= tau;
    const sine = Math.sin(phase), twice = 2 * Math.cos(phase);
    let sample = 0, prev = 0, cur = sine;
    for (let j = 0; j < count; j++) {
      amp[j] = amp[j]! + step[j]!;
      sample += cur * amp[j]!;
      const next = twice * cur - prev;
      prev = cur;
      cur = next;
    }
    noise = (Math.imul(noise, 1664525) + 1013904223) | 0;
    const white = noise / 2147483648;
    const air = white - last;
    last += (white - last) * 0.42;
    flutter += tau * ((tom ? 29 : 24) * colour + 1.8 * Math.sin(tau * 2.7 * t)) / sr;
    const roll = (0.5 + 0.5 * Math.sin(flutter)) ** 2;
    let env = smooth(0, attack, t) * (1 - smooth(hold * (tag ? 0.91 : 0.95), hold + tail, t));
    if (low) {
      // Keep the fundamental steady under a rough, pulsing throat.
      sample = sine * 0.54 + (sample - sine * 0.48 + 0.18 * last) * (0.16 + 1.42 * roll);
      env *= 0.72 + 0.28 * Math.exp(-8 * t);
    } else if (kind === 'hiss') {
      sample = air * (0.6 + 0.4 * Math.sin(tau * 3 * t));
      env *= 1 - smooth(0.2, 1, u);
    } else {
      sample += (air * 0.012 + last * 0.052) * (1 + 0.6 * Math.sin(phase));
      if (trill) env *= 0.46 + 0.54 * roll;
      if (chatter) env *= (0.5 + 0.5 * Math.sin(tau * (3 * u + 0.1))) ** 3;
      if (pluck) env *= Math.exp(-8 * t);
      if (tag) env *= 1 - 0.54 * Math.exp(-(((u - 0.56) / 0.077) ** 2));
    }
    pcm[i] = Math.tanh(sample * (low ? 0.83 : 1.23)) * env;
    peak = Math.max(peak, Math.abs(pcm[i]!));
  }
  const normal = 0.78 / Math.max(0.2, peak);
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * normal;
  return pcm;
}

/** A bounded per-context bank. Variations repeat on a four-bar cycle, so
 * live radio can reuse the sounds without retaining an entire song. */
const banks = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
export function playCat(ctx: BaseAudioContext, out: AudioNode, at: number, kind: CatSound, midi: number, vel: number, len: number, seed: number, from?: number, carry = false): void {
  let bank = banks.get(ctx);
  if (!bank) { bank = new Map(); banks.set(ctx, bank); }
  const duration = Math.round(len * 200) / 200;
  const take = seed & 3;
  const key = [kind, midi, duration, take, from, carry].join('/');
  let buffer = bank.get(key);
  if (!buffer) {
    const samples = catPcm(kind, ctx.sampleRate, midi, duration, 101 + take * 37, from, carry);
    buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);
    if (bank.size >= 160) bank.delete(bank.keys().next().value!);
    bank.set(key, buffer);
  }
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = buffer;
  gain.gain.value = vel;
  src.connect(gain).connect(out);
  src.start(at);
}
