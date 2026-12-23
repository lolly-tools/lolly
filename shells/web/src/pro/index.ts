// SPDX-License-Identifier: MPL-2.0
/**
 * Pro / Batch mode - view entry point and orchestrator.
 *
 * mountPro(viewEl, host) owns the batch state and wires every interaction:
 * template selection, per-cell editing, bulk column writes, the batch run, and
 * delivery (single zip, or a spaced-out sequential-download fallback).
 *
 * Isolation contract: this module imports ONLY from the engine public surface
 * (@lolly/engine), the host bridge it is handed, and its own ./pro/*
 * siblings. It does not import from views/* and nothing in the rest of the app
 * imports from here. The single integration point is the lazy route in main.js.
 * To remove the feature: delete this folder and that one route case.
 */
import { closeButtonHtml } from '../lib/close-button.ts';
import './pro.css';
import { batchChrome, batchSizesField, mountBatchHeaderExtras, syncProHasRows } from './chrome.ts';
import { applyBatchSeedToRow, consumeBatchSeed } from './batch-seed.ts';
import { batchFormats, mountBatchFormats } from './formats.ts';
import { mountCellSelection } from './cell-selection.ts';
import { readCell, writeControlValue } from './cell-data.ts';
import { mountRowActions } from './row-actions.ts';
import { reorderRows } from './row-selection.ts';
import { mountRecording } from './recording.ts';
import { mountKitPanel, type KitPanel } from './kit-panel.ts';
import { mountFactoryLenses, type FactoryLensesController } from './factory-lenses.ts';
import { captureKitEdits, restoreKit, type KitState } from './kit-model.ts';
import { isHiddenSlot, BATCH_SLOT_PREFIX } from '../lib/batch-slots.ts';
import { isUnit, sizeSetsReadingOf } from '@lolly/engine';
import type { ResolvedSizeSetV1 } from '@lolly-tools/core/size-sets-v1';
import { wireHelpTips, unwireHelpTips } from '../components/help-tip.ts';
import { createPrintPopoverController } from './print-popover.ts';
import { createTemplatePickerController } from './template-picker.ts';
import { cloneAnchorTemplateOntoBlankRow, createPasteController } from './paste.ts';
import {
  applyBulkFormatToRows,
  cloneRowShellFrom,
  createBatchHistory,
} from './history.ts';
import {
  createSrAnnouncer,
  createTwoStepRemoveArm,
  formatRelativeTime,
  mountBatchKeyboardShortcuts,
  mountBatchZoomController,
  shellCanRunTool,
  showSaveSessionDialog,
  wireHamburgerToolbar,
} from './shortcuts.ts';
import {
  computeFilteredBatchView,
  mountTableFilterBar,
  PAGE_SIZE_OPTIONS,
  type BatchPageSize,
  type FilteredBatchView,
} from './table-filter.ts';

// Output-dimension units the batch can target. px is the design canvas; the
// rest are physical and convert per format at export time (engine/src/units.js).
const UNIT_OPTIONS = ['px', 'mm', 'cm', 'in', 'pt'];
import { deriveColumns, cellInput, isCellEditable, missingRowField, bulkTargets, rowInputs, SOCIAL_SCHEDULE_KEY_SET } from './model.ts';
import { documentTemplate, fieldTemplates, rowRenderValues } from './design-fields.ts';
import { renderGridHtml, bodyRow } from './grid.ts';
import { createGridNav } from './grid-nav.ts';
import { attachResize } from './resize.ts';
import { attachReorder } from './reorder.ts';
import { attachScrub } from '../lib/scrub.ts';
import { controlHtml, readControlValue } from './controls.ts';
import { openBlocksEditor, closeBlocksPanel } from './blocks-editor.ts';
import { colorFieldHtml, wireColorField, type ColorFieldValue } from '../components/color-field.ts';
import { attachLangMenu } from '../components/lang-menu.ts';
import { choiceDialog } from '../components/confirm-dialog.ts';
import { t, tRaw } from '../i18n.ts';
import { escape } from '../utils.ts';
import { askExportLock } from '../lib/export-lock.ts';
import { getTool, renderRowToBlob, renderRowBytesForPublish, isExportable } from './render-export.ts';
import { planBatch, notesFromFindings, rowsAtSizes } from './batch.ts';
import { blockingProblems, createBatchRowCheck, skippedFindings } from './preflight-rows.ts';
import type { Finding } from '@lolly/engine';
import { saveBlob } from './zip.ts';
import { openTranslateDialog } from './translate-dialog.ts';
import { loadVoiceChecker } from '../lib/brand-voice.ts';
import { markSent, readTranslatorSheet, rowTranslation, translatorSheet } from './translate-rows.ts';
import { batchToCsv, csvToBatch, themeChoiceOf } from './io.ts';
import { createSessionStore, rowsFromSnapshot, snapshotFromState } from './sessions.ts';
import { hasBatchFile } from './file-source.ts';
import { chooseSourceAssetField } from './source-asset.ts';
import { runBatchWithProgress, batchMountBusy } from './run-overlay.ts';
import { startBatchExport } from '../lib/batch-job.ts';
import { rowsForFolder, rowsFromRefs } from './folder-rows.ts';
import { currentAccountScopeKey } from '../lib/account-scope.ts';
import { extractRowRequiredProtections, productionRows, singleRun } from '../lib/repeat-production.ts';
import { wireSetups } from './repeat-setups.ts';
import { review } from './repeat-review.ts';
import { openRowsInMultiEdit } from './open-in-multi.ts';
import { mountBatchTokenSection } from './token-links.ts';
import { rowPreviewRoute } from './row-preview.ts';
import { openRowPreview, previewTitle } from './row-preview-dialog.ts';
import { printSheetCellUrl } from '../lib/print-sheet-cell.ts';
import { savedTokenSelection } from '../lib/theme-choices.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { mountBackPill } from '../components/back-pill.ts';
import { setPendingToolSeed } from '../lib/drop-router.ts';
import { navigateTo } from '../nav.ts';
import { announce } from '../a11y.ts';

// The asset-picker options shape, derived from the host bridge so the local
// casts below stay in lockstep with it (type-only; erased at runtime).
type PickOpts = Parameters<HostV1['assets']['pick']>[0];

// The catalog index the app hangs on `window` (populated at boot). Only the
// fields /pro reads; typed inline so a single cast keeps the module DOM-honest.
type WindowWithIndex = Window & { __toolIndex?: { tools?: IndexedTool[] } };

// A catalog-index tool entry as /pro reads it.
interface IndexedTool {
  id: string;
  name: string;
  status?: string;
  exportable?: boolean;
  formats?: string[];
  capabilities?: readonly string[];
  /** The tool's inline-SVG mark from catalog/tools/index.json - first-party
   *  generated data, injected raw exactly like the gallery's tool cards. */
  icon?: string;
}

// The host surface /pro needs: HostV1 plus the web state store's size query.
interface ProHost extends HostV1 {
  state: HostV1['state'] & { sizes(): Promise<Record<string, number>> };
}

// Options the shell injects when mounting /pro (lazy route in main.js).
interface ProMountOpts {
  sessionSlot?: string;
  /** A tool id to start the batch on (`#/batch?tool=<id>`, the tool view's "Bulk from
   *  rows" action). Applied to the first empty row AFTER any session or sheet
   *  selection, so a deep link that carries both keeps the opened work. */
  seedToolId?: string;
  /** Session refs to open verbatim as grid rows - the Projects "Edit as sheet"
   *  selection (`#/pro?s=slot,slot…`). Each becomes a row (tool-less if it has no
   *  inputs); see {@link rowsFromRefs}. Takes precedence over `sessionSlot`. */
  seedRefs?: string[];
  onBatchRendered?: (files: any[]) => void;
  openFolderOverlay?: (host: ProHost, cfg: any) => void;
  /** The Projects folder the batch was invoked from (`#/batch?from=<id>`) - the
   *  save's default destination. null/absent = top-level Projects (library root). */
  originFolderId?: string | null;
  /** Injected folder store (the shell owns folders.ts; /pro stays import-isolated),
   *  so a batch can be SAVED into a project - default the origin, or a chosen /
   *  freshly-created subfolder. Absent → the save keeps its old library-only behaviour. */
  folderApi?: {
    /** Every project folder, each with its nesting depth (0 = top level), path-ordered. */
    list(): Promise<Array<{ id: string; name: string; depth: number }>>;
    /** Create a subfolder under `parentId` (null = top level) and return it. */
    create(name: string, parentId: string | null): Promise<{ id: string; name: string }>;
    /** File the batch slot into `folderId` (null = library root, i.e. no project). */
    file(slot: string, folderId: string | null): Promise<void>;
  };
}

// One batch row. `manifest` is the loaded tool manifest (null until the tool
// resolves); `values` is the row's per-input value map (loose - coerced per the
// input's declared type at render time).
interface GridRow {
  sourceAssetId?: string;
  sourceSlot?: string;
  savedSession?: boolean;
  kitOutputId?: string;
  uid: string;
  toolId: string;
  artifactDigest?: string;
  templateVersion?: string;
  manifest: ToolManifest | null;
  values: Record<string, any>;
  format?: string;
  unit?: string;
  dpi?: number;
  outWidth?: number;
  outHeight?: number;
  filename?: string;
  height?: number;
  /** Per-row print overrides - beat the run-level toolbar values when set. */
  profile?: string;
  bleed?: string;
  marks?: string;
}

// Render context handed to the (untyped) grid renderers.
interface GridCtx {
  tools: IndexedTool[];
  toolById: Map<string, IndexedTool>;
  assetPicker: boolean;
  unit: string;
  dpi: number;
  collapsed?: Set<string>;
}

// The live batch model + view state.
interface BatchState {
  kit?: KitState;
  rows: GridRow[];
  format: string;
  unit: string;
  dpi: number;
  /**
   * RUN-LEVEL print settings - the toolbar's Print popover. Exactly the same
   * kind of thing as `format`/`unit`/`dpi` above: a default every row inherits
   * and any row may override (pro/batch.ts `resolvePrintSettings` is the one
   * statement of that precedence). Empty string = not set; there is no separate
   * "off" state, matching what the single-tool export panel writes.
   */
  profile: string;
  bleed: string;
  marks: string;
  /** The size set every row is drawn at (plan 377); empty draws each row at its own size. */
  sizeSet: string;
  running: boolean;
  cancelRequested: boolean;
  collapsed: Set<string>;
  colWidths: Record<string, number>;
  zipName: string;
}

// A body-mounted popover carrying its own outside-press handler (and, for the
// template picker, the row uid it's open for).
type PopoverEl = HTMLElement & {
  _onOutside?: (e: PointerEvent) => void;
  _row?: string;
  _dispose?: () => void;
};

// Input columns worth showing by default when a newly-added tool uses them
// (everything else a tool introduces starts collapsed). Matched by input id;
// "title" covers the common "heading text" of chart/meeting-style tools.
const DEFAULT_VISIBLE_COLS = new Set(['headshot', 'image', 'photo', 'heading', 'title']);

let _uidSeq = 0;
const newRow = (): GridRow => ({ uid: `r${++_uidSeq}`, toolId: '', manifest: null, values: {} });
// Start with a single blank row, template search ready - the user grows the
// batch with the "=" shortcut (or + Row), which keeps each new row's flow fast.
const DEFAULT_ROWS = 1;
const blankRows = (): GridRow[] => Array.from({ length: DEFAULT_ROWS }, newRow);

