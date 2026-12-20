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
  createMemorySessionFidelityStore,
  createMemorySourceStore,
  deleteImportFidelitySessionBinding,
  extractSemanticSnapshot,
  hashBytesSha256,
  inspectUntrustedSvgMarkup,
  loadImportFidelitySessionBinding,
  previewFontSubstitution,
  reconcileFontSessionWithLiveBoxes,
  relinkExternalFinding,
  retainImportSource,
  retrieveOriginalSource,
  runRoundTripComparison,
  sanitizeImportReportForSharing,
  saveImportFidelitySessionBinding,
  scrubExternalCssUrls,
  stripPrivatePaths,
  undoToInitialImport,
  type EditableDesignBox,
  type RasterBuffer,
} from './import-fidelity.ts';
import { nodeToBox } from '../../../../engine/src/design-map.ts';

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

test('regression #1: live-box font substitution and undo preserve subsequent moves, edits, additions, and deletions, and reconcile with native undo', () => {
  const initialBoxes: EditableDesignBox[] = [
    { id: 't1', kind: 'text', name: 'Title', text: 'Original', font: 'sans', sourceFont: 'MissingPro', x: 10, y: 20 },
    { id: 't2', kind: 'text', name: 'Body', text: 'Copy', font: 'sans', sourceFont: 'MissingPro', x: 10, y: 80 },
    { id: 's1', kind: 'box', name: 'Card', x: 0, y: 0, bg: '#eeeeee' },
  ];
  const initialReport = buildDesignImportFidelityReport({
    fileName: 'poster.svg',
    boxes: initialBoxes,
    fontSubstitutions: ['MissingPro'],
  });
  const session = createFontSubstitutionSession(initialBoxes, initialReport);

  // User edits canvas BEFORE substituting fonts: moves t1, edits t1 text, deletes s1, adds a new box n1.
  const liveAfterEdits: EditableDesignBox[] = [
    { id: 't1', kind: 'text', name: 'Title', text: 'Edited Headline', font: 'sans', sourceFont: 'MissingPro', x: 140, y: 260 },
    { id: 't2', kind: 'text', name: 'Body', text: 'Copy', font: 'sans', sourceFont: 'MissingPro', x: 10, y: 80 },
    { id: 'n1', kind: 'box', name: 'New Badge', x: 300, y: 40, bg: '#00ff00' },
  ];

  const applied = applyFontSubstitution(session, 'MissingPro', 'display', undefined, liveAfterEdits);
  assert.equal(applied.applied, true);
  assert.equal(applied.boxes.length, 3);
  assert.equal(applied.boxes[0]!.font, 'display');
  assert.equal(applied.boxes[0]!.text, 'Edited Headline', 'subsequent text edit must survive font substitution');
  assert.equal(applied.boxes[0]!.x, 140, 'subsequent move must survive font substitution');
  assert.equal(applied.boxes[2]!.id, 'n1', 'subsequently added box must survive font substitution');
  assert.equal(applied.boxes.some((b) => b.id === 's1'), false, 'deleted box must not be resurrected');

  // User makes another edit AFTER substituting fonts, then clicks panel undo.
  const liveAfterMoreEdits: EditableDesignBox[] = applied.boxes.map((b) =>
    b.id === 't1' ? { ...b, y: 310 } : b,
  );
  const undone = undoToInitialImport(applied.state, liveAfterMoreEdits);
  assert.equal(undone.boxes[0]!.font, 'sans', 'initial imported font is restored');
  assert.equal(undone.boxes[0]!.y, 310, 'post-substitution move is preserved on live undo');
  assert.equal(undone.boxes[0]!.text, 'Edited Headline');
  assert.equal(undone.boxes[2]!.id, 'n1');

  // Reconcile after native Cmd+Z reverts live box fonts back to initial fonts.
  const revertedLive: EditableDesignBox[] = liveAfterEdits;
  const reconciled = reconcileFontSessionWithLiveBoxes(applied.state, revertedLive);
  assert.equal(reconciled.canUndoToInitial, false);
  assert.equal(reconciled.currentReport.summary.attentionCount, 1);
});

