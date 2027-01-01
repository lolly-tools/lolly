// SPDX-License-Identifier: MPL-2.0
/**
 * A music generator track as data: its settings (style, seed, length, tempo, key, the
 * instruments chosen for the whole track and per kind of section, drums, texture, tone and
 * mix), how they travel in a link, and how they shape the composer's bars. Pure, with no
 * DOM, so the music generator (views/music-studio.ts), a saved tune's renderer
 * (lib/lofi-tune.ts) and the Neurospicy player all read a track the same way.
 */
import { isOverNote, isPitchedPerc, liveLead, lofiBarSeconds, lofiTrack, rootPitchClass, transposeChordName, BASS_ALIASES, LOFI_TAGS, LOFI_MOODS, LOFI_KEYS, LOFI_LEADS, LOFI_BASSES, LOFI_SNARES, LOFI_HATS, type LofiBar, type LofiMood, type LofiStyle, type LofiTagChoice, type LofiTuneInfo } from '../../../../engine/src/lofi-compose.ts';
import { isMeow, SUNG_TAG_SECONDS } from '../../../../engine/src/lofi-meow.ts';
import { BLENDABLE_MOODS, isBlendableMood } from '../../../../engine/src/lofi-blend.ts';
import { LOFI_KITS, type LofiKit } from './lofi-drums.ts';
import { LOFI_MIX, type LofiMix, type LofiSettings } from './lofi-station.ts';
import { OWN_BIRDS, sprinkleBirds } from './aussie-birds.ts';
import { OWN_WAVES, sprinkleWaves } from './beach-waves.ts';
import { playOnDidge, DIDGE_INSTRUMENTS } from '../../../../engine/src/lofi-straya.ts';

export const MIX_KEYS: readonly (keyof LofiMix)[] = ['keys', 'bass', 'lead', 'drums', 'fx', 'reverb', 'texture'];

/** Instruments a person chose for one kind of section (every drop, every build…). */
export type SectionVoices = Partial<Pick<LofiStyle, 'keys' | 'lead' | 'bass' | 'snare' | 'hats'>>;
export const SECTION_NAMES = ['intro', 'verse', 'build', 'drop', 'break', 'bridge', 'feature', 'groove', 'drums', 'outro'] as const;
/** The tempos a person can set, in beats a minute. */
export const BPM_RANGE = [50, 220] as const;
/** How far the key can be moved, in semitones each way. */
export const TRANSPOSE_RANGE = 6;
/** The voices that carry a pitch, which a change of key moves (the drums and sweeps stay). */
export const PITCHED_VOICES = new Set<string>(['cat', 'keys', 'lead', 'bass', 'soar', 'bwah', 'sparkle', 'game', 'hey', 'vox', 'tag', 'layer', 'blip', 'coin', 'phaser', 'didge', 'fm', 'pad', 'siren', 'scratch', 'impact', 'braam', 'subdrop']);

/**
 * The kinds of effect a person can turn on or off, and which family each effect voice is in.
 * The Aussie birds (the magpie and the kookaburra) are on in the styles that sing their own
 * (Straya, Sugar's magpie and Noosacore's) and turned off there through `quiet`; anywhere else
 * they are off until a person turns them on (`birds`), and then they are sprinkled in
 * (lib/aussie-birds.ts). The waves work the same way: on in Noosacore, which sets its own sea,
 * and off elsewhere until a person turns them on (`waves`), when the sea is laid under the
 * track (lib/beach-waves.ts).
 * The 16-bit console's FM effects (`fm`: spins, shots and the moments before a drop) are the
 * console's too, so `quiet=console` silences them with the coins and game sounds.
 */
