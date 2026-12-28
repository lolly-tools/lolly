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

/** Hold the lips closed for the M, then slide from the nasal hum into the
 * open vowel. A slur joins vowels directly, even across several pitches. */
function clearCall(kind: 'meowee' | 'kitten' | 'meow', sr: number, midi: number, seconds: number, seed: number, from?: number, carry = false): Float32Array {
  const tag = kind === 'meowee', big = kind === 'meow', joined = from !== undefined;
  const lift = tag ? 19 : big ? 0 : 12;
  const hz = 440 * 2 ** ((midi + lift - 69) / 12);
  const hold = Math.max(0.05, Math.min(8, seconds));
  const release = carry ? 0.013 : tag ? 0.064 : 0.039;
  const pcm = new Float32Array(Math.ceil(sr * (hold + release)));
  const colour = (seed >>> 0) % 113 / 112;
  const tract = (big ? 0.78 : 1.08) * (0.975 + colour * 0.05);
  const hum = joined ? 0 : Math.min(tag ? 0.186 : 0.154, hold * 0.262);
  const vowel = hold - hum;
  const start = joined ? Math.max(-9, Math.min(9, from - midi)) : 0;
  const nasal = Math.min(hz * 0.85, big ? 230 : 285 + 31 * colour + 100 * smooth(670, 1420, hz));
  const lowOctave = smooth(1080, 1770, hz);
  const block = Math.max(4, Math.round(sr / 1200));
  const count = 12;
  // The nose carries the fundamental, with a notch near the third harmonic.
  const nasalGain = [0.77, 0.21, 0.026, 0.106, 0.067, 0.022, 0.006, 0.014];
  const tilt = Float64Array.from({ length: count }, (_, j) => (j + 1) ** -1.06);
  const amps = new Float64Array(count), steps = new Float64Array(count);
  let phase = 0, delta = 0, glide = 0, peak = 0, noise = seed | 1, air = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr, u = Math.max(0, (t - hum) / vowel);
    const onset = smooth(0, joined ? 0.008 : Math.min(0.04, hold * 0.18), t);
    const lip = joined ? 1 : 1 - 0.38 * Math.exp(-(((t / hum - 0.88) / 0.15) ** 2));
    const fade = smooth(carry ? hold - 0.01 : hold * 0.8, hold + release, t);
    const mouth = joined ? 1 : smooth(hum * 0.84, hum + Math.min(vowel * 0.16, 0.052), t);
    if (i % block === 0) {
      const rise = joined ? smooth(0, Math.min(0.05, hold * 0.35), t)
        : smooth(hum * 0.84, hum + Math.min(vowel * 0.32, 0.121), t);
      const open = joined ? 1 : smooth(0.06, 0.41, u);
      const round = carry ? 0 : smooth(0.46, 0.93, u);
      const ee = tag ? smooth(0.56, 0.79, u) : 0;
      const fall = carry ? 0 : tag ? 4.3 * smooth(0.26, 0.57, u) - 5.2 * ee + 1.5 * smooth(0.9, 1.04, u) : 5.2 * smooth(0.55, 1.04, u);
      const wobble = 0.24 * Math.sin(tau * ((5.3 + colour) * t + 0.41 * t * t)) + 0.066 * Math.sin(tau * 11.9 * t) + 0.028 * Math.sin(tau * 26.4 * t);
      const bend = (joined ? start * (1 - rise) : 1.15 * rise * (1 - open)) - fall + wobble;
      const humHz = joined ? hz : nasal * (0.96 + 0.04 * smooth(0, hum, t) + 0.013 * Math.sin(35 * t));
      const targetHz = (humHz + rise * (hz - humHz)) * 2 ** (bend / 12);
      if (!i) delta = tau * targetHz / sr;
      glide = (tau * targetHz / sr - delta) / block;
      const f1 = (340 + 890 * open - 695 * round - 180 * ee) * tract;
      const f2 = (2510 - 735 * open - 680 * round + 1640 * ee) * tract;
      const f3 = (3400 - 280 * open + 420 * ee) * tract;
      for (let j = 0; j < count; j++) {
        const n = j + 1, f = n * targetHz;
        const a = (f - f1) / 310, b = (f - f2) / 330, c = (f - f3) / 490;
        const voice = 1.15 / (1 + a * a) + 1.03 / (1 + b * b) + 0.32 / (1 + c * c);
        const sung = j ? (0.08 + 1.31 * voice) * tilt[j]! : (big ? 0.99 : 0.81) + 0.21 * voice;
        const closed = nasalGain[j] ?? 0;
        const target = (closed + (sung - closed) * mouth) * (1 - smooth(0.31 * sr, 0.465 * sr, f));
        steps[j] = (target - amps[j]!) / block;
      }
    }
    delta += glide;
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
    air += (noise / 2147483648 - air) * 0.21;
    if (lowOctave) {
      const mix = lowOctave * mouth;
      sample = sample * (1 - 0.53 * mix) + 0.79 * mix * Math.sin(phase / 2);
    }
    const accent = tag ? 1 - 0.48 * Math.exp(-(((u - 0.555) / 0.084) ** 2)) : 1;
    pcm[i] = (sample + air * mouth * (0.033 + 0.058 * fade)) * onset * lip * (1 - fade) * accent;
    peak = Math.max(peak, Math.abs(pcm[i]!));
  }
  const gain = 0.69 / Math.max(peak, 0.3);
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * gain;
  return pcm;
}

/** A rolled R, a pitched bark and a breathy F. Use a continuous voice
 * through the roll and the jump in pitch so the edges stay round. */
