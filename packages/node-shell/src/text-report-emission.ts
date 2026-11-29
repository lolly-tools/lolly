// SPDX-License-Identifier: MPL-2.0
import type { TextReportBuilder, ExportTextFace } from '@lolly/engine';
import { parseFontFamilies } from './font-faces.ts';
import { shapedTextFaces } from './text-report-facts.ts';

export interface ReportFont {
  reportWhy?: 'no-file' | 'no-glyph';
  face?: { family: string };
  fallbacks?: Array<{ face?: { family: string } }>;
}

/** Count each family once per emitted line, even when shaping splits that line. */
export function recordTextEmission(sink: TextReportBuilder | undefined, stack: string, how: ExportTextFace['how'], font?: ReportFont | null, shaped?: object): void {
  if (!sink) return;
  const asked = parseFontFamilies(stack)[0] ?? 'sans-serif';
  const primary = font?.face?.family ?? asked;
  const indices = shaped ? shapedTextFaces(shaped) : [0];
  const used = new Map<string, number>();
  for (const index of indices) {
    const drawn = index === 0 ? primary : font?.fallbacks?.[index - 1]?.face?.family ?? primary;
    if (!used.has(drawn)) used.set(drawn, index);
  }
  for (const [drawn, index] of used) {
    const different = asked.toLowerCase() !== drawn.toLowerCase();
    sink.add({ asked, drawn, how: different ? 'stand-in' : how,
      ...(different ? { why: font?.reportWhy ?? (index > 0 && primary.toLowerCase() === asked.toLowerCase() ? 'no-glyph' as const : 'no-file' as const) } : {}) });
  }
}
