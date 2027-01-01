// SPDX-License-Identifier: MPL-2.0
/**
 * The Lofi station: plays engine/src/lofi-compose.ts's endless stream of bars through the
 * instruments in ./lofi-voices.ts and a lofi signal chain, live or offline.
 *
 *   music (keys + lead, with a slow tremolo on the keys, and bass)
 *     → ducked a little under each kick
 *     → a record head's wow and flutter (a delay line whose time wobbles unevenly: a
 *       lopsided pull once per revolution, a slow random drift with the odd warped
 *       spot, and random flutter; the tone wanders with the drift too)
 *   drums, and a reverb send from the keys and lead
 *     → tone (a low-pass that the mood, the texture and each bar's "open" set)
 *     → gentle saturation → glue compression → volume
 *   texture: a record's crackle (stereo ticks and pops in dusty patches, and on some
 *   records a scratch once a revolution), the record's surface noise and, in the rainy
 *   mood, rain, joins after the tone filter so it stays crisp under the muffled music.
 *
 * Each tune's style (from the composer) picks its instruments and drum tuning, and as the
 * tune starts it sets how much wobble, room, tone and kick ducking the chain gives it,
 * and whether the music gets a sampler's grit. Three controls change the station while it
 * plays: mood (starts a new tune in that mood), drums on or off, and texture (clean to
 * dusty: more wobble, crackle, hiss, warmth and muffle). Skip starts a new tune.
 * Everything random is seeded from the tune, so renderLofi() gives the same bytes for
 * the same seed and settings every time.
 *
 * Scheduling is the usual look-ahead: a timer queues each bar's notes on the audio
 * clock a little ahead of time. A hidden tab's timers run slowly, so while the page
 * is hidden the station queues a few seconds ahead instead of a quarter of one.
 */
import { isOverNote, liveLead, lofiBarBeats, lofiStream, lofiTrack, LOFI_TAGS, LOFI_DRUM_VOICES, LOFI_PERCUSSION, ELECTRIC_FRET, SURF_GLISS } from '../../../../engine/src/lofi-compose.ts';
import type { LiveLead, LofiBar, LofiMood, LofiNote, LofiStream, LofiStyle, LofiTagChoice, LofiTuneInfo } from '../../../../engine/src/lofi-compose.ts';
import { mulberry32 } from '../../../../engine/src/zzfx-compose.ts';
import * as V from './lofi-voices.ts';
import { bandShout, isShoutPhrase, lollyTag } from './lofi-tag.ts';
import * as D from './lofi-drums.ts';
import * as W from './lofi-world-voices.ts';
import * as G from './lofi-guitars.ts';
import * as LG from './lofi-lead-guitars.ts';
import { HAT_BELL, newLungs, perform } from './lofi-perform.ts';
import * as BL from './lofi-bass-layers.ts';
import * as BS from './lofi-bass-stack.ts';
import * as R from './lofi-winds.ts';
import * as H from './lofi-house.ts';
import * as TALK from './lofi-bass-talk.ts';
import { finish } from './lofi-polish.ts';
import * as C from './lofi-chop.ts';
import * as SF from './lofi-surf.ts';
import * as CO from './lofi-combo.ts';
import * as S from './lofi-string-section.ts';
import { StringLookahead } from './lofi-lookahead.ts';
import { ownOnly } from './lofi-lead-art.ts';
import { composerMod } from './lofi-flutes.ts';
import * as LP from './lofi-latin-perc.ts';
import * as P from './lofi-piano.ts';
import * as OB from './lofi-oompa.ts';
import * as FE from './lofi-festive.ts';
import * as FO from './lofi-found.ts';
import { CAT_CALLS, isCatLead } from '../../../../engine/src/lofi-meow.ts';
import { playCat } from './lofi-cats.ts';
import { bandBar, lofiBand } from '../../../../engine/src/lofi-jingle.ts';
import { playConsoleFx, stopsTape, tapeStopCurve } from './lofi-console-fx.ts';
import { readGlitch } from '../../../../engine/src/lofi-botanica.ts';
import { playNature } from './lofi-nature.ts';
import { playWave } from './lofi-waves.ts';
import { playLorikeets, playWhipbird } from './lofi-coast-birds.ts';
import { playGrain } from './lofi-grains.ts';
import { BeatRepeat, playGlitch, repeatSlice } from './lofi-glitch.ts';
import * as BR from './lofi-breaks.ts';
import * as GA from './lofi-garage.ts';
import * as EL from './lofi-electronic.ts';
import * as MS from './lofi-modern-synths.ts';
import { houseOrgan } from './lofi-organ.ts';
import { DidgePlayer } from './lofi-didge-player.ts';
import { DIDGE_LEAD, readBird, readDidge } from '../../../../engine/src/lofi-straya.ts';
import { arnhemDidgeLift } from '../../../../engine/src/lofi-arnhem.ts';
import { isChopLead } from '../../../../engine/src/lofi-chop-cast.ts';
import * as BI from './lofi-bilma.ts';
import { isBreakNote } from '../../../../engine/src/lofi-breaks.ts';
import { readFuture } from '../../../../engine/src/lofi-future.ts';
import * as FB from './lofi-future.ts';
import { isSliceNote } from '../../../../engine/src/lofi-break-chop.ts';
import * as BK from './lofi-break-kit.ts';
import * as DUB from './lofi-dub.ts';
import * as TR from './lofi-trailer.ts';
import * as SC from './lofi-scratches.ts';
import { ElectroMixBus, sectionAutomationFor, usesElectroMixBus } from './lofi-mix-bus.ts';
import { electroHat, electroKick, electroRide, electroSnare, usesElectroDrums } from './lofi-electro-drums.ts';

export interface LofiSettings {
  mood: LofiMood;
  /** Optional secondary electronic mood blended into Drop 2 switch-ups. */
  blend?: LofiMood;
  drums: boolean;
  /** 0 clean … 1 dusty. The dustiest is as worn as anyone wants (TEXTURE_MAX of the chain's range). */
  texture: number;
  /** Fix parts of every tune's style (for auditioning an instrument); normally empty. */
  style?: Partial<LofiStyle>;
  /** Repeat the first tune rather than going on to new ones (a saved tune). With `bars`,
   *  the whole track repeats from its top instead (a saved music generator track). */
  repeat?: boolean;
  /** Start this many bars in (the music generator's seek): the bars before are composed, not played. */
  startBar?: number;
  /** The generator's already composed and shaped score, including the fitted outro. */
  score?: readonly LofiBar[];
  /** Stop after this many bars from the start of the stream (the music generator's length). */
  bars?: number;
  /** Change each bar before it plays (the music generator's per-section instruments). Must be pure. */
  shape?: (bar: LofiBar) => LofiBar;
  /** A drum kit a person chose (the music generator), over the one the tune draws. */
  kit?: D.LofiKit;
  /** The producer's tag a person chose for a generator track: none, or one delivery. */
  tag?: LofiTagChoice;
  /** 'high' for a render worked out ahead of playing: more oversampling and denser cymbals, at a cost live playing cannot pay. */
  quality?: 'live' | 'high';
}

/** Part levels, for tuning the balance. 1 is the designed level. `fx` is the effects: the
 *  risers, the console's sounds, the shouts, the birds, the sparkles, phasers and blips. */
export interface LofiMix { keys: number; bass: number; lead: number; drums: number; fx: number; reverb: number; texture: number }
export const LOFI_MIX: LofiMix = { keys: 1, bass: 1, lead: 1, drums: 1, fx: 1, reverb: 1, texture: 1 };

/** The tone filter's most open cutoff per mood (Hz); texture and each bar close it from there. */
const MOOD_TONE: Record<LofiMood, number> = {
  dnbJump: 10500, dnbDark: 8500, dnbLiquid: 10500, dnbDeep: 8000, dnbRave: 10500,
  warm: 7500, lateNight: 4300, rainy: 5400, lofiFocus: 6200, lofiDrift: 4800, lofiSoul: 6800, lofiFunk: 7800, lofiJazz: 7200, lofiZen: 7000, lofiCinema: 6500, italo: 11000, balearic: 10500,
  sings: 8200, sugar: 11000, sherbert: 16000, chiptune: 11000, citypop: 9500, nudisco: 9500, triphop: 5500, funk: 9500, soul: 8000, acid: 10000, hiphop: 8000, reggae: 7500, spanish: 8500, rock: 9000, synthwave: 9500, electro: 15500, dubstep: 15000, brostep: 15000, dnb: 15500,
  country: 9500, blues: 7000, jazz: 7500, swing: 8500, straya: 7000, arnhem: 9500, grunge: 7500, stoner: 6500, shoegaze: 7000,
  fantasy: 9000, dream: 6000, kpop: 11000, metal: 9500, ska: 9500, punk: 10000, rnb: 8500,
  persian: 11500, guzheng: 11000, koto: 11000, kora: 11500, afrobeat: 9500, amapiano: 10000, lofiHouse: 6000, salsa: 18000, surf: 11500, yacht: 12500, botanica: 12500, oompa: 9000, noosa: 11000, mandopop: 9500, cpop: 11500,
  breakbeat: 14500, funkyHouse: 15000, ukGarage: 15000, privateSchool: 8500, jungle: 15000, trailer: 14000,
  // Jingle Bells: each flavour a little more open than its band's own style, for the bells over it; snowed in stays soft.
  meowcore: 13000, meowGarage: 12500, meowZoomies: 13000, meowDub: 10500, meowFunk: 12500, meowSwing: 10500, meowPixel: 13500, meowSnow: 11500, meowNap: 7800, meowBounce: 13200,
  jingle: 10500, jingleCarol: 9000, jingleFireside: 8500, jingleWall: 10500, jinglePop: 11000, jingleRock: 10500, jingleNutcracker: 10500, jingleMarket: 10000, jingleSnow: 6500,
  // Percussive: struck and shaken things, left open.
  percussive: 14000, percBuckets: 14000, percBody: 13000, percKitchen: 15000, percBrooms: 14000, percPipes: 13000, percWorkshop: 14000, percCourt: 13000, percOffice: 15000,
};
/** Lolly Sings is melody-first: its lead sits this much higher than Lofi's (about +2 dB), in every genre of the family. */
const SINGS_LEAD = 1.3;
const SINGS_FAMILY = new Set<LofiMood>(['sings', 'sugar', 'sherbert', 'persian', 'guzheng', 'koto', 'kora', 'afrobeat', 'amapiano', 'chiptune', 'citypop', 'nudisco', 'triphop', 'funk', 'soul', 'acid', 'hiphop', 'reggae', 'spanish', 'rock', 'synthwave', 'electro', 'dubstep', 'brostep', 'dnb', 'country', 'blues', 'jazz', 'swing', 'straya', 'arnhem', 'fantasy', 'dream', 'kpop', 'metal', 'ska', 'punk', 'rnb', 'lofiHouse', 'salsa', 'surf', 'yacht', 'botanica', 'oompa', 'mandopop', 'cpop', 'breakbeat', 'funkyHouse', 'ukGarage', 'privateSchool', 'noosa', 'jungle', 'italo', 'balearic', 'dnbJump', 'dnbDark', 'dnbLiquid', 'dnbDeep', 'dnbRave']);
const DRUMS = new Set(LOFI_DRUM_VOICES);
/**
 * Each part's designed level: first measured K-weighted and soloed (keys about -25 LUFS,
 * drums -26, bass -27, lead -29, texture -40), then set by ear in the lofi lab (Andy,
 * 2026-11-08): the keys, bass, drums and room up, the lead a little back, and the crackle
 * and hiss well down. MASTER brings the sum back to the same headroom. Then by ear across
 * the styles (Andy, 2026-11-10): the effects too quiet and the lead too loud on average, so
 * the effects come up about 3 dB and the lead down about a decibel (and Lolly Sings' lift
 * from 4 dB to 2).
 */
const BUS = { keys: 0.37, bass: 0.2, lead: 0.95, drums: 0.83, texture: 0.27, reverb: 0.44, fx: 1.5 };
/** The sounds of botanica's place (lib/lofi-nature.ts), joined after the tone filter as a field recording would be, on the effects slider. */
const NATURE_BUS = 0.6;
/** How much of the place goes to the room. */
const NATURE_ROOM = 0.18;
/** The room by section: bigger in the quiet sections, tighter in a drop. */
const SECTION_ROOM: Partial<Record<string, number>> = { intro: 1.25, break: 1.35, outro: 1.4, bridge: 1.15, build: 1.1, drop: 0.85 };
/**
 * The styles whose supersaw is played as the layered future-bass chord (lib/lofi-future.ts):
 * Sherbert and the electronic bass/club styles, keeping Sugar and non-electronic styles untouched.
 */
