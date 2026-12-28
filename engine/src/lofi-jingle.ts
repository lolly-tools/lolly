// SPDX-License-Identifier: MPL-2.0
/**
 * Jingle Bells: Christmas music, one genre with nine flavours.
 *
 * A flavour is a kind of Christmas record. Each is played by the band of a genre the
 * composer already writes (JINGLE_BASE), with the flavour's own instruments
 * (lofi-compose.ts DANCE), and is then dressed here with the parts that make a tune
 * sound like Christmas:
 *
 * - Sleigh bells, shaken on the beat and the eighths through a chorus, on the beat in a
 *   verse, a long shake into a chorus and one to end the tune. In an intro they play the
 *   song's own rhythm alone: short, short, long, twice.
 * - A tubular bell on the key's note when a chorus arrives and on the last bar, and in
 *   the carol flavours on every fourth bar. Some tunes ring a peal as they end: the scale
 *   coming down from the octave, as a tower's bells do.
 * - A glockenspiel or a celesta doubling the tune through a chorus.
 * - Timpani: a roll on the dominant through a build's last bar, and the key's note struck
 *   as the chorus arrives.
 * - Castanets through a Wall of Sound chorus, a roll into each backbeat.
 * - A sleigh ride's horse and driver: a woodblock's clip-clop through the verses and a
 *   whip crack to end a chorus's phrases.
 * - A twinkle of bells at the top of a quiet phrase.
 * - A last chorus that goes up a key, in the flavours a pop single is made in.
 *
 * Everything here is drawn from a stream of its own, so the band's tune under it is the
 * tune its genre would write from the same seed with these instruments.
 *
 * The song "Jingle Bells" (James Lord Pierpont, 1857) is in the public domain. No tune is
 * quoted: only its rhythm is used, on the sleigh bells.
 */
import type { LofiBar, LofiNote, LofiSection, LofiStyle, LofiVoice } from './lofi-compose.ts';
import { mulberry32 } from './zzfx-compose.ts';
import { isMeow, MEOW_BASE, type MeowMood } from './lofi-meow.ts';
import { isPercussive, PERCUSSIVE_BASE, type PercussiveMood } from './lofi-percussive.ts';

/** The flavours reached from the Jingle Bells card's chips; `jingle` itself is the first, Sleigh ride. */
export const JINGLE_FLAVOURS = ['jingleCarol', 'jingleFireside', 'jingleWall', 'jinglePop', 'jingleRock', 'jingleNutcracker', 'jingleMarket', 'jingleSnow'] as const;
export type JingleFlavour = typeof JINGLE_FLAVOURS[number];
export type JingleMood = 'jingle' | JingleFlavour;
/** Every Jingle Bells mood, the card's own first. */
export const JINGLE_MOODS: readonly JingleMood[] = ['jingle', ...JINGLE_FLAVOURS];
/** Whether `mood` is Jingle Bells, in any flavour. */
export const isJingle = (mood: string): mood is JingleMood => (JINGLE_MOODS as readonly string[]).includes(mood);

/** The genre whose band plays each flavour. */
export const JINGLE_BASE = {
  jingle: 'swing', jingleCarol: 'dream', jingleFireside: 'jazz', jingleWall: 'soul', jinglePop: 'citypop',
  jingleRock: 'country', jingleNutcracker: 'fantasy', jingleMarket: 'oompa', jingleSnow: 'dream',
} as const satisfies Record<JingleMood, string>;

/**
 * Christmas percussion, added to the composer's LOFI_PERCUSSION. A `perc` note's `midi` is
 * the stroke: sleigh bells (1 a shake, 2 an accented shake, 3 a long shake, as long as the
 * note), a whip crack (1), castanets (1 a click, 2 a roll that ends in a click). A tubular
 * bell (`chime`) and the timpani are pitched: their `midi` is the note.
 */
