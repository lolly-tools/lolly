// SPDX-License-Identifier: MPL-2.0
/**
 * Cross-genre blend overlay (following the JINGLE_BASE overlay pattern): keeps the
 * primary track's tempo, key, chord progression, harmony, and song arc locked while
 * weaving a secondary electronic genre into Drop 2 switch-ups, pre-drop build teases,
 * and sparse verse/break textures.
 *
 * Pure and DOM-free: every pitched note pulled from the secondary genre is snapped
 * strictly to the primary bar's chord tones inside its safe instrument register, so
 * blended Drop 2 switch-ups always stay in key.
 */
import type { LofiBar, LofiMood, LofiNote, LofiVoice } from './lofi-compose.ts';

/** Electronic moods eligible as primary or secondary blend partners. */
export const BLENDABLE_MOODS: readonly LofiMood[] = [
  'dubstep',
  'brostep',
  'dnb',
  'dnbJump',
  'dnbDark',
  'dnbLiquid',
  'dnbDeep',
  'dnbRave',
  'electro',
  'breakbeat',
  'funkyHouse',
  'ukGarage',
  'sherbert',
  'acid',
  'synthwave',
  'nudisco',
  'lofiHouse',
  'jungle',
];

const BLENDABLE_SET = new Set<string>(BLENDABLE_MOODS);

export function isBlendableMood(mood: string): mood is LofiMood {
  return BLENDABLE_SET.has(mood);
}

/** Curated musical pairings surfaced first when suggesting a cross-genre blend. */
export const BLEND_PAIRINGS: Partial<Record<LofiMood, readonly LofiMood[]>> = {
  dubstep: ['brostep', 'dnb', 'electro', 'ukGarage'],
  brostep: ['dubstep', 'electro', 'dnb', 'dnbRave'],
  electro: ['dnb', 'brostep', 'dubstep', 'breakbeat'],
  dnb: ['electro', 'breakbeat', 'dubstep', 'dnbDark', 'dnbLiquid'],
  dnbJump: ['brostep', 'dnbDark', 'breakbeat'],
  dnbDark: ['dubstep', 'dnbLiquid', 'electro'],
  dnbLiquid: ['dnbDark', 'ukGarage', 'breakbeat'],
  dnbDeep: ['dubstep', 'ukGarage', 'dnbLiquid'],
  dnbRave: ['breakbeat', 'electro', 'brostep'],
  breakbeat: ['dnb', 'electro', 'ukGarage', 'dubstep'],
  funkyHouse: ['ukGarage', 'electro', 'nudisco'],
  ukGarage: ['funkyHouse', 'dubstep', 'breakbeat'],
};

/** Safe register limits for each pitched voice when snapped into the primary bar's key. */
const RANGE: Partial<Record<LofiVoice, readonly [number, number]>> = {
  bass: [28, 47],
  bwah: [28, 60],
  soar: [40, 60],
  layer: [28, 66],
  keys: [48, 76],
  lead: [64, 84],
  blip: [64, 96],
  phaser: [40, 72],
  vox: [64, 76],
};

const DRUM_VOICES = new Set<LofiVoice>(['kick', 'snare', 'rim', 'hat', 'openHat', 'crash', 'tom', 'perc']);
const CANDY_VOICES = new Set<LofiVoice>(['blip', 'phaser', 'bwah', 'sparkle', 'vox']);

/** Snap a MIDI pitch to the nearest pitch class in `tones`, wrapped into `[lo, hi]`. */
function snapToChord(midi: number, tones: readonly number[], lo: number, hi: number): number {
  if (!tones.length) return midi;
  let best = midi;
  let bestDist = 999;
  for (let oct = -2; oct <= 2; oct++) {
    for (const pc of tones) {
      const cand = pc + (Math.floor(midi / 12) + oct) * 12;
      const dist = Math.abs(cand - midi);
      if (cand >= lo && cand <= hi && dist < bestDist) {
        best = cand;
        bestDist = dist;
      }
    }
  }
  while (best < lo) best += 12;
  while (best > hi) best -= 12;
  return best;
}

/** Tag contiguous drop runs once so Drop 2 (dropRun >= 2) stays distinct without re-scanning per bar. */
function tagDropRuns(bars: readonly LofiBar[]): Array<{ bar: LofiBar; alt: boolean }> {
  let dropRun = 0;
  return bars.map((b, i) => {
    const prev = bars[i - 1];
    if (b.section === 'drop' && prev?.section !== 'drop') dropRun++;
    return { bar: b, alt: b.section === 'drop' && dropRun >= 2 };
  });
}

/** Find a secondary bar from the same section kind, stepping into its later drop run for Drop 2. */
function matchSecondaryBar(
  bar: LofiBar,
  taggedSecondary: readonly { bar: LofiBar; alt: boolean }[],
  secondaryDrops: readonly LofiBar[],
  indexInRun: number,
  isAltDrop: boolean,
): LofiBar | null {
  const sameSection = taggedSecondary
    .filter((x) => x.bar.section === bar.section && (bar.section !== 'drop' || x.alt === isAltDrop))
    .map((x) => x.bar);
  const pool = sameSection.length ? sameSection : secondaryDrops;
  if (!pool.length) return null;
  return pool[indexInRun % pool.length]!;
}