const LAYERED_SAWS = new Set<LofiMood>(['sherbert', 'dubstep', 'brostep', 'dnb', 'dnbDark', 'dnbRave', 'electro', 'breakbeat']);
/** The styles built on drops, whose builds sweep a high-pass up the music. */
const SWEEPS = new Set<LofiMood>(['dnbJump', 'dnbDark', 'dnbLiquid', 'dnbDeep', 'dnbRave', 'italo', 'sugar', 'sherbert', 'kpop', 'chiptune', 'nudisco', 'synthwave', 'acid', 'electro', 'dubstep', 'brostep', 'dnb', 'amapiano', 'citypop', 'dream', 'fantasy', 'breakbeat', 'funkyHouse', 'ukGarage', 'cpop', 'jungle']);
/** The styles that throw a phrase's last lead note into the echo, and those that keep a little echo on the lead throughout. */
const THROWS = new Set<LofiMood>(['balearic', 'italo', 'reggae', 'synthwave', 'sugar', 'sherbert', 'kpop', 'dream', 'fantasy', 'triphop', 'rnb', 'citypop', 'chiptune', 'dubstep', 'brostep', 'dnb', 'dnbLiquid', 'dnbDark', 'dnbRave', 'electro', 'breakbeat', 'funkyHouse', 'amapiano', 'ska', 'lofiHouse', 'yacht', 'botanica', 'ukGarage', 'privateSchool', 'noosa', 'mandopop', 'cpop', 'jungle']);
const ECHO_ALWAYS = new Set<LofiMood>(['synthwave', 'dream', 'reggae']);
const ECHO_BED = 0.12;
/** The drums' room send, at the middle of the arrangement; the room slider and the section scale the send. */
const DRUM_ROOM = 0.32;
const THROW_LEVEL = 0.55;
/** The styles whose chorus puts a sine sub under the bass guitar, and the basses it goes under. */
const SUB_UNDER = new Set<LofiMood>(['rnb', 'soul', 'citypop', 'kpop', 'mandopop']);
const SUB_BASSES = new Set<string>(['motown', 'round', 'synth', 'picked']);
/** A pad under the keys (`pad` notes) against the keys' own level: held under them, not over. */
const PAD_LEVEL = 0.7;
/** The styles whose lead lays back behind the beat, and by how much (s). */
const LAID_BACK = new Set<LofiMood>(['jazz', 'swing', 'blues']);
const LAY_BACK = 0.024;
/** Seconds between one lead note's end and the next one's start that still count as a slur. */
const SLUR_GAP = 0.035;
/** A riser rode the keys' bus (through its tremolo, about 0.92) before the effects had their own: this keeps that level, raised a little with the other effects. */
const RISER_LEVEL = (BUS.keys * 0.92 * 1.2) / BUS.fx;
/** The whole station's level under the volume control, leaving headroom above the busiest bar. */
const MASTER = 0.62;
/** How far the music is lifted into the grit's staircase: its loudest bars just reach full scale. */
const GRIT_LIFT = 2.5;
/** How much of the music goes through the grit, on a tune with grit. */
const GRIT_MIX = 0.5;
/** Each instrument variant's level against the first of its kind, measured the same way. */
const VARIANT: { keys: Record<LofiStyle['keys'], number>; lead: Record<LiveLead, number>; bass: Record<LofiStyle['bass'], number>; snare: Record<LofiStyle['snare'], number>; hats: Record<LofiStyle['hats'], number> } = {
  // Short, decaying sounds (pluck, kalimba, rim, clap) measure quieter than they sound,
  // so they take most of the measured difference, not the whole difference. The electric
  // guitars (the keys' electric and the lead guitars) set their own level, as their
  // velocity chooses how hard the string is picked (lib/lofi-lead-guitars.ts).
  keys: { catChoir: 0.42, catPluck: 0.68, rhodes: 1, felt: 0.93, wurli: 1.4, pluck: 1.8, pad: 1, supersaw: 1, acidArp: 1.45, pumpStack: 1.35, modernPiano: 1.15, nylon: 1.8, crunch: 1, heavy: 1, buzzsaw: 1, clean: 1, fuzz: 1, wall: 1, wah: 1, chiparp: 1.6, steel: 1, banjo: 2, honky: 1, organ: 2.2, brass: 2, jazzbox: 2, electric: 1, harp: 1.3, choir: 1, future: 1.5, tar: 1, santur: 1, zheng: 1.2, koto: 1, shamisen: 1, kora: 1.2, balafon: 1.1, strings: 1, grand: 1, surf: 1, combo: 2.2, houseOrgan: 1, horns: 1, didgeridoo: 0.7, yidaki: 0.7 },
  lead: { kitten: 0.29, meow: 0.34, catTrill: 0.37, vibes: 1, flute: 0.82, kalimba: 1.7, chip: 0.8, angel: 0.76, pulse: 2.4, glideLead: 1, crystalPluck: 1.15, vocoderLead: 1.2, smoothVocal: 0.76, airVocal: 0.72, guitar: 1, overdrive: 1, synthwave: 0.86, metal: 1, panflute: 0.56, nylon: 1.9, riff: 1, twang: 1, banjo: 1.5, harmonica: 0.55, sax: 1, trumpet: 1, clarinet: 1, pedal: 0.44, fiddle: 1, bells: 1.6, chop: 1, bit: 1,
    santur: 1, ney: 1, kamancheh: 1, erhu: 1, dizi: 1, zheng: 1, pipa: 1, shakuhachi: 1, koto: 1, shamisen: 1, kora: 1, balafon: 1, harp: 1.3, steel: 1, tar: 1, viola: 1, cello: 1, doublebass: 1, surf: 1, chorus: 1, none: 0, flugelhorn: 1, tenorhorn: 1, yidaki: 1, turntable: 0.5,
    chopFemale: 1, chopMale: 1, chopBaritone: 1, chopChild: 1, chopMachine: 1, chopOctave: 1, chopChoir: 1, chopGroup: 1,
    // The season's struck steel (lib/lofi-festive.ts), each note peaking with the bells' on the same phrase.
    glockenspiel: 1, celesta: 1, musicbox: 1.1,
    // Percussive's tuned objects (lib/lofi-found.ts).
    pipes: 1, bottles: 1, pans: 1 },
  // The reese is drum and bass's whole low end, so it sits about 4 dB up (Andy, 2026-11-08).
  // The tuba had sat 8.8 dB under the round bass (soloed, K-weighted, in nine styles where a
  // bass plays whole: 8.1 to 9.9 dB), so it takes the whole difference (bassVariant says where).
  bass: { purr: 1.55, tomcat: 1.46, tubes: 1, round: 1, upright: 1.05, synth: 1.2, wobble: 1, growl: 1.8, reese: 1.6, slap: 1.6, screech: 1.7, pulse: 1, electro: 1, acidSaw: 1.15, fmPluck: 1.3, dropBass: 1.2, picked: 1, croak: 1, eight: 1, acid: 1, motown: 1, didgeridoo: 1.1, log: 1, deep: 1, warp: 1, tuba: 2.75, fog: 1, jump: 1 },
  snare: { snare: 1, brush: 1.15, rim: 1.8, clap: 2.3, stack: 1, snap: 2 },
  hats: { hat: 1, shaker: 1.15, ride: 0.8, none: 0 },
};
/**
 * A bass's variant level in a bar's style. The tuba's applies where a bass plays whole: in a
 * stacked style (lib/lofi-bass-stack.ts) the sub under the crossover carries every bass's
 * low end and the tuba's harmonics over it already sit level with the round bass's (eleven
 * stacked styles, 0.8 dB under on average, from 4.6 under to 1.9 over), and in its own band's
 * tunes the tuba is at the band's balance, which the band's fader brings up as one
 * (lib/lofi-oompa.ts BAND_LEVEL).
 */
export function bassVariant(bass: LofiStyle['bass'], bar: LofiBar): number {
  if (bass === 'tuba' && (BS.stacked(bar.tune.mood) || OB.ownTune(bar))) return 1;
  return VARIANT.bass[bass];
}
/**
 * Each lead instrument's trim (dB): what brings it to the others' loudness on the same
 * phrase (measured, the sounds that ring and fade trimmed by only part of the difference),
 * then refined with the genre seats against the stems of every style. The band's flugelhorn
 * and tenor horn (lib/lofi-oompa.ts) had sat 4.9 and 3.0 dB under the vibes, fiddle, guitar,
 * trumpet and saxophone on the same phrase in eight styles, where those five sit within
 * a decibel of each other, and take the whole difference.
 */
const LEAD_TRIM: Partial<Record<LiveLead, number>> = { angel: -0.2, balafon: 2.2, banjo: -1.8, bells: -0.6, bit: 4.0, chip: 4.0, chop: 0.3, clarinet: 1.5, crystalPluck: -1.2, dizi: -1.4, erhu: 1.4, fiddle: 0.2, flute: -2.1, guitar: -2.1, harp: -4.6, kalimba: -3.1, kamancheh: -0.1, kora: 0.1, koto: 2.2, metal: -0.3, ney: -0.6, nylon: -1.9, overdrive: 0.3, panflute: 0.3, pedal: 0.1, pipa: 3.3, pulse: 1.8, riff: -0.1, santur: 3.7, sax: 2.5, shakuhachi: -1.1, shamisen: 4.0, smoothVocal: -1.2, airVocal: -1.4, steel: -1.2, tar: 0.5, trumpet: 4.0, twang: -1.5, vibes: -0.7, vocoderLead: -0.5, zheng: 2.1, viola: 0.1, cello: -0.4, doublebass: -0.3, flugelhorn: 13.4, tenorhorn: 11.5 };
/**
 * Each genre's seat for its lead (dB), with the instrument trimmed: the lead's place
 * against the band while the lead plays. Measured from the stems of two tunes a genre, fitted twice, and set
 * so the lead plays about 5 dB under the band, 6 in the calm styles and 4 in jazz and
 * swing, whose soloist is the point; shoegaze's stays half-buried in its wall of guitars,
 * as the style's singers are, and lofi house's sits well back in the dust under its bass
 * (Andy, 2026-11-10: "some instruments are obnoxiously
 * loud as the lead, perhaps the genre should set a rule for certain instruments so they
 * dont destroy the genre"; 2026-11-13, of lofi house: "the lead is quiet and the bass is
 * loud").
 */
const LEAD_SEAT: Partial<Record<LofiMood, number>> = { dnbJump: -1.8, dnbDark: -1.8, dnbLiquid: -1.8, dnbDeep: -1.8, dnbRave: -1.8, acid: -2.6, afrobeat: 0.3, amapiano: -6.2, blues: -3.7, brostep: -10.2, chiptune: -3.5, citypop: 1.2, country: -2.5, dnb: -1.8, dream: -12.0, dubstep: -5.5, electro: -0.7, fantasy: -8.8, funk: 3.7, guzheng: -6.2, hiphop: 0.1, jazz: -0.8, kora: -1.7, koto: -2.8, kpop: -0.2, lateNight: -1.7, metal: -0.8, nudisco: -2.8, persian: -3.4, punk: -1.0, rainy: 0.3, reggae: -3.3, rnb: -2.1, rock: -1.5, sherbert: 0.3, sings: -3.2, ska: -2.9, soul: 0.6, spanish: -0.4, straya: -1.3, arnhem: 3.0, sugar: -1.0, swing: -0.7, synthwave: -6, triphop: -1.6, warm: -1.8, grunge: 1.5, stoner: 3, shoegaze: 0, lofiHouse: -9.5, salsa: 1, surf: -4, yacht: 0.5, botanica: -0.5, noosa: -6.5, breakbeat: -3, funkyHouse: -3, ukGarage: -2, privateSchool: -4, jungle: -3 };
/** Each genre's seat for its bass (dB): the styles whose bass is the star play it louder than the rest. The club
 *  genres' are set so the mix under 150 Hz sits against the whole as their records' does (docs/generated-music.md):
 *  breakbeat's back, garage's a little up, private school's log drum kept soft; jungle's sub sits about 3.5 LU
 *  under its breaks (K-weighted), as eight jungle records' drops do. */
/**
 * Where a style's drums sit against the rest of its band (dB). A console's drums are a
 * tick of its noise channel under the tune: chiptune's stems measured the other way
 * round, the drums 6 dB over the lead and 12 dB over the arpeggio (2026-11-21).
 */
const DRUM_SEAT: Partial<Record<LofiMood, number>> = { chiptune: -5 };
const BASS_SEAT: Partial<Record<LofiMood, number>> = { lofiHouse: 7.5, salsa: -2, breakbeat: -4.5, ukGarage: 1, privateSchool: -1.5, jungle: -3, trailer: -3 };
/**
 * The didgeridoo's cameo in the bass genres (engine/src/lofi-straya.ts), against its own level:
 * measured K-weighted in its bar, it sits about 3 to 4 dB under the bass stack it plays over.
 */
/** The chopped voice's level in drum and bass, against a lead's. */
const VOX_LEVEL = 0.6;
const DIDGE_CAMEO_LEVEL: Partial<Record<LofiMood, number>> = { dubstep: 0.52, brostep: 0.52, dnb: 0.84, dnbJump: 0.84, dnbDark: 0.84, dnbRave: 0.84 };
/**
 * Each genre's seat for the console's FM effects (dB, against Sugar's): its hook's loudness
 * through the drops, measured K-weighted, decides it, so a spin or a shot sits the same
 * few decibels under the tune in every style. Sherbert's stays 2 dB further back, as its
 * console is already busy.
 */
const FM_SEAT: Partial<Record<LofiMood, number>> = { chiptune: -6, sherbert: 2.5, kpop: 2.5, synthwave: -7.2 };
/** Noosacore's didgeridoo is an undertone under the sea (engine/src/lofi-noosa.ts): measured K-weighted, about 7 to 8 dB under the lull it drones in. */
const NOOSA_DIDGE = 0.5;
/** Arnhem Land's singers together against its one voice (its lead seat is set for the one voice). */
const ARNHEM_GROUP = 0.6;
/** Arnhem Land's Yidaki in the lead seat, against the seat's lift for the voice (5.5 dB down: its answers about level with the band, its solo 3 dB under). */
const ARNHEM_YIDAKI_SEAT = 0.53;
/** Yacht rock's guitar fills against the lead they answer (about 3 dB under). */
const FILL_LEVEL = 0.7;
/** How far a section's brass falls off a phrase's last long note (semitones). */
const SECTION_FALL = 5;
/** The style a station starts from, until its first tune's arrives. */
const PLAIN: Pick<LofiStyle, 'wow' | 'room' | 'tone' | 'duck' | 'crunch' | 'dust'> = { wow: 1, room: 1, tone: 1, duck: 1, crunch: false, dust: 1 };
/** How far the texture control reaches into the chain's range: past this it stops sounding like a record. */
const TEXTURE_MAX = 0.4;
/** The crackle and hiss at the middle of the texture slider, against the lab balance (about +3 dB). */
const DUST_MID = 1.4;
/** A record at 33⅓ rpm turns once every 1.8 s. */
const REVOLUTION = 60 / (100 / 3);
/** The longest a tape stop's delay line can stretch to (s): a stop over a beat at the slowest tempo. */
const TAPE_MAX = 0.6;
const LOOKAHEAD = 0.25;
const LOOKAHEAD_HIDDEN = 3;

/** `lead`: how long before `at` a note must be handed to the audio clock (a shouted phrase starts before its beat). */
interface Queued { at: number; spb: number; note: LofiNote; bar: LofiBar; lanes: Lanes; lead: number }
/** A shouted phrase's longest lead-in, its "let's" before the "go" at the slowest tempo, with room to spare (s). */
const SHOUT_LEAD = 0.7;
/** A bar's start: when it sounds, the bar, and its place in the stream (bars from the stream's top). */
interface Mark { at: number; bar: LofiBar; pos: number }
/** One tune's inputs to the buses, so skipping can fade out what is still ringing. */
interface Lanes { clearLead: GainNode; clearFx: GainNode; keys: GainNode; bass: GainNode; lead: GainNode; drums: GainNode; fx: GainNode; nature: GainNode }

export class LofiStation {
  readonly ctx: BaseAudioContext;
  /** The bar now playing (live only), and a callback when it changes. */
  current: LofiBar | null = null;
  onBar: ((bar: LofiBar) => void) | null = null;
  /** When the bar now playing began, on the audio clock (live only). */
  currentAt = 0;
  /** The place of the bar now playing: bars from the top of the stream, or of a generator track (live only). */
  currentPos = 0;

  private settings: LofiSettings;
  private mix: LofiMix;
  private stream: LofiStream;
  /** The seed the stream started from, to start it again (a saved generator track repeating). */
  private seed: number;
  /** The last lead note (when it ends, its pitch, its instrument), to tell whether the next one is slurred. */
  private lastLead = { end: -1, midi: 0, voice: '', carry: false };
  /** The travelling bass's last note, for the next note to glide from. */
  private lastTravel = { end: -1, midi: 0 };
  /** Straya's didgeridoo: one player, carrying on from note to note (lib/lofi-didge-player.ts). */
  private didge = new DidgePlayer();
  /** Each tune's drum kit, drawn once from its seed (lib/lofi-drums.ts). */
  private kits = new Map<string, D.DrumKit>();

