// SPDX-License-Identifier: MPL-2.0
/**
 * Dedicated electronic mix bus: per-stem sidechain pumping, parallel three-band
 * OTT-style dynamics, tempo-synced stereo stutter throws, and continuous section
 * filter/reverb automation.
 *
 * Engaged only for modern electronic moods so non-electronic stations (lofi,
 * jazz, rock, sugar, sherbert, world, oompa) keep their exact legacy graph.
 * Designed around wide uncompressed studio headroom (crest around 11 to 13 dB)
 * with bright airy highs above 9 kHz.
 */
import type { LofiBar, LofiMood } from '../../../../engine/src/lofi-compose.ts';

/** Moods that route through the dedicated electronic mix bus. */
export const ELECTRO_MIX_MOODS: ReadonlySet<LofiMood> = new Set<LofiMood>([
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
]);

export function usesElectroMixBus(mood: LofiMood): boolean {
  return ELECTRO_MIX_MOODS.has(mood);
}

/** Per-stem pump amounts (fraction removed at kick peak) tuned per mood family. */
export interface PumpProfile {
  keys: number;
  bass: number;
  lead: number;
  fx: number;
  /** Release time constant as a fraction of seconds-per-beat. */
  releaseBeats: number;
}

export function pumpProfileFor(mood: LofiMood): PumpProfile {
  if (mood === 'funkyHouse' || mood === 'ukGarage') {
    // Classic house/garage pump: deep on keys and bass, lead stays forward.
    return { keys: 0.72, bass: 0.56, lead: 0.16, fx: 0.3, releaseBeats: 0.28 };
  }
  if (mood === 'electro' || mood === 'breakbeat') {
    return { keys: 0.68, bass: 0.52, lead: 0.18, fx: 0.32, releaseBeats: 0.24 };
  }
  if (mood === 'dubstep' || mood === 'brostep') {
    // Tight punchy clear-out on kick/snare so sub and vocal lead never fight.
    return { keys: 0.66, bass: 0.58, lead: 0.15, fx: 0.28, releaseBeats: 0.2 };
  }
  // DnB family: fast recovery matched to 170+ BPM pocket.
  return { keys: 0.58, bass: 0.5, lead: 0.14, fx: 0.26, releaseBeats: 0.18 };
}

/** Continuous section target levels for smooth bar-long automation. */
export interface SectionAutomation {
  /** Normalized low-pass openness at bar start and bar end (0..1). */
  openFrom: number;
  openTo: number;
  /** High-pass sweep target at bar start and bar end (Hz). */
  hpFrom: number;
  hpTo: number;
  /** Reverb send multiplier (1 = style default). */
  roomFrom: number;
  roomTo: number;
  /** Parallel 3-band OTT wet gain (0..0.5). */
  ottWet: number;
}

export function sectionAutomationFor(
  section: LofiBar['section'],
  rawOpen: number,
  buildBar: number,
  isLastBuildBar: boolean,
): SectionAutomation {
  switch (section) {
    case 'intro':
      return {
        openFrom: Math.max(0.42, rawOpen * 0.85),
        openTo: Math.min(0.95, rawOpen + 0.12),
        hpFrom: 20,
        hpTo: 20,
        roomFrom: 1.35,
        roomTo: 1.15,
        ottWet: 0.2,
      };
    case 'verse':
      return {
        openFrom: Math.max(0.62, rawOpen * 0.92),
        openTo: Math.min(0.98, rawOpen + 0.08),
        hpFrom: 20,
        hpTo: 20,
        roomFrom: 1.05,
        roomTo: 0.95,
        ottWet: 0.24,
      };
    case 'build': {
      const fromHz = Math.max(20, Math.min(900, 36 * 2 ** (Math.max(0, buildBar - 1) * 1.05)));
      const toHz = isLastBuildBar ? 1150 : Math.min(960, 42 * 2 ** (buildBar * 1.05));
      return {
        openFrom: Math.max(0.55, rawOpen * 0.92),
        openTo: 1.0,
        hpFrom: fromHz,
        hpTo: toHz,
        roomFrom: 1.1,
        roomTo: 1.38,
        ottWet: isLastBuildBar ? 0.34 : 0.28,
      };
    }
    case 'drop':
      return {
        openFrom: 1.0,
        openTo: 1.0,
        hpFrom: 20,
        hpTo: 20,
        roomFrom: 0.72,
        roomTo: 0.72,
        ottWet: 0.32,
      };
    case 'break':
      return {
        openFrom: Math.min(0.92, Math.max(0.55, rawOpen + 0.1)),
        openTo: Math.max(0.45, rawOpen * 0.78),
        hpFrom: 20,
        hpTo: 20,
        roomFrom: 1.48,
        roomTo: 1.62,
        ottWet: 0.16,
      };
    case 'outro':
      return {
        openFrom: Math.max(0.35, rawOpen),
        openTo: Math.max(0.28, rawOpen * 0.72),
        hpFrom: 20,
        hpTo: 20,
        roomFrom: 1.35,
        roomTo: 1.55,
        ottWet: 0.14,
      };
    default:
      return {
        openFrom: rawOpen,
        openTo: rawOpen,
        hpFrom: 20,
        hpTo: 20,
        roomFrom: 1.0,
        roomTo: 1.0,
        ottWet: 0.22,
      };
  }
}

