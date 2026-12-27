// SPDX-License-Identifier: MPL-2.0
/**
 * Modern electronic voices extrapolated in uncompressed hi-fi:
 * - `acidArp`: a wide stereo 16th-note saw/triangle resonant pluck arpeggio.
 * - `acidSaw`: a tight, pitch-locked analog saw bass with accent and slide.
 * - `glideLead`: a smooth pitch-gliding synth hook lead with octave FM shimmer.
 */
import { EPS, drivenBy, mtof, osc, sub, vibrato, type Tone, type VoiceKit } from './lofi-voices.ts';

export const ELECTRO_KEYS = new Set<string>(['acidArp']);
export const ELECTRO_BASSES = new Set<string>(['acidSaw']);
export const ELECTRO_LEADS = new Set<string>(['glideLead']);

/**
 * Acid arp: a bright, tight stereo pluck for minor-key driving arpeggios. Notes bounce
 * gently left and right so the pattern opens a wide halo above the mono sub and vocal.
 */
export function acidArp(k: VoiceKit, out: AudioNode, t: number, midi: number, vel: number, dur: number): void {
  const { ctx } = k;
  const f = mtof(midi);
  const ring = Math.max(0.05, Math.min(dur, 0.34));
  const end = t + ring + 0.08;
  const pan = ctx.createStereoPanner();
  pan.pan.value = Math.sin(midi * 1.9 + t * 5.7) * 0.65;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 180;
  hp.Q.value = Math.SQRT1_2;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 2.6;
  const peak = Math.min(7200, Math.max(1200, f * (7.5 + vel * 4)));
  lp.frequency.setValueAtTime(peak, t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(360, f * 1.8), t + Math.min(0.18, ring * 0.85));
  const scoop = ctx.createBiquadFilter();
  scoop.type = 'peaking';
  scoop.frequency.value = 300;
  scoop.Q.value = 1.1;
  scoop.gain.value = -2.5;
  const [push, ws] = drivenBy(ctx, 0.72, true, 'soft');
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(EPS, t);
  amp.gain.exponentialRampToValueAtTime(0.145 * vel, t + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.03 * vel, t + ring * 0.7);
  amp.gain.setTargetAtTime(EPS, t + ring, 0.03);
  lp.connect(push);
  ws.connect(hp).connect(scoop).connect(amp).connect(pan).connect(out);
  for (const [type, cents, gain] of [['sawtooth', -6, 0.58], ['sawtooth', 6, 0.52], ['triangle', 0, 0.45]] as const) {
    const o = osc(k, type, f, t, end);
    o.detune.value = cents;
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(lp);
  }
}

/**
 * Acid saw: a tight, punchy minor-key saw bass locked cleanly to pitch.
 * `mod` 1 accents with a brighter filter bite; `mod` 2 slides up a whole tone.
 */
export function acidSaw(k: VoiceKit, out: AudioNode, t: number, midi: number, vel: number, dur: number, mod: number, tone: Tone): void {
  const { ctx } = k;
  const f = mtof(midi);
  const accent = mod === 1;
  const slide = mod === 2;
  const len = Math.max(0.06, dur);
  const end = t + len + 0.08;
  const startF = slide ? f * 2 ** (-2 / 12) : f;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = accent ? 4.4 : 2.8;
  const floor = Math.max(180, f * 2.4) * tone.bright;
  const peak = Math.min(5400, (accent ? 4400 : 2800) * tone.bright);
  lp.frequency.setValueAtTime(slide ? floor * 1.6 : peak, t);
  lp.frequency.exponentialRampToValueAtTime(floor, t + (accent ? 0.19 : 0.13));
  const [push, ws] = drivenBy(ctx, 0.92 * Math.min(2.2, tone.drive), true, 'soft');
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 95;
  const scoop = ctx.createBiquadFilter();
  scoop.type = 'peaking';
  scoop.frequency.value = 260;
  scoop.Q.value = 1.1;
  scoop.gain.value = -2.5;
  const smooth = ctx.createBiquadFilter();
  smooth.type = 'lowpass';
  smooth.frequency.value = 5400;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(EPS, t);
  amp.gain.exponentialRampToValueAtTime((accent ? 0.17 : 0.145) * vel, t + 0.003);
  amp.gain.setTargetAtTime(EPS, t + len, 0.022);
  lp.connect(push);
  ws.connect(hp).connect(scoop).connect(smooth).connect(amp).connect(out);
  const sawA = osc(k, 'sawtooth', startF, t, end);
  sawA.detune.value = tone.take === 1 ? 6 : -6;
  if (slide) sawA.frequency.exponentialRampToValueAtTime(f, t + 0.055);
  sawA.connect(lp);
  const sawOct = osc(k, 'sawtooth', startF * 2, t, end);
  sawOct.detune.value = tone.take === 1 ? -4 : 4;
  if (slide) sawOct.frequency.exponentialRampToValueAtTime(f * 2, t + 0.055);
  const og = ctx.createGain();
  og.gain.value = accent ? 0.44 : 0.34;
  sawOct.connect(og).connect(lp);
  const sq = osc(k, 'square', startF, t, end);
  sq.detune.value = tone.take === 1 ? -5 : 5;
  if (slide) sq.frequency.exponentialRampToValueAtTime(f, t + 0.055);
  const sg = ctx.createGain();
  sg.gain.value = 0.28;
  sq.connect(sg).connect(lp);
  if (tone.sub !== false) sub(k, out, t, f, vel * 0.85, len);
}

/**
 * Glide lead: a singing mono hook synth that slides smoothly between slurred notes
 * (`from`), pairing a warm resonant saw with a silky octave FM whistle shimmer.
 */
export function glideLead(k: VoiceKit, out: AudioNode, t: number, midi: number, vel: number, dur: number, from?: number): void {
  const { ctx } = k;
  const f = mtof(midi);
  const startF = from === undefined ? f : mtof(from);
  const end = t + Math.max(0.08, dur) + 0.16;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 2.1;
  lp.frequency.setValueAtTime(Math.min(6200, f * 6.5), t);
  lp.frequency.exponentialRampToValueAtTime(Math.min(4800, f * 4.2), t + Math.max(0.08, Math.min(0.28, dur)));
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(from === undefined ? EPS : 0.08 * vel, t);
  amp.gain.exponentialRampToValueAtTime(0.11 * vel, t + (from === undefined ? 0.01 : 0.016));
  amp.gain.setTargetAtTime(EPS, t + Math.max(0.06, dur), 0.045);
  lp.connect(amp).connect(out);
  for (const [cents, gain] of [[-5, 0.52], [5, 0.52]] as const) {
    const o = osc(k, 'sawtooth', startF, t, end);
    if (from !== undefined) o.frequency.exponentialRampToValueAtTime(f, t + 0.065);
    o.detune.value = cents;
    if (dur > 0.32) vibrato(k, o.detune, t, end, 5.4, 9, 0.16);
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(lp);
  }
  const car = osc(k, 'sine', startF * 2, t, end);
  if (from !== undefined) car.frequency.exponentialRampToValueAtTime(f * 2, t + 0.065);
  const mod = osc(k, 'sine', startF * 2, t, end);
  if (from !== undefined) mod.frequency.exponentialRampToValueAtTime(f * 2, t + 0.065);
  const idx = ctx.createGain();
  idx.gain.setValueAtTime(f * 0.7, t);
  idx.gain.exponentialRampToValueAtTime(f * 0.12, t + Math.max(0.06, dur * 0.6));
  mod.connect(idx).connect(car.frequency);
  const cg = ctx.createGain();
  cg.gain.value = 0.24;
  car.connect(cg).connect(lp);
}
