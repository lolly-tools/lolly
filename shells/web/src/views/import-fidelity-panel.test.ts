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
  'DOMParser',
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

test('regression #6 & #4: Preview preserves the chosen replacement font option, and 0-match Apply refuses to announce success', async () => {
  document.body.replaceChildren();
  const stage = document.createElement('div');
  document.body.appendChild(stage);

  const initialBoxes: EditableDesignBox[] = [
    { id: 'headline', kind: 'text', name: 'Headline', text: 'Hello', font: 'sans', sourceFont: 'BrandSerif' },
  ];
  const report = buildDesignImportFidelityReport({
    fileName: 'card.svg',
    boxes: initialBoxes,
    fontSubstitutions: ['BrandSerif'],
  });

  let session = createFontSubstitutionSession(initialBoxes, report);
  let appliedFont = '';
  const panel = mountImportFidelityPanel({
    container: stage,
    report,
    availableFonts: [
      { value: 'sans', label: 'Brand Sans' },
      { value: 'display', label: 'Brand Display' },
      { value: 'mono', label: 'Brand Mono' },
    ],
    onPreviewFontSubstitution(src, repl) {
      return previewFontSubstitution(session, src, repl);
    },
    onApplyFontSubstitution(src, repl) {
      appliedFont = repl;
      const res = applyFontSubstitution(session, src, repl);
      session = res.state;
      return { report: res.report, applied: res.applied, affectedCount: res.affectedObjectIds.length };
    },
  });

  panel.open();
  stage.querySelector<HTMLButtonElement>('[data-ifid-action="substitute"]')!.click();

  // Select the 3rd option ("mono"), click Preview, and verify the selection does NOT reset to option 0.
  const select = stage.querySelector<HTMLSelectElement>('.ifid-font-repair select')!;
  select.value = 'mono';
  select.dispatchEvent(new Event('change'));
  stage.querySelector<HTMLButtonElement>('[data-ifid-font-preview]')!.click();

  const selectAfterPreview = stage.querySelector<HTMLSelectElement>('.ifid-font-repair select')!;
  assert.equal(selectAfterPreview.value, 'mono', 'Preview must keep the user-selected replacement font');

  stage.querySelector<HTMLButtonElement>('[data-ifid-font-apply]')!.click();
  await Promise.resolve();
  assert.equal(appliedFont, 'mono');

  panel.dispose();

  // Now verify 0-match Apply refuses to announce success or enable undo.
  document.body.replaceChildren();
  const stage2 = document.createElement('div');
  document.body.appendChild(stage2);
  const emptyBoxes: EditableDesignBox[] = [
    { id: 'other', kind: 'text', name: 'Other', text: 'Body', font: 'sans' },
  ];
  const unmatchedReport = buildDesignImportFidelityReport({
    fileName: 'unmatched.svg',
    boxes: emptyBoxes,
    fontSubstitutions: ['GhostFont'],
  });
  let emptySession = createFontSubstitutionSession(emptyBoxes, unmatchedReport);
  const panel2 = mountImportFidelityPanel({
    container: stage2,
    report: unmatchedReport,
    onApplyFontSubstitution(src, repl) {
      const res = applyFontSubstitution(emptySession, src, repl);
      emptySession = res.state;
      return { report: res.report, applied: res.applied, affectedCount: res.affectedObjectIds.length };
    },
  });
  panel2.open();
  stage2.querySelector<HTMLButtonElement>('[data-ifid-action="substitute"]')!.click();
  stage2.querySelector<HTMLButtonElement>('[data-ifid-font-apply]')!.click();
  await Promise.resolve();

  assert.equal(stage2.querySelector('[data-ifid-undo-initial]'), null, '0-match apply must not offer Undo');
  assert.match(stage2.querySelector('.ifid-live-status')?.textContent || '', /No matching text objects/i);
  panel2.dispose();
});

