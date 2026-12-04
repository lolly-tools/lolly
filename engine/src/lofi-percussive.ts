// SPDX-License-Identifier: MPL-2.0
/**
 * Percussive: music played on everyday objects, one genre with nine flavours.
 *
 * The idea is the stage companies' who make a show from dustbins, brooms, buckets and
 * their own hands and feet. A flavour is a place and the objects found there. Each is
 * composed by the band of a genre the composer already writes (PERCUSSIVE_BASE), for its
 * song form and its drummer's part, and is then cast here:
 *
 * - The drummer's part moves onto the objects. The kick's notes go to the lowest thing in
 *   the place (a boot on the boards, a bin's side, an oil drum), the backbeat to the
 *   loudest (a bin lid, a bucket's edge, a clap), the hats to the smallest (a matchbox, a
 *   broom's bristles, a spoon on a rim), the toms to three sizes of one object, and a crash
 *   to two lids clashed.
 * - The band's chords are left out, and so are its bass and its tune unless the flavour
 *   has objects that carry a pitch: slapped tubes, struck bottles, pots and pans, and long
 *   tubes thumped on the floor for a bass. A person who chooses keys, a lead or a bass in
 *   the music generator gets that part back.
 * - An intro, and any quiet section the band would give to its keys, is one player
 *   starting a pattern on a small object, and another joining every two bars.
 * - A breakdown is a call and its answer: one player's phrase, then the company's on
 *   claps and stomps, the same rhythm.
 * - A build is the company's feet on every beat, louder each bar.
 * - A chorus arrives on everyone's stomp and a clash of lids, sometimes with a shout. A
 *   metal object keeps a bell pattern through it (a clave, the 3-3-2, the off-beats), and
 *   the second chorus doubles the small object's part.
 * - The tune ends on one hit together.
 *
 * Everything here is drawn from a stream of its own, so the form under it is the form its
 * band's genre would write from the same seed.
 */
import type { LofiBar, LofiNote, LofiSection, LofiVoice } from './lofi-compose.ts';
import { mulberry32 } from './zzfx-compose.ts';

/** The flavours reached from the Percussive card's chips; `percussive` itself is the first, the whole company on a stage. */
export const PERCUSSIVE_FLAVOURS = ['percBuckets', 'percBody', 'percKitchen', 'percBrooms', 'percPipes', 'percWorkshop', 'percCourt', 'percOffice'] as const;
export type PercussiveFlavour = typeof PERCUSSIVE_FLAVOURS[number];
export type PercussiveMood = 'percussive' | PercussiveFlavour;
/** Every Percussive mood, the card's own first. */
export const PERCUSSIVE_MOODS: readonly PercussiveMood[] = ['percussive', ...PERCUSSIVE_FLAVOURS];
/** Whether `mood` is Percussive, in any flavour. */
export const isPercussive = (mood: string): mood is PercussiveMood => (PERCUSSIVE_MOODS as readonly string[]).includes(mood);

/** The genre whose band writes each flavour's form and its drummer's part. */
export const PERCUSSIVE_BASE = {
  percussive: 'funk', percBuckets: 'funk', percBody: 'hiphop', percKitchen: 'soul', percBrooms: 'swing',
  percPipes: 'soul', percWorkshop: 'rock', percCourt: 'hiphop', percOffice: 'funk',
} as const satisfies Record<PercussiveMood, string>;

/**
 * The found objects, added to the composer's LOFI_PERCUSSION. A `perc` note's `midi` is the
 * stroke (FOUND says each); a broom's sweep, a saw, a ratchet, a rustle of paper and a
 * typewriter's carriage are as long as the note.
 */
export const FOUND_PERCUSSION = ['stomp', 'hands', 'bin', 'bucket', 'broom', 'matchbox', 'pot', 'pipe', 'tool', 'barrel', 'ball', 'squeak', 'paper', 'desk'] as const;
export type FoundKind = typeof FOUND_PERCUSSION[number];
/** Each object's strokes, by the note's `midi`. */
export const FOUND = {
  stomp: { boot: 1, heel: 2, company: 3 },
  hands: { clap: 1, company: 2, snap: 3, thigh: 4, chest: 5 },
  bin: { side: 1, rim: 2, lid: 3, clash: 4 },
  bucket: { centre: 1, edge: 2, rim: 3, sticks: 4 },
  broom: { sweep: 1, stab: 2, handle: 3 },
  matchbox: { shake: 1, accent: 2 },
  pot: { pot: 1, pan: 2, lid: 3, spoon: 4, glass: 5, chop: 6 },
  pipe: { low: 1, high: 2, muted: 3 },
  tool: { wood: 1, anvil: 2, saw: 3, ratchet: 4 },
  barrel: { boom: 1, top: 2 },
  ball: { bounce: 1, dribble: 2, backboard: 3 },
  squeak: { short: 1, long: 2 },
  paper: { snap: 1, rustle: 2 },
  desk: { thump: 1, key: 2, bell: 3, stapler: 4, mug: 5, drawer: 6, carriage: 7 },
} as const satisfies Record<FoundKind, Record<string, number>>;

