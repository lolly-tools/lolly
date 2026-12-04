// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clash, company, found, matchbox, ratchet, saw, squeak, strike, sweep, tuned, FOUND_BASSES, FOUND_LEADS, FOUND_PERCUSSION } from './lofi-found.ts';
import { FOUND } from '../../../../engine/src/lofi-percussive.ts';
import { LOFI_BASSES, LOFI_LEADS, LOFI_PERCUSSION } from '../../../../engine/src/lofi-compose.ts';

const SR = 44100;
/** The level (dB) of a frequency between two times (a Hann-windowed DFT bin). */
function level(x: Float32Array, hz: number, a: number, b: number): number {
  const w = (2 * Math.PI * hz) / SR, i0 = Math.floor(a * SR), i1 = Math.min(x.length, Math.floor(b * SR));
  let re = 0, im = 0;
  for (let i = i0; i < i1; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - i0)) / (i1 - i0)); re += x[i]! * h * Math.cos(w * i); im += x[i]! * h * Math.sin(w * i); }
  return 10 * Math.log10(re * re + im * im + 1e-30);
}
const peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** The share of a sound's energy above `hz` (0 to 1), by a one-pole split. */
function above(x: Float32Array, hz: number): number {
  const pole = Math.exp((-2 * Math.PI * hz) / SR);
  let lp = 0, hi = 0, all = 0;
  for (const v of x) { lp = pole * lp + (1 - pole) * v; hi += (v - lp) ** 2; all += v * v; }
  return hi / (all || 1);
}
/** How long a sound stays within 40 dB of its peak (s). */
function lasts(x: Float32Array): number {
  const p = peak(x);
  for (let i = x.length - 1; i >= 0; i--) if (Math.abs(x[i]!) > p / 100) return i / SR;
  return 0;
}

test('every stroke of every object is a sound: finite, heard, not clipped, and the same for the same seed', () => {
  assert.deepEqual([...FOUND_PERCUSSION], LOFI_PERCUSSION.slice(-FOUND_PERCUSSION.length), 'the composer\'s objects');
  for (const kind of FOUND_PERCUSSION) {
    for (const [name, stroke] of Object.entries(FOUND[kind])) {
      const x = found(kind, stroke, SR, 0.8, 0.3, 11);
      assert.ok(x.every(Number.isFinite), `${kind}.${name}: finite`);
      const p = peak(x);
      assert.ok(p > 0.08 && p < 0.7, `${kind}.${name}: peak ${p.toFixed(3)}`);
      assert.ok(Math.abs(x[0]!) < 0.02 && Math.abs(x[x.length - 1]!) < 0.02, `${kind}.${name}: starts and ends at rest`);
      assert.deepEqual(found(kind, stroke, SR, 0.8, 0.3, 11), x, `${kind}.${name}: the same seed, the same sound`);
      assert.notDeepEqual(found(kind, stroke, SR, 0.8, 0.3, 12), x, `${kind}.${name}: no two blows the same`);
      assert.ok(peak(found(kind, stroke, SR, 0.3, 0.3, 11)) < p, `${kind}.${name}: a softer blow is quieter`);
    }
  }
});

test('a struck thing rings at its own resonances, and a harder blow is brighter', () => {
  // The dustbin's lid: 410 Hz and 965 Hz ring, 700 Hz between them does not.
  const lid = strike('binLid', SR, 0.8, 3);
  assert.ok(level(lid, 410, 0.02, 0.2) > level(lid, 700, 0.02, 0.2) + 10);
  assert.ok(level(lid, 965, 0.02, 0.2) > level(lid, 700, 0.02, 0.2) + 6);
  assert.ok(above(strike('binSide', SR, 1, 3), 1500) > above(strike('binSide', SR, 0.2, 3), 1500), 'a hard blow on the bin has more top');
  // The same thing in another size.
  const small = strike('binLid', SR, 0.8, 3, 1.5);
  assert.ok(level(small, 615, 0.02, 0.2) > level(small, 410, 0.02, 0.2) + 6);
});