test('regression #2: persistent retention requires a reopen binding and session bindings support offline reopen and clean deletion', async () => {
  const bytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Missing">Hi</text></svg>');
  const persistentStore = createMemorySourceStore({ persistent: true, offlineCapable: true });

  // Without a persistent reopen binding, persistent store must NOT be written to or promised after close.
  const ephemeral = await retainImportSource({
    fileName: 'ephemeral.svg',
    bytes,
    store: persistentStore,
    hasPersistentReopenBinding: false,
  });
  assert.equal(ephemeral.retention.availableAfterClose, false);
  assert.equal(ephemeral.retentionKey, null);

  // With a persistent session store + binding, report and retention key persist and reopen offline, then delete cleanly.
  const bound = await retainImportSource({
    fileName: 'bound.svg',
    bytes,
    store: persistentStore,
    hasPersistentReopenBinding: true,
  });
  assert.equal(bound.retention.status, 'retained-persistent');
  assert.equal(bound.retention.availableAfterClose, true);

  const report = analyzeSvgDesignImport('<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Missing">Hi</text></svg>', {
    fileName: '/Users/alice/My Projects/bound.svg',
    retention: bound.retention,
    retentionKey: bound.retentionKey,
  });
  const sessionStore = createMemorySessionFidelityStore();
  await saveImportFidelitySessionBinding(sessionStore, 'session-42', report);

  const reopened = await loadImportFidelitySessionBinding(sessionStore, 'session-42');
  assert.ok(reopened);
  assert.equal(reopened.retentionKey, bound.retentionKey);
  assert.equal(reopened.report.sanitizedForSharing, true);
  assert.equal(reopened.report.source.displayName, 'bound.svg');

  const retrieved = await retrieveOriginalSource(bound.retention, reopened.retentionKey, persistentStore, { offline: true });
  assert.equal(retrieved.ok, true);

  await deleteImportFidelitySessionBinding(sessionStore, persistentStore, 'session-42');
  assert.equal(await loadImportFidelitySessionBinding(sessionStore, 'session-42'), null);
  assert.equal(await persistentStore.get(bound.retentionKey!), null);
});

