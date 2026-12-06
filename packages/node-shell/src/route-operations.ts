// SPDX-License-Identifier: MPL-2.0
/**
 * Typed headless route operation adapters returning validated OutcomeV1 envelopes
 * for Unpack, Prepare, Batch, Verify, and Rebrand on Node surfaces.
 */

import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';
import { PDFDocument } from 'pdf-lib';

import type { FileOperationRequestV1 } from '@lolly-tools/core/file-operation-v1';
import { safeFileName, type FileFactsV1, type FileOperationReportV1 } from '@lolly-tools/core/file-v1';
import {
  OUTCOME_CONTRACT_VERSION,
  findingFromFileOp,
  findingFromPreflight,
  isOutcomeRetrySafe,
  validateOutcomeV1,
  type ExternalEffectV1,
  type FindingV1,
  type OutcomeArtifactV1,
  type OutcomeAttemptV1,
  type OutcomeRecordingV1,
  type OutcomeV1,
  type PolicyAuthorityV1,
  type PolicyEvaluationResultV1,
  type TerminationV1,
} from '@lolly-tools/core/outcome-v1';
import {
  UNPACK_REPORT_FORMAT,
  type UnpackMarkV1,
  type UnpackReportV1,
} from '@lolly-tools/core/unpack-report-v1';
import type { ProjectStageV1, RebrandErrorCodeV1 } from '@lolly-tools/core';
import {
  defaultTrustAnchors,
  imageDimensions,
  preflight,
  resolveVerdict,
  sfntKind,
  verifyC2pa,
  type C2paReport,
  type C2paVerdict,
  type FileMetadata,
  type PreflightJob,
  type PreflightReport,
} from '@lolly/engine';

import { runNodeFileOperation } from './file-operations.ts';
import { sniffFormat } from './format-sniff.ts';
import {
  NODE_PDF_IMAGE_CODEC,
  PDF_MAX_VECTORS,
  type ExtractedVector,
} from './pdf-read.ts';
import { makeHandle, scanUnpackVectors, type PdfUnpackCodec } from './pdf-unpack.ts';
import { nodeRebrandFs, writeAtomic, type RebrandFsV1 } from './rebrand-project-store.ts';
import {
  createRunManifest,
  isRetryable,
  type RunFileV1,
  type RunManifestDocV1,
  type RunOutputResultV1,
} from './rebrand-run-manifest.ts';
import { svgFontFamilies, svgImages, svgTextContent, svgVectors } from './svg-unpack.ts';
import {
  verdictFindings,
  verdictHeadline,
  verdictMetadata,
  type VerdictFinding,
  type VerdictHeadline,
} from './verdict-report.ts';

const MIME_BY_FORMAT: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  ai: 'application/pdf',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  lolly: 'application/zip',
  zip: 'application/zip',
};

const EXT_BY_MIME: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
};

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;
const UNPACK_DEFAULT_MAX_MARKS = 40;
const UNPACK_MAX_PAGES = 400;

function buildAttempt(partial: Partial<OutcomeAttemptV1> | undefined, resumable: boolean): OutcomeAttemptV1 {
  return {
    id: partial?.id?.trim() || 'attempt-1',
    number: typeof partial?.number === 'number' && Number.isSafeInteger(partial.number) && partial.number >= 1
      ? partial.number
      : 1,
    resumable,
    ...(partial?.idempotencyKey ? { idempotencyKey: partial.idempotencyKey } : {}),
  };
}

function buildRecording(
  partial: Partial<OutcomeRecordingV1> | undefined,
  defaults: OutcomeRecordingV1 = { capture: 'summary', retention: 'ephemeral', replay: 'deterministic-inputs' },
): OutcomeRecordingV1 {
  return {
    capture: partial?.capture ?? defaults.capture,
    retention: partial?.retention ?? defaults.retention,
    replay: partial?.replay ?? defaults.replay,
  };
}

export function factsFromBytes(name: string, bytes: Uint8Array, declaredMime?: string): FileFactsV1 {
  const detected = sfntKind(bytes) ?? sniffFormat(bytes);
  const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() ?? '' : '';
  const rawFormat = detected === 'jpg' ? 'jpeg' : detected ?? (ext || 'unknown');
  const format = rawFormat === 'zip' && /\.pptx$/i.test(name)
    ? 'pptx'
    : rawFormat === 'zip' && /\.xlsx$/i.test(name)
      ? 'xlsx'
      : rawFormat;
  const mime = declaredMime || MIME_BY_FORMAT[format] || 'application/octet-stream';
  const dims = imageDimensions(bytes, mime);
  return {
    name,
    format,
    formatSource: detected ? 'detected' : 'declared',
    mime,
    size: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    ...(dims ? { width: dims.w, height: dims.h } : {}),
  };
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err && typeof err === 'object' && (err as { name?: unknown }).name === 'AbortError') return true;
  return false;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// ── 1. Unpack Route Operation ────────────────────────────────────────────────

export interface SvgDomHandleV1 {
  document: Document;
  close?: () => void;
}

export interface UnpackExtractedAssetV1 {
  id: string;
  role: 'mark' | 'picture';
  path: string;
  mime: string;
  bytes: Uint8Array;
  page: number;
}

export interface UnpackOperationOptionsV1 {
  bytes: Uint8Array;
  name: string;
  pages?: string;
  maxMarks?: number;
  /** Default false: inspect-only mode emits zero committed artifacts. */
  extractAssets?: boolean;
  /** Optional output directory on disk where extracted assets are written atomically. */
  outDir?: string;
  fs?: RebrandFsV1;
  codec?: PdfUnpackCodec;
  parseSvg?: (svgXml: string) => Promise<SvgDomHandleV1> | SvgDomHandleV1;
  attempt?: Partial<OutcomeAttemptV1>;
  recording?: Partial<OutcomeRecordingV1>;
  authority?: PolicyAuthorityV1;
  signal?: AbortSignal;
}

