// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { pumpProfileFor, sectionAutomationFor, usesElectroMixBus } from './lofi-mix-bus.ts';

test('usesElectroMixBus targets only modern electronic moods', () => {
  for (const m of ['dubstep', 'brostep', 'dnb', 'dnbDark', 'electro', 'breakbeat', 'funkyHouse', 'ukGarage'] as const) {
    assert.equal(usesElectroMixBus(m), true, `${m} uses electronic mix bus`);
    const p = pumpProfileFor(m);
    assert.ok(p.keys > p.bass && p.bass > p.lead, `${m} ducks keys/bass hardest while keeping lead forward`);
  }
  for (const m of ['warm', 'jazz', 'rock', 'sugar', 'sherbert', 'lofiHouse', 'oompa'] as const) {
    assert.equal(usesElectroMixBus(m), false, `${m} keeps legacy mix bus`);
  }
});

test('sectionAutomationFor opens drops, sweeps builds, and blooms breakdowns', () => {
  const drop = sectionAutomationFor('drop', 1, 0, false);
  const brk = sectionAutomationFor('break', 0.65, 0, false);
  const build = sectionAutomationFor('build', 0.7, 4, true);

  assert.equal(drop.openFrom, 1);
  assert.equal(drop.openTo, 1);
  assert.equal(drop.hpFrom, 20);
  assert.ok(brk.roomTo > drop.roomTo, 'breakdown reverb blooms wider than drop');
  assert.ok(drop.ottWet > brk.ottWet, 'drop OTT compression is denser than breakdown');
  assert.ok(build.hpTo > build.hpFrom && build.hpTo >= 900, 'last build bar sweeps high-pass upward');
});
