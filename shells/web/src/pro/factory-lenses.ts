// SPDX-License-Identifier: MPL-2.0
/**
 * Factory lenses for Pro / Batch mode (`Sheet | Matrix | Exceptions | Calendar`),
 * plus Campaign BOM import and RFC-5545 `.ics` schedule export.
 *
 * Built strictly with DOM elements (`createElement` / `textContent` / `replaceChildren`)
 * so zero untrusted markup ever reaches the page.
 */

import './factory-lenses.css';
import { lensEmpty } from './lens-empty.ts';
import { missingRowField, rowInputs } from './model.ts';
import {
  checkScheduleWindows,
  expandCampaignBom,
  synthesizeAltText,
  type CampaignIcsEntry,
  type ExpandedCampaignBomPlan,
  type Finding,
} from '@lolly/engine';
import {
  SCHEDULE_STATUSES,
  parseCampaignBomV1,
  type ScheduleEnvelopeV1,
  type ScheduleStatusV1,
} from '@lolly-tools/core/campaign-bom-v1';
import type { ResolvedSizeSetV1 } from '@lolly-tools/core/size-sets-v1';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { acceptTranslation } from '@lolly/engine';
import { t, tRaw } from '../i18n.ts';
import { measureRowFits, rowFit } from './row-fit.ts';
import { rowText, rowTranslation, textsToReview, TRANSLATION_KEY } from './translate-rows.ts';
import type { CommentThread } from '@lolly-tools/core/canvas-review-v1';
import {
  detectChannelCollisions,
  evaluateSocialSlotPreflight,
  getPartnerAccessEndsAt,
  parseHashtagTokens,
  type SlotResults,
} from '../lib/campaign-calendar.ts';
import { loadVoiceChecker, voiceFindingsIn, voiceText } from '../lib/brand-voice.ts';
import { iconNode } from '../lib/icon-node.ts';
import { isTauriMobileShell } from '../lib/native-shell.ts';
import { composeSocialPostText } from '../lib/send-target.ts';
import { openUnifiedThreadsDrawer } from '../lib/workspace-social.ts';
import { planBatch } from './batch.ts';
import { syncProHasRows } from './chrome.ts';
import { matrixSelection, type MatrixSelection } from './matrix-selection.ts';
import { canOpenInMultiEdit, openRowsInMultiEdit } from './open-in-multi.ts';
import { createBatchRowCheck, type BatchRunSettings } from './preflight-rows.ts';
import {
  createSocialCalendarCoordinator,
  type RenderedDeliverablePayload,
} from './social-calendar.ts';
import { mountTabularConnectorPanel, type TabularConnectorController } from './tabular-connector.ts';

export type BatchLensId = 'sheet' | 'matrix' | 'exceptions' | 'calendar';
export type MatrixAxisField = 'tool' | 'format' | 'size' | 'locale' | 'channel';

export const MATRIX_AXIS_FIELDS: readonly MatrixAxisField[] = ['tool', 'channel', 'locale', 'size', 'format'];

