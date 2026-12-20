// SPDX-License-Identifier: MPL-2.0
/** Group repeated preflight warnings by stable row identity before the render confirmation. */
import type { Finding } from '@lolly/engine';
import type { BatchPlan } from './batch.ts';
import { mountModal } from '../components/modal.ts';
import { escape as escapeHtml } from '../utils.ts';
import { t } from '../i18n.ts';

export function repeatedIssues(findings: BatchPlan<Finding>['findings']) {
  const groups = new Map<string, Map<string, string>>();
  for (const { rowIndex, uid, items } of findings) {
    if (rowIndex < 0 || !uid) continue;
    for (const item of items) {
      if (item.severity !== 'warn' && !item.needs) continue;
      const rule = item.needs ? t('Not checked') : item.id;
      const rows = groups.get(rule) ?? new Map<string, string>();
      rows.set(uid, item.needs ? [rows.get(uid), item.id + ' · ' + item.message].filter(Boolean).join(' · ') : item.message);
      groups.set(rule, rows);
    }
  }
  return [...groups].filter(([, rows]) => rows.size > 1);
}

type Row = { uid: string; dpi?: number };
const disabled = new WeakSet<Row[]>();
export async function reviewRows(plan: BatchPlan<Finding>, rows: Row[], defaultDpi: number,
  edit: () => void, changed: () => void, allowDpi: boolean) {
  const groups = repeatedIssues(plan.findings);
  if (!groups.length) return true;
  const dpi = groups.find(([rule]) => rule === 'print.effective-dpi')?.[1];
  const offset = new Set(plan.findings.filter(({ items }) => items.some(item =>
    item.id === 'print.effective-dpi' && item.severity === 'warn' && !item.needs && item.evidence?.intent === 'offset'))
    .map(f => f.uid));
  const targets = allowDpi ? rows.filter(r => dpi?.has(r.uid) && offset.has(r.uid) && (r.dpi ?? defaultDpi) < 300) : [];
  const sample = targets[0];
  const original = targets.map(row => row.dpi);
  const numbers = new Map(rows.map((r, i) => [r.uid, i + 1]));
  const choice = await new Promise<string | undefined>(resolve => {
    const modal = mountModal<string>(`<div style="padding:1rem;max-height:80dvh;overflow:auto;overflow-wrap:anywhere">
      <h2>${escapeHtml(t('Repeated production issues'))}</h2>
      ${groups.map(([rule, items]) => `<details><summary>${escapeHtml(rule)} · ${items.size}</summary>${[...items].map(([uid, message]) => {
        const number = numbers.get(uid.split('#')[0]!);
        return '<p>' + escapeHtml(number ? t('Row') + ' ' + number + ' · ' : '') + escapeHtml(message) + '</p>';
      }).join('')}</details>`).join('')}
      ${sample ? `<label><input type="checkbox" data-disable ${disabled.has(rows) ? 'checked' : ''}> ${escapeHtml(t('Disable fix'))}</label>
      <details data-preview><summary>${escapeHtml(t('Preview DPI change'))}</summary>
      <p>${escapeHtml(dpi?.get(sample.uid))}</p><p>${escapeHtml(sample.dpi ?? defaultDpi)} → 300 DPI · ${targets.length} ${escapeHtml(t('rows. Larger files may take longer. Undo in the grid.'))}</p>
      <button type="button" class="btn" data-apply>${escapeHtml(t('Apply and recheck'))}</button></details>` : ''}
      <button type="button" class="btn" data-back>${escapeHtml(t('Back to grid'))}</button>
      <button type="button" class="btn" data-continue>${escapeHtml(t('Continue unchanged'))}</button></div>`,
      { className: 'modal', animateEntrance: false, ariaLabel: t('Batch checks'), onClose: resolve });
    const toggle = modal.el.querySelector<HTMLInputElement>('[data-disable]');
    if (toggle) {
      const sync = () => {
        if (toggle.checked) disabled.add(rows);
        else disabled.delete(rows);
        modal.el.querySelector<HTMLElement>('[data-preview]')!.hidden = toggle.checked;
        modal.el.querySelector<HTMLButtonElement>('[data-apply]')!.disabled = toggle.checked;
      };
      toggle.onchange = sync;
      sync();
    }
    for (const key of ['back', 'apply', 'continue']) {
      modal.el.querySelector('[data-' + key + ']')?.addEventListener('click', () => modal.close(key));
    }
  });
  if (choice === 'apply' && targets.length) {
    const current = new Set(rows);
    if (targets.some((row, i) => !current.has(row) || row.dpi !== original[i])) return false;
    edit();
    for (const row of targets) row.dpi = 300;
    changed();
  }
  return choice === 'continue';
}
