// SPDX-License-Identifier: MPL-2.0
/**
 * Modern electronic synthesis palette inspired by contemporary vocal-led electronic
 * records: lush rhythmic chord stacks, intimate felt studio pianos, glassy FM plucks,
 * robotic 4-band formant vocoders, snappy FM pluck basses, and sculpted drop basses.
 *
 * Pure Web Audio synthesis with zero sampled audio. Engineered for wide stereo imaging
 * above 300 Hz, rock-solid mono sub fundamentals below 120 Hz, and open uncompressed
 * studio air above 9 kHz.
 */
import { EPS, drivenBy, mtof, noiseAt, osc, type Tone, type VoiceKit } from './lofi-voices.ts';

import { chop, chopMod, CHOP_SLIDE, CHOP_PLAIN, CHOP_SCOOP } from './lofi-chop.ts';

export const MODERN_KEYS = new Set<string>(['pumpStack', 'modernPiano']);
export const MODERN_LEADS = new Set<string>(['crystalPluck', 'vocoderLead', 'smoothVocal', 'airVocal']);
export const MODERN_BASSES = new Set<string>(['fmPluck', 'dropBass']);

/** Pan helper that safely bypasses stereo panning on minimal mock AudioContexts. */
function maybePan(ctx: BaseAudioContext, dest: AudioNode, pan: number): AudioNode {
  if (typeof ctx.createStereoPanner !== 'function' || Math.abs(pan) < 0.01) return dest;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

/**
 * Wide rhythmic chord stack (`pumpStack`):
 * Five detuned stereo saws + warm sub-octave triangle sculpted by a smooth low-pass
 * filter envelope and a built-in beat-synced sidechain swell so chords breathe with
 * the kick instead of sitting flat like a static pad.
 */
export function pumpStack(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  midi: number,
  vel: number,
  len: number,
  spb: number,
): void {
  const { ctx } = k;
  const f = mtof(midi);
  const dur = Math.max(0.08, len);
  const rel = Math.min(0.24, Math.max(0.06, dur * 0.25));
  const stopAt = t + dur + rel + 0.04;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.1;
  const openHz = Math.min(8200, Math.max(1600, f * 9.5 + 1400 * vel));
  lp.frequency.setValueAtTime(Math.max(420, openHz * 0.35), t);
  lp.frequency.exponentialRampToValueAtTime(openHz, t + Math.min(0.08, dur * 0.3));
  lp.frequency.exponentialRampToValueAtTime(Math.max(680, openHz * 0.52), t + dur);

  // Subtle top air shelf for wide modern gloss above 9.5 kHz.
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 9500;
  air.gain.value = 2.4;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(EPS, t);
  amp.gain.linearRampToValueAtTime(0.14 * vel, t + 0.012);
  // Built-in tempo-locked swell inside held chords so pads dance naturally with the beat.
  if (dur > spb * 0.9 && spb > 0.2) {
    const step = spb;
    for (let beatAt = step * 0.9; beatAt < dur - 0.05; beatAt += step) {
      const dipAt = t + beatAt;
      amp.gain.setTargetAtTime(0.04 * vel, dipAt, 0.008);
      amp.gain.setTargetAtTime(0.14 * vel, dipAt + step * 0.14, step * 0.18);
    }
  }
  amp.gain.setTargetAtTime(EPS, t + dur, rel * 0.38);

  lp.connect(air).connect(amp).connect(out);

  const voices: ReadonlyArray<readonly [number, number, number]> = [
    [-16, -0.78, 0.2],
    [-7, -0.36, 0.26],
    [0, 0, 0.32],
    [7, 0.36, 0.26],
    [16, 0.78, 0.2],
  ];
  for (const [cents, pan, lvl] of voices) {
    const o = osc(k, 'sawtooth', f * 2 ** (cents / 1200), t, stopAt);
    const g = ctx.createGain();
    g.gain.value = lvl;
    o.connect(g).connect(maybePan(ctx, lp, pan));
  }
  // Gentle octave-down triangle warmth under low chord roots only.
  if (midi <= 64) {
    const warm = osc(k, 'triangle', f * 0.5, t, stopAt);
    const wg = ctx.createGain();
    wg.gain.value = 0.22;
    warm.connect(wg).connect(lp);
  }
}

/**
 * Intimate studio felt piano (`modernPiano`):
 * Warm pitched fundamental + soft woody hammer partials + gentle velocity-sensitive
 * low-pass decay and natural stereo keyboard spread (low keys slightly left, high right).
 */
export function modernPiano(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  midi: number,
  vel: number,
  len: number,
): void {
  const { ctx } = k;
  const f = mtof(midi);
  const decay = Math.max(0.45, Math.min(2.8, len * 1.15 + 0.55));
  const stopAt = t + decay + 0.08;
  const pan = Math.max(-0.55, Math.min(0.55, (midi - 62) * 0.032));
  const dest = maybePan(ctx, out, pan);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.65;
  const brightHz = Math.min(6200, Math.max(950, f * (2.6 + 4.8 * vel)));
  lp.frequency.setValueAtTime(brightHz, t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(380, f * 1.4), t + decay * 0.72);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(EPS, t);
  amp.gain.linearRampToValueAtTime(0.32 * vel, t + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.11 * vel, t + Math.min(0.38, decay * 0.32));
  amp.gain.exponentialRampToValueAtTime(EPS, t + decay);
  lp.connect(amp).connect(dest);

  // Softly inharmonic piano partials for acoustic realism.
  const partials: ReadonlyArray<readonly [number, number]> = [
    [1.0, 0.72],
    [2.001, 0.24 * (0.6 + 0.4 * vel)],
    [3.004, 0.09 * vel],
    [4.01, 0.035 * vel],
  ];
  for (const [ratio, lvl] of partials) {
    const o = osc(k, ratio === 1 ? 'triangle' : 'sine', f * ratio, t, stopAt);
    const g = ctx.createGain();
    g.gain.value = lvl;
    o.connect(g).connect(lp);
  }
  // Subtle felt hammer thump.
  const hammerBp = ctx.createBiquadFilter();
  hammerBp.type = 'bandpass';
  hammerBp.frequency.value = Math.min(1800, f * 2.5 + 320);
  hammerBp.Q.value = 1.4;
  const hg = ctx.createGain();
  hg.gain.setValueAtTime(0.08 * vel * vel, t);
  hg.gain.exponentialRampToValueAtTime(EPS, t + 0.018);
  noiseAt(k, t, 0.025).connect(hammerBp).connect(hg).connect(dest);
}

/**
 * Glassy modern FM pluck lead (`crystalPluck`):
 * Shimmering 2-op FM bell-pluck transient + clean sine body + subtle stereo chorus
 * double + bright studio air above 9.5 kHz. Replaces retro chip/guitar leads.
 */
export function crystalPluck(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  midi: number,
  vel: number,
  len: number,
): void {
  const { ctx } = k;
  const f = mtof(midi);
  const decay = Math.max(0.18, Math.min(0.95, len * 0.9 + 0.16));
  const stopAt = t + decay + 0.06;

  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 9200;
  air.gain.value = 2.8;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.85;
  lp.frequency.setValueAtTime(Math.min(12000, f * 12), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(1200, f * 2.8), t + decay * 0.65);

  const env = ctx.createGain();
  env.gain.setValueAtTime(EPS, t);
  env.gain.linearRampToValueAtTime(0.28 * vel, t + 0.003);
  env.gain.exponentialRampToValueAtTime(0.09 * vel, t + Math.min(0.14, decay * 0.4));
  env.gain.exponentialRampToValueAtTime(EPS, t + decay);
  lp.connect(air).connect(env).connect(out);

  // Two slightly detuned stereo carriers for silky shimmer.
  for (const [cents, pan] of [[-5, -0.34], [5, 0.34]] as const) {
    const carrier = osc(k, 'triangle', f * 2 ** (cents / 1200), t, stopAt);
    const mod = osc(k, 'sine', f * 2.0, t, stopAt);
    const modIdx = ctx.createGain();
    modIdx.gain.setValueAtTime(f * (1.1 + 1.4 * vel), t);
    modIdx.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.12), t + Math.min(0.11, decay * 0.35));
    mod.connect(modIdx).connect(carrier.frequency);
    const cg = ctx.createGain();
    cg.gain.value = 0.52;
    carrier.connect(cg).connect(maybePan(ctx, lp, pan));
  }
  // Crisp glassy upper overtone sparkle.
  const chime = osc(k, 'sine', f * 3.0, t, t + Math.min(0.22, decay * 0.5));
  const chg = ctx.createGain();
  chg.gain.setValueAtTime(0.09 * vel, t);
  chg.gain.exponentialRampToValueAtTime(EPS, t + Math.min(0.18, decay * 0.42));
  chime.connect(chg).connect(lp);
}

