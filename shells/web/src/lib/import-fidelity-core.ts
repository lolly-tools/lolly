// SPDX-License-Identifier: MPL-2.0
/**
 * Core types, format capability registry, summary logic, untrusted SVG
 * inspection, and path-sanitization primitives for Plan 429 import fidelity.
 *
 * Leaf module with zero imports from sibling fidelity modules so the
 * dependency graph stays strictly acyclic.
 */

export type ImportFidelityStatus = 'editable' | 'preserved' | 'approximated' | 'unavailable';
export type ImportFidelitySeverity = 'info' | 'warning' | 'error';
export type ImportFidelityPhase = 'import' | 'export';
export type ImportFidelityActionKind = 'relink' | 'substitute' | 'keep-appearance' | 'retrieve-original';
export type ImportFidelityRecoverability =
  | 'recoverable'
  | 'substitutable'
  | 'appearance-only'
  | 'non-recoverable';

export type ImportFormatId =
  | 'svg'
  | 'pdf'
  | 'ai'
  | 'pptx'
  | 'docx'
  | 'psd'
  | 'psb'
  | 'fig'
  | 'penpot'
  | 'idml'
  | 'indd'
  | 'affinity'
  | 'bannerbear'
  | 'dxf'
  | 'unknown';

export type ImportModeKind = 'editable-layers' | 'mixed' | 'flattened-preview' | 'unsupported';

export interface ImportFidelityLocator {
  id: string;
  pageIndex: number;
  pageLabel?: string;
  objectId?: string;
  objectName?: string;
  sourceNodeId?: string;
  archivePart?: string;
}

export interface ImportFidelityAction {
  kind: ImportFidelityActionKind;
  label: string;
  supported: boolean;
  disabledReason?: string;
  sourceFont?: string;
  externalRefId?: string;
}

export interface ImportFidelityResolution {
  action: ImportFidelityActionKind;
  detail: string;
  at: string;
}

export interface ImportFidelityFinding {
  id: string;
  phase: ImportFidelityPhase;
  status: ImportFidelityStatus;
  severity: ImportFidelitySeverity;
  code: string;
  reason: string;
  locator: ImportFidelityLocator;
  affectedCapabilities: string[];
  recoverability: ImportFidelityRecoverability;
  actions: ImportFidelityAction[];
  sourceFont?: string;
  appliedFont?: string;
  externalRefId?: string;
  externalRef?: string;
  resolved?: boolean;
  resolution?: ImportFidelityResolution;
}

export interface ExternalReferenceRecord {
  id: string;
  locator: ImportFidelityLocator;
  kind: 'image' | 'font' | 'link' | 'stylesheet';
  rawRef: string;
  authorized: boolean;
  fetched: boolean;
  relinkedAssetId?: string;
}

export type SourceRetentionStatus =
  | 'retained-persistent'
  | 'retained-session-only'
  | 'not-retained'
  | 'read-only-reference';

export interface SourceRetentionState {
  status: SourceRetentionStatus;
  canRetrieveNow: boolean;
  availableAfterClose: boolean;
  byteLength: number;
  sha256: string;
  storageKind: 'indexeddb' | 'memory' | 'none';
  reason: string;
  readOnlySource: boolean;
  offlineCapable: boolean;
  quotaDenied: boolean;
}

export interface SourceStoreEntry {
  key: string;
  bytes: Uint8Array;
  fileName: string;
  mediaType: string;
  sha256: string;
  storedAt: string;
}

export interface SourceByteStore {
  put(entry: SourceStoreEntry): Promise<void>;
  get(key: string): Promise<SourceStoreEntry | null>;
  delete(key: string): Promise<void>;
  isPersistent(): boolean;
  isOfflineCapable(): boolean;
}

export interface FormatDirectionCapabilities {
  supported: boolean;
  editableText: boolean;
  editableShapes: boolean;
  groups: boolean;
  clipping: 'editable' | 'preserved' | 'approximated' | 'unavailable';
  effects: 'editable' | 'preserved' | 'approximated' | 'unavailable';
  embeddedImages: boolean;
  externalReferences: 'inactive-until-authorised' | 'relink-only' | 'unavailable';
  multiPage: boolean;
  notes: string;
}