/** The strokes that are the low things in their place, and the small high ones; the rest sit between. */
const LOW: Partial<Record<FoundKind, readonly number[]>> = { stomp: [FOUND.stomp.boot, FOUND.stomp.company], hands: [FOUND.hands.chest], bin: [FOUND.bin.side], bucket: [FOUND.bucket.centre], pot: [FOUND.pot.pot], barrel: [FOUND.barrel.boom], ball: [FOUND.ball.bounce], desk: [FOUND.desk.thump, FOUND.desk.drawer] };
const HIGH: Partial<Record<FoundKind, readonly number[] | 'all'>> = { matchbox: 'all', squeak: 'all', paper: 'all', pipe: 'all', broom: [FOUND.broom.sweep, FOUND.broom.stab], hands: [FOUND.hands.snap], bin: [FOUND.bin.clash], bucket: [FOUND.bucket.rim, FOUND.bucket.sticks], pot: [FOUND.pot.lid, FOUND.pot.spoon, FOUND.pot.glass], tool: [FOUND.tool.saw, FOUND.tool.ratchet], desk: [FOUND.desk.key, FOUND.desk.bell, FOUND.desk.mug, FOUND.desk.carriage] };
/** Where a stroke is drawn in a drum part: 2 with the kick, 1 with the snare, 0 with the cymbals. */
export function foundRow(kind: FoundKind, stroke: number): 0 | 1 | 2 {
  if (LOW[kind]?.includes(stroke)) return 2;
  const high = HIGH[kind];
  return high === 'all' || high?.includes(stroke) ? 0 : 1;
}

/** What the composer hands over: a percussion kind's `mod`, the shout's `mod`, and the parts a person chose. */
export interface PercussiveDeps {
  perc: (kind: FoundKind) => number;
  /** The `hey` note's `mod` for the company's shout (the composer's LOFI_SHOUTS). */
  hey: number;
  chosen: { keys: boolean; lead: boolean; bass: boolean };
}

/** One stroke on one object, and how loud against the note it takes the place of. */
type Hit = readonly [kind: FoundKind, stroke: number, level?: number];
const hit = <K extends FoundKind>(kind: K, stroke: keyof typeof FOUND[K], level = 1): Hit => [kind, FOUND[kind][stroke] as number, level];

/** A flavour's objects, by the part each takes. */
interface Cast {
  /** The kick's notes. */
  low: Hit;
  /** The backbeat, and the snare's quiet notes between. */
  back: Hit;
  ghost: Hit;
  /** The closed hat's notes and the open hat's. */
  tick: Hit;
  open: Hit;
  /** The toms, high to low. */
  toms: readonly [Hit, Hit, Hit];
  crash: Hit;
  /** A quiet section's objects: the pattern's, its accent's, and the low note under them. */
  soft: readonly [Hit, Hit, Hit];
  /** The soloist's object in a call, and the company's two in the answer (every note, and the accents). */
  call: Hit;
  answer: readonly [Hit, Hit];
  /** The object that keeps a bell pattern through a chorus, in the flavours that have one. */
  bell?: Hit;
  /** The second chorus's doubling of the small object's part. */
  double: Hit;
  /** A stroke as long as its note on the off-beats of the quieter sections (a broom's sweep, a saw). */
  long?: Hit;
  /** The chance a tune's choruses arrive on a shout. */
  shout: number;
  /** Whether the flavour's objects carry a tune and a bass (otherwise both are left out). */
  tune: boolean;
  bass: boolean;
}

