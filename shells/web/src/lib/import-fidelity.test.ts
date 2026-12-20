// SPDX-License-Identifier: MPL-2.0
/**
 * Deterministic unit and adapter tests for Plan 429 (import fidelity, source
 * retention, untrusted content isolation, bulk font substitution + undo,
 * semantic/raster round-trip comparison, and shared-report sanitization).
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/import-fidelity.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  FORMAT_CAPABILITIES,
  analyzeDocxOfficeImport,
  analyzePptxOfficeImport,
  analyzeSvgDesignImport,
  applyFontSubstitution,
  authorizeExternalReference,
  buildDesignImportFidelityReport,
  buildUnsupportedFileReport,
  compareRasterBuffers,
  createFontSubstitutionSession,
  createMemorySourceStore,
  extractSemanticSnapshot,
  hashBytesSha256,
  inspectUntrustedSvgMarkup,
  previewFontSubstitution,
  relinkExternalFinding,
  retainImportSource,
  retrieveOriginalSource,
  runRoundTripComparison,
  sanitizeImportReportForSharing,
  stripPrivatePaths,
  undoToInitialImport,
  type EditableDesignBox,
  type RasterBuffer,
} from './import-fidelity.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
const parseXml = (xml: string): Document => new dom.window.DOMParser().parseFromString(xml, 'application/xml');

const SAMPLE_LAYERED_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <defs>
    <clipPath id="hero-clip"><circle cx="200" cy="200" r="120"/></clipPath>
    <filter id="turbulent-glow">
      <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3"/>
    </filter>
  </defs>
  <script>alert('untrusted')</script>
  <foreignObject width="100" height="100"><div>unsafe</div></foreignObject>
  <rect id="bg-card" x="0" y="0" width="800" height="600" fill="#ffffff" onclick="evil()"/>
  <text id="headline" x="40" y="90" font-family="BrandCustomSerif" font-size="42">Launch Event</text>
  <text id="subhead" x="40" y="150" font-family="BrandCustomSerif" font-size="24">Berlin 2026</text>
  <rect id="clipped-badge" x="80" y="180" width="240" height="240" fill="#1a7f37" clip-path="url(#hero-clip)"/>
  <image id="hero-photo" x="400" y="100" width="320" height="240" href="https://cdn.example.invalid/private/photo.png"/>
  <rect id="fx-panel" x="40" y="420" width="300" height="120" fill="#0d47a1" filter="url(#turbulent-glow)"/>
</svg>
`;

const CLEAN_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
  <rect id="bg" x="0" y="0" width="600" height="400" fill="#ffffff"/>
  <text id="title" x="32" y="80" font-family="sans" font-size="32">Clean Title</text>
</svg>
`;

function buildSamplePptxParts(): Record<string, string> {
  const presentation = `<?xml version="1.0" encoding="UTF-8"?>
  <p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
    <p:sldSz cx="9144000" cy="5143500"/>
  </p:presentation>`;
  const presRels = `<?xml version="1.0" encoding="UTF-8"?>
  <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
  </Relationships>`;
  const slide1 = `<?xml version="1.0" encoding="UTF-8"?>
  <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
         xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
         xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <p:cSld>
      <p:spTree>
        <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
        <p:grpSpPr/>
        <p:sp>
          <p:nvSpPr><p:cNvPr id="2" name="Slide Title"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
          <p:spPr>
            <a:xfrm><a:off x="457200" y="274638"/><a:ext cx="8229600" cy="1143000"/></a:xfrm>
            <a:effectLst><a:glow rad="63500"><a:srgbClr val="00AAFF"/></a:glow></a:effectLst>
          </p:spPr>
          <p:txBody>
            <a:bodyPr/>
            <a:p><a:r><a:rPr sz="3600"><a:latin typeface="DeckDisplayPro"/></a:rPr><a:t>Quarterly Review</a:t></a:r></a:p>
          </p:txBody>
        </p:sp>
        <p:pic>
          <p:nvPicPr><p:cNvPr id="3" name="Cropped Photo"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
          <p:blipFill>
            <a:blip r:embed="rIdImg1"/>
            <a:srcRect l="15000" t="10000" r="15000" b="10000"/>
          </p:blipFill>
          <p:spPr><a:xfrm><a:off x="457200" y="1600200"/><a:ext cx="3000000" cy="2000000"/></a:xfrm></p:spPr>
        </p:pic>
        <p:graphicFrame>
          <p:nvGraphicFramePr><p:cNvPr id="4" name="Org SmartArt"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
          <p:xfrm><a:off x="4000000" y="1600200"/><a:ext cx="3500000" cy="2000000"/></p:xfrm>
          <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/diagram"/></a:graphic>
        </p:graphicFrame>
      </p:spTree>
    </p:cSld>
  </p:sld>`;
  const slide1Rels = `<?xml version="1.0" encoding="UTF-8"?>
  <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
    <Relationship Id="rIdExt1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="https://intranet.example.invalid/assets/banner.png" TargetMode="External"/>
  </Relationships>`;
  return {
    'ppt/presentation.xml': presentation,
    'ppt/_rels/presentation.xml.rels': presRels,
    'ppt/slides/slide1.xml': slide1,
    'ppt/slides/_rels/slide1.xml.rels': slide1Rels,
    'ppt/media/image1.png': 'fake-png-bytes',
  };
}

function buildSampleDocxParts(): Record<string, string> {
  const docXml = `<?xml version="1.0" encoding="UTF-8"?>
  <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
              xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
    <w:body>
      <w:p>
        <w:r>
          <w:rPr><w:rFonts w:ascii="OfficeCustomSerif"/></w:rPr>
          <w:t>Executive Summary</w:t>
        </w:r>
      </w:p>
      <w:p><m:oMath><m:r><m:t>E=mc^2</m:t></m:r></m:oMath></w:p>
    </w:body>
  </w:document>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
  <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rIdExtImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="https://cdn.example.invalid/chart.png" TargetMode="External"/>
  </Relationships>`;
  return {
    'word/document.xml': docXml,
    'word/_rels/document.xml.rels': relsXml,
  };
}

test('straightforward clean import stays quiet with zero attention findings', () => {
  const report = analyzeSvgDesignImport(CLEAN_SVG, {
    fileName: 'clean-card.svg',
    knownFamilies: ['sans', 'mono'],
  });
  assert.equal(report.summary.quiet, true);
  assert.equal(report.summary.attentionCount, 0);
  assert.equal(report.summary.headline, '');
  assert.equal(report.mode, 'editable-layers');
  assert.equal(report.flattenedPreviewOnly, false);
  assert.ok(report.editableLayerCount >= 2);
});

test('layered SVG sample reports missing font, clipping, external image, unsupported effect, and untrusted content with zero external fetches', async () => {
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  Object.defineProperty(globalThis, 'fetch', {
    value: async () => {
      fetchCalls += 1;
      throw new Error('Unexpected external fetch during import');
    },
    configurable: true,
    writable: true,
  });

  try {
    const inspection = inspectUntrustedSvgMarkup(SAMPLE_LAYERED_SVG);
    assert.equal(inspection.sanitizedMarkup.includes('<script'), false);
    assert.equal(inspection.sanitizedMarkup.includes('<foreignObject'), false);
    assert.equal(inspection.sanitizedMarkup.includes('onclick='), false);
    assert.equal(inspection.sanitizedMarkup.includes('cdn.example.invalid'), false);
    assert.equal(inspection.externalRefs.length, 1);
    assert.equal(inspection.externalRefs[0]!.authorized, false);
    assert.equal(inspection.externalRefs[0]!.fetched, false);

    const store = createMemorySourceStore({ persistent: true, offlineCapable: true });
    const bytes = new TextEncoder().encode(SAMPLE_LAYERED_SVG);
    const { retention, retentionKey } = await retainImportSource({
      fileName: 'campaign-poster.svg',
      mediaType: 'image/svg+xml',
      bytes,
      store,
    });

    const report = analyzeSvgDesignImport(SAMPLE_LAYERED_SVG, {
      fileName: 'campaign-poster.svg',
      byteLength: bytes.byteLength,
      knownFamilies: ['sans', 'mono'],
      retention,
      retentionKey,
    });

    assert.equal(fetchCalls, 0, 'import and report generation must make zero external fetches');
    assert.equal(report.summary.quiet, false);
    assert.ok(report.findings.some((f) => f.code === 'missing-font' && f.sourceFont === 'BrandCustomSerif' && f.locator.objectId === 'headline'));
    assert.ok(report.findings.some((f) => f.code === 'clipping-flattened' && f.status === 'preserved' && f.locator.objectId === 'clipped-badge'));
    assert.ok(report.findings.some((f) => f.code === 'external-image-blocked' && f.status === 'unavailable' && f.locator.objectId === 'hero-photo'));
    assert.ok(report.findings.some((f) => f.code === 'unsupported-effect' && f.status === 'approximated' && f.locator.objectId === 'fx-panel'));
    assert.ok(report.findings.some((f) => f.code === 'untrusted-content-removed'));
    assert.ok(report.findings.every((f) => f.phase === 'import'));

    // External reference stays inactive until explicit consent.
    const extRef = report.externalReferences[0]!;
    const denied = await authorizeExternalReference(
      report,
      extRef.id,
      async () => {
        fetchCalls += 1;
        return new Uint8Array([1, 2, 3]);
      },
      { explicitConsent: false },
    );
    assert.equal(denied.ok, false);
    assert.equal(fetchCalls, 0);

    // Explicit consent allows the caller-supplied fetcher to run once.
    const allowed = await authorizeExternalReference(
      report,
      extRef.id,
      async () => {
        fetchCalls += 1;
        return new Uint8Array([9, 8, 7]);
      },
      { explicitConsent: true },
    );
    assert.equal(allowed.ok, true);
    assert.equal(fetchCalls, 1);
    if (allowed.ok) {
      assert.equal(allowed.report.externalReferences[0]!.authorized, true);
      assert.equal(allowed.report.externalReferences[0]!.fetched, true);
      const extFinding = allowed.report.findings.find((f) => f.externalRefId === extRef.id);
      assert.equal(extFinding?.resolved, true);
    }

    // Relinking an external image locally resolves without any network call.
    const extFinding = report.findings.find((f) => f.code === 'external-image-blocked')!;
    const relinked = relinkExternalFinding(report, extFinding.id, 'user-asset:local-photo-1');
    assert.equal(relinked.findings.find((f) => f.id === extFinding.id)?.resolved, true);
    assert.equal(relinked.externalReferences[0]!.relinkedAssetId, 'user-asset:local-photo-1');
  } finally {
    Object.defineProperty(globalThis, 'fetch', {
      value: originalFetch,
      configurable: true,
      writable: true,
    });
  }
});

test('office PPTX and DOCX adapters report missing fonts, clipping, external images, and unsupported effects without external fetches', () => {
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  Object.defineProperty(globalThis, 'fetch', {
    value: async () => {
      fetchCalls += 1;
      throw new Error('Office import must never fetch externally');
    },
    configurable: true,
    writable: true,
  });

  try {
    const pptxReport = analyzePptxOfficeImport(buildSamplePptxParts(), parseXml, {
      fileName: 'board-deck.pptx',
      knownFamilies: ['sans', 'mono'],
    });
    assert.equal(pptxReport.format, 'pptx');
    assert.equal(pptxReport.capabilities.import.editableText, true);
    assert.equal(pptxReport.capabilities.export.supported, true);
    assert.ok(pptxReport.findings.some((f) => f.code === 'missing-font' && f.sourceFont === 'DeckDisplayPro'));
    assert.ok(pptxReport.findings.some((f) => f.code === 'clipping-flattened'));
    assert.ok(pptxReport.findings.some((f) => f.code === 'external-image-blocked' && f.status === 'unavailable'));
    assert.ok(pptxReport.findings.some((f) => f.code === 'unsupported-effect'));
    assert.ok(pptxReport.findings.some((f) => f.code === 'unsupported-object'));
    assert.equal(pptxReport.externalReferences.length, 1);
    assert.equal(pptxReport.externalReferences[0]!.fetched, false);

    const docxReport = analyzeDocxOfficeImport(buildSampleDocxParts(), parseXml, {
      fileName: 'brief.docx',
      knownFamilies: ['sans', 'mono'],
    });
    assert.equal(docxReport.format, 'docx');
    assert.ok(docxReport.findings.some((f) => f.code === 'missing-font' && f.sourceFont === 'OfficeCustomSerif'));
    assert.ok(docxReport.findings.some((f) => f.code === 'external-image-blocked'));
    assert.ok(docxReport.findings.some((f) => f.code === 'unsupported-effect'));
    assert.equal(fetchCalls, 0);
  } finally {
    Object.defineProperty(globalThis, 'fetch', {
      value: originalFetch,
      configurable: true,
      writable: true,
    });
  }
});

test('original bytes stay unchanged when retained, survive offline reopen when persistent, and fail honestly on quota denial, read-only sources, and unsupported files', async () => {
  const original = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x42, 0x79, 0x74, 0x65, 0x73]);
  const expectedSha = await hashBytesSha256(original);
  const callerCopy = new Uint8Array(original);

  // 1. Persistent offline-capable retention preserves exact bytes even if caller mutates input array afterwards.
  const persistentStore = createMemorySourceStore({ persistent: true, offlineCapable: true });
  const retained = await retainImportSource({
    fileName: 'brochure.pdf',
    mediaType: 'application/pdf',
    bytes: callerCopy,
    store: persistentStore,
  });
  callerCopy[0] = 0xff; // Mutate caller buffer after retain.

  assert.equal(retained.retention.status, 'retained-persistent');
  assert.equal(retained.retention.availableAfterClose, true);
  assert.equal(retained.retention.offlineCapable, true);
  assert.equal(retained.retention.sha256, expectedSha);

  const offlineReopen = await retrieveOriginalSource(
    retained.retention,
    retained.retentionKey,
    persistentStore,
    { offline: true },
  );
  assert.equal(offlineReopen.ok, true);
  if (offlineReopen.ok) {
    assert.equal(offlineReopen.intact, true);
    assert.equal(offlineReopen.sha256, expectedSha);
    assert.deepEqual(Array.from(offlineReopen.bytes), Array.from(original));
  }

  // 2. Session-only retention honestly explains unavailability after closing and offline.
  const sessionStore = createMemorySourceStore({ persistent: false, offlineCapable: false });
  const sessionRetained = await retainImportSource({
    fileName: 'session.svg',
    mediaType: 'image/svg+xml',
    bytes: original,
    store: sessionStore,
  });
  assert.equal(sessionRetained.retention.status, 'retained-session-only');
  assert.equal(sessionRetained.retention.availableAfterClose, false);
  const sessionOffline = await retrieveOriginalSource(
    sessionRetained.retention,
    sessionRetained.retentionKey,
    sessionStore,
    { offline: true },
  );
  assert.equal(sessionOffline.ok, false);

  // 3. Quota denial honestly explains no copy is kept BEFORE promising recovery.
  const tinyQuotaStore = createMemorySourceStore({ persistent: true, quotaBytes: 4 });
  const quotaDenied = await retainImportSource({
    fileName: 'huge-deck.pptx',
    bytes: original,
    store: tinyQuotaStore,
  });
  assert.equal(quotaDenied.retention.status, 'not-retained');
  assert.equal(quotaDenied.retention.quotaDenied, true);
  assert.equal(quotaDenied.retention.canRetrieveNow, false);
  assert.equal(quotaDenied.retention.availableAfterClose, false);
  assert.match(quotaDenied.retention.reason, /quota/i);

  // 4. Read-only source on read-only storage reports honestly without mutating or claiming recovery.
  const readOnlyStore = createMemorySourceStore({ persistent: true, readOnly: true });
  const readOnlyResult = await retainImportSource({
    fileName: 'locked-archive.pdf',
    bytes: original,
    store: readOnlyStore,
    readOnly: true,
  });
  assert.equal(readOnlyResult.retention.status, 'read-only-reference');
  assert.equal(readOnlyResult.retention.readOnlySource, true);
  assert.equal(readOnlyResult.retention.canRetrieveNow, false);
  assert.equal(readOnlyResult.retention.availableAfterClose, false);

  // 5. Unsupported file produces an explicit unavailable report with honest retention state.
  const unsupported = buildUnsupportedFileReport({
    fileName: 'mystery.sketchx',
    byteLength: original.byteLength,
    retention: quotaDenied.retention,
    retentionKey: quotaDenied.retentionKey,
  });
  assert.equal(unsupported.mode, 'unsupported');
  assert.equal(unsupported.editableLayerCount, 0);
  assert.equal(unsupported.findings[0]!.status, 'unavailable');
  assert.equal(unsupported.findings[0]!.actions[0]!.supported, false);
});

test('flattened preview is never represented as editable layers', () => {
  const boxes: EditableDesignBox[] = [
    { id: 'af-preview', kind: 'image', name: 'Affinity preview', w: 1200, h: 800, flattenedPreview: true },
  ];
  const report = buildDesignImportFidelityReport({
    fileName: 'poster.afdesign',
    format: 'affinity',
    boxes,
    flattenedPreviewOnly: true,
    flattenedReason: 'Layers could not be parsed; showing embedded preview picture.',
  });
  assert.equal(report.mode, 'flattened-preview');
  assert.equal(report.flattenedPreviewOnly, true);
  assert.equal(report.editableLayerCount, 0);
  assert.equal(report.summary.quiet, false);
  assert.equal(report.findings.some((f) => f.status === 'editable'), false);
  assert.ok(report.findings.some((f) => f.code === 'flattened-preview-only' && f.status === 'preserved'));
});

test('bulk font substitution previews without mutating, applies across all matching objects, and single-step undo restores initial import', () => {
  const initialBoxes: EditableDesignBox[] = [
    { id: 'box-1', kind: 'text', name: 'Title', text: 'Hello', font: 'BrandCustomSerif', sourceFont: 'BrandCustomSerif' },
    { id: 'box-2', kind: 'text', name: 'Subtitle', text: 'World', font: 'BrandCustomSerif', sourceFont: 'BrandCustomSerif' },
    { id: 'box-3', kind: 'text', name: 'Caption', text: 'Footer', font: 'BrandCustomSerif', sourceFont: 'BrandCustomSerif' },
    { id: 'box-4', kind: 'text', name: 'Code', text: 'v1.0', font: 'mono', sourceFont: 'mono' },
    { id: 'box-5', kind: 'box', name: 'Backdrop', bg: '#ffffff' },
  ];
  const initialReport = buildDesignImportFidelityReport({
    fileName: 'flyer.svg',
    boxes: initialBoxes,
    fontSubstitutions: ['BrandCustomSerif'],
  });
  assert.equal(initialReport.summary.attentionCount, 1);

  const session = createFontSubstitutionSession(initialBoxes, initialReport);

  // Preview must not mutate currentBoxes.
  const preview = previewFontSubstitution(session, 'BrandCustomSerif', 'display');
  assert.deepEqual(preview.affectedObjectIds, ['box-1', 'box-2', 'box-3']);
  assert.equal(preview.affectedCount, 3);
  assert.equal(preview.previewBoxes[0]!.font, 'display');
  assert.equal(session.currentBoxes[0]!.font, 'BrandCustomSerif');

  // Apply substitutes all 3 matching objects and leaves non-matching text untouched.
  const applied = applyFontSubstitution(session, 'BrandCustomSerif', 'display');
  assert.deepEqual(applied.affectedObjectIds, ['box-1', 'box-2', 'box-3']);
  assert.equal(applied.boxes[0]!.font, 'display');
  assert.equal(applied.boxes[1]!.font, 'display');
  assert.equal(applied.boxes[2]!.font, 'display');
  assert.equal(applied.boxes[3]!.font, 'mono');
  assert.equal(applied.report.summary.attentionCount, 0);
  assert.equal(applied.state.canUndoToInitial, true);

  // Single-step undo restores exact initial import boxes and unresolved report state.
  const undone = undoToInitialImport(applied.state);
  assert.deepEqual(undone.boxes, initialBoxes);
  assert.equal(undone.report.summary.attentionCount, 1);
  assert.equal(undone.report.findings[0]!.resolved, undefined);
  assert.equal(undone.state.canUndoToInitial, false);
});

test('semantic round-trip comparator separates import-phase changes from export-phase changes alongside raster comparison', () => {
  const sourceSnapshot = {
    label: 'original-design',
    objects: [
      {
        locatorId: 'page:0/layer:title',
        objectId: 'title',
        objectName: 'Title',
        pageIndex: 0,
        kind: 'text' as const,
        editable: true,
        text: 'Summit 2026',
        font: 'BrandCustomSerif',
        x: 40,
        y: 40,
        w: 400,
        h: 80,
      },
      {
        locatorId: 'page:0/layer:card',
        objectId: 'card',
        objectName: 'Card',
        pageIndex: 0,
        kind: 'shape' as const,
        editable: true,
        x: 40,
        y: 160,
        w: 320,
        h: 200,
        hasClip: true,
        effects: ['shadow:soft'],
      },
      {
        locatorId: 'page:0/layer:photo',
        objectId: 'photo',
        objectName: 'Hero Photo',
        pageIndex: 0,
        kind: 'image' as const,
        editable: true,
        x: 400,
        y: 160,
        w: 320,
        h: 200,
        hasImage: true,
        externalRef: 'https://cdn.example.invalid/hero.png',
      },
    ],
  };

  // At import: font was approximated to "sans" and external image was blocked (hasImage: false).
  const importedBoxes: EditableDesignBox[] = [
    { id: 'title', kind: 'text', name: 'Title', text: 'Summit 2026', font: 'sans', x: 40, y: 40, w: 400, h: 80 },
    { id: 'card', kind: 'box', name: 'Card', x: 40, y: 160, w: 320, h: 200, clip: 'circle', shadow: 'soft' },
    { id: 'photo', kind: 'image', name: 'Hero Photo', x: 400, y: 160, w: 320, h: 200 },
  ];
  const importedSnapshot = extractSemanticSnapshot(importedBoxes, { label: 'imported' });

  // On export + reimport: shadow effect dropped and card shifted by 12px.
  const exportedReimportBoxes: EditableDesignBox[] = [
    { id: 'title', kind: 'text', name: 'Title', text: 'Summit 2026', font: 'sans', x: 40, y: 40, w: 400, h: 80 },
    { id: 'card', kind: 'box', name: 'Card', x: 52, y: 160, w: 320, h: 200, clip: 'circle', shadow: 'none' },
    { id: 'photo', kind: 'image', name: 'Hero Photo', x: 400, y: 160, w: 320, h: 200 },
  ];
  const exportedReimportSnapshot = extractSemanticSnapshot(exportedReimportBoxes, { label: 'reimported-after-export' });

  // Deterministic 4x4 RGBA buffers for raster comparison.
  const expectedRaster: RasterBuffer = { width: 4, height: 4, data: new Uint8Array(4 * 4 * 4).fill(255) };
  const actualExportRaster: RasterBuffer = { width: 4, height: 4, data: new Uint8Array(4 * 4 * 4).fill(255) };
  // Change pixel (2, 1) to dark blue.
  const idx = (1 * 4 + 2) * 4;
  actualExportRaster.data[idx] = 10;
  actualExportRaster.data[idx + 1] = 20;
  actualExportRaster.data[idx + 2] = 200;

  const result = runRoundTripComparison({
    sourceSnapshot,
    importedSnapshot,
    exportedReimportSnapshot,
    importRaster: { expected: expectedRaster, actual: expectedRaster },
    exportRaster: { expected: expectedRaster, actual: actualExportRaster, maxChangedRatio: 0.01 },
  });

  assert.ok(result.importFindings.length >= 2);
  assert.ok(result.importFindings.every((f) => f.phase === 'import'));
  assert.ok(result.importFindings.some((f) => f.code === 'missing-font'));
  assert.ok(result.importFindings.some((f) => f.code === 'external-image-blocked'));

  assert.ok(result.exportFindings.length >= 2);
  assert.ok(result.exportFindings.every((f) => f.phase === 'export'));
  assert.ok(result.exportFindings.some((f) => f.code === 'export-effect-dropped'));
  assert.ok(result.exportFindings.some((f) => f.code === 'export-geometry-drift'));

  assert.equal(result.importRasterDiff?.changedPixels, 0);
  assert.equal(result.importRasterDiff?.withinTolerance, true);
  assert.equal(result.exportRasterDiff?.changedPixels, 1);
  assert.equal(result.exportRasterDiff?.withinTolerance, false);
  assert.deepEqual(result.exportRasterDiff?.diffBounds, { x: 2, y: 1, w: 1, h: 1 });

  // Dimension mismatch fails cleanly.
  const mismatch = compareRasterBuffers(expectedRaster, { width: 2, height: 2, data: new Uint8Array(16) });
  assert.equal(mismatch.comparable, false);
});

test('shared report sanitization strips private local filesystem paths for Plans 430 and 431', () => {
  assert.equal(stripPrivatePaths('Missing /Users/alice/Private/client/logo.png'), 'Missing logo.png');
  assert.equal(stripPrivatePaths('Opened C:\\Users\\alice\\Desktop\\secret\\deck.pptx'), 'Opened deck.pptx');
  assert.equal(stripPrivatePaths('Linked file:///Users/alice/Pictures/headshot.jpg'), 'Linked headshot.jpg');
  assert.equal(stripPrivatePaths('Share \\\\corp-nas\\confidential\\brief.pdf'), 'Share brief.pdf');
  assert.equal(stripPrivatePaths('Home ~/Documents/private/notes.docx'), 'Home notes.docx');

  const rawReport = analyzeSvgDesignImport(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
      <image id="pic" x="0" y="0" width="200" height="200" href="file:///Users/alice/Secrets/photo.png"/>
      <text id="t1" x="10" y="40" font-family="MissingLocalFont">Hi</text>
    </svg>`,
    {
      fileName: '/Users/alice/Confidential/ProjectX/poster.svg',
      localPath: '/Users/alice/Confidential/ProjectX/poster.svg',
      knownFamilies: ['sans'],
    },
  );
  rawReport.retention.reason = 'Could not copy C:\\Users\\alice\\Secrets\\poster.svg after closing.';

  const shared = sanitizeImportReportForSharing(rawReport);
  const serialized = JSON.stringify(shared);

  assert.equal(shared.sanitizedForSharing, true);
  assert.equal(shared.source.displayName, 'poster.svg');
  assert.equal('localPath' in shared.source, false);
  assert.equal(serialized.includes('/Users/alice'), false);
  assert.equal(serialized.includes('C:\\\\Users\\\\alice'), false);
  assert.equal(serialized.includes('file:///Users'), false);
  assert.equal(serialized.includes('Confidential'), false);
  assert.equal(shared.findings.length, rawReport.findings.length);
  assert.equal(shared.summary.attentionCount, rawReport.summary.attentionCount);
});

test('format capability registry covers layered design and office formats in both directions', () => {
  for (const format of ['svg', 'pdf', 'pptx', 'docx', 'penpot', 'psd', 'idml', 'affinity', 'bannerbear'] as const) {
    const cap = FORMAT_CAPABILITIES[format];
    assert.ok(cap, `capability record exists for ${format}`);
    assert.equal(cap.import.supported, true);
    assert.ok(cap.import.notes.length > 0);
  }
  assert.equal(FORMAT_CAPABILITIES.unknown.import.supported, false);
});