export const FX_FAMILIES = ['voices', 'console', 'sparkles', 'sweeps', 'birds', 'waves'] as const;
export type FxFamily = typeof FX_FAMILIES[number];
const FX_FAMILY: Partial<Record<string, FxFamily>> = { cat: 'voices', ruff: 'voices', hey: 'voices', tag: 'voices', magpie: 'birds', kookaburra: 'birds', game: 'console', coin: 'console', fm: 'console', sparkle: 'sparkles', blip: 'sparkles', riser: 'sweeps', phaser: 'sweeps', wave: 'waves', siren: 'sweeps', whipbird: 'birds', lorikeet: 'birds', scratch: 'sweeps' };
/** Whether a style places its own birds: the Aussie birds' own (lib/aussie-birds.ts), Noosacore, whose composer sings its magpie (engine/src/lofi-noosa.ts), and Arnhem Land, whose composer places its whipbird (engine/src/lofi-arnhem.ts). */
const ownBirds = (mood: LofiMood): boolean => OWN_BIRDS.has(mood) || mood === 'noosa' || mood === 'arnhem';
/** The families a style has to be given (`birds`, `waves`) rather than having its own to turn off. */
function given(s: MusicState, family: FxFamily): 'birds' | 'waves' | null {
  if (family === 'birds' && !ownBirds(s.mood)) return 'birds';
  if (family === 'waves' && !OWN_WAVES.has(s.mood)) return 'waves';
  return null;
}
/** Whether a family of effects plays in a track. */
export function fxOn(s: MusicState, family: FxFamily): boolean {
  const add = given(s, family);
  if (add) return !!s[add];
  return !s.quiet?.includes(family);
}
/** Turn a family of effects on or off in a track. */
export function toggleFx(s: MusicState, family: FxFamily): void {
  const add = given(s, family);
  if (add) { s[add] = s[add] ? undefined : true; return; }
  const quiet = new Set(s.quiet ?? []);
  if (quiet.has(family)) quiet.delete(family); else quiet.add(family);
  s.quiet = quiet.size ? FX_FAMILIES.filter(f => quiet.has(f)) : undefined;
}
/** The tag choices: none, or a delivery. */
export const TAG_CHOICES: readonly LofiTagChoice[] = ['off', ...LOFI_TAGS];

export interface MusicState {
  mood: LofiMood;
  /** Optional secondary electronic mood blended into Drop 2 switch-ups and build teases. */
  blend?: LofiMood;
  /** Per kind of section, the instruments chosen for it, over whatever the composer chose. */
  sections: Partial<Record<string, SectionVoices>>;
  seed: number;
  bars: number;
  /** The tempo a person set, in beats a minute; absent plays the tune at the composer's. */
  bpm?: number;
  /** Semitones the person moved the key by (from -6 to 6); absent is the composer's key. */
  transpose?: number;
  keys?: LofiStyle['keys'];
  lead?: LofiStyle['lead'];
  bass?: LofiStyle['bass'];
  drums: boolean;
  texture: number;
  bright?: number;
  drive?: number;
  mix: LofiMix;
  /** A drum kit the person chose, over the tune's own; it changes the sound, never the notes. */
  kit?: LofiKit;
  /** The producer's tag: none, or one delivery for every tag (absent is the composer's). */
  tag?: LofiTagChoice;
  /** The kinds of effect the person turned off. */
  quiet?: FxFamily[];
  /** The Aussie birds turned on in a style that has none of its own. */
  birds?: boolean;
  /** The waves turned on in a style that has no sea of its own. */
  waves?: boolean;
}

export const DEFAULT_STATE: MusicState = { mood: 'sugar', seed: 2024, bars: 64, drums: true, texture: 0.3, mix: { ...LOFI_MIX }, sections: {} };

/** Read a state from the link's parameters. Anything unknown or out of range falls back, and
 *  a retired lead (an old link's `lead=soft`) reads as the lead that took its place, as does an
 *  old bass id (`bass=yidaki` reads as the Didgeridoo, whose drone it was). */
