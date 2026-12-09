// SPDX-License-Identifier: MPL-2.0
/**
 * The PDF accessibility checks in Verify: a list of checks and what each came to,
 * never summed into a verdict. The checks run on this device through
 * `host.pdf.accessibility` the first time the panel is opened.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { PdfAccessibilityOutcome, PdfAccessibilitySummary } from '@lolly/engine';
import { icon as glyph } from '../lib/icons.ts';
import { escape as esc } from '../utils.ts';
import { t } from '../i18n.ts';

const OUTCOME: Record<PdfAccessibilityOutcome, { label: string; cls: string; mark: string }> = {
  pass: { label: 'Passed', cls: 'ok', mark: '✓' },
  fail: { label: 'Failed', cls: 'bad', mark: '✕' },
  'not-applicable': { label: 'Not applicable', cls: 'info', mark: 'ℹ' },
  'needs-person': { label: 'Needs a person', cls: 'info', mark: 'ℹ' },
};

/** The closed panel one PDF report carries. The checks run when a person opens the panel. */
export function pdfA11yPanelHtml(fileIndex: number): string {
  return `
    <details class="valid-checks-panel valid-panel valid-panel-disclosure" data-pdf-a11y="${fileIndex}">
      <summary class="valid-panel-summary">
        <span class="valid-panel-summary-title">${glyph('checklist', { strokeWidth: 1.9 })}<span>${t('Accessibility checks')}</span></span>
        <span class="valid-panel-summary-meta" data-pdf-a11y-count></span>
        <span class="valid-disclosure-chev" aria-hidden="true">${glyph('chevronDown')}</span>
      </summary>
      <div data-pdf-a11y-body></div>
    </details>`;
}

/** The short count beside the panel's title. */
export function pdfA11yCount(summary: PdfAccessibilitySummary): string {
  return t('{pass} passed · {fail} failed', { pass: summary.counts.pass, fail: summary.counts.fail });
}

/** The counts in one sentence, each check as a row, then the statements that qualify them. */
export function pdfA11yBodyHtml(summary: PdfAccessibilitySummary): string {
  const c = summary.counts;
  const headline = t('{pass} of {total} checks passed, {fail} failed, {na} did not apply and {person} need a person.',
    { pass: c.pass, total: summary.rows.length, fail: c.fail, na: c['not-applicable'], person: c['needs-person'] });
  const rows = summary.rows.map((row, i) => {
    const outcome = OUTCOME[row.outcome] ?? OUTCOME['needs-person'];
    const more = row.more > 0 ? ` ${t('(and {n} more)', { n: row.more })}` : '';
    const problem = row.outcome === 'fail' ? ` ${esc(row.where)}: ${esc(row.notes.join(' '))}${more}` : '';
    return `
      <li class="valid-check valid-check--${outcome.cls}" style="--i:${i}" data-outcome="${esc(row.outcome)}">
        <span class="valid-check-mark" aria-hidden="true">${outcome.mark}</span>
        <span class="valid-check-text"><code>${esc(t(row.name))}</code><span>${t(outcome.label)}. ${esc(t(row.description))}${problem}</span></span>
      </li>`;
  }).join('');
  return `<p class="valid-claim-note">${headline}</p>
      <ul class="valid-checks">${rows}</ul>
      <p class="valid-claim-note">${esc(summary.statements.map((s) => t(s)).join(' '))}</p>`;
}

/** Run the checks for one panel and draw the result, or say why they could not run. */
export async function fillPdfA11y(panel: HTMLElement, host: HostV1, file: File | undefined): Promise<void> {
  const body = panel.querySelector<HTMLElement>('[data-pdf-a11y-body]');
  if (!body || panel.dataset.pdfA11yState) return;
  panel.dataset.pdfA11yState = 'busy';
  const say = (text: string): void => {
    const line = body.ownerDocument.createElement('p');
    line.className = 'valid-busy';
    line.textContent = text;
    body.replaceChildren(line);
  };
  if (!file || typeof host.pdf?.accessibility !== 'function') {
    panel.dataset.pdfA11yState = 'done';
    say(t('The accessibility checks are not available in this app.'));
    return;
  }
  say(t('Checking…'));
  try {
    const summary = await host.pdf.accessibility(new Uint8Array(await file.arrayBuffer()));
    if (!panel.isConnected) return;
    body.innerHTML = pdfA11yBodyHtml(summary);
    const count = panel.querySelector<HTMLElement>('[data-pdf-a11y-count]');
    if (count) count.textContent = pdfA11yCount(summary);
    panel.dataset.pdfA11yState = 'done';
  } catch (err) {
    panel.dataset.pdfA11yState = 'done';
    say((err as Error)?.message || t('The accessibility checks could not run on this file.'));
  }
}

/** Fill a PDF's accessibility panel the first time it opens. A toggle event does not bubble, so it is caught on the way down. */
export function wirePdfA11y(root: HTMLElement, host: HostV1, fileAt: (index: number) => File | undefined): void {
  root.addEventListener('toggle', (event) => {
    const panel = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-pdf-a11y]') : null;
    if (panel instanceof HTMLDetailsElement && panel.open && event.target === panel) void fillPdfA11y(panel, host, fileAt(Number(panel.dataset.pdfA11y)));
  }, true);
}
