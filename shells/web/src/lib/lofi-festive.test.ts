// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castanets, sleighBells, struck, timpani, tubularBell, whip, FESTIVE_LEADS, FESTIVE_PERCUSSION } from './lofi-festive.ts';
import { JINGLE_PERCUSSION } from '../../../../engine/src/lofi-jingle.ts';
import { LOFI_LEADS } from '../../../../engine/src/lofi-compose.ts';

const SR = 44100;
/** The level (dB) of a frequency between two times (a Hann-windowed DFT bin). */
function level(x: Float32Array, hz: number, a: number, b: number): number {
  const w = (2 * Math.PI * hz) / SR, i0 = Math.floor(a * SR), i1 = Math.min(x.length, Math.floor(b * SR));
  let re = 0, im = 0;
  for (let i = i0; i < i1; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - i0)) / (i1 - i0)); re += x[i]! * h * Math.cos(w * i); im += x[i]! * h * Math.sin(w * i); }
  return 10 * Math.log10(re * re + im * im + 1e-30);
}
const rms = (x: Float32Array, a: number, b: number): number => { let s = 0; const i1 = Math.min(x.length, Math.floor(b * SR)); for (let i = Math.floor(a * SR); i < i1; i++) s += x[i]! ** 2; return 10 * Math.log10(s / ((b - a) * SR) + 1e-30); };
const peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** The share of a sound's energy above `hz` (0 to 1), by a one-pole split. */
function above(x: Float32Array, hz: number): number {
  const pole = Math.exp((-2 * Math.PI * hz) / SR);
  let lp = 0, hi = 0, all = 0;
  for (const v of x) { lp = pole * lp + (1 - pole) * v; hi += (v - lp) ** 2; all += v * v; }
  return hi / all;
}

test('the kinds are the composer\'s, and the leads are leads the composer can choose', () => {
  assert.deepEqual([...FESTIVE_PERCUSSION], [...JINGLE_PERCUSSION]);
  for (const lead of FESTIVE_LEADS) assert.ok((LOFI_LEADS as readonly string[]).includes(lead), lead);
});

test('every sound is finite, starts and ends at rest, stays under full scale and is the same for the same seed', () => {
  const sounds: Record<string, () => Float32Array> = {
    shake: () => sleighBells(SR, 0.8, 0.05, 3), long: () => sleighBells(SR, 0.8, 0.9, 3), bell: () => tubularBell(SR, 262, 0.9, 3),
    drum: () => timpani(SR, 98, 0.9, 3), clap: () => castanets(SR, 0.9, 3), roll: () => castanets(SR, 0.9, 3, 0.2), crack: () => whip(SR, 1, 3),
    glock: () => struck('glockenspiel', SR, 1760, 0.9, 3), celesta: () => struck('celesta', SR, 880, 0.9, 3), box: () => struck('musicbox', SR, 1760, 0.9, 3),
  };
  for (const [name, make] of Object.entries(sounds)) {
    const x = make();
    assert.ok(x.every(Number.isFinite), name);
    assert.ok(peak(x) > 0.02 && peak(x) < 1, `${name} peaks at ${peak(x).toFixed(3)}`);
    assert.ok(Math.abs(x[0]!) < 0.01 && Math.abs(x[x.length - 1]!) < 0.001, `${name} starts and ends at rest`);
    assert.deepEqual(make(), x, `${name} is the same again`);
  }
});

test('sleigh bells are a high shimmer with no note; a long shake lasts as long as it is asked to', () => {
  const x = sleighBells(SR, 0.8, 0.05, 5);
  assert.ok(above(x, 800) > 0.85, `nearly all of it is high: ${above(x, 800).toFixed(2)}`);
  // No one band holds the sound: the bells are spread from about 2 kHz to past 8.
  const band = (lo: number, hi: number): number => { let e = 0; for (let hz = lo; hz < hi; hz += 25) e += 10 ** (level(x, hz, 0, 0.2) / 10); return 10 * Math.log10(e); };
  const bands = [band(2200, 3400), band(3400, 5200), band(5200, 8200)];
  assert.ok(Math.max(...bands) - Math.min(...bands) < 15, `a strap of bells, not one bell: ${bands.map(b => b.toFixed(0)).join(' ')}`);
  const long = sleighBells(SR, 0.8, 1, 5);
  assert.ok(long.length > SR && rms(long, 0.7, 0.95) > rms(long, 1.25, 1.3) + 10, 'shaken to the end, then ringing out');
  assert.ok(rms(long, 0.8, 1) > rms(long, 0.05, 0.25), 'a long shake swells');
  assert.notDeepEqual(sleighBells(SR, 0.8, 0.05, 6), x, 'each shake is its own');
  assert.ok(rms(sleighBells(SR, 1, 0.05, 5), 0, 0.1) > rms(sleighBells(SR, 0.3, 0.05, 5), 0, 0.1) + 4, 'a harder shake is louder');
});

