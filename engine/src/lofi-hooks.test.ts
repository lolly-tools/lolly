// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { composeHookBar, electronicHookPlan, lockBassToPocket, usesElectroHooks } from './lofi-hooks.ts';

test('electronicHookPlan is deterministic and follows 8-bar A-A\'-B-A structure', () => {
  const a = electronicHookPlan(42, 'brostep', 'halfStep');
  const b = electronicHookPlan(42, 'brostep', 'halfStep');
  assert.deepEqual(a, b);
  assert.equal(a.bars.length, 8);
  assert.equal(usesElectroHooks('brostep'), true);
  assert.equal(usesElectroHooks('dubstep'), true);
  assert.equal(usesElectroHooks('warm'), false);
  assert.equal(usesElectroHooks('jazz'), false);

  // Phrase A' mirrors A's rhythmic step positions.
  assert.deepEqual(a.bars[2].map((s) => s.step), a.bars[0].map((s) => s.step));
  // Phrase B lifts register above A.
  const avg = (steps: readonly { deg: number }[]): number => steps.reduce((acc, s) => acc + s.deg, 0) / steps.length;
  assert.ok(avg(a.bars[4]) > avg(a.bars[0]), 'B climbs higher than A');
  // Resolution bar 7 leaves open breathing space at beat 3.5+ (step >= 13).
  assert.ok(a.bars[7].every((s) => s.step + s.len <= 13), 'bar 7 leaves phrase-end breath');
});

test('composeHookBar anchors strong beats on chord tones inside [64, 84]', () => {
  const plan = electronicHookPlan(7, 'electro', 'disco');
  const scalePcs = [0, 3, 5, 7, 10];
  const chordTones = [0, 3, 7];
  const sb = (step: number): number => step / 4;

  for (let inSection = 0; inSection < 8; inSection++) {
    const notes = composeHookBar(plan, {
      section: 'drop',
      alt: inSection >= 4,
      inSection,
      barInPart: inSection,
      partBars: 8,
      lastOfBuild: false,
      scalePcs,
      chordTones,
      sb,
    });
    assert.ok(notes.length >= 2, `bar ${inSection} has melodic notes`);
    for (const n of notes) {
      assert.ok(n.midi >= 64 && n.midi <= 84, `pitch ${n.midi} stays in range`);
      if (Math.abs(n.beat % 2) < 0.01) {
        assert.ok(chordTones.includes(n.midi % 12), `downbeat ${n.midi} matches chord tones`);
      }
    }
  }

  // Last bar of a build clears the second half for the drop breath.
  const buildEnd = composeHookBar(plan, {
    section: 'build',
    alt: false,
    inSection: 3,
    barInPart: 3,
    partBars: 4,
    lastOfBuild: true,
    scalePcs,
    chordTones,
    sb,
  });
  assert.ok(buildEnd.every((n) => n.beat < 2), 'last build bar clears beat 2+');
});

test('lockBassToPocket lifts only notes aligned with pocket accents', () => {
  const plan = electronicHookPlan(99, 'dubstep', 'halfStep');
  const sb = (step: number): number => step / 4;
  const notes = [
    { voice: 'bass' as const, beat: sb(0), dur: 0.5, midi: 36, vel: 0.7 },
    { voice: 'bass' as const, beat: sb(5), dur: 0.5, midi: 36, vel: 0.7 },
  ];
  lockBassToPocket(notes, plan.pocket, sb);
  assert.ok(notes[0]!.vel > 0.7, 'pocket-aligned bass hit is accented');
  assert.equal(notes[1]!.vel, 0.7, 'off-pocket hit stays unchanged');
});
