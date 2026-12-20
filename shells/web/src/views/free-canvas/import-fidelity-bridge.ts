// SPDX-License-Identifier: MPL-2.0
/**
 * Connects Design canvas imports to the Plan 429 import fidelity report and
 * repair drawer, keeping straightforward imports quiet and wiring live-box
 * font substitution with history sync, honest source retention, multi-page
 * locator scoping, office analysis failure reporting, and live visual comparison.
 */
import type { LayoutFinding, XmlParser } from '@lolly/engine';
import { getDesignImportReport } from '../../lib/design-import-report.ts';
import { unzipAsync } from '../../lib/zip.ts';
import {
  analyzeDocxOfficeImport,
  analyzePptxOfficeImport,
  analyzeSvgDesignImport,
  applyFontSubstitution,
  buildDesignImportFidelityReport,
  buildStandardActions,
  createFontSubstitutionSession,
  createIndexedDbSourceStore,
  createMemorySourceStore,
  defaultRetentionState,
  detectImportFormat,
  inspectUntrustedSvgMarkup,
  previewFontSubstitution,
  reconcileFontSessionWithLiveBoxes,
  retainImportSource,
  retrieveOriginalSource,
  saveImportFidelitySessionBinding,
  undoToInitialImport,
  type EditableDesignBox,
  type ExternalReferenceRecord,
  type ImportFidelityFinding,
  type ImportFidelityReport,
  type SessionFidelityStore,
  type SourceByteStore,
} from '../../lib/import-fidelity.ts';
import { mountImportFidelityPanel, type ImportFidelityPanelHandle } from '../import-fidelity-panel.ts';
import type { Box } from '../free-canvas-math.ts';
import type { FcCtx } from './context.ts';

// Aligned with views/design-import.ts so large decks do not fail inspection early.
const MAX_ZIP_ENTRY_BYTES = 128 * 1024 * 1024;
const MAX_ZIP_TOTAL_BYTES = 512 * 1024 * 1024;
const SVG_NS = 'http://www.w3.org/2000/svg';

interface ActiveBridgeState {
  panel: ImportFidelityPanelHandle;
  cleanup: () => void;
}

const activeBridges = new WeakMap<FcCtx, ActiveBridgeState>();

export function disposeImportFidelity(fc: FcCtx): void {
  const existing = activeBridges.get(fc);
  if (existing) {
    existing.panel.dispose();
    existing.cleanup();
    activeBridges.delete(fc);
  }
}

interface PageMeta {
  pageIndex: number;
  pageLabel: string;
  frameId: string;
}

function boxIdOf(fc: FcCtx, box: Box, index: number): string {
  if (typeof fc.select?.idOf === 'function') return fc.select.idOf(box, index);
  const raw = box[fc.cfg.idField];
  return typeof raw === 'string' ? raw : '';
}

function resolvePageMap(fc: FcCtx, boxes: readonly Box[]): Map<string, PageMeta> {
  const map = new Map<string, PageMeta>();
  const frameKind = fc.frameCfg?.frameKind;
  if (!frameKind) return map;
  const kindField = fc.cfg.kindField;
  const orderField = fc.frameCfg?.orderField || 'order';
  const nameField = fc.nameField || 'name';

  const frames: Array<{ id: string; label: string; order: number; seq: number }> = [];
  boxes.forEach((box, index) => {
    if (String(box[kindField] ?? '') !== frameKind) return;
    const id = boxIdOf(fc, box, index) || `frame-${frames.length + 1}`;
    const rawOrder = Number(box[orderField]);
    const order = Number.isFinite(rawOrder) ? rawOrder : frames.length;
    const rawLabel = box[nameField];
    const label = typeof rawLabel === 'string' && rawLabel.trim() ? rawLabel.trim() : `Page ${frames.length + 1}`;
    frames.push({ id, label, order, seq: frames.length });
  });
  frames.sort((a, b) => a.order - b.order || a.seq - b.seq);
  frames.forEach((frame, pageIndex) => {
    map.set(frame.id, { pageIndex, pageLabel: frame.label, frameId: frame.id });
  });
  return map;
}

