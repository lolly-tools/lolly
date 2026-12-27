// SPDX-License-Identifier: MPL-2.0
/**
 * The Lofi composer's promises.
 *
 * Run directly:  node --test engine/src/lofi-compose.test.ts
 *
 * What is pinned:
 *  - a seed is a tune: the same seed and mood give exactly the same bars, and a
 *    station's run of tunes follows from its first seed;
 *  - every note is playable: inside its bar, in range for its instrument, a velocity
 *    between 0 and 1, no NaN anywhere;
 *  - the harmony holds: the keys voice four or fewer chord tones in their range and move
 *    smoothly, and the lead plays a chord tone on the strong beats;
 *  - tunes differ: across seeds the keys, lead, groove, kit and the way a tune opens all
 *    vary, and the mood leans the key (warm is major, late night and rainy minor);
 *  - a tune's shape: it opens, has a verse, ends with a fading outro and one silent bar;
 *  - a fixed style part (auditioning one instrument) changes that part only;
 *  - a retired lead is never drawn, and a tune that asks for one plays the lead in its place.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeLofiTune, isOverNote, isRetiredLead, liveLead, lofiStream, lofiTrack, lofiTuneSeconds, lofiShoutStep, nextLofiSeed, isDanceMood, LOFI_MOODS, LOFI_DRUM_VOICES, DANCE_MOODS, LOFI_OVER, LOFI_SHOUTS, LOFI_SHOUT_CROWD, LOFI_SHOUT_PHRASES, SURF_TREMOLO, SURF_GLISS, SURF_ARM, ELECTRIC_PALM, ELECTRIC_CHOKE, transposeChordName, LOFI_LEADS, RETIRED_LEADS } from './lofi-compose.ts';
import type { LofiBar } from './lofi-compose.ts';
import { isBreakNote } from './lofi-breaks.ts';

const SEEDS = Array.from({ length: 24 }, (_, i) => (i * 2654435761) >>> 0);
const PHRASE_SEEDS_40 = Array.from({ length: 40 }, (_, i) => (i * 2654435761 + 7) >>> 0);
const DRUMS = new Set(LOFI_DRUM_VOICES);

/** A tune's fingerprint: FNV-1a over its bars as JSON, so any change to any note shows. */
function fingerprint(bars: unknown): number {
  const j = JSON.stringify(bars);
  let h = 2166136261;
  for (let i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
/** Tunes composed on main before Sherbert existed. Sugar's 2654435761 drew the croak for its
 *  verse, which now plays the slap (the croak only ever lies over a bass): its verse's bass
 *  notes moved (2026-11-13), the rest of the tune did not. Warm's 2654435761 drew the soft
 *  lead, retired on 2026-11-14 (RETIRED_LEADS): it draws the acoustic guitar now. Both Sugar
 *  tunes moved again on 2026-11-14 (lofi-console.ts): a spin into the second build takes the
 *  place of the coin that ended the breakdown's last phrase, so that coin is gone; every
 *  other note is as it was. */
const FINGERPRINTS: Record<string, number> = {
  'sugar.2024': 2077140644, 'sugar.2654435761': 3925230420, 'chiptune.2024': 912753587, 'chiptune.2654435761': 1547362000,
  'kpop.2024': 1245126060, 'kpop.2654435761': 1409581692,
  'jazz.2024': 4242884971, 'jazz.2654435761': 1166250726, 'sings.2024': 2251072788, 'sings.2654435761': 419362352,
  'warm.2024': 3837958448, 'warm.2654435761': 1921851039,
};

test('a seed is a tune: the same seed and mood compose the same bars', () => {
  for (const mood of LOFI_MOODS) {
    assert.deepEqual(composeLofiTune(1234, mood), composeLofiTune(1234, mood));
  }
  assert.notDeepEqual(composeLofiTune(1, 'warm')[8]!.notes, composeLofiTune(2, 'warm')[8]!.notes, 'different seeds differ');
});

test('a station plays one tune after another, each seed following from the last', () => {
  const stream = lofiStream(99, { mood: 'rainy' });
  const first = composeLofiTune(99, 'rainy');
  for (let i = 0; i < first.length; i++) assert.equal(stream.next().tune.seed, 99);
  const next = stream.next();
  assert.equal(next.index, 0, 'the next tune starts at its first bar');
  assert.equal(next.tune.seed, nextLofiSeed(99));
  assert.equal(next.tune.mood, 'rainy', 'and keeps the mood');
});

test('the dance genres: their tempo, a build with a riser and a roll, then a drop that opens on a crash', () => {
  const BPM = { sugar: [116, 130], sherbert: [130, 160], chiptune: [128, 150], nudisco: [115, 124], synthwave: [92, 118], acid: [122, 130], electro: [122, 128], dubstep: [138, 142], brostep: [145, 150], dnb: [170, 176] } as const;
  for (const mood of ['sugar', 'sherbert', 'chiptune', 'nudisco', 'synthwave', 'acid', 'electro', 'dubstep', 'brostep', 'dnb'] as const) for (const seed of SEEDS.slice(0, 6)) {
    const bars = composeLofiTune(seed, mood);
    const t = bars[0]!.tune;
    const where = `${mood} ${seed}`;
    assert.ok(t.bpm >= BPM[mood][0] && t.bpm <= BPM[mood][1], `${where}: ${t.bpm} bpm`);
    const builds = bars.filter(b => b.section === 'build');
    const drops = bars.filter(b => b.section === 'drop');
    assert.ok(builds.length >= 8 && drops.length >= 32, `${where}: two builds and two drops`);
    assert.ok(builds.some(b => b.notes.some(n => n.voice === 'riser')), `${where}: a build has a riser`);
    const firstBuild = bars.findIndex(b => b.section === 'build');
    const lastBuildBar = bars.findIndex((b, i) => i > firstBuild && b.section !== 'build') - 1;
    const rollEnd = bars[lastBuildBar]!.notes.filter(n => n.voice === 'snare').length;
    const rollStart = bars[firstBuild]!.notes.filter(n => n.voice === 'snare').length;
    assert.ok(rollEnd > rollStart, `${where}: the roll speeds up (${rollStart} hits, then ${rollEnd})`);
    const drop = bars[lastBuildBar + 1]!;
    assert.equal(drop.section, 'drop');
    assert.ok(drop.notes.some(n => n.voice === 'crash' && n.beat === 0), `${where}: the drop opens on a crash`);
    assert.ok(drops.every(b => b.notes.some(n => n.voice === 'bass')), `${where}: the bass plays through every drop bar`);
    assert.ok(drops.some(b => b.notes.some(n => n.voice === 'lead')), `${where}: Lolly Sings, so the melody is in the drop too`);
  }
});

test('sugar: slap bass in every drop (a chip bass now and then in the verse, the croak calling over it), four on the floor, claps on two and four, and coin dings', () => {
  const verseBasses = new Set<string>();
  for (const seed of SEEDS.slice(0, 12)) {
    const bars = composeLofiTune(seed, 'sugar');
    const st = bars[0]!.tune.style;
    assert.equal(st.bass, 'slap', `${seed}: ${st.bass}`);
    for (const b of bars.filter(x => x.section === 'verse')) verseBasses.add(b.voices?.bass ?? st.bass);
    const drop = bars.filter(b => b.section === 'drop');
    const firstDrop = bars.filter(b => b.section === 'drop' && !b.voices?.bass);
    assert.ok(firstDrop.length >= 8 && firstDrop.every(b => (b.voices?.bass ?? st.bass) === 'slap'), `${seed}: slap through the first drop`);
    assert.ok(drop.every(b => (b.voices?.bass ?? st.bass) === 'slap'), `${seed}: slap in the second, the croak only ever over it`);
    const arts = new Set(drop.flatMap(b => b.notes.filter(n => n.voice === 'bass').map(n => n.mod)));
    assert.ok(arts.has(0) && arts.has(1), `${seed}: thumbed and popped notes`);
    assert.ok(arts.has(2) || arts.has(3), `${seed}: a slide or a bend`);
    for (const b of drop.slice(0, 4)) {
      const kicks = b.notes.filter(n => n.voice === 'kick').map(n => Math.round(n.beat * 4));
      assert.deepEqual(kicks, [0, 4, 8, 12], `${seed} bar ${b.index}: four on the floor`);
      const backbeat = b.notes.filter(n => n.voice === 'snare' && n.vel > 0.9).map(n => n.beat);
      assert.deepEqual(backbeat, [1, 3], `${seed} bar ${b.index}: claps on two and four`);
    }
    assert.ok(bars.some(b => b.notes.some(n => n.voice === 'coin')), `${seed}: a coin ding`);
  }
  assert.ok(verseBasses.size >= 2 && [...verseBasses].every(b => ['slap', 'pulse'].includes(b)), `verses vary their bass across a dozen tunes (${[...verseBasses].join(', ')})`);
});

test('sherbert: half-time future bass, an 808 in every drop, chords that bend and wub, chops in leaps, hat rolls, a console in the effects', () => {
  let chopTunes = 0, stutters = 0, powerUps = 0, leaps = 0, bends = 0, wubs = 0, rolls = 0, shouts = 0;
  const kinds = new Set<string>();
  for (const seed of SEEDS.slice(0, 12)) {
    const bars = composeLofiTune(seed, 'sherbert');
    const st = bars[0]!.tune.style;
    const where = `sherbert ${seed}`;
    assert.ok(bars[0]!.tune.bpm >= 130 && bars[0]!.tune.bpm <= 160, `${where}: ${bars[0]!.tune.bpm} bpm`);
    assert.equal(st.groove, 'halfStep', `${where}: half-time`);
    const drops = bars.filter(b => b.section === 'drop');
    assert.ok(drops.every(b => (b.voices?.bass ?? st.bass) === 'eight'), `${where}: the 808 under every drop`);
    for (const b of drops) {
      const backbeat = b.notes.filter(n => n.voice === 'snare' && n.vel > 0.9).map(n => n.beat);
      assert.deepEqual(backbeat, [2], `${where} bar ${b.index}: the clap on three`);
      assert.ok(b.notes.some(n => n.voice === 'kick' && n.beat === 0), `${where} bar ${b.index}: a kick on one`);
      if (b.layers.includes('hats')) assert.ok(b.notes.filter(n => n.voice === 'hat' || n.voice === 'openHat').length >= 12, `${where} bar ${b.index}: sixteenth hats`);
      if (b.notes.some(n => n.voice === 'hat' && Math.abs(n.beat * 8 - Math.round(n.beat * 8)) < 0.01 && Math.abs(n.beat * 4 - Math.round(n.beat * 4)) > 0.01)) rolls++;
    }
    // The second half of the first drop and all of the second sparkle, on the chord.
    const sparkles = drops.flatMap(b => b.notes.filter(n => n.voice === 'sparkle').map(n => ({ n, b })));
    assert.ok(sparkles.length >= 40, `${where}: the console's arpeggios in the drops (${sparkles.length})`);
    for (const { n, b } of sparkles) assert.ok(b.tones.includes(n.midi % 12) && [3, 4, 5].includes(n.mod ?? -1), `${where}: a sparkle on ${b.chord}`);
    if (st.keys === 'future') {
      const chords = drops.flatMap(b => b.notes.filter(n => n.voice === 'keys'));
      if (chords.some(n => (n.mod ?? 0) >= 16)) bends++;
      if (chords.some(n => (n.mod ?? 0) % 16 > 0)) wubs++;
    }
    if (st.lead === 'chop') chopTunes++;
    const lead = drops.flatMap(b => b.notes.filter(n => n.voice === 'lead').map(n => n.midi));
    if (lead.some((p, i) => i > 0 && Math.abs(p - lead[i - 1]!) >= 7)) leaps++;
    const build = bars.filter(b => b.section === 'build');
    const climb = build.flatMap(b => b.notes.filter(n => n.voice === 'snare').map(n => n.mod ?? 0));
    assert.ok(climb[0] === 0 && climb.at(-1)! >= 10, `${where}: the build's roll climbs (${climb[0]} to ${climb.at(-1)} semitones)`);
    const lastBuild = build.filter((b, i) => !build[i + 1] || build[i + 1]!.index !== b.index + 1);
    for (const b of lastBuild) {
      if (b.notes.filter(n => n.voice === 'lead' && n.beat >= 3 && n.beat < 3.5).length >= 4) stutters++;
      if (b.notes.some(n => n.voice === 'game' && (n.mod ?? 0) % 16 === 1)) powerUps++;
      assert.ok(!b.notes.some(n => !DRUMS.has(n.voice) && n.voice !== 'keys' && n.voice !== 'riser' && n.beat >= 3.5), `${where} bar ${b.index}: the breath before the drop`);
    }
    const breaks = bars.filter(b => b.section === 'break');
    assert.ok(breaks.every(b => !b.notes.some(n => n.voice === 'bass' || n.voice === 'kick')), `${where}: the breakdown drops the bass and the kick`);
    assert.ok(breaks[0]!.notes.some(n => n.voice === 'game' && (n.mod ?? 0) % 16 === 2), `${where}: the power goes down into the breakdown`);
    shouts += bars.flatMap(b => b.notes.filter(n => n.voice === 'hey')).length;
    for (const b of bars) for (const n of b.notes.filter(x => x.voice === 'hey' || x.voice === 'game')) kinds.add(`${n.voice}${(n.mod ?? 0) % 16}`);
  }
  assert.ok(shouts >= 24, `shouts call out through the drops (${shouts} in 12 tunes)`);
  for (const k of ['hey1', 'hey2', 'game4', 'game0']) assert.ok(kinds.has(k), `a ${k} somewhere (${[...kinds].sort().join(' ')})`);
  assert.ok(chopTunes >= 4, `chopped vowels lead most tunes (${chopTunes} of 12)`);
  assert.ok(leaps >= 10, `the melody leaps (${leaps} of 12)`);
  assert.ok(bends >= 6 && wubs >= 6, `the chords bend (${bends}) and wub (${wubs})`);
  assert.ok(rolls >= 12, `thirty-second hat rolls (${rolls})`);
  assert.ok(stutters >= 6 && powerUps >= 2, `builds end on a stutter (${stutters}) or a power-up (${powerUps})`);
});

/**
 * A tune without the notes added since these fingerprints, each its own kind so it can be
 * told apart: jazz's hat's foot under the ride (a hat with a `mod` of 2), and the console's
 * newer sounds and shouts (a game sound from the level-up on, a coin that rings, echoes or
 * doubles, a shout from "ugh" on), and the producer's tag. Without them a pinned tune must
 * compose as it did.
 */
const withoutHatFoot = (bars: ReturnType<typeof composeLofiTune>): ReturnType<typeof composeLofiTune> =>
  withoutOver(bars).map(b => ({ ...b, notes: b.notes.filter(n => !(n.voice === 'hat' && n.mod === 2)
    && !(n.voice === 'game' && (n.mod ?? 0) % 16 >= 8)
    && !(n.voice === 'coin' && (n.mod ?? 0) >= 1)
    && !(n.voice === 'hey' && (n.mod ?? 0) >= 6)
    && n.voice !== 'tag') }));

/**
 * A tune without the croak laid over its bass (LofiBar voices.over and its `layer` notes),
 * the layer it was added in. The drops' trades (another bass answering the drop's own) are
 * in the bass's own notes, so the dubstep and brostep pins moved with them. Also without
 * drum and bass's top loop (2026-11-14), a break chopped over its kit: notes added on a
 * stream of their own, each a break's (isBreakNote), so without them the kit is as it was.
 * And without the console's FM effects (`fm`, lofi-console.ts, 2026-11-14), a voice of their
 * own on a stream of their own, nor the DJ's scratches (`scratch`, lofi-scratch.ts, 2026-11-15),
 * likewise.
 */
function withoutOver(bars: LofiBar[]): LofiBar[] {
  return bars.map(b => {
    if (b.notes.some(n => n.voice === 'fm' || n.voice === 'scratch')) b = { ...b, notes: b.notes.filter(n => n.voice !== 'fm' && n.voice !== 'scratch') };
    if (b.notes.some(isBreakNote)) b = { ...b, notes: b.notes.filter(n => !isBreakNote(n)) };
    if (!b.voices?.over) return b;
    const { over: _over, ...rest } = b.voices;
    const { voices: _voices, ...bar } = b;
    return { ...bar, notes: b.notes.filter(n => !isOverNote(n)), ...(Object.keys(rest).length ? { voices: rest } : {}) };
  });
}

test('adding Sherbert changed no other style: a seed still composes what it did', () => {
  // Fingerprints of a few styles' tunes composed before Sherbert existed (main at 2b9783498).
  // Jazz has since gained the hat's foot, and only that: without it, the tune is unchanged.
  const before: Record<string, number> = FINGERPRINTS;
  for (const [key, want] of Object.entries(before)) {
    const [mood, seed] = key.split('.') as [Parameters<typeof composeLofiTune>[1], string];
    assert.equal(fingerprint(withoutHatFoot(composeLofiTune(Number(seed), mood))), want, `${key} composes as it did`);
  }
});

test('jazz and swing: the hat\'s foot on two and four under the ride, and nowhere else', () => {
  for (const mood of ['jazz', 'swing'] as const) {
    let feet = 0;
    for (const seed of SEEDS.slice(0, 6)) {
      for (const b of composeLofiTune(seed, mood)) {
        const foot = b.notes.filter(n => n.voice === 'hat' && n.mod === 2);
        const ride = b.notes.some(n => n.voice === 'hat' && n.mod !== 2);
        if (foot.length) assert.ok(ride, `${mood}: a foot only where the ride plays`);
        for (const n of foot) assert.ok(n.beat === 1 || n.beat === 3, `${mood}: the foot on two and four (beat ${n.beat})`);
        feet += foot.length;
      }
    }
    assert.ok(feet > 40, `${mood}: the foot keeps time (${feet})`);
  }
  for (const mood of ['sugar', 'rock', 'warm'] as const) {
    for (const b of composeLofiTune(SEEDS[0]!, mood)) assert.ok(!b.notes.some(n => n.voice === 'hat' && n.mod === 2), `${mood} has no hat's foot`);
  }
});

test('the bass genres: the bass talks at the end of each drop phrase, bleeps sit in the gaps, a phaser sweeps the build', () => {
  for (const mood of ['dubstep', 'brostep', 'dnb'] as const) {
    let blips = 0, zips = 0;
    for (const seed of SEEDS.slice(0, 8)) {
      const bars = composeLofiTune(seed, mood);
      const where = `${mood} ${seed}`;
      const drops = bars.filter(b => b.section === 'drop');
      let phrase = 0;
      for (const b of drops) {
        const i = phrase++ % 16;
        if (i % 4 !== 3) continue;
        assert.ok(b.notes.some(n => n.voice === 'bwah' && n.beat >= 2), `${where} bar ${b.index}: the bass talks`);
        assert.ok(!b.notes.some(n => n.voice === 'bass' && n.beat >= 1.99), `${where} bar ${b.index}: the line makes way`);
        assert.ok(b.notes.some(n => n.voice === 'bass' && n.beat < 2), `${where} bar ${b.index}: the line plays up to it`);
      }
      blips += drops.flatMap(b => b.notes.filter(n => n.voice === 'blip')).length;
      zips += drops.flatMap(b => b.notes.filter(n => n.voice === 'phaser')).length;
      assert.ok(bars.filter(b => b.section === 'build').some(b => b.notes.some(n => n.voice === 'phaser' && n.mod === 0)), `${where}: a phaser rises through the build`);
    }
    assert.ok(blips >= 20 && zips >= 2, `${mood}: bleeps (${blips}) and zips (${zips}) in the drops`);
  }
});

test('the dance genres change instruments between sections', () => {
  // Salsa's piano and lead play the whole tune: its montuno trades the lead between the
  // coro and the pregón instead (see the salsa tests). Oompa's band keeps its instruments,
  // the trio handing the tune to the tenor horn (see the oompa tests).
  // Mandopop and C-Pop hand the tune to the traditional instrument in their hooks and dance
  // breaks, and bring the strings or the pad in under the chorus (see the cpop tests).
  // Percussive has no keys, and its tune stays on the one tuned object (see the percussive tests).
  for (const mood of DANCE_MOODS.filter(m => m !== 'salsa' && m !== 'oompa' && m !== 'jingleMarket' && m !== 'mandopop' && m !== 'cpop' && !m.startsWith('perc'))) {
    let softer = 0, newLead = 0;
    for (const seed of SEEDS.slice(0, 8)) {
      const bars = composeLofiTune(seed, mood);
      const st = bars[0]!.tune.style;
      const intro = bars.find(b => b.section === 'intro')!;
      if ((intro.voices?.keys ?? st.keys) !== st.keys) softer++;
      const secondDrop = bars.filter(b => b.section === 'drop').at(-1)!;
      if ((secondDrop.voices?.lead ?? st.lead) !== st.lead) newLead++;
    }
    // Surf keeps its rhythm guitar through the intro: the band's sound is that guitar in the spring.
    if (mood !== 'surf') assert.ok(softer >= 6, `${mood}: the intro's keys differ from the drop's in most tunes (${softer} of 8)`);
    // Noosacore's surf guitar plays only its odd moments, the same guitar all through; Arnhem Land's
    // voice leads all through, and its choruses' answers are the Yidaki's.
    if (mood !== 'noosa' && mood !== 'arnhem') assert.ok(newLead >= 6, `${mood}: the second drop brings a second lead in most tunes (${newLead} of 8)`);
  }
});

test('every dance tune draws its own brightness and drive, within its genre', () => {
  for (const mood of DANCE_MOODS) {
    const tones = SEEDS.slice(0, 8).map(seed => composeLofiTune(seed, mood)[0]!.tune.style);
    for (const st of tones) {
      assert.ok(st.bright! >= 0.6 && st.bright! <= 1.6, `${mood}: bright ${st.bright}`);
      assert.ok(st.drive! >= 1 && st.drive! <= 4, `${mood}: drive ${st.drive}`);
    }
    assert.ok(new Set(tones.map(st => st.bright)).size > 4, `${mood}: brightness varies`);
  }
  assert.equal(composeLofiTune(12345, 'warm')[0]!.tune.style.bright, undefined, 'the Lofi tunes keep their own colour');
});

test('the band styles: a song with verses and choruses, a fill into each chorus and a solo', () => {
  for (const mood of ['rock', 'spanish', 'hiphop', 'reggae', 'funk', 'soul', 'citypop', 'triphop'] as const) for (const seed of SEEDS.slice(0, 6)) {
    const bars = composeLofiTune(seed, mood);
    const st = bars[0]!.tune.style;
    const where = `${mood} ${seed}`;
    const order = bars.map(b => b.section).filter((s, i, a) => s !== a[i - 1]);
    assert.deepEqual(order, ['intro', 'verse', 'build', 'drop', 'break', 'build', 'drop', 'outro', 'rest'], `${where}: ${order.join(' > ')}`);
    assert.ok(!bars.some(b => b.notes.some(n => n.voice === 'riser')), `${where}: a band has no riser`);
    const chorus = bars.find(b => b.section === 'drop')!;
    assert.ok(chorus.notes.some(n => n.voice === 'crash' && n.beat === 0), `${where}: the chorus opens on a crash`);
    const preEnd = bars[bars.indexOf(chorus) - 1]!;
    assert.ok(preEnd.notes.filter(n => n.voice === 'snare' && n.beat >= 2).length >= 8, `${where}: a fill turns into the chorus`);
    const solo = bars.filter(b => b.section === 'break');
    assert.ok(solo.every(b => b.notes.some(n => n.voice === 'lead')), `${where}: the break is a solo`);
    const verse = bars.find(b => b.section === 'verse')!;
    if (mood === 'funk') {
      assert.equal(st.bass, 'slap', `${where}: slap bass`);
      const arts = new Set(bars.flatMap(b => b.notes.filter(n => n.voice === 'bass').map(n => n.mod)));
      assert.ok(arts.has(4) && arts.has(1), `${where}: dead notes and pops`);
      assert.ok(verse.notes.filter(n => n.voice === 'hat').length >= 14, `${where}: sixteenth hats`);
    } else if (mood === 'soul') {
      assert.equal(st.bass, 'motown', `${where}: the soul bass`);
    } else if (mood === 'hiphop') {
      assert.equal(st.bass, 'eight', `${where}: an 808`);
      assert.ok(bars.some(b => b.notes.filter(n => n.voice === 'hat' && n.beat >= 3).length >= 8), `${where}: a trap roll`);
    } else if (mood === 'reggae') {
      const first = bars[0]!;
      assert.ok(['kick', 'rim', 'keys', 'bass'].every(v => first.notes.some(n => n.voice === v)), `${where}: straight into the groove`);
      assert.deepEqual(verse.notes.filter(n => n.voice === 'kick').map(n => n.beat).filter(b => b < 3), [2], `${where}: the one drop`);
      // The keys bubble on the offbeats; an electric guitar chops on two and four instead
      // (the one drop's backbeat), now and then doubling the four a sixteenth later.
      const keys = verse.notes.filter(n => n.voice === 'keys').map(n => Math.round(n.beat * 4));
      if ((verse.voices?.keys ?? st.keys) === 'electric') assert.ok(keys.length > 0 && keys.every(s => [4, 12, 13].includes(s)), `${where}: the chop on two and four`);
      else assert.ok(keys.every(s => s % 2 === 0 && s % 4 !== 0), `${where}: the skank on the offbeats`);
      assert.ok(bars.some(b => b.notes.some(n => n.voice === 'hey')), `${where}: a hey`);
    } else if (mood === 'rock') {
      assert.equal(st.keys, 'crunch');
      assert.equal(st.bass, 'picked');
      assert.ok(verse.notes.filter(n => n.voice === 'keys').length >= 8, `${where}: eighth-note chugs`);
      assert.deepEqual(verse.notes.filter(n => n.voice === 'snare').map(n => n.beat), [1, 3], `${where}: the backbeat`);
      // The bass keeps moving: across the song it plays many different bar shapes.
      const shapes = new Set(bars.filter(b => b.section !== 'rest').map(b => b.notes.filter(n => n.voice === 'bass').map(n => Math.round(n.beat * 4)).join(',')));
      assert.ok(shapes.size >= 5, `${where}: ${shapes.size} bass rhythms`);
    } else if (mood === 'spanish') {
      assert.equal(st.keys, 'nylon');
      const strum = verse.notes.filter(n => n.voice === 'keys' && n.beat < 0.2).map(n => n.beat);
      assert.ok(strum.length >= 3 && strum.every((b, i) => i === 0 || b > strum[i - 1]!), `${where}: a strum rolls across the strings`);
      assert.ok(verse.notes.some(n => n.voice === 'rim'), `${where}: the cajón slaps`);
      assert.ok(verse.notes.filter(n => n.voice === 'snare').length >= 4, `${where}: palmas`);
    }
  }
});

test('dance tunes open in different ways', () => {
  for (const mood of ['sugar', 'electro', 'dnb', 'hiphop'] as const) {
    const openings = new Set(SEEDS.slice(0, 12).map(seed => {
      const first = composeLofiTune(seed, mood)[0]!;
      return [...new Set(first.notes.map(n => n.voice))].sort().join('+');
    }));
    assert.ok(openings.size >= 2, `${mood}: ${[...openings].join(' | ')}`);
  }
});

test('the wobble and the growl move: every note says how fast its filter swings', () => {
  for (const mood of ['dubstep', 'brostep'] as const) for (const seed of SEEDS.slice(0, 4)) {
    const bars = composeLofiTune(seed, mood);
    const bass = bars.flatMap(b => b.notes.filter(n => n.voice === 'bass'));
    assert.ok(bass.length > 20);
    assert.ok(bass.every(n => typeof n.mod === 'number' && n.mod >= 0), `${mood} ${seed}: a rate on every note`);
    assert.ok(new Set(bass.map(n => n.mod)).size >= 2, `${mood} ${seed}: the rate changes`);
  }
});

test('a saved tune repeats: the stream plays the same tune again instead of moving on', () => {
  const stream = lofiStream(4111860815, { mood: 'sings', repeat: true });
  const tune = composeLofiTune(4111860815, 'sings');
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < tune.length; i++) {
      const bar = stream.next();
      assert.equal(bar.tune.seed, 4111860815);
      assert.equal(bar.index, i, `round ${round}: bar ${i} comes round again in order`);
    }
  }
});

