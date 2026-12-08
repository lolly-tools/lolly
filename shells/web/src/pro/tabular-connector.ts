// SPDX-License-Identifier: MPL-2.0
/**
 * Tabular data-source connector panel for Batch mode (`Google Sheets`, `Airtable`,
 * `Excel .xlsx` with worksheet tab picker, and `CSV / TSV`), deterministic snapshot
 * SHA-256 inspection, `v1 -> v2` diff preview, and optional status/URL writeback.
 *
 * Uses `providerFetch` from `../lib/provider-auth.ts` and pure DOM element creation
 * (`createElement` / `textContent` / `replaceChildren`) with zero `innerHTML`.
 */

import {
  applyColumnMappingToRows,
  applyWritebackToSnapshot,
  buildAirtableReadRequest,
  buildAirtableWritebackRequests,
  buildGoogleSheetsReadRequest,
  buildGoogleSheetsWritebackRequest,
  buildTabularSnapshotFromAirtableRecords,
  buildTabularSnapshotFromCsv,
  buildTabularSnapshotFromXlsx,
  diffTabularSnapshots,
  expandCampaignBom,
  listXlsxSheets,
  parseAirtableRecordsPage,
  parseGoogleSheetsValuesResponse,
  type AirtableRecordV1,
  type ExpandedCampaignBomPlan,
  type TabularHttpRequest,
  type TabularSnapshotDiffV1,
  type TabularSnapshotV1,
  type TabularWritebackUpdate,
} from '@lolly/engine';
import {
  parseDataSourceDescriptorV1,
  type CampaignBomV1,
  type DataSourceDescriptorV1,
  type DataSourceKindV1,
  type TabularColumnMappingV1,
} from '@lolly-tools/core/campaign-bom-v1';
import type { ResolvedSizeSetV1 } from '@lolly-tools/core/size-sets-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { t } from '../i18n.ts';
import { closeButton } from '../lib/close-button.ts';
import { iconNode } from '../lib/icon-node.ts';
import { providerFetch } from '../lib/provider-auth.ts';
import type { LensRowShape } from './factory-lenses.ts';

const WEB_MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
const WEB_MAX_AIRTABLE_PAGES = 50;

export interface WebTabularCredentials {
  googleApiKey?: string;
  googleAccessToken?: string;
  airtableToken?: string;
}

export interface WebTabularFetchOptions {
  csvText?: string;
  xlsxBytes?: Uint8Array;
  fetchFn?: typeof fetch;
  maxBytes?: number;
}

function redactWebSecrets(msg: string, creds: WebTabularCredentials): string {
  let out = msg;
  for (const s of [creds.googleApiKey, creds.googleAccessToken, creds.airtableToken]) {
    const trimmed = s?.trim();
    if (trimmed && trimmed.length >= 4) {
      out = out.split(trimmed).join('[REDACTED]');
      out = out.split(encodeURIComponent(trimmed)).join('[REDACTED]');
    }
  }
  return out;
}

async function executeWebJsonRequest(
  req: TabularHttpRequest,
  creds: WebTabularCredentials,
  fetchFn: typeof fetch,
  maxBytes: number,
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchFn(req.url, {
      method: req.method,
      headers: req.headers,
      ...(req.body !== undefined ? { body: req.body } : {}),
      redirect: 'error',
    });
  } catch (err) {
    throw new Error(redactWebSecrets(err instanceof Error ? err.message : String(err), creds));
  }
  if (res.redirected || (res.status >= 300 && res.status < 400)) {
    throw new Error(`Connector refused HTTP redirect (${res.status}).`);
  }
  const text = await res.text();
  if (text.length > maxBytes) {
    throw new Error(`Connector response exceeds ${maxBytes} bytes.`);
  }
  if (!res.ok) {
    const snippet = redactWebSecrets(text.slice(0, 200).replace(/\s+/g, ' ').trim(), creds);
    throw new Error(`Connector HTTP ${res.status}${snippet ? `: ${snippet}` : '.'}`);
  }
  return text.trim() ? JSON.parse(text) : {};
}