export interface UnpackOperationResultV1 {
  report: UnpackReportV1;
  extractedAssets?: readonly UnpackExtractedAssetV1[];
}

function isPdfHeader(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.subarray(0, 1024));
  return head.includes('%PDF-');
}

function isSvgSource(bytes: Uint8Array, name: string): boolean {
  if (/\.svg$/i.test(name)) return true;
  const head = new TextDecoder().decode(bytes.subarray(0, 512)).trimStart();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && /<svg[\s>]/i.test(head));
}

function parseUnpackPageRanges(spec: string | undefined, total: number): number[] {
  if (spec === undefined) {
    const cap = Math.min(total, UNPACK_MAX_PAGES);
    return Array.from({ length: cap }, (_, i) => i);
  }
  if (!/^[1-9]\d*(?:-[1-9]\d*)?(?:,[1-9]\d*(?:-[1-9]\d*)?)*$/.test(spec)) {
    throw new Error('pages needs 1-based page ranges such as "1-5" or "2,4-6".');
  }
  const pages = new Set<number>();
  for (const part of spec.split(',')) {
    const [first, last = first] = part.split('-').map(Number) as [number, number?];
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first > last || last > total) {
      throw new Error(`Page range ${part} is outside this document (${total} pages).`);
    }
    for (let p = first; p <= last; p++) pages.add(p - 1);
  }
  return [...pages].sort((a, b) => a - b);
}

function formatPageRanges(pages: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const first = pages[i]! + 1;
    let last = first;
    while (pages[i + 1] === last) {
      i++;
      last++;
    }
    parts.push(first === last ? String(first) : `${first}-${last}`);
  }
  return parts.join(',');
}

function unpackMarkMeta(vector: ExtractedVector): Pick<UnpackMarkV1, 'kind' | 'score' | 'why' | 'ground' | 'dropped'> {
  if (!vector.markKind) return {};
  return {
    kind: vector.markKind,
    ...(typeof vector.score === 'number' ? { score: vector.score } : {}),
    ...(vector.why ? { why: vector.why } : {}),
    ...(vector.ground && HEX6_RE.test(vector.ground) ? { ground: vector.ground } : {}),
    ...(vector.dropped
      ? { dropped: { text: vector.dropped.text, background: vector.dropped.background, pictures: vector.dropped.pictures } }
      : {}),
  };
}

async function defaultParseSvg(svgXml: string): Promise<SvgDomHandleV1> {
  const modName = 'jsdom';
  const loaded = (await import(modName)) as {
    JSDOM: new (markup: string, opts?: Record<string, unknown>) => {
      window: { document: unknown; close?: () => void };
    };
  };
  const dom = new loaded.JSDOM(svgXml, { contentType: 'image/svg+xml' });
  return {
    document: dom.window.document as Document,
    close: () => dom.window.close?.(),
  };
}

