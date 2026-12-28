// SPDX-License-Identifier: MPL-2.0
/** Pitched cat calls. The mouth and pitch move separately so the resonances
 * stay kitten-sized even when a melody descends. No recordings are needed. */
import type { CatCall, CatLead } from '../../../../engine/src/lofi-meow.ts';

export type CatSound = CatLead | CatCall | 'catChoir' | 'catPluck' | 'tomcat' | 'purr' | 'meowee' | 'dubKitten' | 'dubMeow' | 'ruff';
const tau = 2 * Math.PI;
function smooth(a: number, b: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** A single, unprocessed voice. Keep the fundamental clear while the jaw
 * opens and closes. A kitten sings an octave above the written lead. */
function clearCall(kind: 'meowee' | 'kitten' | 'meow', sr: number, midi: number, seconds: number, seed: number, from?: number, carry = false): Float32Array {
  const tag = kind === 'meowee', big = kind === 'meow';
  const lift = tag ? 19 : big ? 0 : 12;
  const hz = 440 * 2 ** ((midi + lift - 69) / 12);
  // Let the lower register shade the very highest notes, where the
  // second harmonic alone would sound like a whistle.
  const lower = (big || tag) ? 0 : smooth(1020, 1510, hz);
  const hold = Math.max(0.05, Math.min(8, seconds));
  const release = carry ? 0.016 : tag ? 0.075 : 0.043;
  const pcm = new Float32Array(Math.ceil(sr * (hold + release)));
  const colour = (seed >>> 0) % 113 / 112;
  const tract = (big ? 0.82 : 1.11) * (0.97 + colour * 0.06);
  const joined = from !== undefined;
  const start = joined ? Math.max(-9, Math.min(9, from - midi)) : -6.9 + colour;
  const count = Math.min(22, Math.max(3, Math.ceil(8500 / hz)));
  const amps = new Float64Array(count), steps = new Float64Array(count);
  const block = Math.max(4, Math.round(sr / 1000));
  let phase = 0, delta = 0, peak = 0, noise = seed | 1, air = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr, u = t / hold;
    const onset = smooth(0, joined ? 0.009 : Math.min(0.052, hold * 0.25), t);
    const fade = smooth(carry ? hold - 0.009 : hold * 0.81, hold + release, t);
    if (i % block === 0) {
      const rise = smooth(joined ? 0 : Math.min(0.037, 0.09 * hold), Math.min(hold * 0.37, joined ? 0.063 : 0.158), t);
      const open = joined ? 1 : smooth(0.095, 0.46, u);
      const round = carry ? 0 : smooth(0.5, 0.94, u);
      const ee = tag ? smooth(0.57, 0.78, u) : 0;
      const pitch = start * (1 - rise) + (joined ? 0 : 2.2 * rise * (1 - open))
        - (carry ? 0 : tag ? 4.6 * smooth(0.32, 0.595, u) - 5.65 * ee + 1.7 * smooth(0.91, 1.03, u) : 5.8 * smooth(0.56, 1.04, u));
      const wobble = 0.24 * Math.sin(tau * ((5.4 + colour) * t + 0.41 * t * t))
        + 0.075 * Math.sin(tau * 11.9 * t) + 0.027 * Math.sin(tau * 23.4 * t);
      delta = tau * hz * 2 ** ((pitch + wobble) / 12) / sr;
      const f1 = (395 + 860 * open - 685 * round - 185 * ee) * tract;
      const f2 = (2450 - 610 * open - 695 * round + 1630 * ee) * tract;
      const f3 = (3450 - 280 * open + 420 * ee) * tract;
      for (let j = 0; j < count; j++) {
        const n = j + 1, f = n * delta * sr / tau;
        const a = (f - f1) / 290, b = (f - f2) / 330, c = (f - f3) / 450;
        const voice = 1.32 / (1 + a * a) + 1.06 / (1 + b * b) + 0.5 / (1 + c * c);
        const strength = j ? (0.11 + (0.11 + 1.56 * rise) * voice) / n ** (big ? 0.89 : 0.98) : (big ? 1.15 : 0.68) + 0.23 * voice;
        const target = strength * (1 - smooth(sr * 0.35, sr * 0.47, f));
        steps[j] = (target - amps[j]!) / block;
      }
    }
    phase = (phase + delta) % (2 * tau);
    const twice = 2 * Math.cos(phase);
    let sample = 0, prev = 0, cur = Math.sin(phase);
    for (let j = 0; j < count; j++) {
      amps[j] = amps[j]! + steps[j]!;
      sample += cur * amps[j]!;
      const next = twice * cur - prev;
      prev = cur; cur = next;
    }
    noise = (Math.imul(noise, 1664525) + 1013904223) | 0;
    air += (noise / 2147483648 - air) * 0.45;
    if (lower) sample = (1 - lower * 0.55) * sample + lower * (0.9 * Math.sin(phase / 2) + 0.29 * Math.sin(phase * 1.5));
    const bloom = joined ? 1 : 0.36 + 0.64 * smooth(0.075, 0.27, u);
    const airPulse = 1 + 0.43 * Math.sin(phase * 2) + 0.32 * Math.cos(phase);
    const accent = tag ? 1 - 0.52 * Math.exp(-(((u - 0.56) / 0.085) ** 2)) : 1;
    pcm[i] = (sample + air * airPulse * (0.027 + 0.058 * fade)) * onset * (1 - fade) * accent * bloom;
    peak = Math.max(peak, Math.abs(pcm[i]!));
  }
  const gain = 0.78 / Math.max(peak, 0.3);
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * gain;
  return pcm;
}