/** Smooth hyperbolic tangent soft clipper for drum transient cohesion. */
function makeSoftClipCurve(drive = 1.25): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / norm;
  }
  return curve;
}

/**
 * Wraps the electronic per-stem pump gains, drum transient soft clip, and
 * parallel three-band OTT-style dynamics bus inside LofiStation.
 */
export class ElectroMixBus {
  readonly keysPump: GainNode;
  readonly bassPump: GainNode;
  readonly leadPump: GainNode;
  readonly fxPump: GainNode;
  /** Drum soft-clip input before drumTone (only lightly glues peaks). */
  readonly drumGlueIn: GainNode;
  /** Parallel OTT input and wet gain (blended alongside dry bus). */
  readonly ottIn: GainNode | null;
  readonly ottWet: GainNode | null;
  readonly ottDry: GainNode | null;

  private active = false;
  private profile: PumpProfile;
  private readonly ctx: BaseAudioContext;

  constructor(
    ctx: BaseAudioContext,
    musicDest: AudioNode,
    drumDest: AudioNode,
    mood: LofiMood,
  ) {
    this.ctx = ctx;
    this.profile = pumpProfileFor(mood);
    this.active = usesElectroMixBus(mood);

    this.keysPump = ctx.createGain();
    this.bassPump = ctx.createGain();
    this.leadPump = ctx.createGain();
    this.fxPump = ctx.createGain();
    this.keysPump.connect(musicDest);
    this.bassPump.connect(musicDest);
    this.leadPump.connect(musicDest);
    this.fxPump.connect(musicDest);

    // Drum transient glue: clean pass-through when inactive, gentle tanh when active.
    this.drumGlueIn = ctx.createGain();
    const drumDry = ctx.createGain();
    const drumClip = ctx.createWaveShaper();
    drumClip.curve = makeSoftClipCurve(1.32);
    drumClip.oversample = '2x';
    const drumWet = ctx.createGain();
    drumDry.gain.value = this.active ? 0.55 : 1;
    drumWet.gain.value = this.active ? 0.45 : 0;
    this.drumGlueIn.connect(drumDry).connect(drumDest);
    this.drumGlueIn.connect(drumClip).connect(drumWet).connect(drumDest);

    // Store internal references for dynamic mood toggle.
    this._drumDry = drumDry;
    this._drumWet = drumWet;
    this.ottIn = null;
    this.ottWet = null;
    this.ottDry = null;
  }

  private readonly _drumDry: GainNode;
  private readonly _drumWet: GainNode;

  /** Insert the parallel 3-band dynamics bus between `source` and `dest`. */
  static wireOtt(
    ctx: BaseAudioContext,
    source: AudioNode,
    dest: AudioNode,
    active: boolean,
  ): { dry: GainNode; wet: GainNode } | null {
    if (
      typeof ctx.createDynamicsCompressor !== 'function'
      || typeof ctx.createBiquadFilter !== 'function'
    ) {
      source.connect(dest);
      return null;
    }

    const dry = ctx.createGain();
    const wet = ctx.createGain();
    dry.gain.value = active ? 0.86 : 1;
    wet.gain.value = active ? 0.28 : 0;

    source.connect(dry).connect(dest);

    const makeBand = (
      setup: (input: AudioNode) => AudioNode,
      threshold: number,
      ratio: number,
      attack: number,
      release: number,
      gain: number,
    ): void => {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = threshold;
      comp.knee.value = 10;
      comp.ratio.value = ratio;
      comp.attack.value = attack;
      comp.release.value = release;
      const g = ctx.createGain();
      g.gain.value = gain;
      setup(source).connect(comp).connect(g).connect(wet);
    };

    // Low band (< 160 Hz): firm, clean sub weight.
    makeBand((src) => {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 160;
      lp.Q.value = Math.SQRT1_2;
      return src.connect(lp);
    }, -24, 4.0, 0.012, 0.14, 0.28);

    // Mid band (160 Hz to 2.8 kHz): dense punch without honk.
    makeBand((src) => {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 160;
      hp.Q.value = Math.SQRT1_2;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2800;
      lp.Q.value = Math.SQRT1_2;
      return src.connect(hp).connect(lp);
    }, -26, 4.5, 0.008, 0.11, 0.32);

    // High band (> 2.8 kHz): silky sparkle lifted smoothly above 9 kHz.
    makeBand((src) => {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2800;
      hp.Q.value = Math.SQRT1_2;
      const air = ctx.createBiquadFilter();
      air.type = 'highshelf';
      air.frequency.value = 9200;
      air.gain.value = 2.0;
      return src.connect(hp).connect(air);
    }, -28, 3.4, 0.004, 0.085, 0.38);

    wet.connect(dest);
    return { dry, wet };
  }