const CASTS: Record<PercussiveMood, Cast> = {
  // The company on a stage: boots, bins and their lids, brooms, matchboxes, scaffold pipes.
  percussive: {
    low: hit('stomp', 'boot'), back: hit('bin', 'lid'), ghost: hit('bin', 'rim', 0.8), tick: hit('matchbox', 'shake'), open: hit('broom', 'stab'),
    toms: [hit('bin', 'rim'), hit('bin', 'side'), hit('barrel', 'boom')], crash: hit('bin', 'clash'),
    soft: [hit('matchbox', 'shake'), hit('hands', 'snap'), hit('stomp', 'heel')], call: hit('bin', 'lid'), answer: [hit('hands', 'company'), hit('stomp', 'company')],
    bell: hit('pipe', 'high', 0.8), double: hit('broom', 'stab', 0.8), long: hit('broom', 'sweep'), shout: 0.6, tune: false, bass: true,
  },
  // Street drummers on upturned plastic buckets, with sticks.
  percBuckets: {
    low: hit('bucket', 'centre'), back: hit('bucket', 'edge'), ghost: hit('bucket', 'rim', 0.8), tick: hit('bucket', 'rim', 0.7), open: hit('bucket', 'sticks'),
    toms: [hit('bucket', 'edge'), hit('bucket', 'centre'), hit('barrel', 'boom')], crash: hit('pot', 'lid'),
    soft: [hit('bucket', 'rim', 0.8), hit('bucket', 'sticks'), hit('bucket', 'centre', 0.7)], call: hit('bucket', 'edge'), answer: [hit('bucket', 'sticks'), hit('bucket', 'centre')],
    bell: hit('pot', 'pan', 0.7), double: hit('bucket', 'sticks', 0.7), shout: 0.5, tune: false, bass: false,
  },
  // Nothing but people: stomps, claps, snaps, thighs and chests.
  percBody: {
    low: hit('stomp', 'boot'), back: hit('hands', 'clap'), ghost: hit('hands', 'thigh', 0.9), tick: hit('hands', 'snap', 0.8), open: hit('hands', 'thigh'),
    toms: [hit('hands', 'thigh'), hit('hands', 'chest'), hit('stomp', 'heel')], crash: hit('hands', 'company'),
    soft: [hit('hands', 'snap'), hit('hands', 'thigh'), hit('hands', 'chest')], call: hit('hands', 'clap'), answer: [hit('hands', 'company'), hit('stomp', 'company')],
    double: hit('hands', 'thigh', 0.8), shout: 0.7, tune: false, bass: false,
  },
  // A kitchen: pots and pans, their lids, wooden spoons, glasses, a knife on a board, and bottles for the tune.
  percKitchen: {
    low: hit('pot', 'pot'), back: hit('pot', 'pan'), ghost: hit('pot', 'chop', 0.9), tick: hit('pot', 'spoon'), open: hit('pot', 'glass', 0.8),
    toms: [hit('pot', 'pan'), hit('pot', 'pot'), hit('barrel', 'top')], crash: hit('pot', 'lid'),
    soft: [hit('pot', 'spoon'), hit('pot', 'glass'), hit('pot', 'pot', 0.7)], call: hit('pot', 'chop'), answer: [hit('pot', 'spoon'), hit('pot', 'pot')],
    bell: hit('pot', 'glass', 0.8), double: hit('pot', 'chop', 0.7), shout: 0.2, tune: true, bass: false,
  },
  // Brooms and boots: a sweep on the off-beats, bristles stabbed at the floor, the handle knocked on the boards.
  percBrooms: {
    low: hit('stomp', 'boot'), back: hit('broom', 'handle'), ghost: hit('broom', 'stab', 0.8), tick: hit('broom', 'stab', 0.7), open: hit('matchbox', 'accent'),
    toms: [hit('broom', 'handle'), hit('stomp', 'heel'), hit('stomp', 'boot')], crash: hit('bin', 'clash', 0.8),
    soft: [hit('broom', 'stab', 0.8), hit('broom', 'handle'), hit('stomp', 'heel')], call: hit('broom', 'handle'), answer: [hit('broom', 'stab'), hit('stomp', 'company')],
    double: hit('matchbox', 'shake', 0.9), long: hit('broom', 'sweep'), shout: 0.3, tune: false, bass: false,
  },
  // Plastic tubes cut to length: slapped for the tune, thumped on the floor for the bass.
  percPipes: {
    low: hit('stomp', 'boot'), back: hit('hands', 'clap'), ghost: hit('pipe', 'muted'), tick: hit('pipe', 'muted', 0.7), open: hit('hands', 'snap'),
    toms: [hit('pipe', 'high'), hit('pipe', 'low'), hit('barrel', 'boom')], crash: hit('hands', 'company'),
    soft: [hit('pipe', 'muted'), hit('hands', 'snap'), hit('stomp', 'heel')], call: hit('pipe', 'high'), answer: [hit('hands', 'company'), hit('stomp', 'company')],
    double: hit('matchbox', 'shake', 0.8), shout: 0.3, tune: true, bass: true,
  },
  // A workshop: an oil drum, hammers on wood and on steel, a saw, a ratchet, scaffold pipes.
  percWorkshop: {
    low: hit('barrel', 'boom'), back: hit('tool', 'anvil'), ghost: hit('tool', 'wood', 0.9), tick: hit('tool', 'wood', 0.7), open: hit('pipe', 'muted'),
    toms: [hit('barrel', 'top'), hit('bin', 'side'), hit('barrel', 'boom')], crash: hit('bin', 'clash'),
    soft: [hit('tool', 'wood', 0.8), hit('pipe', 'muted'), hit('barrel', 'boom', 0.6)], call: hit('tool', 'anvil'), answer: [hit('tool', 'wood'), hit('barrel', 'boom')],
    bell: hit('pipe', 'low', 0.8), double: hit('tool', 'ratchet', 0.7), long: hit('tool', 'saw'), shout: 0.4, tune: false, bass: false,
  },
  // A basketball court: the ball on the floor, trainers squeaking, the backboard, hands.
  percCourt: {
    low: hit('ball', 'bounce'), back: hit('hands', 'clap'), ghost: hit('ball', 'dribble'), tick: hit('squeak', 'short', 0.7), open: hit('squeak', 'long', 0.7),
    toms: [hit('ball', 'dribble'), hit('ball', 'bounce'), hit('stomp', 'boot')], crash: hit('ball', 'backboard'),
    soft: [hit('ball', 'dribble'), hit('squeak', 'short'), hit('ball', 'bounce', 0.8)], call: hit('ball', 'bounce'), answer: [hit('hands', 'company'), hit('stomp', 'company')],
    double: hit('hands', 'snap', 0.8), shout: 0.7, tune: false, bass: false,
  },
  // An office: a typewriter and its bell, a stapler, mugs, a desk and its drawer, newspapers.
  percOffice: {
    low: hit('desk', 'thump'), back: hit('desk', 'stapler'), ghost: hit('desk', 'key'), tick: hit('desk', 'key', 0.8), open: hit('desk', 'mug'),
    toms: [hit('desk', 'mug'), hit('desk', 'thump'), hit('desk', 'drawer')], crash: hit('desk', 'bell'),
    soft: [hit('desk', 'key'), hit('desk', 'mug'), hit('desk', 'thump', 0.7)], call: hit('desk', 'key'), answer: [hit('paper', 'snap'), hit('desk', 'thump')],
    bell: hit('desk', 'mug', 0.8), double: hit('paper', 'snap', 0.6), long: hit('paper', 'rustle'), shout: 0.1, tune: false, bass: false,
  },
};

