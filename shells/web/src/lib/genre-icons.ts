// SPDX-License-Identifier: MPL-2.0
/**
 * The music generator's genres as a person picks them (#/music): each genre's title
 * without its station's family ("Ska", not "Lolly Sings · Ska"), the category the picker
 * lists it under (chill, electronic, classic or international), and an icon. Most icons come from the shared set
 * (lib/icons.ts) or the instrument icons (lib/instrument-icons.ts). The few that only the
 * genre picker draws live here, in the same 24-unit stroke style, so a page that never
 * opens the generator never loads them. The shuffle button's crossing arrows are here
 * too. The station names elsewhere (the player, a saved track's file name) keep their
 * family: see lofiStationName.
 */
import type { LofiMood } from '../../../../engine/src/lofi-compose.ts';
import { icon, type IconName } from './icons.ts';
import { musicIconBody, strokeSvg, strokeSvgNode, type InstrumentIcon } from './instrument-icons.ts';
import { GENRE_FAMILIES, LOFI_MOOD_LABEL, LOFI_ONLY_MOODS, genreFamilyOf, flavourLabel, genreCardOf } from './neurospicy-lofi.ts';

/** Glyphs only the generator draws. Lucide (ISC): shuffle, disc-3, headphones,
 *  ice-cream-cone, flower, mountain, radio, speaker, castle, sailboat, tree-palm and clapperboard. Lolly's own: a wrapped sweet, a surfboard,
 *  a tuba, a wave curling over as it breaks on the shore, a folding fan, a lantern and a pair of clapsticks. */
