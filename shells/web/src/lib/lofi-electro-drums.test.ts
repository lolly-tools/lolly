// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { usesElectroDrums } from './lofi-electro-drums.ts';

test('usesElectroDrums respects mood and explicit user kit overrides', () => {
  assert.equal(usesElectroDrums('dubstep'), true);
  assert.equal(usesElectroDrums('brostep', 'electronic'), true);
  assert.equal(usesElectroDrums('dnb', '808'), true);
  assert.equal(usesElectroDrums('electro', 'acoustic'), false);
  assert.equal(usesElectroDrums('ukGarage', 'dusty'), false);
  assert.equal(usesElectroDrums('rock'), false);
  assert.equal(usesElectroDrums('warm'), false);
  assert.equal(usesElectroDrums('jazz'), false);
});
