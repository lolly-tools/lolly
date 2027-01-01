// SPDX-License-Identifier: MPL-2.0
/**
 * The Lofi station's audio graph, checked against a fake AudioContext.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/lib/lofi-station.test.ts
 *
 * Node has no Web Audio, so a fake context records every node and every automation
 * call. What is pinned:
 *  - every mood, and every instrument, kit and groove a tune can draw, schedules only
 *    finite values at finite, non-negative times, and never an exponential ramp to zero
 *    or below (a browser throws on that, and the voice would go silent);
 *  - the drums switch takes the kit out (no kick oscillator, fewer noise bursts) and
 *    leaves the music;
 *  - skipping fades out what the old tune left ringing rather than cutting it;
 *  - the same seed and settings schedule the same notes (an offline render repeats);
 *  - the tuba's variant level applies where a bass plays whole, not in a stacked style or
 *    in its own band's tunes, whose fader sets the tuba's level.
 *
 * The sound itself (levels, the visualizer's bands, how it feels) was tuned by
 * measurement in a real browser and by ear; none of that can be checked here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bassVariant, cueTrack, LofiStation, LOFI_MIX } from './lofi-station.ts';
import { composeTrack, createScoreEditor, parseMusicState, trackSettings } from './music-state.ts';
import { bowRequest, keepBow, keys as strings, renderBow } from './lofi-string-section.ts';
import { StringLookahead } from './lofi-lookahead.ts';
import { sampleBank } from './lofi-sample-bank.ts';
import type { LofiSettings } from './lofi-station.ts';
import { STACKS } from './lofi-bass-stack.ts';
import {
  composeLofiTune, LOFI_MOODS, LOFI_KEYS, LOFI_LEADS, LOFI_BASSES, LOFI_SNARES, LOFI_HATS, LOFI_GROOVES, type LofiBar,
} from '../../../../engine/src/lofi-compose.ts';

type Ev = [kind: string, value: number, time: number];

class FakeParam {
  value = 0;
  events: Ev[] = [];
  readonly owner: string;
  constructor(owner: string) { this.owner = owner; }
  /** Value curves' spans: a browser throws on any other event inside one, [start, start + duration). */
  private curves: Array<[number, number]> = [];
  private add(kind: string, v: number, t: number): this {
    assert.ok(Number.isFinite(v), `${this.owner}: ${kind} to ${v}`);
    assert.ok(Number.isFinite(t) && t >= 0, `${this.owner}: ${kind} at time ${t}`);
    assert.ok(!this.curves.some(([a, d]) => t >= a && t < a + d), `${this.owner}: ${kind} at ${t} inside a value curve, which throws in a browser`);
    this.events.push([kind, v, t]);
    return this;
  }
  setValueCurveAtTime(values: ArrayLike<number>, t: number, duration: number): this {
    assert.ok(values.length >= 2 && Array.from(values).every(Number.isFinite), `${this.owner}: a curve of sound values`);
    assert.ok(Number.isFinite(duration) && duration > 0, `${this.owner}: a curve lasting ${duration}`);
    assert.ok(!this.events.some(([, , at]) => at >= t && at < t + duration), `${this.owner}: a curve at ${t} over another event, which throws in a browser`);
    this.add('curve', values[values.length - 1]!, t);
    this.curves.push([t, duration]);
    return this;
  }
  setValueAtTime(v: number, t: number): this { return this.add('set', v, t); }
  linearRampToValueAtTime(v: number, t: number): this { return this.add('lin', v, t); }
  exponentialRampToValueAtTime(v: number, t: number): this {
    assert.ok(v > 0, `${this.owner}: an exponential ramp to ${v} throws in a browser`);
    return this.add('exp', v, t);
  }
  setTargetAtTime(v: number, t: number, k: number): this {
    assert.ok(Number.isFinite(k) && k > 0, `${this.owner}: a time constant of ${k}`);
    return this.add('target', v, t);
  }
  cancelScheduledValues(): this { return this; }
}

