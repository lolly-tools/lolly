// SPDX-License-Identifier: MPL-2.0
import { createTextReport, textReportLines, type TextReportBuilder } from '@lolly/engine';
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import { TEXT_REPORT_PREFIX } from '@lolly-tools/node-shell/text-report-transport';
export { recordTextEmission } from '@lolly-tools/node-shell/text-report-emission';

/** The parts of an export request the text report reads. */
interface TextReportRequest { text?: string; convertPaths?: boolean; onTextReport?: (report: ExportTextReport) => void }

/**
 * A text report for one vector export, or none for a format that has no text of its own.
 * `finish` hands the report to the caller, writes the line a Node driver reads from the
 * console and shows each sentence as an export notice.
 */
export function beginTextReport(format: string, opts: TextReportRequest, notice: (line: string) => void): { sink: TextReportBuilder | undefined; finish(): void } {
  const sink = ['svg', 'pdf', 'pdf-cmyk', 'emf'].includes(format)
    ? createTextReport(format === 'emf' ? opts.text === 'outline' ? 'outline' : 'live'
      : opts.convertPaths === false ? format.startsWith('pdf') ? 'embed' : 'live' : 'outline') : undefined;
  return { sink, finish: () => {
    if (!sink) return;
    const report = sink.report();
    opts.onTextReport?.(report);
    console.info(TEXT_REPORT_PREFIX + JSON.stringify(report));
    for (const line of textReportLines(report)) notice(line);
  } };
}

const pdfReports = new WeakMap<object, TextReportBuilder>();
export function attachPdfTextReport(pdf: object, sink: TextReportBuilder | undefined): void {
  if (sink) pdfReports.set(pdf, sink);
}
export function pdfTextReport(pdf: object): TextReportBuilder | undefined { return pdfReports.get(pdf); }
