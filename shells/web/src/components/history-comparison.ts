// SPDX-License-Identifier: MPL-2.0
import type { CompareAPI, ComparisonChange, ComparisonRequest, ComparisonResult, ComparisonSource } from '@lolly-tools/core/host-v1';
import type { RevisionEntry, RevisionHistoryAPI } from '../bridge/revision-history.ts';
import { runComparison } from '../lib/compare-client.ts';
import { comparisonReport } from '../lib/compare-report.ts';
import { deliverBlob } from '../lib/download-recovery.ts';
import { icon, type IconName } from '../lib/icons.ts';
import { mountModal } from './modal.ts';
import { isPreviewDataUrl } from './history-previews.ts';
import { summarizeHistoryDiff, type HistoryDiffSummary } from './history-diff-summary.ts';
import { compareElement as el } from './compare-elements.ts';
import { t } from '../i18n.ts';

type VisualMode = 'swipe' | 'pair' | 'hold';

interface VisualState {
  beforePreview: string | null;
  afterPreview: string | null;
  beforeLabel: string;
  afterLabel: string;
  mode: VisualMode;
  split: number;
}

export interface HistoryComparisonOptions {
  currentPreview?: () => Promise<string | null>;
  compareApi?: CompareAPI;
}

function iconNode(name: IconName): Element | null {
  const markup = icon(name);
  const parser = document.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
  if (!markup || !parser) return null;
  const parsed = new parser().parseFromString(markup, 'image/svg+xml').documentElement;
  if (!parsed || parsed.localName === 'parsererror' || parsed.getElementsByTagName('parsererror').length) return null;
  return document.importNode(parsed, true);
}

/** Read only the selected immutable snapshots; missing history is an error. */
export async function historyComparisonSource(history: Pick<RevisionHistoryAPI, 'read'>, entry: RevisionEntry): Promise<ComparisonSource> {
  const value = await history.read(entry.id);
  if (!value) throw new Error(t('This version is no longer available.'));
  return {
    identity: { id: entry.id, kind: 'revision', label: `${entry.milestone ?? entry.label} · ${new Date(entry.at).toLocaleString()}`, revision: entry.id },
    content: { kind: 'structure', value },
  };
}

function makeFigure(preview: string | null, label: string, roleClass: string): HTMLElement {
  const figure = el('figure', undefined, roleClass);
  if (isPreviewDataUrl(preview)) {
    const image = el('img');
    image.src = preview;
    image.alt = label;
    image.draggable = false;
    figure.append(image);
  } else {
    figure.append(el('p', t('No preview saved'), 'revision-history-compare-empty'));
  }
  figure.append(el('figcaption', label));
  return figure;
}

