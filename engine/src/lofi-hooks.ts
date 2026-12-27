// SPDX-License-Identifier: MPL-2.0
/**
 * Locked rhythmic pocket and distinct per-genre 8-bar A-A'-B-A hook composer for
 * modern electronic moods.
 *
 * Pure, deterministic, DOM-free, and uses its own seeded PRNG stream so non-electronic
 * genres are never disturbed. Every electronic genre receives its own unmistakable
 * rhythmic cell and melodic contour rather than sharing one generic pattern:
 * - electro: bouncy staccato 16th earworm over 4-on-the-floor disco-tech drive
 * - dubstep: wide emotional soaring long-note holds with octave lifts
 * - brostep: aggressive clipped call-and-response stabs leaving huge gaps for growls
 * - dnb: sweeping syncopated anthem roller gliding across fast two-step breaks
 * - breakbeat: funky choppy offbeat riffs
 * - ukGarage: silky skipped 2-step stuttered hook
 */
import type { LofiMood, LofiNote, LofiSection, LofiStyle } from './lofi-compose.ts';
import { mulberry32 } from './zzfx-compose.ts';

/** Moods that receive the written pocket and 8-bar A-A'-B-A hook composer. */
export const ELECTRO_HOOK_MOODS: ReadonlySet<LofiMood> = new Set<LofiMood>([
  'dubstep',
  'brostep',
  'dnb',
  'dnbJump',
  'dnbDark',
  'dnbRave',
  'electro',
  'breakbeat',
  'funkyHouse',
  'ukGarage',
]);

export function usesElectroHooks(mood: LofiMood): boolean {
  return ELECTRO_HOOK_MOODS.has(mood);
}

/** A locked 2-bar rhythmic pocket shared across kick, bass accents, and chord stabs. */
export interface GroovePocket {
  kicks: readonly [readonly number[], readonly number[]];
  stabs: readonly [readonly number[], readonly number[]];
  accents: readonly number[];
  id: string;
}

const HALF_STEP_POCKETS: readonly GroovePocket[] = [
  { id: 'half-anchor', kicks: [[0, 6, 10], [0, 10]], stabs: [[0, 6, 14], [2, 6, 11, 14]], accents: [0, 6, 8, 10] },
  { id: 'half-sync', kicks: [[0, 3, 10], [0, 6, 11]], stabs: [[0, 3, 10, 14], [0, 6, 14]], accents: [0, 3, 8, 10] },
  { id: 'half-stomp', kicks: [[0, 10], [0, 6, 10, 14]], stabs: [[2, 6, 14], [0, 4, 10, 14]], accents: [0, 8, 10, 14] },
];

const TWO_STEP_POCKETS: readonly GroovePocket[] = [
  { id: 'twostep-drive', kicks: [[0, 10], [0, 6, 10]], stabs: [[0, 6, 14], [2, 6, 10, 14]], accents: [0, 4, 6, 10, 12] },
  { id: 'twostep-skip', kicks: [[0, 7, 10], [0, 10, 14]], stabs: [[0, 3, 10, 14], [2, 7, 10, 14]], accents: [0, 4, 7, 10, 12] },
  { id: 'twostep-roll', kicks: [[0, 6, 10], [0, 10]], stabs: [[2, 6, 14], [0, 3, 6, 14]], accents: [0, 4, 6, 10, 12, 14] },
];

const FOUR_FLOOR_POCKETS: readonly GroovePocket[] = [
  { id: 'four-bounce', kicks: [[0, 4, 8, 12], [0, 4, 8, 12]], stabs: [[2, 6, 10, 14], [0, 6, 10, 14]], accents: [0, 2, 6, 10, 14] },
  { id: 'four-push', kicks: [[0, 4, 8, 12], [0, 4, 8, 12, 14]], stabs: [[0, 3, 6, 11, 14], [2, 6, 10, 14]], accents: [0, 3, 6, 10, 11, 14] },
];

/** One melodic cell note: rhythmic position, length in sixteenths, scale-degree offset, and accent weight. */
export interface HookStep {
  step: number;
  len: number;
  deg: number;
  anchor?: boolean;
  accent: number;
}