class FakeNode {
  outs: unknown[] = [];
  connect<T>(to: T): T { this.outs.push(to); return to; }
  disconnect(): void { this.outs = []; }
}
class FakeGain extends FakeNode { gain = new FakeParam('gain'); }
class FakeOsc extends FakeNode {
  onended: (() => void) | null = null;
  type = 'sine';
  frequency = new FakeParam('osc.frequency');
  detune = new FakeParam('osc.detune');
  setPeriodicWave(): void { /* the record's eccentric pull */ }
  start(t = 0): void { assert.ok(Number.isFinite(t)); }
  stop(t = 0): void { assert.ok(Number.isFinite(t)); }
}
class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam('filter.frequency');
  Q = new FakeParam('filter.Q');
  gain = new FakeParam('filter.gain');
}
class FakePanner extends FakeNode { pan = new FakeParam('panner.pan'); }
class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  playbackRate = new FakeParam('source.playbackRate');
  detune = new FakeParam('source.detune');
  start(t = 0, offset = 0): void { assert.ok(Number.isFinite(t) && Number.isFinite(offset)); }
  stop(): void { /* ends */ }
}
class FakeCtx {
  state = 'running';
  currentTime = 0;
  rooms = 0;
  sampleRate = 4000;   // small, so the station's seeded buffers are cheap to fill
  destination = new FakeNode();
  oscs: FakeOsc[] = [];
  gains: FakeGain[] = [];
  sources: FakeSource[] = [];
  createGain(): FakeGain { const n = new FakeGain(); this.gains.push(n); return n; }
  createOscillator(): FakeOsc { const n = new FakeOsc(); this.oscs.push(n); return n; }
  createBiquadFilter(): FakeFilter { return new FakeFilter(); }
  createStereoPanner(): FakePanner { return new FakePanner(); }
  createChannelSplitter(): FakeNode { return new FakeNode(); }
  createChannelMerger(): FakeNode { return new FakeNode(); }
  createBufferSource(): FakeSource { const n = new FakeSource(); this.sources.push(n); return n; }
  createBuffer(channels: number, n: number): { getChannelData: (c: number) => Float32Array; length: number; numberOfChannels: number } {
    const data = Array.from({ length: channels }, () => new Float32Array(n));
    return { getChannelData: (c: number) => data[c]!, length: n, numberOfChannels: channels };
  }
  delays: Array<FakeNode & { delayTime: FakeParam }> = [];
  createDelay(): FakeNode & { delayTime: FakeParam } { const d = Object.assign(new FakeNode(), { delayTime: new FakeParam('delayTime') }); this.delays.push(d); return d; }
  createConvolver(): FakeNode & { buffer: unknown } { this.rooms++; return Object.assign(new FakeNode(), { buffer: null }); }
  createWaveShaper(): FakeNode & { curve: unknown; oversample: string } { return Object.assign(new FakeNode(), { curve: null, oversample: 'none' }); }
  createDynamicsCompressor(): FakeNode & Record<'threshold' | 'knee' | 'ratio' | 'attack' | 'release', FakeParam> {
    return Object.assign(new FakeNode(), {
      threshold: new FakeParam('threshold'), knee: new FakeParam('knee'), ratio: new FakeParam('ratio'),
      attack: new FakeParam('attack'), release: new FakeParam('release'),
    });
  }
  createPeriodicWave(): object { return {}; }
}

function play(seed: number, settings: LofiSettings, seconds = 40): FakeCtx {
  const ctx = new FakeCtx();
  const station = new LofiStation(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode, seed, settings);
  station.scheduleAll(seconds);
  return ctx;
}
const base: LofiSettings = { mood: 'warm', drums: true, texture: 0.5 };

test('every mood, instrument, kit and groove schedules only sound values', () => {
  for (const mood of LOFI_MOODS) play(11, { ...base, mood });
  for (const keys of LOFI_KEYS) play(12, { ...base, style: { keys } });
  for (const lead of LOFI_LEADS) play(13, { ...base, style: { lead } });
  for (const bass of LOFI_BASSES) play(14, { ...base, style: { bass } });
  for (const snare of LOFI_SNARES) play(15, { ...base, style: { snare } });
  for (const hats of LOFI_HATS) play(16, { ...base, style: { hats } });
  for (const groove of LOFI_GROOVES) play(17, { ...base, style: { groove } });
  for (const texture of [0, 1]) play(18, { ...base, texture, style: { crunch: true } });
});