function renderVisualStage(state: VisualState, onExpand?: () => void): HTMLElement {
  const wrap = el('div', undefined, 'revision-history-visual-stage');
  const bothValid = isPreviewDataUrl(state.beforePreview) && isPreviewDataUrl(state.afterPreview);
  if (!bothValid) state.mode = 'pair';

  const pair = el('div', undefined, 'revision-history-comparison-pair');
  pair.dataset.mode = state.mode;
  pair.style.setProperty('--compare-split', `${state.split}%`);

  const beforeFigure = makeFigure(state.beforePreview, t('Before'), 'revision-history-compare-before');
  const afterFigure = makeFigure(state.afterPreview, t('After'), 'revision-history-compare-after');
  pair.append(beforeFigure, afterFigure);

  let slider: HTMLInputElement | undefined;
  let peekButton: HTMLButtonElement | undefined;

  if (bothValid) {
    const bar = el('div', undefined, 'revision-history-compare-modes');
    const group = el('div', undefined, 'revision-history-compare-mode-group');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', t('Comparison view'));

    const modeButtons = new Map<VisualMode, HTMLButtonElement>();
    const modes: ReadonlyArray<[VisualMode, string]> = [
      ['swipe', t('Swipe')],
      ['pair', t('Side by side')],
      ['hold', t('Hold before')],
    ];

    const setMode = (next: VisualMode): void => {
      state.mode = next;
      pair.dataset.mode = next;
      delete pair.dataset.peeking;
      for (const [m, btn] of modeButtons) {
        btn.setAttribute('aria-pressed', String(m === next));
      }
      if (peekButton) peekButton.hidden = next !== 'hold';
    };

    for (const [m, label] of modes) {
      const btn = el('button', label, 'btn btn--ghost btn--sm revision-history-mode-btn');
      btn.type = 'button';
      btn.dataset.mode = m;
      btn.setAttribute('aria-pressed', String(m === state.mode));
      btn.addEventListener('click', () => setMode(m));
      modeButtons.set(m, btn);
      group.append(btn);
    }
    bar.append(group);

    if (onExpand) {
      const expandBtn = el('button', undefined, 'btn btn--ghost btn--sm revision-history-icon-btn revision-history-expand-btn');
      expandBtn.type = 'button';
      const expandLabel = t('Open larger view');
      expandBtn.setAttribute('aria-label', expandLabel);
      expandBtn.setAttribute('data-tip', expandLabel);
      const glyph = iconNode('expand');
      if (glyph) expandBtn.append(glyph);
      else expandBtn.textContent = expandLabel;
      expandBtn.addEventListener('click', onExpand);
      bar.append(expandBtn);
    }
    wrap.append(bar);

    const divider = el('div', undefined, 'revision-history-compare-divider');
    divider.setAttribute('aria-hidden', 'true');
    divider.append(el('span', undefined, 'revision-history-compare-handle'));

    slider = el('input', undefined, 'revision-history-compare-slider');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(state.split);
    slider.setAttribute('aria-label', t('Before and after split'));

    const applySplit = (pct: number): void => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      state.split = clamped;
      slider!.value = String(clamped);
      pair.style.setProperty('--compare-split', `${clamped}%`);
    };

    slider.addEventListener('input', () => applySplit(Number(slider!.value)));

    const updateFromClientX = (clientX: number): void => {
      const rect = pair.getBoundingClientRect();
      if (!rect.width) return;
      const rtl = getComputedStyle(pair).direction === 'rtl';
      const ratio = rtl ? (rect.right - clientX) / rect.width : (clientX - rect.left) / rect.width;
      applySplit(ratio * 100);
    };

    let dragging = false;
    pair.addEventListener('pointerdown', (event: PointerEvent) => {
      if (state.mode === 'hold') {
        pair.dataset.peeking = 'true';
        return;
      }
      if (state.mode !== 'swipe' || event.target === slider) return;
      dragging = true;
      updateFromClientX(event.clientX);
    });
    pair.addEventListener('pointermove', (event: PointerEvent) => {
      if (!dragging || state.mode !== 'swipe') return;
      updateFromClientX(event.clientX);
    });
    const endPointer = (): void => {
      dragging = false;
      delete pair.dataset.peeking;
    };
    pair.addEventListener('pointerup', endPointer);
    pair.addEventListener('pointercancel', endPointer);
    pair.addEventListener('pointerleave', endPointer);

    pair.append(divider, slider);

    peekButton = el('button', t('Hold to see before'), 'btn btn--ghost btn--sm revision-history-compare-peek');
    peekButton.type = 'button';
    peekButton.hidden = state.mode !== 'hold';
    const startPeek = (): void => { pair.dataset.peeking = 'true'; };
    const stopPeek = (): void => { delete pair.dataset.peeking; };
    peekButton.addEventListener('pointerdown', startPeek);
    peekButton.addEventListener('pointerup', stopPeek);
    peekButton.addEventListener('pointercancel', stopPeek);
    peekButton.addEventListener('pointerleave', stopPeek);
    peekButton.addEventListener('blur', stopPeek);
    peekButton.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); startPeek(); }
    });
    peekButton.addEventListener('keyup', (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key === 'Enter') stopPeek();
    });
  }

  wrap.append(pair);
  if (peekButton) wrap.append(peekButton);
  return wrap;
}

function renderSummaryList(summary: HistoryDiffSummary): HTMLElement | null {
  if (!summary.items.length) return null;
  const list = el('ul', undefined, 'revision-history-diff-list');
  for (const item of summary.items) {
    const li = el('li', item.text, 'revision-history-diff-item');
    li.dataset.category = item.category;
    list.append(li);
  }
  return list;
}

function changeLabel(change: ComparisonChange): string {
  const path = change.after?.path ?? change.before?.path ?? [];
  return path.length ? path.map(String).join(' · ') : t('Document');
}