export async function runUnpackOperation(
  opts: UnpackOperationOptionsV1,
): Promise<OutcomeV1<UnpackOperationResultV1>> {
  const recording = buildRecording(opts.recording);
  const findings: FindingV1[] = [];
  const artifacts: OutcomeArtifactV1[] = [];
  const effects: ExternalEffectV1[] = [];
  const attemptId = opts.attempt?.id?.trim() || 'attempt-1';
  const maxMarks = opts.maxMarks === undefined
    ? UNPACK_DEFAULT_MAX_MARKS
    : Math.max(1, Math.min(PDF_MAX_VECTORS, Math.trunc(opts.maxMarks)));

  if (opts.signal?.aborted) {
    return validateOutcomeV1({
      version: OUTCOME_CONTRACT_VERSION,
      operation: 'unpack',
      termination: 'cancelled',
      artifacts: [],
      effects,
      findings: [{ code: 'unpack.cancelled', severity: 'warning', family: 'unpack', message: 'Unpack cancelled before reading input.' }],
      attempt: buildAttempt(opts.attempt, true),
      recording,
      ...(opts.authority ? { authority: opts.authority } : {}),
    });
  }

  const sha256 = createHash('sha256').update(opts.bytes).digest('hex');
  const notices: UnpackReportV1['notices'] = [];
  const candidateAssets: UnpackExtractedAssetV1[] = [];
  const serial = (index: number): string => String(index + 1).padStart(2, '0');
  let report: UnpackReportV1;

  try {
    if (isSvgSource(opts.bytes, opts.name)) {
      const xml = new TextDecoder().decode(opts.bytes);
      const parseSvg = opts.parseSvg ?? defaultParseSvg;
      const domHandle = await parseSvg(xml);
      try {
        const doc = domHandle.document;
        if (doc.documentElement?.localName?.toLowerCase() !== 'svg') {
          return validateOutcomeV1({
            version: OUTCOME_CONTRACT_VERSION,
            operation: 'unpack',
            termination: 'failed',
            artifacts: [],
            effects,
            findings: [{ code: 'source.unreadable', severity: 'error', family: 'unpack', message: 'This SVG could not be parsed.' }],
            attempt: buildAttempt(opts.attempt, false),
            recording,
            ...(opts.authority ? { authority: opts.authority } : {}),
          });
        }
        const vectors = svgVectors(doc).slice(0, maxMarks);
        const marks: UnpackMarkV1[] = vectors.map((v, i) => {
          const markPath = `marks/mark-${serial(i)}.svg`;
          candidateAssets.push({
            id: `mark-${serial(i)}`,
            role: 'mark',
            path: markPath,
            mime: 'image/svg+xml',
            bytes: new TextEncoder().encode(v.svg),
            page: 1,
          });
          if (v.notes?.length) {
            for (let k = 0; k < v.notes.length; k++) {
              notices.push({ code: v.noteCodes?.[k] ?? 'svg.note', message: v.notes[k]! });
            }
          }
          return {
            file: markPath,
            page: 1,
            fills: v.fills.map((hex) => ({ hex })),
            ...unpackMarkMeta(v),
          };
        });

        const fonts = svgFontFamilies(doc).map((f) => ({
          family: f.family,
          ...(f.name ? { name: f.name } : {}),
          ext: f.ext,
          subset: f.subset,
          installable: f.installable,
          embedding: f.embedding,
          ...(typeof f.share === 'number' ? { share: f.share } : {}),
          ...(f.system ? { system: true } : {}),
        }));

        const imgScan = svgImages(doc);
        imgScan.images.forEach((im, i) => {
          const ext = EXT_BY_MIME[im.mime] ?? 'bin';
          candidateAssets.push({
            id: `picture-${serial(i)}`,
            role: 'picture',
            path: `pictures/picture-${serial(i)}.${ext}`,
            mime: im.mime,
            bytes: Uint8Array.from(im.bytes),
            page: 1,
          });
        });
        if (imgScan.skipped) {
          notices.push({
            code: 'images.linked',
            message: `${imgScan.skipped} linked external image reference(s) were not fetched.`,
          });
        }
        const titleText = doc.querySelector('svg > title')?.textContent?.trim();
        const textPage = svgTextContent(doc);
        if (!textPage.blocks.length && !marks.length && !imgScan.images.length) {
          notices.push({ code: 'svg.empty', message: 'No text, vector marks, or embedded images were found in this SVG.' });
        }
        report = {
          format: UNPACK_REPORT_FORMAT,
          source: { name: opts.name, sha256, kind: 'svg', pages: 1, ...(titleText ? { title: titleText } : {}) },
          scanned: { pages: '1', moreMarksFrom: null },
          marks,
          fonts,
          notices,
        };
      } finally {
        domHandle.close?.();
      }
    } else if (isPdfHeader(opts.bytes)) {
      let pdfDoc: PDFDocument;
      try {
        pdfDoc = await PDFDocument.load(opts.bytes, { ignoreEncryption: true, updateMetadata: false });
      } catch {
        return validateOutcomeV1({
          version: OUTCOME_CONTRACT_VERSION,
          operation: 'unpack',
          termination: 'failed',
          artifacts: [],
          effects,
          findings: [{ code: 'source.unreadable', severity: 'error', family: 'unpack', message: 'This PDF appears damaged and could not be read.' }],
          attempt: buildAttempt(opts.attempt, false),
          recording,
          ...(opts.authority ? { authority: opts.authority } : {}),
        });
      }
      if (pdfDoc.isEncrypted) {
        return validateOutcomeV1({
          version: OUTCOME_CONTRACT_VERSION,
          operation: 'unpack',
          termination: 'blocked',
          artifacts: [],
          effects,
          findings: [{ code: 'source.encrypted', severity: 'error', family: 'unpack', message: 'This PDF is encrypted. Unpack does not bypass passwords or document restrictions.' }],
          attempt: buildAttempt(opts.attempt, false),
          recording,
          ...(opts.authority ? { authority: opts.authority } : {}),
        });
      }
      const total = pdfDoc.getPageCount();
      if (total < 1) {
        return validateOutcomeV1({
          version: OUTCOME_CONTRACT_VERSION,
          operation: 'unpack',
          termination: 'failed',
          artifacts: [],
          effects,
          findings: [{ code: 'source.unreadable', severity: 'error', family: 'unpack', message: 'This PDF has no pages.' }],
          attempt: buildAttempt(opts.attempt, false),
          recording,
          ...(opts.authority ? { authority: opts.authority } : {}),
        });
      }
      const pages = parseUnpackPageRanges(opts.pages, total);
      const handle = makeHandle(pdfDoc, opts.codec ?? NODE_PDF_IMAGE_CODEC);
      const vectorScan = await scanUnpackVectors(pdfDoc, handle, pages, maxMarks);
      const marks: UnpackMarkV1[] = vectorScan.vectors.map((v, i) => {
        const markPath = `marks/mark-${serial(i)}.svg`;
        candidateAssets.push({
          id: `mark-${serial(i)}`,
          role: 'mark',
          path: markPath,
          mime: 'image/svg+xml',
          bytes: new TextEncoder().encode(v.svg),
          page: v.page + 1,
        });
        return {
          file: markPath,
          page: v.page + 1,
          fills: v.fills.map((hex, k) => {
            const src = v.fillSources?.[k];
            return src ? { hex, source: src } : { hex };
          }),
          ...unpackMarkMeta(v),
        };
      });

      const fonts = (handle.listFontFamilies?.({ pages }) ?? handle.listFonts?.() ?? []).map((f) => ({
        family: f.family,
        ...(f.name ? { name: f.name } : {}),
        ext: f.ext,
        subset: f.subset,
        installable: f.installable,
        embedding: f.embedding,
        ...(typeof f.share === 'number' ? { share: f.share } : {}),
        ...(f.system ? { system: true } : {}),
      }));

      const swatches = handle.listSwatches?.({ pages }) ?? [];
      const imgScan = await handle.listImages?.({ pages });
      (imgScan?.images ?? []).forEach((im, i) => {
        const ext = EXT_BY_MIME[im.mime] ?? 'bin';
        candidateAssets.push({
          id: `picture-${serial(i)}`,
          role: 'picture',
          path: `pictures/picture-${serial(i)}.${ext}`,
          mime: im.mime,
          bytes: Uint8Array.from(im.bytes),
          page: im.page + 1,
        });
      });
      if (imgScan?.skipped) {
        notices.push({
          code: 'images.skipped',
          message: `${imgScan.skipped} image(s) use unsupported compression and were not decoded.`,
        });
      }

      let scannedPages = 0;
      let undecodablePages = 0;
      for (const p of pages) {
        try {
          const text = handle.pageToText?.(p);
          if (text?.scanned) scannedPages++;
          if (text && !text.blocks.length && text.undecodable) undecodablePages++;
        } catch {
          /* unreadable single-page text stays non-fatal */
        }
      }
      if (scannedPages) {
        notices.push({
          code: 'pages.scanned',
          pages: scannedPages,
          message: `${scannedPages} page(s) are scanned images with no text layer.`,
        });
      }
      if (undecodablePages) {
        notices.push({
          code: 'text.undecodable',
          pages: undecodablePages,
          message: `${undecodablePages} page(s) contain text whose font encoding could not be decoded.`,
        });
      }

      const kind = /\.ai$/i.test(opts.name) ? 'ai' : 'pdf';
      report = {
        format: UNPACK_REPORT_FORMAT,
        source: { name: opts.name, sha256, kind, pages: total, ...(handle.title ? { title: handle.title } : {}) },
        scanned: { pages: formatPageRanges(pages), moreMarksFrom: vectorScan.moreMarksFrom },
        marks,
        fonts,
        notices,
        ...(swatches.length ? { swatches } : {}),
      };
    } else {
      return validateOutcomeV1({
        version: OUTCOME_CONTRACT_VERSION,
        operation: 'unpack',
        termination: 'failed',
        artifacts: [],
        effects,
        findings: [{ code: 'source.unsupported', severity: 'error', family: 'unpack', message: 'Unpack reads PDF, PDF-compatible .ai, and SVG files.' }],
        attempt: buildAttempt(opts.attempt, false),
        recording,
        ...(opts.authority ? { authority: opts.authority } : {}),
      });
    }
  } catch (err) {
    return validateOutcomeV1({
      version: OUTCOME_CONTRACT_VERSION,
      operation: 'unpack',
      termination: isAbortError(err, opts.signal) ? 'cancelled' : 'failed',
      artifacts: [],
      effects,
      findings: [{ code: 'unpack.error', severity: 'error', family: 'unpack', message: errorMessage(err) }],
      attempt: buildAttempt(opts.attempt, isAbortError(err, opts.signal)),
      recording,
      ...(opts.authority ? { authority: opts.authority } : {}),
    });
  }

  for (const notice of report.notices) {
    findings.push({
      code: notice.code,
      severity: notice.code === 'pages.scanned' || notice.code === 'text.undecodable' ? 'warning' : 'info',
      family: 'unpack',
      message: notice.message ?? notice.code,
      ...(typeof notice.pages === 'number' ? { evidence: { pages: notice.pages } } : {}),
    });
  }

  if (!opts.extractAssets) {
    return validateOutcomeV1({
      version: OUTCOME_CONTRACT_VERSION,
      operation: 'unpack',
      termination: 'succeeded',
      result: { report },
      artifacts: [],
      effects,
      findings,
      attempt: buildAttempt(opts.attempt, false),
      recording,
      ...(opts.authority ? { authority: opts.authority } : {}),
    });
  }

  const fs = opts.fs ?? nodeRebrandFs;
  const extractedAssets: UnpackExtractedAssetV1[] = [];
  let termination: TerminationV1 = 'succeeded';
  let resumable = false;

  for (const asset of candidateAssets) {
    if (opts.signal?.aborted) {
      findings.push({
        code: 'unpack.cancelled',
        severity: 'warning',
        family: 'unpack',
        targetId: asset.id,
        message: 'Unpack asset extraction stopped before all assets were written.',
      });
      termination = artifacts.length > 0 ? 'partial' : 'cancelled';
      resumable = true;
      break;
    }
    try {
      let destination: string | undefined;
      if (opts.outDir) {
        destination = join(opts.outDir, asset.path);
        await writeAtomic(fs, destination, asset.bytes);
      }
      extractedAssets.push(asset);
      artifacts.push({
        id: asset.id,
        role: asset.role,
        facts: factsFromBytes(basename(asset.path), asset.bytes, asset.mime),
        ...(destination ? { destination } : {}),
        attemptId,
        state: 'committed',
      });
    } catch (err) {
      findings.push({
        code: 'unpack.write-failed',
        severity: 'error',
        family: 'unpack',
        targetId: asset.id,
        message: errorMessage(err),
      });
      termination = artifacts.length > 0 ? 'partial' : 'failed';
      resumable = true;
      break;
    }
  }

  return validateOutcomeV1({
    version: OUTCOME_CONTRACT_VERSION,
    operation: 'unpack',
    termination,
    result: { report, extractedAssets },
    artifacts,
    effects,
    findings,
    attempt: buildAttempt(opts.attempt, resumable),
    recording,
    ...(opts.authority ? { authority: opts.authority } : {}),
  });
}