test('lofi house plays its deep-house bass: a saw on each take of a note and a sine under the first, each settling into its pitch', () => {
  const ctx = play(61, { ...base, mood: 'lofiHouse' }, 90);
  // A bass note starts 1.2 per cent sharp and settles on its pitch, a bass's register (under 140 Hz).
  const settling = (type: string) => ctx.oscs.filter(o => o.type === type && o.frequency.events.length >= 2
    && o.frequency.events[1]![0] === 'exp' && o.frequency.events[1]![1] < 140 && Math.abs(o.frequency.events[0]![1] / o.frequency.events[1]![1] - 1.012) < 1e-6).length;
  assert.ok(settling('sine') > 20, `sines under the bass notes (${settling('sine')})`);
  // A drop's note is two takes (lib/lofi-bass-stack.ts), the second without the sine; a quieter section's is one.
  const saws = settling('sawtooth');
  assert.ok(saws > settling('sine') && saws <= 2 * settling('sine'), `a saw on every take (${saws} saws, ${settling('sine')} sines)`);
});

test('lofi house seats its bass 7.5 dB up: the same deep bass plays that much louder there than in another style', () => {
  // A deep bass note's level: a ramp from silence to its peak, then settling to 0.82 of the peak.
  const peaks = (mood: LofiSettings['mood']): number[] => play(62, { ...base, mood, style: { bass: 'deep' } }, 120).gains
    .filter(g => g.gain.events.length >= 4 && g.gain.events[1]![0] === 'exp' && g.gain.events[2]![0] === 'target'
      && Math.abs(g.gain.events[2]![1] - g.gain.events[1]![1] * 0.82) < 1e-9)
    .map(g => g.gain.events[1]![1]);
  const house = peaks('lofiHouse');
  const disco = peaks('nudisco');
  assert.ok(house.length > 20 && disco.length > 20, `bass notes in both (${house.length}, ${disco.length})`);
  // The most common level is the same note in both: an offbeat at full level (velocity 0.8).
  const usual = (xs: number[]): number => {
    const count = new Map<number, number>();
    for (const x of xs) count.set(Math.round(x * 1e6), (count.get(Math.round(x * 1e6)) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0] / 1e6;
  };
  // Both styles stack their bass (lib/lofi-bass-stack.ts), each at its own take level, so
  // the seat is what is left once the two stacks' take levels are taken out.
  const stacks = 20 * Math.log10(STACKS.lofiHouse!.take / STACKS.nudisco!.take);
  const db = 20 * Math.log10(usual(house) / usual(disco)) - stacks;
  assert.ok(Math.abs(db - 7.5) < 0.01, `the usual note is ${db.toFixed(2)} dB up`);
});

test('the tuba comes up to the other basses where a bass plays whole, and nowhere else', () => {
  const barOf = (mood: LofiSettings['mood']): LofiBar => composeLofiTune(5, mood)[4]!;
  // Measured soloed and K-weighted, the tuba sat 8.8 dB under the round bass in the styles
  // where a bass plays whole: its variant takes the difference there.
  for (const mood of ['country', 'jazz', 'reggae', 'salsa'] as const) {
    assert.ok(Math.abs(20 * Math.log10(bassVariant('tuba', barOf(mood)) / bassVariant('round', barOf(mood))) - 8.8) < 0.05, mood);
  }
  // A stack's sub carries its low end and the tuba already sat level there; in its own band
  // the band's fader sets it, so a variant on top would raise it twice.
  for (const mood of [...Object.keys(STACKS), 'oompa'] as Array<LofiSettings['mood']>) {
    assert.equal(bassVariant('tuba', barOf(mood)), 1, mood);
  }
  // Every other bass keeps its one level in every style.
  for (const mood of ['country', 'dubstep', 'oompa'] as const) assert.equal(bassVariant('slap', barOf(mood)), 1.6, mood);
});

test('botanica plays its place, its pads and its glitches, and catches the mix in a repeat', () => {
  // Seed 2's tune is a glitchy groove (162 bpm): every kind of botanica note in its first two minutes.
  const ctx = play(2, { ...base, mood: 'botanica' }, 120);
  const empty = ctx.sources.filter(s => (s.buffer as { length?: number } | null)?.length === 0);
  assert.ok(ctx.sources.some(s => s.loop), 'a bed loops under the music');
  // The beds, the pads and the glitches render at half the context's rate: their buffers are filled, not empty.
  const filled = ctx.sources.filter(s => {
    const b = s.buffer as { getChannelData?: (c: number) => Float32Array } | null;
    return b?.getChannelData?.(0).some(v => v !== 0) ?? false;
  });
  assert.ok(filled.length > 40, `the place, the pads and the glitches sound (${filled.length} filled buffers)`);
  assert.equal(empty.length, 0, 'no empty buffer is played');
  // A repeat gates the mix: the gate's gain falls to nothing and comes back, at least once.
  const gated = ctx.gains.filter(g => g.gain.events.some(e => e[0] === 'lin' && e[1] === 0) && g.gain.events.some(e => e[0] === 'lin' && e[1] === 1));
  assert.ok(gated.length >= 2, `the beat repeater's gate and wet gain move (${gated.length})`);
});

test('a console rewind stops the tape under the music, and only a tune with one wires the tape in', () => {
  // Sugar's seed 2024 rewinds into its first drop, about 40 s in (engine/src/lofi-console.ts).
  const stops = (c: FakeCtx): number => c.delays.filter(d => d.delayTime.events.some(e => e[0] === 'curve')).length;
  const sugar = play(2024, { ...base, mood: 'sugar' }, 45);
  assert.equal(stops(sugar), 1, 'one delay line follows the tape stop\'s curve');
  assert.equal(stops(play(2024, { ...base, mood: 'warm' }, 45)), 0, 'none in a style without the console');
  // The same tune with its FM effects taken out (as the console switch does): no tape, and one delay line fewer.
  const without = play(2024, { ...base, mood: 'sugar', shape: bar => ({ ...bar, notes: bar.notes.filter(n => n.voice !== 'fm') }) }, 45);
  assert.equal(stops(without), 0, 'no tape stop without the rewind');
  assert.equal(without.delays.length + 1, sugar.delays.length, 'the tape is the only delay line the rewind adds');
});

test('the drums switch takes the kit out and leaves the music', () => {
  const style = { kick: 50, hats: 'hat' as const, snare: 'snare' as const };
  const on = play(21, { ...base, style }, 60);
  const off = play(21, { ...base, drums: false, style }, 60);
  // Every kind of kick in the kits (lib/lofi-drums.ts) settles on its tuning: 50 Hz, or a
  // feathered kick's a little below, or metal's click a little above.
  const kicks = (c: FakeCtx): number => c.oscs.filter(o => o.frequency.events.some(e => [50, 50 * 0.92, 50 * 1.15].includes(e[1] as number))).length;
  assert.ok(kicks(on) > 0, 'kicks with the drums on');
  assert.equal(kicks(off), 0, 'none with them off');
  assert.ok(off.sources.length < on.sources.length, 'and fewer noise bursts (snare, hats)');
  assert.ok(off.oscs.length > 20, 'the music still plays');
});

test('skipping fades out what the old tune left ringing', () => {
  const ctx = new FakeCtx();
  const station = new LofiStation(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode, 31, base);
  station.scheduleAll(10);
  const before = ctx.gains.length;
  station.skip(32);
  const faded = ctx.gains.slice(0, before).filter(g => g.gain.events.some(([kind, v]) => kind === 'target' && v === 0));
  assert.ok(faded.length >= 4, 'the old tune\'s four lanes fade to silence');
});

test('the same seed and settings schedule the same notes', () => {
  const freqs = (c: FakeCtx): number[] => c.oscs.map(o => o.frequency.events[0]?.[1] ?? 0);
  assert.deepEqual(freqs(play(41, base, 20)), freqs(play(41, base, 20)));
  assert.notDeepEqual(freqs(play(41, base, 20)), freqs(play(42, base, 20)));
});

test('playing live announces every bar from the very first, which is how the dock learns the tune', async () => {
  const ctx = new FakeCtx();
  const station = new LofiStation(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode, 51, base);
  const heard: number[] = [];
  station.onBar = (bar) => heard.push(bar.index);
  station.start();
  await new Promise((r) => setTimeout(r, 300));   // the first bar starts 0.1 s in, on the fake clock that never moves
  station.stop();
  assert.equal(heard[0], 0, 'bar 0 is announced');
  assert.equal(station.current?.index, 0);
  assert.equal(station.current?.tune.seed, 51);
});

test('the two electronic singers schedule complete songs with a master pause before each drop', () => {
  for (const lead of ['airVocal', 'smoothVocal'] as const) {
    const ctx = play(101, { ...base, mood: 'electro', style: { lead }, bars: 64 }, 140);
    const gate = ctx.gains.find(g => {
      const events = g.gain.events;
      return events.length === 8 && events.every(([, v], i) => v === ([1, 0, 0, 1] as const)[i % 4]);
    });
    assert.ok(gate, lead);
    const events = gate.gain.events;
    assert.ok(events[2]![2] - events[1]![2] > 0.19);
    assert.ok(events[6]![2] - events[5]![2] > 0.3);
  }
});

test('a section edit reuses the rest of the score and still agrees with a fresh render', () => {
  const edit = createScoreEditor();
  const state = parseMusicState('style=botanica&seed=439730&bars=64&waves=1');
  const original = edit(state);
  const first = original[0]!.section;
  const later = original.findIndex(b => b.section !== first);
  assert.ok(later > 0);
  state.mix.keys = 0.25;
  assert.ok(edit(state).every((bar, i) => bar === original[i]));
  state.sections[first] = { bass: 'synth' };
  const changed = edit(state);
  assert.deepEqual(changed, composeTrack(state));
  assert.equal(changed[later], original[later]);
  state.sections[first]!.bass = 'upright';
  assert.deepEqual(edit(state), composeTrack(state));
  delete state.sections[first];
  assert.deepEqual(edit(state), original);
  state.transpose = 2;
  assert.deepEqual(edit(state), composeTrack(state));
  state.seed++;
  assert.deepEqual(edit(state), composeTrack(state));
});

test('rapid cues share the rooms, announce only the last bar and disconnect on Stop', t => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const ctx = new FakeCtx();
  const audio = ctx as unknown as BaseAudioContext;
  const state = parseMusicState('style=botanica&seed=439730&bars=64');
  const score = composeTrack(state);
  const cue = (pos: number, last: LofiStation | null) => cueTrack(last, audio, audio.destination,
    state.seed, trackSettings(state, pos, score), LOFI_MIX);
  const station = cue(0, null);
  const output = ctx.gains.find(g => g.outs.includes(ctx.destination))!;
  const rooms = ctx.rooms;
  assert.ok(rooms > 0);
  const announced: LofiBar[] = [];
  station.onBar = bar => { announced.push(bar); };
  for (const pos of [7, 1, 5, 0, 3]) assert.equal(cue(pos, station), station);
  assert.equal(ctx.rooms, rooms);
  const later = score.slice();
  later[7] = { ...later[7]! };
  assert.equal(station.updateScore(later), true);
  const audible = later.slice();
  audible[3] = { ...audible[3]! };
  assert.equal(station.updateScore(audible), false);
  t.mock.timers.tick(150);
  assert.deepEqual(announced, [score[3]]);
  assert.equal(station.currentPos, 3);
  assert.equal(station.recue(state.seed + 1, trackSettings(state, 0, score), LOFI_MIX), false);
  cue(1, station);
  station.stop();
  station.stop();
  ctx.oscs[0]!.onended?.();
  t.mock.timers.tick(500);
  assert.equal(output.outs.length, 0);
  assert.equal(announced.length, 1);
});