export interface FormatCapabilityRecord {
  format: ImportFormatId;
  label: string;
  category: 'layered-design' | 'office' | 'document' | 'cad' | 'unknown';
  import: FormatDirectionCapabilities;
  export: FormatDirectionCapabilities;
}

export interface ImportFidelitySummary {
  attentionCount: number;
  quiet: boolean;
  headline: string;
  importCount: number;
  exportCount: number;
  byStatus: Record<ImportFidelityStatus, number>;
}

export interface ImportSourceDescriptor {
  displayName: string;
  mediaType: string;
  byteLength: number;
  localPath?: string;
  readOnly?: boolean;
  sha256?: string;
}

export interface ImportFidelityReport {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  format: ImportFormatId;
  adapter: string;
  source: ImportSourceDescriptor;
  mode: ImportModeKind;
  editableLayerCount: number;
  flattenedPreviewOnly: boolean;
  retention: SourceRetentionState;
  retentionKey: string | null;
  findings: ImportFidelityFinding[];
  externalReferences: ExternalReferenceRecord[];
  capabilities: FormatCapabilityRecord;
  summary: ImportFidelitySummary;
}

export interface SharedImportFidelityReport {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  format: ImportFormatId;
  adapter: string;
  source: {
    displayName: string;
    mediaType: string;
    byteLength: number;
    readOnly: boolean;
    sha256?: string;
  };
  mode: ImportModeKind;
  editableLayerCount: number;
  flattenedPreviewOnly: boolean;
  retention: {
    status: SourceRetentionStatus;
    availableAfterClose: boolean;
    offlineCapable: boolean;
    readOnlySource: boolean;
    reason: string;
  };
  findings: ImportFidelityFinding[];
  externalReferenceCount: number;
  capabilities: FormatCapabilityRecord;
  summary: ImportFidelitySummary;
  sanitizedForSharing: true;
}

export interface EditableDesignBox {
  id: string;
  kind?: string;
  name?: string;
  text?: string;
  font?: string;
  fontSize?: number;
  weight?: string;
  fg?: string;
  bg?: string;
  fill?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rot?: number;
  opacity?: number;
  clip?: string;
  shadow?: string;
  blur?: number;
  image?: unknown;
  sourceFont?: string;
  flattenedPreview?: boolean;
  flattenedArtwork?: boolean;
  pageIndex?: number;
  pageLabel?: string;
  frameId?: string;
  [key: string]: unknown;
}

const NO_EXPORT: FormatDirectionCapabilities = {
  supported: false,
  editableText: false,
  editableShapes: false,
  groups: false,
  clipping: 'unavailable',
  effects: 'unavailable',
  embeddedImages: false,
  externalReferences: 'unavailable',
  multiPage: false,
  notes: 'This format is import-only in Lolly.',
};

function cap(
  supported: boolean,
  editableText: boolean,
  editableShapes: boolean,
  groups: boolean,
  clipping: FormatDirectionCapabilities['clipping'],
  effects: FormatDirectionCapabilities['effects'],
  embeddedImages: boolean,
  externalReferences: FormatDirectionCapabilities['externalReferences'],
  multiPage: boolean,
  notes: string,
): FormatDirectionCapabilities {
  return {
    supported,
    editableText,
    editableShapes,
    groups,
    clipping,
    effects,
    embeddedImages,
    externalReferences,
    multiPage,
    notes,
  };
}

