// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { lofiTrack } from './lofi-compose.ts';
import { composeHookBar, ELECTRO_HOOK_MOODS, electronicHookPlan, electronicOpening, lockBassToPocket, usesElectroHooks } from './lofi-hooks.ts';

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

test('the electronic styles keep a single song and two complete drops at different lengths', () => {
  for (const mood of ELECTRO_HOOK_MOODS) {
    for (const [seed, bars] of [[101, 56], [404, 64], [707, 80], [202, 96]] as const) {
      const track = lofiTrack(seed, { mood, style: { lead: 'airVocal' } }, bars);
      const sections = track.filter((b, i) => b.section !== track[i - 1]?.section);
      assert.deepEqual(sections.map(b => b.section), [
        'intro', 'verse', 'build', 'drop', 'break', 'build', 'drop', 'outro', 'rest',
      ], mood);
      assert.equal(track.length, bars + 1);
      const drops = track.filter(b => b.section === 'drop');
      assert.equal(drops.length, 32);
      const bass = drops.map(b => b.notes.filter(n => n.voice === 'bass').map(n => [n.beat, n.midi, n.dur]));
      assert.notDeepEqual(bass.slice(0, 16), bass.slice(16), mood);
      const replies = drops.filter(b => b.notes.some(n => n.answer));
      assert.ok(replies.length > 0, mood);
      for (const b of replies) {
        const reply = b.notes.find(n => n.answer)!;
        assert.ok(b.tones.includes(reply.midi % 12));
        for (const n of b.notes) if (n.voice === 'lead' && !n.answer) assert.ok(n.beat + n.dur <= reply.beat);
      }
      const builds = track.filter(b => b.breath !== undefined);
      assert.deepEqual(builds.map(b => b.breath), [3.5, 3.25]);
      for (const b of builds) {
        assert.ok(b.notes.every(n => n.beat + n.dur <= b.breath! + 1e-8));
        const line = b.notes.filter(n => n.voice === 'lead');
        assert.ok(line.at(-1)!.dur < line.at(-5)!.dur);
      }
      for (const b of track.filter(b => b.section === 'break')) {
        assert.ok(b.notes.some(n => n.voice === 'keys'));
        assert.ok(b.notes.every(n => n.voice === 'lead' || n.voice === 'keys'));
      }
    }
  }
});

test('a seeded solo has material to play, respects fixed instruments and leaves tagging optional', () => {
  const kinds = new Set<string>();
  for (let seed = 1; seed <= 24; seed++) {
    const kind = electronicOpening(seed, 'electro');
    kinds.add(kind);
    const style = { keys: 'felt', lead: 'smoothVocal', bass: 'fmPluck' } as const;
    const track = lofiTrack(seed, { mood: 'electro', style }, 64);
    const first = track[0]!;
    assert.ok(first.notes.length > 0, kind);
    if (kind === 'piano') assert.equal(first.voices?.keys, style.keys);
    if (kind === 'voice') assert.equal(first.voices?.lead, style.lead);
    if (kind === 'pulse') assert.equal(first.voices?.bass, style.bass);
    assert.ok(!track.some(b => b.notes.some(n => n.voice === 'hey' || n.voice === 'tag')));
    assert.notEqual(electronicOpening(seed, 'electro', 'none'), 'voice');
  }
  assert.deepEqual(kinds, new Set(['piano', 'pulse', 'voice', 'kit']));
});
