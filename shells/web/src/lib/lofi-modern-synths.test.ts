// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { vocalPitch } from './lofi-modern-synths.ts';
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
