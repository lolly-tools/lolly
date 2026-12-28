// SPDX-License-Identifier: MPL-2.0
/** Pitched cat calls. The mouth and pitch move separately so the resonances
 * stay kitten-sized even when a melody descends. No recordings are needed. */
import { mulberry32 } from '../../../../engine/src/zzfx-compose.ts';
import { singWord } from './lofi-word.ts';
import { SUNG_TAG_SECONDS, type CatCall, type CatLead } from '../../../../engine/src/lofi-meow.ts';

export type CatSound = CatLead | CatCall | 'catChoir' | 'catPluck' | 'tomcat' | 'purr' | 'meowee' | 'dubKitten' | 'dubMeow' | 'ruff';
const tau = 2 * Math.PI;
// Distance in semitones from the held "ee" to the crest of the call.
const tagRise = 15;
function smooth(a: number, b: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** Drive a set of moving resonances with the same throat pulse and breath.
 * Each filter keeps ringing as the mouth opens and closes. */
function throat(sr: number, bands: number) {
  const past = new Float64Array(bands), prev = new Float64Array(bands);
  const a = new Float64Array(bands), b = new Float64Array(bands), amp = new Float64Array(bands);
  function tune(j: number, hz: number, width: number, gain: number): void {
    const r = Math.exp(-Math.PI * width / sr);
    a[j] = 2 * r * Math.cos(tau * Math.min(hz / sr, 0.46));
    b[j] = r * r;
    amp[j] = gain * (1 - b[j]!) * 0.5;
  }
  let last = 0, old = 0;
  function voice(x: number): number {
    const dx = x - old;
    old = last; last = x;
    let y = 0;
    for (let j = 0; j < bands; j++) {
      const z = a[j]! * prev[j]! - b[j]! * past[j]! + dx * amp[j]!;
      past[j] = prev[j]!; prev[j] = z;
      y += z;
    }
    return y;
  }
  return { tune, voice };
}

/** Early reflections give the call a little space. Fade the reflected
 * sound inside the note too, so it cannot ring over the next syllable. */
function level(pcm: Float32Array, gain: number, sr: number): Float32Array {
  const taps = [0.0024, 0.0038, 0.0059, 0.0081, 0.0103, 0.0118, 0.0154, 0.0173, 0.0225, 0.0268, 0.034, 0.041, 0.052, 0.059, 0.077, 0.096];
  const mix = [0.124, -0.162, 0.155, 0.114, 0.111, -0.115, -0.1, 0.087, 0.081, 0.077, -0.072, 0.062, -0.059, 0.055, 0.043, -0.031];
  for (let j = 0; j < taps.length; j++) {
    const lag = Math.round(taps[j]! * sr);
    for (let i = pcm.length - 1; i >= lag; i--) pcm[i] = pcm[i]! + mix[j]! * pcm[i - lag]!;
  }
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * (1 - smooth(pcm.length - 0.021 * sr, pcm.length - 1, i));
  let peak = 0;
  for (const v of pcm) peak = Math.max(peak, Math.abs(v));
  const g = gain / Math.max(peak, 1e-6);
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * g;
  return pcm;
}

/** Give a note a few different openings. A short mew starts high, a longer
 * one opens from a quiet hum. A slur takes the vowel straight to the next note. */
function clearCall(kind: CatLead | 'meowee' | 'mrrp' | 'chatter' | 'reply', sr: number, midi: number, seconds: number, seed: number, from?: number, carry = false): Float32Array {
  const tag = kind === 'meowee', kitten = kind === 'kitten' || tag, adult = kind === 'meow', joined = from !== undefined;
  const chirp = kind === 'mrrp', trill = kind === 'catTrill', chatter = kind === 'chatter', reply = kind === 'reply';
  const hold = Math.max(0.05, Math.min(8, seconds)), release = carry ? 0.014 : 0.052;
  const pcm = new Float32Array(Math.ceil(sr * (hold + release)));
  const shade = (seed >>> 0) % 113 / 112;
  const squeak = kind === 'kitten' && shade < 0.33;
  const lift = tag ? tagRise : kitten ? 12 : reply ? -12 : 0;
  const hz = 440 * 2 ** ((midi + lift - 69) / 12);
  const onset = squeak ? 0.058 : tag ? 0.121 : 0.121 + 0.016 * shade;
  const hum = joined ? 0 : Math.min(onset, hold * (chirp ? 0.4 : chatter ? 0.09 : squeak ? 0.16 : 0.273));
  const vowel = hold - hum;
  const start = joined ? Math.max(-9, Math.min(9, from - midi)) : 0;
  const nasal = Math.min(hz * 0.81, adult ? 253 : 298 + 19 * shade);
  const block = Math.max(4, Math.round(sr / 1400));
  // At the top of the keyboard a bare octave sounds like a whistle. Let
  // the throat pulse at half speed and sing the written note on its second
  // harmonic. Fade the lower register in over the highest few notes.
  const upper = kind === 'kitten' ? smooth(1040, 1530, hz) : 0;
  const attack = joined ? 0.009 : kitten ? Math.min(0.073, hold * 0.22) : Math.min(0.045, hold * 0.17);
  const fade = carry ? hold - 0.009 : hold * (squeak ? 0.963 : tag ? 0.892 : kitten ? 0.733 : 0.777);
  const humLevel = adult ? 0.677 : squeak ? 0.05 : tag ? 0.471 : kitten ? 0.432 : 0.48;
  const taper = (frequency: number): number => 1 - smooth(0.31 * sr, 0.462 * sr, frequency);
  const amp = new Float64Array(8), ramp = new Float64Array(8), part = new Float64Array(8);
  const nose = kitten ? [0.99, 0.235, 0.138, 0.045, 0.022] : [0.99, 0.151, 0.063, 0.023, 0.008];
  let state = seed | 1;
  function rand(): number {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return state / 2147483648;
  }
  let half = 1, subGain = 0, thirdGain = 0, fifthGain = 0;
  let phase = 0, drift = 0, delta = 0, slide = 0, pitchNoise = 0, pulse = 1, jitter = 0;
  let mouth = 0, envelope = 0, target = 0, air = 0, rough = 0, low = 0, last = 0;
  const offsets = [0, 0.29, 1.92, -0.91, 0.32, 2.81, 1.1, -1.7];
  const re = offsets.map(a => Math.cos(a + 0.24 * shade)), im = offsets.map(a => Math.sin(a + 0.24 * shade));
  const smoothRate = 1 - Math.exp(-tau * 175 / sr);
  const airRate = 1 - Math.exp(-tau * 4600 / sr);
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr;
    if (i % block === 0) {
      const u = Math.max(0, (t - hum) / vowel);
      // The quiet M and the open vowel don't move in lockstep. In a
      // short kitten cry the pitch jumps just before the mouth opens.
      const rise = joined ? smooth(0, Math.min(0.056, hold * 0.33), t)
        : squeak ? smooth(0.55 * hum, hum + Math.min(vowel * 0.037, 0.018), t)
        : kitten ? smooth(0.78 * hum, hum + Math.min(vowel * 0.232, 0.151), t)
        : smooth(0.652 * hum, hum + Math.min(vowel * 0.314, 0.156), t);
      mouth = joined ? 1 : squeak ? smooth(1.12 * hum, hum + Math.min(vowel * 0.063, 0.074), t)
        : smooth(hum * 0.924, hum + Math.min(vowel * 0.192, 0.069), t);
      const wide = joined ? 1 : kitten ? smooth(0.02, tag ? 0.36 : 0.263 + 0.21 * shade, u)
        : smooth(0.041, 0.305 + 0.247 * shade, u);
      const round = carry || chirp ? 0 : tag ? smooth(0.31, 0.76, u)
        : kitten ? smooth(0.431 + 0.057 * shade, 0.826, u) : smooth(0.403 + 0.053 * shade, 0.919, u);
      const roll = Math.sin(tau * ((22 + 5 * shade) * t + 5.4 * t * t));
      const close = carry ? 0 : tag ? smooth(0.331, 0.756, u) : smooth(squeak ? 0.4 : kitten ? 0.745 : 0.621, 1.036, u);
      const drop = chirp || trill ? -3.5 * smooth(0.5, 0.91, u)
        : squeak ? 2.35 * close - 1.65 * smooth(0.9, 1.008, u)
        : (tag ? tagRise : kitten ? 2.55 + 1.66 * shade : 1.99 + 2.92 * shade) * close;
      drift += (rand() - drift) * 0.054;
      pitchNoise += (rand() - pitchNoise) * 0.2;
      const bend = (joined ? start * (1 - rise) : squeak ? 2.59 * (1 - smooth(0, 0.106, u)) - 1.22 * (1 - wide)
        : kitten ? -0.78 * (1 - wide) - 1.6 * (1 - smooth(0, hum, t)) : -0.65 * (1 - wide)) - drop + (trill || chirp ? 0.68 * roll : 0);
      const wave = 0.087 * Math.sin(tau * (5.5 + 0.82 * shade) * t) + 0.44 * drift + 0.16 * pitchNoise;
      const pitch = (joined ? hz : nasal * (1 - rise) + hz * rise) * 2 ** ((bend + wave) / 12);
      if (!i) delta = tau * pitch / sr;
      slide = (tau * pitch / sr - delta) / block;
      const high = kitten ? smooth(760, 1200, pitch) : smooth(798, 1270, pitch);
      const airy = Math.sin(Math.PI * mouth);
      rough = kitten ? 0.011 + 0.111 * airy + 0.047 * close
        : (trill || chirp ? 0.12 : reply ? 0.32 : 0.018) + 0.154 * airy + 0.102 * close;
      const accent = chatter ? (0.5 + 0.5 * Math.sin(tau * (3 * u + 0.1))) ** 3
        : chirp || trill ? 0.63 + 0.37 * roll : 1;
      const weight = squeak ? 0.82 + 0.79 * (1 - wide) - 0.17 * round
        : kitten ? 0.38 + 0.642 * wide - (tag ? 0.188 : 0.23) * round : 0.54 + 0.53 * wide - 0.31 * round;
      target = (humLevel * (1 - mouth) + mouth * weight) * accent;
      if (kitten && !joined) target *= 0.55 + 0.45 * smooth(0, hum, t);
      // The narrow opening favours high partials. As the mouth rounds, the
      // strongest harmonic moves down through the third to the second.
      const narrow = 1 - round, front = 1 - wide;
      if (kitten) {
        part[0] = squeak ? 0.35 + 0.9 * wide : 0.38 + 0.45 * close;
        part[1] = squeak ? 1.51 - 0.97 * wide - 0.37 * round : 0.36 + 0.95 * round - 0.47 * close;
        part[2] = squeak ? 0.27 * narrow : (0.6 + 0.61 * wide) * (1 - smooth(0.38, 0.98, round));
        part[3] = (1.21 - 0.22 * wide) * narrow * narrow;
        part[4] = (0.26 + 0.96 * front) * narrow * narrow;
        part[5] = (0.17 + 0.75 * front) * narrow;
        part[6] = 0.51 * front * narrow;
        part[7] = 0.14 * narrow;
      } else {
        part[0] = adult ? 1.1 : reply ? 0.39 : 0.49 + 0.45 * round;
        part[1] = 0.39 + 0.78 * round - 0.38 * close;
        part[2] = (0.729 + 0.51 * wide) * (1 - smooth(0.17, 0.87, round));
        part[3] = ((reply ? 1.6 : 0.89) + 0.1 * wide) * narrow * narrow;
        part[4] = ((reply ? 1.1 : 0.36) + 0.67 * front) * narrow * narrow;
        part[5] = (0.15 + 0.44 * front) * narrow;
        part[6] = 0.16 * front * narrow;
        part[7] = 0.084 * narrow;
      }
      let energy = 0;
      for (let j = 0; j < part.length; j++) {
        const f = (j + 1) * pitch;
        const colour = kitten ? 1 - 0.95 * smooth(3130, 5400, f) : 1 - 0.924 * smooth(3240, 5560, f);
        const dim = colour * (squeak ? 1 : j ? 1 - 0.798 * high : 1 + 1.49 * high);
        const gain = (nose[j] ?? 0) * (1 - mouth) + mouth * part[j]! * dim * (squeak && j > 2 ? 0.27 : 1);
        part[j] = gain * taper(f);
        energy += part[j]! ** 2;
      }
      if (upper > 0) {
        // Round off the bright overtones on the way out. Apply the same
        // Nyquist taper as the main voice, including at preview rates.
        const depth = upper * mouth;
        subGain = depth * 0.717 * taper(pitch / 2);
        thirdGain = depth * (0.868 - 0.39 * round) * taper(pitch * 1.5);
        fifthGain = depth * 0.294 * narrow * taper(pitch * 2.5);
      }
      const scale = 1 / Math.sqrt(Math.max(0.1, energy));
      for (let j = 0; j < amp.length; j++) ramp[j] = (part[j]! * scale - amp[j]!) / block;
    }
    delta += slide;
    phase += delta * (1 + jitter);
    if (phase >= tau) {
      phase -= tau;
      half = -half;
      jitter = rand() * (kitten ? 0.005 + rough * 0.147 : 0.006 + rough * 0.26);
      pulse = 1 + rand() * ((kitten ? 0.033 : 0.041) + rough);
    }
    const sin = Math.sin(phase), cos = Math.cos(phase);
    let a = sin, b = cos, y = 0;
    for (let j = 0; j < amp.length; j++) {
      amp[j] = amp[j]! + ramp[j]!;
      y += (a * re[j]! + b * im[j]!) * amp[j]!;
      const next = a * cos + b * sin;
      b = b * cos - a * sin;
      a = next;
    }
    if (upper > 0) {
      const sub = half * Math.sin(phase / 2);
      const third = sub * (1 + 2 * cos);
      const fifth = 2 * cos * third - sub;
      y += sub * subGain + third * thirdGain + fifth * fifthGain;
    }
    const white = rand();
    air += (white - air) * airRate;
    low += (air - low) * 0.16;
    const breath = (air - low) * (0.004 + (kitten ? 0.061 : 0.047) * mouth + 0.275 * rough);
    envelope += (target - envelope) * smoothRate;
    const on = smooth(0, attack, t);
    const off = 1 - smooth(fade, hold + release, t);
    last += ((pulse * y + breath) * envelope - last) * airRate;
    pcm[i] = last * on * off;
  }
  return level(pcm, 0.69, sr);
}