/** A quiet rolled growl, a sharp upward bark and a breath through the teeth.
 * A few resonances follow the jaw. The vocal pulses arrive slightly unevenly. */
function ruff(sr: number, seconds: number, seed: number): Float32Array {
  const duration = Math.max(0.19, Math.min(0.48, seconds));
  const pcm = new Float32Array(Math.ceil(sr * duration));
  const size = 0.91 + (seed % 11) * 0.018;
  const poles = ([[620, 140, 1], [1180, 210, 0.88], [2130, 360, 0.48], [3530, 580, 0.27]] as const)
    .map(([hz, bw, level]) => ({ hz: hz * size, r: Math.exp(-Math.PI * bw / sr), level, k: 0, x: 0, y: 0 }));
  let state = seed | 1, phase = 0, last = 0, drift = 0, peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr, u = t / duration;
    const open = smooth(0.31, 0.4, u) * (1 - smooth(0.44, 0.86, u));
    const growl = smooth(0, 0.105, u) * (1 - smooth(0.26, 0.34, u));
    const bark = smooth(0.305, 0.355, u) * (1 - smooth(0.45, 0.88, u));
    const breath = smooth(0.53, 0.79, u) * (1 - smooth(0.8, 1, u));
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    const noise = state / 2147483648;
    last += (noise - last) * 0.2;
    drift += (noise - drift) * 0.012;
    const trill = Math.sin(tau * (28 * t + 16 * t * t));
    const hz = (104 + 51 * u + 284 * open + 15 * trill + 375 * drift) * size;
    phase = (phase + Math.max(52, hz) / sr) % 1;
    const pulse = Math.exp(-phase * 14) - 0.071;
    const src = (0.31 * growl * (1 + 0.66 * trill) + bark) * (pulse + noise * 0.073 + last * 0.24);
    let sample = 0;
    for (const p of poles) {
      if (i % 24 === 0) p.k = 2 * p.r * Math.cos(tau * p.hz * (0.85 + 0.32 * open) / sr);
      const next = (1 - p.r) * src + p.k * p.x - p.r * p.r * p.y;
      sample += (next - p.y) * p.level;
      p.y = p.x; p.x = next;
    }
    pcm[i] = (sample + (noise - last) * (0.018 * breath + 0.009 * bark)) * (1 - smooth(0.92, 1, u));
    peak = Math.max(peak, Math.abs(pcm[i]!));
  }
  const gain = 0.78 / Math.max(peak, 0.01);
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * gain;
  return pcm;
}

