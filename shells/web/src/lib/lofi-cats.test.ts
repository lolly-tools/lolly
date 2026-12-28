// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAT_CALLS, CAT_LEADS, MEOW_MOODS } from '../../../../engine/src/lofi-meow.ts';
import { mulberry32 } from '../../../../engine/src/zzfx-compose.ts';
import { singWord } from './lofi-word.ts';
import { catPcm } from './lofi-cats.ts';
import { composeTrack, musicStateParams, parseMusicState } from './music-state.ts';

test('every cat has a distinct, repeatable voice with a soft attack and release', () => {
  const sounds = [...CAT_LEADS, ...CAT_CALLS, 'meowee', 'catChoir', 'catPluck', 'purr', 'tomcat', 'dubMeow', 'dubKitten', 'ruff'] as const;
  const takes = new Set<string>();
  for (const kind of sounds) {
    const x = catPcm(kind, 44100, 62, 0.29, 41);
    assert.deepEqual(x, catPcm(kind, 44100, 62, 0.29, 41));
    assert.ok(x.length >= 0.29 * 44100 && x.every(s => Math.abs(s) <= 0.79), kind);
    assert.ok(Math.abs(x[0]!) < 0.001 && Math.abs(x.at(-1)!) < 0.001, kind);
    assert.ok(x.some(s => Math.abs(s) > 0.3), kind);
    takes.add(x.slice(1000, 1100).join());
  }
  assert.equal(takes.size, sounds.length);
  assert.notDeepEqual(catPcm('kitten', 48000, 72, 0.5, 1, 65), catPcm('kitten', 48000, 72, 0.5, 1, 69));
});

test('cat instruments and Meowee travel in links and the voices switch leaves the tune playing', () => {
  for (const mood of [...MEOW_MOODS, 'electro']) {
    const state = parseMusicState('style=' + mood + '&lead=kitten&keys=catChoir&bass=purr&tag=meowee&seed=101');
    assert.deepEqual([state.mood, state.lead, state.keys, state.bass, state.tag], [mood, 'kitten', 'catChoir', 'purr', 'meowee']);
    assert.deepEqual(parseMusicState(musicStateParams(state)), state);
    assert.ok(composeTrack(state).some(b => b.notes.some(n => n.voice === 'tag')));
    state.quiet = ['voices'];
    const notes = composeTrack(state).flatMap(b => b.notes);
    assert.ok(!notes.some(n => n.voice === 'cat' || n.voice === 'ruff' || n.voice === 'tag'));
    assert.ok(notes.some(n => n.voice === 'lead'));
  }
});

function energy(x: Float32Array, hz: number, sr: number, start: number): number {
  let re = 0, im = 0;
  for (let i = Math.round(start * sr); i < Math.round((start + 0.04) * sr); i++) {
    const a = 2 * Math.PI * i * hz / sr;
    re += x[i]! * Math.cos(a);
    im += x[i]! * Math.sin(a);
  }
  return Math.hypot(re, im);
}

test('a clear kitten sings an octave above the big cat and the dub drop retains its original register', () => {
  const sr = 44100;
  const kitten = catPcm('kitten', sr, 69, 1, 101);
  const adult = catPcm('meow', sr, 69, 1, 101);
  const dub = catPcm('dubKitten', sr, 69, 1, 101);
  assert.ok(energy(kitten, 880, sr, 0.46) > 10 * energy(kitten, 440, sr, 0.46));
  assert.ok(energy(adult, 440, sr, 0.46) > energy(adult, 880, sr, 0.46));
  assert.ok(energy(dub, 440, sr, 0.46) > 10 * energy(kitten, 440, sr, 0.46));
});

test('a call starts with the low M and tied notes go straight to the sung pitch', () => {
  const sr = 44100;
  const crossings = (samples: Float32Array): number => {
    let count = 0;
    for (let i = Math.round(sr * 0.04); i < Math.round(sr * 0.11); i++) {
      if (samples[i - 1]! < 0 && samples[i]! >= 0) count++;
    }
    return count;
  };
  for (const kind of ['kitten', 'meow', 'meowee'] as const) {
    const note = kind === 'meowee' ? 61 : 69;
    const attack = catPcm(kind, sr, note, 0.66, 101);
    const hum = attack.slice(Math.round(sr * 0.04), Math.round(sr * 0.11));
    assert.ok(hum.some(v => Math.abs(v) > 0.17), kind);
    assert.ok(crossings(attack) >= 12 && crossings(attack) <= 26, kind);
    if (kind !== 'meowee') {
      const repeat = catPcm(kind, sr, note, 0.66, 101, note);
      assert.ok(crossings(repeat) > 1.5 * crossings(attack), kind);
    }
  }
});

