// SPDX-License-Identifier: MPL-2.0
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
export const TEXT_REPORT_PREFIX = 'lolly:text-report:';
export function readTextReportMessage(message: string): ExportTextReport | undefined {
  if (!message.startsWith(TEXT_REPORT_PREFIX)) return undefined;
  try {
    const value: unknown = JSON.parse(message.slice(TEXT_REPORT_PREFIX.length));
    if (!value || typeof value !== 'object') return undefined;
    const r = value as ExportTextReport;
    if (r.textReport !== 1 || !['embed', 'outline', 'live'].includes(r.mode)
      || typeof r.hiddenText !== 'boolean' || typeof r.tagged !== 'boolean' || !Array.isArray(r.faces)) return undefined;
    if (!r.faces.every(f => f && typeof f.asked === 'string' && typeof f.drawn === 'string'
      && ['embedded', 'outlined', 'stand-in', 'pictured', 'live'].includes(f.how)
      && (f.why === undefined || f.why === 'no-file' || f.why === 'no-glyph')
      && Number.isSafeInteger(f.runs) && f.runs > 0)) return undefined;
    return r;
  } catch { return undefined; }
}