/** Formant vowel centers (Hz) for the modern robotic vocoder lead. */
const VOCODER_VOWELS: ReadonlyArray<readonly [number, number, number, number]> = [
  [730, 1180, 2650, 3850], // ah
  [520, 1850, 2580, 3700], // eh
  [310, 2280, 3050, 3950], // ee
  [480, 880, 2480, 3600],  // oh
  [340, 680, 2320, 3500],  // oo
];

/**
 * Modern 4-band formant vocoder lead (`vocoderLead`):
 * Rich harmonic dual-saw carrier sculpted through four resonant vowel bandpass
 * filters, paired with a crisp breath/sibilant consonant edge and subtle stereo
 * octave shimmer. Delivers that unmistakable modern machine-sung hook texture.
 */
export function vocoderLead(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  midi: number,
  vel: number,
  len: number,
  seed = 0,
): void {
  const { ctx } = k;
  const f = mtof(midi);
  const dur = Math.max(0.09, len);
  const stopAt = t + dur + 0.08;
  const vowel = VOCODER_VOWELS[Math.abs(Math.round(midi) + seed) % VOCODER_VOWELS.length]!;
  const nextVowel = VOCODER_VOWELS[(Math.abs(Math.round(midi) + seed) + 1) % VOCODER_VOWELS.length]!;

  const carrier = ctx.createGain();
  carrier.gain.value = 0.65;
  const s1 = osc(k, 'sawtooth', f, t, stopAt);
  const s2 = osc(k, 'sawtooth', f * 0.5, t, stopAt);
  const s3 = osc(k, 'sawtooth', f * 1.004, t, stopAt);
  const g1 = ctx.createGain(); g1.gain.value = 0.48;
  const g2 = ctx.createGain(); g2.gain.value = 0.36;
  const g3 = ctx.createGain(); g3.gain.value = 0.34;
  s1.connect(g1).connect(carrier);
  s2.connect(g2).connect(carrier);
  s3.connect(g3).connect(carrier);

  // Add subtle consonant breath edge so phrases articulate cleanly like chopped speech.
  const breathHp = ctx.createBiquadFilter();
  breathHp.type = 'highpass';
  breathHp.frequency.value = 2800;
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(0.14 * vel, t);
  bg.gain.exponentialRampToValueAtTime(0.015 * vel, t + Math.min(0.055, dur * 0.4));
  noiseAt(k, t, dur).connect(breathHp).connect(bg).connect(carrier);

  const bus = ctx.createGain();
  bus.gain.setValueAtTime(EPS, t);
  bus.gain.linearRampToValueAtTime(0.46 * vel, t + 0.008);
  bus.gain.setTargetAtTime(0.38 * vel, t + 0.04, 0.08);
  bus.gain.setTargetAtTime(EPS, t + dur, 0.025);

  const [push, ws] = drivenBy(ctx, 1.35);
  const post = ctx.createGain();
  post.gain.value = 0.85;
  bus.connect(push);
  ws.connect(post).connect(out);

  const bandGains = [1.0, 0.82, 0.52, 0.34] as const;
  const bandQs = [5.2, 6.4, 7.5, 8.0] as const;
  const pans = [0, -0.22, 0.28, -0.18] as const;
  for (let b = 0; b < 4; b++) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = bandQs[b]!;
    bp.frequency.setValueAtTime(vowel[b]!, t);
    if (dur > 0.22) bp.frequency.exponentialRampToValueAtTime(nextVowel[b]!, t + dur * 0.85);
    const fg = ctx.createGain();
    fg.gain.value = bandGains[b]!;
    carrier.connect(bp).connect(fg).connect(maybePan(ctx, bus, pans[b]!));
  }
}