export interface LensRowShape {
  uid: string;
  toolId: string;
  sourceSlot?: string;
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
  timezone?: string;
  embargoUntil?: string;
  expiresAt?: string;
  postCopy?: string;
  altText?: string;
  hasExplicitAltText?: boolean;
  ctaLabel?: string;
  utmUrl?: string;
  hashtags: string[];
  firstComment?: string;
  aiGenerated?: boolean;
  contentWarning?: string;
  results?: SlotResults;
  destinationId?: string;
  status: ScheduleStatusV1;
  assignee?: string;
  publishedUrl?: string;
  workCampaignId?: string;
  workCellKey?: string;
  deliveryState?: string;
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

const SCHEDULE_STATUS_SET = new Set<string>(SCHEDULE_STATUSES);

function parseScheduleStatus(val: unknown): ScheduleStatusV1 {
  if (typeof val === 'string' && SCHEDULE_STATUS_SET.has(val.trim())) {
    return val.trim() as ScheduleStatusV1;
  }
  return 'planned';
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
  const title = firstNonEmptyString(vals, ['headline', 'heading', 'title', 'name', 'subject', 'label'])
    ?? row.filename
    ?? (row.toolId ? `${row.toolId} #${rowIndex + 1}` : `Row ${rowIndex + 1}`);
  const publishAt = cleanIsoDate(vals.publishAt ?? vals.scheduleDate ?? vals.date);
  const timezone = firstNonEmptyString(vals, ['timezone']);
  const embargoUntil = cleanIsoDate(vals.embargoUntil);
  const expiresAt = cleanIsoDate(vals.expiresAt);
  const postCopy = firstNonEmptyString(vals, ['postCopy', 'caption', 'body']);
  const explicitAltText = firstNonEmptyString(vals, ['altText']);
  const previewAlt = explicitAltText ?? (synthesizeAltText(vals, vals) || undefined);
  const ctaLabel = firstNonEmptyString(vals, ['ctaLabel', 'cta']);
  const utmCandidate = firstNonEmptyString(vals, ['utmUrl', 'ctaUrl', 'url']);
  const utmUrl = utmCandidate && /^https?:\/\//i.test(utmCandidate) ? utmCandidate : undefined;
  const hashtags = parseHashtagTokens(vals.hashtags);
  const firstComment = firstNonEmptyString(vals, ['firstComment']);
  const contentWarning = firstNonEmptyString(vals, ['contentWarning']);
  const results = vals.results && typeof vals.results === 'object' ? vals.results as SlotResults : undefined;
  const destinationId = firstNonEmptyString(vals, ['destinationId']);
  const status = parseScheduleStatus(vals.status);
  const assignee = firstNonEmptyString(vals, ['assignee']);
  const publishedCandidate = firstNonEmptyString(vals, ['publishedUrl']);
  const publishedUrl = publishedCandidate && /^https?:\/\//i.test(publishedCandidate) ? publishedCandidate : undefined;
  const workCampaignId = firstNonEmptyString(vals, ['workCampaignId']);
  const workCellKey = firstNonEmptyString(vals, ['workCellKey']);
  const deliveryState = firstNonEmptyString(vals, ['deliveryState']);

  return {
    rowIndex,
    uid: row.uid,
    title,
    tool,
    format,
    size,
    locale,
    channel,
    hashtags,
    status,
    ...(publishAt ? { publishAt } : {}),
    ...(timezone ? { timezone } : {}),
    ...(embargoUntil ? { embargoUntil } : {}),
    ...(expiresAt ? { expiresAt } : {}),
    ...(postCopy ? { postCopy } : {}),
    ...(previewAlt ? { altText: previewAlt } : {}),
    hasExplicitAltText: Boolean(explicitAltText),
    ...(ctaLabel ? { ctaLabel } : {}),
    ...(utmUrl ? { utmUrl } : {}),
    ...(firstComment ? { firstComment } : {}),
    ...(vals.aiGenerated === true || vals.aiGenerated === 'true' ? { aiGenerated: true } : {}),
    ...(contentWarning ? { contentWarning } : {}),
    ...(results ? { results } : {}),
    ...(destinationId ? { destinationId } : {}),
    ...(assignee ? { assignee } : {}),
    ...(publishedUrl ? { publishedUrl } : {}),
    ...(workCampaignId ? { workCampaignId } : {}),
    ...(workCellKey ? { workCellKey } : {}),
    ...(deliveryState ? { deliveryState } : {}),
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
  const issues: RowExceptionIssue[] = [];
  if (meta.publishAt) {
    const schedule: ScheduleEnvelopeV1 = {
      publishAt: meta.publishAt,
      ...(meta.embargoUntil ? { embargoUntil: meta.embargoUntil } : {}),
      ...(meta.expiresAt ? { expiresAt: meta.expiresAt } : {}),
      ...(meta.channel !== 'general' ? { channel: meta.channel } : {}),
      ...(meta.timezone ? { timezone: meta.timezone } : {}),
      ...(meta.destinationId ? { destinationId: meta.destinationId } : {}),
      status: meta.status,
    };
    const partnerAccessEndsAt = getPartnerAccessEndsAt();
    const { findings } = checkScheduleWindows(
      {
        cellCoordinate: meta.uid,
        schedule,
        values,
        fieldContext: values,
      },
      [],
      partnerAccessEndsAt ? { partnerAccessEndsAt } : undefined,
    );
    for (const f of findings) {
      issues.push({ code: f.code, tone: f.tone, message: f.message });
    }
  }
  const socialIssues = evaluateSocialSlotPreflight({
    channel: meta.channel,
    status: meta.status,
    postCopy: meta.postCopy,
    altText: meta.hasExplicitAltText ? meta.altText : undefined,
    ctaLabel: meta.ctaLabel,
    utmUrl: meta.utmUrl,
    hashtags: meta.hashtags,
  });
  for (const s of socialIssues) {
    issues.push({ code: s.code, tone: s.tone, message: s.message });
  }
  return issues;
}

/** What a translated row still needs: drafts nobody has read, failed checks and text that no longer fits. */
export function translationIssues(row: LensRowShape, run: { unit: string }, names: readonly string[] = []): RowExceptionIssue[] {
  const texts = textsToReview(row, names);
  const labels = (state: string): string => texts.filter(text => text.state === state).map(text => text.label).join(', ');
  const issue = (code: string, message: string): RowExceptionIssue => ({ code: `translation.${code}`, tone: 'warn', message });
  const out: RowExceptionIssue[] = [];
  if (labels('untranslated')) out.push(issue('untranslated', tRaw('Not translated: {fields}', { fields: labels('untranslated') })));
  if (labels('draft')) out.push(issue('draft', tRaw('Machine draft: {fields}', { fields: labels('draft') })));
  for (const { label, issues } of texts) {
    for (const found of issues) {
      if (found.code === 'too-long') continue; // the export checks report every text over its limit
      out.push(issue(found.code, found.code === 'numbers' ? tRaw('{field}: check the numbers', { field: label })
        : found.code === 'empty' ? tRaw('{field}: empty', { field: label })
        : tRaw('{field}: “{text}” is missing', { field: label, text: found.text ?? '' })));
    }
  }
  for (const { kind, text } of rowFit(row, run) ?? []) out.push(issue(kind, kind === 'unknown' ? t('The fit could not be checked') : kind === 'cut' ? tRaw('Cut off: “{text}”', { text }) : tRaw('Very small: “{text}”', { text })));
  return out;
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

  const voice = await loadVoiceChecker(host);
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
    issues.push(...scheduleIssuesForMeta(meta, row.values ?? {}), ...translationIssues(row, runSettings, voice?.names));
    // The voice's words are in the source language, so they are not looked for in a translation.
    if (voice && !rowTranslation(row)) for (const f of voiceFindingsIn(voice, row.manifest?.inputs ?? [], row.values ?? {})) issues.push({ code: f.code, tone: 'warn', message: voiceText(f) });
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

  const collisions = detectChannelCollisions(
    scheduled.map((s) => ({
      uid: s.meta.uid,
      title: s.meta.title,
      channel: s.meta.channel,
      publishAt: s.meta.publishAt,
    })),
  );
  for (const item of scheduled) {
    const extra = collisions.get(item.meta.uid);
    if (extra) item.issues.push(...extra);
  }

  const groupMap = new Map<string, CalendarScheduledItem[]>();
  const icsEntries: CampaignIcsEntry[] = [];
  for (const item of scheduled) {
    const list = groupMap.get(item.dateBucket);
    if (list) list.push(item);
    else groupMap.set(item.dateBucket, [item]);

    const socialBody = composeSocialPostText(
      {
        postCopy: item.meta.postCopy,
        ctaLabel: item.meta.ctaLabel,
        utmUrl: item.meta.utmUrl,
        hashtags: item.meta.hashtags,
      },
      '',
    );
    const techSpec = `${item.meta.format.toUpperCase()} · ${item.meta.size}`;
    const description = socialBody ? `${socialBody}\n\n${techSpec}` : techSpec;

    icsEntries.push({
      uid: `batch-${item.meta.uid}`,
      title: `${item.meta.title} (${item.meta.tool})`,
      publishAt: item.meta.publishAt!,
      ...(item.meta.channel !== 'general' ? { channel: item.meta.channel } : {}),
      ...(item.meta.locale !== 'default' ? { locale: item.meta.locale } : {}),
      status: item.meta.status,
      description,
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
      ...(cell.schedule?.timezone ? { timezone: cell.schedule.timezone } : {}),
      ...(cell.schedule?.embargoUntil ? { embargoUntil: cell.schedule.embargoUntil } : {}),
      ...(cell.schedule?.expiresAt ? { expiresAt: cell.schedule.expiresAt } : {}),
      ...(cell.schedule?.destinationId ? { destinationId: cell.schedule.destinationId } : {}),
      ...(cell.schedule?.status ? { status: cell.schedule.status } : {}),
    };
    out.push(row);
  }
  return out;
}

export async function buildSampleCampaignRows<R extends LensRowShape>(
  deps: {
    newRow(): R;
    loadManifest(toolId: string): Promise<ToolManifest | null>;
  },
  nowMs = Date.now(),
): Promise<R[]> {
  let toolId = 'qr-code';
  let manifest: ToolManifest | null = null;
  for (const candidate of ['card', 'qr-code', 'design']) {
    const loaded = await deps.loadManifest(candidate).catch(() => null);
    if (loaded) {
      toolId = candidate;
      manifest = loaded;
      break;
    }
  }
  const inputIds = new Set((manifest?.inputs ?? []).map((inp) => inp.id));
  const baseDefaults: Record<string, unknown> = {};
  for (const inp of manifest?.inputs ?? []) {
    if (inp.default !== undefined) baseDefaults[inp.id] = structuredClone(inp.default);
  }

  const dayMs = 86_400_000;
  const baseUtcMidnight = Math.floor(nowMs / dayMs) * dayMs;
  const day1 = new Date(baseUtcMidnight + dayMs).toISOString().slice(0, 10);
  const day2 = new Date(baseUtcMidnight + 2 * dayMs).toISOString().slice(0, 10);

  const slots = [
    {
      channel: 'linkedin',
      locale: 'en',
      width: 1200,
      height: 628,
      filename: 'sample-linkedin-en',
      title: 'Design systems in motion',
      publishAt: `${day1}T09:00:00Z`,
      postCopy: 'Ship channel-ready visuals across every size and language from one campaign plan.',
      hashtags: ['Lolly', 'DesignSystems'],
      utmUrl: 'https://lolly.tools/?utm_source=linkedin&utm_medium=social&utm_campaign=sample-launch&utm_content=en',
      altText: 'Design systems in motion launch card (English)',
    },
    {
      channel: 'linkedin',
      locale: 'de',
      width: 1200,
      height: 628,
      filename: 'sample-linkedin-de',
      title: 'Designsysteme in Bewegung',
      publishAt: `${day1}T13:00:00Z`,
      postCopy: 'Konsistente Kampagnen-Grafiken fur alle Kanale und Sprachen in einem Durchgang erstellen.',
      hashtags: ['Lolly', 'DesignSystems'],
      utmUrl: 'https://lolly.tools/?utm_source=linkedin&utm_medium=social&utm_campaign=sample-launch&utm_content=de',
      altText: 'Designsysteme in Bewegung Startkarte (Deutsch)',
    },
    {
      channel: 'bluesky',
      locale: 'en',
      width: 1080,
      height: 1080,
      filename: 'sample-bluesky-en',
      title: 'One campaign, every format',
      publishAt: `${day2}T10:00:00Z`,
      postCopy: 'Preview your matrix, check brand rules, and export signed visuals in seconds.',
      hashtags: ['Lolly', 'OpenSource'],
      utmUrl: 'https://lolly.tools/?utm_source=bluesky&utm_medium=social&utm_campaign=sample-launch&utm_content=en',
      altText: 'One campaign, every format square card (English)',
    },
    {
      channel: 'bluesky',
      locale: 'de',
      width: 1080,
      height: 1080,
      filename: 'sample-bluesky-de',
      title: 'Eine Kampagne, jedes Format',
      publishAt: `${day2}T14:00:00Z`,
      postCopy: 'Matrix prufen, Zeitplan abstimmen und signierte Grafiken sofort exportieren.',
      hashtags: ['Lolly', 'OpenSource'],
      utmUrl: 'https://lolly.tools/?utm_source=bluesky&utm_medium=social&utm_campaign=sample-launch&utm_content=de',
      altText: 'Eine Kampagne, jedes Format Quadratkarte (Deutsch)',
    },
  ] as const;

  const formats = manifest?.render?.formats ?? [];
  const preferredFmt = formats.includes('png') ? 'png' : (formats[0] ?? 'png');

  return slots.map((slot) => {
    const row = deps.newRow();
    row.toolId = toolId;
    row.manifest = manifest;
    row.format = preferredFmt;
    row.unit = 'px';
    row.outWidth = slot.width;
    row.outHeight = slot.height;
    row.filename = slot.filename;
    const vals: Record<string, unknown> = {
      ...structuredClone(baseDefaults),
      channel: slot.channel,
      locale: slot.locale,
      publishAt: slot.publishAt,
      postCopy: slot.postCopy,
      hashtags: [...slot.hashtags],
      utmUrl: slot.utmUrl,
      altText: slot.altText,
      status: 'scheduled',
    };
    if (!manifest || inputIds.has('heading')) vals.heading = slot.title;
    if (!manifest || inputIds.has('headline')) vals.headline = slot.title;
    if (!manifest || inputIds.has('title')) vals.title = slot.title;
    if (!manifest || inputIds.has('url')) vals.url = slot.utmUrl;
    if (inputIds.has('size')) {
      vals.size = slot.width === slot.height ? 'square' : 'og-horizontal';
    }
    row.values = vals;
    return row;
  });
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
    selection?: MatrixSelection;
    onStatusMessage(msg: string, isError?: boolean): void;
    /** Records one undo step before a lens changes rows in place. */
    beforeMutate?(): void;
    renderRowForPublish?: (uid: string) => Promise<RenderedDeliverablePayload | null>;
    connectorFetch?: typeof fetch;
  },
): FactoryLensesController {
  const doc = root.ownerDocument;
  const lensHost = root.querySelector<HTMLElement>('#pro-lens-host');
  const gridHost = root.querySelector<HTMLElement>('#pro-grid-host');
  const selectionBar = root.querySelector<HTMLElement>('.pro-selection-bar');
  const lensButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-pro-lens]')];
  const viewSelect = root.querySelector<HTMLSelectElement>('.pro-view-select');
  const exceptionsOption = viewSelect?.querySelector<HTMLOptionElement>('[value="exceptions"]');
  const exceptionsBadge = root.querySelector<HTMLElement>('[data-pro-exceptions-count]');
  const importBomBtn = root.querySelector<HTMLButtonElement>('#pro-import-bom');
  const bomFileInput = root.querySelector<HTMLInputElement>('#pro-bom-file');

  let currentLens: BatchLensId = 'sheet';
  let rowAxis: MatrixAxisField = 'channel';
  let colAxis: MatrixAxisField = 'locale';
  let disposed = false;
  let paintGeneration = 0;
  let fitCheck: AbortController | undefined;

  function applyExceptionsBadgeCount(n: number): void {
    if (!exceptionsBadge) return;
    if (exceptionsOption) exceptionsOption.textContent = n ? `${t('Exceptions')} (${n})` : t('Exceptions');
    exceptionsBadge.hidden = n <= 0;
    exceptionsBadge.textContent = n > 0 ? String(n) : '';
  }

  function syncQuickExceptionsBadge(): void {
    if (!exceptionsBadge) return;
    let flagged = 0;
    state.rows.forEach((row, idx) => {
      if (!row.toolId) return;
      const meta = extractRowMeta(row, idx, { format: state.format, unit: state.unit });
      const sched = scheduleIssuesForMeta(meta, row.values ?? {});
      const missingReq = rowInputs(row).some(input => missingRowField(row, input));
      if (sched.length > 0 || missingReq || translationIssues(row, state).length > 0) flagged++;
    });
    applyExceptionsBadgeCount(flagged);
  }

  const connector = mountTabularConnectorPanel(root, state, {
    newRow: deps.newRow,
    loadManifest: deps.loadManifest,
    getSizeSets: deps.getSizeSets,
    bomPlanToGridRows: (plan) => bomPlanToGridRows(plan, { newRow: deps.newRow, loadManifest: deps.loadManifest }),
    onRowsReplaced: () => {
      syncProHasRows(root, state.rows);
      deps.onRowsReplaced();
      if (currentLens !== 'sheet') void renderLens();
    },
    onStatusMessage: deps.onStatusMessage,
    ...(deps.connectorFetch ? { fetchFn: deps.connectorFetch } : {}),
  });

  function syncVisibility(): void {
    if (viewSelect) viewSelect.value = currentLens;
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

  async function loadSampleCampaign(): Promise<void> {
    if (state.running) return;
    const nextRows = await buildSampleCampaignRows({
      newRow: deps.newRow,
      loadManifest: deps.loadManifest,
    });
    state.rows = nextRows;
    if (!state.zipName) state.zipName = 'sample-campaign';
    syncProHasRows(root, state.rows);
    deps.onRowsReplaced();
    await renderLens();
    deps.onStatusMessage(t('Loaded 4-slot sample campaign across LinkedIn and Bluesky.'));
  }

  function buildEmptyStartersBar(): HTMLElement {
    const bar = doc.createElement('div');
    bar.className = 'pro-empty-starters';

    const sampleBtn = doc.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn btn--primary btn--sm';
    sampleBtn.dataset.starterAct = 'sample-campaign';
    sampleBtn.textContent = t('Load sample campaign');
    sampleBtn.addEventListener('click', () => {
      void loadSampleCampaign();
    });

    const bomBtn = doc.createElement('button');
    bomBtn.type = 'button';
    bomBtn.className = 'btn btn--ghost btn--sm';
    bomBtn.dataset.starterAct = 'import-bom';
    bomBtn.textContent = t('Import campaign plan (.json)');
    bomBtn.addEventListener('click', () => {
      root.querySelector<HTMLButtonElement>('#pro-import-bom')?.click();
    });

    const sourceBtn = doc.createElement('button');
    sourceBtn.type = 'button';
    sourceBtn.className = 'btn btn--ghost btn--sm';
    sourceBtn.dataset.starterAct = 'connect-source';
    sourceBtn.textContent = t('Connect sheet or Airtable');
    sourceBtn.addEventListener('click', () => {
      const connectBtn = root.querySelector<HTMLButtonElement>('#pro-connect-source');
      if (connectBtn) {
        if (connectBtn.getAttribute('aria-expanded') !== 'true') connectBtn.click();
      } else {
        connector.open(true);
      }
    });

    bar.append(sampleBtn, bomBtn, sourceBtn);
    return bar;
  }

  function applyAxisValueToRow(row: R, axis: MatrixAxisField, val: string): void {
    if (!val || val === '(unassigned)' || val === 'auto') return;
    if (axis === 'tool') row.toolId = val;
    else if (axis === 'format') row.format = val.toLowerCase();
    else if (axis === 'locale') row.values.locale = val === 'default' ? '' : val;
    else if (axis === 'channel') row.values.channel = val === 'general' ? '' : val;
    else if (axis === 'size') {
      const m = /^(\d+)x(\d+)\s*([a-z]+)?$/i.exec(val);
      if (m) {
        row.outWidth = Number(m[1]);
        row.outHeight = Number(m[2]);
        if (m[3]) row.unit = m[3].toLowerCase();
      }
    }
  }

  async function addMatrixDeliverable(rk: string, ck: string, templateRow?: R): Promise<void> {
    if (state.running) return;
    const baseRow = templateRow ?? state.rows.find((r) => Boolean(r.toolId));
    const next = deps.newRow();
    next.toolId = baseRow?.toolId ?? 'card';
    next.manifest = baseRow?.manifest ?? (await deps.loadManifest(next.toolId));
    next.format = baseRow?.format ?? state.format;
    next.unit = baseRow?.unit ?? state.unit;
    next.outWidth = baseRow?.outWidth;
    next.outHeight = baseRow?.outHeight;
    next.values = {};
    for (const inp of next.manifest?.inputs ?? []) {
      if (inp.default !== undefined) next.values[inp.id] = structuredClone(inp.default);
    }
    applyAxisValueToRow(next, rowAxis, rk);
    applyAxisValueToRow(next, colAxis, ck);
    state.rows.push(next);
    syncProHasRows(root, state.rows);
    deps.onRowsReplaced();
    await renderLens();
  }

  function makeMatrixAddButton(rk: string, ck: string, seedRow?: R): HTMLButtonElement {
    const addBtn = doc.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn--ghost btn--sm pro-matrix-add';
    addBtn.dataset.act = 'add-matrix-item';
    const label = `Add deliverable (${rk} / ${ck})`;
    addBtn.title = label;
    addBtn.setAttribute('aria-label', label);
    addBtn.textContent = '+';
    addBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      void addMatrixDeliverable(rk, ck, seedRow);
    });
    return addBtn;
  }

