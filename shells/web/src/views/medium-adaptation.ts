// SPDX-License-Identifier: MPL-2.0
/**
 * Visual medium-adaptation workspace for turning one event or story into
 * linked or independent medium-specific outputs (Plan 428).
 *
 * Loaded lazily from Make another -> A different use for this piece so the
 * initial boot bundle stays strictly within budget.
 */

import '../styles/parts/medium-adaptation.css';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import {
  applySourceChange,
  clearDestinationOverride,
  computeRelinkDiff,
  createDestinationPreset,
  detachDestination,
  isCalendarAdaptation,
  isPhoneStoryAdaptation,
  isPrintAdaptation,
  isSpokenSummaryAdaptation,
  isUnknownAdaptation,
  planSourceChange,
  relinkDestination,
  resolveOverrideConflict,
  setDestinationOverride,
  validateLinkedStory,
  type AdaptedDestinationV1,
  type ChangeImpactReportV1,
  type DeliveryDecisionKind,
  type EventStoryPatch,
  type LinkedStoryV1,
  type MediumKind,
  type RelinkDiffReportV1,
  type SemanticComparisonResult,
} from '../../../../engine/src/medium-adaptation.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { announce } from '../a11y.ts';
import { mountModal } from '../components/modal.ts';
import { t } from '../i18n.ts';
import {
  extractStoryFromToolSession,
  reopenLinkedStoryOffline,
  saveLinkedStory,
  type ToolModelEntryLike,
} from '../lib/medium-adaptation-store.ts';

export interface MediumAdaptationOptions {
  host: Pick<HostV1, 'state' | 'export'>;
  story: LinkedStoryV1;
  availableTools?: readonly string[];
  onOpenBatch?: () => void;
  onStoryChange?: (story: LinkedStoryV1) => void;
  onClose?: () => void;
}

export interface MediumAdaptationHandle {
  getStory: () => LinkedStoryV1;
  setDraftPatch: (patch: EventStoryPatch) => ChangeImpactReportV1;
  applyDraft: (deliveryDecisions?: Readonly<Record<string, DeliveryDecisionKind>>) => ChangeImpactReportV1 | null;
  reopenOffline: () => Promise<{ story: LinkedStoryV1 | null; comparison?: SemanticComparisonResult }>;
  destroy: () => void;
}

const CORE_MEDIUM_PICKER: ReadonlyArray<{ kind: MediumKind; label: string; hint: string }> = [
  { kind: 'print', label: 'Print piece', hint: 'Physical size, bleed, safe margin, 300 DPI' },
  { kind: 'phone-story', label: 'Phone vertical story', hint: '9:16 safe areas, text reflow, pacing' },
  { kind: 'calendar', label: 'Calendar invitation', hint: 'Structured time, IANA timezone, ICS' },
  { kind: 'spoken-summary', label: 'Spoken summary', hint: 'Transcript and audio hook (Plan 430)' },
];

