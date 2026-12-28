// SPDX-License-Identifier: MPL-2.0
/** MeowCore borrows the band's groove and gives the notes to a family of cats. */
import type { LofiBar, LofiNote, LofiStyle } from './lofi-compose.ts';

/** The sung Lolly and Meowee tags share the same held vowel and release. */
export const SUNG_TAG_SECONDS = 0.95;

export const MEOW_FLAVOURS = ['meowGarage', 'meowZoomies', 'meowDub', 'meowFunk', 'meowSwing', 'meowPixel', 'meowSnow', 'meowNap', 'meowBounce'] as const;
export const MEOW_MOODS = ['meowcore', ...MEOW_FLAVOURS] as const;
export type MeowMood = typeof MEOW_MOODS[number];
export const isMeow = (mood: string): mood is MeowMood => (MEOW_MOODS as readonly string[]).includes(mood);
export const MEOW_BASE = {
  meowcore: 'electro', meowGarage: 'ukGarage', meowZoomies: 'dnbLiquid', meowDub: 'dubstep',
  meowFunk: 'funk', meowSwing: 'swing', meowPixel: 'chiptune', meowSnow: 'citypop', meowNap: 'dream', meowBounce: 'funkyHouse',
} as const satisfies Record<MeowMood, string>;

export const CAT_LEADS = ['kitten', 'meow', 'catTrill'] as const;
export type CatLead = typeof CAT_LEADS[number];
export const isCatLead = (lead: string): lead is CatLead => (CAT_LEADS as readonly string[]).includes(lead);
export const CAT_CALLS = ['mrrp', 'chatter', 'hiss', 'reply'] as const;
export type CatCall = typeof CAT_CALLS[number];

interface Cast {
  first: CatLead;
  second: CatLead;
  keys: 'catChoir' | 'catPluck';
  bass: 'purr' | 'tomcat';
  /** First two calls alternate. The third is the fill at the end of eight bars. */
  calls: [CatCall, CatCall, CatCall];
  off: number;
}

export const CAST: Record<MeowMood, Cast> = {
  meowcore: { first: 'kitten', second: 'meow', keys: 'catChoir', bass: 'purr', calls: ['mrrp', 'reply', 'chatter'], off: 0.5 },
  meowGarage: { first: 'catTrill', second: 'kitten', keys: 'catPluck', bass: 'purr', calls: ['chatter', 'mrrp', 'hiss'], off: 0.61 },
  meowZoomies: { first: 'kitten', second: 'catTrill', keys: 'catChoir', bass: 'tomcat', calls: ['chatter', 'reply', 'mrrp'], off: 0.5 },
  meowDub: { first: 'meow', second: 'kitten', keys: 'catPluck', bass: 'tomcat', calls: ['hiss', 'reply', 'mrrp'], off: 0.5 },
  meowFunk: { first: 'catTrill', second: 'meow', keys: 'catPluck', bass: 'tomcat', calls: ['reply', 'chatter', 'hiss'], off: 0.5 },
  meowSwing: { first: 'meow', second: 'catTrill', keys: 'catPluck', bass: 'purr', calls: ['mrrp', 'reply', 'chatter'], off: 0.67 },
  meowPixel: { first: 'catTrill', second: 'kitten', keys: 'catPluck', bass: 'tomcat', calls: ['chatter', 'mrrp', 'chatter'], off: 0.5 },
  meowSnow: { first: 'kitten', second: 'meow', keys: 'catChoir', bass: 'purr', calls: ['mrrp', 'reply', 'mrrp'], off: 0.5 },
  meowBounce: { first: 'kitten', second: 'catTrill', keys: 'catPluck', bass: 'purr', calls: ['mrrp', 'chatter', 'reply'], off: 0.5 },
  meowNap: { first: 'meow', second: 'kitten', keys: 'catChoir', bass: 'purr', calls: ['reply', 'mrrp', 'reply'], off: 0.5 },
};

const above = (pc: number, low: number): number => low + (pc - low + 120) % 12;

/** A two-bar question, anchored to the changing chords. The big cat answers the
 * kitten on the same pitch classes. Leave room for the little chirp at the end. */