function toEditableBoxes(fc: FcCtx, boxes: readonly Box[]): EditableDesignBox[] {
  const idField = fc.cfg.idField;
  const kindField = fc.cfg.kindField;
  const frameField = fc.frameCfg?.frameField || 'frame';
  const pageByFrameId = resolvePageMap(fc, boxes);

  return boxes.map((box, index) => {
    const id = boxIdOf(fc, box, index) || `box-${index + 1}`;
    const rawKind = box[kindField];
    const ownFrame = pageByFrameId.get(id);
    const parentFrameId = typeof box[frameField] === 'string' ? String(box[frameField]) : '';
    const pageMeta = ownFrame ?? (parentFrameId ? pageByFrameId.get(parentFrameId) : undefined);

    const next: EditableDesignBox = {
      ...box,
      id,
      ...(typeof rawKind === 'string' ? { kind: rawKind } : {}),
      ...(pageMeta
        ? { pageIndex: pageMeta.pageIndex, pageLabel: pageMeta.pageLabel, frameId: pageMeta.frameId }
        : {}),
    };
    if (typeof box[idField] !== 'string' || !box[idField]) {
      next[idField] = id;
    }
    return next;
  });
}

function mapFindingToLiveBoxId(
  finding: ImportFidelityFinding,
  boxes: readonly EditableDesignBox[],
): string | undefined {
  const hasMultiPage = boxes.some((b) => typeof b.pageIndex === 'number' && b.pageIndex > 0);
  const pageScoped = hasMultiPage
    ? boxes.filter((b) => b.pageIndex === finding.locator.pageIndex)
    : boxes;
  const pool = pageScoped.length > 0 ? pageScoped : hasMultiPage ? [] : boxes;

  const targetId = finding.locator.objectId;
  if (targetId && pool.some((b) => b.id === targetId)) return targetId;

  const candidates = [finding.locator.sourceNodeId, finding.locator.objectName]
    .map((s) => (s ?? '').trim())
    .filter(Boolean);
  for (const name of candidates) {
    const byName = pool.find((b) => b.name === name || b.id === name);
    if (byName) return byName.id;
  }
  if (finding.sourceFont) {
    const lower = finding.sourceFont.trim().toLowerCase();
    const byFont = pool.find(
      (b) =>
        (b.kind === 'text' || typeof b.text === 'string') &&
        (String(b.sourceFont ?? '').trim().toLowerCase() === lower ||
          String(b.font ?? '').trim().toLowerCase() === lower),
    );
    if (byFont) return byFont.id;
  }
  return undefined;
}

function analysisIncompleteFinding(
  fileName: string,
  detail: string,
  byteLength: number,
): ImportFidelityFinding {
  const retention = defaultRetentionState(byteLength);
  return {
    id: 'finding:analysis-incomplete',
    phase: 'import',
    status: 'approximated',
    severity: 'warning',
    code: 'analysis-incomplete',
    reason: `Could not complete automated fidelity inspection for "${fileName}" (${detail}). Compare the imported result with the original file before sharing.`,
    locator: {
      id: 'file:analysis',
      pageIndex: 0,
      pageLabel: 'Document',
      objectName: fileName,
    },
    affectedCapabilities: ['fidelity-analysis'],
    recoverability: 'appearance-only',
    actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
  };
}

async function analyzeSourceBytes(
  fileName: string,
  mediaType: string,
  bytes: Uint8Array,
  knownFamilies: readonly string[],
): Promise<{ findings: ImportFidelityFinding[]; externalReferences: ExternalReferenceRecord[] }> {
  const format = detectImportFormat(fileName, mediaType);
  if (format === 'svg') {
    const text = new TextDecoder('utf-8').decode(bytes);
    const analyzed = analyzeSvgDesignImport(text, {
      fileName,
      byteLength: bytes.byteLength,
      knownFamilies,
    });
    return { findings: analyzed.findings, externalReferences: analyzed.externalReferences };
  }
  if (format === 'pptx' || format === 'docx') {
    if (typeof DOMParser === 'undefined') {
      return {
        findings: [analysisIncompleteFinding(fileName, 'XML parser is unavailable in this environment', bytes.byteLength)],
        externalReferences: [],
      };
    }
    try {
      const parts = await unzipAsync(bytes, {
        maxEntryBytes: MAX_ZIP_ENTRY_BYTES,
        maxTotalBytes: MAX_ZIP_TOTAL_BYTES,
        tooLarge: (partName) => `archive entry ${partName} exceeded the size limit`,
      });
      const parseXml: XmlParser = (xml) => new DOMParser().parseFromString(xml, 'application/xml');
      const analyzed =
        format === 'pptx'
          ? analyzePptxOfficeImport(parts, parseXml, { fileName, byteLength: bytes.byteLength, knownFamilies })
          : analyzeDocxOfficeImport(parts, parseXml, { fileName, byteLength: bytes.byteLength, knownFamilies });
      return { findings: analyzed.findings, externalReferences: analyzed.externalReferences };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return {
        findings: [analysisIncompleteFinding(fileName, detail, bytes.byteLength)],
        externalReferences: [],
      };
    }
  }
  return { findings: [], externalReferences: [] };
}