  /** The kit `tune` plays. */
  private kitOf(tune: LofiTuneInfo): D.DrumKit {
    const key = `${tune.mood}:${tune.seed}:${this.settings.kit ?? ''}`;
    let kit = this.kits.get(key);
    if (!kit) {
      if (this.kits.size > 16) this.kits.clear();
      kit = D.drumKit(tune.seed, this.settings.kit ? D.LOFI_KIT_MOOD[this.settings.kit] : tune.mood);
      this.kits.set(key, kit);
    }
    return kit;
  }
  private kit: V.VoiceKit;
  private queue: Queued[] = [];
  private marks: Mark[] = [];
  /** A blown lead's breath from bar to bar (lib/lofi-perform.ts): a skip, or a track starting over, starts it full. */
  private lungs = newLungs();
  private nextBarAt = 0;
  /** Bars taken from the stream so far, skipped ones included. */
  private taken = 0;
  /** A generator track's length in bars, once fitted to end with its outro (see lofiTrack). */
  private trackBars = 0;
  /** Whether a tune's colour has been applied yet (a station that starts mid-tune applies its tune's at once). */
  private styled = false;
  private lastOpen = 1;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Playing live (set before the first tick, so the very first bar is announced too). */
  private running = false;
  private sources: AudioScheduledSourceNode[] = [];
  private readonly sustained = new Set<AudioScheduledSourceNode>();
  private readonly announcements = new Set<ReturnType<typeof setTimeout>>();
  private retired: { timer: ReturnType<typeof setTimeout>; lanes: Lanes } | null = null;
  private stopped = false;
  private ahead: StringLookahead | null = null;
  /** The audio clock's exact cue, even if preparing the first notes took time. */
  startedAt = 0;
  private colour = PLAIN;

  private readonly out: GainNode;
  private readonly breathGate: GainNode;
  private readonly electroBus: ElectroMixBus;
  private readonly keysBus: GainNode;
  private readonly bassBus: GainNode;
  private readonly clearLead: GainNode;
  private readonly clearFx: GainNode;
  private readonly leadBus: GainNode;
  private readonly fxBus: GainNode;
  private readonly drumBus: GainNode;
  private readonly music: GainNode;
  private readonly reverbSend: GainNode;
  /** The drums' own room: what gives a snare its tail and a tom its space. */
  private readonly drumRoom: GainNode;
  /** The build's sweep: a high-pass on the music (not the drums) that rises through a build and opens on the drop. */
  private readonly sweep: BiquadFilterNode;
  /** The echo: a tempo-synced ping-pong fed from the lead, opened for a phrase's last note (a throw). */
  private readonly echoSend: GainNode;
  private readonly echoTimes: DelayNode[];
  private readonly echoHp: BiquadFilterNode;
  private readonly echoDarken: BiquadFilterNode;
  /** How many bars of the current build have passed, and the section of the last bar marked. */
  private buildBars = 0;
  private sectionRoom = 1;
  private dropCount = 0;
  private lastSection = '';
  private readonly tone: BiquadFilterNode;
  private readonly drumTone: BiquadFilterNode;
  private readonly shaper: WaveShaperNode;
  private readonly wowDepth: GainNode;
  private readonly driftDepth: GainNode;
  private readonly flutterDepth: GainNode;
  /** The record head's delay line, and the tape machine after it that a console moment's rewind stops (see tapeStop). */
  private readonly wow: DelayNode;
  private tape: DelayNode | null = null;
  private readonly toneWander: GainNode;
  private readonly crackle: GainNode;
  private readonly hiss: GainNode;
  private readonly rain: GainNode;
  private readonly crunch: GainNode;
  private readonly dry: GainNode;
  /** The mix after the tone filter's high-pass, before the saturation: the point where botanica's repeats catch the mix. */
  private readonly mixed: BiquadFilterNode;
  /** The place's sounds, after the tone filter. */
  private readonly natureBus: GainNode;
  /** A beat repeater on the whole mix, built when a tune first repeats (lib/lofi-glitch.ts). */
  private repeater: BeatRepeat | null = null;
  /** An oompa band's hall (lib/lofi-oompa.ts), made when a band's tune first plays: every part goes into it, in place of the music's room. */
  private hall: OB.Hall | null = null;
  private inHall = false;
  private lanes: Lanes;

