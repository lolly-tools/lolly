// SPDX-License-Identifier: MPL-2.0
/**
 * Dedicated electronic drum transient bus: punchy multi-layer kick (sub sweep +
 * saturated mid knock + crisp beater click), crack+body+stereo-clap snare, and
 * silky high-headroom hats and rides lifted cleanly above 9 kHz.
 *
 * Engaged only for modern electronic moods when the user has not explicitly picked
 * an acoustic, jazz, dusty, or hip-hop kit, so every non-electronic kit stays untouched.
 */
import type { LofiMood } from '../../../../engine/src/lofi-compose.ts';
import { EPS, drivenBy, noiseAt, osc, metalAt, type VoiceKit } from './lofi-voices.ts';
import type { DrumKit } from './lofi-drums.ts';

/** Moods that use the layered electronic drum transient bus. */
export const ELECTRO_DRUM_MOODS: ReadonlySet<LofiMood> = new Set<LofiMood>([
  'dubstep',
  'brostep',
  'dnb',
  'dnbJump',
  'dnbDark',
  'dnbLiquid',
  'dnbDeep',
  'dnbRave',
  'electro',
  'breakbeat',
  'funkyHouse',
  'ukGarage',
]);

export function usesElectroDrums(mood: LofiMood, kitOverride?: string): boolean {
  if (!ELECTRO_DRUM_MOODS.has(mood)) return false;
  return !kitOverride || kitOverride === 'electronic' || kitOverride === '808';
}

/** Shared stereo panner cache per output node to avoid allocating panners on every hat hit. */
const PAN_CACHE = new WeakMap<AudioNode, Map<number, StereoPannerNode>>();
function panStrip(k: VoiceKit, out: AudioNode, pan: number): AudioNode {
  if (typeof k.ctx.createStereoPanner !== 'function' || Math.abs(pan) < 0.01) return out;
  let byPan = PAN_CACHE.get(out);
  if (!byPan) {
    byPan = new Map();
    PAN_CACHE.set(out, byPan);
  }
  const key = Math.round(pan * 50);
  let strip = byPan.get(key);
  if (!strip) {
    strip = k.ctx.createStereoPanner();
    strip.pan.value = key / 50;
    strip.connect(out);
    byPan.set(key, strip);
  }
  return strip;
}

/**
 * Multi-layer electronic kick:
 * - Tight mono sub sweep (punchy clean fundamental, zero tail mud)
 * - Soft-saturated mid body knock (~135 to 95 Hz) so the kick reads on small speakers
 * - Crisp short transient beater click (2.8 to 4.6 kHz) + micro tick above 7 kHz
 */
export function electroKick(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  vel: number,
  hz: number,
  len: number,
  mood: LofiMood,
): void {
  const { ctx } = k;
  const heavy = mood === 'dubstep' || mood === 'brostep';
  const fast = mood === 'dnb' || mood === 'dnbJump' || mood === 'dnbDark' || mood === 'dnbLiquid' || mood === 'dnbDeep' || mood === 'dnbRave';
  const baseHz = Math.max(46, Math.min(64, heavy ? hz * 0.96 : fast ? hz * 1.06 : hz));
  const bodyLen = fast ? Math.min(len, 0.21) : heavy ? Math.min(len, 0.28) : Math.min(len, 0.25);

  // Layer 1: tight sub sine punch.
  const sub = osc(k, 'sine', baseHz * (heavy ? 3.2 : 3.8), t, t + bodyLen + 0.04);
  sub.frequency.exponentialRampToValueAtTime(baseHz * 1.45, t + 0.014);
  sub.frequency.exponentialRampToValueAtTime(baseHz, t + (fast ? 0.042 : 0.056));
  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(EPS, t);
  subGain.gain.exponentialRampToValueAtTime(0.82 * vel, t + 0.0022);
  subGain.gain.exponentialRampToValueAtTime(0.32 * vel, t + bodyLen * 0.45);
  subGain.gain.exponentialRampToValueAtTime(EPS, t + bodyLen);
  sub.connect(subGain).connect(out);

  // Layer 2: mid body knock gently driven for chest punch and small-speaker translation.
  const knock = osc(k, 'triangle', baseHz * 2.55, t, t + 0.085);
  knock.frequency.exponentialRampToValueAtTime(baseHz * 1.8, t + 0.06);
  const knockGain = ctx.createGain();
  knockGain.gain.setValueAtTime(EPS, t);
  knockGain.gain.exponentialRampToValueAtTime(0.28 * vel, t + 0.0018);
  knockGain.gain.exponentialRampToValueAtTime(EPS, t + 0.072);
  const [push, ws] = drivenBy(ctx, 1.35);
  const knockOut = ctx.createGain();
  knockOut.gain.value = 0.7;
  knock.connect(knockGain).connect(push);
  ws.connect(knockOut).connect(out);

  // Layer 3: transient beater click (mid-high crack + crisp micro air tick).
  const clickBp = ctx.createBiquadFilter();
  clickBp.type = 'bandpass';
  clickBp.frequency.value = fast ? 3600 : 3100;
  clickBp.Q.value = 1.1;
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.3 * vel * vel, t);
  clickGain.gain.exponentialRampToValueAtTime(EPS, t + 0.0075);
  noiseAt(k, t, 0.012).connect(clickBp).connect(clickGain).connect(out);

  const tickHp = ctx.createBiquadFilter();
  tickHp.type = 'highpass';
  tickHp.frequency.value = 7200;
  const tickGain = ctx.createGain();
  tickGain.gain.setValueAtTime(0.14 * vel * vel, t);
  tickGain.gain.exponentialRampToValueAtTime(EPS, t + 0.004);
  noiseAt(k, t, 0.008).connect(tickHp).connect(tickGain).connect(out);
}

