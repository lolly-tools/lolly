// SPDX-License-Identifier: MPL-2.0
/**
 * The `ResponseCardV1` projection for `lolly_resolve_intent`, `lolly_check` and
 * `lolly_verify`. `ui://lolly/card.html` embeds the source text of these functions, so
 * the tests and the shipped card run the same code. Each must stay self-contained:
 * no imported value, module constant or other function by name.
 */
import { findingLine, type VerdictFinding } from '@lolly-tools/node-shell/verdict-report';
import type {
  CheckReportV1, FactRowV1, IntentResolutionV1, NoticeItemV1, ResponseBlockV1, ResponseCardSourceKind, ResponseCardStatus, ResponseCardV1,
} from '@lolly-tools/core';

/** What each surface got, still needs and fills with a sample. The text answer reads this too. */
export function intentRows(data: Pick<IntentResolutionV1, 'surfaces' | 'purposeNeeded'>) {
  const gaps: NoticeItemV1[] = [];
  const defaults: NoticeItemV1[] = [];
  const rows: [string, string][] = [];
  if (data.purposeNeeded) gaps.push({ code: data.purposeNeeded.code, severity: 'warn', message: data.purposeNeeded.message });
  for (const { surface, chosen, status, refusal } of data.surfaces) {
    const id = surface.id;
    rows.push([id, chosen?.toolId ?? status]);
    if (!chosen) {
      if (refusal) gaps.push({ code: refusal.code, severity: 'warn', message: id + ': ' + refusal.message });
      continue;
    }
    for (const gap of chosen.gaps) {
      const target = gap.input ?? gap.role;
      const label = target && !gap.message.includes(target) ? target + ': ' : '';
      gaps.push({ code: gap.code, severity: 'warn', message: id + ': ' + label + gap.message });
    }
    for (const input of chosen.defaultsInUse) {
      defaults.push({ code: 'default', severity: 'info', message: id + ': default ' + input });
    }
  }
  return { rows, gaps, defaults };
}

export interface VerifyCardData {
  verdict: string;
  report?: { intent?: { prompt?: string } };
  findings: VerdictFinding[];
}
export type ResultCardData = IntentResolutionV1 | CheckReportV1 | VerifyCardData;

