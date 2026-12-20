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
  buildMediumReferenceSvg,
  clearDestinationOverride,
  commitCandidateRevision,
  computeRelinkDiff,
  createDestinationPreset,
  detachDestination,
  escapeHtml,
  isCalendarAdaptation,
  isPhoneStoryAdaptation,
  isPrintAdaptation,
  isSlidesAdaptation,
  isSpokenSummaryAdaptation,
  isStructuredDataAdaptation,
  isUnknownAdaptation,
  isWebAdaptation,
  listMediumReferenceSpecs,
  planSourceChange,
  relinkDestination,
  resolveOverrideConflict,
  setDestinationOverride,
  validateLinkedStory,
  type AdaptedDestinationV1,
  type CandidateRevisionV1,
  type ChangeImpactReportV1,
  type DecisionSyncState,
  type DeliveryDecisionKind,
  type EventStoryPatch,
  type LinkedStoryV1,
  type MediumKind,
  type RelinkDiffReportV1,
  type SemanticComparisonResult,
} from '../../../../engine/src/medium-adaptation.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { ProtectionConstraintV1 } from '../../../../engine/src/what-stays.ts';
import { projectHistoryPanel } from '../components/creative-history.ts';
import { approvalEdge, deliveryEdge } from '../lib/creative-history-feeds.ts';
import { announce } from '../a11y.ts';
import { mountModal } from '../components/modal.ts';
import { t } from '../i18n.ts';
import { approvalWork } from '../lib/approval-request.ts';
import {
  linkedStoryHistoryEdges,
  discoverAvailableCatalogToolIds,
  openOrCreateStoryForSession,
  reopenLinkedStoryOffline,
  saveLinkedStory,
  stashAdaptedDestinationBatchSeed,
  type ToolModelEntryLike,
} from '../lib/medium-adaptation-store.ts';
import { navigateTo } from '../nav.ts';

export interface WorkDeliveryDecisionResult {
  syncState: DecisionSyncState;
  workReferenceId?: string;
  note?: string;
}

export interface WorkDeliveryAdapter {
  isConnected: () => boolean;
  submitDecision?: (
    dest: AdaptedDestinationV1,
    decision: DeliveryDecisionKind,
    targetRevision: number,
  ) => Promise<WorkDeliveryDecisionResult>;
}

export interface MediumAdaptationOptions {
  host: Pick<HostV1, 'state' | 'export'>;
  story: LinkedStoryV1;
  initialDraftPatch?: EventStoryPatch | null;
  availableTools?: readonly string[];
  workAdapter?: WorkDeliveryAdapter;
  onOpenBatch?: (batchHash?: string) => void;
  onStoryChange?: (story: LinkedStoryV1) => void;
  onClose?: () => void;
  /** Skip initial save on mount when story was just loaded unchanged from storage. */
  skipInitialSave?: boolean;
}

export interface MediumAdaptationHandle {
  getStory: () => LinkedStoryV1;
  setDraftPatch: (patch: EventStoryPatch) => ChangeImpactReportV1;
  applyDraft: (deliveryDecisions?: Readonly<Record<string, DeliveryDecisionKind>>) => Promise<ChangeImpactReportV1 | null>;
  reopenOffline: () => Promise<{ story: LinkedStoryV1 | null; comparison?: SemanticComparisonResult }>;
  flushPersistence: () => Promise<void>;
  destroy: () => void;
}