/** A complete 8-bar A-A'-B-A hook blueprint for drop and verse registers. */
export interface ElectronicHookPlan {
  pocket: GroovePocket;
  homeDeg: number;
  bars: readonly [
    readonly HookStep[], readonly HookStep[],
    readonly HookStep[], readonly HookStep[],
    readonly HookStep[], readonly HookStep[],
    readonly HookStep[], readonly HookStep[],
  ];
  verseBars: readonly [readonly HookStep[], readonly HookStep[]];
  altLift: boolean;
}

function pick<T>(rng: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rng() * xs.length)]!;
}

/** Genre-specific 2-bar A phrases so every mood has an unmistakable signature groove. */
function pickGenrePhrase(rng: () => number, mood: LofiMood): readonly [readonly HookStep[], readonly HookStep[]] {
  if (mood === 'electro' || mood === 'funkyHouse') {
    // Bouncy staccato earworm hook inspired by future-electro/house anthems.
    return pick(rng, [
      [
        [
          { step: 0, len: 2, deg: 0, anchor: true, accent: 1.0 },
          { step: 2, len: 1, deg: 2, accent: 0.85 },
          { step: 3, len: 2, deg: 2, anchor: true, accent: 0.94 },
          { step: 6, len: 2, deg: 1, accent: 0.88 },
          { step: 10, len: 2, deg: 3, anchor: true, accent: 0.96 },
          { step: 14, len: 2, deg: 2, accent: 0.86 },
        ],
        [
          { step: 0, len: 2, deg: 2, anchor: true, accent: 0.94 },
          { step: 3, len: 2, deg: 1, accent: 0.88 },
          { step: 6, len: 2, deg: 0, anchor: true, accent: 0.96 },
          { step: 10, len: 2, deg: -1, accent: 0.84 },
          { step: 12, len: 1, deg: 0, anchor: true, accent: 0.9 },
        ],
      ],
      [
        [
          { step: 2, len: 2, deg: 0, anchor: true, accent: 0.94 },
          { step: 6, len: 2, deg: 2, anchor: true, accent: 0.98 },
          { step: 8, len: 1, deg: 3, accent: 0.84 },
          { step: 10, len: 2, deg: 2, accent: 0.9 },
          { step: 14, len: 2, deg: 1, accent: 0.86 },
        ],
        [
          { step: 2, len: 2, deg: 1, accent: 0.92 },
          { step: 6, len: 2, deg: 0, anchor: true, accent: 0.96 },
          { step: 10, len: 3, deg: 0, anchor: true, accent: 0.92 },
        ],
      ],
    ] as const);
  }
  if (mood === 'dubstep') {
    // Emotional soaring melodic holds over wide chord swells.
    return pick(rng, [
      [
        [
          { step: 0, len: 6, deg: 0, anchor: true, accent: 1.0 },
          { step: 8, len: 4, deg: 2, anchor: true, accent: 0.94 },
          { step: 12, len: 4, deg: 3, anchor: true, accent: 0.96 },
        ],
        [
          { step: 0, len: 6, deg: 2, anchor: true, accent: 0.96 },
          { step: 8, len: 5, deg: 0, anchor: true, accent: 0.98 },
        ],
      ],
      [
        [
          { step: 0, len: 8, deg: 2, anchor: true, accent: 1.0 },
          { step: 8, len: 3, deg: 3, anchor: true, accent: 0.92 },
          { step: 12, len: 4, deg: 4, accent: 0.98 },
        ],
        [
          { step: 0, len: 6, deg: 3, anchor: true, accent: 0.94 },
          { step: 6, len: 2, deg: 2, accent: 0.86 },
          { step: 8, len: 5, deg: 0, anchor: true, accent: 0.98 },
        ],
      ],
    ] as const);
  }
  if (mood === 'brostep') {
    // Clipped call-and-response stabs leaving huge breathing pockets for heavy dropBass growls.
    return pick(rng, [
      [
        [
          { step: 0, len: 2, deg: 0, anchor: true, accent: 1.0 },
          { step: 3, len: 1, deg: 0, accent: 0.84 },
          { step: 6, len: 2, deg: 3, anchor: true, accent: 0.96 },
        ],
        [
          { step: 2, len: 2, deg: 2, anchor: true, accent: 0.92 },
          { step: 6, len: 1, deg: 1, accent: 0.86 },
          { step: 8, len: 3, deg: 0, anchor: true, accent: 0.98 },
        ],
      ],
      [
        [
          { step: 0, len: 1, deg: 0, anchor: true, accent: 1.0 },
          { step: 2, len: 1, deg: 0, accent: 0.88 },
          { step: 4, len: 2, deg: 2, anchor: true, accent: 0.96 },
          { step: 12, len: 2, deg: 3, anchor: true, accent: 0.9 },
        ],
        [
          { step: 0, len: 2, deg: 1, anchor: true, accent: 0.94 },
          { step: 10, len: 3, deg: 0, anchor: true, accent: 0.96 },
        ],
      ],
    ] as const);
  }
  if (mood === 'ukGarage') {
    // Silky skipped 2-step stutter motif.
    return [
      [
        { step: 0, len: 1, deg: 0, anchor: true, accent: 0.96 },
        { step: 3, len: 2, deg: 2, anchor: true, accent: 0.94 },
        { step: 7, len: 2, deg: 3, accent: 0.9 },
        { step: 10, len: 1, deg: 2, accent: 0.86 },
        { step: 14, len: 2, deg: 1, accent: 0.88 },
      ],
      [
        { step: 3, len: 2, deg: 2, anchor: true, accent: 0.95 },
        { step: 6, len: 2, deg: 1, accent: 0.88 },
        { step: 10, len: 3, deg: 0, anchor: true, accent: 0.96 },
      ],
    ];
  }
  if (mood === 'breakbeat') {
    // Funky choppy syncopated offbeat riff.
    return [
      [
        { step: 0, len: 2, deg: 0, anchor: true, accent: 1.0 },
        { step: 3, len: 2, deg: 1, accent: 0.88 },
        { step: 6, len: 2, deg: 2, anchor: true, accent: 0.94 },
        { step: 9, len: 2, deg: 3, accent: 0.92 },
        { step: 12, len: 2, deg: 2, anchor: true, accent: 0.9 },
      ],
      [
        { step: 2, len: 2, deg: 1, accent: 0.9 },
        { step: 5, len: 2, deg: 0, anchor: true, accent: 0.94 },
        { step: 8, len: 4, deg: 0, anchor: true, accent: 0.96 },
      ],
    ];
  }
  // DnB family: sweeping syncopated liquid/anthem roller across fast two-step breaks.
  return pick(rng, [
    [
      [
        { step: 0, len: 4, deg: 0, anchor: true, accent: 1.0 },
        { step: 6, len: 4, deg: 2, anchor: true, accent: 0.94 },
        { step: 12, len: 4, deg: 3, anchor: true, accent: 0.96 },
      ],
      [
        { step: 0, len: 3, deg: 4, accent: 0.98 },
        { step: 6, len: 4, deg: 2, anchor: true, accent: 0.92 },
        { step: 10, len: 3, deg: 0, anchor: true, accent: 0.94 },
      ],
    ],
    [
      [
        { step: 0, len: 6, deg: 2, anchor: true, accent: 1.0 },
        { step: 8, len: 2, deg: 1, accent: 0.86 },
        { step: 10, len: 6, deg: 3, anchor: true, accent: 0.96 },
      ],
      [
        { step: 0, len: 6, deg: 1, anchor: true, accent: 0.94 },
        { step: 8, len: 5, deg: 0, anchor: true, accent: 0.98 },
      ],
    ],
  ] as const);
}