// ── 2. Prepare Route Operation ───────────────────────────────────────────────

export interface PrepareFileInputV1 {
  name: string;
  bytes: Uint8Array;
  mime?: string;
}

export interface PrepareRequestInputV1 {
  version?: 1;
  operation: string;
  target: string;
  options?: Record<string, string | number | boolean>;
}

export interface PrepareTargetV1 {
  id?: string;
  file: File | PrepareFileInputV1;
  request: FileOperationRequestV1 | PrepareRequestInputV1;
  destination?: string;
}

export interface PrepareOperationOptionsV1 {
  targets: readonly PrepareTargetV1[];
  outDir?: string;
  fs?: RebrandFsV1;
  execution?: 'device' | 'instance';
  executeFileOp?: (
    file: File,
    request: FileOperationRequestV1,
    signal?: AbortSignal,
    execution?: 'device' | 'instance',
  ) => Promise<{ output?: File; report: FileOperationReportV1 }>;
  attempt?: Partial<OutcomeAttemptV1>;
  recording?: Partial<OutcomeRecordingV1>;
  authority?: PolicyAuthorityV1;
  signal?: AbortSignal;
}

export interface PrepareOperationResultV1 {
  reports: readonly FileOperationReportV1[];
  outputs: ReadonlyArray<{ id: string; file: File; destination?: string }>;
  completedCount: number;
  totalCount: number;
}

