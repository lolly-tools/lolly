// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 429 import fidelity facade: source retention, external reference
 * consent, design-import report adapter, bulk font substitution with undo,
 * and shared-output sanitization for Plans 430 and 431.
 */
import type { LayoutFinding } from '@lolly/engine';
import type { DesignImportFinding } from './design-import-report.ts';
import {
  buildStandardActions,
  createImportFidelityReport,
  defaultRetentionState,
  describeRetentionHonesty,
  detectImportFormat,
  safeDisplayName,
  slugPart,
  stripPrivatePaths,
  summarizeImportFidelity,
  type EditableDesignBox,
  type ExternalReferenceRecord,
  type ImportFidelityActionKind,
  type ImportFidelityFinding,
  type ImportFidelityLocator,
  type ImportFidelityReport,
  type ImportFormatId,
  type ImportModeKind,
  type SharedImportFidelityReport,
  type SourceByteStore,
  type SourceRetentionState,
  type SourceStoreEntry,
} from './import-fidelity-core.ts';

export * from './import-fidelity-core.ts';
export {
  analyzeDocxOfficeImport,
  analyzePptxOfficeImport,
  analyzeSvgDesignImport,
  compareRasterBuffers,
  compareSemanticRoundTrip,
  extractSemanticSnapshot,
  runRoundTripComparison,
  type AnalyzeOfficeOptions,
  type AnalyzeSvgOptions,
  type RasterBuffer,
  type RasterDiffResult,
  type RoundTripComparisonInput,
  type RoundTripComparisonResult,
  type SemanticObjectRecord,
  type SemanticRoundTripOptions,
  type SemanticSnapshot,
} from './import-fidelity-compare.ts';

export interface FontSubstitutionPreview {
  sourceFont: string;
  replacementFont: string;
  affectedObjectIds: string[];
  affectedCount: number;
  previewBoxes: EditableDesignBox[];
  summary: string;
}

export interface RecordedFontSubstitution {
  sourceFont: string;
  replacementFont: string;
  affectedObjectIds: string[];
  at: string;
}

export interface FontSubstitutionState {
  initialBoxes: EditableDesignBox[];
  initialReport: ImportFidelityReport;
  initialFontById: Record<string, string | undefined>;
  sourceFontById: Record<string, string>;
  currentBoxes: EditableDesignBox[];
  currentReport: ImportFidelityReport;
  appliedSubstitutions: RecordedFontSubstitution[];
  /** Retained across native undo so native redo restores resolved/undo state accurately. */
  knownSubstitutions: RecordedFontSubstitution[];
  canUndoToInitial: boolean;
}

export interface FontSubstitutionApplyResult {
  applied: boolean;
  boxes: EditableDesignBox[];
  report: ImportFidelityReport;
  state: FontSubstitutionState;
  affectedObjectIds: string[];
}

export interface RetainSourceInput {
  fileName: string;
  mediaType?: string;
  bytes: Uint8Array;
  store?: SourceByteStore | null;
  allowRetention?: boolean;
  /**
   * True only when the retained key will be bound to a persistent session/piece
   * record that can reopen after closing. When false, bytes are kept in memory
   * for this session only (never orphaned in persistent storage) and recovery
   * after closing is never promised.
   */
  hasPersistentReopenBinding?: boolean;
  maxRetentionBytes?: number;
  readOnly?: boolean;
  now?: string;
}

export interface SessionFidelityBinding {
  sessionKey: string;
  retentionKey: string | null;
  report: SharedImportFidelityReport;
  savedAt: string;
}

export interface SessionFidelityStore {
  get(sessionKey: string): Promise<SessionFidelityBinding | null>;
  set(sessionKey: string, binding: SessionFidelityBinding): Promise<void>;
  delete(sessionKey: string): Promise<void>;
}

export type RetrieveOriginalResult =
  | { ok: true; bytes: Uint8Array; sha256: string; intact: boolean }
  | { ok: false; reason: string };

export interface BuildDesignImportReportInput {
  fileName: string;
  mediaType?: string;
  byteLength?: number;
  localPath?: string;
  readOnly?: boolean;
  format?: ImportFormatId;
  adapter?: string;
  boxes: readonly EditableDesignBox[];
  designFindings?: readonly DesignImportFinding[];
  fontSubstitutions?: readonly string[];
  layoutFindings?: readonly LayoutFinding[];
  flattenedPreviewOnly?: boolean;
  flattenedReason?: string;
  retention?: SourceRetentionState;
  retentionKey?: string | null;
  externalReferences?: readonly ExternalReferenceRecord[];
  extraFindings?: readonly ImportFidelityFinding[];
  now?: string;
}

const DEFAULT_MAX_RETENTION_BYTES = 30 * 1024 * 1024;
const IDB_NAME = 'lolly-import-sources-v1';
const IDB_STORE = 'sources';

export async function hashBytesSha256(bytes: Uint8Array): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h1 = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= BigInt(bytes[i]!);
    h1 = (h1 * prime) & mask;
  }
  return h1.toString(16).padStart(16, '0');
}

export class SourceQuotaError extends Error {
  override name = 'QuotaExceededError';
  constructor(message = 'Storage quota exceeded while retaining original source bytes.') {
    super(message);
  }
}

