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

export const MODERN_KEYS = new Set<string>(['pumpStack', 'modernPiano']);
export const MODERN_LEADS = new Set<string>(['crystalPluck', 'vocoderLead', 'smoothVocal']);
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

/**
 * Smooth bass-resonant vocal lead (`smoothVocal`):
 * Designed for long connected melodic phrases with chest weight and bass cohesion:
 * - Dead-center resonant baritone chest fundamental (110 to 350 Hz warmth + subtle
 *   octave-down reinforcement so the voice locks into the bass pocket)
 * - Smooth legato pitch glide from the previous note
 * - Gently morphing 4-band formant vowel filters with soft natural vibrato on holds
 * - Subtle stereo air shimmer only above 550 Hz (zero thin nasal choppiness!)
 */
export function smoothVocal(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  midi: number,
  vel: number,
  len: number,
  fromMidi?: number,
  seed = 0,
  targetVowel?: number,
): void {
  const { ctx } = k;
  const f = mtof(midi);
  const fFrom = fromMidi !== undefined ? mtof(fromMidi) : f * 2 ** (-0.35 / 12);
  // Drop written high lead octaves down into resonant baritone/alto chest range (MIDI 50..69).
  const sungMidi = midi > 71 ? midi - 12 : midi;
  const sungF = mtof(sungMidi);
  const sungFrom = fromMidi !== undefined ? mtof(fromMidi > 71 ? fromMidi - 12 : fromMidi) : sungF * (fFrom / f);
  const dur = Math.max(0.14, len);
  const rel = Math.min(0.16, Math.max(0.055, dur * 0.25));
  const stopAt = t + dur + rel + 0.05;
  const vIdx = targetVowel !== undefined ? Math.abs(targetVowel) % CHEST_VOWELS.length : Math.abs(Math.round(sungMidi) + seed) % CHEST_VOWELS.length;
  const v0 = CHEST_VOWELS[vIdx]!;
  const v1 = CHEST_VOWELS[(vIdx + 1) % CHEST_VOWELS.length]!;
  const glideT = fromMidi !== undefined ? Math.min(0.095, dur * 0.4) : 0.032;

  const carrier = ctx.createGain();
  carrier.gain.value = 0.72;
  const main = osc(k, 'sawtooth', sungFrom, t, stopAt);
  main.frequency.exponentialRampToValueAtTime(sungF, t + glideT);
  const warmTri = osc(k, 'triangle', sungFrom, t, stopAt);
  warmTri.frequency.exponentialRampToValueAtTime(sungF, t + glideT);
  const mg = ctx.createGain(); mg.gain.value = 0.56;
  const wg = ctx.createGain(); wg.gain.value = 0.42;
  main.connect(mg).connect(carrier);
  warmTri.connect(wg).connect(carrier);

  // Subtle vibrato on sustained notes (> 0.28s) for human expression.
  if (dur > 0.28) {
    const vib = osc(k, 'sine', 5.1, t + 0.14, stopAt);
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t + 0.14);
    vg.gain.linearRampToValueAtTime(sungF * 0.009, t + Math.min(0.32, dur * 0.75));
    vib.connect(vg).connect(main.frequency);
    vib.connect(vg).connect(warmTri.frequency);
  }

  // Soft aspirated breath sheen + gentle consonant onset so phrases feel sung, not organ-like.
  const breathHp = ctx.createBiquadFilter();
  breathHp.type = 'highpass';
  breathHp.frequency.value = 2600;
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(EPS, t);
  bg.gain.linearRampToValueAtTime(0.08 * vel, t + 0.01);
  bg.gain.exponentialRampToValueAtTime(0.018 * vel, t + Math.min(0.09, dur * 0.4));
  noiseAt(k, t, dur).connect(breathHp).connect(bg).connect(carrier);

  const bus = ctx.createGain();
  bus.gain.setValueAtTime(EPS, t);
  bus.gain.linearRampToValueAtTime(0.28 * vel, t + 0.02);
  bus.gain.setTargetAtTime(0.22 * vel, t + 0.07, 0.12);
  bus.gain.setTargetAtTime(EPS, t + dur, rel * 0.42);

  // Subtle warmth and crisp presence; keep 110 to 600 Hz sculpted so the sub stays in charge.
  const [push, ws] = drivenBy(ctx, 1.18);
  const chestLift = ctx.createBiquadFilter();
  chestLift.type = 'peaking';
  chestLift.frequency.value = 240;
  chestLift.Q.value = 0.9;
  chestLift.gain.value = 2.0;
  const presLift = ctx.createBiquadFilter();
  presLift.type = 'peaking';
  presLift.frequency.value = 1850;
  presLift.Q.value = 0.9;
  presLift.gain.value = 3.2;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 8200;
  air.gain.value = 3.4;
  const post = ctx.createGain();
  post.gain.value = 0.72;
  bus.connect(push);
  ws.connect(chestLift).connect(presLift).connect(air).connect(post).connect(out);

  // Smooth morphing 4-formant vowel filters; brighter opening on louder notes.
  const openScale = 0.92 + 0.16 * vel;
  const bandGains = [0.78, 0.76, 0.56, 0.36] as const;
  const bandQs = [4.4, 5.4, 6.2, 6.8] as const;
  for (let b = 0; b < 4; b++) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = bandQs[b]!;
    bp.frequency.setValueAtTime(v0[b]! * (b < 2 ? openScale : 1), t);
    if (dur > 0.26) bp.frequency.exponentialRampToValueAtTime(v1[b]! * (b < 2 ? openScale : 1), t + dur * 0.82);
    const fg = ctx.createGain();
    fg.gain.value = bandGains[b]!;
    carrier.connect(bp).connect(fg).connect(bus);
  }

  // Subtle dead-center chest-resonance sub-octave glue (kept lean so the kick/sub punch cleanly).
  const chestF = sungF > 180 ? sungF * 0.5 : sungF;
  const chestFrom = sungF > 180 ? sungFrom * 0.5 : sungFrom;
  const chest = osc(k, 'sine', chestFrom, t, stopAt);
  chest.frequency.exponentialRampToValueAtTime(chestF, t + glideT);
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(EPS, t);
  cg.gain.linearRampToValueAtTime(0.085 * vel, t + 0.025);
  cg.gain.setTargetAtTime(0.062 * vel, t + 0.08, 0.14);
  cg.gain.setTargetAtTime(EPS, t + dur, rel * 0.45);
  chest.connect(cg).connect(out);

  // Subtle wide stereo vocal double shifted cleanly above 650 Hz (keeps chest mono!).
  const wingHp = ctx.createBiquadFilter();
  wingHp.type = 'highpass';
  wingHp.frequency.value = 650;
  wingHp.connect(out);
  for (const [cents, pan] of [[-8, -0.68], [8, 0.68]] as const) {
    const w = osc(k, 'triangle', sungFrom * 2 ** (cents / 1200), t, stopAt);
    w.frequency.exponentialRampToValueAtTime(sungF * 2 ** (cents / 1200), t + glideT);
    const wlp = ctx.createBiquadFilter();
    wlp.type = 'lowpass';
    wlp.frequency.value = 3400;
    const wg2 = ctx.createGain();
    wg2.gain.setValueAtTime(EPS, t);
    wg2.gain.linearRampToValueAtTime(0.1 * vel, t + 0.028);
    wg2.gain.setTargetAtTime(EPS, t + dur, rel * 0.45);
    w.connect(wlp).connect(wg2).connect(maybePan(ctx, wingHp, pan));
  }
}