/** Re-voice a secondary note safely into the primary bar's key and safe pitch register. */
function adaptNote(n: LofiNote, chordTones: readonly number[]): LofiNote {
  const bounds = RANGE[n.voice];
  if (!bounds) return { ...n };
  return {
    ...n,
    midi: snapToChord(n.midi, chordTones, bounds[0], bounds[1]),
  };
}

/**
 * Blend `secondaryBars` onto `primaryBars`:
 * - Primary tempo, key, harmony, and song arc remain untouched.
 * - Drop 2 (`bar.alt`) switches up voices to the secondary palette and pulls secondary
 *   drum energy and chord-tone-snapped bass/lead/candy layers.
 * - The last 2 bars of a build before Drop 2 tease the secondary percussion energy.
 * - Verse and break bars subtly weave in sparse secondary hat/texture motion.
 */
export function blendBars(
  primaryBars: readonly LofiBar[],
  secondaryBars: readonly LofiBar[],
  primaryMood: LofiMood,
  blendMood: LofiMood,
): LofiBar[] {
  if (!secondaryBars.length || primaryMood === blendMood) return [...primaryBars];
  const secondaryStyle = secondaryBars[0]!.tune.style;
  const taggedPrimary = tagDropRuns(primaryBars);
  const taggedSecondary = tagDropRuns(secondaryBars);
  const secondaryDrops = secondaryBars.filter((b) => b.section === 'drop');
  const altFlags = taggedPrimary.map((x) => x.alt);
  // Some arrangements fit one long drop. Let the second style answer
  // after the first eight bars when there is room for a full phrase.
  if (!altFlags.includes(true)) {
    const firstDrop = primaryBars.findIndex(b => b.section === 'drop');
    let end = firstDrop;
    while (primaryBars[end]?.section === 'drop') end++;
    if (end - firstDrop >= 16) altFlags.fill(true, firstDrop + 8, end);
  }
  let sectionRun = 0;

  return primaryBars.map((bar, idx) => {
    const prev = primaryBars[idx - 1];
    const isAltDrop = altFlags[idx] ?? false;
    const prevAlt = altFlags[idx - 1] ?? false;
    if (!prev || prev.section !== bar.section || prevAlt !== isAltDrop) sectionRun = 0;
    else sectionRun++;

    const sec = matchSecondaryBar(bar, taggedSecondary, secondaryDrops, sectionRun, isAltDrop);
    if (!sec) return bar;
    const secVoices = {
      keys: sec.voices?.keys ?? secondaryStyle.keys,
      lead: sec.voices?.lead ?? secondaryStyle.lead,
      bass: sec.voices?.bass ?? secondaryStyle.bass,
      snare: sec.voices?.snare ?? secondaryStyle.snare,
      hats: sec.voices?.hats ?? secondaryStyle.hats,
    };

    const nextAltDrop = altFlags.slice(idx + 1, idx + 3).some(Boolean);

    // Drop 2 switch-up: primary harmony + key, secondary palette + drum drive + candy.
    if (isAltDrop) {
      const keepPrimary = bar.notes.filter((n) => n.voice === 'keys' || n.voice === 'soar' || n.voice === 'crash' || n.voice === 'riser' || n.voice === 'tag' || n.voice === 'hey');
      const hasPrimaryDownbeatCrash = keepPrimary.some((n) => n.voice === 'crash' && n.beat < 0.5);
      const fromSecondary = sec.notes
        .filter((n) => !(hasPrimaryDownbeatCrash && n.voice === 'crash' && n.beat < 0.5))
        .filter((n) => DRUM_VOICES.has(n.voice) || n.voice === 'bass' || n.voice === 'lead' || CANDY_VOICES.has(n.voice))
        .map((n) => adaptNote(n, bar.tones));
      const merged: LofiNote[] = [...keepPrimary, ...fromSecondary];
      merged.sort((a, b) => a.beat - b.beat);
      return {
        ...bar,
        voices: {
          ...bar.voices,
          bass: secVoices.bass,
          lead: secVoices.lead,
          snare: secVoices.snare,
          hats: secVoices.hats,
          // Keep primary keys on the bar or subtly borrow secondary keys when non-dubstep.
          ...(primaryMood === 'dubstep' ? {} : { keys: bar.voices?.keys ?? secVoices.keys }),
        },
        notes: merged,
      };
    }

    // Build tease right before Drop 2: blend quiet secondary hat/candy hints.
    if (bar.section === 'build' && nextAltDrop) {
      const tease = sec.notes
        .filter((n) => n.voice === 'hat' || n.voice === 'blip' || n.voice === 'phaser')
        .filter((n) => n.beat < 3.0)
        .map((n) => {
          const adapted = adaptNote(n, bar.tones);
          return { ...adapted, vel: Math.min(1, adapted.vel * 0.72) };
        });
      return tease.length ? { ...bar, notes: [...bar.notes, ...tease] } : bar;
    }

    // Verse & break: weave in subtle secondary crisp hat ticks so both worlds feel unified.
    if ((bar.section === 'verse' || bar.section === 'break') && sectionRun % 2 === 1) {
      const ghosts = sec.notes
        .filter((n) => n.voice === 'hat' && Math.round(n.beat * 4) % 2 === 1)
        .slice(0, 4)
        .map((n) => ({ ...n, vel: Math.min(0.42, n.vel * 0.65) }));
      return ghosts.length ? { ...bar, notes: [...bar.notes, ...ghosts] } : bar;
    }

    return bar;
  });
}