/**
 * Snappy modern FM pluck bass (`fmPluck`):
 * Punchy percussive attack, tight woody-metallic FM harmonic bite, resonant LP sweep,
 * and rock-solid mono sine sub underneath. Signature bounce of modern electro/house/UKG.
 */
export function fmPluckBass(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  midi: number,
  vel: number,
  len: number,
  tone: Partial<Tone> = {},
): void {
  const { ctx } = k;
  const f = mtof(midi);
  const bright = tone.bright ?? 1;
  const drive = Math.min(2.4, tone.drive ?? 1.25);
  const dur = Math.max(0.08, Math.min(0.75, len));
  const stopAt = t + dur + 0.08;

  // Tight woody-metallic FM pluck layer (high-passed subtly above sub crossover when stacked).
  const carrier = osc(k, 'triangle', f, t, stopAt);
  const mod = osc(k, 'sine', f * 2.0, t, stopAt);
  const modIdx = ctx.createGain();
  modIdx.gain.setValueAtTime(f * 2.8 * bright * (0.75 + 0.35 * vel), t);
  modIdx.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.15), t + Math.min(0.075, dur * 0.48));
  mod.connect(modIdx).connect(carrier.frequency);

  const saw = osc(k, 'sawtooth', f * 1.002, t, stopAt);
  const sawGain = ctx.createGain();
  sawGain.gain.value = 0.28;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 2.4;
  const peakHz = Math.min(3400, Math.max(580, f * 11 * bright));
  lp.frequency.setValueAtTime(peakHz, t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(160, f * 2.2), t + Math.min(0.11, dur * 0.65));

  const env = ctx.createGain();
  env.gain.setValueAtTime(EPS, t);
  env.gain.linearRampToValueAtTime(0.68 * vel, t + 0.003);
  env.gain.exponentialRampToValueAtTime(0.24 * vel, t + Math.min(0.11, dur * 0.55));
  env.gain.exponentialRampToValueAtTime(EPS, t + dur + 0.04);

  const [push, ws] = drivenBy(ctx, drive);
  const post = ctx.createGain();
  post.gain.value = 0.72;
  carrier.connect(lp);
  saw.connect(sawGain).connect(lp);
  lp.connect(env).connect(push);
  ws.connect(post).connect(out);

  if (tone.sub !== false) {
    const sub = osc(k, 'sine', f > 95 ? f * 0.5 : f, t, stopAt);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(EPS, t);
    sg.gain.linearRampToValueAtTime(0.55 * vel, t + 0.004);
    sg.gain.exponentialRampToValueAtTime(EPS, t + dur + 0.05);
    sub.connect(sg).connect(out);
  }
}