test('sample banks evict by recency, stereo byte cost and count, separately per context', () => {
  const bank = sampleBank(1, 2);
  const audio = new FakeCtx() as unknown as BaseAudioContext;
  const samples = bank(audio);
  const small = audio.createBuffer(1, 65536, 4000);
  const large = audio.createBuffer(2, 131072, 4000);
  samples.set('a', small);
  samples.set('b', small);
  assert.equal(samples.get('a'), small);
  samples.set('c', small);
  assert.equal(samples.get('b'), undefined);
  assert.equal(samples.get('a'), small);
  samples.set('d', large);
  assert.equal(samples.get('c'), undefined);
  assert.equal(samples.get('a'), undefined);
  samples.set('e', audio.createBuffer(2, 131073, 4000));
  assert.equal(samples.get('e'), undefined);
  assert.equal(samples.get('d'), large);
  assert.equal(bank(new FakeCtx() as unknown as BaseAudioContext).get('d'), undefined);
});

test('a prepared string note plays identical samples and reuses the audio buffer', () => {
  function strike(ctx: FakeCtx): AudioBuffer {
    const audio = ctx as unknown as BaseAudioContext;
    strings({ ctx: audio, rng: () => 0, noise: {} as AudioBuffer }, audio.destination, 0, 60, 0.65, 0.5);
    return ctx.sources.at(-1)!.buffer as AudioBuffer;
  }
  const ctx = new FakeCtx();
  const req = bowRequest(ctx.sampleRate, 60, 0.65, 0.5, 0);
  const prepared = keepBow(ctx as unknown as BaseAudioContext, req, renderBow(req));
  assert.equal(strike(ctx), prepared);
  assert.deepEqual(strike(new FakeCtx()).getChannelData(0), prepared.getChannelData(0));
});

