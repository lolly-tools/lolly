// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for all five non-canvas route operation adapters in
 * packages/node-shell/src/route-operations.ts:
 *  - runUnpackOperation (inspect-only zero artifacts + extracted mark artifacts + partial cancel)
 *  - runPrepareOperation (multi-file conversion + C3 partial preservation on mid-run cancel)
 *  - runBatchOperation (preflight/policy blocked gate + mid-run partial preservation + retry safety)
 *  - runVerifyOperation (canonical zero-artifact inspection + 6 mapped findings + credential gate)
 *  - runRebrandOperation (RunManifestV1 preservation + retained-from-prior-attempt resume)
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { PDFDocument, rgb } from 'pdf-lib';

import {
  evaluatePolicyWithWaivers,
  isOutcomeRetrySafe,
  validateOutcomeV1,
} from '@lolly-tools/core/outcome-v1';
import type { PreflightReport } from '@lolly-tools/core';
import { embedC2paInPdf } from '@lolly/engine';

import { RUN_MANIFEST_FILE } from '../src/rebrand-run-manifest.ts';
import {
  runBatchOperation,
  runPrepareOperation,
  runRebrandOperation,
  runUnpackOperation,
  runVerifyOperation,
} from '../src/route-operations.ts';

function buildClassicPdfBytes(): Uint8Array {
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  const push = (s: string): void => {
    offsets.push(out.length);
    out += s;
  };
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  push('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n');
  const xrefOff = out.length;
  out += 'xref\n0 4\n0000000000 65535 f \n';
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xrefOff}\n%%EOF\n`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0) & 0xff);
}

async function buildVectorMarkPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Brand Mark Guidelines');
  const page = doc.addPage([600, 400]);
  page.drawRectangle({ x: 60, y: 120, width: 140, height: 140, color: rgb(0.12, 0.38, 0.86) });
  page.drawCircle({ x: 130, y: 190, size: 42, color: rgb(0.96, 0.72, 0.14) });
  return new Uint8Array(await doc.save());
}

describe('non-canvas route operation adapters (Step 6 / R13)', () => {
  it('runUnpackOperation succeeds with zero committed artifacts in inspect-only mode and emits committed mark artifacts when extracting', async () => {
    const svgText = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120">',
      '  <title>Acme Symbol</title>',
      '  <rect x="10" y="10" width="80" height="80" fill="#1e40af" />',
      '  <circle cx="150" cy="50" r="36" fill="#f59e0b" />',
      '</svg>',
    ].join('\n');
    const svgBytes = new TextEncoder().encode(svgText);

    const inspectOnly = await runUnpackOperation({
      bytes: svgBytes,
      name: 'acme-symbol.svg',
      extractAssets: false,
    });
    validateOutcomeV1(inspectOnly);
    assert.equal(inspectOnly.operation, 'unpack');
    assert.equal(inspectOnly.termination, 'succeeded');
    assert.equal(inspectOnly.artifacts.length, 0);
    assert.equal(inspectOnly.result?.report.format, 'unpack-report-v1');
    assert.equal(inspectOnly.result?.report.source.kind, 'svg');
    assert.equal(inspectOnly.result?.report.source.title, 'Acme Symbol');
    assert.ok((inspectOnly.result?.report.marks.length ?? 0) >= 1);
    assert.ok(inspectOnly.findings.some((f) => f.code === 'svg-missing-viewbox'));

    const tempDir = await mkdtemp(join(tmpdir(), 'lolly-route-unpack-'));
    try {
      const pdfBytes = await buildVectorMarkPdf();
      const extracted = await runUnpackOperation({
        bytes: pdfBytes,
        name: 'brand-guidelines.pdf',
        extractAssets: true,
        outDir: tempDir,
      });
      validateOutcomeV1(extracted);
      assert.equal(extracted.termination, 'succeeded');
      assert.equal(extracted.result?.report.source.kind, 'pdf');
      assert.ok(extracted.artifacts.length >= 1);
      for (const art of extracted.artifacts) {
        assert.equal(art.state, 'committed');
        assert.equal(art.attemptId, extracted.attempt.id);
        assert.ok(art.destination);
        const onDisk = await readFile(art.destination!);
        const diskSha = createHash('sha256').update(onDisk).digest('hex');
        assert.equal(diskSha, art.facts.sha256);
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('runPrepareOperation converts multi-target files and preserves K committed artifacts with termination partial on mid-run cancellation (C3)', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'lolly-route-prepare-'));
    try {
      const csvA = new TextEncoder().encode('name,score\nAlice,95\nBob,88\n');
      const csvB = new TextEncoder().encode('name,score\nCarol,91\n');
      const csvC = new TextEncoder().encode('name,score\nDan,84\n');

      const fullOutcome = await runPrepareOperation({
        outDir: tempDir,
        targets: [
          { id: 't1', file: { name: 'scores-a.csv', bytes: csvA, mime: 'text/csv' }, request: { operation: 'convert', target: 'json' } },
          { id: 't2', file: { name: 'scores-b.csv', bytes: csvB, mime: 'text/csv' }, request: { operation: 'convert', target: 'tsv' } },
        ],
      });
      validateOutcomeV1(fullOutcome);
      assert.equal(fullOutcome.termination, 'succeeded');
      assert.equal(fullOutcome.artifacts.length, 2);
      assert.equal(fullOutcome.result?.completedCount, 2);
      assert.equal(fullOutcome.attempt.resumable, false);

      const controller = new AbortController();
      let callCount = 0;
      const partialDir = join(tempDir, 'partial');
      const partialOutcome = await runPrepareOperation({
        outDir: partialDir,
        signal: controller.signal,
        attempt: { id: 'prep-attempt-2', number: 1 },
        targets: [
          { id: 'p1', file: { name: 'part-1.csv', bytes: csvA, mime: 'text/csv' }, request: { operation: 'convert', target: 'json' } },
          { id: 'p2', file: { name: 'part-2.csv', bytes: csvB, mime: 'text/csv' }, request: { operation: 'convert', target: 'json' } },
          { id: 'p3', file: { name: 'part-3.csv', bytes: csvC, mime: 'text/csv' }, request: { operation: 'convert', target: 'json' } },
        ],
        async executeFileOp(file, req, sig) {
          callCount++;
          const { runNodeFileOperation } = await import('../src/file-operations.ts');
          const res = await runNodeFileOperation(file, req, sig);
          if (callCount === 1) {
            controller.abort();
          }
          return res;
        },
      });

      validateOutcomeV1(partialOutcome);
      assert.equal(partialOutcome.termination, 'partial');
      assert.equal(partialOutcome.artifacts.length, 1);
      assert.equal(partialOutcome.artifacts[0]?.id, 'p1');
      assert.equal(partialOutcome.artifacts[0]?.state, 'committed');
      assert.equal(partialOutcome.attempt.resumable, true);
      assert.equal(isOutcomeRetrySafe(partialOutcome), true);
      const writtenFirst = await readFile(partialOutcome.artifacts[0]!.destination!, 'utf8');
      assert.ok(writtenFirst.includes('Alice'));
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('runBatchOperation blocks on preflight or policy errors and preserves committed row artifacts on mid-run failure', async () => {
    const blockingReport: PreflightReport = {
      $format: 'lolly-preflight',
      formatVersion: 1,
      engine: '1.0.0',
      job: {
        toolId: 'community/design',
        format: 'pdf-cmyk',
        stageMounted: false,
        paletteResolved: false,
        settings: {
          format: 'pdf-cmyk',
          size: {
            width: { value: 210, unit: 'mm' },
            height: { value: 297, unit: 'mm' },
            dpi: 300,
            declaredBy: 'manifest',
            unitDeclared: true,
          },
          bleed: { known: true, value: null },
          marks: { known: true, value: null },
          pressProfile: { known: true, value: 'fogra39' },
        },
      },
      counts: [],
      gaps: [],
      findings: [
        {
          id: 'bleed.missing',
          severity: 'error',
          message: 'Print target requires 3mm bleed.',
          inputId: 'bleed',
          rowIndex: 0,
        },
      ],
    };

    let rowsRenderedWhenBlocked = 0;
    const blocked = await runBatchOperation({
      preflightReport: blockingReport,
      rows: [{ id: 'row-1', values: { headline: 'First' } }],
      async renderRow() {
        rowsRenderedWhenBlocked++;
        return { name: 'row-1.svg', bytes: new TextEncoder().encode('<svg/>'), mime: 'image/svg+xml' };
      },
    });
    validateOutcomeV1(blocked);
    assert.equal(blocked.termination, 'blocked');
    assert.equal(blocked.artifacts.length, 0);
    assert.equal(rowsRenderedWhenBlocked, 0);
    assert.ok(blocked.findings.some((f) => f.code === 'bleed.missing' && f.family === 'preflight' && f.path === '/rows/0'));

    const policyBlocked = evaluatePolicyWithWaivers({
      documentId: 'batch-doc-1',
      facts: { dpi: 72 },
      rules: [
        {
          id: 'press.min-dpi',
          layer: 'work-overlay',
          waivability: 'structural',
          check: (facts) => ({ ok: Number(facts.dpi) >= 300, message: 'Press batch requires at least 300 DPI.' }),
        },
      ],
      governed: { allowCreativeWaivers: false },
    });
    const blockedByPolicy = await runBatchOperation({
      policy: policyBlocked,
      rows: [{ id: 'row-1', values: { headline: 'First' } }],
      async renderRow() {
        return { name: 'row-1.svg', bytes: new TextEncoder().encode('<svg/>'), mime: 'image/svg+xml' };
      },
    });
    assert.equal(blockedByPolicy.termination, 'blocked');
    assert.equal(blockedByPolicy.authority, 'work-administrator');
    assert.equal(blockedByPolicy.artifacts.length, 0);

    const midFail = await runBatchOperation({
      attempt: { id: 'batch-run-1', number: 1, idempotencyKey: 'batch-key-1' },
      rows: [
        { id: 'row-0', values: { headline: 'Alpha' } },
        { id: 'row-1', values: { headline: 'Beta' } },
        { id: 'row-2', values: { headline: 'Gamma' } },
      ],
      async renderRow(row, index) {
        if (index === 2) {
          throw new Error('Renderer crashed on row 2.');
        }
        const svg = `<svg xmlns="http://www.w3.org/2000/svg"><text>${String(row.values.headline)}</text></svg>`;
        return { name: `${row.id}.svg`, bytes: new TextEncoder().encode(svg), mime: 'image/svg+xml' };
      },
    });
    validateOutcomeV1(midFail);
    assert.equal(midFail.termination, 'partial');
    assert.deepEqual(midFail.result?.completedRowIds, ['row-0', 'row-1']);
    assert.equal(midFail.artifacts.length, 2);
    assert.equal(midFail.attempt.resumable, true);
    assert.equal(isOutcomeRetrySafe(midFail), true);
  });

  it('runVerifyOperation performs canonical zero-artifact inspection with 6 mapped FindingV1 entries and enforces requireCredential', async () => {
    const rawPdf = buildClassicPdfBytes();
    const signedPdf = await embedC2paInPdf(rawPdf, {
      title: 'Quarterly Report',
      claimGenerator: 'Lolly/1.2.5',
    });

    const verified = await runVerifyOperation({
      bytes: signedPdf,
      name: 'quarterly-report.pdf',
      mime: 'application/pdf',
      requireCredential: true,
    });
    validateOutcomeV1(verified);
    assert.equal(verified.operation, 'verify');
    assert.equal(verified.termination, 'succeeded');
    assert.equal(verified.artifacts.length, 0);
    assert.equal(verified.findings.length, 6);
    assert.deepEqual(
      verified.findings.map((f) => f.targetId),
      ['credential', 'made-with', 'ai', 'licence', 'personal', 'hidden'],
    );
    assert.equal(verified.result?.verdict.madeWithLolly, true);

    const unsignedBlocked = await runVerifyOperation({
      bytes: rawPdf,
      name: 'unsigned.pdf',
      mime: 'application/pdf',
      requireCredential: true,
    });
    validateOutcomeV1(unsignedBlocked);
    assert.equal(unsignedBlocked.termination, 'blocked');
    assert.equal(unsignedBlocked.artifacts.length, 0);
    assert.ok(unsignedBlocked.findings.some((f) => f.code === 'verify.credential-required'));
  });

  it('runRebrandOperation preserves .lolly-rebrand-run.json schema and retains prior-attempt outputs on resume without erasing committed files', async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), 'lolly-route-rebrand-'));
    try {
      const inDir = join(tempRoot, 'inputs');
      const outDir = join(tempRoot, 'outputs');
      await mkdtemp(join(tempRoot, 'scratch-'));
      const { mkdir } = await import('node:fs/promises');
      await mkdir(inDir, { recursive: true });
      await mkdir(outDir, { recursive: true });

      const deckAPath = join(inDir, 'deck-a.pptx');
      const deckBPath = join(inDir, 'deck-b.pptx');
      await writeFile(deckAPath, new TextEncoder().encode('mock-pptx-deck-a-v1'));
      await writeFile(deckBPath, new TextEncoder().encode('mock-pptx-deck-b-v1'));

      // Attempt 1: Deck A commits output cleanly; Deck B hits a retryable failure ('export.failed').
      const run1 = await runRebrandOperation({
        outDir,
        inputs: [deckAPath, deckBPath],
        attempt: { id: 'rebrand-attempt-1', number: 1 },
        async processDeck(entry, helpers) {
          if (entry.input === deckAPath) {
            await helpers.writeOutput('deck-a-rebranded.pptx', new TextEncoder().encode('rebranded-deck-a-bytes'));
            return { outcome: 'ready', stage: 'done' };
          }
          return {
            outcome: 'failed',
            stage: 'compile',
            errorCode: 'export.failed',
            message: 'Temporary disk pressure while writing deck-b.',
          };
        },
      });

      validateOutcomeV1(run1);
      assert.equal(run1.termination, 'partial');
      assert.equal(run1.attempt.resumable, true);
      assert.equal(run1.result?.retrySafe, true);
      assert.equal(isOutcomeRetrySafe(run1), true);
      assert.equal(run1.artifacts.length, 1);
      assert.equal(run1.artifacts[0]?.state, 'committed');
      const deckAOutPath = run1.artifacts[0]!.destination!;
      const deckAShaAttempt1 = run1.artifacts[0]!.facts.sha256;

      // Verify .lolly-rebrand-run.json keeps exact RunManifestDocV1 top-level keys (zero schema mutation).
      const rawManifestJson = JSON.parse(await readFile(join(outDir, RUN_MANIFEST_FILE), 'utf8')) as Record<string, unknown>;
      assert.deepEqual(
        Object.keys(rawManifestJson).sort(),
        ['createdAt', 'files', 'outDir', 'updatedAt', 'version'],
      );
      assert.equal(rawManifestJson.version, 1);

      // Attempt 2 (Resume): Deck A is retained from prior attempt untouched; Deck B succeeds.
      const processedOnResume: string[] = [];
      const run2 = await runRebrandOperation({
        outDir,
        inputs: [deckAPath, deckBPath],
        priorAttemptId: 'rebrand-attempt-1',
        attempt: { id: 'rebrand-attempt-2', number: 2 },
        async processDeck(entry, helpers) {
          processedOnResume.push(entry.input);
          await helpers.writeOutput('deck-b-rebranded.pptx', new TextEncoder().encode('rebranded-deck-b-bytes'));
          return { outcome: 'ready', stage: 'done' };
        },
      });

      validateOutcomeV1(run2);
      assert.equal(run2.termination, 'succeeded');
      assert.equal(run2.attempt.resumable, false);
      assert.equal(run2.result?.retrySafe, false);
      assert.deepEqual(processedOnResume, [deckBPath]);
      assert.deepEqual(run2.result?.retainedInputs, [deckAPath]);

      const retainedArt = run2.artifacts.find((a) => a.state === 'retained-from-prior-attempt');
      const committedArt = run2.artifacts.find((a) => a.state === 'committed');
      assert.ok(retainedArt, 'expected Deck A output to be retained-from-prior-attempt');
      assert.ok(committedArt, 'expected Deck B output to be committed on attempt 2');
      assert.equal(retainedArt!.destination, deckAOutPath);
      assert.equal(retainedArt!.attemptId, 'rebrand-attempt-1');
      assert.equal(retainedArt!.facts.sha256, deckAShaAttempt1);
      assert.equal(committedArt!.attemptId, 'rebrand-attempt-2');

      // Confirm Deck A file on disk was never erased or altered.
      const deckADiskBytes = await readFile(deckAOutPath, 'utf8');
      assert.equal(deckADiskBytes, 'rebranded-deck-a-bytes');
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
});