const OWN = {
  shuffle: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-7.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>',
  disc: '<circle cx="12" cy="12" r="10"/><path d="M6 12c0-1.7.7-3.2 1.8-4.2"/><circle cx="12" cy="12" r="2"/><path d="M18 12c0 1.7-.7 3.2-1.8 4.2"/>',
  headphones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
  iceCream: '<path d="m7 11 4.08 10.35a1 1 0 0 0 1.84 0L17 11"/><path d="M17 7A5 5 0 0 0 7 7"/><path d="M17 7a2 2 0 0 1 0 4H7a2 2 0 0 1 0-4"/>',
  flower: '<circle cx="12" cy="12" r="3"/><path d="M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5"/><path d="M12 7.5V9"/><path d="M7.5 12H9"/><path d="M16.5 12H15"/><path d="M12 16.5V15"/><path d="m8 8 1.88 1.88"/><path d="M14.12 9.88 16 8"/><path d="m8 16 1.88-1.88"/><path d="M14.12 14.12 16 16"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  speaker: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M12 6h.01"/><circle cx="12" cy="14" r="4"/><path d="M12 14h.01"/>',
  castle: '<path d="M10 5V3"/><path d="M14 5V3"/><path d="M15 21v-3a3 3 0 0 0-6 0v3"/><path d="M18 3v8"/><path d="M18 5H6"/><path d="M22 11H2"/><path d="M22 9v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9"/><path d="M6 3v8"/>',
  candy: '<circle cx="12" cy="12" r="4.5"/><path d="M7.9 10 3 7v10l4.9-3"/><path d="M16.1 10 21 7v10l-4.9-3"/>',
  surfboard: '<path d="M4 20C4 13 10 5.5 20 4c0 8-7.5 14.5-16 16Z"/><path d="M4 20 20 4"/><path d="m7.5 14.5-2-2"/>',
  sailboat: '<path d="M22 18H2a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4Z"/><path d="M21 14 10 2 3 14h18Z"/><path d="M10 2v16"/>',
  clapsticks: '<path d="M4 21 13 5.5"/><path d="M9.5 21 15.5 7"/><path d="M15 3.2l1.2-1.9"/><path d="M17.6 4.6 19.8 3.4"/><path d="M18.4 7.4h2.4"/>',
  breaker: '<path d="M2 19.5c1.8 0 2.4-1.5 4.2-1.5s2.4 1.5 4.2 1.5 2.4-1.5 4.2-1.5 2.4 1.5 4.2 1.5H22"/><path d="M3 15.5C3 9.2 7.7 4 13.6 4 17.2 4 20 6.4 20 9.5c0 2.5-1.9 4.5-4.4 4.5-2 0-3.4-1.3-3.4-3 0-1.2.9-2.2 2.1-2.2"/>',
  fan: '<path d="M3.5 13.9a9 9 0 0 1 17 0"/><path d="M9.2 16a3 3 0 0 1 5.6 0"/><path d="m3.5 13.9 5.7 2.1"/><path d="m20.5 13.9-5.7 2.1"/><path d="m6.8 9.6 3.5 4.9"/><path d="M12 8v6"/><path d="m17.2 9.6-3.5 4.9"/><circle cx="12" cy="18" r="1"/><path d="M12 19v3"/>',
  lantern: '<path d="M12 2v2"/><path d="M8.5 4h7"/><path d="M8.5 4C5 6 5 15 8.5 18h7c3.5-3 3.5-12 0-14"/><path d="M12 4v14"/><path d="M10 4.4c-1.6 3.5-1.6 9.7 0 13.2"/><path d="M14 4.4c1.6 3.5 1.6 9.7 0 13.2"/><path d="M8.5 18h7"/><path d="M12 18v4"/>',
  clapperboard: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  palm: '<path d="M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1-1 1 1h4"/><path d="M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3l-1-1-1 1h-3"/><path d="M5.89 9.71c-2.15 2.15-2.3 5.47-.35 7.43l4.24-4.25.7-.7.71-.71 2.12-2.12c-1.95-1.96-5.27-1.8-7.42.35"/><path d="M11 15.5c.5 2.5-.17 4.5-1 6.5h4c2-5.5-.5-12-1-14"/>',
  mirrorball: '<path d="M12 2v3"/><circle cx="12" cy="13.5" r="8.5"/><path d="M3.5 13.5h17"/><path d="M5 9h14"/><path d="M5 18h14"/><path d="M12 5c-3 2.6-3 14.4 0 17"/><path d="M12 5c3 2.6 3 14.4 0 17"/>',
  sunset: '<path d="M12 10V3"/><path d="m4.9 10.9 1.4 1.4"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.1 10.9-1.4 1.4"/><path d="M22 22H2"/><path d="m9 6 3 3 3-3"/><path d="M16 18a4 4 0 0 0-8 0"/>',
  tuba: '<path d="M10 2.5h12"/><path d="M11.5 2.5c.8 2.8 2.2 4.4 4 5.2"/><path d="M20.5 2.5c-.8 2.8-2.2 4.4-4 5.2"/><path d="M16 8v3.6"/><ellipse cx="12" cy="16" rx="7" ry="5"/><path d="M8 11.4V8.5"/><path d="M11.5 11V8.5"/><path d="M5 16H2.5"/>',
  // Percussive: a dustbin, a bucket, a hand, a frying pan, a broom, tubes of three lengths and a basketball.
  dustbin: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6 7l1.2 13a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1L18 7"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  bucket: '<path d="M4.5 8h15l-1.6 12a1 1 0 0 1-1 .9H7.1a1 1 0 0 1-1-.9Z"/><path d="M4.5 8a7.5 5 0 0 1 15 0"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.900-6-2.300l-3.600-3.600a2 2 0 0 1 2.800-2.800L7 15"/>',
  fryingPan: '<circle cx="9.5" cy="13.5" r="6.5"/><path d="m14.4 9.200 6.600-6.200"/>',
  broom: '<path d="m13 11 8-8"/><path d="m9.500 8.500 6 6"/><path d="M8.500 9.500C5.500 10.500 3.500 14 3 20c6-.5 9.500-2.500 10.500-5.500"/><path d="m7 17 2-2"/>',
  tubes: '<rect x="4" y="4" width="4" height="16" rx="2"/><rect x="10" y="7" width="4" height="13" rx="2"/><rect x="16" y="10" width="4" height="10" rx="2"/>',
  basketball: '<circle cx="12" cy="12" r="9.5"/><path d="M2.500 12h19"/><path d="M12 2.500v19"/><path d="M5.300 5.300c2.600 3.200 2.600 10.200 0 13.400"/><path d="M18.700 5.300c-2.600 3.200-2.600 10.200 0 13.400"/>',
  // Jingle Bells: a bell, a fir tree, a wrapped present and a snowflake.
  bell: '<path d="M10.3 21a2 2 0 0 0 3.4 0"/><path d="M3.3 15.3A1 1 0 0 0 4 17h16a1 1 0 0 0 .7-1.7C19.4 14 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.4 6-2.7 7.3"/>',
  fir: '<path d="m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z"/><path d="M12 22v-3"/>',
  present: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 11.5 5.5 12 8c.5-2.5 2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  snowflake: '<path d="M12 2v20"/><path d="m4 7 16 10"/><path d="m20 7-16 10"/><path d="m9 4 3 3 3-3"/><path d="m9 20 3-3 3 3"/><path d="m3.5 11 4-1-1-4"/><path d="m20.5 13-4 1 1 4"/><path d="m20.5 11-4-1 1-4"/><path d="m3.5 13 4 1-1 4"/>',
} as const;
type OwnGlyph = keyof typeof OWN;