test('a cold jump waits for both takes, the last tap wins and Stop cancels the worker', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  const work: Array<() => void> = [];
  let stopped = false;
  class WorkerStub {
    onmessage?: (event: { data: ReturnType<typeof renderBow> }) => void;
    postMessage(request: ReturnType<typeof bowRequest>): void {
      work.push(() => this.onmessage?.({ data: renderBow(request) }));
    }
    terminate(): void { stopped = true; }
  }
  Object.defineProperty(globalThis, 'Worker', { value: WorkerStub, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'Worker', previous);
    else Reflect.deleteProperty(globalThis, 'Worker');
  });
  const audio = new FakeCtx() as unknown as BaseAudioContext;
  const warm = new StringLookahead(audio);
  const bar = composeTrack(parseMusicState('style=botanica&seed=439730'))[0]!;
  const score: LofiBar[] = [60, 64, 68].map(midi => ({
    ...bar, voices: { keys: 'strings' }, notes: [{ voice: 'keys', midi, beat: 0, vel: 0.8, dur: 1 }],
  }));
  const heard: number[] = [];
  const tap = (pos: number) => warm.beforeCue(score, pos, 1, 1, () => { heard.push(pos); });
  tap(0);
  tap(1);
  assert.equal(work.length, 1);
  work.shift()!(); // The superseded note.
  work.shift()!(); // First take at the destination.
  assert.equal(heard.length, 0);
  work.shift()!();
  assert.deepEqual(heard, [1]);
  tap(1);
  assert.deepEqual(heard, [1, 1]);
  tap(2);
  warm.stop();
  work.shift()!();
  t.mock.timers.tick(5000);
  assert.equal(stopped, true);
  assert.deepEqual(heard, [1, 1]);

  const stalled = new StringLookahead(audio);
  stalled.beforeCue(score, 2, 1, 1, () => { heard.push(2); });
  t.mock.timers.tick(5000);
  work.shift()!();
  assert.deepEqual(heard, [1, 1, 2]);
});