function toWebFile(input: File | PrepareFileInputV1): File {
  if (input instanceof File) return input;
  const ext = input.name.includes('.') ? input.name.split('.').pop()?.toLowerCase() ?? '' : '';
  const type = input.mime || MIME_BY_FORMAT[ext] || 'application/octet-stream';
  return new File([Uint8Array.from(input.bytes) as BlobPart], safeFileName(input.name), { type });
}

function normaliseFileOpRequest(req: FileOperationRequestV1 | PrepareRequestInputV1): FileOperationRequestV1 {
  return {
    version: 1,
    operation: req.operation,
    target: req.target,
    options: req.options ? { ...req.options } : {},
  };
}

export async function runPrepareOperation(
  opts: PrepareOperationOptionsV1,
): Promise<OutcomeV1<PrepareOperationResultV1>> {
  const recording = buildRecording(opts.recording);
  const attemptId = opts.attempt?.id?.trim() || 'attempt-1';
  const runOp = opts.executeFileOp ?? runNodeFileOperation;
  const fs = opts.fs ?? nodeRebrandFs;

  const artifacts: OutcomeArtifactV1[] = [];
  const effects: ExternalEffectV1[] = [];
  const findings: FindingV1[] = [];
  const reports: FileOperationReportV1[] = [];
  const outputs: Array<{ id: string; file: File; destination?: string }> = [];

  let termination: TerminationV1 = 'succeeded';
  let resumable = false;

  for (let i = 0; i < opts.targets.length; i++) {
    const target = opts.targets[i]!;
    const targetId = target.id?.trim() || `target-${i + 1}`;
    if (opts.signal?.aborted) {
      findings.push({
        code: 'prepare.cancelled',
        severity: 'warning',
        family: 'file-operation',
        targetId,
        path: `/targets/${i}`,
        message: `Cancelled before processing target ${i + 1} of ${opts.targets.length}.`,
      });
      termination = artifacts.length > 0 ? 'partial' : 'cancelled';
      resumable = true;
      break;
    }

    try {
      const sourceFile = toWebFile(target.file);
      const normalizedRequest = normaliseFileOpRequest(target.request);
      const { output, report } = await runOp(sourceFile, normalizedRequest, opts.signal, opts.execution ?? 'device');
      reports.push(report);
      for (const f of report.findings) {
        findings.push({ ...findingFromFileOp(f), targetId, path: `/targets/${i}` });
      }

      if (report.state !== 'succeeded' || !output || !report.outputs[0]) {
        const wasCancelled = report.state === 'cancelled' || Boolean(opts.signal?.aborted);
        termination = artifacts.length > 0 ? 'partial' : wasCancelled ? 'cancelled' : 'failed';
        resumable = true;
        break;
      }

      let destination = target.destination;
      if (!destination && opts.outDir) {
        destination = join(opts.outDir, output.name);
      }
      if (destination) {
        const outBytes = new Uint8Array(await output.arrayBuffer());
        await writeAtomic(fs, destination, outBytes);
      }

      outputs.push({ id: targetId, file: output, ...(destination ? { destination } : {}) });
      artifacts.push({
        id: targetId,
        role: 'prepared-file',
        facts: report.outputs[0],
        ...(destination ? { destination } : {}),
        attemptId,
        state: 'committed',
      });
    } catch (err) {
      const aborted = isAbortError(err, opts.signal);
      findings.push({
        code: aborted ? 'prepare.cancelled' : 'prepare.target-failed',
        severity: aborted ? 'warning' : 'error',
        family: 'file-operation',
        targetId,
        path: `/targets/${i}`,
        message: errorMessage(err),
      });
      termination = artifacts.length > 0 ? 'partial' : aborted ? 'cancelled' : 'failed';
      resumable = true;
      break;
    }
  }

  return validateOutcomeV1({
    version: OUTCOME_CONTRACT_VERSION,
    operation: 'prepare',
    termination,
    result: {
      reports,
      outputs,
      completedCount: outputs.length,
      totalCount: opts.targets.length,
    },
    artifacts,
    effects,
    findings,
    attempt: buildAttempt(opts.attempt, resumable),
    recording,
    ...(opts.authority ? { authority: opts.authority } : {}),
  });
}

// ── 3. Batch Route Operation ─────────────────────────────────────────────────

export interface BatchRowInputV1 {
  id: string;
  values: Readonly<Record<string, unknown>>;
  destination?: string;
}

export interface BatchRenderedRowV1 {
  name: string;
  bytes: Uint8Array;
  mime?: string;
  findings?: readonly FindingV1[];
}