export const JINGLE_PERCUSSION = ['sleigh', 'chime', 'whip', 'castanets', 'timpani'] as const;
export type JinglePercussion = typeof JINGLE_PERCUSSION[number];
/** The Christmas percussion that carries a pitch, which a change of key moves. */
export const JINGLE_PITCHED: readonly JinglePercussion[] = ['chime', 'timpani'];
/**
 * The genre whose band plays a mood: a MeowCore, Jingle Bells or Percussive flavour's band, any other mood itself.
 * A player sounds a tune by its band (its drum kit, its room, its horn section) and names
 * it by its mood.
 */
export function lofiBand<M extends string>(mood: M): Exclude<M, JingleMood | PercussiveMood | MeowMood> {
  return (isMeow(mood) ? MEOW_BASE[mood] : isJingle(mood) ? JINGLE_BASE[mood] : isPercussive(mood) ? PERCUSSIVE_BASE[mood] : mood) as Exclude<M, JingleMood | PercussiveMood | MeowMood>;
}
const BANDED = new WeakMap<object, LofiBar['tune']>();
/** A bar as its band plays it: a MeowCore, Jingle Bells or Percussive bar with its tune's mood the band's, any other bar itself. */
export function bandBar(bar: LofiBar): LofiBar {
  const mood = bar.tune.mood;
  if (!isJingle(mood) && !isPercussive(mood) && !isMeow(mood)) return bar;
  let tune = BANDED.get(bar.tune);
  if (!tune) { tune = { ...bar.tune, mood: lofiBand(mood) }; BANDED.set(bar.tune, tune); }
  return { ...bar, tune };
}
/** Where a tubular bell and the timpani are written (MIDI). */
export const CHIME_RANGE = [60, 71] as const;
export const TIMPANI_RANGE = [41, 52] as const;

/** What the composer hands over: a percussion kind's `mod`, whether a person chose the lead, and how a chord's name moves key. */
export interface JingleDeps {
  perc: (kind: JinglePercussion | 'woodblock' | 'shaker' | 'conga' | 'cowbell') => number;
  /** The `hey` note's `mod` for Father Christmas's "ho ho ho" (the composer's LOFI_SHOUTS). */
  hohoho: number;
  chosenLead: boolean;
  transposeChordName: (name: string, by: number) => string;
}

type Sleigh = 'eighths' | 'beats' | 'backbeats' | 'none';
/** How a flavour is dressed. */
interface Trim {
  /** The sleigh bells through a chorus, a verse and the quiet sections, and how loud they are (about 1). */
  sleigh: { loud: Sleigh; mid: Sleigh; soft: Sleigh; level: number };
  /** Where an off-beat eighth falls in the beat (0.5 straight, about 0.65 swung). */
  off: number;
  /** The sleigh bells alone play the song's rhythm in an intro. */
  motto: boolean;
  /** A tubular bell every fourth bar of a chorus, as well as where a chorus arrives. */
  tolling: boolean;
  /** The chance a tune ends on a peal. */
  peal: number;
  /** The instrument doubling the tune through a chorus, and how often a tune has one. */
  double?: { lead: LofiStyle['lead']; chance: number };
  /** Timpani into and onto a chorus. */
  timpani: boolean;
  castanets?: boolean;
  /** The chance a tune has Father Christmas laughing "ho ho ho": once before the band comes in, or once in the first chorus, or both. */
  santa: number;
  /** The woodblock's clip-clop and the whip. */
  horse?: boolean;
  /** A twinkle of bells at the top of a quiet phrase. */
  twinkle: boolean;
  /** The chance the last chorus goes up a key. */
  lift: number;
}