function ruff(sr: number, seconds: number, seed: number): Float32Array {
  const duration = Math.max(0.19, Math.min(0.48, seconds));
  const pcm = new Float32Array(Math.ceil(sr * duration));
  const size = 0.936 + ((seed >>> 0) % 11) * 0.012;
  const tilt = Float64Array.from({ length: 14 }, (_, j) => (j + 1) ** -0.62);
  const breathRate = 1 - Math.exp(-tau * 3600 / sr);
  let state = seed | 1, phase = 0, air = 0, low = 0, breathBand = 0, peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr, u = t / duration;
    const open = smooth(0.284, 0.398, u) * (1 - smooth(0.444, 0.812, u));
    const growl = smooth(0, 0.11, u) * (1 - smooth(0.23, 0.365, u));
    const bark = smooth(0.302, 0.369, u) * (1 - smooth(0.44, 0.804, u));
    const breath = smooth(0.528, 0.704, u) * (1 - smooth(0.736, 1, u));
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    air += (state / 2147483648 - air) * 0.345;
    low += (air - low) * 0.11;
    breathBand += (air - low - breathBand) * breathRate;
    const roll = Math.sin(tau * (28 * t + 15 * t * t));
    const hz = (125 + 35 * u + 240 * open + (5 + 4 * growl) * roll + 4 * Math.sin(121 * t) + 35 * low) * size;
    phase = (phase + tau * hz / sr) % (2 * tau);
    const twice = 2 * Math.cos(phase);
    let voice = 0, prev = 0, cur = Math.sin(phase);
    for (let n = 1; n <= 14; n++) {
      const f = hz * n;
      const a = (f - (480 + 185 * open) * size) / 190;
      const b = (f - (910 + 395 * open) * size) / 255;
      const c = (f - (1830 + 400 * open) * size) / 380;
      const throat = 1.1 / (1 + a * a) + 0.87 / (1 + b * b) + 0.55 / (1 + c * c);
      voice += cur * ((n === 1 ? 0.262 : 0.02) + throat) * tilt[n - 1]! * (1 - smooth(0.36 * sr, 0.46 * sr, f));
      const next = twice * cur - prev;
      prev = cur; cur = next;
    }
    const amp = 0.216 * growl * (1 + 0.60 * roll) + bark;
    pcm[i] = amp * (voice + 0.18 * low + 0.105 * Math.sin(phase * 0.5)) + breathBand * (0.20 * breath + 0.066 * bark);
    peak = Math.max(peak, Math.abs(pcm[i]!));
  }
  const gain = 0.66 / Math.max(peak, 0.01);
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * gain;
  return pcm;
}

/** A vowel is a set of resonant peaks. Interpolate the partials every millisecond,
 * keeping their phase continuous through the pitch bends. */
export function catPcm(kind: CatSound, sr: number, midi: number, seconds: number, seed: number, from?: number, carry = false): Float32Array {
  if (kind === 'ruff') return ruff(sr, seconds, seed);
  if (kind === 'meowee' || kind === 'kitten' || kind === 'meow') return clearCall(kind, sr, midi, seconds, seed, from, carry);
  const kitten = kind === 'dubKitten';
  const dub = kitten || kind === 'dubMeow';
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
  let delta = 0, glide = 0;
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
      const targetDelta = tau * hz * 2 ** (bend / 12) / sr;
      if (!i || dub) delta = targetDelta;
      glide = (targetDelta - delta) / block;
      const f1 = (330 + 280 * m + 540 * open - 560 * round) * tract;
      const f2 = (1550 + 1120 * m - 870 * open - 720 * round) * tract;
      const f3 = (3650 - 595 * open) * tract;
      for (let j = 0; j < count; j++) {
        const n = j + 1, f = n * targetDelta * sr / tau;
        const r1 = (f - f1) / (choir ? 260 : 187);
        const r2 = (f - f2) / 228, r3 = (f - f3) / 352;
        const formants = 1.4 / (1 + r1 * r1) + 1.05 / (1 + r2 * r2) + 0.51 / (1 + r3 * r3);
        let a = (j ? 0.045 : 0.39) + formants * (0.15 + 0.85 * m);
        if (tom) a = (j ? 0.27 : 1.18) + formants * 0.84;
        if (pluck) a += j === 2 ? 0.56 : 0.1;
        const tilt = dub ? 0.76 : choir ? 1.42 : tom ? 1.06 : 1.26;
        const target = f > sr * 0.46 ? 0 : (a + (!dub && !j ? 0.29 : 0)) / n ** tilt;
        step[j] = (target - amp[j]!) / block;
      }
    }
    delta += glide;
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
      sample = sine * 0.54 + (sample - sine * 0.48 + 0.071 * last) * (0.29 + 0.88 * roll);
      env *= 0.72 + 0.28 * Math.exp(-8 * t);
    } else if (kind === 'hiss') {
      sample = air * (0.6 + 0.4 * Math.sin(tau * 3 * t));
      env *= 1 - smooth(0.2, 1, u);
    } else {
      sample += (air * 0.012 + last * 0.052) * (1 + 0.6 * Math.sin(phase)) * (dub ? 1 : 0.32);
      if (trill) env *= 0.70 + 0.30 * roll;
      if (chatter) env *= (0.5 + 0.5 * Math.sin(tau * (3 * u + 0.1))) ** 3;
      if (pluck) env *= Math.exp(-8 * t);
    }
    pcm[i] = (dub ? Math.tanh(sample * 1.23) : sample) * env;
    peak = Math.max(peak, Math.abs(pcm[i]!));
  }
  const normal = (dub || low ? 0.78 : 0.65) / Math.max(0.2, peak);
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