export function parseMusicState(params: string): MusicState {
  const q = new URLSearchParams(params);
  const pick = <T extends string>(v: string | null, from: readonly T[]): T | undefined => (from as readonly string[]).includes(v ?? '') ? from.find(x => x === v) : undefined;
  const pickLead = (v: string | null): LofiStyle['lead'] | undefined => ((lead) => lead && liveLead(lead))(pick(v, LOFI_LEADS));
  // An old link's bass may carry an id that now plays as another (`bass=yidaki`, the drone, is the Didgeridoo).
  const pickBass = (v: string | null): LofiStyle['bass'] | undefined => pick(v !== null && Object.hasOwn(BASS_ALIASES, v) ? BASS_ALIASES[v]! : v, LOFI_BASSES);
  const num = (v: string | null, lo: number, hi: number): number | undefined => {
    const n = Number(v);
    return v !== null && v !== '' && Number.isFinite(n) && n >= lo && n <= hi ? n : undefined;
  };
  const mix: LofiMix = { ...LOFI_MIX };
  for (const k of MIX_KEYS) {
    const v = num(q.get(`mix.${k}`), 0, 2);
    if (v !== undefined) mix[k] = v;
  }
  const sections: Partial<Record<string, SectionVoices>> = {};
  for (const name of SECTION_NAMES) {
    const v: SectionVoices = {};
    const keys = pick(q.get(`${name}.keys`), LOFI_KEYS);
    const lead = pickLead(q.get(`${name}.lead`));
    const bass = pickBass(q.get(`${name}.bass`));
    const snare = pick(q.get(`${name}.snare`), LOFI_SNARES);
    const hats = pick(q.get(`${name}.hats`), LOFI_HATS);
    if (keys) v.keys = keys;
    if (lead) v.lead = lead;
    if (bass) v.bass = bass;
    if (snare) v.snare = snare;
    if (hats) v.hats = hats;
    if (keys || lead || bass || snare || hats) sections[name] = v;
  }
  const mood = pick(q.get('style'), LOFI_MOODS) ?? DEFAULT_STATE.mood;
  const rawBlend = pick(q.get('blend'), BLENDABLE_MOODS);
  const blend = rawBlend && rawBlend !== mood && isBlendableMood(mood) ? rawBlend : undefined;
  return {
    sections,
    mood,
    blend,
    seed: Math.floor(num(q.get('seed'), 0, 4294967295) ?? DEFAULT_STATE.seed),
    bars: Math.round(num(q.get('bars'), 4, 512) ?? DEFAULT_STATE.bars),
    bpm: ((v) => v === undefined ? undefined : Math.round(v))(num(q.get('bpm'), BPM_RANGE[0], BPM_RANGE[1])),
    transpose: ((v) => v === undefined || Math.round(v) === 0 ? undefined : Math.round(v))(num(q.get('transpose'), -TRANSPOSE_RANGE, TRANSPOSE_RANGE)),
    keys: pick(q.get('keys'), LOFI_KEYS),
    lead: pickLead(q.get('lead')),
    bass: pickBass(q.get('bass')),
    drums: q.get('drums') !== '0',
    texture: num(q.get('texture'), 0, 1) ?? DEFAULT_STATE.texture,
    bright: num(q.get('bright'), 0.5, 1.8),
    drive: num(q.get('drive'), 0.8, 4.5),
    mix,
    kit: pick(q.get('kit'), LOFI_KITS),
    tag: pick(q.get('tag'), TAG_CHOICES),
    quiet: ((list) => list.length ? list : undefined)(FX_FAMILIES.filter(f => (q.get('quiet') ?? '').split(',').includes(f))),
    birds: q.get('birds') === '1' || undefined,
    waves: q.get('waves') === '1' || undefined,
  };
}

/**
 * The genre lock in a link (Andy, 2026-11-15: "a url param for locked genre so that when
 * sharing a url people can shuffle the same genre"). `lock=genre` means Shuffle keeps the
 * genre for whoever opens the link. The lock is not part of the tune: it never changes what
 * plays, and a link without it leaves Shuffle to the person's own preference. `lock` takes a
 * list, so later locks (a track's part) can sit beside the genre.
 */
export const linkLocksGenre = (params: string): boolean =>
  (new URLSearchParams(params.replace(/^[^?]*\?/, '')).get('lock') ?? '').split(',').includes('genre');
/** The link's parameters with the genre lock written in, or left out. */
export const withGenreLock = (params: string, locked: boolean): string => (locked ? `${params}&lock=genre` : params);

/** The link's parameters for a state: only what differs from the defaults, so links stay short. */
export function musicStateParams(s: MusicState): string {
  const q = new URLSearchParams();
  q.set('style', s.mood);
  if (s.blend && s.blend !== s.mood) q.set('blend', s.blend);
  q.set('seed', String(s.seed >>> 0));
  q.set('bars', String(s.bars));
  if (s.bpm !== undefined) q.set('bpm', String(s.bpm));
  if (s.transpose) q.set('transpose', String(s.transpose));
  if (s.keys) q.set('keys', s.keys);
  if (s.lead) q.set('lead', s.lead);
  if (s.bass) q.set('bass', s.bass);
  if (!s.drums) q.set('drums', '0');
  if (s.texture !== DEFAULT_STATE.texture) q.set('texture', String(s.texture));
  if (s.bright !== undefined) q.set('bright', String(s.bright));
  if (s.drive !== undefined) q.set('drive', String(s.drive));
  for (const k of MIX_KEYS) if (s.mix[k] !== 1) q.set(`mix.${k}`, String(s.mix[k]));
  if (s.kit) q.set('kit', s.kit);
  if (s.tag) q.set('tag', s.tag);
  if (s.quiet?.length) q.set('quiet', s.quiet.join(','));
  if (s.birds) q.set('birds', '1');
  if (s.waves) q.set('waves', '1');
  for (const name of SECTION_NAMES) {
    const v = s.sections[name];
    if (v?.keys) q.set(`${name}.keys`, v.keys);
    if (v?.lead) q.set(`${name}.lead`, v.lead);
    if (v?.bass) q.set(`${name}.bass`, v.bass);
    if (v?.snare) q.set(`${name}.snare`, v.snare);
    if (v?.hats) q.set(`${name}.hats`, v.hats);
  }
  return q.toString();
}

