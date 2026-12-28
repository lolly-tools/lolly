// SPDX-License-Identifier: MPL-2.0
/** Check the cat arrangements, their parts and their instrument choices. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOFI_PERCUSSION, LOFI_TAGS, lofiTrack } from './lofi-compose.ts';
import { bandBar } from './lofi-jingle.ts';
import { CAT_CALLS, isCatLead, MEOW_BASE, MEOW_MOODS } from './lofi-meow.ts';

test('each MeowCore band keeps its groove and gives the parts to cats', () => {
  for (const mood of MEOW_MOODS) {
    const track = lofiTrack(101, { mood }, 64);
    assert.deepEqual(track, lofiTrack(101, { mood }, 64));
    const notes = track.flatMap(b => b.notes);
    assert.deepEqual(notes.filter(n => n.voice === 'tag').map(n => LOFI_TAGS[n.mod!]), ['meowee'], mood);
    assert.ok(notes.some(n => n.voice === 'cat' && CAT_CALLS[n.mod!]), mood);
    assert.ok(notes.some(n => n.voice === 'lead' && n.carry), mood);
    assert.equal(notes.some(n => n.voice === 'perc' && LOFI_PERCUSSION[n.mod!] === 'sleigh'), mood === 'meowSnow');
    for (const part of ['keys', 'lead', 'bass'] as const) assert.ok(notes.some(n => n.voice === part), mood + ' ' + part);
    for (const bar of track) {
      assert.equal(bandBar(bar).tune.mood, MEOW_BASE[mood]);
      assert.equal(bar.tune.mood, mood);
      if (bar.section === 'rest') continue;
      assert.ok(isCatLead(bar.voices!.lead!));
      assert.ok(['catPluck', 'catChoir'].includes(bar.voices!.keys!));
      assert.ok(['purr', 'tomcat'].includes(bar.voices!.bass!));
    }
  }
});

test('the kitten and big cat trade phrases, leaving fixed players and tag choices alone', () => {
  const conversation = lofiTrack(101, { mood: 'meowcore' }, 64).filter(b => b.section === 'break');
  assert.deepEqual(conversation.slice(0, 2).map(b => b.voices?.lead), ['kitten', 'meow']);
  const style = { lead: 'flute', bass: 'purr', keys: 'catPluck' } as const;
  const track = lofiTrack(101, { mood: 'meowcore', style, tag: 'off' }, 64);
  for (const b of track) {
    assert.ok(!b.notes.some(n => n.voice === 'tag'));
    if (b.section === 'rest') continue;
    for (const p of ['lead', 'bass', 'keys'] as const) assert.equal(b.voices?.[p], style[p]);
  }
});

test('Puppy bounce leaves a gap for the bark and keeps it out of the other bands', () => {
  for (const mood of MEOW_MOODS) {
    const bars = lofiTrack(818, { mood }, 64);
    const replies = bars.filter(b => b.notes.some(n => n.voice === 'ruff'));
    if (mood !== 'meowBounce') {
      assert.equal(replies.length, 0);
      continue;
    }
    assert.ok(replies.length >= 3 && replies.length <= 10);
    for (const b of replies) {
      const dog = b.notes.find(n => n.voice === 'ruff')!;
      const cats = b.notes.filter(n => n.voice === 'lead');
      assert.ok(cats.length && cats.every(n => n.beat + n.dur < dog.beat));
      assert.ok(dog.beat + dog.dur <= 4);
      assert.ok(!b.notes.some(n => n.voice === 'cat'));
    }
  }
});
