// SPDX-License-Identifier: MPL-2.0
import type { InputNoticeMap } from '@lolly/engine';

export type Notice = { inputId?: string; severity: 'info' | 'warn' | 'error'; message: string };
const rank = { error: 0, warn: 1, info: 2 };

/** A restricted draft must discard the whole message for a field outside its grant. */
export function visibleNotices(input?: InputNoticeMap, allowed?: ReadonlySet<string>): Notice[] {
  const notices: Notice[] = [];
  let hidden = false;
  for (const [inputId, notice] of Object.entries(input ?? {})) {
    if (allowed && !allowed.has(inputId)) { hidden = true; continue; }
    notices.push({ inputId, severity: notice.tone === 'warning' ? 'warn' : notice.tone, message: notice.text.slice(0, 512) });
  }
  if (hidden) notices.push({ severity: 'warn', message: 'Another field needs attention. Review the draft in Lolly.' });
  notices.sort((a, b) => rank[a.severity] - rank[b.severity]);
  if (notices.length > 5) {
    const severity = notices[4]!.severity;
    notices.splice(4, notices.length - 4, { severity, message: 'Review the remaining input notices in Lolly.' });
  }
  return notices;
}

/** Old clients read warnings only. Keep the field and severity for newer clients. */
export function renderFeedback(input?: InputNoticeMap, existing: string[] = []) {
  const notices = visibleNotices(input);
  const message = (n: Notice) => n.inputId ? n.inputId + ': ' + n.message : n.message;
  const warnings = [...new Set([...notices.filter(n => n.severity !== 'info').map(message), ...existing])];
  const text = notices.map(n => (n.severity === 'warn' ? 'Warning' : n.severity === 'error' ? 'Error' : 'Note') + ': ' + message(n)).join('\n');
  return { text, metadata: { warnings, ...(notices.length ? { notices } : {}) } };
}
