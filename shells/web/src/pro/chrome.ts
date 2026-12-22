// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { backPillHtml } from '../components/back-pill.ts';
import { helpTip } from '../components/help-tip.ts';
import { langFabHtml } from '../components/lang-menu.ts';
import { mountWorkspacePill } from '../components/workspace-pill.ts';
import { icon } from '../lib/icons.ts';
import { escapeHtml as esc } from '../lib/util/escape.ts';
import { t } from '../i18n.ts';
import { formatTriggerHtml } from '../components/export-format-picker.ts';
import { fmtLabel } from '../lib/export-format-info.ts';

export function batchChrome(state: { format: string; unit: string; dpi: number }, formats: string[], units: string[]): string {
  const options = (values: string[], current: string) => values.map(value => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(value === 'pdf-cmyk' ? 'Print PDF' : value.toUpperCase())}</option>`).join('');
  const tip = helpTip(
    t('Click a focused cell or press Enter to edit, Enter moves down a row, Cmd/Ctrl+D fills down, Cmd/Ctrl+Z undoes, and paste TSV or CSV from any spreadsheet.'),
  );
  const isPx = state.unit === 'px';
  const views = [['sheet', t('Table')], ['matrix', t('Matrix')], ['calendar', t('Calendar')], ['exceptions', t('Exceptions')]] as const;
  return `<div class="pro-wrap" data-has-rows="false">
    <header class="pro-header">
      ${backPillHtml({ class: 'btn btn--labelled pro-back', iconOnly: true })}
      <div class="pro-heading help-tip-host">
        <div class="pro-heading-row"><h1>${t('Batch')}</h1>${tip.button}</div>
        ${tip.pop}
      </div>
      <div class="pro-lens-cluster">
        <div class="pro-lens-bar" role="group" aria-label="${t('Batch view')}">
          ${views.slice(0, 3).map(([id, label]) => `<button type="button" class="btn btn--ghost btn--sm" data-pro-lens="${id}" aria-pressed="${id === 'sheet'}">${esc(label)}</button>`).join('')}
        </div>
        <button type="button" class="btn btn--ghost btn--sm pro-exceptions-chip" data-pro-lens="exceptions" aria-pressed="false">
          <span>${t('Exceptions')}</span>
          <span class="pro-pill-badge pro-pill-badge--warn" data-pro-exceptions-count hidden></span>
        </button>
      </div>
      <select class="pro-view-select field-select field-select--auto" aria-label="${t('Batch view')}">
        ${views.map(([id, label]) => `<option value="${id}">${esc(label)}</option>`).join('')}
      </select>
      <span class="pro-header-spacer"></span>
      <button type="button" class="btn btn--labelled btn--sm" id="pro-sessions" aria-label="${t('Sessions')}" title="${t('Sessions')}">${icon('folder')} <span>${t('Sessions')}</span></button>
      ${langFabHtml()}
      <div class="pro-toolbar" role="group" aria-label="${t('Export settings')}">
        <button type="button" class="btn btn--labelled pro-hamburger" id="pro-menu" aria-label="${t('Export settings')}" title="${t('Export settings')}" aria-expanded="false" aria-controls="pro-toolbar-group">${icon('sliders')} <span>${t('Export settings')}</span></button>
        <div class="pro-toolbar-group" id="pro-toolbar-group">
          <label class="pro-format pro-zip" title="${t('Name for the downloaded .zip')}">
            <span>${t('File name')}</span>
            <input type="text" id="pro-zip-name" class="field-input field-input--sm" placeholder="lolly-batch" autocomplete="off" spellcheck="false" aria-label="${t('Name for the downloaded .zip')}">
            <span class="pro-zip-ext" aria-hidden="true">.zip</span>
          </label>
          <div class="pro-format pro-format-picker" id="pro-format-field"><span>${t('Default format')}</span>
            <select id="pro-format" hidden aria-hidden="true" tabindex="-1">${options(formats, state.format)}</select>
            ${formatTriggerHtml(state.format, fmtLabel)}
          </div>
          <label class="pro-format" id="pro-unit-field">${t('Unit')}
            <select id="pro-unit" class="field-select field-select--auto field-select--sm" aria-label="${t('Units for the Width & Height columns')}">${units.map(u => `<option value="${u}"${u === state.unit ? ' selected' : ''}>${u}</option>`).join('')}</select>
          </label>
          <label class="pro-format pro-dpi-field" id="pro-dpi-field"${isPx ? ' hidden' : ''}>DPI
            <input type="number" id="pro-dpi" class="field-input field-input--auto field-input--sm" aria-label="${t('Raster resolution in DPI')}" min="36" max="1200" step="1" value="${state.dpi}"${isPx ? ' disabled' : ''}>
          </label>
          <button type="button" class="btn btn--labelled btn--sm" id="pro-print" hidden aria-expanded="false">${icon('crop')} ${t('Print settings')}</button>
          <button type="button" class="btn btn--sm btn--ghost" data-export-csv>${t('Export CSV')}</button>
          <button type="button" class="btn btn--sm btn--ghost" id="pro-tosheet">${t('Print sheet')}</button>
        </div>
        <button type="button" class="btn btn--primary btn--labelled" id="pro-render">${t('Render')}</button>
      </div>
    </header>
    <div class="pro-sheet-toolbar">
      <div class="pro-action-slot">
        <div class="pro-table-tools" aria-label="${t('Batch actions')}">
          <button type="button" class="btn btn--sm btn--ghost" data-import-csv>${t('Import CSV')}</button>
          <div class="pro-add-split" role="group" aria-label="${t('Add rows')}">
            <button type="button" class="btn btn--sm btn--labelled" id="pro-add-row" data-toolbar-add>${icon('plus')} ${t('Add row')}</button>
            <button type="button" class="btn btn--sm btn--ghost" data-toolbar-add-many="10" title="${t('Append 10 rows')}">${t('+10')}</button>
          </div>
          <input type="file" id="pro-csv-file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" hidden>
          <input type="file" id="pro-bom-file" accept=".json,application/json" hidden>
        </div>
        <div class="pro-selection-bar" data-row-actions aria-label="${t('Row selection')}">
          <span data-selection-count role="status" aria-live="polite"></span>
          <button type="button" class="btn btn--sm pro-row-menu" popovertarget="pro-selected-actions" aria-label="${t('Selected rows')}"><span></span> ${icon('chevronDown')}</button>
          <span data-selection-hint class="pro-selection-hint">${t('Drag cells to copy a range.')}</span>
          <div data-cell-actions hidden><span data-cell-count role="status"></span><button type="button" class="btn btn--sm btn--labelled" data-copy-cells>${icon('clipboard')} ${t('Copy cells')}</button><button type="button" class="btn btn--sm btn--ghost" data-clear-cells>${t('Clear cell selection')}</button><span class="pro-cell-hint">${t('Drag or Shift-click cells. Click focused cell or press Enter to edit.')}</span></div>
          <div data-selected-actions id="pro-selected-actions" hidden>
            <button type="button" class="btn btn--sm btn--labelled" data-action="open-selected-multi">${icon('layers')} ${t('Edit side by side')}</button>
            <button type="button" class="btn btn--sm" data-bulk-template>${t('Change template…')}</button>
            <select class="field-select field-select--auto field-select--sm" data-bulk-format aria-label="${t('Set format for selected rows')}">
              <option value="">${t('Set format…')}</option>
              <option value="auto">${t('Auto (default)')}</option>
              <option value="png">PNG</option>
              <option value="svg">SVG</option>
              <option value="pdf">PDF</option>
              <option value="webp">WebP</option>
            </select>
            <select class="field-select field-select--auto field-select--sm" data-edit-selected aria-label="${t('Edit input in selected rows')}"></select>
            <button type="button" class="btn btn--sm btn--labelled" data-translate-rows>${icon('globe')} ${t('Translate')}</button>
            <button type="button" class="btn btn--sm btn--labelled" data-duplicate-rows title="${t('Duplicate')}">${icon('duplicate')} <span class="pro-sel-label">${t('Duplicate')}</span></button>
            <button type="button" class="btn btn--sm btn--danger btn--labelled" data-remove-rows title="${t('Remove')}">${icon('trash')} <span class="pro-sel-label">${t('Remove')}</span></button>
            <button type="button" class="btn btn--sm btn--ghost btn--labelled" data-clear-selection title="${t('Clear selection')}">${icon('close')} <span class="pro-sel-label">${t('Clear selection')}</span></button>
            <button type="button" class="btn btn--sm btn--ghost" data-select-every-row hidden></button>
          </div>
          <button type="button" class="btn btn--sm" data-undo-remove hidden></button>
        </div>
      </div>
      <button type="button" class="btn btn--labelled" popovertarget="pro-more-actions">${t('More actions')}</button>
      <div popover="auto" id="pro-more-actions" class="pro-more-actions">
        <button type="button" class="btn btn--sm btn--ghost" id="pro-recording">${t('Start from a recording')}</button>
        <button type="button" class="btn btn--sm btn--ghost" id="pro-import-bom" title="${t('Campaign plan (BOM) - expand channels, sizes, and locales')}">${t('Campaign plan (BOM)')}</button>
        <button type="button" class="btn btn--sm btn--ghost" id="pro-connect-source" aria-expanded="false" aria-controls="pro-source-host">${t('Connect sheet')}</button>
        <button type="button" class="btn btn--sm btn--ghost" id="pro-common-inputs">${t('Shared inputs')}</button>
        <button type="button" class="btn btn--sm btn--ghost" id="pro-event-kit">${t('Event kit')}</button>
        <div class="pro-zoom" data-pro-zoom></div>
        <button type="button" class="btn btn--sm btn--ghost" data-add-blank>${t('Add 10 blank rows')}</button>
      </div>
    </div>
    <section id="pro-kit-host" aria-label="${t('Event kit')}" hidden></section>
    <section id="pro-source-host" class="pro-source-host" aria-label="${t('Connect source')}" hidden></section>
    <section id="pro-lens-host" class="pro-lens-host" aria-live="polite" hidden></section>
    <div id="pro-grid-host"></div>
    <details class="pro-results" open><summary>${t('Batch activity')}</summary><div class="pro-progress" id="pro-progress" hidden></div></details>
  </div>`;
}

/**
 * The Sizes choice beside Unit and DPI (plan 377): `One size` (each row's own size,
 * as before) and then each size set the design system states, by its label. Added to
 * the toolbar only when there is at least one set, so a system without sizes keeps the
 * toolbar it had; on a phone it sits in the collapsed Export settings menu with the rest.
 * Built as elements, so a set's label is text and never markup.
 */
export function batchSizesField(doc: Document, sets: ReadonlyArray<{ id: string; label: string }>, current: string): HTMLLabelElement {
  const field = doc.createElement('label');
  field.className = 'pro-format';
  field.id = 'pro-sizes-field';
  const select = doc.createElement('select');
  select.id = 'pro-sizes';
  select.className = 'field-select field-select--auto field-select--sm';
  select.setAttribute('aria-label', t('Sizes'));
  for (const [value, label] of [['', t('One size')], ...sets.map(set => [set.id, set.label])] as Array<[string, string]>) {
    const option = doc.createElement('option');
    option.value = value;
    option.textContent = label;
    option.selected = value === current;
    select.append(option);
  }
  field.append(t('Sizes'), select);
  return field;
}

export function syncProHasRows(root: HTMLElement | null | undefined, rows: ReadonlyArray<{ toolId?: string }>): boolean {
  const hasRows = rows.some(r => Boolean(r.toolId));
  const wrap = root?.classList.contains('pro-wrap') ? root : root?.querySelector<HTMLElement>('.pro-wrap');
  wrap?.setAttribute('data-has-rows', String(hasRows));
  return hasRows;
}

export function mountBatchHeaderExtras(viewEl: HTMLElement, host: Pick<HostV1, 'log'>): () => void {
  const header = viewEl.querySelector<HTMLElement>('.pro-header');
  const pill = mountWorkspacePill(header, host, { beforeSelector: '.lang-fab' });
  return () => pill?.destroy();
}