export async function fetchWebTabularSnapshot(
  rawDesc: DataSourceDescriptorV1,
  creds: WebTabularCredentials = {},
  opts: WebTabularFetchOptions = {},
): Promise<TabularSnapshotV1> {
  const desc = parseDataSourceDescriptorV1(rawDesc);
  const fetchFn = opts.fetchFn ?? providerFetch;
  const maxBytes = opts.maxBytes ?? WEB_MAX_RESPONSE_BYTES;

  if (desc.kind === 'csv') {
    if (opts.csvText === undefined) throw new Error(t('Choose a CSV file or paste CSV rows first.'));
    return buildTabularSnapshotFromCsv(opts.csvText, desc);
  }
  if (desc.kind === 'xlsx') {
    if (!opts.xlsxBytes) throw new Error(t('Choose an .xlsx workbook first.'));
    return buildTabularSnapshotFromXlsx(opts.xlsxBytes, desc);
  }
  if (desc.kind === 'google-sheets') {
    const req = buildGoogleSheetsReadRequest(desc, {
      ...(creds.googleAccessToken ? { accessToken: creds.googleAccessToken } : {}),
      ...(creds.googleApiKey ? { apiKey: creds.googleApiKey } : {}),
    });
    const json = await executeWebJsonRequest(req, creds, fetchFn, maxBytes);
    return parseGoogleSheetsValuesResponse(json, desc);
  }

  const token = creds.airtableToken?.trim();
  if (!token) throw new Error(t('Enter an Airtable personal access token.'));
  const records: AirtableRecordV1[] = [];
  let offset: string | undefined;
  for (let i = 0; i < WEB_MAX_AIRTABLE_PAGES; i++) {
    const req = buildAirtableReadRequest(desc, { token }, offset ? { offset } : undefined);
    const json = await executeWebJsonRequest(req, creds, fetchFn, maxBytes);
    const page = parseAirtableRecordsPage(json);
    records.push(...page.records);
    if (!page.nextOffset) break;
    offset = page.nextOffset;
  }
  return buildTabularSnapshotFromAirtableRecords(records, desc);
}

export async function writebackWebTabularStatus(
  rawDesc: DataSourceDescriptorV1,
  snapshot: TabularSnapshotV1,
  updates: readonly TabularWritebackUpdate[],
  creds: WebTabularCredentials,
  opts: { fetchFn?: typeof fetch; maxBytes?: number } = {},
): Promise<{ updatedCount: number; requestsSent: number }> {
  const desc = parseDataSourceDescriptorV1(rawDesc);
  const fetchFn = opts.fetchFn ?? providerFetch;
  const maxBytes = opts.maxBytes ?? WEB_MAX_RESPONSE_BYTES;
  if (updates.length === 0) return { updatedCount: 0, requestsSent: 0 };

  if (desc.kind === 'google-sheets') {
    const req = buildGoogleSheetsWritebackRequest(desc, snapshot, updates, {
      ...(creds.googleAccessToken ? { accessToken: creds.googleAccessToken } : {}),
      ...(creds.googleApiKey ? { apiKey: creds.googleApiKey } : {}),
    });
    await executeWebJsonRequest(req, creds, fetchFn, maxBytes);
    return { updatedCount: updates.length, requestsSent: 1 };
  }
  if (desc.kind === 'airtable') {
    const token = creds.airtableToken?.trim() ?? '';
    const reqs = buildAirtableWritebackRequests(desc, snapshot, updates, { token });
    for (const req of reqs) {
      await executeWebJsonRequest(req, creds, fetchFn, maxBytes);
    }
    return { updatedCount: updates.length, requestsSent: reqs.length };
  }
  throw new Error(t('Writeback is available for Google Sheets and Airtable sources.'));
}

export interface TabularConnectorController {
  open(show?: boolean): void;
  setActiveBom(bom: CampaignBomV1 | null): void;
  getCurrentSnapshot(): TabularSnapshotV1 | null;
  getLastDiff(): TabularSnapshotDiffV1 | null;
  loadXlsxBytes(bytes: Uint8Array, label?: string): void;
  dispose(): void;
}

interface LabeledInputPair<E extends HTMLElement> {
  wrap: HTMLLabelElement;
  control: E;
}