/** Sing through the ow into the same sustained vowel as Lolly. Match the
 * levels on the held vowel and leave its pitch, vibrato and release intact. */
function meowee(sr: number, midi: number, seed: number): Float32Array {
  const n = Math.ceil(sr * SUNG_TAG_SECONDS);
  const word: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)];
  const rand = mulberry32(seed);
  singWord(word, sr, midi, 1.14 + 0.064 * rand(), rand);
  const call = clearCall('meowee', sr, midi, 0.458, seed);
  const out = word[0];
  let top = 0;
  for (let i = Math.round(sr * 0.35); i < out.length; i++) top = Math.max(top, Math.abs(out[i]!));
  const scale = 0.38 / Math.max(top, 1e-6);
  // Start the blend where the two voices crest together. Both are on
  // the same pitch by then and the sung "ee" is left alone after it.
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const period = Math.min(Math.round(sr * 0.01), Math.ceil(sr / hz));
  const stride = Math.max(1, Math.floor(sr / 12000));
  const start = Math.round(sr * 0.385);
  const end = Math.round(sr * 0.428);
  let lag = 0, best = -Infinity;
  for (let d = 0; d <= period; d += stride) {
    let sum = 0;
    for (let i = start; i < end; i += stride) sum += call[i - d]! * out[i]!;
    if (sum > best) { best = sum; lag = d; }
  }
  for (let i = 0; i < out.length; i++) {
    const k = smooth(start, end, i);
    out[i] = (call[i - lag] ?? 0) * (1 - k) + out[i]! * scale * k;
  }
  return out;
}

