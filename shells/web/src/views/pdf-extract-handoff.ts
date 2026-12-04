// SPDX-License-Identifier: MPL-2.0
/**
 * Hand-off from Unpack (views/pdf-extract.ts) to Design System Setup (plan 380 M7).
 *
 * Chosen marks, chosen colour-table swatches (with their own names and print
 * values), fills from chosen marks only, font families and the document title
 * travel into the persistent candidate tray (`host.state`). Waiting marks stay
 * in the tray as `logo` candidates (D4) so they survive a reload, and are also
 * stashed for immediate Logos review.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { t, tRaw } from '../i18n.ts';
import { activeDesignSystemRecord } from '../lib/design-system/active.ts';
import type { ColorSwatch, EmbeddedFont, ExtractedVector } from './pdf-import.ts';
import { vectorFileName, vectorKind } from './pdf-extract-marks.ts';

/** Can this person edit the active design system? Members viewing a read-only
 *  or managed system cannot send Unpack results into setup. */
export async function canEditDesignSystem(host: HostV1): Promise<boolean> {
  const tokens = host.tokens as { isLocked?: () => Promise<boolean> } | undefined;
  const [active, locked] = await Promise.all([
    activeDesignSystemRecord(host).catch(() => null),
    tokens?.isLocked?.().catch(() => false) ?? Promise.resolve(false),
  ]);
  if (active) return !active.locked && !locked;
  return !locked;
}

/** Label for the primary hand-off button, reflecting the current selection. */
export function handoffButtonLabel(marks: number, colors: number): string {
  const m = marks === 1 ? t('1 mark') : tRaw('{n} marks', { n: marks });
  const c = colors === 1 ? t('1 colour') : tRaw('{n} colours', { n: colors });
  if (marks > 0 && colors > 0) return tRaw('Send {marks} and {colors} to Design System Setup', { marks: m, colors: c });
  if (marks > 0) return tRaw('Send {marks} to Design System Setup', { marks: m });
  if (colors > 0) return tRaw('Send {colors} to Design System Setup', { colors: c });
  return t('Send to Design System Setup');
}

/** Distinct colours that will travel: chosen table swatches plus fills from
 *  chosen marks only. */
export function countHandoffColors(
  swatches: readonly ColorSwatch[],
  pickedSwatches: ReadonlySet<number>,
  vectors: readonly ExtractedVector[],
  pickedMarks: ReadonlySet<number>,
): number {
  const seen = new Set<string>();
  for (let i = 0; i < swatches.length; i++) {
    if (pickedSwatches.has(i)) seen.add(swatches[i]!.hex.toLowerCase());
  }
  for (let i = 0; i < vectors.length; i++) {
    if (!pickedMarks.has(i)) continue;
    const v = vectors[i]!;
    if (vectorKind(v) !== 'mark') continue;
    for (const hex of v.fills) seen.add(hex.toLowerCase());
  }
  return seen.size;
}

export interface UnpackHandoffInput {
  host: HostV1;
  fileName: string;
  /** Catalog asset id when the unpacked file came from the library (plan 387 M2). */
  assetId?: string;
  title?: string;
  vectors: readonly ExtractedVector[];
  swatches: readonly ColorSwatch[];
  fonts: readonly EmbeddedFont[];
  pickedMarks: ReadonlySet<number>;
  pickedSwatches: ReadonlySet<number>;
}

export interface UnpackHandoffResult {
  kept: number;
  sent: number;
  message: string;
}

const fileStem = (name: string): string => name.replace(/\.[^.]+$/, '') || 'document';

/** Persist the chosen Unpack material in the Design System Setup tray and
 *  stash chosen marks for the Logos room. */
export async function sendUnpackToStudio(input: UnpackHandoffInput): Promise<UnpackHandoffResult> {
  const [{ pdfScanToCensus, pdfLogoPicks }, { createTray, candidatesFromCensus, logoCandidatesFromMarks }, pending] = await Promise.all([
    import('../lib/design-system/sources/pdf.ts'),
    import('../lib/design-system/tray.ts'),
    import('../lib/design-system/pending-files.ts'),
  ]);

  const base = fileStem(input.fileName);
  const chosenMarks = input.vectors
    .map((v, index) => ({ v, index }))
    .filter(({ v, index }) => vectorKind(v) === 'mark' && input.pickedMarks.has(index));
  const chosenSwatches = input.swatches.filter((_, i) => input.pickedSwatches.has(i));

  const census = pdfScanToCensus(
    {
      vectors: chosenMarks.map(({ v }) => v),
      fonts: input.fonts,
      swatches: chosenSwatches.map((sw) => ({
        name: sw.name,
        hex: sw.hex,
        ...(sw.cmyk ? { cmyk: sw.cmyk } : {}),
        ...(sw.spot ? { spot: sw.spot } : {}),
        ...(sw.page ? { page: sw.page } : {}),
      })),
      ...(input.title ? { title: input.title } : {}),
    },
    base,
  );
  const candidates = candidatesFromCensus(census, { maxColors: Math.max(12, chosenSwatches.length + 12) });

  // Waiting marks stay in the persistent tray (D4) so they survive reload.
  const rankedPicks = pdfLogoPicks(chosenMarks.map(({ v }) => v), { max: pending.PENDING_LOGO_MAX_FILES });
  const markEntries = rankedPicks.map((pick) => {
    const found = chosenMarks[pick.index];
    const name = found ? vectorFileName(found.v, base, found.index) : `${base}-vector-${pick.index + 1}.svg`;
    return { svg: pick.svg, name, page: found?.v.page, ...(input.assetId ? { assetId: input.assetId } : {}) };
  });
  const logoCandidates = logoCandidatesFromMarks(markEntries, base);

  const tray = createTray(input.host);
  await tray.load();
  const kept = await tray.add([...candidates, ...logoCandidates]);

  const markFiles = markEntries.map((m) => new File([m.svg], m.name, { type: 'image/svg+xml' }));
  const sent = markFiles.length ? pending.stashPendingLogoFiles(markFiles).sent : 0;

  const message = [
    kept ? (kept === 1 ? t('1 kept in the tray') : tRaw('{n} kept in the tray', { n: kept })) : t('Nothing new for the tray.'),
    sent ? (sent === 1 ? t('1 mark sent to Logos') : tRaw('{n} marks sent to Logos', { n: sent })) : '',
  ].filter(Boolean).join(' ');

  return { kept, sent, message };
}
