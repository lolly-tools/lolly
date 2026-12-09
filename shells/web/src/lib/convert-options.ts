// SPDX-License-Identifier: MPL-2.0
/**
 * The Convert view's choices that the Convert Image and Convert Font tools used to own:
 * carrying a photo's details (and, when asked, its location) into the copy, and keeping
 * only some of a font's glyphs. Pure, so the rules are tested without a browser. The
 * values ride in the file operation's options record beside the image settings, so a
 * saved operation replays with the same choices.
 */
import type { FontInspectionV1, FontSubsetRefusalV1 } from '@lolly-tools/core/host-v1';
import type { FileOperationFindingV1 } from '@lolly-tools/core/file-v1';
import { conversionFindings, type ImageConversionOptions } from './file-conversion.ts';

export type FontSubsetMode = 'all' | 'latin' | 'western' | 'text';

export interface ConvertOptions extends ImageConversionOptions {
  /** Carry author, copyright and capture date into the copy. On unless set to false. */
  keepDetails?: boolean;
  /** Also carry the GPS position. Off unless set to true; needs keepDetails. */
  keepLocation?: boolean;
  /** Which glyphs a font copy keeps. */
  subset?: FontSubsetMode;
  /** The characters to keep when `subset` is `text`. */
  characters?: string;
}

/** The request schema caps a text option at 4096 characters. */
export const MAX_SUBSET_CHARACTERS = 4000;

// ── Photo details ────────────────────────────────────────────────────────────

/** Output formats the engine's metadata carry can write into. */
const CARRY_TARGETS: readonly string[] = ['png', 'jpeg', 'webp'];

/** True when this conversion can carry the source's details at all. */
export function canCarryDetails(kind: string, target: string): boolean {
  return kind === 'raster' && CARRY_TARGETS.includes(target);
}

/** True when this conversion will carry them with these choices. */
export function carriesDetails(kind: string, target: string, options: Readonly<{ keepDetails?: unknown }>): boolean {
  return canCarryDetails(kind, target) && options.keepDetails !== false;
}

export interface CarryReport {
  carried?: readonly string[];
  dropped?: ReadonlyArray<{ field: string; why: string }>;
}

/** One line saying what the carry did. Empty when the source had nothing to carry. */
export function carryLine(report: CarryReport | undefined): string {
  if (!report) return '';
  const parts: string[] = [];
  if (report.carried?.length) parts.push(`Carried: ${report.carried.join(', ')}`);
  if (report.dropped?.length) parts.push(`Dropped: ${report.dropped.map((d) => `${d.field} (${d.why})`).join(', ')}`);
  return parts.join('. ');
}

// ── Font subsets ─────────────────────────────────────────────────────────────

/** Code points first to last as one string, built from numbers so no literal glyph hides in source. */
function range(first: number, last: number): string {
  let out = '';
  for (let cp = first; cp <= last; cp++) out += String.fromCodePoint(cp);
  return out;
}

const PRESETS: Record<string, () => string> = {
  latin: () => range(0x20, 0x7e),
  western: () => range(0x20, 0x7e) + range(0xa0, 0xff)
    + String.fromCodePoint(0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e, 0x2022, 0x2026, 0x20ac, 0x2122),
};

export function subsetMode(value: unknown): FontSubsetMode {
  return value === 'latin' || value === 'western' || value === 'text' ? value : 'all';
}

/** The text handed to `host.fonts.subset` for a mode. Empty for `all`. */
export function subsetText(mode: FontSubsetMode, characters: unknown): string {
  const preset = PRESETS[mode];
  if (preset) return preset();
  return mode === 'text' ? String(characters ?? '') : '';
}

/** Distinct requested code points, ignoring control characters and line breaks (as host.fonts does). */
export function requestedCodePoints(text: string): number[] {
  const seen = new Set<number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x20 || (cp >= 0x7f && cp < 0xa0)) continue;
    seen.add(cp);
  }
  return [...seen];
}

function covered(ranges: ReadonlyArray<[number, number]>, cp: number): boolean {
  let lo = 0, hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cp < ranges[mid]![0]) hi = mid - 1;
    else if (cp > ranges[mid]![1]) lo = mid + 1;
    else return true;
  }
  return false;
}

// Mirrors engine/src/font-subset-policy.ts; host.fonts enforces the real rule.
const REFUSAL_NOTE: Record<FontSubsetRefusalV1, string> = {
  outlines: 'Subsetting works on TrueType outlines only, so this font is not subset.',
  restricted: 'This font says it must not be embedded or changed, so it is not subset.',
  'no-subsetting': 'This font says it must not be subset, so it is not subset.',
  'bitmap-only': 'This font allows only bitmap embedding, so its outlines are not subset.',
  unstated: 'This font states no embedding permission, so it is not subset.',
};

export interface SubsetStatus {
  /** What the subset would keep, or why there is none. Empty for `all`. */
  text: string;
  /** False when converting with this choice would fail or keep nothing. */
  ok: boolean;
}