test('regression #3: design-import sanitizeSvg strips external CSS url(...) in inline styles and presentation attributes before mount', async () => {
  const { sanitizeSvg } = await import('./design-import.ts');
  const hostile = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="400" height="300">
    <defs><linearGradient id="localGrad"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
    <rect id="r1" width="100" height="100" fill="url(https://tracker.example.invalid/p.svg#g)" style="background-image: url('https://tracker.example.invalid/bg.png'); filter: url(//evil.example.invalid/f.svg#x); mask: url(#localGrad)"/>
    <rect id="r2" width="50" height="50" fill="url(#localGrad)"/>
  </svg>`;
  const svgEl = sanitizeSvg(hostile);
  assert.ok(svgEl);
  const r1 = svgEl.querySelector('#r1')!;
  const r2 = svgEl.querySelector('#r2')!;
  assert.equal(r1.getAttribute('fill'), null, 'external fill url() must be removed');
  const styleVal = r1.getAttribute('style') || '';
  assert.equal(styleVal.includes('tracker.example.invalid'), false);
  assert.equal(styleVal.includes('evil.example.invalid'), false);
  assert.equal(styleVal.includes('url(#localGrad)'), true, 'local #fragment url() must stay intact');
  assert.equal(r2.getAttribute('fill'), 'url(#localGrad)');
});

test('regression #1, #2, #5, #8: live import-fidelity bridge preserves edits, syncs with native history undo, stays session-only without reopen binding, and covers multi-page imports', async () => {
  const { readFileSync } = await import('node:fs');
  const { attachImportFidelity, disposeImportFidelity } = await import('./free-canvas/import-fidelity-bridge.ts');
  const { createMemorySessionFidelityStore } = await import('../lib/import-fidelity.ts');

  document.body.replaceChildren();
  const stageEl = document.createElement('div');
  document.body.appendChild(stageEl);

  let liveBoxes: Array<Record<string, unknown>> = [
    { id: 'headline', kind: 'text', name: 'headline', text: 'Summit', font: 'sans', sourceFont: 'MissingDisplay', x: 20, y: 30 },
    { id: 'crest', kind: 'image', name: 'crest', flattenedArtwork: true, x: 100, y: 120 },
  ];
  const historyStack: Array<{ token: object; boxes: Array<Record<string, unknown>> }> = [];
  const runtimeSubs = new Set<() => void>();
  const notify = () => {
    for (const fn of runtimeSubs) fn();
  };

  const fc = {
    disposed: false,
    stageEl,
    cfg: { idField: 'id', kindField: 'kind' },
    importMap: { fonts: { knownFamilies: ['sans', 'display', 'mono'], defaultFamily: 'sans' }, seedColors: { boxBg: undefined, textFg: undefined, imageBg: undefined } },
    fontOptions: [
      { value: 'sans', label: 'Brand Sans' },
      { value: 'display', label: 'Brand Display' },
    ],
    selection: new Set<string>(),
    host: { export: { download: async () => {} } },
    runtime: {
      subscribe(fn: () => void) {
        runtimeSubs.add(fn);
        return () => runtimeSubs.delete(fn);
      },
    },
    history: {
      top() {
        return historyStack.length ? historyStack[historyStack.length - 1]!.token : null;
      },
      undo() {
        const entry = historyStack.pop();
        if (entry) {
          liveBoxes = structuredClone(entry.boxes);
          notify();
        }
      },
    },
    select: {
      idOf: (b: Record<string, unknown>, i: number) => String(b?.id ?? i),
      getBoxes: () => liveBoxes,
      commit(next: Array<Record<string, unknown>>) {
        historyStack.push({ token: {}, boxes: structuredClone(liveBoxes) });
        liveBoxes = structuredClone(next);
        notify();
      },
      notifySelection() {},
    },
    chromeSync: { renderChrome() {} },
    stage: { flash() {} },
  };

  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <text id="headline" font-family="MissingDisplay">Summit</text>
    <image id="ext" href="https://cdn.example.invalid/x.png"/>
  </svg>`;
  const file = new Blob([svgContent], { type: 'image/svg+xml' });
  Object.defineProperty(file, 'name', { value: 'summit.svg' });

  // Without sessionStore/sessionKey -> ephemeral session-only retention (never promises after-close recovery).
  const report = await attachImportFidelity(fc as never, {
    file,
    boxes: liveBoxes as never,
    fontSubstitutions: ['MissingDisplay'],
  });
  assert.ok(report);
  assert.equal(report.retention.status, 'retained-session-only');
  assert.equal(report.retention.availableAfterClose, false);
  assert.ok(report.findings.some((f) => f.code === 'flattened-artwork' && f.locator.objectId === 'crest'));
  assert.ok(report.findings.some((f) => f.code === 'external-image-blocked'));

  // Open drawer, move the box BEFORE substituting font, substitute font -> move must survive!
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-open]')!.click();
  liveBoxes[0] = { ...liveBoxes[0]!, x: 250, text: 'Summit Edited' };

  const fontItem = stageEl.querySelector('[data-finding-id="finding:font:missingdisplay"]')!;
  fontItem.querySelector<HTMLButtonElement>('[data-ifid-action="substitute"]')!.click();
  const select = stageEl.querySelector<HTMLSelectElement>('.ifid-font-repair select')!;
  select.value = 'display';
  select.dispatchEvent(new Event('change'));
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-font-apply]')!.click();
  await Promise.resolve();

  assert.equal(liveBoxes[0]!.font, 'display');
  assert.equal(liveBoxes[0]!.x, 250, 'move before font substitution must be preserved');
  assert.equal(liveBoxes[0]!.text, 'Summit Edited', 'text edit before font substitution must be preserved');

  // Native history undo reverts font AND updates drawer undo state in sync.
  fc.history.undo();
  assert.equal(liveBoxes[0]!.font, 'sans');
  assert.equal(stageEl.querySelector('[data-ifid-undo-initial]'), null, 'native undo must clear panel Undo state');

  disposeImportFidelity(fc as never);

  // With sessionStore + sessionKey -> persistent offline reopen binding works.
  const persistentStore = createMemorySourceStore({ persistent: true, offlineCapable: true });
  const sessionStore = createMemorySessionFidelityStore();
  const boundReport = await attachImportFidelity(fc as never, {
    file,
    boxes: liveBoxes as never,
    fontSubstitutions: ['MissingDisplay'],
    store: persistentStore,
    sessionStore,
    sessionKey: 'doc-123',
  });
  assert.equal(boundReport?.retention.status, 'retained-persistent');
  assert.equal(boundReport?.retention.availableAfterClose, true);
  assert.ok(await sessionStore.get('doc-123'));
  disposeImportFidelity(fc as never);

  // Regression #8: verify multi-page importAsArtboards and importAsScenes wire attachImportFidelity.
  const menusSrc = readFileSync(new URL('./free-canvas/menus.ts', import.meta.url), 'utf8');
  const scenesIdx = menusSrc.indexOf('export async function importAsScenes(');
  const artboardsIdx = menusSrc.indexOf('export async function importAsArtboards(');
  assert.ok(scenesIdx > 0 && artboardsIdx > scenesIdx);
  assert.match(menusSrc.slice(scenesIdx, artboardsIdx), /attachImportFidelity\([\s\S]*flattenedPreviewOnly:\s*true/);
  assert.match(menusSrc.slice(artboardsIdx, artboardsIdx + 6000), /attachImportFidelity\(/);
});