/** Build an A-A'-B-A 8-bar rhythmic and contour plan from a dedicated seeded stream. */
export function electronicHookPlan(
  seed: number,
  mood: LofiMood,
  groove: LofiStyle['groove'],
): ElectronicHookPlan {
  const rng = mulberry32((seed ^ 0x400c5) >>> 0);
  const pocketPool = groove === 'halfStep'
    ? HALF_STEP_POCKETS
    : groove === 'twoStep'
      ? TWO_STEP_POCKETS
      : FOUR_FLOOR_POCKETS;
  const pocket = pick(rng, pocketPool);
  const homeDeg = pick(rng, [0, 2, 3] as const);

  const [cellA0, cellA1] = pickGenrePhrase(rng, mood);

  // A' keeps cell A0's exact rhythm and lifts its answer in bar 3 so the phrase feels composed.
  const cellAp0: HookStep[] = cellA0.map((s, idx) => ({
    ...s,
    deg: idx === cellA0.length - 1 ? s.deg + 1 : s.deg,
  }));
  const cellAp1: HookStep[] = cellA1.map((s, idx) => ({
    ...s,
    deg: idx >= cellA1.length - 2 ? s.deg + 2 : s.deg + 1,
    anchor: idx === cellA1.length - 1 ? true : s.anchor,
  }));

  // B raises register (+2 to +3 degrees) with tighter tension matching each genre's density.
  const liftB = mood === 'brostep' || mood === 'dnbRave' ? 3 : 2;
  const cellB0: HookStep[] = mood === 'dubstep' || mood.startsWith('dnb')
    ? [
        { step: 0, len: 5, deg: liftB, anchor: true, accent: 0.98 },
        { step: 6, len: 4, deg: liftB + 2, anchor: true, accent: 0.96 },
        { step: 12, len: 4, deg: liftB + 3, accent: 0.98 },
      ]
    : mood === 'brostep'
      ? [
          { step: 0, len: 2, deg: liftB, anchor: true, accent: 1.0 },
          { step: 3, len: 2, deg: liftB + 2, accent: 0.94 },
          { step: 12, len: 2, deg: liftB + 3, accent: 0.96 },
        ]
      : [
          { step: 0, len: 2, deg: liftB, anchor: true, accent: 0.96 },
          { step: 3, len: 2, deg: liftB + 1, accent: 0.9 },
          { step: 6, len: 2, deg: liftB + 2, anchor: true, accent: 0.95 },
          { step: 10, len: 2, deg: liftB + 1, accent: 0.88 },
          { step: 14, len: 2, deg: liftB + 3, accent: 0.96 },
        ];
  const cellB1: HookStep[] = mood === 'dubstep' || mood.startsWith('dnb')
    ? [
        { step: 0, len: 6, deg: liftB + 2, anchor: true, accent: 0.96 },
        { step: 8, len: 5, deg: liftB + 1, anchor: true, accent: 0.94 },
      ]
    : [
        { step: 0, len: 2, deg: liftB + 2, anchor: true, accent: 0.95 },
        { step: 6, len: 2, deg: liftB + 1, accent: 0.9 },
        { step: 10, len: 3, deg: liftB + 2, anchor: true, accent: 0.94 },
      ];

  // Bar 6 hits the hook climax; Bar 7 resolves cleanly with open breath after step 13.
  const peak = liftB + 3;
  const cellC0: HookStep[] = [
    { step: 0, len: 4, deg: peak, anchor: true, accent: 1.0 },
    { step: 6, len: 3, deg: peak - 1, accent: 0.92 },
    { step: 10, len: 4, deg: peak - 2, anchor: true, accent: 0.94 },
  ];
  const cellC1: HookStep[] = [
    { step: 0, len: 3, deg: 2, anchor: true, accent: 0.95 },
    { step: 4, len: 2, deg: 1, accent: 0.88 },
    { step: 6, len: 2, deg: 0, anchor: true, accent: 0.92 },
    // Leave steps 13..15 open for stereo echo throw / duet vocal answer!
    { step: 8, len: 5, deg: 0, anchor: true, accent: 0.96 },
  ];

  // Sparser storytelling contour for verses (keeps bass + vocal breathing space).
  const verse0 = cellA0.slice(0, 3).map((s) => ({
    ...s,
    len: Math.max(s.len, 3),
    accent: s.accent * 0.82,
  }));
  const verse1 = cellA1.slice(0, 2).map((s) => ({
    ...s,
    len: Math.max(s.len, 3),
    accent: s.accent * 0.8,
  }));

  return {
    pocket,
    homeDeg,
    bars: [cellA0, cellA1, cellAp0, cellAp1, cellB0, cellB1, cellC0, cellC1],
    verseBars: [verse0, verse1],
    altLift: rng() < 0.72,
  };
}