  constructor(ctx: BaseAudioContext, dest: AudioNode, seed: number, settings: LofiSettings, mix: LofiMix = LOFI_MIX) {
    this.ctx = ctx;
    this.settings = { ...settings };
    this.mix = { ...mix };
    this.seed = seed;
    this.stream = this.open(seed, settings.startBar);
    const noise = noiseBuffer(ctx, 2, mulberry32(seed ^ 0x51));
    this.kit = { ctx, noise, rng: mulberry32(seed ^ 0x5eed), hq: settings.quality === 'high' };

    // Output: tone → high-pass → saturation → compression → volume.
    this.out = ctx.createGain();
    this.out.gain.value = MASTER;
    this.out.connect(dest);
    const electronic = usesElectroMixBus(lofiBand(settings.mood));
    this.breathGate = ctx.createGain();
    this.breathGate.connect(this.out);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 2.5;
    comp.attack.value = 0.015; comp.release.value = 0.3;
    // A style's finish (lib/lofi-polish.ts): width and air after the compressor, for the styles mixed that way.
    if (electronic) {
      comp.threshold.value = -14;
      comp.ratio.value = 2;
      comp.attack.value = 0.023;
      comp.release.value = 0.17;
    }
    // Keep the close voices out of the tape, pump, echo and distortion.
    // They still share the mix faders, compressor and the station fade.
    this.clearLead = ctx.createGain();
    this.clearFx = ctx.createGain();
    this.clearLead.connect(comp);
    this.clearFx.connect(comp);
    const makeup = ctx.createGain();
    makeup.gain.value = electronic ? 1.23 : 1;
    makeup.connect(this.breathGate);
    comp.connect(finish(ctx, lofiBand(settings.mood), makeup));
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = settings.quality === 'high' ? '4x' : '2x';
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 28;
    if (electronic) {
      // Leave headroom before the nonlinear stages, especially on coincident kicks and subs.
      const trim = ctx.createGain();
      trim.gain.value = 0.794;
      hp.connect(trim).connect(this.shaper);
    } else hp.connect(this.shaper);
    this.mixed = hp;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass'; this.tone.Q.value = 0.5;
    this.tone.frequency.value = MOOD_TONE[settings.mood];
    this.tone.connect(hp);

    // Music: keys (with tremolo), lead and bass → duck → wow and flutter → tone.
    const wow = ctx.createDelay(0.1);
    wow.delayTime.value = 0.02;
    wow.connect(this.tone);
    this.wow = wow;
    this.music = ctx.createGain();
    this.dry = ctx.createGain();
    // The build's sweep sits between the music and everything after it, wide open (20 Hz)
    // except while a build climbs (see markSection).
    this.sweep = ctx.createBiquadFilter();
    this.sweep.type = 'highpass';
    this.sweep.frequency.value = 20;
    this.sweep.Q.value = 0.7;
    this.music.connect(this.sweep).connect(this.dry).connect(wow);
    // A sampler's grit, when a tune asks for it: the music lifted into an 80-step staircase
    // and brought back down, so the steps sit about 32 dB under the music at its usual
    // level (an old sampler, not a broken one), crossfaded with the clean signal rather
    // than added on top, so the level does not change.
    const lift = ctx.createGain();
    lift.gain.value = GRIT_LIFT;
    const crush = ctx.createWaveShaper();
    crush.curve = staircase(80);
    this.crunch = ctx.createGain();
    this.crunch.gain.value = 0;
    this.sweep.connect(lift).connect(crush).connect(this.crunch).connect(wow);
    // The record head. Nothing here is a clean sine: the eccentric pull is lopsided, and
    // the drift and flutter are smoothed random curves, looped at lengths that never line
    // up with each other or with the revolution.
    this.wowDepth = ctx.createGain();
    const eccentric = ctx.createOscillator();
    eccentric.frequency.value = 1 / REVOLUTION;
    eccentric.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 0.35, 0.2, 0.05]), new Float32Array([0, 1, 0.3, 0.12])));
    eccentric.connect(this.wowDepth).connect(wow.delayTime);
    eccentric.start();
    this.sources.push(eccentric);
    this.driftDepth = ctx.createGain();
    this.toneWander = ctx.createGain();
    const drift = wanderBuffer(ctx, 17.3, [0.35, 0.9], 2, mulberry32(seed ^ 0xd1));
    this.loop(drift, this.driftDepth);
    this.driftDepth.connect(wow.delayTime);
    this.loop(drift, this.toneWander, 5.1);
    this.flutterDepth = ctx.createGain();
    this.loop(wanderBuffer(ctx, 2.9, [0.03, 0.09], 0, mulberry32(seed ^ 0xf1)), this.flutterDepth);
    this.flutterDepth.connect(wow.delayTime);
    this.keysBus = ctx.createGain();
    const trem = ctx.createGain();
    trem.gain.value = 0.92;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.08;
    this.lfo(4.4, tremDepth).connect(trem.gain);
    this.keysBus.connect(trem).connect(this.music);
    this.leadBus = ctx.createGain();
    this.leadBus.connect(this.music);
    // The effects: their own level (the music generator's slider), ducked and given the room as the lead is.
    this.fxBus = ctx.createGain();
    this.fxBus.connect(this.music);
    this.bassBus = ctx.createGain();
    this.bassBus.connect(this.music);
    // The drums get their own tone filter, opening well above the music's, so the snare's
    // crack and the hats stay crisp when the music is muffled: the hits are what a
    // visualizer's treble and mid bands jump on.
    this.drumBus = ctx.createGain();
    this.drumTone = ctx.createBiquadFilter();
    this.drumTone.type = 'lowpass';
    this.drumTone.Q.value = 0.5;
    this.drumTone.frequency.value = drumCutoff(MOOD_TONE[settings.mood]);
    this.drumTone.connect(hp);
    this.electroBus = new ElectroMixBus(ctx, this.music, this.drumTone, lofiBand(settings.mood));
    this.electroBus.attachOtt(ElectroMixBus.wireOtt(ctx, this.shaper, comp, usesElectroMixBus(lofiBand(settings.mood))));
    // Route stems through per-stem sidechain pump bus (pass-through for non-electronic moods).
    this.keysBus.disconnect();
    this.keysBus.connect(trem);
    trem.disconnect();
    trem.connect(this.electroBus.keysPump);
    this.leadBus.disconnect();
    this.leadBus.connect(this.electroBus.leadPump);
    this.fxBus.disconnect();
    this.fxBus.connect(this.electroBus.fxPump);
    this.bassBus.disconnect();
    this.bassBus.connect(this.electroBus.bassPump);
    this.drumBus.connect(this.electroBus.drumGlueIn);

    // A room: a seeded, darkening noise tail, fed from the keys and lead.
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx, 2.6, mulberry32(seed ^ 0x7e));
    this.reverbSend = ctx.createGain();
    this.keysBus.connect(this.reverbSend);
    this.leadBus.connect(this.reverbSend);
    this.fxBus.connect(this.reverbSend);
    this.reverbSend.connect(reverb).connect(this.tone);

    // The drums' room: a shorter, brighter space than the music's, fed from the drums above
    // the kick's range (a high-pass at 300 Hz keeps the low end dry and tight), so a snare
    // rings out into the room and drops off, as a kit in a real room does.
    const room = ctx.createConvolver();
    room.buffer = impulse(ctx, 1.1, mulberry32(seed ^ 0x5d));
    const roomHp = ctx.createBiquadFilter();
    roomHp.type = 'highpass';
    roomHp.frequency.value = 300;
    this.drumRoom = ctx.createGain();
    this.drumRoom.gain.value = DRUM_ROOM;
    this.drumBus.connect(roomHp).connect(this.drumRoom).connect(room).connect(this.drumTone);

    // The echo: a dotted eighth, ping-ponging left and right, each repeat darker and
    // quieter. Its send is closed until a note is thrown into it (see play), except in the
    // styles that keep a little echo on the lead throughout (ECHO_ALWAYS).
    this.echoSend = ctx.createGain();
    this.echoSend.gain.value = 0;
    this.leadBus.connect(this.echoSend);
    const left = ctx.createDelay(2);
    const right = ctx.createDelay(2);
    const darken = ctx.createBiquadFilter();
    darken.type = 'lowpass';
    const electronicStart = usesElectroMixBus(lofiBand(settings.mood));
    darken.frequency.value = electronicStart ? 5200 : 3200;
    const back = ctx.createGain();
    back.gain.value = 0.38;
    const panL = ctx.createStereoPanner();
    panL.pan.value = -0.7;
    const panR = ctx.createStereoPanner();
    panR.pan.value = 0.7;
    // Always wired so live mood switches keep electronic throws free of muddy low-end repeats.
    const echoHp = ctx.createBiquadFilter();
    echoHp.type = 'highpass';
    echoHp.frequency.value = electronicStart ? 420 : 20;
    this.echoSend.connect(echoHp).connect(left);
    left.connect(panL).connect(this.tone);
    left.connect(right);
    right.connect(panR).connect(this.tone);
    right.connect(darken).connect(back).connect(left);
    this.echoTimes = [left, right];
    this.echoHp = echoHp;
    this.echoDarken = darken;

    this.toneWander.connect(this.tone.frequency);

    // Texture, after the tone filter.
    this.crackle = ctx.createGain();
    this.crackle.connect(this.shaper);
    const crackleHp = ctx.createBiquadFilter();
    crackleHp.type = 'highpass'; crackleHp.frequency.value = 150;
    crackleHp.connect(this.crackle);
    this.loop(crackleBuffer(ctx, REVOLUTION * 4, mulberry32(seed ^ 0xc4)), crackleHp);
    this.hiss = ctx.createGain();
    this.hiss.connect(this.shaper);
    const hissLp = ctx.createBiquadFilter();
    hissLp.type = 'lowpass'; hissLp.frequency.value = 7000;
    hissLp.connect(this.hiss);
    // The record's surface, not tape hiss (surfaceBuffer).
    const surfaceHp = ctx.createBiquadFilter();
    surfaceHp.type = 'highpass'; surfaceHp.frequency.value = 300;
    surfaceHp.connect(hissLp);
    this.loop(surfaceBuffer(ctx, mulberry32(seed ^ 0x5f)), surfaceHp);
    this.rain = ctx.createGain();
    this.rain.connect(this.shaper);
    const rainBp = ctx.createBiquadFilter();
    // Rain is a soft, dark patter under the music rather than a hiss over the top, so it
    // is low-passed well down and kept quiet. A broad band at 1.1 kHz was too much.
    rainBp.type = 'lowpass'; rainBp.frequency.value = 1400; rainBp.Q.value = 0.4;
    const gust = ctx.createGain();
    gust.gain.value = 0.75;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = 0.25;
    this.lfo(0.07, gustDepth).connect(gust.gain);
    rainBp.connect(gust).connect(this.rain);
    this.loop(noise, rainBp, 0.37);

    // Botanica's place: after the tone filter, so wind and birds stay crisp however muffled
    // the music is, with a little of the room so they sit in the same space.
    this.natureBus = ctx.createGain();
    this.natureBus.connect(this.shaper);
    const natureRoom = ctx.createGain();
    natureRoom.gain.value = NATURE_ROOM;
    this.natureBus.connect(natureRoom).connect(this.reverbSend);

    this.lanes = this.newLanes();
    this.applyMix();
    this.applyTexture(0);
  }

  // ── controls ──────────────────────────────────────────────────────────────

  /** Start playing on a live AudioContext. */
  start(): void {
    if (this.timer || this.stopped) return;
    this.running = true;
    this.kit.sustain = source => this.sustain(source);
    this.nextBarAt = this.startedAt = this.ctx.currentTime + 0.1;
    this.tick();
    this.timer = setInterval(() => this.tick(), 25);
  }

  /** Fade out and stop. The station can't be started again; make a new one. */
  stop(fade = 0.4): void {
    if (this.stopped) return;
    this.stopped = true;
    this.ahead?.stop();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.running = false;
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(0, now + fade);
    this.clearPending();
    // Use the audio clock, including when a device suspends during the fade.
    // A zero gain alone leaves the old convolvers and feedback loops connected.
    const disconnect = (): void => {
      this.out.disconnect();
      for (const delay of this.echoTimes) delay.disconnect();
      this.repeater?.disconnect();
      this.releaseRetired();
      for (const lane of Object.values(this.lanes)) lane.disconnect();
      for (const source of this.sources) source.disconnect();
      this.sources = [];
    };
    const suspended = this.ctx.state !== 'running';
    if (suspended) fade = 0;
    else this.sources[0]!.onended = disconnect;
    for (const s of this.sources) s.stop(now + fade + 0.01);
    if (suspended) disconnect();
    this.endSustained(now + fade);
  }

  private sustain(source: AudioScheduledSourceNode): void {
    if (!this.running) return;
    this.sustained.add(source);
    source.onended = () => { this.sustained.delete(source); };
  }

  private endSustained(at: number): void {
    for (const source of this.sustained) {
      source.onended = null;
      source.stop(at);
    }
    this.sustained.clear();
  }

  private clearPending(): void {
    this.queue = [];
    this.marks = [];
    for (const timer of this.announcements) clearTimeout(timer);
    this.announcements.clear();
  }

  private releaseRetired(): void {
    if (!this.retired) return;
    clearTimeout(this.retired.timer);
    for (const lane of Object.values(this.retired.lanes)) lane.disconnect();
    this.retired = null;
  }

  private changeLanes(now: number, fade: number): void {
    this.releaseRetired();
    const lanes = this.lanes;
    for (const g of Object.values(lanes)) {
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0, now, fade);
    }
    this.endSustained(now + 6 * fade);
    this.retired = { lanes, timer: setTimeout(() => this.releaseRetired(), Math.ceil(8000 * fade)) };
    this.lanes = this.newLanes();
    this.clearPending();
    this.lungs = newLungs();
    this.lastLead = { end: -1, midi: 0, voice: '', carry: false };
    this.lastTravel = { end: -1, midi: 0 };
    this.didge = new DidgePlayer();
    this.buildBars = 0;
    this.dropCount = 0;
    this.lastSection = '';
    this.breathGate.gain.cancelScheduledValues(now);
    this.breathGate.gain.setTargetAtTime(1, now, 0.01);
  }

  /** Preserve the old passage until a cold chord at the destination is ready. */
  beforeCue(score: readonly LofiBar[], start: number, ready: () => void): void {
    if (!this.ahead) { ready(); return; }
    this.ahead.beforeCue(score, start, VARIANT.keys.strings, PAD_LEVEL, ready);
  }

  /** Leave the playhead alone if an edit only affects bars outside the queued passage. */
  updateScore(next: readonly LofiBar[]): boolean {
    const old = this.settings.score;
    if (!this.running || !old || next.length !== old.length) return false;
    const from = this.current ? this.currentPos : this.settings.startBar ?? 0;
    for (let i = from; i < this.taken; i++) if (old[i] !== next[i]) return false;
    this.settings.score = next;
    this.prepareNext();
    return true;
  }

  /**
   * Jump on the same record. Keep its seeded textures, two rooms, compressors
   * and clock. The new lanes get fresh players. No automation from a discarded
   * bar may close the output or stop the tape after the jump.
   */
  recue(seed: number, settings: LofiSettings, mix: LofiMix): boolean {
    if (!this.running || this.seed !== seed || this.settings.mood !== settings.mood
      || !settings.score?.length || !this.settings.score || this.settings.quality !== settings.quality) return false;
    const now = this.ctx.currentTime;
    this.changeLanes(now, 0.015);
    this.current = null;
    this.currentPos = settings.startBar ?? 0;
    this.settings = { ...settings };
    this.mix = { ...mix };
    this.stream = this.open(seed, settings.startBar);
    this.kit.rng = mulberry32(seed ^ 0x5eed);
    this.styled = false;
    this.lastOpen = 1;
    this.sectionRoom = 1;
    this.electroBus.reset(now);
    for (const param of [this.sweep.frequency, this.music.gain, this.tone.frequency, this.drumTone.frequency,
      this.reverbSend.gain, this.drumRoom.gain, this.echoSend.gain, this.echoHp.frequency,
      this.echoDarken.frequency, this.dry.gain, this.crunch.gain, ...this.echoTimes.map(d => d.delayTime)]) {
      param.cancelScheduledValues(now);
    }
    this.hall?.send.gain.cancelScheduledValues(now);
    this.sweep.frequency.setValueAtTime(20, now);
    this.music.gain.setTargetAtTime(1, now, 0.008);
    this.echoSend.gain.setTargetAtTime(0, now, 0.008);
    if (this.tape) {
      this.wow.disconnect(this.tape);
      this.tape.disconnect();
      this.tape = null;
      this.wow.connect(this.tone);
    }
    if (this.repeater) {
      this.repeater.disconnect();
      this.repeater = null;
      this.mixed.connect(this.shaper);
    }
    this.out.gain.cancelScheduledValues(now);
    this.setVolume(1);
    this.applyMix();
    this.nextBarAt = this.startedAt = now + 0.04;
    this.tick();
    return true;
  }

  /** One gain per lead instrument on a tune's lead lane, set to the instrument's trim and the genre's seat. */
  private readonly seats = new WeakMap<GainNode, Map<string, GainNode>>();
  private leadSeat(lane: GainNode, mood: LofiMood, voice: string, pan = 0): GainNode {
    let byVoice = this.seats.get(lane);
    if (!byVoice) { byVoice = new Map(); this.seats.set(lane, byVoice); }
    const key = `${voice}:${pan}`;
    let seat = byVoice.get(key);
    if (!seat) {
      seat = this.ctx.createGain();
      seat.gain.value = 10 ** (((LEAD_TRIM[voice as LiveLead] ?? 0) + (LEAD_SEAT[mood] ?? 0)) / 20);
      if (pan) {
        const place = this.ctx.createStereoPanner();
        place.pan.value = pan;
        seat.connect(place).connect(lane);
      } else seat.connect(lane);
      byVoice.set(key, seat);
    }
    return seat;
  }

  /**
   * The bars to play from `seed`: the endless stream, or a generator track's fitted bars,
   * the same ones the generator composes (lofiTrack), ending with the last tune's outro.
   */
  private open(seed: number, start = 0): LofiStream {
    const { mood, style, repeat, bars, tag, blend, score } = this.settings;
    this.taken = start;
    if (score?.length) {
      this.trackBars = score.length;
      // Guitar hand position and trumpet phrasing follow the identity of a
      // tune. A cached score must start with fresh players on each seek.
      const players = new WeakMap<LofiTuneInfo, LofiTuneInfo>();
      return { next: () => {
        const bar = this.settings.score![this.taken]!;
        let tune = players.get(bar.tune);
        if (!tune) { tune = { ...bar.tune }; players.set(bar.tune, tune); }
        return { ...bar, tune };
      } };
    }
    if (bars === undefined) {
      const stream = lofiStream(seed, { mood, style, repeat });
      for (let i = 0; i < start; i++) stream.next();
      return stream;
    }
    const track = lofiTrack(seed, { mood, style, tag, blend }, bars);
    this.trackBars = track.length;
    return { next: () => track[this.taken]! };
  }

  /** Start a new tune now, from `seed`, fading out whatever is still ringing. */
  skip(seed: number): void {
    const now = this.ctx.currentTime;
    this.changeLanes(now, 0.06);
    this.seed = seed;
    this.settings.score = undefined;
    this.stream = this.open(seed);
    this.nextBarAt = now + 0.15;
  }

  /** A new mood starts a new tune in that mood. */
  setMood(mood: LofiMood, seed: number): void {
    this.settings.mood = mood;
    this.skip(seed);
  }

  setDrums(on: boolean): void { this.settings.drums = on; }

  /** Fix parts of the style from the next tune on (an audition aid). */
  setStyle(style: Partial<LofiStyle>, seed: number): void {
    this.settings.style = style;
    this.skip(seed);
  }

  setTexture(texture: number): void {
    this.settings.texture = Math.max(0, Math.min(1, texture));
    this.applyTexture(0.08);
  }

  /** Fade the whole station to silence over `dur` seconds from `at` (an offline render's ending). */
  fadeOutAt(at: number, dur: number): void {
    this.out.gain.setValueAtTime(this.out.gain.value, at);
    this.out.gain.linearRampToValueAtTime(0, at + dur);
  }

  setVolume(v: number): void { this.out.gain.setTargetAtTime(MASTER * Math.max(0, Math.min(1, v)), this.ctx.currentTime, 0.05); }

  setMix(mix: Partial<LofiMix>): void {
    const texture = this.mix.texture;
    Object.assign(this.mix, mix);
    this.applyMix();
    if (this.mix.texture !== texture) this.applyTexture(0.05);
  }

  // ── offline ───────────────────────────────────────────────────────────────

  /** Queue everything up to `seconds` at once (an OfflineAudioContext). Short renders and
   *  tests only: see renderStation for a whole track. */
  scheduleAll(seconds: number): void {
    this.nextBarAt = 0.05;
    this.fill(seconds);
    this.flush(seconds);
  }

  /** Queue the notes up to `until` seconds, from the start the first time (an offline render in windows). */
  scheduleUntil(until: number): void {
    if (!this.offlineStarted) { this.nextBarAt = 0.05; this.offlineStarted = true; }
    this.fill(until);
    this.flush(until);
  }
  private offlineStarted = false;

  // ── scheduling ────────────────────────────────────────────────────────────

  private tick(): void {
    const hidden = typeof document !== 'undefined' && document.hidden;
    const until = this.ctx.currentTime + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
    this.fill(until);
    this.flush(until);
    // A chopped break's recording, a step a tick, ahead of its first slice (lib/lofi-break-kit.ts).
    BK.warm(this.ctx);
    // A tune's scratch records, a record a tick, ahead of its first scratch (lib/lofi-scratches.ts).
    SC.warm(this.ctx);
  }

  private prepareNext(): void {
    if (!this.running || !this.settings.score) return;
    this.ahead ??= new StringLookahead(this.ctx);
    this.ahead.prepare(this.settings.score, this.taken, VARIANT.keys.strings, PAD_LEVEL);
  }

  /** Queue whole bars until the next one starts after `until`. */
  private fill(until: number): void {
    while (this.nextBarAt < until) {
      if (this.trackBars && this.taken >= this.trackBars) {
        if (!this.settings.repeat) return;
        // A saved generator track repeats from its top, wherever it was started (a seek).
        this.stream = this.open(this.seed);
        this.taken = 0;
        this.lungs = newLungs();
      }
      const raw = this.stream.next();
      // A Jingle Bells tune is sounded as its band's (engine/src/lofi-jingle.ts): the band's kit, room and players.
      const shaped = this.settings.shape ? this.settings.shape(raw) : raw;
      const bar = bandBar(shaped);
      this.taken++;
      const spb = 60 / bar.tune.bpm;
      const at = this.nextBarAt;
      // The band plays the bar (lib/lofi-perform.ts): the drums in the style's pocket, a
      // strummed guitar's chords fingered and strummed, a lead guitar's bends and slides.
      const keysV = bar.voices?.keys ?? bar.tune.style.keys;
      const leadV = liveLead(bar.voices?.lead ?? bar.tune.style.lead);
      for (const note of perform(bar, spb, keysV, leadV, this.lungs)) {
        const lead = note.voice === 'hey' && isShoutPhrase(note.mod ?? 0) ? SHOUT_LEAD : 0;
        this.queue.push({ at: at + note.beat * spb, spb, note, bar, lanes: this.lanes, lead });
      }
      this.marks.push({ at, bar: shaped, pos: this.taken - 1 });
      BK.prepare(this.ctx, bar.tune);
      SC.prepare(this.ctx, bar);
      this.nextBarAt = at + lofiBarBeats(bar.tune) * spb;
      this.prepareNext();
    }
  }

  /** Play every queued note and bar change due before `until`. */
  private flush(until: number): void {
    const now = this.ctx.currentTime;
    const due = this.queue.filter(q => q.at - q.lead < until);
    if (due.length) this.queue = this.queue.filter(q => q.at - q.lead >= until);
    for (const q of due) {
      if (q.at < now - 0.05) continue;   // a stalled page: drop it rather than pile notes up late
      this.play(q);
    }
    const marks = this.marks.filter(m => m.at < until);
    if (marks.length) this.marks = this.marks.filter(m => m.at >= until);
    for (const m of marks) {
      // A mark carries the bar as written, for whoever shows it; the station sets itself by the bar's band.
      const band = bandBar(m.bar);
      if (m.bar.index === 0 || !this.styled) { this.applyStyle(band.tune.style, Math.max(m.at, now), band.tune.mood); this.styled = true; }
      this.lastOpen = m.bar.open;
      this.markSection(band, Math.max(m.at, now));
      if (!this.electroBus.isActive()) {
        this.tone.frequency.setTargetAtTime(this.cutoff(m.bar.open), Math.max(m.at, now), 0.5);
        this.drumTone.frequency.setTargetAtTime(drumCutoff(this.cutoff(m.bar.open)), Math.max(m.at, now), 0.5);
      }
      if (this.running && typeof setTimeout === 'function') {
        const timer = setTimeout(() => {
          this.announcements.delete(timer);
          this.current = m.bar;
          this.currentAt = m.at;
          this.currentPos = m.pos;
          this.onBar?.(m.bar);
        }, Math.max(0, (m.at - this.ctx.currentTime) * 1000));
        this.announcements.add(timer);
      }
    }
  }

  private play({ at, spb, note, bar, lanes }: Queued): void {
    const t = Math.max(at, this.ctx.currentTime);
    // A featured bird is a hook laid over the band, not the band: an outro's fade leaves it whole.
    const seated = DRUMS.has(note.voice) ? 10 ** ((DRUM_SEAT[bar.tune.mood] ?? 0) / 20) : 1;
    const vel = note.vel * seated * ((note.voice === 'magpie' || note.voice === 'kookaburra') && readBird(note.mod ?? 0).featured ? 1 : bar.level);
    if (DRUMS.has(note.voice) && !this.settings.drums) return;
    // An oompa band plays its own drums, unless a person chose a kit (lib/lofi-oompa.ts).
    if (DRUMS.has(note.voice) && OB.bandDrums(bar, this.settings.kit) && OB.drum(this.kit, lanes.drums, note, t, vel, bar, this.kitOf(bar.tune))) return;
    const k = this.kit;
    const st = bar.tune.style;
    const len = note.dur * spb;
    // A dance tune changes instruments between sections; the bar says which it plays.
    const keysV = bar.voices?.keys ?? st.keys;
    // A retired lead (an old saved tune's) plays the lead that took its place.
    const leadV = liveLead(bar.voices?.lead ?? st.lead);
    const bassV = bar.voices?.bass ?? st.bass;
    const snareV = bar.voices?.snare ?? st.snare;
    const hatsV = bar.voices?.hats ?? st.hats;
    // A slice of a chopped break plays its stretch of the tune's recording (lib/lofi-break-kit.ts);
    // a kick slice pumps the music as a kick does.
    if (isSliceNote(note)) {
      BK.playSlice(k, lanes.drums, note, bar, t, vel);
      if (note.voice === 'kick') {
        this.duck(t, st.duck, spb);
        BS.duck(lanes.bass, Math.max(this.ctx.currentTime, t - 0.02), st.duck);
      }
      return;
    }
    // A break's note (drum and bass's top loop) plays on the break's kit through its filters
    // (lib/lofi-breaks.ts); its kick still pumps the music.
    if (isBreakNote(note)) {
      BR.playBreak(k, lanes.drums, note, bar, t, vel);
      if (note.voice === 'kick') {
        this.duck(t, st.duck, spb);
        BS.duck(lanes.bass, Math.max(this.ctx.currentTime, t - 0.02), st.duck);
        FB.pump(lanes.keys, Math.max(this.ctx.currentTime, t), st.duck);
      }
      return;
    }
    // Noosacore's didgeridoo drones softly under its quiet sections, and plays its one rhythm figure inside a full swell, in the bass's lane.
    if (note.voice === 'didge' && bar.tune.mood === 'noosa') {
      this.didge.play(k, lanes.bass, t, note.midi, note.vel, len, note.mod ?? 0, bar.tune.seed, bar.level * NOOSA_DIDGE);
      return;
    }
    switch (note.voice) {
      case 'keys': {
        // A future-bass chord's movement (engine/src/lofi-future.ts): its wub is swings a beat (the voice wants Hz).
        const m = note.mod ?? 0;
        // Jungle's stabs are thrown into its dub echo and spring (lib/lofi-dub.ts).
        if (DUB.dubbed(bar.tune.mood)) DUB.stab(k, lanes.keys, lanes.fx, bar, note.beat, t, len);
        // The chords given to the Didgeridoo or the Yidaki: a rhythm on its one note (music-state.ts shapeBar).
        if (keysV === 'didgeridoo' || keysV === 'yidaki') { this.didge.play(k, lanes.keys, t, note.midi, note.vel, len, m, bar.tune.seed, bar.level * VARIANT.keys[keysV], 'keys'); break; }
        if (keysV === 'catChoir' || keysV === 'catPluck') {
          const seat = this.ctx.createStereoPanner();
          seat.pan.value = ((note.midi % 7) - 3) * 0.19;
          seat.connect(lanes.keys);
          playCat(this.ctx, seat, t, keysV, note.midi, vel * VARIANT.keys[keysV], len, note.midi + bar.index);
        }
        else if (keysV === 'surf') SF.keys(k, lanes.keys, t, note.midi, vel * VARIANT.keys.surf, len, m);
        else if (keysV === 'combo') CO.keys(k, lanes.keys, t, note.midi, vel * VARIANT.keys.combo, len);
        else if (G.GUITAR_KEYS.has(keysV)) G.keys(keysV, k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len, m);
        else if (W.WORLD_KEYS.has(keysV)) W.keys(keysV, k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len);
        // The brass section blows each chord as hard as the tune says; its variant level is only a level.
        else if (keysV === 'brass') R.keys(k, lanes.keys, t, note.midi, vel, len, VARIANT.keys[keysV]);
        // The acoustic's strings and its knocks on the top (the performer's, in `mod`).
        else if (keysV === 'steel') V.steelKeys(k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len, m);
        else if (S.STRING_KEYS.has(keysV)) S.keys(k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len);
        else if (keysV === 'houseOrgan') houseOrgan(k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len);
        else if (EL.ELECTRO_KEYS.has(keysV)) EL.acidArp(k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len);
        else if (keysV === 'pumpStack') MS.pumpStack(k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len, spb);
        else if (keysV === 'modernPiano') MS.modernPiano(k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len);
        // The band's after-beats, one player to a chord tone (lib/lofi-oompa.ts); in its own tunes, through its fader.
        else if (keysV === 'horns') OB.horns(k, OB.bandLane(k, lanes.keys, bar), bar.tune.seed, t, note.midi, vel, len);
        else if (P.PIANO_KEYS.has(keysV)) P.grand(k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len);
        // Sherbert's supersaw is the layered future chord, held still (its stabs are the supersaw's own).
        else if (keysV === 'supersaw' && LAYERED_SAWS.has(bar.tune.mood)) FB.future(k, lanes.keys, t, note.midi, vel * VARIANT.keys.future, len, { rate: 0, bend: false, spb });
        else {
          const fm = readFuture(m);
          V.keys(keysV, k, lanes.keys, t, note.midi, vel * VARIANT.keys[keysV], len, { rate: fm.rate / spb, bend: fm.bend, dive: fm.dive, swell: fm.swell, gate: fm.gate, spb });
        }
        break;
      }
      case 'pad': {
        // A second keys instrument holding the chords under the keys (Mandopop's strings, C-Pop's pad).
        const padV = bar.voices?.pad ?? 'strings';
        const m = note.mod ?? 0;
        if (S.STRING_KEYS.has(padV)) S.keys(k, lanes.keys, t, note.midi, vel * VARIANT.keys[padV] * PAD_LEVEL, len);
        else if (P.PIANO_KEYS.has(padV)) P.grand(k, lanes.keys, t, note.midi, vel * VARIANT.keys[padV] * PAD_LEVEL, len);
        else V.keys(padV, k, lanes.keys, t, note.midi, vel * VARIANT.keys[padV] * PAD_LEVEL, len, { rate: (m % 16) / spb, bend: m >= 16 });
        break;
      }
      case 'bass': {
        // A wobble's, growl's or screech's swing is cycles a beat (the voice wants Hz); the
        // other basses' `mod` is how the note is played, passed as it is.
        const swings = bassV === 'wobble' || bassV === 'growl' || bassV === 'screech' || bassV === 'fog' || bassV === 'jump' || bassV === 'reese' || bassV === 'dropBass';
        const mod = swings ? (note.mod ?? 0) / spb : (note.mod ?? 0);
        const level = vel * bassVariant(bassV, bar) * 10 ** ((BASS_SEAT[bar.tune.mood] ?? 0) / 20);
        // The Didgeridoo: its drone, on the player that also plays its rhythm when the drone turns into one.
        if (bassV === 'didgeridoo') { this.didge.play(k, lanes.bass, t, note.midi, note.vel, len, note.mod ?? 0, bar.tune.seed, bar.level * VARIANT.bass.didgeridoo); break; }
        const tone = { bright: st.bright ?? 1, drive: st.drive ?? 1 };
        const take: BS.Take = (kit, out, at, midi, lvl, tn) => {
          // The tuba blows as hard as the note says; its seat is only a level. In the band's own tunes it plays through the band's fader.
          if (bassV === 'purr' || bassV === 'tomcat') playCat(kit.ctx, out, at, bassV, midi, lvl, len, bar.index);
          else if (bassV === 'tuba') OB.tuba(kit, OB.bandLane(kit, out, bar), bar.tune.seed, at, midi, vel, len, mod, lvl / Math.max(0.05, vel));
          else if (bassV === 'log') W.bass(kit, out, at, midi, lvl, len, mod, tn);
          else if (FO.FOUND_BASSES.has(bassV)) FO.bass(kit, out, at, midi, lvl);
          else if (H.HOUSE_BASSES.has(bassV)) H.bass(kit, out, at, midi, lvl, len, tn);
          else if (TALK.TALK_BASSES.has(bassV)) TALK.bass(bassV, kit, out, at, midi, lvl, len, mod, tn);
          else if (GA.GARAGE_BASSES.has(bassV)) GA.bass(kit, out, at, midi, lvl, len, mod, spb, tn);
          else if (EL.ELECTRO_BASSES.has(bassV)) EL.acidSaw(kit, out, at, midi, lvl, len, mod, tn);
          else if (bassV === 'fmPluck') MS.fmPluckBass(kit, out, at, midi, lvl, len, tn);
          else if (bassV === 'dropBass') MS.dropBass(kit, out, at, midi, lvl, len, mod, tn);
          else V.bass(bassV, kit, out, at, midi, lvl, len, mod, tn);
        };
        // The electronic styles play a bass note as a stack: a mono sub under the bass's
        // own sound, doubled and wide in a drop (lib/lofi-bass-stack.ts).
        if (BS.stacked(bar.tune.mood)) BS.bassNote(k, lanes.bass, bar, t, note.midi, level, len, tone, take);
        else take(k, lanes.bass, t, note.midi, level, tone);
        // In a chorus, a modern record puts a sine under its electric bass for the weight a
        // bass guitar alone does not give: only in the styles that do it, only in the drop,
        // where the song opens up, so the verses keep the bass guitar's own sound.
        if (SUB_UNDER.has(bar.tune.mood) && bar.section === 'drop' && SUB_BASSES.has(bassV)) V.sub(k, lanes.bass, t, V.mtof(note.midi), vel * 0.7, len);
        break;
      }
      case 'lead': {
        // An oompa tune's lines are the band's, each on its player through the band's fader
        // (lib/lofi-oompa.ts); a melody on a lead the band does not play goes on as any lead does.
        if (bar.tune.mood === 'oompa' && OB.line(k, OB.bandLane(k, lanes.lead, bar), bar, t, note.midi, vel, len, note.mod ?? 0, leadV)) break;
        const lift = SINGS_FAMILY.has(bar.tune.mood) ? SINGS_LEAD : 1;
        // The melody given to the Yidaki: its phrases played as calls, toots and sweeps on its one note (music-state.ts shapeBar).
        if (leadV === 'yidaki') { this.didge.play(k, this.leadSeat(lanes.lead, bar.tune.mood, 'didge'), t, note.midi, note.vel, len, note.mod ?? 0, bar.tune.seed, bar.level * lift * VARIANT.lead.yidaki, 'lead'); break; }
        // A note that starts as the last one ends, on the same instrument, is slurred onto
        // it: a wind glides from that pitch instead of tonguing a new attack.
        // A jazz soloist lays back: the lead's notes on the beat sit a little behind it, the
        // swung off-beats stay with the ride.
        const lt = LAID_BACK.has(bar.tune.mood) && Math.abs(note.beat - Math.round(note.beat)) < 0.01 ? t + LAY_BACK : t;
        const prev = this.lastLead;
        const gap = lt - prev.end;
        const from = prev.voice === leadV && gap > -0.25 && gap < SLUR_GAP && prev.midi !== note.midi ? prev.midi : undefined;
        this.lastLead = { end: lt + len, midi: note.midi, voice: note.answer ? '' : leadV, carry: !!note.carry };
        const play = (v: string, level: number, shift = 0, late = 0, pan = 0, how?: R.BrassPlay & LG.TakeHow): void => {
          // Every vocal chop sits in the chop's seat, whoever the singer.
          const chops = isChopLead(v);
          const dub = this.settings.mood === 'meowDub' && bar.section === 'drop';
          const seat = this.leadSeat(!dub && isCatLead(v) ? lanes.clearLead : lanes.lead, bar.tune.mood, chops ? 'chop' : v, pan);
          const at = lt + late;
          // A flautist's flags are the flute's own: an instrument doubling it reads the composer's articulation.
          const mod = v === leadV ? note.mod ?? 0 : composerMod(note.mod);
          if (chops) {
            // Who sings it (engine/src/lofi-chop-cast.ts): one voice, a baritone under her, a
            // children's choir or a group, each its own singer, a little apart. Arnhem Land's
            // group sings its hook under its lead seat, set for one voice (about 4 dB down).
            const cast = C.castOf(v, bar);
            const group = bar.tune.mood === 'arnhem' && cast.length > 1 ? ARNHEM_GROUP : 1;
            const stutterPan = C.chopPan(mod);
            for (const s of cast) {
              const voicePan = stutterPan || s.pan;
              C.chop(k, voicePan ? this.leadSeat(lanes.lead, bar.tune.mood, 'chop', voicePan) : seat, at + s.late, note.midi + shift + s.shift, level * s.level * group, len, mod, spb, (bar.tune.seed ^ s.salt) >>> 0, bar.index * 1000 + Math.round(note.beat * 48), s);
            }
            // Two-voice electronic duet: when a chop lead finishes a call phrase in a drop,
            // answer with a wide pitched-up female harmony in the gap plus subtle stereo repeat.
            if (usesElectroMixBus(bar.tune.mood) && bar.section === 'drop' && !stutterPan && !ownOnly(mod) && bar.index % 2 === 1 && note.beat + note.dur <= 3.1 && note.dur >= 0.4
              && !bar.notes.some(n => n.voice === 'lead' && n.beat > note.beat + 0.07)) {
              const pc = bar.tones[this.dropCount >= 2 ? 0 : 2] ?? note.midi % 12;
              const ansMidi = note.midi + (pc - note.midi + 120) % 12;
              const ansAt = at + len + 0.04;
              const ansDur = Math.max(0.18, Math.min(0.45, spb * 0.55));
              const ansMod = C.chopMod(C.readChop(mod)?.syllable ?? 0, C.CHOP_PLAIN, 0, true);
              const ansL = { voice: 'female' as const, shift: 0, speed: 1.12, level: 0.7, pan: -0.64, late: 0, salt: 0xd0e1, takes: 1 as const };
              const ansR = { voice: 'female' as const, shift: 0, speed: 1.12, level: 0.66, pan: 0.64, late: 0.011, salt: 0xd0e2, takes: 1 as const };
              C.chop(k, this.leadSeat(lanes.lead, bar.tune.mood, 'chop', ansL.pan), ansAt, ansMidi, level * ansL.level, ansDur, ansMod, spb, (bar.tune.seed ^ ansL.salt) >>> 0, bar.index * 1000 + 700, ansL);
              C.chop(k, this.leadSeat(lanes.lead, bar.tune.mood, 'chop', ansR.pan), ansAt + ansR.late, ansMidi, level * ansR.level, ansDur, ansMod, spb, (bar.tune.seed ^ ansR.salt) >>> 0, bar.index * 1000 + 701, ansR);
            }
          } else if (v === 'surf') SF.lead(k, seat, at, note.midi + shift, level, len, mod, spb);
          // The season's struck steel: a glockenspiel, a celesta, a music box (lib/lofi-festive.ts).
          else if (FE.FESTIVE_LEADS.has(v)) FE.lead(v, k, seat, at, note.midi + shift, level, len);
          // Percussive's tuned objects: slapped tubes, bottles, saucepans (lib/lofi-found.ts).
          else if (FO.FOUND_LEADS.has(v)) FO.lead(v, k, seat, at, note.midi + shift, level);
          // The Turntable: the melody's notes scratched on the tune's record (lib/lofi-scratches.ts).
          else if (v === 'turntable') SC.playTurntable(k, seat, bar, at, note.midi + shift, level, len);
          // The band's own horns as a lead in any style: a player of the oompa band (lib/lofi-oompa.ts).
          else if (OB.BAND_SOLOS.has(v)) OB.line(k, seat, bar, at, note.midi + shift, level, len, 0, v);
          else if (R.WIND_LEADS.has(v)) R.lead(v, k, seat, at, note.midi + shift, level, len, mod, from === undefined ? undefined : from + shift, how);
          else if (S.STRING_LEADS.has(v)) S.lead(v, k, seat, at, note.midi + shift, level, len, mod, from === undefined ? undefined : from + shift);
          else if (LG.LEAD_GUITARS.has(v)) LG.lead(v, k, seat, at, note.midi + shift, level, len, mod, from === undefined ? undefined : from + shift, how);
          else if (W.WORLD_LEADS.has(v as LofiStyle['lead'])) W.lead(v as LofiStyle['lead'], k, seat, at, note.midi + shift, level, len, mod, from === undefined ? undefined : from + shift);
          else if (EL.ELECTRO_LEADS.has(v)) EL.glideLead(k, seat, at, note.midi + shift, level, len, from === undefined ? undefined : from + shift);
          else if (v === 'crystalPluck') MS.crystalPluck(k, seat, at, note.midi + shift, level, len);
          else if (v === 'vocoderLead') MS.vocoderLead(k, seat, at, note.midi + shift, level, len, bar.tune.seed);
          else if (isCatLead(v)) {
            const singer = note.answer ? v === 'kitten' ? 'meow' : 'kitten' : v;
            const voice = dub && singer === 'kitten' ? 'dubKitten' : dub && singer === 'meow' ? 'dubMeow' : singer;
            // The M starts a call. A tied repeat of the same pitch keeps the vowel.
            const joined = !note.answer && prev.carry && prev.voice === v && gap > -0.13 && gap < 0.065;
            const previous = dub ? from : joined ? prev.midi : undefined;
            playCat(this.ctx, seat, at, voice, note.midi + shift, level, len, bar.index + Math.round(note.beat * 4),
              note.answer || previous === undefined ? undefined : previous + shift, note.carry);
          }
          else if (v === 'smoothVocal' || v === 'airVocal') {
            const answer = !!note.answer;
            const root = bar.tones[0] ?? 0;
            const interval = (note.midi + shift - root + 120) % 12;
            const joined = !answer && prev.voice === v && gap > -0.08 && gap < 0.055 && len > 0.1;
            const solo = bar.section === 'intro' && bar.layers.length === 1;
            const front = solo ? 1.55 : bar.section === 'break' ? 1.38 : 1;
            const held = usesElectroMixBus(bar.tune.mood) ? MS.heldSyllable(bar.tune.seed, bar.index, bar.section, answer) : undefined;
            // Join nearby pitches within the phrase, preserving long rests and answers.
            const next = held && bar.notes.find(n => n.voice === 'lead' && n.beat > note.beat + 0.065);
            const gapToNext = next ? (next.beat - note.beat) * spb : 0;
            const duration = next && !next.answer && gapToNext - len < 0.22 ? Math.max(0.025, gapToNext - 0.006) : len;
            if (v === leadV) this.lastLead.end = lt + duration;
            MS.smoothVocal(k, seat, at, note.midi + shift, level * front, duration, joined ? prev.midi + shift : undefined, bar.tune.seed, undefined, {
              held, answer, joined, strength: note.vel, airy: answer || v === 'airVocal',
              syllable: (bar.index % 8) * 3 + bar.notes.filter(n => n.voice === 'lead' && n.beat < note.beat - 0.07).length,
              anchored: interval === 0 || interval === 7,
            });
          }
          else V.lead(v as LofiStyle['lead'], k, seat, at, note.midi + shift, level, len, mod, from === undefined ? undefined : from + shift);
        };
        // A horn section: in the styles built on one, a horn's line is played by the
        // section (lib/lofi-winds.ts): a second horn in unison and a trombone an octave
        // under, each player a little out of tune and a little late, placed across the
        // stage, as a ska or soul section plays.
        const section = (R.HORN_SECTION.has(bar.tune.mood) || !!R.HORN_SECTION_IN[bar.tune.mood]?.has(bar.section)) && (leadV === 'trumpet' || leadV === 'sax');
        if (section) {
          // The section's brass falls off the long note that ends an eight-bar phrase, as a
          // ska or soul section does (the saxophone leading holds its note).
          const fall = bar.index % 8 === 7 && note.beat + note.dur >= 3.4 && note.dur >= 0.5 ? SECTION_FALL : 0;
          for (const p of R.hornSection(leadV, k)) play(p.voice, vel * (p.voice === leadV ? VARIANT.lead[leadV] : 1) * lift, p.shift, p.late, p.pan, { detune: p.detune, straight: true, gain: p.level, fall });
        } else if (LG.DOUBLED.has(leadV)) {
          // A double-tracked guitar (lib/lofi-lead-guitars.ts): the part played twice, a take
          // on each side, each with its own timing, tuning, picking and amp.
          for (const p of LG.doubleTrack(leadV, k)) play(p.voice, vel * p.strength * VARIANT.lead[leadV] * lift, p.shift, p.late, p.pan, { detune: p.detune, gain: p.level, second: p.second });
        } else play(leadV, vel * VARIANT.lead[leadV] * lift);
        // An echo throw: a phrase's last lead note (the fourth bar's, held at least half a
        // beat) thrown into the echo in the styles that throw, the send closing after the note.
        if (THROWS.has(bar.tune.mood) && bar.index % 4 === 3 && note.beat + note.dur >= 3.4 && note.dur >= 0.5 && bar.section !== 'intro') {
          const base = ECHO_ALWAYS.has(bar.tune.mood) ? ECHO_BED : 0;
          this.echoSend.gain.setTargetAtTime(THROW_LEVEL, lt, 0.01);
          this.echoSend.gain.setTargetAtTime(base, lt + len, 0.05);
        }
        // A doubled drop: a second instrument plays the same note a little quieter.
        // A lead's own ornament (a harp's run, a chop's stutter or reversed swell): a doubling instrument leaves it out.
        const double = bar.voices?.double && liveLead(bar.voices.double);
        // A surf lead's glissando is the lead's own, as an ornament is.
        const glide = leadV === 'surf' && ((note.mod ?? 0) % ELECTRIC_FRET & SURF_GLISS) !== 0;
        if (double && !ownOnly(note.mod) && !glide) play(double, vel * VARIANT.lead[double] * lift * 0.7);
        break;
      }
      case 'didge': {
        // The didgeridoos over the band: a drone with the bass, the rhythm with the chords, the solo in the lead's seat.
        const role = readDidge(note.mod ?? 0).role;
        const solo = role === DIDGE_LEAD;
        const lift = solo && SINGS_FAMILY.has(bar.tune.mood) ? SINGS_LEAD : 1;
        // Arnhem Land's lead seat is set for its singing; its Yidaki's answers and solo take back that seat's lift.
        const arnhem = bar.tune.mood === 'arnhem' ? arnhemDidgeLift(bar.tune.seed) * (solo ? ARNHEM_YIDAKI_SEAT : 1) : 1;
        this.didge.play(k, solo ? this.leadSeat(lanes.lead, bar.tune.mood, 'didge') : role === 0 ? lanes.bass : lanes.keys, t, note.midi, note.vel, len, note.mod ?? 0, bar.tune.seed, bar.level * lift * arnhem * (DIDGE_CAMEO_LEVEL[bar.tune.mood] ?? 1));
        break;
      }
      case 'fill': {
        // Yacht rock's guitar fills, on the chorused guitar, seated with the lead and a little under the tune.
        const lift = SINGS_FAMILY.has(bar.tune.mood) ? SINGS_LEAD : 1;
        LG.lead('chorus', k, this.leadSeat(lanes.lead, bar.tune.mood, 'chorus'), t, note.midi, vel * VARIANT.lead.chorus * lift * FILL_LEVEL, len, note.mod ?? 0);
        break;
      }
      case 'crash': D.crash(k, lanes.drums, t, vel, this.kitOf(bar.tune)); break;
      case 'riser':
        if (usesElectroMixBus(bar.tune.mood)) {
          const dark = ['dnbDeep', 'dnbDark', 'dubstep'].includes(bar.tune.mood);
          MS.reverseCrash(k, lanes.fx, t, vel * RISER_LEVEL, len, dark);
        } else V.riser(k, lanes.fx, t, vel * RISER_LEVEL, len);
        break;
      case 'coin': V.coin(k, lanes.fx, t, note.midi, vel, note.mod ?? 0); break;
      case 'sparkle': V.sparkle(k, lanes.fx, t, note.midi, vel, len, note.mod ?? 4); break;
      case 'game': V.game(k, lanes.fx, t, note.midi, vel, note.mod ?? 0); break;
      case 'fm':
        // A 16-bit console's FM effect (lib/lofi-console-fx.ts); a rewind also stops the tape under the music.
        playConsoleFx(k, lanes.fx, t, note.midi, vel * 10 ** ((FM_SEAT[bar.tune.mood] ?? 0) / 20), note.mod ?? 0, len, spb);
        if (stopsTape(note.mod ?? 0) && this.mix.fx > 0) this.tapeStop(t, len);
        break;
      case 'magpie': V.magpie(k, lanes.fx, t, note.midi, vel, len, note.mod ?? 0); break;
      case 'kookaburra': V.kookaburra(k, lanes.fx, t, note.midi, vel, note.mod ?? 0, len); break;
      // The coast's birds (lib/lofi-coast-birds.ts): a whipbird pair calling, rainbow lorikeets.
      case 'whipbird': playWhipbird(this.ctx, lanes.fx, t, note.midi, vel, note.mod ?? 0, bar.tune.seed); break;
      case 'lorikeet': playLorikeets(this.ctx, lanes.fx, t, note.midi, vel, len, note.mod ?? 0, bar.tune.seed); break;
      case 'nature': this.sustain(playNature(this.ctx, lanes.nature, t, note.midi, vel, len, note.mod ?? 0, bar.tune.seed, bar.index * 64 + Math.round(note.beat * 8))); break;
      // The sea on the shore (lib/lofi-waves.ts), with the place's sounds after the tone filter, as a field recording would be.
      case 'wave': this.sustain(playWave(this.ctx, lanes.nature, t, vel, len, note.mod ?? 0, bar.tune.seed, bar.index * 64 + Math.round(note.beat * 8))); break;
      case 'grain': this.sustain(playGrain(this.ctx, lanes.fx, t, note.midi, vel, len, note.mod ?? 0, bar.tune.seed)); break;
      case 'glitch':
        if (readGlitch(note.mod ?? 0).kind === 'repeat') {
          this.repeater ??= new BeatRepeat(this.ctx, this.mixed, this.shaper);
          this.repeater.repeat(t, repeatSlice(note.mod ?? 0, spb), len);
        } else playGlitch(this.ctx, lanes.fx, t, note.midi, vel, len, note.mod ?? 0, bar.tune.seed, bar.index * 64 + Math.round(note.beat * 8));
        break;
      case 'tom': D.tom(k, lanes.drums, t, note.midi, vel, this.kitOf(bar.tune)); break;
      case 'perc': {
        // Salsa's percussion (lib/lofi-latin-perc.ts); a güiro's scrape is as long as its note.
        // Arnhem Land's bilma, the hardwood clapsticks (lib/lofi-bilma.ts), pitched by the note.
        if (LOFI_PERCUSSION[note.mod ?? 0] === 'bilma') { BI.play(k, lanes.drums, t, note.midi, vel); break; }
        // The season's: sleigh bells, a tubular bell, the timpani, castanets and the whip (lib/lofi-festive.ts).
        const festive = LOFI_PERCUSSION[note.mod ?? 0] as FE.FestiveKind;
        if (FE.FESTIVE_PERCUSSION.includes(festive)) { FE.perc(k, lanes.drums, t, note.midi, vel, festive, len, bar.tune.seed); break; }
        // Percussive's found objects (lib/lofi-found.ts); a sweep or a saw is as long as its note.
        const object = LOFI_PERCUSSION[note.mod ?? 0] as FO.FoundKind;
        if (FO.FOUND_PERCUSSION.includes(object)) { FO.perc(k, lanes.drums, t, note.midi, vel, object, len); break; }
        const latin = LOFI_PERCUSSION[note.mod ?? 0] as LP.LatinKind;
        if (LP.LATIN_PERCUSSION.includes(latin)) { LP.perc(k, lanes.drums, t, note.midi, vel, latin, len); break; }
        if ((note.mod ?? 0) >= W.WORLD_PERC_FROM) W.perc(k, lanes.drums, t, note.midi, vel, note.mod ?? 0);
        else V.perc(k, lanes.drums, t, note.midi, vel, note.mod ?? 0);
        break;
      }
      case 'vox': {
        // Drum and bass's chopped voice (the composer's VOX_FIGURES): on electronic moods,
        // expand into a wide stereo pitched-up female harmony answer with optional deepMachine
        // center baritone anchor on downbeats.
        const seat = this.leadSeat(lanes.lead, bar.tune.mood, 'chop');
        if (usesElectroMixBus(bar.tune.mood)) {
          const femL = { voice: 'female' as const, shift: this.dropCount >= 2 ? 7 : 0, speed: 1.12, level: 0.72, pan: -0.58, late: 0, salt: 0xf0a1, takes: 1 as const };
          const femR = { voice: 'female' as const, shift: this.dropCount >= 2 ? 7 : 0, speed: 1.12, level: 0.68, pan: 0.58, late: 0.009, salt: 0xf0a2, takes: 1 as const };
          const takeId = bar.index * 1000 + Math.round(note.beat * 48);
          C.chop(k, this.leadSeat(lanes.lead, bar.tune.mood, 'chop', femL.pan), t, note.midi + femL.shift, vel * VOX_LEVEL * femL.level, len, 0, spb, (bar.tune.seed ^ femL.salt) >>> 0, takeId, femL);
          C.chop(k, this.leadSeat(lanes.lead, bar.tune.mood, 'chop', femR.pan), t + femR.late, note.midi + femR.shift, vel * VOX_LEVEL * femR.level, len, 0, spb, (bar.tune.seed ^ femR.salt) >>> 0, takeId + 1, femR);
          if (note.beat < 1.5 && (this.dropCount >= 2 || bar.tune.mood === 'brostep' || bar.tune.mood === 'electro' || bar.tune.mood === 'dnbDark')) {
            const barAnchor = { voice: 'deepMachine' as const, shift: -24, speed: 1, level: 0.44, pan: 0, late: 0, salt: 0xd33b, takes: 2 as const };
            C.chop(k, seat, t, note.midi + barAnchor.shift, vel * VOX_LEVEL * barAnchor.level, len, 0, spb, (bar.tune.seed ^ barAnchor.salt) >>> 0, takeId + 2, barAnchor);
          }
          break;
        }
        for (const s of C.castOf('chop', bar)) C.chop(k, s.pan ? this.leadSeat(lanes.lead, bar.tune.mood, 'chop', s.pan) : seat, t + s.late, note.midi + s.shift, vel * VOX_LEVEL * s.level, len, 0, spb, (bar.tune.seed ^ s.salt) >>> 0, bar.index * 1000 + Math.round(note.beat * 48), s);
        break;
      }
      case 'ruff': {
        const side = this.ctx.createStereoPanner();
        side.pan.value = bar.index % 4 === 1 ? 0.24 : -0.21;
        side.connect(lanes.clearFx);
        playCat(this.ctx, side, t, 'ruff', note.midi, vel * 0.285, len, bar.index);
        break;
      }
      case 'cat': {
        const kind = CAT_CALLS[note.mod ?? 0] ?? 'mrrp';
        const side = this.ctx.createStereoPanner();
        side.pan.value = bar.index % 8 < 4 ? 0.56 : -0.56;
        side.connect(this.settings.mood === 'meowDub' && bar.section === 'drop' ? lanes.fx : lanes.clearFx);
        playCat(this.ctx, side, t, kind, note.midi, vel * (kind === 'hiss' ? 0.16 : 0.27), len, bar.index);
        break;
      }
      case 'hey':
        // The band's phrases are said by the formant voice, each call its own take.
        if (isShoutPhrase(note.mod ?? 0)) bandShout(k, lanes.fx, t, note.midi, vel, note.mod ?? 0, spb, tuneVoice(bar), `${bar.index}|${note.beat}`);
        else V.hey(k, lanes.fx, t, note.midi, vel, note.mod ?? 0);
        break;
      case 'layer': {
        // The croak laid over the bass (never on its own), played as the croak plays its notes.
        if (isOverNote(note)) {
          const over = bar.voices?.over;
          if (over) BS.overNote(k, lanes.bass, bar, note, { bright: st.bright ?? 1, drive: st.drive ?? 1 }, (out, level, how, tone) => V.bass(over, k, out, t, note.midi, level * VARIANT.bass[over], len, how, tone));
          break;
        }
        // The layered basses join the stack where the style has one (lib/lofi-bass-stack.ts).
        const stack = BS.stacked(bar.tune.mood);
        if (note.mod === 2) {
          if (stack) BS.stab(k, lanes.bass, bar, t, note.midi, vel, (out) => BL.stab(k, out, t, note.midi, vel));
          else BL.stab(k, lanes.bass, t, note.midi, vel);
          break;
        }
        // The travelling line glides from its last note when it follows straight on.
        const glide = t - this.lastTravel.end < 0.03 ? this.lastTravel.midi : undefined;
        this.lastTravel = { end: t + len, midi: note.midi };
        BL.travel(k, lanes.bass, t, note.midi, vel, len, glide, stack ? BS.travelOuts(k, lanes.bass, bar, t, note.midi, vel, len) ?? undefined : undefined);
        break;
      }
      case 'tag': {
        const delivery = note.mod ?? 0;
        const lane = LOFI_TAGS[delivery] === 'meowee' ? lanes.clearFx : lanes.fx;
        lollyTag(k, lane, t, note.midi, vel, delivery, 60 / bar.tune.bpm, tuneVoice(bar), this.echoTimes[0]);
        break;
      }
      case 'bwah': {
        // A bass shot's `mod` is the shot, plus 4 for each swing a beat (the voice wants Hz).
        const m = note.mod ?? 0;
        const tone = { bright: st.bright ?? 1, drive: st.drive ?? 1 };
        if (BS.stacked(bar.tune.mood)) BS.shot(k, lanes.bass, bar, t, note.midi, vel, len, (out) => V.bwah(k, out, t, note.midi, vel, len, m % 4, Math.floor(m / 4) / spb, { ...tone, sub: false }));
        else V.bwah(k, lanes.bass, t, note.midi, vel, len, m % 4, Math.floor(m / 4) / spb, tone);
        break;
      }
      case 'phaser': V.phaser(k, lanes.fx, t, note.midi, vel, len, note.mod ?? 0); break;
      case 'siren': DUB.siren(k, lanes.keys, lanes.fx, bar, t, note.midi, vel, len, note.mod ?? 0); break;
      // Trailer's hits (lib/lofi-trailer.ts): the music gives a full impact room, as it does a kick.
      case 'impact':
        TR.impact(k, lanes.fx, t, note.midi, vel, len, note.mod ?? 0);
        if ((note.mod ?? 0) !== 2) this.duck(t, st.duck, spb);
        break;
      case 'braam': TR.braam(k, lanes.fx, t, note.midi, vel, len, note.mod ?? 0); break;
      case 'subdrop': TR.subdrop(k, lanes.fx, t, note.midi, vel, len); break;
      case 'scratch': SC.playScratch(k, lanes.fx, bar, t, note.midi, vel, len, note.mod ?? 0); break;
      case 'blip': V.blip(k, lanes.fx, t, note.midi, vel, note.mod ?? 0); break;
      case 'soar':
        if (BS.stacked(bar.tune.mood)) BS.soar(k, lanes.bass, bar, t, note.midi, vel, len, note.mod === 1);
        else V.soar(k, lanes.bass, t, note.midi, vel, len, note.mod === 1);
        break;
      case 'kick': {
        const kit = this.kitOf(bar.tune);
        if (usesElectroDrums(bar.tune.mood, this.settings.kit)) electroKick(k, lanes.drums, t, vel, st.kick, st.kickLen, bar.tune.mood);
        else D.kick(k, lanes.drums, t, vel, st.kick, st.kickLen, kit.kick, kit);
        this.duck(t, st.duck, spb);
        BS.duck(lanes.bass, Math.max(this.ctx.currentTime, t - 0.02), st.duck);   // a stack's sub dips further
        FB.pump(lanes.keys, Math.max(this.ctx.currentTime, t), st.duck);   // and the future chords pump hardest
        break;
      }
      case 'snare': {
        const kit = this.kitOf(bar.tune);
        // A section given the cross-stick plays its snare hits on the rim.
        if (bar.voices?.snare === 'rim') { D.rim(k, lanes.drums, t, vel * VARIANT.snare.rim, kit); break; }
        // A snare note the drummer holds (a `dur`) is a press roll (lib/lofi-perform.ts).
        if (note.dur > 0 && snareV === 'snare') { D.press(k, lanes.drums, t, vel, st.snareTone, kit); break; }
        const sTone = st.snareTone * 2 ** ((note.mod ?? 0) / 12);
        if (usesElectroDrums(bar.tune.mood, this.settings.kit)) {
          electroSnare(k, lanes.drums, t, vel * VARIANT.snare[snareV], sTone, kit, snareV === 'clap' || snareV === 'stack');
        } else {
          // A roll that climbs (Sherbert's builds) tunes each hit up by its `mod` in semitones.
          D.snare(snareV === 'rim' ? 'snare' : snareV, k, lanes.drums, t, vel * VARIANT.snare[snareV], sTone, kit);
        }
        if (note.vel > 0.5) this.duck(t, st.duck * 0.45, spb);   // a backbeat, not a ghost: the music gives it a little room
        break;
      }
      case 'rim': {
        // A section given another snare plays its rim hits on that snare instead.
        const over = bar.voices?.snare;
        if (over && over !== 'rim') D.snare(over, k, lanes.drums, t, vel * VARIANT.snare[over], st.snareTone, this.kitOf(bar.tune));
        else D.rim(k, lanes.drums, t, vel * VARIANT.snare.rim, this.kitOf(bar.tune));
        break;
      }
      case 'hat': {
        const kit = this.kitOf(bar.tune);
        // A `mod` of 2 is the hat's foot (the pedal), whatever the hats are played on; a `mod` of 3 the ride's bell (lib/lofi-perform.ts).
        if (note.mod === 2) D.pedal(k, lanes.drums, t, vel, st.hatTone, kit);
        else if (note.mod === HAT_BELL) D.ride(k, lanes.drums, t, vel, st.hatTone, kit, true);
        else if (usesElectroDrums(bar.tune.mood, this.settings.kit) && hatsV !== 'shaker' && hatsV !== 'none') {
          if (hatsV === 'ride') electroRide(k, lanes.drums, t, vel * VARIANT.hats[hatsV], st.hatTone, kit);
          else electroHat(k, lanes.drums, t, vel * VARIANT.hats[hatsV], st.hatTone, false, note.mod === 1, kit);
        } else D.hat(hatsV, k, lanes.drums, t, vel * VARIANT.hats[hatsV], st.hatTone, false, note.mod === 1, kit);
        break;
      }
      case 'openHat': {
        const kit = this.kitOf(bar.tune);
        if (usesElectroDrums(bar.tune.mood, this.settings.kit) && hatsV !== 'shaker' && hatsV !== 'none') {
          electroHat(k, lanes.drums, t, vel * VARIANT.hats[hatsV], st.hatTone, true, false, kit);
        } else D.hat(hatsV, k, lanes.drums, t, vel * VARIANT.hats[hatsV], st.hatTone, true, false, kit);
        break;
      }
    }
  }

  /**
   * Stop the tape under the music over `seconds` from `t`, as a tape machine's motor cut
   * does: a delay line after the record head stretches so the keys, lead, bass and effects
   * slow to a halt (the drums keep their own path), then snaps back on the next bar's first beat.
   * The delay line is put in when a tune first stops its tape, at no delay, so a station
   * that never does is wired as before.
   */
  private tapeStop(t: number, seconds: number): void {
    if (!this.tape) {
      this.tape = this.ctx.createDelay(TAPE_MAX);
      this.tape.delayTime.value = 0;
      this.wow.disconnect(this.tone);
      this.wow.connect(this.tape).connect(this.tone);
    }
    const len = Math.min(seconds, (TAPE_MAX - 0.02) * 2.6);
    this.tape.delayTime.setValueCurveAtTime(tapeStopCurve(0, len), t, len);
    this.tape.delayTime.setValueAtTime(0, t + len);
  }

  /** Dip the music under a kick (per-stem sidechain on electronic moods, gentle master dip elsewhere). */
  private duck(t: number, depth: number, spb = 0.5): void {
    if (this.electroBus.isActive()) {
      this.electroBus.pump(t, depth, spb);
      return;
    }
    const g = this.music.gain;
    const at = Math.max(this.ctx.currentTime, t - 0.02);
    g.setTargetAtTime(1 - 0.26 * depth, at, 0.006);
    g.setTargetAtTime(1, at + 0.05, 0.11);
  }

  /**
   * What the arrangement does to the sound, bar by bar: the room grows in the quiet
   * sections and tightens in a drop; through a build (in the styles built on drops) a
   * high-pass climbs on the music, a bar at a time, and opens wide the moment the drop
   * arrives; and the echo keeps the tempo.
   */
  private markSection(bar: LofiBar, at: number): void {
    if (bar.section === 'drop' && this.lastSection !== 'drop') this.dropCount++;
    this.lastSection = bar.section;
    const spb = 60 / bar.tune.bpm;
    if (BS.stacked(bar.tune.mood)) BS.mark(this.kit, this.lanes.bass, bar, at, bar.section === 'build' ? this.buildBars + 1 : 0);
    BR.markBreak(this.kit, this.lanes.drums, bar, at, bar.section === 'build' ? this.buildBars + 1 : 0, 8);
    // In a drop the future-bass chords pump on every beat, as a producer's sidechain does,
    // whatever the half-time kick plays (lib/lofi-future.ts; nothing where no such chord plays).
    if (bar.section === 'drop') for (let b = 0; b < lofiBarBeats(bar.tune); b++) FB.pump(this.lanes.keys, at + b * spb, bar.tune.style.duck);
    BK.markChop(this.kit, this.lanes.drums, bar, at, bar.section === 'build' ? this.buildBars + 1 : 0, 4);
    for (const d of this.echoTimes) d.delayTime.setValueAtTime(Math.min(1.9, 0.75 * spb), at);
    // A band's hall is the same room all tune; the other styles' room follows the section.
    const room = bar.tune.mood === 'oompa' ? 1 : SECTION_ROOM[bar.section] ?? 1;
    if (room !== this.sectionRoom && !this.inHall) {
      this.sectionRoom = room;
      this.reverbSend.gain.setTargetAtTime(BUS.reverb * this.mix.reverb * this.colour.room * room, at, 0.6);
      // The drums' room follows the style's room, more gently than the music's: a grunge kit in a big room, a punk one tight.
      this.drumRoom.gain.setTargetAtTime(DRUM_ROOM * this.mix.reverb * room * Math.sqrt(this.colour.room), at, 0.6);
    }
    this.echoSend.gain.setTargetAtTime(ECHO_ALWAYS.has(bar.tune.mood) ? ECHO_BED : 0, at, 0.2);
    const barBeats = lofiBarBeats(bar.tune);
    const barSec = barBeats * spb;
    if (this.electroBus.isActive()) {
      if (bar.section === 'build') this.buildBars++;
      else this.buildBars = 0;
      const isLastBuild = bar.breath !== undefined;
      if (bar.breath !== undefined) {
        // Gate after the room and echo so even long releases leave a real breath.
        const gate = this.breathGate.gain;
        const stop = at + bar.breath * spb;
        gate.setValueAtTime(1, stop - 0.018);
        gate.linearRampToValueAtTime(0, stop);
        gate.setValueAtTime(0, at + barSec - 0.004);
        gate.linearRampToValueAtTime(1, at + barSec);
      }
      const auto = sectionAutomationFor(bar.section, bar.open, this.buildBars, isLastBuild);
      // Smooth bar-long low-pass filter sweep preserving uncompressed air in drops.
      this.tone.frequency.cancelScheduledValues(at);
      this.tone.frequency.setValueAtTime(this.cutoff(auto.openFrom), at);
      this.tone.frequency.linearRampToValueAtTime(this.cutoff(auto.openTo), at + barSec);
      this.drumTone.frequency.cancelScheduledValues(at);
      this.drumTone.frequency.setValueAtTime(drumCutoff(this.cutoff(auto.openFrom)), at);
      this.drumTone.frequency.linearRampToValueAtTime(drumCutoff(this.cutoff(auto.openTo)), at + barSec);
      // Continuous high-pass build sweep snapping cleanly open at drop bar 1.
      this.sweep.frequency.cancelScheduledValues(at);
      if (bar.section === 'build') {
        this.sweep.frequency.setValueAtTime(Math.max(20, auto.hpFrom), at);
        this.sweep.frequency.exponentialRampToValueAtTime(Math.max(20, auto.hpTo), at + barSec);
      } else {
        this.sweep.frequency.setValueAtTime(20, at);
      }
      // Smooth reverb bloom across breakdowns/outros, tight punch in drops.
      if (!this.inHall) {
        const baseRev = BUS.reverb * this.mix.reverb * this.colour.room;
        this.reverbSend.gain.cancelScheduledValues(at);
        this.reverbSend.gain.setValueAtTime(baseRev * auto.roomFrom, at);
        this.reverbSend.gain.linearRampToValueAtTime(baseRev * auto.roomTo, at + barSec);
        this.drumRoom.gain.setTargetAtTime(DRUM_ROOM * this.mix.reverb * auto.roomTo * Math.sqrt(this.colour.room), at, 0.25);
      }
      this.electroBus.setOttWet(auto.ottWet, at, barSec);
      return;
    }
    if (bar.section === 'build' && SWEEPS.has(bar.tune.mood)) {
      this.buildBars++;
      const to = Math.min(900, 40 * 2 ** (this.buildBars * 1.05));
      this.sweep.frequency.setValueAtTime(Math.max(20, this.sweep.frequency.value), at);
      this.sweep.frequency.exponentialRampToValueAtTime(to, at + barBeats * spb);
    } else if (this.buildBars > 0) {
      this.buildBars = 0;
      this.sweep.frequency.cancelScheduledValues(at);
      this.sweep.frequency.setValueAtTime(20, at);   // the drop: the music comes back whole
    }
  }

  // ── sound ─────────────────────────────────────────────────────────────────

  /** A new tune's colour: wobble, room, tone and grit, from the moment it starts. */
  private applyStyle(style: LofiStyle, at: number, mood?: LofiMood): void {
    this.colour = style;
    const bandMood = lofiBand(mood ?? this.settings.mood);
    const electronic = usesElectroMixBus(bandMood);
    this.electroBus.setMood(bandMood, at);
    this.echoHp.frequency.setTargetAtTime(electronic ? 420 : 20, at, 0.08);
    this.echoDarken.frequency.setTargetAtTime(electronic ? 5200 : 3200, at, 0.08);
    // Future-bass chords build their sounds while the intro plays (lib/lofi-future.ts).
    if (style.keys === 'future') FB.warm(this.kit);
    // A band plays in its hall; every other tune in the station's own room.
    this.inHall = mood === 'oompa';
    if (this.inHall && !this.hall) {
      this.hall = OB.hall(this.ctx, this.seed, this.tone);
      for (const g of [this.keysBus, this.bassBus, this.leadBus, this.drumBus]) g.connect(this.hall.input);
    }
    this.hall?.send.gain.setTargetAtTime(this.inHall ? OB.HALL_SEND * this.mix.reverb * style.room : 0, at, 0.1);
    this.drumRoom.gain.setTargetAtTime(this.inHall ? 0 : DRUM_ROOM * this.mix.reverb * this.sectionRoom * Math.sqrt(style.room), at, 0.1);
    const grit = style.crunch ? GRIT_MIX : 0;
    this.crunch.gain.setTargetAtTime(grit / GRIT_LIFT, at, 0.1);
    this.dry.gain.setTargetAtTime(1 - grit, at, 0.1);
    this.reverbSend.gain.setTargetAtTime(this.inHall ? 0 : BUS.reverb * this.mix.reverb * style.room * this.sectionRoom, at, 0.1);
    this.applyTexture(0.3);
  }

  private cutoff(open: number): number {
    const top = MOOD_TONE[this.settings.mood] * this.colour.tone * (1 - 1.05 * this.settings.texture * TEXTURE_MAX);
    const bottom = 900;
    return bottom * (top / bottom) ** Math.max(0, Math.min(1, open));
  }

  private applyTexture(glide: number): void {
    const x = this.settings.texture * TEXTURE_MAX;
    const now = this.ctx.currentTime;
    const set = (p: AudioParam, v: number): void => { if (glide) p.setTargetAtTime(v, now, glide); else p.value = v; };
    // Delay-time depths in seconds. At full texture: about 8 cents of pitch from the
    // eccentric pull, 6 from the drift (more at a warped spot) and 4 from the flutter;
    // at none, a quarter of that, since a little unevenness is what a record sounds like.
    const w = this.colour.wow;
    set(this.wowDepth.gain, (0.00033 + x * 0.0025) * w);
    set(this.driftDepth.gain, (0.0003 + x * 0.002) * w);
    set(this.flutterDepth.gain, (0.00001 + x * 0.00011) * w);
    set(this.toneWander.gain, this.cutoff(this.lastOpen) * (0.03 + x * 0.12));
    const tex = BUS.texture * this.mix.texture;
    // Crackle and hiss: none at the bottom of the slider, a little at the middle (the
    // balance Andy set in the lab), then a steep climb, so the top half of the slider
    // goes from a faint surface to a worn record. They had run in a straight line
    // to a top 38 dB under the music, and the slider seemed to do nothing. A cleaner
    // genre starts with less dust and reaches the same full dust at the top.
    const t = this.settings.texture;
    const amount = this.colour.dust + (1 - this.colour.dust) * t * t;
    const dust = tex * amount * DUST_MID * (t / 0.5) ** 3;
    set(this.crackle.gain, 0.06 * dust);
    set(this.hiss.gain, 0.0053 * dust);
    set(this.rain.gain, (this.settings.mood === 'rainy' || this.settings.mood === 'lofiDrift') ? (0.03 + x * 0.016) * tex : 0);
    set(this.tone.frequency, this.cutoff(this.lastOpen));
    set(this.drumTone.frequency, drumCutoff(this.cutoff(this.lastOpen)));
    const k = this.electroBus.isActive() ? 0.80 + x * 0.6 : 1.05 + x * 1.3;   // gentle: warmth, never crunch
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const v = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(k * v) / Math.tanh(k);
    }
    this.shaper.curve = curve;
  }

  private applyMix(): void {
    this.keysBus.gain.value = BUS.keys * this.mix.keys;
    this.bassBus.gain.value = BUS.bass * this.mix.bass;
    this.clearLead.gain.value = BUS.lead * this.mix.lead;
    this.clearFx.gain.value = BUS.fx * this.mix.fx;
    this.leadBus.gain.value = BUS.lead * this.mix.lead;
    this.fxBus.gain.value = BUS.fx * this.mix.fx;
    this.natureBus.gain.value = NATURE_BUS * this.mix.fx;
    this.drumBus.gain.value = BUS.drums * this.mix.drums;
    this.reverbSend.gain.value = this.inHall ? 0 : BUS.reverb * this.mix.reverb * this.colour.room * this.sectionRoom;
    if (this.hall) this.hall.send.gain.value = this.inHall ? OB.HALL_SEND * this.mix.reverb * this.colour.room : 0;
  }


  private newLanes(): Lanes {
    const lane = (to: AudioNode): GainNode => { const g = this.ctx.createGain(); g.connect(to); return g; };
    return { clearLead: lane(this.clearLead), clearFx: lane(this.clearFx), keys: lane(this.keysBus), bass: lane(this.bassBus), lead: lane(this.leadBus), drums: lane(this.drumBus), fx: lane(this.fxBus), nature: lane(this.natureBus) };
  }

  /** A sine LFO into `depth`; returns `depth` to connect onward. */
  private lfo(hz: number, depth: GainNode): GainNode {
    const o = this.ctx.createOscillator();
    o.frequency.value = hz;
    o.connect(depth);
    o.start();
    this.sources.push(o);
    return depth;
  }

  private loop(buffer: AudioBuffer, to: AudioNode, offset = 0): void {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.connect(to);
    s.start(0, offset);
    this.sources.push(s);
  }
}