/** The rumble, the air released as the jaws part, then a short voiced bark.
 * Timing varies with each take. The growl stays well below the bark. */
function ruff(sr: number, seconds: number, seed: number): Float32Array {
  const duration = Math.max(0.19, Math.min(0.48, seconds));
  const pcm = new Float32Array(Math.ceil(sr * duration));
  const { tune, voice } = throat(sr, 5);
  const size = 0.845 + ((seed >>> 0) % 11) * 0.018;
  const call = (seed >>> 0) % 113 / 112;
  let state = seed | 1, phase = 0, air = 0, body = 0, jitter = 0, power = 1, beat = 1;
  function rand(): number {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return state / 2147483648;
  }
  const block = Math.max(4, Math.round(sr / 1800));
  let hz = 0, noise = 0, strength = 0, rough = 0, push = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr, u = i / pcm.length + (call - 0.5) * 0.16 * Math.sin(Math.PI * i / pcm.length);
    if (i % block === 0) {
      const bark = smooth(0.31, 0.343, u) * (1 - smooth(0.392 + 0.022 * call, 0.755, u));
      const jaw = smooth(0.294, 0.322, u) * (1 - smooth(0.366, 0.616, u));
      const roll = smooth(0, 0.135, u) * (1 - smooth(0.232, 0.341, u));
      const breath = smooth(0.42, 0.515, u) * (1 - smooth(0.576, 0.882, u));
      const crack = smooth(0.286, 0.305, u) * (1 - smooth(0.312, 0.389, u));
      const teeth = 1 + 0.018 * rand();
      hz = size * (112 + 90 * u + (307 + 99 * call) * smooth(0.293, 0.346, u) * (1 - smooth(0.373 + 0.041 * call, 0.633, u)) + 15 * rand());
      const growl = (0.52 + 0.48 * Math.sin(tau * (23 * t + 37 * t * t))) * roll;
      rough = 0.592 - (0.437 - 0.038 * call) * jaw;
      strength = 0.255 * growl + bark;
      noise = 0.024 * growl + 0.089 * crack + 0.042 * bark + 0.035 * breath;
      tune(0, (319 + 146 * jaw) * size, 304, 0.61);
      tune(1, (546 + 325 * jaw) * size * teeth, 325, 1.1);
      tune(2, (1010 + 491 * jaw) * size * teeth, 400, 0.91);
      tune(3, (1872 + 699 * jaw) * size * teeth, 465, 0.883);
      tune(4, (3110 + 340 * jaw) * size, 870, 0.61);
    }
    phase += hz * (1 + jitter) / sr;
    if (phase >= 1) {
      phase -= 1;
      beat = -beat;
      jitter = rand() * rough * 0.5 + 0.031 * beat;
      power = 1 + beat * rough + rand() * 0.125;
    }
    const white = rand();
    air += (white - air) * 0.38;
    const pulse = Math.exp(-(((phase - 0.39) * 15) ** 2)) - 0.118;
    push += (strength - push) * 0.041;
    const y = voice(push * power * pulse + (white + 0.74 * air) * noise);
    body += (y - body) * 0.53;
    pcm[i] = body * smooth(0, 0.016, t) * (1 - smooth(0.83, 1, u));
  }
  // Reflections of the burst decay into the final puff of air.
  const echo = new Float32Array(pcm.length);
  for (const delay of [0.0167, 0.01337, 0.0231, 0.0307, 0.0419, 0.0581, 0.073]) {
    const lag = Math.round(sr * delay);
    let last = 0;
    for (let i = lag; i < pcm.length; i++) {
      last += (pcm[i - lag]! - last) * 0.32;
      echo[i] = echo[i]! + 0.165 * last;
    }
  }
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! + echo[i]!;
  return level(pcm, 0.66, sr);
}