/** Snap MIDI pitch to the nearest chord tone while wrapping strictly into [lo, hi]. */
function snapToTone(midi: number, tones: readonly number[], lo: number, hi: number): number {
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
  return wrapRange(best, lo, hi);
}

/** Wrap pitch by octaves so it stays inside [lo, hi] (never clamp to boundary!). */
function wrapRange(midi: number, lo: number, hi: number): number {
  let p = midi;
  while (p < lo) p += 12;
  while (p > hi) p -= 12;
  return p;
}

/** Map signed scale degree offset onto the tune's pitch-class scale around base octave. */
function degreeToMidi(
  scalePcs: readonly number[],
  homeDeg: number,
  degOffset: number,
  baseOct: number,
  lo: number,
  hi: number,
): number {
  const n = scalePcs.length;
  if (n === 0) return wrapRange(60, lo, hi);
  const total = homeDeg + degOffset;
  const octShift = Math.floor(total / n);
  const idx = ((total % n) + n) % n;
  return wrapRange((baseOct + octShift) * 12 + scalePcs[idx]!, lo, hi);
}

/** Generate one bar of lead notes following the 8-bar A-A'-B-A hook blueprint. */
export function composeHookBar(
  plan: ElectronicHookPlan,
  ctx: {
    section: LofiSection;
    alt: boolean;
    inSection: number;
    barInPart: number;
    partBars: number;
    lastOfBuild: boolean;
    scalePcs: readonly number[];
    chordTones: readonly number[];
    sb: (step: number) => number;
  },
): LofiNote[] {
  const { section, alt, inSection, barInPart, partBars, lastOfBuild, scalePcs, chordTones, sb } = ctx;
  const barIn8 = inSection % 8;

  let steps: readonly HookStep[];
  let lo = 64;
  let hi = 84;
  let baseOct = 5;
  let velScale = 1.0;

  if (section === 'intro') {
    steps = plan.verseBars[inSection % 2]!.filter((s) => s.step === 0 || s.step === 6 || s.step === 8);
    if (!steps.length) steps = [plan.verseBars[0]![0]!];
    baseOct = 5;
    hi = 76;
    velScale = 0.72;
  } else if (section === 'verse') {
    steps = plan.verseBars[inSection % 2]!;
    baseOct = 5;
    hi = 77;
    velScale = 0.84;
  } else if (section === 'build') {
    const progress = partBars > 1 ? barInPart / (partBars - 1) : 1;
    steps = plan.bars[4 + (barInPart % 2)]!.map((s) => ({
      ...s,
      deg: s.deg + Math.round(progress * 2),
    }));
    baseOct = 5;
    lo = 67;
    hi = 84;
    velScale = 0.8 + 0.16 * progress;
  } else if (section === 'break') {
    steps = plan.verseBars[inSection % 2]!.map((s, idx) => (idx === 0 ? { ...s, len: Math.max(4, s.len) } : s));
    baseOct = 5;
    hi = 78;
    velScale = 0.74;
  } else if (section === 'outro') {
    steps = plan.bars[7]!.slice(0, 2);
    baseOct = 5;
    hi = 76;
    velScale = 0.66;
  } else {
    steps = plan.bars[barIn8]!;
    baseOct = 5;
    lo = alt ? 67 : 65;
    hi = 84;
    velScale = alt ? 1.04 : 0.98;
  }

  const out: LofiNote[] = [];
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    if (lastOfBuild && s.step >= 8) continue;
    const isStrong = s.anchor || s.step % 8 === 0 || (section === 'drop' && i === steps.length - 1);
    let midi = degreeToMidi(scalePcs, plan.homeDeg, s.deg, baseOct, lo, hi);
    if (isStrong) midi = snapToTone(midi, chordTones, lo, hi);
    if (section === 'drop' && alt && plan.altLift && barIn8 === 6 && s.step === 0 && midi + 12 <= 84) {
      midi += 12;
    }
    const pocketLift = plan.pocket.accents.includes(s.step) ? 1.05 : 1.0;
    const vel = Math.min(0.95, Math.max(0.28, 0.56 * s.accent * velScale * pocketLift));
    out.push({
      voice: 'lead',
      midi,
      beat: sb(s.step),
      dur: Math.max(0.18, s.len / 4 - 0.03),
      vel,
    });
  }
  return out;
}

/** Accent existing bass notes that land on the locked groove pocket's beat points. */
export function lockBassToPocket(notes: LofiNote[], pocket: GroovePocket, sb: (step: number) => number): void {
  const accentBeats = pocket.accents.map((st) => sb(st));
  for (const n of notes) {
    if (n.voice !== 'bass') continue;
    const locked = accentBeats.some((ab) => Math.abs(ab - n.beat) < 0.06);
    if (locked) n.vel = Math.min(1, n.vel * 1.08);
  }
}
