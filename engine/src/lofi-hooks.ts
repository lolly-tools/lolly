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
import type { DancePart, LofiBar, LofiLayer, LofiMood, LofiNote, LofiSection, LofiStyle } from './lofi-compose.ts';
import { isCatLead } from './lofi-meow.ts';
import { mulberry32 } from './zzfx-compose.ts';

/** Moods that receive the written pocket and 8-bar A-A'-B-A hook composer. */
export const ELECTRO_HOOK_MOODS: ReadonlySet<LofiMood> = new Set<LofiMood>([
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
  mood: LofiMood;
  turn: number;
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

  const [call, response] = pickGenrePhrase(rng, mood);
  // Leave the backbeat exposed in deep and dark. Liquid sustains notes through the snare.
  // Jump-up repeats an offbeat pickup, while rave jumps up the scale.
  const shape = (phrase: readonly HookStep[], reply: boolean): readonly HookStep[] => {
    const first = phrase[0]!;
    const last = phrase[phrase.length - 1]!;
    if (mood === 'dnbDeep') return [{ ...first, step: 2, len: 8 }, { ...last, step: 12, len: 3 }];
    if (mood === 'dnbDark') return reply ? [{ ...last, step: 6, len: 8 }]
      : [{ ...first, len: 7 }, { ...last, step: 10, deg: first.deg - 2, len: 3 }];
    if (mood === 'dnbLiquid') return phrase.map((s, j) => ({ ...s, len: (phrase[j + 1]?.step ?? 16) - s.step }));
    if (mood === 'dnbJump') return [
      { ...first, step: 0, len: 2 }, { ...first, step: 3, len: 2, accent: 0.81 },
      { ...last, step: reply ? 9 : 10, len: 2 }, { ...last, step: 14, len: 2, deg: last.deg - 1 },
    ];
    if (mood === 'dnbRave') return phrase.map((s, j) => j === 1 ? { ...s, deg: first.deg + 7 } : s);
    return phrase;
  };
  const cellA0 = shape(call, false);
  const cellA1 = shape(response, true);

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
    mood,
    turn: Math.floor(rng() * 4),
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
    vocal?: boolean;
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

  // Each return changes the answer. Preserve the opening pickup as a landmark.
  const late = inSection >= 8;
  const space = plan.mood === 'dnbDeep' || plan.mood === 'dnbDark' || plan.mood === 'dubstep';
  const rolling = plan.mood === 'dnbLiquid' || plan.mood === 'dnb';
  const clipped = plan.mood === 'brostep' || plan.mood === 'dnbJump';
  if (section === 'verse' || section === 'break') {
    if (barIn8 >= 4) steps = plan.bars[barIn8]!.slice(0, barIn8 % 2 ? 2 : 3);
    if (barIn8 === 3 || barIn8 === 7) steps = steps.slice(0, 1);
  }
  if (section === 'drop' && (late || alt)) {
    const turn = (plan.turn + barIn8 + Number(alt) + 2 * Number(late)) % 4;
    steps = steps.filter((_, j) => j !== 1 || turn !== 0 || steps.length < 3).map((s, j, row) => {
      const last = j === row.length - 1;
      const push = turn === 1 || plan.mood === 'ukGarage' ? 1 : -1;
      return {
        ...s,
        step: last ? Math.max((row[j - 1]?.step ?? -2) + 1, Math.min(15, s.step + push)) : s.step,
        deg: last && barIn8 !== 7 ? s.deg + (turn < 2 ? 1 : -2) : s.deg,
        len: last && !clipped ? s.len + 1 : s.len,
      };
    });
  }
  if (ctx.vocal && !clipped && steps.length > 3) {
    steps = steps.filter((s, j) => j === 0 || j === steps.length - 1 || s.anchor || j === 2);
  }
  const out: LofiNote[] = [];
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    if (lastOfBuild && s.step >= 8) continue;
    const isStrong = s.anchor || s.step % 8 === 0 || (section === 'drop' && i === steps.length - 1);
    let midi = degreeToMidi(scalePcs, plan.homeDeg, s.deg, baseOct, lo, hi);
    if (ctx.vocal) {
      // Choose the octave near the preceding syllable. Keep the strong notes
      // close to the bass without moving an entire line onto one pitch.
      const root = chordTones[0]!;
      const anchors = chordTones.filter(pc => pc === root || pc === (root + 7) % 12);
      const target = out.at(-1)?.midi ?? (section === 'drop' ? 73 : 70);
      const pitch = snapToTone(target, [midi % 12], lo, hi);
      midi = isStrong ? snapToTone(pitch, i === 0 || barIn8 === 7 ? anchors : chordTones, lo, hi) : pitch;
    } else if (isStrong) midi = snapToTone(midi, chordTones, lo, hi);
    if (!ctx.vocal && section === 'drop' && alt && plan.altLift && barIn8 === 6 && s.step === 0 && midi + 12 <= 84) {
      midi += 12;
    }
    const pocketLift = plan.pocket.accents.includes(s.step) ? 1.05 : 1.0;
    const vel = Math.min(0.95, Math.max(0.28, 0.56 * s.accent * velScale * pocketLift));
    const beat = sb(s.step);
    const next = steps[i + 1];
    const available = (next ? sb(next.step) : 4) - beat;
    const gate = clipped ? 0.52 : space ? 0.93 : rolling ? 0.88 : plan.mood === 'funkyHouse' ? 0.61 : 0.77;
    const connected = ctx.vocal && next && !clipped && available < 1.8;
    const length = connected ? available - 0.012
      : ctx.vocal ? Math.min(available * gate, (s.len + 2) / 4)
      : Math.min(available - 0.02, s.len / 4 * (late && i === 0 ? gate : 0.95));
    out.push({
      voice: 'lead',
      midi,
      beat,
      dur: Math.max(0.08, length),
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

// The full arrangement around the eight-bar hook.
const openings = ['piano', 'pulse', 'voice', 'kit'] as const;
type Opening = typeof openings[number];

export function electronicOpening(seed: number, mood: LofiMood, lead?: LofiStyle['lead']): Opening {
  const preferred = mood === 'dnbLiquid' || mood === 'dubstep' ? 'piano'
    : mood === 'dnbDeep' || mood === 'dnbDark' || mood === 'brostep' ? 'pulse'
    : mood === 'breakbeat' || mood === 'funkyHouse' || mood === 'dnbJump' ? 'kit' : 'voice';
  const draw = Math.floor(mulberry32(seed ^ 0x7137)() * 6);
  const choice = openings[draw] ?? preferred;
  return choice === 'voice' && lead === 'none' ? 'piano' : choice;
}

/** Fit the arrangement before writing notes. Protect both drops and their lead-ins. */
export function electronicParts(parts: DancePart[], seed: number, mood: LofiMood, lead: LofiStyle['lead'], target?: number): DancePart[] {
  const opening = electronicOpening(seed, mood, lead);
  const solo: Record<Opening, readonly LofiLayer[]> = {
    piano: ['keys'], pulse: ['bass'], voice: ['lead'], kit: ['kick', 'snare', 'hats'],
  };
  const first = parts[0]!;
  first.layers = solo[opening];
  first.open = opening === 'voice' ? [0.23, 0.55] : [0.52, 0.81];
  const second = parts[1]!;
  second.layers = opening === 'kit' ? ['kick', 'snare', 'hats', 'bass']
    : opening === 'voice' ? ['lead', 'keys', 'hats'] : ['bass', 'keys', 'kick', 'hats'];
  const middle = parts.find(p => p.section === 'break')!;
  middle.layers = ['keys', 'lead'];
  middle.open = [0.64, 0.9];
  const builds = parts.filter(p => p.section === 'build');
  builds[1]!.alt = true;
  if (target === undefined || target < 56 || target > 96) return parts;

  // Start with two 16-bar drops and four bars for every other section.
  // Grow the opening or the verse first, then give the second build time to climb.
  const extra = Math.round((target - 56) / 4);
  const longIntro = opening === 'kit' || opening === 'pulse';
  const introBars = 4 + (extra >= (longIntro ? 1 : 3) ? 4 : 0)
    + (extra >= 9 ? 4 : 0) + (longIntro && extra >= 10 ? 4 : 0);
  first.bars = introBars / 2;
  second.bars = introBars / 2;
  middle.bars = 4 + (extra >= 2 ? 4 : 0) + (!longIntro && extra >= 10 ? 4 : 0);
  builds[0]!.bars = extra >= 8 ? 8 : 4;
  builds[1]!.bars = extra >= 5 ? 8 : 4;
  const outroBars = extra >= 6 ? 8 : 4;
  for (const p of parts) if (p.section === 'outro') p.bars = outroBars / 2;
  const outsideVerse = parts.reduce((sum, p) => sum + (p.section === 'verse' ? 0 : p.bars), 0);
  parts.find(p => p.section === 'verse')!.bars = 56 + 4 * extra - outsideVerse;
  return parts;
}

function pitch(pc: number, low: number): number {
  return low + ((pc - low) % 12 + 12) % 12;
}

function piano(bar: LofiBar, i: number): LofiNote[] {
  const tones = bar.tones;
  const low = pitch(tones[0]!, 52);
  const third = pitch(tones[1]!, low + 1);
  const fifth = pitch(tones[2]!, third + 1);
  const high = pitch(tones[3] ?? tones[0]!, 65);
  const keys = (midi: number, beat: number, dur: number, vel: number): LofiNote =>
    ({ voice: 'keys', midi, beat, dur, vel });
  const roll = i % 2 === 0;
  return [
    keys(low, 0, 3.8, 0.65), keys(third, roll ? 0.48 : 0.04, 2.7, 0.48),
    keys(fifth, roll ? 1 : 0.08, 2.4, 0.53), keys(high, roll ? 1.53 : 2.46, 1.38, 0.6),
  ];
}

/** Write the turn after the drum editors, so a late hat or slice cannot fill the rest. */
function turnaround(bar: LofiBar, second: boolean): void {
  const end = second ? 3.25 : 3.5;
  const start = second ? 1.5 : 2;
  const voice = bar.notes.find(n => n.voice === 'lead');
  bar.notes = bar.notes.filter(n => n.beat < (n.voice === 'lead' ? start : end));
  for (const n of bar.notes) {
    const stop = n.voice === 'lead' ? start : end;
    if (n.dur > 0) n.dur = Math.min(n.dur, stop - n.beat);
  }
  const midi = voice?.midi ?? pitch(bar.tones[0]!, 66);
  for (let beat = start; beat < end;) {
    const len = beat < 2 ? 0.5 : beat < end - 0.5 ? 0.25 : 0.125;
    bar.notes.push({ voice: 'lead', beat, dur: len * 0.71, midi, vel: 0.38 + (beat - start) * 0.16 });
    beat += len;
  }
  bar.breath = end;
}

function developDrop(bar: LofiBar, i: number, second: boolean): void {
  const mood = bar.tune.mood;
  const sparse = mood === 'dnbDeep' || mood === 'dnbDark' || mood === 'dubstep';
  const chopped = mood === 'brostep' || mood === 'dnbJump';
  const chord = bar.tones;
  const reply = i % 4 === 1 || i % 8 === 6;
  const lead = bar.voices?.lead ?? bar.tune.style.lead;
  const singing = isCatLead(lead) || lead === 'smoothVocal' || lead === 'airVocal';
  const room = singing && reply && bar.notes.some(n => n.voice === 'lead' && n.beat < 2);
  bar.notes = bar.notes.filter(n => {
    if (n.voice === 'vox') return !room && !singing && i % 4 !== 3 && n.beat >= 1;
    if (n.voice === 'lead' && room && n.beat >= 2.35) return false;
    if (n.voice === 'keys' && sparse && chord.length >= 3 && n.midi % 12 === chord[1]) return false;
    return true;
  });
  for (const n of bar.notes) {
    if (n.voice === 'layer' && singing && i % 4 < 2) n.vel *= 0.52;
    if (room && n.voice === 'lead') n.dur = Math.min(n.dur, 2.39 - n.beat);
    if (n.voice === 'keys') {
      // Open fifths in the dark styles, an upper extension over liquid and garage.
      if (sparse && n.midi < 60 && n.midi % 12 !== chord[0]) n.midi += 12;
      if ((mood === 'ukGarage' || mood === 'dnbLiquid' || mood === 'funkyHouse') && chord[3] !== undefined && n.midi % 12 === chord[3]) n.midi = pitch(chord[3], 65);
      if (mood === 'dnbRave' && i >= 8 && n.midi <= 64) n.midi += 12;
    }
    if (n.voice === 'bass' && (second || (i >= 8 && reply))) {
      const gate = chopped ? 0.56 : sparse ? 0.92 : mood === 'ukGarage' ? 0.67 : 0.79;
      if (!bar.voices?.over && (i + Math.round(n.beat * 2)) % 2) n.dur *= gate;
      if (n.beat >= 2 && i % 4 === 2 && n.midi < 44) {
        n.midi = pitch(chord.includes((chord[0]! + 7) % 12) ? chord[0]! + 7 : chord[0]!, 35);
      }
    }
  }
  if (room) {
    const onset = mood === 'ukGarage' ? 2.8 : chopped ? 3 : 2.5;
    const pc = chord[second ? 0 : 2] ?? chord[0]!;
    bar.notes.push({ voice: 'lead', answer: true, beat: onset, midi: pitch(pc, 65), dur: 3.88 - onset, vel: second ? 0.56 : 0.47 });
  }
  // Keep the chopped break, congas and two-step edits on their own kits.
  if (i % 8 === 7 && (mood === 'electro' || mood === 'dubstep' || mood === 'brostep')) {
    const count = i === 7 ? 3 : second ? 6 : 4;
    for (let j = 0; j < count; j++) {
      bar.notes.push({ voice: 'tom', beat: 3 + j / count, midi: 50 - 2 * j, dur: 0, vel: 0.35 + j * 0.08 });
    }
  }
}

/** Apply the solo, response and rests to the complete score, including generated fills. */
export function phraseElectronic(bars: LofiBar[], fixed: Partial<LofiStyle>): LofiBar[] {
  const { seed, mood } = bars[0]!.tune;
  const opening = electronicOpening(seed, mood, bars[0]!.tune.style.lead);
  let second = false;
  let i = 0;
  for (const [index, bar] of bars.entries()) {
    i = bars[index - 1]?.section === bar.section ? i + 1 : 0;
    const section = bar.section;
    if (section === 'rest') continue;
    if (section === 'break') second = true;
    if (section === 'intro' && (bar.layers.length === 1 || opening === 'kit' && !bar.layers.includes('bass'))) {
      if (opening === 'piano') {
        bar.notes = piano(bar, i);
        bar.voices = { ...bar.voices, keys: fixed.keys ?? 'modernPiano' };
      } else if (opening === 'pulse') {
        bar.voices = { ...bar.voices, bass: fixed.bass ?? 'deep' };
        bar.notes = [0, 1.5, 3].map((beat, j) => ({
          voice: 'bass', beat, mod: j === 0 ? 1 : 2, midi: pitch(bar.tones[0]!, 32), dur: j === 0 ? 1.1 : 0.42, vel: j === 0 ? 0.83 : 0.56,
        }));
      } else if (opening === 'voice') {
        bar.voices = { ...bar.voices, lead: fixed.lead ?? 'smoothVocal' };
        bar.notes = bar.notes.filter(n => n.voice === 'lead');
        const pickup = bar.notes[0];
        if (pickup && i === 0) {
          pickup.dur = Math.min(1.6, pickup.dur + pickup.beat);
          pickup.beat = 0;
        }
      } else bar.notes = bar.notes.filter(n => ['kick', 'snare', 'hat', 'openHat', 'perc'].includes(n.voice));
    }
    if (section === 'break') {
      bar.voices = { ...bar.voices, keys: fixed.keys ?? (mood === 'dnbLiquid' ? 'rhodes' : 'modernPiano') };
      const vocal = bar.notes.filter(n => n.voice === 'lead' && i > 0 && (i % 4 !== 3 || n.beat < 1));
      bar.notes = [...piano(bar, i), ...vocal];
      for (const n of bar.notes) {
        if (n.voice === 'keys') n.vel = Math.min(1, n.vel * 1.37);
      }
    }
    if (section === 'build' && bars[index + 1]?.section === 'drop') turnaround(bar, second);
    if (section === 'drop') developDrop(bar, i, second);
    bar.notes = bar.notes.filter(n => n.voice !== 'hey');
    bar.notes.sort((a, b) => a.beat - b.beat);
  }
  return bars;
}
