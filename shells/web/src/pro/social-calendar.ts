// SPDX-License-Identifier: MPL-2.0
/**
 * Interactive Content Calendar & Social Media Coordinator for `/pro`.
 *
 * Provides `Agenda | Week | Month | Channels` sub-views, drag-and-drop date
 * scheduling, inline unscheduled slot assignment, Lolly Work campaign sync,
 * live webcal `.ics` token minting, and split Social Post Composer mounting.
 *
 * Built strictly with DOM element primitives (`createElement`, `textContent`,
 * `replaceChildren`) with zero raw HTML sinks.
 */

import { formatCampaignIcs, type CampaignIcsEntry } from '@lolly/engine';
import { SCHEDULE_STATUSES, type ScheduleStatusV1 } from '@lolly-tools/core/campaign-bom-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { t } from '../i18n.ts';
import {
  CANONICAL_SOCIAL_CHANNELS,
  deliverCalendarSlot,
  getCampaignCalendarProvider,
  getSocialChannelSpec,
  normalizeChannelId,
  subscribeCampaignCalendar,
  type PatchWorkSlotInput,
  type SocialChannelSpec,
  type SyncCalendarSlotInput,
  type WorkCalendarSlotItem,
} from '../lib/campaign-calendar.ts';
import { iconNode } from '../lib/icon-node.ts';
import { isTauriMobileShell } from '../lib/native-shell.ts';
import { composeSocialPostText, countGraphemes } from '../lib/send-target.ts';
import { ensureBuiltinSendTargets } from '../lib/send-targets-builtin.ts';
import { openUnifiedThreadsDrawer } from '../lib/workspace-social.ts';
import { safeHref } from '../utils.ts';
import type {
  CalendarGroup,
  CalendarScheduledItem,
  LensRowShape,
  RowMetaSummary,
} from './factory-lenses.ts';
import { editorialFromMeta, renderSocialComposerPanel } from './social-calendar-composer.ts';
import { saveBlob } from './zip.ts';

export type CalendarSubView = 'agenda' | 'week' | 'month' | 'channels';

export interface WeekDayBucket {
  dateBucket: string;
  weekdayLabel: string;
  items: CalendarScheduledItem[];
}

export interface MonthDayCell {
  dateBucket: string;
  inMonth: boolean;
  dayOfMonth: number;
  items: CalendarScheduledItem[];
}

export interface MonthCalendarGrid {
  monthKey: string;
  monthLabel: string;
  weeks: MonthDayCell[][];
}

export interface ChannelSwimlane {
  channel: string;
  spec: SocialChannelSpec;
  scheduled: CalendarScheduledItem[];
  unscheduled: RowMetaSummary[];
}

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatUtcDateKey(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function parseUtcDateKey(iso: string | undefined): Date | null {
  if (!iso || iso.length < 10) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function addUtcDays(dateIso: string, deltaDays: number): string {
  const base = parseUtcDateKey(dateIso) ?? new Date();
  return formatUtcDateKey(new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + deltaDays)));
}