/** Share a live mixer across bar jumps and quick switches in the instrument browser. */
export function cueTrack(previous: LofiStation | null, ctx: BaseAudioContext, dest: AudioNode,
  seed: number, settings: LofiSettings, mix: LofiMix): LofiStation {
  if (previous?.ctx === ctx && previous.recue(seed, settings, mix)) return previous;
  const next = new LofiStation(ctx, dest, seed, settings, mix);
  next.start();
  previous?.stop(0.12);
  return next;
}

/** Render `seconds` of the station offline, the same bytes every time for the same inputs. */
export async function renderLofi(seed: number, settings: LofiSettings, seconds: number, sampleRate = 44100, mix: LofiMix = LOFI_MIX): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const station = new LofiStation(ctx, ctx.destination, seed, settings, mix);
  station.fadeOutAt(Math.max(0, seconds - 2), 2);
  return renderStation(ctx, station, seconds);
}

/** How far ahead of an offline render its notes are scheduled, and how often it stops to schedule more (seconds). */
const OFFLINE_AHEAD = 4;
const OFFLINE_STEP = 1;

/**
 * Render a station offline, scheduling its notes a few seconds ahead of the render as it
 * goes, as the live station does, rather than the whole track at once. A graph that holds
 * every note of a track is walked on every block, so the old way slowed with the square
 * of the track's length: a 64-bar track crawled at a twentieth of real time and looked
 * hung. The render stops once a second to schedule more, and tells `onProgress` how far
 * it has got (0 to 1).
 */