/**
 * Multi-layer electronic snare/clap:
 * - Soft-saturated resonant chest knock (215 -> 165 Hz for dubstep/DnB weight)
 * - Instant transient crack right at beat 0
 * - Stereo spread multi-tap clap fanning L/R for club width around dead-center vocals
 * - Silky uncompressed high-passed wire tail (no muddy low-mid wash)
 */
export function electroSnare(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  vel: number,
  tone: number,
  kit: DrumKit,
  isClap = false,
): void {
  const { ctx } = k;
  const hard = vel * vel;
  const bright = kit.snareBright * (0.9 + 0.22 * vel);

  // Ghost hits stay lean and crisp without heavy clap layering.
  if (vel < 0.42) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.max(1400, tone * 1.15) * bright;
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28 * vel, t);
    g.gain.exponentialRampToValueAtTime(EPS, t + 0.085);
    noiseAt(k, t, 0.1).connect(bp).connect(g).connect(out);
    return;
  }

  // Layer 1: tight resonant body knock (~215 -> 165 Hz).
  if (!isClap || vel > 0.72) {
    const body = osc(k, 'triangle', 218 * (0.96 + 0.08 * vel), t, t + 0.115);
    body.frequency.exponentialRampToValueAtTime(162, t + 0.085);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(EPS, t);
    bodyGain.gain.exponentialRampToValueAtTime((isClap ? 0.24 : 0.42) * vel, t + 0.0012);
    bodyGain.gain.exponentialRampToValueAtTime(EPS, t + 0.098);
    const [push, ws] = drivenBy(ctx, 1.28);
    const bodyOut = ctx.createGain();
    bodyOut.gain.value = 0.85;
    body.connect(bodyGain).connect(push);
    ws.connect(bodyOut).connect(out);
  }

  // Layer 2: sharp transient crack.
  const crackHp = ctx.createBiquadFilter();
  crackHp.type = 'bandpass';
  crackHp.frequency.value = (isClap ? 3200 : 3800) * bright;
  crackHp.Q.value = 0.85;
  const crackGain = ctx.createGain();
  crackGain.gain.setValueAtTime((0.46 + 0.18 * hard) * vel, t);
  crackGain.gain.exponentialRampToValueAtTime(EPS, t + 0.022);
  noiseAt(k, t, 0.03).connect(crackHp).connect(crackGain).connect(out);

  // Layer 3: stereo multi-tap clap spread cleanly around center.
  const taps: ReadonlyArray<readonly [number, number, number]> = isClap
    ? [[0, 0.34, -0.45], [0.009, 0.3, 0.45], [0.019, 0.32, -0.22], [0.028, 0.26, 0.28]]
    : [[0.006, 0.18, -0.48], [0.013, 0.18, 0.48]];
  for (const [delay, amp, pan] of taps) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850 * bright * (1 + Math.abs(pan) * 0.28);
    bp.Q.value = 1.3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(EPS, t + delay);
    g.gain.linearRampToValueAtTime(amp * vel, t + delay + 0.0015);
    g.gain.exponentialRampToValueAtTime(EPS, t + delay + 0.045);
    noiseAt(k, t + delay, 0.055).connect(bp).connect(g).connect(panStrip(k, out, pan));
  }

  // Layer 4: silky uncompressed wire/air tail with zero low-mid mud.
  const tailLen = (isClap ? 0.2 : 0.165) * kit.ring;
  const wireHp = ctx.createBiquadFilter();
  wireHp.type = 'highpass';
  wireHp.frequency.value = 2600 * bright;
  const airShelf = ctx.createBiquadFilter();
  airShelf.type = 'highshelf';
  airShelf.frequency.value = 9500;
  airShelf.gain.value = 2.6;
  const wireGain = ctx.createGain();
  wireGain.gain.setValueAtTime(EPS, t);
  wireGain.gain.exponentialRampToValueAtTime((isClap ? 0.2 : 0.24) * vel, t + 0.003);
  wireGain.gain.exponentialRampToValueAtTime(EPS, t + tailLen);
  noiseAt(k, t, tailLen + 0.02).connect(wireHp).connect(airShelf).connect(wireGain).connect(out);
}

