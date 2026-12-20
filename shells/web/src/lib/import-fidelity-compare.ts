// SPDX-License-Identifier: MPL-2.0
/**
 * Layered design and office import analyzers plus semantic and raster
 * round-trip comparison (Plan 429).
 *
 * Separates changes introduced at import from those introduced on export so
 * creators and downstream verification surfaces can pinpoint where a loss
 * entered the pipeline.
 */
import { readDocx, readPptx, type DocxParts, type PptxParts, type PptxReadNode, type XmlParser } from '@lolly/engine';
import {
  buildStandardActions,
  createImportFidelityReport,
  defaultRetentionState,
  inspectUntrustedSvgMarkup,
  stripPrivatePaths,
  type EditableDesignBox,
  type ExternalReferenceRecord,
  type ImportFidelityFinding,
  type ImportFidelityPhase,
  type ImportFidelityReport,
  type ImportModeKind,
  type SourceRetentionState,
} from './import-fidelity-core.ts';

export interface SemanticObjectRecord {
  locatorId: string;
  objectId: string;
  objectName: string;
  pageIndex: number;
  kind: 'text' | 'shape' | 'image' | 'group' | 'table' | 'unknown';
  editable: boolean;
  flattenedPreview?: boolean;
  text?: string;
  font?: string;
  fontSize?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rot?: number;
  fill?: string;
  fg?: string;
  hasClip?: boolean;
  effects?: string[];
  hasImage?: boolean;
  externalRef?: string;
}

export interface SemanticSnapshot {
  label: string;
  objects: SemanticObjectRecord[];
}

export interface SemanticRoundTripOptions {
  phase: ImportFidelityPhase;
  positionTolerancePx?: number;
  retention?: SourceRetentionState;
}

export interface RasterBuffer {
  width: number;
  height: number;
  /** Packed RGBA bytes (width * height * 4). */
  data: Uint8Array;
}

export interface RasterDiffResult {
  comparable: boolean;
  width: number;
  height: number;
  pixelCount: number;
  changedPixels: number;
  changedRatio: number;
  meanChannelDiff: number;
  maxChannelDiff: number;
  psnr: number;
  withinTolerance: boolean;
  diffBounds: { x: number; y: number; w: number; h: number } | null;
  reason?: string;
}

export interface RoundTripComparisonInput {
  sourceSnapshot: SemanticSnapshot;
  importedSnapshot: SemanticSnapshot;
  exportedReimportSnapshot?: SemanticSnapshot;
  retention?: SourceRetentionState;
  positionTolerancePx?: number;
  importRaster?: { expected: RasterBuffer; actual: RasterBuffer; channelTolerance?: number; maxChangedRatio?: number };
  exportRaster?: { expected: RasterBuffer; actual: RasterBuffer; channelTolerance?: number; maxChangedRatio?: number };
}

export interface RoundTripComparisonResult {
  importFindings: ImportFidelityFinding[];
  exportFindings: ImportFidelityFinding[];
  allFindings: ImportFidelityFinding[];
  importRasterDiff: RasterDiffResult | null;
  exportRasterDiff: RasterDiffResult | null;
  importChangedCount: number;
  exportChangedCount: number;
}

export interface AnalyzeSvgOptions {
  fileName: string;
  byteLength?: number;
  localPath?: string;
  readOnly?: boolean;
  knownFamilies?: readonly string[];
  retention?: SourceRetentionState;
  retentionKey?: string | null;
  flattenedPreviewOnly?: boolean;
  now?: string;
}

export interface AnalyzeOfficeOptions {
  fileName: string;
  byteLength?: number;
  localPath?: string;
  readOnly?: boolean;
  knownFamilies?: readonly string[];
  retention?: SourceRetentionState;
  retentionKey?: string | null;
  now?: string;
}

// ---------------------------------------------------------------------------
// Shared XML and string helpers (DOM-free for SVG; injected XmlParser for OOXML)
// ---------------------------------------------------------------------------

