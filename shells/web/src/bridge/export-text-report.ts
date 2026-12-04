// SPDX-License-Identifier: MPL-2.0
import { createTextReport, textModeFor, textReportLines, textReportWithStandIns, type TextReportBuilder } from '@lolly/engine';
import { DESIGN_STILL_RASTER_FORMATS } from '../../../../engine/src/design-export-route.ts';
import { packFontStandIn } from '../lib/register-pack-fonts.ts';
import { standInNotices } from './export-stand-in-notice.ts';
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import { TEXT_REPORT_PREFIX } from '@lolly-tools/node-shell/text-report-transport';
export { recordTextEmission } from '@lolly-tools/node-shell/text-report-emission';

/** The parts of an export request the text report reads. */
interface TextReportRequest { text?: string; convertPaths?: boolean; thumbnail?: boolean; onTextReport?: (report: ExportTextReport) => void }

/**
 * A text report for one vector export, or none for a format that has no text of its own.
 * `finish` hands the report to the caller, writes the line a Node driver reads from the
 * console and shows each sentence as an export notice. A family drawn by the stand-in a
 * font row gives is named as the stand-in (plan 376); a raster still of `node` says the
 * same notice, read from the page.
 */
export function beginTextReport(format: string, opts: TextReportRequest, notice: (line: string) => void, node?: Element): { sink: TextReportBuilder | undefined; finish(): void } {
  const mode = opts.text
    ? textModeFor(format, opts.text, opts.convertPaths).mode
    : opts.convertPaths === false && format === 'svg'
      ? 'live'
      : textModeFor(format, null, opts.convertPaths).mode;
  const sink = ['svg', 'pdf', 'pdf-cmyk', 'emf'].includes(format)
    ? createTextReport(mode) : undefined;
  return { sink, finish: () => {
    if (!sink) {
      if (node && !opts.thumbnail && DESIGN_STILL_RASTER_FORMATS.includes(format)) for (const line of standInNotices(node)) notice(line);
      return;
    }
    const report = textReportWithStandIns(sink.report(), family => packFontStandIn(family)?.family);
    opts.onTextReport?.(report);
    console.info(TEXT_REPORT_PREFIX + JSON.stringify(report));
    for (const line of textReportLines(report, asked => packFontStandIn(asked)?.shared === true)) notice(line);
  } };
}

const pdfReports = new WeakMap<object, TextReportBuilder>();
export function attachPdfTextReport(pdf: object, sink: TextReportBuilder | undefined): void {
  if (sink) pdfReports.set(pdf, sink);
}
export function pdfTextReport(pdf: object): TextReportBuilder | undefined { return pdfReports.get(pdf); }

/**
 * Whether `el` is, or is inside, a decorative copy of a layer's words. Lolly Design draws
 * the outline of gradient text as a second copy of the text under the filled copy
 * (`data-text-under`). The walkers draw the copy as the page shows the copy, but never as
 * words: always as outlines, never as live text, and never in the text report.
 */
export function isTextUnder(el: Element | null | undefined): boolean {
  return !!el && typeof el.closest === 'function' && el.closest('[data-text-under]') !== null;
}

/**
 * Draw `el`'s text as a decorative copy when `el` is one: the PDF's text report is set
 * aside, so the words are reported once, from the copy a reader sees filled, and the
 * writer sets no live text, so a search finds the words once. `draw` is told whether
 * the text is a copy, and then draws outlines whatever the export asked for. A copy in
 * a font with no file to outline from therefore draws nothing: the filled words stand
 * without their outline, and are not doubled.
 */
export async function withTextUnder<T>(pdf: object, el: Element, draw: (under: boolean) => Promise<T>): Promise<T> {
  if (!isTextUnder(el)) return draw(false);
  const writer = pdf as { text: (...args: unknown[]) => unknown; hiddenText?: (...args: unknown[]) => unknown };
  const sink = pdfReports.get(pdf), text = writer.text, hiddenText = writer.hiddenText;
  pdfReports.delete(pdf);
  writer.text = () => pdf;
  if (hiddenText) writer.hiddenText = () => pdf;
  try { return await draw(true); } finally {
    writer.text = text;
    if (hiddenText) writer.hiddenText = hiddenText;
    if (sink) pdfReports.set(pdf, sink);
  }
}