function mergeAnalyzerFindings(
  existing: readonly ImportFidelityFinding[],
  analyzed: readonly ImportFidelityFinding[],
  boxes: readonly EditableDesignBox[],
): ImportFidelityFinding[] {
  const existingFonts = new Set(
    existing
      .filter((f) => f.code === 'missing-font' && f.sourceFont)
      .map((f) => f.sourceFont!.trim().toLowerCase()),
  );
  const out: ImportFidelityFinding[] = [];
  for (const finding of analyzed) {
    if (finding.code === 'missing-font' && finding.sourceFont && existingFonts.has(finding.sourceFont.trim().toLowerCase())) {
      continue;
    }
    const mappedId = mapFindingToLiveBoxId(finding, boxes);
    out.push({
      ...finding,
      locator: {
        ...finding.locator,
        ...(mappedId ? { objectId: mappedId } : { objectId: undefined }),
      },
    });
  }
  return out;
}

function cloneLiveStageSvg(
  canvasEl: HTMLElement | undefined,
  boxes: readonly EditableDesignBox[],
  selectedFinding: ImportFidelityFinding | null,
): SVGSVGElement | null {
  const liveSvg = canvasEl?.querySelector?.('svg');
  if (!liveSvg) return null;
  const clone = liveSvg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('script, foreignObject, animate, set, animateTransform, animateMotion, mpath').forEach((n) => {
    n.remove();
  });
  clone.setAttribute('class', 'ifid-compare-svg');
  clone.setAttribute('data-ifid-live-clone', 'true');
  clone.setAttribute('role', 'img');
  clone.setAttribute('aria-label', 'Live imported canvas preview');

  const selectedId = selectedFinding?.locator.objectId;
  if (selectedId) {
    const matchedNode = clone.querySelector(`[data-box-id="${selectedId}"]`) ?? clone.querySelector(`[id="${selectedId}"]`);
    if (matchedNode) {
      matchedNode.setAttribute('data-ifid-highlight', selectedId);
    } else {
      const box = boxes.find((b) => b.id === selectedId);
      if (box && typeof box.x === 'number' && typeof box.y === 'number') {
        const marker = document.createElementNS(SVG_NS, 'rect');
        marker.setAttribute('x', String(box.x));
        marker.setAttribute('y', String(box.y));
        marker.setAttribute('width', String(typeof box.w === 'number' && box.w > 0 ? box.w : 120));
        marker.setAttribute('height', String(typeof box.h === 'number' && box.h > 0 ? box.h : 40));
        marker.setAttribute('fill', 'none');
        marker.setAttribute('stroke', '#2563eb');
        marker.setAttribute('stroke-width', '4');
        marker.setAttribute('data-ifid-highlight', selectedId);
        clone.appendChild(marker);
      }
    }
  }
  return clone;
}