const TRIMS: Record<JingleMood, Trim> = {
  jingle: { sleigh: { loud: 'eighths', mid: 'beats', soft: 'none', level: 1 }, off: 0.65, motto: true, tolling: false, peal: 0.25, double: { lead: 'glockenspiel', chance: 0.6 }, timpani: true, horse: true, twinkle: false, lift: 0.3, santa: 0.7 },
  jingleCarol: { sleigh: { loud: 'backbeats', mid: 'none', soft: 'none', level: 0.6 }, off: 0.5, motto: false, tolling: true, peal: 0.8, timpani: true, twinkle: true, lift: 0, santa: 0 },
  jingleFireside: { sleigh: { loud: 'beats', mid: 'backbeats', soft: 'none', level: 0.55 }, off: 0.66, motto: false, tolling: false, peal: 0.15, double: { lead: 'celesta', chance: 0.3 }, timpani: false, twinkle: true, lift: 0.1, santa: 0.3 },
  jingleWall: { sleigh: { loud: 'eighths', mid: 'eighths', soft: 'beats', level: 1.1 }, off: 0.5, motto: true, tolling: false, peal: 0.3, double: { lead: 'glockenspiel', chance: 0.85 }, timpani: true, castanets: true, twinkle: false, lift: 0.5, santa: 0.5 },
  jinglePop: { sleigh: { loud: 'eighths', mid: 'beats', soft: 'backbeats', level: 0.9 }, off: 0.5, motto: true, tolling: false, peal: 0.2, double: { lead: 'glockenspiel', chance: 0.5 }, timpani: false, twinkle: true, lift: 0.7, santa: 0.6 },
  jingleRock: { sleigh: { loud: 'eighths', mid: 'backbeats', soft: 'none', level: 0.9 }, off: 0.6, motto: true, tolling: false, peal: 0.1, timpani: false, twinkle: false, lift: 0.3, santa: 0.65 },
  jingleNutcracker: { sleigh: { loud: 'beats', mid: 'none', soft: 'none', level: 0.5 }, off: 0.5, motto: false, tolling: false, peal: 0.5, double: { lead: 'glockenspiel', chance: 0.5 }, timpani: true, twinkle: true, lift: 0, santa: 0 },
  jingleMarket: { sleigh: { loud: 'eighths', mid: 'beats', soft: 'beats', level: 0.8 }, off: 0.5, motto: false, tolling: true, peal: 0.4, timpani: false, twinkle: false, lift: 0, santa: 0.6 },
  jingleSnow: { sleigh: { loud: 'backbeats', mid: 'backbeats', soft: 'none', level: 0.45 }, off: 0.58, motto: false, tolling: false, peal: 0.3, timpani: false, twinkle: true, lift: 0, santa: 0.15 },
};

const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const LOUD: readonly LofiSection[] = ['drop'];
const MID: readonly LofiSection[] = ['verse', 'groove', 'feature', 'bridge'];
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** The MIDI note of pitch class `pc` inside `lo..hi` (a range of at least an octave). */
const placeIn = (pc: number, [lo, hi]: readonly [number, number]): number => {
  let m = lo + ((((pc - lo) % 12) + 12) % 12);
  if (m > hi) m -= 12;
  return m;
};

/** A tune's key as its name says it ("E♭ minor"): the tonic's pitch class and whether it is minor. */
export function jingleKey(name: string): { tonic: number; minor: boolean } {
  const [note = 'C', kind = 'major'] = name.split(' ');
  return { tonic: Math.max(0, NAMES.indexOf(note)), minor: kind === 'minor' };
}

/** The voices a key change moves, each with the range it stays in (as K-pop's last chorus is moved). */
const LIFT_RANGE: Partial<Record<LofiVoice, readonly [number, number]>> = { keys: [52, 76], lead: [64, 84], bass: [28, 64], soar: [40, 60], pad: [48, 79], sparkle: [64, 84] };

/**
 * Dress a tune as Jingle Bells: stamp it with its flavour, lift its last chorus a key
 * where the flavour does, and add the season's parts to every bar. `bars` is the tune its
 * band's genre wrote, the rest bar last; the same bars are returned, changed in place.
 */
