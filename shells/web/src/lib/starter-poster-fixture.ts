// SPDX-License-Identifier: MPL-2.0
/**
 * Deterministic offline starter fixture for first creation (Plan 423).
 *
 * When a freshly installed shell is offline or the remote template file cannot
 * be fetched, opening the starter poster (`design:brand-starter`) resolves this
 * small self-contained fixture so first creation still succeeds with zero
 * network dependency.
 */
import type { InputValue } from '../../../../engine/src/inputs.ts';

export const STARTER_POSTER_TOOL_ID = 'design';
export const STARTER_POSTER_TEMPLATE_ID = 'brand-starter';
export const STARTER_POSTER_HEADLINE_ID = 'title';
export const STARTER_POSTER_FRAME_ID = 'frame';

/** Curated starter accent swatches shared by the first-visit hero and starter cue. */
export const STARTER_ACCENT_SWATCHES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#39734D', label: 'Green' },
  { hex: '#2F62C9', label: 'Blue' },
  { hex: '#8551C8', label: 'Purple' },
  { hex: '#C4386F', label: 'Pink' },
  { hex: '#BE522A', label: 'Orange' },
];

const HEX_COLOUR_RE = /^#[0-9a-f]{6}$/i;

const OFFLINE_POSTER_ART_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1200" width="720" height="1200">',
  '<defs>',
  '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
  '<stop offset="0%" stop-color="#f8fafc" stop-opacity="0.24"/>',
  '<stop offset="100%" stop-color="#0f172a" stop-opacity="0.34"/>',
  '</linearGradient>',
  '</defs>',
  '<rect width="720" height="1200" fill="url(#g)"/>',
  '<circle cx="520" cy="280" r="170" fill="#fde68a" fill-opacity="0.92"/>',
  '<path d="M-80 1200 A460 460 0 0 1 680 760 L720 1200 Z" fill="#ffffff" fill-opacity="0.22"/>',
  '<circle cx="210" cy="910" r="240" fill="#ffffff" fill-opacity="0.16"/>',
  '</svg>',
].join('');

/** Small deterministic inline SVG data URI so the starter poster picture works offline. */
export const OFFLINE_STARTER_POSTER_SVG =
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(OFFLINE_POSTER_ART_SVG)}`;

let pendingStarterColour: string | null = null;

/** Stage a one-shot accent colour chosen on the greeting card for the starter poster. */
export function setPendingStarterColour(hex: string | null): void {
  pendingStarterColour = hex && HEX_COLOUR_RE.test(hex.trim()) ? hex.trim() : null;
}

/** Peek at the staged starter colour without consuming the handoff. */
export function peekPendingStarterColour(): string | null {
  return pendingStarterColour;
}

/** Consume the one-shot accent colour staged from the greeting card. */
export function takePendingStarterColour(): string | null {
  const colour = pendingStarterColour;
  pendingStarterColour = null;
  return colour;
}

type StarterBox = { [key: string]: InputValue | undefined };

function isStarterBox(value: InputValue | undefined): value is StarterBox {
  return !!value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Uint8Array);
}

/**
 * Apply an accent colour override to a poster template's frame box without
 * mutating the input object.
 */
export function withStarterAccentColour(
  values: Record<string, InputValue>,
  accent: string | null | undefined,
): Record<string, InputValue> {
  const clean = accent && HEX_COLOUR_RE.test(accent.trim()) ? accent.trim() : null;
  if (!clean || !Array.isArray(values.boxes)) return values;
  const boxes: InputValue[] = values.boxes.map((box) => {
    if (isStarterBox(box) && (box.id === STARTER_POSTER_FRAME_ID || box.kind === 'frame')) {
      return { ...box, bg: clean };
    }
    return isStarterBox(box) ? { ...box } : box;
  });
  return { ...values, boxes };
}

/**
 * Deterministic offline starter poster values matching `brand-starter.json`.
 * Returns a fresh copy on every call so mutations cannot bleed across opens.
 */
export function createStarterPosterFixture(opts: { accent?: string | null } = {}): Record<string, InputValue> {
  const cleanAccent = opts.accent && HEX_COLOUR_RE.test(opts.accent.trim()) ? opts.accent.trim() : null;
  const bg = cleanAccent ?? 'var(--brand-primary, #1e293b)';
  const boxes: StarterBox[] = [
    {
      id: STARTER_POSTER_FRAME_ID,
      kind: 'frame',
      x: 0,
      y: 0,
      w: 1600,
      h: 1200,
      rot: 0,
      shape: 'rect',
      bg,
      clipChildren: true,
      name: 'Launch poster',
    },
    {
      id: 'picture',
      kind: 'image',
      x: 880,
      y: 0,
      w: 720,
      h: 1200,
      rot: 0,
      shape: 'rect',
      image: OFFLINE_STARTER_POSTER_SVG,
      fit: 'cover',
      frame: STARTER_POSTER_FRAME_ID,
    },
    {
      id: 'kicker',
      kind: 'text',
      x: 88,
      y: 92,
      w: 720,
      h: 60,
      rot: 0,
      shape: 'rect',
      text: 'Northline Studio',
      fg: 'var(--brand-on-primary, #ffffff)',
      fontSize: 40,
      align: 'left',
      valign: 'top',
      weight: '400',
      font: 'sans',
      lineHeight: 1.04,
      pad: 0,
      frame: STARTER_POSTER_FRAME_ID,
    },
    {
      id: STARTER_POSTER_HEADLINE_ID,
      kind: 'text',
      x: 88,
      y: 330,
      w: 760,
      h: 520,
      rot: 0,
      shape: 'rect',
      text: 'Make the\nnext thing\nbeautiful.',
      fg: 'var(--brand-on-primary, #ffffff)',
      fontSize: 132,
      align: 'left',
      valign: 'top',
      weight: '500',
      font: 'display',
      lineHeight: 1.04,
      pad: 0,
      frame: STARTER_POSTER_FRAME_ID,
    },
    {
      id: 'date',
      kind: 'text',
      x: 88,
      y: 1040,
      w: 720,
      h: 60,
      rot: 0,
      shape: 'rect',
      text: 'Spring launch, 14 March',
      fg: 'var(--brand-on-primary, #ffffff)',
      fontSize: 40,
      align: 'left',
      valign: 'top',
      weight: '400',
      font: 'sans',
      lineHeight: 1.04,
      pad: 0,
      frame: STARTER_POSTER_FRAME_ID,
    },
  ];
  return { boxes };
}

/**
 * Resolve the immediately selectable headline box id for a starter poster:
 * prefers the explicit `title` box, otherwise the largest visible text box.
 */
export function starterHeadlineIdOf(boxes: unknown): string | null {
  if (!Array.isArray(boxes)) return null;
  const rows = boxes.filter((b): b is Record<string, unknown> => !!b && typeof b === 'object');
  const exact = rows.find((b) => b.id === STARTER_POSTER_HEADLINE_ID && b.kind === 'text');
  if (exact && typeof exact.id === 'string') return exact.id;
  let bestId: string | null = null;
  let bestSize = -1;
  for (const row of rows) {
    if (row.kind !== 'text' || typeof row.id !== 'string' || !row.id) continue;
    const size = typeof row.fontSize === 'number' && Number.isFinite(row.fontSize) ? row.fontSize : 0;
    if (size > bestSize) {
      bestSize = size;
      bestId = row.id;
    }
  }
  return bestId;
}