/** The parts the person locked, as the composer's fixed style. */
export function fixedStyle(s: MusicState): Partial<LofiStyle> {
  const f: Partial<LofiStyle> = {};
  if (s.keys) f.keys = s.keys;
  if (s.lead) f.lead = s.lead;
  if (s.bass) f.bass = s.bass;
  if (s.bright !== undefined) f.bright = s.bright;
  if (s.drive !== undefined) f.drive = s.drive;
  return f;
}

/**
 * Each bar with the instruments chosen for its kind of section, if any, at the tempo the
 * person set and in the key they moved it to: what the station plays too. One changed
 * tune for all of a tune's bars. A change of key moves every pitched note and the chord's
 * name and tones by the same semitones; the drums stay as they are.
 */
export function shapeBar(s: MusicState): (bar: LofiBar) => LofiBar {
  const retimed = new WeakMap<LofiTuneInfo, LofiTuneInfo>();
  // The second style can bring its own instruments into the drop. Keep
  // the person's choices, including replacements for blocked instruments.
  const fixed: SectionVoices = {};
  if (s.blend) {
    if (s.lead) fixed.lead = s.lead;
    if (s.keys) fixed.keys = s.keys;
    if (s.bass) fixed.bass = s.bass;
  }
  const drop = Object.keys(fixed).length ? { ...fixed, ...s.sections.drop } : s.sections.drop;
  const shift = s.transpose ?? 0;
  const quiet = new Set<string>(s.quiet ?? []);
  // The Aussie birds sprinkled into a style without its own, and the sea laid under one, when a person turned them on.
  const sprinkle = s.birds && !ownBirds(s.mood) && !quiet.has('birds');
  const sea = s.waves && !OWN_WAVES.has(s.mood) && !quiet.has('waves');
  const changed = (tune: LofiTuneInfo): LofiTuneInfo => {
    const bpm = s.bpm ?? tune.bpm;
    if (bpm === tune.bpm && !shift) return tune;
    let at = retimed.get(tune);
    if (!at || at.bpm !== bpm) {
      at = { ...tune, bpm, ...(shift ? { key: transposeChordName(tune.key, shift), progressions: [tune.progressions[0].map(c => transposeChordName(c, shift)), tune.progressions[1].map(c => transposeChordName(c, shift))] } : {}) };
      retimed.set(tune, at);
    }
    return at;
  };
  return (bar) => {
    const chosen = bar.section === 'drop' ? drop : s.sections[bar.section];
    // A lead chosen for a kind of section drops a drop's doubling; a bass chosen for one
    // plays alone there (in its stack), with no other bass answering and no croak laid over.
    let out = chosen ? { ...bar, voices: { ...bar.voices, ...chosen, ...(chosen.lead ? { double: undefined } : {}), ...(chosen.bass ? { over: undefined } : {}) } } : bar;
    if (chosen?.bass && bar.voices?.over) out = { ...out, notes: out.notes.filter(n => !isOverNote(n)) };
    out = onDidge(bar, out);
    if (shift) {
      out = {
        ...out,
        chord: out.chord ? transposeChordName(out.chord, shift) : out.chord,
        tones: out.tones.map(pc => ((pc + shift) % 12 + 12) % 12),
        notes: out.notes.map(n => PITCHED_VOICES.has(n.voice) || isPitchedPerc(n) ? { ...n, midi: n.midi + shift } : n),
      };
    }
    if (quiet.size) out = { ...out, notes: out.notes.filter(n => !quiet.has(FX_FAMILY[n.voice] ?? '')) };
    if (sprinkle) out = sprinkleBirds(out, bar.tune);
    if (sea) out = sprinkleWaves(out, bar.tune);
    const tune = changed(bar.tune);
    if (tune.bpm !== bar.tune.bpm && isMeow(tune.mood)) {
      const tag = out.notes.find(n => n.voice === 'tag' && n.beat === 0 && LOFI_TAGS[n.mod!] === 'meowee');
      if (tag) {
        const dur = SUNG_TAG_SECONDS * tune.bpm / 60;
        const notes = out.notes.filter(n => n.voice !== 'lead' || n.beat >= dur);
        out = { ...out, notes: notes.map(n => n === tag ? { ...tag, dur } : n) };
      }
    }
    return tune === bar.tune ? out : { ...out, tune };
  };
}

