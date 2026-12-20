// SPDX-License-Identifier: MPL-2.0
import { recordHistory } from '../components/creative-history.ts';
import { importEdge } from '../lib/creative-history-feeds.ts';
/**
 * Visual comparison and repair drawer for import fidelity reports (Plan 429).
 *
 * Keeps straightforward successful imports quiet (mounts nothing when there are
 * zero attention findings). When findings exist, shows a concise summary strip
 * ("Two items need attention") and opens an accessible repair drawer where each
 * finding selects its object and offers supported actions.
 */
import '../styles/parts/import-fidelity.css';
import {
  describeRetentionHonesty,
  markFindingResolved,
  type FontSubstitutionPreview,
  type ImportFidelityAction,
  type ImportFidelityFinding,
  type ImportFidelityPhase,
  type ImportFidelityReport,
  type ImportFidelityStatus,
  type RasterDiffResult,
} from '../lib/import-fidelity.ts';

export interface FontChoice {
  value: string;
  label: string;
}

export interface FontApplyPanelOutcome {
  report: ImportFidelityReport;
  applied: boolean;
  affectedCount?: number;
}

export interface ImportFidelityPanelOptions {
  container: HTMLElement;
  report: ImportFidelityReport;
  availableFonts?: readonly FontChoice[];
  rasterDiff?: RasterDiffResult | null;
  onSelectObject?: (objectId: string | undefined, finding: ImportFidelityFinding) => void;
  onRelink?: (finding: ImportFidelityFinding) => Promise<ImportFidelityReport | undefined> | ImportFidelityReport | undefined;
  onKeepAppearance?: (finding: ImportFidelityFinding) => Promise<ImportFidelityReport | undefined> | ImportFidelityReport | undefined;
  onRetrieveOriginal?: (finding?: ImportFidelityFinding) => Promise<void> | void;
  onPreviewFontSubstitution?: (
    sourceFont: string,
    replacementFont: string,
  ) => FontSubstitutionPreview | undefined;
  onApplyFontSubstitution?: (
    sourceFont: string,
    replacementFont: string,
  ) =>
    | Promise<ImportFidelityReport | FontApplyPanelOutcome | undefined>
    | ImportFidelityReport
    | FontApplyPanelOutcome
    | undefined;
  onUndoToInitialImport?: () => Promise<ImportFidelityReport | undefined> | ImportFidelityReport | undefined;
  renderComparison?: (slots: { originalSlot: HTMLElement; importedSlot: HTMLElement; finding: ImportFidelityFinding | null }) => void;
}

export interface ImportFidelityPanelHandle {
  open(): void;
  close(): void;
  isOpen(): boolean;
  isQuiet(): boolean;
  update(report: ImportFidelityReport, opts?: { canUndoToInitial?: boolean; statusMessage?: string }): void;
  getReport(): ImportFidelityReport;
  dispose(): void;
}

const STATUS_LABELS: Record<ImportFidelityStatus, string> = {
  editable: 'Editable',
  preserved: 'Preserved only',
  approximated: 'Approximated',
  unavailable: 'Unavailable',
};

const PHASE_LABELS: Record<ImportFidelityPhase, string> = {
  import: 'Import',
  export: 'Export',
};

const RECOVERABILITY_LABELS: Record<ImportFidelityFinding['recoverability'], string> = {
  recoverable: 'Recoverable',
  substitutable: 'Substitutable',
  'appearance-only': 'Appearance preserved',
  'non-recoverable': 'Not recoverable',
};

function makeButton(label: string, className = 'btn'): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = label;
  return btn;
}

function makeBadge(text: string, variant?: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = variant ? `ifid-badge ifid-badge--${variant}` : 'ifid-badge';
  span.textContent = text;
  return span;
}

