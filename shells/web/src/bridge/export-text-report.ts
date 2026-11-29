// SPDX-License-Identifier: MPL-2.0
import type { TextReportBuilder } from '@lolly/engine';
export { recordTextEmission } from '@lolly-tools/node-shell/text-report-emission';

const pdfReports = new WeakMap<object, TextReportBuilder>();
export function attachPdfTextReport(pdf: object, sink: TextReportBuilder | undefined): void {
  if (sink) pdfReports.set(pdf, sink);
}
export function pdfTextReport(pdf: object): TextReportBuilder | undefined { return pdfReports.get(pdf); }
