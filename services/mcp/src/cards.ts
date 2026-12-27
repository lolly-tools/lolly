// SPDX-License-Identifier: MPL-2.0
/**
 * Pure `ResponseCardV1` projections for the three high-friction MCP results
 * (`lolly_resolve_intent`, `lolly_check`, `lolly_verify`, plan 448).
 * Mirrors the compact logic embedded in `ui://lolly/card.html`.
 */
import { findingLine, type VerdictFinding } from '@lolly-tools/node-shell/verdict-report';
import {
  RESPONSE_CARD_FORMAT, RESPONSE_CARD_VERSION,
  type IntentResolutionV1, type NoticeItemV1, type ResponseBlockV1, type ResponseCardV1,
} from '@lolly-tools/core';

const clip = (s: unknown, max = 240): string => {
  const txt = String(s ?? '');
  return txt.length > max ? `${txt.slice(0, max - 1)}…` : txt;
};

/** Self-contained so the sandboxed resource can include this same projection. */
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

export function cardFromResolveIntent(data: IntentResolutionV1): ResponseCardV1 {
  const { rows, gaps, defaults } = intentRows(data);
  const status = data.outcome === 'ready' ? 'complete' : data.outcome === 'partial' ? 'partial' : data.outcome === 'needs-content' || data.outcome === 'purpose-needed' || data.outcome === 'refused' ? 'blocked' : 'unknown';
  const blocks: ResponseBlockV1[] = [];
  if (rows.length) blocks.push({ type: 'facts', rows: rows.slice(0, 4).map(([id, value]) => ({ key: id, label: clip(id, 60), value: clip(value) })) });
  if (rows.length > 4) blocks.push({ type: 'facts', details: true, rows: rows.slice(4, 16).map(([id, value]) => ({ key: id, label: clip(id, 60), value: clip(value) })) });
  if (gaps.length) blocks.push({ type: 'notices', items: gaps.slice(0, 3) });
  if (gaps.length > 3 || defaults.length) blocks.push({ type: 'notices', details: true, items: [...gaps.slice(3), ...defaults].slice(0, 24) });
  return { format: RESPONSE_CARD_FORMAT, version: RESPONSE_CARD_VERSION, status, voice: clip(`Intent: ${data.outcome ?? 'unknown'}.`, 160), source: { kind: 'intent', id: 'resolve-intent' }, blocks };
}

export function cardFromCheck(data: {
  exitCode: number;
  families?: Record<string, { state?: string } | string>;
  findings?: Array<{ code?: string; severity?: string; layerId?: string; message?: string }>;
}): ResponseCardV1 {
  const findings = data.findings ?? [];
  const fams = Object.entries(data.families ?? {}).map(([k, v]) => ({ key: k, label: clip(k, 40), value: clip(typeof v === 'string' ? v : v.state ?? 'unknown') }));
  const items: NoticeItemV1[] = findings.slice(0, 24).map((f, i) => ({
    code: clip(f.code ?? `finding.${i}`, 96),
    severity: f.severity === 'error' ? 'error' : f.severity === 'warn' || f.severity === 'warning' ? 'warn' : 'info',
    message: clip(`${f.layerId ? `${f.layerId}: ` : ''}${f.message ?? ''}`),
    ...(f.layerId ? { targetId: clip(f.layerId, 128) } : {}),
  }));
  const status = data.exitCode === 0 ? 'complete' : data.exitCode === 5 ? 'partial' : data.exitCode === 4 ? 'blocked' : 'failed';
  const blocks: ResponseBlockV1[] = [];
  fams.sort((a, b) => Number(b.value === 'unavailable') - Number(a.value === 'unavailable'));
  if (fams.length) blocks.push({ type: 'facts', rows: fams.slice(0, 4) });
  if (items.length) blocks.push({ type: 'notices', items: items.slice(0, 3) });
  if (items.length > 3) blocks.push({ type: 'notices', details: true, items: items.slice(3) });
  return { format: RESPONSE_CARD_FORMAT, version: RESPONSE_CARD_VERSION, status, voice: clip(`Check exit ${data.exitCode} (${findings.length} findings).`, 160), source: { kind: 'check', id: 'lolly_check' }, blocks };
}

export function cardFromVerify(data: {
  verdict: string;
  report?: { intent?: { prompt?: string } };
  findings?: VerdictFinding[];
}): ResponseCardV1 {
  const rows: Array<{ key: string; label: string; value: string; untrustedData?: boolean; kind?: 'data-quoted' | 'badge' }> = [
    { key: 'verdict', label: 'Verdict', value: clip(data.verdict, 80), kind: 'badge' },
  ];
  const prompt = data.report?.intent?.prompt;
  if (typeof prompt === 'string' && prompt) rows.push({ key: 'prompt', label: 'Recorded prompt (data)', value: clip(prompt, 900), kind: 'data-quoted', untrustedData: true });
  const items: NoticeItemV1[] = (data.findings ?? []).slice(0, 24).map((f, i) => ({
    code: clip(f.id ?? `verify.${i}`, 96),
    severity: f.tone === 'bad' ? 'error' : f.tone === 'warn' ? 'warn' : 'info',
    message: clip(findingLine(f)),
  }));
  const blocks: ResponseBlockV1[] = [{ type: 'facts', rows }];
  if (items.length) blocks.push({ type: 'notices', items: items.slice(0, 3) });
  if (items.length > 3) blocks.push({ type: 'notices', details: true, items: items.slice(3) });
  return { format: RESPONSE_CARD_FORMAT, version: RESPONSE_CARD_VERSION, status: 'complete', voice: clip(`Verify: ${data.verdict}.`, 160), source: { kind: 'verify', id: 'lolly_verify' }, blocks };
}