export const FORMAT_CAPABILITIES: Record<ImportFormatId, FormatCapabilityRecord> = {
  svg: {
    format: 'svg',
    label: 'SVG',
    category: 'layered-design',
    import: cap(true, true, true, true, 'preserved', 'approximated', true, 'inactive-until-authorised', false,
      'Text and shapes stay editable; clipped paint preserves appearance as SVG artwork; scripts and foreignObject are removed.'),
    export: cap(true, true, true, true, 'editable', 'approximated', true, 'unavailable', false,
      'Exports vector SVG with embedded assets and optional text-to-path.'),
  },
  pdf: {
    format: 'pdf',
    label: 'PDF',
    category: 'document',
    import: cap(true, true, true, true, 'preserved', 'approximated', true, 'inactive-until-authorised', true,
      'Page vectors, text, and images import; clipped artwork stays preserved as SVG images and complex shading approximates.'),
    export: cap(true, true, true, false, 'preserved', 'approximated', true, 'unavailable', true,
      'Exports vector or print PDF with embedded fonts or outlines.'),
  },
  ai: {
    format: 'ai',
    label: 'Illustrator (.ai)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'preserved', 'approximated', true, 'inactive-until-authorised', true,
      'Reads PDF-compatible Illustrator streams through the PDF importer.'),
    export: NO_EXPORT,
  },
  pptx: {
    format: 'pptx',
    label: 'PowerPoint (.pptx)',
    category: 'office',
    import: cap(true, true, true, true, 'approximated', 'approximated', true, 'inactive-until-authorised', true,
      'Slides, text runs, shapes, tables, speaker notes, and embedded media import; SmartArt, OLE, and 3D effects degrade or require review.'),
    export: cap(true, true, true, false, 'approximated', 'approximated', true, 'unavailable', true,
      'Exports editable PowerPoint slides with speaker notes; custom canvas effects simplify on export.'),
  },
  docx: {
    format: 'docx',
    label: 'Word (.docx)',
    category: 'office',
    import: cap(true, true, false, false, 'unavailable', 'unavailable', true, 'inactive-until-authorised', false,
      'Reads headings, paragraphs, lists, tables, footnotes, and embedded pictures; OMML equations and drawings are omitted.'),
    export: cap(true, true, false, false, 'unavailable', 'unavailable', true, 'unavailable', false,
      'Exports structured Word documents from prose and tables.'),
  },
  psd: {
    format: 'psd',
    label: 'Photoshop (.psd)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'preserved', 'approximated', true, 'relink-only', false,
      'Text, shapes, and paths stay editable; raster layers preserve pixels; smart objects and unsupported effects approximate.'),
    export: cap(true, false, false, true, 'unavailable', 'unavailable', true, 'unavailable', false,
      'Writes layered raster PSD output.'),
  },
  psb: {
    format: 'psb',
    label: 'Photoshop Large (.psb)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'preserved', 'approximated', true, 'relink-only', false,
      'Same layer support as PSD for large documents.'),
    export: NO_EXPORT,
  },
  fig: {
    format: 'fig',
    label: 'Figma (.fig)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'approximated', 'approximated', true, 'inactive-until-authorised', true,
      'Decodes local Figma Kiwi binary files on this device without a Figma account.'),
    export: NO_EXPORT,
  },
  penpot: {
    format: 'penpot',
    label: 'Penpot (.penpot)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'preserved', 'approximated', true, 'inactive-until-authorised', true,
      'Native .penpot keeps flex and grid layouts; legacy ZIP exports import fixed positions.'),
    export: cap(true, true, true, true, 'preserved', 'approximated', true, 'unavailable', true,
      'Exports Penpot packages for round-trip editing.'),
  },
  idml: {
    format: 'idml',
    label: 'InDesign Markup (.idml)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'approximated', 'unavailable', true, 'relink-only', true,
      'Spreads, styles, master items, and tables import; linked photos require relinking and effects are not carried.'),
    export: cap(true, true, true, true, 'approximated', 'unavailable', true, 'unavailable', true,
      'Exports IDML spreads for round-trip work in InDesign.'),
  },
  indd: {
    format: 'indd',
    label: 'InDesign (.indd)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'approximated', 'unavailable', true, 'relink-only', true,
      'Converted on-device to IDML via bundled WebAssembly; spacing and effects may differ.'),
    export: NO_EXPORT,
  },
  affinity: {
    format: 'affinity',
    label: 'Affinity (.af)',
    category: 'layered-design',
    import: cap(true, true, true, true, 'approximated', 'approximated', true, 'relink-only', true,
      'Opens editable layers when readable; falls back honestly to the embedded preview picture when layers cannot be read.'),
    export: NO_EXPORT,
  },
  bannerbear: {
    format: 'bannerbear',
    label: 'Bannerbear V5 (.json)',
    category: 'layered-design',
    import: cap(true, true, true, false, 'unavailable', 'unavailable', false, 'inactive-until-authorised', false,
      'Imports text, rectangles, circles, and image containers; external image URLs are listed without fetching.'),
    export: NO_EXPORT,
  },
  dxf: {
    format: 'dxf',
    label: 'AutoCAD DXF (.dxf)',
    category: 'cad',
    import: cap(true, true, true, true, 'unavailable', 'unavailable', false, 'relink-only', false,
      'Imports vector layers and text; SHX fonts, XREFs, paper space, and hatches are reported.'),
    export: cap(true, true, true, true, 'unavailable', 'unavailable', false, 'unavailable', false,
      'Exports vector DXF at real scale.'),
  },
  unknown: {
    format: 'unknown',
    label: 'Unsupported file',
    category: 'unknown',
    import: cap(false, false, false, false, 'unavailable', 'unavailable', false, 'unavailable', false,
      'This file format is not supported by an editable import adapter.'),
    export: NO_EXPORT,
  },
};