/**
 * Clean sculpted modern drop bass (`dropBass`):
 * Focused low-mid harmonic weight shaped by dual resonant formant bandpass sweeps
 * synced cleanly to tempo (`rateHz`), with gentle analog saturation and tight sub punch.
 * Zero harsh buzzsaw fuzz wall.
 */
export function dropBass(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  midi: number,
  vel: number,
  len: number,
  rateHz = 0,
  tone: Partial<Tone> = {},
): void {
  const { ctx } = k;
  const f = mtof(midi);
  const bright = Math.min(1.4, tone.bright ?? 1);
  const drive = Math.min(2.6, Math.max(1.15, tone.drive ?? 1.55));
  const dur = Math.max(0.12, len);
  const stopAt = t + dur + 0.08;

  const src = ctx.createGain();
  src.gain.value = 0.55;
  const a = osc(k, 'sawtooth', f, t, stopAt);
  const b = osc(k, 'sawtooth', f * 2 ** (9 / 1200), t, stopAt);
  const c = osc(k, 'square', f * 2 ** (-6 / 1200), t, stopAt);
  const ga = ctx.createGain(); ga.gain.value = 0.48;
  const gb = ctx.createGain(); gb.gain.value = 0.42;
  const gc = ctx.createGain(); gc.gain.value = 0.16;
  a.connect(ga).connect(src);
  b.connect(gb).connect(src);
  c.connect(gc).connect(src);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 2.8;
  const baseHz = Math.max(240, Math.min(920, 420 * bright));
  lp.frequency.setValueAtTime(baseHz, t);

  const form = ctx.createBiquadFilter();
  form.type = 'peaking';
  form.frequency.value = Math.min(1450, 680 * bright);
  form.Q.value = 2.6;
  form.gain.value = 7.5;

  if (rateHz > 0.25) {
    const lfo = osc(k, 'sine', Math.min(6.5, rateHz), t, stopAt);
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 340 * bright;
    lfo.connect(lfoGain).connect(lp.frequency);
    const fLfoGain = ctx.createGain();
    fLfoGain.gain.value = 280 * bright;
    lfo.connect(fLfoGain).connect(form.frequency);
  } else {
    // Punchy sculpted drop-in attack sweep.
    lp.frequency.exponentialRampToValueAtTime(Math.min(1900, baseHz * 2.6), t + Math.min(0.06, dur * 0.25));
    lp.frequency.exponentialRampToValueAtTime(Math.max(260, baseHz * 0.9), t + dur * 0.9);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(EPS, t);
  env.gain.linearRampToValueAtTime(0.62 * vel, t + 0.005);
  env.gain.setTargetAtTime(0.54 * vel, t + 0.03, 0.06);
  env.gain.setTargetAtTime(EPS, t + dur, 0.03);

  const [push, ws] = drivenBy(ctx, drive);
  const post = ctx.createGain();
  post.gain.value = 0.72;
  src.connect(lp).connect(form).connect(env).connect(push);
  ws.connect(post).connect(out);

  if (tone.sub !== false) {
    const sub = osc(k, 'sine', f > 95 ? f * 0.5 : f, t, stopAt);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(EPS, t);
    sg.gain.linearRampToValueAtTime(0.56 * vel, t + 0.005);
    sg.gain.setTargetAtTime(EPS, t + dur, 0.035);
    sub.connect(sg).connect(out);
  }
}

/** Smooth warm chest-forward vowels for the legato bass-resonant vocal lead. */
const CHEST_VOWELS: ReadonlyArray<readonly [number, number, number, number]> = [
  [580, 1020, 2450, 3550], // warm ah
  [440, 820, 2380, 3450],  // deep oh
  [310, 660, 2260, 3380],  // dark oo
  [480, 1520, 2500, 3580], // smooth eh
];

/** Cache four glottal pulses from a firm closure to a softer head register. */
const pulses = new WeakMap<BaseAudioContext, Map<number, PeriodicWave>>();
function glottis(ctx: BaseAudioContext, register: number): PeriodicWave {
  let bank = pulses.get(ctx);
  if (!bank) { bank = new Map(); pulses.set(ctx, bank); }
  const cached = bank.get(register);
  if (cached) return cached;
  // Fourier coefficients of a rounded opening followed by a faster closure.
  const real = new Float32Array(65);
  const imag = new Float32Array(65);
  const rise = 0.42 + register * 0.018;
  const fall = 0.095 + register * 0.032;
  for (let j = 1; j < 512; j++) {
    const x = j / 512;
    if (x >= rise + fall) break;
    const pulse = x < rise ? Math.sin(Math.PI * x / rise) / rise : -Math.sin(Math.PI * (x - rise) / fall) / fall;
    for (let n = 1; n < real.length; n++) {
      const a = 2 * Math.PI * n * x;
      real[n] = real[n]! + pulse * Math.cos(a) / 256;
      imag[n] = imag[n]! + pulse * Math.sin(a) / 256;
    }
  }
  const wave = ctx.createPeriodicWave(real, imag);
  bank.set(register, wave);
  return wave;
}

/** The whole melody shares one octave offset, including the start of each glide. */
export function vocalPitch(midi: number, answer = false): number {
  return midi - (answer ? 0 : 12);
}

export type Syllable = 'ooh' | 'ah' | 'wee' | 'laah';
/** A vowel lasts a bar. Save the cut-up syllables for the build, the
 * turnaround and the second half of each four-bar call and response. */
export function heldSyllable(seed: number, bar: number, section: string, answer: boolean): Syllable | undefined {
  if (section === 'build' || answer) return undefined;
  if (section === 'drop' && bar % 4 >= 2) return undefined;
  if (section === 'verse' && bar % 4 === 3) return undefined;
  const vowels = ['ooh', 'ah', 'wee', 'laah'] as const;
  return vowels[(seed + bar + Math.floor(bar / 4)) & 3];
}

interface Singing {
  held?: Syllable;
  airy: boolean;
  answer: boolean;
  joined: boolean;
  strength: number;
  syllable: number;
  anchored: boolean;
}

/** A voiced pulse through a moving vocal tract, with the breath added at the lips. */
export function smoothVocal(
  k: VoiceKit, out: AudioNode, t: number, midi: number, vel: number, len: number,
  fromMidi?: number, seed = 0, targetVowel?: number, expression: Partial<Singing> = {},
): void {
  const { ctx } = k;
  const { airy, answer, joined, anchored } = expression;
  const sung = vocalPitch(midi, answer);
  const f = mtof(sung);
  const dur = Math.max(0.028, len);
  const short = dur < 0.105;
  const release = short ? 0.016 : joined ? 0.042 : 0.085;
  const stop = t + dur + release + 0.015;
  const pos = expression.syllable ?? 0;
  const index = (seed + pos + (pos >> 3) * 3) >>> 0;
  const stress = Math.min(1, Math.max(0, ((expression.strength ?? vel) - 0.26) * 2.7));
  const head = Math.min(1, Math.max(0, (sung - 56) / 20 + (airy ? 0.38 : 0) - stress * 0.19));
  const scale = 0.93 + head * 0.23 + stress * 0.045;
  const vowel = targetVowel ?? [0, 3, 1, 2, 3, 0, 1, 0][index % 8]!;
  const held = expression.held;
  const start = held === 'wee' ? [315, 2290, 2920, 3630]
    : held === 'ooh' ? CHEST_VOWELS[2]! : held ? CHEST_VOWELS[0]! : CHEST_VOWELS[vowel % CHEST_VOWELS.length]!;
  const consonant = !joined && held === 'wee' ? [285, 625, 2250, 3340]
    : !joined && held === 'laah' ? [345, 1190, 2630, 3420] : undefined;
  const end = CHEST_VOWELS[(vowel + (index % 3 === 0 ? 3 : 1)) % CHEST_VOWELS.length]!;
  const glide = Math.min(dur * 0.38, joined ? 0.066 : 0.042);
  const onset = Math.min(dur * 0.32, joined ? 0.009 : index % 3 === 0 ? 0.039 : 0.024);
  const scoop = joined ? 0 : -0.23 - (index % 5) * 0.105;
  const distance = fromMidi === undefined ? scoop : Math.min(3, Math.max(-3, fromMidi - midi));
  const from = f * 2 ** (distance / 12);
  const body = ctx.createGain();
  // A second, procedural take supplies the consonant and the narrow vowel
  // peaks. Sustain it through the full note. The pulse below carries the legato.
  if (!short && !held) {
    const attack = [10, 1, 8, 15, 13, 19, 9, 16][index % 8]!;
    const sustain = [0, 1, 2, 3][vowel % 4]!;
    const mod = chopMod(joined ? sustain : attack, joined ? CHOP_SLIDE : stress > 0.5 ? CHOP_SCOOP : CHOP_PLAIN, Math.round(distance));
    const take = ctx.createGain();
    take.gain.value = airy ? 0.76 : 0.86;
    const soften = ctx.createBiquadFilter();
    soften.type = 'peaking';
    soften.frequency.value = 980;
    soften.Q.value = 0.95;
    soften.gain.value = -2.5;
    take.connect(soften).connect(out);
    chop(k, take, t, sung, Math.min(1.15, vel * 2.4), dur, mod, 0, seed, pos, {
      voice: airy ? 'female' : 'male', speed: airy ? 1.035 : 0.96, takes: airy ? 2 : 1,
      shift: 0, pan: 0, late: 0, salt: 0, level: 1,
    });
  }
  const gain = Math.max(EPS, vel * (held ? 0.84 : short ? 0.98 : 0.54 + stress * 0.09));
  body.gain.setValueAtTime(EPS, t);
  body.gain.linearRampToValueAtTime(gain, t + onset);
  body.gain.linearRampToValueAtTime(gain * (0.76 + 0.12 * head), t + dur * 0.74);
  body.gain.linearRampToValueAtTime(gain * 0.65, t + dur);
  body.gain.exponentialRampToValueAtTime(EPS, stop - 0.005);
  body.connect(out);

  const pulse = osc(k, 'sine', from, t, stop);
  pulse.setPeriodicWave(glottis(ctx, Math.round(3 * head)));
  pulse.frequency.exponentialRampToValueAtTime(f * (joined ? 1 : 1.004), t + glide);
  pulse.frequency.exponentialRampToValueAtTime(f, t + dur * 0.52);
  pulse.frequency.exponentialRampToValueAtTime(f * (dur > 0.32 ? 0.993 : 1), t + dur);
  if (dur > 0.25) {
    const vib = osc(k, 'sine', 4.65 + (index % 7) * 0.13, t + 0.12, stop);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t + 0.12);
    depth.gain.linearRampToValueAtTime(f * (0.005 + 0.006 * head), t + Math.min(0.4, dur * 0.88));
    vib.connect(depth).connect(pulse.frequency);
  }

  // Fricatives release more slowly than stops. Slurred syllables skip the consonant.
  const lips = ctx.createBiquadFilter();
  lips.type = 'highpass';
  lips.frequency.value = index % 3 === 0 ? 4200 : 2250;
  const breath = ctx.createGain();
  const hiss = 0.013 + head * 0.026;
  breath.gain.setValueAtTime(EPS, t);
  breath.gain.linearRampToValueAtTime(joined || short || held ? hiss : index % 3 === 0 ? 0.17 : 0.105, t + onset * 0.55);
  breath.gain.exponentialRampToValueAtTime(hiss, t + Math.min(0.074, dur * 0.57));
  breath.gain.linearRampToValueAtTime(dur > 0.36 ? hiss * 1.8 : hiss, t + dur);
  noiseAt(k, t, dur + release).connect(lips).connect(breath).connect(body);

  // Start with the lips closed, open onto the vowel and let long notes change shape.
  // A quiet turbulent source follows the same resonances. Let it take over
  // from the closing pulse at the end of a long vowel.
  const aspiration = ctx.createGain();
  aspiration.gain.setValueAtTime(0.012 + head * 0.035, t);
  aspiration.gain.linearRampToValueAtTime(0.018, t + dur * 0.68);
  aspiration.gain.linearRampToValueAtTime(joined || short ? 0.018 : 0.105, t + dur);
  noiseAt(k, t, dur + release).connect(aspiration);
  const levels = [0.54, 0.55, 0.62, 0.39];
  for (let i = 0; i < start.length; i++) {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = [4.8, 7, 9, 10][i]!;
    const hz = start[i]! * scale;
    const initial = consonant ? consonant[i]! * scale : joined || i > 1 ? hz : hz * (i ? 0.84 : 0.59);
    band.frequency.setValueAtTime(initial, t);
    band.frequency.exponentialRampToValueAtTime(hz, t + (consonant ? Math.min(0.095, dur * 0.42) : onset * 1.35));
    if (dur > 0.24 && !held) {
      band.frequency.setValueAtTime(hz, t + dur * 0.48);
      band.frequency.exponentialRampToValueAtTime(end[i]! * scale, t + dur * 0.94);
    }
    const level = ctx.createGain();
    level.gain.value = levels[i]! * (i === 0 ? 1 - head * 0.18 : 0.86 + stress * 0.25);
    aspiration.connect(band);
    pulse.connect(band).connect(level).connect(body);
  }
  // Reinforce the sung fundamental on roots and fifths. Leave the sub to the bass player.
  const chest = ctx.createGain();
  chest.gain.value = (anchored ? 0.46 : 0.31) * (1 - head * 0.5);
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 540;
  pulse.connect(low).connect(chest).connect(body);

  if (short) return;
  for (const side of [-1, 1]) {
    const ratio = 2 ** (side * (airy ? 10 : 6) / 1200);
    const late = side < 0 ? 0.007 : 0.015;
    const wing = osc(k, 'sine', from * ratio, t + late, stop);
    wing.setPeriodicWave(glottis(ctx, 2));
    wing.frequency.exponentialRampToValueAtTime(f * ratio, t + glide + late);
    const air = ctx.createBiquadFilter();
    air.type = 'bandpass';
    air.frequency.value = start[1]! * scale;
    air.Q.value = 0.92;
    const level = ctx.createGain();
    level.gain.value = airy || answer ? 0.31 : 0.145;
    wing.connect(air).connect(level).connect(maybePan(ctx, body, side * 0.84));
  }
}

/** A noise swell with a slow start and a short reverse cymbal at the crest. */
export function reverseCrash(k: VoiceKit, out: AudioNode, t: number, vel: number, len: number, dark: boolean): void {
  const { ctx } = k;
  const stop = t + len;
  for (const side of [-1, 1]) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(dark ? 340 : 820, t);
    filter.frequency.exponentialRampToValueAtTime((dark ? 5200 : 9400) + side * 310, stop);
    filter.Q.value = 0.82;
    const swell = ctx.createGain();
    swell.gain.setValueAtTime(EPS, t);
    swell.gain.exponentialRampToValueAtTime(0.072 * vel, stop - Math.min(0.32, len / 3));
    swell.gain.linearRampToValueAtTime(0.18 * vel, stop - Math.min(0.018, len / 4));
    swell.gain.linearRampToValueAtTime(0, stop);
    noiseAt(k, t, len).connect(filter).connect(swell).connect(maybePan(ctx, out, side * 0.83));
  }
}