/** What a subset choice means for this font, before any bytes are written. */
export function subsetStatus(info: FontInspectionV1 | null, mode: FontSubsetMode, characters: unknown): SubsetStatus {
  if (mode === 'all') return { text: '', ok: true };
  if (!info) return { text: 'This font could not be read, so it cannot be subset.', ok: false };
  if (info.subsetRefusal) return { text: REFUSAL_NOTE[info.subsetRefusal] ?? 'This font is not subset.', ok: false };
  const wanted = requestedCodePoints(subsetText(mode, characters));
  if (!wanted.length) return { text: 'Type the characters to keep.', ok: false };
  const missing = wanted.filter((cp) => !covered(info.coverage.ranges, cp));
  const kept = wanted.length - missing.length;
  if (!kept) return { text: 'None of those characters are in this font.', ok: false };
  const count = (n: number): string => n.toLocaleString('en');
  const list = missing.slice(0, 12).map((cp) => String.fromCodePoint(cp)).join(' ');
  return {
    ok: true,
    text: `The subset keeps ${count(kept)} of ${count(wanted.length)} characters and is checked before it is saved.`
      + (missing.length ? ` Not in this font: ${list}${missing.length > 12 ? ` and ${missing.length - 12} more` : ''}.` : ''),
  };
}

const OUTLINE_LABEL: Record<FontInspectionV1['outlines'], string> = {
  truetype: 'TrueType outlines (glyf)',
  cff: 'PostScript outlines (CFF)',
  cff2: 'Variable PostScript outlines (CFF2)',
  bitmap: 'Bitmap glyphs only',
  none: 'No outlines found',
};
const EMBEDDING_LABEL: Record<FontInspectionV1['embedding']['permission'], string> = {
  installable: 'Installable: no embedding restriction stated',
  editable: 'Editable embedding allowed',
  'preview-print': 'Preview and print embedding only',
  restricted: 'Restricted: must not be embedded or changed',
  unstated: 'Not stated (the font has no OS/2 table)',
};

/** What the font's own tables state, as label and value rows of plain text. */
export function fontDetails(info: FontInspectionV1): Array<{ label: string; value: string }> {
  const count = (n: number): string => Number(n || 0).toLocaleString('en');
  const wght = info.axes.find((axis) => axis.tag === 'wght');
  const weight = wght
    ? `${wght.min} to ${wght.max} (variable, default ${wght.default})`
    : `${info.weight.value}${info.style ? ` (${info.style})` : ''}`;
  const named = info.instances.map((instance) => instance.name);
  const otherAxes = info.axes.filter((axis) => axis.tag !== 'wght' && !axis.hidden).map((axis) => `${axis.name} ${axis.min} to ${axis.max}`);
  const blocks = info.coverage.blocks.slice().sort((a, b) => b.characters - a.characters);
  const shown = blocks.slice(0, 8).map((block) => `${block.name} ${count(block.characters)}`);
  const more = blocks.length - shown.length;
  const flags: string[] = [];
  if (info.embedding.noSubsetting) flags.push('no subsetting');
  if (info.embedding.bitmapOnly) flags.push('bitmap embedding only');
  const raw = info.embedding.fsType === null ? '' : ` (fsType 0x${info.embedding.fsType.toString(16).padStart(4, '0')})`;
  const rows: Array<{ label: string; value: string } | null> = [
    { label: 'Outlines', value: OUTLINE_LABEL[info.outlines] ?? info.outlines },
    { label: 'Family', value: [info.family, info.style].filter(Boolean).join(' ') || 'Not named' },
    { label: 'Weight', value: weight },
    named.length ? { label: 'Named styles', value: named.slice(0, 12).join(', ') + (named.length > 12 ? ` and ${named.length - 12} more` : '') } : null,
    otherAxes.length ? { label: 'Other axes', value: otherAxes.join(', ') } : null,
    { label: 'Glyphs', value: `${count(info.glyphs)} glyphs, ${count(info.coverage.characters)} characters mapped` },
    { label: 'Coverage', value: shown.length ? shown.join(', ') + (more > 0 ? ` and ${more} more blocks` : '') : 'No characters mapped' },
    { label: 'Embedding', value: `${EMBEDDING_LABEL[info.embedding.permission] ?? info.embedding.permission}${flags.length ? `, ${flags.join(', ')}` : ''}${raw}. This is the font's own statement, not its licence.` },
  ];
  return rows.filter((row): row is { label: string; value: string } => row !== null);
}

// ── The loss report ──────────────────────────────────────────────────────────

const FONT_KINDS: readonly string[] = ['ttf', 'otf', 'woff'];

/**
 * The shared loss report, corrected for the two choices above: a copy that carries
 * the photo's details does not claim they were left out, and a subset font states
 * that glyphs were removed.
 */
export function convertFindings(kind: string, target: string, options: Readonly<Record<string, unknown>> = {}): FileOperationFindingV1[] {
  const findings = conversionFindings(kind, target, options);
  if (carriesDetails(kind, target, options)) {
    const message = options.keepLocation === true
      ? 'Author, copyright, capture date and location carry into the copy where the source has them. Camera details and content credentials do not.'
      : 'Author, copyright and capture date carry into the copy where the source has them. Location, camera details and content credentials do not.';
    return findings.map((f) => (f.code === 'metadata-not-carried' ? { code: 'metadata-details-carried', severity: 'info', message } : f));
  }
  if (FONT_KINDS.includes(kind) && subsetMode(options.subset) !== 'all') {
    return [...findings, { code: 'font-subset', severity: 'warning', message: 'Only the glyphs for the chosen characters are kept. The copy cannot draw any other character.' }];
  }
  return findings;
}