/** A vowel is a set of resonant peaks. Interpolate the partials every millisecond,
 * keeping their phase continuous through the pitch bends. */
export function catPcm(kind: CatSound, sr: number, midi: number, seconds: number, seed: number, from?: number, carry = false): Float32Array {
  if (kind === 'ruff') return ruff(sr, seconds, seed);
  if (kind === 'meowee') return meowee(sr, midi, seed);
  if (kind === 'kitten' || kind === 'meow' || kind === 'mrrp' || kind === 'reply' || kind === 'catTrill' || kind === 'chatter') return clearCall(kind, sr, midi, seconds, seed, from, carry);
  const kitten = kind === 'dubKitten';
  const dub = kitten || kind === 'dubMeow';
  const choir = kind === 'catChoir', pluck = kind === 'catPluck';
  const tom = kind === 'tomcat', low = kind === 'purr' || tom;
  const pitch = midi + (kind === 'dubMeow' ? -12 : 0);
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
  const joined = from !== undefined && !low && !pluck;
  const start = joined ? Math.max(-7, Math.min(7, from - midi)) : low ? 0.8 : choir ? -0.7 : -3.8;
  const attack = Math.min(hold * 0.36, joined || low || pluck ? 0.006 : choir ? 0.073 : 0.021);
  let delta = 0, glide = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sr, u = t / hold;
    if (i % block === 0) {
      const m = joined ? 1 : smooth(0.048, Math.min(0.33, 0.124 / hold + 0.05), u);
      const open = joined ? 1 : smooth(0.09, 0.42, u);
      const round = carry ? 0 : smooth(0.44, 0.85, u);
      const fall = carry || low || choir || pluck ? 0 : smooth(0.69, 1.03, u);
      let bend = start * (1 - (joined ? smooth(0, Math.min(0.055, hold * 0.44), t) : m)) + (low || choir ? 0 : 1.2 * m * (1 - open)) - 3.7 * fall;
      const vibrato = Math.sin(tau * (5.6 * colour * t + 0.12 * t * t));
      bend += low ? 0 : 0.23 * vibrato * smooth(0.04, 0.23, t);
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