/** A vowel is a set of resonant peaks. Interpolate the partials every millisecond,
 * keeping their phase continuous through the pitch bends. */
export function catPcm(kind: CatSound, sr: number, midi: number, seconds: number, seed: number, from?: number, carry = false): Float32Array {
  if (kind === 'ruff') return ruff(sr, seconds, seed);
  if (kind === 'meowee' || kind === 'kitten' || kind === 'meow') return clearCall(kind, sr, midi, seconds, seed, from, carry);
  const kitten = kind === 'dubKitten';
  const trill = kind === 'catTrill' || kind === 'mrrp';
  const choir = kind === 'catChoir', pluck = kind === 'catPluck';
  const tom = kind === 'tomcat', low = kind === 'purr' || tom;
  const chatter = kind === 'chatter';
  const pitch = midi + (kind === 'dubMeow' || kind === 'reply' ? -12 : 0);
  const hz = 440 * 2 ** ((pitch - 69) / 12);
  const hold = Math.max(0.048, Math.min(pluck ? 0.48 : 8, seconds));
  const tail = carry ? 0.031 : low ? 0.045 : choir ? 0.17 : from !== undefined ? 0.026 : 0.055;
  const pcm = new Float32Array(Math.ceil(sr * (hold + tail)));
  const block = Math.max(8, Math.round(sr / 800));
  const count = kind === 'purr' ? 0 : Math.max(2, Math.min(low ? 20 : 30, Math.floor(Math.min(6500, sr * 0.35) / hz)));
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
      const chirp = trill || chatter ? smooth(0.57, 0.99, u) : 0;
      const fall = carry || low || choir || pluck || trill || chatter ? 0 : smooth(0.69, 1.03, u);
      let bend = start * (1 - (joined ? smooth(0, Math.min(0.055, hold * 0.44), t) : m)) + (low || choir ? 0 : 1.2 * m * (1 - open)) + 4 * chirp - 3.7 * fall;
      if (kind === 'mrrp') bend += 2.6 * smooth(0.23, 0.72, u);
      if (kind === 'reply') bend -= 1.6 * Math.sin(Math.PI * Math.min(u, 1));
      const vibrato = Math.sin(tau * (5.6 * colour * t + 0.12 * t * t));
      bend += low ? 0 : (trill ? 0.53 * Math.sin(tau * 26 * t) : 0.23 * vibrato * smooth(0.04, 0.23, t));
      delta = tau * hz * 2 ** (bend / 12) / sr;
      const f1 = (330 + 280 * m + 540 * open - 560 * round) * tract;
      const f2 = (1550 + 1120 * m - 870 * open - 720 * round) * tract;
      const f3 = (3650 - 595 * open) * tract;
      for (let j = 0; j < count; j++) {
        const n = j + 1, f = n * delta * sr / tau;
        const r1 = (f - f1) / (choir ? 260 : 187);
        const r2 = (f - f2) / 228, r3 = (f - f3) / 352;
        const formants = 1.4 / (1 + r1 * r1) + 1.05 / (1 + r2 * r2) + 0.51 / (1 + r3 * r3);
        let a = (j ? 0.045 : 0.39) + formants * (0.15 + 0.85 * m);
        if (tom) a = (j ? 0.27 : 1.18) + formants * 0.84;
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
    let env = smooth(0, attack, t) * (1 - smooth(hold * 0.95, hold + tail, t));
    // The soft bass has one steady centre. Only its upper partials purr.
    if (kind === 'purr') {
      sample = 0.8 * sine + (0.21 + 0.33 * roll) * Math.sin(phase * 2)
        + (0.04 + 0.19 * roll) * Math.sin(phase * 3) + 0.056 * roll * last;
    } else if (tom) {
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
    }
    pcm[i] = (kind === 'purr' ? sample : Math.tanh(sample * (low ? 0.83 : 1.23))) * env;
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