test('the bark and meows keep headroom and avoid sharp jumps between samples', () => {
  for (const sr of [44100, 48000]) for (const seed of [101, 138, 175, 212]) {
    for (const kind of ['ruff', 'kitten', 'meowee', 'meow'] as const) {
      const x = catPcm(kind, sr, kind === 'meowee' ? 61 : 73, 0.45, seed);
      let change = 0, power = 0;
      for (let i = 1; i < x.length; i++) {
        power += x[i]! ** 2;
        change += (x[i]! - x[i - 1]!) ** 2;
      }
      assert.ok(x.every(v => Math.abs(v) < 0.71), kind);
      assert.ok(change / power < (kind === 'ruff' ? 0.032 : 0.085), kind + ' ' + change / power);
    }
  }
});

test('the kitten keeps climbing on a slur across the top of its register', () => {
  for (const sr of [44100, 48000]) {
    for (let midi = 69; midi <= 74; midi++) {
      const x = catPcm('kitten', sr, midi, 0.38, 101, midi - 1, true);
      const hz = 880 * 2 ** ((midi - 69) / 12);
      assert.ok(energy(x, hz, sr, 0.1) > 2 * energy(x, hz / 2, sr, 0.1), String(midi));
    }
  }
});

test('high kitten notes keep their pitch with a quieter pulse an octave below', () => {
  for (const sr of [44100, 48000]) for (const midi of [78, 79, 80]) {
    const x = catPcm('kitten', sr, midi, 0.48, 101);
    const hz = 880 * 2 ** ((midi - 69) / 12);
    const top = energy(x, hz, sr, 0.24), lower = energy(x, hz / 2, sr, 0.24);
    assert.ok(lower > 0.3 * top && lower < top, String(midi));
  }
});

test('Meowee joins the held Lolly vowel without a dip and preserves its vibrato and release', () => {
  for (const sr of [44100, 48000]) for (const midi of [55, 61, 64, 65]) {
    const seed = 138, rand = mulberry32(seed);
    const x = catPcm('meowee', sr, midi, 0.95, seed);
    const word: [Float32Array, Float32Array] = [new Float32Array(x.length), new Float32Array(x.length)];
    singWord(word, sr, midi, 1.14 + 0.064 * rand(), rand);
    const power = (from: number, to: number): number => {
      const y = x.subarray(Math.round(sr * from), Math.round(sr * to));
      return y.reduce((sum, v) => sum + v * v, 0) / y.length;
    };
    const vowel = power(0.43, 0.49);
    for (let ms = 385; ms <= 425; ms += 5) {
      assert.ok(power(ms / 1000, (ms + 20) / 1000) > 0.45 * vowel, String(ms));
    }
    // Compare the waveform up to a single gain change.
    let xx = 0, yy = 0, xy = 0;
    for (let i = Math.round(sr * 0.43); i < x.length; i++) {
      xx += x[i]! ** 2;
      yy += word[0][i]! ** 2;
      xy += x[i]! * word[0][i]!;
    }
    assert.ok(xy / Math.sqrt(xx * yy) > 0.99999, String(midi));
  }
});

test('the growl leads into a much louder bark and a short breath', () => {
  for (const sr of [44100, 48000]) {
    for (const seed of [101, 138, 175, 212]) {
      const x = catPcm('ruff', sr, 65, 0.47, seed);
      const power = (a: number, b: number): number => {
        const part = x.subarray(Math.round(a * x.length), Math.round(b * x.length));
        return part.reduce((sum, y) => sum + y * y, 0) / part.length;
      };
      const start = power(0, 0.24), bark = power(0.32, 0.53), breath = power(0.63, 0.76);
      assert.ok(start > 0.003 * bark && start < 0.07 * bark);
      assert.ok(breath > 0.005 * bark && breath < 0.4 * bark);
      assert.ok(power(0.9, 1) < 0.001 * bark);
    }
  }
});

test('the first melody waits for the held vowel in every MeowCore flavour', () => {
  for (const mood of MEOW_MOODS) {
    for (const tempo of ['', '&bpm=220', '&bpm=50']) {
      const state = parseMusicState('style=' + mood + '&bars=32&seed=101' + tempo);
      const bar = composeTrack(state)[0]!;
      const tag = bar.notes.find(n => n.voice === 'tag')!;
      const seconds = tag.dur * 60 / bar.tune.bpm;
      assert.ok(Math.abs(seconds - catPcm('meowee', 44100, tag.midi, seconds, 101).length / 44100) < 0.001);
      assert.ok(bar.notes.every(n => n.voice !== 'lead' || n.beat >= tag.dur), mood + tempo);
    }
  }
});
