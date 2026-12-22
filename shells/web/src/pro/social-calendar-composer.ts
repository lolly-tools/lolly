// SPDX-License-Identifier: MPL-2.0
/**
 * Split Social Post Composer & Coordinator panel for `/pro` Calendar slots.
 *
 * Built strictly with DOM element primitives (`createElement`, `textContent`)
 * and zero raw HTML sinks.
 */

import { buildUtmUrl, synthesizeAltText } from '@lolly/engine';
import { SCHEDULE_STATUSES, type ScheduleStatusV1 } from '@lolly-tools/core/campaign-bom-v1';
import { t } from '../i18n.ts';
import {
  CANONICAL_SOCIAL_CHANNELS,
  getCampaignCalendarProvider,
  getSocialChannelSpec,
  listSocialDestinations,
  normalizeChannelId,
  parseHashtagTokens,
  type PatchWorkSlotInput,
  type SlotResults,
} from '../lib/campaign-calendar.ts';
import {
  composeSocialPostText,
  countGraphemes,
  normalizeHashtags,
  type SendEditorial,
} from '../lib/send-target.ts';
import { getWorkspacePeers } from '../lib/workspace-social.ts';
import type { LensRowShape, RowMetaSummary } from './factory-lenses.ts';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoToDatetimeLocal(iso: string | undefined): string {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso)) return iso.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return `${iso}T09:00`;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

function datetimeLocalToIsoUtc(localVal: string): string | undefined {
  const trimmed = localVal.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00Z`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}Z`;
  return trimmed;
}

export function editorialFromMeta(meta: RowMetaSummary): SendEditorial {
  return {
    ...(meta.title ? { title: meta.title } : {}),
    ...(meta.postCopy ? { postCopy: meta.postCopy } : {}),
    ...(meta.altText ? { altText: meta.altText } : {}),
    ...(meta.ctaLabel ? { ctaLabel: meta.ctaLabel } : {}),
    ...(meta.utmUrl ? { utmUrl: meta.utmUrl } : {}),
    ...(meta.hashtags.length ? { hashtags: meta.hashtags } : {}),
    ...(meta.aiGenerated && getSocialChannelSpec(meta.channel).aiLabel ? { aiGenerated: true } : {}),
    ...(meta.contentWarning ? { contentWarning: meta.contentWarning } : {}),
  };
}

const RESULT_LABELS = [['views', () => t('Views')], ['likes', () => t('Likes')], ['comments', () => t('Comments')], ['shares', () => t('Shares')], ['saves', () => t('Saves')], ['clicks', () => t('Clicks')]] as const;

/** "Views 18K · Likes 911": only the totals the platform reported. */
export function slotResultsText(results: SlotResults | undefined): string {
  const format = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
  return RESULT_LABELS.flatMap(([key, label]) => {
    const value = results?.[key];
    return typeof value === 'number' ? [`${label()} ${format.format(value)}`] : [];
  }).join(' · ');
}

export interface SocialComposerDeps<R extends LensRowShape> {
  doc: Document;
  row: R;
  rowIndex: number;
  rows: readonly R[];
  format: string;
  unit: string;
  zipName: string;
  campaignId: string;
  isBusy: boolean;
  extractRowMeta(row: LensRowShape, index: number, defaults: { format: string; unit: string }): RowMetaSummary;
  patchSlotInBackground(row: R, index: number, patch: PatchWorkSlotInput): void;
  onClose(): void;
  onStatusMessage(msg: string, isError?: boolean): void;
  onPublish(mode: 'schedule-work' | 'post-now' | 'copy-pack'): void;
  requestRepaint(): void;
}

