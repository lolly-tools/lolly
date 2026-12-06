// SPDX-License-Identifier: MPL-2.0
/**
 * Document Model Step 2 Counterexample Proof Fixtures & Step 3 Shared Contract Suite
 * (`docs/spec/document-model/11-proof-cases.md` & `12-status.md`).
 *
 * Verifies C1 (Case 13), C2 (Case 15), C3 (Case 16), C4 (Case 18), C7 (Case 21),
 * plus `OutcomeV1`, `FindingV1`, `ComponentDefinitionV1`, and `DependencyGraphV1`.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOLLY_CHART_LAYER_MIN_READER,
  ReferenceCanvasDoc,
  applyPatchEnvelope,
  assertBoxRowScalarBoundary,
  buildDependencyGraphV1,
  componentFromDesignToolDraft,
  evaluatePolicyWithWaivers,
  findingFromCheck,
  findingFromDesign,
  findingFromFileOp,
  findingFromPreflight,
  fingerprintPolicyFacts,
  isOutcomeRetrySafe,
  lollyFeatureReader,
  validateCanvasOp,
  validateMergedHierarchy,
  validateOutcomeV1,
  validateRetainedPackageStateV1,
  validateTypedPayloadRecordV1,
  type CanvasOp,
  type ChartSpecV1,
  type OutcomeV1,
  type PolicyRuleV1,
  type Scalar,
} from '@lolly-tools/core';
import { inspectDesignV1 } from '@lolly-tools/core/design-v1';
import type { DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';

const SAMPLE_CHART_SPEC: ChartSpecV1 = {
  version: 1,
  datasets: [
    {
      id: 'arr-data',
      fields: [
        { id: 'quarter', label: 'Quarter', type: 'string', role: 'dimension' },
        { id: 'arr', label: 'ARR ($M)', type: 'number', role: 'measure' },
      ],
      rows: [
        { quarter: 'Q1', arr: 18.4 },
        { quarter: 'Q2', arr: 22.1 },
        { quarter: 'Q3', arr: 26.8 },
      ],
    },
  ],
  series: [
    {
      id: 'arr-series',
      name: 'ARR ($M)',
      dataset: 'arr-data',
      mark: 'bar',
      channels: {
        x: { field: 'quarter', type: 'string' },
        y: { field: 'arr', type: 'number' },
      },
    },
  ],
  theme: {
    id: 'default',
    source: 'lolly-fallback',
    font: { brand: 'sans' },
    colours: {
      surface: '#ffffff',
      ink: '#0f172a',
      muted: '#64748b',
      edge: '#cbd5e1',
      primary: '#2563eb',
      secondary: '#10b981',
      categorical: ['#2563eb', '#10b981'],
      sequential: ['#dbeafe', '#1d4ed8'],
      diverging: ['#ef4444', '#ffffff', '#2563eb'],
    },
    marks: { lineWidth: 2, cornerRadius: 4, pointShape: 'circle', patterns: false },
    scene: { material: 'matte', roughness: 0.8, metalness: 0, shadows: false },
    motion: { easing: 'smooth', durationMs: 400, staggerMs: 40 },
  },
  presentation: {
    style: 'clean',
    dimension: 2,
    rendererFamily: 'svg',
    exportFidelity: 'vector',
    width: 640,
    height: 360,
    transparent: false,
  },
  accessibility: {
    title: 'Quarterly ARR growth',
    description: 'ARR rose from $18.4M in Q1 to $26.8M in Q3.',
    readingOrder: ['title', 'arr-series'],
    table: {
      columns: ['Quarter', 'ARR ($M)'],
      rows: [['Q1', 18.4], ['Q2', 22.1], ['Q3', 26.8]],
    },
    colourOnly: false,
    patterns: false,
  },
};

describe('Document Model Step 2 Counterexamples & Step 3 Contracts', () => {
  it('C1 (Case 13): enforces scalar row wire boundary while preserving nested ChartSpecV1 in TypedPayloadRecordV1', () => {
    const badOp = {
      k: 'add',
      id: 'layer-chart',
      orderKey: 'a0',
      row: { id: 'layer-chart', kind: 'chart', chartSpec: SAMPLE_CHART_SPEC },
      origin: { client: 'alice', clock: 1 },
    };
    assert.equal(validateCanvasOp(badOp).valid, false);
    assert.throws(
      () => assertBoxRowScalarBoundary({ id: 'layer-chart', kind: 'chart', chartSpec: SAMPLE_CHART_SPEC }),
      /violates scalar boundary/,
    );

    assert.throws(
      () => assertBoxRowScalarBoundary({ id: 'layer-chart', kind: 'chart', chartId: JSON.stringify(SAMPLE_CHART_SPEC) }),
      /cannot smuggle opaque JSON/,
    );

    const cleanRow = assertBoxRowScalarBoundary({
      id: 'layer-chart',
      kind: 'chart',
      x: 80,
      y: 120,
      w: 640,
      h: 360,
      chartId: 'q3-arr',
    });
    const payload = validateTypedPayloadRecordV1<ChartSpecV1>({
      id: 'q3-arr',
      kind: 'chart',
      schemaVersion: 1,
      value: SAMPLE_CHART_SPEC,
    });
    assert.equal(cleanRow.chartId, 'q3-arr');
    assert.equal(payload.value.accessibility.description, 'ARR rose from $18.4M in Q1 to $26.8M in Q3.');
    assert.equal(lollyFeatureReader({ toolId: 'design', session: { boxes: [cleanRow] } }), LOLLY_CHART_LAYER_MIN_READER);
  });

  it('C2 (Case 15): detects concurrent reparent cycles in both delivery orders and enforces all-or-nothing PatchEnvelopeV1', () => {
    const seedOps: CanvasOp[] = [
      { k: 'add', id: 'A', orderKey: 'a0', row: { id: 'A', kind: 'group', group: '' }, origin: { client: 'seed', clock: 1 } },
      { k: 'add', id: 'B', orderKey: 'a1', row: { id: 'B', kind: 'group', group: '' }, origin: { client: 'seed', clock: 2 } },
    ];
    const aliceReparent: CanvasOp = { k: 'field', id: 'A', field: 'group', value: 'B', origin: { client: 'alice', clock: 3 } };
    const bobReparent: CanvasOp = { k: 'field', id: 'B', field: 'group', value: 'A', origin: { client: 'bob', clock: 3 } };

    const doc1 = new ReferenceCanvasDoc();
    for (const op of [...seedOps, aliceReparent, bobReparent]) doc1.apply(op);

    const doc2 = new ReferenceCanvasDoc();
    for (const op of [...seedOps, bobReparent, aliceReparent]) doc2.apply(op);
    const serializedSnapshotBoxes = JSON.parse(JSON.stringify(doc2.canonicalBoxes())) as Array<Record<string, unknown>>;

    for (const boxes of [doc1.canonicalBoxes(), serializedSnapshotBoxes]) {
      const hierarchyFindings = validateMergedHierarchy(boxes);
      assert.ok(hierarchyFindings.some((f) => f.code === 'hierarchy.ownership-cycle'));
      const designInspection = inspectDesignV1(boxes);
      assert.equal(designInspection.valid, false);
      assert.ok(designInspection.findings.some((f) => f.id === 'design.layer.ownership-cycle'));
    }

    const initialRows: Array<Record<string, Scalar>> = [
      { id: 'f1', kind: 'frame', x: 0, y: 0, w: 1200, h: 630 },
      { id: 't1', kind: 'text', frame: 'f1', text: 'Original' },
    ];
    const stale = applyPatchEnvelope(
      { revision: 'rev-2', rows: initialRows, payloads: {} },
      { baseRevision: 'rev-1', ops: [{ op: 'set', id: 't1', set: { text: 'Stale write' } }] },
    );
    assert.equal(stale.ok, false);
    if (!stale.ok) assert.equal(stale.refusal, 'stale-revision');

    const rolledBack = applyPatchEnvelope(
      { revision: 'rev-2', rows: initialRows, payloads: {} },
      {
        baseRevision: 'rev-2',
        ops: [
          { op: 'set', id: 't1', set: { text: 'Mutated first' } },
          { op: 'remove', id: 'f1', cascade: false },
        ],
      },
    );
    assert.equal(rolledBack.ok, false);
    assert.equal(initialRows[1]!.text, 'Original');
  });

  it('C3 (Case 16): distinguishes zero-artifact inspections, partial batch cancellations with retained artifacts, and retry safety', () => {
    const verifyOutcome = validateOutcomeV1({
      version: 1,
      operation: 'verify',
      termination: 'succeeded',
      result: { verdict: 'made-with-lolly', trusted: true },
      artifacts: [],
      effects: [],
      findings: [],
      attempt: { id: 'att-1', number: 1, resumable: false },
      recording: { capture: 'none', retention: 'ephemeral', replay: 'deterministic-inputs' },
    });
    assert.equal(verifyOutcome.termination, 'succeeded');
    assert.equal(verifyOutcome.artifacts.length, 0);

    const twoArtifacts = [
      {
        id: 'row-1',
        role: 'output',
        facts: { name: '01-card.png', format: 'png', mime: 'image/png', size: 14200, sha256: 'a'.repeat(64) },
        attemptId: 'att-batch-1',
        state: 'committed' as const,
      },
      {
        id: 'row-2',
        role: 'output',
        facts: { name: '02-card.png', format: 'png', mime: 'image/png', size: 15100, sha256: 'b'.repeat(64) },
        attemptId: 'att-batch-1',
        state: 'committed' as const,
      },
    ];
    assert.throws(() =>
      validateOutcomeV1({
        version: 1,
        operation: 'batch',
        termination: 'cancelled',
        artifacts: twoArtifacts,
        effects: [],
        findings: [],
        attempt: { id: 'att-batch-1', number: 1, resumable: true },
        recording: { capture: 'summary', retention: 'session', replay: 'deterministic-inputs' },
      }),
    );

    const partialBatch: OutcomeV1<{ completedRows: number }> = validateOutcomeV1({
      version: 1,
      operation: 'batch',
      termination: 'partial',
      result: { completedRows: 2 },
      artifacts: twoArtifacts,
      effects: [{ kind: 'remote-delivery', target: 's3://bucket/cards', state: 'unknown' }],
      findings: [],
      attempt: { id: 'att-batch-1', number: 1, resumable: true },
      recording: { capture: 'summary', retention: 'session', replay: 'deterministic-inputs' },
    });
    assert.equal(partialBatch.artifacts.length, 2);
    assert.equal(isOutcomeRetrySafe(partialBatch), false);

    assert.equal(findingFromFileOp({ code: 'f.1', severity: 'warning', message: 'm' }).severity, 'warning');
    assert.equal(findingFromPreflight({ id: 'count.pages', severity: 'warn', message: 'm' }).severity, 'warning');
    assert.equal(
      findingFromCheck({
        code: 'brand.contrast',
        family: 'brand',
        severity: 'warn',
        message: 'm',
        origin: { checker: 'brand-check', id: 'brand.contrast' },
      }).severity,
      'warning',
    );
    assert.equal(findingFromDesign({ id: 'design.text.empty', severity: 'warn', path: '/boxes/0', message: 'm' }).severity, 'warning');
  });

  it('C4 (Case 18): resolves authority first for local waivers, blocks under governed disallow, and invalidates on fact change', () => {
    const approvedFontRule: PolicyRuleV1 = {
      id: 'brand.approved-font',
      layer: 'design-system',
      waivability: 'waivable-creative',
      check: (facts) => ({
        ok: facts.font === 'SUSE',
        message: `Font "${String(facts.font)}" is outside the approved brand font list.`,
      }),
    };
    const factsV1 = { font: 'Inter', surface: 'poster' };
    const fpV1 = fingerprintPolicyFacts('doc-42', factsV1);
    const localWaiver = {
      ruleId: 'brand.approved-font',
      documentId: 'doc-42',
      factFingerprint: fpV1,
      authority: 'local-person' as const,
      reason: 'Co-hosted community meetup poster',
    };

    const unmanaged = evaluatePolicyWithWaivers({
      documentId: 'doc-42',
      facts: factsV1,
      rules: [approvedFontRule],
      waivers: [localWaiver],
    });
    assert.equal(unmanaged.authority, 'local-person');
    assert.equal(unmanaged.termination, 'succeeded');
    assert.equal(unmanaged.conformanceFindings[0]?.status, 'excepted');

    const governedBlocked = evaluatePolicyWithWaivers({
      documentId: 'doc-42',
      facts: factsV1,
      rules: [approvedFontRule],
      waivers: [localWaiver],
      governed: { allowCreativeWaivers: false },
    });
    assert.equal(governedBlocked.authority, 'work-administrator');
    assert.equal(governedBlocked.termination, 'blocked');
    assert.equal(governedBlocked.conformanceFindings[0]?.status, 'failed');

    const changedFacts = evaluatePolicyWithWaivers({
      documentId: 'doc-42',
      facts: { font: 'Comic Sans', surface: 'poster' },
      rules: [approvedFontRule],
      waivers: [localWaiver],
    });
    assert.equal(changedFacts.termination, 'blocked');

    const conflict = evaluatePolicyWithWaivers({
      documentId: 'doc-42',
      facts: factsV1,
      rules: [
        { id: 'rule.theme-light', layer: 'tool', waivability: 'structural', conflictSlot: 'theme', requiredValue: 'light', check: () => ({ ok: true }) },
        { id: 'rule.theme-dark', layer: 'work-overlay', waivability: 'structural', conflictSlot: 'theme', requiredValue: 'dark', check: () => ({ ok: true }) },
      ],
    });
    assert.equal(conflict.termination, 'blocked');
    assert.match(conflict.activeFindings[0]?.message ?? '', /rule\.theme-light.*rule\.theme-dark/);
  });

  it('C7 (Case 21) & Step 3 Component/Graph: validates RetainedPackageStateV1, ComponentDefinitionV1, and deterministic DependencyGraphV1', () => {
    const retained = validateRetainedPackageStateV1({
      version: 1,
      manifestExtras: {
        extensions: { 'vendor.notes': { version: 1 } },
        minReader: 999,
      },
      parts: [
        {
          path: 'extensions/vendor.notes/thread.json',
          owner: 'extension',
          integrity: `sha256-${Buffer.alloc(32, 7).toString('base64')}`,
          seenAtRevision: 3,
          inlineBase64: Buffer.from('{"comments":[]}').toString('base64'),
        },
      ],
    });
    assert.equal('minReader' in retained.manifestExtras, false);
    assert.deepEqual(retained.manifestExtras.extensions, { 'vendor.notes': { version: 1 } });
    assert.equal(retained.parts.length, 1);

    assert.throws(() =>
      validateRetainedPackageStateV1({
        version: 1,
        manifestExtras: {},
        parts: [{ path: '../escape.json', owner: 'opaque', integrity: 'sha256-abc=', seenAtRevision: 1 }],
      }),
    );

    const draft: DesignToolDraftV1 = {
      schemaVersion: 1,
      id: 'event-speaker-card',
      name: 'Event Speaker Card',
      version: '1.0.0',
      presentation: 'sidebar',
      formats: ['png', 'svg', 'pdf'],
      inputs: [
        {
          input: { id: 'speaker', label: 'Speaker', type: 'text', default: 'Ada Lovelace' },
          targets: [{ variantId: 'default', layerId: 'name-layer', property: 'text' }],
        },
      ],
      variants: [],
      defaultVariant: 'default',
      choices: [],
      recipes: [],
    };
    const comp = componentFromDesignToolDraft(draft, [
      { id: 'font/suse-sans', kind: 'font', version: '2.1', required: 'required' },
    ]);
    assert.equal(comp.kind, 'design-component');
    assert.equal(comp.dependencies?.length, 1);

    const graph = buildDependencyGraphV1(
      [
        { id: 'font/suse-sans', kind: 'font', version: '2.1', origin: 'declared' },
        { id: 'font/suse-sans', kind: 'font', version: '2.1', origin: 'observed' },
        { id: 'event-speaker-card', kind: 'component', version: '1.0.0', origin: 'declared' },
      ],
      [{ from: 'event-speaker-card', to: 'font/suse-sans', kind: 'uses' }],
    );
    assert.equal(graph.nodes.length, 2);
    assert.equal(graph.nodes.find((n) => n.id === 'font/suse-sans')?.origin, 'both');
  });
});