test('regression #3: inline style and presentation attribute external url(...) references are neutralized while keeping local #id and data: URIs', () => {
  const scrubbed = scrubExternalCssUrls(
    'background-image: url("https://tracker.example.invalid/px.png"); filter: url(#local-glow); mask: url(//evil.example.invalid/m.svg#m);',
  );
  assert.equal(scrubbed.strippedUrls.length, 2);
  assert.equal(scrubbed.cleaned.includes('tracker.example.invalid'), false);
  assert.equal(scrubbed.cleaned.includes('evil.example.invalid'), false);
  assert.equal(scrubbed.cleaned.includes('url(#local-glow)'), true);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
    <style>.bg { background: url(https://cdn.example.invalid/bg.png); }</style>
    <rect id="r1" width="100" height="100" fill="url(https://cdn.example.invalid/p.svg#grad)" style="filter: url(//evil.example.invalid/f.svg#x); mask: url(#ok-mask)"/>
  </svg>`;
  const inspected = inspectUntrustedSvgMarkup(svg);
  assert.equal(inspected.sanitizedMarkup.includes('cdn.example.invalid'), false);
  assert.equal(inspected.sanitizedMarkup.includes('evil.example.invalid'), false);
  assert.equal(inspected.sanitizedMarkup.includes('url(#ok-mask)'), true);
  assert.equal(inspected.externalRefs.length, 3);
  assert.ok(inspected.externalRefs.every((r) => !r.authorized && !r.fetched));
});

test('regression #4: nodeToBox preserves sourceFont, missing-font findings never target unrelated text boxes, and 0-match substitution refuses success', () => {
  const box = nodeToBox({ kind: 'text', text: 'Hello', fontFamily: 'CustomFace', sourceFont: 'CustomFace', x: 0, y: 0, w: 100, h: 40 }, { id: 'b1' });
  assert.equal((box as { sourceFont?: string }).sourceFont, 'CustomFace');

  const unrelatedBoxes: EditableDesignBox[] = [
    { id: 'unrelated-text', kind: 'text', name: 'Other Text', text: 'Unrelated', font: 'sans' },
  ];
  const report = buildDesignImportFidelityReport({
    fileName: 'doc.svg',
    boxes: unrelatedBoxes,
    fontSubstitutions: ['NonExistentFont'],
  });
  assert.equal(report.findings[0]!.locator.objectId, undefined, 'must not point at an unrelated text box');

  const session = createFontSubstitutionSession(unrelatedBoxes, report);
  const res = applyFontSubstitution(session, 'NonExistentFont', 'display');
  assert.equal(res.applied, false);
  assert.deepEqual(res.affectedObjectIds, []);
  assert.equal(res.state.canUndoToInitial, false);
  assert.equal(res.report.findings[0]!.resolved, undefined);
});

test('regression #5: flattened vector/gradient artwork boxes are never reported as editable or quiet', () => {
  const boxes: EditableDesignBox[] = [
    { id: 'b1', kind: 'text', name: 'Title', text: 'Hello', font: 'sans' },
    { id: 'b2', kind: 'image', name: 'Complex Crest', flattenedArtwork: true },
  ];
  const report = buildDesignImportFidelityReport({
    fileName: 'crest.svg',
    boxes,
  });
  assert.equal(report.summary.quiet, false);
  assert.equal(report.editableLayerCount, 1);
  assert.ok(report.findings.some((f) => f.code === 'flattened-artwork' && f.status === 'preserved' && f.locator.objectId === 'b2'));
});

test('regression #7: private paths containing spaces and locator.objectId path segments are fully stripped on shared output', () => {
  assert.equal(
    stripPrivatePaths('Opened /Users/Alice/My Projects/Client A/campaign poster.svg after closing.'),
    'Opened campaign poster.svg after closing.',
  );
  assert.equal(
    stripPrivatePaths('Saved C:\\Users\\Alice\\My Files\\Q4 Deck\\board deck.pptx for review.'),
    'Saved board deck.pptx for review.',
  );
  assert.equal(
    stripPrivatePaths('Linked file:///Users/Alice/My Pictures/hero photo.png in layer.'),
    'Linked hero photo.png in layer.',
  );
  assert.equal(
    stripPrivatePaths('Share \\\\corp-nas\\Client Shares\\Secret Folder\\brief.pdf failed.'),
    'Share brief.pdf failed.',
  );
  assert.equal(
    stripPrivatePaths('Home ~/My Documents/Private Client/notes.docx missing.'),
    'Home notes.docx missing.',
  );

  const report = buildDesignImportFidelityReport({
    fileName: '/Users/Alice/My Projects/Client A/poster.svg',
    localPath: '/Users/Alice/My Projects/Client A/poster.svg',
    boxes: [{ id: '/Users/Alice/My Projects/Client A/layer1.png', kind: 'image', name: 'Hero', flattenedArtwork: true }],
  });
  const shared = sanitizeImportReportForSharing(report);
  const json = JSON.stringify(shared);
  assert.equal(json.includes('My Projects'), false);
  assert.equal(json.includes('Client A'), false);
  assert.equal(json.includes('/Users/Alice'), false);
  assert.equal(shared.findings[0]!.locator.objectId, 'layer1.png');
});

test('round-2 #1: CSS backslash-escaped url(...) and SVG animation elements are neutralized and flagged in untrusted SVG inspection', () => {
  const escaped = scrubExternalCssUrls(
    'background: \\75 rl("https://evade.example.invalid/a.png"); filter: u\\72 l(//evade2.example.invalid/b.svg#f); mask: ur/*comment*/l(#local-ok);',
  );
  assert.equal(escaped.strippedUrls.length, 2);
  assert.equal(escaped.cleaned.includes('evade.example.invalid'), false);
  assert.equal(escaped.cleaned.includes('evade2.example.invalid'), false);
  assert.equal(escaped.cleaned.includes('url(#local-ok)'), true);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200">
    <image id="pic" href="#local">
      <set attributeName="href" to="https://beacon.example.invalid/set.png"/>
      <animate attributeName="xlink:href" values="https://beacon.example.invalid/anim.png"/>
    </image>
    <rect id="box" style="background: \\75 rl(https://beacon.example.invalid/css.png)">
      <animateTransform attributeName="transform" type="rotate" from="0" to="360"/>
    </rect>
    <use href="https://beacon.example.invalid/sprite.svg#icon"/>
    <feImage xlink:href="https://beacon.example.invalid/filter.png"/>
  </svg>`;
  const inspected = inspectUntrustedSvgMarkup(svg);
  assert.equal(inspected.sanitizedMarkup.includes('<set'), false);
  assert.equal(inspected.sanitizedMarkup.includes('<animate'), false);
  assert.equal(inspected.sanitizedMarkup.includes('<animateTransform'), false);
  assert.equal(inspected.sanitizedMarkup.includes('beacon.example.invalid'), false);
  assert.ok(inspected.strippedConstructs.some((c) => c.kind === 'svg-animation'));
  assert.ok(inspected.externalRefs.length >= 5);
  assert.ok(inspected.externalRefs.every((r) => !r.authorized && !r.fetched));
});

test('round-2 #2: shared reports strip private paths from sourceFont, appliedFont, actions[].sourceFont, and all finding strings', () => {
  const boxes: EditableDesignBox[] = [
    {
      id: 'b1',
      kind: 'text',
      name: 'Title',
      text: 'Hello',
      font: 'C:\\Users\\Alice\\Private Fonts\\Fallback.otf',
      sourceFont: '/Users/Alice/Private/Family.ttf',
    },
  ];
  const report = buildDesignImportFidelityReport({
    fileName: '/Users/Alice/Private/poster.svg',
    localPath: '/Users/Alice/Private/poster.svg',
    boxes,
    fontSubstitutions: ['/Users/Alice/Private/Family.ttf'],
  });
  report.findings[0]!.actions[0]!.label = 'Substitute /Users/Alice/Private/Family.ttf';

  const shared = sanitizeImportReportForSharing(report);
  const serialized = JSON.stringify(shared);
  assert.equal(shared.findings[0]!.sourceFont, 'Family.ttf');
  assert.equal(shared.findings[0]!.appliedFont, 'Fallback.otf');
  assert.equal(shared.findings[0]!.actions[0]!.sourceFont, 'Family.ttf');
  assert.equal(serialized.includes('/Users/Alice'), false);
  assert.equal(serialized.includes('C:\\\\Users\\\\Alice'), false);
  assert.equal(serialized.includes('Private'), false);
});

test('round-2 #3: reconcileFontSessionWithLiveBoxes restores resolved state and repair undo after native undo followed by native redo', () => {
  const initialBoxes: EditableDesignBox[] = [
    { id: 't1', kind: 'text', name: 'Title', text: 'Hi', font: 'sans', sourceFont: 'DeckSerif' },
  ];
  const report = buildDesignImportFidelityReport({
    fileName: 'deck.svg',
    boxes: initialBoxes,
    fontSubstitutions: ['DeckSerif'],
  });
  const session = createFontSubstitutionSession(initialBoxes, report);
  const applied = applyFontSubstitution(session, 'DeckSerif', 'display', undefined, initialBoxes);
  assert.equal(applied.state.canUndoToInitial, true);
  assert.equal(applied.report.summary.attentionCount, 0);

  // Native undo reverts font to "sans".
  const afterUndo = reconcileFontSessionWithLiveBoxes(applied.state, initialBoxes);
  assert.equal(afterUndo.canUndoToInitial, false);
  assert.equal(afterUndo.currentReport.summary.attentionCount, 1);
  assert.equal(afterUndo.currentReport.findings[0]!.resolved, undefined);

  // Native redo re-applies font "display".
  const afterRedo = reconcileFontSessionWithLiveBoxes(afterUndo, applied.boxes);
  assert.equal(afterRedo.canUndoToInitial, true);
  assert.equal(afterRedo.currentReport.summary.attentionCount, 0);
  assert.equal(afterRedo.currentReport.findings[0]!.resolved, true);
  assert.equal(afterRedo.currentReport.findings[0]!.appliedFont, 'display');
});

test('round-3 #1: image-set(...) and -webkit-image-set(...) external string URLs are stripped while data: URIs survive', () => {
  const res = scrubExternalCssUrls(
    'background-image: image-set("https://cdn.example.invalid/a.png" 1x, "https://cdn.example.invalid/a@2x.png" 2x); list-style-image: -webkit-image-set("https://cdn.example.invalid/b.webp" 1x);',
  );
  assert.equal(res.strippedUrls.length, 3);
  assert.equal(res.cleaned.includes('cdn.example.invalid'), false);

  const safe = scrubExternalCssUrls('background-image: image-set("data:image/png;base64,AAAA" 1x);');
  assert.equal(safe.strippedUrls.length, 0);
  assert.equal(safe.cleaned.includes('data:image/png;base64,AAAA'), true);
});

test('round-3 #2 & #4: finding/locator IDs strip private paths before slugifying, designFindings stay page-scoped, and layoutFindings inherit matched page', () => {
  const boxes: EditableDesignBox[] = [
    { id: 's1-card', kind: 'box', name: 'Hero', pageIndex: 0, pageLabel: 'Slide 1' },
    { id: 's2-layout', kind: 'box', name: 'GridBlock', pageIndex: 1, pageLabel: 'Slide 2' },
    { id: 's2-text', kind: 'text', name: 'Title', text: 'Hi', font: 'sans', sourceFont: '/Users/Alice/SecretProject/Font.ttf', pageIndex: 1, pageLabel: 'Slide 2' },
  ];
  const report = buildDesignImportFidelityReport({
    fileName: '/Users/Alice/SecretProject/deck.svg',
    boxes,
    fontSubstitutions: ['/Users/Alice/SecretProject/Font.ttf'],
    designFindings: [{ page: 1, kind: 'review', object: 'Hero', message: 'Check crop on slide 2.' }],
    layoutFindings: [{ id: 'GridBlock', code: 'fixed-layout', message: 'Grid became fixed.' }],
  });

  // #2: No private path segments leak into slugged finding.id or locator.id!
  const fontFinding = report.findings.find((f) => f.code === 'missing-font')!;
  assert.equal(fontFinding.id, 'finding:font:font-ttf');
  assert.equal(fontFinding.locator.id, 'font:font-ttf');
  const shared = sanitizeImportReportForSharing(report);
  const json = JSON.stringify(shared);
  assert.equal(json.toLowerCase().includes('secretproject'), false);
  assert.equal(json.toLowerCase().includes('alice'), false);

  // #4: Design finding on page 1 must NOT match 'Hero' on page 0.
  const designFinding = report.findings.find((f) => f.code === 'design-review-needed')!;
  assert.equal(designFinding.locator.pageIndex, 1);
  assert.equal(designFinding.locator.objectId, undefined, 'must not fall back across pages to slide 1');

  // #4: Layout finding inherits Slide 2 from matched box instead of hardcoding Page 1.
  const layoutFinding = report.findings.find((f) => f.code === 'fixed-layout')!;
  assert.equal(layoutFinding.locator.pageIndex, 1);
  assert.equal(layoutFinding.locator.pageLabel, 'Slide 2');
  assert.equal(layoutFinding.locator.objectId, 's2-layout');
});