export function createMemorySourceStore(options: {
  persistent?: boolean;
  offlineCapable?: boolean;
  quotaBytes?: number;
  readOnly?: boolean;
} = {}): SourceByteStore {
  const entries = new Map<string, SourceStoreEntry>();
  let usedBytes = 0;
  const persistent = options.persistent ?? false;
  const offlineCapable = options.offlineCapable ?? persistent;
  const quotaBytes = options.quotaBytes ?? Number.POSITIVE_INFINITY;
  const readOnly = options.readOnly ?? false;

  return {
    async put(entry: SourceStoreEntry): Promise<void> {
      if (readOnly) throw new Error('This storage location is read-only.');
      const existing = entries.get(entry.key);
      const nextUsed = usedBytes - (existing ? existing.bytes.byteLength : 0) + entry.bytes.byteLength;
      if (nextUsed > quotaBytes) throw new SourceQuotaError();
      const frozenCopy = new Uint8Array(entry.bytes.byteLength);
      frozenCopy.set(entry.bytes);
      entries.set(entry.key, { ...entry, bytes: frozenCopy });
      usedBytes = nextUsed;
    },
    async get(key: string): Promise<SourceStoreEntry | null> {
      const found = entries.get(key);
      if (!found) return null;
      const copy = new Uint8Array(found.bytes.byteLength);
      copy.set(found.bytes);
      return { ...found, bytes: copy };
    },
    async delete(key: string): Promise<void> {
      const existing = entries.get(key);
      if (existing) {
        usedBytes -= existing.bytes.byteLength;
        entries.delete(key);
      }
    },
    isPersistent: () => persistent,
    isOfflineCapable: () => offlineCapable,
  };
}

function openSourceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open import source store.'));
  });
}

export function createIndexedDbSourceStore(): SourceByteStore {
  return {
    async put(entry: SourceStoreEntry): Promise<void> {
      const db = await openSourceDb();
      const copy = new Uint8Array(entry.bytes.byteLength);
      copy.set(entry.bytes);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ ...entry, bytes: copy });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to retain source bytes.'));
        tx.onabort = () => reject(tx.error ?? new SourceQuotaError());
      });
    },
    async get(key: string): Promise<SourceStoreEntry | null> {
      const db = await openSourceDb();
      const found = await new Promise<SourceStoreEntry | undefined>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result as SourceStoreEntry | undefined);
        req.onerror = () => reject(req.error ?? new Error('Failed to read retained source bytes.'));
      });
      if (!found || !(found.bytes instanceof Uint8Array)) return null;
      const copy = new Uint8Array(found.bytes.byteLength);
      copy.set(found.bytes);
      return { ...found, bytes: copy };
    },
    async delete(key: string): Promise<void> {
      const db = await openSourceDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete retained source bytes.'));
      });
    },
    isPersistent: () => typeof indexedDB !== 'undefined',
    isOfflineCapable: () => typeof indexedDB !== 'undefined',
  };
}

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = 'name' in error ? String(error.name) : '';
  const message = 'message' in error ? String(error.message) : '';
  return /QuotaExceeded/i.test(name) || /quota/i.test(message);
}