/**
 * A bar with its tracks given to the Didgeridoo or the Yidaki played on that instrument's one
 * note (lofi-straya.ts playOnDidge): the chords or the melody whenever either is one of them
 * (the composer never gives them one of its own), the bass when a person chose the Didgeridoo
 * for a kind of section whose bass the composer wrote for another. `bar` as composed, `out`
 * with the person's instruments.
 */
function onDidge(bar: LofiBar, out: LofiBar): LofiBar {
  const st = bar.tune.style;
  const keys = out.voices?.keys ?? st.keys;
  const lead = liveLead(out.voices?.lead ?? st.lead);
  const bass = out.voices?.bass ?? st.bass;
  const drone = bass === 'didgeridoo' && (bar.voices?.bass ?? st.bass) !== 'didgeridoo';
  if (!drone && !DIDGE_INSTRUMENTS.has(keys) && lead !== 'yidaki') return out;
  const at = { section: out.section, index: out.index, layers: out.layers, key: rootPitchClass(out.tune.key), seed: out.tune.seed, swing: out.tune.swing, swing8: out.tune.swing8 };
  let notes = out.notes;
  if (drone) notes = playOnDidge({ ...at, notes }, 'bass', 'didgeridoo', false);
  const over = bass === 'didgeridoo' && notes.some(n => n.voice === 'bass');
  if (keys === 'didgeridoo' || keys === 'yidaki') notes = playOnDidge({ ...at, notes }, 'keys', keys, over);
  if (lead === 'yidaki') notes = playOnDidge({ ...at, notes }, 'lead', 'yidaki', over);
  return { ...out, notes };
}

/**
 * The track's bars, composed: the same bars the station will play. About `bars` long,
 * ending as a song does, with its outro (see lofiTrack).
 */
export function composeTrack(s: MusicState): LofiBar[] {
  return lofiTrack(s.seed, composition(s), s.bars).map(shapeBar(s));
}

function composition(s: MusicState) {
  return { mood: s.mood, style: fixedStyle(s), tag: s.tag, blend: s.blend };
}

/**
 * One score per open editor. Keep the composer's bars separate from the performed
 * ones. A section edit only reshapes that section. Snapshots of the inputs matter
 * here because the editor changes its state in place.
 */
export function createScoreEditor(): (s: MusicState) => LofiBar[] {
  let key = '';
  let raw: LofiBar[] = [];
  let shaped: LofiBar[] = [];
  let sections = new Map<string, string>();
  let arrangement = '';
  return s => {
    const options = composition(s);
    const next = JSON.stringify([s.seed, options, s.bars]);
    const shapeKey = JSON.stringify([s.bpm, s.transpose, s.quiet, s.birds, s.waves]);
    const all = next !== key || shapeKey !== arrangement;
    if (next !== key) raw = lofiTrack(s.seed, options, s.bars);
    const choices = new Map(Object.entries(s.sections).map(([name, voices]) => [name, JSON.stringify(voices)]));
    const shape = shapeBar(s);
    shaped = raw.map((bar, i) => all || sections.get(bar.section) !== choices.get(bar.section)
      ? shape(bar) : shaped[i]!);
    sections = choices;
    arrangement = shapeKey;
    key = next;
    return shaped;
  };
}

/** Where each bar starts, in seconds, and the whole track's length. */
export function barTimes(bars: readonly LofiBar[]): { starts: number[]; total: number } {
  const starts: number[] = [];
  let at = 0;
  for (const b of bars) { starts.push(at); at += lofiBarSeconds(b.tune); }
  return { starts, total: at };
}

/** How long a track lasts at its own tempo (seconds), its last bar included. */
export function trackSeconds(s: MusicState): number {
  return barTimes(composeTrack(s)).total;
}

/** The station settings that play a track exactly as the generator made it (a saved tune, a render). */
export function trackSettings(s: MusicState, startBar = 0, score?: readonly LofiBar[]): LofiSettings {
  return { mood: s.mood, blend: s.blend, drums: s.drums, texture: s.texture, style: fixedStyle(s), startBar, bars: s.bars,
    ...(score ? { score } : { shape: shapeBar(s) }), kit: s.kit, tag: s.tag };
}
