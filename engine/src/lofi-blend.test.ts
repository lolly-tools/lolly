// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { BLEND_PAIRINGS, blendBars, isBlendableMood } from './lofi-blend.ts';
import { lofiTrack } from './lofi-compose.ts';

test('blend pairings only reference valid blendable electronic moods', () => {
  for (const [primary, partners] of Object.entries(BLEND_PAIRINGS)) {
    assert.ok(isBlendableMood(primary), `${primary} is blendable`);
    for (const p of partners ?? []) {
      assert.ok(isBlendableMood(p), `${p} pairing for ${primary} is blendable`);
      assert.notEqual(p, primary, `${primary} does not pair with itself`);
    }
  }
  assert.equal(isBlendableMood('warm'), false);
  assert.equal(isBlendableMood('jazz'), false);
});

test('blendBars locks key, tempo, and chord tones while switching up Drop 2', () => {
  const primary = lofiTrack(7, { mood: 'dubstep' }, 96);
  const secondary = lofiTrack((7 ^ 0xb1e4d) >>> 0, { mood: 'brostep' }, 96);
  const blended = blendBars(primary, secondary, 'dubstep', 'brostep');

  assert.equal(blended.length, primary.length);
  let dropRun = 0;
  let altDrops = 0;
  let differed = 0;
  for (let i = 0; i < blended.length; i++) {
    const p = primary[i]!;
    const prev = primary[i - 1];
    if (p.section === 'drop' && prev?.section !== 'drop') dropRun++;
    const isAltDrop = p.section === 'drop' && dropRun >= 2;
    const b = blended[i]!;
    assert.equal(b.tune.bpm, p.tune.bpm, 'tempo stays locked to primary');
    assert.equal(b.tune.key, p.tune.key, 'key stays locked to primary');
    assert.equal(b.section, p.section, 'song arc stays locked to primary');
    if (isAltDrop) {
      altDrops++;
      if (JSON.stringify(b.notes) !== JSON.stringify(p.notes)) differed++;
      const downbeatCrashes = b.notes.filter((n) => n.voice === 'crash' && n.beat < 0.5);
      assert.ok(downbeatCrashes.length <= 1, `Drop 2 bar ${i} must not duplicate downbeat crash (got ${downbeatCrashes.length})`);
      for (const n of b.notes) {
        if (n.voice === 'bass') assert.ok(n.midi >= 28 && n.midi <= 47 && b.tones.includes(n.midi % 12), `blended bass ${n.midi} locked to chord tones`);
        if (n.voice === 'lead') assert.ok(n.midi >= 64 && n.midi <= 84 && b.tones.includes(n.midi % 12), `blended lead ${n.midi} locked to chord tones`);
      }
    }
  }
  assert.ok(altDrops > 0, 'track contains Drop 2 bars');
  assert.ok(differed > 0, 'Drop 2 notes blend secondary groove and palette');
});

test('lofiTrack with blend matches direct blendBars and leaves non-blended tracks identical', () => {
  const plain = lofiTrack(12, { mood: 'electro' }, 48);
  const same = lofiTrack(12, { mood: 'electro', blend: 'electro' }, 48);
  const mixed = lofiTrack(12, { mood: 'electro', blend: 'dnb' }, 48);
  assert.deepEqual(same, plain);
  assert.equal(mixed.length, plain.length);
  assert.equal(mixed[0]!.tune.bpm, plain[0]!.tune.bpm);
});

test('a single long drop leaves the first phrase intact and switches styles for the answer', () => {
  for (const mood of ['lofiHouse', 'sherbert'] as const) {
    const plain = lofiTrack(101, { mood }, 64);
    const mixed = lofiTrack(101, { mood, blend: 'electro' }, 64);
    assert.deepEqual(mixed.map(b => b.section), plain.map(b => b.section));
    const before = plain.filter(b => b.section === 'drop');
    const after = mixed.filter(b => b.section === 'drop');
    assert.equal(before.length, 16);
    assert.deepEqual(after.slice(0, 8), before.slice(0, 8));
    assert.notDeepEqual(after.slice(8).map(b => b.notes), before.slice(8).map(b => b.notes));
    const short = before.slice(0, 12);
    assert.deepEqual(blendBars(short, mixed, mood, 'electro'), short);
  }
});