export async function retainImportSource(input: RetainSourceInput): Promise<{
  retention: SourceRetentionState;
  retentionKey: string | null;
}> {
  const safeName = safeDisplayName(input.fileName);
  const sha256 = await hashBytesSha256(input.bytes);
  const maxBytes = input.maxRetentionBytes ?? DEFAULT_MAX_RETENTION_BYTES;
  const readOnlySource = input.readOnly === true;

  if (input.allowRetention === false) {
    return {
      retention: {
        status: readOnlySource ? 'read-only-reference' : 'not-retained',
        canRetrieveNow: false,
        availableAfterClose: false,
        byteLength: input.bytes.byteLength,
        sha256,
        storageKind: 'none',
        reason: readOnlySource
          ? 'Source retention is off for this read-only source. No copy is stored after closing.'
          : 'Source retention was declined by storage settings. No copy is kept after closing.',
        readOnlySource,
        offlineCapable: false,
        quotaDenied: false,
      },
      retentionKey: null,
    };
  }

  if (input.bytes.byteLength > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      retention: {
        status: 'not-retained',
        canRetrieveNow: false,
        availableAfterClose: false,
        byteLength: input.bytes.byteLength,
        sha256,
        storageKind: 'none',
        reason: `This file is over the ${mb} MB local retention limit, so no copy is kept after closing.`,
        readOnlySource,
        offlineCapable: false,
        quotaDenied: true,
      },
      retentionKey: null,
    };
  }

  const store = input.store ?? null;
  if (!store) {
    return {
      retention: {
        status: 'not-retained',
        canRetrieveNow: false,
        availableAfterClose: false,
        byteLength: input.bytes.byteLength,
        sha256,
        storageKind: 'none',
        reason: 'Local storage is unavailable, so no copy of the original file is kept after closing.',
        readOnlySource,
        offlineCapable: false,
        quotaDenied: false,
      },
      retentionKey: null,
    };
  }

  // Never write orphaned blobs into persistent storage or promise offline
  // recovery when there is no persistent session binding to reopen them.
  const canPersist = store.isPersistent() && input.hasPersistentReopenBinding !== false;
  if (store.isPersistent() && input.hasPersistentReopenBinding === false) {
    return {
      retention: {
        status: readOnlySource ? 'read-only-reference' : 'not-retained',
        canRetrieveNow: false,
        availableAfterClose: false,
        byteLength: input.bytes.byteLength,
        sha256,
        storageKind: 'none',
        reason: 'This session has no persistent reopen binding, so no copy was saved after closing.',
        readOnlySource,
        offlineCapable: false,
        quotaDenied: false,
      },
      retentionKey: null,
    };
  }

  const key = `src:${sha256.slice(0, 16)}:${input.bytes.byteLength}`;
  try {
    await store.put({
      key,
      bytes: input.bytes,
      fileName: safeName,
      mediaType: input.mediaType || 'application/octet-stream',
      sha256,
      storedAt: input.now ?? new Date().toISOString(),
    });
    const persistent = canPersist;
    const offlineCapable = persistent && store.isOfflineCapable();
    const retention: SourceRetentionState = {
      status: persistent ? 'retained-persistent' : 'retained-session-only',
      canRetrieveNow: true,
      availableAfterClose: persistent,
      byteLength: input.bytes.byteLength,
      sha256,
      storageKind: persistent ? 'indexeddb' : 'memory',
      reason: '',
      readOnlySource,
      offlineCapable,
      quotaDenied: false,
    };
    retention.reason = describeRetentionHonesty(retention);
    return { retention, retentionKey: key };
  } catch (error) {
    const quotaDenied = isQuotaError(error);
    return {
      retention: {
        status: readOnlySource && !quotaDenied ? 'read-only-reference' : 'not-retained',
        canRetrieveNow: false,
        availableAfterClose: false,
        byteLength: input.bytes.byteLength,
        sha256,
        storageKind: 'none',
        reason: quotaDenied
          ? 'Storage quota was denied while saving the original file. No copy remains available after closing.'
          : readOnlySource
            ? 'The storage target is read-only, so no local copy could be saved for recovery.'
            : 'Could not save a local copy of the original file. Recovery is unavailable after closing.',
        readOnlySource,
        offlineCapable: false,
        quotaDenied,
      },
      retentionKey: null,
    };
  }
}

export function createMemorySessionFidelityStore(): SessionFidelityStore {
  const map = new Map<string, SessionFidelityBinding>();
  return {
    async get(sessionKey) {
      const found = map.get(sessionKey);
      return found ? structuredClone(found) : null;
    },
    async set(sessionKey, binding) {
      map.set(sessionKey, structuredClone(binding));
    },
    async delete(sessionKey) {
      map.delete(sessionKey);
    },
  };
}

export async function saveImportFidelitySessionBinding(
  sessionStore: SessionFidelityStore,
  sessionKey: string,
  report: ImportFidelityReport,
  now = new Date().toISOString(),
): Promise<SessionFidelityBinding> {
  const binding: SessionFidelityBinding = {
    sessionKey,
    retentionKey: report.retentionKey,
    report: sanitizeImportReportForSharing(report),
    savedAt: now,
  };
  await sessionStore.set(sessionKey, binding);
  return binding;
}

export async function loadImportFidelitySessionBinding(
  sessionStore: SessionFidelityStore,
  sessionKey: string,
): Promise<SessionFidelityBinding | null> {
  return sessionStore.get(sessionKey);
}

export async function deleteImportFidelitySessionBinding(
  sessionStore: SessionFidelityStore,
  sourceStore: SourceByteStore | null,
  sessionKey: string,
): Promise<void> {
  const existing = await sessionStore.get(sessionKey);
  await sessionStore.delete(sessionKey);
  if (existing?.retentionKey && sourceStore) {
    await sourceStore.delete(existing.retentionKey);
  }
}

export async function retrieveOriginalSource(
  retention: SourceRetentionState,
  retentionKey: string | null,
  store: SourceByteStore | null,
  options: { offline?: boolean } = {},
): Promise<RetrieveOriginalResult> {
  if (!retention.canRetrieveNow || !retentionKey || !store) {
    return { ok: false, reason: describeRetentionHonesty(retention) };
  }
  if (options.offline && !retention.offlineCapable) {
    return {
      ok: false,
      reason: 'The original copy is not stored for offline reopening. Reconnect or open the original file from disk.',
    };
  }
  const entry = await store.get(retentionKey);
  if (!entry) {
    return {
      ok: false,
      reason: 'The retained original copy is no longer in local storage. Open the original file again to recover it.',
    };
  }
  const actualSha = await hashBytesSha256(entry.bytes);
  const intact = actualSha === retention.sha256 && entry.bytes.byteLength === retention.byteLength;
  if (!intact) {
    return {
      ok: false,
      reason: 'The stored copy failed its integrity check and cannot be trusted as the original.',
    };
  }
  return { ok: true, bytes: entry.bytes, sha256: actualSha, intact: true };
}