test('a tubular bell carries its note on the modes at 2, 3 and 4 times it, and rings for seconds', () => {
  const f = 262;
  const x = tubularBell(SR, f, 0.8, 9);
  for (const ratio of [2, 2 * 121 / 81, 2 * 169 / 81]) assert.ok(level(x, f * ratio, 0.1, 1.1) > level(x, f * ratio * 1.09, 0.1, 1.1) + 15, `a mode at ${ratio.toFixed(2)}`);
  // The tube does not sound the note it is heard at.
  assert.ok(level(x, f * 2, 0.1, 1.1) > level(x, f, 0.1, 1.1) + 20);
  assert.ok(rms(x, 2, 2.5) > rms(x, 0.05, 0.5) - 30, 'still ringing after two seconds');
  // The bright modes fade first.
  assert.ok(level(x, f * 2 * 361 / 81, 0.02, 0.3) - level(x, f * 2 * 361 / 81, 1.5, 1.8) > level(x, f * 2, 0.02, 0.3) - level(x, f * 2, 1.5, 1.8) + 10);
});

test('a timpani has a note: its modes near 1, 1.5 and 2, over a thump, the head sharp at first', () => {
  const f = 98;
  const x = timpani(SR, f, 0.9, 2);
  for (const ratio of [1, 1.5, 1.99]) assert.ok(level(x, f * ratio, 0.15, 1.15) > level(x, f * ratio * 1.2, 0.15, 1.15) + 12, `a mode at ${ratio}`);
  assert.ok(above(x, 1500) < 0.05, 'a low, round drum');
  assert.ok(rms(x, 0, 0.05) > rms(x, 1, 1.2) + 12);
  assert.ok(rms(timpani(SR, f, 1, 2), 0, 0.3) > rms(timpani(SR, f, 0.3, 2), 0, 0.3) + 5, 'a harder stroke is louder');
});

test('castanets click and are gone; a roll is four claps ending on the loudest; the whip is one crack', () => {
  const clap = castanets(SR, 0.9, 4);
  assert.ok(rms(clap, 0, 0.004) > rms(clap, 0.05, 0.06) + 25, 'dry');
  assert.ok(above(clap, 500) > 0.8, `no low end: ${above(clap, 500).toFixed(2)}`);
  const roll = castanets(SR, 0.9, 4, 0.24);
  const claps = [0, 0.08, 0.16, 0.24].map(at => rms(roll, Math.max(0, at - 0.012), at + 0.012));
  for (const [i, c] of claps.entries()) assert.ok(c > rms(roll, i * 0.08 + 0.045, i * 0.08 + 0.06) + 6, `clap ${i} stands over the gap after it`);
  assert.ok(claps[3]! > claps[0]! + 3, 'the roll grows');
  const crack = whip(SR, 1, 4);
  assert.ok(crack.length < 0.2 * SR && rms(crack, 0, 0.003) > rms(crack, 0.08, 0.1) + 25);
  assert.ok(above(crack, 500) > 0.6, `a crack of noise: ${above(crack, 500).toFixed(2)}`);
});

test('the struck steel leads: a glockenspiel bright and long, a celesta round, a music box thin and short', () => {
  const f = 1568;
  const glock = struck('glockenspiel', SR, f, 0.8, 8), celesta = struck('celesta', SR, f, 0.8, 8), box = struck('musicbox', SR, f, 0.8, 8);
  for (const x of [glock, celesta, box]) assert.ok(level(x, f, 0.02, 0.3) > level(x, f * 1.12, 0.02, 0.3) + 20, 'in tune');
  // A free bar's second mode, 2.76 times the first, is the glockenspiel's brightness; the celesta's box keeps little of that mode.
  const second = (x: Float32Array): number => level(x, f * 2.756, 0.005, 0.1) - level(x, f, 0.005, 0.1);
  assert.ok(second(glock) > second(celesta) + 8, `${second(glock).toFixed(1)} against ${second(celesta).toFixed(1)}`);
  // A music box's tooth is clamped: its second mode is at 6.27 times the first.
  assert.ok(level(box, f * 6.267, 0, 0.03) > level(box, f * 5, 0, 0.03) + 10);
  assert.ok(glock.length > celesta.length && celesta.length > box.length, 'the glockenspiel rings longest');
  // A low bar rings longer than a high one.
  assert.ok(struck('glockenspiel', SR, 784, 0.8, 8).length > struck('glockenspiel', SR, 3136, 0.8, 8).length);
  assert.ok(rms(struck('celesta', SR, f, 1, 8), 0, 0.2) > rms(struck('celesta', SR, f, 0.3, 8), 0, 0.2) + 5);
});
