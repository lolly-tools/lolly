// SPDX-License-Identifier: MPL-2.0
import { textReportWithStandIns, type TextReportBuilder, type ExportTextFace } from '@lolly/engine';
import type { ExportTextReport, TextAPI } from '@lolly-tools/core/host-v1';
import { parseFontFamilies } from './font-faces.ts';
import { shapedTextFaces } from './text-report-facts.ts';

export interface ReportFont {
  reportWhy?: 'no-file' | 'no-glyph';
  face?: { family: string };
  fallbacks?: Array<{ face?: { family: string } }>;
  /** The family that drew in place of `face.family`, which has no file, as a font row gives (plan 376). */
  standIn?: string;
}

/** The family a stand-in draws for, when `host.text.fontUrl` answered with a stand-in (pack-fonts.ts `tableStandIn`). */
export function fontStandInOf(font: object | null | undefined): string | undefined {
  return font && 'standIn' in font && typeof font.standIn === 'string' ? font.standIn : undefined;
}

/** Count each family once per emitted line, even when shaping splits that line. */
export function recordTextEmission(sink: TextReportBuilder | undefined, stack: string, how: ExportTextFace['how'], font?: ReportFont | null, shaped?: object): void {
  if (!sink) return;
  const asked = parseFontFamilies(stack)[0] ?? 'sans-serif';
  const resolved = font?.face?.family ?? asked;
  // Live text gives the family it resolved to, and the reader's machine draws the words.
  const drawnBy = how === 'live' ? undefined : font?.standIn;
  const primary = drawnBy ?? resolved;
  // The asked family's own stand-in is drawn on purpose. A stand-in for a later family in
  // the stack still means the asked family had no file.
  const standIn = !!drawnBy && resolved.toLowerCase() === asked.toLowerCase();
  const indices = shaped ? shapedTextFaces(shaped) : [0];
  const used = new Map<string, number>();
  for (const index of indices) {
    const drawn = index === 0 ? primary : font?.fallbacks?.[index - 1]?.face?.family ?? primary;
    if (!used.has(drawn)) used.set(drawn, index);
  }
  for (const [drawn, index] of used) {
    // Recorded with the way it drew, never as a missing file.
    if (standIn && index === 0) { sink.add({ asked, drawn, how }); continue; }
    const different = asked.toLowerCase() !== drawn.toLowerCase();
    const why = different
      ? font?.reportWhy ?? (index > 0 && (standIn || primary.toLowerCase() === asked.toLowerCase()) ? 'no-glyph' as const : 'no-file' as const)
      : font?.reportWhy;
    sink.add({ asked, drawn, how: different ? 'stand-in' : how, ...(why ? { why } : {}) });
  }
}

/**
 * A report whose emitter wrote each asked family as the family that drew (the Design
 * drawing operations), with the stand-in named for each family this host draws by one.
 */
export async function reportWithStandIns(report: ExportTextReport, text: Pick<TextAPI, 'fontUrl'> | undefined): Promise<ExportTextReport> {
  if (!text?.fontUrl) return report;
  const found = new Map<string, string>();
  for (const f of report.faces) {
    const key = f.asked.toLowerCase();
    if (f.how === 'stand-in' || key !== f.drawn.toLowerCase() || found.has(key)) continue;
    const font = await text.fontUrl(f.asked) ?? await text.fontUrl(f.asked, { italic: true });
    found.set(key, fontStandInOf(font) ?? '');
  }
  return [...found.values()].some(Boolean) ? textReportWithStandIns(report, family => found.get(family.toLowerCase()) || undefined) : report;
}