test('a tune lasts its bars at its tempo', () => {
  const bars = composeLofiTune(250249288, 'warm');
  assert.equal(lofiTuneSeconds(250249288, 'warm'), (bars.length * 4 * 60) / bars[0]!.tune.bpm);
  for (const mood of LOFI_MOODS) for (const seed of SEEDS.slice(0, 6)) {
    const s = lofiTuneSeconds(seed, mood);
    assert.ok(s > 40 && s < 400, `${mood} ${seed}: ${s.toFixed(0)} s is a plausible tune length`);
  }
});

test('every note is playable', () => {
  for (const mood of LOFI_MOODS) for (const seed of SEEDS.slice(0, 8)) {
    for (const bar of composeLofiTune(seed, mood)) {
      for (const n of bar.notes) {
        const where = `${mood} ${seed} bar ${bar.index} ${n.voice}`;
        for (const v of [n.beat, n.dur, n.midi, n.vel]) assert.ok(Number.isFinite(v), `${where}: a non-finite value`);
        assert.ok(n.beat >= -0.05 && n.beat < 4.2, `${where}: starts at beat ${n.beat}`);
        assert.ok(n.vel > 0 && n.vel <= 1, `${where}: velocity ${n.vel}`);
        if (DRUMS.has(n.voice)) continue;
        assert.ok(n.dur > 0, `${where}: length ${n.dur}`);
        if (n.voice === 'riser') continue;   // a sweep, not a pitch
        const dance = isDanceMood(mood);
        // The dance basses sit lower (a sub register), and a slap bass pops up to a twelfth above.
        // Salsa's montuno is the grand piano's two hands in octaves, up to a B5. Straya's
        // didgeridoo plays its drone's pitch in every role.
        const [lo, hi] = n.voice === 'bass' || n.voice === 'didge' ? (dance ? [28, 64] : [33, 53]) : n.voice === 'keys' ? (mood === 'salsa' ? [52, 84] : mood === 'chiptune' ? [52, 88] : [52, 76]) : n.voice === 'coin' || n.voice === 'magpie' ? [79, 95] : n.voice === 'hey' || n.voice === 'tag' ? [55, 66] : n.voice === 'soar' ? [40, 60]
          : n.voice === 'bwah' ? [28, 60] : n.voice === 'layer' ? [28, 66] : n.voice === 'phaser' ? [40, 72] : n.voice === 'blip' ? [64, 96]
          // A scratch's record is heard at a chord tone: a bass's low, a voice's or a horn's middle (a break's carries no pitch, 0).
          : n.voice === 'scratch' ? [0, 73]
          // Botanica's place (a bed's pitch is nominal; a bird's is its song's centre), its granular pads and its glitches.
          : n.voice === 'nature' ? [36, 120] : n.voice === 'grain' ? [40, 96] : n.voice === 'glitch' ? [52, 88]
          // The console's FM effects are written on a chord's root, an octave from middle C up; each sounds its own range from there.
          : n.voice === 'fm' ? [60, 71]
          // The sea's notes are pitched nominally (lofi-waves-notes.ts): a wave is noise, not a note.
          : n.voice === 'wave' ? [36, 72]
          // Mandopop's strings and C-Pop's pad, held under the keys.
          : n.voice === 'pad' ? [48, 79]
          // The coast's birds: a whipbird's whistle and a lorikeet flock's middle pitch (lofi-coast-birds.ts).
          : n.voice === 'whipbird' || n.voice === 'lorikeet' ? [88, 110]
          // Trailer's hits are tuned low, to the chord's root: the impact's boom, the braam over the boom, and where the sub drop starts falling (lofi-trailer.ts).
          : n.voice === 'impact' ? [24, 35] : n.voice === 'braam' ? [33, 44] : n.voice === 'subdrop' ? [36, 47]
          // Oompa's lead notes are the whole band's lines: the trombones' countermelody to the clarinets' runs.
          // The Christmas market is the oompa band (lofi-jingle.ts JINGLE_BASE).
          : mood === 'oompa' || mood === 'jingleMarket' ? [40, 93] : [64, 84];
        assert.ok(n.midi >= lo && n.midi <= hi, `${where}: note ${n.midi} outside ${lo}..${hi}`);
      }
    }
  }
});