test('round-2 #1: design-import sanitizeSvg strips CSS backslash-escaped url(...) and SVG animation elements before mount', async () => {
  const { sanitizeSvg } = await import('./design-import.ts');
  const hostile = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="400" height="300">
    <image id="img1" href="#local">
      <set attributeName="href" to="https://evil.example.invalid/set.png"/>
      <animate attributeName="xlink:href" values="https://evil.example.invalid/anim.png"/>
    </image>
    <rect id="r1" style="background-image: \\75 rl('https://evil.example.invalid/css.png'); filter: u\\72 l(//evil.example.invalid/f.svg#x)"/>
    <use id="u1" href="https://evil.example.invalid/ext.svg#s"/>
    <feImage id="fe1" xlink:href="https://evil.example.invalid/fe.png"/>
  </svg>`;
  const svgEl = sanitizeSvg(hostile);
  assert.ok(svgEl);
  assert.equal(svgEl.querySelectorAll('set, animate, animateTransform, animateMotion, mpath').length, 0);
  assert.equal(svgEl.querySelector('#u1')?.getAttribute('href'), null);
  assert.equal(svgEl.querySelector('#fe1')?.getAttribute('xlink:href'), null);
  const r1Style = svgEl.querySelector('#r1')?.getAttribute('style') || '';
  assert.equal(r1Style.includes('evil.example.invalid'), false);
});

test('round-2 #3, #4, #5, #6: live bridge supports native redo, multi-page locator scoping, office failure findings, and real visual comparison', async () => {
  const { attachImportFidelity, disposeImportFidelity } = await import('./free-canvas/import-fidelity-bridge.ts');

  document.body.replaceChildren();
  const stageEl = document.createElement('div');
  document.body.appendChild(stageEl);

  let liveBoxes: Array<Record<string, unknown>> = [
    { id: 'frame-1', kind: 'frame', name: 'Slide 1', order: 0, x: 0, y: 0, w: 800, h: 450 },
    { id: 's1-title', kind: 'text', frame: 'frame-1', name: 'Title', text: 'Intro', font: 'sans', sourceFont: 'SlidePro', x: 20, y: 20, w: 200, h: 40 },
    { id: 'frame-2', kind: 'frame', name: 'Slide 2', order: 1, x: 900, y: 0, w: 800, h: 450 },
    { id: 's2-title', kind: 'text', frame: 'frame-2', name: 'Title', text: 'Details', font: 'sans', sourceFont: 'SlidePro', x: 920, y: 20, w: 200, h: 40 },
    { id: 's2-crest', kind: 'image', frame: 'frame-2', name: 'Crest', flattenedArtwork: true, x: 940, y: 100, w: 120, h: 120 },
  ];
  const undoStack: Array<{ token: object; boxes: Array<Record<string, unknown>> }> = [];
  const redoStack: Array<{ token: object; boxes: Array<Record<string, unknown>> }> = [];
  const runtimeSubs = new Set<() => void>();
  const focusedArtboards: string[] = [];
  const notify = () => {
    for (const fn of runtimeSubs) fn();
  };

  const fc = {
    disposed: false,
    stageEl,
    nameField: 'name',
    cfg: { idField: 'id', kindField: 'kind' },
    frameCfg: { frameField: 'frame', frameKind: 'frame', orderField: 'order' },
    importMap: { fonts: { knownFamilies: ['sans', 'display'], defaultFamily: 'sans' }, seedColors: { boxBg: undefined, textFg: undefined, imageBg: undefined } },
    fontOptions: [
      { value: 'sans', label: 'Brand Sans' },
      { value: 'display', label: 'Brand Display' },
    ],
    selection: new Set<string>(),
    host: { export: { download: async () => {} } },
    document: {
      focusArtboard(id: string) {
        focusedArtboards.push(id);
      },
    },
    runtime: {
      subscribe(fn: () => void) {
        runtimeSubs.add(fn);
        return () => runtimeSubs.delete(fn);
      },
    },
    history: {
      top() {
        return undoStack.length ? undoStack[undoStack.length - 1]!.token : null;
      },
      undo() {
        const entry = undoStack.pop();
        if (entry) {
          redoStack.push({ token: {}, boxes: structuredClone(liveBoxes) });
          liveBoxes = structuredClone(entry.boxes);
          notify();
        }
      },
      redo() {
        const entry = redoStack.pop();
        if (entry) {
          undoStack.push({ token: {}, boxes: structuredClone(liveBoxes) });
          liveBoxes = structuredClone(entry.boxes);
          notify();
        }
      },
    },
    select: {
      idOf: (b: Record<string, unknown>, i: number) => String(b?.id ?? i),
      getBoxes: () => liveBoxes,
      commit(next: Array<Record<string, unknown>>) {
        undoStack.push({ token: {}, boxes: structuredClone(liveBoxes) });
        redoStack.length = 0;
        liveBoxes = structuredClone(next);
        notify();
      },
      notifySelection() {},
    },
    chromeSync: { renderChrome() {} },
    stage: { flash() {} },
  };

  // Corrupt PPTX bytes must emit a visible analysis-incomplete finding instead of silently returning quiet [].
  const corruptPptx = new Blob([new Uint8Array([0x00, 0x01, 0x02, 0x03])], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  Object.defineProperty(corruptPptx, 'name', { value: 'large-deck.pptx' });

  const pptxReport = await attachImportFidelity(fc as never, {
    file: corruptPptx,
    boxes: liveBoxes as never,
    fontSubstitutions: ['SlidePro'],
  });
  assert.ok(pptxReport);
  assert.equal(pptxReport.summary.quiet, false);
  assert.ok(pptxReport.findings.some((f) => f.code === 'analysis-incomplete'), 'office analysis failure must be reported visibly');

  // Round-2 #4: Slide 2 flattened artwork must carry Slide 2's pageIndex (1) and pageLabel ('Slide 2'), not Page 1.
  const crestFinding = pptxReport.findings.find((f) => f.code === 'flattened-artwork' && f.locator.objectId === 's2-crest');
  assert.ok(crestFinding);
  assert.equal(crestFinding.locator.pageIndex, 1);
  assert.equal(crestFinding.locator.pageLabel, 'Slide 2');

  // Open drawer and click Slide 2's flattened finding -> focuses Slide 2 artboard and renders real SVG comparison with highlight!
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-open]')!.click();
  stageEl.querySelector<HTMLButtonElement>(`[data-ifid-select-finding="${crestFinding.id}"]`)!.click();
  assert.deepEqual(focusedArtboards, ['frame-2']);
  assert.equal(fc.selection.has('s2-crest'), true);
  assert.ok(stageEl.querySelector('.ifid-compare-svg'), 'live bridge must render real visual layout SVG in comparison slot');
  assert.ok(stageEl.querySelector('[data-ifid-highlight="s2-crest"]'), 'selected finding object must be highlighted in comparison SVG');

  // Round-2 #3: Apply font substitution -> native undo -> native redo restores resolved & Undo state.
  const fontItem = stageEl.querySelector('[data-finding-id="finding:font:slidepro"]')!;
  fontItem.querySelector<HTMLButtonElement>('[data-ifid-action="substitute"]')!.click();
  const select = stageEl.querySelector<HTMLSelectElement>('.ifid-font-repair select')!;
  select.value = 'display';
  select.dispatchEvent(new Event('change'));
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-font-apply]')!.click();
  await Promise.resolve();
  assert.ok(stageEl.querySelector('[data-ifid-undo-initial]'));

  fc.history.undo();
  assert.equal(stageEl.querySelector('[data-ifid-undo-initial]'), null);

  fc.history.redo();
  assert.ok(stageEl.querySelector('[data-ifid-undo-initial]'), 'native redo must restore panel undo & resolved state');

  disposeImportFidelity(fc as never);

  // Round-2 #6: SVG source renders a real sanitized <img> preview inside the source comparison slot.
  const svgFile = new Blob(
    ['<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><text id="s1-title" font-family="SlidePro">Hi</text></svg>'],
    { type: 'image/svg+xml' },
  );
  Object.defineProperty(svgFile, 'name', { value: 'preview.svg' });
  await attachImportFidelity(fc as never, {
    file: svgFile,
    boxes: liveBoxes as never,
    fontSubstitutions: ['SlidePro'],
  });
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-open]')!.click();
  const sourceImg = stageEl.querySelector<HTMLImageElement>('.ifid-compare-img');
  assert.ok(sourceImg?.src.startsWith('data:image/svg+xml;charset=utf-8,'));
  disposeImportFidelity(fc as never);
});

test('round-3 #1, #3, #5: sanitizeSvg strips image-set external strings, multi-font Undo restores ALL fonts, and live stage SVG clone renders in comparison', async () => {
  const { sanitizeSvg } = await import('./design-import.ts');
  const { attachImportFidelity, disposeImportFidelity } = await import('./free-canvas/import-fidelity-bridge.ts');

  // #1: live sanitizeSvg strips image-set("https://..." 1x) external strings.
  const imgSetSvg = sanitizeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100">
      <rect id="r1" style="background-image: image-set('https://evil.example.invalid/1x.png' 1x, 'https://evil.example.invalid/2x.png' 2x)"/>
    </svg>`,
  );
  assert.ok(imgSetSvg);
  assert.equal((imgSetSvg.querySelector('#r1')?.getAttribute('style') || '').includes('evil.example.invalid'), false);

  // #3 & #5: multi-font sequential substitution + live canvas SVG clone comparison.
  document.body.replaceChildren();
  const stageEl = document.createElement('div');
  const canvasEl = document.createElement('div');
  const liveSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  liveSvg.setAttribute('viewBox', '0 0 400 200');
  const g1 = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g1.setAttribute('data-box-id', 't1');
  liveSvg.appendChild(g1);
  canvasEl.appendChild(liveSvg);
  document.body.append(stageEl, canvasEl);

  let liveBoxes: Array<Record<string, unknown>> = [
    { id: 't1', kind: 'text', name: 'Headline', text: 'Title', font: 'sans', sourceFont: 'FontA', x: 10, y: 10, w: 150, h: 40 },
    { id: 't2', kind: 'text', name: 'Caption', text: 'Sub', font: 'sans', sourceFont: 'FontB', x: 10, y: 70, w: 150, h: 30 },
  ];
  const undoStack: Array<{ token: object; boxes: Array<Record<string, unknown>> }> = [];
  const runtimeSubs = new Set<() => void>();
  const notify = () => {
    for (const fn of runtimeSubs) fn();
  };

  const fc = {
    disposed: false,
    stageEl,
    canvasEl,
    cfg: { idField: 'id', kindField: 'kind' },
    importMap: { fonts: { knownFamilies: ['sans', 'display', 'mono'], defaultFamily: 'sans' }, seedColors: { boxBg: undefined, textFg: undefined, imageBg: undefined } },
    fontOptions: [
      { value: 'display', label: 'Brand Display' },
      { value: 'mono', label: 'Brand Mono' },
    ],
    selection: new Set<string>(),
    host: { export: { download: async () => {} } },
    runtime: {
      subscribe(fn: () => void) {
        runtimeSubs.add(fn);
        return () => runtimeSubs.delete(fn);
      },
    },
    history: {
      top() {
        return undoStack.length ? undoStack[undoStack.length - 1]!.token : null;
      },
      undo() {
        const entry = undoStack.pop();
        if (entry) {
          liveBoxes = structuredClone(entry.boxes);
          notify();
        }
      },
    },
    select: {
      idOf: (b: Record<string, unknown>, i: number) => String(b?.id ?? i),
      getBoxes: () => liveBoxes,
      commit(next: Array<Record<string, unknown>>) {
        undoStack.push({ token: {}, boxes: structuredClone(liveBoxes) });
        liveBoxes = structuredClone(next);
        notify();
      },
      notifySelection() {},
    },
    chromeSync: { renderChrome() {} },
    stage: { flash() {} },
  };

  const pptxBlob = new Blob([new Uint8Array([0x00, 0x01])], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  Object.defineProperty(pptxBlob, 'name', { value: 'multi-font.pptx' });

  await attachImportFidelity(fc as never, {
    file: pptxBlob,
    boxes: liveBoxes as never,
    fontSubstitutions: ['FontA', 'FontB'],
  });

  stageEl.querySelector<HTMLButtonElement>('[data-ifid-open]')!.click();

  // #5: Cloned live stage SVG rendered in comparison slot AND binary original explicitly notes no pixel diff.
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-select-finding="finding:font:fonta"]')!.click();
  assert.ok(stageEl.querySelector('[data-ifid-live-clone="true"]'), 'must clone rendered live stage SVG');
  assert.ok(stageEl.querySelector('[data-ifid-highlight="t1"]'), 'must highlight selected box in live stage clone');
  assert.match(stageEl.querySelector('.ifid-compare-note')?.textContent || '', /no pixel diff/i);

  // #3: Apply FontA -> display, then Apply FontB -> mono, then click "Undo to initial import" -> BOTH revert to "sans"!
  const itemA = stageEl.querySelector('[data-finding-id="finding:font:fonta"]')!;
  itemA.querySelector<HTMLButtonElement>('[data-ifid-action="substitute"]')!.click();
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-font-apply]')!.click();
  await Promise.resolve();
  assert.equal(liveBoxes[0]!.font, 'display');

  const itemB = stageEl.querySelector('[data-finding-id="finding:font:fontb"]')!;
  itemB.querySelector<HTMLButtonElement>('[data-ifid-action="substitute"]')!.click();
  const selB = stageEl.querySelector<HTMLSelectElement>('.ifid-font-repair select')!;
  selB.value = 'mono';
  selB.dispatchEvent(new Event('change'));
  stageEl.querySelector<HTMLButtonElement>('[data-ifid-font-apply]')!.click();
  await Promise.resolve();
  assert.equal(liveBoxes[1]!.font, 'mono');

  stageEl.querySelector<HTMLButtonElement>('[data-ifid-undo-initial]')!.click();
  await Promise.resolve();
  assert.equal(liveBoxes[0]!.font, 'sans', 'first font substitution must be reverted too');
  assert.equal(liveBoxes[1]!.font, 'sans', 'second font substitution must be reverted too');

  disposeImportFidelity(fc as never);
});