function makeLabeledInput(
  doc: Document,
  labelText: string,
  attrName: string,
  opts: { type?: string; placeholder?: string } = {},
): LabeledInputPair<HTMLInputElement> {
  const wrap = doc.createElement('label');
  wrap.className = 'pro-source-field';
  wrap.append(labelText);
  const input = doc.createElement('input');
  input.type = opts.type ?? 'text';
  input.className = 'field-input field-input--sm';
  input.dataset[attrName] = '1';
  if (opts.placeholder) input.placeholder = opts.placeholder;
  input.autocomplete = 'off';
  input.spellcheck = false;
  wrap.append(input);
  return { wrap, control: input };
}

function renderDiffSummaryDom(
  doc: Document,
  host: HTMLElement,
  diff: TabularSnapshotDiffV1 | null,
): void {
  if (!diff) {
    host.hidden = true;
    host.replaceChildren();
    return;
  }
  host.hidden = false;
  const heading = doc.createElement('strong');
  heading.textContent = diff.changed
    ? `v1 -> v2 (${diff.matchedBy}): +${diff.addedRows.length} added, -${diff.removedRows.length} removed, ~${diff.modifiedRows.length} modified`
    : `v1 -> v2 (${diff.matchedBy}): no row changes`;
  const hashes = doc.createElement('span');
  hashes.className = 'pro-source-meta';
  hashes.textContent = `${diff.prevSha256.slice(0, 12)} -> ${diff.nextSha256.slice(0, 12)}`
    + (diff.staleCellCoordinates.length > 0 ? ` · ${diff.staleCellCoordinates.length} stale deliverable(s)` : '');
  const list = doc.createElement('ul');
  list.className = 'pro-lens-findings';
  for (const mod of diff.modifiedRows.slice(0, 8)) {
    const li = doc.createElement('li');
    const cols = Object.entries(mod.changes)
      .map(([col, ch]) => `${col}: "${ch.before}" -> "${ch.after}"`)
      .join('; ');
    li.textContent = `${mod.key}: ${cols}`;
    list.append(li);
  }
  host.replaceChildren(heading, hashes, ...(list.childElementCount > 0 ? [list] : []));
}

async function buildBatchRowsFromSnapshot<R extends LensRowShape>(
  snapshot: TabularSnapshotV1,
  activeBom: CampaignBomV1 | null,
  defaultToolId: string,
  stateFormat: string,
  deps: {
    newRow(): R;
    loadManifest(toolId: string): Promise<ToolManifest | null>;
    getSizeSets(): readonly ResolvedSizeSetV1[];
    bomPlanToGridRows(plan: ExpandedCampaignBomPlan): Promise<R[]>;
  },
): Promise<{ rows: R[]; plan?: ExpandedCampaignBomPlan }> {
  const mappedRows = applyColumnMappingToRows(snapshot);
  if (activeBom) {
    const plan = await expandCampaignBom(activeBom, {
      rows: mappedRows,
      sizeSets: deps.getSizeSets(),
    });
    const rows = await deps.bomPlanToGridRows(plan);
    return { rows, plan };
  }
  const out: R[] = [];
  for (const item of mappedRows) {
    const row = deps.newRow();
    const rawTool = typeof item.toolId === 'string' && item.toolId.trim()
      ? item.toolId.trim()
      : typeof item.tool === 'string' && item.tool.trim()
        ? item.tool.trim()
        : defaultToolId.trim();
    row.toolId = rawTool;
    row.manifest = rawTool ? await deps.loadManifest(rawTool) : null;
    row.format = typeof item.format === 'string' && item.format.trim() ? item.format.trim() : stateFormat;
    if (typeof item.id === 'string' && item.id.trim()) row.filename = item.id.trim();
    row.values = structuredClone(item);
    out.push(row);
  }
  return { rows: out };
}