function buildLiveCanvasPreviewSvg(
  canvasEl: HTMLElement | undefined,
  boxes: readonly EditableDesignBox[],
  selectedFinding: ImportFidelityFinding | null,
): SVGSVGElement {
  const cloned = cloneLiveStageSvg(canvasEl, boxes, selectedFinding);
  if (cloned) return cloned;

  const targetPage = selectedFinding?.locator.pageIndex;
  const hasMultiPage = boxes.some((b) => typeof b.pageIndex === 'number' && b.pageIndex > 0);
  const visible =
    hasMultiPage && targetPage !== undefined
      ? boxes.filter((b) => b.pageIndex === targetPage && b.kind !== 'frame')
      : boxes.filter((b) => b.kind !== 'frame');
  const drawn = visible.length > 0 ? visible : boxes;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const box of drawn) {
    const x = typeof box.x === 'number' ? box.x : 0;
    const y = typeof box.y === 'number' ? box.y : 0;
    const w = typeof box.w === 'number' && box.w > 0 ? box.w : 120;
    const h = typeof box.h === 'number' && box.h > 0 ? box.h : 40;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + w > maxX) maxX = x + w;
    if (y + h > maxY) maxY = y + h;
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 400;
    maxY = 300;
  }
  const pad = 12;
  const vbW = Math.max(100, maxX - minX + pad * 2);
  const vbH = Math.max(80, maxY - minY + pad * 2);

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ifid-compare-svg');
  svg.setAttribute('viewBox', `${Math.round(minX - pad)} ${Math.round(minY - pad)} ${Math.round(vbW)} ${Math.round(vbH)}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Imported layout preview');

  const selectedId = selectedFinding?.locator.objectId;
  for (const box of drawn) {
    const x = typeof box.x === 'number' ? box.x : 0;
    const y = typeof box.y === 'number' ? box.y : 0;
    const w = typeof box.w === 'number' && box.w > 0 ? box.w : 120;
    const h = typeof box.h === 'number' && box.h > 0 ? box.h : 40;
    const isSelected = Boolean(selectedId && box.id === selectedId);
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(w));
    rect.setAttribute('height', String(h));
    rect.setAttribute('fill', typeof box.bg === 'string' && box.bg ? box.bg : box.kind === 'image' ? '#cbd5e1' : '#e2e8f0');
    rect.setAttribute('stroke', isSelected ? '#2563eb' : '#64748b');
    rect.setAttribute('stroke-width', isSelected ? String(Math.max(3, vbW * 0.01)) : String(Math.max(1, vbW * 0.003)));
    if (isSelected) rect.setAttribute('data-ifid-highlight', box.id);
    svg.appendChild(rect);
    if (typeof box.text === 'string' && box.text.trim()) {
      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('x', String(x + 4));
      label.setAttribute('y', String(y + Math.min(h * 0.7, 20)));
      label.setAttribute('font-size', String(Math.max(10, Math.min(24, h * 0.5))));
      label.setAttribute('fill', typeof box.fg === 'string' && box.fg ? box.fg : '#0f172a');
      label.textContent = box.text.trim().slice(0, 32);
      svg.appendChild(label);
    }
  }

  return svg;
}

function renderSourceComparisonSlot(
  slot: HTMLElement,
  report: ImportFidelityReport,
  bytes: Uint8Array,
  selectedFinding: ImportFidelityFinding | null,
): void {
  slot.replaceChildren();
  if (!report.retention.canRetrieveNow) {
    const note = document.createElement('p');
    note.className = 'ifid-compare-note';
    note.textContent = 'Source bytes were not retained, so an inline original preview is unavailable.';
    slot.appendChild(note);
    return;
  }
  if (report.format === 'svg') {
    const sanitized = inspectUntrustedSvgMarkup(new TextDecoder('utf-8').decode(bytes)).sanitizedMarkup;
    const img = document.createElement('img');
    img.className = 'ifid-compare-img';
    img.alt = `Original source preview for ${report.source.displayName}`;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitized)}`;
    slot.appendChild(img);
    return;
  }
  const meta = document.createElement('div');
  meta.className = 'ifid-compare-note';
  const kb = Math.max(1, Math.round(report.retention.byteLength / 1024));
  const pageHint = selectedFinding?.locator.pageLabel ? ` · ${selectedFinding.locator.pageLabel}` : '';
  const sha = report.retention.sha256 ? ` · SHA-256 ${report.retention.sha256.slice(0, 8)}` : '';
  meta.textContent = `Browser-side visual rendering of ${report.capabilities.label} originals (${kb} KB${pageHint}${sha}) is not available inline, so no pixel diff was computed. Original bytes are retained; use Retrieve original to inspect in its authoring app.`;
  slot.appendChild(meta);
}

export interface AttachImportFidelityOptions {
  file: File | Blob;
  boxes: readonly Box[];
  fontSubstitutions?: readonly string[];
  layoutFindings?: readonly LayoutFinding[];
  flattenedPreviewOnly?: boolean;
  flattenedReason?: string;
  /** Optional persistent source byte store (only used when sessionStore + sessionKey are also present). */
  store?: SourceByteStore;
  /** Optional persistent session metadata store enabling honest offline reopen. */
  sessionStore?: SessionFidelityStore;
  /** Stable session or piece key paired with sessionStore. */
  sessionKey?: string;
}

