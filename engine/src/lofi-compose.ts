// SPDX-License-Identifier: MPL-2.0
/**
 * Lofi composition: the seeded, endless stream of bars behind the Neurospicy player's
 * Lofi station. Pure and deterministic (no Web Audio, no DOM, no Date, no Math.random;
 * the PRNG is seeded), so one seed gives the same music in the live player, in an
 * offline render for a video music bed, and in any shell that can play notes.
 *
 * It writes NOTES, not sound: each bar is a list of { voice, beat, dur, midi, vel }
 * events for the shell's instruments (shells/web/src/lib/lofi-voices.ts) to play, and
 * each tune carries a STYLE that tells the shell which instruments, drum tuning and
 * signal-chain colour to use. Swing, laid-back timing and velocity variation are already
 * in the beats and velocities here, so a render never needs its own randomness.
 *
 * What makes one tune sound unlike the last is mostly not its key. So each seed picks a
 * whole style: the keys (a Rhodes, a felt piano, a Wurlitzer, a soft pluck), the lead
 * (vibes, flute, kalimba, a harp, an acoustic guitar, bells, or none), the bass, the
 * drum kit and its tuning, the groove (boom-bap, half-time, shuffle, lazy, sparse), how
 * often the chords change, how busy the keys are, and how much tape wobble and room it
 * gets. The mood leans those choices without fixing them. Each tune also builds its own running
 * order (see arrange): how it opens, which instrument takes the front when, and how it
 * ends, so a tune can start on the hats alone or the whole kit as well as the keys.
 *
 * The harmony is the jazz-derived vocabulary lofi leans on: major and minor ninths,
 * dominant thirteenths and altered dominants, voiced without the root (the bass has
 * it) and voice-led so each chord moves as little as possible from the last, with the
 * occasional substitution so a progression is not always played the same way.
 * Melodies are a two-bar motif and its answer, drawn from the key's pentatonic scale
 * and pulled onto a chord tone on the strong beats, so the lead never fights the keys.
 * No voices: nothing here sings or speaks.
 *
 * The dance genres of the Lolly Sings family (sugar, dubstep, brostep and drum and bass)
 * are written by their own path, composeDanceTune, so adding them changed no Lofi or
 * Lolly Sings tune. They share the harmony and melody helpers but have their own
 * running order (intro, build, drop, breakdown, a second build and drop, outro), their
 * own grooves, and bass lines with movement: a wobble whose filter swings at a rate set
 * per note, a growl, a reese, a slap bass with popped octaves.
 */
import { mulberry32 } from './zzfx-compose.ts';
import { arrangeClub, clubDrums, clubFigures, clubKeys, clubPlan, clubStabs, isClubMood, topLoopBar, topLoopOf, CLUB_MOODS, type ClubMood } from './lofi-club.ts';
import { composeSalsa, salsaSectionName, SALSA_PERCUSSION } from './lofi-salsa.ts';
import { composeBotanica, type BotanicaKit } from './lofi-botanica.ts';
import { composeNoosa, noosaSectionName, type NoosaKit } from './lofi-noosa.ts';
import { composeOompa, oompaSectionName } from './lofi-oompa.ts';
import { composeTrailer, trailerSectionName } from './lofi-trailer.ts';
import { CAST, CAT_LEADS, isCatLead, isMeow, MEOW_BASE, MEOW_FLAVOURS, MEOW_MOODS, meowScore, type MeowMood } from './lofi-meow.ts';
import { isPercussive, percussiveCast, FOUND_PERCUSSION, PERCUSSIVE_BASE, PERCUSSIVE_FLAVOURS, type PercussiveMood } from './lofi-percussive.ts';
import { isJingle, jingleTrimmings, JINGLE_BASE, JINGLE_FLAVOURS, JINGLE_PERCUSSION, JINGLE_PITCHED, type JingleMood } from './lofi-jingle.ts';
import { composeCpop, cpopSectionName } from './lofi-cpop.ts';
import { dnbKitBar, dnbKitPlan, isBreakNote } from './lofi-breaks.ts';
import { futureBuildEnd, futureDropBar, futurePlan } from './lofi-future.ts';
import { cameoOf, didgeBass, didgeCameo, didgeLead, didgeMid, didgeridooPitch, gateToots, strayaBirds, strayaOf, strayaParts, withMagpies, yidakiPitch, DIDGE_AND_DRONE, DIDGE_CAMEO, DIDGE_ONLY } from './lofi-straya.ts';
import { withConsoleFx } from './lofi-console.ts';
import { withScratches } from './lofi-scratch.ts';
import { arnhemBar, arnhemOf, ARNHEM_LEAN, ARNHEM_SHOUTS } from './lofi-arnhem.ts';
import { chopDrums, chopsOf } from './lofi-break-chop.ts';
import { arrangeJungle, jungleFigures, jungleHold, jungleKeys, jungleMoments, jungleOf, jungleStabs } from './lofi-jungle.ts';
import { composeHookBar, electronicHookPlan, electronicParts, lockBassToPocket, phraseElectronic, usesElectroHooks } from './lofi-hooks.ts';
import { blendBars, isBlendableMood } from './lofi-blend.ts';

/** The dance genres in the Lolly Sings family, written by composeDanceTune. */
export type DanceMood = 'sugar' | 'sherbert' | 'persian' | 'guzheng' | 'koto' | 'kora' | 'afrobeat' | 'amapiano' | 'chiptune' | 'citypop' | 'funk' | 'soul' | 'nudisco' | 'hiphop' | 'triphop' | 'reggae' | 'spanish' | 'rock' | 'metal' | 'country' | 'blues' | 'jazz' | 'swing' | 'straya' | 'arnhem' | 'fantasy' | 'dream' | 'kpop' | 'synthwave' | 'acid' | 'electro' | 'dubstep' | 'brostep' | 'dnb' | 'ska' | 'punk' | 'rnb' | 'grunge' | 'stoner' | 'shoegaze' | 'lofiHouse' | 'salsa' | 'surf' | 'yacht' | 'botanica' | 'oompa' | 'noosa' | 'mandopop' | 'cpop' | ClubMood | 'jungle' | 'trailer' | 'italo' | 'balearic' | DnbFlavour | JingleMood | PercussiveMood | MeowMood;
type BandMood = Exclude<DanceMood, MeowMood>;
/** The three Lofi moods, Lolly Sings (the melody-first genre, see LEAN.sings) and its dance genres. */
/**
 * Drum and bass's flavours (Andy, 2026-11-21: "dnb should have bouncy dark soaring etc"),
 * beside `dnb` itself, the rolling one. Each composes the way drum and bass does (its
 * breaks, its kit, its bass stack: every rule that asks `isDnb`), with its own leanings:
 * jump-up's bouncing stabs, a dark and driven one, liquid's soaring chords and voices, a
 * deep one led by its sub, and a rave one of piano stabs and chopped voices.
 */
export const DNB_FLAVOURS = ['dnbJump', 'dnbDark', 'dnbLiquid', 'dnbDeep', 'dnbRave'] as const;
export type DnbFlavour = typeof DNB_FLAVOURS[number];
/** Whether `mood` is drum and bass, in any flavour. */
export const isDnb = (mood: string): boolean => mood === 'dnb' || (DNB_FLAVOURS as readonly string[]).includes(mood);
/** The Lofi flavours added on 2026-11-21, composed the way Warm, Late night and Rainy are. */
export const LOFI_FLAVOURS = ['lofiFocus', 'lofiDrift', 'lofiSoul', 'lofiFunk', 'lofiJazz', 'lofiZen', 'lofiCinema'] as const;
export type LofiFlavour = typeof LOFI_FLAVOURS[number];
/** The flavours that are reached from a genre's chips and have no card or page of their own. */
export const GENRE_FLAVOURS: readonly string[] = [...LOFI_FLAVOURS, ...DNB_FLAVOURS, ...JINGLE_FLAVOURS, ...PERCUSSIVE_FLAVOURS, ...MEOW_FLAVOURS];
export type LofiMood = 'warm' | 'lateNight' | 'rainy' | 'sings' | LofiFlavour | DanceMood;
export const LOFI_MOODS: readonly LofiMood[] = ['warm', 'lateNight', 'rainy', 'sings', 'sugar', 'sherbert', 'persian', 'guzheng', 'koto', 'kora', 'afrobeat', 'amapiano', 'chiptune', 'citypop', 'funk', 'soul', 'nudisco', 'hiphop', 'triphop', 'reggae', 'spanish', 'rock', 'metal', 'country', 'blues', 'jazz', 'swing', 'straya', 'fantasy', 'dream', 'kpop', 'synthwave', 'acid', 'electro', 'dubstep', 'brostep', 'dnb', 'ska', 'punk', 'rnb', 'grunge', 'stoner', 'shoegaze', 'lofiHouse', 'salsa', 'surf', 'yacht', 'botanica', 'arnhem', 'oompa', 'mandopop', 'cpop', ...CLUB_MOODS, 'noosa', 'jungle', 'trailer', 'italo', 'balearic', ...DNB_FLAVOURS, ...LOFI_FLAVOURS, 'jingle', ...JINGLE_FLAVOURS, 'percussive', ...PERCUSSIVE_FLAVOURS, ...MEOW_MOODS];
export const DANCE_MOODS: readonly DanceMood[] = ['sugar', 'sherbert', 'persian', 'guzheng', 'koto', 'kora', 'afrobeat', 'amapiano', 'chiptune', 'citypop', 'funk', 'soul', 'nudisco', 'hiphop', 'triphop', 'reggae', 'spanish', 'rock', 'metal', 'country', 'blues', 'jazz', 'swing', 'straya', 'fantasy', 'dream', 'kpop', 'synthwave', 'acid', 'electro', 'dubstep', 'brostep', 'dnb', 'ska', 'punk', 'rnb', 'grunge', 'stoner', 'shoegaze', 'lofiHouse', 'salsa', 'surf', 'yacht', 'botanica', 'arnhem', 'oompa', 'mandopop', 'cpop', ...CLUB_MOODS, 'noosa', 'jungle', 'trailer', 'italo', 'balearic', ...DNB_FLAVOURS, 'jingle', ...JINGLE_FLAVOURS, 'percussive', ...PERCUSSIVE_FLAVOURS, ...MEOW_MOODS];
/** Whether `mood` is one of the dance genres. */
export function isDanceMood(mood: LofiMood): mood is DanceMood { return (DANCE_MOODS as readonly string[]).includes(mood); }

/** `riser` (a build's noise sweep), `crash` (a cymbal and a low boom on a drop), `coin`
 *  (a bright two-note ding) and `magpie` (a magpie's warble, Lolly's bird, for sugar) are
 *  effects, written by the dance genres only. A magpie's `mod` seeds its song. `hey` is a
 *  synthesised shout (no recording, no words), for sugar and reggae. `soar` is a wide bass
 *  layer an octave above the bass, held across a drop's chords and climbing through a build
 *  (`mod` 1), for dubstep, brostep and drum and bass. `sparkle` (sherbert) is an old
 *  console's chord on one channel: the root, third and fifth taking turns many times a
 *  second, its `mod` the third (3 minor, 4 major). `game` (sherbert) is a console's sound
 *  effect, its `mod` one of LOFI_GAME_SOUNDS (plus 16 in a minor key). A `hey` note's
 *  `mod` picks the shout (LOFI_SHOUTS; none is a "hey"). The bass genres add `bwah`, a
 *  bass shot (its `mod` one of LOFI_BASS_SHOTS, plus 4 for each swing a beat of the
 *  throaty ones), `phaser`, a sweep through a phaser (`mod` 0 rises, 1 falls, 2 a quick
 *  zip), and `blip`, a short electronic bleep (`mod` 0 up, 1 down, 2 a pair). Botanica adds
 *  `nature` (a place's wind, leaves, water, rain, insects and birds, and twigs and droplets as
 *  percussion), `grain` (a granular pad cut from one of Lolly's own instruments) and `glitch`
 *  (a stutter, crush, freeze, reverse, tape stop or repeat), their `mod`s read by
 *  lofi-botanica.ts's readNature, readGrain and readGlitch. Straya adds `didge`, its didgeridoo's
 *  rhythm and its solo over the band (lofi-straya.ts says what a note's `mod` holds), and its
 *  birds' `mod`s say which are featured and how many sing (lofi-straya.ts readBird). `fm` (sugar,
 *  chiptune and sherbert, and now and then K-pop and synthwave) is a 16-bit console's FM effect:
 *  a spin, a shot or the moment before a drop, its `mod` read by lofi-console.ts readFm. Noosacore
 *  adds `wave`, the sea on a sandy shore, a wave breaking or the shore's roar (lofi-waves-notes.ts
 *  says what a note's `mod` holds), which any style plays when a person turns the waves on. Mandopop
 *  and C-Pop add `pad`, a second keys instrument holding chords under the keys (lofi-cpop.ts). `siren`
 *  (jungle) is a dub siren, a synth's pitch swept by its own oscillator, its `mod` one of lofi-jungle.ts JUNGLE_SIRENS. The coast's
 *  birds are `whipbird` (a pair's whistle, crack and answer) and `lorikeet` (screeches, a feeding
 *  flock, a flock flying over), whose `mod`s lofi-coast-birds.ts reads. `scratch` is a DJ's scratch on one of
 *  Lolly's own sounds (hip-hop, R&B, breakbeat, jungle, trip-hop, and rarely funk, nu-disco and UK garage), its
 *  `mod` read by lofi-scratch.ts readScratch. */
export type LofiVoice = 'ruff' | 'cat' | 'keys' | 'bass' | 'lead' | 'kick' | 'snare' | 'rim' | 'hat' | 'openHat' | 'crash' | 'tom' | 'perc' | 'riser' | 'coin' | 'magpie' | 'kookaburra' | 'hey' | 'soar' | 'sparkle' | 'game' | 'bwah' | 'phaser' | 'blip' | 'tag' | 'layer' | 'fill' | 'nature' | 'grain' | 'glitch' | 'didge' | 'fm' | 'wave' | 'pad' | 'siren' | 'whipbird' | 'lorikeet' | 'scratch' | 'impact' | 'braam' | 'subdrop' | 'vox';
export const LOFI_DRUM_VOICES: readonly LofiVoice[] = ['kick', 'snare', 'rim', 'hat', 'openHat', 'crash', 'tom', 'perc'];
/** The percussion a `perc` note plays, by its `mod`: an egg shaker, a tambourine, congas (pitched by `midi`), a cowbell, clapsticks;
 *  and the world styles' hand drums and bells, whose `midi` is the stroke: the tombak (1 tom, 2 bak, 3 a snapped
 *  pelang, 4 a finger roll) and the daf (1 its boom, 2 a slap, 3 its rings shaken); the woodblock (1 high, 2 low), the
 *  tanggu (1 centre, 2 rim) and a small gong; the taiko (1 don, 2 ka on the rim) and the kotsuzumi (1 pon, 2 ta, 3 a
 *  high pon); the djembe (1 bass, 2 tone, 3 slap) and the dunun (1 open, 2 muffled, its bell struck with every
 *  stroke); the shekere (1 its beads, 2 a slap on the gourd's base); the agogo (1 low bell, 2 high); and the talking
 *  drum, whose `midi` is 50 plus how far its pitch bends, in semitones. Then salsa's (lib/lofi-salsa.ts says each
 *  `midi`): the congas (quinto, conga and tumba, each stroke), the bongos, the timbales, the bongo bell, the mambo
 *  bell, the clave and the güiro. Then Arnhem Land's bilma, and the season's (lofi-jingle.ts says each `midi`): the
 *  sleigh bells, a tubular bell and the timpani (both pitched by `midi`), castanets and the whip. Then Percussive's
 *  found objects (lofi-percussive.ts FOUND says each `midi`). */
export const LOFI_PERCUSSION = ['shaker', 'tambourine', 'conga', 'cowbell', 'sticks', 'tombak', 'daf', 'woodblock', 'tanggu', 'gong', 'taiko', 'kotsuzumi', 'djembe', 'dunun', 'shekere', 'agogo', 'talking', ...SALSA_PERCUSSION, 'bilma', ...JINGLE_PERCUSSION, ...FOUND_PERCUSSION] as const;
/** Whether a note is percussion that carries a pitch a change of key moves (a tubular bell, a timpani). */
export function isPitchedPerc(note: LofiNote): boolean {
  return note.voice === 'perc' && (JINGLE_PITCHED as readonly string[]).includes(LOFI_PERCUSSION[note.mod ?? 0]!);
}
type Percussion = typeof LOFI_PERCUSSION[number];
/** The sound effect a `game` note plays, by its `mod`: a jump (a sweep up), a power-up (a
 *  quick run up the key's chord), a power-down (a falling zap), a bonus (a trill climbing),
 *  a bounce (a spring's boing), a blip (a menu's two quick notes), a laser (a falling pew)
 *  and a warp (sliding down and up and down). 16 more plays it in a minor key. */
export const LOFI_GAME_SOUNDS = ['jump', 'powerup', 'powerdown', 'bonus', 'bounce', 'blip', 'laser', 'warp', 'levelup', 'shrink', 'grow', 'oneup', 'gem'] as const;
/**
 * The shouts a `hey` note can call, by its `mod`. Synthesised, never recorded. The first
 * nine are a vowel or two each. From LOFI_SHOUT_PHRASES on they are the band's phrases,
 * "pick it up", "let's go" and "go", said with their consonants by the formant voice
 * (lib/lofi-voice.ts); a phrase's `mod` plus LOFI_SHOUT_CROWD is a few voices shouting it
 * together. The last is Father Christmas's "ho ho ho" (lofi-jingle.ts), laughed by one
 * deep voice, a different one in each tune.
 */
export const LOFI_SHOUTS = ['hey', 'yeah', 'woo', 'oh', 'ayy', 'uh', 'ugh', 'whoa', 'yo', 'pickitup', 'letsgo', 'go', 'hohoho'] as const;
/** The first of the band's phrases in LOFI_SHOUTS. */
export const LOFI_SHOUT_PHRASES = 9;
/** Added to a phrase's `mod`: the crowd shouts the phrase back, not one voice. */
export const LOFI_SHOUT_CROWD = 16;
/**
 * The beat a shouted phrase's syllables keep, in seconds, at `spb` seconds a beat: the
 * division of the beat (a sixteenth, an eighth, a dotted eighth or the beat) nearest the
 * pace the phrase is said at, and no quicker than it can be said. "Pick it up" falls on
 * eighths at ska's tempo; the "let's" of "let's go" comes a dotted eighth or a beat before the "go".
 */
export function lofiShoutStep(phrase: 'pickitup' | 'letsgo' | 'hohoho', spb: number): number {
  // A laugh's "ho"s fall on the beat or on its halves, about three a second, never on a dotted division.
  const [natural, least] = phrase === 'pickitup' ? [0.18, 0.14] : phrase === 'hohoho' ? [0.36, 0.25] : [0.27, 0.21];
  let best = phrase === 'hohoho' && spb < least ? spb * 2 : spb;
  for (const d of phrase === 'hohoho' ? [0.5] : [0.25, 0.5, 0.75]) {
    const s = spb * d;
    if (s >= least && Math.abs(s - natural) < Math.abs(best - natural)) best = s;
  }
  return best;
}
/**
 * The producer's tag: a voice saying "Lolly" (a `tag` note, `mod` its index here), the
 * way a producer signs a track. Spoken, shouted, a crowd shouting, sung on the key,
 * whispered, pitched up, pitched down, robotic, stuttered, or thrown into the echo.
 */
export const LOFI_TAGS = ['spoken', 'shout', 'crowd', 'sung', 'whisper', 'high', 'deep', 'robot', 'stutter', 'echo', 'meowee'] as const;
/** The coins a `coin` note's `mod` plays: the classic blip, a long ring, an echo, a double. */
export const LOFI_COINS = ['coin', 'ring', 'echo', 'double'] as const;
/** The bass genres' shots, by a `bwah` note's `mod`: the bwah (a filter flung open and
 *  closed), the yoi (a bass that talks, oh to ee), the throat (a growl through an open
 *  vowel) and the wub (a deep, slow, round wobble). */
export const LOFI_BASS_SHOTS = ['bwah', 'yoi', 'throat', 'wub'] as const;
const GAME = (name: typeof LOFI_GAME_SOUNDS[number]): number => LOFI_GAME_SOUNDS.indexOf(name);
const SHOUT = (name: typeof LOFI_SHOUTS[number]): number => LOFI_SHOUTS.indexOf(name);

export const LOFI_KEYS = ['rhodes', 'felt', 'wurli', 'pluck', 'pad', 'supersaw', 'acidArp', 'pumpStack', 'modernPiano', 'nylon', 'crunch', 'wah', 'chiparp', 'steel', 'banjo', 'honky', 'organ', 'brass', 'jazzbox', 'harp', 'choir', 'future', 'tar', 'santur', 'zheng', 'koto', 'shamisen', 'kora', 'balafon', 'heavy', 'buzzsaw', 'clean', 'fuzz', 'wall', 'electric', 'strings', 'grand', 'surf', 'combo', 'houseOrgan', 'horns', 'didgeridoo', 'yidaki', 'catChoir', 'catPluck'] as const;
export const LOFI_LEADS = ['vibes', 'flute', 'soft', 'kalimba', 'chip', 'angel', 'pulse', 'glideLead', 'crystalPluck', 'vocoderLead', 'smoothVocal', 'airVocal', 'guitar', 'overdrive', 'synthwave', 'metal', 'panflute', 'nylon', 'riff', 'twang', 'banjo', 'harmonica', 'sax', 'trumpet', 'clarinet', 'pedal', 'fiddle', 'bells', 'chop', 'bit', 'santur', 'ney', 'kamancheh', 'erhu', 'dizi', 'zheng', 'pipa', 'shakuhachi', 'koto', 'shamisen', 'kora', 'balafon', 'harp', 'steel', 'tar', 'viola', 'cello', 'doublebass', 'surf', 'chorus', 'none', 'flugelhorn', 'tenorhorn', 'yidaki', 'turntable', 'chopFemale', 'chopMale', 'chopBaritone', 'chopChild', 'chopMachine', 'chopOctave', 'chopChoir', 'chopGroup', 'glockenspiel', 'celesta', 'musicbox', 'pipes', 'bottles', 'pans', ...CAT_LEADS] as const;
/**
 * Leads that no longer play, each with the lead that plays in its place. A retired id stays
 * in LOFI_LEADS, so an old link or saved tune still reads, but no style draws one: a tune,
 * a section or an instrument choice that asks for one plays the replacement (see liveLead). The
 * soft lead, a filtered saw, gave way to the modelled flute (Andy, 2026-11-14: the flute is
 * better than the soft lead).
 */
export const RETIRED_LEADS = { soft: 'flute' } as const satisfies Partial<Record<typeof LOFI_LEADS[number], typeof LOFI_LEADS[number]>>;
/** A lead id that no longer plays. */
export type RetiredLead = keyof typeof RETIRED_LEADS;
/** A lead id that still plays. */
export type LiveLead = Exclude<typeof LOFI_LEADS[number], RetiredLead>;
/** Whether `lead` is a retired lead's id. */
export const isRetiredLead = (lead: string): lead is RetiredLead => Object.hasOwn(RETIRED_LEADS, lead);
/** The lead that plays for `lead`: the same lead, or the one that took a retired lead's place. */
export function liveLead(lead: typeof LOFI_LEADS[number]): LiveLead {
  return isRetiredLead(lead) ? RETIRED_LEADS[lead] : lead as LiveLead;
}
export const LOFI_BASSES = ['round', 'upright', 'synth', 'wobble', 'growl', 'reese', 'slap', 'screech', 'pulse', 'electro', 'acidSaw', 'fmPluck', 'dropBass', 'picked', 'croak', 'eight', 'acid', 'motown', 'didgeridoo', 'log', 'deep', 'warp', 'tuba', 'fog', 'jump', 'tubes', 'purr', 'tomcat'] as const;
/**
 * Bass ids an old link or saved tune may still carry, each with the bass that now plays them.
 * The bass `yidaki` was the didgeridoo's deep drone; that drone is now the Didgeridoo
 * (`didgeridoo`), and the Yidaki is the brighter instrument of the chords and the melody
 * (lofi-straya.ts), so an old link's drone keeps its character.
 */
export const BASS_ALIASES: Readonly<Record<string, typeof LOFI_BASSES[number]>> = { yidaki: 'didgeridoo' };
/** A `layer` note's `mod`: 1 the travelling line, 2 a percussive stab, LOFI_OVER the bass laid
 *  over the bar's (LofiBar voices.over), plus 8 times how that bass plays the note (its own
 *  `mod`: a croak's note slid into is LOFI_OVER + 16). */
export const LOFI_OVER = 3;
/** Whether a note belongs to the bass laid over the bar's own. */
export const isOverNote = (n: LofiNote): boolean => n.voice === 'layer' && (n.mod ?? 0) % 8 === LOFI_OVER;
export const LOFI_SNARES = ['snare', 'brush', 'rim', 'clap', 'stack', 'snap'] as const;
export const LOFI_HATS = ['hat', 'shaker', 'ride', 'none'] as const;
export const LOFI_GROOVES = ['boomBap', 'halfTime', 'shuffle', 'lazy', 'sparse', 'bossa', 'disco', 'halfStep', 'twoStep', 'rock', 'rumba', 'oneDrop', 'funk', 'train', 'swing', 'stomp', 'polka', 'march', 'waltz'] as const;
export const LOFI_COMPS = ['hold', 'sparse', 'arp', 'pulse'] as const;

/** Everything about how a tune sounds, besides its notes. */
export interface LofiStyle {
  keys: typeof LOFI_KEYS[number];
  lead: typeof LOFI_LEADS[number];
  bass: typeof LOFI_BASSES[number];
  snare: typeof LOFI_SNARES[number];
  hats: typeof LOFI_HATS[number];
  groove: typeof LOFI_GROOVES[number];
  /** How busy the keys are: one held chord, a sparse restrike, a broken chord, or a pulse. */
  comp: typeof LOFI_COMPS[number];
  /** Bars per chord: 2 halves how often the harmony (and the keys) moves. */
  chordBars: 1 | 2;
  /** Drum tuning: kick pitch (Hz) and length (s), snare or clap centre (Hz), hat brightness (Hz). */
  kick: number;
  kickLen: number;
  snareTone: number;
  hatTone: number;
  /** Signal-chain colour, each about 1: tape wobble, room, tone filter, how far the music ducks under the kick. */
  wow: number;
  room: number;
  tone: number;
  duck: number;
  /** A sampler's grit on the music (a coarse bit depth, mixed in quietly). */
  crunch: boolean;
  /** How much crackle and hiss, about 1 for Lofi; Lolly Sings is cleaner. */
  dust: number;
  /**
   * The dance genres' tone, drawn per tune so two tunes of one style differ in colour as
   * well as notes: how bright the bass and the lead are (about 0.6 to 1.6 times their
   * filters) and how hard the bass is driven (about 1, clean, to 4, filthy). The other
   * stations leave both unset, which plays as 1.
   */
  bright?: number;
  drive?: number;
}

export interface LofiNote {
  voice: LofiVoice;
  /** The higher singer answers the main line in a gap. */
  answer?: boolean;
  /** Keep the mouth open into the next pitch of this call. */
  carry?: boolean;
  /** Start, in beats from the start of the bar (swing and feel already applied). */
  beat: number;
  /** Length in beats (drums: 0, they ring their own length). */
  dur: number;
  /** MIDI note number (drums: 0). */
  midi: number;
  /** Velocity, 0 to 1. */
  vel: number;
  /**
   * A bass note's movement, on the dance genres: for a wobble or a growl, how many times
   * its filter swings each beat (2 is eighths, 3 eighth triplets, 4 sixteenths); on a
   * slap bass, how it is played: 0 thumbed, 1 popped, 2 slid into from a fourth below,
   * 3 popped and bent up a tone and back, 4 a dead note (a muted, percussive tick); on an
   * acid bass, 1 is an accent and 2 a slide. On the future-bass chords (keys `future`),
   * how many times the chord's level and filter swing each beat (0 holds it), plus 16
   * when the chord bends up into its pitch. On the electric guitar (keys `electric`), how
   * the chord is played, as ELECTRIC_* flags: an upstroke, choked (the fretting hand lets
   * go as it ends), dead (the strings muted by the fretting hand: a scratch), palm-muted,
   * slid into from a fret below, or a chord held and picked string by string (the
   * performer chooses the strings and when); the performer adds the fret each note is
   * fingered at. On a snare, how many semitones it is tuned
   * up (a build's roll climbing). On a hat, 1 is a light one: the hiss without the metal.
   */
  mod?: number;
}

export type LofiSection = 'intro' | 'verse' | 'bridge' | 'feature' | 'groove' | 'break' | 'drums' | 'build' | 'drop' | 'outro' | 'rest';

export interface LofiTuneInfo {
  seed: number;
  mood: LofiMood;
  bpm: number;
  /** Swing on the sixteenths: 0.5 is straight; lofi sits around 0.56 to 0.62. */
  swing: number;
  /** Swing on the eighths, for the shuffle groove (0.5 elsewhere). */
  swing8: number;
  /** "E♭ minor". */
  key: string;
  /** Chord names of the two progressions, e.g. ["Cm9", "Fm9", …]. */
  progressions: [string[], string[]];
  style: LofiStyle;
  /** Bars in the tune, the rest bar after it included. */
  bars: number;
  /** Beats in each of its bars, when not four: an oompa polka's or march's two, a waltz's three (lofi-oompa.ts). */
  beats?: number;
}

/** Beats in a bar of `tune`: four, unless the tune says otherwise. */
export function lofiBarBeats(tune: Pick<LofiTuneInfo, 'beats'>): number { return tune.beats ?? 4; }
/** How long a bar of `tune` lasts (s), at its tempo. */
export function lofiBarSeconds(tune: Pick<LofiTuneInfo, 'beats' | 'bpm'>): number { return (lofiBarBeats(tune) * 60) / tune.bpm; }

export interface LofiBar {
  /** Beat where all sound falls away before a drop. */
  breath?: number;
  tune: LofiTuneInfo;
  /** 0-based bar within the tune. */
  index: number;
  section: LofiSection;
  /** What this section puts in front, if anything. */
  feature?: LofiFeature;
  /** The parts playing in this bar. */
  layers: readonly LofiLayer[];
  /** The chord this bar sits on, e.g. "Fm9" (empty for the rest bar). */
  chord: string;
  /** That chord's pitch classes (0 is C), root first. */
  tones: readonly number[];
  notes: LofiNote[];
  /** How open the tone filter is, 0 (muffled) to 1 (open): intros and outros close the filter. */
  open: number;
  /** Overall level, 0 to 1: the outro fades. */
  level: number;
  /**
   * Instruments this bar plays instead of the tune's style (the dance genres change them
   * between sections: softer keys in an intro, a second lead and a bass switch-up in the
   * second drop; the music generator lets a person choose any of them, and the kit's
   * snare and cymbals, for a kind of section). Absent means the style's own.
   */
  voices?: Partial<Pick<LofiStyle, 'keys' | 'lead' | 'bass' | 'snare' | 'hats'>> & {
    /** A second instrument playing the lead's notes with the lead (a drop's doubling). */
    double?: LofiStyle['lead'];
    /** A bass laid over this bar's bass, never on its own: the croak calling at a phrase's
     *  end, filling into a drop or adding a texture (`layer` notes with a `mod` of LOFI_OVER). */
    over?: LofiStyle['bass'];
    /** A second keys instrument holding the chords under the keys (`pad` notes): Mandopop's strings under its piano, C-Pop's pad. */
    pad?: LofiStyle['keys'];
  };
}

export interface LofiStream {
  /** The next bar. Endless: after a tune ends the next one begins. */
  next(): LofiBar;
}

export interface LofiOptions {
  /** The first tune's mood, which later tunes keep. */
  mood: LofiMood;
  /** Fix parts of the style instead of drawing them (for auditioning one instrument). */
  style?: Partial<LofiStyle>;
  /** Play the first tune again when it ends, instead of moving on (a saved tune). */
  repeat?: boolean;
}

// ── harmony ───────────────────────────────────────────────────────────────

/** Chord qualities as semitones from the root, root first. */
const QUALITIES = {
  maj7: [0, 4, 7, 11],
  maj9: [0, 4, 7, 11, 14],
  six9: [0, 4, 7, 9, 14],
  m7: [0, 3, 7, 10],
  m9: [0, 3, 7, 10, 14],
  m11: [0, 3, 7, 10, 14, 17],
  m6: [0, 3, 7, 9, 14],
  dom9: [0, 4, 7, 10, 14],
  dom13: [0, 4, 10, 14, 21],
  sus: [0, 5, 7, 10, 14],
  b9: [0, 4, 7, 10, 13],
  s9: [0, 4, 7, 10, 15],
  m7b5: [0, 3, 6, 10],
  // Plainer chords for the dance genres' pop progressions.
  maj: [0, 4, 7],
  min: [0, 3, 7],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  // The roots genres' chords: the blues seventh, swing's sixth and its passing diminished.
  dom7: [0, 4, 7, 10],
  six: [0, 4, 7, 9],
  dim7: [0, 3, 6, 9],
  // The modal genres' drone: a root and its fifth.
  five: [0, 7],
  // Yacht rock's slash chords, named for the chord over the bass: a major triad a tone under
  // the bass (F/G), the home triad over its third (C/E), and a major seventh a tone under (Fmaj7/G).
  eleven: [0, 5, 10, 14],
  over3: [0, 3, 8],
  maj7over: [0, 2, 5, 9, 10],
} as const;
type Quality = keyof typeof QUALITIES;
const SUFFIX: Record<Quality, string> = {
  maj7: 'maj7', maj9: 'maj9', six9: '6/9', m7: 'm7', m9: 'm9', m11: 'm11', m6: 'm6/9', dom9: '9',
  dom13: '13', sus: '9sus4', b9: '7♭9', s9: '7♯9', m7b5: 'm7♭5', maj: '', min: 'm', add9: 'add9', madd9: 'm(add9)',
  dom7: '7', six: '6', dim7: '°7', five: '5', eleven: '11', over3: '', maj7over: '13sus4',
};
/** A slash chord's name: the chord over the bass, a number of semitones above the bass. */
const SLASH: Partial<Record<Quality, readonly [number, string]>> = { eleven: [10, ''], over3: [8, ''], maj7over: [10, 'maj7'] };
const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/** A chord in a progression: [semitones above the key's tonic, quality]. */
type Step = readonly [number, Quality];

/** Four-chord progressions. Major ones for warm; minor (aeolian and dorian) for the others. */
const MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj9'], [9, 'm9'], [2, 'm9'], [7, 'dom13']],     // I vi ii V
  [[2, 'm9'], [7, 'dom13'], [0, 'maj9'], [0, 'six9']],    // ii V I I
  [[5, 'maj9'], [4, 'm7'], [2, 'm9'], [0, 'maj9']],      // IV iii ii I
  [[0, 'maj7'], [5, 'maj9'], [4, 'm7'], [9, 'm9']],      // I IV iii vi
  [[5, 'maj9'], [7, 'sus'], [4, 'm7'], [9, 'm9']],       // IV V iii vi
  [[0, 'maj9'], [4, 'm7'], [5, 'maj9'], [7, 'sus']],     // I iii IV V
  [[5, 'maj9'], [5, 'm6'], [0, 'maj9'], [9, 'dom9']],    // IV iv I VI7
  [[0, 'six9'], [10, 'dom9'], [5, 'maj9'], [5, 'm6']],   // I ♭VII IV iv
  [[9, 'm9'], [2, 'dom9'], [7, 'maj9'], [0, 'maj9']],    // vi II V I (secondary dominant)
  [[0, 'maj9'], [2, 'm9'], [0, 'maj9'], [2, 'm9']],      // I ii vamp
];
const MINOR: readonly (readonly Step[])[] = [
  [[0, 'm9'], [5, 'm9'], [10, 'dom9'], [3, 'maj9']],     // i iv ♭VII ♭III
  [[0, 'm9'], [8, 'maj9'], [2, 'm7b5'], [7, 'b9']],      // i ♭VI ii° V
  [[5, 'm9'], [0, 'm9'], [8, 'maj9'], [7, 's9']],        // iv i ♭VI V
  [[0, 'm9'], [5, 'dom9'], [0, 'm11'], [5, 'dom9']],     // dorian i IV
  [[8, 'maj9'], [7, 'b9'], [0, 'm9'], [0, 'm11']],       // ♭VI V i i
  [[0, 'm11'], [3, 'maj9'], [8, 'maj9'], [7, 'sus']],    // i ♭III ♭VI V
  [[0, 'm9'], [10, 'dom13'], [8, 'maj9'], [7, 'sus']],   // i ♭VII ♭VI V
  [[3, 'maj9'], [2, 'm7b5'], [0, 'm9'], [0, 'm6']],      // ♭III ii° i i
  [[0, 'm9'], [3, 'maj9'], [5, 'm9'], [10, 'dom9']],     // i ♭III iv ♭VII
  [[0, 'm11'], [5, 'm9'], [0, 'm11'], [5, 'm9']],        // i iv vamp
];
const PENTA_MAJOR = [0, 2, 4, 7, 9];
const PENTA_MINOR = [0, 3, 5, 7, 10];

interface Chord { root: number; quality: Quality; name: string; tones: number[] }

function chordOf(key: number, [degree, quality]: Step): Chord {
  const root = ((key + degree) % 12 + 12) % 12;
  const slash = SLASH[quality];
  const name = slash ? `${NAMES[(root + slash[0]) % 12]}${slash[1]}/${NAMES[root]}` : NAMES[root] + SUFFIX[quality];
  return { root, quality, name, tones: QUALITIES[quality].map(i => (root + i) % 12) };
}

/** Play a progression a little differently: swap a dominant for its tritone substitute,
 *  or recolour a chord with a sibling quality. */
function vary(prog: readonly Step[], chance: (p: number) => boolean): Step[] {
  return prog.map(([deg, q]): Step => {
    if ((q === 'dom13' || q === 'b9' || q === 'dom9') && deg === 7 && chance(0.25)) return [1, 'dom9'];   // tritone sub
    if (q === 'maj9' && chance(0.2)) return [deg, 'six9'];
    if (q === 'm9' && chance(0.2)) return [deg, 'm11'];
    if (q === 'dom13' && chance(0.25)) return [deg, 'sus'];
    return [deg, q];
  });
}

/** The keys' voicing: up to four chord tones without the root, guide tones first. */
function voicingClasses(c: Chord): number[] {
  const iv = QUALITIES[c.quality];
  // Order by importance: third, seventh (or sixth), then the colour tones, then the fifth.
  const rank = (i: number): number => ([3, 4].includes(i) ? 0 : [9, 10, 11].includes(i) ? 1 : i > 12 || i === 5 || i === 6 ? 2 : 3);
  const picked = iv.slice(1).sort((a, b) => rank(a) - rank(b)).slice(0, 4);
  return picked.map(i => (c.root + i) % 12);
}

const KEYS_LO = 52;
const KEYS_HI = 76;

/** Place pitch classes as a close voicing near `prev` (voice leading), within the keys' range. */
function voiceLead(classes: number[], prev: number[] | null): number[] {
  const sorted = [...classes].sort((a, b) => a - b);
  let best: number[] = [];
  let bestCost = Infinity;
  for (let rot = 0; rot < sorted.length; rot++) {
    const order = [...sorted.slice(rot), ...sorted.slice(0, rot)];
    // Each base is a C, so base + pitch class is that pitch class (40 would be an E, and
    // every voicing would sound a major third away from the bass and the lead).
    for (let base = Math.floor((KEYS_LO - 12) / 12) * 12; base <= KEYS_HI; base += 12) {
      const v: number[] = [];
      let last = -Infinity;
      for (const pc of order) {
        let p = base + pc;
        while (p <= last) p += 12;
        v.push(p);
        last = p;
      }
      if (v[0]! < KEYS_LO || v[v.length - 1]! > KEYS_HI) continue;
      const centre = v.reduce((s, p) => s + p, 0) / v.length;
      const cost = prev
        ? v.reduce((s, p, i) => s + Math.abs(p - (prev[Math.min(i, prev.length - 1)] ?? p)), 0) + Math.abs(centre - 64) * 0.15
        : Math.abs(centre - 63);
      if (cost < bestCost) { bestCost = cost; best = v; }
    }
  }
  return best;
}

// ── style ─────────────────────────────────────────────────────────────────

/** Weighted choices: [option, weight] pairs. */
type Weights<T> = ReadonlyArray<readonly [T, number]>;

/** How each mood leans the style. Every option stays possible in every mood. */
const LEAN: Record<Exclude<LofiMood, DanceMood>, {
  minor: boolean; bpm: [number, number]; swing: [number, number];
  keys: Weights<LofiStyle['keys']>; lead: Weights<LofiStyle['lead']>; bass: Weights<LofiStyle['bass']>;
  snare: Weights<LofiStyle['snare']>; hats: Weights<LofiStyle['hats']>; groove: Weights<LofiStyle['groove']>;
  busy: number;
}> = {
  warm: {
    minor: false, bpm: [74, 92], swing: [0.55, 0.6],
    keys: [['rhodes', 3], ['wurli', 3], ['pluck', 2], ['felt', 1]],
    lead: [['vibes', 2], ['steel', 1], ['flute', 3], ['kalimba', 1], ['none', 2]],
    bass: [['round', 2], ['upright', 2], ['synth', 1]],
    snare: [['snare', 3], ['clap', 2], ['rim', 1], ['brush', 1]],
    hats: [['hat', 4], ['shaker', 2], ['none', 1]],
    groove: [['boomBap', 4], ['shuffle', 2], ['lazy', 2], ['halfTime', 1], ['sparse', 1]],
    busy: 0.6,
  },
  lateNight: {
    minor: true, bpm: [62, 78], swing: [0.57, 0.62],
    keys: [['felt', 3], ['rhodes', 3], ['wurli', 1], ['pluck', 1]],
    lead: [['vibes', 2], ['harp', 1], ['flute', 2], ['kalimba', 1], ['none', 3]],
    bass: [['round', 3], ['upright', 2], ['synth', 1]],
    snare: [['rim', 3], ['brush', 2], ['snare', 2], ['clap', 1]],
    hats: [['hat', 3], ['shaker', 1], ['none', 2]],
    groove: [['halfTime', 3], ['lazy', 3], ['boomBap', 2], ['sparse', 2], ['shuffle', 1]],
    busy: 0.35,
  },
  rainy: {
    minor: true, bpm: [66, 82], swing: [0.56, 0.61],
    keys: [['felt', 3], ['pluck', 3], ['rhodes', 2], ['wurli', 1]],
    lead: [['kalimba', 3], ['harp', 1], ['flute', 1], ['vibes', 1], ['bells', 1], ['none', 2]],
    bass: [['round', 2], ['upright', 3], ['synth', 1]],
    snare: [['brush', 4], ['rim', 2], ['snare', 1], ['clap', 1]],
    hats: [['shaker', 3], ['hat', 2], ['none', 2]],
    groove: [['lazy', 3], ['boomBap', 2], ['sparse', 2], ['halfTime', 2], ['shuffle', 1]],
    busy: 0.45,
  },
  // The Lofi flavours (2026-11-21). Focus: steady and plain, mostly no melody, so it stays out of the way of work.
  lofiFocus: {
    minor: false, bpm: [70, 84], swing: [0.53, 0.57],
    keys: [['felt', 3], ['rhodes', 3], ['pluck', 1]],
    lead: [['none', 6], ['vibes', 1], ['kalimba', 1]],
    bass: [['round', 3], ['synth', 1]],
    snare: [['rim', 3], ['brush', 2]],
    hats: [['shaker', 2], ['hat', 2], ['none', 2]],
    groove: [['sparse', 3], ['lazy', 2], ['boomBap', 2]],
    busy: 0.25,
  },
  // Drift: slow pads and felt piano, the drums barely there.
  lofiDrift: {
    minor: true, bpm: [56, 70], swing: [0.54, 0.58],
    keys: [['pad', 4], ['felt', 2], ['choir', 1]],
    lead: [['none', 4], ['harp', 2], ['bells', 1], ['kalimba', 1]],
    bass: [['round', 2], ['synth', 2]],
    snare: [['brush', 3], ['rim', 2]],
    hats: [['none', 4], ['shaker', 2]],
    groove: [['sparse', 4], ['halfTime', 2], ['lazy', 1]],
    busy: 0.2,
  },
  // Slow jam: Rhodes and a soul bass, finger snaps, a lazy pocket.
  lofiSoul: {
    minor: false, bpm: [64, 78], swing: [0.57, 0.62],
    keys: [['rhodes', 4], ['wurli', 2], ['organ', 1]],
    lead: [['vibes', 3], ['harp', 1], ['steel', 1], ['flute', 1], ['none', 2]],
    bass: [['motown', 3], ['round', 2]],
    snare: [['snap', 3], ['rim', 2], ['snare', 1]],
    hats: [['hat', 3], ['shaker', 2]],
    groove: [['lazy', 3], ['halfTime', 2], ['shuffle', 2]],
    busy: 0.5,
  },
  // Retro bounce: a Wurlitzer and a wah, a popping bass, a funk backbeat slowed down.
  lofiFunk: {
    minor: false, bpm: [84, 98], swing: [0.55, 0.6],
    keys: [['wurli', 3], ['wah', 2], ['electric', 2], ['rhodes', 1]],
    lead: [['vibes', 2], ['steel', 1], ['kalimba', 1], ['flute', 2], ['none', 1]],
    bass: [['slap', 2], ['motown', 2], ['synth', 2]],
    snare: [['snare', 3], ['clap', 3]],
    hats: [['hat', 4], ['shaker', 1]],
    groove: [['funk', 3], ['boomBap', 3], ['shuffle', 2]],
    busy: 0.7,
  },
  // Bookstore: a piano or a jazz guitar, an upright bass, brushes and a ride.
  lofiJazz: {
    minor: false, bpm: [72, 90], swing: [0.6, 0.66],
    keys: [['grand', 3], ['rhodes', 3], ['jazzbox', 2], ['felt', 1]],
    lead: [['vibes', 3], ['trumpet', 1], ['clarinet', 1], ['flute', 1], ['none', 2]],
    bass: [['upright', 5], ['round', 1]],
    snare: [['brush', 5], ['rim', 2]],
    hats: [['ride', 3], ['shaker', 1], ['hat', 1]],
    groove: [['swing', 3], ['lazy', 2], ['shuffle', 2], ['bossa', 1]],
    busy: 0.55,
  },
  // Zen: koto and guzheng over a soft beat, a shakuhachi or an erhu now and then.
  lofiZen: {
    minor: true, bpm: [60, 76], swing: [0.54, 0.58],
    keys: [['koto', 3], ['zheng', 3], ['felt', 2], ['pad', 1]],
    lead: [['shakuhachi', 3], ['koto', 2], ['zheng', 1], ['dizi', 1], ['erhu', 1], ['none', 2]],
    bass: [['round', 3], ['upright', 1]],
    snare: [['rim', 3], ['brush', 2]],
    hats: [['shaker', 2], ['none', 3]],
    groove: [['sparse', 3], ['lazy', 3], ['halfTime', 2]],
    busy: 0.35,
  },
  // Cinematic: strings and a grand piano, a cello or a harp carrying the tune, half-time drums.
  lofiCinema: {
    minor: true, bpm: [60, 80], swing: [0.53, 0.57],
    keys: [['strings', 3], ['grand', 3], ['pad', 2], ['choir', 1], ['harp', 1]],
    lead: [['cello', 3], ['viola', 1], ['harp', 2], ['bells', 1], ['none', 2]],
    bass: [['upright', 2], ['round', 2], ['synth', 1]],
    snare: [['brush', 2], ['rim', 2], ['stack', 1]],
    hats: [['none', 3], ['shaker', 2]],
    groove: [['halfTime', 3], ['sparse', 3], ['lazy', 1]],
    busy: 0.4,
  },
  // Lolly Sings: the melody is the point. Major keys, a little faster, brighter tuned
  // instruments, a lead in every tune (it sings through every verse, see arrange) and
  // grooves that leave it room: a bossa, a shuffle, or almost nothing.
  sings: {
    minor: false, bpm: [86, 108], swing: [0.5, 0.56],
    keys: [['pluck', 3], ['felt', 2], ['rhodes', 2], ['wurli', 1]],
    lead: [['kalimba', 3], ['vibes', 2], ['bells', 1], ['chip', 2], ['steel', 1], ['flute', 2], ['harp', 1]],
    bass: [['round', 3], ['upright', 2], ['synth', 1]],
    snare: [['rim', 3], ['clap', 2], ['brush', 2], ['snare', 1]],
    hats: [['shaker', 3], ['hat', 2], ['none', 1]],
    groove: [['bossa', 3], ['shuffle', 3], ['sparse', 2], ['boomBap', 2], ['halfTime', 1]],
    busy: 0.85,
  },
};
const COMP_WEIGHTS: Weights<LofiStyle['comp']> = [['hold', 4], ['sparse', 3], ['arp', 2], ['pulse', 1]];

/** One option from `w`, each as likely as its weight. */
function weightedPick<T>(rng: () => number, w: Weights<T>): T {
  const total = w.reduce((sum, [, n]) => sum + n, 0);
  let r = rng() * total;
  for (const [v, n] of w) {
    r -= n;
    if (r < 0) return v;
  }
  return w[w.length - 1]![0];
}

function drawStyle(rng: () => number, mood: Exclude<LofiMood, DanceMood>, fixed: Partial<LofiStyle> = {}): LofiStyle {
  const lean = LEAN[mood];
  const weighted = <T>(w: Weights<T>): T => weightedPick(rng, w);
  const range = (lo: number, hi: number): number => lo + rng() * (hi - lo);
  // Lolly Sings is cleaner tape: less wobble, a brighter tone, no grit. Same draws over
  // other ranges, so the Lofi moods' tunes are exactly what they were before it existed.
  const sings = mood === 'sings';
  // Every draw happens even when `fixed` overrides it, so fixing one part does not
  // reshuffle the rest of a seed's style.
  const drawn: LofiStyle = {
    keys: weighted(lean.keys), lead: weighted(lean.lead), bass: weighted(lean.bass),
    snare: weighted(lean.snare), hats: weighted(lean.hats), groove: weighted(lean.groove),
    comp: weighted(COMP_WEIGHTS), chordBars: rng() < 0.45 ? 2 : 1,
    kick: Math.round(range(44, 60)), kickLen: Math.round(range(0.3, 0.55) * 100) / 100,
    snareTone: Math.round(range(1500, 2500)), hatTone: Math.round(range(6000, 9500)),
    wow: Math.round(range(sings ? 0.3 : 0.5, sings ? 0.8 : 1.7) * 100) / 100, room: Math.round(range(sings ? 0.8 : 0.6, sings ? 1.3 : 1.5) * 100) / 100,
    tone: Math.round(range(sings ? 1 : 0.8, sings ? 1.2 : 1.15) * 100) / 100, duck: Math.round(range(0.6, 1.3) * 100) / 100,
    crunch: rng() < 0.15 && !sings,
    dust: sings ? 0.45 : 1,
  };
  return { ...drawn, ...fixed };
}

// ── arrangement ───────────────────────────────────────────────────────────

/** The parts that can play in a stretch of a tune. */
export type LofiLayer = 'keys' | 'bass' | 'lead' | 'kick' | 'snare' | 'hats' | 'fx';
/** What a section puts in front: the lead's melody, busier keys, a walking bass, or the drums alone. */
export type LofiFeature = 'lead' | 'keys' | 'bass' | 'drums';

export interface Part {
  section: LofiSection;
  bars: number;
  prog: 0 | 1;
  layers: readonly LofiLayer[];
  feature?: LofiFeature;
  /** The tone filter's opening across the part, start to end (default fully open). */
  open?: readonly [number, number];
  fade?: boolean;
  /** Start this many chords into the progression (a twelve-bar's turnaround as an intro). */
  from?: number;
}

const KIT: readonly LofiLayer[] = ['kick', 'snare', 'hats'];
const BAND: readonly LofiLayer[] = ['keys', 'bass', 'kick', 'snare', 'hats'];

/**
 * A tune's running order. It opens in one of several ways (the keys alone, the hats and
 * then the kit, the whole kit, bass and hats, keys and hats), plays a verse, then two
 * or three middle sections drawn from a menu (the second progression with the melody, a
 * lead feature, a keys feature, a walking-bass feature, a groove with the beat held back,
 * a breakdown without drums, a drum break), another verse, and one of several endings.
 * So instruments come in, take the front and drop out at different moments in each tune.
 */
function arrange(rng: () => number, hasLead: boolean, singing = false): Part[] {
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)] as T;
  const weighted = <T>(w: Weights<T>): T => weightedPick(rng, w);
  const withLead = (layers: readonly LofiLayer[]): readonly LofiLayer[] => (hasLead ? [...layers, 'lead'] : layers);
  const parts: Part[] = [];

  switch (weighted<string>([['keys', 3], ['hats', 2], ['kit', 2], ['bassHats', 1], ['keysHats', 2]])) {
    case 'hats':
      parts.push({ section: 'intro', bars: 2, prog: 0, layers: ['hats'], open: [0.5, 0.65] });
      parts.push({ section: 'intro', bars: 2, prog: 0, layers: KIT, open: [0.7, 0.9] });
      break;
    case 'kit': parts.push({ section: 'intro', bars: pick([2, 4]), prog: 0, layers: KIT, open: [0.45, 0.9] }); break;
    case 'bassHats': parts.push({ section: 'intro', bars: 4, prog: 0, layers: ['bass', 'hats'], open: [0.4, 0.85] }); break;
    case 'keysHats': parts.push({ section: 'intro', bars: 4, prog: 0, layers: ['keys', 'hats'], open: [0.4, 0.85] }); break;
    default: parts.push({ section: 'intro', bars: 4, prog: 0, layers: ['keys'], open: [0.35, 0.85] });
  }

  const verse = (bars: number): void => {
    // The melody joins halfway; in Lolly Sings it sings the whole verse.
    parts.push({ section: 'verse', bars: bars / 2, prog: 0, layers: singing ? withLead(BAND) : BAND });
    parts.push({ section: 'verse', bars: bars / 2, prog: 0, layers: withLead(BAND) });
  };
  verse(pick([8, 8, 16]));

  const menu: Array<[string, number]> = [
    ['bridge', 3], ['leadFeature', hasLead ? (singing ? 4 : 2) : 0], ['keysFeature', 2], ['bassFeature', 2],
    ['groove', 2], ['breakdown', 2], ['drumBreak', 1],
  ];
  const count = rng() < 0.5 ? 2 : 3;
  let usedB = false;
  for (let n = 0; n < count; n++) {
    const choice = weighted<string>(menu.filter(([, w]) => w > 0));
    menu.find(m => m[0] === choice)![1] = 0;   // each middle section at most once
    const prog: 0 | 1 = choice === 'bridge' || (!usedB && rng() < 0.5) ? 1 : 0;
    if (prog) usedB = true;
    switch (choice) {
      case 'bridge': parts.push({ section: 'bridge', bars: 8, prog, layers: withLead(BAND) }); break;
      case 'leadFeature': parts.push({ section: 'feature', bars: 8, prog, layers: ['keys', 'bass', 'kick', 'hats', 'lead'], feature: 'lead' }); break;
      case 'keysFeature': parts.push({ section: 'feature', bars: 8, prog, layers: BAND, feature: 'keys' }); break;
      case 'bassFeature': parts.push({ section: 'feature', bars: pick([4, 8]), prog, layers: BAND, feature: 'bass' }); break;
      case 'groove': parts.push({ section: 'groove', bars: 4, prog, layers: ['keys', 'bass', 'hats'], open: [0.7, 0.8] }); break;
      case 'breakdown': parts.push({ section: 'break', bars: 4, prog, layers: withLead(['keys']), open: [0.6, 0.5] }); break;
      default: parts.push({ section: 'drums', bars: pick([2, 4]), prog, layers: rng() < 0.5 ? KIT : [...KIT, 'bass'], feature: 'drums' });
    }
  }
  verse(8);

  switch (weighted<string>([['fade', 3], ['drumsOut', 2], ['keysOut', 2], ['hatsOut', 1]])) {
    case 'drumsOut':
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: BAND, open: [0.9, 0.8] });
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: KIT, open: [0.7, 0.4], fade: true });
      break;
    case 'keysOut':
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: ['keys', 'bass'], open: [0.8, 0.6] });
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: ['keys'], open: [0.5, 0.3], fade: true });
      break;
    case 'hatsOut':
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: ['keys', 'hats'], open: [0.8, 0.6] });
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: ['hats'], open: [0.5, 0.35], fade: true });
      break;
    default:
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: ['keys', 'bass', 'kick', 'hats'], open: [0.85, 0.7] });
      parts.push({ section: 'outro', bars: 2, prog: 0, layers: ['keys'], open: [0.55, 0.3], fade: true });
  }
  return parts;
}

// ── rhythm ────────────────────────────────────────────────────────────────

const KICKS: Record<LofiStyle['groove'], readonly (readonly number[])[]> = {
  boomBap: [[0, 10], [0, 7, 10], [0, 3, 10], [0, 8, 10], [0, 10, 11]],
  halfTime: [[0, 6], [0, 11], [0, 3, 6]],
  shuffle: [[0, 6, 10], [0, 10], [0, 6, 8]],
  lazy: [[0, 7, 10], [0, 9, 11], [0, 3, 10]],
  sparse: [[0], [0, 10], [0, 11]],
  // The bossa nova bass drum: one, the and of two, three, and the and of four.
  bossa: [[0, 6, 8, 14], [0, 6, 8, 12]],
  // The dance grooves: four on the floor; dubstep's half-time step (the snare on three);
  // drum and bass's two-step.
  disco: [[0, 4, 8, 12]],
  halfStep: [[0], [0, 10], [0, 3, 10], [0, 14], [0, 6, 10]],
  twoStep: [[0, 10], [0, 7, 10], [0, 10, 11], [0, 6, 10]],
  // A rock beat (the kick on one and three, pushed now and then), and the rumba's cajón.
  rock: [[0, 8], [0, 6, 8], [0, 8, 10], [0, 8, 11]],
  rumba: [[0, 6, 8, 14], [0, 3, 8, 11]],
  // Reggae's one drop: no kick on one, the kick and the cross-stick together on three.
  oneDrop: [[8], [8], [8, 14]],
  // Funk: the one, then kicks pushed off the beat.
  funk: [[0, 3, 10], [0, 7, 10, 13], [0, 6, 10], [0, 3, 8, 10]],
  // Country's train beat (the kick on one and three), jazz's feathered four, and a folk stomp.
  train: [[0, 8], [0, 8, 14], [0, 6, 8]],
  swing: [[0, 4, 8, 12]],
  stomp: [[0, 4, 8, 12], [0, 4, 8, 11, 12], [0, 3, 4, 8, 12]],
  // Oompa's own (lofi-oompa.ts writes its drums): the bass drum on every beat of a polka or a
  // march, on a waltz's first.
  polka: [[0, 4, 8, 12]], march: [[0, 4, 8, 12]], waltz: [[0]],
};
/** The bossa's clave, played on the rim in place of a backbeat. */
const CLAVE = [0, 3, 6, 10, 12];

/** Sixteenth `step` of a bar as a beat, with swing on the off-sixteenths and, for a shuffle, the off-eighths. */
function stepBeat(step: number, swing: number, swing8 = 0.5): number {
  let beat = step / 4;
  if (step % 4 === 2) beat += swing8 - 0.5;
  else if (step % 2 === 1) beat += (swing - 0.5) * 0.5;
  return beat;
}

/** The next tune's seed: a fixed scramble of this one, so a station's run of tunes is reproducible. */
export function nextLofiSeed(seed: number): number {
  return Math.floor(mulberry32(seed ^ 0x9e3779b9)() * 4294967296) >>> 0;
}

/** Build one tune's bars, signed with the producer's tag when the tune has one (see withTag), with the band's shouts (see withBandShouts). */
export function composeLofiTune(seed: number, mood: LofiMood, fixed: Partial<LofiStyle> = {}): LofiBar[] {
  return produceTune(seed, mood, fixed);
}

function produceTune(seed: number, mood: LofiMood, fixed: Partial<LofiStyle>, target?: number): LofiBar[] {
  const score = composeTuneBars(seed, mood, fixed, target);
  if (isMeow(mood)) return score;
  // Let the sung pickup stand alone. Explicit producer tags still apply in lofiTrack.
  if (usesElectroHooks(mood)) return phraseElectronic(score, fixed);
  // Botanica's and sherbert's magpie, from a stream of its own (lofi-straya.ts), then the
  // console's FM effects, from theirs (lofi-console.ts), placed around everything else.
  const tune = withMagpies(withBandShouts(withTag(score, seed, mood), seed, mood), mood, (seed ^ 0x3a6e1) >>> 0);
  // Then the DJ's scratches, from their own stream (lofi-scratch.ts), around those too.
  return withScratches(withConsoleFx(tune, seed, mood), seed, mood);
}

/** How softly a quiet verse is played, against its chorus. */
const QUIET_VERSE = 0.55;
/** The styles whose bass is three parts at once: the main bass, a travelling line and percussive stabs, with the soar's harmony. */
/**
 * Drum and bass's chopped voice: short stabs of a sung vowel that answer the bass in a
 * drop, as a producer cuts a vocal into pieces and plays them as a new tune. How many
 * tunes have them, by flavour (a `vox` note; the station sings each on the chop voice).
 * The figures are [sixteenth, length in sixteenths, the chord tone sung (0 root, 1 third,
 * 2 fifth, 3 the octave)], two bars each: the phrase's second and fourth bars.
 */
const VOX_CHANCE: Partial<Record<LofiMood, number>> = {
  dnb: 0.6, dnbJump: 0.5, dnbDark: 0.25, dnbLiquid: 0.9, dnbDeep: 0.35, dnbRave: 0.9,
  brostep: 0.85, electro: 0.65, breakbeat: 0.55, funkyHouse: 0.5, ukGarage: 0.6,
};
const VOX_FIGURES: ReadonlyArray<readonly [Figure3, Figure3]> = [
  [[[2, 1, 2], [3, 1, 2], [6, 2, 3], [10, 1, 1], [12, 3, 2]], [[2, 1, 2], [3, 1, 2], [6, 2, 3], [11, 1, 2], [12, 1, 3], [14, 2, 1]]],
  [[[0, 2, 3], [3, 1, 2], [6, 1, 2], [7, 1, 1], [12, 4, 0]], [[0, 2, 3], [3, 1, 2], [8, 1, 1], [10, 1, 2], [12, 4, 3]]],
  [[[4, 1, 1], [5, 1, 1], [6, 2, 2], [10, 2, 3], [14, 2, 2]], [[4, 1, 1], [5, 1, 1], [6, 2, 2], [10, 1, 3], [11, 1, 2], [12, 1, 1], [14, 2, 0]]],
  [[[1, 1, 2], [4, 3, 3], [10, 1, 2], [11, 1, 2], [14, 2, 1]], [[1, 1, 2], [4, 3, 3], [8, 1, 1], [10, 2, 2], [13, 3, 0]]],
];
/** The styles whose bass attacks through the end of a build (see the bass attack in composeTuneBars). */
const BASS_ATTACK = new Set<LofiMood>(['dnb', 'dnbJump', 'dnbDark', 'dnbRave']);
const BASS_LAYERED = new Set<LofiMood>(['dnb', ...DNB_FLAVOURS, 'dubstep', 'brostep', 'electro']);
/** A travelling line's bar: [sixteenth, length in sixteenths, where] (r root, o octave, f fifth, t third, a the approach to the next chord). */
type Travel = ReadonlyArray<readonly [number, number, 'r' | 'o' | 'f' | 't' | 'a']>;
const TRAVELS: readonly Travel[] = [
  [[0, 3, 'r'], [4, 2, 'o'], [6, 2, 'f'], [8, 3, 'r'], [12, 2, 't'], [14, 2, 'a']],
  [[0, 2, 'r'], [2, 2, 'r'], [6, 2, 'o'], [8, 4, 'f'], [12, 2, 'r'], [14, 2, 'a']],
  [[0, 4, 'r'], [6, 2, 'f'], [8, 2, 'o'], [10, 2, 'f'], [12, 2, 't'], [14, 2, 'a']],
  [[0, 3, 'o'], [3, 3, 'f'], [6, 2, 'r'], [10, 2, 't'], [12, 2, 'f'], [14, 2, 'a']],
];
/** Where a percussive bass may strike in a bar (sixteenths); each strike goes only where the main bass is not starting a note. */
const STABS_BASS: ReadonlyArray<readonly number[]> = [[3, 6, 10, 14], [2, 7, 11, 15], [3, 7, 10, 13, 15], [1, 6, 9, 14], [3, 5, 11, 13]];
function pick2<T>(r: () => number, xs: readonly T[]): T { return xs[Math.floor(r() * xs.length)]!; }

/**
 * The layered basses of a bar. They build through the song: a verse has the travelling
 * line alone, sparsely; a build pulses it on the root and brings the stabs in over its last
 * two bars, thickening; a drop has every layer, the line travelling and the stabs in the
 * main bass's gaps; the second drop changes both. A breakdown and the intro leave them out.
 * The travelling line sits an octave above the main bass and walks root, octave, fifth and
 * third, approaching the next chord by a semitone; the stabs punch an octave lower.
 */
function bassLayers(notes: LofiNote[], r: () => number, plan: { travel: readonly [Travel, Travel]; stabs: readonly [readonly number[], readonly number[]] },
  at: { section: LofiSection; alt: boolean; i: number; bars: number; chord: { root: number; tones: readonly number[] }; nextChord: { root: number }; sb: (step: number) => number }): void {
  const { section, alt, i, bars, chord, nextChord, sb } = at;
  if (section !== 'verse' && section !== 'build' && section !== 'drop') return;
  const root = placeIn(chord.root, 40, 51);
  const third = (((chord.tones[1] ?? chord.root) - chord.root) % 12 + 12) % 12;
  const next = placeIn(nextChord.root, 40, 51);
  const approach = nextChord.root === chord.root ? root + 7 : next + (next > root ? -1 : 1);
  const pitch = (w: Travel[number][2]): number => (w === 'r' ? root : w === 'o' ? root + 12 : w === 'f' ? root + 7 : w === 't' ? root + third : approach);
  // The travelling line.
  if (section === 'build') {
    // A pulse on the root in eighths, up an octave in the build's last bar.
    for (let st = 0; st < 16; st += 2) notes.push({ voice: 'layer', midi: root + (i === bars - 1 ? 12 : 0), beat: sb(st), dur: 0.42, vel: 0.5 + (i / bars) * 0.25, mod: 1 });
  } else {
    const line = plan.travel[alt ? 1 : 0];
    for (const [st, len, w] of line) {
      if (section === 'verse' && st % 8 !== 0 && st !== 14) continue;   // a verse only marks the bar
      notes.push({ voice: 'layer', midi: pitch(w), beat: sb(st), dur: len / 4 - 0.03, vel: section === 'verse' ? 0.5 : st % 8 === 0 ? 0.72 : 0.62, mod: 1 });
    }
  }
  // The stabs: a drop's, and the build's last two bars, more of them in its very last.
  const stabbing = section === 'drop' || (section === 'build' && i >= bars - 2);
  if (!stabbing) return;
  const main = new Set(notes.filter(n => n.voice === 'bass').map(n => Math.round(n.beat * 4)));
  const steps = section === 'build' && i === bars - 1 ? [2, 6, 10, 12, 13, 14, 15] : plan.stabs[alt ? 1 : 0];
  for (const st of steps) {
    if (main.has(st)) continue;
    notes.push({ voice: 'layer', midi: root - 12 + (r() < 0.25 ? 12 : 0), beat: sb(st), dur: 0.12, vel: 0.7 + r() * 0.15, mod: 2 });
  }
}

/**
 * How the bass styles' basses answer each other, and what is laid over them (Andy,
 * 2026-11-13: "duplication and mixed layers of bass building together like modern d&b
 * dubstep etc ... the croaky bass ... should be an element of dubstep brostep dnb etc that
 * overlays on occasion other bass effects"). Measured against produced drops (see
 * docs/generated-music.md): a dubstep or brostep drop changes its bass's character every
 * bar or two, where a drum and bass drop keeps one reese and dresses the reese up.
 * - `trade`: the basses a drop's own bass trades with, a four-bar phrase at a time, and the
 *   shapes a phrase takes (0 is the drop's own bass, 1 and 2 its partners, in an order each
 *   drop draws): a two-bar call and its answer, or an answer in the phrase's last bar;
 *   brostep brings a third bass in, and now and then trades every bar.
 * - `over`: the croak, never on its own: how often a tune has it, the bar of a phrase it
 *   calls in (`at` of every `every`) and how often, whether it fills into the second drop,
 *   and whether it doubles the bass an octave up for two bars of the second drop.
 */
interface BassPlan {
  trade?: { pool: readonly LofiStyle['bass'][]; phrases: Weights<readonly number[]> };
  over?: { chance: number; at: number; every: number; call: number; fill: number; texture: number; in: readonly LofiSection[] };
}
const BASS_PLANS: Partial<Record<DanceMood, BassPlan>> = {
  dubstep: {
    trade: { pool: ['wobble', 'growl', 'screech', 'fog'], phrases: [[[0, 0, 1, 1], 5], [[0, 0, 0, 1], 3], [[0, 0, 0, 0], 1]] },
    over: { chance: 0.55, at: 1, every: 4, call: 0.6, fill: 0.5, texture: 0.4, in: ['drop'] },
  },
  brostep: {
    trade: { pool: ['growl', 'screech', 'wobble', 'fog'], phrases: [[[0, 0, 1, 1], 4], [[0, 0, 1, 2], 2], [[0, 0, 0, 1], 2], [[0, 1, 0, 2], 1]] },
    over: { chance: 0.6, at: 1, every: 4, call: 0.6, fill: 0.5, texture: 0.4, in: ['drop'] },
  },
  // Drum and bass keeps its reese for most of a drop and is answered at a phrase's end, or
  // for its second half, by jump-up stabs or a foghorn.
  dnb: {
    trade: { pool: ['reese', 'jump', 'fog'], phrases: [[[0, 0, 0, 0], 2], [[0, 0, 0, 1], 4], [[0, 0, 1, 1], 2], [[0, 0, 1, 2], 1]] },
    over: { chance: 0.4, at: 5, every: 8, call: 0.7, fill: 0.35, texture: 0, in: ['drop'] },
  },
  // Its flavours: jump-up's stabs trade with a reese; the dark one holds its reese and is
  // answered by a growl or a foghorn; liquid and deep keep one bass; rave trades reese and stabs.
  dnbJump: { trade: { pool: ['jump', 'reese', 'fog'], phrases: [[[0, 0, 1, 1], 3], [[0, 0, 0, 1], 3], [[0, 1, 0, 2], 1], [[0, 0, 0, 0], 1]] } },
  dnbDark: {
    trade: { pool: ['reese', 'growl', 'fog'], phrases: [[[0, 0, 0, 1], 4], [[0, 0, 1, 1], 2], [[0, 0, 1, 2], 2], [[0, 0, 0, 0], 1]] },
    over: { chance: 0.5, at: 5, every: 8, call: 0.7, fill: 0.4, texture: 0.2, in: ['drop'] },
  },
  dnbRave: { trade: { pool: ['reese', 'jump'], phrases: [[[0, 0, 0, 0], 2], [[0, 0, 0, 1], 3], [[0, 0, 1, 1], 1]] } },
  // Breakbeat keeps its rolling reese, answered now and then at a phrase's end by a growl or an electro bass.
  breakbeat: { trade: { pool: ['reese', 'growl', 'electro', 'jump'], phrases: [[[0, 0, 0, 0], 4], [[0, 0, 0, 1], 1]] } },
  // Sugar's croak used to play alone, as a verse's or a second drop's bass now and then:
  // a bright, buzzy string with little weight. The croak now calls over the slap instead.
  sugar: { over: { chance: 0.35, at: 3, every: 4, call: 0.75, fill: 0, texture: 0.5, in: ['verse', 'drop'] } },
};
/** The croak's calls: [sixteenth, length, how it is played (0 plucked, 2 slid into, 3 bent), semitones above the root an octave over the bass]. */
const CROAK_CALLS: readonly Figure[] = [
  [[12, 1, 0, 12], [13, 1, 0, 12], [14, 2, 3, 12]],
  [[10, 1, 2, 12], [12, 1, 0, 12], [13, 1, 0, 7], [14, 2, 3, 12]],
  [[12, 1, 2, 7], [13, 1, 0, 12], [14, 1, 0, 12], [15, 1, 0, 10]],
  [[8, 1, 0, 12], [9, 1, 0, 12], [11, 1, 2, 12], [14, 2, 3, 7]],
];
/** The croak's fill into a drop: bubbling up the last half of the build's last bar. */
const CROAK_FILL: Figure = [[8, 1, 0, 0], [9, 1, 0, 0], [10, 1, 2, 7], [12, 1, 0, 12], [13, 1, 0, 12], [14, 2, 3, 12]];

/** A tune's trades and overlay, drawn from a stream of its own (so no other note moves), or null when the person chose the bass. */
interface BassStack {
  /** The bass of a drop's bar: its own, or the partner answering it; and that partner's figure for the bar. */
  trade(alt: boolean, inSection: number, i: number): { bass: LofiStyle['bass']; fig: Figure } | null;
  over: boolean;
  /** The overlay's notes for a bar, each laid only where a note of the bar's bass (or, in a build, the travelling line) is sounding under the note. */
  overlay(at: { section: LofiSection; alt: boolean; inSection: number; lastOfBuild: boolean; nextIsAltDrop: boolean; root: number; sb: (step: number) => number }, notes: readonly LofiNote[]): LofiNote[];
}

function bassStackOf(seed: number, mood: DanceMood, own: { a: LofiStyle['bass']; b: LofiStyle['bass'] }, figuresOf: (b: LofiStyle['bass']) => readonly Figure[], drop: number): BassStack | null {
  const plan = BASS_PLANS[mood];
  if (!plan) return null;
  const r = layerStream(seed, 0x57ac);
  const pickR = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  // Each drop's partners in a drawn order, their figures (a call and its answer), and its phrases.
  const drops = [own.a, own.b].map((self) => {
    if (!plan.trade) return null;
    const partners = plan.trade.pool.filter(b => b !== self);
    if (r() < 0.5) partners.reverse();
    const figs = partners.map(p => [pickR(figuresOf(p)), pickR(figuresOf(p))] as const);
    const phrases = Array.from({ length: Math.ceil(drop / 4) }, () => weightedPick(r, plan.trade!.phrases));
    return { self, partners, figs, phrases };
  });
  const o = plan.over;
  const over = !!o && r() < o.chance;
  const fill = !!o && r() < o.fill;
  const texture = !!o && r() < o.texture;
  /** Whether a note of the bass (or, in a build, the travelling line) is sounding at `beat`. */
  const held = (notes: readonly LofiNote[], beat: number): boolean => notes.some(n => (n.voice === 'bass' || (n.voice === 'layer' && n.mod === 1)) && beat >= n.beat - 0.01 && beat < n.beat + n.dur);
  return {
    over,
    trade(alt, inSection, i) {
      const d = drops[alt ? 1 : 0];
      if (!d) return null;
      const who = d.phrases[Math.floor(inSection / 4)]?.[inSection % 4] ?? 0;
      if (who === 0) return null;
      const p = (who - 1) % d.partners.length;
      return { bass: d.partners[p]!, fig: d.figs[p]![i % 2]! };
    },
    overlay(at, notes) {
      if (!over || !o) return [];
      let fig: Figure | null = null;
      let vel = 0.62;
      if (at.lastOfBuild && at.nextIsAltDrop && fill) fig = CROAK_FILL;
      else if (o.in.includes(at.section)) {
        if (at.section === 'drop' && at.alt && texture && (at.inSection === 8 || at.inSection === 9)) {
          // A texture: the croak an octave over the bass, on its notes, for two bars.
          return notes.filter(n => n.voice === 'bass').map(n => ({ voice: 'layer' as const, midi: Math.min(63, n.midi + 12), beat: n.beat, dur: Math.min(0.5, n.dur), vel: 0.5, mod: LOFI_OVER }));
        }
        if (at.inSection % o.every === o.at && r() < o.call) { fig = pickR(CROAK_CALLS); vel = 0.66; }
      }
      if (!fig) return [];
      const out: LofiNote[] = [];
      for (const [step, len, how, above] of fig) {
        if (!held(notes, at.sb(step))) continue;   // never alone: only over the bass
        out.push({ voice: 'layer', midi: Math.min(63, at.root + above), beat: at.sb(step), dur: len / 4 - 0.02, vel, mod: LOFI_OVER + 8 * how });
      }
      return out.length >= 2 ? out : [];
    },
  };
}

/** How often a tune carries the tag. */
const TAG_CHANCE = 0.6;
type Tag = typeof LOFI_TAGS[number];
const TAG_CALM = new Set<LofiMood>(['warm', 'lateNight', 'rainy', ...LOFI_FLAVOURS, 'balearic', 'dream', 'fantasy', 'triphop', 'shoegaze', 'lofiHouse', 'botanica', 'privateSchool', 'noosa']);
const TAG_SMOOTH = new Set<LofiMood>(['jazz', 'swing', 'soul', 'rnb', 'citypop', 'blues', 'yacht', 'mandopop']);
const TAG_BAND = new Set<LofiMood>(['rock', 'metal', 'punk', 'ska', 'reggae', 'country', 'funk', 'afrobeat', 'spanish', 'straya', 'grunge', 'stoner', 'salsa', 'surf', 'oompa']);
const TAG_WORLD = new Set<LofiMood>(['persian', 'guzheng', 'koto', 'kora']);
/** The deliveries a style's tag is drawn from, by weight: whispered and sung in the calm styles, shouted in a band's, pitched and chopped in a club's. */
function tagWeights(mood: LofiMood): Array<readonly [Tag, number]> {
  if (TAG_CALM.has(mood)) return [['whisper', 4], ['spoken', 3], ['sung', 3], ['echo', 2], ['deep', 1]];
  if (TAG_SMOOTH.has(mood)) return [['spoken', 3], ['sung', 3], ['whisper', 2], ['crowd', 1], ['echo', 1], ['deep', 1]];
  if (TAG_BAND.has(mood)) return [['shout', 3], ['crowd', 3], ['spoken', 2], ['echo', 1], ['stutter', 1], ['deep', mood === 'metal' ? 3 : 1]];
  if (TAG_WORLD.has(mood)) return [['sung', 3], ['spoken', 2], ['whisper', 2], ['echo', 2]];
  const machine = mood === 'chiptune' || mood === 'electro' || mood === 'acid';
  return [['deep', 3], ['stutter', 3], ['shout', 2], ['crowd', 2], ['high', 2], ['robot', machine ? 4 : 2], ['echo', 2], ['spoken', 1]];
}

/**
 * The producer's tag (Andy, 2026-11-10: "a series of effects that say or shout 'lolly'...
 * similar to producers putting in their signature"). Most tunes say "Lolly" once: at the
 * top, as the moment before the first drop or chorus runs out (the word ending as the
 * drop hits), or on the last bar of the outro. The delivery suits the style. Drawn from a
 * stream of the tune's own, so adding the tag moved no other note of any tune.
 */
function withTag(bars: LofiBar[], seed: number, mood: LofiMood): LofiBar[] {
  // Scrambled first, so neighbouring seeds, which people type, draw unrelated tags:
  // mulberry32's first draws from seeds a step apart are alike.
  const rng = layerStream(seed, 0x7a6c1);
  if (rng() >= TAG_CHANCE || bars.length < 4) return bars;
  const weights = tagWeights(mood);
  let roll = rng() * weights.reduce((sum, [, w]) => sum + w, 0);
  let delivery: Tag = weights[0]![0];
  for (const [d, w] of weights) {
    roll -= w;
    if (roll < 0) { delivery = d; break; }
  }
  const firstDrop = bars.findIndex(b => b.section === 'drop');
  let lastOutro = -1;
  for (let i = bars.length - 1; i >= 0; i--) if (bars[i]!.section === 'outro') { lastOutro = i; break; }
  const where = rng();
  const [at, beat] = where < 0.5 || firstDrop < 1
    ? [0, 0]
    : where < 0.85 || lastOutro < 0 ? [firstDrop - 1, Math.max(0, lofiBarBeats(bars[0]!.tune) - 4 + (delivery === 'stutter' || delivery === 'deep' ? 2 : 2.5))] : [lastOutro, 0.5];
  const root = bars[at]!.tones[0] ?? bars.find(b => b.tones.length)?.tones[0] ?? 0;
  const note: LofiNote = { voice: 'tag', midi: placeIn(root, 55, 66), beat, dur: 1.5, vel: 0.85, mod: LOFI_TAGS.indexOf(delivery) };
  return bars.map((b, i) => (i === at ? { ...b, notes: [...b.notes, note] } : b));
}

/** A tune's own random stream for one layer: the seed scrambled first (MurmurHash3's finish), so neighbouring seeds draw unrelated choices. */
function layerStream(seed: number, salt: number): () => number {
  let h = (seed ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return mulberry32((h ^ (h >>> 16)) >>> 0);
}

type GoSpot = 'top' | 'into' | 'into2' | 'verse';
/**
 * Where a style's band or MC shouts "let's go" (or just "go!"), and how often: `chance` a
 * tune does at all, the `spots` it is drawn to (the top of the tune, into the first or the
 * second chorus or drop, or from the intro into the first verse), how often it is the one
 * word, how often the crowd shouts it, the beat the "go" falls on in the bar before a drop
 * (Sherbert's builds keep their breath before the drop, so there it falls on three), and the
 * chances of a second shout into the other drop and of a "go!" calling in the solo.
 */
interface GoPlan { chance: number; spots: Weights<GoSpot>; go: number; crowd: number; goBeat: number; again: number; solo: number }
const MC: GoPlan = { chance: 0.7, spots: [['into', 3], ['into2', 2]], go: 0.35, crowd: 0, goBeat: 3, again: 0.3, solo: 0 };
const GO_STYLES: Partial<Record<LofiMood, GoPlan>> = {
  ska: { chance: 0.7, spots: [['top', 2], ['into', 3]], go: 0, crowd: 0.5, goBeat: 3, again: 0, solo: 0 },
  punk: { chance: 0.75, spots: [['top', 2], ['into', 3]], go: 0.2, crowd: 0.6, goBeat: 2, again: 0, solo: 0.35 },
  rock: { chance: 0.55, spots: [['top', 1], ['into', 2], ['into2', 1]], go: 0.25, crowd: 0.3, goBeat: 3, again: 0.15, solo: 0.4 },
  metal: { chance: 0.5, spots: [['top', 1], ['into', 1]], go: 0.3, crowd: 0.3, goBeat: 3, again: 0, solo: 0.3 },
  funk: { chance: 0.5, spots: [['top', 2], ['into', 1]], go: 0.3, crowd: 0.2, goBeat: 3, again: 0, solo: 0.35 },
  soul: { chance: 0.35, spots: [['top', 1], ['into', 2]], go: 0.2, crowd: 0.3, goBeat: 3, again: 0, solo: 0.2 },
  hiphop: { chance: 0.6, spots: [['top', 1], ['verse', 1]], go: 0.15, crowd: 0, goBeat: 3, again: 0, solo: 0 },
  kpop: { chance: 0.5, spots: [['into', 1], ['into2', 1]], go: 0.2, crowd: 0.8, goBeat: 3, again: 0, solo: 0 },
  cpop: { chance: 0.45, spots: [['into', 1], ['into2', 1]], go: 0.2, crowd: 0.8, goBeat: 3, again: 0, solo: 0 },
  electro: { ...MC, chance: 0.3, again: 0 },
  dnb: { ...MC, chance: 0.32 }, dubstep: { ...MC, chance: 0.3 }, brostep: { ...MC, chance: 0.34 },
  sherbert: { chance: 0.55, spots: [['into', 1], ['into2', 1]], go: 0.3, crowd: 0, goBeat: 2, again: 0, solo: 0 },
  // A garage MC and a breakbeat MC call the drop in now and then.
  ukGarage: { ...MC, chance: 0.4, again: 0 }, breakbeat: { ...MC, chance: 0.35, again: 0 },
};
/** How ska's band calls "pick it up!": once, twice, called and answered by the crowd, or both twice over two bars. */
const PICK_FORMS: Weights<'once' | 'twice' | 'answer' | 'answer2'> = [['once', 3], ['twice', 3], ['answer', 4], ['answer2', 2]];

/**
 * The band's shouted phrases (Andy, 2026-11-13: 'ska also needs "pickitup" "woo" and "lets
 * go"', and "go" and "let's go" for the other styles a band or an MC would shout them in).
 * Knowing when is the point, so each is placed where a band would put it and a tune gets
 * only a few. Ska's band calls "pick it up!" over the skank in the intro or as a chorus
 * opens, often answered by the crowd; "let's go!" comes at the top or into the first
 * chorus, and one or two of a chorus's offbeat heys become a "woo". Elsewhere "let's go!"
 * or "go!" comes at the top, into a chorus or a drop, from the intro into the first verse,
 * or calls in the solo. The calm styles get none. A shout never falls on the producer's
 * tag or on another shout: it moves to its style's next spot, or the tune goes without.
 * Drawn from a stream of the tune's own, so the shouts moved no other note, and every
 * tune of a style without them composes as it did.
 */
function withBandShouts(bars: LofiBar[], seed: number, mood: LofiMood): LofiBar[] {
  const plan = GO_STYLES[mood];
  if (!plan || bars.length < 8) return bars;
  const rng = layerStream(seed, 0x5407a);
  const spb = 60 / bars[0]!.tune.bpm;
  // Every draw up front, in a fixed order, so one choice never shifts the next.
  const draw: ShoutDraws = { go: rng(), spot: rng(), word: rng(), crowd: rng(), again: rng(), solo: rng(), pick: rng(), pickForm: rng(), pickWhere: rng(), woo: rng(), woo2: rng(), wooAt: rng(), wooAt2: rng() };
  const out = bars.map(b => ({ ...b, notes: [...b.notes] }));
  const shout = shouter(out, spb);
  const runs = (section: LofiSection): number[] => out.flatMap((b, i) => (b.section === section && out[i - 1]?.section !== section ? [i] : []));
  const drops = runs('drop');
  const verse = runs('verse')[0] ?? -1;
  // Each spot's bar and beat for the "go" ("let's" comes before it), and the next to try.
  const spotAt = (spot: GoSpot): Array<[number, number]> => {
    if (spot === 'top') return [[0, 1], [0, 2]];
    const into = spot === 'verse' ? verse : drops[spot === 'into' ? 0 : 1] ?? -1;
    return into < 1 ? [] : [[into - 1, plan.goBeat], [into - 1, plan.goBeat - 1]];
  };
  const tryAt = (spots: Array<[number, number]>, word: Shout, crowd: boolean): number => {
    for (const [bar, beat] of spots) if (shout(bar, beat, word, crowd)) return bar;
    return -1;
  };
  let into = -1;
  if (draw.go < plan.chance) {
    const first = weightedPick(() => draw.spot, plan.spots);
    const crowd = draw.crowd < plan.crowd;
    // The drawn spot first, then the style's others, so a tag in the way moves the shout rather than losing the shout.
    for (const spot of [first, ...plan.spots.map(([s]) => s).filter(s => s !== first)]) {
      // The top of a tune is "let's go!"; going into a section it may be the one word.
      const word: Shout = spot !== 'top' && draw.word < plan.go ? 'go' : 'letsgo';
      const bar = tryAt(spotAt(spot), word, crowd);
      if (bar < 0) continue;
      into = spot === 'into' || spot === 'into2' ? bar + 1 : -1;
      // The bass genres' MC calls again into the other drop, the other way.
      const other = drops.find(d => d !== into);
      if (into >= 0 && other !== undefined && draw.again < plan.again) tryAt([[other - 1, plan.goBeat], [other - 1, plan.goBeat - 1]], word === 'go' ? 'letsgo' : 'go', false);
      break;
    }
  }
  // "Go!" calls the soloist in, on the last beat but one before a solo.
  const solo = runs('break')[0] ?? -1;
  if (solo > 0 && draw.solo < plan.solo && out[solo]!.notes.some(n => n.voice === 'lead')) tryAt([[solo - 1, 3], [solo - 1, 2.5]], 'go', draw.crowd < 0.5);
  if (mood === 'ska') skaCalls(out, draw, drops, into, shout);
  for (const b of out) b.notes.sort((a, c) => a.beat - c.beat);
  return out;
}

type Shout = typeof LOFI_SHOUTS[number];
interface ShoutDraws { go: number; spot: number; word: number; crowd: number; again: number; solo: number; pick: number; pickForm: number; pickWhere: number; woo: number; woo2: number; wooAt: number; wooAt2: number }
type Shouter = (bar: number, beat: number, which: Shout, crowd: boolean) => boolean;

/**
 * Shouts `which` in bar `bar` at `beat` (for "let's go", where the "go" falls), unless it
 * would sound over the producer's tag or another shout, before the tune starts, or in the
 * bar that holds the tag.
 * Returns whether it was placed.
 */
function shouter(out: LofiBar[], spb: number): Shouter {
  return (bar, beat, which, crowd) => {
    const b = out[bar];
    // The tag has its bar to itself: a shout beside it would crowd the moment.
    if (!b?.tones.length || b.notes.some(n => n.voice === 'tag')) return false;
    const phrase = SHOUT(which) >= LOFI_SHOUT_PHRASES;
    const note: LofiNote = { voice: 'hey', midi: placeIn(b.tones[0]!, 55, 66), beat, dur: which === 'pickitup' ? 2 : phrase ? 1 : 0.4, vel: crowd ? 0.8 : 0.86, mod: SHOUT(which) + (crowd ? LOFI_SHOUT_CROWD : 0) };
    const [from, to] = shoutSpan(bar, note, spb);
    if (from < 0) return false;
    for (let i = Math.max(0, bar - 2); i <= Math.min(out.length - 1, bar + 2); i++) {
      for (const n of out[i]!.notes) {
        if (n.voice !== 'hey' && n.voice !== 'tag') continue;
        const at = (i * 4 + n.beat) * spb;
        const [a, z] = n.voice === 'tag' ? [at - 0.05, at + 1.05 + 1.5 * spb] : shoutSpan(i, n, spb);
        if (to > a && from < z) return false;
      }
    }
    b.notes.push(note);
    return true;
  };
}

/**
 * Ska's own calls: "pick it up!" in the intro (over the band, or bringing it in when the
 * keys play the intro alone) or as a chorus opens (the chorus that "let's go!" did not
 * lead into), once, twice, or called by one voice and shouted back by the crowd; and one or two of a chorus's offbeat heys turned into a
 * "woo", just after the backbeat. A "pick it up!" that opens a chorus takes the place of
 * the heys it would sound over.
 */
function skaCalls(out: LofiBar[], draw: ShoutDraws, drops: number[], into: number, shout: Shouter): void {
  if (draw.pick < 0.85) {
    const form = weightedPick(() => draw.pickForm, PICK_FORMS);
    // [bar offset, beat, crowd] for each call of the form.
    const calls: Array<[number, number, boolean]> = form === 'once' ? [[0, 0, false]]
      : form === 'twice' ? [[0, 0, false], [0, 2, false]]
        : form === 'answer' ? [[0, 0, false], [0, 2, true]]
          : [[0, 0, false], [0, 2, false], [1, 0, true], [1, 2, true]];
    const intro = out.findIndex(b => b.section !== 'intro');
    const chorus = drops.filter(d => d !== into);
    // Over the skank when the band plays the intro; when the keys play it alone, the call
    // comes in its last bar, bringing the band in.
    const span = calls[calls.length - 1]![0];
    const band = out[1]?.layers.includes('bass') ?? false;
    const inIntro = band ? [1, 2] : [intro - 1 - span];
    const starts = draw.pickWhere < 0.5 ? [...inIntro, ...chorus] : [...chorus, ...inIntro];
    for (const at of starts) {
      if (at < 1 || (at < intro && at + span >= intro)) continue;
      // Opening a chorus, the calls take the place of the plain heys they would sound over.
      const kept = calls.map(([offset]) => out[at + offset]?.notes.slice() ?? []);
      if (at >= intro) {
        for (const [offset, beat] of calls) {
          const bar = out[at + offset];
          if (bar) bar.notes = bar.notes.filter(n => !(n.voice === 'hey' && (n.mod ?? 0) === 0 && n.beat >= beat - 0.25 && n.beat < beat + 2));
        }
      }
      if (calls.every(([offset, beat, crowd]) => shout(at + offset, beat, 'pickitup', crowd))) break;
      // Not room for the whole call here: the bars go back as they were, and the next place is tried.
      calls.forEach(([offset], k) => { const bar = out[at + offset]; if (bar) bar.notes = kept[k]!; });
    }
  }
  // The woo: an offbeat hey just after the backbeat, in a chorus but not its opening bar.
  const wants = draw.woo < 0.9 ? (draw.woo2 < 0.4 ? 2 : 1) : 0;
  for (const pick of [draw.wooAt, draw.wooAt2].slice(0, wants)) {
    const heys = out.flatMap((b, i) => (b.section === 'drop' && out[i - 1]?.section === 'drop'
      ? b.notes.filter(n => n.voice === 'hey' && (n.mod ?? 0) === 0 && (n.beat === 1.5 || n.beat === 3.5)).map(n => [b, n] as const) : []));
    if (heys.length) {
      const [b, n] = heys[Math.floor(pick * heys.length)]!;
      b.notes[b.notes.indexOf(n)] = { ...n, mod: SHOUT('woo') };
      continue;
    }
    let last = -1;
    for (let i = 0; i < out.length; i++) if (out[i]!.section === 'drop') last = i;
    if (last > 0) shout(last, 3.5, 'woo', false);
  }
}

/** Where a shout sounds, in seconds from the top: a phrase from its first consonant to its last vowel's end, a word from its start. */
function shoutSpan(bar: number, n: LofiNote, spb: number): [number, number] {
  const at = (bar * 4 + n.beat) * spb;
  const which = LOFI_SHOUTS[(n.mod ?? 0) % LOFI_SHOUT_CROWD];
  if (which === 'pickitup') return [at - 0.07, at + 2 * lofiShoutStep('pickitup', spb) + 0.24];
  if (which === 'letsgo') return [at - lofiShoutStep('letsgo', spb) - 0.08, at + 0.4];
  if (which === 'go') return [at - 0.06, at + 0.4];
  if (which === 'hohoho') return [at - 0.1, at + 2 * lofiShoutStep('hohoho', spb) + 0.5];
  return [at - 0.03, at + 0.45];
}

/** Build one tune's bars, before the tag. */
function composeTuneBars(seed: number, mood: LofiMood, fixed: Partial<LofiStyle> = {}, target?: number): LofiBar[] {
  // A retired lead (an old link's, a saved tune's) plays the lead that took its place.
  if (fixed.lead && isRetiredLead(fixed.lead)) fixed = { ...fixed, lead: liveLead(fixed.lead) };
  if (mood === 'botanica') return composeBotanica(seed, fixed, BOTANICA_KIT);
  if (mood === 'noosa') return composeNoosa(seed, fixed, NOOSA_KIT);
  if (isDanceMood(mood)) return composeDanceTune(seed, mood, fixed, undefined, target);
  const rng = mulberry32(seed >>> 0);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)] as T;
  const range = ([lo, hi]: [number, number]): number => lo + rng() * (hi - lo);
  const chance = (p: number): boolean => rng() < p;
  const lean = LEAN[mood];

  const key = Math.floor(rng() * 12);
  const style = drawStyle(rng, mood, fixed);
  const halfTime = style.groove === 'halfTime';
  const bpm = Math.round(range(lean.bpm) * (halfTime ? 1.12 : 1));
  const swing = Math.round(range(style.groove === 'lazy' ? [0.6, 0.64] : lean.swing) * 100) / 100;
  const swing8 = style.groove === 'shuffle' ? Math.round(range([0.6, 0.66]) * 100) / 100 : 0.5;
  const pool = lean.minor ? MINOR : MAJOR;
  const progA = vary(pick(pool), chance);
  let base = pick(pool);
  for (let tries = 0; base === progA && tries < 4; tries++) base = pick(pool);
  const progB = vary(base, chance);
  const chords = [progA.map(s => chordOf(key, s)), progB.map(s => chordOf(key, s))];
  const penta = (lean.minor ? PENTA_MINOR : PENTA_MAJOR).map(i => (key + i) % 12);
  const hasLead = style.lead !== 'none';
  const parts = arrange(rng, hasLead, mood === 'sings');
  const total = parts.reduce((s, p) => s + p.bars, 0) + 1;
  const info: LofiTuneInfo = {
    seed: seed >>> 0, mood, bpm, swing, swing8, style,
    key: `${NAMES[key]} ${lean.minor ? 'minor' : 'major'}`,
    progressions: [chords[0]!.map(c => c.name), chords[1]!.map(c => c.name)],
    bars: total,
  };

  const kickSteps = pick(KICKS[style.groove]);
  // Three motifs: the verse's, the second progression's, and a busier one for a lead feature.
  const motifs = [motif(rng, lean.busy), motif(rng, lean.busy), motif(rng, Math.min(1, lean.busy + 0.4))];
  let prevVoicing: number[] | null = null;
  let prevLead = 72;
  const sb = (step: number): number => stepBeat(step, swing, swing8);
  const loose = style.groove === 'lazy' ? 0.035 : 0.012;   // how far hands drift off the grid

  const bars: LofiBar[] = [];
  let index = 0;
  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi]!;
    const prog = chords[part.prog]!;
    const has = (l: LofiLayer): boolean => part.layers.includes(l);
    // The fade runs across the whole ending, both of its parts.
    const outroStart = parts.findIndex(p => p.section === 'outro');
    for (let i = 0; i < part.bars; i++, index++) {
      const slot = Math.floor(i / style.chordBars);
      const firstOfChord = i % style.chordBars === 0;
      const chord = prog[slot % prog.length]!;
      const nextChord = prog[(slot + 1) % prog.length]!;
      const notes: LofiNote[] = [];
      const partEnd = i === part.bars - 1;
      const [o0, o1] = part.open ?? [1, 1];
      const open = o0 + (o1 - o0) * (part.bars > 1 ? i / (part.bars - 1) : 1);
      let level = 1;
      if (part.section === 'outro') {
        const intoOutro = parts.slice(outroStart, pi).reduce((s, p) => s + p.bars, 0) + i;
        level = part.fade || intoOutro > 0 ? 1 - (intoOutro + 1) * 0.17 : 1;
      }
      const feature = part.feature;
      const leadOn = hasLead && has('lead');

      // KEYS: one voicing per chord; how often it is struck depends on the style.
      if (firstOfChord) prevVoicing = voiceLead(voicingClasses(chord), prevVoicing);
      const voicing = prevVoicing ?? [];
      if (has('keys')) {
        const span = style.chordBars * 4;   // beats the chord lasts
        const soft = part.section === 'intro' || part.section === 'outro' || part.section === 'break';
        // While the lead or the bass has the front, the keys hold the chord; when the
        // keys have it, they play more than their usual pattern.
        let comp: LofiStyle['comp'] = style.comp;
        if (feature === 'keys') comp = style.comp === 'hold' || style.comp === 'sparse' ? 'arp' : style.comp;
        else if (soft || leadOn || feature === 'bass') comp = 'hold';
        const strike = (beat: number, len: number, vel: number, spread: number): void => {
          voicing.forEach((p, n) => {
            notes.push({ voice: 'keys', midi: p, beat: beat + n * spread, dur: len, vel: clamp01(vel + (n === voicing.length - 1 ? 0.05 : 0) + (rng() - 0.5) * 0.08) });
          });
        };
        // A chord that started in a part before this one is struck again where the keys come in.
        const enter = firstOfChord || i === 0;
        const left = (style.chordBars - (i % style.chordBars)) * 4;
        if (comp === 'hold') {
          if (enter) strike(0, Math.min(span, left) - 0.25, 0.58, 0.012 + rng() * 0.02);
        } else if (comp === 'sparse') {
          if (enter) strike(0, Math.min(span, left) - 0.25, 0.58, 0.015 + rng() * 0.02);
          else if (chance(0.5)) strike(sb(10), 1.4, 0.4, 0.02);   // a quiet touch in the chord's second bar
          if (style.chordBars === 1 && chance(0.25)) strike(sb(10), 1.4, 0.38, 0.02);
        } else if (comp === 'arp') {
          // A broken chord, a few notes a beat apart, each left to ring; in a chord's second
          // bar just two notes answer the chord.
          const order = (enter ? (style.chordBars === 2 ? [0, 1, 2, 3] : [0, 2, 3]) : [3, 1]).filter(n => n < voicing.length);
          order.forEach((n, j) => {
            const step = enter ? j * 4 : 6 + j * 6;
            notes.push({ voice: 'keys', midi: voicing[n]!, beat: sb(step), dur: Math.max(1, 3.6 - sb(step)), vel: clamp01((enter ? 0.48 : 0.38) + (rng() - 0.5) * 0.1) });
          });
        } else {
          strike(0, 1.8, 0.55, 0.015);
          strike(sb(10), 1.4, 0.45, 0.02);
        }
      }

      // BASS
      if (has('bass')) {
        const root = placeIn(chord.root, 36, 47);
        const fifth = root + 7 <= 50 ? root + 7 : root - 5;
        const third = placeIn(chord.tones[1]!, root, root + 11);
        if (feature === 'bass') {
          // A walking line: a note a beat, chord tones, then a step into the next root.
          const target = placeIn(nextChord.root, 36, 47);
          const line = [root, chance(0.5) ? third : fifth, chance(0.5) ? fifth : root + 12 <= 52 ? root + 12 : third, target + (target > root ? -1 : 1)];
          line.forEach((m, b) => {
            notes.push({ voice: 'bass', midi: m, beat: b === 0 ? 0 : sb(b * 4) + (rng() - 0.5) * 0.02, dur: 0.85, vel: b === 0 ? 0.82 : 0.66 });
          });
        } else if (style.groove === 'sparse' || !has('kick')) {
          notes.push({ voice: 'bass', midi: root, beat: 0, dur: 3.2, vel: 0.8 });
        } else if (style.groove === 'bossa') {
          // The bossa bass: root and fifth, each held into the next.
          notes.push({ voice: 'bass', midi: root, beat: 0, dur: 1.4, vel: 0.8 });
          notes.push({ voice: 'bass', midi: fifth, beat: sb(6), dur: 0.45, vel: 0.62 });
          notes.push({ voice: 'bass', midi: fifth, beat: sb(8), dur: 1.4, vel: 0.72 });
          notes.push({ voice: 'bass', midi: root, beat: sb(14), dur: 0.45, vel: 0.6 });
        } else {
          const walk = chance(0.45);
          notes.push({ voice: 'bass', midi: root, beat: 0, dur: walk ? 0.75 : 1.6, vel: 0.82 });
          if (walk) notes.push({ voice: 'bass', midi: chance(0.5) ? root : root + 12 <= 52 ? root + 12 : root, beat: sb(3), dur: 0.6, vel: 0.62 });
          notes.push({ voice: 'bass', midi: chance(0.6) ? root : fifth, beat: sb(halfTime ? 11 : 10), dur: 0.9, vel: 0.7 });
          const changing = i % style.chordBars === style.chordBars - 1 && nextChord.root !== chord.root;
          if (changing && chance(0.45)) notes.push({ voice: 'bass', midi: placeIn(nextChord.root, 36, 47) + (chance(0.5) ? 1 : -1), beat: sb(14), dur: 0.4, vel: 0.6 });
        }
      }

      // LEAD
      if (leadOn) {
        const mo = motifs[feature === 'lead' ? 2 : part.prog]!;
        const answer = i % 2 === 1;
        const bar = mo[i % 2]!;
        for (let n = 0; n < bar.length; n++) {
          const { step, move, len } = bar[n]!;
          let pitch = stepScale(prevLead, answer && n === bar.length - 1 ? -Math.abs(move) : move, penta);
          if (step % 8 === 0 || n === bar.length - 1) pitch = nearestTone(pitch, chord.tones);   // strong beats sit on the chord
          // Keep the lead in its range by whole octaves, so a note snapped to the chord stays a chord tone.
          while (pitch < 64) pitch += 12;
          while (pitch > 84) pitch -= 12;
          prevLead = pitch;
          notes.push({ voice: 'lead', midi: pitch, beat: sb(step) + (rng() - 0.5) * 0.02, dur: len / 4, vel: clamp01((feature === 'lead' ? 0.56 : 0.5) + (rng() - 0.5) * 0.14) });
        }
      }

      // DRUMS
      const backbeat = style.snare === 'rim' ? 'rim' : 'snare';
      const drumsFront = feature === 'drums';
      if (has('kick')) {
        for (const s of kickSteps) notes.push({ voice: 'kick', midi: 0, dur: 0, beat: sb(s) + (s ? (rng() - 0.5) * loose : 0), vel: s === 0 ? 0.9 : 0.74 });
      }
      if (has('snare') && style.groove === 'bossa') {
        for (const s of CLAVE) notes.push({ voice: 'rim', midi: 0, dur: 0, beat: sb(s) + (rng() - 0.5) * loose, vel: s === 0 ? 0.62 : 0.5 });
      } else if (has('snare')) {
        const hits = halfTime ? [8] : style.groove === 'sparse' ? [12] : [4, 12];
        for (const s of hits) notes.push({ voice: backbeat, midi: 0, dur: 0, beat: s / 4 + 0.02 + rng() * (style.groove === 'lazy' ? 0.04 : 0.012), vel: 0.78 + (rng() - 0.5) * 0.08 });
        if (style.groove !== 'sparse' || drumsFront) {
          for (const s of [7, 9, 15]) if (chance(drumsFront ? 0.4 : 0.14)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(s), vel: 0.2 });   // ghosts
        }
      }
      if (has('hats') && style.hats !== 'none') {
        const openOne = i % 4 === 3 && style.hats === 'hat' && chance(0.6);
        const every = style.groove === 'sparse' && !drumsFront ? 4 : 2;
        for (let s = 0; s < 16; s += every) {
          if (openOne && s === 14) { notes.push({ voice: 'openHat', midi: 0, dur: 0, beat: sb(s), vel: 0.42 }); continue; }
          notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(s) + (rng() - 0.5) * loose, vel: clamp01((s % 4 === 2 ? 0.46 : 0.34) + (rng() - 0.5) * 0.1) });
          if (every === 2 && chance((drumsFront ? 0.3 : 0.1) * lean.busy)) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(s + 1), vel: 0.2 });
        }
      } else if (has('hats') && style.hats === 'none' && part.layers.length <= 2) {
        // A kit with no hats still needs something to count in an intro or ending made of hats.
        for (const s of [2, 6, 10, 14]) notes.push({ voice: 'rim', midi: 0, dur: 0, beat: sb(s), vel: 0.3 });
      }
      if ((partEnd || i % 8 === 7) && has('snare') && part.section !== 'outro') {   // a small fill to turn the phrase
        if (has('kick') && chance(0.5)) notes.push({ voice: 'kick', midi: 0, dur: 0, beat: sb(13), vel: 0.6 });
        notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(15), vel: drumsFront ? 0.45 : 0.32 });
      }

      notes.sort((a, b) => a.beat - b.beat);
      bars.push({ tune: info, index, section: part.section, feature, layers: part.layers, chord: chord.name, tones: chord.tones, notes, open, level });
    }
  }
  bars.push({ tune: info, index, section: 'rest', layers: [], chord: '', tones: [], notes: [], open: 0.3, level: 0 });
  return bars;
}

/** An endless stream of bars from `seed`: one tune after another. */
export function lofiStream(seed: number, opts: LofiOptions): LofiStream {
  let tuneSeed = seed >>> 0;
  let bars = composeLofiTune(tuneSeed, opts.mood, opts.style);
  let at = 0;
  return {
    next(): LofiBar {
      if (at >= bars.length) {
        // A repeating stream keeps the same bars: composing is deterministic, so the
        // tune would come out identical anyway.
        if (!opts.repeat) {
          tuneSeed = nextLofiSeed(tuneSeed);
          bars = composeLofiTune(tuneSeed, opts.mood, opts.style);
        }
        at = 0;
      }
      return bars[at++]!;
    },
  };
}

/**
 * A track of about `target` bars that ends the way a song does: whole tunes from the
 * stream, and the last one cut at the end of a phrase and finished with its own outro, its
 * fade and the rest bar, rather than stopped wherever the count runs out. So the length
 * flexes: a tune that would lose only its last few bars plays whole, a later tune that
 * would get less than 16 bars before its outro is left out, and a cut is made where a phrase ends and a
 * build is not about to break into a drop. Electronic songs can fit their sections
 * to the requested length before writing the notes.
 */
export function lofiTrack(seed: number, opts: Omit<LofiOptions, 'repeat'> & { tag?: LofiTagChoice; blend?: LofiMood }, target: number): LofiBar[] {
  const fitted = fitTrack(seed, opts, target);
  const blended = opts.blend && opts.blend !== opts.mood && isBlendableMood(opts.mood) && isBlendableMood(opts.blend)
    ? blendBars(fitted, fitTrack((seed ^ 0xb1e4d) >>> 0, { mood: opts.blend }, target), opts.mood, opts.blend)
    : fitted;
  return opts.tag ? retag(blended, opts.tag) : blended;
}

/** A person's choice of the producer's tag: none, or one delivery for every tag in the track. */
export type LofiTagChoice = 'off' | typeof LOFI_TAGS[number];

/**
 * The track with the tag a person chose: none at all, or every tag the composer placed
 * said that way, and one at the top when the composer placed none.
 */
function retag(bars: LofiBar[], choice: LofiTagChoice): LofiBar[] {
  const has = bars.some(b => b.notes.some(n => n.voice === 'tag'));
  const mod = LOFI_TAGS.indexOf(choice as typeof LOFI_TAGS[number]);
  return bars.map((b, i) => {
    if (choice === 'off') return has ? { ...b, notes: b.notes.filter(n => n.voice !== 'tag') } : b;
    if (b.notes.some(n => n.voice === 'tag')) return { ...b, notes: b.notes.map(n => (n.voice === 'tag' ? { ...n, mod } : n)) };
    if (has || i !== 0) return b;
    const root = b.tones[0] ?? bars.find(x => x.tones.length)?.tones[0] ?? 0;
    // The tag takes the top of the track: a "let's go!" the band shouted there gives way.
    const notes = b.notes.filter(n => !(n.voice === 'hey' && (n.mod ?? 0) % LOFI_SHOUT_CROWD >= LOFI_SHOUT_PHRASES && n.beat < 3));
    return { ...b, notes: [...notes, { voice: 'tag', midi: placeIn(root, 55, 66), beat: 0, dur: 1.5, vel: 0.85, mod }] };
  });
}

function fitTrack(seed: number, opts: Omit<LofiOptions, 'repeat'>, target: number): LofiBar[] {
  const out: LofiBar[] = [];
  let tuneSeed = seed >>> 0;
  for (;;) {
    const left = target - out.length;
    const tune = produceTune(tuneSeed, opts.mood, opts.style ?? {}, left);
    if (tune.length <= left + FIT_SLACK) { out.push(...tune); }
    else if (out.length > 0 && left < FIT_SLACK) break;
    else {
      // The outro: the tune's last run of outro bars, and the rest bar that follows.
      let from = tune.length;
      while (from > 0 && (tune[from - 1]!.section === 'outro' || tune[from - 1]!.section === 'rest')) from--;
      const outro = tune.slice(from);
      const want = left - outro.length;
      const minCut = out.length > 0 ? FIT_PART : 4;
      let cut = 0;
      let best = Infinity;
      for (let i = minCut; i <= from; i += 4) {
        if (tune[i - 1]!.section === 'build') continue;   // a build must break into its drop
        if (out.length > 0 && i + outro.length > left + FIT_SLACK) continue;
        const ends = i === from || tune[i]!.section !== tune[i - 1]!.section;
        const miss = Math.abs(i - want) + (ends ? 0 : 2);
        if (miss < best) { best = miss; cut = i; }
      }
      // A later tune joins only with a real part of itself within slack: an intro run
      // straight into an outro is a scrap, and the track ends better on the previous song.
      if (out.length > 0 && cut < FIT_PART) break;
      if (cut === 0) cut = Math.min(from, 4);
      out.push(...tune.slice(0, cut), ...outro);
      break;
    }
    if (out.length >= target) break;
    tuneSeed = nextLofiSeed(tuneSeed);
  }
  return out;
}
/** How many bars a track's length may flex to keep a tune whole or leave a scrap of one out. */
const FIT_SLACK = 8;
/** The least of a later tune a track will hold, its outro aside: past its intro and into its first section. */
const FIT_PART = 16;

/** How long one tune lasts, in seconds: its bars at its tempo (four beats a bar, unless the tune says otherwise). */
export function lofiTuneSeconds(seed: number, mood: LofiMood): number {
  const bars = composeLofiTune(seed >>> 0, mood);
  return bars.length * lofiBarSeconds(bars[0]!.tune);
}

// ── the dance genres ──────────────────────────────────────────────────────

/** How each dance genre leans its tunes. */
export interface DanceLean {
  bpm: [number, number];
  /** The chance a tune is in a minor key. */
  minor: number;
  groove: LofiStyle['groove'];
  chordBars: 1 | 2;
  keys: Weights<LofiStyle['keys']>;
  lead: Weights<LofiStyle['lead']>;
  bass: Weights<LofiStyle['bass']>;
  snare: Weights<LofiStyle['snare']>;
  kick: [number, number];
  kickLen: [number, number];
  /** How hard the music pumps under the kick. */
  duck: [number, number];
  /** The chance of the sampler grit. */
  crunch: number;
  /** Swing on the sixteenths (0.5 is straight). */
  swing: number;
  /** Bars in the intro, the choice of build lengths, and bars in each drop and in the breakdown. */
  intro: number;
  build: readonly number[];
  drop: number;
  breakdown: number;
  /** The chord vocabulary: sugar's jazz-major, plain pop, rock's three chords, Spanish (the Andalusian cadence), the twelve-bar blues, country's three chords or swing's sixths, or sherbert's future-bass sevenths and ninths. */
  harmony: 'jazz' | 'pop' | 'rock' | 'spanish' | 'blues' | 'country' | 'swing' | 'future' | 'modal' | 'afro' | 'house' | 'surf' | 'yacht' | 'festive';
  /** A modal genre's modes (a Persian dastgah, a Japanese scale, a Mande tuning): one is drawn per tune, see Mode. */
  modes?: readonly Mode[];
  /** Swing on the eighths (0.5 is straight, about 0.67 a triplet swing). */
  swing8?: number;
  /** A twelve-bar song: choruses of twelve bars, no pre-chorus. */
  twelve?: boolean;
  /** The melody's own scale, major and minor (otherwise the genre's harmony picks one). */
  scale?: readonly [readonly number[], readonly number[]];
  /** The room's and the tape wobble's range, when not the dance genres' usual. */
  room?: readonly [number, number];
  wow?: readonly [number, number];
  /** A band genre (rock, Spanish guitar): verses and choruses, a pre-chorus fill in place of a riser, a solo in the break. */
  band?: boolean;
  /** The hats, when not the closed hat. */
  hats?: LofiStyle['hats'];
  /** Crackle and hiss (LofiStyle.dust), when not the dance genres' clean 0.15. */
  dust?: number;
  /** Whether the drop is a groove the melody sings over from the start (sugar), or the bass's alone at first. */
  singingDrop: boolean;
  busy: number;
  /** The keys of the quieter sections (intro, breakdown, outro). */
  softKeys: Weights<LofiStyle['keys']>;
  /** The keys of a verse, when it is quieter than the chorus (grunge's clean verse before its loud chorus). */
  verseKeys?: Weights<LofiStyle['keys']>;
  /** The bass of a groove verse, and of the second drop (its switch-up). */
  verseBass: Weights<LofiStyle['bass']>;
  switchBass: Weights<LofiStyle['bass']>;
}

/**
 * A mode for the modal genres: its name (shown as the tune's key, "D Shur"), its scale in
 * semitones, the degrees its chords may stand on, and how its quarter-tone steps sit (a
 * Persian koron: the scale degree and how far it is moved, -0.5 a quarter-tone flat). The
 * chords avoid the koron degrees, as an ensemble does, so the keys never fight the melody.
 * `power` voices each chord as its root and fifth (a drone), otherwise a triad of the mode.
 */
interface Mode { name: string; scale: readonly number[]; degrees: readonly number[]; koron?: Readonly<Record<number, number>>; power?: boolean }

/** Persian dastgahs and avazes, with the koron each lowers or raises a quarter-tone. */
const DASTGAH: readonly Mode[] = [
  { name: 'Shur', scale: [0, 2, 3, 5, 7, 8, 10], koron: { 2: -0.5 }, degrees: [0, 10, 8, 5], power: true },
  { name: 'Homayoun', scale: [0, 2, 4, 5, 7, 8, 10], koron: { 2: -0.5 }, degrees: [0, 5, 10], power: true },
  { name: 'Chahargah', scale: [0, 2, 4, 5, 7, 9, 11], koron: { 2: -0.5, 9: -0.5 }, degrees: [0, 5, 4], power: true },
  { name: 'Mahur', scale: [0, 2, 4, 5, 7, 9, 11], degrees: [0, 5, 7, 9], power: true },
  { name: 'Esfahan', scale: [0, 2, 3, 5, 7, 8, 11], degrees: [0, 5, 8, 7], power: true },
];
/** Japanese scales: the in (miyako-bushi) with its half steps, the bright yo, and the Ryukyu scale of Okinawa. */
const JAPANESE: readonly Mode[] = [
  { name: 'in', scale: [0, 1, 5, 7, 8], degrees: [0, 5, 1], power: true },
  { name: 'in', scale: [0, 1, 5, 7, 8], degrees: [0, 5, 8], power: true },
  { name: 'yo', scale: [0, 2, 5, 7, 9], degrees: [0, 5, 7, 2], power: true },
  { name: 'Ryukyu', scale: [0, 4, 5, 7, 11], degrees: [0, 5, 4], power: true },
];
/** The kora's tunings: sauta (with its raised fourth), silaba (major) and tomora (with a minor third). */
const KORA_TUNINGS: readonly Mode[] = [
  { name: 'sauta', scale: [0, 2, 4, 6, 7, 9, 11], degrees: [0, 7, 2] },
  { name: 'silaba', scale: [0, 2, 4, 5, 7, 9, 11], degrees: [0, 5, 7] },
  { name: 'tomora', scale: [0, 2, 3, 5, 7, 9, 10], degrees: [0, 5, 10, 3] },
];

const DANCE: Record<BandMood, DanceLean> = {
  // Drum and bass's flavours (DNB_FLAVOURS). Jump-up: bouncing mid-range stabs over the sub, bright and cheeky.
  dnbJump: {
    bpm: [174, 178], minor: 0.85, groove: 'twoStep', chordBars: 2,
    keys: [['pluck', 3], ['acidArp', 2], ['pad', 2], ['organ', 1]], lead: [['airVocal', 1], ['pulse', 3], ['synthwave', 3], ['glideLead', 2], ['chop', 2], ['chip', 2], ['riff', 1], ['none', 2]],
    bass: [['jump', 1]], snare: [['snare', 5], ['clap', 1]], kick: [58, 66], kickLen: [0.14, 0.22], duck: [1.2, 1.5], crunch: 0.25,
    swing: 0.5, intro: 16, build: [8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: false, busy: 0.75,
    softKeys: [['pad', 2], ['pluck', 2], ['felt', 1]], verseBass: [['reese', 1]], switchBass: [['jump', 2], ['reese', 1]],
  },
  // Dark: a hard-driven reese that tears, minor, few notes above the bass, long tense builds.
  dnbDark: {
    bpm: [172, 176], minor: 1, groove: 'twoStep', chordBars: 2,
    keys: [['pad', 4], ['acidArp', 2], ['choir', 1], ['strings', 1]], lead: [['airVocal', 1], ['none', 4], ['angel', 2], ['glideLead', 1], ['bells', 1], ['metal', 1], ['cello', 1]],
    bass: [['reese', 1]], snare: [['snare', 5]], kick: [52, 58], kickLen: [0.22, 0.3], duck: [1.2, 1.5], crunch: 0.3,
    swing: 0.5, intro: 16, build: [8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: false, busy: 0.4,
    softKeys: [['pad', 3], ['felt', 2], ['choir', 1]], verseBass: [['reese', 1]], switchBass: [['reese', 2], ['growl', 1], ['acidSaw', 1]],
  },
  // Liquid: the soaring one. Rhodes, strings and pads on jazz chords, a voice or a flute singing over the drop, a soft reese.
  dnbLiquid: {
    bpm: [170, 175], minor: 0.45, groove: 'twoStep', chordBars: 2,
    keys: [['rhodes', 3], ['pad', 3], ['strings', 2], ['grand', 2]], lead: [['airVocal', 5], ['chop', 3], ['vibes', 2], ['flute', 2], ['harp', 1], ['angel', 2], ['trumpet', 1], ['guitar', 1]],
    bass: [['reese', 1]], snare: [['snare', 3], ['rim', 1], ['clap', 1]], kick: [55, 62], kickLen: [0.22, 0.3], duck: [0.9, 1.2], crunch: 0,
    swing: 0.5, intro: 16, build: [8], drop: 16, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.7,
    room: [1.1, 1.6],
    softKeys: [['rhodes', 2], ['pad', 2], ['grand', 1]], verseBass: [['reese', 1]], switchBass: [['reese', 1]],
  },
  // Deep: led by its sub. A long 808 or a soft reese, sparse pads, room between the drums.
  dnbDeep: {
    bpm: [170, 174], minor: 0.9, groove: 'twoStep', chordBars: 2,
    keys: [['pad', 4], ['rhodes', 1], ['felt', 1]], lead: [['airVocal', 1], ['none', 4], ['vibes', 1], ['kalimba', 1], ['bells', 1], ['angel', 1]],
    bass: [['eight', 2], ['reese', 1]], snare: [['rim', 2], ['snare', 3]], kick: [50, 56], kickLen: [0.26, 0.34], duck: [1, 1.3], crunch: 0,
    swing: 0.5, intro: 16, build: [8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: false, busy: 0.35,
    room: [1.1, 1.5],
    softKeys: [['pad', 3], ['felt', 1]], verseBass: [['eight', 1]], switchBass: [['reese', 1], ['eight', 1]],
  },
  // Rave: old hardcore's piano and organ stabs, chopped voices and saw chords over the breaks.
  dnbRave: {
    bpm: [168, 176], minor: 0.4, groove: 'twoStep', chordBars: 1,
    keys: [['grand', 3], ['supersaw', 3], ['houseOrgan', 2], ['pluck', 1]], lead: [['airVocal', 3], ['chop', 5], ['pulse', 2], ['synthwave', 2], ['chip', 1]],
    bass: [['reese', 2], ['jump', 1]], snare: [['snare', 3], ['clap', 2]], kick: [55, 62], kickLen: [0.22, 0.3], duck: [1.1, 1.4], crunch: 0.4,
    swing: 0.5, intro: 8, build: [8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.85,
    softKeys: [['pad', 2], ['grand', 2]], verseBass: [['reese', 1]], switchBass: [['reese', 1], ['jump', 1]],
  },
  // Italo disco: a kick on every beat, a sequenced synth bass running in octaves, bright
  // synth brass and plucked arpeggios, claps and a cowbell, a simple tune that sings.
  italo: {
    bpm: [116, 128], minor: 0.75, groove: 'disco', chordBars: 2,
    keys: [['pluck', 3], ['brass', 2], ['supersaw', 2], ['pad', 1]], lead: [['synthwave', 3], ['pulse', 2], ['bells', 2], ['chop', 1]],
    bass: [['synth', 3], ['pulse', 1]], snare: [['clap', 4], ['snare', 1]], kick: [50, 56], kickLen: [0.28, 0.36], duck: [0.9, 1.3], crunch: 0,
    swing: 0.5, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.75,
    softKeys: [['pad', 2], ['pluck', 2]], verseBass: [['synth', 1]], switchBass: [['synth', 3], ['pulse', 1]],
  },
  // Balearic: sunset music. A slow, easy groove with hand drums, a deep round bass under
  // Rhodes and pads, a nylon guitar, and a plucked or blown lead from around the sea.
  balearic: {
    bpm: [90, 110], minor: 0.55, groove: 'bossa', chordBars: 2,
    keys: [['rhodes', 3], ['pad', 3], ['nylon', 2], ['grand', 1]], lead: [['nylon', 3], ['kora', 2], ['vibes', 2], ['harp', 1], ['tar', 1], ['ney', 1], ['flute', 2], ['trumpet', 1]],
    bass: [['round', 3], ['deep', 2], ['upright', 1]], snare: [['rim', 3], ['snap', 2], ['clap', 1]], kick: [46, 52], kickLen: [0.4, 0.55], duck: [0.5, 0.8], crunch: 0,
    swing: 0.54, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'yacht', singingDrop: true, busy: 0.5,
    room: [1.2, 1.7], hats: 'shaker', dust: 0.1,
    softKeys: [['pad', 3], ['nylon', 1]], verseBass: [['round', 1]], switchBass: [['deep', 1], ['round', 1]],
  },
  // Chiptune: an old console's three channels. Pulse arpeggios, a pulse bass and a chip
  // lead, coin dings, and the jazzy chords of game music.
  chiptune: {
    bpm: [128, 150], minor: 0.35, groove: 'rock', chordBars: 1,
    keys: [['chiparp', 1]], lead: [['chip', 3], ['pulse', 3]],
    bass: [['pulse', 1]], snare: [['snare', 1]], kick: [56, 64], kickLen: [0.15, 0.25], duck: [0.4, 0.7], crunch: 0.3,
    swing: 0.5, intro: 4, build: [4], drop: 16, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.95,
    softKeys: [['pluck', 1], ['felt', 1]], verseBass: [['pulse', 1]], switchBass: [['pulse', 1]],
  },
  // City pop: eighties Tokyo at sunset. Slap bass, Rhodes stabs, a flute, a trumpet or a
  // synth lead, four on the floor, bright major-ninth chords.
  citypop: {
    bpm: [108, 124], minor: 0.2, groove: 'disco', chordBars: 1,
    keys: [['rhodes', 3], ['electric', 2], ['wurli', 1], ['pad', 1]], lead: [['flute', 2], ['trumpet', 1], ['vibes', 2], ['synthwave', 2], ['guitar', 2]],
    bass: [['slap', 3], ['motown', 1]], snare: [['snare', 2], ['clap', 1]], kick: [52, 58], kickLen: [0.3, 0.4], duck: [0.6, 0.9], crunch: 0,
    swing: 0.52, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.75, band: true,
    softKeys: [['felt', 1], ['pluck', 1]], verseBass: [['slap', 2], ['motown', 1]], switchBass: [['slap', 1]],
  },
  // Nu-disco: filtered disco. Octave bass, a wah guitar chanking, string pads, claps and
  // four on the floor, with builds that open the filter.
  nudisco: {
    bpm: [115, 124], minor: 0.45, groove: 'disco', chordBars: 2,
    keys: [['wah', 3], ['pad', 2], ['supersaw', 1]], lead: [['synthwave', 2], ['flute', 2], ['guitar', 2], ['vibes', 1]],
    bass: [['synth', 2], ['electro', 1]], snare: [['clap', 3], ['snare', 1]], kick: [50, 56], kickLen: [0.3, 0.4], duck: [1.1, 1.5], crunch: 0.1,
    swing: 0.52, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.65,
    softKeys: [['pad', 2], ['rhodes', 1]], verseBass: [['synth', 1]], switchBass: [['synth', 2], ['electro', 1]],
  },
  // Trip hop: dark and dusty. A slow, swung break, an 808 under dark pads and Rhodes,
  // an eerie lead, grit and plenty of record dust.
  triphop: {
    bpm: [78, 92], minor: 0.9, groove: 'boomBap', chordBars: 2,
    keys: [['pad', 2], ['rhodes', 2], ['felt', 1]], lead: [['angel', 3], ['flute', 2], ['guitar', 2], ['cello', 1]],
    bass: [['eight', 1]], snare: [['snare', 2], ['rim', 1]], kick: [46, 54], kickLen: [0.4, 0.55], duck: [0.6, 0.9], crunch: 0.6,
    swing: 0.57, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.4, band: true, dust: 0.8,
    softKeys: [['felt', 2], ['pluck', 1]], verseBass: [['eight', 1]], switchBass: [['eight', 1]],
  },
  // Funk: slap bass up front, a wah guitar chanking sixteenths, a horn section's lines, tight
  // drums with ghost notes, and the jazz-funk chords.
  funk: {
    bpm: [98, 114], minor: 0.6, groove: 'funk', chordBars: 2,
    keys: [['electric', 3], ['wah', 3], ['pluck', 1], ['rhodes', 1]], lead: [['trumpet', 3], ['guitar', 2], ['synthwave', 1], ['flute', 1], ['vibes', 1]],
    bass: [['slap', 1]], snare: [['snare', 1]], kick: [52, 60], kickLen: [0.25, 0.35], duck: [0.6, 0.9], crunch: 0.2,
    swing: 0.54, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.8, band: true,
    softKeys: [['rhodes', 2], ['felt', 1]], verseBass: [['slap', 1]], switchBass: [['slap', 1]],
  },
  // Soul: a melodic bass that walks and pushes, Rhodes and organ, a backbeat with a shaker,
  // and a vibes, flute, horn or guitar lead.
  soul: {
    bpm: [88, 108], minor: 0.35, groove: 'rock', chordBars: 2,
    keys: [['rhodes', 3], ['wurli', 2], ['pad', 1]], lead: [['vibes', 2], ['flute', 2], ['trumpet', 2], ['guitar', 2]],
    bass: [['motown', 1]], snare: [['snare', 2], ['clap', 1]], hats: 'shaker', kick: [50, 56], kickLen: [0.3, 0.45], duck: [0.5, 0.8], crunch: 0.1,
    swing: 0.55, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.65, band: true,
    softKeys: [['felt', 2], ['pluck', 1]], verseBass: [['motown', 1]], switchBass: [['motown', 1]],
  },
  // Acid: a squelching 303 line (a resonant filter, accents and slides) over four on the
  // floor, claps and open hats.
  acid: {
    bpm: [122, 130], minor: 0.6, groove: 'disco', chordBars: 2,
    keys: [['pad', 2], ['supersaw', 1], ['pluck', 1]], lead: [['chip', 2], ['pulse', 2], ['synthwave', 1]],
    bass: [['acid', 1]], snare: [['clap', 1]], kick: [50, 56], kickLen: [0.3, 0.4], duck: [1.2, 1.6], crunch: 0.3,
    swing: 0.52, intro: 8, build: [4, 8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: false, busy: 0.6,
    softKeys: [['pad', 1], ['felt', 1]], verseBass: [['acid', 1]], switchBass: [['acid', 1]],
  },
  // Reggae: the one drop, an offbeat skank on the keys with an organ's bubble, a deep and
  // melodic bass that leaves space, and a trumpet or flute lead.
  reggae: {
    bpm: [70, 84], minor: 0.5, groove: 'oneDrop', chordBars: 1,
    keys: [['electric', 3], ['wurli', 3], ['rhodes', 2], ['pluck', 1]], lead: [['trumpet', 3], ['flute', 2], ['vibes', 2], ['kalimba', 1], ['guitar', 1]],
    bass: [['round', 1]], snare: [['rim', 1]], kick: [46, 54], kickLen: [0.35, 0.5], duck: [0.5, 0.8], crunch: 0,
    swing: 0.58, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.6, band: true,
    softKeys: [['felt', 2], ['pad', 1]], verseBass: [['round', 1]], switchBass: [['round', 1]],
  },
  // Synthwave: the eighties at night. An eighth-note octave bass, arpeggios and pads, a
  // backbeat with a big snare, a saw lead or a lead guitar, builds that open on a crash.
  synthwave: {
    bpm: [92, 118], minor: 0.8, groove: 'rock', chordBars: 2,
    keys: [['pluck', 3], ['pad', 2], ['supersaw', 1]], lead: [['synthwave', 4], ['overdrive', 2], ['bells', 1], ['pulse', 1]],
    bass: [['synth', 1]], snare: [['snare', 3], ['clap', 1]], kick: [50, 58], kickLen: [0.3, 0.42], duck: [1, 1.4], crunch: 0,
    swing: 0.5, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.65,
    softKeys: [['pad', 2], ['felt', 1]], verseBass: [['synth', 1]], switchBass: [['synth', 2], ['electro', 1]],
  },
  // Hip hop: a hard boom-bap with trap hat rolls, an 808 that slides, chopped keys and a
  // bright lead singing the hook.
  hiphop: {
    bpm: [84, 98], minor: 0.55, groove: 'boomBap', chordBars: 2,
    keys: [['rhodes', 3], ['wurli', 2], ['felt', 1], ['pluck', 2]], lead: [['chip', 2], ['kalimba', 2], ['vibes', 1], ['bells', 1], ['flute', 2], ['synthwave', 1], ['guitar', 1]],
    bass: [['eight', 1]], snare: [['snare', 3], ['clap', 2]], kick: [48, 56], kickLen: [0.4, 0.6], duck: [0.8, 1.2], crunch: 0.2,
    swing: 0.56, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true,
    softKeys: [['felt', 2], ['pluck', 1], ['pad', 1]], verseBass: [['eight', 1]], switchBass: [['eight', 1]],
  },
  // Classic rock: a crunchy power-chord rhythm guitar chugging eighths, a picked bass, a
  // rock beat, and an overdriven lead guitar that takes a solo in the break.
  rock: {
    bpm: [108, 140], minor: 0.45, groove: 'rock', chordBars: 1,
    keys: [['crunch', 1]], lead: [['overdrive', 3], ['riff', 3], ['twang', 2], ['guitar', 2], ['metal', 1], ['synthwave', 1]],
    bass: [['picked', 1]], snare: [['snare', 1]], kick: [52, 60], kickLen: [0.3, 0.4], duck: [0.6, 0.9], crunch: 0.3,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'rock', singingDrop: true, busy: 0.75, band: true,
    softKeys: [['nylon', 2], ['electric', 2], ['rhodes', 1]], verseBass: [['picked', 1]], switchBass: [['picked', 1]],
  },
  // Country: an acoustic strumming boom-chick or a honky-tonk piano, the train beat on
  // the snare, a bass walking root to fifth, and a twanging Telecaster, a flatpicked
  // acoustic, a pedal steel, a fiddle or a harmonica up front.
  country: {
    bpm: [100, 128], minor: 0.1, groove: 'train', chordBars: 1,
    keys: [['steel', 4], ['honky', 2], ['banjo', 1]], lead: [['twang', 3], ['pedal', 3], ['fiddle', 3], ['steel', 2], ['harmonica', 2], ['banjo', 1]],
    bass: [['upright', 2], ['picked', 1]], snare: [['brush', 2], ['snare', 1]], kick: [56, 66], kickLen: [0.2, 0.3], duck: [0.3, 0.5], crunch: 0,
    swing: 0.5, swing8: 0.56, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'country', singingDrop: true, busy: 0.7, band: true, dust: 0.3,
    softKeys: [['banjo', 2], ['honky', 1], ['jazzbox', 1]], verseBass: [['upright', 1]], switchBass: [['picked', 1], ['upright', 1]],
  },
  // Blues: a slow twelve-bar shuffle. A harmonica, an overdriven guitar or a sax answering
  // its own call, an organ or a barrelhouse piano, a walking or boogie bass.
  blues: {
    bpm: [68, 96], minor: 0.25, groove: 'shuffle', chordBars: 1,
    keys: [['organ', 3], ['honky', 2], ['jazzbox', 1]], lead: [['harmonica', 3], ['overdrive', 3], ['guitar', 2], ['sax', 2], ['riff', 1]],
    bass: [['upright', 1]], snare: [['snare', 3], ['brush', 1]], kick: [52, 60], kickLen: [0.25, 0.35], duck: [0.3, 0.5], crunch: 0.2,
    swing: 0.5, swing8: 0.67, intro: 4, build: [4], drop: 12, breakdown: 12, harmony: 'blues', singingDrop: true, busy: 0.55, band: true, twelve: true, dust: 0.6,
    softKeys: [['honky', 2], ['jazzbox', 1], ['felt', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]],
  },
  // Jazz: a small combo swinging on the ride. Piano or archtop guitar comping, a walking
  // upright, sax, trumpet or vibes on the head, and four bars traded with the drums.
  jazz: {
    bpm: [116, 176], minor: 0.35, groove: 'swing', chordBars: 1,
    keys: [['felt', 3], ['jazzbox', 2], ['rhodes', 2]], lead: [['sax', 4], ['trumpet', 3], ['vibes', 2], ['clarinet', 1], ['guitar', 1]],
    bass: [['upright', 1]], snare: [['brush', 2], ['snare', 2]], hats: 'ride', kick: [52, 60], kickLen: [0.2, 0.3], duck: [0.1, 0.25], crunch: 0,
    swing: 0.5, swing8: 0.66, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.75, band: true, dust: 0.5,
    softKeys: [['jazzbox', 2], ['felt', 1], ['rhodes', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]],
  },
  // Swing: the big band. Brass section stabs, a clarinet, trumpet or sax lead, the ride and
  // a feathered kick, a walking bass, and the floor toms of a jungle intro.
  swing: {
    bpm: [150, 196], minor: 0.25, groove: 'swing', chordBars: 1,
    keys: [['brass', 4], ['felt', 1]], lead: [['clarinet', 3], ['trumpet', 3], ['sax', 3]],
    bass: [['upright', 1]], snare: [['snare', 1]], hats: 'ride', kick: [54, 62], kickLen: [0.2, 0.3], duck: [0.1, 0.25], crunch: 0,
    swing: 0.5, swing8: 0.65, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'swing', singingDrop: true, busy: 0.85, band: true, dust: 0.45,
    softKeys: [['felt', 2], ['jazzbox', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]],
  },
  // Fantasy: a harp rippling under bells, a flute or a choir (or the harp on the tune
  // itself), a lydian melody, a half-time pulse with toms to turn the phrases, and a big room.
  fantasy: {
    bpm: [84, 104], minor: 0.4, groove: 'halfTime', chordBars: 1,
    keys: [['harp', 3], ['choir', 2], ['pad', 1]], lead: [['flute', 3], ['bells', 4], ['harp', 2], ['panflute', 2], ['angel', 2], ['clarinet', 1]],
    bass: [['round', 2], ['upright', 1]], snare: [['snare', 2], ['brush', 1]], hats: 'shaker', kick: [48, 56], kickLen: [0.35, 0.5], duck: [0.3, 0.6], crunch: 0,
    swing: 0.5, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.6, dust: 0.1,
    softKeys: [['harp', 2], ['choir', 2], ['felt', 1]], verseBass: [['round', 1]], switchBass: [['upright', 1], ['round', 1]],
    scale: [[0, 2, 4, 6, 7, 9, 11], [0, 2, 3, 5, 7, 9, 10]], room: [1.2, 1.6], wow: [0.05, 0.15],
  },
  // Dreamscape: pads and a choir drifting, vibes, a harp, bells or a flute, the jazz-major chords held two bars,
  // a slow half-time beat with the hats on the beat, a long room and a gentle wobble.
  dream: {
    bpm: [68, 88], minor: 0.45, groove: 'halfTime', chordBars: 2,
    keys: [['pad', 3], ['choir', 2], ['felt', 1]], lead: [['flute', 2], ['angel', 2], ['vibes', 3], ['harp', 2], ['bells', 2]],
    bass: [['round', 2], ['synth', 1]], snare: [['rim', 2], ['brush', 1]], hats: 'shaker', kick: [46, 54], kickLen: [0.4, 0.6], duck: [0.4, 0.8], crunch: 0,
    swing: 0.52, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.45, dust: 0.25,
    softKeys: [['felt', 2], ['pad', 1], ['choir', 1]], verseBass: [['round', 1]], switchBass: [['synth', 1], ['round', 1]],
    room: [1.5, 2], wow: [0.3, 0.5],
  },
  // K-pop: supersaw stabs and bright plucks, pulse and chip leads, a synth bass or 808, a
  // verse before the first chorus, claps on every beat and a chant in the chorus, and the
  // last chorus a key higher.
  kpop: {
    bpm: [118, 132], minor: 0.35, groove: 'disco', chordBars: 1,
    keys: [['supersaw', 3], ['pluck', 3], ['rhodes', 1]], lead: [['pulse', 3], ['synthwave', 2], ['chip', 2], ['angel', 1]],
    bass: [['synth', 2], ['eight', 2], ['slap', 1]], snare: [['clap', 1]], kick: [52, 60], kickLen: [0.25, 0.35], duck: [1.2, 1.6], crunch: 0,
    swing: 0.5, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.85,
    softKeys: [['pluck', 2], ['rhodes', 1]], verseBass: [['synth', 1], ['eight', 1]], switchBass: [['eight', 1], ['slap', 1]],
    room: [0.7, 1], wow: [0.05, 0.15],
  },
  // Metal: a band. Power-chord chugs, a metal or overdriven lead, a picked or growling bass,
  // a double kick and crashes through the chorus, toms to turn it, and a phrygian melody.
  metal: {
    bpm: [128, 168], minor: 0.85, groove: 'rock', chordBars: 1,
    keys: [['heavy', 1]], lead: [['metal', 3], ['overdrive', 3], ['riff', 2]],
    bass: [['picked', 2], ['growl', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.25, 0.35], duck: [0.5, 0.8], crunch: 0.4,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'rock', singingDrop: true, busy: 0.8, band: true,
    softKeys: [['nylon', 1], ['pad', 1]], verseBass: [['picked', 1]], switchBass: [['picked', 1], ['growl', 1]],
    scale: [[0, 2, 4, 5, 7, 9, 10], [0, 1, 3, 5, 7, 8, 10]], room: [0.6, 0.9], wow: [0.05, 0.1],
  },
  // Ska: Jamaica's fast dance music before reggae, and its 2 Tone revival: the guitar and
  // organ skanking on every offbeat, a walking bass, the drums' backbeat with the hats on
  // the offbeats, and the horns (trumpet, sax, clarinet) on the tune.
  ska: {
    bpm: [150, 184], minor: 0.25, groove: 'rock', chordBars: 1,
    keys: [['electric', 5], ['organ', 2], ['jazzbox', 1], ['pluck', 1]], lead: [['trumpet', 3], ['sax', 3], ['clarinet', 1], ['harmonica', 1]],
    bass: [['round', 2], ['upright', 1]], snare: [['snare', 2], ['rim', 1]], kick: [50, 58], kickLen: [0.25, 0.35], duck: [0.4, 0.7], crunch: 0,
    swing: 0.5, swing8: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.75, band: true,
    softKeys: [['organ', 2], ['jazzbox', 1]], verseBass: [['round', 1]], switchBass: [['round', 1], ['upright', 1]], dust: 0.25,
  },
  // Punk: fast and loud. Buzzsaw power chords chugging eighths, a picked bass driving
  // eighths on the root through every section, a fast rock beat, and an overdriven lead
  // or a riff.
  punk: {
    bpm: [165, 200], minor: 0.35, groove: 'rock', chordBars: 1,
    keys: [['buzzsaw', 1]], lead: [['overdrive', 3], ['riff', 3], ['guitar', 1]],
    bass: [['picked', 1]], snare: [['snare', 1]], kick: [52, 60], kickLen: [0.22, 0.3], duck: [0.4, 0.7], crunch: 0.3,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'rock', singingDrop: true, busy: 0.7, band: true,
    softKeys: [['crunch', 2], ['steel', 1]], verseBass: [['picked', 1]], switchBass: [['picked', 1]], room: [0.5, 0.8], dust: 0.1,
  },
  // Grunge: quiet, then loud. A clean guitar through a chorus pedal picks the chords in the
  // verse; the chorus hits with fuzz power chords, double-tracked. A picked bass doubles the
  // roots, the drums are big and roomy, and the lead lazily sings the tune on a driven
  // guitar. Minor, mid-tempo, a dark top.
  grunge: {
    bpm: [96, 128], minor: 0.7, groove: 'rock', chordBars: 1,
    keys: [['fuzz', 1]], lead: [['riff', 3], ['overdrive', 2], ['guitar', 1]],
    bass: [['picked', 1]], snare: [['snare', 1]], kick: [48, 56], kickLen: [0.3, 0.42], duck: [0.5, 0.8], crunch: 0.35,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'rock', singingDrop: true, busy: 0.6, band: true,
    softKeys: [['clean', 3], ['jazzbox', 1]], verseKeys: [['clean', 3], ['jazzbox', 1]], verseBass: [['picked', 1]], switchBass: [['picked', 1]],
    scale: [[0, 2, 4, 5, 7, 9, 10], [0, 2, 3, 5, 7, 8, 10]], room: [0.9, 1.25], wow: [0.05, 0.12], dust: 0.15,
  },
  // Stoner rock: slow, heavy and hypnotic. Deep fuzz riffs on the blues scale, a fuzzed
  // bass under them, a big loose beat, and a lead bending the blue notes.
  stoner: {
    bpm: [68, 96], minor: 0.85, groove: 'rock', chordBars: 2,
    keys: [['fuzz', 1]], lead: [['overdrive', 3], ['riff', 3]],
    bass: [['picked', 2], ['growl', 1]], snare: [['snare', 1]], kick: [46, 54], kickLen: [0.35, 0.45], duck: [0.5, 0.8], crunch: 0.45,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'rock', singingDrop: true, busy: 0.5, band: true,
    softKeys: [['clean', 2], ['fuzz', 1]], verseKeys: [['fuzz', 2], ['clean', 1]], verseBass: [['picked', 1]], switchBass: [['picked', 1], ['growl', 1]],
    scale: [[0, 3, 5, 6, 7, 10], [0, 3, 5, 6, 7, 10]], room: [1, 1.3], wow: [0.08, 0.16], dust: 0.2,
  },
  // Shoegaze: a wall of guitars. Full chords swell in through a soft fuzz, each string
  // swaying with the tremolo arm, in a huge room; a dreamy lead half-buried in it, a
  // plain bass, a steady beat.
  shoegaze: {
    bpm: [80, 112], minor: 0.5, groove: 'rock', chordBars: 2,
    keys: [['wall', 1]], lead: [['angel', 3], ['viola', 2], ['guitar', 1]],
    bass: [['picked', 1], ['round', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.3, 0.4], duck: [0.3, 0.5], crunch: 0.2,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.45, band: true,
    softKeys: [['clean', 2], ['wall', 1]], verseKeys: [['clean', 1], ['wall', 2]], verseBass: [['round', 1]], switchBass: [['picked', 1]],
    room: [1.5, 2], wow: [0.1, 0.2], dust: 0.1,
  },
  // R&B: smooth and slow. Lush sevenths and ninths on a Rhodes, a pad or a felt piano, an
  // 808 sliding under them or a Motown bass with a sub beneath, a clap and a finger snap on
  // the backbeat, hats that roll, and a flute or a chopped vocal.
  rnb: {
    bpm: [64, 80], minor: 0.6, groove: 'boomBap', chordBars: 2,
    keys: [['rhodes', 3], ['pad', 2], ['felt', 1], ['future', 1]], lead: [['flute', 2], ['chop', 3], ['angel', 2], ['vibes', 2], ['synthwave', 1]],
    bass: [['eight', 2], ['motown', 1]], snare: [['clap', 2], ['snap', 2]], kick: [44, 52], kickLen: [0.45, 0.7], duck: [0.6, 1], crunch: 0,
    swing: 0.56, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.6, band: true,
    softKeys: [['rhodes', 2], ['pad', 1]], verseBass: [['eight', 1], ['motown', 1]], switchBass: [['eight', 1]], dust: 0.15,
  },
  // Arnhem Land: the region's band music today, its lean drawn per tune along a line from
  // modern to traditional (lofi-arnhem.ts); the table holds the middle of the line.
  arnhem: ARNHEM_LEAN,
  // Straya: a banjo picking rolls over the Didgeridoo droning on the key note, a stomp and
  // clap, an acoustic strum (or the acoustic on the tune); the Yidaki plays the rhythm over the
  // drone in the choruses and takes the solo, and the birds sing (lofi-straya.ts).
  straya: {
    bpm: [104, 124], minor: 0.15, groove: 'stomp', chordBars: 1,
    keys: [['steel', 4], ['banjo', 1]], lead: [['banjo', 6], ['steel', 2], ['fiddle', 2], ['harmonica', 1], ['pedal', 1]],
    bass: [['didgeridoo', 1]], snare: [['clap', 1]], hats: 'shaker', kick: [58, 68], kickLen: [0.18, 0.26], duck: [0.4, 0.6], crunch: 0,
    swing: 0.5, swing8: 0.52, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'country', singingDrop: true, busy: 0.7, band: true, dust: 0.2,
    softKeys: [['banjo', 2], ['jazzbox', 1]], verseBass: [['didgeridoo', 1]], switchBass: [['didgeridoo', 1]],
  },
  // Spanish guitar: a nylon-string guitar strumming a rumba, the Andalusian cadence, a
  // melody in the harmonic minor, upright bass, cajón, palmas and a shaker.
  spanish: {
    bpm: [100, 124], minor: 0.75, groove: 'rumba', chordBars: 1,
    keys: [['nylon', 1]], lead: [['nylon', 5], ['flute', 2], ['panflute', 1], ['guitar', 1]],
    bass: [['upright', 1]], snare: [['clap', 1]], hats: 'shaker', kick: [72, 90], kickLen: [0.12, 0.2], duck: [0.5, 0.8], crunch: 0,
    swing: 0.52, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'spanish', singingDrop: true, busy: 0.85, band: true,
    softKeys: [['pluck', 2], ['felt', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]],
  },
  // Sugar: bright, fast and funky. Slap bass, soaring saw chords, claps, crashes and
  // coin dings over four on the floor, in the jazz-major chords of an old platform game.
  sugar: {
    bpm: [116, 130], minor: 0.15, groove: 'disco', chordBars: 1,
    keys: [['supersaw', 4], ['rhodes', 1]], lead: [['chip', 3], ['pulse', 3], ['angel', 2], ['guitar', 2], ['synthwave', 1], ['vibes', 1], ['panflute', 2], ['flute', 1]],
    bass: [['slap', 1]], snare: [['clap', 1]], kick: [52, 60], kickLen: [0.25, 0.35], duck: [1.3, 1.7], crunch: 0,
    swing: 0.53, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.9,
    // The croak's share of these draws (it was a verse's or a second drop's bass now and
    // then) plays the slap now, so the other draws fall as they did: the croak calls over the
    // slap instead (BASS_PLANS).
    softKeys: [['rhodes', 2], ['pluck', 2], ['felt', 1]], verseBass: [['slap', 3], ['pulse', 2], ['slap', 1]], switchBass: [['slap', 4], ['slap', 1]],
  },
  // Sherbert: future bass with an old games console inside. Fast and half-time (the clap on
  // three), wide pumping saw chords that bend up into their pitch and wub, chopped vowels
  // singing the hook in leaps, an 808 sub under it, hats rolling in sixteenths and
  // thirty-seconds, a console's chord arpeggios, coins, jumps and power-ups, and a build
  // whose roll climbs in pitch and stutters into the drop. Measured against three
  // Australian future-bass records (134 to 145 bpm, half-time, major keys, the chords
  // wide and the bass mono and deep, see docs/generated-music.md).
  sherbert: {
    // The range runs from a slow, lush tune of chopped voices to a fast, bright one that
    // is nearly J-pop (Andy, 2026-11-21): a wider tempo, and more chopped voices and bells among the leads (who sings a chop is the cast's choice, lofi-chop-cast.ts).
    bpm: [130, 160], minor: 0.2, groove: 'halfStep', chordBars: 1,
    keys: [['future', 5], ['supersaw', 1]], lead: [['chop', 8], ['bit', 3], ['chip', 2], ['angel', 1], ['bells', 2]],
    bass: [['eight', 1]], snare: [['stack', 4], ['clap', 1]], kick: [50, 57], kickLen: [0.3, 0.42], duck: [1.9, 2.4], crunch: 0,
    swing: 0.5, intro: 8, build: [8, 8, 4], drop: 16, breakdown: 8, harmony: 'future', singingDrop: true, busy: 0.95,
    softKeys: [['pluck', 3], ['chiparp', 2], ['felt', 1]], verseBass: [['pulse', 2], ['eight', 1]], switchBass: [['eight', 1]],
    room: [1.1, 1.4], wow: [0.03, 0.08], dust: 0.04,
  },
  // Persian: a tar strumming the drone in six-eight, a santur's hammered runs and
  // tremolos, the tar itself or a ney or a kamancheh singing in a dastgah (its koron, the
  // quarter-flat step, included), the tombak's tom and bak, and the daf's boom and rings.
  persian: {
    bpm: [84, 112], minor: 0.5, groove: 'sparse', chordBars: 2,
    keys: [['tar', 1]], lead: [['santur', 4], ['tar', 3], ['ney', 2], ['kamancheh', 2]],
    bass: [['round', 1]], snare: [['snare', 1]], hats: 'none', kick: [52, 58], kickLen: [0.2, 0.3], duck: [0.15, 0.3], crunch: 0,
    swing: 0.5, swing8: 0.67, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'modal', modes: DASTGAH, singingDrop: true, busy: 0.8, band: true, dust: 0.1,
    softKeys: [['santur', 1]], verseBass: [['round', 1]], switchBass: [['round', 1]],
    room: [1.2, 1.6], wow: [0.03, 0.08],
  },
  // Guzheng: a Chinese zither's flowing arpeggios and glissandi, the zither itself or a pipa
  // on the tune (now and then an erhu or a dizi) with slides and bends on the pentatonic, a
  // woodblock, the tanggu's big drum and a gong.
  guzheng: {
    bpm: [68, 92], minor: 0.35, groove: 'halfTime', chordBars: 2,
    keys: [['zheng', 1]], lead: [['zheng', 3], ['pipa', 3], ['erhu', 2], ['dizi', 2]],
    bass: [['round', 1]], snare: [['snare', 1]], hats: 'none', kick: [48, 56], kickLen: [0.3, 0.45], duck: [0.15, 0.3], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.6, band: true, dust: 0.08,
    softKeys: [['pad', 1]], verseBass: [['round', 1]], switchBass: [['round', 1]],
    room: [1.3, 1.7], wow: [0.03, 0.08],
  },
  // Koto: a Japanese zither and a shamisen in the in or yo scale, one of them or a breathy
  // shakuhachi that bends its notes on the tune, the taiko's don and ka, and the
  // kotsuzumi's calls.
  koto: {
    bpm: [64, 88], minor: 0.5, groove: 'sparse', chordBars: 2,
    keys: [['koto', 3], ['shamisen', 2]], lead: [['koto', 3], ['shamisen', 3], ['shakuhachi', 3]],
    bass: [['round', 1]], snare: [['snare', 1]], hats: 'none', kick: [46, 52], kickLen: [0.4, 0.55], duck: [0.1, 0.25], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'modal', modes: JAPANESE, singingDrop: true, busy: 0.5, band: true, dust: 0.06,
    softKeys: [['koto', 1], ['shamisen', 1]], verseBass: [['round', 1]], switchBass: [['round', 1]],
    room: [1.4, 1.8], wow: [0.03, 0.06],
  },
  // Kora: the West African harp-lute's ostinato (the kumbengo) under its own running
  // lines, a balafon, the djembe's bass, tone and slap over the dunun and its bell, and a
  // shekere, in a lilting twelve-eight.
  kora: {
    bpm: [92, 118], minor: 0.3, groove: 'sparse', chordBars: 2,
    keys: [['kora', 3], ['balafon', 2]], lead: [['kora', 3], ['balafon', 3], ['flute', 1]],
    bass: [['upright', 1]], snare: [['snare', 1]], hats: 'none', kick: [52, 60], kickLen: [0.2, 0.3], duck: [0.2, 0.4], crunch: 0,
    swing: 0.5, swing8: 0.64, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'modal', modes: KORA_TUNINGS, singingDrop: true, busy: 0.95, band: true, dust: 0.08,
    softKeys: [['kora', 1], ['balafon', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]],
    room: [1, 1.3], wow: [0.03, 0.08],
  },
  // Afrobeat: a Lagos band's long groove. Horns in unison, an organ, a guitar chopping
  // sixteenths, a bass riff that does not let go, a busy kit, a shekere and an agogo bell,
  // and a talking drum answering at the end of the phrase.
  afrobeat: {
    bpm: [100, 118], minor: 0.8, groove: 'funk', chordBars: 2,
    keys: [['wah', 3], ['organ', 2]], lead: [['sax', 3], ['trumpet', 3], ['guitar', 1]],
    bass: [['motown', 1]], snare: [['snare', 1]], kick: [52, 60], kickLen: [0.22, 0.3], duck: [0.4, 0.7], crunch: 0.2,
    swing: 0.53, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'afro', singingDrop: true, busy: 0.75, band: true, dust: 0.3,
    softKeys: [['rhodes', 2], ['felt', 1]], verseBass: [['motown', 1]], switchBass: [['motown', 1]],
  },
  // Amapiano: South African house slowed and opened up. The log drum's woody, sliding
  // bass, jazzy piano chords on the offbeats, a swung shaker, a soft four on the floor, and
  // a flute, sax or vibes floating over.
  amapiano: {
    bpm: [110, 116], minor: 0.6, groove: 'disco', chordBars: 2,
    keys: [['rhodes', 3], ['felt', 1], ['pluck', 1]], lead: [['flute', 2], ['sax', 2], ['vibes', 3]],
    bass: [['log', 1]], snare: [['rim', 2], ['clap', 2]], hats: 'shaker', kick: [48, 54], kickLen: [0.3, 0.42], duck: [0.6, 0.9], crunch: 0,
    swing: 0.56, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.5, dust: 0.05,
    softKeys: [['pad', 2], ['felt', 1]], verseBass: [['log', 1]], switchBass: [['log', 1]],
    room: [1, 1.3], wow: [0.03, 0.1],
  },
  // Lofi house: Chicago and deep house heard through an old sampler and a worn record. A
  // soft, round kick on every beat, a muted clap or rimshot on two and four, swung
  // sixteenth hats with the open hat on the offbeat and a shaker, dusty Rhodes or organ
  // stabs on minor ninths and major sevenths under a filter that opens and closes, a warm,
  // loud deep-house bass riding the offbeats, and a lead kept quiet and sparse (a vocal
  // chop, bells, vibes or a flute) that comes in only halfway through the first drop. The
  // swing is drawn per tune (see houseOf), and the running order is its own (arrangeHouse).
  lofiHouse: {
    bpm: [116, 124], minor: 0.65, groove: 'disco', chordBars: 1,
    keys: [['rhodes', 4], ['organ', 2], ['pad', 1], ['wurli', 1]], lead: [['chop', 4], ['bells', 3], ['vibes', 2], ['flute', 2]],
    bass: [['deep', 1]], snare: [['clap', 3], ['rim', 2]], kick: [48, 54], kickLen: [0.32, 0.45], duck: [1.1, 1.5], crunch: 0.65,
    swing: 0.58, intro: 16, build: [8, 4], drop: 16, breakdown: 8, harmony: 'house', singingDrop: false, busy: 0.3,
    softKeys: [['pad', 3], ['felt', 1], ['rhodes', 1]], verseBass: [['deep', 1]], switchBass: [['deep', 1]],
    room: [0.9, 1.2], wow: [0.6, 1.1], dust: 1.3,
  },
  dubstep: {
    bpm: [138, 142], minor: 0.88, groove: 'halfStep', chordBars: 2,
    keys: [['pumpStack', 5], ['modernPiano', 3], ['supersaw', 1]], lead: [['airVocal', 3], ['smoothVocal', 6], ['crystalPluck', 4], ['glideLead', 3], ['chop', 2], ['vocoderLead', 2]],
    bass: [['dropBass', 5], ['wobble', 2], ['growl', 1]], snare: [['snare', 4], ['clap', 1]], kick: [52, 60], kickLen: [0.16, 0.26], duck: [1.3, 1.7], crunch: 0.1,
    swing: 0.5, intro: 8, build: [4, 8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.72, dust: 0.05,
    softKeys: [['modernPiano', 6], ['pad', 2]], verseBass: [['fmPluck', 3], ['dropBass', 2]], switchBass: [['dropBass', 4], ['growl', 2]],
  },
  brostep: {
    bpm: [145, 150], minor: 0.94, groove: 'halfStep', chordBars: 2,
    keys: [['pumpStack', 5], ['pad', 2]], lead: [['airVocal', 1], ['smoothVocal', 5], ['vocoderLead', 5], ['crystalPluck', 3], ['chop', 2], ['glideLead', 2]],
    bass: [['dropBass', 5], ['growl', 2], ['screech', 1]], snare: [['snare', 5], ['clap', 1]], kick: [54, 62], kickLen: [0.15, 0.24], duck: [1.4, 1.8], crunch: 0.18,
    swing: 0.5, intro: 8, build: [4, 8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: false, busy: 0.78, dust: 0.05,
    softKeys: [['modernPiano', 4], ['pad', 3]], verseBass: [['fmPluck', 4], ['dropBass', 2]], switchBass: [['dropBass', 4], ['growl', 2], ['screech', 1]],
  },
  dnb: {
    bpm: [172, 176], minor: 0.78, groove: 'twoStep', chordBars: 2,
    keys: [['pumpStack', 4], ['modernPiano', 2], ['acidArp', 2]], lead: [['airVocal', 3], ['smoothVocal', 5], ['crystalPluck', 4], ['glideLead', 3], ['chop', 3], ['vocoderLead', 2]],
    bass: [['reese', 3], ['dropBass', 3], ['fmPluck', 1]], snare: [['snare', 4], ['clap', 1]], kick: [56, 64], kickLen: [0.15, 0.24], duck: [1.1, 1.5], crunch: 0.08,
    swing: 0.5, intro: 16, build: [8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.65, dust: 0.05,
    softKeys: [['modernPiano', 5], ['pad', 2]], verseBass: [['reese', 2], ['fmPluck', 2]], switchBass: [['dropBass', 3], ['reese', 2]],
  },
  // Electro: bouncy modern future-electro and melodic tech. Four on the floor under a
  // tight pump, snappy FM pluck bass, rhythmic detuned chord stacks, crystal pluck or vocoder hooks.
  electro: {
    bpm: [122, 128], minor: 0.72, groove: 'disco', chordBars: 1,
    keys: [['pumpStack', 5], ['acidArp', 3], ['pad', 1]], lead: [['airVocal', 2], ['smoothVocal', 6], ['crystalPluck', 4], ['vocoderLead', 3], ['glideLead', 2], ['chop', 2]],
    bass: [['fmPluck', 5], ['acidSaw', 2], ['electro', 1]], snare: [['clap', 3], ['snare', 2]], kick: [50, 58], kickLen: [0.26, 0.36], duck: [1.7, 2.1], crunch: 0.12,
    swing: 0.5, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, dust: 0.05,
    softKeys: [['modernPiano', 4], ['pumpStack', 2], ['pad', 1]], verseBass: [['fmPluck', 4], ['acidSaw', 2]], switchBass: [['dropBass', 3], ['fmPluck', 3], ['acidSaw', 2]],
  },
  // Salsa: the clave under everything, a bright piano's montuno anticipating each chord, the
  // bass's tumbao, congas, bongos, timbales, the bells and a güiro, the brass's mambos and a
  // coro answering the lead's pregones. Written by lib/lofi-salsa.ts (composeSalsa); these
  // leanings draw its instruments and its sound.
  salsa: {
    bpm: [160, 210], minor: 0.55, groove: 'rumba', chordBars: 1,
    keys: [['grand', 1]], lead: [['trumpet', 5], ['sax', 1], ['flute', 1]],
    bass: [['upright', 3], ['round', 1]], snare: [['rim', 1]], hats: 'none', kick: [50, 56], kickLen: [0.25, 0.35], duck: [0.1, 0.25], crunch: 0,
    swing: 0.5, intro: 8, build: [2], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0.1,
    softKeys: [['grand', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]],
    room: [0.8, 1.1], wow: [0.03, 0.08],
  },
  // Surf rock: the early-sixties instrumental band. A clean single-coil lead through a
  // spring reverb, tremolo-picking its held notes and sliding down the neck into a chorus, a
  // rhythm guitar through the same kind of amp (or now and then a combo organ), a picked bass
  // driving eighths, a driving beat with its fills round the toms; fast, and as often in a
  // minor key or the Phrygian dominant as in a major one.
  surf: {
    bpm: [148, 182], minor: 0.55, groove: 'rock', chordBars: 1,
    keys: [['surf', 5], ['combo', 1]], lead: [['surf', 1]],
    bass: [['picked', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.25, 0.35], duck: [0.3, 0.6], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'surf', singingDrop: true, busy: 0.8, band: true,
    softKeys: [['surf', 1]], verseBass: [['picked', 1]], switchBass: [['picked', 1]], room: [0.55, 0.8], wow: [0.05, 0.12], dust: 0.2,
  },
  // Yacht rock: smooth late-seventies soft rock. A Rhodes comping lush sevenths, ninths and
  // slash chords, a clean guitar through a chorus answering the tune with fills, a smooth,
  // melodic bass, a polished, tight kit in a half-time shuffle, and a sax taking the solo,
  // a string section now and then opening the tune or holding the chords under the solo.
  // The shuffle's swung sixteenth falls at 0.61 of its eighth, where three recorded drummers'
  // shuffles put theirs (0.58 to 0.61, Freesound 77291, 139060 and 557634, CC0).
  yacht: {
    bpm: [84, 104], minor: 0.25, groove: 'shuffle', chordBars: 1,
    keys: [['rhodes', 6], ['wurli', 1], ['felt', 1]], lead: [['sax', 3], ['chorus', 3], ['flute', 1]],
    bass: [['motown', 1]], snare: [['snare', 1]], kick: [52, 60], kickLen: [0.22, 0.3], duck: [0.2, 0.4], crunch: 0,
    swing: 0.61, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'yacht', singingDrop: true, busy: 0.6, band: true,
    softKeys: [['clean', 3], ['strings', 2], ['felt', 1]], verseBass: [['motown', 1]], switchBass: [['motown', 1]], room: [0.7, 1], wow: [0.03, 0.08], dust: 0.1,
  },
  // Botanica (petalcore): acoustic instruments in a place outdoors, under granular pads and
  // glitches. Its own composer writes it (lofi-botanica.ts): these weights draw its
  // instruments and colour, and its tempo is drawn there, a slow drift or a glitchy groove.
  botanica: {
    bpm: [40, 168], minor: 0.5, groove: 'sparse', chordBars: 2,
    keys: [['grand', 4], ['steel', 3], ['nylon', 3], ['strings', 2], ['harp', 1]],
    lead: [['flute', 3], ['cello', 3], ['viola', 2], ['fiddle', 2], ['steel', 2], ['nylon', 2], ['chop', 2], ['doublebass', 1], ['kalimba', 1], ['bells', 1], ['bit', 1]],
    bass: [['upright', 3], ['round', 2], ['synth', 1]], snare: [['snap', 3], ['rim', 3], ['clap', 1], ['brush', 1]],
    kick: [46, 56], kickLen: [0.22, 0.38], duck: [0.2, 0.5], crunch: 0.35,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 4, harmony: 'jazz', singingDrop: true, busy: 0.4,
    softKeys: [['strings', 3], ['harp', 2], ['nylon', 2], ['felt', 2], ['steel', 1]], verseBass: [['upright', 2], ['round', 1]], switchBass: [['round', 2], ['upright', 2], ['synth', 1]],
    room: [1.1, 1.5], wow: [0.15, 0.45], dust: 0.25,
  },
  // Oompa: a Bavarian brass band. A tuba on the beats, the horns' after-beats, a flugelhorn's
  // tune with a second player under it, clarinets decorating, a trombone countermelody, the
  // bass drum and its cymbal; a polka, a march or a waltz. Its own composer writes it
  // (lofi-oompa.ts): these weights draw its instruments and its sound.
  oompa: {
    bpm: [84, 168], minor: 0, groove: 'polka', chordBars: 1,
    keys: [['horns', 1]], lead: [['flugelhorn', 5], ['trumpet', 2], ['clarinet', 1]],
    bass: [['tuba', 1]], snare: [['snare', 1]], kick: [44, 52], kickLen: [1.1, 1.6], duck: [0, 0.05], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.6, band: true,
    softKeys: [['horns', 1]], verseBass: [['tuba', 1]], switchBass: [['tuba', 1]], room: [0.9, 1.2], wow: [0.02, 0.06], dust: 0.05,
  },
  // Noosacore: a warm bass rolling under botanica's pads and a sunny coastal groove, the sea on
  // the shore, the magpie, and now and then a surf guitar's lick. Its own composer writes it
  // (lofi-noosa.ts): these weights draw its instruments and its colour.
  noosa: {
    bpm: [80, 102], minor: 0.3, groove: 'sparse', chordBars: 2,
    keys: [['rhodes', 3], ['steel', 2], ['nylon', 2], ['wurli', 1], ['harp', 1]], lead: [['surf', 1]],
    bass: [['round', 5], ['upright', 3], ['synth', 1]], snare: [['rim', 3], ['snap', 2], ['brush', 2]], hats: 'shaker',
    kick: [48, 56], kickLen: [0.25, 0.38], duck: [0.15, 0.35], crunch: 0.1,
    swing: 0.55, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.5,
    softKeys: [['harp', 2], ['nylon', 2], ['felt', 1], ['rhodes', 1]], verseBass: [['round', 1]], switchBass: [['round', 1]],
    room: [1, 1.3], wow: [0.12, 0.3], dust: 0.15,
  },
  // Mandopop: Mandarin pop in the Taiwan and Hong Kong tradition. A piano ballad with
  // strings, an R&B groove or a strummed soft-rock song, mostly China wind: the hook on an
  // erhu, a dizi, a pipa or the guzheng over the beat. Its own composer writes it
  // (lofi-cpop.ts): these weights draw its instruments and its sound.
  mandopop: {
    bpm: [66, 100], minor: 0.3, groove: 'rock', chordBars: 1,
    keys: [['grand', 4], ['rhodes', 2], ['steel', 2], ['strings', 1]], lead: [['chop', 4], ['erhu', 2], ['flute', 2], ['dizi', 1], ['steel', 1]],
    bass: [['round', 2], ['upright', 1], ['eight', 1], ['motown', 1]], snare: [['snare', 2], ['snap', 1], ['clap', 1]], kick: [48, 56], kickLen: [0.3, 0.45], duck: [0.2, 0.45], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.6, band: true,
    softKeys: [['grand', 1]], verseBass: [['round', 1]], switchBass: [['round', 1]], room: [1.1, 1.5], wow: [0.03, 0.08], dust: 0.06,
  },
  // C-Pop: mainland Chinese pop. Dance-pop with idol energy, trap-pop or a future-bass drop,
  // and the guochao hook: a dizi or an erhu riff over the dance break, a guzheng run into the
  // chorus, the tanggu and a gong on the drop. Its own composer writes it (lofi-cpop.ts).
  cpop: {
    bpm: [94, 128], minor: 0.35, groove: 'disco', chordBars: 1,
    keys: [['pluck', 3], ['supersaw', 3], ['future', 2]], lead: [['chop', 5], ['dizi', 2], ['erhu', 1], ['pulse', 1], ['synthwave', 1]],
    bass: [['synth', 2], ['eight', 3]], snare: [['clap', 3], ['stack', 1], ['snap', 1]], kick: [50, 58], kickLen: [0.28, 0.42], duck: [1.1, 1.6], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.85, band: true,
    softKeys: [['pad', 1]], verseBass: [['eight', 1]], switchBass: [['eight', 1]], room: [0.8, 1.15], wow: [0.03, 0.08], dust: 0.03,
  },
  // The club genres (lofi-club.ts writes their drums, stabs, basslines and running order).
  // Breakbeat: a chopped drummer's break, a rolling reese, short stabs, grit on the sampler.
  breakbeat: {
    bpm: [126, 136], minor: 0.75, groove: 'funk', chordBars: 2,
    keys: [['pumpStack', 4], ['acidArp', 3], ['modernPiano', 1]], lead: [['airVocal', 1], ['smoothVocal', 5], ['vocoderLead', 4], ['crystalPluck', 3], ['chop', 2], ['glideLead', 2]],
    bass: [['fmPluck', 4], ['acidSaw', 2], ['dropBass', 2]], snare: [['snare', 1]], kick: [52, 60], kickLen: [0.24, 0.34], duck: [0.9, 1.3], crunch: 0.14,
    swing: 0.5, intro: 16, build: [8], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: false, busy: 0.6, dust: 0.05,
    softKeys: [['modernPiano', 3], ['pad', 2]], verseBass: [['fmPluck', 3], ['reese', 2]], switchBass: [['dropBass', 3], ['fmPluck', 2], ['acidSaw', 1]],
  },
  // Funky house: a filtered disco loop, Latin percussion, a bouncing bass and vocal chops.
  funkyHouse: {
    bpm: [123, 128], minor: 0.4, groove: 'disco', chordBars: 2,
    keys: [['pumpStack', 3], ['houseOrgan', 2], ['modernPiano', 2], ['brass', 1]], lead: [['airVocal', 2], ['chop', 4], ['crystalPluck', 3], ['vocoderLead', 2], ['glideLead', 1]],
    bass: [['fmPluck', 4], ['synth', 2], ['deep', 1]], snare: [['clap', 4], ['snare', 1]], kick: [50, 56], kickLen: [0.3, 0.4], duck: [1.1, 1.5], crunch: 0.08,
    swing: 0.54, intro: 16, build: [8, 4], drop: 16, breakdown: 8, harmony: 'house', singingDrop: false, busy: 0.6, dust: 0.05,
    softKeys: [['modernPiano', 2], ['pad', 2], ['rhodes', 1]], verseBass: [['fmPluck', 2], ['synth', 1]], switchBass: [['fmPluck', 2], ['acidSaw', 1], ['deep', 1]],
  },
  // UK garage: two-step drums swung hard, house-organ stabs, chopped vocal hooks and a sub,
  // or a warping bass on some tunes.
  ukGarage: {
    bpm: [130, 136], minor: 0.65, groove: 'twoStep', chordBars: 1,
    keys: [['pumpStack', 4], ['houseOrgan', 3], ['modernPiano', 2]], lead: [['airVocal', 4], ['smoothVocal', 5], ['chop', 4], ['crystalPluck', 4], ['vocoderLead', 2], ['glideLead', 1]],
    bass: [['fmPluck', 4], ['deep', 3], ['warp', 2]], snare: [['clap', 2], ['snare', 2]], kick: [50, 56], kickLen: [0.3, 0.42], duck: [1, 1.4], crunch: 0.08,
    swing: 0.6, intro: 16, build: [4, 8], drop: 16, breakdown: 8, harmony: 'house', singingDrop: true, busy: 0.7, dust: 0.05,
    softKeys: [['modernPiano', 4], ['pad', 2]], verseBass: [['fmPluck', 2], ['deep', 1]], switchBass: [['warp', 2], ['fmPluck', 2], ['deep', 1]],
  },
  // Private school piano: amapiano at its most mellow. A soft, deep log drum, Rhodes and piano
  // on jazz chords, a saxophone, shakers and soft percussion, long builds.
  privateSchool: {
    bpm: [108, 113], minor: 0.55, groove: 'disco', chordBars: 2,
    keys: [['rhodes', 3], ['grand', 3], ['wurli', 1]], lead: [['sax', 4], ['flute', 2], ['vibes', 1]],
    bass: [['log', 1]], snare: [['rim', 3], ['clap', 1]], hats: 'shaker', kick: [46, 52], kickLen: [0.3, 0.42], duck: [0.4, 0.65], crunch: 0,
    swing: 0.56, intro: 16, build: [8, 16], drop: 16, breakdown: 16, harmony: 'jazz', singingDrop: false, busy: 0.4, dust: 0.05,
    softKeys: [['pad', 2], ['grand', 1], ['rhodes', 1]], verseBass: [['log', 1]], switchBass: [['log', 1]],
    room: [1.1, 1.4], wow: [0.03, 0.1],
  },
  // Jungle (lofi-jungle.ts writes its running order, stabs, bass lines and moments): chopped
  // funk breaks at 160 to 175 bpm over a reggae and dub sub, stabs thrown into a dub echo and
  // a spring, pads and strings in the intro and the breakdown, and a dub siren.
  jungle: {
    bpm: [160, 175], minor: 0.85, groove: 'funk', chordBars: 2,
    keys: [['organ', 3], ['rhodes', 3], ['brass', 1], ['pluck', 2], ['felt', 1]], lead: [['chop', 3], ['vibes', 2], ['flute', 2], ['angel', 2], ['sax', 1], ['bells', 1]],
    bass: [['round', 1]], snare: [['snare', 1]], kick: [46, 52], kickLen: [0.4, 0.55], duck: [0.7, 1.1], crunch: 0.3,
    swing: 0.5, intro: 12, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: false, busy: 0.5, dust: 0.25,
    softKeys: [['pad', 3], ['strings', 3], ['felt', 1]], verseBass: [['round', 1]], switchBass: [['round', 3], ['reese', 1]],
    room: [0.9, 1.2],
  },  // Trailer (lofi-trailer.ts writes all of it): hits, braams and a sub drop over an ostinato,
  // 150 to 170 with the drums in half time, always minor. Only its style is drawn here: the
  // ostinato's keys, the theme's lead (a cello, a horn or voices) and a deep bass.
  trailer: {
    bpm: [150, 170], minor: 1, groove: 'halfTime', chordBars: 2,
    keys: [['pluck', 3], ['supersaw', 2], ['harp', 1]], lead: [['cello', 3], ['tenorhorn', 2], ['flugelhorn', 2], ['angel', 2], ['viola', 1], ['trumpet', 1]],
    bass: [['reese', 2], ['synth', 2], ['deep', 2]], snare: [['stack', 2], ['clap', 1], ['snare', 2]], kick: [44, 50], kickLen: [0.5, 0.7], duck: [0.5, 0.8], crunch: 0,
    swing: 0.5, intro: 4, build: [2, 3, 4], drop: 8, breakdown: 4, harmony: 'pop', singingDrop: false, busy: 0.5, dust: 0.05,
    softKeys: [['pad', 1], ['strings', 1]], verseBass: [['deep', 1]], switchBass: [['reese', 1]],
    room: [1.2, 1.5], wow: [0, 0.04],
  },
  // Jingle Bells (lofi-jingle.ts): Christmas music in nine flavours. Each is played by the band
  // of a genre above (JINGLE_BASE) with the instruments here, then dressed with the season's
  // own: sleigh bells, tubular bells, a glockenspiel on the tune, timpani and the rest.
  // Sleigh ride: a light orchestra swinging, brass and strings under a trumpet or a clarinet.
  jingle: {
    bpm: [128, 168], minor: 0.05, groove: 'swing', chordBars: 1,
    keys: [['brass', 3], ['strings', 2], ['felt', 2]], lead: [['trumpet', 3], ['clarinet', 3], ['glockenspiel', 2], ['flute', 2], ['sax', 1]],
    bass: [['upright', 1]], snare: [['brush', 2], ['snare', 1]], hats: 'ride', kick: [54, 62], kickLen: [0.2, 0.3], duck: [0.1, 0.25], crunch: 0,
    swing: 0.5, swing8: 0.65, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'swing', singingDrop: true, busy: 0.8, band: true, dust: 0.3,
    softKeys: [['felt', 2], ['strings', 1], ['harp', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]], room: [1, 1.3],
  },
  // Carols: a choir or an organ holding the chords, a voice, a trumpet or a flugelhorn on the
  // tune, slow, in a church's room, the drums far back.
  jingleCarol: {
    bpm: [72, 96], minor: 0.3, groove: 'halfTime', chordBars: 1,
    keys: [['choir', 3], ['organ', 3], ['strings', 2]], lead: [['angel', 3], ['trumpet', 2], ['flugelhorn', 2], ['cello', 1], ['flute', 1]],
    bass: [['round', 2], ['upright', 1]], snare: [['rim', 2], ['brush', 1]], hats: 'none', kick: [46, 54], kickLen: [0.4, 0.6], duck: [0.2, 0.5], crunch: 0,
    swing: 0.5, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'festive', singingDrop: true, busy: 0.4, dust: 0.1,
    softKeys: [['organ', 2], ['choir', 2], ['harp', 1]], verseBass: [['round', 1]], switchBass: [['upright', 1], ['round', 1]],
    scale: [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]], room: [1.6, 2], wow: [0.02, 0.08],
  },
  // Fireside: a jazz trio by the fire. A piano or an archtop comping, brushes, a walking
  // upright, and vibes, a sax or a muted horn on a standard.
  jingleFireside: {
    bpm: [84, 126], minor: 0.2, groove: 'swing', chordBars: 1,
    keys: [['felt', 3], ['jazzbox', 2], ['rhodes', 1]], lead: [['vibes', 3], ['sax', 3], ['trumpet', 2], ['flugelhorn', 2], ['clarinet', 1], ['celesta', 1]],
    bass: [['upright', 1]], snare: [['brush', 3], ['snare', 1]], hats: 'ride', kick: [52, 60], kickLen: [0.2, 0.3], duck: [0.1, 0.25], crunch: 0,
    swing: 0.5, swing8: 0.66, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.6, band: true, dust: 0.6,
    softKeys: [['felt', 2], ['jazzbox', 1], ['rhodes', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1]], room: [1, 1.3],
  },
  // Wall of Sound: a sixties Christmas single. Pianos and strings stacked in a big room, a
  // Motown bass, a sax or a glockenspiel on the tune, castanets and sleigh bells all the way.
  jingleWall: {
    bpm: [112, 140], minor: 0.1, groove: 'rock', chordBars: 1,
    keys: [['grand', 3], ['strings', 2], ['honky', 1]], lead: [['sax', 3], ['glockenspiel', 3], ['trumpet', 2], ['angel', 2], ['guitar', 1]],
    bass: [['motown', 1]], snare: [['snare', 2], ['clap', 1]], kick: [50, 56], kickLen: [0.3, 0.45], duck: [0.4, 0.7], crunch: 0.1,
    swing: 0.52, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'festive', singingDrop: true, busy: 0.7, band: true, dust: 0.35,
    softKeys: [['grand', 2], ['strings', 1], ['felt', 1]], verseBass: [['motown', 1]], switchBass: [['motown', 1]],
    scale: [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]], room: [1.4, 1.8],
  },
  // Christmas pop: the eighties' and nineties' singles. An electric piano, synth bells and
  // pads, a synth bass, and a last chorus that goes up a key.
  jinglePop: {
    bpm: [108, 132], minor: 0.1, groove: 'rock', chordBars: 1,
    keys: [['rhodes', 3], ['pluck', 2], ['pad', 2], ['grand', 1]], lead: [['bells', 3], ['synthwave', 2], ['sax', 2], ['glockenspiel', 2], ['angel', 1], ['guitar', 1]],
    bass: [['synth', 2], ['motown', 1], ['round', 1]], snare: [['snare', 2], ['clap', 2]], kick: [52, 58], kickLen: [0.3, 0.4], duck: [0.6, 0.9], crunch: 0,
    swing: 0.52, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'festive', singingDrop: true, busy: 0.75, band: true,
    softKeys: [['pad', 2], ['felt', 1], ['pluck', 1]], verseBass: [['synth', 1], ['round', 1]], switchBass: [['synth', 1], ['motown', 1]],
    scale: [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]],
  },
  // Jingle bell rock: fifties rockabilly. A twanging guitar or a sax, a barrelhouse piano, a
  // slapped upright and a shuffle.
  jingleRock: {
    bpm: [116, 152], minor: 0.05, groove: 'shuffle', chordBars: 1,
    keys: [['honky', 3], ['electric', 2], ['steel', 1]], lead: [['twang', 4], ['sax', 3], ['guitar', 2], ['pedal', 1]],
    bass: [['upright', 2], ['picked', 1]], snare: [['snare', 2], ['brush', 1]], kick: [56, 66], kickLen: [0.2, 0.3], duck: [0.3, 0.5], crunch: 0.1,
    swing: 0.5, swing8: 0.6, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'country', singingDrop: true, busy: 0.75, band: true, dust: 0.35,
    softKeys: [['honky', 2], ['jazzbox', 1]], verseBass: [['upright', 1]], switchBass: [['picked', 1], ['upright', 1]],
  },
  // Nutcracker: a ballet's sweets. A celesta, a flute or a music box over a harp and plucked
  // strings, light on its feet, in a theatre's room.
  jingleNutcracker: {
    bpm: [88, 124], minor: 0.35, groove: 'halfTime', chordBars: 1,
    keys: [['harp', 3], ['pluck', 2], ['strings', 2]], lead: [['celesta', 5], ['flute', 3], ['clarinet', 2], ['glockenspiel', 2], ['musicbox', 2], ['harp', 1]],
    bass: [['upright', 2], ['round', 1]], snare: [['brush', 2], ['rim', 1]], hats: 'none', kick: [48, 56], kickLen: [0.3, 0.45], duck: [0.2, 0.4], crunch: 0,
    swing: 0.5, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'festive', singingDrop: true, busy: 0.65, dust: 0.1,
    softKeys: [['harp', 2], ['strings', 1], ['pluck', 1]], verseBass: [['upright', 1]], switchBass: [['upright', 1], ['round', 1]],
    scale: [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 11]], room: [1.2, 1.6], wow: [0.03, 0.1],
  },
  // Christmas market: the oompa band on the square (lofi-oompa.ts writes it; this is the band's own style).
  jingleMarket: {
    bpm: [84, 168], minor: 0, groove: 'polka', chordBars: 1,
    keys: [['horns', 1]], lead: [['flugelhorn', 5], ['trumpet', 2], ['clarinet', 1]],
    bass: [['tuba', 1]], snare: [['snare', 1]], kick: [44, 52], kickLen: [1.1, 1.6], duck: [0, 0.05], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 16, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.6, band: true,
    softKeys: [['horns', 1]], verseBass: [['tuba', 1]], switchBass: [['tuba', 1]], room: [0.9, 1.2], wow: [0.02, 0.06], dust: 0.05,
  },
  // Snowed in: Christmas lofi. A felt piano or a Rhodes on tape, a music box or a celesta on
  // the tune, a slow lazy beat, crackle, and sleigh bells far off.
  jingleSnow: {
    bpm: [68, 88], minor: 0.3, groove: 'lazy', chordBars: 2,
    keys: [['felt', 3], ['rhodes', 2], ['pad', 1]], lead: [['musicbox', 4], ['celesta', 2], ['vibes', 2], ['flute', 1], ['glockenspiel', 1]],
    bass: [['round', 2], ['upright', 1]], snare: [['rim', 2], ['brush', 2], ['snare', 1]], hats: 'shaker', kick: [46, 54], kickLen: [0.4, 0.55], duck: [0.5, 0.8], crunch: 0.6,
    swing: 0.58, intro: 8, build: [4], drop: 16, breakdown: 8, harmony: 'jazz', singingDrop: true, busy: 0.4, dust: 0.9,
    softKeys: [['felt', 2], ['pad', 1], ['rhodes', 1]], verseBass: [['round', 1]], switchBass: [['upright', 1], ['round', 1]],
    room: [1.1, 1.5], wow: [0.3, 0.5],
  },
  // Percussive (lofi-percussive.ts): music on everyday objects in nine flavours. Each takes its
  // form and its drummer's part from the band of a genre above (PERCUSSIVE_BASE) at the tempo
  // and groove here; the chords are left out, and the tune and the bass are only heard where
  // the flavour's objects carry a pitch (slapped tubes, bottles, pans, tubes on the floor).
  // The company on a stage: boots, bins, lids, brooms and pipes, a funk drummer's part.
  percussive: {
    bpm: [98, 116], minor: 0.5, groove: 'funk', chordBars: 2,
    keys: [['felt', 1]], lead: [['none', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.54, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [1.1, 1.5], wow: [0, 0],
  },
  // Bucket drumming: street drummers on plastic buckets, fast.
  percBuckets: {
    bpm: [108, 132], minor: 0.5, groove: 'funk', chordBars: 2,
    keys: [['felt', 1]], lead: [['none', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.52, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [0.9, 1.2], wow: [0, 0],
  },
  // Body percussion: stomps, claps, snaps, thighs and chests, a boom-bap's weight.
  percBody: {
    bpm: [84, 100], minor: 0.5, groove: 'boomBap', chordBars: 2,
    keys: [['felt', 1]], lead: [['none', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.56, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [1, 1.4], wow: [0, 0],
  },
  // A kitchen: pots, pans and spoons on a rumba's pattern, bottles or pans on the tune.
  percKitchen: {
    bpm: [96, 116], minor: 0.5, groove: 'rumba', chordBars: 2,
    keys: [['felt', 1]], lead: [['bottles', 3], ['pans', 2]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [0.7, 1], wow: [0, 0],
  },
  // Brooms and boots: a shuffle, swept.
  percBrooms: {
    bpm: [96, 124], minor: 0.5, groove: 'shuffle', chordBars: 2,
    keys: [['felt', 1]], lead: [['none', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.5, swing8: 0.62, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [1.1, 1.5], wow: [0, 0],
  },
  // Tubes cut to length: slapped for the tune, thumped on the floor for the bass.
  percPipes: {
    bpm: [100, 120], minor: 0.5, groove: 'rock', chordBars: 2,
    keys: [['felt', 1]], lead: [['pipes', 4], ['bottles', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.52, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [1, 1.4], wow: [0, 0],
  },
  // A workshop: an oil drum and hammers, slow and heavy.
  percWorkshop: {
    bpm: [80, 100], minor: 0.5, groove: 'stomp', chordBars: 2,
    keys: [['felt', 1]], lead: [['none', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [1.3, 1.7], wow: [0, 0],
  },
  // A basketball court: the ball's bounce is the kick, in a gym's room.
  percCourt: {
    bpm: [86, 102], minor: 0.5, groove: 'boomBap', chordBars: 2,
    keys: [['felt', 1]], lead: [['none', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.55, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [1.5, 1.9], wow: [0, 0],
  },
  // An office: a typewriter, a stapler and mugs, quick and dry.
  percOffice: {
    bpm: [108, 126], minor: 0.5, groove: 'twoStep', chordBars: 2,
    keys: [['felt', 1]], lead: [['none', 1]],
    bass: [['tubes', 1]], snare: [['snare', 1]], kick: [50, 58], kickLen: [0.2, 0.3], duck: [0, 0.05], crunch: 0,
    swing: 0.5, intro: 4, build: [4], drop: 8, breakdown: 8, harmony: 'pop', singingDrop: true, busy: 0.7, band: true, dust: 0,
    softKeys: [['felt', 1]], verseBass: [['tubes', 1]], switchBass: [['tubes', 1]], room: [0.6, 0.9], wow: [0, 0],
  },
};

/** The pieces botanica's composer (lofi-botanica.ts) shares with the dance genres. */
const BOTANICA_KIT: BotanicaKit = {
  chord: (key, degree, quality) => chordOf(key, [degree, quality as Quality]),
  voicing: (chord, prev) => voiceLead(voicingClasses({ ...chord, quality: chord.quality as Quality }), prev),
  style: (rng, fixed) => drawDanceStyle(rng, 'botanica', fixed),
  leads: DANCE.botanica.lead, softKeys: DANCE.botanica.softKeys, switchBass: DANCE.botanica.switchBass,
  names: NAMES,
};

/** Each dance genre's range of brightness and drive (see LofiStyle.bright and drive). */
const BRIGHT: Record<BandMood, [number, number]> = { dnbJump: [0.9, 1.4], dnbDark: [0.5, 0.9], dnbLiquid: [0.7, 1.1], dnbDeep: [0.5, 0.8], dnbRave: [0.9, 1.4], italo: [1, 1.45], balearic: [0.75, 1.05], arnhem: [0.95, 1.35], fantasy: [0.9, 1.2], dream: [0.6, 0.9], kpop: [1.1, 1.5], metal: [1, 1.4], country: [0.9, 1.3], blues: [0.7, 1.1], jazz: [0.7, 1.1], swing: [0.9, 1.3], straya: [1, 1.4], chiptune: [1.2, 1.6], citypop: [1, 1.4], nudisco: [0.9, 1.4], triphop: [0.6, 0.9], funk: [1, 1.5], soul: [0.8, 1.2], acid: [0.8, 1.6], reggae: [0.7, 1.1], synthwave: [0.8, 1.3], hiphop: [0.8, 1.2], rock: [0.9, 1.3], spanish: [0.8, 1.2], sugar: [1.1, 1.6], sherbert: [1.15, 1.55], persian: [0.9, 1.2], guzheng: [0.9, 1.2], koto: [0.9, 1.2], kora: [1, 1.3], afrobeat: [0.9, 1.3], amapiano: [0.8, 1.1], electro: [0.8, 1.4], dubstep: [0.7, 1.4], brostep: [0.9, 1.6], dnb: [0.6, 1.2], ska: [1, 1.4], punk: [1.1, 1.5], rnb: [0.7, 1.1], grunge: [0.75, 1.05], stoner: [0.7, 1], shoegaze: [0.6, 0.9], lofiHouse: [0.6, 0.85], salsa: [1, 1.3], surf: [1, 1.35], yacht: [0.8, 1.1], botanica: [0.7, 1.1], oompa: [0.9, 1.2], noosa: [0.8, 1.1], mandopop: [0.8, 1.1], cpop: [1, 1.4], breakbeat: [0.8, 1.3], funkyHouse: [0.9, 1.3], ukGarage: [0.8, 1.2], privateSchool: [0.6, 0.9], jungle: [0.7, 1.1], trailer: [0.9, 1.2], jingle: [0.9, 1.3], jingleCarol: [0.7, 1], jingleFireside: [0.7, 1.1], jingleWall: [0.8, 1.2], jinglePop: [1, 1.4], jingleRock: [0.9, 1.3], jingleNutcracker: [0.9, 1.2], jingleMarket: [0.9, 1.2], jingleSnow: [0.6, 0.9], percussive: [0.9, 1.2], percBuckets: [0.9, 1.2], percBody: [0.9, 1.2], percKitchen: [0.9, 1.2], percBrooms: [0.9, 1.2], percPipes: [0.9, 1.2], percWorkshop: [0.9, 1.2], percCourt: [0.9, 1.2], percOffice: [0.9, 1.2] };
const DRIVE: Record<BandMood, [number, number]> = { dnbJump: [2, 3.4], dnbDark: [2.6, 4], dnbLiquid: [1.2, 2], dnbDeep: [1.2, 2], dnbRave: [1.8, 3], italo: [1, 1.6], balearic: [1, 1.2], arnhem: [1.1, 1.8], sherbert: [1, 1.5], persian: [1, 1.2], guzheng: [1, 1.2], koto: [1, 1.2], kora: [1, 1.2], afrobeat: [1.2, 2], amapiano: [1.2, 1.8], fantasy: [1, 1.2], dream: [1, 1.2], kpop: [1, 1.5], metal: [3, 4], country: [1, 1.4], blues: [1.4, 2.4], jazz: [1, 1.2], swing: [1, 1.3], straya: [1, 1.5], chiptune: [1, 1.4], citypop: [1, 1.5], nudisco: [1.2, 2], triphop: [1.4, 2.4], funk: [1.2, 2], soul: [1, 1.3], acid: [1.5, 3.5], reggae: [1, 1.4], synthwave: [1, 1.8], hiphop: [1.2, 2.2], rock: [2, 3.2], spanish: [1, 1.4], sugar: [1, 1.6], electro: [1.3, 2.2], dubstep: [1.2, 2.1], brostep: [1.5, 2.6], dnb: [1.3, 2.3], ska: [1, 1.4], punk: [2.4, 3.6], rnb: [1, 1.4], grunge: [2.6, 3.6], stoner: [3, 4], shoegaze: [1.8, 2.8], lofiHouse: [1.4, 2.2], salsa: [1, 1.3], surf: [1.1, 1.6], yacht: [1, 1.3], botanica: [1, 1.3], oompa: [1, 1.1], noosa: [1, 1.25], mandopop: [1, 1.3], cpop: [1.2, 1.8], breakbeat: [1.6, 2.8], funkyHouse: [1.2, 1.8], ukGarage: [1.2, 2], privateSchool: [1, 1.4], jungle: [1, 1.4], trailer: [1.2, 1.8], jingle: [1, 1.3], jingleCarol: [1, 1.2], jingleFireside: [1, 1.2], jingleWall: [1, 1.3], jinglePop: [1, 1.5], jingleRock: [1, 1.4], jingleNutcracker: [1, 1.2], jingleMarket: [1, 1.1], jingleSnow: [1, 1.2], percussive: [1, 1.1], percBuckets: [1, 1.1], percBody: [1, 1.1], percKitchen: [1, 1.1], percBrooms: [1, 1.1], percPipes: [1, 1.1], percWorkshop: [1, 1.1], percCourt: [1, 1.1], percOffice: [1, 1.1] };

/** Pop progressions for the dance genres (sugar uses the jazz ones above). */
const POP_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'add9'], [7, 'maj'], [9, 'min'], [5, 'add9']],     // I V vi IV
  [[9, 'madd9'], [5, 'add9'], [0, 'maj'], [7, 'maj']],    // vi IV I V
  [[5, 'add9'], [7, 'maj'], [9, 'min'], [0, 'add9']],     // IV V vi I
  [[0, 'add9'], [9, 'min'], [5, 'add9'], [7, 'maj']],     // I vi IV V
];
/**
 * Christmas progressions (the `festive` harmony). Major: the fifties' I vi IV V, the
 * home chord turned into a seventh that falls to IV and its minor (the iv is the chord a
 * Christmas single leans on), a descent by step, and the turnarounds of a standard. Minor,
 * for the old carols: the descent from the tonic to its dominant, and the plain i iv V.
 */
const FESTIVE_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'dom7']],      // I vi IV V7
  [[0, 'maj'], [0, 'dom7'], [5, 'maj'], [5, 'm6']],       // I I7 IV iv
  [[0, 'add9'], [4, 'm7'], [5, 'maj'], [7, 'sus']],       // I iii IV V
  [[5, 'maj'], [5, 'm6'], [0, 'maj'], [9, 'dom7']],       // IV iv I VI7
  [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'add9']],      // I V vi IV
  [[0, 'six'], [9, 'm7'], [2, 'm7'], [7, 'dom7']],        // I6 vi7 ii7 V7
  [[2, 'm7'], [7, 'dom7'], [0, 'maj'], [9, 'dom7']],      // ii7 V7 I VI7
  [[5, 'maj'], [0, 'maj'], [2, 'm7'], [7, 'dom7']],       // IV I ii7 V7
];
const FESTIVE_MINOR: readonly (readonly Step[])[] = [
  [[0, 'min'], [10, 'maj'], [8, 'maj'], [7, 'dom7']],     // i ♭VII ♭VI V7
  [[0, 'min'], [5, 'min'], [7, 'dom7'], [0, 'min']],      // i iv V7 i
  [[0, 'min'], [3, 'maj'], [10, 'maj'], [7, 'dom7']],     // i ♭III ♭VII V7
  [[0, 'madd9'], [8, 'maj'], [3, 'maj'], [10, 'maj']],    // i ♭VI ♭III ♭VII
  [[0, 'min'], [0, 'min'], [5, 'min'], [7, 'dom7']],      // i i iv V7
];
const POP_MINOR: readonly (readonly Step[])[] = [
  [[0, 'madd9'], [8, 'add9'], [3, 'maj'], [10, 'maj']],   // i ♭VI ♭III ♭VII
  [[0, 'min'], [5, 'min'], [8, 'add9'], [7, 'maj']],      // i iv ♭VI V
  [[0, 'madd9'], [10, 'maj'], [8, 'add9'], [10, 'maj']],  // i ♭VII ♭VI ♭VII
  [[8, 'add9'], [10, 'maj'], [0, 'madd9'], [0, 'min']],   // ♭VI ♭VII i i
];

/**
 * Future bass: pop's chords coloured with sevenths and ninths, and the progressions the
 * records lean on: four, five, three, six (the bright, longing turn of game and anime
 * themes), two, six, five, four, and a bass line that walks down four, three, two, one.
 */
const FUTURE_MAJOR: readonly (readonly Step[])[] = [
  [[5, 'maj9'], [7, 'add9'], [4, 'm7'], [9, 'm9']],      // IV V iii vi
  [[2, 'm9'], [9, 'm7'], [7, 'add9'], [5, 'maj9']],      // ii vi V IV
  [[5, 'maj9'], [4, 'm7'], [2, 'm9'], [0, 'add9']],      // IV iii ii I
  [[0, 'add9'], [7, 'add9'], [9, 'm9'], [5, 'maj9']],    // I V vi IV
  [[9, 'm9'], [5, 'maj9'], [0, 'add9'], [7, 'sus']],     // vi IV I V
  [[5, 'maj9'], [7, 'add9'], [9, 'm9'], [9, 'm7']],      // IV V vi vi
];
const FUTURE_MINOR: readonly (readonly Step[])[] = [
  [[0, 'm9'], [8, 'maj9'], [3, 'add9'], [10, 'add9']],   // i ♭VI ♭III ♭VII
  [[8, 'maj9'], [10, 'add9'], [0, 'm9'], [0, 'm11']],    // ♭VI ♭VII i i
  [[0, 'm9'], [5, 'm9'], [8, 'maj9'], [10, 'sus']],      // i iv ♭VI ♭VII
  [[8, 'maj9'], [7, 'm7'], [5, 'm9'], [3, 'add9']],      // ♭VI v iv ♭III
];

/** Afrobeat's vamps: the dorian minor seventh against the fourth, minor against the flat seventh, and a dominant groove. */
const AFRO_MINOR: readonly (readonly Step[])[] = [
  [[0, 'm7'], [5, 'dom7'], [0, 'm7'], [5, 'dom7']],      // i7 IV7, the dorian vamp
  [[0, 'm9'], [10, 'maj'], [0, 'm9'], [10, 'maj']],      // i ♭VII
  [[0, 'm7'], [5, 'm7'], [0, 'm7'], [7, 'm7']],          // i iv i v
  [[0, 'm7'], [0, 'm7'], [5, 'dom9'], [5, 'dom9']],      // i i IV IV
];
const AFRO_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'dom7'], [5, 'dom7'], [0, 'dom7'], [5, 'dom7']],  // I7 IV7
  [[0, 'dom9'], [10, 'maj'], [5, 'maj'], [0, 'dom9']],   // I9 ♭VII IV I9
];

/**
 * Deep house's chords, as lofi house samples them from old jazz and soul records: minor
 * ninths and elevenths moving to the fourth, major sevenths and ninths a step or a third
 * away, and a suspended chord or a dominant ninth to turn the loop. No cadence resolves
 * the way a jazz tune's does: the loop goes round.
 */
const HOUSE_MINOR: readonly (readonly Step[])[] = [
  [[0, 'm9'], [5, 'm9'], [0, 'm9'], [5, 'm9']],          // i9 iv9, the deep house vamp
  [[0, 'm11'], [8, 'maj9'], [3, 'maj7'], [10, 'dom9']],  // i ♭VI ♭III ♭VII
  [[0, 'm9'], [3, 'maj7'], [5, 'm9'], [7, 'm7']],        // i ♭III iv v
  [[0, 'm9'], [0, 'm9'], [8, 'maj7'], [10, 'sus']],      // i i ♭VI ♭VII
  [[5, 'm9'], [0, 'm11'], [8, 'maj9'], [10, 'dom9']],    // iv i ♭VI ♭VII
  [[0, 'm9'], [10, 'maj7'], [8, 'maj7'], [7, 'm7']],     // i ♭VII ♭VI v, stepping down
];
const HOUSE_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj9'], [2, 'm9'], [4, 'm7'], [2, 'm9']],        // I ii iii ii
  [[5, 'maj9'], [4, 'm7'], [2, 'm9'], [0, 'maj7']],      // IV iii ii I
  [[2, 'm9'], [0, 'maj9'], [2, 'm9'], [0, 'maj9']],      // ii I vamp
  [[0, 'maj7'], [9, 'm9'], [5, 'maj9'], [7, 'sus']],     // I vi IV V
];

/** Rock's three chords and their cousins. */
const ROCK_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj'], [5, 'maj'], [7, 'maj'], [5, 'maj']],       // I IV V IV
  [[0, 'maj'], [10, 'maj'], [5, 'maj'], [0, 'maj']],      // I ♭VII IV I
  [[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']],       // vi IV I V
  [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']],       // I V vi IV
];
const ROCK_MINOR: readonly (readonly Step[])[] = [
  [[0, 'min'], [10, 'maj'], [8, 'maj'], [10, 'maj']],     // i ♭VII ♭VI ♭VII
  [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']],      // i ♭VI ♭III ♭VII
  [[0, 'min'], [5, 'min'], [10, 'maj'], [0, 'min']],      // i iv ♭VII i
];
/** Spanish: the Andalusian cadence, falling to a major V, and the rumba's two-chord vamps. */
const SPANISH_MINOR: readonly (readonly Step[])[] = [
  [[0, 'min'], [10, 'maj'], [8, 'maj'], [7, 'maj']],      // i ♭VII ♭VI V
  [[0, 'min'], [5, 'min'], [7, 'maj'], [0, 'min']],       // i iv V i
  [[8, 'maj'], [7, 'maj'], [8, 'maj'], [7, 'maj']],       // ♭VI V vamp
  [[0, 'min'], [10, 'maj'], [8, 'maj'], [7, 'maj']],      // the cadence again, the likeliest
];
const SPANISH_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj'], [7, 'maj'], [7, 'maj'], [0, 'maj']],       // I V V I, the rumba catalana
  [[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']],       // I IV V I
];
/** The harmonic minor, for a Spanish melody over its major V. */
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];

/** The twelve-bar blues, a chord a bar: the slow change, the quick change and a jazzier one. */
const BLUES_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'dom7'], [0, 'dom7'], [0, 'dom7'], [0, 'dom7'], [5, 'dom7'], [5, 'dom7'], [0, 'dom7'], [0, 'dom7'], [7, 'dom7'], [5, 'dom7'], [0, 'dom7'], [7, 'dom7']],
  [[0, 'dom7'], [5, 'dom7'], [0, 'dom7'], [0, 'dom7'], [5, 'dom7'], [5, 'dom7'], [0, 'dom7'], [0, 'dom7'], [7, 'dom7'], [5, 'dom7'], [0, 'dom7'], [7, 'dom7']],
  [[0, 'dom9'], [5, 'dom9'], [0, 'dom7'], [0, 'dom7'], [5, 'dom9'], [6, 'dim7'], [0, 'dom7'], [9, 'dom7'], [2, 'm7'], [7, 'dom7'], [0, 'dom7'], [7, 'dom7']],
];
const BLUES_MINOR: readonly (readonly Step[])[] = [
  [[0, 'm7'], [0, 'm7'], [0, 'm7'], [0, 'm7'], [5, 'm7'], [5, 'm7'], [0, 'm7'], [0, 'm7'], [8, 'dom7'], [7, 'dom7'], [0, 'm7'], [7, 'dom7']],
  [[0, 'm9'], [5, 'm7'], [0, 'm7'], [0, 'm9'], [5, 'm7'], [5, 'm7'], [0, 'm7'], [0, 'm7'], [8, 'dom9'], [7, 'b9'], [0, 'm7'], [7, 'b9']],
];
/** Country's three chords, and the turns that walk between them. */
const COUNTRY_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']],       // I IV V I
  [[0, 'maj'], [0, 'maj'], [5, 'maj'], [7, 'maj']],       // I I IV V
  [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']],       // I V vi IV
  [[0, 'maj'], [5, 'maj'], [0, 'maj'], [7, 'dom7']],      // I IV I V7
  [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'dom7']],      // I vi IV V7
  [[0, 'maj'], [10, 'maj'], [5, 'maj'], [0, 'maj']],      // I ♭VII IV I
];
const COUNTRY_MINOR: readonly (readonly Step[])[] = [
  [[0, 'min'], [10, 'maj'], [8, 'maj'], [7, 'maj']],      // i ♭VII ♭VI V
  [[0, 'min'], [3, 'maj'], [10, 'maj'], [0, 'min']],      // i ♭III ♭VII i
];
/** Swing: sixth chords, rhythm changes and the passing diminished. */
const SWING_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'six'], [9, 'dom7'], [2, 'm7'], [7, 'dom7']],      // I6 VI7 ii7 V7
  [[0, 'six'], [0, 'dom7'], [5, 'six'], [6, 'dim7']],     // I6 I7 IV6 ♯iv°7
  [[4, 'm7'], [9, 'dom7'], [2, 'm7'], [7, 'dom7']],       // iii7 VI7 ii7 V7
  [[2, 'm7'], [7, 'dom7'], [0, 'six'], [0, 'six']],       // ii7 V7 I6 I6
  [[0, 'six'], [1, 'dim7'], [2, 'm7'], [7, 'dom7']],      // I6 ♯i°7 ii7 V7
];
const SWING_MINOR: readonly (readonly Step[])[] = [
  [[0, 'm6'], [0, 'm6'], [7, 'dom7'], [7, 'dom7']],       // i6 i6 V7 V7, minor swing
  [[0, 'm6'], [5, 'm6'], [7, 'b9'], [0, 'm6']],           // i6 iv6 V7♭9 i6
  [[2, 'm7b5'], [7, 'b9'], [0, 'm6'], [0, 'm6']],         // ii° V i i
];
/**
 * Surf's chords: rock and roll's three chords and the doo-wop turn in a major key; in a minor
 * key, the falling cadence to a major V (the harmonic minor's) and its cousins. A tune in the
 * Phrygian dominant (the harmonic minor heard from its fifth: a major home chord with the
 * chord a semitone higher) vamps between those two and turns through the minor fourth.
 */
const SURF_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj'], [5, 'maj'], [7, 'maj'], [5, 'maj']],       // I IV V IV
  [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']],       // I vi IV V
  [[0, 'maj'], [5, 'maj'], [0, 'maj'], [7, 'dom7']],      // I IV I V7
  [[0, 'maj'], [10, 'maj'], [5, 'maj'], [0, 'maj']],      // I ♭VII IV I
];
const SURF_MINOR: readonly (readonly Step[])[] = [
  [[0, 'min'], [10, 'maj'], [8, 'maj'], [7, 'maj']],      // i ♭VII ♭VI V, the falling cadence
  [[0, 'min'], [5, 'min'], [7, 'maj'], [0, 'min']],       // i iv V i
  [[0, 'min'], [8, 'maj'], [10, 'maj'], [0, 'min']],      // i ♭VI ♭VII i
  [[0, 'min'], [0, 'min'], [8, 'maj'], [7, 'maj']],       // i i ♭VI V
];
const SURF_PHRYGIAN: readonly (readonly Step[])[] = [
  [[0, 'maj'], [1, 'maj'], [0, 'maj'], [1, 'maj']],       // I ♭II, the vamp
  [[0, 'maj'], [1, 'maj'], [5, 'min'], [0, 'maj']],       // I ♭II iv I
  [[5, 'min'], [1, 'maj'], [0, 'maj'], [0, 'maj']],       // iv ♭II I I, the cadence home
  [[0, 'maj'], [10, 'min'], [1, 'maj'], [0, 'maj']],      // I ♭vii ♭II I
];
/**
 * Yacht rock's chords: major sevenths and ninths, minor ninths and elevenths, and the slash
 * chords the style leans on, a major triad over the bass a tone above (IV over V, written
 * F/G in C), the home chord over its third, a major seventh over the bass a tone above. The
 * bass walks down under some of them, and some borrow the flat sixth and seventh.
 */
const YACHT_MAJOR: readonly (readonly Step[])[] = [
  [[0, 'maj9'], [9, 'm9'], [2, 'm9'], [7, 'eleven']],      // Imaj9 vi9 ii9 IV/V
  [[5, 'maj7'], [4, 'm7'], [2, 'm9'], [7, 'eleven']],      // IVmaj7 iii7 ii9 IV/V
  [[2, 'm9'], [7, 'eleven'], [0, 'maj9'], [9, 'm9']],      // ii9 IV/V Imaj9 vi9
  [[5, 'maj9'], [4, 'over3'], [2, 'm9'], [0, 'maj9']],     // IVmaj9 I/iii ii9 Imaj9, the bass walking down
  [[0, 'maj7'], [8, 'maj7'], [10, 'maj7over'], [0, 'maj9']], // Imaj7 ♭VImaj7 ♭VImaj7/♭VII Imaj9
  [[9, 'm9'], [2, 'dom9'], [7, 'eleven'], [0, 'six9']],    // vi9 II9 IV/V I6/9
];
const YACHT_MINOR: readonly (readonly Step[])[] = [
  [[0, 'm9'], [5, 'm9'], [10, 'eleven'], [3, 'maj9']],     // i9 iv9 ♭VII11 ♭IIImaj9
  [[0, 'm11'], [8, 'maj7'], [10, 'eleven'], [0, 'm9']],    // i11 ♭VImaj7 ♭VII11 i9
  [[5, 'm9'], [10, 'dom9'], [3, 'maj9'], [8, 'maj7']],     // iv9 ♭VII9 ♭IIImaj9 ♭VImaj7
  [[0, 'm9'], [3, 'maj7'], [5, 'm9'], [7, 'eleven']],      // i9 ♭IIImaj7 iv9 V11
];
/** The Phrygian dominant: the harmonic minor from its fifth, a minor second over the root and a major third. */
const PHRYGIAN_DOMINANT = [0, 1, 4, 5, 7, 8, 10];
/** The blues scale (the minor pentatonic and its flat fifth), the major scale and the dorian. */
const BLUES_SCALE = [0, 3, 5, 6, 7, 10];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
/** Genres whose lead bends (harmonica, guitar, pedal steel) or scoops (horns) into some notes. */
const BENDS = new Set<DanceMood>(['blues', 'country', 'straya', 'jazz', 'swing', 'persian', 'guzheng', 'koto']);
/** Genres whose fills roll round the toms. */
const TOMS = new Set<DanceMood>(['country', 'blues', 'jazz', 'swing', 'straya', 'fantasy', 'metal', 'afrobeat', 'surf']);
/**
 * Each genre's percussion section: the instruments a tune can have (one, chosen from its
 * seed without a draw, so adding percussion changed no other part of any tune) and the
 * sections it plays in.
 */
const PERCUSSION: Partial<Record<DanceMood, { kinds: readonly Percussion[]; in: readonly LofiSection[] }>> = {
  sugar: { kinds: ['tambourine', 'shaker'], in: ['drop'] },
  sherbert: { kinds: ['shaker'], in: ['verse'] },
  afrobeat: { kinds: ['conga'], in: ['verse', 'drop', 'break'] },
  amapiano: { kinds: ['shaker'], in: ['intro', 'verse', 'drop'] },
  citypop: { kinds: ['shaker', 'conga'], in: ['verse', 'drop'] },
  funk: { kinds: ['tambourine', 'conga', 'cowbell'], in: ['drop', 'break'] },
  soul: { kinds: ['tambourine', 'shaker'], in: ['drop'] },
  nudisco: { kinds: ['shaker', 'tambourine', 'conga'], in: ['drop'] },
  italo: { kinds: ['cowbell', 'tambourine'], in: ['drop', 'build'] },
  balearic: { kinds: ['conga', 'shaker', 'woodblock'], in: ['verse', 'drop', 'break'] },
  triphop: { kinds: ['shaker'], in: ['verse', 'drop'] },
  reggae: { kinds: ['shaker', 'conga'], in: ['verse', 'drop', 'break'] },
  rock: { kinds: ['tambourine', 'cowbell'], in: ['drop'] },
  synthwave: { kinds: ['tambourine'], in: ['drop'] },
  dnb: { kinds: ['shaker'], in: ['drop'] },
  country: { kinds: ['tambourine', 'shaker'], in: ['drop'] },
  blues: { kinds: ['tambourine'], in: ['drop'] },
  straya: { kinds: ['sticks', 'tambourine'], in: ['verse', 'drop', 'break'] },
  yacht: { kinds: ['tambourine', 'shaker'], in: ['drop'] },
};

/** A bass figure: [sixteenth, length in sixteenths, movement (see LofiNote.mod), semitones above the root]. */
type Figure = ReadonlyArray<readonly [number, number, number, number]>;

/** In a bass figure, these stand for the chord's own third, and for a step into the next chord's root. */
const THIRD = 99;
const APPROACH = 98;

/** Dubstep wobbles: long melodic breaths with key-locked intervals and tempo-synced LFO speeds. */
const WOBBLES: readonly Figure[] = [
  [[0, 6, 0.5, 0], [10, 4, 1, 7], [14, 2, 1.5, APPROACH]],
  [[0, 4, 0.5, 0], [4, 4, 1, THIRD], [10, 3, 1.5, 7], [13, 3, 2, 12]],
  [[0, 7, 0.5, 0], [10, 2, 1, 5], [12, 2, 1.5, THIRD], [14, 2, 2, APPROACH]],
  [[0, 4, 1, 0], [4, 4, 1.5, 7], [10, 6, 0.5, 12]],
  [[0, 6, 1, 0], [10, 4, 1.5, 10], [14, 2, 2, 12]],
];
/** Brostep growls: short, fast-moving hits around the kick and the snare, a call and its answer. */
const GROWLS: readonly Figure[] = [
  [[0, 3, 6, 0], [4, 1, 8, 12], [6, 1, 8, 1], [7, 1, 8, 0], [10, 2, 4, 0], [12, 1, 8, 12], [14, 2, 6, 0]],
  [[0, 2, 8, 0], [3, 1, 8, 0], [5, 1, 8, 12], [10, 1, 8, 1], [11, 1, 8, 0], [13, 3, 4, 7]],
  [[0, 4, 3, 0], [6, 1, 8, 12], [7, 1, 8, 10], [10, 1, 8, 0], [11, 1, 8, 0], [12, 4, 2, 12]],
  [[0, 1, 8, 0], [1, 1, 8, 12], [2, 2, 4, 0], [6, 2, 6, 7], [10, 3, 3, 0], [14, 1, 8, 12], [15, 1, 8, 1]],
];
/** Dubstep and brostep growls: key-locked rhythmic call-and-response hits locked to half-time tempo. */
const DUB_GROWLS: readonly Figure[] = [
  [[0, 3, 1.5, 0], [4, 2, 2, 12], [10, 2, 1.5, THIRD], [12, 1, 2, 7], [13, 1, 2, 12], [14, 2, 1, APPROACH]],
  [[0, 2, 2, 0], [3, 2, 1.5, 7], [6, 1, 2, 12], [10, 1, 2, THIRD], [11, 1, 2, 0], [13, 3, 1, 7]],
  [[0, 4, 1, 0], [6, 1, 2, 12], [10, 1, 2, 7], [11, 1, 2, 10], [12, 4, 1, 12]],
  [[0, 2, 2, 0], [2, 2, 1, THIRD], [6, 1, 2, 7], [10, 3, 1, 0], [14, 2, 1.5, APPROACH]],
  [[0, 6, 1, 0], [10, 1, 2, 12], [11, 1, 2, 10], [12, 2, 1.5, 7], [14, 2, 1, APPROACH]],
];
/** Drum and bass: long soaring melodic reese lines with slow half-bar and full-bar breathing. */
const REESES: readonly Figure[] = [
  [[0, 8, 0.25, 0], [8, 4, 0.375, THIRD], [12, 4, 0.5, 7]],
  [[0, 6, 0.25, 0], [6, 6, 0.375, 7], [12, 4, 0.5, APPROACH]],
  [[0, 8, 0.25, 0], [8, 6, 0.5, 12], [14, 2, 0.5, 10]],
  [[0, 10, 0.25, 0], [10, 6, 0.375, THIRD]],
];
const ROLLERS: readonly Figure[] = [
  [[0, 4, 0.25, 0], [4, 4, 0.5, THIRD], [8, 4, 0.375, 7], [12, 4, 0.5, APPROACH]],
  [[0, 4, 0.25, 0], [4, 2, 0.5, 7], [6, 4, 0.375, 12], [10, 3, 0.5, 10], [13, 3, 0.5, 7]],
  [[0, 6, 0.25, 0], [6, 4, 0.5, 5], [10, 4, 0.375, THIRD], [14, 2, 0.5, APPROACH]],
];
/** The foghorn: one long, flat note held under the bar and stopped dead, or two (mod is how slowly its vowel drifts, in swings a beat). */
const FOGS: readonly Figure[] = [
  [[0, 14, 0.125, 0]],
  [[0, 8, 0.125, 0], [8, 7, 0.25, 7]],
  [[0, 6, 0.125, 0], [6, 2, 0.125, 0], [8, 7, 0.25, THIRD]],
  [[0, 10, 0.125, 0], [10, 5, 0.25, THIRD]],
];
/** Jump-up stabs: bouncy syncopated key-locked barks and tempo-synced stutters around the two-step snare. */
const JUMPS: readonly Figure[] = [
  [[0, 2, 0, 0], [3, 1, 0, THIRD], [6, 2, 0, 12], [10, 1, 0, 7], [11, 1, 0, 0], [14, 2, 0, APPROACH]],
  [[0, 1, 0, 0], [2, 1, 0, 0], [3, 1, 0, 12], [6, 4, 1.5, THIRD], [12, 1, 0, 10], [14, 2, 0, 12]],
  [[0, 4, 2, 0], [6, 1, 0, 12], [7, 1, 0, 7], [10, 2, 0, THIRD], [13, 1, 0, 0], [14, 2, 0, 12]],
  [[0, 2, 0, 0], [4, 1, 0, 12], [6, 1, 0, 7], [8, 6, 1.5, 0], [14, 1, 0, 7], [15, 1, 0, APPROACH]],
  [[0, 2, 0, 0], [3, 1, 0, 12], [6, 1, 0, THIRD], [7, 1, 0, 0], [10, 2, 2, 12], [14, 2, 0, 7]],
];
/** Slap bass: thumbed roots (0), popped octaves (1), dead notes (a quiet thumb), and a walk into the next chord. */
const SLAPS: readonly Figure[] = [
  // Sixteenth-note funk: thumbs, popped octaves, dead notes between, a slide and a bend.
  [[0, 1, 0, 0], [1, 1, 4, 0], [2, 1, 1, 12], [3, 1, 4, 0], [4, 1, 0, 0], [6, 1, 1, 12], [7, 1, 4, 0], [8, 1, 0, 0], [9, 1, 0, 0], [10, 1, 1, 12], [11, 1, 4, 0], [12, 1, 0, 7], [13, 1, 4, 0], [14, 1, 3, 12], [15, 1, 2, 0]],
  [[0, 2, 0, 0], [2, 1, 4, 0], [3, 1, 1, 12], [4, 1, 0, 0], [5, 1, 0, 0], [6, 1, 1, 10], [8, 1, 0, 0], [9, 1, 4, 0], [10, 1, 1, 12], [11, 1, 0, 7], [12, 1, 0, 5], [13, 1, 4, 0], [14, 1, 3, 12]],
  [[0, 1, 2, 0], [1, 1, 4, 0], [2, 1, 0, 0], [3, 1, 1, 12], [5, 1, 4, 0], [6, 1, 0, 0], [7, 1, 1, 12], [8, 1, 0, 4], [9, 1, 4, 0], [10, 1, 1, 15], [12, 1, 0, 7], [13, 1, 1, 12], [14, 1, 4, 0], [15, 1, 0, 10]],
  [[0, 2, 0, 0], [2, 1, 0, 0], [3, 1, 1, 12], [6, 2, 2, 0], [8, 1, 0, 7], [10, 1, 3, 12], [11, 1, 0, 10], [12, 2, 0, 0], [14, 1, 1, 12]],
  [[0, 1, 0, 0], [1, 1, 0, 0], [3, 1, 1, 12], [4, 1, 0, 0], [6, 1, 1, 12], [8, 2, 2, 5], [10, 1, 1, 17], [12, 1, 0, 7], [13, 1, 0, 7], [14, 1, 3, 19]],
  [[0, 3, 0, 0], [3, 1, 1, 12], [5, 1, 0, 0], [7, 1, 1, 12], [8, 1, 0, 0], [9, 1, 0, 0], [10, 2, 3, 12], [12, 1, 0, 3], [13, 1, 0, 4], [14, 1, 1, 12]],
  [[0, 1, 0, 0], [1, 1, 0, 0], [2, 1, 1, 12], [4, 1, 0, 0], [5, 1, 0, 0], [6, 1, 1, 12], [8, 1, 2, 7], [10, 1, 0, 7], [11, 1, 1, 19], [12, 1, 0, 5], [14, 2, 3, 12]],
  [[0, 2, 2, 0], [3, 1, 1, 12], [4, 1, 0, 0], [6, 1, 3, 12], [8, 1, 0, 0], [9, 1, 1, 12], [10, 1, 0, 0], [11, 1, 1, 12], [12, 2, 0, 10], [14, 1, 3, 12]],
];
/** FM pluck bass: snappy bouncy offbeat grooves for modern electro, house and UKG. */
const FM_PLUCKS: readonly Figure[] = [
  [[0, 2, 0, 0], [3, 1, 0, 12], [6, 2, 0, 0], [8, 2, 0, 7], [11, 1, 0, 12], [14, 2, 0, THIRD]],
  [[0, 2, 0, 0], [2, 2, 0, 12], [6, 2, 0, 7], [10, 2, 0, 0], [12, 2, 0, THIRD], [14, 2, 0, APPROACH]],
  [[0, 3, 0, 0], [4, 1, 0, 12], [6, 2, 0, 0], [10, 2, 0, 10], [12, 2, 0, 7], [14, 2, 0, 12]],
  [[2, 2, 0, 0], [6, 2, 0, 12], [8, 2, 0, 0], [10, 2, 0, THIRD], [14, 2, 0, 7]],
];
/** Sculpted drop bass: clean melodic half-bar holds with rhythmic tempo-synced swings. */
const DROP_BASSES: readonly Figure[] = [
  [[0, 6, 1, 0], [6, 2, 2, 12], [8, 6, 1, 0], [14, 2, 0, APPROACH]],
  [[0, 4, 2, 0], [4, 4, 0, 7], [8, 4, 1, THIRD], [12, 4, 2, 0]],
  [[0, 8, 1, 0], [8, 4, 2, 7], [12, 2, 0, THIRD], [14, 2, 0, 12]],
  [[0, 3, 0, 0], [3, 3, 2, 0], [6, 2, 0, 12], [8, 8, 1, 0]],
];
/** Acid saw: driving minor-key analog saw riffs with accents (1) and slides (2). */
const ACID_SAWS: readonly Figure[] = [
  [[0, 2, 1, 0], [2, 2, 0, 12], [4, 2, 0, 0], [6, 2, 2, 7], [8, 2, 1, 0], [10, 2, 0, THIRD], [12, 2, 0, 7], [14, 2, 2, APPROACH]],
  [[0, 2, 1, 0], [3, 1, 0, 0], [4, 2, 0, 12], [6, 2, 0, 10], [8, 2, 1, 0], [10, 2, 2, 7], [12, 2, 0, 12], [14, 2, 0, APPROACH]],
  [[0, 3, 1, 0], [3, 1, 0, 12], [4, 2, 0, 0], [6, 2, 1, THIRD], [8, 3, 0, 7], [11, 1, 0, 12], [12, 2, 2, 10], [14, 2, 0, APPROACH]],
  [[0, 2, 1, 0], [2, 1, 0, 12], [3, 1, 0, 0], [6, 2, 1, 7], [8, 2, 0, 0], [10, 2, 2, 12], [12, 2, 0, THIRD], [14, 2, 0, 7]],
];
/** Electro: a distorted riff of sixteenths jumping between the root and its octave, with gaps for the pump. */
const RIFFS: readonly Figure[] = [
  [[0, 1, 0, 0], [1, 1, 0, 12], [2, 1, 0, 0], [4, 1, 0, 12], [6, 1, 0, 0], [7, 1, 0, 12], [8, 1, 0, 0], [10, 1, 0, 12], [12, 2, 0, 10], [14, 2, 0, 12]],
  [[0, 2, 0, 0], [2, 1, 0, 12], [3, 1, 0, 0], [6, 1, 0, 12], [7, 1, 0, 0], [8, 2, 0, 7], [10, 1, 0, 19], [11, 1, 0, 7], [14, 2, 0, 12]],
  [[0, 3, 0, 0], [3, 1, 0, 12], [4, 3, 0, 0], [7, 1, 0, 12], [8, 3, 0, 3], [11, 1, 0, 15], [12, 3, 0, 5], [15, 1, 0, 17]],
];
/** Chiptune bass: a pulse bouncing root, octave and fifth like an old console's bass channel. */
const BLIPS: readonly Figure[] = [
  [[0, 1, 0, 0], [2, 1, 0, 12], [4, 1, 0, 0], [6, 1, 0, 12], [8, 1, 0, 7], [10, 1, 0, 19], [12, 1, 0, 7], [14, 1, 0, 19]],
  [[0, 2, 0, 0], [3, 1, 0, 12], [4, 2, 0, 0], [7, 1, 0, 12], [8, 2, 0, 5], [11, 1, 0, 17], [12, 2, 0, 7], [15, 1, 0, 19]],
];
/** Screeches: key-locked sliding FM cries with musical LFO rates between punchy stabs. */
const SCREECHES: readonly Figure[] = [
  [[0, 4, 1.5, 12], [6, 2, 2, THIRD], [10, 6, 1, 12]],
  [[0, 2, 2, 0], [2, 6, 1.5, 12], [10, 2, 2, 7], [12, 4, 1, 12]],
  [[0, 3, 2, 12], [4, 1, 2, 0], [6, 1, 2, 0], [10, 6, 1, 19]],
];

/** A walking bass: a note on every beat through the chord, stepping into the next chord on four. */
const WALKS: readonly Figure[] = [
  [[0, 4, 0, 0], [4, 4, 0, 2], [8, 4, 0, THIRD], [12, 4, 0, APPROACH]],
  [[0, 4, 0, 0], [4, 4, 0, THIRD], [8, 4, 0, 7], [12, 4, 0, APPROACH]],
  [[0, 4, 0, 0], [4, 4, 0, 7], [8, 4, 0, 12], [12, 4, 0, APPROACH]],
  [[0, 4, 0, 12], [4, 4, 0, 7], [8, 4, 0, THIRD], [12, 4, 0, APPROACH]],
  [[0, 4, 0, 0], [4, 4, 0, THIRD], [8, 4, 0, 5], [12, 4, 0, APPROACH]],
  [[0, 4, 0, 0], [4, 2, 0, 0], [6, 2, 0, 7], [8, 4, 0, THIRD], [12, 4, 0, APPROACH]],
];
/** The boogie: swung eighths up the chord to the sixth and seventh and back. */
const BOOGIE: readonly Figure[] = [
  [[0, 2, 0, 0], [2, 2, 0, 0], [4, 2, 0, 4], [6, 2, 0, 4], [8, 2, 0, 7], [10, 2, 0, 7], [12, 2, 0, 9], [14, 2, 0, 9]],
  [[0, 2, 0, 10], [2, 2, 0, 10], [4, 2, 0, 9], [6, 2, 0, 9], [8, 2, 0, 7], [10, 2, 0, 7], [12, 2, 0, 4], [14, 2, 0, 4]],
  [[0, 2, 0, 0], [2, 2, 0, 4], [4, 2, 0, 7], [6, 2, 0, 9], [8, 2, 0, 10], [10, 2, 0, 9], [12, 2, 0, 7], [14, 2, 0, 4]],
];
/** Country bass: the root on one, the fifth on three, and walks up into the next chord. */
const BOOMS: readonly Figure[] = [
  [[0, 4, 0, 0], [8, 4, 0, 7]],
  [[0, 4, 0, 0], [8, 4, 0, -5]],
  [[0, 6, 0, 0], [8, 4, 0, 7], [14, 2, 0, 0]],
];
const BOOM_FILLS: readonly Figure[] = [
  [[0, 4, 0, 0], [8, 2, 0, 2], [10, 2, 0, THIRD], [12, 4, 0, APPROACH]],
  [[0, 4, 0, 0], [8, 2, 0, 7], [12, 2, 0, 9], [14, 2, 0, APPROACH]],
];
/** The Didgeridoo: a drone on the key note, pulsed by the breath (mod 1, a "wa"), with a toot
 *  (mod 2, the overblown note), a bark (mod 3), the in-breath of circular breathing (mod 4)
 *  and a howl (mod 5, the voice sung through the drone). The notes join up, so the drone never stops. */
const DIDGES: readonly Figure[] = [
  [[0, 4, 1, 0], [4, 4, 1, 0], [8, 4, 1, 0], [12, 4, 4, 0]],
  [[0, 6, 1, 0], [6, 2, 1, 0], [8, 6, 1, 0], [14, 2, 2, 0]],
  [[0, 3, 1, 0], [3, 3, 1, 0], [6, 2, 3, 0], [8, 3, 1, 0], [11, 3, 1, 0], [14, 2, 4, 0]],
  [[0, 2, 1, 0], [2, 2, 1, 0], [4, 4, 2, 0], [8, 2, 1, 0], [10, 2, 4, 0], [12, 4, 1, 0]],
  [[0, 8, 5, 0], [8, 3, 1, 0], [11, 3, 1, 0], [14, 2, 3, 0]],
  [[0, 4, 4, 0], [4, 2, 1, 0], [6, 2, 1, 0], [8, 4, 5, 0], [12, 2, 1, 0], [14, 2, 2, 0]],
  [[0, 16, 0, 0]],
];

/** Rock bass figures. Each bar draws one for its section, so the line keeps moving. */
const ROCK_DRIVE: readonly Figure[] = [
  [[0, 2, 0, 0], [2, 2, 0, 0], [4, 2, 0, 0], [6, 2, 0, 12], [8, 2, 0, 0], [10, 2, 0, 0], [12, 2, 0, 7], [14, 2, 0, 12]],
  [[0, 1, 0, 0], [1, 1, 0, 0], [2, 2, 0, 0], [4, 1, 0, 0], [5, 1, 0, 0], [6, 2, 0, 0], [8, 1, 0, 0], [9, 1, 0, 0], [10, 2, 0, 12], [12, 2, 0, 7], [14, 2, 0, APPROACH]],
  [[0, 2, 0, 0], [2, 2, 0, 7], [4, 2, 0, 12], [6, 2, 0, 7], [8, 2, 0, 0], [10, 2, 0, THIRD], [12, 2, 0, 7], [14, 2, 0, 12]],
];
const ROCK_GROOVE: readonly Figure[] = [
  [[0, 3, 0, 0], [3, 3, 0, 0], [6, 2, 0, 12], [8, 3, 0, 0], [11, 3, 0, 7], [14, 2, 0, 0]],
  [[0, 6, 0, 0], [6, 2, 0, 0], [8, 6, 0, 7], [14, 2, 0, APPROACH]],
  [[0, 2, 0, 0], [3, 1, 0, 0], [4, 2, 0, THIRD], [6, 2, 0, 7], [8, 4, 0, 0], [12, 2, 0, 12], [14, 2, 0, 7]],
  [[0, 4, 0, 0], [4, 2, 0, 7], [7, 1, 0, 0], [8, 4, 0, 12], [12, 2, 0, 7], [14, 2, 0, THIRD]],
];
/** A phrase's last bar: a walk up through the chord into the next one. */
const ROCK_FILLS: readonly Figure[] = [
  [[0, 2, 0, 0], [2, 2, 0, 0], [4, 2, 0, 0], [6, 2, 0, 0], [8, 2, 0, THIRD], [10, 2, 0, 5], [12, 2, 0, 7], [14, 2, 0, APPROACH]],
  [[0, 4, 0, 0], [4, 2, 0, 12], [6, 2, 0, 10], [8, 2, 0, 7], [10, 2, 0, 5], [12, 2, 0, THIRD], [14, 2, 0, APPROACH]],
];
const ROCKBASS: readonly Figure[] = [...ROCK_DRIVE, ...ROCK_GROOVE];
/** The croak: the modelled string in bubbling repeats, sliding up into notes and bending (mod 2 and 3, as slap). */
const CROAKS: readonly Figure[] = [
  [[0, 1, 0, 0], [1, 1, 0, 0], [2, 1, 2, 0], [4, 1, 0, 12], [5, 1, 0, 0], [6, 2, 3, 0], [8, 1, 0, 0], [9, 1, 0, 0], [10, 1, 2, 7], [12, 1, 0, 0], [13, 1, 0, 12], [14, 2, 3, 0]],
  [[0, 2, 3, 0], [2, 1, 0, 0], [3, 1, 0, 0], [4, 2, 2, 12], [6, 1, 0, 7], [7, 1, 0, 7], [8, 2, 3, 0], [10, 1, 0, 0], [11, 1, 2, 10], [12, 2, 0, 12], [14, 1, 3, 7], [15, 1, 0, 0]],
  [[0, 1, 2, 0], [1, 1, 0, 0], [2, 1, 0, 0], [3, 1, 3, 12], [6, 1, 0, 0], [7, 1, 0, 0], [8, 1, 2, 5], [9, 1, 0, 5], [10, 2, 3, 7], [12, 1, 0, 0], [13, 1, 0, 0], [14, 2, 2, 12]],
];

/** Reggae bass: deep, melodic, and as much about the rests as the notes. */
const RIDDIMS: readonly Figure[] = [
  [[0, 3, 0, 0], [4, 1, 0, 0], [6, 2, 0, 7], [10, 2, 0, 12], [12, 3, 0, 10], [15, 1, 0, 7]],
  [[0, 4, 0, 0], [6, 1, 0, 0], [7, 1, 0, THIRD], [8, 4, 0, 7], [14, 2, 0, APPROACH]],
  [[2, 2, 0, 0], [4, 2, 0, 0], [8, 3, 0, 12], [11, 1, 0, 10], [12, 2, 0, 7], [14, 2, 0, 5]],
];

/** Synthwave bass: octave eighths, the pulse of a night drive. */
const OCTAVES: readonly Figure[] = [
  [[0, 2, 0, 0], [2, 2, 0, 12], [4, 2, 0, 0], [6, 2, 0, 12], [8, 2, 0, 0], [10, 2, 0, 12], [12, 2, 0, 0], [14, 2, 0, 12]],
  [[0, 2, 0, 0], [2, 2, 0, 0], [4, 2, 0, 12], [6, 2, 0, 0], [8, 2, 0, 0], [10, 2, 0, 0], [12, 2, 0, 12], [14, 2, 0, APPROACH]],
];
/** The 808: long notes under the kick, some sliding up into their pitch (mod 2). */
const EIGHTS: readonly Figure[] = [
  [[0, 6, 0, 0], [6, 2, 0, 0], [8, 4, 0, 7], [12, 4, 2, 12]],
  [[0, 8, 0, 0], [10, 2, 0, 0], [12, 4, 2, 7]],
  [[0, 3, 0, 0], [3, 5, 0, 0], [8, 6, 2, 0], [14, 2, 0, 12]],
  [[0, 4, 0, 0], [7, 3, 2, 0], [10, 6, 0, APPROACH]],
];
/** Hip hop's chopped keys: [sixteenth, length in sixteenths]. */
const CHOPS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0, 5], [6, 2], [10, 4]],
  [[0, 3], [3, 3], [8, 6]],
  [[0, 6], [7, 2], [10, 2], [14, 2]],
];

/** Rumba bass: the root and the fifth, pushed against the cajón. */
const RUMBA: readonly Figure[] = [
  [[0, 3, 0, 0], [3, 3, 0, 7], [6, 2, 0, 12], [8, 3, 0, 0], [11, 3, 0, 7], [14, 2, 0, 12]],
  [[0, 2, 0, 0], [3, 1, 0, 7], [4, 2, 0, 0], [8, 2, 0, 0], [11, 1, 0, 7], [12, 2, 0, 5], [14, 2, 0, 7]],
  [[0, 3, 0, 0], [3, 3, 0, THIRD], [6, 2, 0, 7], [8, 3, 0, 0], [11, 3, 0, 7], [14, 2, 0, APPROACH]],
  [[0, 4, 0, 0], [6, 2, 0, 7], [8, 2, 0, 12], [11, 3, 0, 7], [14, 2, 0, THIRD]],
];
/** Soul bass: melodic and pushing, walking through the chord and stepping into the next one. */
const SOUL: readonly Figure[] = [
  [[0, 3, 0, 0], [3, 1, 0, 0], [4, 2, 0, 7], [6, 1, 0, THIRD], [7, 1, 0, 5], [8, 3, 0, 0], [11, 1, 0, 12], [12, 2, 0, 10], [14, 2, 0, APPROACH]],
  [[0, 2, 0, 0], [2, 1, 0, 12], [3, 1, 0, 0], [6, 2, 0, 7], [8, 2, 0, 0], [10, 1, 0, THIRD], [11, 1, 0, 5], [12, 2, 0, 7], [14, 2, 0, APPROACH]],
  [[0, 4, 0, 0], [4, 1, 0, 7], [5, 1, 0, 9], [6, 2, 0, 12], [8, 2, 0, 10], [10, 2, 0, 7], [12, 2, 0, THIRD], [14, 2, 0, APPROACH]],
];
/** Acid: sixteenths of a 303 line, with accents (mod 1) and slides (mod 2) and octave jumps. */
const ACIDS: readonly Figure[] = [
  [[0, 1, 1, 0], [1, 1, 0, 0], [2, 1, 0, 12], [3, 1, 2, 12], [4, 1, 0, 0], [6, 1, 1, 0], [7, 1, 2, 3], [8, 1, 0, 0], [9, 1, 0, 12], [10, 1, 1, 0], [11, 1, 0, 7], [12, 1, 2, 10], [13, 1, 0, 0], [14, 1, 1, 12], [15, 1, 2, 0]],
  [[0, 2, 1, 0], [2, 1, 2, 12], [3, 1, 0, 0], [5, 1, 1, 0], [6, 1, 0, 3], [7, 1, 2, 5], [8, 2, 1, 0], [10, 1, 0, 12], [11, 1, 2, 10], [12, 1, 0, 7], [13, 1, 1, 0], [14, 2, 2, 12]],
  [[0, 1, 0, 0], [1, 1, 0, 0], [2, 1, 1, 12], [4, 1, 0, 0], [5, 1, 2, 1], [6, 1, 0, 0], [8, 1, 1, 0], [9, 1, 0, 0], [10, 1, 1, 15], [11, 1, 2, 12], [12, 1, 0, 0], [14, 1, 1, 7], [15, 1, 2, 12]],
];

const RUMBA_FILLS: readonly Figure[] = [
  [[0, 2, 0, 0], [2, 2, 0, THIRD], [4, 2, 0, 5], [6, 2, 0, 7], [8, 2, 0, 8], [10, 2, 0, 7], [12, 2, 0, 5], [14, 2, 0, APPROACH]],
];
/** The rumba strum: [sixteenth, stroke], where d is down, u is up and m is a muted slap. */
const RUMBA_STRUM: ReadonlyArray<readonly [number, 'd' | 'u' | 'm']> = [[0, 'd'], [2, 'm'], [3, 'u'], [6, 'd'], [8, 'd'], [10, 'm'], [11, 'u'], [14, 'd']];

/** Future-bass chord stabs for the saw chords in a sugar drop: [sixteenth, length]. */
const STABS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0, 3], [3, 3], [6, 2], [10, 2], [12, 4]],
  [[0, 2], [2, 2], [4, 3], [7, 3], [10, 2], [12, 2], [14, 2]],
  [[0, 6], [6, 2], [8, 6], [14, 2]],
];

/**
 * Sherbert's future-bass chords in a drop: [sixteenth, length, wub], the wub being how many
 * times the chord swings each beat (0 holds it, 2 eighths, 3 eighth triplets, 4 sixteenths).
 * Stabs on the beat and the offbeat, held chords that start to wub, a wub that speeds up.
 */
const FUTURE_CHORDS: readonly Figure3[] = [
  [[0, 3, 0], [3, 3, 0], [6, 4, 0], [10, 2, 0], [12, 4, 0]],
  [[0, 8, 0], [8, 8, 3]],
  [[0, 6, 2], [6, 2, 0], [8, 8, 2]],
  [[0, 2, 0], [3, 3, 0], [6, 2, 0], [8, 2, 0], [10, 3, 0], [14, 2, 0]],
  [[0, 8, 2], [8, 4, 3], [12, 4, 4]],
  [[0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 0], [8, 2, 0], [10, 2, 0], [12, 2, 0], [14, 2, 0]],
  [[0, 6, 0], [6, 6, 0], [12, 4, 4]],
];
type Figure3 = ReadonlyArray<readonly [number, number, number]>;
/** The world genres' basslines, in place of their bass's usual figures. */
const MOOD_BASS: Partial<Record<DanceMood, readonly Figure[]>> = {
  // Italo's sequencer: the root and its octave in running sixteenths (a gallop, or the
  // offbeat octave), with a step up to the seventh or into the next chord at the bar's end.
  italo: [
    [[0, 1, 0, 0], [2, 1, 0, 12], [3, 1, 0, 0], [4, 1, 0, 0], [6, 1, 0, 12], [7, 1, 0, 0], [8, 1, 0, 0], [10, 1, 0, 12], [11, 1, 0, 0], [12, 1, 0, 0], [14, 1, 0, 12], [15, 1, 0, 10]],
    [[0, 2, 0, 0], [2, 2, 0, 12], [4, 2, 0, 0], [6, 2, 0, 12], [8, 2, 0, 0], [10, 2, 0, 12], [12, 2, 0, 7], [14, 2, 0, APPROACH]],
    [[0, 1, 0, 0], [1, 1, 0, 0], [2, 1, 0, 12], [4, 1, 0, 0], [5, 1, 0, 0], [6, 1, 0, 12], [8, 1, 0, 0], [9, 1, 0, 0], [10, 1, 0, 12], [12, 1, 0, 7], [13, 1, 0, 7], [14, 1, 0, 19]],
    [[0, 1, 0, 0], [2, 1, 0, 0], [3, 1, 0, 12], [4, 1, 0, 0], [6, 1, 0, 0], [7, 1, 0, 12], [8, 1, 0, 0], [10, 1, 0, 0], [11, 1, 0, 12], [12, 1, 0, 0], [14, 2, 0, APPROACH]],
  ],
  // Balearic: a few long notes with room round them, the root, its fifth and a step into the next chord.
  balearic: [
    [[0, 6, 0, 0], [6, 2, 0, 7], [10, 4, 0, 0], [14, 2, 0, APPROACH]],
    [[0, 5, 0, 0], [6, 4, 0, 0], [11, 2, 0, 7], [14, 2, 0, 12]],
    [[0, 8, 0, 0], [10, 2, 0, 7], [12, 4, 0, 0]],
    [[0, 3, 0, 0], [3, 3, 0, 7], [8, 5, 0, 0], [14, 2, 0, APPROACH]],
  ],
  // Six-eight under a dastgah: the root on one, the fifth and the root again lilting after.
  persian: [
    [[0, 4, 0, 0], [4, 2, 0, 7], [6, 2, 0, 0], [8, 4, 0, 0], [12, 2, 0, 7], [14, 2, 0, 0]],
    [[0, 6, 0, 0], [6, 2, 0, 7], [8, 6, 0, 0], [14, 2, 0, 12]],
  ],
  // Long, quiet roots and fifths under the zither.
  guzheng: [[[0, 8, 0, 0], [8, 8, 0, 7]], [[0, 12, 0, 0], [12, 4, 0, 7]], [[0, 16, 0, 0]]],
  koto: [[[0, 12, 0, 0], [12, 4, 0, 7]], [[0, 16, 0, 0]], [[0, 8, 0, 0], [8, 8, 0, 12]]],
  // Twelve-eight under the kora: the root, its fifth and octave, the third to turn.
  kora: [
    [[0, 4, 0, 0], [6, 2, 0, 7], [8, 4, 0, 0], [14, 2, 0, 12]],
    [[0, 2, 0, 0], [4, 2, 0, 7], [6, 2, 0, 12], [8, 2, 0, 0], [12, 2, 0, 7], [14, 2, 0, THIRD]],
  ],
  // Yacht rock's bass: smooth and melodic, syncopated on the shuffled sixteenths, reaching up
  // to the octave and walking into the next chord.
  yacht: [
    [[0, 3, 0, 0], [3, 1, 0, 12], [6, 2, 0, 7], [8, 3, 0, 0], [11, 1, 0, 7], [12, 2, 0, THIRD], [14, 2, 0, APPROACH]],
    [[0, 4, 0, 0], [6, 2, 0, 0], [7, 1, 0, 12], [8, 2, 0, 10], [10, 2, 0, 7], [12, 2, 0, 5], [14, 2, 0, APPROACH]],
    [[0, 2, 0, 0], [2, 1, 0, 7], [3, 3, 0, 12], [8, 3, 0, 0], [11, 1, 0, 0], [12, 4, 0, APPROACH]],
    [[0, 6, 0, 0], [6, 2, 0, 7], [8, 2, 0, 12], [10, 2, 0, 10], [12, 2, 0, 7], [14, 2, 0, APPROACH]],
  ],
  // Afrobeat's riff: syncopated, circling the root, never letting go.
  afrobeat: [
    [[0, 2, 0, 0], [3, 1, 0, 0], [4, 2, 0, 7], [7, 1, 0, 0], [8, 2, 0, 10], [11, 1, 0, 7], [12, 2, 0, 0], [14, 2, 0, THIRD]],
    [[0, 3, 0, 0], [3, 1, 0, 12], [6, 2, 0, 0], [10, 2, 0, 7], [12, 1, 0, 10], [13, 1, 0, 7], [14, 2, 0, 5]],
    [[0, 1, 0, 0], [2, 1, 0, 0], [3, 2, 0, 7], [6, 1, 0, 10], [8, 2, 0, 0], [11, 1, 0, 0], [12, 2, 0, 7], [14, 1, 0, THIRD], [15, 1, 0, 5]],
  ],
};
/**
 * Lofi house's bass: a deep-house line riding the offbeats between the kicks, jumping to
 * the octave or the fifth to turn the bar and stepping into the next chord. Each tune plays
 * two of these as a call and its answer.
 */
const HOUSE_BASS: readonly Figure[] = [
  [[2, 2, 0, 0], [6, 2, 0, 0], [10, 2, 0, 0], [14, 2, 0, 12]],
  [[2, 3, 0, 0], [7, 1, 0, 0], [10, 2, 0, 12], [13, 3, 0, 7]],
  [[0, 2, 0, 0], [3, 2, 0, 0], [6, 2, 0, 12], [10, 3, 0, 0], [14, 2, 0, 7]],
  [[2, 2, 0, 0], [5, 1, 0, 0], [6, 2, 0, 7], [10, 2, 0, 0], [13, 1, 0, 12], [14, 2, 0, APPROACH]],
  [[2, 4, 0, 0], [7, 2, 0, 12], [10, 3, 0, 0], [14, 2, 0, THIRD]],
  [[0, 1, 0, 0], [2, 2, 0, 0], [6, 1, 0, 0], [7, 2, 0, 12], [10, 2, 0, 7], [14, 2, 0, 0]],
];
/** The breakdown's bass under the held chords: longer notes, the root and its fifth or octave. */
const HOUSE_BREAK: readonly Figure[] = [
  [[0, 6, 0, 0], [6, 2, 0, 0], [10, 6, 0, 7]],
  [[0, 8, 0, 0], [10, 4, 0, 12], [14, 2, 0, 7]],
  [[2, 6, 0, 0], [10, 6, 0, 0]],
];
/** Lofi house's chord stabs, [sixteenth, length]: the offbeats, a pushed three-three-two, rhythms that keep off the beat. */
const HOUSE_STABS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[2, 2], [6, 2], [10, 2], [14, 2]],
  [[0, 3], [3, 3], [6, 2], [10, 3], [14, 2]],
  [[3, 2], [6, 3], [10, 2], [13, 3]],
  [[0, 2], [3, 2], [7, 3], [10, 2]],
  [[2, 3], [7, 2], [10, 4]],
  [[0, 4], [6, 2], [10, 2], [12, 3]],
];
/** The keys lofi house stabs; any other (a pad, a person's choice) plays as it would elsewhere. */
const HOUSE_STABBED = new Set<LofiStyle['keys']>(['rhodes', 'organ', 'wurli', 'felt', 'pluck']);

/**
 * Lofi house's own draws, from a stream of their own so no other part of a tune moves: an
 * MPC's swing on the sixteenths (56 to 60 per cent), two bars of chord stabs, how long the
 * filter takes to close and open again through a drop (eight or sixteen bars) and how far
 * it closes, and the breakdown's bass. `r` goes on to draw the drums' small choices.
 */
function houseOf(seed: number): { r: () => number; swing: number; stabs: readonly [ReadonlyArray<readonly [number, number]>, ReadonlyArray<readonly [number, number]>]; period: number; low: number; breakFig: readonly [Figure, Figure] } {
  const r = mulberry32(seed >>> 0);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
  return {
    r,
    swing: Math.round((0.56 + r() * 0.04) * 100) / 100,
    stabs: [pick(HOUSE_STABS), pick(HOUSE_STABS)],
    period: pick([8, 16]),
    low: Math.round((0.48 + r() * 0.14) * 100) / 100,
    breakFig: [pick(HOUSE_BREAK), pick(HOUSE_BREAK)],
  };
}

/**
 * Lofi house's drums for one bar. The kick on every beat: soft under the intro's filter,
 * held back through the verse, building through the build and full at the drop, and gone
 * for the build's last beat, the breath before the drop. A muted clap or rimshot on two
 * and four, now and then a quiet one just before the beat. Swung sixteenth hats, the open
 * hat on each offbeat and the sixteenths between lighter (the intro's first half has the
 * eighths only), and a shaker. A build rolls the clap through its last two bars, quietly
 * at first, under a riser; the drop opens on a crash.
 */
function houseDrums(r: () => number, at: { section: LofiSection; layers: readonly LofiLayer[]; i: number; bars: number; into: number; lastOfBuild: boolean; dropStart: boolean; rim: boolean }, sb: (step: number) => number): LofiNote[] {
  const { section, layers, i, bars, into, lastOfBuild, dropStart } = at;
  // A rimshot tune plays its backbeat (and its roll) on the rim; the station plays a snare note on the kit's snare.
  const back: LofiVoice = at.rim ? 'rim' : 'snare';
  const out: LofiNote[] = [];
  const has = (l: LofiLayer): boolean => layers.includes(l);
  const hit = (voice: LofiVoice, beat: number, vel: number, mod?: number): void => {
    if (lastOfBuild && beat >= 3.5) return;
    out.push({ voice, midi: 0, dur: 0, beat, vel: clamp01(vel), ...(mod === undefined ? {} : { mod }) });
  };
  const build = section === 'build';
  if (has('kick')) {
    const vel = section === 'drop' ? 0.95 : section === 'intro' ? 0.5 : section === 'verse' ? 0.7 : build ? 0.72 + (i / bars) * 0.18 : 0.85;
    for (const s of lastOfBuild ? [0, 4, 8] : [0, 4, 8, 12]) hit('kick', s / 4, s === 0 ? vel : vel * 0.94);
  }
  if (has('snare')) {
    const vel = section === 'drop' ? 0.85 : section === 'intro' ? 0.6 : 0.75;
    for (const s of [4, 12]) hit(back, s / 4, vel);
    if (r() < 0.3) hit(back, sb(r() < 0.5 ? 15 : 7), 0.3);
    if (build && i >= bars - 2) {
      // The roll: eighths, then sixteenths in the last bar, louder all the way.
      const every = i === bars - 1 ? 1 : 2;
      for (let s = 0; s < 16; s += every) if (s !== 4 && s !== 12) hit(back, sb(s), 0.3 + ((i - (bars - 2)) * 16 + s) / 32 * 0.45);
    }
  }
  if (has('hats')) {
    const sparse = section === 'intro' && into < bars;
    for (let s = 0; s < 16; s += sparse ? 2 : 1) {
      if (s % 4 === 2 && !sparse) { hit('openHat', sb(s), section === 'drop' ? 0.42 : 0.34); continue; }
      if (s % 2 === 1 && r() < 0.18) continue;
      hit('hat', sb(s), s % 4 === 0 ? 0.4 : s % 2 === 0 ? 0.32 : 0.22 + r() * 0.06, s % 2 === 1 ? 1 : undefined);
    }
    if (!sparse) for (const n of percussionBar('shaker', i, sb)) hit('perc', n.beat, n.vel * 0.85, n.mod);
  }
  if (build && i === 0 && has('fx')) out.push({ voice: 'riser', midi: 60, dur: bars * 4 - 0.5, beat: 0, vel: 0.7 });
  if (dropStart && has('fx')) hit('crash', 0, 0.85);
  return out;
}

/**
 * Lofi house's running order: a long intro that the filter opens slowly (the chords and
 * hats, or the beat, or the bass, then the groove joining them), a verse on the groove with
 * the kick still held back, a build that opens the filter the rest of the way, the full
 * kick at the drop (the lead joins halfway through the first), a breakdown of the chords
 * and the bass alone, a second build and drop, and an outro that closes the filter again.
 */
function arrangeHouse(rng: () => number, lean: DanceLean, intro: IntroStyle): DancePart[] {
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)] as T;
  const drums: readonly LofiLayer[] = ['kick', 'snare', 'hats'];
  const groove: readonly LofiLayer[] = ['keys', 'bass', 'fx', ...drums];
  const opening: Record<IntroStyle, [readonly LofiLayer[], readonly LofiLayer[]]> = {
    keys: [['keys', 'hats', 'fx'], ['keys', 'bass', 'snare', 'hats', 'fx']],
    beat: [['kick', 'hats', 'fx'], ['keys', 'kick', 'snare', 'hats', 'fx']],
    bass: [['bass', 'kick', 'hats', 'fx'], ['keys', 'bass', 'kick', 'snare', 'hats', 'fx']],
    lead: [['keys', 'lead', 'fx'], ['keys', 'lead', 'bass', 'hats', 'fx']],
    full: [groove, groove],
  };
  const [first, then] = opening[intro];
  const half = lean.intro / 2;
  const parts: DancePart[] = [
    { section: 'intro', bars: half, prog: 0, layers: first, open: [0.15, 0.4] },
    { section: 'intro', bars: half, prog: 0, layers: then, open: [0.4, 0.62] },
    { section: 'verse', bars: 8, prog: 0, layers: groove, open: [0.62, 0.74] },
  ];
  const drop = (alt: boolean): void => {
    parts.push({ section: 'build', bars: pick(lean.build), prog: 0, layers: groove, open: [0.7, 1] });
    parts.push({ section: 'drop', bars: lean.drop / 2, prog: 1, layers: alt ? [...groove, 'lead'] : groove, alt });
    parts.push({ section: 'drop', bars: lean.drop / 2, prog: 1, layers: [...groove, 'lead'], alt });
  };
  drop(false);
  parts.push({ section: 'break', bars: lean.breakdown, prog: 0, layers: ['keys', 'bass'], open: [0.75, 0.5] });
  drop(true);
  parts.push({ section: 'outro', bars: 4, prog: 0, layers: groove, open: [0.85, 0.6] });
  parts.push({ section: 'outro', bars: 4, prog: 0, layers: ['keys', 'hats'], open: [0.55, 0.3], fade: true });
  return parts;
}

/** Amapiano's log drum: syncopated, woody bass hits that jump octaves and slide (mod 2) into the next. */
const LOGS: readonly Figure[] = [
  [[0, 2, 0, 0], [3, 2, 0, 0], [6, 2, 2, 12], [10, 2, 0, 0], [12, 1, 0, 7], [14, 2, 2, 0]],
  [[0, 3, 0, 0], [4, 1, 0, 12], [6, 2, 0, 0], [9, 2, 2, 7], [12, 2, 0, 0], [14, 1, 0, 12], [15, 1, 0, 10]],
  [[2, 2, 0, 0], [5, 2, 0, 0], [8, 3, 2, 12], [12, 2, 0, 7], [14, 2, 0, 0]],
  [[0, 2, 0, 0], [3, 3, 2, 7], [7, 1, 0, 0], [8, 2, 0, 12], [11, 2, 0, 10], [14, 2, 2, 0]],
];

/** Sherbert's 808: long and deep under the chords, sometimes sliding up an octave or a fifth (mod 2). */
const SUBS: readonly Figure[] = [
  [[0, 6, 0, 0], [6, 2, 0, 0], [8, 8, 0, 0]],
  [[0, 10, 0, 0], [10, 6, 2, 12]],
  [[0, 3, 0, 0], [3, 5, 0, 0], [10, 6, 0, 0]],
  [[0, 8, 0, 0], [8, 4, 0, 0], [12, 4, 2, 7]],
  [[0, 16, 0, 0]],
  [[0, 6, 0, 0], [6, 4, 0, 12], [10, 6, 0, 0]],
];
/** Sherbert's kick, half-time: one, then pushed off the beat around the clap on three. */
const FUTURE_KICKS: readonly (readonly number[])[] = [[0, 10], [0, 7, 10], [0, 3, 10], [0, 10, 14], [0, 6, 11], [0, 11]];
/**
 * The chopped vowels' rhythms, [sixteenth, length]: syncopated sixteenths, a dotted lilt,
 * a pickup into the bar. Each tune takes two, a call and its answer.
 */
const CHOP_RHYTHMS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0, 2], [3, 1], [4, 2], [6, 2], [8, 1], [10, 2], [12, 2], [14, 2]],
  [[0, 1], [2, 1], [3, 2], [6, 1], [7, 1], [8, 3], [11, 1], [12, 2], [14, 1], [15, 1]],
  [[0, 3], [3, 3], [6, 2], [10, 2], [12, 4]],
  [[0, 1], [1, 1], [2, 2], [6, 1], [7, 1], [8, 2], [11, 2], [13, 3]],
  [[2, 2], [4, 1], [6, 2], [8, 2], [10, 1], [11, 1], [12, 2], [14, 2]],
  [[0, 2], [2, 2], [4, 2], [7, 1], [8, 4], [12, 1], [13, 1], [14, 2]],
];
/** Where the console's chord arpeggios sparkle in a bar: [sixteenth, length]. */
const SPARKLES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0, 2], [3, 1], [6, 2], [8, 2], [11, 1], [14, 2]],
  [[2, 2], [6, 2], [10, 2], [14, 2]],
  [[0, 1], [2, 1], [4, 1], [7, 1], [8, 1], [10, 1], [12, 1], [15, 1]],
];

/** Sherbert's shouts, the "yeah" and the "woo" most of all. */
/** The styles whose tunes get the console's newer sounds or the shouts' ad-libs (extraFx). */
const EXTRA_FX = new Set<DanceMood>(['chiptune', 'sugar', 'sherbert', 'kpop', 'hiphop', 'rnb', 'punk', 'ska', 'dubstep', 'brostep', 'dnb', ...DNB_FLAVOURS]);

/**
 * The console's newer sounds and the shouts' ad-libs, for one bar, from their own random
 * stream (`r`), so they add notes without moving any. Where a game is played (chiptune,
 * Sugar, Sherbert): the level-up fanfare ends a build into a drop, the music shrinks as a
 * breakdown starts and grows back as it ends, coins ring, echo or come in pairs at a
 * drop's phrase ends (struck harder deeper into the drop), a 1-up crowns the last bar of a
 * drop, and a gem sparkles now and then. Where people call out: hip hop's ad-libs (yeah,
 * uh, yo, ugh) end a phrase, R&B's softer oh, yeah and whoa answer the melody, punk's gang
 * shouts a hey on the downbeat of a chorus, ska's band calls a hey on the offbeat, and the
 * bass genres grunt an ugh into the drop. In a style whose tunes the tests pin (Sugar,
 * chiptune, K-pop) only the newer kinds are added, so a test can take them away again.
 */
function extraFx(
  r: () => number, mood: DanceMood, section: LofiSection, i: number, bars: number,
  at: { build: boolean; lastOfBuild: boolean; dropStart: boolean; fx: boolean },
  t: { key: number; minor: boolean; coin: number; sb: (step: number) => number },
): LofiNote[] {
  const out: LofiNote[] = [];
  const chance = (p: number): boolean => r() < p;
  const game = (beat: number, kind: typeof LOFI_GAME_SOUNDS[number], dur = 1, vel = 0.8): void => {
    out.push({ voice: 'game', midi: placeIn(t.key, 64, 75), dur, beat, vel, mod: GAME(kind) + (t.minor ? 16 : 0) });
  };
  const shout = (beat: number, which: typeof LOFI_SHOUTS[number], vel = 0.82): void => {
    out.push({ voice: 'hey', midi: placeIn(t.key, 55, 66), dur: 0.4, beat, vel, ...(SHOUT(which) ? { mod: SHOUT(which) } : {}) });
  };
  const coin = (beat: number, kind: typeof LOFI_COINS[number], vel: number): void => {
    out.push({ voice: 'coin', midi: t.coin, dur: 0.5, beat, vel, mod: LOFI_COINS.indexOf(kind) });
  };
  const gamey = mood === 'chiptune' || mood === 'sugar' || mood === 'sherbert';
  if (gamey) {
    if (at.lastOfBuild && mood !== 'sherbert' && chance(0.6)) game(2, 'levelup', 1.5);
    if (section === 'break' && i === 0 && chance(0.55)) game(t.sb(2), 'shrink', 1.5, 0.7);
    if (section === 'break' && i === bars - 1 && chance(0.5)) game(t.sb(8), 'grow', 1.5, 0.7);
    if (at.fx && section === 'drop' && i % 4 === 1 && chance(0.4)) coin(t.sb(r() < 0.5 ? 6 : 14), (['ring', 'echo', 'double'] as const)[Math.floor(r() * 3)]!, 0.45 + Math.min(0.4, i * 0.03));
    if (at.fx && section === 'drop' && i === bars - 1 && chance(0.45)) game(t.sb(12), 'oneup', 1);
    if (at.fx && (section === 'verse' || section === 'intro') && i % 4 === 2 && chance(0.25)) game(t.sb(14), 'gem', 0.5, 0.55);
  }
  if (section !== 'drop' && !(at.build && at.lastOfBuild)) return out;
  if (mood === 'hiphop' && i % 4 === 3 && chance(0.6)) shout(t.sb(14), (['yeah', 'uh', 'yo', 'ugh'] as const)[Math.floor(r() * 4)]!, 0.7);
  if (mood === 'rnb' && i % 4 === 1 && chance(0.35)) shout(t.sb(10), (['oh', 'yeah', 'whoa'] as const)[Math.floor(r() * 3)]!, 0.5);
  if (mood === 'punk' && at.dropStart) { shout(0, 'hey', 0.9); shout(2, 'hey', 0.9); }
  else if (mood === 'punk' && i % 4 === 0 && chance(0.5)) shout(0, 'hey', 0.85);
  // Ska's band calls out: a double hey as a chorus opens, then a hey on the offbeat every other bar.
  if (mood === 'ska' && at.dropStart) { shout(t.sb(2), 'hey', 0.85); shout(t.sb(6), 'hey', 0.85); }
  else if (mood === 'ska' && i % 2 === 0 && chance(0.7)) shout(t.sb(i % 4 === 0 ? 6 : 14), 'hey', 0.8);
  if ((mood === 'dubstep' || mood === 'brostep' || isDnb(mood)) && at.lastOfBuild && chance(0.5)) shout(t.sb(14), 'ugh', 0.9);
  if (mood === 'kpop' && at.lastOfBuild && chance(0.5)) shout(t.sb(12), 'whoa', 0.85);
  return out;
}

const SHERBERT_SHOUTS: Weights<number> = [[SHOUT('hey'), 3], [SHOUT('yeah'), 4], [SHOUT('woo'), 4], [SHOUT('oh'), 1], [SHOUT('ayy'), 2], [SHOUT('uh'), 1]];
/** The console sounds that answer Sherbert's phrases. */
const SHERBERT_GAMES = [GAME('jump'), GAME('bounce'), GAME('blip'), GAME('laser'), GAME('bounce'), GAME('jump')] as const;
/**
 * The bass talking at the end of a phrase in the bass genres: [sixteenth, length, shot,
 * swings a beat (integer so shot + 4 * swings stays exact), semitones above the root],
 * from the half bar on, where the line had been.
 */
const BASS_TALKS: ReadonlyArray<ReadonlyArray<readonly [number, number, number, number, number]>> = [
  [[8, 3, 0, 0, 0], [12, 4, 1, 0, 0]],                      // bwah, yoi
  [[8, 2, 1, 0, 0], [10, 2, 1, 0, 7], [12, 4, 2, 2, 0]],    // yoi yoi, a throat that growls
  [[8, 4, 3, 1, 0], [12, 2, 0, 0, 7], [14, 2, 0, 0, 12]],   // a wub, bwah bwah climbing
  [[8, 6, 2, 1, 0], [14, 2, 1, 0, 12]],                     // a long throat, a yoi to end
];
/** Where the bass genres' bleeps sit in a drop bar, in the gaps: [sixteenth, kind]. */
const BLIP_STEPS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[3, 0], [11, 1]],
  [[6, 2], [14, 0]],
  [[2, 1], [7, 0], [13, 2]],
];

/** A dance tune's style: one of each instrument from its genre's lean, and a clean, bright, pumping chain. */
function drawDanceStyle(rng: () => number, mood: BandMood, fixed: Partial<LofiStyle>, lean: DanceLean = DANCE[mood]): LofiStyle {
  const weighted = <T>(w: Weights<T>): T => weightedPick(rng, w);
  const range = ([lo, hi]: readonly [number, number]): number => lo + rng() * (hi - lo);
  const r2 = (v: number): number => Math.round(v * 100) / 100;
  const drawn: LofiStyle = {
    keys: weighted(lean.keys), lead: weighted(lean.lead), bass: weighted(lean.bass), snare: weighted(lean.snare),
    hats: lean.hats ?? 'hat', groove: lean.groove, comp: 'hold', chordBars: lean.chordBars,
    kick: Math.round(range(lean.kick)), kickLen: r2(range(lean.kickLen)),
    snareTone: Math.round(range([1700, 2600])), hatTone: Math.round(range([8000, 10500])),
    wow: r2(range(lean.wow ?? [0.1, 0.3])), room: r2(range(lean.room ?? [0.8, 1.2])), tone: r2(range([1.1, 1.25])), duck: r2(range(lean.duck)),
    crunch: rng() < lean.crunch, dust: lean.dust ?? 0.15,
    bright: r2(range(BRIGHT[mood])), drive: r2(range(DRIVE[mood])),
  };
  return { ...drawn, ...fixed };
}

/** A dance part: as Part, and `alt` plays the second drop's bass figures. Straya's solo marks its
 *  trades: the didgeridoo's bars and the answers (lofi-straya.ts strayaParts). */
export interface DancePart extends Part { alt?: boolean; trade?: 'didge' | 'answer' }

/**
 * A dance tune's running order: an intro of chords and the melody that opens the filter,
 * a build (a snare or clap roll that speeds up under a riser), the drop, a breakdown, a
 * second build and a second drop with its own bass figures, and an outro.
 */
/** How a tune can open: on the keys, the beat alone, the bass and the beat, a lead alone, or the whole band. */
export type IntroStyle = 'keys' | 'beat' | 'bass' | 'lead' | 'full';
const INTROS: Record<BandMood, Weights<IntroStyle>> = {
  dnbJump: [['beat', 3], ['bass', 2], ['keys', 1]],
  dnbDark: [['bass', 3], ['beat', 2], ['keys', 1]],
  dnbLiquid: [['keys', 3], ['lead', 2], ['beat', 1]],
  dnbDeep: [['bass', 2], ['keys', 2], ['beat', 1]],
  dnbRave: [['keys', 3], ['beat', 2]],
  italo: [['beat', 2], ['bass', 3], ['keys', 2]],
  balearic: [['keys', 3], ['lead', 2], ['beat', 1]],
  sugar: [['keys', 2], ['beat', 2], ['bass', 2], ['lead', 1]],
  sherbert: [['keys', 3], ['lead', 2], ['beat', 1]],
  persian: [['lead', 3], ['keys', 2]],
  guzheng: [['keys', 3], ['lead', 2]],
  koto: [['lead', 3], ['keys', 2]],
  kora: [['keys', 4], ['full', 1]],
  afrobeat: [['beat', 2], ['bass', 2], ['full', 1]],
  amapiano: [['keys', 2], ['beat', 2], ['bass', 1]],
  hiphop: [['beat', 3], ['keys', 2], ['full', 1]],
  reggae: [['full', 1]],   // reggae drops straight into the groove
  chiptune: [['lead', 2], ['keys', 2], ['beat', 1]],
  citypop: [['full', 2], ['keys', 2], ['bass', 1]],
  nudisco: [['beat', 2], ['bass', 2], ['keys', 1]],
  triphop: [['beat', 3], ['keys', 2]],
  funk: [['beat', 2], ['bass', 3], ['full', 1]],
  soul: [['keys', 2], ['full', 2], ['beat', 1]],
  acid: [['bass', 3], ['beat', 2]],
  spanish: [['keys', 3], ['beat', 2], ['lead', 1]],
  rock: [['full', 2], ['beat', 1], ['keys', 2]],
  country: [['keys', 3], ['full', 2], ['lead', 1]],
  blues: [['lead', 2], ['keys', 2], ['full', 2]],
  jazz: [['keys', 2], ['bass', 2], ['full', 2]],
  swing: [['beat', 3], ['full', 2]],
  straya: [['bass', 3], ['lead', 2], ['keys', 1]],
  arnhem: [['full', 2], ['beat', 2], ['keys', 1]],   // the bilma and the Yidaki open every one (lofi-arnhem.ts)
  fantasy: [['keys', 3], ['lead', 2]],
  dream: [['keys', 3], ['lead', 1]],
  kpop: [['beat', 2], ['keys', 2], ['bass', 1]],
  metal: [['full', 2], ['beat', 1], ['keys', 1]],
  ska: [['full', 2], ['keys', 1]],   // the skank from the first bar
  punk: [['full', 2], ['beat', 1]],   // counted in and straight in
  grunge: [['keys', 3], ['full', 1]],   // the clean guitar alone, then the band
  stoner: [['keys', 2], ['bass', 1], ['full', 1]],
  shoegaze: [['keys', 3], ['full', 1]],
  rnb: [['keys', 3], ['full', 1]],
  lofiHouse: [['keys', 3], ['beat', 2], ['bass', 1]],   // filtered chords, the beat or the bass alone, then the groove
  synthwave: [['keys', 2], ['bass', 2], ['beat', 1], ['lead', 1]],
  electro: [['beat', 2], ['bass', 2], ['keys', 1]],
  dubstep: [['keys', 2], ['lead', 2], ['beat', 1]],
  brostep: [['keys', 2], ['beat', 1], ['lead', 1]],
  dnb: [['keys', 2], ['beat', 3], ['bass', 1]],
  salsa: [['keys', 1]],   // drawn by lib/lofi-salsa.ts's own running order
  surf: [['lead', 3], ['beat', 2], ['full', 2]],   // the lead's glissando, a fill round the toms, or the whole band
  yacht: [['keys', 3], ['full', 2], ['bass', 1]],   // a chorused guitar picking the chords, or the band from the top
  botanica: [['keys', 1]],   // botanica writes its own opening (lofi-botanica.ts)
  oompa: [['full', 1]],   // oompa opens on its fanfare (lofi-oompa.ts)
  noosa: [['keys', 1]],   // Noosacore opens on the shore (lofi-noosa.ts)
  mandopop: [['keys', 1]],   // Mandopop and C-Pop write their own openings (lofi-cpop.ts)
  cpop: [['keys', 1]],
  breakbeat: [['beat', 4], ['keys', 1], ['bass', 1]],   // the break alone, as a DJ wants it
  funkyHouse: [['beat', 2], ['keys', 2], ['bass', 1]],
  ukGarage: [['beat', 3], ['keys', 1], ['bass', 1]],
  privateSchool: [['keys', 3], ['beat', 1]],
  jungle: [['keys', 3], ['beat', 2], ['bass', 1]],   // the pads alone, the break filtered under them, or the sub
  trailer: [['keys', 1]],   // unused: a trailer's open is written by lofi-trailer.ts
  // Unused: a Jingle Bells tune opens as its band's genre does (JINGLE_BASE).
  jingle: [['keys', 1]], jingleCarol: [['keys', 1]], jingleFireside: [['keys', 1]], jingleWall: [['keys', 1]], jinglePop: [['keys', 1]],
  jingleRock: [['keys', 1]], jingleNutcracker: [['keys', 1]], jingleMarket: [['keys', 1]], jingleSnow: [['keys', 1]],
  // Unused: a Percussive tune opens as its band's genre does (PERCUSSIVE_BASE).
  percussive: [['beat', 1]], percBuckets: [['beat', 1]], percBody: [['beat', 1]], percKitchen: [['beat', 1]], percBrooms: [['beat', 1]],
  percPipes: [['beat', 1]], percWorkshop: [['beat', 1]], percCourt: [['beat', 1]], percOffice: [['beat', 1]],
};

function arrangeDance(rng: () => number, lean: DanceLean, mood: BandMood): DancePart[] {
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)] as T;
  const drums: readonly LofiLayer[] = ['kick', 'snare', 'hats'];
  const parts: DancePart[] = [];
  const intro = weightedPick(rng, INTROS[mood]);
  if (mood === 'lofiHouse') return arrangeHouse(rng, lean, intro);
  if (isClubMood(mood)) return arrangeClub(rng, lean, intro, mood);
  if (mood === 'jungle') return arrangeJungle(rng, lean, intro);
  if (lean.band) {
    // A band's song: an intro on the guitar (the rock band joins it), verse, a pre-chorus
    // that turns with a drum fill, the chorus on a crash, a solo, a last pre-chorus and
    // chorus, and an ending that rings out.
    const band: readonly LofiLayer[] = ['keys', 'bass', 'lead', 'fx', ...drums];
    const opening: Record<IntroStyle, readonly LofiLayer[]> = {
      keys: ['keys'], beat: ['fx', ...drums], bass: ['bass', 'fx', ...drums], lead: ['lead', 'keys'], full: ['keys', 'bass', 'fx', ...drums],
    };
    if (lean.twelve) {
      // A twelve-bar song: the turnaround as an intro, a chorus sung, a chorus on the
      // second changes, a solo chorus, a last chorus, and the turnaround again to end.
      parts.push({ section: 'intro', bars: 4, prog: 0, from: 8, layers: opening[intro], open: intro === 'full' ? [0.95, 1] : [0.6, 0.95] });
      parts.push({ section: 'verse', bars: 12, prog: 0, layers: band });
      parts.push({ section: 'drop', bars: 12, prog: 1, layers: band });
      parts.push({ section: 'break', bars: 12, prog: 0, layers: band, feature: 'lead' });
      parts.push({ section: 'drop', bars: 12, prog: 1, layers: band, alt: true });
      parts.push({ section: 'outro', bars: 4, prog: 0, from: 8, layers: ['keys', 'bass', 'lead', 'fx', ...drums], open: [0.9, 0.7] });
      parts.push({ section: 'outro', bars: 1, prog: 0, layers: ['keys', 'bass'], open: [0.6, 0.4], fade: true });
      return parts;
    }
    // Jazz and swing trade four bars with the drums where a pop song has its pre-chorus.
    const preChorus = mood === 'jazz' || mood === 'swing' ? drums : band;
    parts.push({ section: 'intro', bars: lean.intro, prog: 0, layers: opening[intro], open: intro === 'full' ? [0.95, 1] : [0.6, 0.95] });
    parts.push({ section: 'verse', bars: 8, prog: 0, layers: band });
    parts.push({ section: 'build', bars: pick(lean.build), prog: 0, layers: preChorus, open: [0.85, 1] });
    parts.push({ section: 'drop', bars: lean.drop, prog: 1, layers: band });
    parts.push({ section: 'break', bars: lean.breakdown, prog: 0, layers: band, feature: 'lead' });
    parts.push({ section: 'build', bars: pick(lean.build), prog: 0, layers: preChorus, open: [0.85, 1] });
    parts.push({ section: 'drop', bars: lean.drop, prog: 1, layers: band, alt: true });
    parts.push({ section: 'outro', bars: 4, prog: 0, layers: ['keys', 'bass', 'fx', ...drums], open: [0.9, 0.7] });
    parts.push({ section: 'outro', bars: 2, prog: 0, layers: ['keys'], open: [0.6, 0.4], fade: true });
    return parts;
  }
  // The intro in two halves: what opens the tune, then the parts that join the opening.
  const half = lean.intro / 2;
  const withKick: readonly LofiLayer[] = mood === 'sugar' || mood === 'electro' || isDnb(mood) || mood === 'synthwave' || mood === 'kpop' ? ['kick'] : [];
  const plan: Record<IntroStyle, [readonly LofiLayer[], readonly LofiLayer[]]> = {
    keys: [['keys', 'lead'], ['keys', 'lead', 'hats', 'fx', ...withKick]],
    beat: [['kick', 'snare', 'hats'], ['kick', 'snare', 'hats', 'keys', 'fx']],
    bass: [['bass', 'kick', 'hats'], ['bass', 'kick', 'snare', 'hats', 'keys', 'lead', 'fx']],
    lead: [['lead'], ['lead', 'keys', 'hats', 'fx']],
    full: [['keys', 'bass', 'kick', 'snare', 'hats'], ['keys', 'bass', 'lead', 'kick', 'snare', 'hats', 'fx']],
  };
  const electronic = usesElectroHooks(mood);
  const [first, then] = plan[intro];
  parts.push({ section: 'intro', bars: half, prog: 0, layers: first, open: intro === 'keys' || intro === 'lead' ? [0.35, 0.6] : [0.6, 0.8] });
  parts.push({ section: 'intro', bars: half, prog: 0, layers: then, open: [0.6, 0.9] });
  if (mood === 'sugar' || mood === 'sherbert' || mood === 'kpop' || electronic) {
    parts.push({ section: 'verse', bars: 8, prog: 0, layers: ['keys', 'bass', 'lead', 'fx', ...drums], ...(electronic ? { open: [0.72, 0.9] as const } : {}) });
  }
  const drop = (alt: boolean): void => {
    parts.push({ section: 'build', bars: pick(lean.build), prog: 0, layers: ['keys', 'lead', 'snare', 'fx', ...(mood === 'sugar' || mood === 'sherbert' || mood === 'electro' || isDnb(mood) || mood === 'kpop' ? ['kick' as const] : [])], open: [electronic ? 0.5 : 0.55, 1] });
    if (lean.singingDrop) {
      parts.push({ section: 'drop', bars: lean.drop, prog: 1, layers: ['keys', 'bass', 'lead', 'fx', ...drums], alt });
    } else if (electronic) {
      // Drop 1 contrasts tight bass+drums before blossoming with wide chords in half 2; Drop 2 hits wide from bar 1.
      parts.push({ section: 'drop', bars: lean.drop / 2, prog: 1, layers: alt ? ['keys', 'bass', 'fx', ...drums] : ['bass', 'fx', ...drums], alt });
      parts.push({ section: 'drop', bars: lean.drop / 2, prog: 1, layers: ['keys', 'bass', 'lead', 'fx', ...drums], alt });
    } else {
      // The drop opens on the bass and the drums; the melody joins halfway.
      parts.push({ section: 'drop', bars: lean.drop / 2, prog: 1, layers: ['bass', 'fx', ...drums], alt });
      parts.push({ section: 'drop', bars: lean.drop / 2, prog: 1, layers: ['bass', 'lead', 'fx', ...drums], alt });
    }
  };
  drop(false);
  parts.push({ section: 'break', bars: lean.breakdown, prog: 0, layers: mood === 'sugar' || mood === 'sherbert' || electronic ? ['keys', 'lead', 'fx'] : ['keys', 'lead'], open: electronic ? [0.85, 0.45] : [0.8, 0.6] });
  drop(true);
  parts.push({ section: 'outro', bars: 4, prog: 0, layers: ['keys', 'lead', 'kick', 'hats'], open: electronic ? [0.88, 0.62] : [0.9, 0.7] });
  parts.push({ section: 'outro', bars: 4, prog: 0, layers: ['keys'], open: electronic ? [0.55, 0.3] : [0.6, 0.3], fade: true });
  return parts;
}

/** Build one dance tune's bars (see composeLofiTune; this is the dance genres' path). */
function composeDanceTune(seed: number, mood: DanceMood, fixed: Partial<LofiStyle>, played?: DanceLean, target?: number): LofiBar[] {
  if (isMeow(mood)) {
    const base = MEOW_BASE[mood];
    const players = { ...fixed, lead: fixed.lead ?? CAST[mood].first };
    const lean = mood === 'meowSnow' ? DANCE.jinglePop : DANCE[base];
    const bars = composeDanceTune(seed, base, players, lean, target);
    if (usesElectroHooks(base)) phraseElectronic(bars, players);
    return meowScore(bars, mood, fixed, LOFI_TAGS.indexOf('meowee'), LOFI_PERCUSSION.indexOf('sleigh'));
  }
  // Jingle Bells: its band's genre plays the tune with the flavour's instruments, then the
  // season's own parts go on top (lofi-jingle.ts). The oompa band keeps its own style.
  if (isJingle(mood)) {
    const base = JINGLE_BASE[mood];
    const bars = composeDanceTune(seed, base, fixed, base === 'oompa' ? undefined : DANCE[mood]);
    return jingleTrimmings(bars, seed, mood, { perc: kind => LOFI_PERCUSSION.indexOf(kind), hohoho: SHOUT('hohoho'), chosenLead: !!fixed.lead, transposeChordName });
  }
  // Percussive: its band's genre writes the form and the drummer's part with the flavour's
  // tempo and groove, then the part is moved onto the flavour's objects (lofi-percussive.ts).
  if (isPercussive(mood)) {
    const bars = composeDanceTune(seed, PERCUSSIVE_BASE[mood], fixed, DANCE[mood]);
    return percussiveCast(bars, seed, mood, { perc: kind => LOFI_PERCUSSION.indexOf(kind), hey: SHOUT('hey'), chosen: { keys: !!fixed.keys, lead: !!fixed.lead, bass: !!fixed.bass } });
  }
  // Salsa is written by its own module, against the clave (lib/lofi-salsa.ts).
  if (mood === 'salsa') {
    const lean = DANCE.salsa;
    return composeSalsa(seed, fixed, { drawStyle: r => drawDanceStyle(r, 'salsa', {}), perc: kind => LOFI_PERCUSSION.indexOf(kind), bpm: lean.bpm, minor: lean.minor });
  }
  // Oompa is written by its own module, as a band plays it (lib/lofi-oompa.ts).
  if (mood === 'oompa') return composeOompa(seed, fixed, { drawStyle: r => drawDanceStyle(r, 'oompa', {}), woodblock: LOFI_PERCUSSION.indexOf('woodblock') });
  // Trailer is written by its own module, as a cue is: the hits first (lofi-trailer.ts).
  if (mood === 'trailer') return composeTrailer(seed, fixed, { drawStyle: r => drawDanceStyle(r, 'trailer', {}), taiko: LOFI_PERCUSSION.indexOf('taiko'), bpm: DANCE.trailer.bpm });
  // Mandopop and C-Pop are written by their own module, as a pop song (lofi-cpop.ts).
  if (mood === 'mandopop' || mood === 'cpop') return composeCpop(seed, mood, fixed, { drawStyle: r => drawDanceStyle(r, mood, {}), perc: kind => LOFI_PERCUSSION.indexOf(kind) });
  const rng = mulberry32(seed >>> 0);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)] as T;
  const chance = (p: number): boolean => rng() < p;
  // Arnhem Land draws its place on the line from modern to traditional, and the style there, from a stream of its own (lofi-arnhem.ts).
  const arnhem = mood === 'arnhem' ? arnhemOf((seed ^ 0xa4e3) >>> 0) : null;
  const lean = arnhem?.lean ?? played ?? DANCE[mood];
  const key = Math.floor(rng() * 12);
  const minor = rng() < lean.minor;
  const style = drawDanceStyle(rng, mood, fixed, lean);
  const bpm = Math.round(lean.bpm[0] + rng() * (lean.bpm[1] - lean.bpm[0]));
  const POOLS = {
    jazz: [MAJOR, MINOR], pop: [POP_MAJOR, POP_MINOR], rock: [ROCK_MAJOR, ROCK_MINOR], spanish: [SPANISH_MAJOR, SPANISH_MINOR], future: [FUTURE_MAJOR, FUTURE_MINOR],
    blues: [BLUES_MAJOR, BLUES_MINOR], country: [COUNTRY_MAJOR, COUNTRY_MINOR], swing: [SWING_MAJOR, SWING_MINOR], afro: [AFRO_MAJOR, AFRO_MINOR],
    modal: [POP_MAJOR, POP_MINOR], house: [HOUSE_MAJOR, HOUSE_MINOR], surf: [SURF_MAJOR, SURF_MINOR], yacht: [YACHT_MAJOR, YACHT_MINOR], festive: [FESTIVE_MAJOR, FESTIVE_MINOR],
  } as const;
  // A modal genre draws its mode, and its chords stand on the mode's own degrees (see Mode).
  const mode = lean.modes ? pick(lean.modes) : null;
  // Surf's own draws come from a stream of their own (see surfOf), so no other style's tune moves.
  const surf = mood === 'surf' ? surfOf((seed ^ 0x5e4f) >>> 0, minor) : null;
  // Yacht rock's own draws too (see yachtOf).
  const yacht = mood === 'yacht' ? yachtOf((seed ^ 0x7ac47) >>> 0) : null;
  const pool = surf?.phrygian ? SURF_PHRYGIAN : POOLS[lean.harmony][minor ? 1 : 0];
  const jazz = lean.harmony === 'jazz';
  // House and yacht rock recolour their chords as jazz does (an eleventh for a ninth, a
  // sixth-nine for a major ninth), and their second progression is never their first.
  const houseChords = lean.harmony === 'house' || lean.harmony === 'yacht';
  const pickedA = !mode && houseChords ? pick(pool) : undefined;
  const progA = mode ? modalProgression(rng, mode) : jazz ? vary(pick(pool), chance) : pickedA ? vary(pickedA, chance) : [...pick(pool)];
  let base = mode ? progA : pick(pool);
  for (let tries = 0; !mode && (base === progA || base === pickedA) && tries < 4; tries++) base = pick(pool);
  const progB = mode ? modalProgression(rng, mode) : jazz || houseChords ? vary(base, chance) : [...base];
  const chords = [progA.map(s => chordOf(key, s)), progB.map(s => chordOf(key, s))];
  const scale = mode ? mode.scale
    : surf ? (surf.phrygian ? PHRYGIAN_DOMINANT : minor ? HARMONIC_MINOR : MAJOR_SCALE)
    : mood === 'yacht' ? (minor ? DORIAN : MAJOR_SCALE)
    : lean.scale ? lean.scale[minor ? 1 : 0]
    : lean.harmony === 'spanish' && minor ? HARMONIC_MINOR
    : mood === 'blues' ? BLUES_SCALE
    : mood === 'jazz' || mood === 'swing' ? (minor ? DORIAN : MAJOR_SCALE)
    : minor ? PENTA_MINOR : PENTA_MAJOR;
  const penta = scale.map(i => (key + i) % 12);
  // Straya's didgeridoo and birds, from a stream of their own (lofi-straya.ts), its solo cut into trades.
  const straya = mood === 'straya' ? strayaOf((seed ^ 0x57a7a) >>> 0, style.lead, !!fixed.lead) : null;
  const order = straya ? strayaParts(arrangeDance(rng, lean, mood), straya) : arnhem ? strayaParts(arrangeDance(rng, lean, mood), arnhem.didge, true) : arrangeDance(rng, lean, mood);
  const parts = usesElectroHooks(mood) ? electronicParts(order, seed, mood, style.lead, target) : order;
  const total = parts.reduce((s, p) => s + p.bars, 0) + 1;
  // Lofi house's own draws come from a stream of their own (see houseOf).
  const house = mood === 'lofiHouse' ? houseOf((seed ^ 0x4005e) >>> 0) : null;
  // The club genres' own draws, from a stream of their own too (lofi-club.ts).
  const club = isClubMood(mood) ? clubPlan(mood, seed, kind => LOFI_PERCUSSION.indexOf(kind)) : null;
  const swing = house?.swing ?? club?.swing ?? lean.swing;
  const info: LofiTuneInfo = {
    seed: seed >>> 0, mood, bpm, swing, swing8: 0.5, style,
    key: mode ? `${NAMES[key]} ${mode.name}` : surf?.phrygian ? `${NAMES[key]} Phrygian dominant` : `${NAMES[key]} ${minor ? 'minor' : 'major'}`,
    progressions: [chords[0]!.map(c => c.name), chords[1]!.map(c => c.name)],
    bars: total,
  };

  const kickSteps = mood === 'sherbert' ? pick(FUTURE_KICKS) : pick(KICKS[style.groove]);
  // Instruments by section: softer keys in the quiet parts, a second lead in the breakdown
  // and the second drop, and the second drop's bass switch-up.
  const other = <T>(w: Weights<T>, not: T): T => {
    const rest = w.filter(([v]) => v !== not);
    return rest.length ? weightedPick(rng, rest) : not;
  };
  // A part the caller fixed (the music generator's instrument pickers) plays all the way
  // through: the variations are still drawn, so the rest of the tune is unchanged, then
  // set aside.
  const softKeysDrawn = other(lean.softKeys, style.keys);
  const leadBDrawn = other(lean.lead, style.lead);
  const softKeys = fixed.keys ?? softKeysDrawn;
  const leadB = fixed.lead ?? leadBDrawn;
  // More variety: most intros get a lead of their own, and some drops double the melody
  // with another instrument (a metal guitar under a chip lead, a flute over a guitar).
  const leadIntroDrawn = rng() < 0.6 ? other(lean.lead.filter(([v]) => v !== leadB), style.lead) : style.lead;
  const doubleADrawn = rng() < 0.4 ? other(lean.lead.filter(([v]) => v !== leadB), style.lead) : undefined;
  const doubleBDrawn = rng() < 0.35 ? other(lean.lead.filter(([v]) => v !== style.lead), leadB) : undefined;
  const verseBassDrawn = weightedPick(rng, lean.verseBass);
  const bassBDrawn = weightedPick(rng, lean.switchBass);
  const leadIntro = fixed.lead ?? leadIntroDrawn;
  const doubleA = fixed.lead ? undefined : doubleADrawn;
  const doubleB = fixed.lead ? undefined : doubleBDrawn;
  const verseBass = fixed.bass ?? verseBassDrawn;
  const bassB = fixed.bass ?? bassBDrawn;
  // Drawn only where a style has quiet verses, so every other style's tunes are unchanged.
  const verseKeysDrawn = lean.verseKeys ? weightedPick(rng, lean.verseKeys) : undefined;
  const verseKeys = fixed.keys ?? verseKeysDrawn;
  // A reese holds a note under the break, or rolls along with the drums.
  const figuresOf = (b: LofiStyle['bass']): readonly Figure[] => clubFigures(mood, b, club) ?? jungleFigures(mood, b) ?? (b === 'wobble' ? WOBBLES : b === 'fog' ? FOGS : b === 'jump' ? JUMPS : b === 'acidSaw' ? ACID_SAWS : b === 'fmPluck' ? FM_PLUCKS : b === 'dropBass' ? DROP_BASSES : b === 'growl' ? (mood === 'dubstep' || mood === 'brostep' ? DUB_GROWLS : GROWLS) : b === 'slap' ? SLAPS
    : MOOD_BASS[mood] && b === lean.bass[0]![0] ? MOOD_BASS[mood]!
    : b === 'log' ? LOGS : b === 'deep' ? HOUSE_BASS
    : b === 'didgeridoo' ? DIDGES : b === 'electro' ? RIFFS : b === 'pulse' ? BLIPS : b === 'screech' ? SCREECHES : b === 'picked' ? ROCKBASS : b === 'croak' ? CROAKS : b === 'upright' ? RUMBA : b === 'eight' ? (mood === 'sherbert' ? SUBS : EIGHTS) : b === 'synth' ? OCTAVES : b === 'round' ? RIDDIMS : b === 'motown' ? SOUL : b === 'acid' ? ACIDS
    : [...REESES, ...ROLLERS]);
  // Two bars of bass figure for each drop and for the verse, a call and its answer.
  const figA: [Figure, Figure] = [pick(figuresOf(style.bass)), pick(figuresOf(style.bass))];
  const figB: [Figure, Figure] = [pick(figuresOf(bassB)), pick(figuresOf(bassB))];
  const figVerse: [Figure, Figure] = [pick(figuresOf(verseBass)), pick(figuresOf(verseBass))];
  // The basses' trades and the croak over them (BASS_PLANS), from a stream of their own; a
  // bass the person chose plays alone through the tune, as a chosen lead drops its doubling.
  const stack = fixed.bass ? null : bassStackOf(seed, mood, { a: style.bass, b: bassB }, figuresOf, lean.drop);
  const voicesOf = (part: DancePart): LofiBar['voices'] => {
    // Surf keeps its lead guitar through every section, the solo included. The first chorus
    // now and then doubles the tune an octave down, on a twangy baritone; the last chorus
    // gives the tune to the baritone, the lead doubling it an octave up, tremolo-picking.
    if (surf) {
      if (part.section === 'intro' || part.section === 'outro') return { keys: softKeys };
      if (part.section === 'verse') return { bass: verseBass };
      if (part.section !== 'drop') return undefined;
      if (part.alt) return { bass: bassB, ...(fixed.lead ? {} : { lead: 'twang' as const, double: style.lead }) };
      return !fixed.lead && surf.double ? { double: 'twang' as const } : undefined;
    }
    // Yacht rock's solo is the sax's, whatever carries the tune, in some tunes over a string section.
    if (yacht && part.section === 'break') {
      const strings = !fixed.keys && yacht.stringsSolo ? { keys: 'strings' as const } : {};
      return fixed.lead ? (strings.keys ? strings : undefined) : { lead: 'sax', ...strings };
    }
    if (part.section === 'intro') return { keys: softKeys, lead: leadIntro };
    if (part.section === 'outro') return { keys: softKeys };
    if (straya && part.trade === 'answer') return { lead: straya.answer };   // the didgeridoo's solo, answered
    if (arnhem && part.trade === 'answer') return fixed.lead ? undefined : { lead: arnhem.didge.answer };   // the Yidaki's solo, answered by the band
    if (part.section === 'break') return lean.band ? undefined : { keys: softKeys, lead: leadB };   // a band's break is the solo
    if (part.section === 'verse') return { bass: verseBass, ...(verseKeys ? { keys: verseKeys } : {}) };
    if (part.section === 'drop' && part.alt) return { lead: leadB, bass: bassB, ...(doubleB ? { double: doubleB } : {}) };
    if (part.section === 'drop' && doubleA) return { double: doubleA };
    return undefined;
  };
  const stabs = pick(STABS);
  const chops = pick(CHOPS);
  const motifs = [motif(rng, lean.busy), motif(rng, lean.busy), motif(rng, Math.min(1, lean.busy + 0.3))];
  let prevVoicing: number[] | null = null;
  let prevLead = 74;
  const sb = (step: number): number => stepBeat(step, swing, lean.swing8 ?? 0.5);
  // The coin's ding: the key's fifth, high, then the key's root a fourth higher.
  const coin = placeIn((key + 7) % 12, 79, 90);

  // The tune's percussion, from its seed (no draw, so the rest of the tune is unchanged).
  const percussion = PERCUSSION[mood];
  const perc: Percussion | null = percussion ? percussion.kinds[((seed >>> 5) % percussion.kinds.length)]! : null;
  // The didgeridoo's solo phrases so far (two bars each), and Arnhem Land's Yidaki phrases (its answers and its solo).
  let didgeSolo = 0;
  let arnhemPhrase = 0;
  // A bass genre's rare didgeridoo cameo (lofi-straya.ts), from a stream of its own.
  const cameo = DIDGE_CAMEO.has(mood) ? cameoOf((seed ^ 0xd1d6e) >>> 0) : null;
  // Sherbert's own figures, drawn for its tunes only, so no other style's tune changes:
  // two bars of chord rhythm and of kick, a two-bar melody for the verse (and, thinned,
  // the quieter sections) and a busier hook for the drop, where the console's arpeggios
  // sparkle, and whether a build ends on a chopped stutter or a power-up.
  // How the future-bass chords vary through a drop, from a stream of their own (lofi-future.ts).
  const fut = futurePlan(seed);
  const sher = mood === 'sherbert' ? {
    chords: [pick(FUTURE_CHORDS), pick(FUTURE_CHORDS)] as const,
    kicks: [kickSteps, pick(FUTURE_KICKS)] as const,
    verse: chopMelody(rng),
    hook: chopMelody(rng),
    sparkle: pick(SPARKLES),
    stutter: chance(0.65),
    // The tune's own handful of shouts and of console sounds, used in turn: a tune's catchphrases.
    shouts: [weightedPick(rng, SHERBERT_SHOUTS), weightedPick(rng, SHERBERT_SHOUTS), weightedPick(rng, SHERBERT_SHOUTS)] as const,
    games: [pick(SHERBERT_GAMES), pick(SHERBERT_GAMES), pick(SHERBERT_GAMES)] as const,
  } : null;
  // UK garage's and funky house's vocal hooks are chopped melodies as Sherbert's are: a
  // two-bar verse melody and a busier hook, in leaps (drawn for their tunes only).
  const chopTune: { verse: ChopMelody; hook: ChopMelody; stutter: boolean } | null = sher
    ?? (mood === 'ukGarage' || mood === 'funkyHouse' ? { verse: chopMelody(rng), hook: chopMelody(rng), stutter: chance(0.5) } : null);
  // Drum and bass's top loop: a break chopped over the kit, edited bar by bar, from a stream
  // of its own, so the rest of every tune composes as it did (lofi-club.ts).
  // A tune that chops a break (lofi-break-chop.ts: jungle, breakbeat, some drum and bass,
  // hip-hop and trip-hop tunes), from a stream of its own; a drum and bass tune that chops
  // one plays it in place of the top loop.
  const breakChops = chopsOf(mood, seed, bpm);
  const jgl = mood === 'jungle' ? jungleOf(seed) : null;
  const topLoop = isDnb(mood) && !breakChops ? topLoopOf(seed) : null;
  // And its own kick and snare through a drop, edited bar by bar (lofi-breaks.ts dnbKitBar),
  // from a stream of its own: the generic two-step is still drawn, so no other part moves.
  const dnbKit = isDnb(mood) ? (() => { const r = mulberry32((seed ^ 0xd0b5) >>> 0); return { plan: dnbKitPlan(r), r }; })() : null;
  // The bass genres' shots, sweeps and bleeps come from a stream of their own, so the notes
  // they had before these existed are still drawn the same.
  const bassFx = mood === 'dubstep' || mood === 'brostep' || isDnb(mood) ? mulberry32((seed ^ 0xb3a5) >>> 0) : null;
  // Extra stereo ear candy (lasers, sparkle chirps, formant pings, phaser zips) for brostep and dubstep.
  const candy = mood === 'brostep' || mood === 'dubstep' ? mulberry32((seed ^ 0xea4c) >>> 0) : null;
  // The console's newer sounds and the shouts' ad-libs (EXTRA_FX) draw from their own
  // stream, so adding them moved no other note of any tune.
  const extra = EXTRA_FX.has(mood) ? mulberry32((seed ^ 0x3e7a) >>> 0) : null;
  // Drum and bass's chopped voice (VOX_FIGURES), from a stream of its own: whether the tune has one, and its two figures.
  const voxPlan = ((): { figs: readonly [Figure3, Figure3]; alt: readonly [Figure3, Figure3] } | null => {
    const odds = VOX_CHANCE[mood];
    if (odds === undefined) return null;
    const r = mulberry32((seed ^ 0xc409) >>> 0);
    const on = r() < odds;
    const figs = VOX_FIGURES[Math.floor(r() * VOX_FIGURES.length)]!;
    const alt = VOX_FIGURES[Math.floor(r() * VOX_FIGURES.length)]!;
    return on ? { figs, alt } : null;
  })();
  // The layered basses (BASS_LAYERS) draw from a stream of their own too.
  const layers = BASS_LAYERED.has(mood) ? mulberry32((seed ^ 0xba55) >>> 0) : null;
  const layerPlan = layers ? { travel: [pick2(layers, TRAVELS), pick2(layers, TRAVELS)] as const, stabs: [pick2(layers, STABS_BASS), pick2(layers, STABS_BASS)] as const } : null;
  const shots = bassFx ? {
    talk: [Math.floor(bassFx() * BASS_TALKS.length), Math.floor(bassFx() * BASS_TALKS.length)] as const,
    blips: Math.floor(bassFx() * BLIP_STEPS.length),
  } : null;
  // Written rhythmic pocket and 8-bar A-A'-B-A hook contour for electronic moods (own PRNG stream).
  const hookPlan = usesElectroHooks(mood) ? electronicHookPlan(seed, mood, style.groove) : null;
  const thirdOf = (c: Chord): number => (((c.tones[1] ?? c.root) - c.root) % 12 + 12) % 12;

  const bars: LofiBar[] = [];
  let index = 0;
  const outroStart = parts.findIndex(p => p.section === 'outro');
  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi]!;
    const prog = chords[part.prog]!;
    const has = (l: LofiLayer): boolean => part.layers.includes(l);
    const firstOfSection = pi === 0 || parts[pi - 1]!.section !== part.section;
    const voices = voicesOf(part);
    const keysV = voices?.keys ?? style.keys;
    const bassV = voices?.bass ?? style.bass;
    const leadV = voices?.lead ?? style.lead;
    // Where this part's section began (a drop in two halves is one section).
    let runStart = pi;
    while (runStart > 0 && parts[runStart - 1]!.section === part.section) runStart--;
    const runBars = parts.slice(runStart, pi).reduce((s, p) => s + p.bars, 0);
    let runEnd = pi;
    while (runEnd + 1 < parts.length && parts[runEnd + 1]!.section === part.section) runEnd++;
    /** The whole section's length in bars (a drop in two halves counted once). */
    const dropBars = parts.slice(runStart, runEnd + 1).reduce((s, p) => s + p.bars, 0);
    for (let i = 0; i < part.bars; i++, index++) {
      const slot = Math.floor(i / style.chordBars) + (part.from ?? 0);
      const firstOfChord = i % style.chordBars === 0;
      const chord = prog[slot % prog.length]!;
      const nextChord = prog[(slot + 1) % prog.length]!;
      const notes: LofiNote[] = [];
      const [o0, o1] = part.open ?? [1, 1];
      /** Bars into this section. */
      const inSection = runBars + i;
      // Through a lofi house drop the filter closes and opens again, slowly: wide open as the
      // drop hits, closed furthest halfway through its cycle of eight or sixteen bars.
      const cycle = house ?? club?.cycle;
      const open = cycle && part.section === 'drop'
        ? Math.round((cycle.low + (1 - cycle.low) * (0.5 + 0.5 * Math.cos((2 * Math.PI * inSection) / cycle.period))) * 1000) / 1000
        : o0 + (o1 - o0) * (part.bars > 1 ? i / (part.bars - 1) : 1);
      // A style with quiet verses (grunge's) plays them softly, the band holding back so the
      // chorus can hit: softer is darker and quieter, as a drummer's verse is.
      let level = lean.verseKeys && (part.section === 'verse' || part.section === 'intro') ? QUIET_VERSE : 1;
      if (part.section === 'outro') {
        const into = parts.slice(outroStart, pi).reduce((s, p) => s + p.bars, 0) + i;
        level = part.fade || into > 0 ? 1 - (into + 1) * 0.11 : 1;
      }
      const build = part.section === 'build';
      const lastOfBuild = build && i === part.bars - 1;
      const dropStart = part.section === 'drop' && firstOfSection && i === 0;

      // KEYS: held chords, or (in a sugar drop) saw-chord stabs that pump with the kick.
      if (firstOfChord || i === 0) prevVoicing = voiceLead(voicingClasses(chord), prevVoicing);
      const voicing = prevVoicing ?? [];
      if (has('keys')) {
        const strike = (beat: number, len: number, vel: number): void => {
          for (const p of voicing) notes.push({ voice: 'keys', midi: p, beat, dur: len, vel: clamp01(vel + (rng() - 0.5) * 0.06) });
        };
        // The roots genres' keys. A guitar or piano plays a chord's tones only: the bass
        // note it starts on is the chord's root or fifth.
        const folk = mood === 'country' || mood === 'straya';
        const bassString = placeIn(chord.root, 52, 63);
        const chordShape = [bassString, ...chord.tones.slice(1).map(pc => placeIn(pc, bassString + 1, bassString + 12))].filter(p => p <= 76).sort((x, y) => x - y);
        const fifthPc = chord.tones[2] ?? chord.root;
        if (club && clubStabs(club, keysV, part.section)) {
          // The club genres' keys on the tune's rhythm (lofi-club.ts): breakbeat's stabs, the
          // garage organ's, funky house's disco loop and private school's comping.
          notes.push(...clubKeys(club, { i, inSection, lastOfBuild }, voicing, sb, rng));
        } else if (jgl && jungleStabs(keysV, part.section)) {
          // Jungle's stabs off the beat, for the dub echo (lofi-jungle.ts).
          notes.push(...jungleKeys(jgl, inSection, voicing, sb));
        } else if (keysV === 'banjo') {
          // A banjo's forward roll: the chord's tones picked in sixteenths, thumb, index, middle.
          const roll = chordShape.slice(-3);
          const order = [0, 1, 2, 0, 1, 2, 0, 2];
          const every = part.section === 'intro' || part.section === 'outro' ? 2 : 1;
          for (let s = 0; s < 16; s += every) {
            if (lastOfBuild && s >= 14) break;
            notes.push({ voice: 'keys', midi: roll[order[s % 8]! % roll.length]!, beat: s / 4, dur: 0.45, vel: clamp01((s % 4 === 0 ? 0.52 : 0.4) + (rng() - 0.5) * 0.06) });
          }
        } else if (folk && (keysV === 'steel' || keysV === 'honky')) {
          // Boom-chick: the bass string on one, the fifth on three, the strum (a guitar's
          // rolls across the strings) or the piano's chord on two and four. A pre-chorus strums every beat.
          const guitar = keysV === 'steel';
          const strum = (step: number, vel: number, up: boolean): void => {
            const strings = chordShape.slice(1);
            (up ? [...strings].reverse() : strings).forEach((p, n) => { notes.push({ voice: 'keys', midi: p, beat: sb(step) + (guitar ? n * 0.025 : 0), dur: 0.42, vel: clamp01(vel + (rng() - 0.5) * 0.05) }); });
          };
          if (build) {
            for (const st of [0, 4, 8, 12]) strum(st, 0.45 + (i / part.bars) * 0.2, false);
          } else {
            notes.push({ voice: 'keys', midi: bassString, beat: 0, dur: 0.9, vel: 0.58 });
            notes.push({ voice: 'keys', midi: placeIn(fifthPc, 52, 63), beat: 2, dur: 0.9, vel: 0.52 });
            strum(4, 0.5, false);
            strum(12, 0.5, false);
            if (guitar && part.section !== 'break') { strum(6, 0.34, true); strum(14, 0.34, true); }
          }
        } else if (mood === 'blues' && keysV === 'organ') {
          // The organ holds the chord and pushes it again on the swung and of three.
          strike(0, 2.5, 0.48);
          strike(sb(10), 1.4, 0.4);
        } else if (mood === 'blues' && part.section !== 'intro' && part.section !== 'outro') {
          // A barrelhouse shuffle: the chord chopped on the beat and its swung eighth, two and four.
          for (const st of [4, 6, 12, 14]) strike(sb(st), st % 4 === 0 ? 0.32 : 0.22, st % 4 === 0 ? 0.5 : 0.36);
        } else if ((mood === 'jazz' || mood === 'swing') && keysV === 'brass') {
          // The section: short stabs off the beat, and a long chord to end a phrase.
          if (i % 4 === 3) strike(sb(0), 3.4, 0.55);
          else for (const [st, len] of pick([[[6, 1], [14, 1]], [[2, 1], [10, 1]], [[6, 1], [12, 2]], [[0, 2], [6, 1], [14, 1]]] as const)) strike(sb(st), len / 4 + 0.1, st === 0 ? 0.55 : 0.5);
        } else if ((mood === 'jazz' || mood === 'swing') && part.section !== 'intro' && part.section !== 'outro') {
          // Comping: the Charleston (one and the and of two), or chords pushed ahead of the beat.
          for (const [st, len] of pick([[[0, 4], [6, 2]], [[2, 2], [10, 2]], [[4, 2], [12, 2]], [[0, 6], [10, 2], [14, 2]], [[6, 2], [14, 2]]] as const)) strike(sb(st), len / 4, 0.42);
        } else if (keysV === 'harp' || keysV === 'clean') {
          // A harp (and a clean guitar's picking): the chord's tones rippling up and down in
          // eighths, and a glissando up the chord into the next section.
          const strings = [...new Set([...voicing, ...voicing.map(p => p + 12)].filter(p => p <= 76))].sort((x, y) => x - y);
          if (lastOfBuild) {
            const run = [...strings, ...strings.map(p => p + 12).filter(p => p <= 76)];
            run.forEach((p, n) => { notes.push({ voice: 'keys', midi: p, beat: 2 + (n / run.length) * 1.9, dur: 1, vel: clamp01(0.4 + n * 0.03) }); });
          } else {
            const up = [...strings, ...[...strings].reverse().slice(1, -1)];
            for (let st = 0; st < 16; st += 2) notes.push({ voice: 'keys', midi: up[(st / 2) % up.length]!, beat: sb(st), dur: 1.2, vel: st % 8 === 0 ? 0.5 : 0.4 });
          }
        } else if (keysV === 'crunch' || keysV === 'heavy' || keysV === 'buzzsaw' || keysV === 'fuzz') {
          // Power chords on the root (the voice builds the chord): eighth-note chugs, a
          // ringing chord at the top of a chorus bar, quarter-note hits in a pre-chorus.
          const root = placeIn(chord.root, 52, 63);
          if (build) {
            for (const s of [0, 4, 8, 12]) notes.push({ voice: 'keys', midi: root, beat: s / 4, dur: 0.85, vel: 0.7 });
          } else if (part.section === 'drop' && i % 2 === 0) {
            notes.push({ voice: 'keys', midi: root, beat: 0, dur: 1.9, vel: 0.8 });
            for (const s of [8, 10, 12, 14]) notes.push({ voice: 'keys', midi: root, beat: sb(s), dur: 0.4, vel: 0.62 });
          } else {
            for (let s = 0; s < 16; s += 2) notes.push({ voice: 'keys', midi: root, beat: sb(s), dur: 0.38, vel: s % 4 === 0 ? 0.7 : 0.58 });
          }
        } else if (keysV === 'nylon') {
          // The rumba strum: each stroke rolls across the strings (down-strokes from the
          // lowest string, up-strokes from the highest), with muted slaps between. A
          // pre-chorus is a rasgueado, a strum on every sixteenth; under a solo, only the beats.
          const strokes: ReadonlyArray<readonly [number, 'd' | 'u' | 'm']> = build
            ? Array.from({ length: 16 }, (_, s) => [s, s % 2 ? 'u' : 'd'] as const)
            : part.section === 'break' ? [[0, 'd'], [8, 'd']] : RUMBA_STRUM;
          // A guitar strums the whole chord: the root, the chord's other tones higher up, the octave.
          const low = placeIn(chord.root, 52, 63);
          const shape = [low, ...chord.tones.slice(1).map(pc => placeIn(pc, low + 1, low + 12)), low + 12].filter(p => p <= 76).sort((x, y) => x - y);
          for (const [step, stroke] of strokes) {
            const order = stroke === 'u' ? [...shape].reverse() : shape;
            const muted = stroke === 'm';
            const vel = muted ? 0.3 : build ? 0.35 + (i * 16 + step) / (part.bars * 16) * 0.4 : stroke === 'd' ? 0.6 : 0.48;
            order.forEach((p, n) => { notes.push({ voice: 'keys', midi: p, beat: sb(step) + n * 0.03, dur: muted ? 0.08 : 0.45, vel: clamp01(vel + (rng() - 0.5) * 0.06) }); });
          }
        } else if (WORLD_KEYS.has(keysV)) {
          // The world styles' strings and bars, each played its own way (see worldKeys).
          notes.push(...worldKeys(keysV, chord, i, part.section, build, lastOfBuild, lean.swing8 ?? 0.5));
        } else if (mood === 'afrobeat' && keysV === 'organ' && part.section !== 'intro' && part.section !== 'outro') {
          // Afrobeat's organ: short stabs on the offbeats, a held chord swelling at the top of a phrase.
          if (i % 4 === 0) strike(0, 1.4, 0.42);
          for (const st of [6, 10, 14]) strike(sb(st), 0.22, 0.48);
        } else if (keysV === 'future' && (part.section === 'drop' || part.section === 'verse' || build)) {
          // Future-bass chords: the drop's stabs and wubs (the first chord of each phrase
          // bending up into its pitch), the verse's held chord pumping under the kick, and
          // a build's chord whose wub speeds up bar by bar to thirty-seconds at the end.
          // The bar is drawn from the main stream as it always was, then varied from the
          // chords' own stream (engine/src/lofi-future.ts), so the tune's other parts stay put.
          const bar: LofiNote[] = [];
          const chordAt = (beat: number, len: number, vel: number, mod: number, into: LofiNote[] = bar, jitter: () => number = rng): void => {
            for (const p of voicing) into.push({ voice: 'keys', midi: p, beat, dur: len, vel: clamp01(vel + (jitter() - 0.5) * 0.05), ...(mod ? { mod } : {}) });
          };
          if (part.section === 'drop') {
            const fig = sher ? sher.chords[i % 2]! : FUTURE_CHORDS[0]!;
            fig.forEach(([step, len, wub], n) => { chordAt(sb(step), len / 4 - 0.04, step === 0 ? 0.64 : 0.55, wub + (n === 0 && (i % 4 === 0 || chance(0.3)) ? 16 : 0)); });
            const third: LofiNote[] = [];
            const fr = mulberry32((fut.seed ^ (inSection * 7919)) >>> 0);
            FUTURE_CHORDS[fut.third]!.forEach(([step, len, wub]) => { chordAt(sb(step), len / 4 - 0.04, step === 0 ? 0.64 : 0.55, wub, third, fr); });
            notes.push(...futureDropBar(bar, third, fut, { i: inSection, bars: dropBars, sb }));
          } else if (build) {
            const wub = lastOfBuild ? 8 : [0, 1, 2, 4][Math.min(3, Math.floor((i / part.bars) * 4))]!;
            chordAt(0, (lastOfBuild ? 3.5 : 4) - 0.1, 0.5 + (i / part.bars) * 0.12, wub);
            notes.push(...(lastOfBuild && parts[pi + 1]?.section === 'drop' ? futureBuildEnd(bar, fut, sb) : bar));
          } else {
            chordAt(0, 3.9, 0.52, i % 4 === 0 ? 16 : 0);
            notes.push(...bar);
          }
        } else if (mood === 'sherbert' && (keysV === 'pluck' || keysV === 'chiparp' || keysV === 'felt') && (part.section === 'intro' || part.section === 'break' || part.section === 'outro')) {
          // The quiet sections: the chord broken into a bright, skipping arpeggio, the
          // console's in sixteenths, a pluck's or a piano's on a syncopated eighths pattern.
          const strings = [...new Set([...voicing, ...voicing.map(p => p + 12)].filter(p => p <= 76))].sort((x, y) => x - y);
          const up = [...strings, ...[...strings].reverse().slice(1, -1)];
          const steps = keysV === 'chiparp' ? Array.from({ length: 16 }, (_, s) => s) : [0, 2, 3, 6, 8, 10, 11, 14];
          steps.forEach((st, n) => {
            if (lastOfBuild && st >= 14) return;
            notes.push({ voice: 'keys', midi: up[(n + i * steps.length) % up.length]!, beat: sb(st), dur: keysV === 'chiparp' ? 0.22 : 0.6, vel: st % 8 === 0 ? 0.52 : 0.42 });
          });
        } else if (keysV === 'acidArp') {
          // Hypnotic minor-key arp: 8ths in quiet sections, driving 16ths in verse/build/drop, cutting clean for the drop breath.
          const arp = [...voicing, ...[...voicing].reverse().slice(1, -1)];
          const quiet = part.section === 'intro' || part.section === 'break' || part.section === 'outro';
          const stepSize = quiet ? 2 : 1;
          for (let s = 0; s < 16; s += stepSize) {
            if (lastOfBuild && s >= 14) break;
            const lift = part.section === 'drop' && (part.alt || i >= 8) && s % 4 === 2 ? 12 : 0;
            const raw = arp[(s + i * 2) % arp.length]! + lift;
            const midi = raw > 76 ? raw - 12 : raw;
            notes.push({ voice: 'keys', midi, beat: sb(s), dur: quiet ? 0.36 : 0.21, vel: clamp01((quiet ? 0.36 : part.section === 'drop' ? 0.52 : 0.44) + (s % 4 === 0 ? 0.1 : 0)) });
          }
        } else if ((((mood === 'synthwave' || mood === 'italo') && keysV === 'pluck') || keysV === 'chiparp') && part.section !== 'intro' && part.section !== 'outro') {
          // Synthwave's and chiptune's arpeggio: the chord's tones up and down in sixteenths.
          const arp = [...voicing, ...[...voicing].reverse().slice(1, -1)];
          // A console fakes a chord on one channel by running its notes faster than the ear can
          // separate them (measured in classic chip music, 2026-11-21: arpeggios near 16 notes a
          // second, where these ran at 9). So a chiptune drop's arpeggio is one of four figures,
          // picked for the tune and swapped in its second drop: thirty-second notes climbing
          // two octaves, the same falling, sixteenths leaping an octave on every other note, or a
          // gallop of a sixteenth and two thirty-seconds. Verses and builds keep the sixteenths.
          const fast = mood === 'chiptune' && keysV === 'chiparp' && part.section === 'drop';
          if (fast) {
            const figure = (((seed >>> 5) ^ (seed >>> 13) ^ 0x2b) + (part.alt ? 1 : 0)) % 4;
            const wide = [...voicing, ...voicing.map(m => m + 12)];
            const put = (beat: number, midi: number, len: number, strong: boolean): void => { notes.push({ voice: 'keys', midi: midi > 88 ? midi - 12 : midi, beat, dur: len, vel: strong ? 0.5 : 0.36 }); };
            if (figure === 0 || figure === 1) {
              const run = figure === 0 ? wide : [...wide].reverse();
              for (let n = 0; n < 32; n++) put(n / 8, run[n % run.length]!, 0.11, n % 8 === 0);
            } else if (figure === 2) {
              for (let n = 0; n < 16; n++) put(n / 4, arp[n % arp.length]! + (n % 2 ? 12 : 0), 0.2, n % 4 === 0);
            } else {
              for (let beat = 0; beat < 4; beat += 0.5) {
                const at = Math.round(beat * 2) * 3;
                put(beat, wide[at % wide.length]!, 0.2, beat % 1 === 0);
                put(beat + 0.25, wide[(at + 1) % wide.length]!, 0.11, false);
                put(beat + 0.375, wide[(at + 2) % wide.length]!, 0.11, false);
              }
            }
          } else
          for (let s = 0; s < 16; s++) notes.push({ voice: 'keys', midi: arp[s % arp.length]!, beat: s / 4, dur: 0.22, vel: s % 4 === 0 ? 0.55 : 0.4 });
        } else if (house && HOUSE_STABBED.has(keysV) && part.section !== 'break') {
          // Lofi house's stabs: the chord cut short on the tune's two bars of rhythm, its first
          // hit leaned on, softer in the intro; a build's last beat is left for the breath.
          const pattern = house.stabs[i % 2]!;
          for (const [step, len] of pattern) {
            if (lastOfBuild && step >= 12) break;
            strike(sb(step), len / 4 - 0.04, (step === pattern[0]![0] ? 0.58 : 0.5) * (part.section === 'intro' ? 0.85 : 1));
          }
        } else if (keysV === 'surf' || (surf && keysV === 'combo' && part.section === 'drop')) {
          // The surf rhythm guitar (see surfRhythm), and a combo organ playing its chorus figure.
          notes.push(...surfRhythm(part.section, build, lastOfBuild, voicing, i, part.bars, surf?.rhythm ?? 0, sb));
        } else if (yacht && (keysV === 'rhodes' || keysV === 'wurli' || keysV === 'felt')) {
          // Yacht rock's keys comp the shuffle (see yachtComp).
          notes.push(...yachtComp(part.section, build, lastOfBuild, voicing, i, part.bars, yacht.comp, sb));
        } else if (keysV === 'electric') {
          // The electric guitar, played as the style plays it (see electricBar).
          notes.push(...electricBar(mood, part.section, build, lastOfBuild, voicing, chord, i, sb, rng));
        } else if (keysV === 'wah') {
          // Funk guitar: chanks on the sixteenths, the top of the chord with a wah on each,
          // muted scratches between.
          const top = voicing.slice(-3);
          for (let s = 0; s < 16; s++) {
            const chank = [0, 3, 6, 8, 10, 13, 14].includes(s);
            if (chank) for (const p of top) notes.push({ voice: 'keys', midi: p, beat: sb(s), dur: 0.14, vel: s % 4 === 0 ? 0.6 : 0.5 });
            else if (chance(0.3)) notes.push({ voice: 'keys', midi: top[0]!, beat: sb(s), dur: 0.05, vel: 0.25 });
          }
        } else if ((mood === 'reggae' || mood === 'ska') && part.section !== 'intro' && part.section !== 'outro') {
          // The skank: short chops on every offbeat, and the organ's bubble, a quiet chord
          // on the sixteenths either side of them.
          for (const s of [2, 6, 10, 14]) strike(sb(s), 0.16, 0.55);
          if (part.section === 'drop') for (const s of [1, 3, 9, 11]) strike(sb(s), 0.1, 0.25);
        } else if (mood === 'hiphop' && part.section !== 'intro' && part.section !== 'outro') {
          // Hip hop's chops: the chord cut into a few hits, like a sampled record.
          for (const [step, len] of chops) strike(sb(step), len / 4 - 0.05, step === 0 ? 0.6 : 0.5);
        } else if (part.section === 'drop' && keysV === 'supersaw') {
          const dropStabs = hookPlan ? hookPlan.pocket.stabs[i % 2]!.map((st) => [st, st >= 14 ? 2 : 3] as const) : stabs;
          for (const [step, len] of dropStabs) strike(sb(step), len / 4 - 0.05, step === 0 ? 0.62 : 0.5);
        } else if (part.section === 'drop' && (keysV === 'rhodes' || keysV === 'pluck')) {
          const offStabs = hookPlan ? hookPlan.pocket.stabs[i % 2]! : [2, 6, 10, 14];
          for (const step of offStabs) if (hookPlan || step !== 6 || chance(0.6)) strike(sb(step), 0.4, step === 0 ? 0.48 : 0.42);   // pocketed stabs
        } else if (firstOfChord || i === 0) {
          const left = (style.chordBars - (i % style.chordBars)) * 4;
          strike(0, (lastOfBuild ? 3.5 : left) - 0.1, part.section === 'intro' ? 0.5 : 0.56);
        }
      }

      // The console's level-ups, shrinks and coins, and the shouts' ad-libs, by style
      // (EXTRA_FX): every bar, builds included, from their own stream.
      if (extra) notes.push(...extraFx(extra, mood, part.section, i, part.bars, { build, lastOfBuild, dropStart, fx: has('fx') }, { key, minor, coin, sb }));

      // BASS: the genre's figure, a call and its answer, on the chord's root. In a bass
      // style's drop another bass may answer the drop's own for a bar (BASS_PLANS).
      const traded = part.section === 'drop' && has('bass') ? stack?.trade(!!part.alt, inSection, i) ?? null : null;
      const barBass = traded?.bass ?? bassV;
      // Straya's didgeridoos (lofi-straya.ts): the Yidaki soloing in the solo's trades, the rhythm
      // through a pre-chorus and a chorus, and the Didgeridoo's drone everywhere else (under the
      // Yidaki too, in a tune that layers them), when the tune's bass is the Didgeridoo; a bass a
      // person chose plays its own line under the rhythm and the solo.
      const over = !!straya?.both && barBass === 'didgeridoo';
      const didgeAt = straya ? { section: part.section, i, bars: part.bars, inSection, kicks: part.section === 'intro' ? [0, 8] : kickSteps, lastOfBuild, root: didgeridooPitch(key), high: yidakiPitch(key, over), over, sb } : null;
      const rhythm = build || part.section === 'drop';
      if (didgeAt && part.trade === 'didge') {
        notes.push(...didgeLead(straya!, didgeAt, didgeSolo++ >> 1));
        // Both instruments: the Didgeridoo's drone held under the Yidaki's solo.
        if (over) notes.push(...didgeBass(straya!, didgeAt));
      } else if (didgeAt && has('bass') && rhythm) notes.push(...didgeMid(straya!, didgeAt));
      if (didgeAt && barBass === 'didgeridoo') {
        if (has('bass') && (!rhythm || over)) notes.push(...didgeBass(straya!, didgeAt));
      } else if (has('bass')) {
        // A didgeridoo has one note, the key's: it drones under every chord.
        const root = barBass === 'didgeridoo' ? didgeridooPitch(key)
          : ['slap', 'pulse', 'electro', 'acidSaw', 'fmPluck', 'picked', 'croak', 'upright', 'synth', 'round', 'motown', 'acid'].includes(barBass) ? placeIn(chord.root, 33, 44) : placeIn(chord.root, 28, 39);
        let fig = traded?.fig ?? (part.section === 'verse' ? figVerse : part.alt ? figB : figA)[i % 2]!;
        if (house && part.section === 'break') fig = house.breakFig[i % 2]!;
        if (jgl && part.section === 'break') fig = jungleHold(i);
        if (lean.band) {
          // A band's bass draws a figure every bar, by section, and fills into the next
          // phrase on most fourth bars, so the line never settles into one loop.
          // Jazz, swing and the blues walk; country and Straya boom root to fifth.
          const walking = ((mood === 'jazz' || mood === 'swing' || mood === 'blues') && bassV === 'upright') || (mood === 'ska' && (bassV === 'round' || bassV === 'upright'));
          const booming = (mood === 'country' || mood === 'straya') && bassV !== 'didgeridoo';
          const rock = bassV === 'picked' && !booming;
          const fills = walking ? WALKS : booming ? BOOM_FILLS : rock ? ROCK_FILLS : bassV === 'upright' ? RUMBA_FILLS : figuresOf(bassV);
          const pool = walking ? (mood === 'blues' && !minor ? [...WALKS, ...BOOGIE] : WALKS)
            : booming ? BOOMS
            : rock
              ? (mood === 'punk' ? ROCK_DRIVE : part.section === 'verse' ? ROCK_GROOVE : part.section === 'drop' || part.section === 'break' ? [...ROCK_DRIVE, ROCK_GROOVE[0]!] : ROCK_DRIVE)
              : figuresOf(bassV);
          fig = i % 4 === 3 && chance(0.7) ? pick(fills) : pick(pool);
        }
        const third = (((chord.tones[1] ?? chord.root) - chord.root) % 12 + 12) % 12;
        const nextRoot = placeIn(
          nextChord.root,
          barBass === 'reese' || barBass === 'wobble' || barBass === 'growl' || barBass === 'fog' || barBass === 'jump' ? 28 : 33,
          barBass === 'reese' || barBass === 'wobble' || barBass === 'growl' || barBass === 'fog' || barBass === 'jump' ? 39 : 44
        );
        for (let n = 0; n < fig.length; n++) {
          const [step, len, mod, above] = fig[n]!;
          if (house && lastOfBuild && sb(step) >= 3.5) continue;   // the breath before the drop
          // A step into the next chord: a semitone below or above its root, or the fifth when the chord stays.
          let midi = above === THIRD ? root + third
            : above === APPROACH ? (nextChord.root === chord.root ? root + 7 : nextRoot + (nextRoot > root ? -1 : 1))
            : root + above;
          // A slap line's last note walks a semitone into the next chord's root.
          if (bassV === 'slap' && n === fig.length - 1 && i % style.chordBars === style.chordBars - 1 && nextChord.root !== chord.root) {
            const target = placeIn(nextChord.root, 33, 44);
            midi = target + (target > root ? -1 : 1);
          }
          const dead = bassV === 'slap' && mod === 4;
          // A didgeridoo is blown harder and softer through the bar, so its tone keeps changing.
          const blown = 0.55 + ((step * 7 + i * 5) % 6) * 0.08 + (mod === 2 || mod === 3 ? 0.1 : 0);
          notes.push({ voice: 'bass', midi, beat: sb(step), dur: len / 4 - 0.02, vel: bassV === 'didgeridoo' ? clamp01(blown) : dead ? 0.5 : step === 0 ? 0.92 : 0.8, mod });
        }
      }

      // The cameo: the didgeridoo over the bass's stack for half a bar, or a bar of it between the stacks.
      if (cameo && (part.section === 'drop' || part.section === 'break')) notes.push(...didgeCameo(cameo, { section: part.section, alt: !!part.alt, bar: inSection, root: yidakiPitch(key, false), sb }));

      // Lock bass accents to the written rhythmic pocket before bar-4 bass talk replacements.
      if (hookPlan) lockBassToPocket(notes, hookPlan.pocket, sb);

      // The bass genres' bass talks at the end of each phrase of a drop: from the half bar,
      // the line gives way to a bwah, a yoi, a throat or a wub. Brostep also adds a quick
      // one-beat talk answer on the second bar of each phrase for tight call-and-response.
      if (shots && part.section === 'drop' && has('bass') && i % 4 === 3) {
        const talk = BASS_TALKS[shots.talk[(i >> 2) % 2]!]!;
        for (let n = notes.length - 1; n >= 0; n--) if (notes[n]!.voice === 'bass' && notes[n]!.beat >= 1.99) notes.splice(n, 1);
        const low = placeIn(chord.root, 36, 47);
        for (const [step, len, shot, swings, above] of talk) notes.push({ voice: 'bwah', midi: low + above, beat: sb(step), dur: len / 4 - 0.02, vel: 0.85, mod: shot + 4 * swings });
      } else if (shots && mood === 'brostep' && part.section === 'drop' && has('bass') && i % 4 === 1) {
        for (let n = notes.length - 1; n >= 0; n--) if (notes[n]!.voice === 'bass' && notes[n]!.beat >= 2.99) notes.splice(n, 1);
        const low = placeIn(chord.root, 36, 47);
        notes.push({ voice: 'bwah', midi: low, beat: sb(12), dur: 0.48, vel: 0.82, mod: 1 });
        notes.push({ voice: 'bwah', midi: low + 7, beat: sb(14), dur: 0.46, vel: 0.8, mod: 0 });
      }

      // SOAR: the bass genres' wide layer an octave over the bass, held through a drop's
      // chords and climbing bar by bar through a build, so the bass itself builds.
      if ((mood === 'dubstep' || mood === 'brostep' || isDnb(mood) || mood === 'electro') && has('bass') && part.section === 'drop' && (firstOfChord || i === 0)) {
        const left = (style.chordBars - (i % style.chordBars)) * 4;
        const low = placeIn(chord.root, 40, 51);
        if (layerPlan) {
          // The harmony bass: the chord's root with its fifth over it (its third in the second
          // drop), so the bass itself carries the harmony.
          const third = (((chord.tones[1] ?? chord.root) - chord.root) % 12 + 12) % 12;
          notes.push({ voice: 'soar', midi: low, beat: 0, dur: left - 0.2, vel: 0.4 });
          notes.push({ voice: 'soar', midi: low + (part.alt ? third : 7), beat: 0, dur: left - 0.2, vel: 0.32 });
        } else notes.push({ voice: 'soar', midi: low, beat: 0, dur: left - 0.2, vel: 0.5 });
      }
      // Italo disco's synth toms: a run down the drum machine's toms into every eighth bar of a
      // drop, and a shorter one into every fourth.
      if (mood === 'italo' && part.section === 'drop' && has('snare') && inSection % 4 === 3) {
        const run: ReadonlyArray<readonly [number, number]> = inSection % 8 === 7 ? [[10, 62], [11, 62], [12, 57], [13, 57], [14, 52], [15, 47]] : [[13, 60], [14, 55], [15, 50]];
        for (const [step, midi] of run) notes.push({ voice: 'tom', midi, beat: sb(step), dur: 0, vel: 0.7 + (step - 10) * 0.03 });
      }
      // The chopped voice answers the bass in a drop's second and fourth bars, where the tune's
      // own lead is not a chopped voice already (two would talk over each other). Brostep also
      // places a quick stutter chop on the turnaround of bar 1 and bar 3 for call-and-response.
      if (voxPlan && part.section === 'drop' && has('fx') && !String(leadV).startsWith('chop') && inSection % 2 === 1) {
        const fig = (part.alt ? voxPlan.alt : voxPlan.figs)[(inSection >> 1) % 2]!;
        const tones = [chord.tones[0] ?? chord.root, chord.tones[1] ?? chord.root, chord.tones[2] ?? chord.root, (chord.tones[0] ?? chord.root) + 12];
        for (const [step, len, tone] of fig) notes.push({ voice: 'vox', midi: placeIn(tones[tone]!, 64, 76), beat: sb(step), dur: len / 4 - 0.02, vel: step % 4 === 0 ? 0.8 : 0.68 });
      } else if (voxPlan && mood === 'brostep' && part.section === 'drop' && has('fx') && !String(leadV).startsWith('chop') && inSection % 2 === 0) {
        const tones = [chord.tones[0] ?? chord.root, chord.tones[1] ?? chord.root, chord.tones[2] ?? chord.root];
        notes.push({ voice: 'vox', midi: placeIn(tones[2]!, 64, 76), beat: sb(13), dur: 0.22, vel: 0.72 });
        notes.push({ voice: 'vox', midi: placeIn(tones[2]!, 64, 76), beat: sb(14), dur: 0.22, vel: 0.76 });
        notes.push({ voice: 'vox', midi: placeIn(tones[0]!, 64, 76), beat: sb(15), dur: 0.22, vel: 0.7 });
      }
      // The bass attack (drum and bass, bar its soaring and deep flavours): in a build's last
      // two bars the bass barks in, slowly then twice as fast, climbing the chord, and stops
      // half a bar before the drop, which leaves the gap a drop falls out of.
      if (BASS_ATTACK.has(mood) && build && part.bars >= 4 && i >= part.bars - 2) {
        const low = placeIn(chord.root, 36, 47);
        const steps: ReadonlyArray<readonly [number, number, number, number]> = i === part.bars - 2
          ? [[0, 3, 0, 0], [8, 3, 1, 3], [12, 2, 0, 5]]
          : [[0, 2, 1, 7], [2, 2, 0, 7], [4, 1, 0, 10], [5, 1, 0, 10], [6, 1, 1, 12], [7, 1, 0, 12]];
        for (const [step, len, shot, above] of steps) notes.push({ voice: 'bwah', midi: low + above, beat: sb(step), dur: len / 4 - 0.02, vel: clamp01(0.6 + step * 0.02 + (i === part.bars - 1 ? 0.15 : 0)), mod: shot });
      }
      if ((mood === 'dubstep' || mood === 'brostep' || isDnb(mood)) && build) {
        const climb = [0, 3, 5, 7][Math.min(3, Math.floor((i / part.bars) * 4))]!;
        notes.push({ voice: 'soar', midi: placeIn(chord.root, 40, 51) + climb, beat: 0, dur: 3.8, vel: clamp01(0.3 + (i / part.bars) * 0.35), mod: 1 });
      }

      // LAYERS: the travelling bass and the percussive one (BASS_LAYERED), with the soar's
      // harmony above: they build through the song and play into each other's gaps.
      if (layerPlan && layers && (has('bass') || build)) {
        bassLayers(notes, layers, layerPlan, { section: part.section, alt: !!part.alt, i, bars: part.bars, chord, nextChord, sb });
      }
      // OVER: the croak laid over the bass (BASS_PLANS), only where the bass is sounding.
      const overNotes = stack?.over && (has('bass') || build)
        ? stack.overlay({ section: part.section, alt: !!part.alt, inSection, lastOfBuild, nextIsAltDrop: !!parts[pi + 1]?.alt, root: placeIn(chord.root, 40, 51), sb }, notes)
        : [];
      notes.push(...overNotes);

      // SPARKLE: Sherbert's console arpeggios, through the second half of the first drop,
      // the whole of the second, and twice a bar in alternate bars of the breakdown.
      if (sher && has('fx') && ((part.section === 'drop' && (part.alt || i >= lean.drop / 2)) || (part.section === 'break' && i % 2 === 1))) {
        const root = placeIn(chord.root, 72, 83);
        const pattern = part.section === 'break' ? [[0, 3], [8, 3]] as const : sher.sparkle;
        for (const [st, len] of pattern) notes.push({ voice: 'sparkle', midi: root, beat: sb(st), dur: len / 4, vel: part.section === 'break' ? 0.5 : 0.62, mod: thirdOf(chord) });
      }

      // LEAD: Sherbert's chopped vowels sing a two-bar melody in leaps, or (the other
      // styles) the motif and its answer; both kept to the lead's range.
      if (has('lead') && chopTune && (!hookPlan || String(leadV).startsWith('chop'))) {
        const mel = part.section === 'drop' ? chopTune.hook : chopTune.verse;
        const half = i % 2;
        // Away from the verse and the drop the melody thins to its longer notes.
        const sparse = part.section !== 'drop' && part.section !== 'verse';
        const ladder = Array.from({ length: 21 }, (_, n) => 64 + n).filter(p => chord.tones.includes(p % 12));
        const notesOf = mel.rhythm[half]!.map(([step, len], n) => ({ step, len, move: mel.moves[half]![n]! })).filter(x => !sparse || x.step % 4 === 0 || x.len >= 3);
        // The last bar of a build: the melody stops at the half bar for the stutter, or a power-up.
        const stopAt = lastOfBuild ? 8 : 16;
        // A drop's phrase can end in a stutter: its last beat chopped into thirty-seconds.
        const stutterEnd = part.section === 'drop' && i % 4 === 3 && chance(0.4);
        for (let n = 0; n < notesOf.length; n++) {
          const { step, len, move } = notesOf[n]!;
          if (step >= stopAt || (stutterEnd && step >= 12)) break;
          const at = nearestIndex(ladder, prevLead);
          let pitch: number;
          if (move.passing && step % 2 === 1) {
            pitch = stepScale(prevLead, move.by >= 0 ? 1 : -1, penta);
          } else if (Math.abs(move.by) === 12) {
            const target = prevLead + move.by;
            pitch = ladder[nearestIndex(ladder, target >= 64 && target <= 84 ? target : prevLead - move.by)]!;
          } else {
            // The answer's last note comes down, as an answer does.
            const by = half === 1 && n === notesOf.length - 1 ? -Math.max(1, Math.abs(move.by)) : move.by;
            let j = at + by;
            if (j < 0 || j >= ladder.length) j = at - by;
            pitch = ladder[Math.max(0, Math.min(ladder.length - 1, j))]!;
          }
          while (pitch < 64) pitch += 12;
          while (pitch > 84) pitch -= 12;
          prevLead = pitch;
          const next = notesOf[n + 1]?.step ?? 16;
          const length = sparse ? Math.max(len, Math.min(4, next - step)) : len;
          notes.push({ voice: 'lead', midi: pitch, beat: sb(step), dur: length / 4 * 0.92, vel: clamp01((step % 4 === 0 ? 0.62 : 0.54) + (rng() - 0.5) * 0.08) });
        }
        // A stutter repeats a chord tone: the note it was on, or the nearest one.
        const held = ladder[nearestIndex(ladder, prevLead)]!;
        if (stutterEnd) for (let n = 0; n < 8; n++) notes.push({ voice: 'lead', midi: held, beat: 3 + n / 8, dur: 0.1, vel: clamp01(0.6 - n * 0.03) });
        if (lastOfBuild && chopTune.stutter) {
          // Sixteenths, then thirty-seconds, on one note, and silence for the last half beat.
          const hits = [2, 2.25, 2.5, 2.75, 3, 3.125, 3.25, 3.375];
          hits.forEach((beat, n) => { notes.push({ voice: 'lead', midi: held, beat, dur: n < 4 ? 0.2 : 0.1, vel: clamp01(0.45 + n * 0.035) }); });
        }
      } else if (has('lead') && hookPlan) {
        // Written 8-bar A-A'-B-A hook contour locked to the rhythmic pocket and chord tones.
        notes.push(...composeHookBar(hookPlan, {
          section: part.section,
          alt: !!part.alt,
          inSection,
          barInPart: i,
          partBars: part.bars,
          lastOfBuild,
          vocal: isCatLead(leadV) || leadV === 'smoothVocal' || leadV === 'airVocal',
          scalePcs: penta,
          chordTones: chord.tones,
          sb,
        }));
      } else if (has('lead') && !(house && inSection % 4 === 2)) {
        // Lofi house keeps its lead sparse: the plainer motifs, and the third bar of each
        // phrase left empty, a call, its answer, a rest and a tag.
        const mo = motifs[!house && (part.section === 'drop' || (lean.band && part.section === 'break')) ? 2 : part.prog]!;
        const answer = i % 2 === 1;
        const motifBar = mo[i % 2]!;
        const line: Array<{ step: number; note: LofiNote }> = [];
        for (let n = 0; n < motifBar.length; n++) {
          const { step, move, len } = motifBar[n]!;
          let pitch = stepScale(prevLead, answer && n === motifBar.length - 1 ? -Math.abs(move) : move, penta);
          if (step % 8 === 0 || n === motifBar.length - 1) pitch = nearestTone(pitch, chord.tones);
          while (pitch < 64) pitch += 12;
          while (pitch > 84) pitch -= 12;
          prevLead = pitch;
          if (lastOfBuild && step >= 14) continue;   // the breath before the drop
          // The roots genres bend or scoop into the first note and the held ones.
          const bend = BENDS.has(mood) && (n === 0 || len >= 3);
          line.push({ step, note: { voice: 'lead', midi: pitch, beat: sb(step), dur: len / 4, vel: clamp01(0.56 + (rng() - 0.5) * 0.12), ...(bend ? { mod: 1 } : {}) } });
        }
        // Surf's lead tremolo-picks its held notes, shakes the arm on a phrase's last one, and
        // slides down the neck into a chorus (see surfLead).
        if (surf) surfLead(line, surf, { section: part.section, i, lastOfBuild, buildNo: parts.slice(0, pi).filter(p => p.section === 'build').length, root: chord.root, sb });
        // Yacht rock's guitar answers the tune (see yachtFill): at the end of most four-bar
        // phrases the tune breathes from the half bar for the answer, and in the bars between
        // the guitar takes the room the tune leaves.
        if (yacht && (part.section === 'verse' || part.section === 'drop') && i % 2 === 1 && yacht.r() < yacht.fills) {
          const answer = i % 4 === 3;
          if (answer) {
            for (let k = line.length - 1; k >= 0; k--) if (line[k]!.step >= 8) line.splice(k, 1);
            for (const l of line) if (l.step + l.note.dur * 4 > 8) l.note = { ...l.note, dur: Math.max(0.25, ((8 - l.step) / 4) * 0.95) };
          }
          if (answer || !line.some(l => l.step >= 9)) {
            const end = line.reduce((e, l) => Math.max(e, l.step + Math.round(l.note.dur * 4)), 0);
            if (end <= 12) notes.push(...yachtFill(nextChord.tones, penta, Math.max(answer ? 8 : 10, end), yacht.r, sb));
          }
        }
        // A blues verse is a call and a response: the lead sings two bars and leaves two for the band.
        const answering = mood === 'blues' && part.section === 'verse' && i % 4 >= 2;
        if (leadV === 'banjo') notes.push(...banjoRoll(line, chord.tones, key, lastOfBuild ? 14 : 16, sb));
        else if (!answering) for (const l of line) notes.push(l.note);
      }
      // A dastgah's koron: the melody's quarter-flat steps, off the strong beats (the chords
      // never sit on them, see Mode), a quarter-tone from the piano's pitch.
      if (mode?.koron && has('lead')) {
        for (const nt of notes) {
          if (nt.voice !== 'lead' || Math.abs(nt.beat - Math.round(nt.beat / 2) * 2) < 0.03) continue;
          const shift = mode.koron[((nt.midi - key) % 12 + 12) % 12];
          if (shift) nt.midi += shift + (nt.midi + shift < 64 ? 12 : 0);
        }
      }

      // DRUMS
      const backbeat = style.snare === 'clap' ? 'snare' : 'snare';
      const swung = (lean.swing8 ?? 0.5) >= 0.6;
      // A fill round the kit from `from` (a sixteenth) to the bar's end: the snare, then the
      // toms high to low, louder all the way; swung genres play it in triplets.
      const tomFill = (from: number): void => {
        const hits = swung ? Array.from({ length: Math.round((16 - from) * 3 / 4) }, (_, n) => from / 4 + n / 3) : Array.from({ length: 16 - from }, (_, n) => (from + n) / 4);
        hits.forEach((beat, n) => {
          const at = n / hits.length;
          notes.push(at < 0.25
            ? { voice: 'snare', midi: 0, dur: 0, beat, vel: clamp01(0.55 + at * 0.3) }
            : { voice: 'tom', midi: at < 0.5 ? 50 : at < 0.75 ? 45 : 40, dur: 0, beat, vel: clamp01(0.6 + at * 0.3) });
        });
      };
      const drumBreak = build && (mood === 'jazz' || mood === 'swing');
      // Swing's jungle intro: the floor tom on the beat, the drummer's alone.
      const jungle = mood === 'swing' && part.section === 'intro' && !has('keys');
      if (WORLD_KITS.has(mood)) {
        // The world styles play their own hand drums in place of the kit (see worldKit).
        notes.push(...worldKit(mood, part.section, part.layers, i, part.bars, firstOfSection, build, lastOfBuild, sb));
      } else if (drumBreak) {
        // Trading fours: the drummer alone, swung eighths round the kit, a crash to begin
        // and a fill into the chorus.
        if (i === 0) notes.push({ voice: 'crash', midi: 0, dur: 0, beat: 0, vel: 0.75 });
        for (let st = 0; st < (lastOfBuild ? 8 : 16); st += 2) {
          const r = rng();
          const vel = clamp01(0.5 + rng() * 0.35);
          if (st === 0 || r < 0.2) notes.push({ voice: 'kick', midi: 0, dur: 0, beat: sb(st), vel });
          else if (r < 0.5) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(st), vel });
          else notes.push({ voice: 'tom', midi: r < 0.7 ? 50 : r < 0.85 ? 45 : 40, dur: 0, beat: sb(st), vel });
          if (st % 4 === 0) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(st), vel: 0.3 });
        }
        if (lastOfBuild) tomFill(8);
      } else if (yacht) {
        notes.push(...yachtDrums(yacht, { section: part.section, layers: part.layers, i, bars: part.bars, lastOfBuild, dropStart }, sb));
        if (perc && percussion!.in.includes(part.section) && has('hats')) notes.push(...percussionBar(perc, i, sb));
      } else if (jgl) {
        // Jungle's drums are its chopped break (below); here its crashes, riser, siren and shouts.
        notes.push(...jungleMoments(jgl, { section: part.section, i, bars: part.bars, inSection, alt: !!part.alt, dropStart, next: parts[pi + 1]?.section, fx: has('fx'), key, sb }));
      } else if (club) {
        notes.push(...clubDrums(club, { section: part.section, layers: part.layers, i, bars: part.bars, inSection, lastOfBuild, dropStart }, sb));
      } else if (house) {
        notes.push(...houseDrums(house.r, { section: part.section, layers: part.layers, i, bars: part.bars, into: inSection, lastOfBuild, dropStart, rim: style.snare === 'rim' }, sb));
      } else if (build && !lean.band) {
        // The roll: quarters, then eighths, then sixteenths, louder all the way, and a
        // thirty-second burst at the very end; the last half beat is left empty.
        if (has('snare')) {
          const left = part.bars - i;
          const every = left > part.bars / 2 ? 4 : left > 1 ? 2 : 1;
          for (let s = 0; s < 16; s += every) {
            if (lastOfBuild && s >= 14) break;
            const progress = (i + s / 16) / part.bars;
            // Sherbert's roll climbs an octave as it speeds up.
            const tuned = sher ? { mod: Math.round(progress * 12) } : {};
            notes.push({ voice: backbeat, midi: 0, dur: 0, beat: s / 4, vel: clamp01(0.3 + progress * 0.6), ...tuned });
            if (lastOfBuild && s >= 12) notes.push({ voice: backbeat, midi: 0, dur: 0, beat: s / 4 + 0.125, vel: clamp01(0.3 + progress * 0.6), ...tuned });
          }
        }
        if (has('kick') && i < part.bars - 1) for (const s of [0, 4, 8, 12]) notes.push({ voice: 'kick', midi: 0, dur: 0, beat: s / 4, vel: 0.8 });
        if (i === 0 && has('fx')) notes.push({ voice: 'riser', midi: 60, dur: part.bars * 4 - 0.5, beat: 0, vel: 0.8 });
        // Sherbert's and the bass genres' builds also rise through a phaser.
        if (i === 0 && has('fx') && (sher || shots)) notes.push({ voice: 'phaser', midi: placeIn(chord.root, 48, 59), dur: part.bars * 4 - 0.5, beat: 0, vel: 0.6, mod: 0 });
        // A Sherbert build that does not stutter powers up into the drop instead.
        if (sher && lastOfBuild && !sher.stutter && has('fx')) notes.push({ voice: 'game', midi: placeIn(key, 64, 75), dur: 1, beat: 2.5, vel: 0.8, mod: GAME('powerup') + (minor ? 16 : 0) });
      } else {
        if (has('kick')) {
          const steps = part.section === 'intro' ? [0, 8] : sher ? sher.kicks[i % 2]! : hookPlan ? hookPlan.pocket.kicks[i % 2]! : kickSteps;
          // A jazz drummer feathers the kick, felt more than heard.
          for (const s of steps) notes.push({ voice: 'kick', midi: 0, dur: 0, beat: sb(s), vel: style.groove === 'swing' ? 0.34 : s === 0 ? 0.95 : 0.82 });
        }
        if (has('snare') && style.groove === 'rumba') {
          // Palmas: claps on two and four, softer claps between, and the cajón's slap.
          for (const s of [4, 12]) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(s), vel: 0.9 });
          for (const s of [2, 6, 10, 14]) if (s === 6 || s === 14 || chance(0.6)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(s), vel: 0.4 });
          for (const s of [7, 15]) notes.push({ voice: 'rim', midi: 0, dur: 0, beat: sb(s), vel: 0.6 });
        } else if (has('snare') && style.groove === 'oneDrop') {
          // The one drop: the cross-stick with the kick on three, and now and then a ghost.
          notes.push({ voice: 'rim', midi: 0, dur: 0, beat: sb(8), vel: 0.9 });
          if (chance(0.3)) notes.push({ voice: 'rim', midi: 0, dur: 0, beat: sb(14), vel: 0.4 });
        } else if (has('snare') && style.groove === 'train') {
          // The train beat: sixteenths on the snare or brushes, the backbeat accented.
          for (let st = 0; st < 16; st++) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(st), vel: clamp01(st === 4 || st === 12 ? 0.9 : (st % 2 ? 0.18 : 0.3) + rng() * 0.06) });
        } else if (has('snare') && style.groove === 'swing' && !jungle) {
          // Jazz comps on the snare: a few swung ghost notes, brushes or the cross-stick on
          // two and four, and now and then a bomb at the end of a chorus phrase.
          for (const st of [2, 6, 10, 14]) if (chance(0.3)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(st), vel: clamp01(0.22 + rng() * 0.12) });
          if (style.snare === 'brush') for (const st of [4, 12]) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: st / 4, vel: 0.5 });
          else if (chance(0.5)) notes.push({ voice: 'rim', midi: 0, dur: 0, beat: 3, vel: 0.35 });
          if (part.section === 'drop' && i % 4 === 3 && chance(0.6)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(14), vel: 0.75 });
        } else if (has('snare') && !jungle) {
          const hits = style.groove === 'halfStep' ? [8] : [4, 12];
          for (const s of hits) notes.push({ voice: backbeat, midi: 0, dur: 0, beat: s / 4, vel: 0.95 });
          if (style.groove === 'twoStep') for (const s of [7, 9, 14]) if (chance(0.35)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(s), vel: 0.25 });
          if (style.groove === 'funk') for (const s of [5, 7, 9, 11, 13, 15]) if (chance(0.3)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(s), vel: 0.18 });
          if (style.groove === 'disco' && chance(0.45)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(chance(0.5) ? 14 : 15), vel: 0.6 });   // the extra clap
          if (mood === 'brostep' && chance(0.4)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(15), vel: 0.45 });
          if (sher && chance(0.35)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: sb(15), vel: 0.42 });   // a ghost clap into the next bar
          // Sherbert turns every eight bars of a drop with a climbing fill.
          if (sher && part.section === 'drop' && i % 8 === 7 && chance(0.6)) for (let st = 12; st < 16; st++) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: st / 4, vel: clamp01(0.4 + (st - 12) * 0.1), mod: (st - 12) * 2 });
        }
        if (jungle) {
          // Boom, ba-ba, boom: the floor tom, the beat and its swung eighth.
          for (const [st, vel] of [[0, 0.9], [4, 0.6], [6, 0.5], [8, 0.9], [12, 0.6], [14, 0.5]] as const) notes.push({ voice: 'tom', midi: 40, dur: 0, beat: sb(st), vel });
        } else if (has('hats') && style.groove === 'swing') {
          // The ride: ding, ding-a, ding, ding-a, the two and four leaned on.
          for (const st of [0, 4, 6, 8, 12, 14]) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(st), vel: clamp01((st === 4 || st === 12 ? 0.62 : st % 4 ? 0.4 : 0.5) + (rng() - 0.5) * 0.06) });
          // The hat's foot on two and four under the ride (a `mod` of 2: the pedal), with no draw.
          for (const st of [4, 12]) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: st / 4, vel: 0.5, mod: 2 });
        } else if (has('hats') && style.groove === 'train') {
          for (const st of [4, 12]) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: st / 4, vel: 0.35 });   // the hat's foot on two and four
        } else if (has('hats') && mood === 'ska') {
          // Ska's hats: the chick on every offbeat with the skank, the downbeats only touched.
          for (const st of [2, 6, 10, 14]) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(st), vel: clamp01(0.55 + (rng() - 0.5) * 0.08) });
          for (const st of [0, 4, 8, 12]) if (chance(0.45)) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(st), vel: 0.24 });
        } else if (has('hats') && sher) {
          // The sixteenths between the eighths, and the rolls, are light hats (a `mod` of 1): the hiss without the metal.
          const LIGHT = { mod: 1 } as const;
          // Sherbert's hats: sixteenths through a verse and a drop (eighths elsewhere), a
          // thirty-second flick now and then, and a roll of thirty-seconds or triplets to end a phrase.
          const busy = part.section === 'drop' || part.section === 'verse';
          const roll = busy && i % 4 === 3 ? weightedPick(rng, [['32', 5], ['triplet', 3], ['none', 2]] as const) : 'none';
          for (let st = 0; st < 16; st += busy ? 1 : 2) {
            if (roll !== 'none' && st >= 12) break;
            if (part.section === 'verse' && st % 2 === 1 && !chance(0.55)) continue;
            if (st === 14 && chance(0.25)) { notes.push({ voice: 'openHat', midi: 0, dur: 0, beat: sb(st), vel: 0.55 }); continue; }
            notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(st), vel: clamp01((st % 4 === 0 ? 0.62 : st % 2 === 0 ? 0.52 : 0.36) + (rng() - 0.5) * 0.06), ...(st % 2 ? LIGHT : {}) });
          }
          if (busy && i % 2 === 1 && chance(0.5)) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: (pick([5, 9, 13]) + 0.5) / 4, vel: 0.34, ...LIGHT });
          if (roll === '32') for (let n = 0; n < 8; n++) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: 3 + n / 8, vel: clamp01(0.3 + n * 0.05), ...LIGHT });
          if (roll === 'triplet') for (let n = 0; n < 6; n++) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: 3 + n / 6, vel: clamp01(0.32 + n * 0.07), ...LIGHT });
        } else if (has('hats')) {
          for (let s = 0; s < 16; s += 2) {
            const off = s % 4 === 2;
            if (style.groove === 'disco' && off) { notes.push({ voice: 'openHat', midi: 0, dur: 0, beat: sb(s), vel: 0.5 }); continue; }
            notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(s), vel: clamp01((off ? 0.48 : 0.32) + (rng() - 0.5) * 0.08) });
            if (style.groove === 'funk' || chance(style.groove === 'twoStep' ? 0.35 : 0.15)) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: sb(s + 1), vel: 0.22 });
          }
          // Hip hop's trap roll: thirty-second hats across the last beat of a phrase.
          if (mood === 'hiphop' && i % 4 === 3 && chance(0.7)) for (let n = 0; n < 8; n++) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: 3 + n / 8, vel: clamp01(0.22 + n * 0.04) });
          // R&B's hats roll more often, in thirty-seconds or triplets, the way its producers program them.
          if (mood === 'rnb' && (i % 2 === 1 || chance(0.3))) {
            const per = chance(0.5) ? 8 : 6;
            const from = chance(0.5) ? 3 : 1;
            for (let n = 0; n < per; n++) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: from + n / per, vel: clamp01(0.2 + n * 0.035) });
          }
          // Dubstep's triplet hat roll, now and then at the end of a phrase.
          if (style.groove === 'halfStep' && i % 4 === 3 && chance(0.5)) for (let n = 0; n < 6; n++) notes.push({ voice: 'hat', midi: 0, dur: 0, beat: 3 + n / 6, vel: clamp01(0.25 + n * 0.06) });
        }
        if (perc && percussion!.in.includes(part.section) && has('hats')) notes.push(...percussionBar(perc, i, sb));
        // Surf's drummer rides the floor tom through some tunes' choruses, the eighths on the tom
        // in place of the hats and the beat leaned on, and turns phrases round the toms.
        if (surf && part.section === 'drop' && has('hats') && surf.tomBeat) {
          for (let n = notes.length - 1; n >= 0; n--) if (notes[n]!.voice === 'hat') notes.splice(n, 1);
          for (let st = 0; st < 16; st += 2) notes.push({ voice: 'tom', midi: 41, dur: 0, beat: sb(st), vel: st % 4 === 0 ? 0.62 : 0.44 });
        }
        if (surf && has('snare') && !build && i % 4 === 3 && i < part.bars - 1 && (part.section === 'drop' || part.section === 'verse' || part.section === 'break') && surf.r() < 0.55) tomFill(12);
        // Afrobeat's percussion: a shekere's sixteenths and an agogo's bell over the kit, and
        // the talking drum answering at the end of each phrase of the chorus.
        if (mood === 'afrobeat' && has('hats')) {
          const ix = (kind: Percussion): number => LOFI_PERCUSSION.indexOf(kind);
          for (let st = 0; st < 16; st++) notes.push({ voice: 'perc', midi: 1, dur: 0, beat: sb(st), vel: st % 4 === 0 ? 0.42 : st % 2 ? 0.2 : 0.3, mod: ix('shekere') });
          for (const [st, bell] of [[0, 1], [3, 2], [6, 1], [8, 2], [10, 2], [12, 1]] as const) notes.push({ voice: 'perc', midi: bell, dur: 0, beat: sb(st), vel: 0.4, mod: ix('agogo') });
          if (part.section === 'drop' && i % 4 === 3) {
            for (const [st, bend, vel] of [[12, 2, 0.6], [13, 5, 0.55], [14, 0, 0.65], [15, -3, 0.6]] as const) notes.push({ voice: 'perc', midi: 50 + bend, dur: 0, beat: sb(st), vel, mod: ix('talking') });
          }
        }
        // K-pop's and metal's chorus moments.
        if (mood === 'kpop' && part.section === 'drop') {
          // Claps on every beat, and the chant calling the next phrase.
          for (let b = 0; b < 4; b++) if (!notes.some(n => n.voice === 'snare' && Math.abs(n.beat - b) < 0.05)) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: b, vel: 0.62 });
          if (i % 4 === 3 && chance(0.7)) notes.push({ voice: 'hey', midi: placeIn(key, 55, 66), dur: 0.3, beat: sb(14), vel: 0.7 });
        }
        if (mood === 'metal' && part.section === 'drop' && has('kick')) {
          // The double kick through the chorus, a crash every phrase, and toms to turn the phrase.
          for (let st = 0; st < 16; st += i % 4 === 3 ? 1 : 2) if (!notes.some(n => n.voice === 'kick' && Math.abs(n.beat - st / 4) < 0.05)) notes.push({ voice: 'kick', midi: 0, dur: 0, beat: st / 4, vel: 0.6 });
          if (i % 4 === 0 && !notes.some(n => n.voice === 'crash')) notes.push({ voice: 'crash', midi: 0, dur: 0, beat: 0, vel: 0.6 });
          if (i % 4 === 3 && chance(0.6)) tomFill(12);
        }
        if (dropStart && has('fx')) notes.push({ voice: 'crash', midi: 0, dur: 0, beat: 0, vel: 0.95 });
        else if (part.section === 'drop' && i % 8 === 0 && i > 0 && has('fx')) notes.push({ voice: 'crash', midi: 0, dur: 0, beat: 0, vel: 0.6 });
        else if ((mood === 'sugar' || mood === 'sherbert' || mood === 'electro' || lean.band) && firstOfSection && i === 0 && part.section !== 'intro' && part.section !== 'build' && has('fx')) notes.push({ voice: 'crash', midi: 0, dur: 0, beat: 0, vel: 0.7 });
        // A band's pre-chorus turns into the chorus with a fill across the last two beats;
        // the roots genres' fills go round the toms, and turn each chorus and solo as well.
        const nextPart = parts[pi + 1];
        const turning = TOMS.has(mood) && !build && i === part.bars - 1 && !!nextPart && nextPart.section !== part.section && part.section !== 'intro' && part.section !== 'outro';
        if (build && lean.band && lastOfBuild && has('snare')) {
          if (TOMS.has(mood)) tomFill(8);
          else for (let s = 8; s < 16; s++) notes.push({ voice: 'snare', midi: 0, dur: 0, beat: s / 4, vel: clamp01(0.45 + (s - 8) * 0.06) });
        } else if (turning && has('snare')) {
          tomFill(12);
        }
        // Sugar's coin dings at the end of a phrase, and now and then a magpie warbling
        // (Lolly's bird) where the music leaves room: an intro, a verse, the breakdown.
        if ((mood === 'sugar' || mood === 'chiptune') && has('fx') && i % 4 === 3 && chance(0.7)) notes.push({ voice: 'coin', midi: coin, dur: 0.5, beat: sb(chance(0.5) ? 12 : 14), vel: 0.6 });
        // Sherbert's console and its shouts. A console sound answers every other bar of a
        // verse or a drop (the tune's own few in turn: jumps, bounces, blips, lasers), a coin
        // ends a drop's phrase, a bonus trill comes halfway through a drop, and the power goes
        // down as the breakdown starts, bounces in its middle and comes back up as it ends.
        // The shouts call in series: as the drop begins, to end its phrases, and two answering
        // each other every eight bars, with one more in the breakdown's quiet.
        if (sher && has('fx')) {
          const game = (beat: number, kind: number, dur = 1): void => { notes.push({ voice: 'game', midi: placeIn(key, 64, 75), dur, beat, vel: 0.8, mod: kind + (minor ? 16 : 0) }); };
          const shout = (beat: number, which: number, vel = 0.88): void => { notes.push({ voice: 'hey', midi: placeIn(key, 55, 66), dur: 0.4, beat, vel, ...(which ? { mod: which } : {}) }); };
          const busy = part.section === 'drop' || part.section === 'verse';
          if (busy && i % 2 === 1 && i % 4 !== 3 && chance(part.section === 'drop' ? 0.6 : 0.45)) game(sb(chance(0.5) ? 12 : 14), sher.games[(i >> 1) % 3]!, 0.5);
          if (busy && i % 4 === 3 && chance(0.6)) {
            if (part.section === 'drop' || chance(0.5)) notes.push({ voice: 'coin', midi: coin, dur: 0.5, beat: sb(chance(0.5) ? 12 : 14), vel: 0.75 });
            else game(sb(14), GAME('jump'), 0.5);
          }
          if (part.section === 'drop') {
            if (dropStart && chance(0.7)) shout(sb(2), sher.shouts[0]);
            if (i % 8 === 7 && chance(0.65)) { shout(sb(10), sher.shouts[1]); shout(sb(14), sher.shouts[2]); }
            else if (i % 4 === 3 && chance(0.55)) shout(sb(14), sher.shouts[(i >> 2) % 3]!);
            if (i === 7 && chance(0.5)) game(sb(12), GAME('bonus'));
          }
          if (part.section === 'break') {
            if (i === 0) game(0, GAME('powerdown'), 2);
            if (i === 0) notes.push({ voice: 'phaser', midi: placeIn(chord.root, 48, 59), dur: 7.5, beat: 0, vel: 0.6, mod: 1 });
            if (i === 3 && chance(0.6)) game(sb(8), GAME('bounce'), 0.75);
            if (i === 4 && chance(0.5)) shout(sb(4), sher.shouts[2], 0.65);
            if (i === part.bars - 1) game(3, GAME('powerup'));
          }
        }
        // The bass genres' bleeps in a drop's gaps, and a phaser's quick zip to turn every eight bars.
        if (shots && bassFx && has('fx') && part.section === 'drop') {
          if (i % 2 === 0 && bassFx() < 0.55) {
            for (const [step, kind] of BLIP_STEPS[shots.blips]!) notes.push({ voice: 'blip', midi: placeIn(chord.tones[step % chord.tones.length]!, 76, 87), dur: 0.25, beat: sb(step), vel: 0.5, mod: kind });
          }
          if (i % 8 === 7 && bassFx() < 0.6) notes.push({ voice: 'phaser', midi: placeIn(chord.root, 48, 59), dur: 1, beat: sb(12), vel: 0.5, mod: 2 });
        }
        // Stereo ear candy in brostep (every bar) and dubstep (light sparkle on alternate bars):
        // lasers (3), sparkle triplet chirps (4), formant whistle pings (5), and quick phaser zips.
        if (candy && has('fx') && part.section === 'drop') {
          const toneAt = (offset: number): number => placeIn(chord.tones[(i + offset) % chord.tones.length]!, 76, 91);
          if (mood === 'brostep') {
            if (i % 2 === 0) {
              const kind = candy() < 0.5 ? 4 : 5;
              notes.push({ voice: 'blip', midi: toneAt(1), dur: 0.28, beat: sb(6), vel: 0.62, mod: kind });
              if (candy() < 0.85) notes.push({ voice: 'blip', midi: toneAt(2), dur: 0.26, beat: sb(14), vel: 0.6, mod: 3 });
            } else {
              const kind = candy() < 0.5 ? 3 : 4;
              notes.push({ voice: 'blip', midi: toneAt(0), dur: 0.26, beat: sb(7), vel: 0.6, mod: 5 });
              notes.push({ voice: 'blip', midi: toneAt(2), dur: 0.28, beat: sb(14), vel: 0.64, mod: kind });
            }
            if (i % 4 === 1 || i % 4 === 3) {
              notes.push({ voice: 'phaser', midi: placeIn(chord.root, 48, 59), dur: 0.55, beat: sb(14), vel: 0.48, mod: 2 });
            }
          } else if (i % 2 === 1 && candy() < 0.7) {
            notes.push({ voice: 'blip', midi: toneAt(1), dur: 0.28, beat: sb(14), vel: 0.5, mod: candy() < 0.5 ? 4 : 5 });
            if (i % 4 === 3 && candy() < 0.55) notes.push({ voice: 'phaser', midi: placeIn(chord.root, 48, 59), dur: 0.65, beat: sb(13), vel: 0.42, mod: 2 });
          }
        }
        // The shout: a "hey" calling the next phrase in a sugar drop, and on the offbeat in a
        // reggae chorus (always at its top).
        const hey = placeIn(key, 55, 66);
        if (mood === 'sugar' && part.section === 'drop' && has('fx') && i % 4 === 3 && chance(0.5)) notes.push({ voice: 'hey', midi: hey, dur: 0.3, beat: sb(14), vel: 0.7 });
        if (mood === 'reggae' && part.section === 'drop' && ((i === 0 && firstOfSection) || (i % 4 === 1 && chance(0.4)))) notes.push({ voice: 'hey', midi: hey, dur: 0.3, beat: sb(i === 0 ? 2 : 6), vel: 0.65 });
        const quiet = part.section === 'intro' || part.section === 'verse' || part.section === 'break';
        if (mood === 'sugar' && quiet && i % 4 === 1 && chance(0.4)) {
          notes.push({ voice: 'magpie', midi: placeIn((key + 7) % 12, 84, 95), dur: 1.5 + rng() * 1.5, beat: sb(chance(0.5) ? 4 : 8), vel: 0.55, mod: Math.floor(rng() * 1000) });
        }
        // Straya's birds (lofi-straya.ts): its featured moments, and a quieter magpie between phrases.
        if (straya) {
          strayaBirds(straya, {
            section: part.section, i, bars: part.bars, next: parts[pi + 1]?.section, closing: pi === outroStart && i === Math.min(2, part.bars - 1),
            afterSolo: i === 0 && !part.trade && !!parts[pi - 1]?.trade, firstDropEnd: part.section === 'drop' && !part.alt && i === part.bars - 1,
            magpie: placeIn((key + 7) % 12, 84, 95), kookaburra: placeIn((key + 4) % 12, 72, 83), sb,
          }, notes);
        }
      }

      // Drum and bass's kick and snare through a drop: the edited kit in place of the plain two-step.
      if (dnbKit && part.section === 'drop' && has('kick')) {
        for (let n = notes.length - 1; n >= 0; n--) if ((notes[n]!.voice === 'kick' || notes[n]!.voice === 'snare') && !isBreakNote(notes[n]!)) notes.splice(n, 1);
        notes.push(...dnbKitBar(dnbKit.plan, dnbKit.r, { inSection, sb }));
      }
      // Drum and bass's top loop over the kit, a bar's edit at a time (only notes added).
      if (topLoop) notes.push(...topLoopBar(topLoop, { section: part.section, inSection, bars: part.bars, lastOfBuild, hats: has('hats') || (build && has('snare')) }, sb));
      // The chopped break, in place of the kit it replaces (lofi-break-chop.ts chopDrums).
      if (breakChops) {
        const runEnd = parts.slice(runStart).findIndex(p => p.section !== part.section);
        const sectionBars = parts.slice(runStart, runEnd < 0 ? parts.length : runStart + runEnd).reduce((s, p) => s + p.bars, 0);
        const nextLayers = i < part.bars - 1 ? part.layers : parts[pi + 1]?.layers ?? [];
        const ringOut = !nextLayers.some(l => l === 'kick' || l === 'snare' || l === 'hats');
        chopDrums(notes, breakChops, { section: part.section, inSection, bars: sectionBars, lastOfBuild, alt: !!part.alt, ringOut, level: part.section === 'intro' ? 0.8 : 1, sb, layers: part.layers });
      }

      if (mood === 'dream') {
        // A dreamscape: the drums back and the hats thinned to the beat, the keys held longer.
        for (let n = notes.length - 1; n >= 0; n--) {
          const nt = notes[n]!;
          if (nt.voice === 'hat' && Math.abs(nt.beat - Math.round(nt.beat)) > 0.05) notes.splice(n, 1);
          else if (LOFI_DRUM_VOICES.includes(nt.voice)) notes[n] = { ...nt, vel: clamp01(nt.vel * 0.7) };
          else if (nt.voice === 'keys') notes[n] = { ...nt, dur: Math.min(8, nt.dur * 1.6) };
        }
      }
      // Arnhem Land's own parts (lofi-arnhem.ts): the bilma, the Yidaki and the Didgeridoo, the shouts.
      if (arnhem) {
        arnhemPhrase = arnhemBar(arnhem, {
          section: part.section, i, bars: part.bars, inSection, kicks: kickSteps, lastOfBuild, sb, key, layers: part.layers, trade: part.trade, dropStart,
          next: parts[pi + 1]?.section, fade: !!part.fade, shout: placeIn(key, 55, 66),
        }, notes, arnhemPhrase, { bilma: LOFI_PERCUSSION.indexOf('bilma'), shouts: ARNHEM_SHOUTS.map(SHOUT), crowd: LOFI_SHOUT_CROWD });
      }
      // A didgeridoo's toot only where the band is busy around it (lofi-straya.ts gateToots).
      if (straya || cameo || arnhem) gateToots(notes, part.section, part.layers, straya && bassV === 'didgeridoo' ? DIDGE_AND_DRONE : DIDGE_ONLY);
      notes.sort((a, b) => a.beat - b.beat);
      const barVoices = traded || overNotes.length ? { ...voices, ...(traded ? { bass: traded.bass } : {}), ...(overNotes.length ? { over: 'croak' as const } : {}) } : voices;
      bars.push({ tune: info, index, section: part.section, layers: part.layers, chord: chord.name, tones: chord.tones, notes, open, level, ...(barVoices ? { voices: barVoices } : {}) });
    }
  }
  // K-pop's last chorus goes up a key (a semitone, now and then a whole tone), and the ending follows.
  if (mood === 'kpop') {
    let start = bars.map(b => b.section).lastIndexOf('drop');
    while (start > 0 && bars[start - 1]!.section === 'drop') start--;
    const by = chance(0.35) ? 2 : 1;
    const range: Partial<Record<LofiVoice, readonly [number, number]>> = { keys: [52, 76], lead: [64, 84], bass: [28, 64], soar: [40, 60] };
    for (let n = Math.max(0, start); n < bars.length; n++) {
      const b = bars[n]!;
      bars[n] = {
        ...b,
        chord: transposeChordName(b.chord, by),
        tones: b.tones.map(pc => (pc + by) % 12),
        notes: b.notes.map(nt => {
          const r = range[nt.voice];
          if (!r) return nt;
          let midi = nt.midi + by;
          while (midi > r[1]) midi -= 12;
          return { ...nt, midi };
        }),
      };
    }
  }
  bars.push({ tune: info, index, section: 'rest', layers: [], chord: '', tones: [], notes: [], open: 0.3, level: 0 });
  return bars;
}

// ── the electric guitar's parts ────────────────────────────────────────────

/** How an electric guitar's chord is played, in its notes' `mod`: see LofiNote. The performer adds the fret, times ELECTRIC_FRET. */
export const ELECTRIC_UP = 1, ELECTRIC_CHOKE = 2, ELECTRIC_DEAD = 4, ELECTRIC_PALM = 8, ELECTRIC_SLIDE = 16, ELECTRIC_PICK = 32, ELECTRIC_FRET = 64;
/** Funk's two bars of chicken scratch: the sixteenths where the chord rings out (choked short); every other sixteenth is a muted scratch or a miss. */
const SCRATCH_CHANKS: ReadonlyArray<readonly number[]> = [[0, 3, 6, 10, 13], [2, 6, 7, 10, 14], [0, 6, 9, 12, 14], [3, 6, 10, 11, 14]];
/** City pop's cutting: the offbeats choked short, one pushed a sixteenth. */
const CUTS: ReadonlyArray<readonly number[]> = [[2, 6, 10, 14], [2, 7, 10, 14], [2, 6, 11, 14], [3, 6, 10, 14]];

/**
 * The electric guitar's part for a bar, by style:
 * - ska: the skank, a short upstroke chord on every offbeat, choked as the fretting hand
 *   lets go;
 * - reggae: the chop on two and four (the one drop's tempo is half ska's), shorter still,
 *   on the top three strings; a chorus sometimes doubles the four;
 * - funk: the chicken scratch, sixteenths strummed all bar with the strings muted (a
 *   scratch) and the chord let ring and choked on two bars of syncopated chanks; at the
 *   end of a phrase (the second bar of two, more often the fourth of four) the back half
 *   of the bar is a lick instead (funkLick);
 * - city pop's chorus: the offbeats cut short, a muted scratch now and then between;
 * - every quiet part, and rock's clean intro and breakdown: the chord held and picked
 *   string by string, each string left to ring, as a guitarist plays it: written as one
 *   held chord for the performer to finger and pick (lib/lofi-perform.ts), not as a
 *   keyboard's arpeggio up and down the chord's tones.
 * The voicing's top three or four notes make a funk or a skank chord; the performer
 * fingers and strums them.
 */
function electricBar(mood: DanceMood, section: LofiSection, build: boolean, lastOfBuild: boolean, voicing: readonly number[], harmony: Chord, inPart: number, sb: (step: number) => number, rng: () => number): LofiNote[] {
  const out: LofiNote[] = [];
  const chord = (step: number, dur: number, vel: number, mod: number, tones: readonly number[] = voicing): void => {
    if (lastOfBuild && step >= 14) return;
    for (const p of tones) out.push({ voice: 'keys', midi: p, beat: sb(step), dur, vel: clamp01(vel + (rng() - 0.5) * 0.06), mod });
  };
  if (mood === 'ska') {
    for (const s of [2, 6, 10, 14]) chord(s, 0.3, build ? 0.6 : 0.58, ELECTRIC_UP | ELECTRIC_CHOKE);
    return out;
  }
  if (mood === 'reggae') {
    // Over a one drop at half ska's tempo, the chop is on two and four, down on the top
    // strings and stopped at once; a chorus sometimes doubles the four with an upstroke a
    // sixteenth after the four.
    const top = voicing.slice(-3);
    for (const s of [4, 12]) chord(s, 0.15, build ? 0.6 : 0.58, ELECTRIC_CHOKE, top);
    if (section === 'drop' && rng() < 0.35) chord(13, 0.1, 0.45, ELECTRIC_UP | ELECTRIC_CHOKE, top);
    return out;
  }
  const quiet = section === 'intro' || section === 'outro' || section === 'break';
  if (mood === 'funk' && !quiet) {
    const top = voicing.slice(-3);
    const chanks = SCRATCH_CHANKS[Math.floor(rng() * SCRATCH_CHANKS.length)]!;
    // The end of a phrase: the fourth bar of four nearly always, the second of two often.
    const lick = !lastOfBuild && (inPart % 4 === 3 ? rng() < 0.85 : inPart % 2 === 1 && rng() < 0.45);
    for (let s = 0; s < (lick ? 8 : 16); s++) {
      if (chanks.includes(s)) chord(s, 0.18, s % 4 === 0 ? 0.68 : 0.62, ELECTRIC_CHOKE, top);
      else if (rng() < 0.75) chord(s, 0.06, s % 2 ? 0.34 : 0.42, ELECTRIC_DEAD, top);
    }
    if (lick) out.push(...funkLick(harmony, sb, rng));
    return out;
  }
  if (section === 'drop') {
    const top = voicing.slice(-4);
    const cuts = CUTS[Math.floor(rng() * CUTS.length)]!;
    for (const s of cuts) chord(s, 0.22, 0.55, ELECTRIC_CHOKE, top);
    for (const s of [5, 13]) if (rng() < 0.4) chord(s, 0.06, 0.32, ELECTRIC_DEAD, top);
    return out;
  }
  // The chord held and picked: one chord the length of the bar, for the performer to finger and pick.
  chord(0, lastOfBuild ? 3.5 : 4, 0.5, ELECTRIC_PICK);
  return out;
}

/**
 * A funk guitarist's lick for the back half of a bar (sixteenths 8 to 15), one of three:
 * - a double-stop (the chord's third and its seventh or fifth, high on the neck) slid into
 *   from a fret below, choked, and answered a little later;
 * - a run through the chord's own tones, up or down, slid into its first note (the slide
 *   is the chromatic approach), a muted ghost note in it, ending on the root or the fifth;
 * - octaves: the root doubled twelve semitones up, syncopated and choked.
 * Each note is short and stopped, so the lick snaps against the scratch around it, and
 * every note stays a chord tone inside the keys' range (KEYS_LO to KEYS_HI).
 */
function funkLick(harmony: Chord, sb: (step: number) => number, rng: () => number): LofiNote[] {
  const out: LofiNote[] = [];
  const note = (step: number, midi: number, dur: number, vel: number, mod: number): void => {
    out.push({ voice: 'keys', midi, beat: sb(step), dur, vel: clamp01(vel + (rng() - 0.5) * 0.06), mod });
  };
  const root = harmony.root;
  const kind = rng();
  if (kind < 0.34) {
    const third = harmony.tones[1] ?? (root + 4) % 12;
    const top = harmony.tones[3] ?? harmony.tones[2] ?? (root + 7) % 12;
    const low = placeIn(third, 60, 67), high = Math.min(KEYS_HI, placeIn(top, low + 3, low + 9));
    const at = rng() < 0.5 ? 10 : 8;
    for (const p of [low, high]) note(at, p, 0.4, 0.72, ELECTRIC_SLIDE | ELECTRIC_CHOKE);
    for (const p of [low, high]) note(at + 3, p, 0.16, 0.6, ELECTRIC_CHOKE);
    if (at === 8) for (const p of [low, high]) note(14, p, 0.2, 0.64, ELECTRIC_CHOKE);
    return out;
  }
  if (kind < 0.72) {
    const base = placeIn(root, 55, 64);
    const ladder: number[] = [];
    for (let p = base; p <= Math.min(KEYS_HI, base + 14); p++) if (harmony.tones.includes(p % 12)) ladder.push(p);
    const rhythm = FUNK_RUNS[Math.floor(rng() * FUNK_RUNS.length)]!;
    const down = rng() < 0.5;
    let at = down ? ladder.length - 1 - Math.floor(rng() * 2) : Math.floor(rng() * 2);
    const ghost = 1 + Math.floor(rng() * (rhythm.length - 2));
    rhythm.forEach((step, k) => {
      const last = k === rhythm.length - 1;
      const pitch = last ? placeIn(rng() < 0.6 ? root : harmony.tones[2] ?? root, ladder[0]!, ladder[0]! + 11) : ladder[Math.max(0, Math.min(ladder.length - 1, at))]!;
      if (k === ghost) note(step, pitch, 0.08, 0.4, ELECTRIC_DEAD);
      else note(step, pitch, last ? 0.5 : 0.22, k === 0 ? 0.74 : 0.66, (k === 0 ? ELECTRIC_SLIDE : 0) | ELECTRIC_CHOKE);
      at += down ? -1 : 1;
    });
    return out;
  }
  const r = placeIn(root, 52, 63);
  const steps = rng() < 0.5 ? [8, 11, 14] : [10, 12, 15];
  steps.forEach((step, k) => { for (const p of [r, r + 12]) note(step, p, 0.2, k === 0 ? 0.72 : 0.64, (k === 0 ? ELECTRIC_SLIDE : 0) | ELECTRIC_CHOKE); });
  return out;
}
/** The rhythms of a funk run, in sixteenths of the bar's back half. */
const FUNK_RUNS: ReadonlyArray<readonly number[]> = [[8, 10, 11, 13, 14], [9, 10, 12, 14, 15], [8, 9, 11, 12, 14], [10, 11, 13, 14, 15]];

// ── surf's guitars ──────────────────────────────────────────────────────────────

/** A surf lead note's playing, in its `mod` (the lead guitarist adds the fret, times ELECTRIC_FRET): tremolo-picked, a glissando down the neck from it, or shaken with the tremolo arm. */
export const SURF_TREMOLO = 4, SURF_GLISS = 8, SURF_ARM = 16;

/** The pieces Noosacore's composer (lofi-noosa.ts) shares with the dance genres. */
const NOOSA_KIT: NoosaKit = {
  chord: BOTANICA_KIT.chord, voicing: BOTANICA_KIT.voicing,
  style: (rng, fixed) => drawDanceStyle(rng, 'noosa', fixed),
  softKeys: DANCE.noosa.softKeys, names: NAMES,
  surf: { tremolo: SURF_TREMOLO, gliss: SURF_GLISS, arm: SURF_ARM },
  perc: kind => LOFI_PERCUSSION.indexOf(kind),
};

/** A surf tune's own choices (see surfOf); `r` goes on to draw the bars' small choices. */
interface SurfPlan { r: () => number; phrygian: boolean; tomBeat: boolean; gliss: readonly [boolean, boolean]; verseTremolo: number; double: boolean; rhythm: number }

/**
 * Surf's own draws, from a stream of their own so no other style's tune moves: whether a
 * minor tune is in the Phrygian dominant, whether the drummer rides the floor tom through the
 * choruses, whether the lead slides down the neck into the first and the last chorus, how
 * many of a verse's held notes it tremolo-picks, whether the first chorus doubles the tune
 * an octave down, and the rhythm guitar's chorus figure.
 */
function surfOf(seed: number, minor: boolean): SurfPlan {
  const r = mulberry32(seed >>> 0);
  const phrygian = r() < 0.45;
  const tomBeat = r() < 0.5;
  const gliss = [r() < 0.7, r() < 0.5] as const;
  const verseTremolo = 0.3 + r() * 0.4;
  const double = r() < 0.3;
  const rhythm = Math.floor(r() * SURF_CHORUS.length);
  return { r, phrygian: minor && phrygian, tomBeat, gliss, verseTremolo, double, rhythm };
}

/**
 * Surf's lead, played as a surf guitarist plays a tune: a held note is tremolo-picked, every
 * one of an eighth or more in a chorus and the solo, some of a dotted eighth or more in a
 * verse; the long note that ends a four-bar phrase is shaken with the tremolo arm; and in
 * most tunes the last bar of a pre-chorus stops at the half bar for a glissando, the pick
 * sliding down the neck from high up into the chorus.
 */
function surfLead(line: Array<{ step: number; note: LofiNote }>, plan: SurfPlan, at: { section: LofiSection; i: number; lastOfBuild: boolean; buildNo: number; root: number; sb: (step: number) => number }): void {
  for (const l of line) {
    const n = l.note;
    const picked = at.section === 'verse' ? n.dur >= 0.75 && plan.r() < plan.verseTremolo : n.dur >= 0.5;
    const arm = at.i % 4 === 3 && n.dur >= 1 && n.beat + n.dur >= 3;
    const mod = (picked ? SURF_TREMOLO : 0) | (arm ? SURF_ARM : 0);
    if (mod) l.note = { ...n, mod };
  }
  if (at.lastOfBuild && plan.gliss[Math.min(1, at.buildNo)]) {
    for (let k = line.length - 1; k >= 0; k--) if (line[k]!.step >= 8) line.splice(k, 1);
    line.push({ step: 8, note: { voice: 'lead', midi: placeIn(at.root, 72, 83), beat: at.sb(8), dur: 1.85, vel: 0.72, mod: SURF_GLISS } });
  }
}

/** The surf rhythm guitar's chorus figures, [sixteenth, length in sixteenths, ELECTRIC_* flags]: a tune keeps one. */
const SURF_CHORUS: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[0, 6, 0], [6, 2, ELECTRIC_CHOKE], [8, 4, 0], [12, 2, ELECTRIC_PALM], [14, 2, ELECTRIC_PALM]],
  [[0, 2, ELECTRIC_PALM], [2, 2, ELECTRIC_PALM], [4, 3, ELECTRIC_CHOKE], [8, 2, ELECTRIC_PALM], [10, 2, ELECTRIC_PALM], [12, 3, ELECTRIC_CHOKE]],
  [[0, 3, 0], [3, 3, ELECTRIC_CHOKE], [6, 2, ELECTRIC_CHOKE], [8, 8, 0]],
];

/**
 * The surf rhythm guitar's part for a bar, as strokes the performer fingers and strums: in a
 * chorus the tune's figure, chords let ring or choked between palm-muted eighths; in a verse
 * palm-muted eighths with the backbeat let ring a moment and choked; in the pre-chorus a
 * downstroke on every beat, louder bar by bar, stopping at the half bar of the last for the
 * fill and the lead's slide; under the solo the chord on the one and the and of two; in the
 * intro and the ending a chord let ring.
 */
function surfRhythm(section: LofiSection, build: boolean, lastOfBuild: boolean, voicing: readonly number[], i: number, bars: number, rhythm: number, sb: (step: number) => number): LofiNote[] {
  const out: LofiNote[] = [];
  const chord = (step: number, len: number, vel: number, mod: number): void => {
    if (lastOfBuild && step >= 8) return;
    for (const p of voicing) out.push({ voice: 'keys', midi: p, beat: sb(step), dur: Math.max(0.1, len / 4 - 0.03), vel, ...(mod ? { mod } : {}) });
  };
  if (section === 'drop') for (const [st, len, f] of SURF_CHORUS[rhythm % SURF_CHORUS.length]!) chord(st, len, f === ELECTRIC_PALM ? 0.5 : 0.64, f);
  else if (section === 'verse') for (let st = 0; st < 16; st += 2) chord(st, 2, st === 4 || st === 12 ? 0.6 : 0.46, st === 4 || st === 12 ? ELECTRIC_CHOKE : ELECTRIC_PALM);
  else if (build) for (const st of [0, 4, 8, 12]) chord(st, 4, 0.5 + (i / Math.max(1, bars)) * 0.18, 0);
  else if (section === 'break') { chord(0, 6, 0.56, 0); chord(6, 2, 0.5, ELECTRIC_CHOKE); }
  else chord(0, 16, 0.55, 0);
  return out;
}

// ── yacht rock ───────────────────────────────────────────────────────────────

/** A yacht rock tune's own choices (see yachtOf); `r` goes on to draw the bars' small choices. */
interface YachtPlan { r: () => number; halfTime: boolean; kick: readonly number[]; comp: number; fills: number; stringsSolo: boolean }

/** The kick under a half-time shuffle (the backbeat on three) and under a shuffle with its backbeat on two and four (sixteenths). */
const YACHT_KICKS_HALF: ReadonlyArray<readonly number[]> = [[0, 10], [0, 7, 10], [0, 11, 14], [0, 3, 10]];
const YACHT_KICKS_BACK: ReadonlyArray<readonly number[]> = [[0, 8, 10], [0, 6, 8], [0, 8, 11]];
/** The keys' comping through a chorus, [sixteenth, length in sixteenths]: a tune keeps one. */
const YACHT_COMP: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0, 6], [6, 2], [10, 6]],
  [[0, 3], [3, 5], [10, 4], [14, 2]],
  [[2, 4], [6, 4], [12, 4]],
];

/**
 * Yacht rock's own draws, from a stream of their own so no other style's tune moves: a
 * half-time shuffle (the backbeat on three) in most tunes, the rest with the backbeat on two
 * and four; the kick's figure; the keys' comping; how often the guitar answers a phrase;
 * and whether a string section holds the chords under the solo.
 */
function yachtOf(seed: number): YachtPlan {
  const r = mulberry32(seed >>> 0);
  const halfTime = r() < 0.7;
  const kicks = halfTime ? YACHT_KICKS_HALF : YACHT_KICKS_BACK;
  const kick = kicks[Math.floor(r() * kicks.length)]!;
  const comp = Math.floor(r() * YACHT_COMP.length);
  const fills = 0.55 + r() * 0.35;
  const stringsSolo = r() < 0.4;
  return { r, halfTime, kick, comp, fills, stringsSolo };
}

/**
 * The keys' part for a bar of yacht rock: in a chorus the tune's comping on the shuffle; in a
 * verse the chord held and touched again on the swung sixteenth before three; under the solo
 * the chord on the one and the and of three; in the pre-chorus a chord on every beat, louder
 * bar by bar, stopping for the fill; in the intro and the ending a chord held.
 */
function yachtComp(section: LofiSection, build: boolean, lastOfBuild: boolean, voicing: readonly number[], i: number, bars: number, comp: number, sb: (step: number) => number): LofiNote[] {
  const out: LofiNote[] = [];
  const chord = (step: number, len: number, vel: number): void => {
    if (lastOfBuild && step >= 12) return;
    for (const p of voicing) out.push({ voice: 'keys', midi: p, beat: sb(step), dur: Math.max(0.1, len / 4 - 0.05), vel });
  };
  if (section === 'drop') for (const [st, len] of YACHT_COMP[comp % YACHT_COMP.length]!) chord(st, len, st === 0 ? 0.56 : 0.5);
  else if (section === 'verse') { chord(0, 7, 0.52); chord(7, 9, 0.42); }
  else if (section === 'break') { chord(0, 6, 0.44); chord(10, 6, 0.4); }
  else if (build) for (const st of [0, 4, 8, 12]) chord(st, 4, 0.44 + (i / Math.max(1, bars)) * 0.14);
  else chord(0, 16, 0.5);
  return out;
}

/**
 * Yacht rock's drums for a bar: a polished, tight kit. The hats on every shuffled sixteenth,
 * leaning on the eighths; the backbeat on three (a half-time shuffle) or on two and four, with
 * ghost notes on the snare between; the tune's kick; a short fill on the snare and the toms
 * into a chorus, a lighter turn at a section's end, and a crash as a chorus opens.
 */
function yachtDrums(plan: YachtPlan, at: { section: LofiSection; layers: readonly LofiLayer[]; i: number; bars: number; lastOfBuild: boolean; dropStart: boolean }, sb: (step: number) => number): LofiNote[] {
  const { section, layers, i, bars, lastOfBuild, dropStart } = at;
  const r = plan.r;
  const out: LofiNote[] = [];
  const has = (l: LofiLayer): boolean => layers.includes(l);
  const hit = (voice: LofiVoice, beat: number, vel: number, midi = 0): void => { out.push({ voice, midi, dur: 0, beat, vel: clamp01(vel) }); };
  const soft = section === 'intro' || section === 'break' || section === 'outro';
  if (has('kick')) for (const st of plan.kick) if (!(lastOfBuild && st >= 12)) hit('kick', sb(st), st === 0 ? 0.85 : 0.68);
  if (has('snare')) {
    for (const st of plan.halfTime ? [8] : [4, 12]) if (!(lastOfBuild && st >= 12)) hit('snare', st / 4, soft ? 0.7 : 0.88);
    for (const st of [3, 5, 7, 11, 13, 15]) if (!(lastOfBuild && st >= 8) && r() < (plan.halfTime ? 0.45 : 0.3)) hit('snare', sb(st), 0.14 + r() * 0.1);
  }
  if (has('hats')) {
    for (let st = 0; st < 16; st++) {
      if (lastOfBuild && st >= 12) break;
      if (st === 14 && i % 4 === 3 && section === 'drop' && r() < 0.5) { hit('openHat', sb(st), 0.36); continue; }
      hit('hat', sb(st), (st % 4 === 0 ? 0.44 : st % 2 === 0 ? 0.36 : 0.2) * (soft ? 0.8 : 1));
    }
  }
  if (lastOfBuild && has('snare')) {
    for (const [st, vel, tom] of [[12, 0.5, 0], [13, 0.55, 50], [14, 0.6, 45], [15, 0.65, 41]] as const) hit(tom ? 'tom' : 'snare', sb(st), vel, tom);
  } else if (i === bars - 1 && has('snare') && section !== 'intro' && section !== 'outro' && r() < 0.6) {
    hit('snare', sb(14), 0.4);
    hit('snare', sb(15), 0.48);
  }
  if (dropStart && has('fx')) hit('crash', 0, 0.7);
  return out;
}

/** The chorused guitar's fills, [sixteenth from the fill's start, length in sixteenths, steps along the scale from the note before, a sixth under it too]. */
const YACHT_FILLS: ReadonlyArray<ReadonlyArray<readonly [number, number, number, boolean]>> = [
  [[0, 1, 0, false], [1, 1, -1, false], [2, 2, -1, false], [4, 2, -1, true]],
  [[0, 2, 0, true], [2, 2, -1, true], [4, 4, -1, true]],
  [[0, 1, -2, false], [1, 1, 1, false], [2, 1, 1, false], [3, 3, 1, false]],
  [[0, 2, 0, false], [3, 1, 1, false], [4, 2, -2, false], [6, 2, -1, true]],
];

/**
 * A fill on the chorused guitar answering the tune, from sixteenth `start` to the bar's end:
 * a short run or a few sixths in the tune's scale, from a tone of the chord the bar turns to,
 * landing on one of its tones.
 */
function yachtFill(tones: readonly number[], scale: number[], start: number, r: () => number, sb: (step: number) => number): LofiNote[] {
  const shape = YACHT_FILLS[Math.floor(r() * YACHT_FILLS.length)]!;
  const out: LofiNote[] = [];
  let p = nearestTone(70 + Math.floor(r() * 6), [...tones]);
  shape.forEach(([at, len, move, sixth], n) => {
    const step = start + at;
    if (step > 15) return;
    p = stepScale(p, move, scale);
    if (n === shape.length - 1 || step + len >= 16) p = nearestTone(p, [...tones]);
    while (p < 69) p += 12;
    while (p > 84) p -= 12;
    const dur = (Math.min(len, 16 - step) / 4) * 0.9;
    out.push({ voice: 'fill', midi: p, beat: sb(step), dur, vel: clamp01(0.48 + r() * 0.08) });
    if (sixth) {
      const low = stepScale(p, -5, scale);
      if (low >= 64) out.push({ voice: 'fill', midi: low, beat: sb(step), dur, vel: 0.42 });
    }
  });
  return out;
}

// ── the world styles ──────────────────────────────────────────────────────

/** The world styles' strings and bars, played by worldKeys rather than as chords. */
const WORLD_KEYS = new Set<LofiStyle['keys']>(['tar', 'santur', 'zheng', 'koto', 'shamisen', 'kora', 'balafon']);
/** The styles whose hand drums replace the kit (see worldKit). */
const WORLD_KITS = new Set<DanceMood>(['persian', 'guzheng', 'koto', 'kora']);

/** A chord's tones laid out as an instrument's strings: the root low, the chord's other tones over the root, the octave, all within the keys' range. */
function stringsOf(c: Chord): number[] {
  const low = placeIn(c.root, KEYS_LO, KEYS_LO + 11);
  const up = c.tones.slice(1).map(pc => placeIn(pc, low + 1, low + 12));
  const all = [low, ...up, low + 12, ...up.map(p => p + 12)].filter(p => p <= KEYS_HI);
  return [...new Set(all)].sort((a, b) => a - b);
}

/**
 * How each world instrument accompanies, in the chord's tones only: the tar strums the
 * drone in six-eight (a riz of strokes through a pre-chorus); the santur opens each bar on
 * a tremolo and runs in triplets; the guzheng flows up and down in eighths and sweeps a
 * glissando to end a phrase; the koto plays its octaves and fifths in a slow pattern; the
 * shamisen drives eighths; the kora plays its kumbengo, a two-bar ostinato in twelve-eight;
 * the balafon interlocks. The quiet sections play less, and a pre-chorus's last half beat
 * is left for the breath.
 */
function worldKeys(kind: LofiStyle['keys'], c: Chord, i: number, section: LofiSection, build: boolean, lastOfBuild: boolean, swing8: number): LofiNote[] {
  const s = stringsOf(c);
  const out: LofiNote[] = [];
  const quiet = section === 'intro' || section === 'outro' || section === 'break';
  const at = (n: number): number => s[Math.max(0, Math.min(s.length - 1, n))]!;
  const add = (midi: number, beat: number, dur: number, vel: number): void => {
    if (lastOfBuild && beat >= 3.5) return;
    out.push({ voice: 'keys', midi, beat, dur, vel: clamp01(vel) });
  };
  const strum = (beat: number, up: boolean, vel: number, dur: number): void => {
    const order = up ? [...s].reverse() : s;
    order.slice(0, 4).forEach((p, n) => { add(p, beat + n * 0.02, dur, vel - n * 0.02); });
  };
  const eighth = (n: number): number => n / 2 + (n % 2 ? swing8 - 0.5 : 0);
  switch (kind) {
    case 'tar':
      if (build) { for (let t = 0; t < 12; t++) strum(t / 3, t % 2 === 1, 0.32 + ((i * 12 + t) / 48) * 0.3, 0.3); }
      else if (quiet) { for (const b of [0, 2]) strum(b, false, 0.5, 1.8); }
      else for (const h of [0, 2]) { strum(h, false, 0.6, 0.6); strum(h + 2 / 3, true, 0.42, 0.3); strum(h + 1, false, 0.52, 0.6); strum(h + 5 / 3, true, 0.42, 0.3); }
      break;
    case 'santur':
      for (let n = 0; n < 6; n++) add(at(n % 2 ? s.length - 1 : 0), n / 6, 0.2, quiet ? 0.36 : 0.46);
      if (!quiet || i % 2 === 0) for (let t = 3; t < 12; t++) add(at([0, 1, 2, 3, 2, 1][t % 6]!), t / 3, 0.5, t % 3 === 0 ? 0.48 : 0.38);
      break;
    case 'zheng': {
      const up = [...s, ...[...s].reverse().slice(1, -1)];
      const every = quiet ? 2 : 1;
      for (let n = 0; n < 8; n += every) add(up[(n + i * 3) % up.length]!, eighth(n), 1.1, n % 4 === 0 ? 0.5 : 0.4);
      if (i % 4 === 3 && !quiet) s.forEach((p, n) => { add(p, 3 + (n / s.length) * 0.7, 0.8, 0.35 + n * 0.03); });
      break;
    }
    case 'koto':
      for (const [b, n, v] of (quiet ? [[0, 0, 0.5], [2, 1, 0.42]] : [[0, 0, 0.55], [0.5, 1, 0.4], [1, 2, 0.45], [2, 0, 0.5], [2.5, 1, 0.4], [3, 2, 0.45], [3.5, 3, 0.36]]) as ReadonlyArray<readonly [number, number, number]>) {
        add(at(n), b, 1.2, v);
        if (n === 0) add(at(0) + 12 <= KEYS_HI ? at(0) + 12 : at(s.length - 1), b, 1.2, v - 0.1);
      }
      break;
    case 'shamisen':
      for (let n = 0; n < 8; n += quiet ? 4 : section === 'verse' ? 2 : 1) add(at([0, 2, 1, 2, 0, 2, 1, 3][n]!), eighth(n), 0.4, n % 2 ? 0.42 : 0.55);
      break;
    case 'kora': {
      // The kumbengo: the thumbs on the low strings at the beat, the fingers above them.
      const cycle = i % 2 === 0 ? [0, 3, 2, 3, 1, 3, 0, 3, 2, 4, 1, 3] : [0, 2, 3, 2, 1, 3, 0, 2, 4, 2, 1, 2];
      for (let t = 0; t < 12; t++) {
        if (quiet && t % 3 === 1) continue;
        add(at(cycle[t]!), t / 3, 0.45, t % 3 === 0 ? 0.5 : 0.38);
      }
      break;
    }
    case 'balafon':
      for (let t = 0; t < 12; t += quiet ? 3 : 1) add(at([0, 2, 1, 3][t % 4]!), t / 3, 0.3, t % 3 === 0 ? 0.5 : 0.36);
      break;
    default:
      break;
  }
  return out;
}

/**
 * The world styles' hand drums, written in place of the kit. Persian: the tombak's tom and
 * bak in six-eight with the daf's boom and rings, finger rolls to turn a phrase. Guzheng:
 * the tanggu's big drum, a woodblock on the beat, a gong to open a chorus. Koto: the
 * taiko's don and ka, the kotsuzumi's calls, a roll of dons to end a phrase. Kora: the
 * djembe's bass, tones and slaps over the dunun and its bell, a shekere's beads. A
 * pre-chorus rolls, louder all the way, and leaves the last half beat for the breath.
 */
function worldKit(mood: DanceMood, section: LofiSection, layers: readonly LofiLayer[], i: number, bars: number, first: boolean, build: boolean, lastOfBuild: boolean, sb: (step: number) => number): LofiNote[] {
  const out: LofiNote[] = [];
  const has = (l: LofiLayer): boolean => layers.includes(l);
  const hit = (kind: Percussion, stroke: number, beat: number, vel: number): void => {
    if (lastOfBuild && beat >= 3.5) return;
    out.push({ voice: 'perc', midi: stroke, dur: 0, beat, vel: clamp01(vel), mod: LOFI_PERCUSSION.indexOf(kind) });
  };
  const busy = section === 'drop';
  const turn = i % 4 === 3 && (section === 'drop' || section === 'verse');
  const progress = (t: number): number => (i + t) / Math.max(1, bars);
  if (mood === 'persian') {
    if (build) {
      for (let t = 0; t < 12; t++) hit('tombak', t % 6 === 0 ? 1 : 4, t / 3, 0.35 + progress(t / 12) * 0.5);
      return out;
    }
    for (const h of [0, 6]) {
      if (has('kick')) { hit('tombak', 1, h / 3, 0.85); hit('tombak', 1, (h + 3) / 3, 0.7); }
      if (has('snare')) {
        hit('tombak', 2, (h + 2) / 3, 0.6); hit('tombak', 2, (h + 4) / 3, 0.55);
        if (busy) { hit('tombak', 4, (h + 1) / 3, 0.3); hit('tombak', 2, (h + 5) / 3, 0.4); }
      }
      if (has('hats')) { hit('daf', 1, h / 3, busy ? 0.7 : 0.5); hit('daf', 3, (h + 3) / 3, 0.4); }
    }
    if (turn && has('snare')) { for (let t = 9; t < 12; t++) hit('tombak', 4, t / 3 + 1 / 6, 0.45); hit('tombak', 3, 11 / 3, 0.6); }
    if (first && i === 0 && busy) hit('daf', 2, 0, 0.9);
    return out;
  }
  if (mood === 'guzheng') {
    if (build) {
      const every = i < bars - 1 ? 2 : 1;
      for (let st = 0; st < 16; st += every) hit('tanggu', 1, st / 4, 0.35 + progress(st / 16) * 0.5);
      return out;
    }
    if (has('kick')) { hit('tanggu', 1, 0, 0.8); if (busy) hit('tanggu', 1, sb(10), 0.55); }
    if (has('snare')) { hit('woodblock', 1, 1, 0.5); hit('woodblock', 1, 3, 0.5); if (busy) hit('woodblock', 2, sb(14), 0.4); }
    if (has('hats')) { hit('woodblock', 2, 0, 0.3); hit('woodblock', 2, 2, 0.3); }
    if ((busy && i % 4 === 0) || (first && i === 0 && section === 'break')) hit('gong', 1, 0, busy ? 0.6 : 0.4);
    if (turn && has('kick')) for (const st of [12, 13, 14, 15]) hit('tanggu', st === 15 ? 2 : 1, st / 4, 0.5 + (st - 12) * 0.08);
    return out;
  }
  if (mood === 'koto') {
    if (build) {
      const every = i < bars / 2 ? 4 : i < bars - 1 ? 2 : 1;
      for (let st = 0; st < 16; st += every) hit('taiko', 1, st / 4, 0.4 + progress(st / 16) * 0.5);
      for (const st of [6, 14]) hit('taiko', 2, st / 4, 0.4);
      return out;
    }
    if (has('kick')) { hit('taiko', 1, 0, 0.9); if (busy) { hit('taiko', 1, sb(6), 0.6); hit('taiko', 1, 2, 0.75); } }
    if (has('snare')) { hit('taiko', 2, 1, 0.5); hit('taiko', 2, 3, 0.5); if (busy) { hit('taiko', 2, sb(13), 0.35); hit('taiko', 2, sb(14), 0.4); } }
    if (has('hats')) { hit('kotsuzumi', busy ? 3 : 1, 2, 0.5); hit('kotsuzumi', 2, sb(14), 0.4); }
    if (turn && has('kick')) for (const [st, v] of [[12, 0.6], [13, 0.7], [14, 0.85]] as const) hit('taiko', 1, st / 4, v);
    return out;
  }
  // Kora: twelve-eight, the djembe over the dunun and the shekere.
  if (build) {
    for (let t = 0; t < 12; t++) hit('djembe', t % 6 === 0 ? 1 : 3, t / 3, 0.35 + progress(t / 12) * 0.5);
    return out;
  }
  if (has('kick')) for (const [t, stroke] of [[0, 1], [3, 2], [6, 1], [9, 2]] as const) hit('dunun', stroke, t / 3, stroke === 1 ? 0.75 : 0.5);
  if (has('snare')) {
    for (const [t, stroke] of [[0, 1], [2, 2], [3, 2], [5, 3], [6, 1], [8, 2], [9, 2], [11, 3]] as const) hit('djembe', stroke, t / 3, stroke === 3 ? 0.55 : 0.5);
    if (busy) hit('djembe', 3, 10 / 3, 0.4);
  }
  if (has('hats')) for (let t = 0; t < 12; t++) hit('shekere', busy && t === 0 ? 2 : 1, t / 3, t % 3 === 0 ? 0.4 : 0.22);
  if (turn && has('snare')) for (const [t, v] of [[9, 0.5], [10, 0.6], [11, 0.75]] as const) hit('djembe', 3, t / 3, v);
  return out;
}

// ── melody helpers ────────────────────────────────────────────────────────

/**
 * A banjo lead: the melody's notes where they fall, with the chord picked around them in
 * sixteenths, a forward roll (thumb, index, middle), and the high fifth string (the key's
 * fifth) ringing between. A strong beat with no melody note takes the nearest chord tone.
 */
function banjoRoll(line: ReadonlyArray<{ step: number; note: LofiNote }>, tones: readonly number[], key: number, stopAt: number, sb: (step: number) => number): LofiNote[] {
  const strings = [...new Set(tones.map(pc => placeIn(pc, 67, 78)))].sort((a, b) => a - b);
  const drone = placeIn((key + 7) % 12, 74, 84);
  const byStep = new Map(line.map(l => [l.step, l.note]));
  const finger = [0, 1, 2, 0, 1, 2, 0, 2];
  let melody = line[0]?.note.midi ?? strings[0]!;
  const out: LofiNote[] = [];
  for (let s = 0; s < stopAt; s++) {
    const m = byStep.get(s);
    if (m) { out.push({ ...m, dur: Math.max(m.dur, 0.5), vel: clamp01(m.vel + 0.06) }); melody = m.midi; continue; }
    const f = finger[s % 8]!;
    const midi = s % 8 === 0 ? nearestTone(melody, [...tones]) : f === 0 ? melody : f === 1 ? strings[1 % strings.length]! : drone;
    out.push({ voice: 'lead', midi: s % 8 === 0 ? clampLead(midi) : midi, beat: sb(s), dur: 0.5, vel: 0.36 });
  }
  return out;
}
const clampLead = (p: number): number => { let q = p; while (q < 64) q += 12; while (q > 84) q -= 12; return q; };

/**
 * A bar of percussion: the egg shaker's sixteenths, the tambourine on two and four with
 * its shake between, the congas' tumbao (a slap on two, the open tones on four), the
 * cowbell on the beat, and clapsticks on the beat, doubling in the second half of a phrase.
 */
function percussionBar(kind: Percussion, i: number, sb: (step: number) => number): LofiNote[] {
  const mod = LOFI_PERCUSSION.indexOf(kind);
  const hit = (step: number, vel: number, midi = 0): LofiNote => ({ voice: 'perc', midi, dur: 0, beat: sb(step), vel, mod });
  switch (kind) {
    case 'shaker': return Array.from({ length: 16 }, (_, s) => hit(s, s % 4 === 2 ? 0.42 : s % 2 ? 0.2 : 0.3));
    case 'tambourine': return [hit(4, 0.7), hit(12, 0.7), ...[2, 6, 10, 14].map(s => hit(s, 0.3))];
    case 'conga': return [hit(4, 0.65, 64), hit(7, 0.4, 60), hit(10, 0.45, 60), hit(12, 0.7, 55), hit(14, 0.65, 55)];
    case 'cowbell': return [0, 4, 8, 12].map(s => hit(s, s === 0 ? 0.6 : 0.45));
    case 'sticks': return (i % 4 >= 2 ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 4, 8, 12]).map(s => hit(s, s % 4 === 0 ? 0.6 : 0.42));
    default: return [];   // the world styles' percussion is written by their own kits (see worldKit)
  }
}

/** A chord's name moved `by` semitones: "F♯m7" up one is "Gm7". Also a key's name: "D Shur" up two is "E Shur". */
export function transposeChordName(name: string, by: number): string {
  // A slash chord's bass moves with it ("F/G" up two is "G/A"); a 6/9's nine is not a note.
  const slash = name.lastIndexOf('/');
  if (slash > 0 && /^[A-G]/.test(name.slice(slash + 1))) return `${transposeChordName(name.slice(0, slash), by)}/${transposeChordName(name.slice(slash + 1), by)}`;
  const root = [...NAMES].sort((x, y) => y.length - x.length).find(n => name.startsWith(n));
  return root ? NAMES[(NAMES.indexOf(root) + by + 12) % 12] + name.slice(root.length) : name;
}

/** A key's or a chord's root as a pitch class (0 is C): "E♭ minor" is 3, "F♯m7" is 6. */
export function rootPitchClass(name: string): number {
  const root = [...NAMES].sort((x, y) => y.length - x.length).find(n => name.startsWith(n));
  return root ? NAMES.indexOf(root) : 0;
}

/** What a section is called in a genre: a band's drop is its chorus, its break the solo. */
export function lofiSectionName(mood: LofiMood, section: LofiSection): string {
  if (mood === 'salsa') return salsaSectionName(section);
  if (mood === 'oompa') return oompaSectionName(section);
  if (mood === 'trailer') return trailerSectionName(section);
  if (isMeow(mood)) return lofiSectionName(MEOW_BASE[mood], section);
  if (isJingle(mood)) return lofiSectionName(JINGLE_BASE[mood], section);
  if (isPercussive(mood)) return lofiSectionName(PERCUSSIVE_BASE[mood], section);
  if (mood === 'mandopop' || mood === 'cpop') return cpopSectionName(mood, section);
  // Botanica's drop is a bloom, and its break a clearing, where the place comes forward and the time goes free.
  if (mood === 'botanica') return section === 'drop' ? 'bloom' : section === 'break' ? 'clearing' : section;
  if (mood === 'noosa') return noosaSectionName(section);
  if (!isDanceMood(mood) || !DANCE[mood].band) return section;
  if (section === 'drop') return 'chorus';
  if (section === 'break') return 'solo';
  if (section === 'build') return mood === 'jazz' || mood === 'swing' ? 'drum break' : 'pre-chorus';
  return section;
}

interface MotifNote { step: number; move: number; len: number }

/** A chord on a mode's degree: a drone (root and fifth) for a power mode, else the mode's own triad there. */
function modalStep(m: Mode, degree: number): Step {
  if (m.power) return [degree, 'five'];
  return [degree, m.scale.includes((degree + 4) % 12) ? 'maj' : 'min'];
}

/** Four chords for a modal genre: home, two of the mode's other degrees, home again (or the second pair turned round). */
function modalProgression(rng: () => number, m: Mode): Step[] {
  const others = m.degrees.filter(d => d !== 0);
  const a = others[Math.floor(rng() * others.length)] ?? 0;
  const b = others[Math.floor(rng() * others.length)] ?? 0;
  return (rng() < 0.5 ? [0, a, b, 0] : [0, a, 0, b]).map(d => modalStep(m, d));
}

/** A chopped melody's step: `by` places along the chord's tones (12 is an octave leap), or a passing note of the scale. */
interface ChopMove { by: number; passing: boolean }
/** A two-bar chopped melody: a rhythm for each bar and a move for each of its notes. */
interface ChopMelody { rhythm: readonly [ReadonlyArray<readonly [number, number]>, ReadonlyArray<readonly [number, number]>]; moves: readonly [ChopMove[], ChopMove[]] }
/** How a chop moves: often the same note again, a neighbour on the chord, and as often as a step, an octave leap. */
const CHOP_MOVES: Weights<number> = [[0, 26], [1, 18], [-1, 18], [2, 9], [-2, 8], [12, 11], [-12, 10]];

/** Sherbert's melody: two bars of chop rhythm and, for each note, how far it moves. */
function chopMelody(rng: () => number): ChopMelody {
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)] as T;
  const rhythm = [pick(CHOP_RHYTHMS), pick(CHOP_RHYTHMS)] as const;
  const moves = rhythm.map(r => r.map((): ChopMove => ({ by: weightedPick(rng, CHOP_MOVES), passing: rng() < 0.3 }))) as [ChopMove[], ChopMove[]];
  return { rhythm, moves };
}

/** The index of the pitch in `ladder` nearest to `p`. */
function nearestIndex(ladder: readonly number[], p: number): number {
  let best = 0;
  for (let n = 1; n < ladder.length; n++) if (Math.abs(ladder[n]! - p) < Math.abs(ladder[best]! - p)) best = n;
  return best;
}

/** A two-bar rhythm and contour: a few notes on the eighths, the odd sixteenth, rests between. */
function motif(rng: () => number, busy: number): [MotifNote[], MotifNote[]] {
  const bar = (answer: boolean): MotifNote[] => {
    const count = 2 + Math.floor(rng() * (2 + busy * 3));
    const steps = new Set<number>();
    while (steps.size < count) {
      const s = Math.floor(rng() * 8) * 2 + (rng() < 0.15 ? 1 : 0);
      if (s < (answer ? 12 : 16)) steps.add(s);
    }
    const sorted = [...steps].sort((a, b) => a - b);
    return sorted.map((step, n) => ({
      step,
      move: [-2, -1, -1, 0, 1, 1, 2][Math.floor(rng() * 7)]!,
      len: Math.min(8, ((sorted[n + 1] ?? 16) - step)) * (n === sorted.length - 1 ? 1 : 0.9),
    }));
  };
  return [bar(false), bar(true)];
}

/** Move `steps` places along the scale (pitch classes) from `from`. */
function stepScale(from: number, steps: number, scale: number[]): number {
  let p = from;
  const dir = Math.sign(steps);
  for (let n = 0; n < Math.abs(steps); n++) {
    do p += dir; while (!scale.includes(((p % 12) + 12) % 12));
  }
  if (steps === 0 && !scale.includes(((p % 12) + 12) % 12)) return stepScale(from, 1, scale);
  return p;
}

/** The nearest pitch to `p` whose class is one of `tones`. */
function nearestTone(p: number, tones: number[]): number {
  for (let d = 0; d <= 6; d++) {
    for (const q of [p - d, p + d]) if (tones.includes(((q % 12) + 12) % 12)) return q;
  }
  return p;
}

/** A pitch class placed between lo and hi. */
function placeIn(pc: number, lo: number, hi: number): number {
  let p = lo + ((pc - lo) % 12 + 12) % 12;
  if (p > hi) p -= 12;
  return p;
}

function clamp01(v: number): number { return Math.max(0.05, Math.min(1, v)); }