export async function authorizeExternalReference(
  report: ImportFidelityReport,
  refId: string,
  fetcher: (url: string) => Promise<Uint8Array>,
  options: { explicitConsent: boolean },
): Promise<{ ok: true; bytes: Uint8Array; report: ImportFidelityReport } | { ok: false; reason: string }> {
  if (!options.explicitConsent) {
    return { ok: false, reason: 'External references stay inactive until explicitly authorised.' };
  }
  const target = report.externalReferences.find((ref) => ref.id === refId);
  if (!target) {
    return { ok: false, reason: 'The requested external reference does not exist in this report.' };
  }
  if (/^file:/i.test(target.rawRef)) {
    return { ok: false, reason: 'Local file:// links cannot be fetched automatically. Relink the file from disk instead.' };
  }
  const bytes = await fetcher(target.rawRef);
  const now = new Date().toISOString();
  const nextRefs = report.externalReferences.map((ref) =>
    ref.id === refId ? { ...ref, authorized: true, fetched: true } : ref,
  );
  const nextFindings = report.findings.map((finding) =>
    finding.externalRefId === refId
      ? {
          ...finding,
          resolved: true,
          resolution: {
            action: 'relink' as const,
            detail: 'Authorised and loaded external reference.',
            at: now,
          },
        }
      : finding,
  );
  return {
    ok: true,
    bytes,
    report: {
      ...report,
      externalReferences: nextRefs,
      findings: nextFindings,
      summary: summarizeImportFidelity(nextFindings),
    },
  };
}

export function buildUnsupportedFileReport(input: {
  fileName: string;
  mediaType?: string;
  byteLength: number;
  localPath?: string;
  readOnly?: boolean;
  reason?: string;
  retention?: SourceRetentionState;
  retentionKey?: string | null;
  now?: string;
}): ImportFidelityReport {
  const retention = input.retention ?? defaultRetentionState(input.byteLength, input.readOnly);
  const reason =
    input.reason ||
    'This file format cannot be opened as editable layers. Export SVG, PDF, or another supported format from its authoring app.';
  return createImportFidelityReport({
    createdAt: input.now,
    format: 'unknown',
    adapter: 'unsupported-file',
    source: {
      displayName: input.fileName,
      mediaType: input.mediaType || 'application/octet-stream',
      byteLength: input.byteLength,
      localPath: input.localPath,
      readOnly: input.readOnly,
    },
    mode: 'unsupported',
    editableLayerCount: 0,
    flattenedPreviewOnly: false,
    retention,
    retentionKey: input.retentionKey ?? null,
    findings: [
      {
        id: 'finding:unsupported-file',
        phase: 'import',
        status: 'unavailable',
        severity: 'error',
        code: 'unsupported-format',
        reason,
        locator: {
          id: 'file:root',
          pageIndex: 0,
          objectName: safeDisplayName(input.fileName),
        },
        affectedCapabilities: ['layer-editing', 'text-editing', 'vector-editing', 'preview'],
        recoverability: retention.canRetrieveNow ? 'recoverable' : 'non-recoverable',
        actions: buildStandardActions(['retrieve-original'], retention),
      },
    ],
  });
}

function findMatchingBoxForName(
  boxes: readonly EditableDesignBox[],
  name: string | undefined,
): EditableDesignBox | undefined {
  if (!name) return undefined;
  const trimmed = name.trim();
  if (!trimmed) return undefined;
  return boxes.find((b) => b.name === trimmed || b.text === trimmed || b.id === trimmed);
}