/** Whether a flavour's objects carry a tune, and a bass. */
export const percussiveCarries = (mood: PercussiveMood): { tune: boolean; bass: boolean } => ({ tune: CASTS[mood].tune, bass: CASTS[mood].bass });

/** Bell patterns on the sixteenths of a bar of four: the son clave, the 3-3-2 twice, the off-beats, and the cáscara's shape. */
const BELLS: readonly (readonly number[])[] = [
  [0, 3, 6, 10, 12],
  [0, 3, 6, 8, 11, 14],
  [2, 6, 10, 14],
  [0, 2, 5, 7, 10, 12, 15],
];
const LOUD: readonly LofiSection[] = ['drop'];
const QUIET: readonly LofiSection[] = ['intro', 'outro', 'bridge'];
const DRUMS: readonly LofiVoice[] = ['kick', 'snare', 'rim', 'hat', 'openHat', 'crash', 'tom'];
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** `k` onsets spread as evenly as they go over `n` steps, turned by `turn` (a Euclidean rhythm). */
export function spread(k: number, n: number, turn = 0): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (Math.floor(((i + 1) * k) / n) !== Math.floor((i * k) / n)) out.push((i + 1 + turn) % n);
  return out.sort((a, b) => a - b);
}

/**
 * Cast a tune as Percussive: stamp it with its flavour, move its drummer's part onto the
 * flavour's objects, leave out what the objects cannot play, and write the company's own
 * parts. `bars` is the tune its band's genre wrote, the rest bar last; the same bars are
 * returned, changed in place.
 */