export interface BatchOperationOptionsV1 {
  job?: PreflightJob;
  preflightReport?: PreflightReport;
  policy?: PolicyEvaluationResultV1;
  /** Default true: blocking preflight errors stop the batch with termination 'blocked'. */
  blockOnPreflightError?: boolean;
  rows: readonly BatchRowInputV1[];
  renderRow: (row: BatchRowInputV1, index: number, signal?: AbortSignal) => Promise<BatchRenderedRowV1>;
  outDir?: string;
  fs?: RebrandFsV1;
  attempt?: Partial<OutcomeAttemptV1>;
  recording?: Partial<OutcomeRecordingV1>;
  authority?: PolicyAuthorityV1;
  signal?: AbortSignal;
}

export interface BatchOperationResultV1 {
  preflight?: PreflightReport;
  completedRowIds: readonly string[];
  totalRows: number;
  outputs: ReadonlyArray<{ rowId: string; name: string; bytes: Uint8Array; destination?: string }>;
}

export async function runBatchOperation(
  opts: BatchOperationOptionsV1,
): Promise<OutcomeV1<BatchOperationResultV1>> {
  const recording = buildRecording(opts.recording);
  const attemptId = opts.attempt?.id?.trim() || 'attempt-1';
  const authority = opts.authority ?? opts.policy?.authority;
  const fs = opts.fs ?? nodeRebrandFs;

  const findings: FindingV1[] = [];
  const artifacts: OutcomeArtifactV1[] = [];
  const effects: ExternalEffectV1[] = [];

  const report = opts.preflightReport ?? (opts.job ? preflight(opts.job) : undefined);
  const preflightFindings: FindingV1[] = report ? report.findings.map((f) => findingFromPreflight(f)) : [];
  findings.push(...preflightFindings);

  if (opts.policy) {
    findings.push(...opts.policy.activeFindings);
  }

  const hasPreflightBlocker = opts.blockOnPreflightError !== false
    && preflightFindings.some((f) => f.severity === 'error');
  if (opts.policy?.termination === 'blocked' || hasPreflightBlocker) {
    return validateOutcomeV1({
      version: OUTCOME_CONTRACT_VERSION,
      operation: 'batch',
      termination: 'blocked',
      result: {
        ...(report ? { preflight: report } : {}),
        completedRowIds: [],
        totalRows: opts.rows.length,
        outputs: [],
      },
      artifacts: [],
      effects,
      findings,
      attempt: buildAttempt(opts.attempt, false),
      recording,
      ...(authority ? { authority } : {}),
    });
  }

  const completedRowIds: string[] = [];
  const outputs: Array<{ rowId: string; name: string; bytes: Uint8Array; destination?: string }> = [];
  let termination: TerminationV1 = 'succeeded';
  let resumable = false;

  for (let i = 0; i < opts.rows.length; i++) {
    const row = opts.rows[i]!;
    if (opts.signal?.aborted) {
      findings.push({
        code: 'batch.cancelled',
        severity: 'warning',
        family: 'batch',
        targetId: row.id,
        path: `/rows/${i}`,
        message: `Batch stopped before rendering row "${row.id}".`,
      });
      termination = artifacts.length > 0 ? 'partial' : 'cancelled';
      resumable = true;
      break;
    }

    try {
      const rendered = await opts.renderRow(row, i, opts.signal);
      opts.signal?.throwIfAborted();

      let destination = row.destination;
      if (!destination && opts.outDir) {
        destination = join(opts.outDir, safeFileName(rendered.name));
      }
      if (destination) {
        await writeAtomic(fs, destination, rendered.bytes);
      }

      if (rendered.findings?.length) {
        for (const rf of rendered.findings) {
          findings.push({ ...rf, targetId: rf.targetId ?? row.id, path: rf.path ?? `/rows/${i}` });
        }
      }

      completedRowIds.push(row.id);
      outputs.push({
        rowId: row.id,
        name: rendered.name,
        bytes: rendered.bytes,
        ...(destination ? { destination } : {}),
      });
      artifacts.push({
        id: row.id,
        role: 'batch-row',
        facts: factsFromBytes(rendered.name, rendered.bytes, rendered.mime),
        ...(destination ? { destination } : {}),
        attemptId,
        state: 'committed',
      });
    } catch (err) {
      const aborted = isAbortError(err, opts.signal);
      findings.push({
        code: aborted ? 'batch.cancelled' : 'batch.row-failed',
        severity: aborted ? 'warning' : 'error',
        family: 'batch',
        targetId: row.id,
        path: `/rows/${i}`,
        message: errorMessage(err),
      });
      termination = artifacts.length > 0 ? 'partial' : aborted ? 'cancelled' : 'failed';
      resumable = true;
      break;
    }
  }

  return validateOutcomeV1({
    version: OUTCOME_CONTRACT_VERSION,
    operation: 'batch',
    termination,
    result: {
      ...(report ? { preflight: report } : {}),
      completedRowIds,
      totalRows: opts.rows.length,
      outputs,
    },
    artifacts,
    effects,
    findings,
    attempt: buildAttempt(opts.attempt, resumable),
    recording,
    ...(authority ? { authority } : {}),
  });
}

// ── 4. Verify Route Operation ────────────────────────────────────────────────

export interface VerifyOperationOptionsV1 {
  bytes: Uint8Array;
  name?: string;
  mime?: string;
  /** When true, missing, expired, or invalid C2PA credentials return termination 'blocked'. */
  requireCredential?: boolean;
  includeLollyRoot?: boolean;
  includeVendoredAnchors?: boolean;
  extraTrustAnchorsPem?: readonly string[];
  elevateParts?: boolean;
  attempt?: Partial<OutcomeAttemptV1>;
  recording?: Partial<OutcomeRecordingV1>;
  authority?: PolicyAuthorityV1;
}