export function detectImportFormat(fileName: string, mediaType = ''): ImportFormatId {
  const lower = fileName.trim().toLowerCase();
  const mime = mediaType.trim().toLowerCase();
  if (lower.endsWith('.svg') || mime === 'image/svg+xml') return 'svg';
  if (lower.endsWith('.pdf') || mime === 'application/pdf') return 'pdf';
  if (lower.endsWith('.ai') || mime === 'application/illustrator') return 'ai';
  if (
    lower.endsWith('.pptx') ||
    mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    return 'pptx';
  }
  if (
    lower.endsWith('.docx') ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (lower.endsWith('.psd')) return 'psd';
  if (lower.endsWith('.psb')) return 'psb';
  if (lower.endsWith('.fig')) return 'fig';
  if (lower.endsWith('.penpot')) return 'penpot';
  if (lower.endsWith('.idml')) return 'idml';
  if (lower.endsWith('.indd') || lower.endsWith('.indt')) return 'indd';
  if (/\.(af|afdesign|afphoto|afpub|aftemplate)$/.test(lower)) return 'affinity';
  if (lower.endsWith('.json') || mime === 'application/json') return 'bannerbear';
  if (lower.endsWith('.dxf')) return 'dxf';
  return 'unknown';
}

export function describeRetentionHonesty(retention: SourceRetentionState): string {
  if (retention.status === 'retained-persistent') {
    const readOnlyTail = retention.readOnlySource
      ? ' The original file was read-only and stays untouched.'
      : '';
    return `A copy of the original file is saved on this device and stays available after you close this tab, including offline.${readOnlyTail}`;
  }
  if (retention.status === 'retained-session-only') {
    return 'A copy of the original file is kept only while this tab stays open. It will not be available after closing.';
  }
  if (retention.status === 'read-only-reference') {
    return 'The source is read-only and was not copied into local storage. Keep the original file where you opened it; recovery is not available after closing.';
  }
  if (retention.quotaDenied) {
    return 'Browser storage quota prevented saving a copy of the original file. Recovery is unavailable until you free space or reopen the original file.';
  }
  return retention.reason || 'A copy of the original file was not retained. Keep the original file if you need to re-import it later.';
}

export function defaultRetentionState(byteLength = 0, readOnlySource = false): SourceRetentionState {
  return {
    status: readOnlySource ? 'read-only-reference' : 'not-retained',
    canRetrieveNow: false,
    availableAfterClose: false,
    byteLength,
    sha256: '',
    storageKind: 'none',
    reason: readOnlySource
      ? 'The source is read-only and no local copy was retained after closing.'
      : 'No copy of the original file was saved on this device.',
    readOnlySource,
    offlineCapable: false,
    quotaDenied: false,
  };
}

const SMALL_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

function countPhrase(n: number): string {
  if (n >= 1 && n < SMALL_WORDS.length) return SMALL_WORDS[n]!;
  return String(n);
}

export function isAttentionFinding(finding: ImportFidelityFinding): boolean {
  if (finding.resolved) return false;
  return finding.status !== 'editable' || finding.severity !== 'info';
}

export function summarizeImportFidelity(findings: readonly ImportFidelityFinding[]): ImportFidelitySummary {
  const byStatus: Record<ImportFidelityStatus, number> = {
    editable: 0,
    preserved: 0,
    approximated: 0,
    unavailable: 0,
  };
  let attentionCount = 0;
  let importCount = 0;
  let exportCount = 0;

  for (const finding of findings) {
    byStatus[finding.status] += 1;
    if (isAttentionFinding(finding)) {
      attentionCount += 1;
      if (finding.phase === 'export') exportCount += 1;
      else importCount += 1;
    }
  }

  const quiet = attentionCount === 0;
  const headline = quiet
    ? ''
    : attentionCount === 1
      ? 'One item needs attention'
      : `${countPhrase(attentionCount)} items need attention`;

  return { attentionCount, quiet, headline, importCount, exportCount, byStatus };
}

export function buildStandardActions(
  kinds: readonly ImportFidelityActionKind[],
  retention: SourceRetentionState,
  extras: { sourceFont?: string; externalRefId?: string } = {},
): ImportFidelityAction[] {
  const labels: Record<ImportFidelityActionKind, string> = {
    relink: 'Relink',
    substitute: 'Substitute',
    'keep-appearance': 'Keep appearance',
    'retrieve-original': 'Retrieve original',
  };
  return kinds.map((kind) => {
    if (kind === 'retrieve-original') {
      return {
        kind,
        label: labels[kind],
        supported: retention.canRetrieveNow,
        ...(retention.canRetrieveNow ? {} : { disabledReason: describeRetentionHonesty(retention) }),
      };
    }
    return {
      kind,
      label: labels[kind],
      supported: true,
      ...(kind === 'substitute' && extras.sourceFont ? { sourceFont: extras.sourceFont } : {}),
      ...(kind === 'relink' && extras.externalRefId ? { externalRefId: extras.externalRefId } : {}),
    };
  });
}

// Match private filesystem paths including directory/file names with spaces.
// Paths with a file extension stop right after the extension so trailing prose
// ("...poster.svg after closing.") stays intact. Extensionless paths stop at
// quotes, punctuation, or line breaks.
const FILE_URI_RE =
  /file:\/\/\/?(?:[^\r\n"'<>|*?]+?\.[A-Za-z0-9]{1,8}(?=$|[\s"'<>),;:!?])|[^\s"'<>)]+)/gi;
