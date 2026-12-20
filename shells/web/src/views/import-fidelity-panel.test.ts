// SPDX-License-Identifier: MPL-2.0
/**
 * DOM interaction tests for the Plan 429 visual comparison and repair drawer
 * (shells/web/src/views/import-fidelity-panel.ts).
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/import-fidelity-panel.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://lolly.tools/#/tool/design',
});
for (const key of [
  'window',
  'document',
  'HTMLElement',
  'HTMLButtonElement',
  'HTMLSelectElement',
  'Element',
  'Node',
  'Event',
  'MouseEvent',
  'KeyboardEvent',
] as const) {
  Object.defineProperty(globalThis, key, {
    value: dom.window[key],
    configurable: true,
    writable: true,
  });
}

const {
  analyzeSvgDesignImport,
  applyFontSubstitution,
  buildDesignImportFidelityReport,
  createFontSubstitutionSession,
  createMemorySourceStore,
  previewFontSubstitution,
  relinkExternalFinding,
  retainImportSource,
  runRoundTripComparison,
  undoToInitialImport,
  extractSemanticSnapshot,
} = await import('../lib/import-fidelity.ts');
import type { EditableDesignBox } from '../lib/import-fidelity.ts';
const { mountImportFidelityPanel } = await import('./import-fidelity-panel.ts');

test('quiet on straightforward clean import: renders no banner or drawer when attentionCount is 0', () => {
  document.body.replaceChildren();
  const stage = document.createElement('div');
  document.body.appendChild(stage);

  const report = analyzeSvgDesignImport(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect id="r1" width="400" height="300" fill="#fff"/><text id="t1" font-family="sans">Clean</text></svg>',
    { fileName: 'clean.svg', knownFamilies: ['sans'] },
  );

  const panel = mountImportFidelityPanel({ container: stage, report });
  assert.equal(panel.isQuiet(), true);
  assert.equal(stage.children.length, 0);
  panel.dispose();
});

test('shows concise summary ("Two items need attention"), selects clicked object, supports Relink/Substitute/Keep appearance/Retrieve original, bulk font substitution preview + undo, and Escape close', async () => {
  document.body.replaceChildren();
  const stage = document.createElement('div');
  document.body.appendChild(stage);

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
      <text id="headline" x="20" y="60" font-family="PosterSerif">Spring Launch</text>
      <image id="hero-img" x="20" y="100" width="300" height="200" href="https://cdn.example.invalid/hero.png"/>
    </svg>
  `;
  const bytes = new TextEncoder().encode(svg);
  const store = createMemorySourceStore({ persistent: true, offlineCapable: true });
  const { retention, retentionKey } = await retainImportSource({
    fileName: 'spring-launch.svg',
    mediaType: 'image/svg+xml',
    bytes,
    store,
  });

  const initialBoxes: EditableDesignBox[] = [
    { id: 'headline', kind: 'text', name: 'Headline', text: 'Spring Launch', font: 'PosterSerif', sourceFont: 'PosterSerif' },
    { id: 'subhead', kind: 'text', name: 'Subhead', text: 'April 2026', font: 'PosterSerif', sourceFont: 'PosterSerif' },
    { id: 'hero-img', kind: 'image', name: 'Hero image' },
  ];

  const report = analyzeSvgDesignImport(svg, {
    fileName: 'spring-launch.svg',
    byteLength: bytes.byteLength,
    knownFamilies: ['sans', 'display'],
    retention,
    retentionKey,
  });

  assert.equal(report.summary.headline, 'Two items need attention');

  let fontSession = createFontSubstitutionSession(initialBoxes, report);
  let activeBoxes: EditableDesignBox[] = [...initialBoxes];
  const selectedIds: Array<string | undefined> = [];
  let retrievedCount = 0;

  const panel = mountImportFidelityPanel({
    container: stage,
    report,
    availableFonts: [
      { value: 'display', label: 'Brand Display' },
      { value: 'sans', label: 'Brand Sans' },
    ],
    onSelectObject(id) {
      selectedIds.push(id);
    },
    onRelink(finding) {
      const updated = relinkExternalFinding(fontSession.currentReport, finding.id, 'user-asset:hero-local');
      fontSession = { ...fontSession, currentReport: updated };
      return updated;
    },
    onPreviewFontSubstitution(sourceFont, replacementFont) {
      return previewFontSubstitution(fontSession, sourceFont, replacementFont);
    },
    onApplyFontSubstitution(sourceFont, replacementFont) {
      const applied = applyFontSubstitution(fontSession, sourceFont, replacementFont);
      fontSession = applied.state;
      activeBoxes = applied.boxes;
      return applied.report;
    },
    onUndoToInitialImport() {
      const restored = undoToInitialImport(fontSession);
      fontSession = restored.state;
      activeBoxes = restored.boxes;
      return restored.report;
    },
    onRetrieveOriginal() {
      retrievedCount += 1;
    },
  });

  // Concise summary strip visible, drawer closed.
  const summaryText = stage.querySelector('.ifid-summary-text');
  assert.equal(summaryText?.textContent, 'Two items need attention');
  assert.equal(panel.isOpen(), false);

  // Open drawer.
  const openBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-open]')!;
  openBtn.click();
  assert.equal(panel.isOpen(), true);

  // Honest retention banner explains copy remains available after closing.
  const retentionSection = stage.querySelector('[data-ifid-retention="retained-persistent"]');
  assert.ok(retentionSection);
  assert.match(retentionSection.textContent || '', /after you close/i);

  // Clicking a finding selects its exact object id and marks it current.
  const fontFindingBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-select-finding="finding:svg:font:headline"]')!;
  fontFindingBtn.click();
  assert.deepEqual(selectedIds, ['headline']);
  assert.equal(
    stage.querySelector('[data-ifid-select-finding="finding:svg:font:headline"]')?.getAttribute('aria-current'),
    'true',
  );

  // Clicking the external image finding navigates to hero-img.
  const imgFindingBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-select-finding="finding:svg:ext:hero-img"]')!;
  imgFindingBtn.click();
  assert.deepEqual(selectedIds, ['headline', 'hero-img']);

  // Bulk font substitution: Substitute -> Preview -> Apply -> Undo restoring initial import.
  const fontItem = stage.querySelector('[data-finding-id="finding:svg:font:headline"]')!;
  const subBtn = fontItem.querySelector<HTMLButtonElement>('[data-ifid-action="substitute"]')!;
  subBtn.click();

  const previewBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-font-preview]')!;
  previewBtn.click();
  const previewSummary = stage.querySelector('[data-ifid-font-preview-summary]');
  assert.match(previewSummary?.textContent || '', /across 2 objects/);
  assert.equal(activeBoxes[0]!.font, 'PosterSerif', 'preview must not mutate canvas boxes');

  const applyBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-font-apply]')!;
  applyBtn.click();
  await Promise.resolve();
  assert.equal(activeBoxes[0]!.font, 'display');
  assert.equal(activeBoxes[1]!.font, 'display');

  // Single-step undo restores initial import.
  const undoBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-undo-initial]')!;
  undoBtn.click();
  await Promise.resolve();
  assert.equal(activeBoxes[0]!.font, 'PosterSerif');
  assert.equal(activeBoxes[1]!.font, 'PosterSerif');

  // Retrieve original triggers callback.
  const retrieveBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-retrieve-original]')!;
  assert.equal(retrieveBtn.disabled, false);
  retrieveBtn.click();
  await Promise.resolve();
  assert.equal(retrievedCount, 1);

  // Escape closes drawer and restores focus to opener.
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(panel.isOpen(), false);
  assert.equal(document.activeElement, stage.querySelector('[data-ifid-open]'));

  panel.dispose();
  assert.equal(stage.children.length, 0);
});

test('shows honest disabled state on quota denial and flattened preview honesty notice without claiming editable layers', async () => {
  document.body.replaceChildren();
  const stage = document.createElement('div');
  document.body.appendChild(stage);

  const tinyQuota = createMemorySourceStore({ persistent: true, quotaBytes: 2 });
  const { retention, retentionKey } = await retainImportSource({
    fileName: 'artwork.afdesign',
    bytes: new Uint8Array([1, 2, 3, 4, 5, 6]),
    store: tinyQuota,
  });

  const report = buildDesignImportFidelityReport({
    fileName: 'artwork.afdesign',
    format: 'affinity',
    boxes: [{ id: 'af-preview', kind: 'image', name: 'Affinity preview', flattenedPreview: true }],
    flattenedPreviewOnly: true,
    retention,
    retentionKey,
  });

  const panel = mountImportFidelityPanel({ container: stage, report });
  panel.open();

  const flattenedNotice = stage.querySelector('[data-ifid-flattened-notice]');
  assert.ok(flattenedNotice, 'flattened preview banner must appear');
  assert.match(flattenedNotice.textContent || '', /Flattened preview only \(not editable layers\)/);

  const retrieveBtn = stage.querySelector<HTMLButtonElement>('[data-ifid-retrieve-original]')!;
  assert.equal(retrieveBtn.disabled, true, 'Retrieve original must be disabled when quota prevented retention');
  const retentionEl = stage.querySelector('[data-ifid-retention="not-retained"]');
  assert.ok(retentionEl);
  assert.match(retentionEl.textContent || '', /quota/i);

  panel.dispose();
});

test('phase filter separates import findings from export findings cleanly in the drawer', () => {
  document.body.replaceChildren();
  const stage = document.createElement('div');
  document.body.appendChild(stage);

  const source = extractSemanticSnapshot(
    [{ id: 'b1', kind: 'text', name: 'Heading', text: 'Hi', font: 'MissingFont', shadow: 'soft', x: 0, y: 0, w: 200, h: 40 }],
    { label: 'source' },
  );
  const imported = extractSemanticSnapshot(
    [{ id: 'b1', kind: 'text', name: 'Heading', text: 'Hi', font: 'sans', shadow: 'soft', x: 0, y: 0, w: 200, h: 40 }],
    { label: 'imported' },
  );
  const exported = extractSemanticSnapshot(
    [{ id: 'b1', kind: 'text', name: 'Heading', text: 'Hi', font: 'sans', shadow: 'none', x: 0, y: 0, w: 200, h: 40 }],
    { label: 'exported' },
  );
  const rt = runRoundTripComparison({ sourceSnapshot: source, importedSnapshot: imported, exportedReimportSnapshot: exported });

  const report = buildDesignImportFidelityReport({
    fileName: 'roundtrip.svg',
    boxes: [{ id: 'b1', kind: 'text', name: 'Heading', text: 'Hi', font: 'sans' }],
    extraFindings: rt.allFindings,
  });

  const panel = mountImportFidelityPanel({ container: stage, report });
  panel.open();

  assert.equal(stage.querySelectorAll('.ifid-item').length, 2);
  const exportTab = Array.from(stage.querySelectorAll<HTMLButtonElement>('.ifid-phase-tabs button')).find((b) =>
    b.textContent?.startsWith('Export'),
  )!;
  exportTab.click();

  const visible = Array.from(stage.querySelectorAll('.ifid-item'));
  assert.equal(visible.length, 1);
  assert.equal(visible[0]!.getAttribute('data-finding-phase'), 'export');

  panel.dispose();
});
