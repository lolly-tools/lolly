// SPDX-License-Identifier: MPL-2.0
/**
 * A style's finish, after the station's compressor: more width above the low mids and a
 * lift of the air, for the styles whose records are mixed that way.
 *
 * Measured 2026-11-21 against produced future bass (measurement only): in its drops the
 * side of the mix sits 1.5 to 3.5 dB under the middle from 500 Hz up, and the octaves from
 * 4 to 16 kHz sit 13 to 15 dB under the whole. Sherbert measured 5 to 9 dB and 17 to 21 dB,
 * narrower and duller, with the same balance below 2 kHz. The widening only raises what
 * is already different between the speakers, above `from`, so the low end stays in the
 * middle and the mix still sums to one channel cleanly.
 */
import { usesElectroMixBus } from './lofi-mix-bus.ts';
import type { LofiMood } from '../../../../engine/src/lofi-compose.ts';

interface Finish {
  /** How far the side is raised (dB), and from what frequency (Hz). */
  side: number;
  from: number;
  /** A shelf over `airFrom` (dB). */
  air: number;
  airFrom: number;
  /** A broad lift or cut of the middle (dB at Hz), where a chip or a synth lead carries the tune. */
  mid?: readonly [number, number];
  /** Optional low-mid dip (dB at Hz) to keep a heavy sub separate from talking mids. */
  scoop?: readonly [number, number];
  /** How far the whole mix is raised (dB) into a soft ceiling, for the styles whose records are loud; 0 is the ceiling alone. */
  lift?: number;
}

const FINISH: Partial<Record<LofiMood, Finish>> = {
  sherbert: { side: 3, from: 500, air: 4, airFrom: 4800, lift: 3 },
  // The bass styles: warm clean mids, mono sub, and open uncompressed air above 9 kHz
  // (extrapolated beyond the reference AAC brick-wall rolloff).
  dubstep: { side: 5.2, from: 380, mid: [5.4, 920], scoop: [-1.4, 3000], air: 2.6, airFrom: 9500, lift: 3.2 },
  brostep: { side: 5.4, from: 380, mid: [5.6, 940], scoop: [-1.6, 3000], air: 2.6, airFrom: 9500, lift: 3.4 },
  electro: { side: 5.2, from: 380, mid: [3.3, 880], scoop: [-0.4, 2900], air: 2.6, airFrom: 9500, lift: 3.2 },
  breakbeat: { side: 5.8, from: 340, mid: [3.4, 880], scoop: [-2.2, 2800], air: 2.4, airFrom: 9500, lift: 3.2 },
  funkyHouse: { side: 4.8, from: 360, mid: [3.8, 900], scoop: [-1.6, 2900], air: 2.4, airFrom: 9000, lift: 3.2 },
  ukGarage: { side: 5.6, from: 360, mid: [2.8, 860], scoop: [-2.8, 3000], air: 2.2, airFrom: 9200, lift: 3.0 },
  lofiHouse: { side: 4.8, from: 320, air: 1.6, airFrom: 5800, lift: 2.8 },
  triphop: { side: 5.8, from: 280, air: 1.4, airFrom: 5800, lift: 2.2 },
  dnb: { side: 6.2, from: 380, mid: [5.8, 940], scoop: [-1.4, 3000], air: 2.8, airFrom: 9500, lift: 3.2 },
  dnbJump: { side: 6.0, from: 380, mid: [5.4, 940], scoop: [-1.4, 3000], air: 2.4, airFrom: 9800, lift: 3.2 },
  dnbDark: { side: 6.4, from: 360, mid: [5.8, 920], scoop: [-1.6, 2900], air: 2.4, airFrom: 9500, lift: 3.2 },
  dnbLiquid: { side: 6.4, from: 360, mid: [3.8, 920], air: 3.0, airFrom: 9000, lift: 2.8 },
  dnbDeep: { side: 5.2, from: 420, mid: [4.0, 900], air: 2.2, airFrom: 9500, lift: 2.6 },
  dnbRave: { side: 6.2, from: 380, mid: [5.4, 940], scoop: [-1.4, 3000], air: 2.6, airFrom: 9500, lift: 3.2 },
  // The chip and retro styles, measured 2026-11-21 against classic chip and console music
  // (measurement only). There the octave from 500 Hz to 1 kHz is the loudest thing in the
  // mix (2 to 7 dB under the whole), the top octave is rolled away (21 to 29 dB under), the
  // mix is close to one channel, and it sits near -15 dBFS. Chiptune measured 11 dB down in
  // that octave, 16 dB down at the top (brighter than a console) and 10 dB quieter;
  // synthwave 14 to 16 dB down in the middle. Sugar is the modern side of the same family:
  // its top was 5 dB duller and its sides 12 dB narrower than produced records of its kind.
  chiptune: { side: 0, from: 500, air: -5, airFrom: 7000, mid: [3, 750], lift: 6 },
  synthwave: { side: 2, from: 500, air: 0, airFrom: 7000, mid: [3, 900], lift: 4 },
  sugar: { side: 5, from: 500, air: 3, airFrom: 5500, mid: [1.5, 800], lift: 3 },
  // Italo disco and Balearic measured nearly one channel (correlation 0.97): their chords and echoes are opened out.
  italo: { side: 4, from: 400, air: 1.5, airFrom: 6000, lift: 0 },
  balearic: { side: 5, from: 300, air: 1.5, airFrom: 6000, lift: 0 },
};