export async function renderStation(ctx: OfflineAudioContext, station: LofiStation, seconds: number, onProgress?: (done: number) => void): Promise<AudioBuffer> {
  station.scheduleUntil(Math.min(seconds, OFFLINE_AHEAD));
  for (let s = OFFLINE_STEP; s < seconds; s += OFFLINE_STEP) {
    const at = s;
    void ctx.suspend(at).then(() => {
      station.scheduleUntil(Math.min(seconds, at + OFFLINE_AHEAD));
      onProgress?.(at / seconds);
      void ctx.resume();
    });
  }
  return ctx.startRendering();
}

/** A tune's identity for its voices, from which the producer's tag and the band's shouts draw their speakers. */
function tuneVoice(bar: LofiBar): string {
  return `${bar.tune.key}|${bar.tune.bpm}|${bar.tune.progressions[0].join(' ')}`;
}

// ── seeded buffers ──────────────────────────────────────────────────────────

function noiseBuffer(ctx: BaseAudioContext, seconds: number, rng: () => number): AudioBuffer {
  const b = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = rng() * 2 - 1;
  return b;
}

/** The drums' tone filter: well above the music's, never below 3 kHz, at most 14 kHz. */
function drumCutoff(musicCutoff: number): number {
  return Math.max(3000, Math.min(14000, musicCutoff * 1.9));
}