/** Where a genre's icon comes from: the shared set, the instrument icons, or this file. */
export type GenreGlyph = { set: IconName } | { inst: InstrumentIcon } | { own: OwnGlyph };

/** Each genre's icon: an instrument the genre is known for, or a picture of its world. */
export const GENRE_ICON: Record<LofiMood, GenreGlyph> = {
  sings: { set: 'lollipop' }, sugar: { own: 'candy' }, sherbert: { own: 'iceCream' }, kpop: { set: 'star' },
  straya: { set: 'bird' }, arnhem: { own: 'clapsticks' }, persian: { set: 'chimes' }, guzheng: { own: 'mountain' }, koto: { own: 'flower' },
  kora: { set: 'globe' }, afrobeat: { inst: 'drum' }, amapiano: { inst: 'piano' }, chiptune: { inst: 'gamepad' },
  citypop: { set: 'city' }, funk: { set: 'zap' }, soul: { set: 'heart' }, rnb: { inst: 'micVocal' },
  nudisco: { own: 'disc' }, lofiHouse: { set: 'home' }, hiphop: { own: 'speaker' }, triphop: { own: 'headphones' },
  reggae: { own: 'radio' }, ska: { set: 'grid' }, spanish: { set: 'flame' }, rock: { inst: 'guitar' },
  punk: { set: 'kiki' }, grunge: { set: 'noise' }, stoner: { set: 'bouba' }, metal: { set: 'cloudLightning' },
  country: { set: 'train' }, blues: { set: 'wind' }, jazz: { inst: 'horn' }, swing: { set: 'music' },
  fantasy: { own: 'castle' }, dream: { set: 'cloud' }, shoegaze: { set: 'waves' }, synthwave: { set: 'sunburst' },
  acid: { set: 'flask' }, electro: { set: 'cpu' }, dubstep: { inst: 'audioWaveform' }, brostep: { set: 'hammer' },
  dnb: { set: 'timer' }, warm: { set: 'coffee' }, lateNight: { set: 'moon' }, rainy: { set: 'cloudRain' },
  salsa: { set: 'sparkle' },
  surf: { own: 'surfboard' }, yacht: { own: 'sailboat' },
  botanica: { set: 'leaf' },
  oompa: { own: 'tuba' },
  noosa: { own: 'breaker' }, mandopop: { own: 'fan' }, cpop: { own: 'lantern' },
  breakbeat: { set: 'scissors' }, funkyHouse: { set: 'aperture' }, ukGarage: { set: 'neuroBeat' }, privateSchool: { set: 'graduationCap' },
  jungle: { own: 'palm' },
  trailer: { own: 'clapperboard' },
  italo: { own: 'mirrorball' }, balearic: { own: 'sunset' },
  dnbJump: { set: 'zap' }, dnbDark: { set: 'moon' }, dnbLiquid: { set: 'waves' }, dnbDeep: { inst: 'audioWaveform' }, dnbRave: { set: 'sparkle' },
  meowcore: { inst: 'cat' }, meowGarage: { set: 'neuroBeat' }, meowZoomies: { set: 'zap' }, meowDub: { own: 'speaker' }, meowFunk: { inst: 'guitar' }, meowSwing: { inst: 'piano' }, meowPixel: { inst: 'gamepad' }, meowSnow: { own: 'snowflake' }, meowNap: { set: 'moon' }, meowBounce: { inst: 'cat' },
  jingle: { own: 'bell' }, jingleCarol: { own: 'fir' }, jingleFireside: { set: 'flame' }, jingleWall: { set: 'star' }, jinglePop: { own: 'present' }, jingleRock: { inst: 'guitar' }, jingleNutcracker: { set: 'sparkle' }, jingleMarket: { own: 'tuba' }, jingleSnow: { own: 'snowflake' },
  percussive: { own: 'dustbin' }, percBuckets: { own: 'bucket' }, percBody: { own: 'hand' }, percKitchen: { own: 'fryingPan' }, percBrooms: { own: 'broom' }, percPipes: { own: 'tubes' }, percWorkshop: { set: 'hammer' }, percCourt: { own: 'basketball' }, percOffice: { set: 'coffee' },
  lofiFocus: { set: 'timer' }, lofiDrift: { set: 'cloud' }, lofiSoul: { set: 'heart' }, lofiFunk: { set: 'zap' }, lofiJazz: { inst: 'piano' }, lofiZen: { own: 'flower' }, lofiCinema: { own: 'clapperboard' },
};