/** Open hat choke handle per output node so closed hats cleanly cut ringing open hats. */
const OPEN_HAT = new WeakMap<AudioNode, GainNode>();

/**
 * Silky electronic hi-hat lifted cleanly above 9 kHz with crisp metallic partials
 * and gentle stereo placement. Open hats choke naturally on the next closed hit.
 */
export function electroHat(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  vel: number,
  tone: number,
  open: boolean,
  light: boolean,
  kit: DrumKit,
): void {
  const { ctx } = k;
  const prevOpen = OPEN_HAT.get(out);
  if (!open && prevOpen) {
    prevOpen.gain.setTargetAtTime(0, t, 0.006);
    OPEN_HAT.delete(out);
  }
  const decay = (open ? 0.22 : light ? 0.026 : 0.044) * kit.hatDecay;
  const pan = open ? -0.28 : light ? 0.2 : (k.rng() < 0.5 ? -0.22 : 0.18);
  const dest = panStrip(k, out, pan);
  const f = Math.max(5800, tone * kit.hatBright * (0.94 + 0.14 * vel));

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = open ? f * 0.62 : f * 0.72;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 9500;
  air.gain.value = open ? 3.0 : 2.2;

  const g = ctx.createGain();
  g.gain.setValueAtTime((open ? 0.16 : light ? 0.11 : 0.15) * vel, t);
  g.gain.exponentialRampToValueAtTime(EPS, t + decay);
  noiseAt(k, t, decay + 0.015).connect(hp).connect(air).connect(g).connect(dest);

  if (!light) {
    const mhp = ctx.createBiquadFilter();
    mhp.type = 'highpass';
    mhp.frequency.value = f * 0.68;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime((open ? 0.14 : 0.12) * vel, t);
    mg.gain.exponentialRampToValueAtTime(EPS, t + decay * 1.15);
    metalAt(k, t, decay * 1.2, f / 9400).connect(mhp).connect(mg).connect(dest);
  }
  if (open) OPEN_HAT.set(out, g);
}

/** Crisp airy electronic ride/shimmer cymbal with lifted 9.5 kHz+ studio sheen. */
export function electroRide(
  k: VoiceKit,
  out: AudioNode,
  t: number,
  vel: number,
  tone: number,
  kit: DrumKit,
): void {
  const { ctx } = k;
  const dest = panStrip(k, out, 0.34);
  const decay = 0.68 * kit.wash;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 5400;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 9600;
  air.gain.value = 3.2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.14 * vel, t);
  g.gain.exponentialRampToValueAtTime(0.04 * vel, t + 0.09);
  g.gain.exponentialRampToValueAtTime(EPS, t + decay);
  metalAt(k, t, decay + 0.02, Math.max(0.85, tone / 9800) * kit.rideRate).connect(hp).connect(air).connect(g).connect(dest);
}
