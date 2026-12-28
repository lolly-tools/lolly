// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAT_CALLS, CAT_LEADS, MEOW_MOODS } from '../../../../engine/src/lofi-meow.ts';
import { catPcm } from './lofi-cats.ts';
import { composeTrack, musicStateParams, parseMusicState } from './music-state.ts';

test('every cat has a distinct, repeatable voice with a soft attack and release', () => {
  const sounds = [...CAT_LEADS, ...CAT_CALLS, 'meowee', 'catChoir', 'catPluck', 'purr', 'tomcat'] as const;
  const takes = new Set<string>();
  for (const kind of sounds) {
    const x = catPcm(kind, 44100, 62, 0.29, 41);
    assert.deepEqual(x, catPcm(kind, 44100, 62, 0.29, 41));
    assert.ok(x.length >= 0.29 * 44100 && x.every(s => Math.abs(s) <= 0.79), kind);
    assert.ok(Math.abs(x[0]!) < 0.001 && Math.abs(x.at(-1)!) < 0.001, kind);
    assert.ok(x.some(s => Math.abs(s) > 0.3), kind);
    takes.add(x.slice(1000, 1100).join());
  }
  assert.equal(takes.size, sounds.length);
  assert.notDeepEqual(catPcm('kitten', 48000, 72, 0.5, 1, 65), catPcm('kitten', 48000, 72, 0.5, 1, 69));
});

test('cat instruments and Meowee travel in links and the voices switch leaves the tune playing', () => {
  for (const mood of [...MEOW_MOODS, 'electro']) {
    const state = parseMusicState('style=' + mood + '&lead=kitten&keys=catChoir&bass=purr&tag=meowee&seed=101');
    assert.deepEqual([state.mood, state.lead, state.keys, state.bass, state.tag], [mood, 'kitten', 'catChoir', 'purr', 'meowee']);
    assert.deepEqual(parseMusicState(musicStateParams(state)), state);
    assert.ok(composeTrack(state).some(b => b.notes.some(n => n.voice === 'tag')));
    state.quiet = ['voices'];
    const notes = composeTrack(state).flatMap(b => b.notes);
    assert.ok(!notes.some(n => n.voice === 'cat' || n.voice === 'tag'));
    assert.ok(notes.some(n => n.voice === 'lead'));
  }
});