export function addUtcMonths(monthIso: string, deltaMonths: number): string {
  const base = parseUtcDateKey(`${monthIso.slice(0, 7)}-01`) ?? new Date();
  const next = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + deltaMonths, 1));
  return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}`;
}

/** Monday `YYYY-MM-DD` (UTC) of the week containing `dateIso`. */
export function startOfUtcWeek(dateIso: string): string {
  const d = parseUtcDateKey(dateIso) ?? new Date();
  const dow = d.getUTCDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  return addUtcDays(formatUtcDateKey(d), diffToMon);
}

/** Preserve an item's existing time-of-day when dropped onto `targetDate`, or default to `09:00:00Z`. */
export function applyDropDateToPublishAt(existingPublishAt: string | undefined, targetDate: string): string {
  const cleanDate = targetDate.slice(0, 10);
  if (!existingPublishAt) return `${cleanDate}T09:00:00Z`;
  const tIdx = existingPublishAt.indexOf('T');
  return tIdx >= 0 ? `${cleanDate}${existingPublishAt.slice(tIdx)}` : `${cleanDate}T09:00:00Z`;
}

/** Build a 7-day Monday..Sunday week grid around `anchorDateIso` (or earliest scheduled item). */
export function buildWeekBuckets(
  items: readonly CalendarScheduledItem[],
  anchorDateIso?: string,
): WeekDayBucket[] {
  const seed = anchorDateIso || items[0]?.dateBucket || formatUtcDateKey(new Date());
  const monday = startOfUtcWeek(seed);
  const byDate = new Map<string, CalendarScheduledItem[]>();
  for (const item of items) {
    const list = byDate.get(item.dateBucket);
    if (list) list.push(item);
    else byDate.set(item.dateBucket, [item]);
  }
  return WEEKDAY_SHORT.map((wLabel, offset) => {
    const dateBucket = addUtcDays(monday, offset);
    return {
      dateBucket,
      weekdayLabel: `${wLabel} ${dateBucket.slice(5)}`,
      items: byDate.get(dateBucket) ?? [],
    };
  });
}

/** Build a Monday-first 7-column month calendar grid for `anchorMonthIso` (`YYYY-MM`). */
export function buildMonthBuckets(
  items: readonly CalendarScheduledItem[],
  anchorMonthIso?: string,
): MonthCalendarGrid {
  const seed = anchorMonthIso || items[0]?.dateBucket?.slice(0, 7) || formatUtcDateKey(new Date()).slice(0, 7);
  const firstDay = parseUtcDateKey(`${seed.slice(0, 7)}-01`) ?? new Date(Date.UTC(2027, 0, 1));
  const year = firstDay.getUTCFullYear();
  const monthIdx = firstDay.getUTCMonth();
  const monthKey = `${year}-${pad2(monthIdx + 1)}`;
  const monthLabel = `${MONTH_NAMES[monthIdx] ?? monthKey} ${year}`;

  const byDate = new Map<string, CalendarScheduledItem[]>();
  for (const item of items) {
    const list = byDate.get(item.dateBucket);
    if (list) list.push(item);
    else byDate.set(item.dateBucket, [item]);
  }

  const gridStart = startOfUtcWeek(`${monthKey}-01`);
  const lastOfMonth = new Date(Date.UTC(year, monthIdx + 1, 0));
  const weeks: MonthDayCell[][] = [];
  let cursor = gridStart;

  for (let w = 0; w < 6; w++) {
    const week: MonthDayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const parsed = parseUtcDateKey(cursor)!;
      week.push({
        dateBucket: cursor,
        inMonth: parsed.getUTCMonth() === monthIdx && parsed.getUTCFullYear() === year,
        dayOfMonth: parsed.getUTCDate(),
        items: byDate.get(cursor) ?? [],
      });
      cursor = addUtcDays(cursor, 1);
    }
    weeks.push(week);
    if (parseUtcDateKey(cursor)!.getTime() > lastOfMonth.getTime() && w >= 3) break;
  }

  return { monthKey, monthLabel, weeks };
}

/** Group scheduled and unscheduled deliverables into channel swimlanes. */
export function buildChannelSwimlanes(
  items: readonly CalendarScheduledItem[],
  unscheduled: readonly RowMetaSummary[],
): ChannelSwimlane[] {
  const laneMap = new Map<string, ChannelSwimlane>();
  const ensureLane = (rawChannel: string): ChannelSwimlane => {
    const ch = normalizeChannelId(rawChannel);
    const existing = laneMap.get(ch);
    if (existing) return existing;
    const created: ChannelSwimlane = {
      channel: ch,
      spec: getSocialChannelSpec(ch),
      scheduled: [],
      unscheduled: [],
    };
    laneMap.set(ch, created);
    return created;
  };

  for (const item of items) ensureLane(item.meta.channel).scheduled.push(item);
  for (const meta of unscheduled) ensureLane(meta.channel).unscheduled.push(meta);

  const orderIndex = (ch: string): number => {
    const idx = (CANONICAL_SOCIAL_CHANNELS as readonly string[]).indexOf(ch);
    return idx >= 0 ? idx : 99;
  };

  return [...laneMap.values()].sort((a, b) => {
    const diff = orderIndex(a.channel) - orderIndex(b.channel);
    return diff !== 0 ? diff : a.channel.localeCompare(b.channel);
  });
}

function slotCellCoord(meta: RowMetaSummary): string {
  return meta.workCellKey || `${meta.uid}/${meta.channel}/${meta.locale}`;
}

function shortTimeLabel(publishAt: string | undefined): string {
  if (!publishAt) return 'Unscheduled';
  const tIdx = publishAt.indexOf('T');
  return tIdx < 0 ? publishAt : publishAt.slice(tIdx + 1, tIdx + 6) + (publishAt.endsWith('Z') ? ' UTC' : '');
}

export interface RenderedDeliverablePayload {
  bytes: Uint8Array;
  name: string;
  format: string;
  mime: string;
}

export interface SocialCalendarCoordinatorDeps<R extends LensRowShape> {
  doc: Document;
  state: {
    rows: R[];
    format: string;
    unit: string;
    zipName: string;
    running: boolean;
  };
  newRow(): R;
  loadManifest(toolId: string): Promise<ToolManifest | null>;
  extractRowMeta(row: LensRowShape, index: number, defaults: { format: string; unit: string }): RowMetaSummary;
  buildCalendarGroups(
    rows: readonly LensRowShape[],
    defaults: { format: string; unit: string },
  ): { groups: CalendarGroup[]; icsEntries: CampaignIcsEntry[]; unscheduledCount: number };
  focusSheetRow(uid: string): void;
  onRowsReplaced(): void;
  onStatusMessage(msg: string, isError?: boolean): void;
  pushScheduleToMobile(items: readonly CalendarScheduledItem[], announceResult: boolean): Promise<void>;
  renderRowForPublish?: (uid: string) => Promise<RenderedDeliverablePayload | null>;
  renderEmptyStarters?: () => HTMLElement;
  requestRepaint(): void;
}

export interface SocialCalendarCoordinator {
  render(panel: HTMLElement): void;
  dispose(): void;
}

export function createSocialCalendarCoordinator<R extends LensRowShape>(
  deps: SocialCalendarCoordinatorDeps<R>,
): SocialCalendarCoordinator {
  const { doc, state } = deps;
  let subView: CalendarSubView = 'agenda';
  let channelFilter = 'all';
  let statusFilter = 'all';
  let anchorDateIso = '';
  let anchorMonthIso = '';
  let selectedUid: string | null = null;
  let draggedRowUid: string | null = null;
  let activeWorkCampaignId = '';
  let mintedWebcalUrl = '';
  let targetsPrimed = false;
  let busyUid: string | null = null;

  const unsubProvider = subscribeCampaignCalendar(() => deps.requestRepaint());

  function ensurePrimedTargets(): void {
    if (targetsPrimed) return;
    targetsPrimed = true;
    void ensureBuiltinSendTargets()
      .then(() => deps.requestRepaint())
      .catch(() => { /* optional personal connectors */ });
  }

  function findRow(uid: string): { row: R; index: number } | null {
    const index = state.rows.findIndex((r) => r.uid === uid);
    return index < 0 ? null : { row: state.rows[index]!, index };
  }

  function resolveWorkCampaignId(): string {
    if (activeWorkCampaignId) return activeWorkCampaignId;
    for (const r of state.rows) {
      const cid = r.values?.workCampaignId;
      if (typeof cid === 'string' && cid.trim()) {
        activeWorkCampaignId = cid.trim();
        return activeWorkCampaignId;
      }
    }
    return '';
  }

  function patchSlotInBackground(row: R, index: number, patch: PatchWorkSlotInput): void {
    const provider = getCampaignCalendarProvider();
    if (!provider?.isConnected()) return;
    const meta = deps.extractRowMeta(row, index, { format: state.format, unit: state.unit });
    const campaignId = meta.workCampaignId || resolveWorkCampaignId();
    const cellKey = meta.workCellKey;
    if (!campaignId || !cellKey) return;
    void provider.patchWorkSlot(campaignId, cellKey, patch).catch((err) => {
      deps.onStatusMessage(`Work calendar update failed: ${(err as Error).message}`, true);
    });
  }

  function scheduleRowOnDate(uid: string, targetDate: string): void {
    const found = findRow(uid);
    if (!found) return;
    const existing = typeof found.row.values.publishAt === 'string'
      ? found.row.values.publishAt
      : typeof found.row.values.scheduleDate === 'string'
        ? found.row.values.scheduleDate
        : undefined;
    const nextPublishAt = applyDropDateToPublishAt(existing, targetDate);
    found.row.values.publishAt = nextPublishAt;
    if (!found.row.values.status) found.row.values.status = 'planned';
    patchSlotInBackground(found.row, found.index, { publishAt: nextPublishAt });
    deps.requestRepaint();
  }

  function wireDropTarget(zone: HTMLElement, targetDate: string): void {
    zone.dataset.calendarDropDate = targetDate;
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      zone.classList.add('is-drop-target');
    });
    zone.addEventListener('dragleave', (e) => {
      const rel = e.relatedTarget;
      if (rel instanceof Node && zone.contains(rel)) return;
      zone.classList.remove('is-drop-target');
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('is-drop-target');
      const fromTransfer = e.dataTransfer?.getData('text/plain')?.trim();
      const uid = fromTransfer || draggedRowUid;
      draggedRowUid = null;
      if (uid) scheduleRowOnDate(uid, targetDate);
    });
  }

  function wireDraggableCard(card: HTMLElement, uid: string): void {
    card.draggable = true;
    card.dataset.rowUid = uid;
    card.addEventListener('dragstart', (e) => {
      draggedRowUid = uid;
      card.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', uid);
      }
    });
    card.addEventListener('dragend', () => {
      draggedRowUid = null;
      card.classList.remove('is-dragging');
    });
  }

  async function handleSyncWithWork(): Promise<void> {
    const provider = getCampaignCalendarProvider();
    if (!provider?.isConnected()) return;
    const activePairs = state.rows
      .map((row, idx) => ({ row, idx }))
      .filter((p) => Boolean(p.row.toolId));
    if (activePairs.length === 0) {
      await handleImportFromWork();
      return;
    }
    const slots: SyncCalendarSlotInput[] = activePairs.map(({ row, idx }) => {
      const meta = deps.extractRowMeta(row, idx, { format: state.format, unit: state.unit });
      return {
        cellKey: meta.workCellKey || `${meta.channel}-${meta.locale}-${meta.uid}`.replace(/[^A-Za-z0-9_.-]+/g, '-'),
        uid: row.uid,
        toolId: row.toolId,
        format: meta.format,
        title: meta.title,
        channel: meta.channel,
        locale: meta.locale,
        ...(meta.publishAt ? { publishAt: meta.publishAt } : {}),
        ...(meta.embargoUntil ? { embargoUntil: meta.embargoUntil } : {}),
        ...(meta.expiresAt ? { expiresAt: meta.expiresAt } : {}),
        ...(meta.timezone ? { timezone: meta.timezone } : {}),
        ...(meta.destinationId ? { destinationId: meta.destinationId } : {}),
        status: meta.status,
        ...(meta.assignee ? { assignee: meta.assignee } : {}),
        ...(meta.publishedUrl ? { publishedUrl: meta.publishedUrl } : {}),
        editorial: editorialFromMeta(meta),
        values: structuredClone(row.values),
      };
    });
    try {
      const existingCampaignId = resolveWorkCampaignId() || undefined;
      const name = state.zipName.trim() || 'Campaign Schedule';
      const res = await provider.syncCalendar({
        ...(existingCampaignId ? { campaignId: existingCampaignId } : {}),
        name,
        slots,
      });
      activeWorkCampaignId = res.campaign.id;
      activePairs.forEach(({ row }, i) => {
        row.values.workCampaignId = res.campaign.id;
        const matched = res.items[i] ?? res.items.find((it) => it.cellKey === slots[i]?.cellKey);
        row.values.workCellKey = matched?.cellKey ?? slots[i]!.cellKey!;
        if (matched?.deliveryState) row.values.deliveryState = matched.deliveryState;
        if (matched?.publishedUrl) row.values.publishedUrl = matched.publishedUrl;
      });
      deps.onStatusMessage(`Synced ${activePairs.length} calendar slot(s) with Lolly Work campaign "${res.campaign.name}".`);
      deps.requestRepaint();
    } catch (err) {
      deps.onStatusMessage(`Could not sync calendar with Lolly Work: ${(err as Error).message}`, true);
    }
  }

  async function applyImportedWorkItems(campaignName: string, campaignId: string, items: readonly WorkCalendarSlotItem[]): Promise<void> {
    const built: R[] = [];
    for (const item of items) {
      const row = deps.newRow();
      row.toolId = item.toolId;
      row.manifest = await deps.loadManifest(item.toolId);
      row.format = item.format;
      row.values = {
        ...(item.inputs ? structuredClone(item.inputs) : {}),
        ...(item.title ? { title: item.title } : {}),
        ...(item.channel ? { channel: item.channel } : {}),
        ...(item.locale ? { locale: item.locale } : {}),
        ...(item.publishAt ? { publishAt: item.publishAt } : {}),
        ...(item.embargoUntil ? { embargoUntil: item.embargoUntil } : {}),
        ...(item.expiresAt ? { expiresAt: item.expiresAt } : {}),
        ...(item.timezone ? { timezone: item.timezone } : {}),
        ...(item.destinationId ? { destinationId: item.destinationId } : {}),
        ...(item.status ? { status: item.status } : {}),
        ...(item.assignee ? { assignee: item.assignee } : {}),
        ...(item.publishedUrl ? { publishedUrl: item.publishedUrl } : {}),
        ...(item.deliveryState ? { deliveryState: item.deliveryState } : {}),
        ...(item.editorial?.postCopy ? { postCopy: item.editorial.postCopy } : {}),
        ...(item.editorial?.altText ? { altText: item.editorial.altText } : {}),
        ...(item.editorial?.ctaLabel ? { ctaLabel: item.editorial.ctaLabel } : {}),
        ...(item.editorial?.utmUrl ? { utmUrl: item.editorial.utmUrl } : {}),
        ...(item.editorial?.hashtags?.length ? { hashtags: [...item.editorial.hashtags] } : {}),
        workCampaignId: item.campaignId || campaignId,
        workCellKey: item.cellKey,
      };
      built.push(row);
    }
    if (built.length === 0) {
      deps.onStatusMessage('No campaign calendar slots found in Lolly Work.', true);
      return;
    }
    activeWorkCampaignId = campaignId;
    state.rows = built;
    if (!state.zipName.trim() && campaignName) state.zipName = campaignName;
    deps.onRowsReplaced();
    deps.onStatusMessage(`Imported ${built.length} slot(s) from Lolly Work campaign "${campaignName}".`);
    deps.requestRepaint();
  }

  async function handleImportFromWork(): Promise<void> {
    const provider = getCampaignCalendarProvider();
    if (!provider?.isConnected()) return;
    try {
      const targetCampaignId = resolveWorkCampaignId() || undefined;
      const res = await provider.listWorkCalendar(targetCampaignId ? { campaignId: targetCampaignId } : undefined);
      const chosenCampaign = res.campaigns[0];
      const campaignId = targetCampaignId || chosenCampaign?.id || res.items[0]?.campaignId || '';
      const campaignName = chosenCampaign?.name || res.items[0]?.campaignName || 'Work Campaign';
      const filtered = campaignId ? res.items.filter((i) => i.campaignId === campaignId) : res.items;
      await applyImportedWorkItems(campaignName, campaignId, filtered.length ? filtered : res.items);
    } catch (err) {
      deps.onStatusMessage(`Could not import calendar from Lolly Work: ${(err as Error).message}`, true);
    }
  }

  async function handleMintWebcalUrl(): Promise<void> {
    const provider = getCampaignCalendarProvider();
    const campaignId = resolveWorkCampaignId();
    if (!provider?.isConnected() || !campaignId) return;
    try {
      const res = await provider.mintWebcalUrl(campaignId);
      mintedWebcalUrl = res.url;
      await globalThis.navigator?.clipboard?.writeText?.(res.url).catch(() => {});
      deps.onStatusMessage(`Live .ics feed ready (rev ${res.calendarRev}): ${res.url}`);
      deps.requestRepaint();
    } catch (err) {
      deps.onStatusMessage(`Could not mint live .ics URL: ${(err as Error).message}`, true);
    }
  }

  function autoScheduleUnscheduled(unscheduledMetas: readonly RowMetaSummary[]): void {
    const baseDate = anchorDateIso || formatUtcDateKey(new Date(Date.now() + 86_400_000));
    unscheduledMetas.forEach((meta, idx) => {
      const found = findRow(meta.uid);
      if (!found) return;
      const nextIso = `${addUtcDays(baseDate, idx)}T09:00:00Z`;
      found.row.values.publishAt = nextIso;
      if (!found.row.values.status) found.row.values.status = 'planned';
      patchSlotInBackground(found.row, found.index, { publishAt: nextIso });
    });
    deps.onStatusMessage(`Scheduled ${unscheduledMetas.length} deliverable(s) starting ${baseDate}.`);
    deps.requestRepaint();
  }

  function renderSlotCard(item: CalendarScheduledItem, compact = false): HTMLElement {
    const { meta, issues } = item;
    const cellCoord = slotCellCoord(meta);
    const spec = getSocialChannelSpec(meta.channel);
    const composed = composeSocialPostText(editorialFromMeta(meta), '');
    const usedChars = countGraphemes(composed);

    const card = doc.createElement('article');
    card.className = `pro-lens-card pro-cal-card${selectedUid === meta.uid ? ' is-selected' : ''}${compact ? ' pro-cal-card--compact' : ''}`;
    card.dataset.cellCoord = cellCoord;
    wireDraggableCard(card, meta.uid);

    const top = doc.createElement('div');
    top.className = 'pro-lens-card-top';
    const titleBtn = doc.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'pro-cal-card-title-btn';
    titleBtn.textContent = meta.title;
    titleBtn.addEventListener('click', () => {
      selectedUid = meta.uid;
      deps.requestRepaint();
    });

    const badges = doc.createElement('div');
    badges.className = 'pro-cal-badges';
    const chBadge = doc.createElement('span');
    const hasErr = issues.some((i) => i.tone === 'error');
    chBadge.className = `pro-lens-badge ${hasErr ? 'pro-lens-badge--error' : ''}`;
    chBadge.textContent = spec.label;
    const stBadge = doc.createElement('span');
    stBadge.className = `pro-lens-badge pro-cal-status pro-cal-status--${meta.status}`;
    stBadge.textContent = meta.status;
    badges.append(chBadge, stBadge);
    top.append(titleBtn, badges);
    card.append(top);

    const detail = doc.createElement('p');
    detail.className = 'pro-lens-sub';
    detail.textContent = compact
      ? `${shortTimeLabel(meta.publishAt)} · ${meta.format.toUpperCase()}`
      : `${meta.publishAt} · ${meta.locale} · ${meta.format.toUpperCase()} (${meta.size})`;
    card.append(detail);

    if (meta.postCopy && !compact) {
      const snippet = doc.createElement('p');
      snippet.className = 'pro-cal-snippet';
      snippet.textContent = meta.postCopy.length > 140 ? `${meta.postCopy.slice(0, 139)}…` : meta.postCopy;
      card.append(snippet);
    }

    const metaRow = doc.createElement('div');
    metaRow.className = 'pro-cal-meta-row';
    if (usedChars > 0) {
      const charChip = doc.createElement('span');
      charChip.className = `pro-cal-chip${usedChars > spec.maxCopy ? ' pro-cal-chip--error' : ''}`;
      charChip.textContent = `${usedChars}/${spec.maxCopy}`;
      metaRow.append(charChip);
    }
    if (meta.assignee) {
      const assigneeChip = doc.createElement('span');
      assigneeChip.className = 'pro-cal-chip';
      assigneeChip.textContent = meta.assignee.startsWith('@') ? meta.assignee : `@${meta.assignee}`;
      metaRow.append(assigneeChip);
    }
    if (meta.publishedUrl && /^https?:\/\//i.test(meta.publishedUrl) && safeHref(meta.publishedUrl)) {
      const pubLink = doc.createElement('a');
      pubLink.className = 'pro-cal-pub-link';
      pubLink.href = meta.publishedUrl;
      pubLink.target = '_blank';
      pubLink.rel = 'noopener noreferrer';
      pubLink.textContent = t('Published');
      const extGlyph = iconNode('externalLink', doc);
      if (extGlyph) pubLink.append(' ', extGlyph);
      metaRow.append(pubLink);
    }
    if (metaRow.childNodes.length > 0) card.append(metaRow);

    if (issues.length > 0 && !compact) {
      const list = doc.createElement('ul');
      list.className = 'pro-lens-findings';
      for (const iss of issues) {
        const li = doc.createElement('li');
        li.textContent = iss.message;
        list.append(li);
      }
      card.append(list);
    }

    const actions = doc.createElement('div');
    actions.className = 'pro-lens-controls pro-cal-card-actions';

    const composeBtn = doc.createElement('button');
    composeBtn.type = 'button';
    composeBtn.className = 'btn btn--ghost btn--sm';
    composeBtn.dataset.calAct = 'compose';
    composeBtn.textContent = t('Compose & post');
    composeBtn.addEventListener('click', () => {
      selectedUid = meta.uid;
      deps.requestRepaint();
    });
    actions.append(composeBtn);

    if (!compact) {
      const commentBtn = doc.createElement('button');
      commentBtn.type = 'button';
      commentBtn.className = 'btn btn--ghost btn--sm';
      commentBtn.dataset.act = 'comment-cell';
      commentBtn.textContent = t('Comment');
      commentBtn.addEventListener('click', () => {
        openUnifiedThreadsDrawer({
          filter: 'anchored',
          draftSubjectKind: 'campaign-cell',
          draftSubjectId: cellCoord,
          draftAnchor: { kind: 'cell', surface: 'batch', cellCoordinate: cellCoord },
          draftWorkRef: { kind: 'cell', id: cellCoord, label: meta.title, routeHash: '#/pro' },
        });
      });

      const sheetBtn = doc.createElement('button');
      sheetBtn.type = 'button';
      sheetBtn.className = 'btn btn--ghost btn--sm';
      sheetBtn.textContent = t('Open in sheet');
      sheetBtn.addEventListener('click', () => deps.focusSheetRow(meta.uid));

      actions.append(commentBtn, sheetBtn);
    }

    card.append(actions);
    return card;
  }

  function renderUnscheduledTray(unscheduled: readonly RowMetaSummary[]): HTMLElement {
    const tray = doc.createElement('section');
    tray.className = 'pro-cal-unscheduled';

    const head = doc.createElement('div');
    head.className = 'pro-lens-header';
    const title = doc.createElement('h3');
    title.className = 'pro-calendar-date';
    title.textContent = `${t('Unscheduled deliverables')} (${unscheduled.length})`;

    const autoBtn = doc.createElement('button');
    autoBtn.type = 'button';
    autoBtn.className = 'btn btn--ghost btn--sm';
    autoBtn.dataset.calAct = 'auto-schedule';
    autoBtn.textContent = t('Schedule unscheduled');
    autoBtn.addEventListener('click', () => autoScheduleUnscheduled(unscheduled));
    head.append(title, autoBtn);
    tray.append(head);

    const list = doc.createElement('div');
    list.className = 'pro-cal-unscheduled-grid';
    for (const meta of unscheduled) {
      const itemEl = doc.createElement('div');
      itemEl.className = 'pro-cal-unscheduled-card';
      itemEl.dataset.cellCoord = slotCellCoord(meta);
      wireDraggableCard(itemEl, meta.uid);

      const label = doc.createElement('button');
      label.type = 'button';
      label.className = 'pro-cal-card-title-btn';
      label.textContent = `${meta.title} (${getSocialChannelSpec(meta.channel).label})`;
      label.addEventListener('click', () => {
        selectedUid = meta.uid;
        deps.requestRepaint();
      });

      const controls = doc.createElement('div');
      controls.className = 'pro-lens-controls';
      const dateInput = doc.createElement('input');
      dateInput.type = 'date';
      dateInput.className = 'field-input field-input--auto field-input--sm';
      dateInput.setAttribute('aria-label', `${t('Schedule date for')} ${meta.title}`);
      dateInput.addEventListener('change', () => {
        if (dateInput.value) scheduleRowOnDate(meta.uid, dateInput.value);
      });

      const editBtn = doc.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn--ghost btn--sm';
      editBtn.textContent = t('Edit in sheet');
      editBtn.addEventListener('click', () => deps.focusSheetRow(meta.uid));

      controls.append(dateInput, editBtn);
      itemEl.append(label, controls);
      list.append(itemEl);
    }
    tray.append(list);
    return tray;
  }

  function renderAgendaSubView(
    container: HTMLElement,
    groups: readonly CalendarGroup[],
    isTotallyEmpty: boolean,
  ): void {
    if (groups.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'pro-lens-empty';
      const copy = doc.createElement('p');
      copy.className = 'pro-lens-empty-copy';
      copy.textContent = isTotallyEmpty
        ? t('Start with a sample campaign, import a campaign plan, or connect a sheet to schedule calendar slots.')
        : t('Add a schedule or date column, drag an unscheduled deliverable onto a date, or import a campaign plan to view calendar slots.');
      empty.append(copy);
      if (isTotallyEmpty && deps.renderEmptyStarters) {
        empty.append(deps.renderEmptyStarters());
      }
      container.append(empty);
      return;
    }
    for (const group of groups) {
      const daySection = doc.createElement('section');
      daySection.className = 'pro-calendar-day';
      wireDropTarget(daySection, group.dateBucket);

      const dayHeading = doc.createElement('h3');
      dayHeading.className = 'pro-calendar-date';
      dayHeading.textContent = group.dateBucket;
      daySection.append(dayHeading);

      const cards = doc.createElement('div');
      cards.className = 'pro-lens-cards';
      for (const item of group.items) cards.append(renderSlotCard(item, false));
      daySection.append(cards);
      container.append(daySection);
    }
  }

  function renderWeekSubView(container: HTMLElement, items: readonly CalendarScheduledItem[]): void {
    const buckets = buildWeekBuckets(items, anchorDateIso || undefined);
    if (!anchorDateIso && buckets[0]) anchorDateIso = buckets[0].dateBucket;

    const nav = doc.createElement('div');
    nav.className = 'pro-lens-controls';
    const prevBtn = doc.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn--ghost btn--sm';
    prevBtn.textContent = t('Previous week');
    prevBtn.addEventListener('click', () => {
      anchorDateIso = addUtcDays(buckets[0]!.dateBucket, -7);
      deps.requestRepaint();
    });
    const rangeLabel = doc.createElement('span');
    rangeLabel.className = 'pro-cal-period-label';
    rangeLabel.textContent = `${buckets[0]!.dateBucket} - ${buckets[6]!.dateBucket}`;
    const nextBtn = doc.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn btn--ghost btn--sm';
    nextBtn.textContent = t('Next week');
    nextBtn.addEventListener('click', () => {
      anchorDateIso = addUtcDays(buckets[0]!.dateBucket, 7);
      deps.requestRepaint();
    });
    nav.append(prevBtn, rangeLabel, nextBtn);
    container.append(nav);

    const weekGrid = doc.createElement('div');
    weekGrid.className = 'pro-cal-week-grid';
    for (const col of buckets) {
      const colEl = doc.createElement('div');
      colEl.className = 'pro-cal-day-col';
      wireDropTarget(colEl, col.dateBucket);

      const head = doc.createElement('div');
      head.className = 'pro-cal-day-col-head';
      head.textContent = col.weekdayLabel;
      colEl.append(head);

      const stack = doc.createElement('div');
      stack.className = 'pro-cal-day-stack';
      for (const item of col.items) stack.append(renderSlotCard(item, true));
      colEl.append(stack);
      weekGrid.append(colEl);
    }
    container.append(weekGrid);
  }

  function renderMonthSubView(container: HTMLElement, items: readonly CalendarScheduledItem[]): void {
    const grid = buildMonthBuckets(items, anchorMonthIso || undefined);
    if (!anchorMonthIso) anchorMonthIso = grid.monthKey;

    const nav = doc.createElement('div');
    nav.className = 'pro-lens-controls';
    const prevBtn = doc.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn--ghost btn--sm';
    prevBtn.textContent = t('Previous month');
    prevBtn.addEventListener('click', () => {
      anchorMonthIso = addUtcMonths(grid.monthKey, -1);
      deps.requestRepaint();
    });
    const label = doc.createElement('span');
    label.className = 'pro-cal-period-label';
    label.textContent = grid.monthLabel;
    const nextBtn = doc.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn btn--ghost btn--sm';
    nextBtn.textContent = t('Next month');
    nextBtn.addEventListener('click', () => {
      anchorMonthIso = addUtcMonths(grid.monthKey, 1);
      deps.requestRepaint();
    });
    nav.append(prevBtn, label, nextBtn);
    container.append(nav);

    const monthBoard = doc.createElement('div');
    monthBoard.className = 'pro-cal-month-grid';
    for (const wd of WEEKDAY_SHORT) {
      const wdEl = doc.createElement('div');
      wdEl.className = 'pro-cal-month-weekday';
      wdEl.textContent = wd;
      monthBoard.append(wdEl);
    }
    for (const week of grid.weeks) {
      for (const cell of week) {
        const cellEl = doc.createElement('div');
        cellEl.className = `pro-cal-month-cell${cell.inMonth ? '' : ' is-outside-month'}`;
        wireDropTarget(cellEl, cell.dateBucket);

        const num = doc.createElement('div');
        num.className = 'pro-cal-month-daynum';
        num.textContent = String(cell.dayOfMonth);
        cellEl.append(num);

        const stack = doc.createElement('div');
        stack.className = 'pro-cal-day-stack';
        for (const item of cell.items) stack.append(renderSlotCard(item, true));
        cellEl.append(stack);
        monthBoard.append(cellEl);
      }
    }
    container.append(monthBoard);
  }

  function renderChannelsSubView(
    container: HTMLElement,
    items: readonly CalendarScheduledItem[],
    unscheduled: readonly RowMetaSummary[],
    isTotallyEmpty: boolean,
  ): void {
    const lanes = buildChannelSwimlanes(items, unscheduled);
    if (lanes.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'pro-lens-empty';
      const copy = doc.createElement('p');
      copy.className = 'pro-lens-empty-copy';
      copy.textContent = isTotallyEmpty
        ? t('Start with a sample campaign, import a campaign plan, or connect a sheet to schedule calendar slots.')
        : t('No deliverables match the selected channel or status filters.');
      empty.append(copy);
      if (isTotallyEmpty && deps.renderEmptyStarters) {
        empty.append(deps.renderEmptyStarters());
      }
      container.append(empty);
      return;
    }
    const lanesWrap = doc.createElement('div');
    lanesWrap.className = 'pro-cal-lanes';
    for (const lane of lanes) {
      const section = doc.createElement('section');
      section.className = 'pro-cal-lane';
      const head = doc.createElement('div');
      head.className = 'pro-lens-header';
      const h3 = doc.createElement('h3');
      h3.className = 'pro-calendar-date';
      h3.textContent = `${lane.spec.label} · max ${lane.spec.maxCopy} chars · ${lane.scheduled.length} scheduled${lane.unscheduled.length ? `, ${lane.unscheduled.length} unscheduled` : ''}`;
      head.append(h3);
      section.append(head);

      const cards = doc.createElement('div');
      cards.className = 'pro-lens-cards';
      for (const item of lane.scheduled) cards.append(renderSlotCard(item, false));
      section.append(cards);
      lanesWrap.append(section);
    }
    container.append(lanesWrap);
  }

  async function publishSlot(
    row: R,
    rowIndex: number,
    mode: 'schedule-work' | 'post-now' | 'copy-pack',
  ): Promise<void> {
    if (busyUid) return;
    const meta = deps.extractRowMeta(row, rowIndex, { format: state.format, unit: state.unit });
    const spec = getSocialChannelSpec(meta.channel);
    const editorial = editorialFromMeta(meta);
    const composed = composeSocialPostText(editorial, meta.title, spec.maxCopy);

    if (mode === 'copy-pack') {
      busyUid = row.uid;
      try {
        await globalThis.navigator?.clipboard?.writeText?.(composed).catch(() => {});
        if (deps.renderRowForPublish) {
          const rendered = await deps.renderRowForPublish(row.uid);
          if (rendered) {
            saveBlob(new Blob([rendered.bytes as BlobPart], { type: rendered.mime }), `${rendered.name}.${rendered.format}`);
          }
        }
        deps.onStatusMessage(`Copied ${spec.label} post copy (${countGraphemes(composed)} chars) to clipboard.`);
      } catch (err) {
        deps.onStatusMessage(`Could not prepare social pack: ${(err as Error).message}`, true);
      } finally {
        busyUid = null;
        deps.requestRepaint();
      }
      return;
    }

    const destId = meta.destinationId;
    if (!destId) {
      deps.onStatusMessage('Choose a target destination before publishing.', true);
      return;
    }
    if (!deps.renderRowForPublish) {
      deps.onStatusMessage('Deliverable rendering is not available in this session.', true);
      return;
    }
    if (mode === 'schedule-work') {
      const pubMs = meta.publishAt ? Date.parse(meta.publishAt) : Number.NaN;
      if (!destId.startsWith('org:') || !Number.isFinite(pubMs) || pubMs <= Date.now()) {
        deps.onStatusMessage('Schedule in Work requires a governed workspace destination and a future publish time.', true);
        return;
      }
    }

    busyUid = row.uid;
    deps.requestRepaint();
    try {
      const rendered = await deps.renderRowForPublish(row.uid);
      if (!rendered) {
        deps.onStatusMessage('Pick an exportable tool on this row before publishing.', true);
        return;
      }
      const outcome = await deliverCalendarSlot(destId, {
        ...rendered,
        editorial,
        schedule: {
          ...(mode === 'schedule-work' && meta.publishAt ? { publishAt: meta.publishAt } : {}),
          ...(meta.timezone ? { timezone: meta.timezone } : {}),
          ...(meta.embargoUntil ? { embargoUntil: meta.embargoUntil } : {}),
          channel: meta.channel,
        },
      });
      const nextStatus: ScheduleStatusV1 = mode === 'schedule-work' ? 'scheduled' : 'published';
      const nextDeliveryState = mode === 'schedule-work' ? 'queued' : 'delivered';
      row.values.status = nextStatus;
      row.values.deliveryState = nextDeliveryState;
      if (outcome.url) row.values.publishedUrl = outcome.url;
      patchSlotInBackground(row, rowIndex, {
        status: nextStatus,
        deliveryState: nextDeliveryState,
        destinationId: destId,
        ...(outcome.url ? { publishedUrl: outcome.url } : {}),
        editorial,
      });
      deps.onStatusMessage(outcome.label);
    } catch (err) {
      deps.onStatusMessage(`Publish failed: ${(err as Error).message}`, true);
    } finally {
      busyUid = null;
      deps.requestRepaint();
    }
  }

  function render(panel: HTMLElement): void {
    ensurePrimedTargets();
    const { groups, icsEntries, unscheduledCount } = deps.buildCalendarGroups(state.rows, {
      format: state.format,
      unit: state.unit,
    });
    const allScheduled = groups.flatMap((g) => g.items);
    const allUnscheduled: RowMetaSummary[] = [];
    state.rows.forEach((row, idx) => {
      if (!row.toolId) return;
      const m = deps.extractRowMeta(row, idx, { format: state.format, unit: state.unit });
      if (!m.publishAt) allUnscheduled.push(m);
    });

    const matchesFilters = (meta: RowMetaSummary): boolean => {
      if (channelFilter !== 'all' && normalizeChannelId(meta.channel) !== channelFilter) return false;
      if (statusFilter !== 'all' && meta.status !== statusFilter) return false;
      return true;
    };

    const filteredGroups: CalendarGroup[] = groups
      .map((g) => ({ dateBucket: g.dateBucket, items: g.items.filter((i) => matchesFilters(i.meta)) }))
      .filter((g) => g.items.length > 0);
    const filteredScheduled = filteredGroups.flatMap((g) => g.items);
    const filteredUnscheduled = allUnscheduled.filter(matchesFilters);

    const provider = getCampaignCalendarProvider();
    const workConnected = Boolean(provider?.isConnected());
    const campaignId = resolveWorkCampaignId();

    const topBar = doc.createElement('div');
    topBar.className = 'pro-lens-header pro-cal-topbar';

    const leftControls = doc.createElement('div');
    leftControls.className = 'pro-lens-controls';

    const viewSwitch = doc.createElement('div');
    viewSwitch.className = 'pro-lens-bar';
    viewSwitch.setAttribute('role', 'group');
    viewSwitch.setAttribute('aria-label', t('Calendar layout'));
    for (const [id, label] of [
      ['agenda', t('Agenda')],
      ['week', t('Week')],
      ['month', t('Month')],
      ['channels', t('Channels')],
    ] as Array<[CalendarSubView, string]>) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--ghost btn--sm';
      btn.dataset.calView = id;
      btn.setAttribute('aria-pressed', String(subView === id));
      btn.textContent = label;
      btn.addEventListener('click', () => {
        subView = id;
        deps.requestRepaint();
      });
      viewSwitch.append(btn);
    }
    leftControls.append(viewSwitch);

    const chFilterSel = doc.createElement('select');
    chFilterSel.className = 'field-select field-select--auto field-select--sm';
    chFilterSel.dataset.calFilter = 'channel';
    chFilterSel.setAttribute('aria-label', t('Filter by channel'));
    const allChOpt = doc.createElement('option');
    allChOpt.value = 'all';
    allChOpt.textContent = t('All channels');
    chFilterSel.append(allChOpt);
    const presentChannels = new Set<string>(CANONICAL_SOCIAL_CHANNELS);
    for (const s of allScheduled) presentChannels.add(normalizeChannelId(s.meta.channel));
    for (const u of allUnscheduled) presentChannels.add(normalizeChannelId(u.channel));
    for (const ch of presentChannels) {
      const opt = doc.createElement('option');
      opt.value = ch;
      opt.textContent = getSocialChannelSpec(ch).label;
      opt.selected = channelFilter === ch;
      chFilterSel.append(opt);
    }
    chFilterSel.addEventListener('change', () => {
      channelFilter = chFilterSel.value;
      deps.requestRepaint();
    });

    const stFilterSel = doc.createElement('select');
    stFilterSel.className = 'field-select field-select--auto field-select--sm';
    stFilterSel.dataset.calFilter = 'status';
    stFilterSel.setAttribute('aria-label', t('Filter by status'));
    const allStOpt = doc.createElement('option');
    allStOpt.value = 'all';
    allStOpt.textContent = t('All statuses');
    stFilterSel.append(allStOpt);
    for (const st of SCHEDULE_STATUSES) {
      const opt = doc.createElement('option');
      opt.value = st;
      opt.textContent = st;
      opt.selected = statusFilter === st;
      stFilterSel.append(opt);
    }
    stFilterSel.addEventListener('change', () => {
      statusFilter = stFilterSel.value;
      deps.requestRepaint();
    });
    leftControls.append(chFilterSel, stFilterSel);

    const actions = doc.createElement('div');
    actions.className = 'pro-lens-controls';

    if (workConnected) {
      const hasActiveRows = state.rows.some((r) => Boolean(r.toolId));
      const syncWorkBtn = doc.createElement('button');
      syncWorkBtn.type = 'button';
      syncWorkBtn.className = 'btn btn--ghost btn--sm';
      syncWorkBtn.dataset.calAct = 'sync-work';
      syncWorkBtn.textContent = hasActiveRows ? t('Sync with Work') : t('Import from Work');
      syncWorkBtn.addEventListener('click', () => {
        void handleSyncWithWork();
      });
      actions.append(syncWorkBtn);

      if (hasActiveRows) {
        const pullBtn = doc.createElement('button');
        pullBtn.type = 'button';
        pullBtn.className = 'btn btn--ghost btn--sm';
        pullBtn.dataset.calAct = 'import-work';
        pullBtn.textContent = t('Import from Work');
        pullBtn.addEventListener('click', () => {
          void handleImportFromWork();
        });
        actions.append(pullBtn);
      }

      if (campaignId) {
        const webcalBtn = doc.createElement('button');
        webcalBtn.type = 'button';
        webcalBtn.className = 'btn btn--ghost btn--sm';
        webcalBtn.dataset.calAct = 'mint-webcal';
        webcalBtn.textContent = t('Live .ics URL');
        webcalBtn.addEventListener('click', () => {
          void handleMintWebcalUrl();
        });
        actions.append(webcalBtn);
      }
    }

    if (isTauriMobileShell()) {
      const syncBtn = doc.createElement('button');
      syncBtn.type = 'button';
      syncBtn.className = 'btn btn--ghost btn--sm';
      syncBtn.dataset.proSyncWidget = '1';
      syncBtn.textContent = t('Sync to widget');
      syncBtn.addEventListener('click', () => {
        void deps.pushScheduleToMobile(allScheduled, true);
      });
      actions.append(syncBtn);
    }

    const exportBtn = doc.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'btn btn--primary btn--sm';
    exportBtn.dataset.calAct = 'export-ics';
    exportBtn.disabled = icsEntries.length === 0;
    exportBtn.textContent = t('Export .ics');
    exportBtn.addEventListener('click', () => {
      const calendarName = state.zipName.trim() || 'Lolly Campaign Schedule';
      const ics = formatCampaignIcs(icsEntries, { calendarName });
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      saveBlob(blob, `${(state.zipName.trim() || 'lolly-schedule').replace(/[^a-zA-Z0-9._-]+/g, '-')}.ics`);
    });
    actions.append(exportBtn);

    topBar.append(leftControls, actions);
    panel.append(topBar);

    const healthBar = doc.createElement('div');
    healthBar.className = 'pro-cal-health-bar';
    const warningCount = allScheduled.reduce((acc, item) => acc + item.issues.length, 0);
    const summaryText = doc.createElement('p');
    summaryText.className = 'pro-lens-sub';
    const parts = [`${icsEntries.length} scheduled`];
    if (unscheduledCount > 0) parts.push(`${unscheduledCount} unscheduled`);
    if (warningCount > 0) parts.push(`${warningCount} schedule or channel notice${warningCount === 1 ? '' : 's'}`);
    if (workConnected) {
      const ws = provider?.workspaceLabel() || 'Lolly Work';
      parts.push(campaignId ? `${ws} · synced (${campaignId})` : `${ws} · ready to sync`);
    }
    summaryText.textContent = parts.join(' · ');
    healthBar.append(summaryText);

    if (mintedWebcalUrl) {
      const feedBadge = doc.createElement('span');
      feedBadge.className = 'pro-cal-chip';
      feedBadge.textContent = `Feed: ${mintedWebcalUrl}`;
      healthBar.append(feedBadge);
    }
    panel.append(healthBar);

    const selectedPair = selectedUid ? findRow(selectedUid) : null;
    if (selectedUid && !selectedPair?.row.toolId) selectedUid = null;

    const workspace = doc.createElement('div');
    workspace.className = `pro-cal-workspace${selectedPair ? ' pro-cal-workspace--split' : ''}`;

    const isTotallyEmpty = groups.length === 0 && allUnscheduled.length === 0;
    const mainCol = doc.createElement('div');
    mainCol.className = 'pro-cal-main';
    if (filteredUnscheduled.length > 0) mainCol.append(renderUnscheduledTray(filteredUnscheduled));

    if (subView === 'agenda') renderAgendaSubView(mainCol, filteredGroups, isTotallyEmpty);
    else if (subView === 'week') {
      if (isTotallyEmpty && deps.renderEmptyStarters) {
        const empty = doc.createElement('div');
        empty.className = 'pro-lens-empty';
        const copy = doc.createElement('p');
        copy.className = 'pro-lens-empty-copy';
        copy.textContent = t('Start with a sample campaign, import a campaign plan, or connect a sheet to schedule calendar slots.');
        empty.append(copy, deps.renderEmptyStarters());
        mainCol.append(empty);
      }
      renderWeekSubView(mainCol, filteredScheduled);
    } else if (subView === 'month') {
      if (isTotallyEmpty && deps.renderEmptyStarters) {
        const empty = doc.createElement('div');
        empty.className = 'pro-lens-empty';
        const copy = doc.createElement('p');
        copy.className = 'pro-lens-empty-copy';
        copy.textContent = t('Start with a sample campaign, import a campaign plan, or connect a sheet to schedule calendar slots.');
        empty.append(copy, deps.renderEmptyStarters());
        mainCol.append(empty);
      }
      renderMonthSubView(mainCol, filteredScheduled);
    } else renderChannelsSubView(mainCol, filteredScheduled, filteredUnscheduled, isTotallyEmpty);

    workspace.append(mainCol);
    if (selectedPair) {
      workspace.append(renderSocialComposerPanel({
        doc,
        row: selectedPair.row,
        rowIndex: selectedPair.index,
        rows: state.rows,
        format: state.format,
        unit: state.unit,
        zipName: state.zipName,
        campaignId,
        isBusy: busyUid === selectedPair.row.uid,
        extractRowMeta: deps.extractRowMeta,
        patchSlotInBackground,
        onClose: () => {
          selectedUid = null;
          deps.requestRepaint();
        },
        onStatusMessage: deps.onStatusMessage,
        onPublish: (mode) => {
          void publishSlot(selectedPair.row, selectedPair.index, mode);
        },
        requestRepaint: deps.requestRepaint,
      }));
    }
    panel.append(workspace);
  }

  return {
    render,
    dispose() {
      unsubProvider();
    },
  };
}