function createTabularPanelControls(doc: Document) {
  const panel = doc.createElement('div');
  panel.className = 'pro-source-panel pro-connector';

  const headRow = doc.createElement('div');
  headRow.className = 'pro-connector-head';
  const titleWrap = doc.createElement('div');
  titleWrap.className = 'pro-connector-title help-tip-host';
  const titleEl = doc.createElement('strong');
  titleEl.textContent = t('Connect sheet or Airtable');
  const tipBtn = doc.createElement('button');
  tipBtn.type = 'button';
  tipBtn.className = 'help-tip-btn';
  tipBtn.setAttribute('aria-label', t('More info'));
  tipBtn.setAttribute('aria-expanded', 'false');
  tipBtn.setAttribute('aria-controls', 'pro-connector-helptip');
  const infoGlyph = iconNode('info', doc);
  if (infoGlyph) tipBtn.append(infoGlyph);
  else tipBtn.textContent = 'i';
  const tipPop = doc.createElement('span');
  tipPop.className = 'help-tip-pop';
  tipPop.id = 'pro-connector-helptip';
  tipPop.hidden = true;
  tipPop.textContent = t(
    'Fetch rows from Google Sheets, Airtable, Excel (.xlsx) tabs, or CSV. Lolly computes a SHA-256 snapshot digest, previews row diffs on reload, and can write status or URLs back to your sheet.',
  );
  const tipDismiss = closeButton(
    { size: 'sm', inherit: true, label: '', className: 'help-tip-close', attrs: { tabindex: -1, 'aria-hidden': 'true' } },
    doc,
  );
  tipPop.append(tipDismiss);
  titleWrap.append(titleEl, tipBtn, tipPop);

  const panelCloseBtn = closeButton(
    { size: 'sm', label: t('Close'), className: 'pro-connector-close', attrs: { 'data-source-close': '1' } },
    doc,
  );
  headRow.append(titleWrap, panelCloseBtn);

  const kindWrap = doc.createElement('label');
  kindWrap.className = 'pro-source-field';
  kindWrap.append(t('Source'));
  const kindSelect = doc.createElement('select');
  kindSelect.className = 'field-select field-select--auto field-select--sm';
  kindSelect.dataset.sourceKind = '1';
  const kindOptions: ReadonlyArray<[DataSourceKindV1, string]> = [
    ['google-sheets', t('Google Sheets')],
    ['airtable', t('Airtable')],
    ['xlsx', t('Excel (.xlsx)')],
    ['csv', t('CSV / TSV')],
  ];
  for (const [val, label] of kindOptions) {
    const opt = doc.createElement('option');
    opt.value = val;
    opt.textContent = label;
    kindSelect.append(opt);
  }
  kindWrap.append(kindSelect);

  const sheetsId = makeLabeledInput(doc, t('Spreadsheet ID'), 'sheetsId', { placeholder: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms' });
  const sheetsRange = makeLabeledInput(doc, t('Range'), 'sheetsRange', { placeholder: 'Sheet1!A1:Z200' });
  const sheetsApiKey = makeLabeledInput(doc, t('Google API key'), 'sheetsApikey', { type: 'password' });
  const sheetsToken = makeLabeledInput(doc, t('Google OAuth token'), 'sheetsToken', { type: 'password' });

  const airtableBase = makeLabeledInput(doc, t('Base ID'), 'airtableBase', { placeholder: 'appAbCdEf12345678' });
  const airtableTable = makeLabeledInput(doc, t('Table'), 'airtableTable', { placeholder: 'Sessions' });
  const airtableView = makeLabeledInput(doc, t('View'), 'airtableView', { placeholder: 'Approved' });
  const airtableFormula = makeLabeledInput(doc, t('Formula'), 'airtableFormula', { placeholder: "{Status} = 'Ready'" });
  const airtableToken = makeLabeledInput(doc, t('Airtable token'), 'airtableToken', { type: 'password' });

  const xlsxFile = makeLabeledInput(doc, t('Workbook (.xlsx)'), 'xlsxFile', { type: 'file' });
  xlsxFile.control.accept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const xlsxSheetWrap = doc.createElement('label');
  xlsxSheetWrap.className = 'pro-source-field';
  xlsxSheetWrap.append(t('Sheet tab'));
  const xlsxSheetSelect = doc.createElement('select');
  xlsxSheetSelect.className = 'field-select field-select--auto field-select--sm';
  xlsxSheetSelect.dataset.xlsxSheet = '1';
  xlsxSheetWrap.append(xlsxSheetSelect);

  const csvFile = makeLabeledInput(doc, t('CSV file'), 'csvFile', { type: 'file' });
  csvFile.control.accept = '.csv,.tsv,.txt,text/csv';
  const csvText = makeLabeledInput(doc, t('CSV text'), 'csvText', { placeholder: 'id,headline' });

  const keyCol = makeLabeledInput(doc, t('Key column'), 'mapKey', { placeholder: 'id' });
  const statusWbCol = makeLabeledInput(doc, t('Status column'), 'writebackStatus', { placeholder: 'Status' });
  const urlWbCol = makeLabeledInput(doc, t('URL column'), 'writebackUrl', { placeholder: 'Asset URL' });
  const defaultTool = makeLabeledInput(doc, t('Default tool'), 'defaultTool', { placeholder: 'announcement-card' });

  const fieldsRow = doc.createElement('div');
  fieldsRow.className = 'pro-source-grid';
  fieldsRow.append(
    kindWrap, sheetsId.wrap, sheetsRange.wrap, sheetsApiKey.wrap, sheetsToken.wrap,
    airtableBase.wrap, airtableTable.wrap, airtableView.wrap, airtableFormula.wrap, airtableToken.wrap,
    xlsxFile.wrap, xlsxSheetWrap, csvFile.wrap, csvText.wrap,
  );

  const advancedDetails = doc.createElement('details');
  advancedDetails.className = 'pro-connector-advanced';
  const advancedSummary = doc.createElement('summary');
  advancedSummary.textContent = t('Column mapping & writeback');
  const advancedGrid = doc.createElement('div');
  advancedGrid.className = 'pro-source-grid pro-connector-advanced-grid';
  advancedGrid.append(keyCol.wrap, statusWbCol.wrap, urlWbCol.wrap, defaultTool.wrap);
  advancedDetails.append(advancedSummary, advancedGrid);

  const actionsRow = doc.createElement('div');
  actionsRow.className = 'pro-source-actions';
  const loadBtn = doc.createElement('button');
  loadBtn.type = 'button';
  loadBtn.className = 'btn btn--primary btn--sm';
  loadBtn.dataset.sourceFetch = '1';
  loadBtn.textContent = t('Load rows');

  const writebackBtn = doc.createElement('button');
  writebackBtn.type = 'button';
  writebackBtn.className = 'btn btn--ghost btn--sm';
  writebackBtn.dataset.sourceWriteback = '1';
  writebackBtn.disabled = true;
  writebackBtn.textContent = t('Write back status');

  const shaEl = doc.createElement('span');
  shaEl.className = 'pro-source-meta';
  shaEl.dataset.snapshotSha256 = '';
  actionsRow.append(loadBtn, writebackBtn, shaEl);

  const diffEl = doc.createElement('div');
  diffEl.className = 'pro-source-diff';
  diffEl.dataset.snapshotDiff = '1';
  diffEl.hidden = true;

  panel.append(headRow, fieldsRow, advancedDetails, actionsRow, diffEl);
  return {
    panel, panelCloseBtn, advancedDetails, kindSelect, sheetsId, sheetsRange, sheetsApiKey, sheetsToken,
    airtableBase, airtableTable, airtableView, airtableFormula, airtableToken,
    xlsxFile, xlsxSheetWrap, xlsxSheetSelect, csvFile, csvText,
    keyCol, statusWbCol, urlWbCol, defaultTool, loadBtn, writebackBtn, shaEl, diffEl,
  };
}

function descriptorFromPanelControls(
  ui: ReturnType<typeof createTabularPanelControls>,
  activeBom: CampaignBomV1 | null,
  cachedXlsxLabel: string,
): DataSourceDescriptorV1 {
  const kind = ui.kindSelect.value as DataSourceKindV1;
  const baseMapping: TabularColumnMappingV1 = {
    ...(activeBom?.dataSource?.mapping ?? {}),
    ...(ui.keyCol.control.value.trim() ? { keyColumn: ui.keyCol.control.value.trim() } : {}),
    ...(ui.statusWbCol.control.value.trim() ? { statusWritebackColumn: ui.statusWbCol.control.value.trim() } : {}),
    ...(ui.urlWbCol.control.value.trim() ? { urlWritebackColumn: ui.urlWbCol.control.value.trim() } : {}),
  };
  const hasMapping = Object.keys(baseMapping).length > 0;
  if (kind === 'google-sheets') {
    return parseDataSourceDescriptorV1({
      kind: 'google-sheets',
      spreadsheetId: ui.sheetsId.control.value.trim(),
      ...(ui.sheetsRange.control.value.trim() ? { range: ui.sheetsRange.control.value.trim() } : {}),
      ...(hasMapping ? { mapping: baseMapping } : {}),
    });
  }
  if (kind === 'airtable') {
    return parseDataSourceDescriptorV1({
      kind: 'airtable',
      baseId: ui.airtableBase.control.value.trim(),
      table: ui.airtableTable.control.value.trim(),
      ...(ui.airtableView.control.value.trim() ? { view: ui.airtableView.control.value.trim() } : {}),
      ...(ui.airtableFormula.control.value.trim() ? { filterByFormula: ui.airtableFormula.control.value.trim() } : {}),
      ...(hasMapping ? { mapping: baseMapping } : {}),
    });
  }
  if (kind === 'xlsx') {
    return parseDataSourceDescriptorV1({
      kind: 'xlsx',
      label: cachedXlsxLabel,
      ...(ui.xlsxSheetSelect.value ? { sheet: ui.xlsxSheetSelect.value } : {}),
      ...(hasMapping ? { mapping: baseMapping } : {}),
    });
  }
  return parseDataSourceDescriptorV1({
    kind: 'csv',
    label: 'csv-paste',
    ...(hasMapping ? { mapping: baseMapping } : {}),
  });
}

function prefillControlsFromBom(
  ui: ReturnType<typeof createTabularPanelControls>,
  ds: DataSourceDescriptorV1,
): void {
  ui.kindSelect.value = ds.kind;
  if (ds.spreadsheetId) ui.sheetsId.control.value = ds.spreadsheetId;
  if (ds.range) ui.sheetsRange.control.value = ds.range;
  if (ds.baseId) ui.airtableBase.control.value = ds.baseId;
  if (ds.table) ui.airtableTable.control.value = ds.table;
  if (ds.view) ui.airtableView.control.value = ds.view;
  if (ds.filterByFormula) ui.airtableFormula.control.value = ds.filterByFormula;
  const kp = ds.keyColumn ?? ds.mapping?.keyColumn;
  const sp = ds.statusWritebackColumn ?? ds.mapping?.statusWritebackColumn;
  const up = ds.urlWritebackColumn ?? ds.mapping?.urlWritebackColumn;
  if (kp) ui.keyCol.control.value = kp;
  if (sp) ui.statusWbCol.control.value = sp;
  if (up) ui.urlWbCol.control.value = up;
}

export function mountTabularConnectorPanel<R extends LensRowShape>(
  root: HTMLElement,
  state: { rows: R[]; format: string; zipName: string; running: boolean },
  deps: {
    newRow(): R;
    loadManifest(toolId: string): Promise<ToolManifest | null>;
    getSizeSets(): readonly ResolvedSizeSetV1[];
    bomPlanToGridRows(plan: ExpandedCampaignBomPlan): Promise<R[]>;
    onRowsReplaced(): void;
    onStatusMessage(msg: string, isError?: boolean): void;
    fetchFn?: typeof fetch;
  },
): TabularConnectorController {
  const doc = root.ownerDocument;
  const triggerBtn = root.querySelector<HTMLButtonElement>('#pro-connect-source');
  const hostEl = root.querySelector<HTMLElement>('#pro-source-host');
  const ui = createTabularPanelControls(doc);
  hostEl?.replaceChildren(ui.panel);

  let activeBom: CampaignBomV1 | null = null;
  let currentSnapshot: TabularSnapshotV1 | null = null;
  let currentPlan: ExpandedCampaignBomPlan | undefined;
  let lastDiff: TabularSnapshotDiffV1 | null = null;
  let cachedXlsxBytes: Uint8Array | null = null;
  let cachedXlsxLabel = 'workbook.xlsx';

  const syncKindFields = (): void => {
    const kind = ui.kindSelect.value as DataSourceKindV1;
    const isSheets = kind === 'google-sheets';
    const isAirtable = kind === 'airtable';
    ui.sheetsId.wrap.hidden = !isSheets;
    ui.sheetsRange.wrap.hidden = !isSheets;
    ui.sheetsApiKey.wrap.hidden = !isSheets;
    ui.sheetsToken.wrap.hidden = !isSheets;
    ui.airtableBase.wrap.hidden = !isAirtable;
    ui.airtableTable.wrap.hidden = !isAirtable;
    ui.airtableView.wrap.hidden = !isAirtable;
    ui.airtableFormula.wrap.hidden = !isAirtable;
    ui.airtableToken.wrap.hidden = !isAirtable;
    ui.xlsxFile.wrap.hidden = kind !== 'xlsx';
    ui.xlsxSheetWrap.hidden = kind !== 'xlsx';
    ui.csvFile.wrap.hidden = kind !== 'csv';
    ui.csvText.wrap.hidden = kind !== 'csv';
    ui.statusWbCol.wrap.hidden = !(isSheets || isAirtable);
    ui.urlWbCol.wrap.hidden = !(isSheets || isAirtable);
    ui.defaultTool.wrap.hidden = activeBom !== null;
    ui.writebackBtn.disabled = !(
      currentSnapshot
      && (isSheets || isAirtable)
      && (Boolean(ui.statusWbCol.control.value.trim()) || Boolean(ui.urlWbCol.control.value.trim()))
    );
  };

  const readCreds = (): WebTabularCredentials => ({
    ...(ui.sheetsApiKey.control.value.trim() ? { googleApiKey: ui.sheetsApiKey.control.value.trim() } : {}),
    ...(ui.sheetsToken.control.value.trim() ? { googleAccessToken: ui.sheetsToken.control.value.trim() } : {}),
    ...(ui.airtableToken.control.value.trim() ? { airtableToken: ui.airtableToken.control.value.trim() } : {}),
  });

  const populateXlsxTabs = (bytes: Uint8Array, label = 'workbook.xlsx'): void => {
    cachedXlsxBytes = bytes;
    cachedXlsxLabel = label;
    ui.xlsxSheetSelect.replaceChildren();
    for (const tab of listXlsxSheets(bytes)) {
      const opt = doc.createElement('option');
      opt.value = tab.name;
      opt.textContent = tab.name;
      ui.xlsxSheetSelect.append(opt);
    }
  };

  let loadSeq = 0;
  let disposed = false;

  const onLoadClick = async (): Promise<void> => {
    if (state.running || disposed) return;
    const mySeq = ++loadSeq;
    const snapBom = activeBom;
    const snapFormat = state.format;
    const fallbackTool = ui.defaultTool.control.value.trim() || state.rows.find((r) => Boolean(r.toolId))?.toolId || 'qr-code';
    try {
      const desc = descriptorFromPanelControls(ui, snapBom, cachedXlsxLabel);
      const nextSnap = await fetchWebTabularSnapshot(desc, readCreds(), {
        ...(desc.kind === 'csv' ? { csvText: ui.csvText.control.value } : {}),
        ...(desc.kind === 'xlsx' && cachedXlsxBytes ? { xlsxBytes: cachedXlsxBytes } : {}),
        ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
      });
      if (disposed || mySeq !== loadSeq || state.running) return;
      const built = await buildBatchRowsFromSnapshot(nextSnap, snapBom, fallbackTool, snapFormat, deps);
      if (disposed || mySeq !== loadSeq || state.running) return;
      lastDiff = currentSnapshot
        ? diffTabularSnapshots(currentSnapshot, nextSnap, currentPlan && built.plan ? { prev: currentPlan, next: built.plan } : built.plan)
        : null;
      currentSnapshot = nextSnap;
      currentPlan = built.plan;
      ui.shaEl.dataset.snapshotSha256 = nextSnap.sha256;
      ui.shaEl.textContent = `SHA-256: ${nextSnap.sha256} (${nextSnap.rows.length} row${nextSnap.rows.length === 1 ? '' : 's'})`;
      renderDiffSummaryDom(doc, ui.diffEl, lastDiff);
      state.rows = built.rows;
      deps.onRowsReplaced();
      syncKindFields();
      deps.onStatusMessage(`Loaded ${nextSnap.rows.length} row(s) from ${nextSnap.sourceKind} (${nextSnap.sha256.slice(0, 12)}).`);
    } catch (err) {
      if (disposed || mySeq !== loadSeq) return;
      deps.onStatusMessage(`Failed to load tabular source: ${(err as Error).message}`, true);
    }
  };

  const onWritebackClick = async (): Promise<void> => {
    if (state.running || !currentSnapshot) return;
    try {
      const desc = descriptorFromPanelControls(ui, activeBom, cachedXlsxLabel);
      const updates: TabularWritebackUpdate[] = currentSnapshot.rows.map((r) => {
        const utm = typeof state.rows[r.rowIndex]?.values?.utmUrl === 'string' ? (state.rows[r.rowIndex]!.values.utmUrl as string) : undefined;
        return { rowKey: r.key, rowIndex: r.rowIndex, sourceRef: r.sourceRef, status: 'ready', ...(utm ? { url: utm } : {}) };
      });
      const res = await writebackWebTabularStatus(desc, currentSnapshot, updates, readCreds(), {
        ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
      });
      currentSnapshot = applyWritebackToSnapshot(currentSnapshot, desc, updates);
      ui.shaEl.dataset.snapshotSha256 = currentSnapshot.sha256;
      ui.shaEl.textContent = `SHA-256: ${currentSnapshot.sha256} (${currentSnapshot.rows.length} row${currentSnapshot.rows.length === 1 ? '' : 's'})`;
      deps.onStatusMessage(`Wrote status back to ${res.updatedCount} row(s) across ${res.requestsSent} request(s).`);
    } catch (err) {
      deps.onStatusMessage(`Writeback failed: ${(err as Error).message}`, true);
    }
  };

  const toggleOpen = (force?: boolean): void => {
    if (!hostEl) return;
    const nextVisible = force !== undefined ? force : hostEl.hidden;
    hostEl.hidden = !nextVisible;
    triggerBtn?.setAttribute('aria-expanded', String(nextVisible));
  };

  const onTriggerClick = (): void => toggleOpen();
  triggerBtn?.addEventListener('click', onTriggerClick);
  ui.panelCloseBtn.addEventListener('click', () => {
    toggleOpen(false);
    triggerBtn?.focus();
  });
  ui.kindSelect.addEventListener('change', syncKindFields);
  ui.statusWbCol.control.addEventListener('input', syncKindFields);
  ui.urlWbCol.control.addEventListener('input', syncKindFields);
  ui.loadBtn.addEventListener('click', () => { void onLoadClick(); });
  ui.writebackBtn.addEventListener('click', () => { void onWritebackClick(); });
  ui.xlsxFile.control.addEventListener('change', () => {
    const f = ui.xlsxFile.control.files?.[0];
    if (f) void f.arrayBuffer().then((b) => populateXlsxTabs(new Uint8Array(b), f.name));
  });
  ui.csvFile.control.addEventListener('change', () => {
    const f = ui.csvFile.control.files?.[0];
    if (f) void f.text().then((txt) => { ui.csvText.control.value = txt; });
  });

  syncKindFields();
  return {
    open: toggleOpen,
    setActiveBom(bom) {
      activeBom = bom;
      if (bom?.dataSource) {
        prefillControlsFromBom(ui, bom.dataSource);
        toggleOpen(true);
      }
      syncKindFields();
    },
    getCurrentSnapshot: () => currentSnapshot,
    getLastDiff: () => lastDiff,
    loadXlsxBytes(bytes, label) {
      ui.kindSelect.value = 'xlsx';
      syncKindFields();
      populateXlsxTabs(bytes, label);
    },
    dispose: () => {
      disposed = true;
      loadSeq++;
      triggerBtn?.removeEventListener('click', onTriggerClick);
    },
  };
}
