// SPDX-License-Identifier: MPL-2.0
/**
 * Factory lenses for Pro / Batch mode (`Sheet | Matrix | Exceptions | Calendar`),
 * plus Campaign BOM import and RFC-5545 `.ics` schedule export.
 *
 * Built strictly with DOM elements (`createElement` / `textContent` / `replaceChildren`)
 * so zero untrusted markup ever reaches the page.
 */

import './factory-lenses.css';
import {
  checkScheduleWindows,
  expandCampaignBom,
  formatCampaignIcs,
  type CampaignIcsEntry,
  type ExpandedCampaignBomPlan,
  type Finding,
} from '@lolly/engine';
import { parseCampaignBomV1, type ScheduleEnvelopeV1 } from '@lolly-tools/core/campaign-bom-v1';
import type { ResolvedSizeSetV1 } from '@lolly-tools/core/size-sets-v1';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { t } from '../i18n.ts';
import type { CommentThread } from '@lolly-tools/core/canvas-review-v1';
import { isTauriMobileShell } from '../lib/native-shell.ts';
import { openUnifiedThreadsDrawer } from '../lib/workspace-social.ts';
import { planBatch } from './batch.ts';
import { createBatchRowCheck, type BatchRunSettings } from './preflight-rows.ts';
import { mountTabularConnectorPanel, type TabularConnectorController } from './tabular-connector.ts';
import { saveBlob } from './zip.ts';

export type BatchLensId = 'sheet' | 'matrix' | 'exceptions' | 'calendar';
export type MatrixAxisField = 'tool' | 'format' | 'size' | 'locale' | 'channel';

export const MATRIX_AXIS_FIELDS: readonly MatrixAxisField[] = ['tool', 'channel', 'locale', 'size', 'format'];

export interface LensRowShape {
  uid: string;
  toolId: string;
  manifest: ToolManifest | null;
  values: Record<string, unknown>;
  format?: string;
  unit?: string;
  dpi?: number;
  outWidth?: number;
  outHeight?: number;
  filename?: string;
  profile?: string;
  bleed?: string;
  marks?: string;
}

export interface RowMetaSummary {
  rowIndex: number;
  uid: string;
  title: string;
  tool: string;
  format: string;
  size: string;
  locale: string;
  channel: string;
  publishAt?: string;
  embargoUntil?: string;
  expiresAt?: string;
  utmUrl?: string;
}

export interface MatrixPivotCell {
  rowKey: string;
  colKey: string;
  rows: RowMetaSummary[];
}

export interface MatrixPivotTable {
  rowAxis: MatrixAxisField;
  colAxis: MatrixAxisField;
  rowKeys: string[];
  colKeys: string[];
  cells: Map<string, MatrixPivotCell>;
}

export interface RowExceptionIssue {
  code: string;
  tone: 'error' | 'warn';
  message: string;
}

export interface RowExceptionEntry {
  meta: RowMetaSummary;
  issues: RowExceptionIssue[];
}

export interface CalendarScheduledItem {
  meta: RowMetaSummary;
  dateBucket: string;
  issues: RowExceptionIssue[];
}

export interface CalendarGroup {
  dateBucket: string;
  items: CalendarScheduledItem[];
}

const ISO_PREFIX_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

function cleanIsoDate(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return ISO_PREFIX_RE.test(trimmed) ? trimmed : undefined;
}