/** The shapes of a genre's icon, inside its `<svg>`. */
function genreIconBody(mood: LofiMood): string {
  const g = GENRE_ICON[mood];
  if ('set' in g) return /^<svg[^>]*>([\s\S]*)<\/svg>$/.exec(icon(g.set))?.[1] ?? '';
  if ('inst' in g) return musicIconBody(g.inst);
  return OWN[g.own];
}
/** A genre's icon as `<svg>` markup, for markup written once (the picker's cards). */
export const genreIconSvg = (mood: LofiMood, size: number): string => strokeSvg(genreIconBody(mood), size);
/** A genre's icon as an element, for a control that changes its icon (the genre button). */
export const genreIconNode = (mood: LofiMood, size: number): SVGSVGElement => strokeSvgNode(genreIconBody(mood), size);

/** The shuffle button's crossing arrows. */
export const shuffleIconSvg = (size: number): string => strokeSvg(OWN.shuffle, size);

/** A genre's title in the picker: the style alone, the station's family left to the group heading. */
export const genreTitle = (mood: LofiMood): string => (mood === 'sings' ? 'Lolly Sings' : LOFI_MOOD_LABEL[mood]);

/** The picker's groups, in the order it shows them (Andy, 2026-11-14). */
export const GENRE_CATEGORIES = ['chill', 'rock', 'soul', 'club', 'bass', 'world'] as const;
export type GenreCategory = typeof GENRE_CATEGORIES[number];

/** The genres in each group: the Lofi stations and the calm styles; guitar bands and
 *  roots (ska with them: Andy, 2026-11-14); the soul, jazz and groove styles; dance music for a club; the bass-heavy and
 *  synth styles; and the styles of one tradition or place. */