const CORE_MEDIUM_PICKER: ReadonlyArray<{ kind: MediumKind; label: string; hint: string }> = [
  { kind: 'print', label: 'Print piece', hint: 'Physical size, bleed, safe margin, 300 DPI' },
  { kind: 'phone-story', label: 'Phone vertical story', hint: '9:16 safe areas, text reflow, pacing' },
  { kind: 'calendar', label: 'Calendar invitation', hint: 'Structured time, IANA timezone, ICS' },
  { kind: 'spoken-summary', label: 'Spoken summary', hint: 'Transcript and audio hook (Plan 430)' },
  { kind: 'slides', label: 'Presentation slides', hint: '16:9 deck, speaker notes, document readiness' },
  { kind: 'web', label: 'Web card & meta', hint: 'Semantic HTML card, OpenGraph and Twitter meta' },
  { kind: 'data', label: 'Structured data', hint: 'Schema.org Event JSON-LD and JSON interchange' },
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

function defaultWorkAdapter(): WorkDeliveryAdapter {
  return {
    isConnected: () => Boolean(approvalWork()),
  };
}

function buildPrintPreview(
  dest: AdaptedDestinationV1,
  onDownloadProof: (svgText: string, filename: string) => void,
  onSendToBatch: (dest: AdaptedDestinationV1) => void,
): HTMLElement {
  const wrap = el('div', 'ma-preview ma-preview--print');
  if (!isPrintAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  const bleedPctX = out.fullWidth > 0 ? Math.max(2, (out.bleed / out.fullWidth) * 100) : 2;
  const bleedPctY = out.fullHeight > 0 ? Math.max(2, (out.bleed / out.fullHeight) * 100) : 2;
  const safePctX = out.trimWidth > 0 ? Math.max(3, (out.safeMargin / out.trimWidth) * 100) : 4;
  const safePctY = out.trimHeight > 0 ? Math.max(3, (out.safeMargin / out.trimHeight) * 100) : 4;

  const bleed = el('div', 'ma-print-bleed');
  bleed.style.padding = `${bleedPctY.toFixed(1)}% ${bleedPctX.toFixed(1)}%`;
  const bleedLabel = el('div', 'ma-card__meta',
    `Bleed ${out.fullWidth} x ${out.fullHeight} ${out.unit} (+${out.bleed} ${out.unit}) · ${out.dpi} DPI · ${out.colorSpace.toUpperCase()} · ${out.format}`);
  const trim = el('div', 'ma-print-trim');
  trim.style.padding = `${safePctY.toFixed(1)}% ${safePctX.toFixed(1)}%`;
  const trimLabel = el('div', 'ma-card__meta',
    `Trim ${out.paperLabel} (${out.trimWidth} x ${out.trimHeight} ${out.unit}) · Safe margin ${out.safeMargin} ${out.unit}${out.cropMarks ? ' · Crop marks' : ''}`);
  const safe = el('div', 'ma-print-safe');

  if (out.fields.photo) {
    const photoDesc = out.fields.photo.alt || out.fields.photo.assetId || out.fields.photo.src || t('Hero photo');
    safe.append(el('div', 'ma-card__meta', `${t('Photo')}: ${photoDesc}`));
  }
  safe.append(
    el('strong', '', out.fields.title || t('Untitled piece')),
    ...(out.fields.subtitle ? [el('div', 'ma-card__meta', out.fields.subtitle)] : []),
    ...(out.fields.caption ? [el('div', '', out.fields.caption)] : []),
    ...(out.fields.venue ? [el('div', 'ma-card__meta', `${t('Venue')}: ${out.fields.venue}`)] : []),
    ...(out.fields.dateSummary ? [el('div', 'ma-card__meta', out.fields.dateSummary)] : []),
    ...(out.fields.url ? [el('div', 'ma-mono', out.fields.url)] : []),
    ...(out.fields.credit ? [el('div', 'ma-card__meta', `${t('Credit')}: ${out.fields.credit}`)] : []),
  );

  trim.append(trimLabel, safe);
  bleed.append(bleedLabel, trim);
  wrap.append(bleed);

  const actions = el('div', 'ma-mode-row');
  const proofSvg = buildMediumReferenceSvg(dest);
  if (proofSvg) {
    const proofBtn = el('button', 'btn btn--ghost btn--sm', t('Download print proof (.svg)'));
    proofBtn.type = 'button';
    proofBtn.dataset.action = 'download-print-proof';
    proofBtn.dataset.dest = dest.id;
    proofBtn.addEventListener('click', () => onDownloadProof(proofSvg, `${dest.sourceEventId}-${dest.id}-proof.svg`));
    actions.append(proofBtn);
  }
  const batchBtn = el('button', 'btn btn--ghost btn--sm', t('Send to Batch'));
  batchBtn.type = 'button';
  batchBtn.dataset.action = 'send-dest-batch';
  batchBtn.dataset.dest = dest.id;
  batchBtn.addEventListener('click', () => onSendToBatch(dest));
  actions.append(batchBtn);
  wrap.append(actions);

  return wrap;
}

function buildPhoneStoryPreview(
  dest: AdaptedDestinationV1,
  activeSlideIndex: number,
  onSelectSlide: (nextIndex: number) => void,
  onDownloadFrame: (svgText: string, filename: string) => void,
  onSendToBatch: (dest: AdaptedDestinationV1) => void,
): HTMLElement {
  const wrap = el('div', 'ma-preview');
  if (!isPhoneStoryAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  const slides = out.reflow.slides;
  const idx = Math.max(0, Math.min(activeSlideIndex, Math.max(0, slides.length - 1)));
  const slide = slides[idx] ?? slides[0];

  const topPct = out.height > 0 ? (out.safeAreas.topPx / out.height) * 100 : 13;
  const botPct = out.height > 0 ? (out.safeAreas.bottomPx / out.height) * 100 : 18;

  const frame = el('div', 'ma-story-frame');
  const topSafe = el('div', 'ma-story-safe-zone', `Top safe ${out.safeAreas.topPx}px (${topPct.toFixed(0)}%)`);
  topSafe.style.flex = `0 0 ${topPct.toFixed(1)}%`;

  const content = el('div', 'ma-story-content');
  content.setAttribute('dir', out.direction);
  if (out.fields.photo) {
    const photoDesc = out.fields.photo.alt || out.fields.photo.assetId || out.fields.photo.src || t('Background photo');
    content.append(el('div', 'ma-card__meta', `${t('Photo')}: ${photoDesc}`));
  }
  if (slide) {
    content.append(el('strong', '', slide.headingLines.join(' ') || t('Untitled story')));
    for (const line of slide.lines) {
      content.append(el('div', 'ma-card__meta', line));
    }
  }
  if (out.fields.venue) content.append(el('div', 'ma-card__meta', out.fields.venue));
  if (out.fields.dateSummary) content.append(el('div', 'ma-card__meta', out.fields.dateSummary));
  if (out.fields.url) content.append(el('div', 'ma-mono', out.fields.url));

  const bottomSafe = el('div', 'ma-story-safe-zone', `Bottom safe ${out.safeAreas.bottomPx}px (${botPct.toFixed(0)}%)`);
  bottomSafe.style.flex = `0 0 ${botPct.toFixed(1)}%`;
  frame.append(topSafe, content, bottomSafe);

  const slideLabel = slide ? `Frame ${idx + 1}/${slides.length} (${slide.durationSeconds}s)` : '';
  const metrics = el('div', 'ma-card__meta',
    `${out.aspectRatio} (${out.width}x${out.height}px) · ${slideLabel} · ${out.pacing.totalDurationSeconds}s total · Static frames ready`);
  wrap.append(frame, metrics);

  const controls = el('div', 'ma-mode-row');
  if (slides.length > 1) {
    const prevBtn = el('button', 'btn btn--ghost btn--sm', t('Previous frame'));
    prevBtn.type = 'button';
    prevBtn.dataset.action = 'story-prev-slide';
    prevBtn.dataset.dest = dest.id;
    prevBtn.disabled = idx <= 0;
    prevBtn.addEventListener('click', () => onSelectSlide(idx - 1));

    const nextBtn = el('button', 'btn btn--ghost btn--sm', t('Next frame'));
    nextBtn.type = 'button';
    nextBtn.dataset.action = 'story-next-slide';
    nextBtn.dataset.dest = dest.id;
    nextBtn.disabled = idx >= slides.length - 1;
    nextBtn.addEventListener('click', () => onSelectSlide(idx + 1));
    controls.append(prevBtn, nextBtn);
  }

  const frameSvg = buildMediumReferenceSvg(dest, idx);
  if (frameSvg) {
    const dlBtn = el('button', 'btn btn--ghost btn--sm', t('Download frame (.svg)'));
    dlBtn.type = 'button';
    dlBtn.dataset.action = 'download-story-frame';
    dlBtn.dataset.dest = dest.id;
    dlBtn.addEventListener('click', () => onDownloadFrame(frameSvg, `${dest.sourceEventId}-${dest.id}-frame-${idx + 1}.svg`));
    controls.append(dlBtn);
  }

  const batchBtn = el('button', 'btn btn--ghost btn--sm', t('Send to Batch'));
  batchBtn.type = 'button';
  batchBtn.dataset.action = 'send-dest-batch';
  batchBtn.dataset.dest = dest.id;
  batchBtn.addEventListener('click', () => onSendToBatch(dest));
  controls.append(batchBtn);
  wrap.append(controls);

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
    if (out.icsFields.allDay) {
      addRow(t('Dates'), `${out.resolvedRange.startDate ?? out.icsFields.dtStart} (all day)`, true);
    } else {
      addRow(t('Start'), `${out.resolvedRange.start?.localIso ?? out.icsFields.dtStart} (${out.resolvedRange.start?.offsetLabel ?? ''})`, true);
      addRow(t('End'), `${out.resolvedRange.end?.localIso ?? out.icsFields.dtEnd} (${out.resolvedRange.end?.offsetLabel ?? ''})`, true);
      addRow(t('Timezone'), out.icsFields.timeZone, true);
      addRow(t('UTC instants'), `${out.icsFields.dtStartUtc} -> ${out.icsFields.dtEndUtc}`, true);
    }
    if (out.resolvedRange.durationMinutes !== undefined) {
      addRow(t('Duration'), `${out.resolvedRange.durationMinutes} min${out.resolvedRange.crossesDstTransition ? ' (crosses DST)' : ''}`);
    }
    addRow(t('Venue'), out.icsFields.location);
    if (out.icsFields.url) addRow(t('Link'), out.icsFields.url, true);
  } else {
    addRow(t('Status'), t('Add start date/time and a named IANA timezone to build the calendar invitation.'));
  }

  wrap.append(dl);

  for (const w of out.warnings) {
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

function buildSlidesPreview(
  dest: AdaptedDestinationV1,
  activeSlideIndex: number,
  onSelectSlide: (nextIndex: number) => void,
  onDownloadSlide: (svgText: string, filename: string) => void,
  onSendToBatch: (dest: AdaptedDestinationV1) => void,
): HTMLElement {
  const wrap = el('div', 'ma-preview');
  if (!isSlidesAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  const slides = out.slides;
  const idx = Math.max(0, Math.min(activeSlideIndex, Math.max(0, slides.length - 1)));
  const slide = slides[idx] ?? slides[0];

  const frame = el('div', 'ma-slide-frame');
  frame.setAttribute('dir', out.direction);
  frame.style.aspectRatio = out.aspectRatio === '4:3' ? '4 / 3' : '16 / 9';
  if (slide) {
    frame.append(
      el('div', 'ma-card__meta', `Slide ${idx + 1}/${slides.length} · ${slide.role} · ${out.aspectRatio} (${out.width}x${out.height}px)`),
      el('strong', '', slide.headingLines.join(' ') || t('Untitled slide')),
    );
    for (const line of slide.bodyLines.slice(0, 5)) {
      frame.append(el('div', 'ma-card__meta', line));
    }
    if (slide.role === 'cover' && out.fields.photo) {
      const photoDesc = out.fields.photo.alt || out.fields.photo.assetId || out.fields.photo.src || t('Cover photo');
      frame.append(el('div', 'ma-card__meta', `${t('Photo')}: ${photoDesc}`));
    }
    if (slide.role === 'cta' && out.fields.url) {
      frame.append(el('div', 'ma-mono', `${t('Link')}: ${out.fields.url}`));
    }
  }
  wrap.append(frame);

  if (slide?.speakerNotes) {
    wrap.append(el('div', 'ma-card__meta', `${t('Speaker notes')}: ${slide.speakerNotes}`));
  }

  const rpt = out.readiness.readinessReport;
  const readinessParts = [`${rpt.passedCount} passed`];
  if (rpt.failedCount > 0) readinessParts.push(`${rpt.failedCount} failed (${rpt.failed.join(', ')})`);
  if (rpt.notRunCount > 0) readinessParts.push(`${rpt.notRunCount} not run (${rpt.notRun.join(', ')})`);
  wrap.append(el('div', 'ma-card__meta', `Plan 430 document checks: ${readinessParts.join(' · ')} · Static slides fallback ready`));

  const controls = el('div', 'ma-mode-row');
  if (slides.length > 1) {
    const prevBtn = el('button', 'btn btn--ghost btn--sm', t('Previous slide'));
    prevBtn.type = 'button';
    prevBtn.dataset.action = 'slides-prev-slide';
    prevBtn.dataset.dest = dest.id;
    prevBtn.disabled = idx <= 0;
    prevBtn.addEventListener('click', () => onSelectSlide(idx - 1));

    const nextBtn = el('button', 'btn btn--ghost btn--sm', t('Next slide'));
    nextBtn.type = 'button';
    nextBtn.dataset.action = 'slides-next-slide';
    nextBtn.dataset.dest = dest.id;
    nextBtn.disabled = idx >= slides.length - 1;
    nextBtn.addEventListener('click', () => onSelectSlide(idx + 1));
    controls.append(prevBtn, nextBtn);
  }

  const slideSvg = buildMediumReferenceSvg(dest, idx);
  if (slideSvg) {
    const dlBtn = el('button', 'btn btn--ghost btn--sm', t('Download slide (.svg)'));
    dlBtn.type = 'button';
    dlBtn.dataset.action = 'download-slide-svg';
    dlBtn.dataset.dest = dest.id;
    dlBtn.addEventListener('click', () => onDownloadSlide(slideSvg, `${dest.sourceEventId}-${dest.id}-slide-${idx + 1}.svg`));
    controls.append(dlBtn);
  }

  const batchBtn = el('button', 'btn btn--ghost btn--sm', t('Send to Batch'));
  batchBtn.type = 'button';
  batchBtn.dataset.action = 'send-dest-batch';
  batchBtn.dataset.dest = dest.id;
  batchBtn.addEventListener('click', () => onSendToBatch(dest));
  controls.append(batchBtn);
  wrap.append(controls);

  return wrap;
}

function buildWebPreview(
  dest: AdaptedDestinationV1,
  onDownloadHtml: (htmlText: string, filename: string) => void,
): HTMLElement {
  const wrap = el('div', 'ma-preview');
  if (!isWebAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  // Render preview strictly via textContent (zero innerHTML with untrusted text).
  const card = el('div', 'ma-web-card');
  card.setAttribute('lang', out.language);
  card.setAttribute('dir', out.direction);
  card.append(
    el('strong', '', out.fields.title || t('Untitled web card')),
    ...(out.fields.subtitle ? [el('div', 'ma-card__meta', out.fields.subtitle)] : []),
    ...(out.fields.dateSummary ? [el('div', 'ma-card__meta', `${t('When')}: ${out.fields.dateSummary}`)] : []),
    ...(out.fields.venue ? [el('div', 'ma-card__meta', `${t('Where')}: ${out.fields.venue}`)] : []),
    ...(out.fields.caption ? [el('p', '', out.fields.caption)] : []),
    ...(out.canonicalUrl ? [el('div', 'ma-mono', out.canonicalUrl)] : []),
    ...(out.fields.credit ? [el('div', 'ma-card__meta', out.fields.credit)] : []),
  );
  wrap.append(
    card,
    el('div', 'ma-card__meta',
      `lang="${out.language}" · dir="${out.direction}" · ${out.metaTags.length} meta tags · reading order: ${out.readingOrder.join(' -> ') || 'empty'}`),
  );

  for (const w of out.warnings) {
    wrap.append(el('div', 'ma-card__meta', w));
  }

  const snippetDetails = el('details', 'ma-details');
  const snippetPre = el('pre', 'ma-code-block');
  snippetPre.textContent = `${out.metaHtml}\n\n${out.cardHtml}`.trim();
  snippetDetails.append(el('summary', '', t('Escaped HTML & meta snippet')), snippetPre);
  wrap.append(snippetDetails);

  const dlBtn = el('button', 'btn btn--ghost btn--sm', t('Download HTML (.html)'));
  dlBtn.type = 'button';
  dlBtn.dataset.action = 'download-web-html';
  dlBtn.dataset.dest = dest.id;
  const fullHtml = `<!DOCTYPE html>\n<html lang="${escapeHtml(out.language)}" dir="${out.direction}">\n<head>\n<meta charset="utf-8" />\n${out.metaHtml}\n</head>\n<body>\n${out.cardHtml}\n</body>\n</html>\n`;
  dlBtn.addEventListener('click', () => onDownloadHtml(fullHtml, `${dest.sourceEventId}-${dest.id}.html`));
  wrap.append(dlBtn);

  return wrap;
}

function buildStructuredDataPreview(
  dest: AdaptedDestinationV1,
  onDownloadText: (content: string, mime: string, filename: string, msg: string) => void,
): HTMLElement {
  const wrap = el('div', 'ma-preview');
  if (!isStructuredDataAdaptation(dest.adaptation)) return wrap;
  const out = dest.adaptation;
  wrap.setAttribute('dir', out.direction);

  const dl = el('dl', 'ma-cal-grid');
  const addRow = (term: string, val: string, mono = false): void => {
    dl.append(el('dt', '', term));
    dl.append(el('dd', mono ? 'ma-mono' : '', val || t('Not set')));
  };
  addRow(t('Schema'), 'https://schema.org/Event', true);
  addRow(t('Status'), out.readyForJsonLd ? t('Valid Schema.org Event') : `${t('Missing required')}: ${out.missingRequiredFields.join(', ')}`);
  if (out.jsonLd.startDate) addRow(t('startDate'), out.jsonLd.startDate, true);
  if (out.jsonLd.endDate) addRow(t('endDate'), out.jsonLd.endDate, true);
  if (out.jsonLd.location?.name) addRow(t('location'), out.jsonLd.location.name);
  addRow(t('inLanguage'), out.jsonLd.inLanguage, true);
  if (out.missingRecommendedFields.length > 0) {
    addRow(t('Optional missing'), out.missingRecommendedFields.join(', '));
  }
  wrap.append(dl);

  for (const w of out.warnings) {
    wrap.append(el('div', 'ma-card__meta', w));
  }

  const jsonDetails = el('details', 'ma-details');
  const jsonPre = el('pre', 'ma-code-block');
  jsonPre.textContent = out.jsonLdText;
  jsonDetails.append(el('summary', '', t('Schema.org JSON-LD')), jsonPre);
  wrap.append(jsonDetails);

  const actions = el('div', 'ma-mode-row');
  const ldBtn = el('button', 'btn btn--ghost btn--sm', t('Download JSON-LD (.jsonld)'));
  ldBtn.type = 'button';
  ldBtn.dataset.action = 'download-jsonld';
  ldBtn.dataset.dest = dest.id;
  ldBtn.addEventListener('click', () =>
    onDownloadText(out.jsonLdText, 'application/ld+json;charset=utf-8', `${dest.sourceEventId}-${dest.id}.jsonld`, t('Downloaded Schema.org JSON-LD.')));

  const dataBtn = el('button', 'btn btn--ghost btn--sm', t('Download interchange (.json)'));
  dataBtn.type = 'button';
  dataBtn.dataset.action = 'download-interchange-json';
  dataBtn.dataset.dest = dest.id;
  dataBtn.addEventListener('click', () =>
    onDownloadText(out.interchangeText, 'application/json;charset=utf-8', `${dest.sourceEventId}-${dest.id}-interchange.json`, t('Downloaded event interchange JSON.')));

  actions.append(ldBtn, dataBtn);
  wrap.append(actions);

  return wrap;
}

interface FocusBookmark {
  selector: string;
  selectionStart?: number | null;
  selectionEnd?: number | null;
}

function captureFocusBookmark(root: HTMLElement): FocusBookmark | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !root.contains(active)) return null;
  const attrs = [
    ['data-source-field', active.dataset.sourceField],
    ['data-dest-field', active.dataset.destField],
    ['data-missing-field', active.dataset.missingField],
    ['data-action', active.dataset.action],
    ['data-pick-medium', active.dataset.pickMedium],
  ] as const;
  const cardId = active.closest<HTMLElement>('[data-dest-id]')?.dataset.destId;
  for (const [attr, val] of attrs) {
    if (!val) continue;
    const prefix = cardId ? `[data-dest-id="${cardId}"] ` : '';
    const selector = `${prefix}[${attr}="${val}"]`;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
      return { selector, selectionStart: active.selectionStart, selectionEnd: active.selectionEnd };
    }
    return { selector };
  }
  return null;
}

function restoreFocusBookmark(root: HTMLElement, bookmark: FocusBookmark | null): void {
  if (!bookmark) return;
  const target = root.querySelector<HTMLElement>(bookmark.selector);
  if (!target) return;
  target.focus({ preventScroll: true });
  if (
    (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
    && bookmark.selectionStart !== undefined
    && bookmark.selectionStart !== null
  ) {
    try {
      target.setSelectionRange(bookmark.selectionStart, bookmark.selectionEnd ?? bookmark.selectionStart);
    } catch {
      /* non-selectable input type */
    }
  }
}

/**
 * Mount the medium-adaptation workspace inside `container`.
 */
export function mountMediumAdaptation(
  container: HTMLElement,
  opts: MediumAdaptationOptions,
): MediumAdaptationHandle {
  const workAdapter = opts.workAdapter ?? defaultWorkAdapter();
  let story: LinkedStoryV1 = opts.story;
  let draftPatch: EventStoryPatch = opts.initialDraftPatch ? structuredClone(opts.initialDraftPatch) : {};
  let deliveryDecisions: Record<string, DeliveryDecisionKind> = {};
  let activeRelinkDestId: string | null = null;
  let relinkChoices: Record<string, 'accept-source' | 'keep-as-override'> = {};
  const storySlideIndices = new Map<string, number>();
  const openDisclosures = new Set<string>();

  let persistState: 'idle' | 'saving' | 'saved' | 'failed' = opts.skipInitialSave ? 'saved' : 'saving';
  let statusMessage = opts.skipInitialSave
    ? t('Loaded saved story offline.')
    : t('Saving offline...');
  let latestPersistPromise: Promise<void> = Promise.resolve();
  let persistGen = 0;

  const root = el('section', 'ma-shell');
  root.setAttribute('aria-label', t('Different uses for this piece'));
  container.replaceChildren(root);

  let statusBarTextEl: HTMLElement | null = null;
  const updateStatusUi = (): void => {
    if (statusBarTextEl) {
      statusBarTextEl.textContent = statusMessage;
      statusBarTextEl.dataset.persistState = persistState;
    }
  };

  const persist = (): Promise<void> => {
    const gen = ++persistGen;
    persistState = 'saving';
    statusMessage = t('Saving offline...');
    updateStatusUi();
    const run = saveLinkedStory(opts.host.state, story)
      .then(() => {
        if (gen !== persistGen) return;
        persistState = 'saved';
        statusMessage = t('Saved offline. Copies and links reopen without network.');
        updateStatusUi();
      })
      .catch(() => {
        if (gen !== persistGen) return;
        persistState = 'failed';
        statusMessage = t('Offline save failed (working in memory).');
        updateStatusUi();
      });
    latestPersistPromise = run;
    return run;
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
      ...(patch.photo
        ? {
            photo: {
              ...(story.source.photo ?? {}),
              ...(draftPatch.photo ?? {}),
              ...patch.photo,
            },
          }
        : {}),
    };
    render();
    return planSourceChange(story, draftPatch);
  };

  const applyDraft = async (
    explicitDecisions?: Readonly<Record<string, DeliveryDecisionKind>>,
  ): Promise<ChangeImpactReportV1 | null> => {
    if (!hasDraft()) return null;
    const validation = validateLinkedStory(story, {
      ...(opts.availableTools ? { availableTools: opts.availableTools } : {}),
    });
    if (validation.errors.some((e) => e.code === 'duplicate-destination-id' || e.code === 'dependency-cycle')) {
      statusMessage = t('Resolve blocking validation errors before applying changes.');
      updateStatusUi();
      return null;
    }

    const decisions = explicitDecisions ?? deliveryDecisions;
    const previewImpact = planSourceChange(story, draftPatch);
    const workReferences: Record<string, string> = {};
    const decisionSyncStates: Record<string, DecisionSyncState> = {};

    for (const destId of previewImpact.requiresDeliveryDecisionIds) {
      const dec = decisions[destId] ?? 'keep-delivered-as-is';
      const dest = story.destinations.find((d) => d.id === destId);
      if (!dest) continue;
      if (dec === 'detach-copy') {
        decisionSyncStates[destId] = 'detached';
        continue;
      }
      if (workAdapter.isConnected() && workAdapter.submitDecision && (dec === 'queue-new-revision' || dec === 'request-reapproval')) {
        try {
          const submitted = await workAdapter.submitDecision(dest, dec, previewImpact.toRevision);
          decisionSyncStates[destId] = submitted.syncState;
          if (submitted.workReferenceId) workReferences[destId] = submitted.workReferenceId;
        } catch {
          decisionSyncStates[destId] = 'local-proposal';
        }
      } else {
        decisionSyncStates[destId] = 'local-proposal';
      }
    }

    const res = applySourceChange(story, draftPatch, {
      deliveryDecisions: decisions,
      workReferences,
      decisionSyncStates,
    });
    story = res.story;
    draftPatch = {};
    deliveryDecisions = {};
    opts.onStoryChange?.(story);
    void persist();
    announce(t('Updated linked destinations.'));
    render();
    return res.impact;
  };

  const reopenOffline = async () => {
    await latestPersistPromise;
    const res = await reopenLinkedStoryOffline(opts.host.state, story.source.eventId, story);
    if (res.story) {
      story = res.story;
      draftPatch = {};
      persistState = 'saved';
      statusMessage = res.comparison?.equivalent
        ? t('Reopened offline: all outputs match semantically.')
        : t('Reopened offline with differences detected.');
      opts.onStoryChange?.(story);
      render();
    }
    return res;
  };

  const downloadBlobText = (content: string, mime: string, filename: string, announcement: string): void => {
    const blob = new Blob([content], { type: mime });
    opts.host.export.download(blob, filename);
    announce(announcement);
  };

  const sendDestinationToBatch = (dest: AdaptedDestinationV1): void => {
    const hash = stashAdaptedDestinationBatchSeed(dest);
    if (hash) {
      if (opts.onOpenBatch) opts.onOpenBatch(hash);
      else navigateTo(hash);
      announce(t('Opened adapted piece in Batch.'));
    } else if (opts.onOpenBatch) {
      opts.onOpenBatch();
    }
  };

  const render = (): void => {
    const focusBookmark = captureFocusBookmark(root);
    const prevBody = root.querySelector<HTMLElement>('.ma-body');
    const savedScrollTop = prevBody?.scrollTop ?? 0;

    for (const det of root.querySelectorAll<HTMLDetailsElement>('details[data-lineage]')) {
      const id = det.dataset.lineage;
      if (id) {
        if (det.open) openDisclosures.add(id);
        else openDisclosures.delete(id);
      }
    }

    root.replaceChildren();
    const impact = currentImpact();
    const validation = validateLinkedStory(story, {
      ...(opts.availableTools ? { availableTools: opts.availableTools } : {}),
    });
    const hasHardBlocker = validation.errors.some(
      (e) => e.code === 'duplicate-destination-id' || e.code === 'dependency-cycle',
    );

    // ── Header ───────────────────────────────────────────────────────────────
    const header = el('header', 'ma-header');
    const titleGroup = el('div', 'ma-header__title-group');
    const workStateLabel = workAdapter.isConnected() ? t('Work connected') : t('Offline / local proposals');
    titleGroup.append(
      el('h2', 'ma-header__title', t('A different use for this piece')),
      el('p', 'ma-header__sub',
        `${t('One story, linked outputs')} · ${story.source.eventId} · rev ${story.source.revision} · ${workStateLabel}`),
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
      batchBtn.addEventListener('click', () => {
        const firstDesign = story.destinations.find((d) => d.medium === 'print' || d.medium === 'phone-story' || d.medium === 'slides');
        if (firstDesign) sendDestinationToBatch(firstDesign);
        else opts.onOpenBatch?.();
      });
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

    if (validation.errors.length > 0) {
      const errBox = el('div', 'ma-prompt-box');
      errBox.dataset.validationErrors = '';
      for (const err of validation.errors) {
        errBox.append(el('div', '', err.message));
      }
      sourcePanel.append(errBox);
    }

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
          let seq = story.destinations.length + 1;
          let nextId = `${item.kind}-${seq}`;
          while (story.destinations.some((d) => d.id === nextId)) {
            seq += 1;
            nextId = `${item.kind}-${seq}`;
          }
          const added = createDestinationPreset(story.source, {
            id: nextId,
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

    const specRequired = listMediumReferenceSpecs({ supportStatus: 'spec-required' });
    if (specRequired.length > 0) {
      const refDetails = el('details', 'ma-details');
      refDetails.dataset.specRequiredOutputs = '';
      refDetails.append(
        el('summary', '', t('Physical, spatial & assistive outputs (reference spec required)')),
      );
      const specList = el('ul', 'ma-impact-list');
      for (const spec of specRequired) {
        const li = el('li', 'ma-impact-item');
        li.dataset.refSpecId = spec.id;
        li.append(
          el('strong', '', `${spec.label} · ${spec.category} (${spec.supportStatus})`),
          el('div', 'ma-card__meta', `${t('Units')}: ${spec.units}`),
          el('div', 'ma-card__meta', `${t('Reference proof')}: ${spec.referenceProof}`),
        );
        specList.append(li);
      }
      refDetails.append(specList);
      destCol.append(refDetails);
    }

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
          const modeHint = workAdapter.isConnected() ? '' : ` (${t('offline proposal until Work sync')})`;
          decisionWrap.append(el('span', 'ma-field__label-row', `${t('Delivery decision')}${modeHint}`));
          const select = el('select', 'field-select');
          select.dataset.deliveryDecision = d.destinationId;
          const choices: ReadonlyArray<[DeliveryDecisionKind, string]> = [
            ['keep-delivered-as-is', t('Keep delivered piece as is')],
            ['queue-new-revision', workAdapter.isConnected() ? t('Queue new revision for delivery') : t('Record offline revision proposal')],
            ['request-reapproval', workAdapter.isConnected() ? t('Request re-approval') : t('Record offline re-approval proposal')],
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
      applyBtn.disabled = hasHardBlocker;
      applyBtn.addEventListener('click', () => { void applyDraft(); });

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
      const engineTag = dest.engineKind === 'engine-native' ? t('built-in') : `${dest.toolId} v${dest.templateVersion}`;
      headLeft.append(
        el('h4', 'ma-card__title', dest.label),
        el('p', 'ma-card__meta',
          `${engineTag} · rev ${dest.sourceRevision} · ${dest.translationStatus.resolvedLanguage} (${dest.translationStatus.direction.toUpperCase()})`),
      );

      const badges = el('div', 'ma-mode-row');
      badges.append(el('span', dest.mode === 'copy' ? 'ma-badge ma-badge--copy' : 'ma-badge',
        dest.mode === 'copy' ? t('Independent copy') : t('Linked')));
      if (dest.delivery.status !== 'draft') {
        badges.append(el('span', 'ma-badge ma-badge--delivery', dest.delivery.status));
      }
      head.append(headLeft, badges);
      card.append(head);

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

      if (dest.mode === 'copy' && activeRelinkDestId === dest.id) {
        const diff: RelinkDiffReportV1 = computeRelinkDiff(story, dest.id);
        const diffBox = el('div', 'ma-relink-diff');
        diffBox.dataset.relinkDiff = dest.id;
        diffBox.append(el('strong', '', `${t('Relink diff')}: ${diff.summary}`));
        if (diff.requiresNewDeliveryDecision) {
          diffBox.append(el('div', 'ma-card__meta',
            t('This piece has an active delivery hold; relinking will record a candidate revision without altering the live output.')));
        }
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

      if (isPrintAdaptation(dest.adaptation)) {
        card.append(buildPrintPreview(
          dest,
          (svg, name) => downloadBlobText(svg, 'image/svg+xml;charset=utf-8', name, t('Downloaded print proof.')),
          sendDestinationToBatch,
        ));
      } else if (isPhoneStoryAdaptation(dest.adaptation)) {
        const curSlide = storySlideIndices.get(dest.id) ?? 0;
        card.append(buildPhoneStoryPreview(
          dest,
          curSlide,
          (nextIdx) => {
            storySlideIndices.set(dest.id, nextIdx);
            render();
          },
          (svg, name) => downloadBlobText(svg, 'image/svg+xml;charset=utf-8', name, t('Downloaded story frame.')),
          sendDestinationToBatch,
        ));
      } else if (isCalendarAdaptation(dest.adaptation)) {
        card.append(buildCalendarPreview(
          dest,
          (ics, name) => downloadBlobText(ics, 'text/calendar;charset=utf-8', name, t('Downloaded calendar invitation.')),
        ));
      } else if (isSpokenSummaryAdaptation(dest.adaptation)) {
        card.append(buildSpokenSummaryPreview(dest));
      } else if (isSlidesAdaptation(dest.adaptation)) {
        const curSlide = storySlideIndices.get(dest.id) ?? 0;
        card.append(buildSlidesPreview(
          dest,
          curSlide,
          (nextIdx) => {
            storySlideIndices.set(dest.id, nextIdx);
            render();
          },
          (svg, name) => downloadBlobText(svg, 'image/svg+xml;charset=utf-8', name, t('Downloaded presentation slide.')),
          sendDestinationToBatch,
        ));
      } else if (isWebAdaptation(dest.adaptation)) {
        card.append(buildWebPreview(
          dest,
          (html, name) => downloadBlobText(html, 'text/html;charset=utf-8', name, t('Downloaded web event card.')),
        ));
      } else if (isStructuredDataAdaptation(dest.adaptation)) {
        card.append(buildStructuredDataPreview(dest, downloadBlobText));
      } else if (isUnknownAdaptation(dest.adaptation)) {
        card.append(el('div', 'ma-preview', dest.adaptation.note));
      }

      // Pending candidate revisions held under Work 88/89 policy
      const candidates: readonly CandidateRevisionV1[] = dest.delivery.candidateRevisions ?? [];
      if (candidates.length > 0) {
        const candBox = el('div', 'ma-relink-diff');
        candBox.dataset.candidateRevisions = dest.id;
        candBox.append(el('strong', '', `${t('Held candidate revisions')} (${candidates.length})`));
        for (const cand of candidates) {
          const syncLabel = cand.decisionSyncState === 'local-proposal'
            ? t('Offline proposal awaiting Work sync')
            : cand.decisionSyncState;
          const row = el('div', 'ma-diff-row');
          row.append(
            el('div', 'ma-mono', `${cand.candidateId} · ${syncLabel}`),
            ...(cand.note ? [el('div', 'ma-card__meta', cand.note)] : []),
          );
          const promoteBtn = el('button', 'btn btn--ghost btn--sm', t('Confirm and promote revision'));
          promoteBtn.type = 'button';
          promoteBtn.dataset.promoteCandidate = cand.candidateId;
          promoteBtn.addEventListener('click', () => {
            story = commitCandidateRevision(story, dest.id, cand.candidateId);
            opts.onStoryChange?.(story);
            void persist();
            announce(t('Confirmed candidate revision.'));
            render();
          });
          row.append(promoteBtn);
          candBox.append(row);
        }
        card.append(candBox);
      }

      if (!dest.translationStatus.complete && dest.translationStatus.notices.length > 0) {
        const noticeBox = el('div', 'ma-prompt-box');
        noticeBox.dataset.translationNotices = dest.id;
        for (const notice of dest.translationStatus.notices) {
          noticeBox.append(el('div', '', notice));
        }
        card.append(noticeBox);
      }

      // Missing-data prompts scoped strictly to this destination (M4 fix!)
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
            if (dest.mode === 'copy') {
              // On detached copies, apply locally via nested override without mutating shared source!
              story = setDestinationOverride(story, dest.id, prompt.field, val);
              opts.onStoryChange?.(story);
              void persist();
              render();
              return;
            }
            // On linked destinations, route shared field additions through Change-impact review!
            if (prompt.field === 'zonedDates.start') {
              mergeDraft({ zonedDates: { start: val } });
            } else if (prompt.field === 'zonedDates.timeZone') {
              mergeDraft({ zonedDates: { start: effSource.zonedDates?.start ?? '', timeZone: val } });
            } else if (prompt.field === 'photo.alt') {
              mergeDraft({ photo: { alt: val } });
            } else if (prompt.field === 'venue') {
              mergeDraft({ venue: val });
            } else if (prompt.field === 'title') {
              mergeDraft({ title: val });
            } else {
              story = setDestinationOverride(story, dest.id, prompt.field, val);
              opts.onStoryChange?.(story);
              void persist();
              render();
            }
          });
          pField.append(pInput);
          promptBox.append(pField);
        }
        card.append(promptBox);
      }

      const editableMappings = dest.fieldMappings.filter(
        (m) => m.sourceField === 'title' || m.sourceField === 'caption' || m.sourceField === 'venue' || m.sourceField === 'credit',
      );
      if (editableMappings.length > 0) {
        const overrideList = el('div', 'ma-override-list');
        for (const mapping of editableMappings) {
          const ov = dest.overrides[mapping.targetInput];
          const policies = dest.protectedPolicies ?? Object.values(dest.protectedFields);
          const wordsProt = policies.find(
            (p) => p.kind === 'words' && (p.field === mapping.targetInput || p.field === mapping.sourceField),
          );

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
          if (wordsProt) {
            const protBadge = el('span', 'ma-badge ma-badge--protected',
              wordsProt.tier === 'required' ? t('Protected policy') : t('Protected words'));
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
          if (wordsProt?.tier === 'required') {
            input.readOnly = true;
            input.title = `${wordsProt.authority?.source ?? 'Required rule'} (${wordsProt.authority?.whoMayChange ?? 'Policy owner'})`;
          } else if (wordsProt?.tier === 'personal') {
            input.readOnly = true;
            const releaseBtn = el('button', 'btn btn--ghost btn--sm', t('Release personal pin'));
            releaseBtn.type = 'button';
            releaseBtn.dataset.releasePersonal = mapping.targetInput;
            releaseBtn.addEventListener('click', () => {
              story = setDestinationOverride(story, dest.id, mapping.targetInput, input.value, {
                releasePersonalProtection: true,
              });
              opts.onStoryChange?.(story);
              void persist();
              render();
            });
            badgeGroup.append(releaseBtn);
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

      const lineageDetails = el('details', 'ma-details');
      lineageDetails.dataset.lineage = dest.id;
      lineageDetails.open = openDisclosures.has(dest.id);
      lineageDetails.append(
        el('summary', '', t('Lineage')),
        el('div', 'ma-mono', `origin: ${dest.lineage.origin.project} (${dest.lineage.origin.revision})`),
        el('div', 'ma-mono', `revision: ${dest.lineage.revision}`),
        el('div', 'ma-mono', `template: ${dest.toolId}@${dest.templateVersion}`),
      );
      const { project, revision } = dest.lineage;
      const { delivery } = dest;
      lineageDetails.append(projectHistoryPanel({
        project,
        records: () => {
          const edges = linkedStoryHistoryEdges({ ...story, destinations: [dest] });
          // The medium label identifies a design format, never a delivery recipient.
          const copy = edges[1]!;
          delete copy.destination;
          if (copy.action === 'delivered') copy.action = 'derived';
          if (delivery.approvalId || delivery.status === 'in-review' || delivery.status === 'approved') {
            const approved = delivery.approvedRevision === dest.sourceRevision
              && ['approved', 'scheduled', 'published', 'delivered'].includes(delivery.status)
              && delivery.decisionSyncState !== 'local-proposal';
            edges.push(approvalEdge({ project, revision }, {
              id: delivery.approvalId ?? '', state: approved ? 'approved' : 'in_review',
            }));
          }
          if (delivery.status === 'delivered' || delivery.status === 'published') {
            edges.push(deliveryEdge({ project, revision }, {
              id: delivery.publishedUrl ?? '', state: 'delivered', destination: delivery.destinationName,
            }));
          }
          return edges;
        },
        access: () => ({ evidence: true, destination: true }),
      }).panel);
      card.append(lineageDetails);

      grid.append(card);
    }

    destCol.append(grid);
    body.append(sourcePanel, destCol);
    root.append(body);

    const statusBar = el('footer', 'ma-status-bar');
    statusBarTextEl = el('span', '', statusMessage);
    statusBarTextEl.setAttribute('role', 'status');
    statusBarTextEl.setAttribute('aria-live', 'polite');
    statusBarTextEl.dataset.persistState = persistState;
    const countsEl = el('span', 'ma-mono',
      `${story.destinations.length} destinations · ${story.destinations.filter((d) => d.mode === 'linked').length} linked · ${story.destinations.filter((d) => d.mode === 'copy').length} copy`);
    statusBar.append(statusBarTextEl, countsEl);
    root.append(statusBar);

    body.scrollTop = savedScrollTop;
    restoreFocusBookmark(root, focusBookmark);
  };

  if (!opts.skipInitialSave) {
    void persist();
  }
  render();

  return {
    getStory: () => story,
    setDraftPatch: mergeDraft,
    applyDraft,
    reopenOffline,
    flushPersistence: () => latestPersistPromise,
    destroy: () => {
      root.remove();
    },
  };
}

export interface OpenMediumAdaptationFromToolOptions {
  host: Pick<HostV1, 'state' | 'export'>;
  manifest: Pick<ToolManifest, 'id' | 'name' | 'version'> & { inputs?: ToolManifest['inputs'] };
  model: readonly ToolModelEntryLike[];
  sessionKey?: string | null;
  runtimeToken?: object | null;
  explicitEventId?: string;
  inheritedRequired?: readonly ProtectionConstraintV1[];
  availableTools?: readonly string[];
  workAdapter?: WorkDeliveryAdapter;
  onOpenBatch?: (batchHash?: string) => void;
}

/**
 * Open the medium-adaptation workspace in a modal dialog seeded from a mounted
 * tool session. Loads any previously saved story for this session BEFORE
 * creating or saving (C1), mounts inside a dedicated inner wrapper to preserve
 * modal-owned float chrome (M8), and reconciles source edits through impact review.
 */
export async function openMediumAdaptationDialog(
  opts: OpenMediumAdaptationFromToolOptions,
): Promise<{ dialog: HTMLDialogElement; handle: MediumAdaptationHandle; close: () => void }> {
  const [loaded, discoveredTools] = await Promise.all([
    openOrCreateStoryForSession(opts.host.state, opts.manifest, opts.model, {
      eventId: opts.explicitEventId,
      sessionKey: opts.sessionKey,
      runtimeToken: opts.runtimeToken,
      inheritedRequired: opts.inheritedRequired,
    }),
    opts.availableTools ? Promise.resolve([...opts.availableTools]) : discoverAvailableCatalogToolIds(opts.manifest.id),
  ]);

  let handle: MediumAdaptationHandle | null = null;
  const modal = mountModal<void>('', {
    className: 'ma-dialog',
    ariaLabel: t('A different use for this piece'),
    onClose: () => {
      handle?.destroy();
    },
  });

  // Mount inside a dedicated child node so modal-adopted float-cluster chrome is never removed (M8).
  const bodyHost = el('div', 'ma-modal-content');
  modal.el.append(bodyHost);

  const close = (): void => {
    modal.close(undefined, { immediate: true });
  };

  handle = mountMediumAdaptation(bodyHost, {
    host: opts.host,
    story: loaded.story,
    initialDraftPatch: loaded.incomingSourcePatch,
    availableTools: discoveredTools,
    workAdapter: opts.workAdapter,
    skipInitialSave: loaded.existed,
    onOpenBatch: (hash) => {
      close();
      if (opts.onOpenBatch) opts.onOpenBatch(hash);
      else if (hash) navigateTo(hash);
    },
    onClose: close,
  });

  return { dialog: modal.el, handle, close };
}