export function renderSocialComposerPanel<R extends LensRowShape>(deps: SocialComposerDeps<R>): HTMLElement {
  const { doc, row, rowIndex } = deps;
  const meta = deps.extractRowMeta(row, rowIndex, { format: deps.format, unit: deps.unit });
  const spec = getSocialChannelSpec(meta.channel);
  const destinations = listSocialDestinations(meta.format);
  const provider = getCampaignCalendarProvider();
  const workConnected = Boolean(provider?.isConnected());
  const campaignId = meta.workCampaignId || deps.campaignId;

  const aside = doc.createElement('aside');
  aside.className = 'pro-cal-composer';
  aside.setAttribute('aria-label', t('Social post composer'));

  const head = doc.createElement('div');
  head.className = 'pro-lens-header';
  const heading = doc.createElement('h3');
  heading.className = 'pro-lens-card-title';
  heading.textContent = `${t('Compose')}: ${meta.title}`;
  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn--ghost btn--sm';
  closeBtn.textContent = t('Close');
  closeBtn.addEventListener('click', () => deps.onClose());
  head.append(heading, closeBtn);
  aside.append(head);

  const targetRow = doc.createElement('div');
  targetRow.className = 'pro-cal-form-grid';

  const chField = doc.createElement('label');
  chField.className = 'pro-source-field';
  chField.append(t('Channel'));
  const chSel = doc.createElement('select');
  chSel.className = 'field-select field-select--sm';
  chSel.dataset.calField = 'channel';
  for (const chId of CANONICAL_SOCIAL_CHANNELS) {
    const opt = doc.createElement('option');
    opt.value = chId;
    opt.textContent = getSocialChannelSpec(chId).label;
    opt.selected = normalizeChannelId(meta.channel) === chId;
    chSel.append(opt);
  }
  chSel.addEventListener('change', () => {
    row.values.channel = chSel.value;
    deps.patchSlotInBackground(row, rowIndex, { channel: chSel.value });
    deps.requestRepaint();
  });
  chField.append(chSel);

  const destField = doc.createElement('label');
  destField.className = 'pro-source-field';
  destField.append(t('Destination'));
  const destSel = doc.createElement('select');
  destSel.className = 'field-select field-select--sm';
  destSel.dataset.calField = 'destinationId';
  const noneOpt = doc.createElement('option');
  noneOpt.value = '';
  noneOpt.textContent = destinations.length ? t('Choose destination') : t('Manual / Copy pack');
  destSel.append(noneOpt);
  for (const d of destinations) {
    const opt = doc.createElement('option');
    opt.value = d.id;
    opt.textContent = d.scope === 'organization' ? `${d.label} (Work)` : d.label;
    opt.selected = meta.destinationId === d.id;
    destSel.append(opt);
  }
  if (!meta.destinationId && destinations.length > 0) {
    const matching = destinations.find((d) => normalizeChannelId(d.kind) === normalizeChannelId(meta.channel));
    if (matching) {
      row.values.destinationId = matching.id;
      destSel.value = matching.id;
    }
  }
  destSel.addEventListener('change', () => {
    row.values.destinationId = destSel.value || undefined;
    deps.patchSlotInBackground(row, rowIndex, { destinationId: destSel.value || null });
    deps.requestRepaint();
  });
  destField.append(destSel);
  targetRow.append(chField, destField);
  aside.append(targetRow);

  const counterBadge = doc.createElement('span');
  counterBadge.className = 'pro-cal-chip';
  const previewBody = doc.createElement('pre');
  previewBody.className = 'pro-cal-preview-body';

  /** Send both optional fields even when cleared, so Lolly Work clears them too. */
  const patchEditorial = (): void => {
    const editorial = editorialFromMeta(deps.extractRowMeta(row, rowIndex, { format: deps.format, unit: deps.unit }));
    deps.patchSlotInBackground(row, rowIndex, {
      editorial: { ...editorial, ...(spec.aiLabel ? { aiGenerated: editorial.aiGenerated === true } : {}), ...(spec.warning || meta.contentWarning ? { contentWarning: editorial.contentWarning ?? '' } : {}) },
    });
  };

  const syncLiveCopy = (): void => {
    const curMeta = deps.extractRowMeta(row, rowIndex, { format: deps.format, unit: deps.unit });
    const curSpec = getSocialChannelSpec(curMeta.channel);
    const ed = editorialFromMeta(curMeta);
    const text = composeSocialPostText(curSpec.warning ? { ...ed, contentWarning: undefined } : ed, curMeta.title);
    const used = countGraphemes(text);
    counterBadge.textContent = `${used} / ${curSpec.maxCopy}`;
    counterBadge.classList.toggle('pro-cal-chip--error', used > curSpec.maxCopy);
    previewBody.textContent = text || curMeta.title;
  };

  const copyField = doc.createElement('div');
  copyField.className = 'pro-source-field';
  const copyHead = doc.createElement('div');
  copyHead.className = 'pro-lens-card-top';
  const copyLbl = doc.createElement('span');
  copyLbl.textContent = t('Post copy');
  copyHead.append(copyLbl, counterBadge);
  const copyArea = doc.createElement('textarea');
  copyArea.className = 'field-input pro-cal-textarea';
  copyArea.rows = 4;
  copyArea.dataset.calField = 'postCopy';
  copyArea.placeholder = t('Write the caption or announcement for this slot...');
  copyArea.value = typeof row.values.postCopy === 'string' ? row.values.postCopy : (meta.postCopy ?? '');
  copyArea.addEventListener('input', () => {
    row.values.postCopy = copyArea.value;
    syncLiveCopy();
  });
  copyArea.addEventListener('change', () => {
    const updated = deps.extractRowMeta(row, rowIndex, { format: deps.format, unit: deps.unit });
    deps.patchSlotInBackground(row, rowIndex, { editorial: editorialFromMeta(updated) });
  });
  copyField.append(copyHead, copyArea);
  aside.append(copyField);

  const tagGrid = doc.createElement('div');
  tagGrid.className = 'pro-cal-form-grid';
  const tagField = doc.createElement('label');
  tagField.className = 'pro-source-field';
  tagField.append(`${t('Hashtags')} (max ${spec.maxHashtags})`);
  const tagInput = doc.createElement('input');
  tagInput.type = 'text';
  tagInput.className = 'field-input field-input--sm';
  tagInput.dataset.calField = 'hashtags';
  tagInput.placeholder = '#openSource, #design';
  tagInput.value = normalizeHashtags(meta.hashtags).join(' ');
  tagInput.addEventListener('input', () => {
    row.values.hashtags = parseHashtagTokens(tagInput.value);
    syncLiveCopy();
  });
  tagField.append(tagInput);

  const firstCommentField = doc.createElement('label');
  firstCommentField.className = 'pro-source-field';
  firstCommentField.append(t('First comment'));
  const firstCommentInput = doc.createElement('input');
  firstCommentInput.type = 'text';
  firstCommentInput.className = 'field-input field-input--sm';
  firstCommentInput.dataset.calField = 'firstComment';
  firstCommentInput.placeholder = t('Optional link or follow-up note');
  firstCommentInput.value = meta.firstComment ?? '';
  firstCommentInput.addEventListener('input', () => {
    row.values.firstComment = firstCommentInput.value;
  });
  firstCommentField.append(firstCommentInput);
  tagGrid.append(tagField, firstCommentField);
  aside.append(tagGrid);

  const altWrap = doc.createElement('div');
  altWrap.className = 'pro-source-field';
  const altTop = doc.createElement('div');
  altTop.className = 'pro-lens-card-top';
  const altLbl = doc.createElement('span');
  altLbl.textContent = t('Alt text');
  const autoAltBtn = doc.createElement('button');
  autoAltBtn.type = 'button';
  autoAltBtn.className = 'btn btn--ghost btn--sm';
  autoAltBtn.dataset.calAct = 'autofill-alt';
  autoAltBtn.textContent = t('Auto-fill from design');
  const altInput = doc.createElement('input');
  altInput.type = 'text';
  altInput.className = 'field-input field-input--sm';
  altInput.dataset.calField = 'altText';
  const synthesizedPreview = synthesizeAltText(row.values, row.values, meta.title);
  altInput.placeholder = synthesizedPreview || t('Describe the visual for screen readers');
  altInput.value = meta.hasExplicitAltText ? (meta.altText ?? '') : '';
  altInput.addEventListener('input', () => {
    row.values.altText = altInput.value;
  });
  autoAltBtn.addEventListener('click', () => {
    const filled = synthesizeAltText(row.values, row.values, meta.title);
    row.values.altText = filled;
    altInput.value = filled;
    const updated = deps.extractRowMeta(row, rowIndex, { format: deps.format, unit: deps.unit });
    deps.patchSlotInBackground(row, rowIndex, { editorial: editorialFromMeta(updated) });
    deps.requestRepaint();
  });
  altTop.append(altLbl, autoAltBtn);
  altWrap.append(altTop, altInput);
  aside.append(altWrap);

  // Shown only where the platform has the matching setting.
  if (spec.warning || meta.contentWarning) {
    const warnField = doc.createElement('label');
    warnField.className = 'pro-source-field';
    const warnInput = doc.createElement('input');
    warnInput.type = 'text';
    warnInput.maxLength = 200;
    warnInput.className = 'field-input field-input--sm';
    warnInput.dataset.calField = 'contentWarning';
    warnInput.value = meta.contentWarning ?? '';
    warnInput.addEventListener('change', () => {
      row.values.contentWarning = warnInput.value.trim() || undefined;
      syncLiveCopy();
      patchEditorial();
    });
    warnField.append(t('Content warning'), warnInput);
    aside.append(warnField);
  }
  if (spec.aiLabel) {
    const aiField = doc.createElement('label');
    aiField.className = 'pro-cal-check';
    const aiInput = doc.createElement('input');
    aiInput.type = 'checkbox';
    aiInput.className = 'field-check';
    aiInput.dataset.calField = 'aiGenerated';
    aiInput.checked = meta.aiGenerated === true;
    aiInput.addEventListener('change', () => {
      row.values.aiGenerated = aiInput.checked || undefined;
      patchEditorial();
    });
    aiField.append(aiInput, t('Made with AI'));
    aside.append(aiField);
  }

  const utmWrap = doc.createElement('div');
  utmWrap.className = 'pro-source-field';
  const utmTop = doc.createElement('div');
  utmTop.className = 'pro-lens-card-top';
  const utmLbl = doc.createElement('span');
  utmLbl.textContent = t('Campaign link (UTM)');
  const buildUtmBtn = doc.createElement('button');
  buildUtmBtn.type = 'button';
  buildUtmBtn.className = 'btn btn--ghost btn--sm';
  buildUtmBtn.dataset.calAct = 'build-utm';
  buildUtmBtn.textContent = t('Build UTM');
  const utmInput = doc.createElement('input');
  utmInput.type = 'url';
  utmInput.className = 'field-input field-input--sm';
  utmInput.dataset.calField = 'utmUrl';
  utmInput.placeholder = 'https://example.org/launch';
  utmInput.value = meta.utmUrl ?? (typeof row.values.url === 'string' ? row.values.url : '');
  utmInput.addEventListener('input', () => {
    row.values.utmUrl = utmInput.value.trim() || undefined;
    syncLiveCopy();
  });
  buildUtmBtn.addEventListener('click', () => {
    try {
      const tagged = buildUtmUrl(utmInput.value, {
        source: normalizeChannelId(meta.channel),
        medium: 'social',
        campaign: deps.zipName.trim() || 'campaign',
        content: row.filename?.trim() || meta.uid,
      });
      if (tagged) {
        row.values.utmUrl = tagged;
        utmInput.value = tagged;
        syncLiveCopy();
      }
    } catch (err) {
      deps.onStatusMessage((err as Error).message, true);
    }
  });
  utmTop.append(utmLbl, buildUtmBtn);
  utmWrap.append(utmTop, utmInput);
  aside.append(utmWrap);

  const schedGrid = doc.createElement('div');
  schedGrid.className = 'pro-cal-form-grid';

  const pubField = doc.createElement('label');
  pubField.className = 'pro-source-field';
  pubField.append(t('Publish at (UTC)'));
  const pubInput = doc.createElement('input');
  pubInput.type = 'datetime-local';
  pubInput.className = 'field-input field-input--sm';
  pubInput.dataset.calField = 'publishAt';
  pubInput.value = isoToDatetimeLocal(meta.publishAt);
  pubInput.addEventListener('change', () => {
    const nextIso = datetimeLocalToIsoUtc(pubInput.value);
    row.values.publishAt = nextIso;
    deps.patchSlotInBackground(row, rowIndex, { publishAt: nextIso ?? null });
    deps.requestRepaint();
  });
  pubField.append(pubInput);

  const embField = doc.createElement('label');
  embField.className = 'pro-source-field';
  embField.append(t('Embargo until'));
  const embInput = doc.createElement('input');
  embInput.type = 'datetime-local';
  embInput.className = 'field-input field-input--sm';
  embInput.dataset.calField = 'embargoUntil';
  embInput.value = isoToDatetimeLocal(meta.embargoUntil);
  embInput.addEventListener('change', () => {
    const nextIso = datetimeLocalToIsoUtc(embInput.value);
    row.values.embargoUntil = nextIso;
    deps.patchSlotInBackground(row, rowIndex, { embargoUntil: nextIso ?? null });
    deps.requestRepaint();
  });
  embField.append(embInput);

  const tzField = doc.createElement('label');
  tzField.className = 'pro-source-field';
  tzField.append(t('Timezone'));
  const tzInput = doc.createElement('input');
  tzInput.type = 'text';
  tzInput.className = 'field-input field-input--sm';
  tzInput.dataset.calField = 'timezone';
  tzInput.placeholder = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  tzInput.value = meta.timezone ?? 'UTC';
  tzInput.addEventListener('change', () => {
    row.values.timezone = tzInput.value.trim() || 'UTC';
    deps.patchSlotInBackground(row, rowIndex, { timezone: tzInput.value.trim() || 'UTC' });
  });
  tzField.append(tzInput);

  const assigneeField = doc.createElement('label');
  assigneeField.className = 'pro-source-field';
  assigneeField.append(t('Assignee'));
  const assigneeInput = doc.createElement('input');
  assigneeInput.type = 'text';
  assigneeInput.className = 'field-input field-input--sm';
  assigneeInput.dataset.calField = 'assignee';
  assigneeInput.placeholder = '@teammate or @agent';
  assigneeInput.value = meta.assignee ?? '';
  const peers = getWorkspacePeers();
  if (peers.length > 0) {
    const listId = `pro-cal-peers-${row.uid}`;
    assigneeInput.setAttribute('list', listId);
    const datalist = doc.createElement('datalist');
    datalist.id = listId;
    for (const p of peers) {
      const opt = doc.createElement('option');
      opt.value = `@${p.name}`;
      datalist.append(opt);
    }
    assigneeField.append(datalist);
  }
  assigneeInput.addEventListener('change', () => {
    row.values.assignee = assigneeInput.value.trim() || undefined;
    deps.patchSlotInBackground(row, rowIndex, { assignee: assigneeInput.value.trim() || null });
    deps.requestRepaint();
  });
  assigneeField.append(assigneeInput);

  const statusField = doc.createElement('label');
  statusField.className = 'pro-source-field';
  statusField.append(t('Status'));
  const statusSel = doc.createElement('select');
  statusSel.className = 'field-select field-select--sm';
  statusSel.dataset.calField = 'status';
  for (const st of SCHEDULE_STATUSES) {
    const opt = doc.createElement('option');
    opt.value = st;
    opt.textContent = st;
    opt.selected = meta.status === st;
    statusSel.append(opt);
  }
  statusSel.addEventListener('change', () => {
    row.values.status = statusSel.value as ScheduleStatusV1;
    deps.patchSlotInBackground(row, rowIndex, { status: statusSel.value as ScheduleStatusV1 });
    deps.requestRepaint();
  });
  statusField.append(statusSel);

  schedGrid.append(pubField, embField, tzField, assigneeField, statusField);
  aside.append(schedGrid);

  if (workConnected && campaignId) {
    const govRow = doc.createElement('div');
    govRow.className = 'pro-lens-controls';
    const approveBtn = doc.createElement('button');
    approveBtn.type = 'button';
    approveBtn.className = 'btn btn--ghost btn--sm';
    approveBtn.dataset.calAct = 'approve-slice';
    approveBtn.textContent = `${t('Approve slice')} (${spec.label})`;
    approveBtn.addEventListener('click', () => {
      if (!provider) return;
      const cellKeys = deps.rows
        .map((r, idx) => deps.extractRowMeta(r, idx, { format: deps.format, unit: deps.unit }))
        .filter((m) => normalizeChannelId(m.channel) === normalizeChannelId(meta.channel))
        .map((m) => m.workCellKey || m.uid);
      void provider.approveWorkSlice(campaignId, {
        sliceKey: `channel=${normalizeChannelId(meta.channel)}`,
        cellKeys,
        selector: { channel: normalizeChannelId(meta.channel) },
      }).then(() => {
        row.values.status = 'approved';
        deps.onStatusMessage(`Approved ${spec.label} slice in Lolly Work.`);
        deps.requestRepaint();
      }).catch((err) => {
        deps.onStatusMessage(`Slice approval failed: ${(err as Error).message}`, true);
      });
    });
    govRow.append(approveBtn);
    aside.append(govRow);
  }

  const previewCard = doc.createElement('div');
  previewCard.className = 'pro-cal-preview';
  const previewHead = doc.createElement('div');
  previewHead.className = 'pro-cal-preview-head';
  const previewAuthor = doc.createElement('strong');
  previewAuthor.textContent = `${spec.label} · ${meta.assignee || provider?.workspaceLabel() || 'Feed preview'}`;
  const previewMediaMeta = doc.createElement('span');
  previewMediaMeta.className = 'pro-cal-chip';
  previewMediaMeta.textContent = `${meta.format.toUpperCase()} · ${meta.size}`;
  previewHead.append(previewAuthor, previewMediaMeta);
  previewCard.append(previewHead, previewBody);
  aside.append(previewCard);
  syncLiveCopy();

  const pubActions = doc.createElement('div');
  pubActions.className = 'pro-cal-publish-bar';
  const selectedDest = destSel.value || meta.destinationId || '';
  const pubMs = meta.publishAt ? Date.parse(meta.publishAt) : Number.NaN;
  const isFutureOrg = selectedDest.startsWith('org:') && Number.isFinite(pubMs) && pubMs > Date.now();

  const scheduleWorkBtn = doc.createElement('button');
  scheduleWorkBtn.type = 'button';
  scheduleWorkBtn.className = 'btn btn--sm';
  scheduleWorkBtn.dataset.calAct = 'schedule-in-work';
  scheduleWorkBtn.disabled = !isFutureOrg || deps.isBusy;
  scheduleWorkBtn.textContent = t('Schedule in Work');
  scheduleWorkBtn.addEventListener('click', () => deps.onPublish('schedule-work'));

  const postNowBtn = doc.createElement('button');
  postNowBtn.type = 'button';
  postNowBtn.className = 'btn btn--primary btn--sm';
  postNowBtn.dataset.calAct = 'post-now';
  postNowBtn.disabled = !selectedDest || deps.isBusy;
  postNowBtn.textContent = deps.isBusy ? t('Publishing...') : t('Post now');
  postNowBtn.addEventListener('click', () => deps.onPublish('post-now'));

  const copyPackBtn = doc.createElement('button');
  copyPackBtn.type = 'button';
  copyPackBtn.className = 'btn btn--ghost btn--sm';
  copyPackBtn.dataset.calAct = 'copy-pack';
  copyPackBtn.disabled = deps.isBusy;
  copyPackBtn.textContent = t('Copy social pack');
  copyPackBtn.addEventListener('click', () => deps.onPublish('copy-pack'));

  pubActions.append(scheduleWorkBtn, postNowBtn, copyPackBtn);
  aside.append(pubActions);
  return aside;
}