export function percussiveCast(bars: LofiBar[], seed: number, mood: PercussiveMood, deps: PercussiveDeps): LofiBar[] {
  const cast = CASTS[mood];
  const rng = mulberry32((seed ^ 0x570a9) >>> 0);
  // Every draw is made whatever the tune needs, so one flavour's change moves no other part.
  const draws = { softOnsets: rng(), softTurn: rng(), bell: rng(), shout: rng(), phraseA: rng(), phraseB: rng(), phraseTurn: rng(), accent: rng() };
  for (const info of new Set(bars.map(b => b.tune))) info.mood = mood;
  const info = bars[0]!.tune;
  const beats = info.beats ?? 4;
  const steps = beats * 4;
  const playing = bars.filter(b => b.section !== 'rest');
  if (!playing.length) return bars;
  const last = playing[playing.length - 1]!;
  const swing = info.swing ?? 0.5;
  /** A sixteenth's place in the bar, in beats, with the tune's swing on the off sixteenths. */
  const at16 = (step: number): number => Math.floor(step / 2) / 2 + (step % 2 ? swing / 2 : 0);

  // The quiet sections' pattern, the soloist's two-bar phrase, and the bell pattern: one of each a tune.
  const softSteps = spread(5 + Math.floor(draws.softOnsets * 4), steps, Math.floor(draws.softTurn * steps));
  const phrase = [
    spread(5 + Math.floor(draws.phraseA * 3), steps, Math.floor(draws.phraseTurn * 4)),
    spread(6 + Math.floor(draws.phraseB * 4), steps, Math.floor(draws.phraseTurn * 3)),
  ] as const;
  const bell = BELLS[Math.floor(draws.bell * BELLS.length)]!;
  const shouts = draws.shout < cast.shout;
  const keep = new Set<LofiVoice>(['hey', 'tag', 'perc']);
  if (deps.chosen.keys) keep.add('keys');
  if (cast.tune || deps.chosen.lead) keep.add('lead');
  if (cast.bass || deps.chosen.bass) keep.add('bass');
  const firstDrop = bars.findIndex(b => b.section === 'drop');
  let secondDrop = -1;
  for (let n = firstDrop + 1; n < bars.length && firstDrop >= 0; n++) {
    if (bars[n]!.section === 'drop' && bars[n - 1]!.section !== 'drop') { secondDrop = n; break; }
  }

  for (let n = 0; n < bars.length; n++) {
    const bar = bars[n]!;
    if (bar.section === 'rest') continue;
    const prev = bars[n - 1], next = bars[n + 1];
    let inSection = 0;
    while (n - inSection - 1 >= 0 && bars[n - inSection - 1]!.section === bar.section) inSection++;
    const loud = LOUD.includes(bar.section);
    const arrives = loud && prev?.section !== 'drop';
    const lastOfBuild = bar.section === 'build' && next?.section === 'drop';
    const out: LofiNote[] = [];
    const strike = ([kind, stroke, level = 1]: Hit, beat: number, vel: number, dur = 0): void => {
      if (beat < 0 || beat >= beats) return;
      // A build's last half beat is the breath before the chorus.
      if (lastOfBuild && beat >= beats - 0.5) return;
      out.push({ voice: 'perc', midi: stroke, beat, dur, vel: clamp01(vel * level * bar.level), mod: deps.perc(kind) });
    };

    // ── the drummer's part, on the objects ──
    const toms = [...new Set(bar.notes.filter(nt => nt.voice === 'tom').map(nt => nt.midi))].sort((a, b) => b - a);
    const drummed = bar.notes.some(nt => DRUMS.includes(nt.voice));
    const answering = bar.section === 'break' && beats === 4;
    // An intro is always the company's own: one player, then another.
    const opening = bar.section === 'intro';
    for (const nt of bar.notes) {
      if (!DRUMS.includes(nt.voice) || answering || opening) continue;
      const v = nt.vel / Math.max(0.05, bar.level);
      if (nt.voice === 'kick') strike(cast.low, nt.beat, v);
      else if (nt.voice === 'snare' && nt.dur > 0) {
        // A press roll is four quick strokes into the next beat.
        for (let s = 0; s < 4; s++) strike(cast.ghost, nt.beat + s * 0.125, v * (0.5 + 0.12 * s));
      } else if (nt.voice === 'snare' || nt.voice === 'rim') strike(nt.voice === 'rim' || nt.vel < 0.5 ? cast.ghost : cast.back, nt.beat, v);
      else if (nt.voice === 'hat') strike(cast.tick, nt.beat, v * (nt.mod === 2 ? 0.7 : 1));
      else if (nt.voice === 'openHat') strike(cast.open, nt.beat, v);
      else if (nt.voice === 'crash') strike(cast.crash, nt.beat, v);
      else strike(cast.toms[Math.min(2, Math.max(0, toms.indexOf(nt.midi)))]!, nt.beat, v);
    }
    // The band's own hand percussion is left out with its chords, and so is whatever the objects cannot play.
    bar.notes = bar.notes.filter(nt => keep.has(nt.voice) && nt.voice !== 'perc');

    // ── a quiet section: one player starts, another joins every two bars ──
    if ((!drummed || opening) && !answering && bar !== last && (QUIET.includes(bar.section) || bar.section === 'verse' || bar.section === 'groove' || bar.section === 'feature')) {
      const players = Math.min(3, 1 + Math.floor(inSection / 2));
      for (const s of softSteps) strike(cast.soft[0], at16(s), s % 4 === 0 ? 0.7 : 0.5);
      if (players >= 2) for (let q = 1; q < beats; q += 2) strike(cast.soft[1], q, 0.65);
      if (players >= 3) { strike(cast.soft[2], 0, 0.7); if (beats === 4 && draws.accent < 0.5) strike(cast.soft[2], at16(10), 0.5); }
    }

    // ── a breakdown: one player's phrase, then the company's, the same rhythm ──
    if (answering) {
      const rhythm = phrase[Math.floor(inSection / 2) % 2]!;
      const company = inSection % 2 === 1;
      for (const s of rhythm) {
        const accent = s % 4 === 0 || s === rhythm[rhythm.length - 1];
        if (!company) strike(cast.call, at16(s), accent ? 0.7 : 0.45);
        else { strike(cast.answer[0], at16(s), accent ? 0.75 : 0.5); if (accent) strike(cast.answer[1], at16(s), 0.7); }
      }
    }

    // ── a build: the company's feet on every beat, louder each bar ──
    if (bar.section === 'build') {
      let length = inSection + 1;
      while (bars[n + length - inSection]?.section === 'build') length++;
      const grown = (inSection + 1) / Math.max(1, length);
      for (let q = 0; q < beats; q++) strike(hit('stomp', 'company'), q, 0.35 + 0.45 * grown);
      // The last bar's roll, on the backbeat's object: sixteenths, the last beat but a half in thirty-seconds.
      if (lastOfBuild) for (let s = 0; s < steps - 2; s++) {
        strike(cast.ghost, s / 4, 0.3 + 0.5 * (s / steps));
        if (s >= steps - 6) strike(cast.ghost, s / 4 + 0.125, 0.3 + 0.5 * (s / steps));
      }
    }

    // ── a chorus: everyone arrives together, a bell pattern, the second chorus's doubling ──
    if (arrives) {
      strike(hit('stomp', 'company'), 0, 0.9);
      if (!out.some(o => o.beat === 0 && o.mod === deps.perc(cast.crash[0]) && o.midi === cast.crash[1])) strike(cast.crash, 0, 0.8);
      if (shouts && bar.tones.length && !bar.notes.some(nt => nt.voice === 'hey') && !prev?.notes.some(nt => nt.voice === 'hey')) {
        out.push({ voice: 'hey', midi: 55 + ((((bar.tones[0]! - 55) % 12) + 12) % 12), beat: 0, dur: 0.5, vel: 0.8, mod: deps.hey });
      }
    }
    if (loud && beats === 4 && bar !== last) {
      if (cast.bell && inSection >= 4) for (const s of bell) strike(cast.bell, at16(s), s % 4 === 0 ? 0.5 : 0.4);
      if (secondDrop >= 0 && n >= secondDrop) for (let s = 1; s < steps; s += 2) strike(cast.double, at16(s), 0.3);
    }

    // ── a stroke as long as its note, on the off-beats of the quieter sections ──
    if (cast.long && !loud && !answering && bar.section !== 'build' && bar !== last) {
      for (let q = 0; q < beats; q++) strike(cast.long, q + 0.5, 0.4, 0.45);
    }

    // ── the end: one hit together ──
    if (bar === last) {
      out.length = 0;
      bar.notes = bar.notes.filter(nt => nt.voice !== 'hey');
      strike(hit('stomp', 'company'), 0, 0.9);
      strike(cast.crash, 0, 0.8);
      strike(cast.answer[0], 0, 0.8);
    }

    if (out.length) {
      bar.notes.push(...out);
      bar.notes.sort((a, b) => a.beat - b.beat);
    }
  }
  return bars;
}