/** A waveshaper curve that rounds every sample to one of `levels` steps. */
function staircase(levels: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) {
    const v = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.round(v * levels / 2) / (levels / 2);
  }
  return curve;
}

/**
 * A smoothed random curve between -1 and 1 for modulation: random points `spacing`
 * seconds apart (each gap drawn between the two numbers), joined with cosine curves, plus
 * `warps` broad bumps, the warped spots a record passes over.
 */
function wanderBuffer(ctx: BaseAudioContext, seconds: number, spacing: [number, number], warps: number, rng: () => number): AudioBuffer {
  const sr = ctx.sampleRate;
  const b = ctx.createBuffer(1, Math.ceil(seconds * sr), sr);
  const d = b.getChannelData(0);
  const points: Array<[number, number]> = [[0, 0]];
  while (points[points.length - 1]![0] < d.length) {
    const gap = (spacing[0] + rng() * (spacing[1] - spacing[0])) * sr;
    points.push([points[points.length - 1]![0] + gap, (rng() * 2 - 1) * 0.7]);
  }
  points[points.length - 1]![1] = 0;   // end where it started, so the loop has no seam
  for (let p = 0; p < points.length - 1; p++) {
    const [x0, y0] = points[p]!;
    const [x1, y1] = points[p + 1]!;
    for (let i = Math.ceil(x0); i < Math.min(d.length, x1); i++) {
      const u = (1 - Math.cos(Math.PI * (i - x0) / (x1 - x0))) / 2;
      d[i] = y0 + (y1 - y0) * u;
    }
  }
  for (let n = 0; n < warps; n++) {
    const at = (0.15 + rng() * 0.7) * d.length;
    const width = (0.2 + rng() * 0.25) * sr;
    const height = (rng() < 0.5 ? -1 : 1) * (0.8 + rng() * 0.6);
    for (let i = Math.max(0, Math.floor(at - width)); i < Math.min(d.length, at + width); i++) {
      d[i] = (d[i] ?? 0) + height * (1 + Math.cos(Math.PI * (i - at) / width)) / 2;
    }
  }
  return b;
}