export interface VerifyOperationResultV1 {
  sourceFacts: FileFactsV1;
  c2pa: C2paReport;
  verdict: C2paVerdict;
  headline: VerdictHeadline;
  metadata?: FileMetadata;
  verdictFindings: readonly VerdictFinding[];
}

function mapVerdictFinding(vf: VerdictFinding): FindingV1 {
  const severity = vf.tone === 'bad' ? 'error' : vf.tone === 'warn' ? 'warning' : 'info';
  return {
    code: `verify.${vf.id}.${vf.state}`,
    severity,
    family: 'verify',
    targetId: vf.id,
    message: `${vf.label}: ${vf.word}. ${vf.detail}`.trim(),
    evidence: {
      state: vf.state,
      strength: vf.strength,
      ...(vf.strengthLabel ? { strengthLabel: vf.strengthLabel } : {}),
    },
  };
}

export async function runVerifyOperation(
  opts: VerifyOperationOptionsV1,
): Promise<OutcomeV1<VerifyOperationResultV1>> {
  const recording = buildRecording(opts.recording);
  const name = opts.name?.trim() || 'asset.bin';
  const sourceFacts = factsFromBytes(name, opts.bytes, opts.mime);
  const trustAnchors = defaultTrustAnchors({
    includeLollyRoot: opts.includeLollyRoot ?? true,
    includeVendored: opts.includeVendoredAnchors ?? true,
    extra: opts.extraTrustAnchorsPem ? [...opts.extraTrustAnchorsPem] : [],
  });

  const c2pa = await verifyC2pa(opts.bytes, { trustAnchors });
  const verdict = resolveVerdict(c2pa);
  const headline = verdictHeadline(verdict, { elevateParts: opts.elevateParts });
  const metadata = verdictMetadata(opts.bytes);
  const sixFindings = verdictFindings({ report: c2pa, meta: metadata });
  const findings: FindingV1[] = sixFindings.map(mapVerdictFinding);

  const credentialFailed = verdict.state === 'none' || verdict.state === 'invalid' || verdict.state === 'expired';
  let termination: TerminationV1 = 'succeeded';
  if (opts.requireCredential && credentialFailed) {
    termination = 'blocked';
    findings.push({
      code: 'verify.credential-required',
      severity: 'error',
      family: 'policy',
      targetId: 'credential',
      message: 'Policy requires a valid Content Credential, and this file did not pass verification.',
      evidence: { verdictState: verdict.state },
    });
  }

  return validateOutcomeV1({
    version: OUTCOME_CONTRACT_VERSION,
    operation: 'verify',
    termination,
    result: {
      sourceFacts,
      c2pa,
      verdict,
      headline,
      ...(metadata ? { metadata } : {}),
      verdictFindings: sixFindings,
    },
    artifacts: [],
    effects: [],
    findings,
    attempt: buildAttempt(opts.attempt, false),
    recording,
    ...(opts.authority ? { authority: opts.authority } : {}),
  });
}

// ── 5. Rebrand Route Operation ───────────────────────────────────────────────

export interface RebrandDeckHelpersV1 {
  writeOutput: (
    name: string,
    bytes: Uint8Array | string,
    opts?: { overwrite?: boolean },
  ) => Promise<RunOutputResultV1>;
}

export type RebrandDeckOutcomeV1 =
  | {
      outcome: 'ready' | 'needs-review';
      stage?: ProjectStageV1;
      message?: string;
      findings?: readonly FindingV1[];
    }
  | {
      outcome: 'failed';
      stage?: ProjectStageV1;
      errorCode: RebrandErrorCodeV1;
      message: string;
      findings?: readonly FindingV1[];
    };

export interface RebrandOperationOptionsV1 {
  outDir: string;
  inputs: string[];
  fs?: RebrandFsV1;
  now?: () => string;
  priorAttemptId?: string;
  processDeck: (
    entry: RunFileV1,
    helpers: RebrandDeckHelpersV1,
    signal?: AbortSignal,
  ) => Promise<RebrandDeckOutcomeV1>;
  attempt?: Partial<OutcomeAttemptV1>;
  recording?: Partial<OutcomeRecordingV1>;
  authority?: PolicyAuthorityV1;
  signal?: AbortSignal;
}

export interface RebrandOperationResultV1 {
  manifestPath: string;
  manifestDoc: RunManifestDocV1;
  setAside: string | null;
  processedInputs: readonly string[];
  retainedInputs: readonly string[];
  retrySafe: boolean;
}