export async function attachImportFidelity(
  fc: FcCtx,
  options: AttachImportFidelityOptions,
): Promise<ImportFidelityReport | null> {
  disposeImportFidelity(fc);
  if (fc.disposed) return null;

  const fileName =
    'name' in options.file && typeof options.file.name === 'string' && options.file.name
      ? options.file.name
      : 'imported-design';
  const mediaType = options.file.type || 'application/octet-stream';
  const bytes = new Uint8Array(await options.file.arrayBuffer());
  if (fc.disposed) return null;

  const editableBoxes = toEditableBoxes(fc, options.boxes);
  const knownFamilies = fc.importMap?.fonts?.knownFamilies ?? ['sans', 'mono', 'display'];
  const analyzed = await analyzeSourceBytes(fileName, mediaType, bytes, knownFamilies);
  if (fc.disposed) return null;

  const designFindings = getDesignImportReport(options.file);
  const preliminary = buildDesignImportFidelityReport({
    fileName,
    mediaType,
    byteLength: bytes.byteLength,
    boxes: editableBoxes,
    designFindings,
    fontSubstitutions: options.fontSubstitutions,
    layoutFindings: options.layoutFindings,
    flattenedPreviewOnly: options.flattenedPreviewOnly,
    flattenedReason: options.flattenedReason,
    externalReferences: analyzed.externalReferences,
  });
  const extraFindings = mergeAnalyzerFindings(preliminary.findings, analyzed.findings, editableBoxes);
  const preCheck = buildDesignImportFidelityReport({
    fileName,
    mediaType,
    byteLength: bytes.byteLength,
    boxes: editableBoxes,
    designFindings,
    fontSubstitutions: options.fontSubstitutions,
    layoutFindings: options.layoutFindings,
    flattenedPreviewOnly: options.flattenedPreviewOnly,
    flattenedReason: options.flattenedReason,
    externalReferences: analyzed.externalReferences,
    extraFindings,
  });

  // Straightforward clean imports stay quiet and never leave orphaned blobs in storage.
  const hasPersistentBinding = Boolean(options.sessionStore && options.sessionKey);
  if (preCheck.summary.quiet && !hasPersistentBinding) {
    return preCheck;
  }

  // Only persist to IndexedDB when a real persistent session reopen binding exists;
  // otherwise keep an in-memory session copy and honestly disclose "this session only".
  const store: SourceByteStore = hasPersistentBinding
    ? (options.store ?? createIndexedDbSourceStore())
    : (options.store && !options.store.isPersistent()
        ? options.store
        : createMemorySourceStore({ persistent: false, offlineCapable: false }));

  const { retention, retentionKey } = await retainImportSource({
    fileName,
    mediaType,
    bytes,
    store,
    hasPersistentReopenBinding: hasPersistentBinding,
  });
  if (fc.disposed) {
    if (retentionKey && !hasPersistentBinding) void store.delete(retentionKey);
    return null;
  }

  const report = buildDesignImportFidelityReport({
    fileName,
    mediaType,
    byteLength: bytes.byteLength,
    boxes: editableBoxes,
    designFindings,
    fontSubstitutions: options.fontSubstitutions,
    layoutFindings: options.layoutFindings,
    flattenedPreviewOnly: options.flattenedPreviewOnly,
    flattenedReason: options.flattenedReason,
    retention,
    retentionKey,
    externalReferences: analyzed.externalReferences,
    extraFindings: extraFindings.map((finding) => ({
      ...finding,
      actions: finding.actions.map((action) =>
        action.kind === 'retrieve-original'
          ? {
              ...action,
              supported: retention.canRetrieveNow,
              ...(retention.canRetrieveNow ? {} : { disabledReason: retention.reason }),
            }
          : action,
      ),
    })),
  });

  if (options.sessionStore && options.sessionKey) {
    await saveImportFidelitySessionBinding(options.sessionStore, options.sessionKey, report);
  }

  if (report.summary.quiet || !fc.stageEl) {
    return report;
  }

  let fontSession = createFontSubstitutionSession(editableBoxes, report);
  let lastAppliedHistoryTop: object | null = null;
  const availableFonts = (fc.fontOptions || []).map((opt) => ({
    value: opt.value,
    label: opt.label || opt.value,
  }));

  const handle = mountImportFidelityPanel({
    container: fc.stageEl,
    report,
    availableFonts,
    renderComparison({ originalSlot, importedSlot, finding }) {
      renderSourceComparisonSlot(originalSlot, fontSession.currentReport, bytes, finding);
      importedSlot.replaceChildren(buildLiveCanvasPreviewSvg(fc.canvasEl, toEditableBoxes(fc, fc.select.getBoxes()), finding));
    },
    onSelectObject(objectId) {
      if (!objectId || fc.disposed) return;
      const liveBoxes = toEditableBoxes(fc, fc.select.getBoxes());
      const target = liveBoxes.find((b) => b.id === objectId);
      if (!target) return;
      if (target.frameId) fc.document?.focusArtboard?.(target.frameId);
      fc.selection = new Set([objectId]);
      fc.chromeSync.renderChrome();
      fc.select.notifySelection();
    },
    onPreviewFontSubstitution(sourceFont, replacementFont) {
      const liveBoxes = toEditableBoxes(fc, fc.select.getBoxes());
      return previewFontSubstitution(fontSession, sourceFont, replacementFont, liveBoxes);
    },
    onApplyFontSubstitution(sourceFont, replacementFont) {
      const liveBoxes = toEditableBoxes(fc, fc.select.getBoxes());
      const applied = applyFontSubstitution(fontSession, sourceFont, replacementFont, undefined, liveBoxes);
      fontSession = applied.state;
      if (!applied.applied || applied.affectedObjectIds.length === 0) {
        return { report: applied.report, applied: false, affectedCount: 0 };
      }
      fc.select.commit(applied.boxes as Box[], {}, 'Substitute imported font');
      lastAppliedHistoryTop = fc.history?.top?.() ?? null;
      return {
        report: applied.report,
        applied: true,
        affectedCount: applied.affectedObjectIds.length,
      };
    },
    onUndoToInitialImport() {
      const currentTop = fc.history?.top?.() ?? null;
      // Only pop a single native history entry when exactly one font
      // substitution was applied and no later edit sits above that entry. When
      // 2+ font substitutions were applied sequentially, restore all repaired
      // boxes to their initial imported fonts atomically in one commit.
      if (
        fontSession.appliedSubstitutions.length === 1 &&
        lastAppliedHistoryTop !== null &&
        currentTop === lastAppliedHistoryTop &&
        typeof fc.history?.undo === 'function'
      ) {
        lastAppliedHistoryTop = null;
        fc.history.undo();
        const postUndoLive = toEditableBoxes(fc, fc.select.getBoxes());
        fontSession = reconcileFontSessionWithLiveBoxes(fontSession, postUndoLive);
        return fontSession.currentReport;
      }
      lastAppliedHistoryTop = null;
      const liveBoxes = toEditableBoxes(fc, fc.select.getBoxes());
      const restored = undoToInitialImport(fontSession, liveBoxes);
      fontSession = restored.state;
      fc.select.commit(restored.boxes as Box[], {}, 'Restore imported fonts');
      return restored.report;
    },
    async onRetrieveOriginal() {
      const loaded = await retrieveOriginalSource(
        fontSession.currentReport.retention,
        fontSession.currentReport.retentionKey,
        store,
        { offline: typeof navigator !== 'undefined' && navigator.onLine === false },
      );
      if (!loaded.ok) {
        fc.stage.flash(loaded.reason);
        return;
      }
      const copy = new Uint8Array(loaded.bytes.byteLength);
      copy.set(loaded.bytes);
      const blob = new Blob([copy.buffer], { type: mediaType });
      const downloadHost = fc.host as { export?: { download?: (file: Blob, name: string) => Promise<void> | void } };
      await downloadHost.export?.download?.(blob, fileName);
    },
  });

  // Sync panel state across native canvas undo AND redo (Cmd+Z / Cmd+Shift+Z).
  const unsubRuntime = fc.runtime.subscribe(() => {
    if (fc.disposed) return;
    const liveBoxes = toEditableBoxes(fc, fc.select.getBoxes());
    const prevUndo = fontSession.canUndoToInitial;
    const prevAttention = fontSession.currentReport.summary.attentionCount;
    fontSession = reconcileFontSessionWithLiveBoxes(fontSession, liveBoxes);
    if (
      fontSession.canUndoToInitial !== prevUndo ||
      fontSession.currentReport.summary.attentionCount !== prevAttention
    ) {
      if (!fontSession.canUndoToInitial) lastAppliedHistoryTop = null;
      handle.update(fontSession.currentReport, { canUndoToInitial: fontSession.canUndoToInitial });
    }
  });

  activeBridges.set(fc, {
    panel: handle,
    cleanup: () => {
      unsubRuntime?.();
      if (retentionKey && !hasPersistentBinding) {
        void store.delete(retentionKey);
      }
    },
  });
  return report;
}