function firstNonEmptyString(values: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const k of keys) {
    const v = values[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return undefined;
}

export function extractRowMeta(
  row: LensRowShape,
  rowIndex: number,
  defaults: { format: string; unit: string },
): RowMetaSummary {
  const vals = row.values ?? {};
  const tool = row.toolId || '(unassigned)';
  const format = (row.format || defaults.format || row.manifest?.render?.formats?.[0] || 'svg').toLowerCase();
  const unit = row.unit || defaults.unit || 'px';
  const w = row.outWidth ?? row.manifest?.render?.width;
  const h = row.outHeight ?? row.manifest?.render?.height;
  const size = w && h ? `${w}x${h} ${unit}` : 'auto';
  const locale = firstNonEmptyString(vals, ['locale', 'lang', 'language']) ?? 'default';
  const channel = firstNonEmptyString(vals, ['channel', 'surface', 'platform']) ?? 'general';
  const title = firstNonEmptyString(vals, ['headline', 'title', 'name', 'subject', 'label'])
    ?? row.filename
    ?? (row.toolId ? `${row.toolId} #${rowIndex + 1}` : `Row ${rowIndex + 1}`);
  const publishAt = cleanIsoDate(vals.publishAt ?? vals.scheduleDate ?? vals.date);
  const embargoUntil = cleanIsoDate(vals.embargoUntil);
  const expiresAt = cleanIsoDate(vals.expiresAt);
  const utmCandidate = firstNonEmptyString(vals, ['utmUrl', 'ctaUrl', 'url']);
  const utmUrl = utmCandidate && /^https?:\/\//i.test(utmCandidate) ? utmCandidate : undefined;

  return {
    rowIndex,
    uid: row.uid,
    title,
    tool,
    format,
    size,
    locale,
    channel,
    ...(publishAt ? { publishAt } : {}),
    ...(embargoUntil ? { embargoUntil } : {}),
    ...(expiresAt ? { expiresAt } : {}),
    ...(utmUrl ? { utmUrl } : {}),
  };
}

export function buildMatrixPivot(
  rows: readonly LensRowShape[],
  rowAxis: MatrixAxisField,
  colAxis: MatrixAxisField,
  defaults: { format: string; unit: string },
): MatrixPivotTable {
  const activeRows = rows.filter((r) => Boolean(r.toolId));
  const rowSet = new Set<string>();
  const colSet = new Set<string>();
  const cells = new Map<string, MatrixPivotCell>();

  activeRows.forEach((row, idx) => {
    const meta = extractRowMeta(row, idx, defaults);
    const rk = meta[rowAxis];
    const ck = meta[colAxis];
    rowSet.add(rk);
    colSet.add(ck);
    const key = `${rk}\u0000${ck}`;
    const existing = cells.get(key);
    if (existing) existing.rows.push(meta);
    else cells.set(key, { rowKey: rk, colKey: ck, rows: [meta] });
  });

  return {
    rowAxis,
    colAxis,
    rowKeys: [...rowSet].sort(),
    colKeys: [...colSet].sort(),
    cells,
  };
}

function scheduleIssuesForMeta(meta: RowMetaSummary, values: Record<string, unknown>): RowExceptionIssue[] {
  if (!meta.publishAt) return [];
  const schedule: ScheduleEnvelopeV1 = {
    publishAt: meta.publishAt,
    ...(meta.embargoUntil ? { embargoUntil: meta.embargoUntil } : {}),
    ...(meta.expiresAt ? { expiresAt: meta.expiresAt } : {}),
    ...(meta.channel !== 'general' ? { channel: meta.channel } : {}),
  };
  const { findings } = checkScheduleWindows(
    {
      cellCoordinate: meta.uid,
      schedule,
      values,
      fieldContext: values,
    },
    [],
  );
  return findings.map((f) => ({ code: f.code, tone: f.tone, message: f.message }));
}

export async function collectRowExceptions(
  rows: readonly LensRowShape[],
  host: HostV1,
  runSettings: BatchRunSettings & { format: string; unit: string },
): Promise<{ entries: RowExceptionEntry[]; cleanCount: number; totalActive: number }> {
  const activeIndices = rows
    .map((r, i) => (r.toolId ? i : -1))
    .filter((i) => i >= 0);
  if (activeIndices.length === 0) {
    return { entries: [], cleanCount: 0, totalActive: 0 };
  }

  const { check } = await createBatchRowCheck(rows as never[], host, runSettings);
  const plan = await planBatch<Finding>(rows as never[], { check });
  const preflightByIndex = new Map<number, Finding[]>();
  for (const group of plan.findings) {
    for (const f of group.items) {
      const srcIdx = f.rowIndex ?? -1;
      if (srcIdx < 0) continue;
      const list = preflightByIndex.get(srcIdx);
      if (list) list.push(f);
      else preflightByIndex.set(srcIdx, [f]);
    }
  }

  const entries: RowExceptionEntry[] = [];
  let cleanCount = 0;

  for (const idx of activeIndices) {
    const row = rows[idx]!;
    const meta = extractRowMeta(row, idx, runSettings);
    const issues: RowExceptionIssue[] = [];
    for (const f of preflightByIndex.get(idx) ?? []) {
      if (f.severity === 'error' || f.severity === 'warn') {
        issues.push({
          code: f.id,
          tone: f.severity,
          message: f.message,
        });
      }
    }
    issues.push(...scheduleIssuesForMeta(meta, row.values ?? {}));
    if (issues.length > 0) entries.push({ meta, issues });
    else cleanCount++;
  }

  return { entries, cleanCount, totalActive: activeIndices.length };
}

export function buildCalendarGroups(
  rows: readonly LensRowShape[],
  defaults: { format: string; unit: string },
): { groups: CalendarGroup[]; icsEntries: CampaignIcsEntry[]; unscheduledCount: number } {
  const scheduled: CalendarScheduledItem[] = [];
  let unscheduledCount = 0;

  rows.forEach((row, idx) => {
    if (!row.toolId) return;
    const meta = extractRowMeta(row, idx, defaults);
    if (!meta.publishAt) {
      unscheduledCount++;
      return;
    }
    scheduled.push({
      meta,
      dateBucket: meta.publishAt.slice(0, 10),
      issues: scheduleIssuesForMeta(meta, row.values ?? {}),
    });
  });

  scheduled.sort((a, b) => (a.meta.publishAt ?? '').localeCompare(b.meta.publishAt ?? ''));

  const groupMap = new Map<string, CalendarScheduledItem[]>();
  const icsEntries: CampaignIcsEntry[] = [];
  for (const item of scheduled) {
    const list = groupMap.get(item.dateBucket);
    if (list) list.push(item);
    else groupMap.set(item.dateBucket, [item]);

    icsEntries.push({
      uid: `batch-${item.meta.uid}`,
      title: `${item.meta.title} (${item.meta.tool})`,
      publishAt: item.meta.publishAt!,
      ...(item.meta.channel !== 'general' ? { channel: item.meta.channel } : {}),
      ...(item.meta.locale !== 'default' ? { locale: item.meta.locale } : {}),
      description: `${item.meta.format.toUpperCase()} · ${item.meta.size}`,
      ...(item.meta.utmUrl ? { url: item.meta.utmUrl } : {}),
    });
  }

  const groups: CalendarGroup[] = [...groupMap.entries()].map(([dateBucket, items]) => ({
    dateBucket,
    items,
  }));
  return { groups, icsEntries, unscheduledCount };
}

export async function bomPlanToGridRows<R extends LensRowShape>(
  plan: ExpandedCampaignBomPlan,
  deps: {
    newRow(): R;
    loadManifest(toolId: string): Promise<ToolManifest | null>;
  },
): Promise<R[]> {
  const out: R[] = [];
  for (const cell of plan.cells) {
    const row = deps.newRow();
    row.toolId = cell.toolId;
    row.manifest = await deps.loadManifest(cell.toolId);
    row.format = cell.format;
    row.filename = cell.filenameStem;
    if (cell.width !== undefined) row.outWidth = cell.width;
    if (cell.height !== undefined) row.outHeight = cell.height;
    if (cell.unit) row.unit = cell.unit;
    if (cell.dpi !== undefined) row.dpi = cell.dpi;
    row.values = {
      ...structuredClone(cell.values),
      ...(cell.locale ? { locale: cell.locale } : {}),
      ...(cell.channel ? { channel: cell.channel } : {}),
      ...(cell.utmUrl ? { utmUrl: cell.utmUrl } : {}),
      ...(cell.schedule?.publishAt ? { publishAt: cell.schedule.publishAt } : {}),
      ...(cell.schedule?.embargoUntil ? { embargoUntil: cell.schedule.embargoUntil } : {}),
      ...(cell.schedule?.expiresAt ? { expiresAt: cell.schedule.expiresAt } : {}),
    };
    out.push(row);
  }
  return out;
}

export interface FactoryLensesController {
  refresh(): void;
  setLens(lens: BatchLensId): void;
  getLens(): BatchLensId;
  connector: TabularConnectorController;
  dispose(): void;
}

export function mountFactoryLenses<R extends LensRowShape>(
  root: HTMLElement,
  host: HostV1,
  state: {
    rows: R[];
    format: string;
    unit: string;
    dpi: number;
    profile: string;
    bleed: string;
    marks: string;
    zipName: string;
    running: boolean;
  },
  deps: {
    newRow(): R;
    loadManifest(toolId: string): Promise<ToolManifest | null>;
    getSizeSets(): readonly ResolvedSizeSetV1[];
    onRowsReplaced(): void;
    onFocusRow(uid: string): void;
    onStatusMessage(msg: string, isError?: boolean): void;
    connectorFetch?: typeof fetch;
  },
): FactoryLensesController {
  const doc = root.ownerDocument;
  const lensHost = root.querySelector<HTMLElement>('#pro-lens-host');
  const gridHost = root.querySelector<HTMLElement>('#pro-grid-host');
  const selectionBar = root.querySelector<HTMLElement>('.pro-selection-bar');
  const lensButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-pro-lens]')];
  const importBomBtn = root.querySelector<HTMLButtonElement>('#pro-import-bom');
  const bomFileInput = root.querySelector<HTMLInputElement>('#pro-bom-file');

  let currentLens: BatchLensId = 'sheet';
  let rowAxis: MatrixAxisField = 'channel';
  let colAxis: MatrixAxisField = 'locale';
  let disposed = false;
  let paintGeneration = 0;

  const connector = mountTabularConnectorPanel(root, state, {
    newRow: deps.newRow,
    loadManifest: deps.loadManifest,
    getSizeSets: deps.getSizeSets,
    bomPlanToGridRows: (plan) => bomPlanToGridRows(plan, { newRow: deps.newRow, loadManifest: deps.loadManifest }),
    onRowsReplaced: () => {
      deps.onRowsReplaced();
      if (currentLens !== 'sheet') void renderLens();
    },
    onStatusMessage: deps.onStatusMessage,
    ...(deps.connectorFetch ? { fetchFn: deps.connectorFetch } : {}),
  });

  function syncVisibility(): void {
    const isSheet = currentLens === 'sheet';
    if (gridHost) gridHost.hidden = !isSheet;
    if (selectionBar) selectionBar.hidden = !isSheet;
    if (lensHost) lensHost.hidden = isSheet;
    for (const btn of lensButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.proLens === currentLens));
    }
  }

  function focusSheetRow(uid: string): void {
    setLens('sheet');
    deps.onFocusRow(uid);
  }

  function makeAxisSelect(label: string, current: MatrixAxisField, onChange: (next: MatrixAxisField) => void): HTMLLabelElement {
    const wrap = doc.createElement('label');
    wrap.append(label);
    const sel = doc.createElement('select');
    sel.className = 'field-select field-select--auto field-select--sm';
    for (const axis of MATRIX_AXIS_FIELDS) {
      const opt = doc.createElement('option');
      opt.value = axis;
      opt.textContent = axis[0]!.toUpperCase() + axis.slice(1);
      opt.selected = axis === current;
      sel.append(opt);
    }
    sel.addEventListener('change', () => {
      onChange(sel.value as MatrixAxisField);
      void renderLens();
    });
    wrap.append(sel);
    return wrap;
  }

  function renderMatrixPanel(panel: HTMLElement): void {
    const header = doc.createElement('div');
    header.className = 'pro-lens-header';
    const titleWrap = doc.createElement('div');
    const h2 = doc.createElement('h2');
    h2.textContent = t('Variant Matrix');
    const sub = doc.createElement('p');
    sub.className = 'pro-lens-sub';
    sub.textContent = t('Inspect batch deliverables across two pivot axes and jump straight to any cell.');
    titleWrap.append(h2, sub);

    const controls = doc.createElement('div');
    controls.className = 'pro-lens-controls';
    controls.append(
      makeAxisSelect(t('Rows'), rowAxis, (v) => { rowAxis = v; }),
      makeAxisSelect(t('Columns'), colAxis, (v) => { colAxis = v; }),
    );
    header.append(titleWrap, controls);
    panel.append(header);

    const pivot = buildMatrixPivot(state.rows, rowAxis, colAxis, { format: state.format, unit: state.unit });
    if (pivot.rowKeys.length === 0 || pivot.colKeys.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'pro-lens-empty';
      empty.textContent = t('Add at least one tool row or import a Campaign BOM to populate the matrix.');
      panel.append(empty);
      return;
    }

    const scroll = doc.createElement('div');
    scroll.className = 'pro-matrix-scroll';
    const table = doc.createElement('table');
    table.className = 'pro-matrix-table';

    const thead = doc.createElement('thead');
    const headTr = doc.createElement('tr');
    const corner = doc.createElement('th');
    corner.textContent = `${rowAxis} / ${colAxis}`;
    headTr.append(corner);
    for (const ck of pivot.colKeys) {
      const th = doc.createElement('th');
      th.textContent = ck;
      headTr.append(th);
    }
    thead.append(headTr);
    table.append(thead);

    const tbody = doc.createElement('tbody');
    for (const rk of pivot.rowKeys) {
      const tr = doc.createElement('tr');
      const rowTh = doc.createElement('th');
      rowTh.textContent = rk;
      tr.append(rowTh);
      for (const ck of pivot.colKeys) {
        const td = doc.createElement('td');
        const cell = pivot.cells.get(`${rk}\u0000${ck}`);
        if (!cell) {
          td.textContent = '-';
        } else {
          const cellCoord = `${rk}/${ck}/${cell.rows[0]!.uid}`;
          const box = doc.createElement('div');
          box.className = 'pro-matrix-cell';
          box.dataset.cellCoord = cellCoord;
          const count = doc.createElement('span');
          count.className = 'pro-matrix-count';
          count.textContent = `${cell.rows.length} deliverable${cell.rows.length === 1 ? '' : 's'}`;
          const meta = doc.createElement('span');
          meta.className = 'pro-matrix-meta';
          const formats = [...new Set(cell.rows.map((r) => r.format.toUpperCase()))].join(', ');
          meta.textContent = `${formats} · ${cell.rows[0]!.size}`;
          const btn = doc.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn--ghost btn--sm';
          btn.textContent = t('Open in sheet');
          btn.addEventListener('click', () => focusSheetRow(cell.rows[0]!.uid));
          const askBtn = doc.createElement('button');
          askBtn.type = 'button';
          askBtn.className = 'btn btn--ghost btn--sm';
          askBtn.dataset.act = 'comment-cell';
          askBtn.textContent = t('Comment / Ask agent');
          askBtn.addEventListener('click', () => {
            openUnifiedThreadsDrawer({
              filter: 'anchored',
              draftSubjectKind: 'campaign-cell',
              draftSubjectId: cellCoord,
              draftAnchor: { kind: 'cell', surface: 'batch', cellCoordinate: cellCoord },
              draftWorkRef: { kind: 'cell', id: cellCoord, label: `${rk} · ${ck}`, routeHash: '#/pro' },
            });
          });
          box.append(count, meta, btn, askBtn);
          td.append(box);
        }
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(tbody);
    scroll.append(table);
    panel.append(scroll);
  }

  async function renderExceptionsPanel(panel: HTMLElement, gen: number): Promise<void> {
    const header = doc.createElement('div');
    header.className = 'pro-lens-header';
    const titleWrap = doc.createElement('div');
    const h2 = doc.createElement('h2');
    h2.textContent = t('Exception Triage');
    const sub = doc.createElement('p');
    sub.className = 'pro-lens-sub';
    sub.textContent = t('Only deliverables with preflight, rights, or embargo findings appear here.');
    titleWrap.append(h2, sub);
    header.append(titleWrap);
    panel.append(header);

    const { entries, cleanCount, totalActive } = await collectRowExceptions(state.rows, host, {
      format: state.format,
      unit: state.unit,
      dpi: state.dpi,
      profile: state.profile,
      bleed: state.bleed,
      marks: state.marks,
    });
    if (disposed || gen !== paintGeneration) return;

    if (totalActive === 0) {
      const empty = doc.createElement('div');
      empty.className = 'pro-lens-empty';
      empty.textContent = t('No active rows to check yet.');
      panel.append(empty);
      return;
    }

    if (entries.length === 0) {
      const clean = doc.createElement('div');
      clean.className = 'pro-lens-empty';
      clean.textContent = `All ${cleanCount} deliverable${cleanCount === 1 ? '' : 's'} passed preflight and schedule checks.`;
      panel.append(clean);
      return;
    }

    const summary = doc.createElement('p');
    summary.className = 'pro-lens-sub';
    summary.textContent = `${entries.length} deliverable${entries.length === 1 ? '' : 's'} need attention (${cleanCount} clean).`;
    panel.append(summary);

    const grid = doc.createElement('div');
    grid.className = 'pro-lens-cards';
    for (const entry of entries) {
      const cellCoord = `${entry.meta.uid}/${entry.meta.locale}/${entry.meta.tool}`;
      const card = doc.createElement('article');
      card.className = 'pro-lens-card';
      card.dataset.cellCoord = cellCoord;
      const top = doc.createElement('div');
      top.className = 'pro-lens-card-top';
      const title = doc.createElement('h3');
      title.className = 'pro-lens-card-title';
      title.textContent = `#${entry.meta.rowIndex + 1} · ${entry.meta.title}`;
      const hasErr = entry.issues.some((i) => i.tone === 'error');
      const badge = doc.createElement('span');
      badge.className = `pro-lens-badge ${hasErr ? 'pro-lens-badge--error' : 'pro-lens-badge--warn'}`;
      badge.textContent = hasErr ? t('Needs fix') : t('Warning');
      top.append(title, badge);

      const list = doc.createElement('ul');
      list.className = 'pro-lens-findings';
      for (const issue of entry.issues) {
        const li = doc.createElement('li');
        li.textContent = `${issue.code}: ${issue.message}`;
        list.append(li);
      }

      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--ghost btn--sm';
      btn.textContent = t('Open in sheet');
      btn.addEventListener('click', () => focusSheetRow(entry.meta.uid));

      const askBtn = doc.createElement('button');
      askBtn.type = 'button';
      askBtn.className = 'btn btn--ghost btn--sm';
      askBtn.dataset.act = 'comment-cell';
      askBtn.textContent = t('Comment / Ask agent');
      askBtn.addEventListener('click', () => {
        openUnifiedThreadsDrawer({
          filter: 'anchored',
          draftSubjectKind: 'campaign-cell',
          draftSubjectId: cellCoord,
          draftAnchor: { kind: 'cell', surface: 'batch', cellCoordinate: cellCoord },
          draftWorkRef: { kind: 'cell', id: cellCoord, label: entry.meta.title, routeHash: '#/pro' },
        });
      });

      const cardActs = doc.createElement('div');
      cardActs.className = 'pro-lens-controls';
      cardActs.append(btn, askBtn);

      card.append(top, list, cardActs);
      grid.append(card);
    }
    panel.append(grid);
  }

  function renderCalendarPanel(panel: HTMLElement): void {
    const { groups, icsEntries, unscheduledCount } = buildCalendarGroups(state.rows, {
      format: state.format,
      unit: state.unit,
    });

    const header = doc.createElement('div');
    header.className = 'pro-lens-header';
    const titleWrap = doc.createElement('div');
    const h2 = doc.createElement('h2');
    h2.textContent = t('Content Calendar');
    const sub = doc.createElement('p');
    sub.className = 'pro-lens-sub';
    sub.textContent = `${icsEntries.length} scheduled deliverable${icsEntries.length === 1 ? '' : 's'}${unscheduledCount > 0 ? ` (${unscheduledCount} unscheduled)` : ''}.`;
    titleWrap.append(h2, sub);

    const actions = doc.createElement('div');
    actions.className = 'pro-lens-controls';
    if (isTauriMobileShell()) {
      const syncBtn = doc.createElement('button');
      syncBtn.type = 'button';
      syncBtn.className = 'btn btn--ghost btn--sm';
      syncBtn.dataset.proSyncWidget = '1';
      syncBtn.textContent = t('Sync to widget');
      syncBtn.addEventListener('click', () => {
        void pushScheduleToMobileSurfaces(groups.flatMap((g) => g.items), true);
      });
      actions.append(syncBtn);
    }
    const exportBtn = doc.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'btn btn--primary btn--sm';
    exportBtn.disabled = icsEntries.length === 0;
    exportBtn.textContent = t('Export .ics');
    exportBtn.addEventListener('click', () => {
      const calendarName = state.zipName.trim() || 'Lolly Campaign Schedule';
      const ics = formatCampaignIcs(icsEntries, { calendarName });
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      saveBlob(blob, `${(state.zipName.trim() || 'lolly-schedule').replace(/[^a-zA-Z0-9._-]+/g, '-')}.ics`);
    });
    actions.append(exportBtn);
    header.append(titleWrap, actions);
    panel.append(header);

    if (groups.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'pro-lens-empty';
      empty.textContent = t('Set a publishAt or date column (ISO YYYY-MM-DD) or import a Campaign BOM with schedule metadata to see calendar slots.');
      panel.append(empty);
      return;
    }

    for (const group of groups) {
      const daySection = doc.createElement('section');
      daySection.className = 'pro-calendar-day';
      const dayHeading = doc.createElement('h3');
      dayHeading.className = 'pro-calendar-date';
      dayHeading.textContent = group.dateBucket;
      daySection.append(dayHeading);

      const cards = doc.createElement('div');
      cards.className = 'pro-lens-cards';
      for (const item of group.items) {
        const card = doc.createElement('article');
        card.className = 'pro-lens-card';
        const top = doc.createElement('div');
        top.className = 'pro-lens-card-top';
        const title = doc.createElement('h4');
        title.className = 'pro-lens-card-title';
        title.textContent = item.meta.title;
        const badge = doc.createElement('span');
        const hasErr = item.issues.some((i) => i.tone === 'error');
        badge.className = `pro-lens-badge ${hasErr ? 'pro-lens-badge--error' : ''}`;
        badge.textContent = item.meta.channel;
        top.append(title, badge);

        const detail = doc.createElement('p');
        detail.className = 'pro-lens-sub';
        detail.textContent = `${item.meta.publishAt} · ${item.meta.locale} · ${item.meta.format.toUpperCase()} (${item.meta.size})`;
        card.append(top, detail);

        if (item.issues.length > 0) {
          const list = doc.createElement('ul');
          list.className = 'pro-lens-findings';
          for (const iss of item.issues) {
            const li = doc.createElement('li');
            li.textContent = iss.message;
            list.append(li);
          }
          card.append(list);
        }

        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--ghost btn--sm';
        btn.textContent = t('Open in sheet');
        btn.addEventListener('click', () => focusSheetRow(item.meta.uid));
        card.append(btn);
        cards.append(card);
      }
      daySection.append(cards);
      panel.append(daySection);
    }
  }

  async function renderLens(): Promise<void> {
    if (disposed || !lensHost) return;
    syncVisibility();
    if (currentLens === 'sheet') {
      lensHost.replaceChildren();
      return;
    }
    const gen = ++paintGeneration;
    const panel = doc.createElement('div');
    panel.className = 'pro-lens-panel';
    lensHost.replaceChildren(panel);

    if (currentLens === 'matrix') {
      renderMatrixPanel(panel);
    } else if (currentLens === 'exceptions') {
      await renderExceptionsPanel(panel, gen);
    } else if (currentLens === 'calendar') {
      renderCalendarPanel(panel);
    }
  }

  function setLens(next: BatchLensId): void {
    currentLens = next;
    void renderLens();
  }

  const onLensClick = (e: Event): void => {
    const btn = e.currentTarget as HTMLButtonElement;
    const targetLens = btn.dataset.proLens as BatchLensId | undefined;
    if (targetLens) setLens(targetLens);
  };
  for (const btn of lensButtons) btn.addEventListener('click', onLensClick);

  const onImportBomClick = (): void => {
    if (!state.running) bomFileInput?.click();
  };
  const onBomFileChange = async (): Promise<void> => {
    const file = bomFileInput?.files?.[0];
    if (!file) return;
    if (bomFileInput) bomFileInput.value = '';
    try {
      const text = await file.text();
      const bom = parseCampaignBomV1(JSON.parse(text));
      connector.setActiveBom(bom);
      if (bom.dataSource && (bom.dataSource.kind === 'google-sheets' || bom.dataSource.kind === 'airtable')) {
        state.zipName = bom.id;
        deps.onStatusMessage(
          `Loaded Campaign BOM "${bom.name}" with ${bom.dataSource.kind} source; enter credentials in Connect source and click Load rows.`,
        );
        return;
      }
      const plan = await expandCampaignBom(bom, { sizeSets: deps.getSizeSets() });
      const nextRows = await bomPlanToGridRows(plan, {
        newRow: deps.newRow,
        loadManifest: deps.loadManifest,
      });
      if (nextRows.length === 0) {
        deps.onStatusMessage('The Campaign BOM expanded to 0 deliverable rows.', true);
        return;
      }
      state.rows = nextRows;
      state.zipName = bom.id;
      deps.onRowsReplaced();
      const hasSchedule = plan.cells.some((c) => Boolean(c.schedule?.publishAt));
      setLens(hasSchedule ? 'calendar' : 'matrix');
      if (hasSchedule && isTauriMobileShell()) {
        const { groups } = buildCalendarGroups(state.rows, { format: state.format, unit: state.unit });
        void pushScheduleToMobileSurfaces(groups.flatMap((g) => g.items), false);
      }
      deps.onStatusMessage(
        `Loaded Campaign BOM "${bom.name}": ${plan.cells.length} deliverable(s) (${plan.ingredients.length} shared upstream ingredient(s)).`,
      );
    } catch (err) {
      deps.onStatusMessage(`Failed to import Campaign BOM: ${(err as Error).message}`, true);
    }
  };

  async function pushScheduleToMobileSurfaces(
    items: readonly CalendarScheduledItem[],
    announceResult: boolean,
  ): Promise<void> {
    try {
      const surfaces = await import('../lib/mobile-surfaces.ts');
      await surfaces.cacheAndSyncMobileSchedule(
        items.map((item) => ({
          id: item.meta.uid,
          title: item.meta.title,
          toolId: item.meta.tool,
          channel: item.meta.channel,
          ...(item.meta.locale !== 'default' ? { locale: item.meta.locale } : {}),
          ...(item.meta.publishAt ? { publishAt: item.meta.publishAt } : {}),
          format: item.meta.format,
          size: item.meta.size,
          hasWarning: item.issues.length > 0,
          ...(item.issues[0]?.message ? { warningText: item.issues[0].message } : {}),
          deepLink: 'lolly://batch',
        })),
      );
      if (announceResult) {
        deps.onStatusMessage(
          items.length === 0
            ? t('Cleared scheduled deliverables from mobile widget.')
            : `Synced ${Math.min(items.length, surfaces.MAX_SCHEDULE_ITEMS)} scheduled deliverable${items.length === 1 ? '' : 's'} to mobile widget.`,
        );
      }
    } catch (err) {
      if (announceResult) {
        deps.onStatusMessage(`Failed to sync mobile schedule widget: ${(err as Error).message}`, true);
      }
    }
  }

  const onJumpAnchor = (ev: Event): void => {
    const thread = (ev as CustomEvent<CommentThread>).detail;
    if (thread?.anchor.kind !== 'cell') return;
    const coord = thread.anchor.cellCoordinate;
    const cellEl = lensHost?.querySelector<HTMLElement>(`[data-cell-coord="${CSS.escape(coord)}"]`);
    if (cellEl) {
      cellEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      cellEl.classList.add('is-anchor-highlighted');
      setTimeout(() => cellEl.classList.remove('is-anchor-highlighted'), 2000);
      return;
    }
    const uidPart = coord.split('/').find(part => state.rows.some(r => r.uid === part));
    if (uidPart) focusSheetRow(uidPart);
  };
  doc.defaultView?.addEventListener('lolly:jump-anchor', onJumpAnchor);

  importBomBtn?.addEventListener('click', onImportBomClick);
  bomFileInput?.addEventListener('change', onBomFileChange);

  syncVisibility();

  return {
    refresh() {
      if (currentLens !== 'sheet') void renderLens();
    },
    setLens,
    getLens: () => currentLens,
    connector,
    dispose() {
      disposed = true;
      doc.defaultView?.removeEventListener('lolly:jump-anchor', onJumpAnchor);
      connector.dispose();
      for (const btn of lensButtons) btn.removeEventListener('click', onLensClick);
      importBomBtn?.removeEventListener('click', onImportBomClick);
      bomFileInput?.removeEventListener('change', onBomFileChange);
    },
  };
}