function renderChangedValues(container: HTMLElement, result: ComparisonResult, visible: boolean): void {
  container.replaceChildren();
  container.hidden = !visible;
  if (!visible || !result.changes.length) return;
  const kinds = { added: t('Added'), removed: t('Removed'), changed: t('Changed'), moved: t('Moved') };
  for (const change of result.changes) {
    const card = el('div', undefined, 'revision-history-value-card');
    card.append(el('p', `${kinds[change.kind]} · ${changeLabel(change)}`, 'revision-history-value-heading'));
    const pair = el('div', undefined, 'compare-pair');
    for (const [heading, value] of [[t('Before'), change.beforeValue], [t('After'), change.afterValue]] as const) {
      const side = el('section');
      side.append(el('h3', heading));
      const pre = el('pre', value ?? t('Not present'));
      pre.tabIndex = 0;
      if (change.valueTruncated) pre.append(document.createTextNode(`\n${t('Value excerpt; some content is omitted.')}`));
      side.append(pre);
      pair.append(side);
    }
    card.append(pair);
    container.append(card);
  }
}

export async function mountHistoryComparison(
  root: HTMLElement,
  history: RevisionHistoryAPI,
  before: RevisionEntry,
  after: RevisionEntry | ComparisonSource,
  signal: AbortSignal,
  opts: HistoryComparisonOptions = {}
): Promise<() => void> {
  const afterPreviewPromise = 'identity' in after
    ? (opts.currentPreview ? opts.currentPreview().catch(() => null) : Promise.resolve(null))
    : history.preview(after.id);
  const [pair, previews] = await Promise.all([
    Promise.all([historyComparisonSource(history, before), 'identity' in after ? after : historyComparisonSource(history, after)]),
    Promise.all([history.preview(before.id), afterPreviewPromise]),
  ]);
  signal.throwIfAborted();

  const compareApi = opts.compareApi ?? { run: runComparison };
  const request: ComparisonRequest = {
    version: 1,
    before: pair[0]!,
    after: pair[1]!,
    options: { ignoreRootMetadata: true },
  };
  const visualState: VisualState = {
    beforePreview: previews[0] ?? null,
    afterPreview: previews[1] ?? null,
    beforeLabel: before.milestone ?? before.label,
    afterLabel: 'identity' in after ? after.identity.label : (after.milestone ?? after.label),
    mode: isPreviewDataUrl(previews[0]) && isPreviewDataUrl(previews[1]) ? 'swipe' : 'pair',
    split: 50,
  };

  const stageSlot = el('div', undefined, 'revision-history-stage-slot');
  const summarySlot = el('div', undefined, 'revision-history-summary-slot');
  root.replaceChildren(stageSlot, summarySlot);

  let disposed = false;
  let activeJob: AbortController | undefined;
  let generation = 0;
  let latestResult: ComparisonResult | undefined;
  let latestSummary: HistoryDiffSummary | undefined;
  let closeModal: (() => void) | undefined;

  const openLargerView = (): void => {
    closeModal?.();
    const title = t('Visual comparison');
    const modal = mountModal<void>('', {
      className: 'modal revision-history-compare-modal',
      ariaLabel: title,
      onClose: () => { closeModal = undefined; },
    });
    const head = el('header', undefined, 'revision-history-modal-header');
    const heading = el('h2', title, 'modal-title');
    const closeBtn = el('button', undefined, 'btn btn--ghost btn--sm revision-history-icon-btn');
    closeBtn.type = 'button';
    const closeLabel = t('Close');
    closeBtn.setAttribute('aria-label', closeLabel);
    closeBtn.setAttribute('data-tip', closeLabel);
    const closeGlyph = iconNode('close');
    if (closeGlyph) closeBtn.append(closeGlyph);
    else closeBtn.textContent = closeLabel;
    closeBtn.addEventListener('click', () => modal.close());
    head.append(heading, closeBtn);

    const modalStage = renderVisualStage({ ...visualState });
    modal.el.append(head, modalStage);
    if (latestSummary) {
      const box = el('div', undefined, 'revision-history-modal-summary');
      box.append(el('p', latestSummary.statusText, 'revision-history-compare-status'));
      const list = renderSummaryList(latestSummary);
      if (list) box.append(list);
      modal.el.append(box);
    }
    closeModal = () => modal.close();
  };

  const paintStage = (): void => {
    stageSlot.replaceChildren(renderVisualStage(visualState, openLargerView));
  };

  const renderResults = (result: ComparisonResult): void => {
    latestResult = result;
    const beforeVal = request.before.content.kind === 'structure' ? request.before.content.value : undefined;
    const afterVal = request.after.content.kind === 'structure' ? request.after.content.value : undefined;
    const summary = summarizeHistoryDiff(beforeVal, afterVal, result);
    latestSummary = summary;

    const status = el('p', summary.statusText, 'revision-history-compare-status');
    status.setAttribute('role', 'status');
    summarySlot.replaceChildren(status);

    const list = renderSummaryList(summary);
    if (list) summarySlot.append(list);

    const valuesBox = el('div', undefined, 'revision-history-diff-values');
    valuesBox.hidden = true;
    let revealCheck: HTMLInputElement | undefined;

    if (result.changes.length) {
      const revealLabel = el('label', undefined, 'revision-history-compare-reveal');
      revealCheck = el('input', undefined, 'field-check');
      revealCheck.type = 'checkbox';
      revealLabel.append(revealCheck, document.createTextNode(t('Show changed values')));
      revealCheck.addEventListener('change', () => renderChangedValues(valuesBox, result, revealCheck!.checked));
      summarySlot.append(revealLabel, valuesBox);
    }

    const advanced = el('details', undefined, 'revision-history-compare-advanced');
    advanced.append(el('summary', t('More details')));
    const advBody = el('div', undefined, 'revision-history-compare-advanced-body');

    const alignLabel = el('label', undefined, 'revision-history-compare-reveal');
    const alignCheck = el('input', undefined, 'field-check');
    alignCheck.type = 'checkbox';
    alignCheck.checked = request.options?.arrayAlignment === 'id';
    alignCheck.addEventListener('change', () => {
      request.options = { ...request.options, arrayAlignment: alignCheck.checked ? 'id' : 'position' };
      void runDiff();
    });
    alignLabel.append(alignCheck, document.createTextNode(t('Match array items by unique id')));

    const advActions = el('div', undefined, 'revision-history-compare-advanced-actions');
    const swapBtn = el('button', t('Swap sides'), 'btn btn--ghost btn--sm');
    swapBtn.type = 'button';
    swapBtn.addEventListener('click', () => {
      [request.before, request.after] = [request.after, request.before];
      [visualState.beforePreview, visualState.afterPreview] = [visualState.afterPreview, visualState.beforePreview];
      [visualState.beforeLabel, visualState.afterLabel] = [visualState.afterLabel, visualState.beforeLabel];
      paintStage();
      void runDiff();
    });

    const downloadBtn = el('button', t('Download comparison report'), 'btn btn--ghost btn--sm');
    downloadBtn.type = 'button';
    downloadBtn.addEventListener('click', () => {
      if (!latestResult) return;
      const includeContent = !!revealCheck?.checked;
      const blob = new Blob([comparisonReport(latestResult, includeContent)], { type: 'application/json' });
      void deliverBlob(blob, 'comparison.json');
    });

    advActions.append(swapBtn, downloadBtn);
    advBody.append(alignLabel, advActions);
    advanced.append(advBody);
    summarySlot.append(advanced);
  };

  const runDiff = async (): Promise<void> => {
    activeJob?.abort();
    const job = new AbortController();
    activeJob = job;
    const token = ++generation;
    const loading = el('p', t('Comparing versions…'), 'revision-history-compare-status');
    loading.setAttribute('role', 'status');
    summarySlot.replaceChildren(loading);
    try {
      const result = await compareApi.run(request, { signal: job.signal });
      if (disposed || token !== generation) return;
      renderResults(result);
    } catch (error) {
      if (disposed || token !== generation) return;
      const msg = error instanceof Error && error.name === 'AbortError'
        ? t('Comparison cancelled.')
        : t('Could not compare these versions.');
      const err = el('p', msg, 'revision-history-compare-status');
      err.setAttribute('role', 'status');
      summarySlot.replaceChildren(err);
    }
  };

  paintStage();
  void runDiff();

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    generation++;
    activeJob?.abort();
    closeModal?.();
    root.replaceChildren();
  };
  signal.addEventListener('abort', dispose, { once: true });
  return () => { signal.removeEventListener('abort', dispose); dispose(); };
}