  function renderMatrixPanel(panel: HTMLElement): void {
    const pivot = buildMatrixPivot(state.rows, rowAxis, colAxis, { format: state.format, unit: state.unit });
    if (!pivot.cells.size) {
      panel.append(lensEmpty(doc, 'matrix', t('Compare campaign versions'),
        t('Each template row appears at the intersection of two choices, such as channel and language.'), buildEmptyStartersBar()));
      return;
    }
    const header = doc.createElement('div');
    header.className = 'pro-lens-header';
    const controls = doc.createElement('div');
    controls.className = 'pro-lens-controls';
    controls.append(
      makeAxisSelect(t('Rows'), rowAxis, (v) => { rowAxis = v; }),
      makeAxisSelect(t('Columns'), colAxis, (v) => { colAxis = v; }),
    );
    header.append(controls);
    const allActiveRows = state.rows.filter((r) => Boolean(r.toolId));
    const selectCell = matrixSelection(header, allActiveRows, deps.selection, state.running, rows => { void openRowsInMultiEdit(rows, host.state); });
    if (canOpenInMultiEdit(allActiveRows)) {
      const multiAllBtn = doc.createElement('button');
      multiAllBtn.type = 'button';
      multiAllBtn.className = 'btn btn--ghost btn--sm';
      multiAllBtn.dataset.action = 'open-matrix-all-multi';
      multiAllBtn.textContent = t('Edit side by side');
      multiAllBtn.disabled = state.running;
      multiAllBtn.addEventListener('click', () => {
        void openRowsInMultiEdit(allActiveRows, host.state);
      });
      header.append(multiAllBtn);
    }
    panel.append(header);

    const rowByUid = new Map(state.rows.map((r) => [r.uid, r]));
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
      const rowLabel = doc.createElement('span');
      rowLabel.textContent = rk;
      rowTh.append(rowLabel);
      const rowGroup = pivot.colKeys
        .flatMap((ck) => pivot.cells.get(`${rk}\u0000${ck}`)?.rows ?? [])
        .map((m) => rowByUid.get(m.uid))
        .filter((r): r is R => Boolean(r?.toolId));
      if (canOpenInMultiEdit(rowGroup)) {
        const rowMultiBtn = doc.createElement('button');
        rowMultiBtn.type = 'button';
        rowMultiBtn.className = 'btn btn--ghost btn--sm pro-matrix-row-multi';
        rowMultiBtn.dataset.action = 'open-matrix-row-multi';
        rowMultiBtn.dataset.matrixRow = rk;
        rowMultiBtn.textContent = t('Edit side by side');
        rowMultiBtn.disabled = state.running;
        rowMultiBtn.addEventListener('click', () => {
          void openRowsInMultiEdit(rowGroup, host.state);
        });
        rowTh.append(' ', rowMultiBtn);
      }
      tr.append(rowTh);
      for (const ck of pivot.colKeys) {
        const td = doc.createElement('td');
        const cell = pivot.cells.get(`${rk}\u0000${ck}`);
        if (!cell) {
          const emptyCell = doc.createElement('div');
          emptyCell.className = 'pro-matrix-empty-cell';
          const dash = doc.createElement('span');
          dash.className = 'pro-matrix-empty-dash';
          dash.textContent = '-';
          emptyCell.append(dash, makeMatrixAddButton(rk, ck));
          td.append(emptyCell);
        } else {
          const firstRow = rowByUid.get(cell.rows[0]!.uid);
          const cellCoord = `${rk}/${ck}/${cell.rows[0]!.uid}`;
          const box = doc.createElement('div');
          box.className = 'pro-matrix-cell';
          box.dataset.cellCoord = cellCoord;

          const cellTop = doc.createElement('div');
          cellTop.className = 'pro-matrix-cell-top';

          const itemsWrap = doc.createElement('div');
          itemsWrap.className = 'pro-matrix-items';
          const shownRows = cell.rows.slice(0, 2);
          for (const itemMeta of shownRows) {
            const rawRow = rowByUid.get(itemMeta.uid);
            const itemIssues = scheduleIssuesForMeta(itemMeta, rawRow?.values ?? {});
            const chip = doc.createElement('button');
            chip.type = 'button';
            chip.className = 'pro-matrix-item-chip';
            chip.title = `${itemMeta.title} (${itemMeta.tool} · ${itemMeta.format.toUpperCase()} · ${itemMeta.size})${itemIssues[0] ? ` - ${itemIssues[0].message}` : ''}`;
            const dot = doc.createElement('span');
            dot.className = `pro-matrix-dot ${itemIssues.length > 0 ? 'pro-matrix-dot--warn' : 'pro-matrix-dot--ok'}`;
            dot.setAttribute('aria-hidden', 'true');
            const labelSpan = doc.createElement('span');
            labelSpan.className = 'pro-matrix-item-label';
            labelSpan.textContent = itemMeta.title;
            chip.append(dot, labelSpan);
            chip.addEventListener('click', () => focusSheetRow(itemMeta.uid));
            itemsWrap.append(chip);
          }
          if (cell.rows.length > 2) {
            const more = doc.createElement('span');
            more.className = 'pro-matrix-more';
            more.textContent = `+${cell.rows.length - 2} more`;
            more.title = cell.rows.slice(2).map((r) => r.title).join(', ');
            itemsWrap.append(more);
          }

          const cellActions = doc.createElement('div');
          cellActions.className = 'pro-matrix-cell-acts';
          const askBtn = doc.createElement('button');
          askBtn.type = 'button';
          askBtn.className = 'btn btn--ghost btn--sm pro-matrix-cell-comment';
          askBtn.dataset.act = 'comment-cell';
          askBtn.title = t('Comment');
          askBtn.setAttribute('aria-label', t('Comment'));
          const commentGlyph = iconNode('messageCircle', doc);
          if (commentGlyph) askBtn.append(commentGlyph);
          else askBtn.textContent = t('Comment');
          askBtn.addEventListener('click', () => {
            openUnifiedThreadsDrawer({
              filter: 'anchored',
              draftSubjectKind: 'campaign-cell',
              draftSubjectId: cellCoord,
              draftAnchor: { kind: 'cell', surface: 'batch', cellCoordinate: cellCoord },
              draftWorkRef: { kind: 'cell', id: cellCoord, label: `${rk} · ${ck}`, routeHash: '#/pro' },
            });
          });
          cellActions.append(makeMatrixAddButton(rk, ck, firstRow), askBtn);
          cellTop.append(itemsWrap, cellActions);

          const meta = doc.createElement('span');
          meta.className = 'pro-matrix-meta';
          const formats = [...new Set(cell.rows.map((r) => r.format.toUpperCase()))].join(', ');
          meta.textContent = `${formats} · ${cell.rows[0]!.size}`;
          const btn = doc.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn--ghost btn--sm';
          btn.textContent = t('Open in sheet');
          btn.addEventListener('click', () => focusSheetRow(cell.rows[0]!.uid));
          box.append(cellTop, meta, btn);
          const cellGroup = cell.rows
            .map((m) => rowByUid.get(m.uid))
            .filter((r): r is R => Boolean(r?.toolId));
          selectCell?.(cellActions, cellGroup, `${rk} · ${ck}`);
          if (canOpenInMultiEdit(cellGroup)) {
            const cellMultiBtn = doc.createElement('button');
            cellMultiBtn.type = 'button';
            cellMultiBtn.className = 'btn btn--ghost btn--sm';
            cellMultiBtn.dataset.action = 'open-matrix-cell-multi';
            cellMultiBtn.textContent = t('Edit side by side');
            cellMultiBtn.disabled = state.running;
            cellMultiBtn.addEventListener('click', () => {
              void openRowsInMultiEdit(cellGroup, host.state);
            });
            box.append(cellMultiBtn);
          }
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

  /** Lays out the translated rows nobody has measured yet, then paints the panel again. */
  async function checkFits(panel: HTMLElement, gen: number): Promise<void> {
    fitCheck?.abort();
    const controller = new AbortController();
    fitCheck = controller;
    let status: HTMLElement | undefined;
    const measured = await measureRowFits(state.rows, host, { unit: state.unit }, {
      signal: controller.signal,
      onProgress: (done, total) => {
        if (gen !== paintGeneration) { controller.abort(); return; }
        if (!status) {
          status = doc.createElement('p');
          status.className = 'pro-lens-sub';
          status.setAttribute('role', 'status');
          panel.prepend(status);
        }
        status.textContent = tRaw('Checking fit: {n} of {total}', { n: done, total });
      },
    }).catch(() => false);
    if (measured && !disposed && gen === paintGeneration) void renderLens();
    else status?.remove();
  }

  async function renderExceptionsPanel(panel: HTMLElement, gen: number): Promise<void> {
    const { entries, cleanCount, totalActive } = await collectRowExceptions(state.rows, host, {
      format: state.format,
      unit: state.unit,
      dpi: state.dpi,
      profile: state.profile,
      bleed: state.bleed,
      marks: state.marks,
    });
    if (disposed || gen !== paintGeneration) return;
    applyExceptionsBadgeCount(entries.length);

    if (totalActive === 0) {
      const table = doc.createElement('button');
      table.type = 'button';
      table.className = 'btn btn--sm';
      table.textContent = t('Go to Table');
      table.addEventListener('click', () => {
        setLens('sheet');
        const target = root.querySelector<HTMLElement>('[data-template-trigger]') ?? root.querySelector<HTMLElement>('#pro-add-row');
        target?.focus();
      });
      panel.append(lensEmpty(doc, 'exceptions', t('No rows to check yet'),
        t('Choose a template in Table. Rows with export warnings or scheduling conflicts will appear here.'), table));
      return;
    }

    if (entries.length === 0) {
      panel.append(lensEmpty(doc, 'exceptions', t('No issues found'), cleanCount === 1
        ? t('One row passed the export and schedule checks.')
        : t('{count} rows passed the export and schedule checks.', { count: cleanCount })));
      return;
    }

    const summary = doc.createElement('p');
    summary.className = 'pro-lens-sub';
    summary.textContent = `${entries.length} need attention · ${cleanCount} clean`;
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
        li.textContent = issue.message;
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
      askBtn.textContent = t('Comment');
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
      const row = state.rows[entry.meta.rowIndex];
      if (row && textsToReview(row).some(text => text.state === 'draft')) {
        const accept = doc.createElement('button');
        accept.type = 'button';
        accept.className = 'btn btn--sm';
        accept.textContent = t('Accept');
        accept.setAttribute('aria-label', tRaw('Accept the translation of row {n}', { n: entry.meta.rowIndex + 1 }));
        accept.addEventListener('click', () => {
          const record = rowTranslation(row);
          if (!record || state.running) return;
          deps.beforeMutate?.();
          const drafts = textsToReview(row).filter(text => text.state === 'draft').map(({ key }) => [key, rowText(row, key)] as const);
          row.values = { ...row.values, [TRANSLATION_KEY]: acceptTranslation(record, new Map(drafts)) };
          const at = [...grid.children].indexOf(card);
          void renderLens().then(() => {
            const cards = lensHost?.querySelectorAll<HTMLElement>('.pro-lens-card .btn');
            (lensHost?.querySelectorAll<HTMLElement>('.pro-lens-card')[at]?.querySelector<HTMLElement>('.btn') ?? cards?.[0] ?? viewSelect)?.focus();
          });
        });
        cardActs.prepend(accept);
      }

      card.append(top, list, cardActs);
      grid.append(card);
    }
    panel.append(grid);
  }

  const socialCalendar = createSocialCalendarCoordinator({
    doc,
    state,
    newRow: deps.newRow,
    loadManifest: deps.loadManifest,
    extractRowMeta,
    buildCalendarGroups,
    focusSheetRow,
    onRowsReplaced: deps.onRowsReplaced,
    onStatusMessage: deps.onStatusMessage,
    pushScheduleToMobile: (items, announceResult) => pushScheduleToMobileSurfaces(items, announceResult),
    ...(deps.renderRowForPublish ? { renderRowForPublish: deps.renderRowForPublish } : {}),
    renderEmptyStarters: buildEmptyStartersBar,
    requestRepaint: () => {
      if (!disposed && currentLens === 'calendar') void renderLens();
    },
  });

  function renderCalendarPanel(panel: HTMLElement): void {
    socialCalendar.render(panel);
  }

  async function renderLens(): Promise<void> {
    if (disposed || !lensHost) return;
    syncProHasRows(root, state.rows);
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
      if (!disposed && gen === paintGeneration) void checkFits(panel, gen);
    } else if (currentLens === 'calendar') {
      renderCalendarPanel(panel);
    }
  }

  function setLens(next: BatchLensId): void {
    if (next === currentLens && (next === 'sheet' || (lensHost && lensHost.childElementCount > 0))) {
      return;
    }
    currentLens = next;
    void renderLens();
  }

  const onLensClick = (e: Event): void => {
    const btn = e.currentTarget as HTMLButtonElement;
    const targetLens = btn.dataset.proLens as BatchLensId | undefined;
    if (targetLens) setLens(targetLens);
  };
  const onViewChange = () => { if (viewSelect) setLens(viewSelect.value as BatchLensId); };
  viewSelect?.addEventListener('change', onViewChange);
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
      syncProHasRows(root, state.rows);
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

  syncProHasRows(root, state.rows);
  syncQuickExceptionsBadge();
  syncVisibility();

  return {
    refresh() {
      syncProHasRows(root, state.rows);
      syncQuickExceptionsBadge();
      if (currentLens !== 'sheet') void renderLens();
    },
    setLens,
    getLens: () => currentLens,
    connector,
    dispose() {
      disposed = true;
      fitCheck?.abort();
      socialCalendar.dispose();
      doc.defaultView?.removeEventListener('lolly:jump-anchor', onJumpAnchor);
      connector.dispose();
      viewSelect?.removeEventListener('change', onViewChange);
      for (const btn of lensButtons) btn.removeEventListener('click', onLensClick);
      importBomBtn?.removeEventListener('click', onImportBomClick);
      bomFileInput?.removeEventListener('change', onBomFileChange);
    },
  };
}