function formatValuePreview(val: unknown): string {
  if (val === undefined || val === null || val === '') return '(empty)';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function buildPrintPreview(dest: AdaptedDestinationV1): HTMLElement {
  const wrap = el('div', 'ma-preview ma-preview--print');
  if (!isPrintAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  const bleed = el('div', 'ma-print-bleed');
  const bleedLabel = el('div', 'ma-card__meta',
    `Bleed ${out.fullWidth} x ${out.fullHeight} ${out.unit} (+${out.bleed} ${out.unit}) · ${out.dpi} DPI · ${out.colorSpace.toUpperCase()}`);
  const trim = el('div', 'ma-print-trim');
  const trimLabel = el('div', 'ma-card__meta',
    `Trim ${out.paperLabel} (${out.trimWidth} x ${out.trimHeight} ${out.unit}) · Safe margin ${out.safeMargin} ${out.unit}`);
  const safe = el('div', 'ma-print-safe');

  safe.append(
    el('strong', '', out.fields.title || t('Untitled piece')),
    ...(out.fields.subtitle ? [el('div', 'ma-card__meta', out.fields.subtitle)] : []),
    ...(out.fields.caption ? [el('div', '', out.fields.caption)] : []),
    ...(out.fields.venue ? [el('div', 'ma-card__meta', `${t('Venue')}: ${out.fields.venue}`)] : []),
    ...(out.fields.dateSummary ? [el('div', 'ma-card__meta', out.fields.dateSummary)] : []),
    ...(out.fields.credit ? [el('div', 'ma-card__meta', `${t('Credit')}: ${out.fields.credit}`)] : []),
  );

  trim.append(trimLabel, safe);
  bleed.append(bleedLabel, trim);
  wrap.append(bleed);
  return wrap;
}

function buildPhoneStoryPreview(dest: AdaptedDestinationV1): HTMLElement {
  const wrap = el('div', 'ma-preview');
  if (!isPhoneStoryAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  const frame = el('div', 'ma-story-frame');
  const topSafe = el('div', 'ma-story-safe-zone', `Top safe ${out.safeAreas.topPx}px`);
  const content = el('div', 'ma-story-content');
  content.setAttribute('dir', out.direction);

  const headline = el('strong', '', out.reflow.headlineLines.join(' ') || t('Untitled story'));
  const body = el('div', 'ma-card__meta', out.reflow.captionLines.slice(0, 4).join(' '));
  const venue = out.fields.venue ? el('div', 'ma-card__meta', out.fields.venue) : null;
  content.append(headline, body, ...(venue ? [venue] : []));

  const bottomSafe = el('div', 'ma-story-safe-zone', `Bottom safe ${out.safeAreas.bottomPx}px`);
  frame.append(topSafe, content, bottomSafe);

  const metrics = el('div', 'ma-card__meta',
    `${out.aspectRatio} (${out.width}x${out.height}px) · ${out.pacing.slideCount} card${out.pacing.slideCount === 1 ? '' : 's'} · ${out.pacing.totalDurationSeconds}s pacing`);
  wrap.append(frame, metrics);
  return wrap;
}

function buildCalendarPreview(
  dest: AdaptedDestinationV1,
  onDownloadIcs: (icsText: string, filename: string) => void,
): HTMLElement {
  const wrap = el('div', 'ma-preview');
  if (!isCalendarAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  const dl = el('dl', 'ma-cal-grid');
  const addRow = (term: string, val: string, mono = false): void => {
    dl.append(el('dt', '', term));
    dl.append(el('dd', mono ? 'ma-mono' : '', val || t('Not set')));
  };

  if (out.icsFields) {
    addRow(t('Event'), out.icsFields.summary);
    addRow(t('Start'), `${out.resolvedRange.start?.localIso ?? out.icsFields.dtStart} (${out.resolvedRange.start?.offsetLabel ?? ''})`, true);
    addRow(t('End'), `${out.resolvedRange.end?.localIso ?? out.icsFields.dtEnd} (${out.resolvedRange.end?.offsetLabel ?? ''})`, true);
    addRow(t('Timezone'), out.icsFields.timeZone, true);
    if (out.resolvedRange.durationMinutes !== undefined) {
      addRow(t('Duration'), `${out.resolvedRange.durationMinutes} min${out.resolvedRange.crossesDstTransition ? ' (crosses DST)' : ''}`);
    }
    addRow(t('Venue'), out.icsFields.location);
    if (out.icsFields.url) addRow(t('Link'), out.icsFields.url, true);
  } else {
    addRow(t('Status'), t('Add start date/time and IANA timezone to build the calendar invitation.'));
  }

  wrap.append(dl);

  for (const w of out.resolvedRange.warnings) {
    wrap.append(el('div', 'ma-card__meta', w));
  }

  if (out.readyForIcs && out.icsText) {
    const icsBtn = el('button', 'btn btn--ghost btn--sm', t('Download .ics'));
    icsBtn.type = 'button';
    icsBtn.dataset.action = 'download-ics';
    const icsText = out.icsText;
    const filename = `${dest.sourceEventId}.ics`;
    icsBtn.addEventListener('click', () => onDownloadIcs(icsText, filename));
    wrap.append(icsBtn);
  }
  return wrap;
}

function buildSpokenSummaryPreview(dest: AdaptedDestinationV1): HTMLElement {
  const wrap = el('div', 'ma-preview');
  if (!isSpokenSummaryAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);
  wrap.append(
    el('div', 'ma-card__meta', `Plan 430 hook · ~${out.estimatedSpeechSeconds}s spoken · ${out.language}`),
    el('p', '', out.spokenSummary || t('No spoken text yet.')),
  );
  return wrap;
}

/**
 * Mount the medium-adaptation workspace inside `container`.
 */
export function mountMediumAdaptation(
  container: HTMLElement,
  opts: MediumAdaptationOptions,
): MediumAdaptationHandle {
  let story: LinkedStoryV1 = opts.story;
  let draftPatch: EventStoryPatch = {};
  let deliveryDecisions: Record<string, DeliveryDecisionKind> = {};
  let activeRelinkDestId: string | null = null;
  let relinkChoices: Record<string, 'accept-source' | 'keep-as-override'> = {};
  let statusMessage = t('Saved offline in this workspace.');

  const root = el('section', 'ma-shell');
  root.setAttribute('aria-label', t('Different uses for this piece'));
  container.replaceChildren(root);

  const persist = async (): Promise<void> => {
    try {
      await saveLinkedStory(opts.host.state, story);
      statusMessage = t('Saved offline. Copies and links reopen without network.');
    } catch {
      statusMessage = t('Working in memory (offline storage unavailable).');
    }
  };

  const hasDraft = (): boolean => Object.keys(draftPatch).length > 0;

  const currentImpact = (): ChangeImpactReportV1 | null =>
    hasDraft() ? planSourceChange(story, draftPatch) : null;

  const mergeDraft = (patch: EventStoryPatch): ChangeImpactReportV1 => {
    draftPatch = {
      ...draftPatch,
      ...patch,
      ...(patch.zonedDates
        ? {
            zonedDates: {
              ...(story.source.zonedDates ?? { start: '' }),
              ...(draftPatch.zonedDates ?? {}),
              ...patch.zonedDates,
            },
          }
        : {}),
    };
    render();
    return planSourceChange(story, draftPatch);
  };

  const applyDraft = (
    explicitDecisions?: Readonly<Record<string, DeliveryDecisionKind>>,
  ): ChangeImpactReportV1 | null => {
    if (!hasDraft()) return null;
    const decisions = explicitDecisions ?? deliveryDecisions;
    const res = applySourceChange(story, draftPatch, { deliveryDecisions: decisions });
    story = res.story;
    draftPatch = {};
    deliveryDecisions = {};
    opts.onStoryChange?.(story);
    void persist().then(() => renderStatusBar());
    announce(t('Updated linked destinations.'));
    render();
    return res.impact;
  };

  const reopenOffline = async () => {
    const res = await reopenLinkedStoryOffline(opts.host.state, story.source.eventId, story);
    if (res.story) {
      story = res.story;
      draftPatch = {};
      statusMessage = res.comparison?.equivalent
        ? t('Reopened offline: all outputs match semantically.')
        : t('Reopened offline with differences detected.');
      opts.onStoryChange?.(story);
      render();
    }
    return res;
  };

  let statusBarTextEl: HTMLElement | null = null;
  const renderStatusBar = (): void => {
    if (statusBarTextEl) statusBarTextEl.textContent = statusMessage;
  };

  const downloadIcs = (icsText: string, filename: string): void => {
    const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
    opts.host.export.download(blob, filename);
    announce(t('Downloaded calendar invitation.'));
  };

  const render = (): void => {
    root.replaceChildren();
    const impact = currentImpact();
    const validation = validateLinkedStory(story, {
      ...(opts.availableTools ? { availableTools: opts.availableTools } : {}),
    });

    // ── Header ───────────────────────────────────────────────────────────────
    const header = el('header', 'ma-header');
    const titleGroup = el('div', 'ma-header__title-group');
    titleGroup.append(
      el('h2', 'ma-header__title', t('A different use for this piece')),
      el('p', 'ma-header__sub',
        `${t('One story, linked outputs')} · ${story.source.eventId} · rev ${story.source.revision}`),
    );

    const headerActions = el('div', 'ma-header__actions');
    const offlineBtn = el('button', 'btn btn--ghost btn--sm', t('Reopen offline'));
    offlineBtn.type = 'button';
    offlineBtn.dataset.action = 'reopen-offline';
    offlineBtn.addEventListener('click', () => { void reopenOffline(); });
    headerActions.append(offlineBtn);

    if (opts.onOpenBatch) {
      const batchBtn = el('button', 'btn btn--ghost btn--sm', t('Open in Batch'));
      batchBtn.type = 'button';
      batchBtn.dataset.action = 'open-batch';
      batchBtn.addEventListener('click', () => opts.onOpenBatch?.());
      headerActions.append(batchBtn);
    }

    if (opts.onClose) {
      const closeBtn = el('button', 'btn btn--ghost btn--sm', t('Close'));
      closeBtn.type = 'button';
      closeBtn.dataset.action = 'close';
      closeBtn.addEventListener('click', () => opts.onClose?.());
      headerActions.append(closeBtn);
    }

    header.append(titleGroup, headerActions);
    root.append(header);

    // ── Body ─────────────────────────────────────────────────────────────────
    const body = el('div', 'ma-body');

    // Left column: Shared event/story details
    const sourcePanel = el('aside', 'ma-source-panel');
    sourcePanel.append(el('h3', 'ma-section-title', t('Shared story details')));

    const form = el('div', 'ma-field-grid');
    const effSource = {
      ...story.source,
      ...draftPatch,
      zonedDates: {
        ...(story.source.zonedDates ?? { start: '' }),
        ...(draftPatch.zonedDates ?? {}),
      },
    };

    const addTextInput = (
      id: string,
      labelText: string,
      value: string,
      onChange: (val: string) => void,
      multiline = false,
    ): void => {
      const field = el('label', 'ma-field');
      field.append(el('span', 'ma-field__label-row', labelText));
      const input = multiline ? el('textarea', 'field-input') : el('input', 'field-input');
      if (input instanceof HTMLInputElement) input.type = 'text';
      input.value = value;
      input.dataset.sourceField = id;
      input.addEventListener('change', () => onChange(input.value));
      field.append(input);
      form.append(field);
    };

    addTextInput('title', t('Title'), effSource.title, (v) => { mergeDraft({ title: v }); });
    addTextInput('venue', t('Venue'), effSource.venue ?? '', (v) => { mergeDraft({ venue: v }); });
    addTextInput('caption', t('Caption'), effSource.caption ?? '', (v) => { mergeDraft({ caption: v }); }, true);
    addTextInput('credit', t('Photo credit'), effSource.credit ?? '', (v) => { mergeDraft({ credit: v }); });
    addTextInput('url', t('Event URL'), effSource.url ?? '', (v) => { mergeDraft({ url: v }); });
    addTextInput('language', t('Language (BCP-47)'), effSource.language, (v) => { mergeDraft({ language: v }); });

    const dateRow = el('div', 'ma-field__row');
    const startWrap = el('label', 'ma-field');
    startWrap.append(el('span', 'ma-field__label-row', t('Start')));
    const startInput = el('input', 'field-input');
    startInput.type = 'text';
    startInput.placeholder = '2026-06-12T18:00';
    startInput.value = effSource.zonedDates?.start ?? '';
    startInput.dataset.sourceField = 'zonedDates.start';
    startInput.addEventListener('change', () => {
      mergeDraft({ zonedDates: { start: startInput.value } });
    });
    startWrap.append(startInput);

    const tzWrap = el('label', 'ma-field');
    tzWrap.append(el('span', 'ma-field__label-row', t('Timezone (IANA)')));
    const tzInput = el('input', 'field-input');
    tzInput.type = 'text';
    tzInput.placeholder = 'Europe/Berlin';
    tzInput.value = effSource.zonedDates?.timeZone ?? '';
    tzInput.dataset.sourceField = 'zonedDates.timeZone';
    tzInput.addEventListener('change', () => {
      mergeDraft({ zonedDates: { start: effSource.zonedDates?.start ?? '', timeZone: tzInput.value } });
    });
    tzWrap.append(tzInput);

    dateRow.append(startWrap, tzWrap);
    form.append(dateRow);
    sourcePanel.append(form);

    // Validation summary if any errors exist
    if (validation.errors.length > 0) {
      const errBox = el('div', 'ma-prompt-box');
      errBox.dataset.validationErrors = '';
      for (const err of validation.errors) {
        errBox.append(el('div', '', err.message));
      }
      sourcePanel.append(errBox);
    }

    // Right column: Destination picker, impact review, and cards
    const destCol = el('div', 'ma-destinations-col');

    const pickerBar = el('div', 'ma-picker-bar');
    pickerBar.append(el('h3', 'ma-section-title', t('Destinations')));
    const pickerPills = el('div', 'ma-picker-pills');
    for (const item of CORE_MEDIUM_PICKER) {
      const present = story.destinations.some((d) => d.medium === item.kind);
      const pill = el('button', present ? 'btn btn--primary btn--sm' : 'btn btn--ghost btn--sm',
        present ? `${t(item.label)} ✓` : `+ ${t(item.label)}`);
      pill.type = 'button';
      pill.title = item.hint;
      pill.dataset.pickMedium = item.kind;
      pill.setAttribute('aria-pressed', String(present));
      pill.addEventListener('click', () => {
        if (present) {
          story = {
            ...story,
            destinations: story.destinations.filter((d) => d.medium !== item.kind),
          };
        } else {
          const added = createDestinationPreset(story.source, {
            id: `${item.kind}-${story.destinations.length + 1}`,
            medium: item.kind,
            label: item.label,
            mode: 'linked',
          });
          story = { ...story, destinations: [...story.destinations, added] };
        }
        opts.onStoryChange?.(story);
        void persist();
        render();
      });
      pickerPills.append(pill);
    }
    pickerBar.append(pickerPills);
    destCol.append(pickerBar);

    // Explicit change-impact review panel whenever shared details have unsaved edits
    if (impact && impact.changedFields.length > 0) {
      const impactPanel = el('section', 'ma-impact-panel');
      impactPanel.dataset.impactReview = '';
      impactPanel.setAttribute('aria-live', 'polite');
      impactPanel.append(
        el('h4', 'ma-section-title', `${t('Change impact review')} (${impact.summary})`),
        el('div', 'ma-card__meta',
          `${t('Changed fields')}: ${impact.changedFields.join(', ')} · rev ${impact.fromRevision} -> rev ${impact.toRevision}`),
      );

      const list = el('ul', 'ma-impact-list');
      for (const d of impact.destinations) {
        const li = el('li', 'ma-impact-item');
        li.dataset.impactDest = d.destinationId;
        li.dataset.impactStatus = d.status;
        li.append(el('strong', '', `${d.label}: ${d.status}`));

        if (d.updatedFields.length > 0) {
          li.append(el('div', '', `${t('Will update')}: ${d.updatedFields.join(', ')}`));
        }
        if (d.skippedOverrides.length > 0) {
          li.append(el('div', '',
            `${t('Skipped overrides')}: ${d.skippedOverrides.map((o) => `${o.targetInput} (kept "${formatValuePreview(o.retainedValue)}")`).join('; ')}`));
        }
        if (d.skippedProtected.length > 0) {
          li.append(el('div', '',
            `${t('Protected copy kept')}: ${d.skippedProtected.map((p) => `${p.targetInput} (${p.authority?.source ?? p.tier})`).join('; ')}`));
        }
        if (d.affectedApproval) {
          li.append(el('div', '',
            `${t('Affected approval')}: ${d.affectedApproval.approvalId ?? d.affectedApproval.deliveryStatus} - ${d.affectedApproval.actionRequired}`));
        }
        if (d.affectedQueuedRevision) {
          li.append(el('div', '', d.affectedQueuedRevision.message));
        }

        if (d.requiresNewDeliveryDecision) {
          const decisionWrap = el('label', 'ma-field');
          decisionWrap.append(el('span', 'ma-field__label-row', t('Delivery decision')));
          const select = el('select', 'field-select');
          select.dataset.deliveryDecision = d.destinationId;
          const choices: ReadonlyArray<[DeliveryDecisionKind, string]> = [
            ['keep-delivered-as-is', t('Keep delivered piece as is')],
            ['queue-new-revision', t('Queue new revision for delivery')],
            ['request-reapproval', t('Request re-approval')],
            ['detach-copy', t('Detach as independent copy')],
          ];
          const currentChoice = deliveryDecisions[d.destinationId] ?? 'keep-delivered-as-is';
          for (const [val, label] of choices) {
            const opt = el('option', '', label);
            opt.value = val;
            opt.selected = val === currentChoice;
            select.append(opt);
          }
          select.addEventListener('change', () => {
            deliveryDecisions[d.destinationId] = select.value as DeliveryDecisionKind;
          });
          decisionWrap.append(select);
          li.append(decisionWrap);
        }
        list.append(li);
      }
      impactPanel.append(list);

      const actionRow = el('div', 'ma-mode-row');
      const applyBtn = el('button', 'btn btn--primary btn--sm', t('Apply changes'));
      applyBtn.type = 'button';
      applyBtn.dataset.action = 'apply-impact';
      applyBtn.addEventListener('click', () => { applyDraft(); });

      const discardBtn = el('button', 'btn btn--ghost btn--sm', t('Discard draft'));
      discardBtn.type = 'button';
      discardBtn.dataset.action = 'discard-impact';
      discardBtn.addEventListener('click', () => {
        draftPatch = {};
        deliveryDecisions = {};
        render();
      });

      actionRow.append(applyBtn, discardBtn);
      impactPanel.append(actionRow);
      destCol.append(impactPanel);
    }

    // Destination cards grid
    const grid = el('div', 'ma-dest-grid');
    const impactMap = new Map(impact?.destinations.map((d) => [d.destinationId, d]) ?? []);

    for (const dest of story.destinations) {
      const card = el('article', 'ma-card');
      card.dataset.destId = dest.id;
      card.dataset.medium = dest.medium;
      card.dataset.mode = dest.mode;
      const destImpact = impactMap.get(dest.id);
      if (destImpact) card.dataset.impact = destImpact.status;

      const head = el('div', 'ma-card__head');
      const headLeft = el('div');
      headLeft.append(
        el('h4', 'ma-card__title', dest.label),
        el('p', 'ma-card__meta',
          `${dest.toolId} v${dest.templateVersion} · rev ${dest.sourceRevision} · ${dest.translationStatus.resolvedLanguage} (${dest.translationStatus.direction.toUpperCase()})`),
      );

      const badges = el('div', 'ma-mode-row');
      badges.append(el('span', dest.mode === 'copy' ? 'ma-badge ma-badge--copy' : 'ma-badge',
        dest.mode === 'copy' ? t('Independent copy') : t('Linked')));
      if (dest.delivery.status !== 'draft') {
        badges.append(el('span', 'ma-badge ma-badge--delivery', dest.delivery.status));
      }
      head.append(headLeft, badges);
      card.append(head);

      // Link shared details vs Make independent copy + Detach / Relink controls
      const modeRow = el('div', 'ma-mode-row');
      if (dest.mode === 'linked') {
        const detachBtn = el('button', 'btn btn--ghost btn--sm', t('Make independent copy'));
        detachBtn.type = 'button';
        detachBtn.dataset.action = 'detach';
        detachBtn.dataset.dest = dest.id;
        detachBtn.addEventListener('click', () => {
          story = detachDestination(story, dest.id);
          opts.onStoryChange?.(story);
          void persist();
          announce(t('Detached as an independent copy.'));
          render();
        });
        modeRow.append(detachBtn);
      } else {
        const relinkBtn = el('button', 'btn btn--ghost btn--sm', t('Link shared details'));
        relinkBtn.type = 'button';
        relinkBtn.dataset.action = 'start-relink';
        relinkBtn.dataset.dest = dest.id;
        relinkBtn.addEventListener('click', () => {
          activeRelinkDestId = activeRelinkDestId === dest.id ? null : dest.id;
          relinkChoices = {};
          render();
        });
        modeRow.append(relinkBtn);
      }
      card.append(modeRow);

      // Visible relink diff when relinking a detached copy
      if (dest.mode === 'copy' && activeRelinkDestId === dest.id) {
        const diff: RelinkDiffReportV1 = computeRelinkDiff(story, dest.id);
        const diffBox = el('div', 'ma-relink-diff');
        diffBox.dataset.relinkDiff = dest.id;
        diffBox.append(el('strong', '', `${t('Relink diff')}: ${diff.summary}`));
        for (const f of diff.fields) {
          if (f.status === 'same') continue;
          const row = el('div', 'ma-diff-row');
          row.append(
            el('div', '', `${f.label} (${f.status})`),
            el('div', 'ma-card__meta', `${t('Copy')}: ${formatValuePreview(f.localValue)}`),
            el('div', 'ma-card__meta', `${t('Shared')}: ${formatValuePreview(f.sourceValue)}`),
          );
          if (f.status !== 'protected') {
            const sel = el('select', 'field-select');
            sel.dataset.relinkChoice = f.targetInput;
            const current = relinkChoices[f.targetInput] ?? f.recommendedChoice;
            for (const [val, lbl] of [
              ['accept-source', t('Accept shared detail')],
              ['keep-as-override', t('Keep copy value as override')],
            ] as const) {
              const opt = el('option', '', lbl);
              opt.value = val;
              opt.selected = val === current;
              sel.append(opt);
            }
            sel.addEventListener('change', () => {
              relinkChoices[f.targetInput] = sel.value as 'accept-source' | 'keep-as-override';
            });
            row.append(sel);
          }
          diffBox.append(row);
        }
        const confirmRelink = el('button', 'btn btn--primary btn--sm', t('Confirm relink'));
        confirmRelink.type = 'button';
        confirmRelink.dataset.action = 'confirm-relink';
        confirmRelink.addEventListener('click', () => {
          story = relinkDestination(story, dest.id, { fieldChoices: relinkChoices }).story;
          activeRelinkDestId = null;
          relinkChoices = {};
          opts.onStoryChange?.(story);
          void persist();
          announce(t('Relinked destination to shared details.'));
          render();
        });
        diffBox.append(confirmRelink);
        card.append(diffBox);
      }

      // Medium-specific visual preview
      if (isPrintAdaptation(dest.adaptation)) {
        card.append(buildPrintPreview(dest));
      } else if (isPhoneStoryAdaptation(dest.adaptation)) {
        card.append(buildPhoneStoryPreview(dest));
      } else if (isCalendarAdaptation(dest.adaptation)) {
        card.append(buildCalendarPreview(dest, downloadIcs));
      } else if (isSpokenSummaryAdaptation(dest.adaptation)) {
        card.append(buildSpokenSummaryPreview(dest));
      } else if (isUnknownAdaptation(dest.adaptation)) {
        card.append(el('div', 'ma-preview', dest.adaptation.note));
      }

      // Honest missing-translation notices
      if (!dest.translationStatus.complete && dest.translationStatus.notices.length > 0) {
        const noticeBox = el('div', 'ma-prompt-box');
        noticeBox.dataset.translationNotices = dest.id;
        for (const notice of dest.translationStatus.notices) {
          noticeBox.append(el('div', '', notice));
        }
        card.append(noticeBox);
      }

      // Missing-data prompts scoped ONLY to this destination
      if (dest.missingPrompts.length > 0) {
        const promptBox = el('div', 'ma-prompt-box');
        promptBox.dataset.missingPrompts = dest.id;
        promptBox.append(el('strong', '', t('Needed for this destination')));
        for (const prompt of dest.missingPrompts) {
          const pField = el('label', 'ma-field');
          pField.append(
            el('span', 'ma-field__label-row', prompt.label),
            el('span', 'ma-card__meta', prompt.reason),
          );
          const pInput = el('input', 'field-input');
          pInput.type = 'text';
          pInput.dataset.missingField = prompt.field;
          pInput.placeholder = prompt.inputKind === 'timezone' ? 'Europe/Berlin' : prompt.inputKind === 'datetime' ? '2026-06-12T18:00' : '';
          pInput.addEventListener('change', () => {
            const val = pInput.value.trim();
            if (!val) return;
            if (prompt.field === 'zonedDates.start') {
              story = applySourceChange(story, {
                zonedDates: { ...(story.source.zonedDates ?? { start: '' }), start: val },
              }).story;
            } else if (prompt.field === 'zonedDates.timeZone') {
              story = applySourceChange(story, {
                zonedDates: { ...(story.source.zonedDates ?? { start: '' }), timeZone: val },
              }).story;
            } else if (prompt.field === 'photo.alt') {
              story = applySourceChange(story, {
                photo: { ...(story.source.photo ?? {}), alt: val },
              }).story;
            } else {
              story = setDestinationOverride(story, dest.id, prompt.field, val);
            }
            opts.onStoryChange?.(story);
            void persist();
            render();
          });
          pField.append(pInput);
          promptBox.append(pField);
        }
        card.append(promptBox);
      }

      // Per-field local overrides with explicit override badges beside affected fields
      const editableMappings = dest.fieldMappings.filter(
        (m) => m.sourceField === 'title' || m.sourceField === 'caption' || m.sourceField === 'venue' || m.sourceField === 'credit',
      );
      if (editableMappings.length > 0) {
        const overrideList = el('div', 'ma-override-list');
        for (const mapping of editableMappings) {
          const ov = dest.overrides[mapping.targetInput];
          const prot = dest.protectedFields[mapping.targetInput]
            ?? dest.protectedFields[mapping.sourceField]
            ?? story.source.protections?.find((p) => p.field === mapping.sourceField || p.field === mapping.targetInput);

          const row = el('div', 'ma-override-row');
          const rowHead = el('div', 'ma-override-row__head');
          rowHead.append(el('span', '', mapping.label));

          const badgeGroup = el('span', 'ma-mode-row');
          if (ov) {
            const ovBadge = el('span', 'ma-badge ma-badge--override', t('Override'));
            ovBadge.dataset.overrideBadge = mapping.targetInput;
            badgeGroup.append(ovBadge);

            const resetBtn = el('button', 'btn btn--ghost btn--sm', t('Reset'));
            resetBtn.type = 'button';
            resetBtn.dataset.resetOverride = mapping.targetInput;
            resetBtn.addEventListener('click', () => {
              story = clearDestinationOverride(story, dest.id, mapping.targetInput);
              opts.onStoryChange?.(story);
              void persist();
              render();
            });
            badgeGroup.append(resetBtn);
          }
          if (prot && prot.kind === 'words') {
            const protBadge = el('span', 'ma-badge ma-badge--protected',
              prot.tier === 'required' ? t('Protected policy') : t('Protected words'));
            protBadge.dataset.protectedBadge = mapping.targetInput;
            badgeGroup.append(protBadge);
          }
          rowHead.append(badgeGroup);

          const input = el('input', 'field-input');
          input.type = 'text';
          input.value = typeof dest.resolvedValues[mapping.targetInput] === 'string'
            ? String(dest.resolvedValues[mapping.targetInput])
            : '';
          input.dataset.destField = mapping.targetInput;
          if (prot && prot.kind === 'words' && prot.tier === 'required') {
            input.readOnly = true;
            input.title = `${prot.authority?.source ?? 'Required rule'} (${prot.authority?.whoMayChange ?? 'Policy owner'})`;
          }
          input.addEventListener('change', () => {
            story = setDestinationOverride(story, dest.id, mapping.targetInput, input.value);
            opts.onStoryChange?.(story);
            void persist();
            render();
          });

          row.append(rowHead, input);
          overrideList.append(row);
        }
        card.append(overrideList);
      }

      // Unresolved override conflicts (two conflicting overrides)
      const unresolved = dest.overrideConflicts.filter((c) => c.status === 'unresolved');
      if (unresolved.length > 0) {
        const conflictBox = el('div', 'ma-prompt-box');
        conflictBox.dataset.overrideConflicts = dest.id;
        for (const c of unresolved) {
          conflictBox.append(
            el('strong', '', `${t('Conflicting override')}: ${c.field}`),
            el('div', '', `${c.localActor ?? t('Local')}: ${formatValuePreview(c.localValue)}`),
            el('div', '', `${c.incomingActor ?? t('Other')}: ${formatValuePreview(c.incomingValue)}`),
          );
          const btns = el('div', 'ma-mode-row');
          for (const [resKind, lbl] of [
            ['keep-local', t('Keep local')],
            ['take-incoming', t('Use incoming')],
            ['take-source', t('Use shared')],
          ] as const) {
            const b = el('button', 'btn btn--ghost btn--sm', lbl);
            b.type = 'button';
            b.dataset.resolveConflict = `${c.id}:${resKind}`;
            b.addEventListener('click', () => {
              story = resolveOverrideConflict(story, dest.id, c.id, resKind);
              opts.onStoryChange?.(story);
              void persist();
              render();
            });
            btns.append(b);
          }
          conflictBox.append(btns);
        }
        card.append(conflictBox);
      }

      // Plan 431 Lineage disclosure
      const lineageDetails = el('details', 'ma-details');
      lineageDetails.dataset.lineage = dest.id;
      lineageDetails.append(
        el('summary', '', t('Lineage')),
        el('div', 'ma-mono', `origin: ${dest.lineage.origin.project} (${dest.lineage.origin.revision})`),
        el('div', 'ma-mono', `revision: ${dest.lineage.revision}`),
        el('div', 'ma-mono', `template: ${dest.toolId}@${dest.templateVersion}`),
      );
      card.append(lineageDetails);

      grid.append(card);
    }

    destCol.append(grid);
    body.append(sourcePanel, destCol);
    root.append(body);

    // ── Status bar ───────────────────────────────────────────────────────────
    const statusBar = el('footer', 'ma-status-bar');
    statusBarTextEl = el('span', '', statusMessage);
    statusBarTextEl.setAttribute('role', 'status');
    statusBarTextEl.setAttribute('aria-live', 'polite');
    const countsEl = el('span', 'ma-mono',
      `${story.destinations.length} destinations · ${story.destinations.filter((d) => d.mode === 'linked').length} linked · ${story.destinations.filter((d) => d.mode === 'copy').length} copy`);
    statusBar.append(statusBarTextEl, countsEl);
    root.append(statusBar);
  };

  void persist();
  render();

  return {
    getStory: () => story,
    setDraftPatch: mergeDraft,
    applyDraft,
    reopenOffline,
    destroy: () => {
      root.remove();
    },
  };
}

export interface OpenMediumAdaptationFromToolOptions {
  host: Pick<HostV1, 'state' | 'export'>;
  manifest: Pick<ToolManifest, 'id' | 'name' | 'version'>;
  model: readonly ToolModelEntryLike[];
  onOpenBatch?: () => void;
}

/**
 * Open the medium-adaptation workspace in a modal dialog seeded from a mounted
 * tool session. Invoked lazily from Make another -> A different use for this piece.
 */
export function openMediumAdaptationDialog(
  opts: OpenMediumAdaptationFromToolOptions,
): { dialog: HTMLDialogElement; handle: MediumAdaptationHandle; close: () => void } {
  const story = extractStoryFromToolSession(opts.manifest, opts.model);
  let handle: MediumAdaptationHandle | null = null;

  const modal = mountModal<void>('', {
    className: 'ma-dialog',
    ariaLabel: t('A different use for this piece'),
    onClose: () => {
      handle?.destroy();
    },
  });

  const close = (): void => {
    modal.close(undefined, { immediate: true });
  };

  handle = mountMediumAdaptation(modal.el, {
    host: opts.host,
    story,
    onOpenBatch: () => {
      close();
      opts.onOpenBatch?.();
    },
    onClose: close,
  });

  return { dialog: modal.el, handle, close };
}