export function buildDesignImportFidelityReport(input: BuildDesignImportReportInput): ImportFidelityReport {
  const format = input.format ?? detectImportFormat(input.fileName, input.mediaType);
  const retention = input.retention ?? defaultRetentionState(input.byteLength ?? 0, input.readOnly);
  const findings: ImportFidelityFinding[] = [];

  const flattenedPreviewOnly =
    input.flattenedPreviewOnly === true ||
    (input.boxes.length > 0 && input.boxes.every((b) => b.flattenedPreview === true));

  if (flattenedPreviewOnly) {
    const firstBox = input.boxes[0];
    findings.push({
      id: 'finding:flattened-preview-only',
      phase: 'import',
      status: 'preserved',
      severity: 'warning',
      code: 'flattened-preview-only',
      reason:
        input.flattenedReason ||
        'Opened as a flattened preview picture because editable layers could not be read from this file.',
      locator: {
        id: 'page:0/preview',
        pageIndex: 0,
        pageLabel: 'Page 1',
        objectId: firstBox?.id,
        objectName: firstBox?.name || 'Flattened preview',
      },
      affectedCapabilities: ['layer-editing', 'text-editing', 'vector-editing'],
      recoverability: retention.canRetrieveNow ? 'appearance-only' : 'non-recoverable',
      actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
    });
  }

  // Flattened artwork boxes (for example vector paths or gradient fills turned
  // into SVG images) preserve appearance but are not natively editable layers.
  if (!flattenedPreviewOnly) {
    input.boxes.forEach((box, index) => {
      if (box.flattenedArtwork !== true && box.flattenedPreview !== true) return;
      const label = box.name || box.id || `Artwork ${index + 1}`;
      const pageIndex = typeof box.pageIndex === 'number' && box.pageIndex >= 0 ? box.pageIndex : 0;
      const pageLabel = box.pageLabel || `Page ${pageIndex + 1}`;
      const safeSlug = slugPart(stripPrivatePaths(box.id || String(index)));
      findings.push({
        id: `finding:flattened-artwork:${pageIndex}:${safeSlug}`,
        phase: 'import',
        status: 'preserved',
        severity: 'warning',
        code: 'flattened-artwork',
        reason: `"${label}" was kept as preserved artwork because its vector path or paint cannot be edited directly as a native shape.`,
        locator: {
          id: `page:${pageIndex}/layer:${safeSlug}`,
          pageIndex,
          pageLabel,
          objectId: box.id,
          objectName: label,
        },
        affectedCapabilities: ['vector-editing', 'shape-editing'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    });
  }

  const uniqueMissingFonts = [...new Set((input.fontSubstitutions ?? []).map((f) => f.trim()).filter(Boolean))];
  for (const family of uniqueMissingFonts) {
    const matching = input.boxes.filter(
      (box) =>
        (box.kind === 'text' || typeof box.text === 'string') &&
        (String(box.sourceFont ?? '').toLowerCase() === family.toLowerCase() ||
          String(box.font ?? '').toLowerCase() === family.toLowerCase()),
    );
    const first = matching[0];
    const pageIndex = typeof first?.pageIndex === 'number' && first.pageIndex >= 0 ? first.pageIndex : 0;
    const pageLabel = first?.pageLabel || `Page ${pageIndex + 1}`;
    const safeFamilySlug = slugPart(stripPrivatePaths(family));
    findings.push({
      id: `finding:font:${safeFamilySlug}`,
      phase: 'import',
      status: 'approximated',
      severity: 'warning',
      code: 'missing-font',
      reason: `Font "${family}" is not installed on this device. Choose a replacement font across all matching objects.`,
      locator: {
        id: `font:${safeFamilySlug}`,
        pageIndex,
        pageLabel,
        ...(first?.id ? { objectId: first.id } : {}),
        objectName: first?.name || family,
      },
      affectedCapabilities: ['typography', 'line-breaks', 'text-metrics'],
      recoverability: 'substitutable',
      sourceFont: family,
      appliedFont: first?.font ? String(first.font) : undefined,
      actions: buildStandardActions(['substitute', 'keep-appearance', 'retrieve-original'], retention, {
        sourceFont: family,
      }),
    });
  }

  const boxesCarryPageIndex = input.boxes.some((b) => typeof b.pageIndex === 'number');
  (input.designFindings ?? []).forEach((item, index) => {
    const pageScoped = boxesCarryPageIndex
      ? input.boxes.filter((b) => b.pageIndex === item.page)
      : input.boxes;
    const matched = findMatchingBoxForName(pageScoped, item.object);
    const isFixed = item.kind === 'fixed';
    findings.push({
      id: `finding:design:${item.page}:${index}`,
      phase: 'import',
      status: isFixed ? 'preserved' : 'approximated',
      severity: 'warning',
      code: isFixed ? 'clipping-flattened' : 'design-review-needed',
      reason: item.message,
      locator: {
        id: `page:${item.page}/item:${index}`,
        pageIndex: item.page,
        pageLabel: matched?.pageLabel || `Page ${item.page + 1}`,
        ...(matched?.id ? { objectId: matched.id } : {}),
        objectName: item.object || matched?.name || `Page ${item.page + 1}`,
      },
      affectedCapabilities: isFixed ? ['vector-editing', 'clip-path'] : ['appearance', 'layout'],
      recoverability: isFixed ? 'appearance-only' : 'substitutable',
      actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
    });
  });

  (input.layoutFindings ?? []).forEach((lf, index) => {
    const label = lf.id || `Layout ${index + 1}`;
    const matched = findMatchingBoxForName(input.boxes, label);
    const pageIndex = typeof matched?.pageIndex === 'number' && matched.pageIndex >= 0 ? matched.pageIndex : 0;
    const pageLabel = matched?.pageLabel || `Page ${pageIndex + 1}`;
    findings.push({
      id: `finding:layout:${pageIndex}:${index}`,
      phase: 'import',
      status: 'approximated',
      severity: 'warning',
      code: lf.code || 'layout-fixed',
      reason: lf.message || `Layout rules on "${label}" became fixed positions.`,
      locator: {
        id: `page:${pageIndex}/layout:${index}`,
        pageIndex,
        pageLabel,
        ...(matched?.id ? { objectId: matched.id } : {}),
        objectName: label,
      },
      affectedCapabilities: ['auto-layout', 'responsive-flow'],
      recoverability: 'appearance-only',
      actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
    });
  });

  if (input.extraFindings?.length) findings.push(...input.extraFindings);

  const editableCount = flattenedPreviewOnly
    ? 0
    : input.boxes.filter((b) => !b.flattenedPreview && !b.flattenedArtwork).length;

  const mode: ImportModeKind = flattenedPreviewOnly
    ? 'flattened-preview'
    : findings.some((f) => f.status !== 'editable')
      ? 'mixed'
      : 'editable-layers';

  return createImportFidelityReport({
    createdAt: input.now,
    format,
    adapter: input.adapter ?? `${format}-design`,
    source: {
      displayName: input.fileName,
      mediaType: input.mediaType || 'application/octet-stream',
      byteLength: input.byteLength ?? 0,
      localPath: input.localPath,
      readOnly: input.readOnly,
    },
    mode,
    editableLayerCount: editableCount,
    flattenedPreviewOnly,
    retention,
    retentionKey: input.retentionKey ?? null,
    findings,
    externalReferences: [...(input.externalReferences ?? [])],
  });
}

export function markFindingResolved(
  report: ImportFidelityReport,
  findingId: string,
  action: ImportFidelityActionKind,
  detail: string,
  now = new Date().toISOString(),
): ImportFidelityReport {
  const findings = report.findings.map((finding) =>
    finding.id === findingId
      ? { ...finding, resolved: true, resolution: { action, detail, at: now } }
      : finding,
  );
  return { ...report, findings, summary: summarizeImportFidelity(findings) };
}

export function relinkExternalFinding(
  report: ImportFidelityReport,
  findingId: string,
  assetId: string,
  detail = 'Relinked to a local asset on this device.',
  now = new Date().toISOString(),
): ImportFidelityReport {
  const target = report.findings.find((f) => f.id === findingId);
  const refId = target?.externalRefId;
  const externalReferences = refId
    ? report.externalReferences.map((ref) =>
        ref.id === refId ? { ...ref, relinkedAssetId: assetId } : ref,
      )
    : report.externalReferences;
  const updated = markFindingResolved(report, findingId, 'relink', detail, now);
  return { ...updated, externalReferences };
}

function cloneBoxes(boxes: readonly EditableDesignBox[]): EditableDesignBox[] {
  return structuredClone(boxes) as EditableDesignBox[];
}

function matchesSourceFont(
  box: EditableDesignBox,
  sourceFont: string,
  sourceFontById?: Readonly<Record<string, string>>,
): boolean {
  const target = sourceFont.trim().toLowerCase();
  if (!target) return false;
  const isText = box.kind === 'text' || (typeof box.text === 'string' && box.text.length > 0);
  if (!isText) return false;
  const recorded = String(sourceFontById?.[box.id] ?? '').trim().toLowerCase();
  const declared = String(box.sourceFont ?? '').trim().toLowerCase();
  const current = String(box.font ?? '').trim().toLowerCase();
  return recorded === target || declared === target || current === target;
}

export function createFontSubstitutionSession(
  initialBoxes: readonly EditableDesignBox[],
  initialReport: ImportFidelityReport,
): FontSubstitutionState {
  const frozenBoxes = cloneBoxes(initialBoxes);
  const frozenReport = structuredClone(initialReport);
  const initialFontById: Record<string, string | undefined> = {};
  const sourceFontById: Record<string, string> = {};
  for (const box of frozenBoxes) {
    initialFontById[box.id] = typeof box.font === 'string' ? box.font : undefined;
    if (typeof box.sourceFont === 'string' && box.sourceFont.trim()) {
      sourceFontById[box.id] = box.sourceFont.trim();
    } else if (typeof box.font === 'string' && box.font.trim()) {
      sourceFontById[box.id] = box.font.trim();
    }
  }
  return {
    initialBoxes: frozenBoxes,
    initialReport: frozenReport,
    initialFontById,
    sourceFontById,
    currentBoxes: cloneBoxes(frozenBoxes),
    currentReport: structuredClone(frozenReport),
    appliedSubstitutions: [],
    knownSubstitutions: [],
    canUndoToInitial: false,
  };
}

export function previewFontSubstitution(
  state: FontSubstitutionState,
  sourceFont: string,
  replacementFont: string,
  liveBoxes?: readonly EditableDesignBox[],
): FontSubstitutionPreview {
  const baseBoxes = liveBoxes ?? state.currentBoxes;
  const affectedObjectIds: string[] = [];
  const previewBoxes = baseBoxes.map((box) => {
    if (!matchesSourceFont(box, sourceFont, state.sourceFontById)) return { ...box };
    affectedObjectIds.push(box.id);
    return {
      ...box,
      sourceFont: box.sourceFont ?? state.sourceFontById[box.id] ?? box.font ?? sourceFont,
      font: replacementFont,
    };
  });
  const count = affectedObjectIds.length;
  const summary =
    count === 0
      ? `No text objects match "${sourceFont}".`
      : count === 1
        ? `Replaces "${sourceFont}" with "${replacementFont}" on 1 object.`
        : `Replaces "${sourceFont}" with "${replacementFont}" across ${count} objects.`;
  return {
    sourceFont,
    replacementFont,
    affectedObjectIds,
    affectedCount: count,
    previewBoxes,
    summary,
  };
}

export function applyFontSubstitution(
  state: FontSubstitutionState,
  sourceFont: string,
  replacementFont: string,
  now = new Date().toISOString(),
  liveBoxes?: readonly EditableDesignBox[],
): FontSubstitutionApplyResult {
  const preview = previewFontSubstitution(state, sourceFont, replacementFont, liveBoxes);
  if (preview.affectedCount === 0) {
    const unchangedBoxes = cloneBoxes(liveBoxes ?? state.currentBoxes);
    return {
      applied: false,
      boxes: unchangedBoxes,
      report: structuredClone(state.currentReport),
      state: { ...state, currentBoxes: cloneBoxes(unchangedBoxes) },
      affectedObjectIds: [],
    };
  }
  const nextBoxes = cloneBoxes(preview.previewBoxes);
  const targetLower = sourceFont.trim().toLowerCase();
  const nextFindings = state.currentReport.findings.map((finding) => {
    if (finding.code === 'missing-font' && finding.sourceFont?.trim().toLowerCase() === targetLower) {
      return {
        ...finding,
        appliedFont: replacementFont,
        resolved: true,
        resolution: {
          action: 'substitute' as const,
          detail: `Substituted "${sourceFont}" with "${replacementFont}" across ${preview.affectedCount} object${preview.affectedCount === 1 ? '' : 's'}.`,
          at: now,
        },
      };
    }
    return finding;
  });
  const nextReport: ImportFidelityReport = {
    ...state.currentReport,
    findings: nextFindings,
    summary: summarizeImportFidelity(nextFindings),
  };
  const recorded: RecordedFontSubstitution = {
    sourceFont,
    replacementFont,
    affectedObjectIds: [...preview.affectedObjectIds],
    at: now,
  };
  const nextKnown = [
    ...state.knownSubstitutions.filter((s) => s.sourceFont.trim().toLowerCase() !== targetLower),
    recorded,
  ];
  const nextState: FontSubstitutionState = {
    ...state,
    currentBoxes: cloneBoxes(nextBoxes),
    currentReport: structuredClone(nextReport),
    appliedSubstitutions: [
      ...state.appliedSubstitutions.filter((s) => s.sourceFont.trim().toLowerCase() !== targetLower),
      recorded,
    ],
    knownSubstitutions: nextKnown,
    canUndoToInitial: true,
  };
  return {
    applied: true,
    boxes: nextBoxes,
    report: nextReport,
    state: nextState,
    affectedObjectIds: preview.affectedObjectIds,
  };
}

export function undoToInitialImport(
  state: FontSubstitutionState,
  liveBoxes?: readonly EditableDesignBox[],
): {
  boxes: EditableDesignBox[];
  report: ImportFidelityReport;
  state: FontSubstitutionState;
} {
  const substitutedIds = new Set(state.appliedSubstitutions.flatMap((entry) => entry.affectedObjectIds));
  const restoredBoxes = liveBoxes
    ? liveBoxes.map((box) => {
        if (!substitutedIds.has(box.id)) return { ...box };
        const initialFont = state.initialFontById[box.id];
        return {
          ...box,
          ...(initialFont !== undefined ? { font: initialFont } : {}),
        };
      })
    : cloneBoxes(state.initialBoxes);
  const restoredReport = structuredClone(state.initialReport);
  const nextState: FontSubstitutionState = {
    ...state,
    currentBoxes: cloneBoxes(restoredBoxes),
    currentReport: structuredClone(restoredReport),
    appliedSubstitutions: [],
    canUndoToInitial: false,
  };
  return { boxes: restoredBoxes, report: restoredReport, state: nextState };
}

/**
 * Keeps font substitution session state aligned with live canvas boxes after
 * native canvas undo AND redo (for example Cmd+Z then Cmd+Shift+Z through
 * fc.history), using knownSubstitutions so redo restores resolved state.
 */
export function reconcileFontSessionWithLiveBoxes(
  state: FontSubstitutionState,
  liveBoxes: readonly EditableDesignBox[],
): FontSubstitutionState {
  const candidates = state.knownSubstitutions.length > 0 ? state.knownSubstitutions : state.appliedSubstitutions;
  if (candidates.length === 0) {
    return { ...state, currentBoxes: cloneBoxes(liveBoxes) };
  }
  const byId = new Map(liveBoxes.map((b) => [b.id, b]));
  const active = candidates.filter((sub) =>
    sub.affectedObjectIds.some((id) => {
      const box = byId.get(id);
      if (!box) return false;
      return String(box.font ?? '') === sub.replacementFont && String(box.font ?? '') !== String(state.initialFontById[id] ?? '');
    }),
  );
  const activeByFont = new Map(active.map((s) => [s.sourceFont.trim().toLowerCase(), s]));
  const nextFindings = state.initialReport.findings.map((finding) => {
    if (finding.code === 'missing-font' && finding.sourceFont) {
      const matched = activeByFont.get(finding.sourceFont.trim().toLowerCase());
      if (matched) {
        const count = matched.affectedObjectIds.length;
        return {
          ...structuredClone(finding),
          appliedFont: matched.replacementFont,
          resolved: true,
          resolution: {
            action: 'substitute' as const,
            detail: `Substituted "${matched.sourceFont}" with "${matched.replacementFont}" across ${count} object${count === 1 ? '' : 's'}.`,
            at: matched.at,
          },
        };
      }
      return structuredClone(finding);
    }
    const existing = state.currentReport.findings.find((f) => f.id === finding.id);
    return existing ? structuredClone(existing) : structuredClone(finding);
  });
  const nextReport: ImportFidelityReport = {
    ...state.currentReport,
    findings: nextFindings,
    summary: summarizeImportFidelity(nextFindings),
  };
  return {
    ...state,
    currentBoxes: cloneBoxes(liveBoxes),
    currentReport: nextReport,
    appliedSubstitutions: active,
    canUndoToInitial: active.length > 0,
  };
}

function sanitizeLocator(locator: ImportFidelityLocator): ImportFidelityLocator {
  return {
    id: stripPrivatePaths(locator.id),
    pageIndex: locator.pageIndex,
    ...(locator.pageLabel ? { pageLabel: stripPrivatePaths(locator.pageLabel) } : {}),
    ...(locator.objectId ? { objectId: stripPrivatePaths(locator.objectId) } : {}),
    ...(locator.objectName ? { objectName: stripPrivatePaths(locator.objectName) } : {}),
    ...(locator.sourceNodeId ? { sourceNodeId: stripPrivatePaths(locator.sourceNodeId) } : {}),
    ...(locator.archivePart ? { archivePart: stripPrivatePaths(locator.archivePart) } : {}),
  };
}

function sanitizeSluggedId(rawId: string, safeHint?: string, prefix?: string): string {
  const stripped = stripPrivatePaths(rawId);
  if (safeHint && prefix && stripped.startsWith(prefix)) {
    return `${prefix}${slugPart(stripPrivatePaths(safeHint))}`;
  }
  return stripped.replace(/(?:^|(?<=[:/]))(?:c-)?(?:users|home|private|var|tmp|volumes)-[a-z0-9-]+/gi, (segment) => {
    const parts = segment.split('-').filter(Boolean);
    return parts.slice(-2).join('-') || 'item';
  });
}

function sanitizeFindingForSharing(finding: ImportFidelityFinding): ImportFidelityFinding {
  const safeSourceFont = finding.sourceFont ? stripPrivatePaths(finding.sourceFont) : undefined;
  const safeLocator = sanitizeLocator(finding.locator);
  const safeLocatorId =
    safeSourceFont && safeLocator.id.startsWith('font:')
      ? `font:${slugPart(safeSourceFont)}`
      : sanitizeSluggedId(safeLocator.id);
  const safeFindingId =
    safeSourceFont && finding.id.startsWith('finding:font:')
      ? `finding:font:${slugPart(safeSourceFont)}`
      : sanitizeSluggedId(finding.id);

  return {
    ...finding,
    id: safeFindingId,
    reason: stripPrivatePaths(finding.reason),
    locator: { ...safeLocator, id: safeLocatorId },
    affectedCapabilities: finding.affectedCapabilities.map((cap) => stripPrivatePaths(cap)),
    actions: finding.actions.map((action) => ({
      ...action,
      label: stripPrivatePaths(action.label),
      ...(action.disabledReason ? { disabledReason: stripPrivatePaths(action.disabledReason) } : {}),
      ...(action.sourceFont ? { sourceFont: stripPrivatePaths(action.sourceFont) } : {}),
      ...(action.externalRefId ? { externalRefId: stripPrivatePaths(action.externalRefId) } : {}),
    })),
    ...(safeSourceFont ? { sourceFont: safeSourceFont } : {}),
    ...(finding.appliedFont ? { appliedFont: stripPrivatePaths(finding.appliedFont) } : {}),
    ...(finding.externalRefId ? { externalRefId: stripPrivatePaths(finding.externalRefId) } : {}),
    ...(finding.externalRef
      ? { externalRef: /^file:/i.test(finding.externalRef) ? safeDisplayName(finding.externalRef) : stripPrivatePaths(finding.externalRef) }
      : {}),
    ...(finding.resolution
      ? {
          resolution: {
            ...finding.resolution,
            detail: stripPrivatePaths(finding.resolution.detail),
          },
        }
      : {}),
  };
}

export function sanitizeImportReportForSharing(
  report: ImportFidelityReport,
): SharedImportFidelityReport {
  const findings = report.findings.map(sanitizeFindingForSharing);
  return {
    schemaVersion: 1,
    id: stripPrivatePaths(report.id),
    createdAt: report.createdAt,
    format: report.format,
    adapter: stripPrivatePaths(report.adapter),
    source: {
      displayName: safeDisplayName(report.source.displayName),
      mediaType: report.source.mediaType,
      byteLength: report.source.byteLength,
      readOnly: report.source.readOnly === true,
      ...(report.source.sha256 ? { sha256: report.source.sha256 } : {}),
    },
    mode: report.mode,
    editableLayerCount: report.editableLayerCount,
    flattenedPreviewOnly: report.flattenedPreviewOnly,
    retention: {
      status: report.retention.status,
      availableAfterClose: report.retention.availableAfterClose,
      offlineCapable: report.retention.offlineCapable,
      readOnlySource: report.retention.readOnlySource,
      reason: stripPrivatePaths(report.retention.reason),
    },
    findings,
    externalReferenceCount: report.externalReferences.length,
    capabilities: structuredClone(report.capabilities),
    summary: summarizeImportFidelity(findings),
    sanitizedForSharing: true,
  };
}