test('each thing is the size of what it is: low things low, small things high, dry things short', () => {
  for (const [low, high] of [['boot', 'clap'], ['drumBoom', 'drumTop'], ['bucketCentre', 'bucketRim'], ['pot', 'spoon'], ['bounce', 'typeKey'], ['desk', 'mug']] as const) {
    assert.ok(above(strike(low, SR, 0.8, 5), 600) < above(strike(high, SR, 0.8, 5), 600), `${low} is lower than ${high}`);
  }
  assert.ok(above(strike('drumBoom', SR, 0.8, 5), 300) < 0.2, 'an oil drum is nearly all low');
  assert.ok(lasts(strike('clap', SR, 0.8, 5)) < 0.08 && lasts(strike('sticks', SR, 0.8, 5)) < 0.08 && lasts(strike('typeKey', SR, 0.8, 5)) < 0.05);
  assert.ok(lasts(strike('pan', SR, 0.8, 5)) > 0.3 && lasts(strike('potLid', SR, 0.8, 5)) > 0.4, 'a pan and a lid ring on');
  assert.ok(lasts(clash(SR, 0.8, 5)) > 0.3 && above(clash(SR, 0.8, 5), 2000) > 0.3, 'two lids clashed are bright and long');
});

test('a company is several people, a few milliseconds apart', () => {
  const one = strike('clap', SR, 0.8, 9), many = company('clap', SR, 0.8, 9, 6);
  assert.ok(lasts(many) > lasts(one) + 0.005, 'spread in time');
  assert.ok(peak(many) < peak(one) * 1.6, 'not six times as loud');
});

test('the sounds made of many small ones: a sweep, a saw, a ratchet, a matchbox, a squeak', () => {
  for (const seconds of [0.15, 0.4]) {
    assert.ok(Math.abs(sweep(SR, 0.8, seconds, 2).length / SR - seconds) < 0.02, 'a sweep is as long as its note');
    assert.ok(Math.abs(saw(SR, 0.8, seconds, 2).length / SR - seconds) < 0.02, 'a saw stroke too');
  }
  const s = sweep(SR, 0.8, 0.4, 2);
  const third = Math.floor(s.length / 3);
  const energy = (a: number, b: number): number => { let e = 0; for (let i = a; i < b; i++) e += s[i]! ** 2; return e; };
  assert.ok(energy(third, 2 * third) > energy(0, third) && energy(third, 2 * third) > energy(2 * third, s.length), 'a sweep is loudest in the middle of the stroke');
  assert.ok(above(s, 1500) > 0.7, 'bristles hiss');
  assert.ok(ratchet(SR, 0.8, 0.5, 2).length > ratchet(SR, 0.8, 0.2, 2).length);
  assert.ok(lasts(matchbox(SR, 0.8, 2)) < 0.09 && above(matchbox(SR, 0.8, 2), 1000) > 0.5);
  const q = squeak(SR, 0.8, 2), long = squeak(SR, 0.8, 2, true);
  assert.ok(long.length > q.length * 1.8);
  assert.ok(above(q, 1500) > 0.6 && above(q, 300) > 0.95, 'a squeak is thin, with nothing under it');
});

test('the tuned objects sound their note: tubes and pans at pitch, bottles an octave up, the floor tubes for the bass', () => {
  for (const kind of FOUND_LEADS) assert.ok((LOFI_LEADS as readonly string[]).includes(kind), `${kind} is a lead`);
  for (const kind of FOUND_BASSES) assert.ok((LOFI_BASSES as readonly string[]).includes(kind), `${kind} is a bass`);
  for (const kind of ['pipes', 'bottles', 'pans', 'tubes']) {
    const f = kind === 'tubes' ? 82.4 : 440;
    const x = tuned(kind, SR, f, 0.8, 4);
    assert.ok(x.every(Number.isFinite) && peak(x) > 0.1 && peak(x) < 0.9, `${kind}: peak ${peak(x).toFixed(3)}`);
    const off = f * 1.26;
    assert.ok(level(x, f, 0.01, 0.12) > level(x, off, 0.01, 0.12) + 10, `${kind}: its note stands out`);
  }
  assert.ok(lasts(tuned('pipes', SR, 440, 0.8, 4)) < lasts(tuned('bottles', SR, 440, 0.8, 4)), 'a slapped tube is short, a bottle rings');
});