/** Null for a result that has no card. `deps` carries the two shared functions by value. */
export function projectCard(data: ResultCardData, deps: { findingLine: typeof findingLine; intentRows: typeof intentRows }): ResponseCardV1 | null {
  const clip = (s: unknown, max = 240): string => {
    const text = String(s ?? '');
    return text.length > max ? text.slice(0, max - 1) + '\u2026' : text;
  };
  const blocks: ResponseBlockV1[] = [];
  const card = (kind: ResponseCardSourceKind, id: string, status: ResponseCardStatus, voice: string): ResponseCardV1 =>
    ({ format: 'lolly-response-card', version: 1, status, voice: clip(voice, 160), source: { kind, id }, blocks });
  // A list too long for the card says how many it leaves out.
  const facts = (rows: FactRowV1[], details = false) => {
    if (!rows.length) return;
    const shown = rows.length > 12 ? [...rows.slice(0, 11), { key: 'more', label: 'More', value: rows.length - 11 + ' in the full result' }] : rows;
    blocks.push({ type: 'facts', ...(details ? { details } : {}), rows: shown });
  };
  const notices = (items: NoticeItemV1[], details = false) => {
    if (!items.length) return;
    const shown: NoticeItemV1[] = items.length > 24 ? [...items.slice(0, 23), { code: 'more', severity: 'info', message: items.length - 23 + ' more in the full result' }] : items;
    blocks.push({ type: 'notices', ...(details ? { details } : {}), items: shown });
  };

  if ('surfaces' in data) {
    const { rows, gaps, defaults } = deps.intentRows(data);
    const list = rows.map(([id, value]) => ({ key: id, label: clip(id, 60), value: clip(value) }));
    const clipped = (items: NoticeItemV1[]) => items.map(n => ({ ...n, message: clip(n.message) }));
    facts(list.slice(0, 4));
    notices(clipped(gaps.slice(0, 3)));
    facts(list.slice(4), true);
    notices(clipped([...gaps.slice(3), ...defaults]), true);
    const status = data.outcome === 'ready' ? 'complete' : data.outcome === 'partial' ? 'partial' : 'blocked';
    const voice = data.outcome === 'ready' ? 'Ready to make'
      : data.outcome === 'partial' ? 'Some sizes are ready'
        : data.outcome === 'needs-content' ? 'Needs more content'
          : data.outcome === 'purpose-needed' ? 'Needs a purpose' : 'Cannot be made as asked';
    return card('intent', 'resolve-intent', status, voice);
  }

  if ('exitCode' in data) {
    const names = { structure: 'Structure', render: 'Rendering', brand: 'Brand', verify: 'Layout', fidelity: 'Match to source' };
    const families = (Object.keys(names) as (keyof typeof names)[]).map(key => ({ key, label: names[key], ...data.families[key] }));
    // Fidelity is skipped whenever no source is given, which is most checks.
    const missed = families.filter(f => f.state !== 'ran' && !(f.key === 'fidelity' && f.state === 'skipped'));
    const rank = { error: 0, warn: 1, info: 2 };
    const items = [...data.findings].sort((a, b) => rank[a.severity] - rank[b.severity])
      .map(f => ({ code: clip(f.code, 96), severity: f.severity, message: clip(f.message), ...(f.layerId ? { targetId: clip(f.layerId, 128) } : {}) }));
    const visible = items.filter(f => f.severity !== 'info').slice(0, 3);
    notices(visible);
    facts(missed.slice(0, 4).map(f => ({ key: f.key, label: f.label, value: f.state === 'skipped' ? 'Not checked' : f.state === 'failed' ? 'Check failed' : 'Could not be checked' })));
    notices(items.slice(visible.length), true);
    facts(missed.map(f => ({ key: f.key, label: f.label, value: clip(f.reason) })), true);
    const { error, warn } = data.summary;
    const counts = [error ? error + (error === 1 ? ' error' : ' errors') : '', warn ? warn + ' to review' : ''].filter(Boolean).join(', ');
    return card('check', 'lolly_check',
      data.outcome === 'clean' ? (missed.length ? 'partial' : 'complete') : data.outcome === 'review' ? 'partial' : data.outcome === 'refused' ? 'blocked' : 'failed',
      data.outcome === 'failed' ? 'The check did not finish' + (counts ? '. ' + counts : '') : counts || (missed.length ? 'No problems found in what was checked' : 'No problems found'));
  }

  if ('verdict' in data && Array.isArray(data.findings)) {
    const alert = (f: VerdictFinding) => f.tone === 'bad' || f.tone === 'warn';
    const credential = data.findings.find(f => f.id === 'credential');
    const alerts: NoticeItemV1[] = data.findings.filter(alert).map(f => ({
      code: clip(f.id, 96), severity: f.tone === 'bad' ? 'error' : 'warn',
      message: clip(f === credential ? f.detail : deps.findingLine(f) + '. ' + f.detail),
    }));
    notices(alerts.slice(0, 3));
    const rest = data.findings.filter(f => f !== credential && !alert(f))
      .map(f => ({ key: f.id, label: f.label, value: clip(f.word + (f.strengthLabel ? ' (' + f.strengthLabel + ')' : '')) }));
    facts(rest.slice(0, 4));
    notices(alerts.slice(3), true);
    const prompt = data.report?.intent?.prompt;
    facts([...rest.slice(4), ...(prompt ? [{ key: 'prompt', label: 'Recorded prompt', value: clip(prompt, 900), kind: 'data-quoted' as const, untrustedData: true }] : [])], true);
    return card('verify', 'lolly_verify', credential?.tone === 'bad' ? 'failed' : 'complete', credential ? credential.word : 'Checked');
  }
  return null;
}

export const resultCard = (data: ResultCardData): ResponseCardV1 | null => projectCard(data, { findingLine, intentRows });