/**
 * Vinyl crackle, as a record makes it rather than as static: many tiny ticks and the
 * occasional louder pop, gathered in dusty patches. Each tick is a short damped ring at its
 * own pitch (dust knocking the stylus rings it, high and brief), in one groove wall or the
 * other, so the crackle sits in stereo the way it does on a record; a pop is lower, longer
 * and usually in both walls. Most ticks are tiny and a few are loud, as on a worn record. On
 * some records a scratch crosses the groove and ticks once a revolution. The buffer is four
 * revolutions long, in stereo.
 */
function crackleBuffer(ctx: BaseAudioContext, seconds: number, rng: () => number): AudioBuffer {
  const sr = ctx.sampleRate;
  const b = ctx.createBuffer(2, Math.ceil(seconds * sr), sr);
  const L = b.getChannelData(0);
  const R = b.getChannelData(1);
  const tick = 30 / sr;
  const pop = 0.6 / sr;
  const dust = wanderBuffer(ctx, seconds, [0.25, 1.2], 0, rng).getChannelData(0);
  /** A damped ring at `hz`, falling by e in `tau` seconds, added at `at` into each wall by its share. */
  const ring = (at: number, hz: number, tau: number, amp: number, left: number, right: number): void => {
    const len = Math.min(Math.ceil(tau * 5 * sr), L.length - at - 1);
    const w = 2 * Math.PI * hz / sr;
    const fall = Math.exp(-1 / (tau * sr));
    const phase = rng() * Math.PI * 2;
    let env = amp;
    for (let n = 0; n < len; n++) {
      const v = env * Math.sin(phase + w * n);
      L[at + n] = (L[at + n] ?? 0) + v * left;
      R[at + n] = (R[at + n] ?? 0) + v * right;
      env *= fall;
    }
  };
  for (let i = 0; i < L.length - 8; i++) {
    const r = rng() / (0.25 + 1.9 * Math.max(0, (dust[i] ?? 0) + 0.45));   // a dusty patch is denser
    if (r >= tick) continue;
    const big = r < pop;
    // Which wall: a tick is mostly in one, a pop mostly in both.
    const side = rng();
    const left = big ? 0.75 + rng() * 0.25 : side < 0.45 ? 1 : side < 0.9 ? 0.15 * rng() : 0.8;
    const right = big ? 0.75 + rng() * 0.25 : side < 0.45 ? 0.15 * rng() : side < 0.9 ? 1 : 0.8;
    const sign = rng() < 0.5 ? -1 : 1;
    if (big) {
      ring(i, 300 * 2 ** (rng() * 2.3), 0.0005 + rng() * 0.0012, sign * (0.3 + rng() * 0.4), left, right);
      ring(i, 2500 + rng() * 3000, 0.00015, sign * 0.3, left, right);   // the pop's sharp front
    } else {
      // Most ticks tiny, a few loud: the level falls away like a worn record's.
      ring(i, 1800 * 2 ** (rng() * 2.3), 0.00008 + rng() * 0.00025, sign * (0.06 + 0.75 * rng() ** 4), left, right);
    }
  }
  if (rng() < 0.35) {
    const at = Math.floor(rng() * REVOLUTION * sr);
    const hz = 600 + rng() * 900;
    for (let rev = at; rev < L.length - 400; rev += Math.round(REVOLUTION * sr)) ring(rev, hz, 0.0009, 0.24, 0.9, 0.7);
  }
  return b;
}

/**
 * A record's surface: the soft noise of the stylus in the groove, darker than tape hiss
 * (most of it between a few hundred hertz and a few kilohertz, falling like pink noise),
 * a little different in each wall, and swelling gently once a revolution as the record
 * turns. Two revolutions long, so the swell loops without a seam.
 */
function surfaceBuffer(ctx: BaseAudioContext, rng: () => number): AudioBuffer {
  const sr = ctx.sampleRate;
  const seconds = REVOLUTION * 2;
  const b = ctx.createBuffer(2, Math.ceil(seconds * sr), sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    // A pink-ish noise: three one-pole stages of white noise, summed (Voss and Kellet's way).
    let p0 = 0;
    let p1 = 0;
    let p2 = 0;
    const turn = rng() * Math.PI * 2;
    for (let i = 0; i < d.length; i++) {
      const white = rng() * 2 - 1;
      p0 = 0.99765 * p0 + white * 0.099;
      p1 = 0.963 * p1 + white * 0.2965;
      p2 = 0.57 * p2 + white * 1.0526;
      const swell = 1 + 0.22 * Math.sin(turn + (2 * Math.PI * i) / (REVOLUTION * sr));
      d[i] = (p0 + p1 + p2 + white * 0.1848) * 0.11 * swell;
    }
  }
  return b;
}

/** A stereo room tail: noise under an exponential decay that also darkens as it goes. */
function impulse(ctx: BaseAudioContext, seconds: number, rng: () => number): AudioBuffer {
  const n = Math.ceil(seconds * ctx.sampleRate);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  const pre = Math.floor(0.015 * ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / ctx.sampleRate;
      const dark = Math.min(0.92, 0.25 + t * 0.4);   // the tail loses its top
      lp = lp * dark + (rng() * 2 - 1) * (1 - dark);
      d[i] = lp * Math.exp(-t / 0.62) * 2.2;
    }
  }
  return b;
}
