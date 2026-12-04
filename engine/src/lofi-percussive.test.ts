// SPDX-License-Identifier: MPL-2.0
/** Percussive (lofi-percussive.ts): its flavours, the drummer's part moved onto found objects, and the company's own parts. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeLofiTune, isDanceMood, lofiSectionName, GENRE_FLAVOURS, LOFI_DRUM_VOICES, LOFI_MOODS, LOFI_PERCUSSION, LOFI_SHOUTS, type LofiBar } from './lofi-compose.ts';
import { foundRow, isPercussive, percussiveCarries, spread, FOUND, FOUND_PERCUSSION, PERCUSSIVE_BASE, PERCUSSIVE_FLAVOURS, PERCUSSIVE_MOODS, type FoundKind } from './lofi-percussive.ts';
import { lofiBand } from './lofi-jingle.ts';

const SEEDS = Array.from({ length: 16 }, (_, i) => (i * 2654435761 + 12) >>> 0);
const KIND = (name: FoundKind): number => LOFI_PERCUSSION.indexOf(name);
const percs = (b: LofiBar, name: FoundKind, stroke?: number) => b.notes.filter(n => n.voice === 'perc' && n.mod === KIND(name) && (stroke === undefined || n.midi === stroke));
const playing = (bars: LofiBar[]): LofiBar[] => bars.filter(b => b.section !== 'rest');
const onsets = (b: LofiBar, pick: (n: LofiBar['notes'][number]) => boolean): string => b.notes.filter(pick).map(n => n.beat.toFixed(3)).join(' ');

test('Percussive is one genre with nine flavours, each a dance genre with another genre\'s form', () => {
  assert.equal(PERCUSSIVE_MOODS.length, 9);
  assert.equal(PERCUSSIVE_MOODS[0], 'percussive', 'the card\'s own flavour comes first');
  for (const mood of PERCUSSIVE_MOODS) {
    assert.ok(isPercussive(mood) && isDanceMood(mood) && LOFI_MOODS.includes(mood));
    assert.ok(isDanceMood(PERCUSSIVE_BASE[mood]) && !isPercussive(PERCUSSIVE_BASE[mood]), `${mood}'s form is a genre of its own`);
    assert.equal(lofiBand(mood), PERCUSSIVE_BASE[mood], 'a player sounds the tune in its band\'s room');
    assert.equal(lofiSectionName(mood, 'drop'), lofiSectionName(PERCUSSIVE_BASE[mood], 'drop'));
  }
  for (const f of PERCUSSIVE_FLAVOURS) assert.ok(GENRE_FLAVOURS.includes(f), `${f} is reached from the card's chips`);
  assert.ok(!GENRE_FLAVOURS.includes('percussive'), 'the first flavour is the card');
  // Appended, so every older percussion kind keeps its number in a saved tune.
  assert.deepEqual(LOFI_PERCUSSION.slice(-FOUND_PERCUSSION.length), [...FOUND_PERCUSSION]);
});

test('a tune is stamped with its flavour, is the same every time, and has no kit drums and no chords', () => {
  for (const mood of PERCUSSIVE_MOODS) {
    for (const seed of SEEDS.slice(0, 6)) {
      const bars = composeLofiTune(seed, mood);
      assert.deepEqual(composeLofiTune(seed, mood), bars, `${mood} ${seed}: the same tune from the same seed`);
      assert.ok(bars.every(b => b.tune.mood === mood));
      const base = composeLofiTune(seed, PERCUSSIVE_BASE[mood]);
      assert.equal(bars.length, base.length, 'its band\'s form');
      for (const b of playing(bars)) {
        assert.ok(b.notes.length > 0, `${mood} ${seed} bar ${b.index} (${b.section}): no bar is empty`);
        for (const n of b.notes) {
          assert.ok(n.voice === 'perc' || !LOFI_DRUM_VOICES.includes(n.voice), `${mood}: no ${n.voice} from a drum kit`);
          assert.ok(n.voice !== 'keys' && n.voice !== 'pad', `${mood}: no chords`);
          if (n.voice === 'perc') {
            const kind = LOFI_PERCUSSION[n.mod ?? 0] as FoundKind;
            assert.ok(FOUND_PERCUSSION.includes(kind), `${mood}: ${kind} is a found object`);
            assert.ok(Object.values(FOUND[kind]).includes(n.midi as never), `${mood}: ${kind} has a stroke ${n.midi}`);
            assert.ok(n.vel > 0 && n.vel <= 1 && n.beat >= 0 && n.beat < (b.tune.beats ?? 4));
          }
        }
      }
    }
  }
});

test('the tune and the bass are only heard where the objects carry a pitch, or where a person chose one', () => {
  for (const mood of PERCUSSIVE_MOODS) {
    const { tune, bass } = percussiveCarries(mood);
    for (const seed of SEEDS.slice(0, 6)) {
      const bars = composeLofiTune(seed, mood);
      const has = (voice: string): boolean => bars.some(b => b.notes.some(n => n.voice === voice));
      assert.equal(has('bass'), bass, `${mood}: bass`);
      if (!tune) assert.ok(!has('lead'), `${mood}: no tune`);
      if (bass) assert.equal(bars[0]!.tune.style.bass, 'tubes');
      if (tune) assert.ok(['pipes', 'bottles', 'pans'].includes(bars[0]!.tune.style.lead), `${mood}: the tune is on a tuned object`);
    }
  }
  assert.ok(SEEDS.some(seed => composeLofiTune(seed, 'percPipes').some(b => b.notes.some(n => n.voice === 'lead'))), 'the tubes play a tune');
  const chosen = composeLofiTune(SEEDS[0]!, 'percBody', { lead: 'sax', keys: 'rhodes', bass: 'upright' });
  for (const voice of ['lead', 'keys', 'bass']) assert.ok(chosen.some(b => b.notes.some(n => n.voice === voice)), `a chosen ${voice} plays`);
});

test('the drummer\'s part moves onto the objects: a chorus has the low object and the backbeat\'s', () => {
  for (const seed of SEEDS.slice(0, 6)) {
    const bars = composeLofiTune(seed, 'percBuckets');
    const last = playing(bars).at(-1);
    for (const [i, b] of bars.entries()) {
      if (b.section !== 'drop' || b === last) continue;
      assert.ok(percs(b, 'bucket', FOUND.bucket.centre).length >= 1, `seed ${seed} bar ${i}: the kick's notes on the bucket's centre`);
      assert.ok(percs(b, 'bucket', FOUND.bucket.edge).length >= 1, `seed ${seed} bar ${i}: the backbeat on its edge`);
      assert.ok(percs(b, 'bucket', FOUND.bucket.rim).length >= 4, `seed ${seed} bar ${i}: the hats on its rim`);
    }
  }
});

test('an intro is one player, then another every two bars', () => {
  for (const mood of PERCUSSIVE_MOODS) {
    for (const seed of SEEDS.slice(0, 6)) {
      const bars = composeLofiTune(seed, mood);
      const intro = bars.filter(b => b.section === 'intro');
      if (intro.length < 4) continue;
      const count = (b: LofiBar): number => b.notes.filter(n => n.voice === 'perc' && n.dur === 0).length;
      assert.ok(count(intro[2]!) > count(intro[0]!), `${mood} ${seed}: more players by the third bar`);
      assert.equal(onsets(intro[0]!, n => n.voice === 'perc' && n.dur === 0), onsets(intro[1]!, n => n.voice === 'perc' && n.dur === 0), 'the first player keeps one pattern');
    }
  }
});

test('a breakdown is a call and its answer: the company claps the soloist\'s rhythm', () => {
  let seen = 0;
  for (const seed of SEEDS) {
    const bars = composeLofiTune(seed, 'percussive');
    for (const [i, b] of bars.entries()) {
      const next = bars[i + 1];
      if (b.section !== 'break' || next?.section !== 'break') continue;
      let inSection = 0;
      while (bars[i - inSection - 1]?.section === 'break') inSection++;
      if (inSection % 2) continue;
      seen++;
      const call = onsets(b, n => n.voice === 'perc' && n.mod === KIND('bin') && n.midi === FOUND.bin.lid);
      const answer = onsets(next, n => n.voice === 'perc' && n.mod === KIND('hands') && n.midi === FOUND.hands.company);
      assert.ok(call.length > 0);
      assert.equal(answer, call, `seed ${seed} bar ${i}: the same rhythm`);
      assert.ok(percs(next, 'stomp', FOUND.stomp.company).length > 0, 'the company\'s feet on the accents');
      assert.equal(percs(b, 'hands', FOUND.hands.company).length, 0, 'the soloist plays alone');
    }
  }
  assert.ok(seen > 8);
});

test('a chorus arrives on everyone\'s stomp and a clash; a build is feet on every beat with a breath at its end; the tune ends together', () => {
  let shouts = 0;
  for (const seed of SEEDS) {
    const bars = composeLofiTune(seed, 'percussive');
    const last = playing(bars).at(-1)!;
    for (const [i, b] of bars.entries()) {
      const prev = bars[i - 1], next = bars[i + 1];
      if (b.section === 'drop' && prev?.section !== 'drop') {
        assert.ok(percs(b, 'stomp', FOUND.stomp.company).some(n => n.beat === 0), `seed ${seed} bar ${i}: the stomp`);
        assert.ok(percs(b, 'bin', FOUND.bin.clash).some(n => n.beat === 0), 'the clash of lids');
        if (b.notes.some(n => n.voice === 'hey' && n.mod === LOFI_SHOUTS.indexOf('hey') && n.beat === 0)) shouts++;
      }
      if (b.section === 'build') {
        const beats = b.tune.beats ?? 4;
        const feet = percs(b, 'stomp', FOUND.stomp.company);
        if (next?.section === 'drop') assert.ok(b.notes.every(n => n.voice !== 'perc' || n.beat < beats - 0.5), 'the breath before the chorus');
        else assert.equal(feet.length, beats, 'feet on every beat');
      }
    }
    assert.deepEqual(last.notes.filter(n => n.voice === 'perc').map(n => n.beat), [0, 0, 0], 'one hit together');
  }
  assert.ok(shouts > 0, 'some tunes shout as the chorus arrives');
});

test('a metal object keeps a bell pattern through a chorus, and the second chorus doubles the small part', () => {
  for (const seed of SEEDS.slice(0, 8)) {
    const bars = composeLofiTune(seed, 'percussive');
    const drops = bars.filter(b => b.section === 'drop');
    if ((drops[0]?.tune.beats ?? 4) !== 4) continue;
    const first = bars.findIndex(b => b.section === 'drop');
    assert.equal(percs(bars[first]!, 'pipe').length, 0, 'not as the chorus arrives');
    const later = bars[first + 4]!;
    if (later.section === 'drop') {
      const bell = percs(later, 'pipe', FOUND.pipe.high);
      assert.ok(bell.length >= 4 && bell.length <= 7, `seed ${seed}: a bell pattern (${bell.length})`);
    }
    const second = drops.at(-2)!;
    assert.ok(percs(second, 'broom', FOUND.broom.stab).length >= 8, 'the doubling on the off sixteenths');
  }
});

test('a Euclidean rhythm spreads its onsets evenly, and a stroke knows its row in a drum part', () => {
  assert.deepEqual(spread(4, 16), [0, 4, 8, 12]);
  assert.deepEqual(spread(4, 16, 2), [2, 6, 10, 14]);
  assert.equal(new Set(spread(3, 8)).size, 3);
  for (let k = 1; k <= 16; k++) assert.equal(spread(k, 16, 5).length, k);
  assert.equal(foundRow('stomp', FOUND.stomp.boot), 2);
  assert.equal(foundRow('bin', FOUND.bin.lid), 1);
  assert.equal(foundRow('matchbox', FOUND.matchbox.shake), 0);
  assert.equal(foundRow('desk', FOUND.desk.key), 0);
  assert.equal(foundRow('barrel', FOUND.barrel.boom), 2);
});