/** A soft ceiling: a straight line up to 0.7 of full level, then a curve that never passes 0.98. */
const CEILING = ((): Float32Array<ArrayBuffer> => {
  const c = new Float32Array(2049);
  for (let i = 0; i < c.length; i++) {
    const x = (i / (c.length - 1)) * 4 - 2;   // drawn for -2 to 2: a peak over full level still meets the curve
    const a = Math.abs(x);
    const y = a <= 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28);
    c[i] = Math.sign(x) * y;
  }
  return c;
})();

/** The finish for `mood` in front of `into`: returns where the station's compressor connects (`into` itself for a style with none). */
export function finish(ctx: BaseAudioContext, mood: LofiMood, into: AudioNode): AudioNode {
  const f = FINISH[mood];
  // A context with no channel splitter (a test's stand-in, an old engine) plays the mix as it is.
  if (!f || typeof ctx.createChannelSplitter !== 'function') return into;
  const input = ctx.createBiquadFilter();
  input.type = 'highshelf';
  input.frequency.value = f.airFrom;
  input.gain.value = f.air;
  // Left and right pass straight through; the side above `from` is added to the left and taken from the right.
  const split = ctx.createChannelSplitter(2);
  const merge = ctx.createChannelMerger(2);
  let chain: AudioNode = input;
  if (f.scoop) {
    const dip = ctx.createBiquadFilter();
    dip.type = 'peaking';
    dip.frequency.value = f.scoop[1];
    dip.Q.value = 1.2;
    dip.gain.value = f.scoop[0];
    chain = chain.connect(dip);
  }
  if (f.mid) {
    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = f.mid[1];
    mid.Q.value = 0.8;
    mid.gain.value = f.mid[0];
    chain = chain.connect(mid);
  }
  chain.connect(split);
  split.connect(merge, 0, 0);
  split.connect(merge, 1, 1);
  const side = ctx.createGain();
  side.channelCount = 1;
  side.channelCountMode = 'explicit';
  const half = ctx.createGain();
  half.gain.value = 0.5;
  const minusHalf = ctx.createGain();
  minusHalf.gain.value = -0.5;
  split.connect(half, 0).connect(side);
  split.connect(minusHalf, 1).connect(side);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = f.from;
  hp.Q.value = Math.SQRT1_2;
  const more = ctx.createGain();
  more.gain.value = 10 ** (f.side / 20) - 1;
  const flip = ctx.createGain();
  flip.gain.value = -1;
  side.connect(hp).connect(more);
  if (usesElectroMixBus(mood)) {
    // Short early reflections from the centre, opposite on the two channels.
    // Their sum cancels in mono. Keep both paths clear of the sub.
    const middle = ctx.createGain();
    middle.channelCount = 1;
    middle.channelCountMode = 'explicit';
    chain.connect(middle);
    for (const [hz, q, seconds, amount] of [[410, 1.25, 0.013, 0.29], [8200, 0.78, 0.007, mood === 'electro' ? 0.32 : 0.38]] as const) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = hz;
      band.Q.value = q;
      const reflection = ctx.createDelay(0.03);
      reflection.delayTime.value = seconds;
      const send = ctx.createGain();
      send.gain.value = amount;
      middle.connect(band).connect(reflection).connect(send);
      send.connect(merge, 0, 0);
      send.connect(flip);
    }
  }
  more.connect(merge, 0, 0);
  more.connect(flip).connect(merge, 0, 1);
  if (f.lift === undefined) { merge.connect(into); return input; }
  const up = ctx.createGain();
  // The shaper reads -1 to 1 across its curve, and the curve is drawn for -2 to 2, so the signal goes in at half.
  up.gain.value = 0.5 * 10 ** (f.lift / 20);
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = CEILING;
  ceiling.oversample = '2x';
  merge.connect(up).connect(ceiling).connect(into);
  return input;
}
