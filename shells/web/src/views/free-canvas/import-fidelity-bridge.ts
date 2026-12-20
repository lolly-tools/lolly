// SPDX-License-Identifier: MPL-2.0
/**
 * Connects Design canvas imports to the Plan 429 import fidelity report and
 * repair drawer, keeping straightforward imports quiet and wiring object
 * selection, bulk font substitution with undo, and original source retrieval.
 */
import type { LayoutFinding } from '@lolly/engine';
import { getDesignImportReport } from '../../lib/design-import-report.ts';
import {
  applyFontSubstitution,
  buildDesignImportFidelityReport,
  createFontSubstitutionSession,
  createIndexedDbSourceStore,
  createMemorySourceStore,
  previewFontSubstitution,
  retainImportSource,
  retrieveOriginalSource,
  undoToInitialImport,
  type EditableDesignBox,
  type ImportFidelityReport,
  type SourceByteStore,
} from '../../lib/import-fidelity.ts';
import { mountImportFidelityPanel, type ImportFidelityPanelHandle } from '../import-fidelity-panel.ts';
import type { Box } from '../free-canvas-math.ts';
import type { FcCtx } from './context.ts';

const activePanels = new WeakMap<FcCtx, ImportFidelityPanelHandle>();

export function disposeImportFidelity(fc: FcCtx): void {
  const existing = activePanels.get(fc);
  if (existing) {
    existing.dispose();
    activePanels.delete(fc);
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

function defaultSourceStore(): SourceByteStore {
  if (typeof indexedDB !== 'undefined') return createIndexedDbSourceStore();
  return createMemorySourceStore({ persistent: false, offlineCapable: false });
}

export interface AttachImportFidelityOptions {
  file: File | Blob;
  boxes: readonly Box[];
  fontSubstitutions?: readonly string[];
  layoutFindings?: readonly LayoutFinding[];
  flattenedPreviewOnly?: boolean;
  flattenedReason?: string;
  store?: SourceByteStore;
}

export async function attachImportFidelity(
  fc: FcCtx,
  options: AttachImportFidelityOptions,
): Promise<ImportFidelityReport | null> {
  disposeImportFidelity(fc);
  if (fc.disposed) return null;

  const fileName = 'name' in options.file && typeof options.file.name === 'string' && options.file.name
    ? options.file.name
    : 'imported-design';
  const mediaType = options.file.type || 'application/octet-stream';
  const bytes = new Uint8Array(await options.file.arrayBuffer());
  if (fc.disposed) return null;

  const store = options.store ?? defaultSourceStore();
  const { retention, retentionKey } = await retainImportSource({
    fileName,
    mediaType,
    bytes,
    store,
  });
  if (fc.disposed) return null;

  const editableBoxes = toEditableBoxes(fc, options.boxes);
  const report = buildDesignImportFidelityReport({
    fileName,
    mediaType,
    byteLength: bytes.byteLength,
    boxes: editableBoxes,
    designFindings: getDesignImportReport(options.file),
    fontSubstitutions: options.fontSubstitutions,
    layoutFindings: options.layoutFindings,
    flattenedPreviewOnly: options.flattenedPreviewOnly,
    flattenedReason: options.flattenedReason,
    retention,
    retentionKey,
  });

  if (report.summary.quiet) {
    return report;
  }

  let fontSession = createFontSubstitutionSession(editableBoxes, report);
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
      return previewFontSubstitution(fontSession, sourceFont, replacementFont);
    },
    onApplyFontSubstitution(sourceFont, replacementFont) {
      const applied = applyFontSubstitution(fontSession, sourceFont, replacementFont);
      fontSession = applied.state;
      fc.select.commit(applied.boxes as Box[], {}, 'Substitute imported font');
      return applied.report;
    },
    onUndoToInitialImport() {
      const restored = undoToInitialImport(fontSession);
      fontSession = restored.state;
      fc.select.commit(restored.boxes as Box[], {}, 'Restore initial import');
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

  activePanels.set(fc, handle);
  return report;
}