export function mountImportFidelityPanel(options: ImportFidelityPanelOptions): ImportFidelityPanelHandle {
  let report = options.report;
  let open = false;
  let dismissed = false;
  let selectedFindingId: string | null = null;
  let activeFontRepairId: string | null = null;
  let phaseFilter: 'all' | ImportFidelityPhase = 'all';
  let canUndoToInitial = false;
  let liveMessage = '';
  let previewSummary = '';
  let openerEl: HTMLElement | null = null;
  let disposed = false;
  const selectedReplacementByFinding = new Map<string, string>();

  const summaryEl = document.createElement('div');
  summaryEl.className = 'ifid-summary';
  summaryEl.setAttribute('role', 'status');
  summaryEl.setAttribute('aria-live', 'polite');
  summaryEl.setAttribute('data-export-hide', '');
  summaryEl.setAttribute('data-live-hide', '');
  summaryEl.hidden = true;

  const drawerEl = document.createElement('aside');
  drawerEl.className = 'ifid-drawer';
  drawerEl.setAttribute('role', 'region');
  drawerEl.setAttribute('aria-label', 'Import fidelity and repair');
  drawerEl.setAttribute('data-export-hide', '');
  drawerEl.setAttribute('data-live-hide', '');
  drawerEl.hidden = true;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      closeDrawer();
    }
  };

  function ensureMounted(): void {
    if (disposed) return;
    if (!summaryEl.isConnected) options.container.appendChild(summaryEl);
    if (!drawerEl.isConnected) options.container.appendChild(drawerEl);
  }

  function unmountChrome(): void {
    summaryEl.remove();
    drawerEl.remove();
  }

  function selectFinding(finding: ImportFidelityFinding): void {
    selectedFindingId = finding.id;
    options.onSelectObject?.(finding.locator.objectId, finding);
    render();
  }

  function openDrawer(trigger?: HTMLElement | null): void {
    if (disposed || report.summary.quiet) return;
    openerEl = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    open = true;
    render();
    const closeBtn = drawerEl.querySelector<HTMLButtonElement>('[data-ifid-close]');
    closeBtn?.focus();
  }

  function closeDrawer(): void {
    if (!open) return;
    open = false;
    render();
    if (openerEl?.isConnected) {
      openerEl.focus();
    } else {
      summaryEl.querySelector<HTMLButtonElement>('[data-ifid-open]')?.focus();
    }
    openerEl = null;
  }

  async function runAction(finding: ImportFidelityFinding, action: ImportFidelityAction): Promise<void> {
    if (!action.supported) return;
    if (action.kind === 'substitute') {
      activeFontRepairId = activeFontRepairId === finding.id ? null : finding.id;
      previewSummary = '';
      render();
      return;
    }
    if (action.kind === 'relink') {
      const next = await options.onRelink?.(finding);
      if (next) report = next;
      liveMessage = `Relink requested for ${finding.locator.objectName || 'item'}.`;
      render();
      return;
    }
    if (action.kind === 'keep-appearance') {
      const next = await options.onKeepAppearance?.(finding);
      report = next ?? markFindingResolved(report, finding.id, 'keep-appearance', 'Kept imported visual appearance.');
      liveMessage = `Kept appearance for ${finding.locator.objectName || 'item'}.`;
      render();
      return;
    }
    if (action.kind === 'retrieve-original') {
      await options.onRetrieveOriginal?.(finding);
      liveMessage = 'Retrieved original source file.';
      render();
    }
  }

  function renderFontRepairBox(finding: ImportFidelityFinding): HTMLElement {
    const box = document.createElement('div');
    box.className = 'ifid-font-repair';
    box.setAttribute('data-ifid-font-repair', finding.sourceFont || '');

    const sourceFont = finding.sourceFont || 'Missing font';
    const heading = document.createElement('p');
    heading.className = 'ifid-banner-title';
    heading.textContent = `Replace "${sourceFont}" across all matching objects`;

    const row = document.createElement('div');
    row.className = 'ifid-font-row';

    const label = document.createElement('label');
    label.textContent = 'Replacement font';
    const select = document.createElement('select');
    select.className = 'field-select';
    select.setAttribute('aria-label', `Replacement font for ${sourceFont}`);
    const choices: readonly FontChoice[] =
      options.availableFonts && options.availableFonts.length > 0
        ? options.availableFonts
        : [
            { value: 'sans', label: 'Brand Sans (sans)' },
            { value: 'display', label: 'Brand Display (display)' },
            { value: 'mono', label: 'Brand Mono (mono)' },
          ];
    for (const choice of choices) {
      const opt = document.createElement('option');
      opt.value = choice.value;
      opt.textContent = choice.label;
      select.appendChild(opt);
    }
    const savedChoice = selectedReplacementByFinding.get(finding.id);
    if (savedChoice && choices.some((c) => c.value === savedChoice)) {
      select.value = savedChoice;
    } else if (choices[0]) {
      select.value = choices[0].value;
      selectedReplacementByFinding.set(finding.id, choices[0].value);
    }
    select.addEventListener('change', () => {
      selectedReplacementByFinding.set(finding.id, select.value);
    });
    label.appendChild(select);
    row.appendChild(label);

    const previewBtn = makeButton('Preview');
    previewBtn.setAttribute('data-ifid-font-preview', '');
    previewBtn.addEventListener('click', () => {
      selectedReplacementByFinding.set(finding.id, select.value);
      const result = options.onPreviewFontSubstitution?.(sourceFont, select.value);
      previewSummary =
        result?.summary || `Previewing "${select.value}" in place of "${sourceFont}".`;
      liveMessage = previewSummary;
      render();
    });

    const applyBtn = makeButton('Apply to all matching', 'btn btn--primary');
    applyBtn.setAttribute('data-ifid-font-apply', '');
    applyBtn.addEventListener('click', () => {
      const chosen = select.value;
      selectedReplacementByFinding.set(finding.id, chosen);
      void (async () => {
        const raw = await options.onApplyFontSubstitution?.(sourceFont, chosen);
        let applied = true;
        let affectedCount: number | undefined;
        if (raw && 'applied' in raw) {
          report = raw.report;
          applied = raw.applied;
          affectedCount = raw.affectedCount;
        } else if (raw) {
          report = raw;
          const updated = raw.findings.find((f) => f.id === finding.id);
          if (updated && !updated.resolved) applied = false;
        } else {
          applied = false;
        }
        if (!applied || affectedCount === 0) {
          previewSummary = `No matching text objects were found for "${sourceFont}".`;
          liveMessage = previewSummary;
          render();
          return;
        }
        canUndoToInitial = true;
        previewSummary = '';
        activeFontRepairId = null;
        liveMessage =
          affectedCount !== undefined
            ? `Replaced "${sourceFont}" with "${chosen}" across ${affectedCount} object${affectedCount === 1 ? '' : 's'}.`
            : `Replaced "${sourceFont}" with "${chosen}" across matching objects.`;
        render();
      })();
    });

    row.append(previewBtn, applyBtn);
    box.append(heading, row);

    if (previewSummary) {
      const previewNote = document.createElement('p');
      previewNote.className = 'ifid-banner-copy';
      previewNote.setAttribute('data-ifid-font-preview-summary', '');
      previewNote.textContent = previewSummary;
      box.appendChild(previewNote);
    }

    return box;
  }

  function renderFindingItem(finding: ImportFidelityFinding): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'ifid-item';
    li.setAttribute('data-finding-id', finding.id);
    li.setAttribute('data-finding-phase', finding.phase);
    li.setAttribute('data-finding-status', finding.status);
    const isSelected = selectedFindingId === finding.id;
    if (isSelected) li.setAttribute('data-selected', 'true');

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'ifid-item-select';
    selectBtn.setAttribute('data-ifid-select-finding', finding.id);
    if (isSelected) selectBtn.setAttribute('aria-current', 'true');
    selectBtn.addEventListener('click', () => selectFinding(finding));

    const head = document.createElement('div');
    head.className = 'ifid-item-head';
    const nameEl = document.createElement('span');
    nameEl.className = 'ifid-item-name';
    nameEl.textContent = finding.locator.objectName || finding.locator.id;
    head.append(
      nameEl,
      makeBadge(STATUS_LABELS[finding.status], finding.status === 'unavailable' ? 'unavailable' : undefined),
      makeBadge(PHASE_LABELS[finding.phase]),
    );
    if (finding.resolved) {
      head.appendChild(makeBadge('Resolved'));
    }

    const reasonEl = document.createElement('p');
    reasonEl.className = 'ifid-item-reason';
    reasonEl.textContent = finding.reason;

    const metaEl = document.createElement('p');
    metaEl.className = 'ifid-item-meta';
    const caps = finding.affectedCapabilities.length ? finding.affectedCapabilities.join(', ') : 'none';
    metaEl.textContent = `${RECOVERABILITY_LABELS[finding.recoverability]} · Affects: ${caps}`;

    selectBtn.append(head, reasonEl, metaEl);
    li.appendChild(selectBtn);

    if (finding.actions.length > 0) {
      const actionsRow = document.createElement('div');
      actionsRow.className = 'ifid-item-actions';
      for (const action of finding.actions) {
        const btn = makeButton(action.label);
        btn.setAttribute('data-ifid-action', action.kind);
        if (!action.supported) {
          btn.disabled = true;
          if (action.disabledReason) btn.title = action.disabledReason;
        } else {
          btn.addEventListener('click', () => {
            void runAction(finding, action);
          });
        }
        actionsRow.appendChild(btn);
      }
      li.appendChild(actionsRow);
    }

    if (activeFontRepairId === finding.id && finding.sourceFont) {
      li.appendChild(renderFontRepairBox(finding));
    }

    return li;
  }

  function renderDrawer(): void {
    drawerEl.replaceChildren();

    const head = document.createElement('header');
    head.className = 'ifid-head';
    const headMeta = document.createElement('div');
    headMeta.className = 'ifid-head-meta';
    const title = document.createElement('h2');
    title.className = 'ifid-title';
    title.textContent = report.summary.headline || 'Import fidelity';
    const subtitle = document.createElement('p');
    subtitle.className = 'ifid-subtitle';
    subtitle.textContent = `${report.source.displayName} · ${report.capabilities.label}`;
    headMeta.append(title, subtitle);

    const closeBtn = makeButton('Close');
    closeBtn.setAttribute('data-ifid-close', '');
    closeBtn.addEventListener('click', closeDrawer);
    head.append(headMeta, closeBtn);

    const body = document.createElement('div');
    body.className = 'ifid-body';

    // Flattened preview honesty banner: never present a flattened preview as editable layers.
    if (report.flattenedPreviewOnly) {
      const flatBanner = document.createElement('section');
      flatBanner.className = 'ifid-banner ifid-banner--danger';
      flatBanner.setAttribute('data-ifid-flattened-notice', '');
      const flatTitle = document.createElement('p');
      flatTitle.className = 'ifid-banner-title';
      flatTitle.textContent = 'Flattened preview only (not editable layers)';
      const flatCopy = document.createElement('p');
      flatCopy.className = 'ifid-banner-copy';
      flatCopy.textContent =
        'This file opened as a single preview picture rather than editable text or shapes. Export SVG or PDF from the source app for editable layers.';
      flatBanner.append(flatTitle, flatCopy);
      body.appendChild(flatBanner);
    }

    // Honest source retention disclosure BEFORE promising recovery.
    const retentionBanner = document.createElement('section');
    retentionBanner.className = 'ifid-banner';
    retentionBanner.setAttribute('data-ifid-retention', report.retention.status);
    const retTitle = document.createElement('p');
    retTitle.className = 'ifid-banner-title';
    retTitle.textContent = report.retention.availableAfterClose
      ? 'Original file kept after closing'
      : report.retention.canRetrieveNow
        ? 'Original available for this session only'
        : 'Original file not retained after closing';
    const retCopy = document.createElement('p');
    retCopy.className = 'ifid-banner-copy';
    retCopy.textContent = describeRetentionHonesty(report.retention);
    const retActions = document.createElement('div');
    retActions.className = 'ifid-item-actions';
    const retrieveBtn = makeButton('Retrieve original');
    retrieveBtn.setAttribute('data-ifid-retrieve-original', '');
    if (!report.retention.canRetrieveNow) {
      retrieveBtn.disabled = true;
      retrieveBtn.title = describeRetentionHonesty(report.retention);
    } else {
      retrieveBtn.addEventListener('click', () => {
        void (async () => {
          await options.onRetrieveOriginal?.();
          liveMessage = 'Retrieved original source file.';
          render();
        })();
      });
    }
    retActions.appendChild(retrieveBtn);
    if (canUndoToInitial) {
      const undoBtn = makeButton('Undo to initial import');
      undoBtn.setAttribute('data-ifid-undo-initial', '');
      undoBtn.addEventListener('click', () => {
        void (async () => {
          const next = await options.onUndoToInitialImport?.();
          if (next) report = next;
          canUndoToInitial = false;
          activeFontRepairId = null;
          previewSummary = '';
          liveMessage = 'Restored the initial import.';
          render();
        })();
      });
      retActions.appendChild(undoBtn);
    }
    retentionBanner.append(retTitle, retCopy, retActions);
    body.append(retentionBanner, recordHistory(importEdge({ project: report.id, revision: report.id }, report), retentionBanner));

    // Visual comparison area.
    const compare = document.createElement('div');
    compare.className = 'ifid-compare';
    compare.setAttribute('data-ifid-compare', '');
    const origPane = document.createElement('div');
    origPane.className = 'ifid-compare-pane';
    const origLabel = document.createElement('p');
    origLabel.className = 'ifid-compare-label';
    origLabel.textContent = 'Source';
    const origSlot = document.createElement('div');
    origSlot.className = 'ifid-compare-slot';
    origSlot.textContent = report.retention.canRetrieveNow
      ? 'Original bytes retained for comparison'
      : 'Original preview unavailable';
    origPane.append(origLabel, origSlot);

    const impPane = document.createElement('div');
    impPane.className = 'ifid-compare-pane';
    const impLabel = document.createElement('p');
    impLabel.className = 'ifid-compare-label';
    impLabel.textContent = report.flattenedPreviewOnly ? 'Imported preview' : 'Editable result';
    const impSlot = document.createElement('div');
    impSlot.className = 'ifid-compare-slot';
    impSlot.textContent = report.flattenedPreviewOnly
      ? 'Flattened preview picture'
      : `${report.editableLayerCount} editable object${report.editableLayerCount === 1 ? '' : 's'}`;
    impPane.append(impLabel, impSlot);
    compare.append(origPane, impPane);

    const selectedFinding = report.findings.find((f) => f.id === selectedFindingId) ?? null;
    options.renderComparison?.({ originalSlot: origSlot, importedSlot: impSlot, finding: selectedFinding });
    body.appendChild(compare);

    if (options.rasterDiff) {
      const rasterNote = document.createElement('p');
      rasterNote.className = 'ifid-item-meta';
      const pct = Math.round(options.rasterDiff.changedRatio * 10000) / 100;
      rasterNote.textContent = options.rasterDiff.comparable
        ? `Raster check: ${pct}% pixels differ (${options.rasterDiff.withinTolerance ? 'within tolerance' : 'review recommended'}).`
        : `Raster check: ${options.rasterDiff.reason || 'not comparable'}.`;
      body.appendChild(rasterNote);
    }

    // Phase filter when both import and export findings are present.
    const hasImport = report.findings.some((f) => f.phase === 'import');
    const hasExport = report.findings.some((f) => f.phase === 'export');
    if (hasImport && hasExport) {
      const tabs = document.createElement('div');
      tabs.className = 'ifid-phase-tabs';
      tabs.setAttribute('role', 'group');
      tabs.setAttribute('aria-label', 'Filter findings by phase');
      const modes: Array<['all' | ImportFidelityPhase, string]> = [
        ['all', `All (${report.findings.length})`],
        ['import', `Import (${report.findings.filter((f) => f.phase === 'import').length})`],
        ['export', `Export (${report.findings.filter((f) => f.phase === 'export').length})`],
      ];
      for (const [mode, text] of modes) {
        const btn = makeButton(text, phaseFilter === mode ? 'btn btn--primary' : 'btn');
        btn.setAttribute('aria-pressed', String(phaseFilter === mode));
        btn.addEventListener('click', () => {
          phaseFilter = mode;
          render();
        });
        tabs.appendChild(btn);
      }
      body.appendChild(tabs);
    }

    // Findings list.
    const visibleFindings =
      phaseFilter === 'all'
        ? report.findings
        : report.findings.filter((finding) => finding.phase === phaseFilter);

    const list = document.createElement('ul');
    list.className = 'ifid-list';
    for (const finding of visibleFindings) {
      list.appendChild(renderFindingItem(finding));
    }
    body.appendChild(list);

    if (liveMessage) {
      const statusEl = document.createElement('p');
      statusEl.className = 'ifid-live-status';
      statusEl.setAttribute('role', 'status');
      statusEl.setAttribute('aria-live', 'polite');
      statusEl.textContent = liveMessage;
      body.appendChild(statusEl);
    }

    drawerEl.append(head, body);
  }

  function render(): void {
    if (disposed) return;

    // Quiet on straightforward successful imports unless the drawer was kept open after undo/repair.
    if (report.summary.quiet && !open && !canUndoToInitial) {
      summaryEl.hidden = true;
      drawerEl.hidden = true;
      unmountChrome();
      return;
    }

    ensureMounted();

    // Summary strip.
    summaryEl.replaceChildren();
    if (!dismissed && !open && (!report.summary.quiet || canUndoToInitial)) {
      const text = document.createElement('p');
      text.className = 'ifid-summary-text';
      text.textContent = report.summary.quiet ? 'All import items addressed.' : report.summary.headline;
      const actions = document.createElement('div');
      actions.className = 'ifid-summary-actions';

      const inspectBtn = makeButton('Inspect and repair', 'btn btn--primary');
      inspectBtn.setAttribute('data-ifid-open', '');
      inspectBtn.addEventListener('click', () => openDrawer(inspectBtn));
      actions.appendChild(inspectBtn);

      if (canUndoToInitial) {
        const undoBtn = makeButton('Undo');
        undoBtn.setAttribute('data-ifid-summary-undo', '');
        undoBtn.addEventListener('click', () => {
          void (async () => {
            const next = await options.onUndoToInitialImport?.();
            if (next) report = next;
            canUndoToInitial = false;
            liveMessage = 'Restored the initial import.';
            render();
          })();
        });
        actions.appendChild(undoBtn);
      }

      const dismissBtn = makeButton('Dismiss');
      dismissBtn.setAttribute('data-ifid-dismiss', '');
      dismissBtn.addEventListener('click', () => {
        dismissed = true;
        render();
      });
      actions.appendChild(dismissBtn);

      summaryEl.append(text, actions);
      summaryEl.hidden = false;
    } else {
      summaryEl.hidden = true;
    }

    // Drawer.
    if (open) {
      renderDrawer();
      drawerEl.hidden = false;
    } else {
      drawerEl.hidden = true;
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', onKeyDown);
  }

  render();

  return {
    open: () => openDrawer(),
    close: () => closeDrawer(),
    isOpen: () => open,
    isQuiet: () => report.summary.quiet,
    update(nextReport, opts = {}) {
      report = nextReport;
      if (opts.canUndoToInitial !== undefined) canUndoToInitial = opts.canUndoToInitial;
      if (opts.statusMessage !== undefined) liveMessage = opts.statusMessage;
      dismissed = false;
      render();
    },
    getReport: () => report,
    dispose() {
      disposed = true;
      open = false;
      if (typeof document !== 'undefined') {
        document.removeEventListener('keydown', onKeyDown);
      }
      unmountChrome();
    },
  };
}