  private ott: { dry: GainNode; wet: GainNode } | null = null;

  attachOtt(ott: { dry: GainNode; wet: GainNode } | null): void {
    this.ott = ott;
  }

  isActive(): boolean {
    return this.active;
  }

  /** A seek cancels both the old kick dips and any scheduled section changes. */
  reset(at: number): void {
    for (const node of [this.keysPump, this.bassPump, this.leadPump, this.fxPump]) {
      node.gain.cancelScheduledValues(at);
      node.gain.setTargetAtTime(1, at, 0.006);
    }
    for (const node of [this._drumDry, this._drumWet, this.ott?.dry, this.ott?.wet]) {
      node?.gain.cancelScheduledValues(at);
    }
  }

  /** Reconfigure active mode and pump curve when mood changes. */
  setMood(mood: LofiMood, at: number): void {
    this.active = usesElectroMixBus(mood);
    this.profile = pumpProfileFor(mood);
    this._drumDry.gain.setTargetAtTime(this.active ? 0.55 : 1, at, 0.08);
    this._drumWet.gain.setTargetAtTime(this.active ? 0.45 : 0, at, 0.08);
    if (!this.active) {
      this.keysPump.gain.setTargetAtTime(1, at, 0.04);
      this.bassPump.gain.setTargetAtTime(1, at, 0.04);
      this.leadPump.gain.setTargetAtTime(1, at, 0.04);
      this.fxPump.gain.setTargetAtTime(1, at, 0.04);
      this.ott?.dry.gain.setTargetAtTime(1, at, 0.08);
      this.ott?.wet.gain.setTargetAtTime(0, at, 0.08);
    } else {
      this.ott?.dry.gain.setTargetAtTime(0.86, at, 0.08);
      this.ott?.wet.gain.setTargetAtTime(0.28, at, 0.08);
    }
  }

  /**
   * Trigger per-stem tempo-locked sidechain duck under a kick or backbeat.
   * Keys and bass pump hard to give kick transients clean punch; lead stays forward.
   */
  pump(t: number, depth: number, spb: number, scale = 1): void {
    if (!this.active) return;
    const at = Math.max(this.ctx.currentTime, t - 0.02);
    const tau = Math.max(0.04, Math.min(0.18, spb * this.profile.releaseBeats));
    const hold = Math.min(0.055, spb * 0.08);
    const amt = Math.max(0, Math.min(1.2, depth * scale));

    const dip = (gain: GainNode, share: number, tauScale = 1): void => {
      const target = Math.max(0.12, 1 - share * amt);
      gain.gain.setTargetAtTime(target, at, 0.004);
      gain.gain.setTargetAtTime(1, at + hold, tau * tauScale);
    };

    dip(this.keysPump, this.profile.keys, 1.0);
    dip(this.bassPump, this.profile.bass, 0.85);
    dip(this.leadPump, this.profile.lead, 0.7);
    dip(this.fxPump, this.profile.fx, 0.9);
  }

  /** Apply smooth continuous bar-long automation for filter, reverb, and OTT blend. */
  setOttWet(wetLevel: number, at: number, barSeconds: number): void {
    if (!this.active || !this.ott) return;
    const w = Math.max(0, Math.min(0.46, wetLevel));
    this.ott.wet.gain.setTargetAtTime(w, at, Math.max(0.12, barSeconds * 0.25));
    this.ott.dry.gain.setTargetAtTime(1 - w * 0.42, at, Math.max(0.12, barSeconds * 0.25));
  }
}
