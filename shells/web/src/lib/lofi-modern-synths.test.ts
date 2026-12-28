// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { heldSyllable, vocalPitch } from './lofi-modern-synths.ts';
import { composeTrack, parseMusicState } from './music-state.ts';

test('sung intervals stay continuous across octave boundaries, with the answer a register above', () => {
  for (let midi = 64; midi <= 84; midi++) {
    assert.equal(vocalPitch(midi + 1) - vocalPitch(midi), 1);
    assert.equal(vocalPitch(midi, true) - vocalPitch(midi), 12);
  }
});

test('music links take the air vocal into the score and preserve the gaps before blended drops', () => {
  const state = parseMusicState('style=dnbLiquid&seed=707&bars=64&lead=airVocal&blend=ukGarage');
  const track = composeTrack(state);
  assert.equal(track[0]!.tune.style.lead, 'airVocal');
  assert.equal(state.blend, 'ukGarage');
  assert.ok(track.some(b => b.notes.some(n => n.answer)));
  assert.deepEqual(track.filter(b => b.breath).map(b => b.breath), [3.5, 3.25]);
});

test('held vowels follow the line across pitches and release for the cut-up response', () => {
  const run = Array.from({ length: 8 }, (_, bar) => heldSyllable(12, bar, 'break', false));
  assert.deepEqual(new Set(run), new Set(['ooh', 'ah', 'wee', 'laah']));
  assert.equal(heldSyllable(12, 3, 'build', false), undefined);
  assert.equal(heldSyllable(12, 4, 'drop', true), undefined);
  assert.equal(heldSyllable(12, 6, 'drop', false), undefined);
  assert.ok(heldSyllable(12, 4, 'drop', false));
});