const WINDOWS_PATH_RE =
  /\b[A-Za-z]:\\(?:[^\r\n"'<>|*?]+?\.[A-Za-z0-9]{1,8}(?=$|[\s"'<>),;:!?])|[^\s"'<>|*?,;]+)/g;
const UNC_PATH_RE =
  /\\\\[A-Za-z0-9._-]+\\(?:[^\r\n"'<>|*?]+?\.[A-Za-z0-9]{1,8}(?=$|[\s"'<>),;:!?])|[^\s"'<>|*?,;]+)/g;
const UNIX_PRIVATE_PATH_RE =
  /(?:^|(?<=[\s"'(=:]))(?:\/(?:Users|home|private|var|tmp|Volumes|mnt|media|opt|root)\/|~\/)(?:[^\r\n"'<>|*?]+?\.[A-Za-z0-9]{1,8}(?=$|[\s"'<>),;:!?])|[^\r\n"'<>),;]+)/g;

export function safeDisplayName(rawName: string): string {
  const cleaned = rawName.trim().replace(/^file:\/\//i, '');
  const parts = cleaned.split(/[/\\]+/).filter(Boolean);
  const leaf = parts[parts.length - 1] || 'imported-file';
  return leaf.slice(0, 180);
}

export function stripPrivatePaths(text: string): string {
  if (!text) return text;
  return text
    .replace(FILE_URI_RE, (match) => safeDisplayName(match))
    .replace(UNC_PATH_RE, (match) => safeDisplayName(match))
    .replace(WINDOWS_PATH_RE, (match) => safeDisplayName(match))
    .replace(UNIX_PRIVATE_PATH_RE, (match) => safeDisplayName(match));
}

export function createImportFidelityReport(input: {
  id?: string;
  createdAt?: string;
  format: ImportFormatId;
  adapter: string;
  source: ImportSourceDescriptor;
  mode: ImportModeKind;
  editableLayerCount: number;
  flattenedPreviewOnly?: boolean;
  retention?: SourceRetentionState;
  retentionKey?: string | null;
  findings: ImportFidelityFinding[];
  externalReferences?: ExternalReferenceRecord[];
}): ImportFidelityReport {
  const flattenedPreviewOnly = input.flattenedPreviewOnly === true || input.mode === 'flattened-preview';
  const editableLayerCount = flattenedPreviewOnly ? 0 : Math.max(0, input.editableLayerCount);
  const retention = input.retention ?? defaultRetentionState(input.source.byteLength, input.source.readOnly);

  // Guard invariant: never represent a flattened preview as editable layers.
  const findings = input.findings.map((finding) => {
    if (flattenedPreviewOnly && finding.status === 'editable') {
      return { ...finding, status: 'preserved' as const };
    }
    return finding;
  });

  if (flattenedPreviewOnly && !findings.some((f) => f.code === 'flattened-preview-only')) {
    findings.unshift({
      id: 'finding:flattened-preview-only',
      phase: 'import',
      status: 'preserved',
      severity: 'warning',
      code: 'flattened-preview-only',
      reason: 'Imported as a flattened preview picture, not editable layers.',
      locator: {
        id: 'page:0/preview',
        pageIndex: 0,
        pageLabel: 'Page 1',
        objectName: 'Flattened preview',
      },
      affectedCapabilities: ['layer-editing', 'text-editing', 'vector-editing'],
      recoverability: retention.canRetrieveNow ? 'appearance-only' : 'non-recoverable',
      actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
    });
  }

  return {
    schemaVersion: 1,
    id: input.id ?? `import-fidelity:${input.format}:${input.createdAt ?? 'session'}`,
    createdAt: input.createdAt ?? new Date().toISOString(),
    format: input.format,
    adapter: input.adapter,
    source: {
      ...input.source,
      displayName: safeDisplayName(input.source.displayName),
      ...(retention.sha256 ? { sha256: retention.sha256 } : {}),
    },
    mode: flattenedPreviewOnly ? 'flattened-preview' : input.mode,
    editableLayerCount,
    flattenedPreviewOnly,
    retention,
    retentionKey: input.retentionKey ?? null,
    findings,
    externalReferences: [...(input.externalReferences ?? [])],
    capabilities: FORMAT_CAPABILITIES[input.format] ?? FORMAT_CAPABILITIES.unknown,
    summary: summarizeImportFidelity(findings),
  };
}

const EXTERNAL_URI_RE = /^(?:https?:|\/\/|file:|ftp:)/i;
const CSS_URL_RE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]+))\s*\)/gi;
const CSS_IMPORT_RE = /@import\s+(?:url\(\s*)?(?:"([^"]*)"|'([^']*)'|([^\s;)]+))[^;]*;?/gi;
const CSS_IMAGE_SET_RE = /(?:-webkit-)?image-set\s*\(/gi;
const SVG_ANIM_PAIR_RE = /<(animate|set|animateTransform|animateMotion|mpath)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
const SVG_ANIM_SELF_RE = /<(animate|set|animateTransform|animateMotion|mpath)\b([^>]*)\/>/gi;

export interface CssUrlScrubResult {
  cleaned: string;
  strippedUrls: string[];
}

/** Decode CSS Syntax Level 3 backslash escapes and strip CSS comments. */
export function decodeCssEscapes(input: string): string {
  if (!input) return input;
  const noComments = input.replace(/\/\*[\s\S]*?\*\//g, '');
  if (!noComments.includes('\\')) return noComments;
  return noComments
    .replace(/\\([0-9a-fA-F]{1,6})[ \t\r\n\f]?/g, (_full, hex: string) => {
      const code = Number.parseInt(hex, 16);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return '\uFFFD';
      return String.fromCodePoint(code);
    })
    .replace(/\\([^\r\n\f])/g, '$1');
}

function isSafeCssRef(raw: string): boolean {
  const trimmed = raw.trim();
  return !trimmed || trimmed.startsWith('#') || /^data:/i.test(trimmed);
}

/** Scrub external string literals and url(...) inside image-set(...) / -webkit-image-set(...). */
function scrubImageSetCalls(css: string, strippedUrls: string[]): string {
  CSS_IMAGE_SET_RE.lastIndex = 0;
  let out = '';
  let cursor = 0;
  for (let match = CSS_IMAGE_SET_RE.exec(css); match !== null; match = CSS_IMAGE_SET_RE.exec(css)) {
    const start = match.index;
    const argsStart = start + match[0].length;
    let depth = 1;
    let i = argsStart;
    let quote = '';
    while (i < css.length && depth > 0) {
      const ch = css[i]!;
      if (quote) {
        if (ch === quote && css[i - 1] !== '\\') quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '(') {
        depth += 1;
      } else if (ch === ')') {
        depth -= 1;
      }
      i += 1;
    }
    const end = i;
    const body = css.slice(argsStart, depth === 0 ? end - 1 : end);
    const localStripped: string[] = [];

    // Inspect url(...) inside image-set.
    for (const urlMatch of body.matchAll(CSS_URL_RE)) {
      const raw = (urlMatch[1] ?? urlMatch[2] ?? urlMatch[3] ?? '').trim();
      if (!isSafeCssRef(raw)) localStripped.push(raw);
    }
    // Inspect bare quoted string URLs inside image-set("https://..." 1x, ...), excluding type("image/...").
    const bodyWithoutType = body.replace(/type\s*\(\s*(?:"[^"]*"|'[^']*')\s*\)/gi, '');
    const bodyWithoutUrl = bodyWithoutType.replace(CSS_URL_RE, '');
    for (const strMatch of bodyWithoutUrl.matchAll(/"([^"]*)"|'([^']*)'/g)) {
      const raw = (strMatch[1] ?? strMatch[2] ?? '').trim();
      if (raw && !isSafeCssRef(raw)) localStripped.push(raw);
    }

    out += css.slice(cursor, start);
    if (localStripped.length > 0) {
      strippedUrls.push(...localStripped);
      out += 'none';
    } else {
      out += css.slice(start, end);
    }
    cursor = end;
    CSS_IMAGE_SET_RE.lastIndex = end;
  }
  out += css.slice(cursor);
  return out;
}

/**
 * Strip external CSS url(...), image-set(...), -webkit-image-set(...), and
 * @import references, including CSS backslash-escaped spellings such as
 * `\75 rl(...)` or `u\72 l(...)`, while preserving local #fragment and
 * embedded data: URIs. Used by both untrusted markup inspection and the live
 * SVG sanitizer before mounting into the document.
 */
export function scrubExternalCssUrls(value: string): CssUrlScrubResult {
  const strippedUrls: string[] = [];
  if (!value) return { cleaned: value, strippedUrls };
  const decoded = decodeCssEscapes(value);
  const hasUrlOrImport = /url\s*\(|@import\b|(?:-webkit-)?image-set\s*\(/i.test(decoded);
  if (!hasUrlOrImport) return { cleaned: value, strippedUrls };

  // Scrub on the decoded form so escaped url(...) / image-set(...) / @import cannot evade matching.
  let cleaned = decoded.replace(CSS_IMPORT_RE, (full, dq?: string, sq?: string, bare?: string) => {
    const raw = (dq ?? sq ?? bare ?? '').trim();
    if (!raw) return full;
    strippedUrls.push(raw);
    return '';
  });
  cleaned = scrubImageSetCalls(cleaned, strippedUrls);
  cleaned = cleaned.replace(CSS_URL_RE, (full, dq?: string, sq?: string, bare?: string) => {
    const raw = (dq ?? sq ?? bare ?? '').trim();
    if (isSafeCssRef(raw)) return full;
    strippedUrls.push(raw);
    return 'none';
  });
  if (strippedUrls.length === 0 && !value.includes('\\') && !value.includes('/*')) {
    return { cleaned: value, strippedUrls };
  }
  return { cleaned, strippedUrls };
}

export interface UntrustedSvgInspection {
  sanitizedMarkup: string;
  strippedConstructs: Array<{
    kind: 'script' | 'foreignObject' | 'event-handler' | 'javascript-uri' | 'svg-animation';
    detail: string;
  }>;
  externalRefs: ExternalReferenceRecord[];
}

export function inspectUntrustedSvgMarkup(svgMarkup: string, pageIndex = 0): UntrustedSvgInspection {
  const strippedConstructs: UntrustedSvgInspection['strippedConstructs'] = [];
  const externalRefs: ExternalReferenceRecord[] = [];
  const pushExternalRef = (rawRef: string, defaultKind: ExternalReferenceRecord['kind'], labelPrefix: string): void => {
    const index = externalRefs.length + 1;
    const isFont = /\.(woff2?|ttf|otf)(\?|#|$)/i.test(rawRef);
    const isCss = /\.css(\?|#|$)/i.test(rawRef);
    const kind: ExternalReferenceRecord['kind'] = isFont ? 'font' : isCss ? 'stylesheet' : defaultKind;
    externalRefs.push({
      id: `ext-ref-${index}`,
      locator: {
        id: `page:${pageIndex}/external:${index}`,
        pageIndex,
        pageLabel: `Page ${pageIndex + 1}`,
        objectName: `${labelPrefix} ${index}`,
      },
      kind,
      rawRef,
      authorized: false,
      fetched: false,
    });
  };
  let sanitized = svgMarkup;

  sanitized = sanitized.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, () => {
    strippedConstructs.push({ kind: 'script', detail: 'Removed embedded <script> element.' });
    return '';
  });
  sanitized = sanitized.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, () => {
    strippedConstructs.push({ kind: 'foreignObject', detail: 'Removed <foreignObject> embedded HTML.' });
    return '';
  });

  // Strip SVG animation elements that can mutate href/xlink:href/style to external URLs at runtime.
  const inspectAnimAttrs = (tag: string, attrs: string): void => {
    strippedConstructs.push({
      kind: 'svg-animation',
      detail: `Removed SVG animation element <${tag}>.`,
    });
    for (const urlMatch of attrs.matchAll(/(?:https?:|\/\/|file:|ftp:)[^\s"'<>);]+/gi)) {
      pushExternalRef(urlMatch[0]!, 'image', `Animated <${tag}> reference`);
    }
  };
  sanitized = sanitized.replace(SVG_ANIM_PAIR_RE, (_full, tag: string, attrs: string) => {
    inspectAnimAttrs(tag, attrs);
    return '';
  });
  sanitized = sanitized.replace(SVG_ANIM_SELF_RE, (_full, tag: string, attrs: string) => {
    inspectAnimAttrs(tag, attrs);
    return '';
  });

  sanitized = sanitized.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, (match) => {
    const attr = match.trim().split('=')[0] || 'on*';
    strippedConstructs.push({ kind: 'event-handler', detail: `Removed inline event handler ${attr}.` });
    return '';
  });
  sanitized = sanitized.replace(
    /\s+(xlink:href|href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (full, attrName: string, dq?: string, sq?: string) => {
      const rawValue = (dq ?? sq ?? '').trim();
      if (/^javascript:/i.test(rawValue)) {
        strippedConstructs.push({ kind: 'javascript-uri', detail: `Removed javascript: URI in ${attrName}.` });
        return '';
      }
      if (EXTERNAL_URI_RE.test(rawValue)) {
        pushExternalRef(rawValue, 'image', 'External reference');
        return '';
      }
      return full;
    },
  );

  // Neutralize @import and external url(...) (including CSS escape spellings) in <style> blocks.
  sanitized = sanitized.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (_full, openTag: string, cssBody: string, closeTag: string) => {
      const scrubbed = scrubExternalCssUrls(cssBody);
      for (const url of scrubbed.strippedUrls) {
        pushExternalRef(url, 'stylesheet', 'External CSS resource');
      }
      return `${openTag}${scrubbed.cleaned}${closeTag}`;
    },
  );
  sanitized = sanitized.replace(
    /\s+(style|fill|stroke|filter|clip-path|mask|marker|marker-start|marker-mid|marker-end|cursor)\s*=\s*("([^"]*)"|'([^']*)')/gi,
    (full, attrName: string, _quoted: string, dq?: string, sq?: string) => {
      const rawValue = dq ?? sq ?? '';
      const scrubbed = scrubExternalCssUrls(rawValue);
      if (scrubbed.strippedUrls.length === 0) return full;
      for (const url of scrubbed.strippedUrls) {
        if (/^javascript:/i.test(url)) {
          strippedConstructs.push({ kind: 'javascript-uri', detail: `Removed javascript: URL in ${attrName}.` });
        } else {
          pushExternalRef(url, 'image', `External ${attrName} resource`);
        }
      }
      const quote = dq !== undefined ? '"' : "'";
      return ` ${attrName}=${quote}${scrubbed.cleaned}${quote}`;
    },
  );

  return { sanitizedMarkup: sanitized, strippedConstructs, externalRefs };
}

export function slugPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}