function normalizeFamily(raw: string): string {
  return raw
    .split(',')[0]!
    .replace(/^['"\s]+|['"\s]+$/g, '')
    .trim();
}

function isKnownFont(family: string, knownSet: ReadonlySet<string>): boolean {
  const norm = normalizeFamily(family).toLowerCase();
  if (!norm) return true;
  if (['sans', 'serif', 'mono', 'sans-serif', 'monospace', 'system-ui', 'inherit'].includes(norm)) {
    return true;
  }
  return knownSet.has(norm);
}

function readAttr(tagAttrs: string, name: string): string {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = re.exec(tagAttrs);
  return (m?.[1] ?? m?.[2] ?? '').trim();
}

function readStyleProp(styleText: string, prop: string): string {
  const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  const m = re.exec(styleText);
  return m?.[1]?.trim() ?? '';
}

function partToText(value: Uint8Array | string | undefined): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  return new TextDecoder('utf-8').decode(value);
}

function slug(value: string): string {
  return stripPrivatePaths(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

// ---------------------------------------------------------------------------
// Layered SVG design analyzer
// ---------------------------------------------------------------------------

const SUPPORTED_BLEND_MODES = new Set([
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
]);

const UNSUPPORTED_FILTER_PRIMITIVES = [
  'feTurbulence',
  'feDisplacementMap',
  'feConvolveMatrix',
  'feColorMatrix',
  'feMorphology',
  'feDiffuseLighting',
  'feSpecularLighting',
];

export function analyzeSvgDesignImport(
  svgMarkup: string,
  options: AnalyzeSvgOptions,
): ImportFidelityReport {
  const byteLength = options.byteLength ?? new TextEncoder().encode(svgMarkup).byteLength;
  const retention = options.retention ?? defaultRetentionState(byteLength, options.readOnly);
  const known = new Set((options.knownFamilies ?? ['sans', 'mono', 'display']).map((f) => f.trim().toLowerCase()));
  const inspection = inspectUntrustedSvgMarkup(svgMarkup, 0);
  const findings: ImportFidelityFinding[] = [];
  const externalRefs: ExternalReferenceRecord[] = [];
  let editableCount = 0;

  // Report stripped untrusted constructs.
  inspection.strippedConstructs.forEach((item, idx) => {
    findings.push({
      id: `finding:svg:untrusted:${idx}`,
      phase: 'import',
      status: 'unavailable',
      severity: 'warning',
      code: 'untrusted-content-removed',
      reason: `${item.detail} Active content in imported files is never executed.`,
      locator: {
        id: `page:0/security:${idx}`,
        pageIndex: 0,
        pageLabel: 'Page 1',
        objectName: item.kind,
      },
      affectedCapabilities: ['embedded-scripting', 'active-content'],
      recoverability: 'non-recoverable',
      actions: buildStandardActions(['retrieve-original'], retention),
    });
  });

  // Detect unsupported filter definitions by id.
  const unsupportedFilterIds = new Map<string, string>();
  for (const match of svgMarkup.matchAll(/<filter\b([^>]*)>([\s\S]*?)<\/filter>/gi)) {
    const filterId = readAttr(match[1] ?? '', 'id');
    const body = match[2] ?? '';
    const hit = UNSUPPORTED_FILTER_PRIMITIVES.find((prim) => new RegExp(`<${prim}\\b`, 'i').test(body));
    if (filterId && hit) {
      unsupportedFilterIds.set(filterId, hit);
    }
  }

  // Walk visual elements in the original SVG text (never executing or fetching anything).
  const elementRe = /<(text|rect|circle|ellipse|path|polygon|image|g)\b([^>]*?)\/?>/gi;
  let seq = 0;
  for (const match of svgMarkup.matchAll(elementRe)) {
    const tag = (match[1] ?? '').toLowerCase();
    const attrs = match[2] ?? '';
    seq += 1;
    const rawId = readAttr(attrs, 'id');
    const label = readAttr(attrs, 'data-name') || rawId || `${tag}-${seq}`;
    const objectId = rawId || `svg-${tag}-${seq}`;
    const locator = {
      id: `page:0/layer:${slug(objectId)}`,
      pageIndex: 0,
      pageLabel: 'Page 1',
      objectId,
      objectName: label,
      sourceNodeId: rawId || undefined,
    };
    const style = readAttr(attrs, 'style');

    if (tag === 'text' || tag === 'rect' || tag === 'circle' || tag === 'ellipse' || tag === 'path' || tag === 'polygon') {
      editableCount += 1;
    }

    // Missing font check on text nodes.
    if (tag === 'text') {
      const rawFont = readAttr(attrs, 'font-family') || readStyleProp(style, 'font-family');
      const family = normalizeFamily(rawFont);
      if (family && !isKnownFont(family, known)) {
        findings.push({
          id: `finding:svg:font:${slug(objectId)}`,
          phase: 'import',
          status: 'approximated',
          severity: 'warning',
          code: 'missing-font',
          reason: `Font "${family}" on "${label}" is not installed. Substitute a font across matching text objects or keep the fallback appearance.`,
          locator,
          affectedCapabilities: ['typography', 'line-breaks', 'text-metrics'],
          recoverability: 'substitutable',
          sourceFont: family,
          actions: buildStandardActions(['substitute', 'keep-appearance', 'retrieve-original'], retention, {
            sourceFont: family,
          }),
        });
      }
    }

    // Clipping / mask check.
    const clipPath = readAttr(attrs, 'clip-path') || readStyleProp(style, 'clip-path');
    const maskAttr = readAttr(attrs, 'mask') || readStyleProp(style, 'mask');
    if (clipPath || maskAttr) {
      findings.push({
        id: `finding:svg:clip:${slug(objectId)}`,
        phase: 'import',
        status: 'preserved',
        severity: 'warning',
        code: 'clipping-flattened',
        reason: `Clipping on "${label}" is kept as preserved artwork so its visible shape matches the source.`,
        locator,
        affectedCapabilities: ['clip-path', 'vector-editing'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }

    // External image check (inactive, zero fetches).
    if (tag === 'image') {
      const href = readAttr(attrs, 'href') || readAttr(attrs, 'xlink:href');
      if (/^(?:https?:|\/\/|file:|ftp:)/i.test(href)) {
        const refId = `ext-image-${externalRefs.length + 1}`;
        externalRefs.push({
          id: refId,
          locator,
          kind: 'image',
          rawRef: href,
          authorized: false,
          fetched: false,
        });
        findings.push({
          id: `finding:svg:ext:${slug(objectId)}`,
          phase: 'import',
          status: 'unavailable',
          severity: 'error',
          code: 'external-image-blocked',
          reason: `External image on "${label}" was kept inactive and not fetched. Relink a local copy or authorise loading it.`,
          locator,
          affectedCapabilities: ['external-media', 'offline-rendering'],
          recoverability: 'recoverable',
          externalRefId: refId,
          externalRef: href,
          actions: buildStandardActions(['relink', 'retrieve-original'], retention, { externalRefId: refId }),
        });
      } else if (href) {
        editableCount += 1;
      }
    }

    // Unsupported filter or blend mode effect check.
    const filterRef = readAttr(attrs, 'filter') || readStyleProp(style, 'filter');
    const filterIdMatch = /url\(\s*#([^)]+)\s*\)/i.exec(filterRef);
    const filterId = filterIdMatch?.[1]?.trim() ?? '';
    if (filterId && unsupportedFilterIds.has(filterId)) {
      const primitive = unsupportedFilterIds.get(filterId)!;
      findings.push({
        id: `finding:svg:effect:${slug(objectId)}`,
        phase: 'import',
        status: 'approximated',
        severity: 'warning',
        code: 'unsupported-effect',
        reason: `Filter effect "${filterId}" (${primitive}) on "${label}" is not natively editable and is approximated.`,
        locator,
        affectedCapabilities: ['effects', 'live-filters'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }
    const blend = (readStyleProp(style, 'mix-blend-mode') || '').toLowerCase();
    if (blend && !SUPPORTED_BLEND_MODES.has(blend)) {
      findings.push({
        id: `finding:svg:blend:${slug(objectId)}`,
        phase: 'import',
        status: 'approximated',
        severity: 'warning',
        code: 'unsupported-effect',
        reason: `Blend mode "${blend}" on "${label}" is not directly supported and falls back to normal compositing.`,
        locator,
        affectedCapabilities: ['effects', 'blend-mode'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }
  }

  // Include any remaining external refs discovered by the untrusted markup scanner (for example @import).
  for (const ref of inspection.externalRefs) {
    if (!externalRefs.some((existing) => existing.rawRef === ref.rawRef)) {
      externalRefs.push(ref);
      findings.push({
        id: `finding:svg:extref:${ref.id}`,
        phase: 'import',
        status: 'unavailable',
        severity: 'warning',
        code: 'external-reference-blocked',
        reason: `External ${ref.kind} reference was kept inactive and not fetched.`,
        locator: ref.locator,
        affectedCapabilities: ['external-media'],
        recoverability: 'recoverable',
        externalRefId: ref.id,
        externalRef: ref.rawRef,
        actions: buildStandardActions(['relink', 'retrieve-original'], retention, { externalRefId: ref.id }),
      });
    }
  }

  const mode: ImportModeKind = options.flattenedPreviewOnly
    ? 'flattened-preview'
    : findings.some((f) => f.status !== 'editable')
      ? 'mixed'
      : 'editable-layers';

  return createImportFidelityReport({
    createdAt: options.now,
    format: 'svg',
    adapter: 'svg-design',
    source: {
      displayName: options.fileName,
      mediaType: 'image/svg+xml',
      byteLength,
      localPath: options.localPath,
      readOnly: options.readOnly,
    },
    mode,
    editableLayerCount: editableCount,
    flattenedPreviewOnly: options.flattenedPreviewOnly,
    retention,
    retentionKey: options.retentionKey ?? null,
    findings,
    externalReferences: externalRefs,
  });
}

// ---------------------------------------------------------------------------
// Office PPTX analyzer (uses @lolly/engine's real readPptx)
// ---------------------------------------------------------------------------

function extractExternalRels(relsXml: string): Map<string, { target: string; type: string }> {
  const out = new Map<string, { target: string; type: string }>();
  for (const match of relsXml.matchAll(/<Relationship\b([^>]*)\/?\s*>/gi)) {
    const attrs = match[1] ?? '';
    const mode = readAttr(attrs, 'TargetMode');
    if (mode.toLowerCase() !== 'external') continue;
    const id = readAttr(attrs, 'Id');
    const target = readAttr(attrs, 'Target');
    const type = readAttr(attrs, 'Type');
    if (id && target) out.set(id, { target, type });
  }
  return out;
}

function collectPptxFontsFromNode(node: PptxReadNode): string[] {
  const fonts: string[] = [];
  if (node.type === 'text') {
    for (const para of node.paras) {
      for (const run of para.runs) {
        if (run.font) fonts.push(run.font);
      }
    }
  }
  return fonts;
}

export function analyzePptxOfficeImport(
  parts: PptxParts,
  parseXml: XmlParser,
  options: AnalyzeOfficeOptions,
): ImportFidelityReport {
  const byteLength = options.byteLength ?? 0;
  const retention = options.retention ?? defaultRetentionState(byteLength, options.readOnly);
  const known = new Set((options.knownFamilies ?? ['sans', 'mono', 'display']).map((f) => f.trim().toLowerCase()));
  const deck = readPptx(parts, parseXml);
  const findings: ImportFidelityFinding[] = [];
  const externalRefs: ExternalReferenceRecord[] = [];
  let editableCount = 0;

  for (const slide of deck.slides) {
    const slideIndex = Math.max(0, slide.index);
    const slideNumber = slideIndex + 1;
    const slidePart = `ppt/slides/slide${slideNumber}.xml`;
    const slideXml = partToText(parts[slidePart]);
    const relsPart = `ppt/slides/_rels/slide${slideNumber}.xml.rels`;
    const externalRels = extractExternalRels(partToText(parts[relsPart]));

    // Inspect each read node on the slide.
    slide.nodes.forEach((node, nodeIndex) => {
      const objectId = `slide-${slideNumber}-node-${nodeIndex + 1}`;
      const textSnippet =
        node.type === 'text'
          ? node.paras.map((p) => p.runs.map((r) => r.text).join('')).join(' ').trim().slice(0, 48)
          : '';
      const objectName = node.alt || textSnippet || `${node.type} ${nodeIndex + 1}`;
      const locator = {
        id: `slide:${slideIndex}/node:${nodeIndex + 1}`,
        pageIndex: slideIndex,
        pageLabel: `Slide ${slideNumber}`,
        objectId,
        objectName,
        archivePart: slidePart,
      };

      if (node.type === 'text' || node.type === 'shape' || node.type === 'table') {
        editableCount += 1;
      } else if (node.type === 'pic' && node.media) {
        editableCount += 1;
      }

      // Missing fonts.
      const runFonts = [...new Set(collectPptxFontsFromNode(node))];
      for (const font of runFonts) {
        if (!isKnownFont(font, known)) {
          findings.push({
            id: `finding:pptx:font:${slideIndex}:${nodeIndex}:${slug(font)}`,
            phase: 'import',
            status: 'approximated',
            severity: 'warning',
            code: 'missing-font',
            reason: `Font "${font}" on "${objectName}" is not installed on this device.`,
            locator,
            affectedCapabilities: ['typography', 'line-breaks', 'slide-reflow'],
            recoverability: 'substitutable',
            sourceFont: font,
            actions: buildStandardActions(['substitute', 'keep-appearance', 'retrieve-original'], retention, {
              sourceFont: font,
            }),
          });
        }
      }

      // Cropped / clipped pictures.
      if (node.type === 'pic' && node.srcRect) {
        findings.push({
          id: `finding:pptx:clip:${slideIndex}:${nodeIndex}`,
          phase: 'import',
          status: 'approximated',
          severity: 'warning',
          code: 'clipping-flattened',
          reason: `Picture crop on "${objectName}" is approximated inside its frame.`,
          locator,
          affectedCapabilities: ['image-crop', 'clip-path'],
          recoverability: 'appearance-only',
          actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
        });
      }

      // Picture without embedded media (likely external link or missing part).
      if (node.type === 'pic' && !node.media && !node.svg) {
        findings.push({
          id: `finding:pptx:pic-missing:${slideIndex}:${nodeIndex}`,
          phase: 'import',
          status: 'unavailable',
          severity: 'error',
          code: 'external-image-blocked',
          reason: `Image "${objectName}" has no embedded bytes and requires relinking.`,
          locator,
          affectedCapabilities: ['external-media'],
          recoverability: 'recoverable',
          actions: buildStandardActions(['relink', 'retrieve-original'], retention),
        });
      }

      // Unsupported SmartArt / Chart / OLE unknown node.
      if (node.type === 'unknown') {
        findings.push({
          id: `finding:pptx:unknown:${slideIndex}:${nodeIndex}`,
          phase: 'import',
          status: node.fallbackMedia ? 'preserved' : 'unavailable',
          severity: 'warning',
          code: 'unsupported-object',
          reason: node.fallbackMedia
            ? `"${objectName}" is kept as its fallback preview picture; its original SmartArt or chart structure is not editable.`
            : `"${objectName}" could not be converted to editable layers.`,
          locator,
          affectedCapabilities: ['smartart', 'chart-editing', 'layer-editing'],
          recoverability: node.fallbackMedia ? 'appearance-only' : 'non-recoverable',
          actions: buildStandardActions(
            node.fallbackMedia ? ['keep-appearance', 'retrieve-original'] : ['retrieve-original'],
            retention,
          ),
        });
      }
    });

    // External image relationships on the slide (kept inactive, zero fetches).
    for (const [relId, rel] of externalRels) {
      if (!/image/i.test(rel.type)) continue;
      const extId = `pptx-ext-${slideNumber}-${relId}`;
      const locator = {
        id: `slide:${slideIndex}/rel:${relId}`,
        pageIndex: slideIndex,
        pageLabel: `Slide ${slideNumber}`,
        objectId: `slide-${slideNumber}-ext-${relId}`,
        objectName: `External image (${relId})`,
        sourceNodeId: relId,
        archivePart: relsPart,
      };
      externalRefs.push({
        id: extId,
        locator,
        kind: 'image',
        rawRef: rel.target,
        authorized: false,
        fetched: false,
      });
      findings.push({
        id: `finding:pptx:ext:${slideIndex}:${relId}`,
        phase: 'import',
        status: 'unavailable',
        severity: 'error',
        code: 'external-image-blocked',
        reason: `External image link on Slide ${slideNumber} stays inactive and was not fetched. Relink a local image or authorise access.`,
        locator,
        affectedCapabilities: ['external-media', 'offline-rendering'],
        recoverability: 'recoverable',
        externalRefId: extId,
        externalRef: rel.target,
        actions: buildStandardActions(['relink', 'retrieve-original'], retention, { externalRefId: extId }),
      });
    }

    // Unsupported DrawingML effects (glow, reflection, softEdge, 3D scene) in slide XML.
    if (/<(?:[a-z0-9_]+:)?(?:glow|reflection|softEdge|scene3d|sp3d)\b/i.test(slideXml)) {
      findings.push({
        id: `finding:pptx:effect:${slideIndex}`,
        phase: 'import',
        status: 'approximated',
        severity: 'warning',
        code: 'unsupported-effect',
        reason: `Unsupported PowerPoint effects (such as glow, reflection, soft edge, or 3D) on Slide ${slideNumber} were approximated.`,
        locator: {
          id: `slide:${slideIndex}/effects`,
          pageIndex: slideIndex,
          pageLabel: `Slide ${slideNumber}`,
          objectId: slide.nodes[0] ? `slide-${slideNumber}-node-1` : undefined,
          objectName: `Slide ${slideNumber} effects`,
          archivePart: slidePart,
        },
        affectedCapabilities: ['effects', '3d-effects'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }
  }

  for (const [idx, warning] of (deck.warnings ?? []).entries()) {
    findings.push({
      id: `finding:pptx:warn:${idx}`,
      phase: 'import',
      status: 'approximated',
      severity: 'warning',
      code: warning.code || 'reader-warning',
      reason: warning.message,
      locator: {
        id: `deck/warning:${idx}`,
        pageIndex: warning.slideIndex ?? 0,
        pageLabel: warning.slideIndex !== undefined ? `Slide ${warning.slideIndex + 1}` : 'Deck',
        objectName: 'Presentation',
      },
      affectedCapabilities: ['completeness'],
      recoverability: 'appearance-only',
      actions: buildStandardActions(['retrieve-original'], retention),
    });
  }

  return createImportFidelityReport({
    createdAt: options.now,
    format: 'pptx',
    adapter: 'pptx-office',
    source: {
      displayName: options.fileName,
      mediaType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      byteLength,
      localPath: options.localPath,
      readOnly: options.readOnly,
    },
    mode: findings.some((f) => f.status !== 'editable') ? 'mixed' : 'editable-layers',
    editableLayerCount: editableCount,
    retention,
    retentionKey: options.retentionKey ?? null,
    findings,
    externalReferences: externalRefs,
  });
}

// ---------------------------------------------------------------------------
// Office DOCX analyzer (uses @lolly/engine's real readDocx)
// ---------------------------------------------------------------------------

export function analyzeDocxOfficeImport(
  parts: DocxParts,
  parseXml: XmlParser,
  options: AnalyzeOfficeOptions,
): ImportFidelityReport {
  const byteLength = options.byteLength ?? 0;
  const retention = options.retention ?? defaultRetentionState(byteLength, options.readOnly);
  const known = new Set((options.knownFamilies ?? ['sans', 'mono', 'display']).map((f) => f.trim().toLowerCase()));
  const doc = readDocx(parts, parseXml);
  const findings: ImportFidelityFinding[] = [];
  const externalRefs: ExternalReferenceRecord[] = [];
  const docXml = partToText(parts['word/document.xml']);
  const relsXml = partToText(parts['word/_rels/document.xml.rels']);

  // Missing fonts declared in word/document.xml.
  const seenFonts = new Set<string>();
  for (const match of docXml.matchAll(/<(?:\w+:)?rFonts\b([^>]*)\/?\s*>/gi)) {
    const attrs = match[1] ?? '';
    const font = readAttr(attrs, 'w:ascii') || readAttr(attrs, 'ascii') || readAttr(attrs, 'w:hAnsi');
    if (font && !isKnownFont(font, known) && !seenFonts.has(font.toLowerCase())) {
      seenFonts.add(font.toLowerCase());
      findings.push({
        id: `finding:docx:font:${slug(font)}`,
        phase: 'import',
        status: 'approximated',
        severity: 'warning',
        code: 'missing-font',
        reason: `Font "${font}" used in this Word document is not installed on this device.`,
        locator: {
          id: `doc/font:${slug(font)}`,
          pageIndex: 0,
          pageLabel: 'Document',
          objectName: font,
          archivePart: 'word/document.xml',
        },
        affectedCapabilities: ['typography', 'document-reflow'],
        recoverability: 'substitutable',
        sourceFont: font,
        actions: buildStandardActions(['substitute', 'keep-appearance', 'retrieve-original'], retention, {
          sourceFont: font,
        }),
      });
    }
  }

  // External image links (inactive, zero fetches).
  const externalRels = extractExternalRels(relsXml);
  for (const [relId, rel] of externalRels) {
    if (!/image/i.test(rel.type)) continue;
    const extId = `docx-ext-${relId}`;
    const locator = {
      id: `doc/rel:${relId}`,
      pageIndex: 0,
      pageLabel: 'Document',
      objectName: `External image (${relId})`,
      sourceNodeId: relId,
      archivePart: 'word/_rels/document.xml.rels',
    };
    externalRefs.push({
      id: extId,
      locator,
      kind: 'image',
      rawRef: rel.target,
      authorized: false,
      fetched: false,
    });
    findings.push({
      id: `finding:docx:ext:${relId}`,
      phase: 'import',
      status: 'unavailable',
      severity: 'error',
      code: 'external-image-blocked',
      reason: 'External image link in this Word document stays inactive and was not fetched.',
      locator,
      affectedCapabilities: ['external-media'],
      recoverability: 'recoverable',
      externalRefId: extId,
      externalRef: rel.target,
      actions: buildStandardActions(['relink', 'retrieve-original'], retention, { externalRefId: extId }),
    });
  }

  // Equations (OMML).
  if (/<(?:\w+:)?oMath\b/i.test(docXml)) {
    findings.push({
      id: 'finding:docx:omath',
      phase: 'import',
      status: 'unavailable',
      severity: 'warning',
      code: 'unsupported-effect',
      reason: 'Word equations (OMML) are not supported and were omitted from the imported text.',
      locator: {
        id: 'doc/equations',
        pageIndex: 0,
        pageLabel: 'Document',
        objectName: 'Equations',
        archivePart: 'word/document.xml',
      },
      affectedCapabilities: ['equations'],
      recoverability: 'non-recoverable',
      actions: buildStandardActions(['retrieve-original'], retention),
    });
  }

  if (doc.truncated) {
    findings.push({
      id: 'finding:docx:truncated',
      phase: 'import',
      status: 'approximated',
      severity: 'warning',
      code: 'document-truncated',
      reason: 'This Word document exceeded safety limits and was truncated on import.',
      locator: {
        id: 'doc/truncated',
        pageIndex: 0,
        pageLabel: 'Document',
        objectName: 'Document body',
        archivePart: 'word/document.xml',
      },
      affectedCapabilities: ['completeness'],
      recoverability: 'non-recoverable',
      actions: buildStandardActions(['retrieve-original'], retention),
    });
  }

  return createImportFidelityReport({
    createdAt: options.now,
    format: 'docx',
    adapter: 'docx-office',
    source: {
      displayName: options.fileName,
      mediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      byteLength,
      localPath: options.localPath,
      readOnly: options.readOnly,
    },
    mode: findings.some((f) => f.status !== 'editable') ? 'mixed' : 'editable-layers',
    editableLayerCount: doc.blocks.length,
    retention,
    retentionKey: options.retentionKey ?? null,
    findings,
    externalReferences: externalRefs,
  });
}

// ---------------------------------------------------------------------------
// Semantic round-trip comparator and RGBA raster comparator
// ---------------------------------------------------------------------------

function normalizeKind(box: EditableDesignBox): SemanticObjectRecord['kind'] {
  const k = String(box.kind ?? '').toLowerCase();
  if (k === 'text') return 'text';
  if (k === 'image') return 'image';
  if (k === 'group') return 'group';
  if (k === 'table') return 'table';
  if (k === 'box' || k === 'shape' || k === 'rect' || k === 'path') return 'shape';
  if (typeof box.text === 'string' && box.text.length > 0) return 'text';
  return 'unknown';
}

export function extractSemanticSnapshot(
  boxes: readonly EditableDesignBox[],
  options: { label: string; pageIndex?: number } = { label: 'snapshot' },
): SemanticSnapshot {
  const pageIndex = options.pageIndex ?? 0;
  const objects: SemanticObjectRecord[] = boxes.map((box, idx) => {
    const kind = normalizeKind(box);
    const effects: string[] = [];
    if (box.shadow && box.shadow !== 'none') effects.push(`shadow:${String(box.shadow)}`);
    if (typeof box.blur === 'number' && box.blur > 0) effects.push(`blur:${box.blur}`);
    if (typeof box.bgBlur === 'number' && box.bgBlur > 0) effects.push(`bgBlur:${box.bgBlur}`);
    return {
      locatorId: `page:${pageIndex}/layer:${slug(box.id || box.name || String(idx))}`,
      objectId: box.id,
      objectName: box.name || box.id || `Object ${idx + 1}`,
      pageIndex,
      kind,
      editable: box.flattenedPreview !== true,
      ...(box.flattenedPreview ? { flattenedPreview: true } : {}),
      ...(typeof box.text === 'string' ? { text: box.text } : {}),
      ...(typeof box.font === 'string' ? { font: box.font } : {}),
      ...(typeof box.fontSize === 'number' ? { fontSize: box.fontSize } : {}),
      ...(typeof box.x === 'number' ? { x: box.x } : {}),
      ...(typeof box.y === 'number' ? { y: box.y } : {}),
      ...(typeof box.w === 'number' ? { w: box.w } : {}),
      ...(typeof box.h === 'number' ? { h: box.h } : {}),
      ...(typeof box.rot === 'number' ? { rot: box.rot } : {}),
      ...(typeof box.fill === 'string' && box.fill ? { fill: box.fill } : {}),
      ...(typeof box.fg === 'string' && box.fg ? { fg: box.fg } : {}),
      ...(box.clip ? { hasClip: true } : {}),
      ...(effects.length ? { effects } : {}),
      ...(box.image ? { hasImage: true } : {}),
    };
  });
  return { label: options.label, objects };
}

export function compareSemanticRoundTrip(
  baseline: SemanticSnapshot,
  candidate: SemanticSnapshot,
  options: SemanticRoundTripOptions,
): ImportFidelityFinding[] {
  const phase = options.phase;
  const tol = options.positionTolerancePx ?? 2;
  const retention = options.retention ?? defaultRetentionState();
  const findings: ImportFidelityFinding[] = [];
  const byLocator = new Map(candidate.objects.map((o) => [o.locatorId, o]));
  const byObjectId = new Map(candidate.objects.map((o) => [o.objectId, o]));

  for (const base of baseline.objects) {
    const match = byLocator.get(base.locatorId) ?? byObjectId.get(base.objectId);
    const locator = {
      id: base.locatorId,
      pageIndex: base.pageIndex,
      pageLabel: `Page ${base.pageIndex + 1}`,
      objectId: match?.objectId ?? base.objectId,
      objectName: base.objectName,
    };

    if (!match) {
      findings.push({
        id: `rt:${phase}:dropped:${slug(base.locatorId)}`,
        phase,
        status: 'unavailable',
        severity: 'error',
        code: phase === 'export' ? 'export-object-dropped' : 'import-object-dropped',
        reason: `"${base.objectName}" did not survive ${phase}.`,
        locator,
        affectedCapabilities: ['layer-editing', 'completeness'],
        recoverability: retention.canRetrieveNow ? 'recoverable' : 'non-recoverable',
        actions: buildStandardActions(['retrieve-original'], retention),
      });
      continue;
    }

    // Flattening detection: editable object turned into flattened image/preview.
    if (base.editable && (!match.editable || (base.kind !== 'image' && match.kind === 'image'))) {
      findings.push({
        id: `rt:${phase}:flattened:${slug(base.locatorId)}`,
        phase,
        status: 'preserved',
        severity: 'warning',
        code: phase === 'export' ? 'export-flattened' : 'import-flattened',
        reason: `"${base.objectName}" became a preserved image during ${phase} and is no longer directly editable.`,
        locator,
        affectedCapabilities: ['layer-editing', base.kind === 'text' ? 'text-editing' : 'vector-editing'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }

    // Font family change.
    if (
      base.font &&
      match.font &&
      normalizeFamily(base.font).toLowerCase() !== normalizeFamily(match.font).toLowerCase()
    ) {
      findings.push({
        id: `rt:${phase}:font:${slug(base.locatorId)}`,
        phase,
        status: 'approximated',
        severity: 'warning',
        code: phase === 'export' ? 'export-font-changed' : 'missing-font',
        reason: `Font on "${base.objectName}" changed from "${base.font}" to "${match.font}" during ${phase}.`,
        locator,
        affectedCapabilities: ['typography', 'line-breaks'],
        recoverability: 'substitutable',
        sourceFont: base.font,
        appliedFont: match.font,
        actions: buildStandardActions(['substitute', 'keep-appearance', 'retrieve-original'], retention, {
          sourceFont: base.font,
        }),
      });
    }

    // Text content change.
    if (base.text !== undefined && match.text !== undefined && base.text !== match.text) {
      findings.push({
        id: `rt:${phase}:text:${slug(base.locatorId)}`,
        phase,
        status: 'approximated',
        severity: 'warning',
        code: phase === 'export' ? 'export-text-changed' : 'import-text-changed',
        reason: `Text wording on "${base.objectName}" changed during ${phase}.`,
        locator,
        affectedCapabilities: ['text-content'],
        recoverability: 'recoverable',
        actions: buildStandardActions(['retrieve-original'], retention),
      });
    }

    // Clipping loss.
    if (base.hasClip && !match.hasClip) {
      findings.push({
        id: `rt:${phase}:clip:${slug(base.locatorId)}`,
        phase,
        status: 'approximated',
        severity: 'warning',
        code: phase === 'export' ? 'export-clip-dropped' : 'clipping-flattened',
        reason: `Clipping on "${base.objectName}" did not carry across ${phase}.`,
        locator,
        affectedCapabilities: ['clip-path'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }

    // Effect loss.
    const baseEffects = base.effects ?? [];
    const matchEffects = new Set(match.effects ?? []);
    const lostEffects = baseEffects.filter((effect) => !matchEffects.has(effect));
    if (lostEffects.length > 0) {
      findings.push({
        id: `rt:${phase}:effect:${slug(base.locatorId)}`,
        phase,
        status: 'approximated',
        severity: 'warning',
        code: phase === 'export' ? 'export-effect-dropped' : 'unsupported-effect',
        reason: `Effects (${lostEffects.join(', ')}) on "${base.objectName}" were dropped during ${phase}.`,
        locator,
        affectedCapabilities: ['effects'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }

    // Missing external or embedded image.
    if ((base.hasImage || base.externalRef) && !match.hasImage) {
      findings.push({
        id: `rt:${phase}:image:${slug(base.locatorId)}`,
        phase,
        status: 'unavailable',
        severity: 'error',
        code: phase === 'export' ? 'export-image-lost' : 'external-image-blocked',
        reason: `Image media on "${base.objectName}" was unavailable after ${phase}.`,
        locator,
        affectedCapabilities: ['external-media', 'images'],
        recoverability: 'recoverable',
        ...(base.externalRef ? { externalRef: base.externalRef } : {}),
        actions: buildStandardActions(['relink', 'retrieve-original'], retention),
      });
    }

    // Geometry drift beyond tolerance.
    const diffs = [
      base.x !== undefined && match.x !== undefined ? Math.abs(base.x - match.x) : 0,
      base.y !== undefined && match.y !== undefined ? Math.abs(base.y - match.y) : 0,
      base.w !== undefined && match.w !== undefined ? Math.abs(base.w - match.w) : 0,
      base.h !== undefined && match.h !== undefined ? Math.abs(base.h - match.h) : 0,
    ];
    const maxDrift = Math.max(...diffs);
    if (maxDrift > tol) {
      findings.push({
        id: `rt:${phase}:geom:${slug(base.locatorId)}`,
        phase,
        status: 'approximated',
        severity: 'warning',
        code: phase === 'export' ? 'export-geometry-drift' : 'import-geometry-drift',
        reason: `Position or size of "${base.objectName}" shifted by ${Math.round(maxDrift * 10) / 10} px during ${phase}.`,
        locator,
        affectedCapabilities: ['layout', 'geometry'],
        recoverability: 'appearance-only',
        actions: buildStandardActions(['keep-appearance', 'retrieve-original'], retention),
      });
    }
  }

  return findings;
}

export function compareRasterBuffers(
  expected: RasterBuffer,
  actual: RasterBuffer,
  options: { channelTolerance?: number; maxChangedRatio?: number } = {},
): RasterDiffResult {
  if (expected.width !== actual.width || expected.height !== actual.height) {
    return {
      comparable: false,
      width: expected.width,
      height: expected.height,
      pixelCount: expected.width * expected.height,
      changedPixels: expected.width * expected.height,
      changedRatio: 1,
      meanChannelDiff: 255,
      maxChannelDiff: 255,
      psnr: 0,
      withinTolerance: false,
      diffBounds: null,
      reason: `Dimensions differ (${expected.width}x${expected.height} vs ${actual.width}x${actual.height}).`,
    };
  }
  const pixelCount = expected.width * expected.height;
  const expectedLen = pixelCount * 4;
  if (expected.data.byteLength < expectedLen || actual.data.byteLength < expectedLen) {
    return {
      comparable: false,
      width: expected.width,
      height: expected.height,
      pixelCount,
      changedPixels: pixelCount,
      changedRatio: 1,
      meanChannelDiff: 255,
      maxChannelDiff: 255,
      psnr: 0,
      withinTolerance: false,
      diffBounds: null,
      reason: 'Pixel buffer is shorter than width * height * 4.',
    };
  }

  const channelTol = options.channelTolerance ?? 2;
  const maxRatio = options.maxChangedRatio ?? 0.01;
  let changedPixels = 0;
  let sumDiff = 0;
  let sumSq = 0;
  let maxDiff = 0;
  let minX = expected.width;
  let minY = expected.height;
  let maxX = -1;
  let maxY = -1;

  for (let i = 0; i < pixelCount; i++) {
    const off = i * 4;
    let pixelChanged = false;
    for (let c = 0; c < 4; c++) {
      const d = Math.abs(expected.data[off + c]! - actual.data[off + c]!);
      sumDiff += d;
      sumSq += d * d;
      if (d > maxDiff) maxDiff = d;
      if (d > channelTol) pixelChanged = true;
    }
    if (pixelChanged) {
      changedPixels += 1;
      const x = i % expected.width;
      const y = Math.floor(i / expected.width);
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  const totalChannels = Math.max(1, pixelCount * 4);
  const meanChannelDiff = sumDiff / totalChannels;
  const mse = sumSq / totalChannels;
  const psnr = mse === 0 ? Number.POSITIVE_INFINITY : 10 * Math.log10((255 * 255) / mse);
  const changedRatio = pixelCount > 0 ? changedPixels / pixelCount : 0;
  const diffBounds =
    maxX >= minX && maxY >= minY
      ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
      : null;

  return {
    comparable: true,
    width: expected.width,
    height: expected.height,
    pixelCount,
    changedPixels,
    changedRatio,
    meanChannelDiff,
    maxChannelDiff: maxDiff,
    psnr,
    withinTolerance: changedRatio <= maxRatio,
    diffBounds,
  };
}

export function runRoundTripComparison(input: RoundTripComparisonInput): RoundTripComparisonResult {
  const importFindings = compareSemanticRoundTrip(input.sourceSnapshot, input.importedSnapshot, {
    phase: 'import',
    positionTolerancePx: input.positionTolerancePx,
    retention: input.retention,
  });

  const exportFindings = input.exportedReimportSnapshot
    ? compareSemanticRoundTrip(input.importedSnapshot, input.exportedReimportSnapshot, {
        phase: 'export',
        positionTolerancePx: input.positionTolerancePx,
        retention: input.retention,
      })
    : [];

  const importRasterDiff = input.importRaster
    ? compareRasterBuffers(input.importRaster.expected, input.importRaster.actual, {
        channelTolerance: input.importRaster.channelTolerance,
        maxChangedRatio: input.importRaster.maxChangedRatio,
      })
    : null;

  const exportRasterDiff = input.exportRaster
    ? compareRasterBuffers(input.exportRaster.expected, input.exportRaster.actual, {
        channelTolerance: input.exportRaster.channelTolerance,
        maxChangedRatio: input.exportRaster.maxChangedRatio,
      })
    : null;

  const allFindings = [...importFindings, ...exportFindings];
  return {
    importFindings,
    exportFindings,
    allFindings,
    importRasterDiff,
    exportRasterDiff,
    importChangedCount: importFindings.length,
    exportChangedCount: exportFindings.length,
  };
}
