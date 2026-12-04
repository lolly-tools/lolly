// SPDX-License-Identifier: MPL-2.0
/** Jingle Bells (lofi-jingle.ts): its flavours, the season's parts each is dressed with, and the last chorus's lift. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeLofiTune, isDanceMood, lofiSectionName, lofiShoutStep, GENRE_FLAVOURS, LOFI_MOODS, LOFI_PERCUSSION, LOFI_SHOUTS, LOFI_SHOUT_CROWD, LOFI_SHOUT_PHRASES, type LofiBar } from './lofi-compose.ts';
import { isJingle, jingleKey, CHIME_RANGE, JINGLE_BASE, JINGLE_FLAVOURS, JINGLE_MOODS, JINGLE_PERCUSSION, TIMPANI_RANGE } from './lofi-jingle.ts';

const SEEDS = Array.from({ length: 24 }, (_, i) => (i * 2654435761 + 12) >>> 0);
const KIND = (name: typeof LOFI_PERCUSSION[number]): number => LOFI_PERCUSSION.indexOf(name);
const percs = (b: LofiBar, name: typeof LOFI_PERCUSSION[number]) => b.notes.filter(n => n.voice === 'perc' && n.mod === KIND(name));
const PC = (m: number): number => ((m % 12) + 12) % 12;
const playing = (bars: LofiBar[]): LofiBar[] => bars.filter(b => b.section !== 'rest');

test('Jingle Bells is one genre with nine flavours, each a dance genre played by another genre\'s band', () => {
  assert.equal(JINGLE_MOODS.length, 9);
  assert.equal(JINGLE_MOODS[0], 'jingle', 'the card\'s own flavour comes first');
  for (const mood of JINGLE_MOODS) {
    assert.ok(isJingle(mood) && isDanceMood(mood) && LOFI_MOODS.includes(mood));
    assert.ok(isDanceMood(JINGLE_BASE[mood]) && !isJingle(JINGLE_BASE[mood]), `${mood}'s band is a genre of its own`);
    assert.equal(lofiSectionName(mood, 'drop'), lofiSectionName(JINGLE_BASE[mood], 'drop'), 'its sections have its band\'s names');
  }
  for (const f of JINGLE_FLAVOURS) assert.ok(GENRE_FLAVOURS.includes(f), `${f} is reached from the card's chips`);
  assert.ok(!GENRE_FLAVOURS.includes('jingle'), 'the first flavour is the card');
  assert.ok(!isJingle('swing') && !isJingle('oompa'));
  // Added after the bilma, so every older percussion kind keeps its number in a saved tune.
  const from = LOFI_PERCUSSION.indexOf('bilma') + 1;
  assert.deepEqual(LOFI_PERCUSSION.slice(from, from + JINGLE_PERCUSSION.length), [...JINGLE_PERCUSSION]);
});

test('a tune is stamped with its flavour, is the same every time, and keeps its band\'s notes', () => {
  for (const mood of JINGLE_MOODS) for (const seed of SEEDS.slice(0, 6)) {
    const bars = composeLofiTune(seed, mood);
    assert.equal(bars[0]!.tune.mood, mood);
    assert.equal(bars.length, bars[0]!.tune.bars);
    assert.deepEqual(composeLofiTune(seed, mood), bars, `${mood} ${seed}: the same seed writes the same tune`);
  }
  // The Christmas market is the oompa band's own tune with the season's parts added: every
  // note the band wrote is still there.
  for (const seed of SEEDS.slice(0, 6)) {
    const band = composeLofiTune(seed, 'oompa'), market = composeLofiTune(seed, 'jingleMarket');
    assert.equal(market.length, band.length);
    for (let i = 0; i < band.length; i++) {
      const rest = [...market[i]!.notes];
      for (const n of band[i]!.notes) {
        if (n.voice === 'tag') continue;   // the tag is said the way the genre says it
        const at = rest.findIndex(m => m.voice === n.voice && m.beat === n.beat && m.midi === n.midi && m.dur === n.dur && m.vel === n.vel && m.mod === n.mod);
        assert.ok(at >= 0, `bar ${i}: the band's ${n.voice} at ${n.beat} is kept`);
        rest.splice(at, 1);
      }
      assert.ok(rest.every(n => n.voice === 'perc' || n.voice === 'tag' || n.voice === 'hey'), 'only percussion and a laugh are added to the band');
    }
  }
});

test('sleigh bells play through every chorus, a long shake leads into one, and one ends the tune', () => {
  for (const mood of JINGLE_MOODS) for (const seed of SEEDS.slice(0, 8)) {
    const bars = playing(composeLofiTune(seed, mood));
    const beats = bars[0]!.tune.beats ?? 4;
    const last = bars[bars.length - 1]!;
    for (const [i, b] of bars.entries()) {
      const s = percs(b, 'sleigh');
      for (const n of s) {
        assert.ok([1, 2, 3].includes(n.midi), 'a stroke the sleigh bells have');
        assert.ok(n.beat >= 0 && n.beat < beats && n.vel > 0 && n.vel <= 1);
        assert.equal(n.midi === 3, n.dur > 0, 'only the long shake has a length');
      }
      if (b.section === 'drop' && b !== last) assert.ok(s.length >= 1, `${mood} ${seed} bar ${i}: sleigh bells in a chorus`);
      if (b.section === 'build' && bars[i + 1]?.section === 'drop') {
        assert.ok(s.some(n => n.midi === 3), `${mood} ${seed}: a long shake into the chorus`);
        assert.ok(b.notes.filter(n => n.voice === 'perc' && n.mod !== KIND('timpani') && JINGLE_PERCUSSION.includes(LOFI_PERCUSSION[n.mod ?? 0] as never)).every(n => n.beat < beats - 0.5), 'the breath before a chorus is kept');
      }
    }
    assert.ok(percs(last, 'sleigh').some(n => n.midi === 3 && n.beat === 0), `${mood} ${seed}: the tune ends on a shake`);
  }
  // In the flavours a single is made in, the bells play the song's rhythm alone in an intro without drums.
  let mottos = 0;
  for (const seed of SEEDS) for (const b of composeLofiTune(seed, 'jinglePop')) {
    if (b.section !== 'intro' || b.layers.some(l => l === 'kick' || l === 'snare' || l === 'hats')) continue;
    const at = percs(b, 'sleigh').map(n => n.beat);
    assert.deepEqual(at, [0, 0.5, 1, 2, 2.5, 3], 'short, short, long, twice');
    mottos++;
  }
  assert.ok(mottos > 0);
});

test('a tubular bell rings the key when a chorus arrives and on the last bar; some tunes end on a peal', () => {
  let peals = 0, plain = 0;
  for (const mood of JINGLE_MOODS) for (const seed of SEEDS.slice(0, 12)) {
    const bars = playing(composeLofiTune(seed, mood));
    for (const [i, b] of bars.entries()) {
      const c = percs(b, 'chime');
      for (const n of c) assert.ok(n.midi >= CHIME_RANGE[0] && n.midi <= CHIME_RANGE[1] + 12, `a bell's note, ${n.midi}`);
      if (b.section === 'drop' && bars[i - 1]?.section !== 'drop') assert.ok(c.some(n => n.beat === 0), `${mood} ${seed}: a bell as the chorus arrives`);
    }
    const end = percs(bars[bars.length - 1]!, 'chime');
    assert.ok(end.length >= 1, 'the last bar rings');
    if (end.length > 1) {
      peals++;
      const run = [...percs(bars[bars.length - 2]!, 'chime'), ...end].map(n => n.midi);
      for (let n = 1; n < run.length; n++) assert.ok(run[n]! < run[n - 1]!, 'a peal comes down');
      assert.ok(run.length <= 8);
    } else { plain++; assert.equal(end[0]!.beat, 0); }
  }
  assert.ok(peals > 0 && plain > 0, 'some tunes peal and some ring once');
  // The carol flavours toll through a chorus too.
  for (const seed of SEEDS.slice(0, 6)) {
    const bars = playing(composeLofiTune(seed, 'jingleCarol'));
    const tolls = bars.filter(b => b.section === 'drop' && percs(b, 'chime').length > 0).length;
    const arrivals = bars.filter((b, i) => b.section === 'drop' && bars[i - 1]?.section !== 'drop').length;
    assert.ok(tolls > arrivals, 'a carol\'s bell tolls every fourth bar');
  }
});

test('the timpani roll into a chorus on the dominant and arrive on the key', () => {
  for (const mood of ['jingle', 'jingleCarol', 'jingleWall', 'jingleNutcracker'] as const) for (const seed of SEEDS.slice(0, 8)) {
    const bars = playing(composeLofiTune(seed, mood));
    let rolls = 0;
    for (const [i, b] of bars.entries()) {
      for (const n of percs(b, 'timpani')) assert.ok(n.midi >= TIMPANI_RANGE[0] && n.midi <= TIMPANI_RANGE[1]);
      if (b.section !== 'build' || bars[i + 1]?.section !== 'drop') continue;
      const roll = percs(b, 'timpani'), land = percs(bars[i + 1]!, 'timpani').find(n => n.beat === 0);
      assert.ok(roll.length >= 8, 'a roll');
      for (let n = 1; n < roll.length; n++) assert.ok(roll[n]!.vel > roll[n - 1]!.vel, 'louder all the way');
      assert.ok(land, 'the chorus arrives on a stroke');
      assert.equal(PC(roll[0]!.midi), PC(land!.midi + 7), 'the roll is on the dominant of the chorus\'s first stroke');
      rolls++;
    }
    assert.ok(rolls > 0, `${mood} ${seed}`);
  }
  for (const seed of SEEDS.slice(0, 6)) assert.equal(composeLofiTune(seed, 'jingleSnow').flatMap(b => percs(b, 'timpani')).length, 0, 'no timpani when snowed in');
});

test('each flavour has its own parts: castanets on the Wall of Sound, a horse and a whip on the sleigh ride', () => {
  for (const seed of SEEDS.slice(0, 8)) {
    const wall = playing(composeLofiTune(seed, 'jingleWall'));
    for (const b of wall) {
      const c = percs(b, 'castanets');
      assert.equal(c.length > 0, b.section === 'drop', 'castanets through a chorus only');
      assert.ok(c.every(n => n.midi === 1 || n.midi === 2));
    }
    const ride = playing(composeLofiTune(seed, 'jingle'));
    assert.ok(ride.some(b => b.section === 'verse' && percs(b, 'woodblock').length === 8), 'the clip-clop through a verse');
    assert.ok(ride.flatMap(b => percs(b, 'whip')).every(n => n.beat === 3));
    for (const mood of JINGLE_MOODS) for (const b of composeLofiTune(seed, mood)) {
      assert.equal(percs(b, 'conga').length + percs(b, 'cowbell').length, 0, 'no congas or cowbell at Christmas');
      if (mood !== 'jingleWall') assert.equal(percs(b, 'castanets').length, 0);
      if (mood !== 'jingle') assert.equal(percs(b, 'whip').length, 0);
    }
  }
  assert.ok(SEEDS.some(seed => composeLofiTune(seed, 'jingle').some(b => percs(b, 'whip').length > 0)), 'the whip cracks in some sleigh rides');
});

test('a glockenspiel or a celesta doubles the tune through a chorus in most singles, never one a person chose the lead of', () => {
  let doubled = 0;
  for (const seed of SEEDS) {
    const bars = composeLofiTune(seed, 'jingleWall');
    for (const b of bars) if (b.voices?.double) assert.equal(b.section, 'drop');
    if (bars.some(b => b.voices?.double === 'glockenspiel')) doubled++;
    assert.ok(composeLofiTune(seed, 'jingleWall', { lead: 'sax' }).every(b => !b.voices?.double), 'a chosen lead plays alone');
  }
  assert.ok(doubled > SEEDS.length / 2, `${doubled} of ${SEEDS.length}`);
});

test('a Christmas pop single\'s last chorus goes up a key in most tunes, its chords renamed and its bells with it', () => {
  let lifts = 0;
  for (const seed of SEEDS) {
    const pop = composeLofiTune(seed, 'jinglePop');
    const drops = pop.map((b, i) => (b.section === 'drop' && pop[i - 1]?.section !== 'drop' ? i : -1)).filter(i => i >= 0);
    assert.ok(drops.length >= 2);
    const first = pop[drops[0]!]!, final = pop[drops[drops.length - 1]!]!;
    const bell = (b: LofiBar): number => PC(percs(b, 'chime').find(n => n.beat === 0)!.midi);
    const by = PC(bell(final) - bell(first));
    assert.ok([0, 1, 2].includes(by), `up a semitone or a tone, or not at all (${by})`);
    if (by === 0) continue;
    lifts++;
    const { tonic } = jingleKey(first.tune.key);
    assert.equal(bell(first), tonic);
    assert.equal(bell(final), PC(tonic + by));
    for (const b of pop.slice(drops[drops.length - 1]!)) for (const n of b.notes) {
      if (n.voice === 'lead') assert.ok(n.midi >= 64 && n.midi <= 84);
      if (n.voice === 'keys') assert.ok(n.midi >= 52 && n.midi <= 76);
      if (n.voice === 'bass') assert.ok(n.midi >= 28 && n.midi <= 64);
    }
  }
  assert.ok(lifts > SEEDS.length / 3 && lifts < SEEDS.length, `${lifts} of ${SEEDS.length} lift`);
  for (const seed of SEEDS.slice(0, 8)) {
    const carol = composeLofiTune(seed, 'jingleCarol');
    const bells = carol.filter((b, i) => b.section === 'drop' && carol[i - 1]?.section !== 'drop').map(b => PC(percs(b, 'chime').find(n => n.beat === 0)!.midi));
    assert.equal(new Set(bells).size, 1, 'a carol stays in its key');
  }
});

test('each flavour draws the instruments of its kind of record', () => {
  const leads = (mood: typeof JINGLE_MOODS[number]): Set<string> => new Set(SEEDS.map(seed => composeLofiTune(seed, mood)[0]!.tune.style.lead));
  const keys = (mood: typeof JINGLE_MOODS[number]): Set<string> => new Set(SEEDS.map(seed => composeLofiTune(seed, mood)[0]!.tune.style.keys));
  assert.ok(leads('jingleNutcracker').has('celesta') && leads('jingleSnow').has('musicbox') && leads('jingleWall').has('glockenspiel'));
  assert.ok(keys('jingleCarol').has('choir') && keys('jingleCarol').has('organ'));
  assert.deepEqual([...keys('jingleMarket')], ['horns']);
  for (const seed of SEEDS.slice(0, 8)) {
    assert.equal(composeLofiTune(seed, 'jingle')[0]!.tune.style.groove, 'swing');
    assert.equal(composeLofiTune(seed, 'jingleRock')[0]!.tune.style.groove, 'shuffle');
    const snow = composeLofiTune(seed, 'jingleSnow')[0]!.tune;
    assert.ok(snow.bpm >= 68 && snow.bpm <= 88 && snow.style.dust > 0.5);
  }
});

test('Father Christmas laughs "ho ho ho" in some tunes: before the band comes in or four bars into the first chorus, never in a carol', () => {
  const HO = LOFI_SHOUTS.indexOf('hohoho');
  assert.ok(HO >= LOFI_SHOUT_PHRASES && HO < LOFI_SHOUT_CROWD, 'a phrase the formant voice says');
  const laughs = (bars: LofiBar[]): Array<[number, LofiBar]> => bars.flatMap((b, i) => (b.notes.some(n => n.voice === 'hey' && n.mod === HO) ? [[i, b] as [number, LofiBar]] : []));
  let with_ = 0;
  for (const seed of SEEDS) {
    const bars = composeLofiTune(seed, 'jingle');
    const found = laughs(bars);
    if (found.length) with_++;
    assert.ok(found.length <= 2);
    for (const [i, b] of found) {
      assert.ok(i > 1, 'never the first two bars, where the tag may be');
      assert.ok(!b.notes.some(n => n.voice === 'tag'), 'the tag has its bar to itself');
      assert.ok(b.section === 'intro' || b.section === 'drop');
      const ho = b.notes.filter(n => n.voice === 'hey' && n.mod === HO);
      assert.equal(ho.length, 1);
      assert.ok(ho[0]!.beat === 0 && ho[0]!.midi >= 55 && ho[0]!.midi <= 66);
    }
    assert.equal(laughs(composeLofiTune(seed, 'jingleCarol')).length, 0);
    assert.equal(laughs(composeLofiTune(seed, 'jingleNutcracker')).length, 0);
  }
  assert.ok(with_ > SEEDS.length / 3 && with_ < SEEDS.length, `${with_} of ${SEEDS.length} sleigh rides`);
  // The laugh keeps the beat: its "ho"s a beat or half a beat apart, about three a second.
  for (const bpm of [70, 96, 120, 140, 168]) {
    const spb = 60 / bpm, step = lofiShoutStep('hohoho', spb);
    assert.ok(step === spb || step === spb / 2 || step === spb * 2);
    assert.ok(step >= 0.25 && step <= 0.9, `${bpm}: ${step.toFixed(2)}`);
  }
});