const GROUP_MOODS: Record<GenreCategory, readonly LofiMood[]> = {
  chill: ['warm', 'lateNight', 'rainy', 'lofiHouse', 'balearic', 'triphop', 'dream', 'citypop', 'sings', 'fantasy', 'botanica', 'noosa'],
  rock: ['rock', 'punk', 'grunge', 'stoner', 'metal', 'shoegaze', 'surf', 'country', 'ska'],
  soul: ['blues', 'jazz', 'swing', 'soul', 'funk', 'rnb', 'hiphop', 'yacht', 'reggae'],
  club: ['italo', 'nudisco', 'funkyHouse', 'ukGarage', 'breakbeat', 'dnb', 'jungle', 'electro', 'meowcore', 'privateSchool'],
  bass: ['dubstep', 'brostep', 'sugar', 'sherbert', 'synthwave', 'chiptune', 'acid', 'trailer'],
  world: ['persian', 'guzheng', 'koto', 'kora', 'afrobeat', 'amapiano', 'spanish', 'straya', 'arnhem', 'kpop', 'salsa', 'oompa', 'mandopop', 'cpop', 'jingle', 'percussive'],
};

/**
 * Lofi and drum and bass are each one genre with flavours (Andy, 2026-11-21;
 * lib/neurospicy-lofi.ts GENRE_FAMILIES). The picker shows one card for a family (its
 * first flavour, the one a newcomer starts on) and the chips under the genre button move
 * between the flavours. Each flavour keeps its own id, so an old link or saved tune still
 * plays the flavour it was made with.
 */
export const LOFI_FAMILY: readonly LofiMood[] = LOFI_ONLY_MOODS;
export const LOFI_CARD: LofiMood = LOFI_ONLY_MOODS[0]!;
/** Whether `mood` is a flavour of a genre that has flavours. */
export const isFlavour = (mood: LofiMood): boolean => genreFamilyOf(mood) !== undefined;
/** A genre's card in the picker: its family's one card for any flavour, otherwise the genre itself. */
export const genreCard = (mood: LofiMood): LofiMood => genreCardOf(mood);
/** A card's title: the family's for a family's card ("Lofi", "D&B"), otherwise the genre's. */
export const cardTitle = (card: LofiMood): string => (genreFamilyOf(card)?.moods[0] === card ? genreFamilyOf(card)!.title : genreTitle(card));
/** A genre's full title where a flavour should read as its genre first: "Lofi · Late night", "D&B · Dark". */
export function fullTitle(mood: LofiMood, blend?: LofiMood): string {
  const family = genreFamilyOf(mood);
  const title = family ? `${family.title} · ${flavourLabel(mood)}` : genreTitle(mood);
  return blend ? `${title} × ${fullTitle(blend)}` : title;
}

/** Which group each genre is listed under (a flavour with its genre's first flavour). */
export const GENRE_CATEGORY = Object.fromEntries([
  ...GENRE_CATEGORIES.flatMap(id => GROUP_MOODS[id].map(mood => [mood, id] as const)),
  ...GENRE_FAMILIES.flatMap(f => f.moods.map(mood => [mood, GENRE_CATEGORIES.find(id => GROUP_MOODS[id].includes(f.moods[0]!))!] as const)),
]) as Record<LofiMood, GenreCategory>;

/**
 * Every genre with a page of its own (/info/music/), by group, A to Z by title. The seven
 * newer Lofi flavours are not here: they are flavours of Lofi, reached from its chips.
 */
export const GENRE_GROUPS: ReadonlyArray<{ id: GenreCategory; moods: readonly LofiMood[] }> = GENRE_CATEGORIES.map(id => ({
  id,
  moods: [...GROUP_MOODS[id]].sort((a, b) => genreTitle(a).localeCompare(genreTitle(b), 'en', { sensitivity: 'base' })),
}));

/** The picker's cards, by group, A to Z by title: the genres, with Lofi's flavours as one card. */
export const PICKER_GROUPS: ReadonlyArray<{ id: GenreCategory; moods: readonly LofiMood[] }> = GENRE_CATEGORIES.map(id => ({
  id,
  moods: [...new Set(GROUP_MOODS[id].map(genreCard))].sort((a, b) => cardTitle(a).localeCompare(cardTitle(b), 'en', { sensitivity: 'base' })),
}));
