// SPDX-License-Identifier: MPL-2.0
/**
 * Connects Design canvas imports to the Plan 429 import fidelity report and
 * repair drawer, keeping straightforward imports quiet and wiring live-box
 * font substitution with history sync, honest source retention, and real
 * SVG/PPTX/DOCX analysis.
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
  createFontSubstitutionSession,
  createIndexedDbSourceStore,
  createMemorySourceStore,
  detectImportFormat,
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

function toEditableBoxes(fc: FcCtx, boxes: readonly Box[]): EditableDesignBox[] {
  const idField = fc.cfg.idField;
  const kindField = fc.cfg.kindField;
  return boxes.map((box, index) => {
    const id = fc.select.idOf(box, index) || `box-${index + 1}`;
    const rawKind = box[kindField];
    const next: EditableDesignBox = {
      ...box,
      id,
      ...(typeof rawKind === 'string' ? { kind: rawKind } : {}),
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
  const targetId = finding.locator.objectId;
  if (targetId && boxes.some((b) => b.id === targetId)) return targetId;
  const candidates = [finding.locator.sourceNodeId, finding.locator.objectName]
    .map((s) => (s ?? '').trim())
    .filter(Boolean);
  for (const name of candidates) {
    const byName = boxes.find((b) => b.name === name || b.id === name);
    if (byName) return byName.id;
  }
  if (finding.sourceFont) {
    const lower = finding.sourceFont.trim().toLowerCase();
    const byFont = boxes.find(
      (b) =>
        (b.kind === 'text' || typeof b.text === 'string') &&
        (String(b.sourceFont ?? '').trim().toLowerCase() === lower ||
          String(b.font ?? '').trim().toLowerCase() === lower),
    );
    if (byFont) return byFont.id;
  }
  return undefined;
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
  if ((format === 'pptx' || format === 'docx') && typeof DOMParser !== 'undefined') {
    try {
      const parts = await unzipAsync(bytes);
      const parseXml: XmlParser = (xml) => new DOMParser().parseFromString(xml, 'application/xml');
      const analyzed =
        format === 'pptx'
          ? analyzePptxOfficeImport(parts, parseXml, { fileName, byteLength: bytes.byteLength, knownFamilies })
          : analyzeDocxOfficeImport(parts, parseXml, { fileName, byteLength: bytes.byteLength, knownFamilies });
      return { findings: analyzed.findings, externalReferences: analyzed.externalReferences };
    } catch {
      return { findings: [], externalReferences: [] };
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

  if (report.summary.quiet) {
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
    onSelectObject(objectId) {
      if (!objectId || fc.disposed) return;
      const currentBoxes = fc.select.getBoxes();
      const exists = currentBoxes.some((b, i) => fc.select.idOf(b, i) === objectId);
      if (!exists) return;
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
      if (lastAppliedHistoryTop !== null && currentTop === lastAppliedHistoryTop && typeof fc.history?.undo === 'function') {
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

  // Sync panel state if the user invokes native canvas Undo (Cmd+Z) outside the drawer.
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