function question(bar: LofiBar, reply: boolean, off: number, quiet: boolean): LofiNote[] {
  const [root = 0, third = root, fifth = root] = bar.tones;
  const pitches = reply ? [fifth, third, root] : [root, third, fifth];
  const beats = reply ? [0, 1 + off, 2] : [0, off, 1 + off];
  const home = above(root, 64);
  return pitches.map((pc, j) => ({
    voice: 'lead', midi: home + (pc - root + 12) % 12, beat: beats[j]!,
    dur: (beats[j + 1] ?? (reply ? 3.27 : 3.88)) - beats[j]! - 0.012,
    vel: (quiet ? 0.43 : 0.57) * [1, 0.83, 0.94][j]!,
  }));
}

/** Keep instrument overrides, the band's phrasing and all the pre-drop rests.
 * Only the cat parts move. A separate voice lets the listener mute the calls. */
export function meowScore(bars: LofiBar[], mood: MeowMood, fixed: Partial<LofiStyle>, tag: number, sleigh: number): LofiBar[] {
  const cast = CAST[mood];
  const soft = cast.keys === 'catChoir' ? 'catPluck' : 'catChoir';
  const sleepy = mood === 'meowNap';
  const lead = fixed.lead ?? cast.first;
  const keys = fixed.keys ?? cast.keys;
  const bass = fixed.bass ?? cast.bass;
  for (const tune of new Set(bars.map(b => b.tune))) {
    tune.mood = mood;
    tune.style = { ...tune.style, lead, keys, bass };
  }
  let drop = 0, i = 0;
  for (const [index, bar] of bars.entries()) {
    const s = bar.section;
    if (s === 'rest') continue;
    i = bars[index - 1]?.section === s ? i + 1 : 0;
    if (s === 'drop' && !i) drop++;
    const quiet = s === 'break' || s === 'intro' || s === 'outro';
    // A puppy answers only on the last beat of selected phrases. Give the
    // kitten two beats to ask, with a little silence between the two voices.
    const duet = mood === 'meowBounce';
    const answer = duet && !bar.breath && (index === 1 || (s === 'verse' && i === 3)
      || (s === 'drop' && i % 8 === 7) || (s === 'break' && i % 4 === 1) || (s === 'outro' && i === 1));
    const trade = s === 'break' && i % 4 < 2;
    const chase = duet && i % 8 === 3 && (s === 'intro' || s === 'drop') && !bar.notes.some(n => n.voice === 'lead');
    const solo = chase || answer || trade || (s === 'drop' && i % 8 === 0 && !bar.notes.some(n => n.voice === 'lead'));
    // A trill cues the puppy at the end of the second chorus.
    const switchLead = drop > 1 && (!duet || (s === 'drop' && i % 8 >= 6));
    const singer = fixed.lead ?? (trade && !duet ? i % 2 ? 'meow' : 'kitten' : switchLead ? cast.second : cast.first);
    bar.voices = {
      ...bar.voices, double: undefined, over: undefined, lead: singer,
      keys: fixed.keys ?? (s === 'outro' || s === 'break' ? 'catChoir' : quiet ? soft : cast.keys),
      bass: fixed.bass ?? (s === 'verse' && !sleepy ? 'purr' : cast.bass),
    };
    bar.notes = bar.notes.filter(n => n.voice !== 'hey' && n.voice !== 'vox' && n.voice !== 'layer' && n.voice !== 'bwah' && n.voice !== 'didge');
    if (solo && isCatLead(singer)) {
      bar.notes = bar.notes.filter(n => n.voice !== 'lead');
      const reply = answer ? (s === 'intro' || s === 'outro' || i % 16 > 7) : i % 2 === 1;
      const phrase = question(bar, reply, cast.off, quiet);
      if (chase) for (const n of phrase) {
        n.beat = 0.5 + 0.71 * n.beat;
        n.dur *= 0.52;
      }
      bar.notes.push(...phrase);
      if (!bar.layers.includes('lead')) bar.layers = [...bar.layers, 'lead'];
    }
    if (answer) {
      if (isCatLead(singer)) {
        for (const n of bar.notes) if (n.voice === 'lead') {
          n.beat *= 0.66;
          n.dur *= 0.66;
        }
      }
      bar.notes.push({ voice: 'ruff', beat: 3, dur: 0.96, midi: above(bar.tones[0] ?? 0, 64), vel: 0.63 });
    }
    // The band gets a turn. A quiet verse has space after each line, and
    // the lullaby settles on the first two notes, then takes a bar to breathe.
    let line = bar.notes.filter(n => n.voice === 'lead').sort((a, b) => a.beat - b.beat);
    if (isCatLead(singer) && !solo && s !== 'build') {
      const rest = sleepy ? i % 4 === 3 : s === 'drop' && i % 8 === 7;
      const limit = rest ? 0 : sleepy ? 2 : s === 'verse' && i % 2 ? 2 : line.length;
      const omitted = new Set(line.slice(limit));
      if (omitted.size && bar.notes.some(n => n.voice !== 'lead')) {
        bar.notes = bar.notes.filter(n => !omitted.has(n));
        line = line.slice(0, limit);
      }
      if (sleepy && limit) {
        for (const [j, n] of line.slice(0, limit).entries()) {
          // A passing note moved onto a strong beat needs a chord tone.
          if (!bar.tones.includes(n.midi % 12)) {
            n.midi = bar.tones.map(pc => above(pc, Math.max(64, Math.min(73, n.midi - 6))))
              .sort((a, b) => Math.abs(a - n.midi) - Math.abs(b - n.midi))[0] ?? n.midi;
          }
          n.beat = j * 2;
          n.dur = j ? 1.52 : 1.98;
          n.vel *= 0.69;
        }
      }
    }
    // A moving vowel carries between pitches. Only the last pitch gets
    // the falling tail, so a run is sung as one call.
    if (isCatLead(singer)) for (const [j, n] of line.entries()) {
      const next = line[j + 1];
      if (next && !next.answer && !n.answer && next.beat > n.beat && next.beat - n.beat - n.dur < 0.084) n.carry = true;
    }
    const tonic = above(bar.tones[0] ?? 0, 55);
    if (sleepy) {
      for (const n of bar.notes) {
        if (n.voice === 'kick' || n.voice === 'snare' || n.voice === 'crash' || n.voice === 'riser') n.vel *= 0.43;
        if (n.voice === 'bass') n.vel *= 0.76;
      }
    }
    if (index === 0) {
      // Leave the full vowel clear even over a fast breakbeat.
      const dur = SUNG_TAG_SECONDS * bar.tune.bpm / 60;
      bar.notes = bar.notes.filter(n => n.voice !== 'lead' || n.beat >= dur);
      bar.notes.push({ voice: 'tag', mod: tag, midi: tonic, beat: 0, dur, vel: sleepy ? 0.49 : 0.71 });
    }
    if (mood === 'meowSnow' && (s === 'drop' || s === 'verse' || s === 'intro')) {
      const stride = s === 'drop' ? 0.5 : 1;
      for (let beat = 0; beat < 4; beat += stride) {
        bar.notes.push({ voice: 'perc', mod: sleigh, midi: beat % 2 ? 1 : 2, beat, dur: 0.2, vel: beat % 1 ? 0.21 : 0.42 });
      }
    }
    if (!answer && !bar.breath && s !== 'build' && (index === 1 || (i % (sleepy ? 8 : 4) === 3) || (trade && i % 2))) {
      const kind = index === 1 ? 'mrrp' : trade ? 'reply' : cast.calls[i % 8 === 7 ? 2 : (drop + (bar.tune.seed & 1)) % 2]!;
      const beat = kind === 'hiss' ? 3 : 3 + cast.off;
      if (!bar.notes.some(n => n.voice === 'lead' && n.beat > beat - 0.23)) {
        bar.notes.push({ voice: 'cat', midi: above(bar.tones[2] ?? tonic, 65), mod: CAT_CALLS.indexOf(kind), beat, dur: 4 - beat, vel: sleepy ? 0.25 : 0.42 });
      }
    }
    bar.notes.sort((a, b) => a.beat - b.beat);
  }
  return bars;
}