export async function runRebrandOperation(
  opts: RebrandOperationOptionsV1,
): Promise<OutcomeV1<RebrandOperationResultV1>> {
  const fs = opts.fs ?? nodeRebrandFs;
  const recording = buildRecording(opts.recording, {
    capture: 'summary',
    retention: 'audit',
    replay: 'deterministic-inputs',
  });
  const attemptId = opts.attempt?.id?.trim() || 'attempt-1';
  const priorAttemptId = opts.priorAttemptId?.trim() || 'prior-attempt';

  const manifest = await createRunManifest(opts.outDir, {
    inputs: opts.inputs,
    fs,
    ...(opts.now ? { now: opts.now } : {}),
  });

  const pendingEntries = await manifest.resume();
  const pendingInputSet = new Set(pendingEntries.map((e) => e.input));
  const requestedSet = new Set(opts.inputs);

  const artifacts: OutcomeArtifactV1[] = [];
  const effects: ExternalEffectV1[] = [];
  const findings: FindingV1[] = [];
  const retainedInputs: string[] = [];
  const processedInputs: string[] = [];

  for (const existing of manifest.doc().files) {
    if (!requestedSet.has(existing.input) || pendingInputSet.has(existing.input)) continue;
    if (existing.outcome === 'ready' || existing.outcome === 'needs-review') {
      retainedInputs.push(existing.input);
      for (let k = 0; k < existing.outputs.length; k++) {
        const outPath = existing.outputs[k]!;
        const bytes = await fs.readFile(outPath);
        artifacts.push({
          id: `${basename(existing.input)}:retained:${k + 1}`,
          role: 'rebrand-output',
          facts: factsFromBytes(basename(outPath), bytes),
          destination: outPath,
          attemptId: priorAttemptId,
          state: 'retained-from-prior-attempt',
        });
      }
    }
  }

  let abortedMidRun = false;

  for (const entry of pendingEntries) {
    if (opts.signal?.aborted) {
      abortedMidRun = true;
      findings.push({
        code: 'rebrand.cancelled',
        severity: 'warning',
        family: 'rebrand',
        targetId: entry.input,
        message: `Rebrand paused before processing "${basename(entry.input)}".`,
      });
      break;
    }

    let deckCommittedIndex = 0;
    const helpers: RebrandDeckHelpersV1 = {
      async writeOutput(name, bytes, writeOpts) {
        const written = await manifest.writeOutput(entry.input, name, bytes, writeOpts);
        const rawBytes = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
        deckCommittedIndex++;
        artifacts.push({
          id: `${basename(entry.input)}:output:${deckCommittedIndex}`,
          role: 'rebrand-output',
          facts: factsFromBytes(basename(written.path), rawBytes),
          destination: written.path,
          attemptId,
          state: 'committed',
        });
        return written;
      },
    };

    try {
      const deckResult = await opts.processDeck(entry, helpers, opts.signal);
      processedInputs.push(entry.input);
      if (deckResult.findings?.length) {
        for (const f of deckResult.findings) {
          findings.push({ ...f, targetId: f.targetId ?? entry.input });
        }
      }
      if (deckResult.outcome === 'failed') {
        await manifest.markOutcome(entry.input, {
          outcome: 'failed',
          stage: deckResult.stage ?? entry.stage,
          errorCode: deckResult.errorCode,
          message: deckResult.message,
        });
      } else {
        await manifest.markOutcome(entry.input, {
          outcome: deckResult.outcome,
          stage: deckResult.stage ?? 'done',
          ...(deckResult.message ? { message: deckResult.message } : {}),
        });
      }
    } catch (err) {
      if (isAbortError(err, opts.signal)) {
        abortedMidRun = true;
        findings.push({
          code: 'rebrand.cancelled',
          severity: 'warning',
          family: 'rebrand',
          targetId: entry.input,
          message: errorMessage(err),
        });
        break;
      }
      processedInputs.push(entry.input);
      await manifest.markOutcome(entry.input, {
        outcome: 'failed',
        stage: entry.stage,
        errorCode: 'export.failed',
        message: errorMessage(err),
      });
    }
  }

  const finalDoc = manifest.doc();
  const finalEntries = finalDoc.files.filter((f) => requestedSet.has(f.input));

  for (const entry of finalEntries) {
    if (entry.outcome === 'needs-review') {
      findings.push({
        code: 'rebrand.needs-review',
        severity: 'warning',
        family: 'rebrand',
        targetId: entry.input,
        message: entry.message ?? `Deck "${basename(entry.input)}" requires human review.`,
      });
    } else if (entry.outcome === 'failed') {
      findings.push({
        code: entry.errorCode ?? 'rebrand.failed',
        severity: 'error',
        family: 'rebrand',
        targetId: entry.input,
        message: entry.message ?? `Deck "${basename(entry.input)}" failed during rebrand.`,
      });
    }
  }

  const hasPending = finalEntries.some((e) => e.outcome === 'pending');
  const hasRetryableFailure = finalEntries.some((e) => isRetryable(e));
  const hasAnyFailure = finalEntries.some((e) => e.outcome === 'failed');
  const allEncryptedBlocked = finalEntries.length > 0
    && finalEntries.every((e) => e.outcome === 'failed' && e.errorCode === 'source.encrypted');
  const committedThisAttempt = artifacts.some((a) => a.state === 'committed' && a.attemptId === attemptId);
  const anyCompleted = finalEntries.some((e) => e.outcome === 'ready' || e.outcome === 'needs-review');

  let termination: TerminationV1;
  if (!hasPending && !hasAnyFailure) {
    termination = 'succeeded';
  } else if (committedThisAttempt || anyCompleted) {
    termination = 'partial';
  } else if (abortedMidRun) {
    termination = 'cancelled';
  } else if (allEncryptedBlocked) {
    termination = 'blocked';
  } else {
    termination = 'failed';
  }

  const resumable = termination !== 'succeeded' && termination !== 'blocked' && (hasPending || hasRetryableFailure || abortedMidRun);
  const attempt = buildAttempt(opts.attempt, resumable);

  const probeOutcome: OutcomeV1<undefined> = validateOutcomeV1({
    version: OUTCOME_CONTRACT_VERSION,
    operation: 'rebrand',
    termination,
    artifacts,
    effects,
    findings,
    attempt,
    recording,
    ...(opts.authority ? { authority: opts.authority } : {}),
  });
  const retrySafe = isOutcomeRetrySafe(probeOutcome);

  return validateOutcomeV1({
    version: OUTCOME_CONTRACT_VERSION,
    operation: 'rebrand',
    termination,
    result: {
      manifestPath: manifest.path,
      manifestDoc: finalDoc,
      setAside: manifest.setAside,
      processedInputs,
      retainedInputs,
      retrySafe,
    },
    artifacts,
    effects,
    findings,
    attempt,
    recording,
    ...(opts.authority ? { authority: opts.authority } : {}),
  });
}
