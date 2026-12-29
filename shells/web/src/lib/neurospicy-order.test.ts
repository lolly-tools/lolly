// SPDX-License-Identifier: MPL-2.0
/**
 * Playlist ORDER for the Neurospicy player. The picker renders whatever listLoops
 * returns, grouped by trackCategory - so this order IS the order prev/next and the
 * end-of-track advance walk. These tests pin that one-order contract: a regression
 * here is "next plays something other than what the list shows".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  listLoops, trackCategory, cycleNeurospicyLoop, getNeurospicy, setNeurospicyLoop,
  NEURO_CATEGORY_ORDER, invalidateNeurospicyTracks,
  type NeurospicyHost, type NeuroTrack,
} from './neurospicy.ts';

type Ref = { id: string; type?: string; format?: string; url?: string; meta?: Record<string, unknown> };

const catalog: Ref[] = [
  // Deliberately out of display order, so a passing test can't be an accident of input order.
  { id: 'lolly/loops/zulu', type: 'audio', format: 'opus', url: '/z.opus', meta: { name: 'Zulu Beat', tags: ['neurospicy'] } },
  { id: 'lolly/songs/amber', type: 'audio', format: 'zzfxm', url: '/amber.json', meta: { name: 'Amber Glow', tags: ['neurospicy', 'generated'] } },
  { id: 'brand/music/bed-a', type: 'audio', format: 'mp3', url: '/bed.mp3', meta: { name: 'Bed A', tags: ['music'] } },
  { id: 'lolly/loops/calm', type: 'audio', format: 'opus', url: '/c.opus', meta: { name: 'Calm Tide', tags: ['neurospicy', 'lofi'] } },
  { id: 'lolly/loops/aero', type: 'audio', format: 'opus', url: '/a.opus', meta: { name: 'Aero Beat', tags: ['neurospicy'] } },
  { id: 'lolly/songs/drift', type: 'audio', format: 'zzfxm', url: '/drift.json', meta: { name: 'Drift', tags: ['neurospicy', 'generated'] } },
];
const uploads: Ref[] = [
  { id: 'user/audio/2', type: 'audio', format: 'wav', url: 'blob:2', meta: { name: 'My Take Two', tags: ['audio', 'neurospicy'] } },
  { id: 'user/audio/1', type: 'audio', format: 'wav', url: 'blob:1', meta: { name: 'A First Upload', tags: [] } },
];

const host: NeurospicyHost = {
  assets: {
    get: async (id: string) => {
      const r = [...catalog, ...uploads].find((a) => a.id === id);
      if (!r) throw new Error(`no asset ${id}`);
      return r as never;
    },
    query: async () => catalog as never,
    _listUserAssets: async () => uploads,
  },
  profile: { get: async () => ({}), set: async () => ({}) },
};

const names = (ts: NeuroTrack[]): string[] => ts.map((t) => t.name);

test('listLoops returns tracks grouped in NEURO_CATEGORY_ORDER, alphabetical within a group', async () => {
  invalidateNeurospicyTracks();
  const loops = await listLoops(host);
  const groups = loops.map(trackCategory);
  // Every group appears as ONE contiguous run, in the declared order.
  const runs = groups.filter((g, i) => g !== groups[i - 1]);
  assert.deepEqual(runs, [...new Set(runs)], 'a category was split into more than one run');
  const declared = NEURO_CATEGORY_ORDER.filter((k) => runs.includes(k));
  assert.deepEqual(runs, declared);
  // The exact list a user reads in the picker (catalog → uploads → lolly → Lofi stations → ambient → beats → radio…).
  assert.deepEqual(names(loops).slice(0, 109), [
    'Bed A',                        // catalog
    'A First Upload', 'My Take Two',// uploads, A→Z
    'Lolly Sings', 'Lolly Sings · Sugar', 'Lolly Sings · Sherbert', 'Lolly Sings · K-pop', 'Lolly Sings · Straya', 'Lolly Sings · Arnhem Land', 'Lolly Sings · Persian', 'Lolly Sings · Guzheng', 'Lolly Sings · Koto', 'Lolly Sings · Kora', 'Lolly Sings · Afrobeat', 'Lolly Sings · Amapiano', 'Lolly Sings · Chiptune', 'Lolly Sings · City pop',
    'Lolly Sings · Funk', 'Lolly Sings · Soul', 'Lolly Sings · R&B', 'Lolly Sings · Nu-disco', 'Lolly Sings · Lofi house', 'Lolly Sings · Hip hop',
    'Lolly Sings · Trip hop', 'Lolly Sings · Reggae', 'Lolly Sings · Ska', 'Lolly Sings · Spanish guitar', 'Lolly Sings · Rock', 'Lolly Sings · Punk', 'Lolly Sings · Grunge', 'Lolly Sings · Stoner rock', 'Lolly Sings · Metal',
    'Lolly Sings · Country', 'Lolly Sings · Blues', 'Lolly Sings · Jazz', 'Lolly Sings · Swing', 'Lolly Sings · Fantasy', 'Lolly Sings · Dreamscape', 'Lolly Sings · Shoegaze',
    'Lolly Sings · Synthwave', 'Lolly Sings · Acid', 'Lolly Sings · Electro', 'Lolly Sings · Dubstep',
    'Lolly Sings · Brostep', 'Lolly Sings · D&B', 'Lolly Sings · Bouncy D&B', 'Lolly Sings · Dark D&B', 'Lolly Sings · Soaring D&B', 'Lolly Sings · Deep D&B', 'Lolly Sings · Rave D&B', 'Lolly Sings · Salsa', 'Lolly Sings · Surf rock', 'Lolly Sings · Yacht rock', 'Lolly Sings · Botanica', 'Lolly Sings · Oompa', 'Lolly Sings · Mandopop', 'Lolly Sings · C-Pop', 'Lolly Sings · Breakbeat', 'Lolly Sings · Funky house', 'Lolly Sings · UK garage', 'Lolly Sings · Private school piano', 'Lolly Sings · Noosacore', 'Lolly Sings · Jungle', 'Lolly Sings · Trailer', 'Lolly Sings · Italo disco', 'Lolly Sings · Balearic', 'Lolly Sings · Jingle Bells', 'Lolly Sings · Carols', 'Lolly Sings · Fireside jazz', 'Lolly Sings · Wall of Sound', 'Lolly Sings · Christmas pop', 'Lolly Sings · Rockabilly Christmas', 'Lolly Sings · Nutcracker', 'Lolly Sings · Christmas market', 'Lolly Sings · Snowed in', 'Lolly Sings · Percussive', 'Lolly Sings · Bucket drumming', 'Lolly Sings · Body percussion', 'Lolly Sings · Kitchen percussion', 'Lolly Sings · Brooms and boots', 'Lolly Sings · Tube percussion', 'Lolly Sings · Workshop percussion', 'Lolly Sings · Basketball court', 'Lolly Sings · Office percussion',
    'Lolly Sings · MeowCore', 'Lolly Sings · Two-step tabby', 'Lolly Sings · Zoomies D&B', 'Lolly Sings · Dubstep growl', 'Lolly Sings · Catnip funk', 'Lolly Sings · Alley swing', 'Lolly Sings · Pixel paws', 'Lolly Sings · Tinsel pop', 'Lolly Sings · Catnap', 'Lolly Sings · Puppy bounce',
    'Lofi · Warm', 'Lofi · Late night',
    'Lofi · Rainy', 'Lofi · Focus', 'Lofi · Drift', 'Lofi · Slow jam', 'Lofi · Retro bounce', 'Lofi · Bookstore', 'Lofi · Zen', 'Lofi · Cinematic',
                                    // the generated stations lead the Lolly Sings group, Lofi last…
    'Amber Glow', 'Drift',          // …then any Lolly Sings songs (zzfxm), A→Z
    'Calm Tide',                    // ambient (lofi)
    'Aero Beat', 'Zulu Beat',       // beats, A→Z
  ]);
  assert.equal(trackCategory(loops.at(-1)!), 'radio', 'radio trails the local tracks');
});

test('next / previous step through that same order, and wrap', async () => {
  invalidateNeurospicyTracks();
  const loops = await listLoops(host);
  const local = loops.filter((t) => trackCategory(t) !== 'radio');
  await setNeurospicyLoop(host, local[0]!.id);
  const walked: string[] = [];
  for (let i = 1; i < local.length; i++) {
    await cycleNeurospicyLoop(host, 1);
    walked.push(getNeurospicy().loopId);
  }
  assert.deepEqual(walked, local.slice(1).map((t) => t.id));
  // Previous retraces it.
  await cycleNeurospicyLoop(host, -1);
  assert.equal(getNeurospicy().loopId, local.at(-2)!.id);
  // Wrapping forward off the very last track (a radio station) lands on the first.
  await setNeurospicyLoop(host, loops.at(-1)!.id);
  await cycleNeurospicyLoop(host, 1);
  assert.equal(getNeurospicy().loopId, loops[0]!.id);
});

test('the play-through advance skips radio, a pressed Next does not', async () => {
  invalidateNeurospicyTracks();
  const loops = await listLoops(host);
  const lastLocal = loops.filter((t) => trackCategory(t) !== 'radio').at(-1)!;
  // A pressed Next honours the visible order - radio is right there in the list.
  await setNeurospicyLoop(host, lastLocal.id);
  await cycleNeurospicyLoop(host, 1);
  assert.equal(trackCategory(loops.find((t) => t.id === getNeurospicy().loopId)!), 'radio');
  // The automatic end-of-track advance must never silently start a stream: it walks
  // past every station and wraps to the first local track.
  await setNeurospicyLoop(host, lastLocal.id);
  await cycleNeurospicyLoop(host, 1, { skipStreams: true });
  assert.equal(getNeurospicy().loopId, loops[0]!.id);
});

test('Shuffle genres moves to another genre, and counts Lofi\'s flavours as one genre', async () => {
  const { shuffledStation } = await import('./neurospicy.ts');
  const { LOFI_ONLY_MOODS, LOFI_STATION_MOODS, lofiMoodOf } = await import('./neurospicy-lofi.ts');
  let n = 1;
  const rand = (): number => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
  const seen = new Map<string, number>();
  for (let i = 0; i < 20000; i++) {
    const to = lofiMoodOf(shuffledStation('lofi:jazz', rand))!;
    assert.notEqual(to, 'jazz', 'never the genre playing');
    const genre = LOFI_ONLY_MOODS.includes(to) ? 'lofi' : to;
    seen.set(genre, (seen.get(genre) ?? 0) + 1);
  }
  const genres = LOFI_STATION_MOODS.length - LOFI_ONLY_MOODS.length + 1 - 1;   // Lofi once, jazz left out
  assert.equal(seen.size, genres, 'every other genre comes up');
  const share = (seen.get('lofi') ?? 0) / 20000;
  assert.ok(Math.abs(share - 1 / genres) < 0.01, `Lofi is one share of a shuffle, not ten (${(share * 100).toFixed(1)}%)`);
  // A hidden genre never comes up, a hidden flavour neither, and a starred genre comes up about three times as often.
  const prefs = { hidden: new Set(['rock', 'lofiZen']), favourites: new Set(['ska']) };
  let ska = 0, soul = 0;
  for (let i = 0; i < 30000; i++) {
    const to = lofiMoodOf(shuffledStation('lofi:jazz', rand, prefs))!;
    assert.ok(to !== 'rock' && to !== 'lofiZen', `${to} is hidden`);
    if (to === 'ska') ska++;
    if (to === 'soul') soul++;
  }
  assert.ok(ska / soul > 2.3 && ska / soul < 3.8, `a starred genre came up ${(ska / soul).toFixed(2)} times as often`);
  // From a flavour of Lofi, the next genre is not Lofi again.
  for (let i = 0; i < 500; i++) assert.ok(!LOFI_ONLY_MOODS.includes(lofiMoodOf(shuffledStation('lofi:rainy', rand))!));
});