export function jingleTrimmings(bars: LofiBar[], seed: number, mood: JingleMood, deps: JingleDeps): LofiBar[] {
  const trim = TRIMS[mood];
  const rng = mulberry32((seed ^ 0x51e16b) >>> 0);
  // Every draw is made whatever the tune needs, so one flavour's change moves no other part.
  const draws = { double: rng(), peal: rng(), lift: rng(), liftBy: rng(), bell: rng(), whip: rng() };
  for (const info of new Set(bars.map(b => b.tune))) info.mood = mood;
  const info = bars[0]!.tune;
  const beats = info.beats ?? 4;
  const { tonic, minor } = jingleKey(info.key);
  const playing = bars.filter(b => b.section !== 'rest');
  if (!playing.length) return bars;
  const last = playing[playing.length - 1]!;

  // The last chorus up a key (a tone, now and then a semitone), and the ending in the new key.
  let liftFrom = -1, liftBy = 0;
  if (draws.lift < trim.lift) {
    let start = bars.map(b => b.section).lastIndexOf('drop');
    while (start > 0 && bars[start - 1]!.section === 'drop') start--;
    const firstDrop = bars.findIndex(b => b.section === 'drop');
    if (start > firstDrop && firstDrop >= 0) {
      liftFrom = start;
      liftBy = draws.liftBy < 0.3 ? 1 : 2;
      for (let n = start; n < bars.length; n++) {
        const b = bars[n]!;
        if (b.section === 'rest') continue;
        b.chord = deps.transposeChordName(b.chord, liftBy);
        b.tones = b.tones.map(pc => (pc + liftBy) % 12);
        b.notes = b.notes.map(nt => {
          const r = LIFT_RANGE[nt.voice];
          if (!r) return nt;
          let midi = nt.midi + liftBy;
          while (midi > r[1]) midi -= 12;
          return { ...nt, midi };
        });
      }
    }
  }

  const sleigh = deps.perc('sleigh'), chime = deps.perc('chime'), whip = deps.perc('whip'), castanets = deps.perc('castanets'), timpani = deps.perc('timpani'), woodblock = deps.perc('woodblock');
  const shaker = deps.perc('shaker'), conga = deps.perc('conga'), cowbell = deps.perc('cowbell');
  const doubled = !deps.chosenLead && trim.double && draws.double < trim.double.chance ? trim.double.lead : null;
  const pealing = draws.peal < trim.peal;
  const scale = minor ? MINOR : MAJOR;
  // A peal needs two bars to come down in; a short ending rings the one bell.
  let outroStart = playing.length - 1;
  while (outroStart > 0 && playing[outroStart - 1]!.section === last.section) outroStart--;
  const pealBars = pealing && playing.length - outroStart >= 2 ? [playing[playing.length - 2]!, last] : [];

  // Where Father Christmas laughs: his own draws, apart from the bells', and never in the first two bars, where the tag may be.
  const jolly = mulberry32((seed ^ 0x5a47a) >>> 0);
  const santa = new Set<number>();
  if (jolly() < trim.santa) {
    const where = jolly();
    const first = bars.findIndex(b => b.section === 'drop');
    const opening = bars.findIndex((b, i) => i > 1 && b.section === 'intro');
    const inChorus = first >= 0 && bars[first + 4]?.section === 'drop' ? first + 4 : -1;
    if (opening > 0 && (where < 0.6 || inChorus < 0)) santa.add(opening);
    if (inChorus > 0 && (where >= 0.4 || opening < 0)) santa.add(inChorus);
  }
  for (let n = 0; n < bars.length; n++) {
    const bar = bars[n]!;
    if (bar.section === 'rest') continue;
    const prev = bars[n - 1], next = bars[n + 1];
    const key = (tonic + (liftFrom >= 0 && n >= liftFrom ? liftBy : 0)) % 12;
    // How far into its section the bar is, and whether the next bar starts a chorus.
    let inSection = 0;
    while (n - inSection - 1 >= 0 && bars[n - inSection - 1]!.section === bar.section) inSection++;
    const arrives = bar.section === 'drop' && prev?.section !== 'drop';
    const lastOfBuild = bar.section === 'build' && next?.section === 'drop';
    const beat = bar.layers.some(l => l === 'kick' || l === 'snare' || l === 'hats');
    const out: LofiNote[] = [];
    // The band's own hand percussion gives way: no congas or cowbell at Christmas, and no
    // shaker where the sleigh bells play its eighths.
    const eighths = (LOUD.includes(bar.section) ? trim.sleigh.loud : MID.includes(bar.section) ? trim.sleigh.mid : trim.sleigh.soft) === 'eighths';
    if (bar.notes.some(nt => nt.voice === 'perc' && (nt.mod === conga || nt.mod === cowbell || (eighths && nt.mod === shaker)))) {
      bar.notes = bar.notes.filter(nt => !(nt.voice === 'perc' && (nt.mod === conga || nt.mod === cowbell || (eighths && nt.mod === shaker))));
    }
    const hit = (kind: number, stroke: number, at: number, vel: number, dur = 0): void => {
      if (at < 0 || at >= beats) return;
      // A build's last half beat is the breath before the chorus.
      if (lastOfBuild && at >= beats - 0.5 && kind !== timpani) return;
      out.push({ voice: 'perc', midi: stroke, beat: at, dur, vel: clamp01(vel), mod: kind });
    };

    // ── sleigh bells ──
    const loud = LOUD.includes(bar.section), mid = MID.includes(bar.section);
    const how: Sleigh = bar === last ? 'none' : loud ? trim.sleigh.loud : mid ? trim.sleigh.mid : bar.section === 'build' ? 'beats' : trim.sleigh.soft;
    const lv = trim.sleigh.level * (loud ? 1 : mid ? 0.8 : 0.65) * bar.level;
    if (lastOfBuild && trim.sleigh.loud !== 'none') {
      // The long shake into the chorus, after a shake on each beat before.
      for (let q = 0; q < beats - 2; q++) hit(sleigh, 1, q, 0.4 * lv);
      hit(sleigh, 3, Math.max(0, beats - 2), 0.6 * lv, 1.5);
    } else if (bar.section === 'intro' && trim.motto && beats === 4 && !beat) {
      // The song's rhythm, alone: short, short, long, twice.
      for (const [at, v] of [[0, 0.5], [trim.off, 0.36], [1, 0.55], [2, 0.5], [2 + trim.off, 0.36], [3, 0.55]] as const) hit(sleigh, at % 1 === 0 && at % 2 === 1 ? 2 : 1, at, v * lv / 0.65);
    } else if (how !== 'none' && (beat || how === 'backbeats' || bar.section === 'break')) {
      for (let q = 0; q < beats; q++) {
        const back = beats === 3 ? q > 0 : q % 2 === 1;
        if (how === 'backbeats' && !back) continue;
        hit(sleigh, back ? 2 : 1, q, (back ? 0.55 : 0.42) * lv);
        if (how === 'eighths') hit(sleigh, 1, q + trim.off, 0.3 * lv);
      }
    }

    // ── the tubular bell ──
    const tolls = trim.tolling && loud && inSection % 4 === 0 && !arrives;
    if (arrives) hit(chime, placeIn(key, CHIME_RANGE), 0, 0.75);
    else if (tolls) hit(chime, placeIn(bar.tones[0] ?? key, CHIME_RANGE), 0, 0.5);
    if (pealBars.includes(bar)) {
      // The peal: the scale down from the octave, a bell a beat, the last bell the key's own.
      const first = pealBars[0] === bar;
      const steps = pealBars.length * beats;
      const top = placeIn(key, CHIME_RANGE) + 12;
      for (let q = 0; q < beats; q++) {
        const step = (first ? 0 : beats) + q;
        if (step >= Math.min(steps, 8)) break;
        const degree = 7 - (step % 8);   // 7 is the octave, 0 the key's note
        const midi = degree === 7 ? top : top - 12 + scale[degree]!;
        hit(chime, midi, q, 0.45 + 0.03 * step);
      }
    } else if (bar === last) hit(chime, placeIn(key, CHIME_RANGE), 0, 0.6);
    // The tune ends on the sleigh bells' long shake.
    if (bar === last && trim.sleigh.loud !== 'none') hit(sleigh, 3, 0, 0.5 * trim.sleigh.level, Math.min(2, beats));

    // ── the timpani ──
    if (trim.timpani) {
      if (lastOfBuild) {
        // A roll on the dominant of the key the chorus is in, louder all the way, to the breath.
        const into = (tonic + (liftFrom >= 0 && n + 1 >= liftFrom ? liftBy : 0)) % 12;
        const roll = placeIn((into + 7) % 12, TIMPANI_RANGE);
        const strokes = (beats - 0.5) * 4;
        for (let s = 0; s < strokes; s++) hit(timpani, roll, s / 4, 0.25 + 0.5 * (s / strokes));
      }
      if (arrives) hit(timpani, placeIn(key, TIMPANI_RANGE), 0, 0.85);
      // A chorus's phrase turns on the dominant and comes home.
      else if (loud && inSection % 8 === 7 && next?.section === 'drop' && beats >= 3) hit(timpani, placeIn((key + 7) % 12, TIMPANI_RANGE), beats - 1, 0.55);
      else if (loud && inSection % 8 === 0) hit(timpani, placeIn(key, TIMPANI_RANGE), 0, 0.6);
    }

    // ── castanets: a click on the off-beats and a roll into each backbeat ──
    if (trim.castanets && loud && beats === 4) {
      for (const q of [0, 2]) { hit(castanets, 1, q + trim.off, 0.34); hit(castanets, 2, q + 0.75, 0.4, 0.25); hit(castanets, 1, q + 1, 0.5); }
    }

    // ── the horse and the whip ──
    if (trim.horse && beats === 4) {
      if ((mid || bar.section === 'break') && beat) for (let q = 0; q < 4; q++) { hit(woodblock, 1, q, 0.34); hit(woodblock, 2, q + trim.off, 0.26); }
      if (loud && inSection % 8 === 7 && draws.whip < 0.8) hit(whip, 1, 3, 0.7);
    }

    // ── a twinkle of bells at the top of a quiet phrase ──
    if (trim.twinkle && (bar.section === 'break' || bar.section === 'intro') && inSection % 4 === 0 && bar.tones.length) {
      const third = (((bar.tones[1] ?? bar.tones[0]! + 4) - bar.tones[0]!) % 12 + 12) % 12;
      out.push({ voice: 'sparkle', midi: placeIn(bar.tones[0]!, [64, 75]), beat: 0, dur: 1, vel: 0.5, mod: third === 3 ? 3 : 4 });
    }

    // ── Father Christmas: "ho ho ho" before the band comes in, and again four bars into the first chorus ──
    if (santa.has(n) && bar.tones.length && !bar.notes.some(nt => nt.voice === 'hey') && !prev?.notes.some(nt => nt.voice === 'hey')) out.push({ voice: 'hey', midi: placeIn(key, [55, 66]), beat: 0, dur: 2, vel: 0.84, mod: deps.hohoho });

    // ── the tune doubled through a chorus ──
    if (doubled && loud && !bar.voices?.double && (bar.voices?.lead ?? info.style.lead) !== doubled) bar.voices = { ...bar.voices, double: doubled };

    if (out.length) {
      bar.notes.push(...out);
      bar.notes.sort((a, b) => a.beat - b.beat);
    }
  }
  return bars;
}