const PC = (m: number): number => ((m % 12) + 12) % 12;


test('the keys voice a few chord tones and move smoothly from chord to chord', () => {
  let moves = 0, total = 0;
  for (const seed of SEEDS.slice(0, 8)) {
    let prev: number[] | null = null;
    for (const bar of composeLofiTune(seed, 'lateNight')) {
      const onset = new Map<number, number[]>();
      for (const n of bar.notes.filter(x => x.voice === 'keys')) {
        const at = Math.round(n.beat * 4);
        onset.set(at, [...(onset.get(at) ?? []), n.midi]);
      }
      for (const chord of onset.values()) {
        if (chord.length < 3) continue;   // a broken chord's single notes
        assert.ok(chord.length <= 4, `seed ${seed} bar ${bar.index}: ${chord.length} keys at once`);
        const v = [...chord].sort((a, b) => a - b);
        if (prev && prev.length === v.length) { total += v.reduce((s, p, i) => s + Math.abs(p - prev![i]!), 0); moves++; }
        prev = v;
      }
    }
  }
  assert.ok(moves > 20, 'enough chord changes to judge');
  assert.ok(total / moves < 8, `the voices move ${(total / moves).toFixed(1)} semitones a change on average`);
});

test('the lead plays a chord tone on the strong beats, and the keys play only chord tones', () => {
  let checked = 0;
  for (const mood of LOFI_MOODS) for (const seed of SEEDS) {
    const bars = composeLofiTune(seed, mood);
    for (const bar of bars) {
      const tones = new Set(bar.tones);
      // Salsa's montuno anticipates: the bar's last eighth is the next bar's chord.
      const next = new Set(mood === 'salsa' ? bars[bar.index + 1]?.tones ?? [] : []);
      for (const n of bar.notes) {
        if (n.voice === 'keys') assert.ok(tones.has(PC(n.midi)) || (n.beat >= 3.5 && next.has(PC(n.midi))), `${mood} ${seed} bar ${bar.index}: keys ${n.midi} is not in ${bar.chord}`);
        const strong = Math.abs(n.beat - Math.round(n.beat / 2) * 2) < 0.03;
        if (n.voice === 'lead' && strong) {
          assert.ok(tones.has(PC(n.midi)), `${mood} ${seed} bar ${bar.index}: lead ${n.midi} on beat ${n.beat.toFixed(2)} is off ${bar.chord}`);
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 30, 'enough strong-beat lead notes to judge');
});

test('tunes differ: instruments, groove, kit and openings vary, and the mood leans the key', () => {
  const seen: Record<string, Set<string>> = { keys: new Set(), lead: new Set(), groove: new Set(), snare: new Set(), opening: new Set() };
  for (const seed of SEEDS) {
    const bars = composeLofiTune(seed, 'warm');
    const st = bars[0]!.tune.style;
    seen.keys!.add(st.keys); seen.lead!.add(st.lead); seen.groove!.add(st.groove); seen.snare!.add(st.snare);
    seen.opening!.add(bars[0]!.layers.join('+'));
  }
  for (const [part, values] of Object.entries(seen)) assert.ok(values.size >= 3, `${part}: only ${[...values].join(', ')}`);
  for (const seed of SEEDS.slice(0, 6)) {
    assert.match(composeLofiTune(seed, 'warm')[0]!.tune.key, /major$/);
    assert.match(composeLofiTune(seed, 'lateNight')[0]!.tune.key, /minor$/);
    assert.match(composeLofiTune(seed, 'rainy')[0]!.tune.key, /minor$/);
  }
});

test('the plucked keys instruments lead in the styles they suit, and the world styles lean on their plucked leads', () => {
  /** How often each lead plays a style's lead bars across 40 tunes. */
  const leads = (mood: Parameters<typeof composeLofiTune>[1]): Map<string, number> => {
    const count = new Map<string, number>();
    for (let seed = 1; seed <= 40; seed++) {
      for (const b of composeLofiTune(seed * 7919, mood)) {
        if (!b.notes.some(n => n.voice === 'lead')) continue;
        const v = b.voices?.lead ?? b.tune.style.lead;
        count.set(v, (count.get(v) ?? 0) + 1);
      }
    }
    return count;
  };
  const share = (m: Map<string, number>, ...ids: string[]): number => ids.reduce((s, id) => s + (m.get(id) ?? 0), 0) / [...m.values()].reduce((s, n) => s + n, 0);
  for (const [mood, id] of [['fantasy', 'harp'], ['dream', 'harp'], ['rainy', 'harp'], ['lateNight', 'harp'], ['country', 'steel'], ['straya', 'steel'], ['warm', 'steel'], ['persian', 'tar']] as const) {
    assert.ok(share(leads(mood), id) > 0.04, `${mood} draws the ${id} as its lead`);
  }
  for (const id of ['harp', 'steel', 'tar']) assert.equal(share(leads('metal'), id), 0, `not the ${id} in metal`);
  assert.ok(share(leads('guzheng'), 'zheng', 'pipa') > 0.5, 'guzheng leans on the zheng and the pipa');
  assert.ok(share(leads('koto'), 'koto', 'shamisen') > 0.5, 'koto leans on the koto and the shamisen');
  assert.ok(share(leads('kora'), 'kora', 'balafon') > 0.75, 'kora leans on the kora and the balafon');
});

test("a tune's shape: an opening, a verse, a fading outro and one silent bar", () => {
  for (const seed of SEEDS.slice(0, 8)) {
    const bars: LofiBar[] = composeLofiTune(seed, 'warm');
    assert.equal(bars[0]!.section, 'intro');
    assert.ok(bars.some(b => b.section === 'verse'), 'a verse');
    const rest = bars.at(-1)!;
    assert.equal(rest.section, 'rest');
    assert.equal(rest.notes.length, 0, 'the last bar is silent');
    const outro = bars.filter(b => b.section === 'outro');
    assert.ok(outro.length >= 2, 'an outro');
    assert.ok(outro.at(-1)!.level < outro[0]!.level, 'that fades');
    assert.equal(bars[0]!.tune.bars, bars.length);
  }
});

test('Lolly Sings: a lead in every tune, singing through every verse, in a major key', () => {
  for (const seed of SEEDS.slice(0, 12)) {
    const bars = composeLofiTune(seed, 'sings');
    const st = bars[0]!.tune.style;
    assert.notEqual(st.lead, 'none', `seed ${seed}: Lolly Sings always has a lead`);
    assert.equal(st.crunch, false, 'and no sampler grit');
    assert.ok(st.dust < 1, 'and less dust than Lofi');
    assert.match(bars[0]!.tune.key, /major$/);
    for (const bar of bars.filter(b => b.section === 'verse')) {
      assert.ok(bar.layers.includes('lead'), `seed ${seed} bar ${bar.index}: the lead sings the whole verse`);
    }
  }
});

test('adding Lolly Sings changed no Lofi tune: a seed still composes what it did', () => {
  // A shared Lofi link is a seed, so a new genre must not shift the old ones' draws.
  const t = composeLofiTune(12345, 'warm')[0]!.tune;
  assert.equal(t.key, 'B major');
  assert.equal(t.bpm, 88);
  assert.equal(t.style.keys, 'rhodes');
  assert.equal(t.style.lead, 'flute');
});

test('no style draws a retired lead: not as the tune\'s lead, a section\'s or a doubling', () => {
  for (const [old, now] of Object.entries(RETIRED_LEADS)) {
    assert.ok((LOFI_LEADS as readonly string[]).includes(old), `${old} keeps its id, so an old link still reads`);
    assert.ok(!isRetiredLead(now), `${old} plays ${now}, a lead that still plays`);
  }
  assert.equal(liveLead('soft'), 'flute');
  assert.equal(liveLead('vibes'), 'vibes');
  for (const mood of LOFI_MOODS) {
    for (const seed of SEEDS.slice(0, 16)) {
      for (const b of composeLofiTune(seed, mood)) {
        for (const lead of [b.tune.style.lead, b.voices?.lead, b.voices?.double]) assert.ok(!lead || !isRetiredLead(lead), `${mood} ${seed} bar ${b.index}: ${lead}`);
      }
    }
  }
});

test('a tune that asks for the soft lead plays the flute: exactly the tune with the flute chosen', () => {
  for (const mood of ['warm', 'sings', 'citypop', 'lofiHouse', 'salsa', 'botanica'] as const) {
    const soft = composeLofiTune(31, mood, { lead: 'soft' });
    assert.equal(soft[0]!.tune.style.lead, 'flute', mood);
    assert.deepEqual(soft, composeLofiTune(31, mood, { lead: 'flute' }), mood);
  }
  // The player and a render read a link through a station's stream.
  assert.equal(lofiStream(31, { mood: 'citypop', style: { lead: 'soft' } }).next().tune.style.lead, 'flute');
});

test('fixing one style part changes that part only', () => {
  const base = composeLofiTune(77, 'warm')[0]!.tune;
  const fixed = composeLofiTune(77, 'warm', { keys: 'felt' })[0]!.tune;
  assert.equal(fixed.style.keys, 'felt');
  assert.equal(fixed.key, base.key);
  assert.equal(fixed.bpm, base.bpm);
  assert.equal(fixed.style.groove, base.style.groove);
  assert.equal(fixed.style.lead, base.style.lead);
});

test('Fantasy, Dreamscape, K-pop and Metal each have their own colour and moments', () => {
  const pcOf = (m: number): number => ((m % 12) + 12) % 12;
  const tonic = (b: LofiBar): number => ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'].indexOf(b.tune.key.split(' ')[0]!);
  let lydian = 0, keyChanges = 0;
  for (const seed of SEEDS.slice(0, 8)) {
    // Fantasy: a harp or a choir, and the lydian fourth in a major key's melody.
    const fantasy = composeLofiTune(seed, 'fantasy');
    assert.ok(['harp', 'choir', 'pad'].includes(fantasy[0]!.tune.style.keys), `fantasy ${seed}: ${fantasy[0]!.tune.style.keys}`);
    if (fantasy.some(b => b.tune.key.endsWith('major') && b.notes.some(n => n.voice === 'lead' && pcOf(n.midi) === (tonic(b) + 6) % 12))) lydian++;
    // Dreamscape: the hats only on the beat.
    const dream = composeLofiTune(seed, 'dream');
    assert.ok(dream.every(b => b.notes.every(n => n.voice !== 'hat' || Math.abs(n.beat - Math.round(n.beat)) <= 0.05)), `dream ${seed}: hats on the beat`);
    // K-pop: claps on every beat of a chorus, and the last chorus a key up from the first.
    const kpop = composeLofiTune(seed, 'kpop');
    const drops = kpop.filter(b => b.section === 'drop');
    assert.ok(drops.every(b => [0, 1, 2, 3].every(beat => b.notes.some(n => n.voice === 'snare' && Math.abs(n.beat - beat) < 0.05))), `kpop ${seed}: claps on every beat`);
    if (drops.at(-1)!.chord !== drops[0]!.chord) keyChanges++;
    // Metal: a band song with the double kick through the chorus.
    const metal = composeLofiTune(seed, 'metal');
    assert.equal(metal[0]!.tune.style.keys, 'heavy');
    assert.ok(metal.filter(b => b.section === 'drop').every(b => b.notes.filter(n => n.voice === 'kick').length >= 8), `metal ${seed}: the double kick`);
  }
  assert.ok(lydian >= 1, 'a lydian fourth in some major fantasy tune');
  assert.ok(keyChanges >= 6, `most K-pop tunes change key for the last chorus (${keyChanges} of 8)`);
});


test('the console\'s newer sounds and the ad-libs: where a game is played and where people call out', () => {
  const kinds = (mood: Parameters<typeof composeLofiTune>[1]): Set<string> => {
    const out = new Set<string>();
    for (const seed of SEEDS.slice(0, 10)) for (const b of composeLofiTune(seed, mood)) for (const n of b.notes) {
      if (n.voice === 'game') out.add(`game${(n.mod ?? 0) % 16}`);
      if (n.voice === 'coin') out.add(`coin${n.mod ?? 0}`);
      // The band's phrases ("let's go", "go") are their own layer, tested on their own below.
      if (n.voice === 'hey' && (n.mod ?? 0) < LOFI_SHOUT_PHRASES) out.add(`hey${n.mod ?? 0}`);
    }
    return out;
  };
  const chip = kinds('chiptune');
  for (const k of ['game8', 'game9', 'game10', 'game11']) assert.ok(chip.has(k), `chiptune plays ${k} (${[...chip].sort().join(' ')})`);
  assert.ok(['coin1', 'coin2', 'coin3'].some(k => chip.has(k)), 'and coins that ring, echo or double');
  const hip = kinds('hiphop');
  assert.ok(['hey1', 'hey5', 'hey7', 'hey6'].filter(k => hip.has(k)).length >= 3, `hip hop's ad-libs (${[...hip].sort().join(' ')})`);
  assert.ok(kinds('punk').has('hey0'), 'punk\'s gang shouts hey');
  for (const mood of ['jazz', 'warm', 'rock'] as const) assert.equal(kinds(mood).size, 0, `${mood} calls no console and no ad-lib`);
});

test('a fitted track ends the way a song does, within a few bars of the length asked for', async () => {
  const { lofiTrack, lofiStream } = await import('./lofi-compose.ts');
  for (const mood of ['sugar', 'warm', 'rock', 'jazz', 'ska', 'kpop'] as const) {
    for (const target of [8, 16, 32, 64, 96, 128, 256]) {
      const track = lofiTrack(7, { mood }, target);
      const last = track[track.length - 1]!;
      assert.equal(last.section, 'rest', `${mood} ${target}: the track ends on the rest bar`);
      assert.ok(track.some((b, i) => i > track.length - 4 && b.section === 'outro'), `${mood} ${target}: an outro before it`);
      const tunes = new Set(track.map(b => b.tune));
      // Whole tunes keep every bar; only the last tune is cut, and only before its outro.
      const firstLength = [...tunes][0]!.bars;
      if (tunes.size > 1) assert.ok(track.length >= firstLength);
      assert.ok(track.length <= Math.max(target + 8, firstLength) + 1, `${mood} ${target}: ${track.length} bars is not too long`);
      assert.ok(track.length >= Math.min(target - 8, 12) || tunes.size === 1 && track.length === firstLength, `${mood} ${target}: ${track.length} bars is not too short`);
      // A later tune holds at least 16 bars before its outro: never an intro run into an outro.
      const later = track.filter(b => b.tune !== track[0]!.tune);
      if (later.length) assert.ok(later.filter(b => b.section !== 'outro' && b.section !== 'rest').length >= 16, `${mood} ${target}: a later tune is more than a scrap`);
      // The bars up to the cut are the stream's own.
      const stream = lofiStream(7, { mood });
      for (let i = 0; i < track.length && track[i]!.tune === track[0]!.tune && track[i]!.index === i; i++) {
        assert.deepEqual(track[i]!.notes, stream.next().notes, `${mood} ${target}: bar ${i} is the stream's`);
      }
      assert.deepEqual(lofiTrack(7, { mood }, target).map(b => b.notes.length), track.map(b => b.notes.length), 'deterministic');
    }
  }
});

test('a fitted track never cuts a build off from its drop', async () => {
  const { lofiTrack } = await import('./lofi-compose.ts');
  for (let seed = 1; seed <= 12; seed++) {
    for (const target of [24, 40, 56, 72]) {
      const track = lofiTrack(seed, { mood: 'sugar' }, target);
      for (let i = 1; i < track.length; i++) {
        if (track[i - 1]!.section === 'build') assert.notEqual(track[i]!.section, 'outro', `seed ${seed}, ${target} bars: a build runs into the outro at bar ${i}`);
      }
    }
  }
});

test('the producer\'s tag: most tunes say "Lolly" once, in a delivery that suits the style, and nothing else moves', async () => {
  const { LOFI_TAGS } = await import('./lofi-compose.ts');
  const seen = new Map<string, Set<number>>();
  let tagged = 0, tunes = 0;
  for (const mood of ['warm', 'jazz', 'rock', 'sugar', 'chiptune', 'koto', 'metal', 'dream'] as const) {
    for (let seed = 1; seed <= 25; seed++) {
      const bars = composeLofiTune(seed, mood);
      const tags = bars.flatMap((b, i) => b.notes.filter(n => n.voice === 'tag').map(n => ({ n, i, b })));
      tunes++;
      assert.ok(tags.length <= 1, `${mood} ${seed}: one tag at most`);
      if (!tags.length) continue;
      tagged++;
      const { n, i, b } = tags[0]!;
      assert.ok(Number.isInteger(n.mod) && n.mod! >= 0 && n.mod! < LOFI_TAGS.length, 'a known delivery');
      assert.ok(n.midi >= 55 && n.midi <= 66 && b.tones.length > 0 ? b.tones.includes(((n.midi % 12) + 12) % 12) : true, 'on the bar\'s root');
      assert.ok(i === 0 || bars[i + 1]?.section === 'drop' || b.section === 'outro', `${mood} ${seed}: at the top, before the drop or in the outro`);
      if (!seen.has(mood)) seen.set(mood, new Set());
      seen.get(mood)!.add(n.mod!);
    }
  }
  assert.ok(tagged / tunes > 0.45 && tagged / tunes < 0.75, `${tagged} of ${tunes} tunes tagged`);
  // The calm styles are never shouted; a band's tag is never whispered.
  for (const m of seen.get('warm') ?? []) assert.ok(!['shout', 'crowd', 'stutter', 'robot', 'high'].includes(LOFI_TAGS[m]!), 'warm is never shouted');
  for (const m of seen.get('rock') ?? []) assert.ok(LOFI_TAGS[m] !== 'whisper', 'rock is never whispered');
  const all = new Set<number>();
  for (const s of seen.values()) for (const m of s) all.add(m);
  assert.ok(all.size >= 7, 'many deliveries across the styles');
});

test('the bass styles layer their bass: a travelling line and percussive stabs that build through the song and play in the main bass\'s gaps', async () => {
  for (const mood of ['dnb', 'dubstep', 'brostep', 'electro'] as const) {
    for (const seed of [3, 5, 8]) {
      const bars = composeLofiTune(seed, mood);
      const at = (section: string, mod: number) => bars.filter(b => b.section === section).reduce((n, b) => n + b.notes.filter(x => x.voice === 'layer' && x.mod === mod).length, 0);
      assert.equal(at('intro', 1) + at('intro', 2), 0, `${mood} ${seed}: not in the intro`);
      assert.ok(at('drop', 1) > 0 && at('drop', 2) > 0, `${mood} ${seed}: a drop has the line and the stabs`);
      for (const b of bars) {
        const main = new Set(b.notes.filter(n => n.voice === 'bass').map(n => Math.round(n.beat * 4)));
        for (const n of b.notes) if (n.voice === 'layer' && n.mod === 2) assert.ok(!main.has(Math.round(n.beat * 4)), `${mood} ${seed}: a stab in the main bass's gap`);
        if (b.section === 'build') {
          const builds = bars.filter(x => x.tune === b.tune && x.section === 'build');
          const stabs = b.notes.some(n => n.voice === 'layer' && n.mod === 2);
          if (stabs) assert.ok(b.index >= builds[builds.length - 1]!.index - 1 || builds.some(x => x.index === b.index + 2 && x.section === 'build') === false, `${mood} ${seed}: stabs only in a build's last bars`);
        }
      }
      // The harmony: a drop's soar is a dyad.
      const drop = bars.find(b => b.section === 'drop' && b.notes.filter(n => n.voice === 'soar').length >= 2);
      assert.ok(drop, `${mood} ${seed}: the soar plays a dyad in the drop`);
    }
  }
  for (const mood of ['rock', 'sugar', 'jazz', 'warm'] as const) {
    assert.ok(composeLofiTune(4, mood).every(b => b.notes.every(n => n.voice !== 'layer' || isOverNote(n))), `${mood} has no layered bass`);
  }
});

test('the bass stacks enter by section: nothing layered in an intro, the travelling line alone and sparse in a verse, a build pulsing with the stabs in its last bars, the whole stack in a drop', () => {
  for (const mood of ['dnb', 'dubstep', 'brostep', 'electro'] as const) {
    for (const seed of SEEDS.slice(0, 8)) {
      const bars = composeLofiTune(seed, mood);
      const kinds = (b: LofiBar): Set<string> => new Set(b.notes.map(n => n.voice === 'layer' ? `layer${isOverNote(n) ? 'over' : n.mod}` : n.voice));
      for (const b of bars) {
        const k = kinds(b);
        const where = `${mood} ${seed} bar ${b.index} (${b.section})`;
        if (b.section === 'intro' || b.section === 'outro' || b.section === 'break') assert.ok(!k.has('layer1') && !k.has('layer2') && !k.has('layerover'), `${where}: nothing layered`);
        if (b.section === 'verse') {
          assert.ok(!k.has('layer2') && !k.has('layerover'), `${where}: no stabs and no overlay in a verse`);
          assert.ok(b.notes.filter(n => n.voice === 'layer').length <= 3, `${where}: the line only marks the bar`);
        }
        if (b.section === 'build') {
          assert.ok(!k.has('bass') && k.has('layer1'), `${where}: the line pulses where the bass is out`);
          if (k.has('layerover')) assert.ok(bars[b.index + 1]?.section === 'drop', `${where}: the croak fills only into the drop`);
        }
        if (b.section === 'drop' && b.layers.includes('bass')) assert.ok(k.has('bass') && k.has('layer1'), `${where}: the bass and the line`);
      }
      assert.ok(bars.some(b => b.section === 'drop' && kinds(b).has('layer2')), `${mood} ${seed}: stabs in the drop`);
      assert.ok(bars.some(b => b.section === 'drop' && kinds(b).has('soar')), `${mood} ${seed}: the harmony in the drop`);
    }
  }
});

/** Each bar's bass: its own, or the tune's. */
const bassOf = (b: LofiBar): string => b.voices?.bass ?? b.tune.style.bass;

test('the croak is laid over a bass and never plays on its own: never a bass style\'s or Sugar\'s own bass, and every note of it over a bass note or the travelling line', () => {
  const PLANNED = ['dubstep', 'brostep', 'dnb', 'sugar'] as const;
  for (const mood of [...PLANNED, 'electro'] as const) {
    let laid = 0;
    for (const seed of PHRASE_SEEDS_40) {
      const bars = composeLofiTune(seed, mood);
      for (const b of bars) {
        const where = `${mood} ${seed} bar ${b.index}`;
        if (b.notes.some(n => n.voice === 'bass')) assert.notEqual(bassOf(b), 'croak', `${where}: the croak is never the bass`);
        const over = b.notes.filter(isOverNote);
        if (!over.length) { assert.equal(b.voices?.over, undefined, `${where}: nothing laid over, so no overlay named`); continue; }
        laid++;
        assert.equal(b.voices?.over, 'croak', `${where}: the croak is what is laid over`);
        for (const n of over) {
          const under = b.notes.some(m => (m.voice === 'bass' || (m.voice === 'layer' && m.mod === 1)) && n.beat >= m.beat - 0.01 && n.beat < m.beat + m.dur);
          assert.ok(under, `${where}: the croak's note at beat ${n.beat} sounds over the bass`);
          assert.ok(n.midi <= 63 && (n.mod! - LOFI_OVER) % 8 === 0, `${where}: in the croak's range, played as the croak plays`);
        }
      }
    }
    if (mood === 'electro') assert.equal(laid, 0, 'electro has no croak');
    else assert.ok(laid >= 10, `${mood}: the croak is laid over now and then (${laid} bars in 40 tunes)`);
  }
  // A bass the person chose plays alone: no other bass answers the chosen one, and nothing lies over the bass.
  for (const seed of PHRASE_SEEDS_40.slice(0, 8)) {
    const bars = composeLofiTune(seed, 'dubstep', { bass: 'growl' });
    assert.ok(bars.every(b => !b.notes.some(isOverNote) && !b.voices?.over), `dubstep ${seed}: no croak over a chosen bass`);
    assert.ok(bars.filter(b => b.notes.some(n => n.voice === 'bass')).every(b => bassOf(b) === 'growl'), `dubstep ${seed}: the chosen bass all the way through`);
  }
});

test('a dubstep or brostep drop trades its bass phrase by phrase; drum and bass keeps its reese and is answered', () => {
  for (const [mood, pool, lo, hi] of [['dubstep', ['dropBass', 'wobble', 'growl', 'screech', 'fog'], 0.25, 0.65], ['brostep', ['dropBass', 'growl', 'screech', 'wobble', 'fog'], 0.3, 0.8]] as const) {
    let changes = 0, barsSeen = 0, two = 0, drops = 0;
    for (const seed of PHRASE_SEEDS_40) {
      const bars = composeLofiTune(seed, mood);
      const runs: LofiBar[][] = [];
      for (const b of bars) {
        if (b.section !== 'drop') continue;
        const last = runs.at(-1);
        if (last && last.at(-1)!.index === b.index - 1) last.push(b); else runs.push([b]);
      }
      for (const run of runs) {
        drops++;
        const own = run[0]!.voices?.bass ?? run[0]!.tune.style.bass;
        assert.ok(pool.includes(own as never), `${mood} ${seed}: the drop opens on its own bass (${own})`);
        const heard = new Set(run.map(bassOf));
        if (heard.size >= 2) two++;
        for (const b of run) assert.ok(pool.includes(bassOf(b) as never) && b.notes.some(n => n.voice === 'bass'), `${mood} ${seed} bar ${b.index}: a bass of the style plays the bar`);
        for (let i = 1; i < run.length; i++) { barsSeen++; if (bassOf(run[i]!) !== bassOf(run[i - 1]!)) changes++; }
      }
    }
    const rate = changes / barsSeen;
    assert.ok(rate >= lo && rate <= hi, `${mood}: the bass changes ${rate.toFixed(2)} times a bar`);
    assert.ok(two >= drops * 0.75, `${mood}: most drops have a bass answering their own (${two} of ${drops})`);
  }
  // Drum and bass keeps its reese for most of a drop: jump-up stabs or a foghorn answer in
  // a phrase's second half at most, and never open a drop.
  let reese = 0, dnbBars = 0, answered = 0;
  for (const seed of PHRASE_SEEDS_40) {
    const drop = composeLofiTune(seed, 'dnb').filter(b => b.section === 'drop');
    for (const b of drop) {
      assert.ok(['reese', 'dropBass', 'fmPluck', 'jump', 'fog'].includes(bassOf(b)), `dnb ${seed} bar ${b.index}: a reese, modern bass, jump-up stabs or a foghorn`);
      dnbBars++;
      if (bassOf(b) === 'reese' || bassOf(b) === 'dropBass') reese++;
    }
    if (drop.some(b => bassOf(b) !== 'reese')) answered++;
  }
  assert.ok(reese >= dnbBars * 0.6, `dnb: the reese or dropBass holds most of every drop (${reese} of ${dnbBars} bars)`);
  assert.ok(answered >= 20, `dnb: most tunes have an answer to the reese (${answered} of 40)`);
});

test('lofi house: a soft kick on every beat that comes in full at the drop, a filter that opens and closes, a loud bass on the offbeats, and a quiet, sparse lead', () => {
  const swings = new Set<number>();
  for (const seed of SEEDS.slice(0, 10)) {
    const bars = composeLofiTune(seed, 'lofiHouse');
    const t = bars[0]!.tune;
    const where = `lofiHouse ${seed}`;
    assert.ok(t.bpm >= 116 && t.bpm <= 124, `${where}: ${t.bpm} bpm`);
    assert.ok(t.swing >= 0.56 && t.swing <= 0.6, `${where}: an MPC's swing, ${t.swing}`);
    swings.add(t.swing);
    assert.equal(t.style.bass, 'deep', `${where}: the deep-house bass`);
    // The chords are deep house's: minor ninths and elevenths, major sevenths and ninths.
    for (const name of t.progressions.flat()) assert.match(name, /(m9|m11|maj7|maj9|m7|9sus4|6\/9|9)$/, `${where}: ${name}`);
    const drops = bars.filter(b => b.section === 'drop');
    const back = (b: LofiBar) => b.notes.filter(n => (n.voice === 'snare' || n.voice === 'rim') && n.vel >= 0.7).map(n => n.beat);
    for (const b of drops) {
      const kicks = b.notes.filter(n => n.voice === 'kick');
      assert.deepEqual(kicks.map(n => n.beat), [0, 1, 2, 3], `${where} bar ${b.index}: four on the floor`);
      assert.ok(kicks.every(n => n.vel >= 0.85), `${where} bar ${b.index}: the full kick`);
      assert.deepEqual(back(b), [1, 3], `${where} bar ${b.index}: a clap or a rimshot on two and four`);
      assert.deepEqual(b.notes.filter(n => n.voice === 'openHat').map(n => n.beat), [0.5, 1.5, 2.5, 3.5], `${where} bar ${b.index}: the open hat on each offbeat`);
      assert.ok(b.notes.filter(n => n.voice === 'hat').some(n => Math.round(n.beat * 4) % 2 === 1), `${where} bar ${b.index}: sixteenth hats between`);
      assert.ok(b.notes.some(n => n.voice === 'perc'), `${where} bar ${b.index}: a shaker`);
      assert.ok(b.notes.some(n => n.voice === 'bass'), `${where} bar ${b.index}: the bass plays through the drop`);
      assert.ok(b.notes.some(n => n.voice === 'keys'), `${where} bar ${b.index}: the chords too`);
    }
    // The kick is held back before the drop: softer in the intro and the verse.
    const before = bars.slice(0, bars.findIndex(b => b.section === 'drop')).flatMap(b => b.notes.filter(n => n.voice === 'kick' && Math.round(n.beat * 4) === 0));
    assert.ok(before.length > 0 && before.every(n => n.vel < 0.92), `${where}: the kick before the drop is softer than the drop's`);
    // The bass rides the offbeats: most of its notes start off the beat.
    const bass = drops.flatMap(b => b.notes.filter(n => n.voice === 'bass'));
    assert.ok(bass.filter(n => Math.abs(n.beat - Math.round(n.beat)) > 0.05).length > bass.length * 0.6, `${where}: the bass is mostly off the beat`);
    // The filter: the intro opens it slowly from nearly shut, and each drop opens wide, closes and opens again.
    const intro = bars.filter(b => b.section === 'intro');
    assert.ok(intro.length >= 16 && intro[0]!.open <= 0.2 && intro.every((b, i) => i === 0 || b.open >= intro[i - 1]!.open), `${where}: a long intro the filter opens`);
    const first = bars.findIndex(b => b.section === 'drop');
    const firstDrop = bars.slice(first, first + 16);
    assert.equal(firstDrop[0]!.open, 1, `${where}: the drop hits wide open`);
    assert.ok(Math.min(...firstDrop.map(b => b.open)) < 0.8, `${where}: then the filter closes`);
    // The breakdown: the chords and the bass alone.
    const breakdown = bars.filter(b => b.section === 'break');
    assert.ok(breakdown.length >= 8, `${where}: a breakdown`);
    for (const b of breakdown) assert.ok(b.notes.every(n => n.voice === 'keys' || n.voice === 'bass' || n.voice === 'tag'), `${where} bar ${b.index}: only the chords and the bass`);
    // The lead: none in the first half of the first drop, and a rest in the third bar of each phrase.
    assert.ok(firstDrop.slice(0, 8).every(b => !b.notes.some(n => n.voice === 'lead')), `${where}: the lead waits for the second half`);
    assert.ok(drops.some(b => b.notes.some(n => n.voice === 'lead')), `${where}: then it comes in`);
    drops.forEach((b, n) => { if (n % 4 === 2) assert.ok(!b.notes.some(n2 => n2.voice === 'lead'), `${where} bar ${b.index}: the lead rests`); });
    const leadNotes = drops.flatMap(b => b.notes.filter(n => n.voice === 'lead')).length;
    assert.ok(leadNotes < drops.length * 4, `${where}: a sparse lead (${leadNotes} notes in ${drops.length} drop bars)`);
  }
  assert.ok(swings.size >= 3, `the swing varies from tune to tune (${[...swings].join(', ')})`);
});

test('adding lofi house changed no other style: its draws come from a stream of its own', () => {
  // Composed on main before lofi house existed (b89d0b4dd0), the tag left in. Drum and bass
  // has since gained the band's shouted phrases, a layer of their own: without them, the
  // tune is unchanged. Its drops' kick and snare are edited bar by bar since 2026-11-14 (Andy
  // agreed D&B tunes may change: lofi-breaks.ts dnbKitBar), so its pin moved then; every
  // other note of it is as it was. Amapiano's drew the soft lead, retired on 2026-11-14
  // (RETIRED_LEADS): its vibes play in its place.
  // Drum and bass's drops gained their answers on 2026-11-21 (BASS_PLANS.dnb: jump-up stabs
  // or a foghorn in a phrase's second half), so its pin moved again.
  // Drum and bass's kit, lead pool and minor bias tightened on 2026-12-27 for modern club
  // punch (lofi-compose.ts DANCE.dnb), moving its pin again.
  // Electronic arc progression (verse, breath, evolving drops), acidArp/acidSaw/glideLead, tempo-synced wobble/reese/growl/jump/fog/screech rates and stereo ear candy moved dnb.7, dubstep.7, brostep.7 and electro.7 on 2026-12-27.
  // Modern Alignment Check-inspired palette (pumpStack, modernPiano, crystalPluck, vocoderLead,
  // smoothVocal, fmPluck, dropBass) and per-genre hooks moved dnb.7, dubstep.7, brostep.7, electro.7 (2026-12-28).
  const before: Record<string, number> = { 'nudisco.7': 2308739195, 'citypop.7': 832681177, 'amapiano.7': 1275618927, 'jazz.7': 3436312216, 'dnb.7': 2292626280, 'grunge.7': 2971831676, 'warm.7': 1548052373 };
  for (const [key, want] of Object.entries(before)) {
    const [mood, seed] = key.split('.') as [Parameters<typeof composeLofiTune>[1], string];
    assert.equal(fingerprint(withoutPhrases(composeLofiTune(Number(seed), mood))), want, `${key} composes as it did`);
  }
});

// ── The band's shouted phrases: "pick it up", "let's go" and "go" ─────────────

/** A shouted phrase's name, from a `hey` note, or null for the one-vowel shouts and everything else. */
const phraseOf = (n: LofiBar['notes'][number]): string | null =>
  n.voice === 'hey' && (n.mod ?? 0) % LOFI_SHOUT_CROWD >= LOFI_SHOUT_PHRASES ? LOFI_SHOUTS[(n.mod ?? 0) % LOFI_SHOUT_CROWD]! : null;
/** A tune without the band's phrases: the layer they were added in. */
function withoutPhrases(bars: LofiBar[]): LofiBar[] {
  return withoutOver(bars).map(b => ({ ...b, notes: b.notes.filter(n => phraseOf(n) === null) }));
}
/** The styles a band or an MC shouts in, and those that keep their calm. */
const SHOUTING = ['ska', 'punk', 'rock', 'metal', 'funk', 'soul', 'hiphop', 'kpop', 'electro', 'dnb', 'dubstep', 'brostep', 'sherbert', 'breakbeat', 'ukGarage', 'cpop'] as const;
const PHRASE_SEEDS = Array.from({ length: 40 }, (_, i) => (i * 2654435761 + 99) >>> 0);
/** Where a shout sounds, in seconds from the top of the tune: [first consonant, end of its last vowel]. */
function spanOf(barIndex: number, n: LofiBar['notes'][number], spb: number): [number, number] {
  const at = (barIndex * 4 + n.beat) * spb;
  const p = phraseOf(n);
  if (p === 'pickitup') return [at - 0.07, at + 2 * lofiShoutStep('pickitup', spb) + 0.24];
  if (p === 'letsgo') return [at - lofiShoutStep('letsgo', spb) - 0.08, at + 0.4];
  if (p === 'go') return [at - 0.06, at + 0.4];
  if (n.voice === 'tag') return [at - 0.05, at + 1.05 + 1.5 * spb];
  return [at - 0.03, at + 0.45];
}

test('ska\'s band calls "pick it up!", "let\'s go!" and "woo" in most tunes, a few times a tune', () => {
  let pick = 0, lets = 0, woo = 0, answered = 0;
  for (const seed of PHRASE_SEEDS) {
    const bars = composeLofiTune(seed, 'ska');
    const phrases = bars.flatMap(b => b.notes.map(phraseOf).filter(p => p !== null));
    const woos = bars.flatMap(b => b.notes.filter(n => n.voice === 'hey' && n.mod === 2));
    if (phrases.includes('pickitup')) pick++;
    if (phrases.includes('letsgo')) lets++;
    if (woos.length) woo++;
    if (bars.some(b => b.notes.some(n => phraseOf(n) === 'pickitup' && (n.mod ?? 0) >= LOFI_SHOUT_CROWD))) answered++;
    assert.ok(phrases.length + woos.length >= 1, `ska ${seed}: the band calls out`);
    assert.ok(phrases.length + woos.length <= 8, `ska ${seed}: a few calls, not a wall of them (${phrases.length + woos.length})`);
  }
  const n = PHRASE_SEEDS.length;
  assert.ok(pick >= n * 0.65, `"pick it up!" in most ska tunes (${pick} of ${n})`);
  assert.ok(lets >= n * 0.4 && lets < n, `"let's go!" in many ska tunes, not every one (${lets} of ${n})`);
  assert.ok(woo >= n * 0.7, `a "woo" in most ska tunes (${woo} of ${n})`);
  assert.ok(answered >= n * 0.2, `the crowd answers the call in some (${answered} of ${n})`);
});

test('ska\'s calls go where a band puts them', () => {
  for (const seed of PHRASE_SEEDS) {
    const bars = composeLofiTune(seed, 'ska');
    const where = `ska ${seed}`;
    bars.forEach((b, i) => {
      for (const n of b.notes) {
        const p = phraseOf(n);
        if (p === 'pickitup') {
          // Over the skank in the intro (after its first bar), or as a chorus opens: on one or three.
          const opens = b.section === 'drop' && (bars[i - 1]!.section !== 'drop' || bars[i - 2]!.section !== 'drop');
          assert.ok((b.section === 'intro' && i >= 1) || opens, `${where} bar ${i}: "pick it up!" in the intro or opening a chorus (${b.section})`);
          assert.ok(n.beat === 0 || n.beat === 2, `${where} bar ${i}: on one or three (${n.beat})`);
        }
        if (p === 'letsgo') {
          // At the top, or as the band turns into the first chorus.
          assert.ok((i === 0 && n.beat >= 1) || bars[i + 1]!.section === 'drop', `${where} bar ${i}: "let's go!" at the top or into a chorus`);
        }
        if (n.voice === 'hey' && n.mod === 2) {
          // A woo just after the backbeat, in a chorus.
          assert.equal(b.section, 'drop', `${where} bar ${i}: a woo in a chorus`);
          assert.ok(n.beat === 1.5 || n.beat === 3.5, `${where} bar ${i}: a woo off the backbeat (${n.beat})`);
        }
      }
      // The crowd only ever answers: its "pick it up!" comes after the caller's.
      const calls = b.notes.filter(n => phraseOf(n) === 'pickitup');
      const prev = bars[i - 1]?.notes.filter(n => phraseOf(n) === 'pickitup') ?? [];
      if (calls.some(n => (n.mod ?? 0) >= LOFI_SHOUT_CROWD)) assert.ok(calls.some(n => (n.mod ?? 0) < LOFI_SHOUT_CROWD) || prev.length > 0, `${where} bar ${i}: the crowd answers a caller`);
    });
  }
});

test('"let\'s go" and "go" in the styles a band or an MC shouts in, and in none of the calm ones', () => {
  for (const mood of LOFI_MOODS) {
    let tunes = 0, most = 0;
    for (const seed of PHRASE_SEEDS.slice(0, 24)) {
      const shouts = composeLofiTune(seed, mood).flatMap(b => b.notes.map(phraseOf).filter(p => p === 'letsgo' || p === 'go'));
      if (shouts.length) tunes++;
      most = Math.max(most, shouts.length);
    }
    if ((SHOUTING as readonly string[]).includes(mood)) {
      assert.ok(tunes >= 6 && tunes <= 22, `${mood}: some tunes shout, not every one (${tunes} of 24)`);
      assert.ok(most <= 3, `${mood}: never more than three a tune (${most})`);
    } else {
      assert.equal(tunes, 0, `${mood} shouts no "let's go"`);
    }
  }
  // Only ska's band calls "pick it up".
  for (const mood of SHOUTING.filter(m => m !== 'ska')) {
    for (const seed of PHRASE_SEEDS.slice(0, 12)) assert.ok(!composeLofiTune(seed, mood).some(b => b.notes.some(n => phraseOf(n) === 'pickitup')), `${mood} ${seed}: no "pick it up"`);
  }
});

test('"let\'s go" and "go" land at the top, into a chorus or a drop, into the first verse, or call in the solo', () => {
  for (const mood of SHOUTING) for (const seed of PHRASE_SEEDS.slice(0, 16)) {
    const bars = composeLofiTune(seed, mood);
    bars.forEach((b, i) => {
      for (const n of b.notes) {
        const p = phraseOf(n);
        if (p !== 'letsgo' && p !== 'go') continue;
        const next = bars[i + 1]?.section;
        const where = `${mood} ${seed} bar ${i} (${b.section}, beat ${n.beat})`;
        const top = i === 0, into = next === 'drop' && b.section !== 'drop', verse = next === 'verse' && b.section === 'intro', solo = next === 'break' && b.section === 'drop';
        assert.ok(top || into || verse || solo, `${where}: a "${p}" at a turn in the song`);
        if (!top) assert.ok(n.beat >= 1 && n.beat <= 3, `${where}: late in the bar, so it leads into the next`);
        if (solo) assert.equal(p, 'go', `${where}: "go!" calls the soloist`);
        // The bass genres' drops are their choruses: the MC shouts into a drop, never over the drop.
        if (mood === 'dnb' || mood === 'dubstep' || mood === 'brostep' || mood === 'electro' || mood === 'sherbert') assert.ok(into, `${where}: into a drop`);
      }
    });
  }
});

test('a shout never sounds over the tag or another shout, and never shares the tag\'s bar', () => {
  for (const mood of SHOUTING) for (const seed of PHRASE_SEEDS.slice(0, 16)) {
    const bars = composeLofiTune(seed, mood);
    const spb = 60 / bars[0]!.tune.bpm;
    const voices = bars.flatMap((b, i) => b.notes.filter(n => n.voice === 'hey' || n.voice === 'tag').map(n => ({ i, n, span: spanOf(i, n, spb) })));
    for (const a of voices) {
      if (phraseOf(a.n) === null) continue;
      assert.ok(a.span[0] >= 0, `${mood} ${seed}: the shout starts after the tune does`);
      assert.ok(!bars[a.i]!.notes.some(n => n.voice === 'tag'), `${mood} ${seed} bar ${a.i}: the tag has its bar to itself`);
      for (const b of voices) {
        if (a === b) continue;
        assert.ok(a.span[1] <= b.span[0] || a.span[0] >= b.span[1], `${mood} ${seed} bar ${a.i}: "${phraseOf(a.n)}" at ${a.n.beat} clashes with a ${b.n.voice} in bar ${b.i} at ${b.n.beat}`);
      }
    }
  }
});

test('the shouts come from a stream of their own: the rest of every tune composes as it did', () => {
  // Composed on main before the phrases existed (6bf5acd8b2), the tag left in. Without the
  // phrases, each tune is unchanged.
  // Modern Alignment Check-inspired palette (pumpStack, modernPiano, crystalPluck, vocoderLead,
  // smoothVocal, fmPluck, dropBass) and per-genre hooks moved electro.7, dnb.7, dubstep.7, brostep.7 (2026-12-28).
  const before: Record<string, number> = {
    'punk.7': 2506933748, 'rock.7': 2592240155, 'metal.7': 864814450, 'funk.7': 2782109403, 'soul.7': 123733926, 'hiphop.7': 307798947,
    'kpop.7': 1246354836, 'electro.7': 35356591, 'dnb.7': 2292626280, 'dubstep.7': 2747638194, 'brostep.7': 1995045974, 'sherbert.7': 1787953580,
  };
  // The same day drum and bass gained chopped voices among its leads and a bass attack
  // into its drops, and Sherbert a wider tempo and more chop voices: both pins moved.
  // The foghorn joined dubstep's and brostep's trades on 2026-11-21 and drum and bass gained
  // its answers (jump-up stabs or a foghorn), so those three pins moved again that day.
  // Dubstep's and brostep's drops trade their bass now (BASS_PLANS, 2026-11-13): a partner's
  // bars play its own figure and the stabs fall in its gaps, so those two pins moved with them.
  // Drum and bass's drops edit their kick and snare bar by bar (2026-11-14), so its pin moved too.
  // Soul's lead and brostep's breakdown and second drop were the soft lead, retired on
  // 2026-11-14 (RETIRED_LEADS): a trumpet and bells play there now, so those two pins moved again.
  // Sherbert sings a magpie now (lofi-straya.ts withMagpies, Andy 2026-11-14): seed 7's carol
  // comes in the bar before its first drop, the chopped vocal cleared from under it, so its pin moved.
  // Its verse now ends in a console spin into the build (lofi-console.ts, 2026-11-14), which
  // takes the place of the jump that ended the verse, so its pin moved again.
  // Dubstep, brostep and drum and bass tightened their kits, lead pools, minor bias and
  // breath-pocket figures on 2026-12-27 (metal stays on GROWLS unchanged), then moved to
  // key-locked melodic reese/wobble/growl/jump/fog figures, tempo-synced LFO rates,
  // brostep/dubstep stereo ear candy, chop leads, acidArp/acidSaw/glideLead, and the
  // electronic intro-verse-build-drop progression arc later the same day.
  for (const [key, want] of Object.entries(before)) {
    const [mood, seed] = key.split('.') as [Parameters<typeof composeLofiTune>[1], string];
    assert.equal(fingerprint(withoutPhrases(composeLofiTune(Number(seed), mood))), want, `${key} composes as it did`);
  }
  // Ska's calls also take over some of its heys (a chorus's opening pair, a woo), so in ska
  // everything but the shouts is pinned.
  const noShouts = (bars: LofiBar[]): LofiBar[] => bars.map(b => ({ ...b, notes: b.notes.filter(n => n.voice !== 'hey') }));
  for (const [seed, want] of [[7, 4149753482], [2024, 2289128199]] as const) {
    assert.equal(fingerprint(noShouts(composeLofiTune(seed, 'ska'))), want, `ska.${seed}: every note but the shouts composes as it did`);
  }
});

test('the shouts are the same every time for a seed, and differ from seed to seed', () => {
  const calls = (seed: number, mood: Parameters<typeof composeLofiTune>[1]): string => composeLofiTune(seed, mood)
    .flatMap((b, i) => b.notes.filter(n => phraseOf(n) !== null || (mood === 'ska' && n.voice === 'hey' && n.mod === 2)).map(n => `${i}:${n.beat}:${n.mod}`)).join(' ');
  // Ska calls several things a tune; the others shout once or twice, at one of a few turns.
  for (const [mood, kinds] of [['ska', 9], ['punk', 4], ['dnb', 4], ['hiphop', 4]] as const) {
    const seen = new Set<string>();
    for (const seed of PHRASE_SEEDS.slice(0, 12)) {
      assert.equal(calls(seed, mood), calls(seed, mood), `${mood} ${seed}: the same calls each time`);
      seen.add(calls(seed, mood));
    }
    assert.ok(seen.size >= kinds, `${mood}: the calls vary from tune to tune (${seen.size} kinds in 12)`);
  }
});

test('a tag chosen for the track takes the top from a "let\'s go!" there', () => {
  let moved = 0;
  for (const seed of PHRASE_SEEDS) {
    const plain = lofiTrack(seed, { mood: 'punk' }, 48);
    if (!plain[0]!.notes.some(n => phraseOf(n) === 'letsgo') || plain.some(b => b.notes.some(n => n.voice === 'tag'))) continue;
    const tagged = lofiTrack(seed, { mood: 'punk', tag: 'shout' }, 48);
    assert.ok(tagged[0]!.notes.some(n => n.voice === 'tag'), `punk ${seed}: the tag at the top`);
    assert.ok(!tagged[0]!.notes.some(n => phraseOf(n) !== null), `punk ${seed}: and no shout under it`);
    moved++;
  }
  assert.ok(moved >= 1, `some punk tunes open on "let's go!" with no tag of their own (${moved})`);
});

// ── Surf rock ────────────────────────────────────────────────────────────────

const NOTE_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

test('surf rock: fast, its held notes tremolo-picked, a glissando into a chorus, fills round the toms, in major, minor and the Phrygian dominant', () => {
  let phrygian = 0, minor = 0, major = 0, gliss = 0, tomBeat = 0, arm = 0;
  for (const seed of SEEDS.slice(0, 16)) {
    const bars = composeLofiTune(seed, 'surf');
    const t = bars[0]!.tune;
    const where = `surf ${seed}`;
    assert.ok(t.bpm >= 148 && t.bpm <= 182, `${where}: ${t.bpm} bpm`);
    const tonic = NOTE_NAMES.indexOf(t.key.split(' ')[0]!);
    if (t.key.endsWith('Phrygian dominant')) {
      phrygian++;
      // The home chord is major, and the chord a semitone higher is played.
      assert.ok(bars.some(b => b.tones[0] === tonic && b.tones.includes((tonic + 4) % 12)), `${where}: a major home chord`);
      assert.ok(bars.some(b => b.tones[0] === (tonic + 1) % 12), `${where}: the chord a semitone above the home chord`);
    } else if (t.key.endsWith('minor')) minor++;
    else major++;
    // The chorus: every held lead note tremolo-picked, the rhythm guitar's chords let ring, choked or palm-muted.
    const drops = bars.filter(b => b.section === 'drop');
    const held = drops.flatMap(b => b.notes.filter(n => n.voice === 'lead' && n.dur >= 0.5));
    assert.ok(held.length > 0 && held.every(n => ((n.mod ?? 0) & SURF_TREMOLO) !== 0), `${where}: every held note of a chorus is tremolo-picked`);
    if (bars.some(b => b.notes.some(n => n.voice === 'lead' && ((n.mod ?? 0) & SURF_ARM) !== 0))) arm++;
    const style = t.style.keys;
    if (style === 'surf') {
      const verse = bars.filter(b => b.section === 'verse').flatMap(b => b.notes.filter(n => n.voice === 'keys'));
      assert.ok(verse.some(n => ((n.mod ?? 0) & ELECTRIC_PALM) !== 0) && verse.some(n => ((n.mod ?? 0) & ELECTRIC_CHOKE) !== 0), `${where}: a verse of palm-muted eighths with the backbeat choked`);
    }
    // The glissando: the last bar of a pre-chorus stops at the half bar and slides down the neck.
    const builds = bars.filter((b, i) => b.section === 'build' && bars[i + 1]?.section === 'drop');
    for (const b of builds) {
      const g = b.notes.filter(n => n.voice === 'lead' && ((n.mod ?? 0) & SURF_GLISS) !== 0);
      if (!g.length) continue;
      gliss++;
      assert.equal(g.length, 1, `${where}: one glissando`);
      assert.ok(Math.abs(g[0]!.beat - 2) < 0.01 && !b.notes.some(n => n.voice === 'lead' && n.beat > 2.01), `${where}: from the half bar, the tune stopped for the slide`);
    }
    // The drums: fills round the toms, and in some tunes the floor tom rides the chorus in place of the hats.
    assert.ok(bars.some(b => b.notes.some(n => n.voice === 'tom')), `${where}: fills round the toms`);
    if (drops.every(b => b.notes.some(n => n.voice === 'tom' && n.midi === 41) && !b.notes.some(n => n.voice === 'hat'))) tomBeat++;
    // The last chorus gives the tune to the baritone, the lead guitar doubling it an octave up.
    const last = drops.at(-1)!;
    assert.deepEqual([last.voices?.lead, last.voices?.double], ['twang', 'surf'], `${where}: the last chorus's octaves`);
  }
  assert.ok(phrygian >= 2 && minor >= 2 && major >= 2, `the three flavours (${major} major, ${minor} minor, ${phrygian} Phrygian dominant)`);
  assert.ok(gliss >= 12, `most pre-choruses slide into the chorus (${gliss})`);
  assert.ok(tomBeat >= 3 && tomBeat <= 13, `the floor tom rides some tunes' choruses (${tomBeat} of 16)`);
  assert.ok(arm >= 12, `the arm shakes a phrase's last note in most tunes (${arm} of 16)`);
});

test('a surf lead a person fixes plays all the way through, without the baritone', () => {
  const bars = composeLofiTune(SEEDS[3]!, 'surf', { lead: 'surf' });
  for (const b of bars) assert.ok(!b.voices?.lead && !b.voices?.double, `bar ${b.index}: the lead a person chose`);
});

// ── Yacht rock ───────────────────────────────────────────────────────────────

test('yacht rock: a smooth tempo, lush sevenths, ninths and slash chords, a half-time shuffle, the guitar answering the tune and the sax taking the solo', () => {
  let slash = 0, halfTime = 0, answered = 0, rhodes = 0, strings = 0;
  for (const seed of SEEDS.slice(0, 16)) {
    const bars = composeLofiTune(seed, 'yacht');
    const t = bars[0]!.tune;
    const where = `yacht ${seed}`;
    assert.ok(t.bpm >= 84 && t.bpm <= 104, `${where}: ${t.bpm} bpm`);
    assert.equal(t.swing, 0.61, `${where}: the shuffle`);
    const names = t.progressions.flat();
    assert.ok(names.filter(n => /maj7|maj9|m9|m11|6\/9|\/|9|m7/.test(n)).length >= 6, `${where}: lush chords (${names.join(' ')})`);
    if (names.some(n => /\/[A-G]/.test(n))) slash++;
    if (t.style.keys === 'rhodes') rhodes++;
    // The solo is the sax's.
    for (const b of bars.filter(b => b.section === 'break')) assert.equal(b.voices?.lead ?? t.style.lead, 'sax', `${where} bar ${b.index}: the sax's solo`);
    if (bars.some(b => (b.section === 'break' || b.section === 'intro') && b.voices?.keys === 'strings')) strings++;
    // The drums: every shuffled sixteenth on the hats, the backbeat on three or on two and four, ghost notes between.
    const drops = bars.filter(b => b.section === 'drop');
    const backs = drops.flatMap(b => b.notes.filter(n => n.voice === 'snare' && n.vel >= 0.8).map(n => n.beat));
    if (backs.length && backs.every(b => b === 2)) halfTime++;
    else assert.ok(backs.every(b => b === 1 || b === 3), `${where}: the backbeat on two and four`);
    assert.ok(drops.some(b => b.notes.some(n => n.voice === 'snare' && n.vel < 0.3)), `${where}: ghost notes`);
    const offHat = drops[0]!.notes.find(n => n.voice === 'hat' && n.beat > 0.2 && n.beat < 0.4);
    assert.ok(offHat && Math.abs(offHat.beat - 0.305) < 0.01, `${where}: the swung sixteenth at ${offHat?.beat}`);
    // The guitar's fills, in the lead's range, in the bars the tune leaves room in.
    const fills = bars.filter(b => b.notes.some(n => n.voice === 'fill'));
    if (fills.length >= 2) answered++;
    for (const b of fills) {
      for (const n of b.notes.filter(n => n.voice === 'fill')) assert.ok(n.midi >= 64 && n.midi <= 84 && n.beat >= 1.99, `${where} bar ${b.index}: a fill at ${n.beat} on ${n.midi}`);
      const lead = b.notes.filter(n => n.voice === 'lead');
      const from = Math.min(...b.notes.filter(n => n.voice === 'fill').map(n => n.beat));
      assert.ok(lead.every(n => n.beat < from), `${where} bar ${b.index}: the tune has made room`);
    }
  }
  assert.ok(slash >= 8, `slash chords in most tunes (${slash} of 16)`);
  assert.ok(halfTime >= 7 && halfTime <= 15, `a half-time shuffle in most tunes (${halfTime} of 16)`);
  assert.ok(answered >= 12, `the guitar answers the tune in most tunes (${answered} of 16)`);
  assert.ok(rhodes >= 10, `the Rhodes in most tunes (${rhodes} of 16)`);
  assert.ok(strings >= 4 && strings <= 13, `a string section opens the tune or holds the solo's chords in some tunes (${strings} of 16)`);
});

test('a slash chord transposes with its bass, and a six-nine keeps its nine', () => {
  assert.equal(transposeChordName('F/G', 2), 'G/A');
  assert.equal(transposeChordName('A♭maj7/B♭', 1), 'Amaj7/B');
  assert.equal(transposeChordName('C6/9', 2), 'D6/9');
  assert.equal(transposeChordName('Am6/9', -2), 'Gm6/9');
});


test('drum and bass: chopped voices answer the bass in a drop, and the bass attacks into the drop', () => {
  let withVox = 0, attacks = 0, tunes = 0;
  for (const mood of ['dnb', 'dnbJump', 'dnbDark', 'dnbLiquid', 'dnbDeep', 'dnbRave'] as const) for (const seed of SEEDS.slice(0, 8)) {
    const bars = composeLofiTune(seed, mood);
    tunes++;
    const vox = bars.flatMap(b => b.notes.filter(n => n.voice === 'vox').map(n => [b, n] as const));
    if (vox.length) withVox++;
    for (const [b, n] of vox) {
      assert.equal(b.section, 'drop', `${mood} ${seed}: a chop only in a drop`);
      assert.ok(n.midi >= 64 && n.midi <= 76, `${mood} ${seed}: a chop sung at ${n.midi}`);
      assert.ok(!String(b.voices?.lead ?? b.tune.style.lead).startsWith('chop'), `${mood} ${seed}: no chop layer over a chopped lead`);
    }
    // The attack: bass shots in a build's last two bars, none in its last half bar.
    const builds = bars.filter(b => b.section === 'build');
    const shots = builds.flatMap(b => b.notes.filter(n => n.voice === 'bwah'));
    if (shots.length) attacks++;
    bars.forEach((b, k) => {
      if (b.section !== 'build' || bars[k + 1]?.section === 'build') return;
      for (const n of b.notes) if (n.voice === 'bwah') assert.ok(n.beat < 2, `${mood} ${seed}: the bass stops half a bar before the drop`);
    });
    if (mood === 'dnbLiquid' || mood === 'dnbDeep') assert.equal(shots.length, 0, `${mood}: no attack in the soaring and deep flavours`);
  }
  assert.ok(withVox >= tunes * 0.25, `chopped voices in ${withVox} of ${tunes} tunes`);
  assert.ok(attacks >= 24, `the bass attacks in ${attacks} tunes`);
  // Other styles have neither.
  for (const mood of ['dubstep', 'jungle', 'sherbert'] as const) assert.ok(composeLofiTune(7, mood).every(b => b.notes.every(n => n.voice !== 'vox')), `${mood}: no chop layer`);
});

test('Italo disco: a sequenced bass in octaves and synth toms running into every fourth bar of a drop', () => {
  for (const seed of SEEDS.slice(0, 6)) {
    const bars = composeLofiTune(seed, 'italo');
    assert.ok(bars[0]!.tune.bpm >= 116 && bars[0]!.tune.bpm <= 128, `italo ${seed}: ${bars[0]!.tune.bpm} bpm`);
    const drop = bars.filter(b => b.section === 'drop');
    assert.ok(drop.some(b => b.notes.filter(n => n.voice === 'tom').length >= 3), `italo ${seed}: a tom run`);
    const bass = drop.flatMap(b => b.notes.filter(n => n.voice === 'bass'));
    assert.ok(bass.length > 60, `italo ${seed}: a running bass`);
  }
});

test('chiptune: a drop\'s arpeggio runs faster than its verses, in one of four figures that changes for the second drop', () => {
  const figures = new Set<string>();
  for (const seed of SEEDS.slice(0, 12)) {
    const bars = composeLofiTune(seed, 'chiptune');
    if (bars[0]!.tune.style.keys !== 'chiparp') continue;
    const count = (b: LofiBar): number => b.notes.filter(n => n.voice === 'keys').length;
    const drops = bars.filter(b => b.section === 'drop' && count(b) > 0);
    assert.ok(drops.length > 0, `chiptune ${seed}: an arpeggio in the drop`);
    for (const b of drops) {
      assert.ok(count(b) >= 16, `chiptune ${seed} bar ${b.index}: ${count(b)} notes`);
      figures.add(`${count(b)}:${b.notes.filter(n => n.voice === 'keys').slice(0, 4).map(n => Math.round(n.beat * 8)).join(',')}`);
    }
    assert.ok(drops.some(b => count(b) > 16) || drops.some(b => b.notes.some(n => n.voice === 'keys' && n.midi > 76)), `chiptune ${seed}: faster or wider than the sixteenths`);
    for (const b of bars) for (const n of b.notes) if (n.voice === 'keys') assert.ok(n.midi <= 88, `chiptune ${seed}: an arpeggio note at ${n.midi}`);
  }
  assert.ok(figures.size >= 3, `the figures vary from tune to tune (${figures.size})`);
});