export async function mountPro(viewEl: HTMLElement, host: ProHost, opts: ProMountOpts = {}): Promise<void> {
  document.title = 'Batch - Lolly';

  const assetPicker = typeof host.assets?.pick === 'function';
  const tools = [...((window as WindowWithIndex).__toolIndex?.tools ?? [])]
    // Batch renders data → asset, so hide render-only / on-device utilities: they
    // export themselves via their own exportFile flow, never the batch path, and
    // would only ever be skipped at run time. (`!== false` fails open if an older
    // cached index predates the `exportable` flag - see build-catalog-index.js.)
    .filter(t => t.exportable !== false)
    .filter(t => shellCanRunTool(t, host))
    .sort((a, b) => (a.name ?? a.id).localeCompare(b.name ?? b.id));
  const toolByName = new Map(tools.map(t => [t.name, t]));

  const state: BatchState = {
    rows: blankRows(),
    format: 'png',
    unit: 'px',           // unit for the Width/Height columns (px/mm/cm/in/pt)
    dpi: 300,             // raster resolution for physical units (print default)
    profile: '',          // CMYK press condition - unset until the user picks one
    bleed: '',            // e.g. "3mm"; empty = trim-sized, no bleed
    marks: '',            // `marks` CSV; empty = no crop/registration/bleed marks
    sizeSet: '',          // a size set of the design system; empty = One size
    running: false,
    cancelRequested: false,
    collapsed: new Set(['__width', '__height', '__unit', '__dpi']), // column keys hidden from the matrix (restorable via tags)
    colWidths: {},        // key → px width (drag to widen); narrow defaults otherwise
    zipName: '',          // optional name for the delivered zip
  };
  const ctx: GridCtx = { tools, toolById: new Map(tools.map(t => [t.id, t])), assetPicker, unit: state.unit, dpi: state.dpi };
  // ── Static shell ───────────────────────────────────────────────────────────
  viewEl.innerHTML = batchChrome(state, batchFormats(tools, state, !!host.codec), UNIT_OPTIONS);
  wireHelpTips(viewEl);

  let kitPanel: KitPanel | undefined;
  let factoryLenses: FactoryLensesController | undefined;
  const gridHost  = viewEl.querySelector<HTMLElement>('#pro-grid-host')!;
  const progressEl = viewEl.querySelector<HTMLElement>('#pro-progress')!;
  const activityEl = viewEl.querySelector<HTMLDetailsElement>('.pro-results')!;
  const renderBtn = viewEl.querySelector<HTMLButtonElement>('#pro-render')!;
  const formatSel = viewEl.querySelector<HTMLSelectElement>('#pro-format')!;
  const batchFormatPicker = mountBatchFormats(viewEl, tools, state, !!host.codec);
  const unitSel = viewEl.querySelector<HTMLSelectElement>('#pro-unit')!;
  const dpiField = viewEl.querySelector<HTMLElement>('#pro-dpi-field')!;
  const dpiInput = viewEl.querySelector<HTMLInputElement>('#pro-dpi')!;
  const syncDpiVisibility = (): void => {
    const isPx = state.unit === 'px';
    dpiField.hidden = isPx;
    dpiInput.disabled = isPx;
  };
  syncDpiVisibility();
  const history = createBatchHistory<GridRow>();
  const rowErrors = new Map<string, string>();
  const toolNameById = new Map(tools.map(item => [item.id, item.name]));
  let activeEditCellKey: string | null = null;
  const recordHistory = (): void => { history.record(state); };
  // The design system's token document, read once: its size sets give the Sizes choice
  // (shown only when it states at least one), and its themes read a CSV's `theme` column.
  let tokenDoc: unknown;
  let sizeSets: ResolvedSizeSetV1[] = [];
  const tokensReady = (async () => {
    try { tokenDoc = (await host.tokens?.snapshot?.())?.document; } catch { tokenDoc = undefined; }
    const reading = sizeSetsReadingOf(tokenDoc);
    sizeSets = reading.state === 'readable' ? reading.sets : [];
    if (!sizeSets.length) return;
    const field = batchSizesField(document, sizeSets, state.sizeSet);
    viewEl.querySelector('#pro-dpi-field')?.after(field);
    field.querySelector('select')!.addEventListener('change', (e) => { state.sizeSet = (e.target as HTMLSelectElement).value; });
  })();
  const zipNameInput = viewEl.querySelector<HTMLInputElement>('#pro-zip-name')!;
  const printBtn = viewEl.querySelector<HTMLButtonElement>('#pro-print')!;
  const printController = createPrintPopoverController({
    state,
    printBtn,
    closeOtherPopovers: () => { closeBulkPopover(); closeSessions(); },
    // Reviewed escaped print-popover markup from print-popover.ts (escape(t(...)) labels + parsed numbers).
    setHtml: (target, html) => { target.innerHTML = html; },
  });
  const syncPrintButton = (): void => printController.syncPrintButton();
  const closePrintPopover = (): void => printController.closePrintPopover();

  const detachLangMenu = attachLangMenu(viewEl.querySelector<HTMLElement>('.lang-fab'), host);
  const detachHeaderExtras = mountBatchHeaderExtras(viewEl, host);

  const sessionsBtn = viewEl.querySelector<HTMLElement>('#pro-sessions')!;
  const zoomCtl = mountBatchZoomController(viewEl.querySelector<HTMLElement>('[data-pro-zoom]')!);

  // Saved batch sessions (snapshot the whole grid; persisted via host.state).
  const sessions = createSessionStore(host);

  // Dirty tracking: compare a canonical snapshot of the batch against the
  // baseline captured at load / last save. snapshotFromState already drops
  // transient bits (uid, manifest), so a serialise-compare is robust; it errs
  // toward false-positives, the safe direction for a "save before leaving?" guard.
  const serialize = () => { if (state.kit) captureKitEdits(state.kit, state.rows); return JSON.stringify(snapshotFromState(state)); };
  let baseline: string | null = null;        // set once the initial grid is in place
  const isDirty = () => baseline !== null && serialize() !== baseline;
  const markClean = () => { baseline = serialize(); };

  // Leaving /pro via the back pill. The pill owns the actual navigation (it goes
  // back to wherever you came from, not unconditionally to the gallery - see
  // components/back-pill.ts); this only takes the click over when the batch is
  // dirty, to offer saving it as a session first, and hands the pill's own `go`
  // back once the user has decided.
  let leaveAfterSave = false;
  let goHome = () => { location.hash = '#/'; };   // replaced by the pill's `go` on the guarded path
  mountBackPill(viewEl, {
    intercept: (go) => {
      if (!isDirty() || !state.rows.some(r => r.toolId || r.sourceAssetId)) return false;
      goHome = go;
      showSaveSessionDialog({
        // Open the Sessions popover, then arm the one-shot "leave after saving"
        // intent - openSessions() runs closeSessions() synchronously (which clears
        // the flag), so it must be set *after* the call. doSave consumes it; an
        // abandoned popover clears it via closeSessions, so a later normal save
        // won't navigate.
        onSave: () => { openSessions(sessionsBtn); leaveAfterSave = true; },
        onLeave: () => go(),
      });
      return true;
    },
  });

  // Spreadsheet keyboard navigation (roving focus + focused/editing states).
  const nav = createGridNav(gridHost, {
    onPreviewRow: openPreview,
    // Alt+↑/↓ reorders the focused row - the keyboard peer of the grip-drag. state
    // is authoritative (dirty is computed from it); renderGrid() re-renders and
    // nav.refresh({restoreFocus}) re-focuses the row by uid, so focus rides along.
    onReorderRow: (rowUid, dir) => {
      const i = state.rows.findIndex(r => r.uid === rowUid);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= state.rows.length) return; // already at the top/bottom
      recordHistory();
      const moved = state.rows[i]!;
      state.rows[i] = state.rows[j]!;
      state.rows[j] = moved;
      rowActions.reveal(rowUid);
      renderGrid();
    },
    onAppendRowFrom: (rowUid) => {
      if (state.running || state.kit) return null;
      const sourceRow = state.rows.find(r => r.uid === rowUid);
      if (!sourceRow) return null;
      recordHistory();
      const created = cloneRowShellFrom(sourceRow, newRow());
      const idx = state.rows.indexOf(sourceRow);
      if (idx >= 0 && idx < state.rows.length - 1) state.rows.splice(idx + 1, 0, created);
      else state.rows.push(created);
      rowActions.reveal(created.uid);
      columns = renderGrid();
      return created.uid;
    },
  });

  // ── Delete-row confirm (two-step) ───────────────────────────────────────────
  const removeArm = createTwoStepRemoveArm();
  const clearRemoveArm = (): void => removeArm.clear();

  // Colour cells (id is "row~col") write straight back to the row's values; a
  // colour picked over a token swatch records that link (cell-data.ts).
  // Shared so the full render and the single-row swap (replaceRow) wire colour
  // fields identically.
  const colorOnChange = (id: string, value: ColorFieldValue) => {
    const sep = id.indexOf('~');
    const r = rowByUid(id.slice(0, sep));
    if (r) {
      recordHistory();
      writeControlValue(r, id.slice(sep + 1), value);
      refreshCommittedFields();
    }
  };

  const filterBar = mountTableFilterBar(viewEl, {
    onFilterChanged: () => { columns = renderGrid(); },
    onDensityChanged: () => { /* CSS attribute on .pro-wrap handles layout immediately */ },
  });

  const getFilteredEntries = (): FilteredBatchView<GridRow> => {
    const view = computeFilteredBatchView(state.rows, {
      query: filterBar.getQuery(),
      mode: filterBar.getMode(),
      selectedIds: rowActions.selection.ids,
      requestedPage: 0,
      pageSize: filterBar.getPageSize(),
      toolNameById,
      rowErrors,
    });
    return view;
  };

  const rowActions = mountRowActions(viewEl, state, {
    changed: () => { columns = renderGrid(); },
    newUid: () => newRow().uid,
    selected: () => {
      cellSelection.clear();
      if (filterBar.getMode() === 'selected') columns = renderGrid();
      else syncFilterSummary(getFilteredEntries());
    },
    edit: (anchor, key, blocks) => { if (blocks) void bulkEditBlocks(key); else void openBulkPopover(anchor, key); },
    beforeMutate: recordHistory,
    getPageSize: () => filterBar.getPageSize(),
    getFilteredRows: () => filterBar.getMode() === 'all' && !filterBar.getQuery().trim()
      ? undefined : getFilteredEntries().matched,
    onBulkTemplate: (anchor) => {
      templatePicker.openForBulk(anchor, async (toolName) => {
        const targets = [...rowActions.selection.ids];
        if (!targets.length) return;
        recordHistory();
        let updated = 0;
        for (const uid of targets) {
          if (await selectTemplate(uid, toolName, true)) updated++;
        }
        columns = renderGrid();
        srAnnounce(tRaw('Updated template on {n} rows', { n: updated }));
      });
    },
    onBulkFormat: (nextFormat) => {
      if (!rowActions.selection.ids.size) return;
      recordHistory();
      const updated = applyBulkFormatToRows(state.rows, rowActions.selection.ids, r => r.uid, nextFormat);
      if (updated) {
        columns = renderGrid();
        srAnnounce(tRaw('Updated format on {n} rows', { n: updated }));
      }
    },
    onTranslate: rows => { void translateRows(rows).catch(reportFatal); },
    onOpenMulti: (rows) => { void openRowsInMultiEdit(rows, host.state, { originFolderId: opts.originFolderId }); },
  });

  const cellColumns = () => [...gridHost.querySelectorAll<HTMLElement>('thead th[data-col]')].map(th => th.dataset.col!);
  const appendBlankRowsSilent = (n: number): GridRow[] => {
    const added = Array.from({ length: n }, newRow);
    state.rows.push(...added);
    return added;
  };
  const pasteController = createPasteController<GridRow>({
    getRows: () => state.rows,
    collapsed: state.collapsed,
    appendBlankRows: appendBlankRowsSilent,
    cellColumns,
    revealRow: uid => rowActions.reveal(uid),
    beforeMutate: recordHistory,
    onChanged: () => { columns = renderGrid(); },
    showProgress: html => showProgress(html),
    srAnnounce: msg => srAnnounce(msg),
  });
  const cellSelection = mountCellSelection(viewEl, {
    rows: () => {
      const view = getFilteredEntries();
      return view.isFiltered ? view.matched.map(entry => entry.row.uid) : state.rows.map(row => row.uid);
    },
    columns: cellColumns,
    values: (uids, keys) => {
      const rows = new Map(state.rows.map(row => [row.uid, row]));
      return uids.map(uid => keys.map(key => { const row = rows.get(uid); return row ? readCell(row, key, state) : ''; }));
    },
    paste: (start, cells, explicit) => {
      const td = gridHost.querySelector<HTMLElement>(`td[data-row="${CSS.escape(start.row)}"][data-col="${CSS.escape(start.col)}"]`);
      if (!explicit && td && pasteController.routeMappedPaste(td, cells)) return;
      pasteController.pasteFill(start.row, start.col, cells);
    },
    reveal: uid => { if (!rowActions.visible().rows.some(row => row.uid === uid)) { rowActions.reveal(uid); columns = renderGrid(); } },
    selected: () => rowActions.sync(),
    writeText: text => host.clipboard.writeText(text),
    editCell: td => { nav.editCell(td); },
  });

  // ── Render / re-render the grid from state ──────────────────────────────────
  function renderGrid() {
    clearRemoveArm(); // a re-render replaces the buttons; drop any pending confirm
    // Capture before we blow away the DOM, so nav can restore focus afterwards.
    const hadFocus = gridHost.contains(document.activeElement);
    // Preserve scroll across the full DOM swap: innerHTML recreates the
    // overflow:auto container (.pro-grid-scroll), which would otherwise snap a
    // scrolled grid back to 0,0 on every bulk-fill / paste / delete. Restored
    // AFTER nav.refresh, so focus-scrolling doesn't fight the restore.
    const columnsOpen = gridHost.querySelector<HTMLDetailsElement>('.pro-columns')?.open ?? false;
    const prevScroll = gridHost.querySelector('.pro-grid-scroll');
    const scrollX = prevScroll?.scrollLeft ?? 0;
    const scrollY = prevScroll?.scrollTop ?? 0;
    ctx.unit = state.unit; ctx.dpi = state.dpi; // toolbar defaults that rows inherit
    ctx.collapsed = state.collapsed;            // export-column collapse for bodyRow (incl. addRows)
    const all = deriveColumns(state.rows.filter(r => r.manifest));
    // Collapsed columns are hidden from the matrix but keep their data - they're
    // shown as restorable tags below the grid. Visible columns drive everything.
    const visible = all.filter((c: any) => !state.collapsed.has(c.key));
    const hidden = all.filter((c: any) => state.collapsed.has(c.key));
    const filterView = getFilteredEntries();
    const page = rowActions.visible();
    gridHost.innerHTML = renderGridHtml(
      { ...state, rows: page.rows } as unknown as Parameters<typeof renderGridHtml>[0],
      visible,
      {
        ...ctx,
        rowOffset: page.start,
        sourceIndices: page.sourceIndices,
        totalRows: page.totalMatched,
        unfilteredTotal: state.rows.length,
        pageSize: filterBar.getPageSize(),
        page: page.page,
        pages: page.pages,
      } as unknown as Parameters<typeof renderGridHtml>[2],
      hidden,
    );
    gridHost.querySelector<HTMLDetailsElement>('.pro-columns')!.open = columnsOpen;
    // Wire the shared SUSE colour picker for any colour cells (id is "row~col").
    wireColorField(gridHost, { onChange: colorOnChange });
    rowActions.sync();
    syncFilterSummary(filterView);
    batchFormatPicker.refresh();
    cellSelection.refresh();
    nav.refresh({ restoreFocus: hadFocus });
    const nextScroll = gridHost.querySelector('.pro-grid-scroll');
    if (nextScroll) { nextScroll.scrollLeft = scrollX; nextScroll.scrollTop = scrollY; }
    highlightRelevantTags(); // outline the hidden tags the active row actually uses
    kitPanel?.refresh();
    factoryLenses?.refresh();
    syncProHasRows(viewEl, state.rows);
    syncPrintButton();       // rows (and their formats) decide whether print applies
    gridHost.inert = state.running;
    return visible;
  }

  function syncFilterSummary(filterView: FilteredBatchView<GridRow>) {
    filterBar.sync({
      hasActiveRows: state.rows.some(r => Boolean(r.toolId)),
      totalRows: state.rows.length,
      matchedRows: filterView.matched.length,
      selectedCount: filterView.selectedCount,
      attentionCount: filterView.attentionCount,
      isFiltered: filterView.isFiltered,
    });
  }

  function refreshCommittedFields() {
    const filterView = getFilteredEntries();
    if (filterView.isFiltered) {
      requestAnimationFrame(() => { if (gridHost.isConnected) columns = renderGrid(); });
    } else {
      syncFilterSummary(filterView);
      factoryLenses?.refresh();
    }
  }

  // Swap a single row's <tr> in place. A per-row format/unit change touches only
  // that row (the column set is derived from the chosen tools, which don't
  // change), so a full renderGrid() - with its scroll capture/restore and total
  // re-wire - is wasted work. Re-wires just this row's colour fields and asks nav
  // to re-find the active cell inside the fresh <tr>. Falls back to a full render
  // if the row's gone.
  function replaceRow(uid: string) {
    const row = rowByUid(uid);
    const tr = gridHost.querySelector(`tbody tr[data-row="${CSS.escape(uid)}"]`);
    if (!row || !tr) { columns = renderGrid(); return; }
    const hadFocus = gridHost.contains(document.activeElement);
    const tmp = document.createElement('template');
    tmp.innerHTML = bodyRow(row as unknown as Parameters<typeof bodyRow>[0], columns, ctx as unknown as Parameters<typeof bodyRow>[2], state.rows.indexOf(row));
    const next = tmp.content.firstElementChild as HTMLElement | null;
    if (!next) { columns = renderGrid(); return; }
    tr.replaceWith(next);
    wireColorField(next, { onChange: colorOnChange });
    nav.refresh({ restoreFocus: hadFocus });
    rowActions.sync();
    cellSelection.refresh();
  }

  // Outline the hidden data-column tags that the row you're on actually uses, so a
  // Pro scanning row-by-row sees at a glance which collapsed inputs apply here.
  // Export tags (Save as / size / dpi) apply to every row, so they're never flagged.
  // Uses state.rows directly (not rowByUid, declared below) so it's safe to call
  // from the first renderGrid() before that const is initialised.
  function highlightRelevantTags() {
    const bar = gridHost.querySelector('.pro-collapsed-bar');
    if (!bar) return;
    const focused = gridHost.querySelector<HTMLElement>('.pro-cell--focused');
    const row = focused && state.rows.find(r => r.uid === focused.dataset.row);
    const ids = new Set((row ? rowInputs(row) : []).map((i: any) => i.id));
    bar.querySelectorAll<HTMLElement>('.pro-collapsed-tag:not(.pro-collapsed-tag--export)').forEach(tag => {
      tag.classList.toggle('is-relevant', ids.has(tag.dataset.restoreCol));
    });
  }

  let columns = renderGrid();
  // The first cell's ring is set by nav.refresh (in renderGrid). Actually OPENING
  // its template search waits until the end of mount (openFirstTemplateSearch) - 
  // the grid's click/focusin handlers are wired below, so doing it here would
  // fire before them and the chooser wouldn't open (you'd have to press Return).

  const rowByUid = (uid: string | undefined) => state.rows.find(r => r.uid === uid);
  const colByKey = (key: string | undefined) => deriveColumns(state.rows.filter(r => r.manifest)).find(c => c.key === key);

  // Row-height + column-width drag resize. Mutates state directly (no re-render);
  // the renderer re-applies persisted sizes on the next render.
  const detachResize = attachResize(gridHost, {
    setRowHeight: (uid: string, h: number) => { const r = rowByUid(uid); if (r) r.height = h; },
    setColWidth: (key: string, w: number) => { state.colWidths[key] = w; },
  });

  // Drag-to-scrub the Width/Height cells. Commits by firing a normal `input`
  // event so the same handler that catches typing updates the row state - no
  // re-render, just a value write per frame (see scrub.js for the perf notes).
  const detachScrub = attachScrub(gridHost, {
    selector: 'input.pro-num',
    getFallback: (el: HTMLInputElement) => { const n = parseInt(el.placeholder, 10); return Number.isFinite(n) ? n : 0; },
    onCommit: (el: HTMLInputElement) => el.dispatchEvent(new Event('input', { bubbles: true })),
  });

  // Drag a row's grip handle (in the actions cell) to reorder rows. The module
  // moves the <tr> live for feedback; on drop it hands back the new uid order and
  // we reorder state.rows to match, then re-render so state stays authoritative.
  const detachReorder = attachReorder(gridHost, {
    scrollEl: () => gridHost.querySelector('.pro-grid-scroll'),
    onReorder: (order: string[]) => {
      recordHistory();
      state.rows = reorderRows(state.rows, order);
      columns = renderGrid();
    },
  });

  // ── Template selection ──────────────────────────────────────────────────────
  const pendingTemplate = new WeakMap<GridRow, symbol>();
  async function selectTemplate(uid: string, name: string, skipRender = false) {
    const row = rowByUid(uid);
    if (!row) return;
    const tool = toolByName.get(name);
    if (!tool) { if (!skipRender) renderGrid(); return; } // unknown text → revert to current
    const change = Symbol();
    pendingTemplate.set(row, change);
    if (tool.id === row.toolId) return true;
    // Snapshot the columns that already exist (from other rows). Anything the new
    // tool introduces beyond these is brand-new and starts collapsed, so the user
    // opts into the fields they want; columns shared with other docs stay shown.
    const existingKeys = new Set(deriveColumns(state.rows.filter(r => r.manifest)).map((c: any) => c.key));
    try {
      const loaded = await getTool(tool.id);
      const source = row.sourceAssetId;
      const field = source ? await chooseSourceAssetField(host, source, loaded.manifest) : null;
      if (pendingTemplate.get(row) !== change || rowByUid(uid) !== row || (source && !field)) return false;
      if (!skipRender) recordHistory();
      rowErrors.delete(row.uid);
      row.toolId = tool.id;
      row.savedSession = false;
      row.artifactDigest = loaded.artifactDigest;
      row.manifest = loaded.manifest;
      row.templateVersion = loaded.manifest.version;
      // Drop values that no longer correspond to an input on the new tool, while keeping social schedule metadata.
      const ids = new Set((loaded.manifest.inputs ?? []).map((i: any) => i.id));
      row.values = Object.fromEntries(Object.entries(row.values).filter(([k]) => ids.has(k) || SOCIAL_SCHEDULE_KEY_SET.has(k)));
      // Drop a per-row format the new tool can't produce.
      if (row.format && !(loaded.manifest.render?.formats ?? []).includes(row.format)) row.format = undefined;
      // Hide only the columns this tool just introduced - EXCEPT a whitelist of
      // common, high-value inputs (headshot/image/photo/heading) that are worth
      // showing straight away when a tool uses them.
      const introduced = deriveColumns(state.rows.filter(r => r.manifest)).filter(c => !existingKeys.has(c.key));
      for (const [index, c] of introduced.entries()) {
        if (index >= 3 && !DEFAULT_VISIBLE_COLS.has(c.key)) state.collapsed.add(c.key);
      }
      if (field) {
        row.values[field.key] = field.value;
        state.collapsed.delete(field.key);
        delete row.sourceAssetId;
        const label = loaded.manifest.inputs.find(input => input.id === field.key)?.label || field.key;
        const notice = tRaw('Placed {file} in {field}.', { file: field.name, field: label });
        showProgress(`<p class="pro-progress-msg">${escape(notice)}</p>`);
      }
    } catch (error) {
      if (pendingTemplate.get(row) === change && rowByUid(uid) === row) {
        showProgress(`<p class="pro-progress-msg pro-log-err" role="alert">${escape(error instanceof Error ? error.message : t('Could not open this template.'))}</p>`);
      }
      return false;
    }
    if (!skipRender) columns = renderGrid();
    return true;
  }

  // ── Template search popover ───────────────────────────────────────────────
  const templatePicker = createTemplatePickerController({
    tools,
    async selectRowTemplate(uid, name) {
      if (!await selectTemplate(uid, name)) return;
      const row = rowByUid(uid);
      if (!row) return;
      const fields = deriveColumns([row]).filter(c => c.type === 'blocks' || isCellEditable(c, row, ctx));
      const required = fields.find(c => missingRowField(row, c.members.get(row.toolId)!));
      if (required && state.collapsed.delete(required.key)) columns = renderGrid();
      const key = required?.key ?? fields.find(c => !state.collapsed.has(c.key))?.key ?? '__filename';
      const cell = gridHost.querySelector<HTMLElement>(`td[data-row="${CSS.escape(uid)}"][data-col="${CSS.escape(key)}"]`);
      if (cell) {
        cell.scrollIntoView({ block: 'nearest', inline: 'center' });
        nav.editCell(cell, false);
      }
    },
    closeOtherPopovers: () => { closeBulkPopover(); closeSessions(); closePrintPopover(); closeBlocksPanel(); },
    // Reviewed escaped template-picker markup from template-picker.ts.
    setPopoverHtml: (target, html) => { target.innerHTML = html; },
    setListHtml: (target, html) => { target.innerHTML = html; },
  });
  const closeTemplatePicker = (): void => templatePicker.close();
  const openTemplatePicker = (td: HTMLElement | null, row: GridRow | null | undefined): void => {
    templatePicker.openForRow(td, row?.uid);
  };

  // ── Event delegation on the grid ────────────────────────────────────────────
  gridHost.addEventListener('change', async (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-batch-page-size]')) {
      const next = Number(t.value) as BatchPageSize;
      if ((PAGE_SIZE_OPTIONS as readonly number[]).includes(next)) {
        filterBar.setPageSize(next);
      }
      return;
    }
    if (t.matches('[data-row-format]')) {
      const row = rowByUid(t.dataset.rowFormat);
      if (row) { recordHistory(); row.format = t.value || undefined; replaceRow(row.uid); syncPrintButton(); }
      return;
    }
    if (t.matches('[data-out-unit]')) {
      const row = rowByUid(t.dataset.row);
      if (row) { recordHistory(); row.unit = t.value; replaceRow(row.uid); }
      return;
    }
    const cell = t.closest?.('[data-cell]') as HTMLElement | null;
    if (cell) {
      commitCell(cell.dataset.row, cell.dataset.col, t);
      refreshCommittedFields();
    }
  });

  gridHost.addEventListener('input', (e) => {
    const inputTarget = e.target as HTMLInputElement;
    const ensureEditHistory = (rowUid: string | undefined, colKey: string): void => {
      const editKey = `${rowUid ?? ''}~${colKey}`;
      if (activeEditCellKey !== editKey) {
        activeEditCellKey = editKey;
        recordHistory();
      }
    };
    if (inputTarget.matches('[data-filename]')) {
      const r = rowByUid(inputTarget.dataset.row);
      if (r) { ensureEditHistory(r.uid, '__filename'); r.filename = inputTarget.value; }
      return;
    }
    if (inputTarget.matches('[data-out-width]')) {
      const r = rowByUid(inputTarget.dataset.row);
      if (r) { ensureEditHistory(r.uid, '__width'); r.outWidth = inputTarget.value ? (parseFloat(inputTarget.value) || undefined) : undefined; }
      return;
    }
    if (inputTarget.matches('[data-out-height]')) {
      const r = rowByUid(inputTarget.dataset.row);
      if (r) { ensureEditHistory(r.uid, '__height'); r.outHeight = inputTarget.value ? (parseFloat(inputTarget.value) || undefined) : undefined; }
      return;
    }
    if (inputTarget.matches('[data-out-dpi]')) {
      const r = rowByUid(inputTarget.dataset.row);
      if (r) { ensureEditHistory(r.uid, '__dpi'); r.dpi = inputTarget.value ? (parseInt(inputTarget.value, 10) || undefined) : undefined; }
      return;
    }
    const cell = inputTarget.closest?.('[data-cell]') as HTMLElement | null;
    if (cell && inputTarget.type !== 'checkbox') commitCell(cell.dataset.row, cell.dataset.col, inputTarget);
  });

  gridHost.addEventListener('click', async (e) => {
    const clickedRemove = (e.target as HTMLElement).closest<HTMLElement>('[data-action="remove-row"]');
    if (removeArm.hasArmed() && (!clickedRemove || !removeArm.isArmed(clickedRemove))) clearRemoveArm();

    const tpl = (e.target as HTMLElement).closest<HTMLElement>('[data-template-trigger]');
    if (tpl) { openTemplatePicker(tpl.closest<HTMLElement>('td'), rowByUid(tpl.dataset.row)); return; }

    const blkTrigger = (e.target as HTMLElement).closest<HTMLElement>('[data-blocks-trigger]');
    if (blkTrigger) { editBlocksCell(blkTrigger.dataset.row!, blkTrigger.dataset.col!); return; }
    const blkBulk = (e.target as HTMLElement).closest<HTMLElement>('[data-bulk-blocks]');
    if (blkBulk) { bulkEditBlocks(blkBulk.dataset.bulkBlocks!); return; }

    const preview = (e.target as HTMLElement).closest<HTMLElement>('[data-preview-row]');
    if (preview) { openPreview(preview.dataset.previewRow!); return; }

    // Two-step delete: a stray click only arms the ✕; a deliberate second click on
    // the same (now red "Remove?") button confirms. Any other click - handled by
    // the disarm guard at the top of this listener - or a 3s timeout cancels it.
    if (clickedRemove) {
      if (removeArm.isArmed(clickedRemove)) {
        clearRemoveArm();
        rowActions.remove(new Set([clickedRemove.dataset.row!]));
      } else {
        removeArm.arm(clickedRemove);
      }
      return;
    }
    // Clearing an image (the ✕ that the ✓ badge becomes on hover) must be checked
    // before the picker, since the badge lives inside the [data-asset-pick] button.
    const assetClear = (e.target as HTMLElement).closest<HTMLElement>('[data-asset-clear]');
    if (assetClear) {
      const cell = assetClear.closest<HTMLElement>('[data-cell]');
      const row = cell && rowByUid(cell.dataset.row);
      if (row) { recordHistory(); delete row.values[cell!.dataset.col!]; columns = renderGrid(); }
      return;
    }
    const assetBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-asset-pick]');
    if (assetBtn) {
      const cell = assetBtn.closest<HTMLElement>('[data-cell]');
      await pickAssetForCell(cell!.dataset.row!, cell!.dataset.col!);
      return;
    }
    const fill = (e.target as HTMLElement).closest<HTMLElement>('[data-bulk-col]');
    if (fill) { openBulkPopover(fill, fill.dataset.bulkCol!); return; }

    // Click the column heading (not the Fill button) → collapse it to a tag.
    const collapse = (e.target as HTMLElement).closest<HTMLElement>('[data-collapse-col]');
    if (collapse) { state.collapsed.add(collapse.dataset.collapseCol!); columns = renderGrid(); return; }

    // Click a tag below the grid → restore that column.
    const restore = (e.target as HTMLElement).closest<HTMLElement>('[data-restore-col]');
    if (restore) { state.collapsed.delete(restore.dataset.restoreCol!); columns = renderGrid(); return; }

    // "Fill last": propagate the last template-filled row into every empty row.
    const fillLast = (e.target as HTMLElement).closest('[data-fill-last]');
    if (fillLast) { fillEmptyFromLast(); return; }

    // Hide every input column (then the user clicks back the ones they need);
    // Show all clears the collapsed set.
    if ((e.target as HTMLElement).closest('[data-hide-all-cols]')) { columns.forEach((c: any) => state.collapsed.add(c.key)); columns = renderGrid(); return; }
    if ((e.target as HTMLElement).closest('[data-show-all-cols]')) { state.collapsed.clear(); columns = renderGrid(); return; }
  });

  // A template cell stays put - the user hits Enter (or clicks/taps) to change it.
  // Moving onto a new row updates the relevance outline on hidden column tags,
  // and returning focus to a cell resets the per-cell edit history latch.
  gridHost.addEventListener('focusin', (e) => {
    if ((e.target as HTMLElement)?.tagName === 'TD') activeEditCellKey = null;
    highlightRelevantTags();
  });

  function commitCell(uid: string | undefined, key: string | undefined, el: HTMLElement) {
    const row = rowByUid(uid);
    const col = columns.find(c => c.key === key);
    if (!row || !col) return;
    const input = cellInput(col, row);
    if (!input) return;
    const editKey = `${row.uid}~${key ?? ''}`;
    if (activeEditCellKey !== editKey) {
      activeEditCellKey = editKey;
      recordHistory();
    }
    rowErrors.delete(row.uid);
    // A value typed over a token link is a custom value that records the link (grid.ts marks linked cells).
    writeControlValue(row, key!, readControlValue(el, input));
    const td = el.closest('td');
    syncRequiredHint(el, missingRowField(row, input));
    if (td?.classList.contains('pro-cell--linked')) { td.classList.remove('pro-cell--linked'); td.removeAttribute('title'); el.setAttribute('aria-label', col.label); }
  }

  function syncRequiredHint(control: HTMLElement, missing: boolean) {
    const hint = control.closest('td')?.querySelector<HTMLElement>('.pro-required-note');
    if (hint) {
      hint.hidden = !missing;
      control.setAttribute('aria-invalid', String(missing));
    }
  }

  async function pickAssetForCell(uid: string, key: string) {
    const row = rowByUid(uid);
    const col = colByKey(key);
    const input = cellInput(col!, row!);
    if (!input) return;
    const ref = await host.assets.pick({
      title: `Choose ${input.label ?? input.id}`,
      type: (input.assetType === 'any' ? undefined : input.assetType) as PickOpts['type'],
      tags: input.filter?.tags as PickOpts['tags'],
      namespace: input.filter?.namespace as PickOpts['namespace'],
      allowUpload: input.allowUpload === true,
      current: row!.values[key]?.id,
    });
    if (ref) { recordHistory(); row!.values[key] = ref; columns = renderGrid(); }
  }

  // ── Blocks (repeating field groups): edit one cell, or fill the column ───────
  // Per-cell block collapse state, remembered for the session only (NOT serialized
  // into saved tool sessions). Absent key ⇒ first open ⇒ all blocks collapsed.
  const blockUI: Record<string, any> = {};
  // A viewable raster/SVG format for the in-panel preview (png/webp/jpg/svg all
  // render in an <img>); falls back to whatever the tool supports. Returns null
  // for render-only tools so the panel shows "nothing to preview".
  function previewFormat(manifest: any) {
    const formats = manifest?.render?.formats ?? [];
    for (const pref of ['png', 'webp', 'jpg', 'svg']) if (formats.includes(pref)) return pref;
    return formats[0] ?? null;
  }
  // Render `row` at native size with `records` applied to its blocks `key`, for
  // the blocks panel's live preview. Native size keeps it fast - the block editor
  // changes content, not dimensions - and the same engine path the batch uses.
  async function renderBlocksPreview(row: GridRow, key: string, records: any) {
    if (!row?.toolId || !row.manifest || !isExportable(row.manifest)) return null;
    const fmt = previewFormat(row.manifest);
    if (!fmt) return null;
    const snapshot = { ...row, values: { ...row.values, [key]: records } };
    return renderRowToBlob(snapshot, host, { format: fmt, previewPage: true });
  }

  async function editBlocksCell(uid: string, key: string) {
    const row = rowByUid(uid)!;
    const col = colByKey(key);
    const input = row && col && cellInput(col, row);
    if (!input) return;
    closeTemplatePicker(); closeBulkPopover(); closeSessions();
    const value = Array.isArray(row.values[key]) ? row.values[key] : (input.default ?? []);
    const uiKey = `${uid}~${key}`;
    await openBlocksEditor({
      input, value, host, assetPicker,
      initialExpanded: blockUI[uiKey] ?? null,            // null on first open → all collapsed
      onUi: (expanded: any) => { blockUI[uiKey] = expanded; }, // remember collapse state for the session
      // Live: each edit commits to this row and refreshes ONLY this cell's summary
      // (no full grid re-render → no scroll churn or focus loss while editing).
      onChange: (records: any) => { recordHistory(); row.values[key] = records; refreshBlocksCell(uid, key, input, records); },
      // Live preview of THIS row as the blocks change (skipped for render-only tools).
      renderPreview: row.toolId ? (records: any) => renderBlocksPreview(row, key, records) : undefined,
    });
    refreshCommittedFields();
    // The panel held focus; put it back on the cell.
    gridHost.querySelector<HTMLElement>(`td[data-row="${uid}"][data-col="${key.replace(/["\\]/g, '\\$&')}"]`)?.focus();
  }
  // Update one blocks cell's summary button in place (mirrors grid.js dataCell).
  function refreshBlocksCell(uid: string, key: string, input: any, arr: any) {
    const td = gridHost.querySelector(`td[data-row="${uid}"][data-col="${key.replace(/["\\]/g, '\\$&')}"]`);
    const btn = td?.querySelector<HTMLElement>('.pro-blocks-trigger');
    if (!btn) return;
    const row = rowByUid(uid);
    if (row) syncRequiredHint(btn, missingRowField(row, input));
    const n = Array.isArray(arr) ? arr.length : 0;
    const firstField = (input.fields ?? [])[0]?.id;
    const preview = n && firstField
      ? arr.slice(0, 2).map((r: any) => r?.[firstField]).filter((v: any) => v != null && v !== '').map(String).join(', ')
      : '';
    btn.textContent = n ? `${n} row${n === 1 ? '' : 's'}${preview ? ' · ' + preview : ''}` : 'Add…';
    btn.classList.toggle('is-empty', n === 0);
    btn.title = `Edit “${input.label ?? key}” - ${n} item${n === 1 ? '' : 's'}`;
  }
  async function bulkEditBlocks(key: string) {
    const col = deriveColumns(rowActions.scope().filter(r => r.manifest)).find(c => c.key === key);
    if (!col || !col.members) return;
    const input = [...col.members.values()][0]; // representative declaration (fields are shared)
    // A Design row with named fields offers none of Design's own block inputs.
    const targets = rowActions.scope().filter(r => r.toolId && cellInput(col, r));
    if (!input || !targets.length) return;
    closeTemplatePicker(); closeBulkPopover(); closeSessions();
    // Preview the working value against the first target row, so a bulk edit still
    // shows what the blocks will look like before applying to all rows.
    const previewRow = targets.find(r => r.manifest && isExportable(r.manifest));
    const result = await openBlocksEditor({
      input, value: input.default ?? [], host, assetPicker, applyLabel: `Apply to ${targets.length}`,
      renderPreview: previewRow ? (records: any) => renderBlocksPreview(previewRow, key, records) : undefined,
    });
    if (result !== null) { recordHistory(); targets.forEach(r => { r.values[key] = structuredClone(result); }); columns = renderGrid(); }
  }

  // ── Bulk column write ───────────────────────────────────────────────────────
  async function openBulkPopover(anchorEl: HTMLElement, key: string) {
    const col = deriveColumns(rowActions.scope().filter(r => r.manifest)).find(c => c.key === key);
    if (!col || !col.bulk) return;
    const targets = bulkTargets(col, rowActions.scope(), { assetPicker });
    if (targets.length === 0) return;

    // Assets: skip the popover and go straight to the shared picker.
    if (col.type === 'asset') {
      const ref = await host.assets.pick({
        title: `Fill “${col.label}” for ${targets.length} rows`,
        type: (col.spec!.assetType === 'any' ? undefined : col.spec!.assetType) as PickOpts['type'],
        allowUpload: col.spec!.allowUpload === true,
      });
      if (ref) { recordHistory(); targets.forEach((r: any) => { r.values[key] = ref; }); columns = renderGrid(); }
      return;
    }

    closeBulkPopover(); closeBlocksPanel();
    // Colour columns fill with the shared SUSE picker; everything else with a
    // plain control read on apply.
    const isColor = col.type === 'color';
    let colorValue = col.spec!.default ?? '';
    const pop: PopoverEl = document.createElement('div');
    pop.className = 'pro-popover';
    pop.innerHTML = `
      <div class="pro-popover-title">Fill “${escape(col.label)}” · ${targets.length} row${targets.length === 1 ? '' : 's'}</div>
      <div class="pro-popover-control">${
        isColor
          ? colorFieldHtml(`bulk~${escape(key)}`, colorValue, { float: true, swatchesOnly: col.spec!.swatchesOnly === true })
          : controlHtml(col.spec!, col.spec!.default ?? '', 'data-bulk-input', { label: col.label })
      }</div>
      <div data-bulk-token-slot></div>
      <div class="pro-popover-actions">
        <button type="button" class="btn" data-bulk-cancel>Cancel</button>
        <button type="button" class="btn btn--primary" data-bulk-apply>Apply to ${targets.length}</button>
      </div>`;
    document.body.appendChild(pop);
    // Design token link for the same rows, reviewed row by row before it writes (pro/token-links.ts).
    pop._dispose = mountBatchTokenSection(pop.querySelector<HTMLElement>('[data-bulk-token-slot]')!, {
      host, key, label: col.label, type: col.type, rows: state.rows, targets,
      applied: () => { closeBulkPopover(); columns = renderGrid(); },
    });
    positionPopover(pop, anchorEl);

    const apply = () => {
      const value = isColor ? colorValue : readControlValue(pop.querySelector('[data-bulk-input]') as HTMLElement, col.spec!);
      recordHistory();
      // A value filled over a token link records that link, as a cell edit does.
      targets.forEach((r: any) => { writeControlValue(r, key, structuredClone(value)); });
      closeBulkPopover();
      columns = renderGrid();
    };

    if (isColor) {
      wireColorField(pop, { onChange: (_id, value) => { colorValue = value; } });
    } else {
      const control = pop.querySelector<HTMLElement>('[data-bulk-input]');
      control?.focus();
      control?.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' && col.spec!.type !== 'longtext') apply(); });
    }

    pop.querySelector('[data-bulk-apply]')!.addEventListener('click', apply);
    pop.querySelector('[data-bulk-cancel]')!.addEventListener('click', () => { closeBulkPopover(); anchorEl.focus(); });
    pop.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); closeBulkPopover(); anchorEl.focus(); } });
    setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);

    // The token review and source inspector are dialogs opened from this popover.
    function onOutside(e: PointerEvent) {
      if (!pop.contains(e.target as Node) && !(e.target instanceof Element && e.target.closest('.token-bulk-dialog, .token-inspector-dialog'))) closeBulkPopover();
    }
    pop._onOutside = onOutside;
  }

  let _popover: PopoverEl | null = null;
  function positionPopover(pop: PopoverEl, anchorEl: HTMLElement) {
    const r = anchorEl.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + window.scrollY + 6)}px`;
    pop.style.left = `${Math.round(Math.min(r.left + window.scrollX, window.innerWidth - 280))}px`;
    _popover = pop;
  }
  function closeBulkPopover() {
    if (_popover) {
      _popover._dispose?.();
      document.removeEventListener('pointerdown', _popover._onOutside!);
      _popover.remove();
      _popover = null;
    }
  }

  // ── Run-level print settings (delegated to pro/print-popover.ts) ───────────
  printBtn.addEventListener('click', () => printController.openPrintPopover(printBtn));

  // ── Saved sessions ───────────────────────────────────────────────────────────
  // Replace the whole grid + view state with a saved snapshot, reloading each
  // row's manifest (same rebuild path the CSV import uses).
  async function applySnapshot(data: any) {
    let kit: KitState | undefined;
    try { kit = restoreKit(data.kit); } catch { showProgress('<p role="alert">This saved kit is unsupported or damaged.</p>'); return; }
    const rows = await rowsFromSnapshot(data, { newRow });
    state.kit = kit;
    viewEl.classList.toggle('kit-hide-rows', !!kit);
    rowActions.reset();
    cellSelection.clear();
    state.rows = rows.length ? rows : blankRows();
    state.format = data.format ?? state.format;
    state.unit = data.unit ?? 'px';
    state.dpi = data.dpi ?? 300;
    // Run-level print settings. Absent (a snapshot saved before they existed) is
    // "not set" - never a fabricated default bleed.
    state.profile = data.profile ?? '';
    state.bleed = data.bleed ?? '';
    state.marks = data.marks ?? '';
    state.zipName = data.zipName ?? '';
    state.collapsed = new Set(data.collapsed ?? []);
    state.colWidths = data.colWidths ?? {};
    await tokensReady;
    state.sizeSet = sizeSets.some(set => set.id === data.sizeSet) ? data.sizeSet : '';
    const sizesSel = viewEl.querySelector<HTMLSelectElement>('#pro-sizes');
    if (sizesSel) sizesSel.value = state.sizeSet;
    formatSel.value = state.format;
    unitSel.value = state.unit;
    dpiInput.value = String(state.dpi);
    syncDpiVisibility();
    zipNameInput.value = state.zipName;
    history.clear();
    rowErrors.clear();
    filterBar.clearFilters();
    closePrintPopover();                      // its controls are stale after a load
    batchFormatPicker.refresh();

    columns = renderGrid();
    nav.focusActive();
    markClean();                              // a freshly loaded snapshot is the new baseline
  }

  let _sessPop: PopoverEl | null = null;
  function closeSessions() {
    leaveAfterSave = false;                   // abandoning the popover cancels "save & leave"
    if (_sessPop) {
      document.removeEventListener('pointerdown', _sessPop._onOutside!);
      _sessPop.remove();
      _sessPop = null;
    }
  }

  async function openSessions(anchorEl: HTMLElement) {
    closeBulkPopover();
    closeSessions();
    const pop: PopoverEl = document.createElement('div');
    pop.className = 'pro-popover pro-popover--sessions';
    document.body.appendChild(pop);
    _sessPop = pop;
    await drawSessions(pop);
    const r = anchorEl.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + window.scrollY + 6)}px`;
    pop.style.left = `${Math.round(Math.min(r.left + window.scrollX, window.innerWidth - 320))}px`;
    const onOutside = (e: PointerEvent) => { if (!pop.contains(e.target as Node)) closeSessions(); };
    pop._onOutside = onOutside;
    setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);
  }

  // (Re)render the popover body - the saved list plus the save-current control.
  async function drawSessions(pop: HTMLElement) {
    const list = await sessions.list();
    pop.innerHTML = `
      <div class="pro-popover-title">Batch sessions</div>
      ${list.length ? `<ul class="pro-sess-list">${list.map((s: any) => `
        <li class="pro-sess-item">
          <button type="button" class="pro-sess-load" data-load="${escape(s.slot)}" data-name="${escape(s.name)}" title="Load “${escape(s.name)}”">
            <span class="pro-sess-name">${escape(s.name)}</span>
            <span class="pro-sess-when">${escape(formatRelativeTime(s.updatedAt))}</span>
          </button>
          ${closeButtonHtml({ size: 'sm', danger: true, className: 'pro-sess-del', label: `Delete ${s.name}`, attrs: { 'data-del': s.slot, title: 'Delete' } })}
        </li>`).join('')}</ul>`
        : `<p class="pro-sess-empty">No saved sessions yet - save the current grid below.</p>`}
      <div class="pro-sess-save">
        <input type="text" class="pro-sess-input" placeholder="Session name" value="${escape(state.zipName.trim())}" autocomplete="off" spellcheck="false" maxlength="60">
        <button type="button" class="btn btn--primary" data-save>Save</button>
      </div>
      ${opts.folderApi ? `<div class="pro-sess-project">
        <label class="pro-sess-project-label" for="pro-sess-project-sel">Save to project</label>
        <select id="pro-sess-project-sel" data-project aria-label="Project to save this batch into"></select>
        <input type="text" class="pro-sess-newsub" data-new-subfolder placeholder="New subfolder name" autocomplete="off" maxlength="60" aria-label="New subfolder name" hidden>
        <p class="pro-sess-project-hint">You can add more later.</p>
      </div>` : ''}
      <div class="pro-sess-csv">
        <span class="pro-sess-csv-label">Offline CSV</span>
        <button type="button" class="btn" data-csv-export title="Download this batch as a CSV to edit in any spreadsheet">↓ Download</button>
        <button type="button" class="btn" data-csv-import title="Load a batch from a CSV / TSV file">↑ Upload</button>
      </div>
      ${opts.openFolderOverlay ? `<div class="pro-sess-folders">
        <button type="button" class="btn" data-folders title="Organize sessions into folders and open a folder in the grid">📁 Folders…</button>
      </div>` : ''}`;

    pop.querySelector('[data-folders]')?.addEventListener('click', openFoldersOverlay);

    // CSV download/upload (offline round-trip). The hidden file input persists
    // outside the popover so the OS dialog survives the popover closing.
    pop.querySelector('[data-csv-export]')!.addEventListener('click', exportCsv);
    pop.querySelector('[data-csv-import]')!.addEventListener('click', () => fileInput.click());

    pop.querySelectorAll<HTMLElement>('[data-load]').forEach(btn => btn.addEventListener('click', async () => {
      const data = await sessions.load(btn.dataset.load!);
      if (!data) { showProgress(`<p class="pro-progress-msg pro-log-err">That session couldn't be loaded.</p>`); return; }
      await applySnapshot(data);
      closeSessions();
      showProgress(`<p class="pro-progress-msg">Loaded session “${escape(btn.dataset.name)}”.</p>`);
    }));

    // A web delete goes to the Trash (plan 277 P3), with the Undo toast every
    // other door shows; Projects and Assets hold the Trash to restore from.
    pop.querySelectorAll<HTMLElement>('[data-del]').forEach(btn => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const [{ createTrash, trashHostOf }, { showTrashUndoToast }] = await Promise.all([
        import('../lib/trash.ts'), import('../components/trash-dialog.ts'),
      ]);
      const trash = createTrash(trashHostOf(host));
      const moved = await trash.trashSessions([btn.dataset.del!]);
      await drawSessions(pop);
      showTrashUndoToast(trash, moved, async () => { if (pop.isConnected) await drawSessions(pop); });
    }));

    // ── Project picker (only when the shell injects a folderApi) ──────────────
    // Choose where the saved batch is FILED: its origin folder by default (the
    // Projects folder Batch was opened from), any existing project, or a fresh
    // subfolder created "for the batch". Options are DOM-built (a folder name is
    // user data, never a raw-HTML sink).
    const NEW_SUB = '__new_subfolder__';
    const projectSel = pop.querySelector<HTMLSelectElement>('[data-project]');
    const newSubInput = pop.querySelector<HTMLInputElement>('[data-new-subfolder]');
    if (opts.folderApi && projectSel) {
      const mkOpt = (value: string, label: string, depth = 0): HTMLOptionElement => {
        const o = document.createElement('option');
        o.value = value;
        o.textContent = (depth ? `${'  '.repeat(depth)}↳ ` : '') + label;
        return o;
      };
      projectSel.replaceChildren(mkOpt('', 'My library'));
      void opts.folderApi.list().then(folders => {
        for (const f of folders) projectSel.appendChild(mkOpt(f.id, f.name, f.depth));
        projectSel.appendChild(mkOpt(NEW_SUB, '＋ New subfolder…'));
        // Default to the origin folder the batch was invoked from, when it still exists.
        if (opts.originFolderId && folders.some(f => f.id === opts.originFolderId)) projectSel.value = opts.originFolderId;
      }).catch(() => { /* leave the "No project" option only */ });
      projectSel.addEventListener('change', () => {
        const isNew = projectSel.value === NEW_SUB;
        if (newSubInput) { newSubInput.hidden = !isNew; if (isNew) newSubInput.focus(); }
      });
    }

    const input = pop.querySelector<HTMLInputElement>('.pro-sess-save .pro-sess-input')!;
    const doSave = async () => {
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      if (!state.rows.some(r => r.toolId || r.sourceAssetId)) {
        showProgress(`<p class="pro-progress-msg">Add a file or choose a template before saving.</p>`);
        return;
      }
      const label = await sessions.save(name, state);
      // File the saved batch into the chosen project - default its origin folder, a
      // picked one, or a freshly-created subfolder. Injected, so it degrades to the old
      // library-only save when no folderApi is present. A filing hiccup never loses the
      // save itself (the batch is already persisted), so it's logged, not thrown.
      let filedInto: string | null = null;
      if (opts.folderApi && projectSel) {
        try {
          let folderId: string | null = projectSel.value || null;
          if (folderId === NEW_SUB) {
            const sub = (newSubInput?.value || '').trim();
            folderId = sub ? (await opts.folderApi.create(sub, opts.originFolderId ?? null)).id : (opts.originFolderId ?? null);
          }
          await opts.folderApi.file(BATCH_SLOT_PREFIX + label, folderId);
          filedInto = folderId;
        } catch (err) { console.warn('Filing the batch into a project failed:', err); }
      }
      markClean();                            // saving makes the batch clean
      if (leaveAfterSave) { closeSessions(); goHome(); return; }
      await drawSessions(pop);
      pop.querySelector<HTMLElement>('.pro-sess-save .pro-sess-input')?.focus();
      showProgress(`<p class="pro-progress-msg">Saved “${escape(name)}”${filedInto ? ' to your project' : ''}.</p>`);
    };
    pop.querySelector('[data-save]')!.addEventListener('click', doSave);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });
  }

  // Open the shared folder overlay to organize sessions and open a whole folder
  // (group) into the grid - flattened, with each row's "Save as" carrying its
  // group/subgroup path. Folder *creation* is disabled here (done in the gallery);
  // /pro only browses, loads, and flattens.
  async function openFoldersOverlay() {
    if (!opts.openFolderOverlay) return;
    closeSessions();
    const [entriesRaw, sizes] = await Promise.all([
      host.state.list(),
      host.state.sizes().catch(() => ({})),
    ]);
    const entries = entriesRaw.filter(e => !isHiddenSlot(e.slot));
    const nameById = new Map(((window as WindowWithIndex).__toolIndex?.tools ?? []).map(t => [t.id, t.name]));
    opts.openFolderOverlay(host, {
      context: 'pro',
      sessionEntries: entries,
      sessionSizes: sizes,
      nameById,
      showCreateFolder: false,        // groups are created in the gallery
      allowBatchExport: false,        // exporting from inside the grid is redundant
      onResume: async (entry: any) => {
        const data = await sessions.load(entry.slot);   // null unless a batch slot
        if (data) await applySnapshot(data);
        else window.location.hash = `#/tool/${entry.toolId}?slot=${encodeURIComponent(entry.slot)}`;
      },
      onOpenGroup: async (folder: any) => {
        // Flatten every subgroup's rows into the grid; each row's filename already
        // carries its "group/subgroup/stem" path (set by rowsForFolder).
        const rows = await rowsForFolder(host, folder);
        if (!rows.length) { showProgress(`<p class="pro-progress-msg">That folder has no renderable rows.</p>`); return; }
        await applySnapshot({ rows, zipName: folder.name });
        showProgress(`<p class="pro-progress-msg">Opened folder “${escape(folder.name)}” - ${rows.length} row${rows.length === 1 ? '' : 's'} flattened into the grid.</p>`);
      },
    });
  }

  // ── Toolbar ─────────────────────────────────────────────────────────────────
  formatSel.addEventListener('change', (e) => { state.format = (e.target as HTMLSelectElement).value; syncPrintButton(); });
  zipNameInput.addEventListener('input', (e) => { state.zipName = (e.target as HTMLInputElement).value; });

  // The toolbar unit/DPI are the DEFAULTS every row inherits (row.unit/row.dpi
  // override per row, like the global vs per-row format). Changing a default
  // moves the rows still inheriting it; rows you've explicitly overridden keep
  // their unit (an explicit choice sticks). Re-render so effective units update.
  unitSel.addEventListener('change', (e) => {
    state.unit = (e.target as HTMLSelectElement).value;
    syncDpiVisibility();
    columns = renderGrid();
  });
  dpiInput.addEventListener('input', (e) => {
    const n = parseInt((e.target as HTMLInputElement).value, 10);
    if (n > 0) state.dpi = n; // the default; rows without a per-row DPI inherit it
  });
  function addRows(n: number, inheritLast = false): GridRow[] {
    if (state.running) return [];
    recordHistory();
    let templateSource: GridRow | null = null;
    if (inheritLast) {
      for (const r of state.rows) if (r.toolId) templateSource = r;
    }
    const added = Array.from({ length: n }, () => {
      const fresh = newRow();
      if (templateSource) cloneAnchorTemplateOntoBlankRow(fresh, templateSource);
      return fresh;
    });
    state.rows.push(...added);
    if (added[0]) rowActions.reveal(added[0].uid);
    columns = renderGrid();
    return added;
  }

  function fillEmptyFromLast() {
    let source: GridRow | null = null;
    for (const r of state.rows) if (r.toolId) source = r; // last filled row wins
    if (!source) return;
    recordHistory();
    let filled = 0;
    for (const row of rowActions.scope()) {
      if (row.toolId) continue;
      row.toolId = source.toolId;
      row.manifest = source.manifest;
      row.artifactDigest = source.artifactDigest;
      row.profile = source.profile; row.bleed = source.bleed; row.marks = source.marks;
      row.values = structuredClone(source.values ?? {});
      row.format = source.format;
      row.outWidth = source.outWidth;
      row.outHeight = source.outHeight;
      row.unit = source.unit;
      row.dpi = source.dpi;
      filled++;
    }
    if (filled) columns = renderGrid();
  }

  // Add one row and drop into its template search, ready to type a tool name.
  function addRowAndPick() {
    const [row] = addRows(1);
    if (!row) return;
    const td = gridHost.querySelector<HTMLElement>(`td[data-row="${row.uid}"][data-col="__template"]`);
    if (td) { td.focus(); openTemplatePicker(td, row); }
  }

  const detachShortcuts = mountBatchKeyboardShortcuts<GridRow>({
    viewEl,
    gridHost,
    state,
    history,
    filterBar,
    selectedRowIds: rowActions.selection.ids,
    getCellRectangle: () => cellSelection.rectangle(),
    getActiveCell: () => nav.getActive(),
    getOrderedVisibleUids: () => {
      const fv = getFilteredEntries();
      return fv.isFiltered ? fv.matched.map(e => e.row.uid) : state.rows.map(r => r.uid);
    },
    makeRow: newRow,
    revealRow: uid => rowActions.reveal(uid),
    addRowAndPick,
    onChanged: () => { columns = renderGrid(); },
    srAnnounce: msg => srAnnounce(msg),
  });

  renderBtn.addEventListener('click', () => { runBatchFlow().catch(err => reportFatal(err)); });

  // Send every filled row to Print Sheet as a LIVE tool link - no render is baked here.
  // Each cell holds the row's canonical embed URL (the same serializeUrlState → buildEmbedUrl
  // recipe openPreview uses for its deep link), which print-sheet re-renders through
  // host.compose.renderUrl on every mount, so the sheet follows later edits. The seed is
  // handed straight to print-sheet's mount (setPendingToolSeed → the tool view's seededDirect
  // path), so N links never have to fit in a URL. `once` lays each row out a single time and
  // paginates; row order is the drop-in order.
  const toSheetBtn = viewEl.querySelector<HTMLButtonElement>('#pro-tosheet')!;
  toSheetBtn.addEventListener('click', () => {
    const cells: { art: { id: string } }[] = [];
    const rows = rowActions.scope();
    if (rows.some(row => Object.values(row.values).some(hasBatchFile))) {
      announce(t('Export file-backed rows as images before placing them in Print Sheet.'));
      return;
    }
    for (const row of rows) {
      if (!row.toolId || !row.manifest) continue;
      // A Design row draws with its named field values written into its layers.
      const values = rowRenderValues(row);
      const model = (row.manifest.inputs ?? []).map((i: any) => ({ ...i, value: values[i.id] ?? i.default }));
      // keepUserIds: a same-device embed identity (see picker.ts embedSession). The row's
      // theme choices (`__tokenSelection` among its values) ride in the link, so its cell
      // draws in the look the row renders in.
      const url = printSheetCellUrl(row.manifest, model, { keepUserIds: true, tokenSelection: savedTokenSelection(row.values.__tokenSelection) });
      // The cell's artwork must be a REF OBJECT ({id}), not a bare string - the runtime's
      // assetRefId reads .id off an object and ignores bare strings, so a bare URL renders
      // an empty grid. The id is the canonical embed URL; resolveAssetRefs re-renders it.
      if (url) cells.push({ art: { id: url } });
    }
    if (!cells.length) { announce(t('Add a tool to a row first, then send the batch to a print sheet.')); return; }
    setPendingToolSeed('print-sheet', { cells, fill: 'once' });
    navigateTo('#/tool/print-sheet');
  });
  viewEl.querySelector('#pro-sessions')!.addEventListener('click', (e) => { openSessions(e.currentTarget as HTMLElement).catch(err => reportFatal(err)); });

  const detachHamburger = wireHamburgerToolbar(viewEl);

  // CSV actions are also available in Sessions. The stable file input survives
  // the dialog closing; import offers append or replace after parsing succeeds.
  const fileInput = viewEl.querySelector<HTMLInputElement>('#pro-csv-file')!;
  viewEl.querySelector('[data-add-blank]')!.addEventListener('click', () => addRows(10));
  const moreActions = viewEl.querySelector<HTMLElement>('#pro-more-actions')!;
  const unwireSetups = wireSetups(
    viewEl,
    moreActions,
    host,
    state,
    rowActions.scope,
    recordHistory,
    () => { columns = renderGrid(); },
    () => state.running || !!state.kit,
    undefined,
    (setup, manifest) => {
      const requiredConstraints = [];
      const lockedFieldIds = new Set<string>();
      for (const row of state.rows) {
        if (row.toolId !== setup.toolId) continue;
        const found = extractRowRequiredProtections(row.values, undefined, manifest);
        requiredConstraints.push(...found.requiredConstraints);
        for (const id of found.lockedFieldIds ?? []) lockedFieldIds.add(id);
      }
      return {
        requiredConstraints,
        ...(lockedFieldIds.size ? { lockedFieldIds: [...lockedFieldIds] } : {}),
      };
    },
  );
  for (const panel of [moreActions, viewEl.querySelector<HTMLElement>('[data-selected-actions]')!]) {
    const place = (): void => {
      const trigger = panel.isConnected ? viewEl.querySelector(`[popovertarget="${panel.id}"]`) : null;
      if (!trigger) { window.removeEventListener('resize', place); return; }
      const anchor = trigger.getBoundingClientRect();
      const top = Math.min(anchor.bottom + 4, Math.max(8, innerHeight - 200));
      panel.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - 210))}px`;
      panel.style.top = `${top}px`;
      panel.style.maxHeight = `${innerHeight - top - 8}px`;
    };
    panel.addEventListener('beforetoggle', event => {
      window.removeEventListener('resize', place);
      if ((event as ToggleEvent).newState !== 'open') return;
      place();
      window.addEventListener('resize', place);
    });
  }
  moreActions.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('button') && !event.target.closest('[data-pro-zoom]')) moreActions.hidePopover();
  });
  viewEl.querySelector('[data-toolbar-add]')!.addEventListener('click', addRowAndPick);
  viewEl.querySelector('[data-toolbar-add-many]')?.addEventListener('click', (e) => {
    const count = Number((e.currentTarget as HTMLElement).dataset.toolbarAddMany) || 10;
    addRows(count, true);
  });
  viewEl.querySelector('[data-import-csv]')!.addEventListener('click', () => fileInput.click());
  viewEl.querySelector('[data-export-csv]')!.addEventListener('click', exportCsv);
  fileInput.addEventListener('change', () => {
    importCsvFile(fileInput.files?.[0]).then(() => closeSessions()).catch(err => reportFatal(err)).finally(() => { fileInput.value = ''; });
  });

  function jumpToSourceRow(sourceRowNumber1Based: number): void {
    const targetRow = state.rows[sourceRowNumber1Based - 1];
    if (!targetRow) return;
    factoryLenses?.setLens('sheet');
    filterBar.clearFilters();
    rowActions.reveal(targetRow.uid);
    columns = renderGrid();
    const tr = gridHost.querySelector<HTMLElement>(`tbody tr[data-row="${CSS.escape(targetRow.uid)}"]`);
    tr?.scrollIntoView({ block: 'nearest' });
    const firstTd = tr?.querySelector<HTMLElement>('td[data-col]');
    firstTd?.focus();
  }

  progressEl.addEventListener('click', (e) => {
    const jump = (e.target as HTMLElement).closest<HTMLElement>('[data-jump-row]');
    if (!jump) return;
    const rowNum = Number(jump.dataset.jumpRow);
    if (Number.isFinite(rowNum) && rowNum >= 1) jumpToSourceRow(rowNum);
  });

  // ── Preview, CSV, paste ─────────────────────────────────────────────────────
  let closePreview: (() => void) | undefined;
  function openPreview(uid: string, row = rowByUid(uid), position?: number) {
    if (!row?.manifest) return;
    const title = previewTitle(row.manifest.name, row.uid, state.rows, position);
    if (!title) return;
    const route = rowPreviewRoute({ ...row, values: rowRenderValues(row) }, row.manifest, state);
    closePreview?.();
    const image = Object.values(row.values).some(hasBatchFile)
      ? async (signal: AbortSignal) => (await renderRowToBlob(row, host, { format: 'png', width: row.outWidth, height: row.outHeight, unit: row.unit && isUnit(row.unit) ? row.unit : undefined, signal })).blob
      : undefined;
    closePreview = openRowPreview(route, title, () => { closePreview = undefined; }, image);
  }

  function exportCsv() {
    const usable = rowActions.scope().filter(r => r.toolId && r.manifest);
    if (!usable.length) { showProgress(`<p class="pro-progress-msg">Pick at least one template before exporting.</p>`); return; }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    void saveBlob(new Blob([batchToCsv(rowActions.scope(), { unit: state.unit, dpi: state.dpi })], { type: 'text/csv' }), `lolly-batch-${stamp}.csv`);
  }

  /** Translate: copies of the chosen rows in other languages (plan 439). */
  async function translateRows(rows: GridRow[]): Promise<void> {
    const names = (await loadVoiceChecker(host))?.names ?? [];
    const chosen = rows.filter(row => rowTranslation(row));
    openTranslateDialog<GridRow>({
      rows, names, newUid: () => newRow().uid,
      add: (copies) => {
        recordHistory();
        state.rows = state.rows.flatMap(row => [row, ...copies.filter(copy => copy.after === row.uid).map(copy => copy.row)]);
        rowActions.selection.clear();
        for (const { row } of copies) rowActions.selection.ids.add(row.uid);
        filterBar.clearFilters();
        if (copies[0]) rowActions.reveal(copies[0].row.uid);
        columns = renderGrid();
        rowActions.sync();
        srAnnounce(tRaw('Added {n} rows', { n: copies.length }));
      },
      ...(chosen.length ? { saveSheet: () => {
        const sheet = translatorSheet(chosen);
        markSent(chosen);
        void saveBlob(new Blob(['\ufeff', sheet], { type: 'text/csv' }), 'lolly-translations.csv');
      } } : {}),
      ...(state.rows.some(row => rowTranslation(row)) ? {
        loadSheet: () => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = '.csv,.tsv,.txt,text/csv';
          input.addEventListener('change', () => { void importTranslations(input.files?.[0]).catch(reportFatal); });
          input.click();
        },
      } : {}),
    });
  }

  async function importTranslations(file: File | undefined): Promise<void> {
    if (!file) return;
    const text = await file.text();
    const result = readTranslatorSheet(text, state.rows, recordHistory);
    columns = renderGrid();
    const parts = result === null ? [t('This file has no translations for this batch.')] : [
      tRaw('Translations added: {n}', { n: result.updated }),
      ...(result.changedSource ? [tRaw('Left out because the source text changed: {n}', { n: result.changedSource })] : []),
      ...(result.changedHere ? [tRaw('Left out because the text was edited here: {n}', { n: result.changedHere })] : []),
      ...(result.unknown ? [tRaw('Left out because the line does not match a row: {n}', { n: result.unknown })] : []),
    ];
    showProgress(parts.map(part => `<p class="pro-progress-msg">${escape(part)}</p>`).join(''));
  }

  /** Is there anything here to keep? A row can hold a source file before it has a template. */
  const hasRows = (): boolean => state.rows.some(row => row.toolId || row.sourceAssetId);

  /** Rows made elsewhere (a file, a recording) join the batch or take its place, as one undoable step. */
  function takeRows(rows: GridRow[], append: boolean) {
    recordHistory();
    rowErrors.clear();
    filterBar.clearFilters();
    rowActions.reset();
    cellSelection.clear();
    if (append) state.rows.push(...rows);
    else { state.rows = rows; state.kit = undefined; viewEl.classList.remove('kit-hide-rows'); }
    state.collapsed = new Set(['__width', '__height', '__unit', '__dpi']);
    for (const [index, col] of deriveColumns(state.rows).entries()) {
      if (index >= 3 && !state.rows.some(row => Object.hasOwn(row.values, col.key))) state.collapsed.add(col.key);
    }
    if (rows[0]) rowActions.reveal(rows[0].uid);
    columns = renderGrid();
    nav.focusActive();
  }

  async function importCsvFile(file: File | undefined) {
    if (!file) return;
    let text;
    try { text = await file.text(); }
    catch { showProgress(`<p class="pro-progress-msg pro-log-err">Couldn't read that file.</p>`); return; }
    await tokensReady;
    // A file with no tool column fills the grid's one template with named fields, one row
    // a line, as `lolly batch --document` reads it (plan 377). In a file of several tools,
    // a `design` row that gives a template's named fields fills that template.
    const { rows, errors } = await csvToBatch(text, { getTool, makeRow: newRow, template: documentTemplate(state.rows), templates: fieldTemplates(state.rows), themeChoice: themeChoiceOf(tokenDoc) });
    if (!rows.length) {
      showProgress(`<p class="pro-progress-msg pro-log-err">${escape(errors[0] || 'No rows found in the file.')}</p>`);
      return;
    }
    const mode = hasRows() ? await choiceDialog({
      title: t('Import CSV'), message: tRaw('This file contains {n} rows. Add them to this batch or replace the current rows?', { n: rows.length }),
      choices: [{ id: 'append', label: t('Add rows'), primary: true }, { id: 'replace', label: t('Replace batch') }],
    }) : 'replace';
    if (!mode) return;
    takeRows(rows, mode === 'append');
    const ok = rows.filter((r: any) => r.toolId).length;
    showProgress(`<p class="pro-progress-msg">Loaded ${ok} row${ok === 1 ? '' : 's'} from CSV.${
      errors.length ? ` <span class="pro-log-err">${errors.length} issue${errors.length === 1 ? '' : 's'}.</span>` : ''
    }</p>${errors.length ? `<ol class="pro-log">${errors.map((e: any) => `<li class="pro-log-err">${escape(e)}</li>`).join('')}</ol>` : ''}`);
  }

  // ── Batch run + delivery ────────────────────────────────────────────────────
  const runBatchFlow = singleRun(async (correction?: string, onCorrected?: () => void) => {
    const account = currentAccountScopeKey();
    const permitted = () => account === currentAccountScopeKey();
    if (state.running || kitPanel?.isBusy()) return;
    const kitErrors = await kitPanel?.validate() ?? [];
    if (kitErrors.length) { showProgress(`<p role="alert">${kitErrors.map(escape).join(' ')}</p>`); return; }
    // An overlay retry can still own this panel. Other views have their own
    // panels and share the heavy queue, so they need no global refusal.
    if (batchMountBusy(progressEl)) { activityEl.open = true; return; }
    closeBulkPopover();

    const sourcePositions = new Map(state.rows.map((row, index) => [row.uid, index]));
    // With a size set chosen, every row is drawn at each of its sizes (plan 377), and each
    // copy keeps the grid's row number.
    const sizes = state.sizeSet ? sizeSets.find(set => set.id === state.sizeSet)?.sizes ?? [] : [];
    const scoped = structuredClone(correction ? state.rows : rowActions.scope());
    const candidates = productionRows(sizes.length ? rowsAtSizes(scoped, sizes) : scoped, correction);
    if (correction && !candidates.length) throw new Error(t('The original row or size is no longer in this sheet.'));
    if (sizes.length) for (const row of scoped) for (const size of sizes) sourcePositions.set(`${row.uid}#${size.id}`, sourcePositions.get(row.uid)!);
    const runSettings = { format: state.format, unit: state.unit, dpi: state.dpi,
      profile: state.profile || undefined, bleed: state.bleed || undefined, marks: state.marks || undefined };
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const zipBase = (state.zipName.trim().replace(/\.zip$/i, '') || `lolly-batch-${stamp}`) + (correction ? '-corrected-' + stamp : '');
    const runRows = await review(candidates, runSettings, host, zipBase + '.zip',
      uid => openPreview(uid, candidates.find(row => row.uid === uid), sourcePositions.get(uid)),
      uid => jumpToSourceRow((sourcePositions.get(uid) ?? 0) + 1), () => renderBtn.isConnected && permitted(), !!correction);
    if (!runRows.length || !permitted()) return;
    const { check, runFindings } = await createBatchRowCheck(runRows, host, runSettings);
    const plan = await planBatch<Finding>(runRows, { check: (row, index, ctx) => check(row, index, { ...ctx, srcIndex: sourcePositions.get(row.uid!)! }) });
    const { renderable, skipped, findings } = plan;
    const srcIndex = plan.srcIndex.map(index => sourcePositions.get(runRows[index]!.uid)!);
    for (const entry of skipped) entry.srcIndex = sourcePositions.get(runRows[entry.srcIndex]!.uid)!;
    if (renderable.length === 0) {
      showProgress(`<p class="pro-progress-msg">Nothing to render - pick at least one exportable template.</p>`);
      return;
    }
    // A bad field value, a file name two rows share, a missing page or a size a row cannot
    // be drawn at stops the run before the first file, with every such row listed.
    const problems = blockingProblems(plan);
    if (problems.length) {
      rowErrors.clear();
      const itemsHtml = problems.map((p) => {
        const m = /^row\s+(\d+)\b/i.exec(p);
        const rowNum = m ? Number(m[1]) : 0;
        if (rowNum >= 1 && state.rows[rowNum - 1]) rowErrors.set(state.rows[rowNum - 1]!.uid, p);
        if (rowNum >= 1) {
          const rest = p.slice(m![0].length);
          return `<li class="pro-log-err"><button type="button" class="pro-log-jump" data-jump-row="${rowNum}">${escape(m![0])}</button>${escape(rest)}</li>`;
        }
        return `<li class="pro-log-err">${escape(p)}</li>`;
      }).join('');
      columns = renderGrid();
      showProgress(`<p class="pro-progress-msg pro-log-err">${escape(t('Fix these rows before rendering.'))}</p><ol class="pro-log">${itemsHtml}</ol>`);
      return;
    }
    rowErrors.clear();

    if (renderable.length > 1 && !await (await import('./readiness.ts')).reviewRows(plan, state.rows, state.dpi,
      recordHistory, () => { columns = renderGrid(); void runBatchFlow().catch(reportFatal); }, !sizes.length)) return;

    // Ask before committing to the render (a batch can be large) and always offer the
    // whole-download lock + optional AES-256 password - it protects EVERY member (incl.
    // image-only batches) and R6-locks any PDFs inside. Blank password = no lock; cancel aborts.
    // When every row resolves to PDF, also offer the single-document delivery
    // (plans/140 S5) - one merged PDF, one row's pages after another.
    const allPdf = renderable.length > 1 &&
      renderable.every(r => { const f = (r as { format?: string }).format || runSettings.format; return f === 'pdf' || f === 'pdf-cmyk'; });
    const { ok, strongPassword, zipLock, combinePdf, schedule } = await askExportLock(`${renderable.length} file${renderable.length === 1 ? '' : 's'}`, true, { offerCombine: allPdf, downloadName: zipBase, selection: renderable.map(row => row.filename || row.toolId) });
    if (!ok || !permitted() || !renderBtn.isConnected) return;

    // Author details ride into the zip manifest only when the user has opted in
    // (Profile → "Use my details"); otherwise the [ Author Information ] block is
    // dropped. The CSV is the exact settings that produced these files - 
    // re-importable to reproduce or tweak the run (Sessions ▸ Upload CSV).
    const profile = await host.profile?.get?.().catch(() => null);
    const author = profile?.useDetails ? profile : null;
    const csv = batchToCsv(renderable as unknown as Parameters<typeof batchToCsv>[0], runSettings);

    // The run is a WP-F background job (lib/batch-job.ts): it survives navigating away
    // from the grid, the global toast owns its progress and cancel, and the run lock it
    // holds is released by the JOB ending - not by this view's `_cleanup`, which used to
    // leave the lock stuck on and refuse every later run with no way to clear it.
    if (!permitted() || !renderBtn.isConnected) return;
    const capture = { revision: crypto.randomUUID(), settings: runSettings, destination: zipBase + (combinePdf ? '.pdf' : '.zip') };
    startBatchExport(tRaw('Rendering {n} files', { n: renderable.length }), async (job) => {
      // The coordinator owns this panel. Only its rows and packaging use the heavy slot.
      activityEl.open = true;
      state.running = true;
      state.cancelRequested = false;
      renderGrid();
      try {
        const result = await runBatchWithProgress(host, renderable, {
          job, capture, schedule, permitted,
          corrected: async (uid, replaced) => {
            if (!renderBtn.isConnected) throw new Error(t('Open the sheet and select the corrected row.'));
            await runBatchFlow(uid, replaced);
          },
          mount: progressEl,
          ...runSettings,
          zipBaseName: zipBase,
          srcIndex,
          // Per-row preflight findings, keyed by queue position. Skipped rows have no
          // queue position, so theirs travel by identity in `skippedFindings`, and the
          // run-invariant ones ride `runFindings` - three channels, none of them able to
          // stand in for another.
          notes: notesFromFindings(findings, renderable.length),
          skippedFindings: skippedFindings(plan),
          runFindings,
          author,
          csv,
          skipped,
          // Re-enable the grid as soon as the renders finish, before the zip builds.
          onRendered: () => { state.running = false; renderGrid(); },
          onBatchRendered: opts.onBatchRendered,
          onJumpToRow: jumpToSourceRow,
          announce: srAnnounce,
          strongPassword, zipLock, combinePdf,
        });
        if (!result.cancelled && result.results[0]?.ok) onCorrected?.();
        return result;
      } catch (err) {
        // The grid's own recovery still runs (clear `running`, say what happened in the
        // docked panel); rethrowing hands the SAME failure to the job, which is the only
        // surface left once this view is gone.
        reportFatal(err);
        throw err;
      }
    }, { coordinator: true, capture });
  });

  function showProgress(html: string) { activityEl.open = true; progressEl.hidden = false; progressEl.innerHTML = html; }

  const srAnnounce = createSrAnnouncer(viewEl);
  function reportFatal(err: any) {
    state.running = false;
    renderGrid();
    showProgress(`<p class="pro-progress-msg pro-log-err">Batch failed: ${escape(String(err.message ?? err))}</p>`);
  }

  // ── Cleanup (called by the router on navigation away) ───────────────────────
  mountRecording(viewEl, host, { newRow, loadManifest: async (id) => (await getTool(id)).manifest, open: () => renderBtn.isConnected, add: (rows) => takeRows(rows, hasRows()) });
  kitPanel = mountKitPanel(viewEl, host, state, { availableTools: ctx.toolById, newRow, changed: () => { zipNameInput.value = state.zipName; columns = renderGrid(); }, save: () => sessionsBtn.click() });
  factoryLenses = mountFactoryLenses(viewEl, host, state, {
    selection: { ids: rowActions.selection.ids, sync: rowActions.sync },
    newRow,
    loadManifest: async (id) => (await getTool(id).catch(() => null))?.manifest ?? null,
    getSizeSets: () => sizeSets,
    onRowsReplaced: () => { zipNameInput.value = state.zipName; columns = renderGrid(); },
    beforeMutate: recordHistory,
    onFocusRow: (uid) => { filterBar.clearFilters(); rowActions.reveal(uid); columns = renderGrid(); gridHost.querySelector<HTMLElement>(`tr[data-row="${CSS.escape(uid)}"] td[tabindex]`)?.focus(); },
    onStatusMessage: (msg, isError) => showProgress(`<p class="pro-progress-msg${isError ? ' pro-log-err' : ''}">${escape(msg)}</p>`),
    renderRowForPublish: async (uid) => {
      const row = rowByUid(uid);
      return row?.toolId ? renderRowBytesForPublish(row, host, state) : null;
    },
  });
  (viewEl as HTMLElement & { _cleanup?: () => void })._cleanup = () => { closePreview?.(); unwireSetups(); unwireHelpTips(viewEl); detachShortcuts(); detachHamburger(); filterBar.dispose(); factoryLenses?.dispose(); kitPanel?.dispose(); detachHeaderExtras(); detachLangMenu(); closeBulkPopover(); closeSessions(); closePrintPopover(); closeTemplatePicker(); closeBlocksPanel(); rowActions.destroy(); cellSelection.destroy(); batchFormatPicker.destroy(); nav.destroy(); detachResize(); detachReorder(); detachScrub(); zoomCtl.destroy(); };

  // Deep link, in precedence order:
  //  · a Projects "Edit as sheet" selection (#/pro?s=slot,slot…) → one row per
  //    selected item, opened verbatim (rowsFromRefs keeps non-tool items as
  //    tool-less rows);
  //  · a saved batch session (#/pro?session=…), e.g. resuming from the gallery's
  //    Saved-sessions list;
  //  · a "Bulk from rows" tool (#/batch?tool=<id>), which ADDS to either of the
  //    above rather than replacing it (see below);
  //  · otherwise drop straight into the first (blank) row's template search, ready
  //    to type - now that the grid's click + focusin handlers are wired.
  if (opts.seedRefs?.length) {
    const rows = await rowsFromRefs(host, opts.seedRefs);
    if (rows.length) {
      await applySnapshot({ rows });
      if (state.rows.every(row => row.sourceSlot)) for (const row of state.rows) rowActions.selection.ids.add(row.uid);
      rowActions.sync();
      showProgress(`<p class="pro-progress-msg">Opened ${rows.length} row${rows.length === 1 ? '' : 's'} from your selection.</p>`);
    } else {
      showProgress(`<p class="pro-progress-msg pro-log-err">Nothing to open as a sheet from that selection.</p>`);
    }
  } else if (opts.sessionSlot) {
    const data = await sessions.load(opts.sessionSlot);
    if (data) await applySnapshot(data);
    else showProgress(`<p class="pro-progress-msg pro-log-err">That batch session could not be found.</p>`);
  }
  // …and last, a "Bulk from rows" deep link (#/batch?tool=<id>). It fills the first
  // EMPTY row - appending one when the grid above already used them all - so it adds
  // a template to whatever the two branches opened rather than replacing it. An
  // unknown id (a hand-typed link, or a tool this shell can't run) seeds nothing and
  // falls back to the template search.
  const seededTool = opts.seedToolId ? await seedTool(opts.seedToolId) : false;
  if (!opts.seedToolId) consumeBatchSeed('', { hash: '' });
  if (!seededTool && !opts.seedRefs?.length && !opts.sessionSlot) focusFirstTemplateCell();
  history.clear();

  // Capture the initial grid as the clean baseline for the unsaved-changes guard
  // (covers blank start, a found deep-linked session, and the not-found case).
  markClean();

  async function seedTool(id: string): Promise<boolean> {
    const tool = ctx.toolById.get(id);
    if (!tool) return false;
    let row = state.rows.find(r => !r.toolId && !r.sourceAssetId);
    if (!row) { row = newRow(); state.rows.push(row); columns = renderGrid(); }
    await selectTemplate(row.uid, tool.name);
    const pendingSeed = row.toolId ? consumeBatchSeed(id, { hash: location.hash }) : null;
    if (pendingSeed && applyBatchSeedToRow(row, pendingSeed, state.collapsed, state)) columns = renderGrid();
    return !!row.toolId;
  }

  function focusFirstTemplateCell() {
    const td = gridHost.querySelector<HTMLElement>('td[data-col="__template"]');
    const row = td && rowByUid(td.dataset.row);
    if (!td || !row || row.toolId) return;
    td.focus();
  }
}
