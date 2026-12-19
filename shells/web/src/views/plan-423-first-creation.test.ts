// SPDX-License-Identifier: MPL-2.0
/**
 * Integration coverage for Plan 423 ("A first piece before a lesson"):
 * - First visit live colour try + Undo -> Edit this design -> selectable headline -> Download -> Make another
 * - Bring a file direct routing with original preserved (asking only when choice changes result)
 * - Returning visitor Resume + Browse with strict account/org scope isolation (no prior-account preview leak)
 * - Policy & precedence compliance: invited guest, managed deployment / locked shelf, blank starter,
 *   direct utility link, returning expert (preserving launcher order & shortcuts), and offline deterministic starter.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.history = dom.window.history as unknown as typeof globalThis.history;
globalThis.location = dom.window.location as unknown as typeof globalThis.location;
globalThis.localStorage = dom.window.localStorage;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Event = dom.window.Event;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Node = dom.window.Node;

const { showWelcomeHero, closeWelcomeHero } = await import('../components/welcome-hero.ts');
const { galleryWelcomeStep, placeGalleryWelcome, WELCOME_AUDIENCE_KEY } = await import('./gallery-welcome.ts');
const { renderFirstMinuteMarkup, renderResumeMarkup, resolveResumePiece } = await import('./gallery-first-minute.ts');
const { _resetAccountScopeForTests, accountScopeKey, setAccountScope } = await import('../lib/account-scope.ts');
const { _resetOrgFirstExperienceForTests, setOrgFirstExperience } = await import('../lib/org-first-experience.ts');
const { resolveTemplateSeed } = await import('../lib/template-ref.ts');
const {
  STARTER_POSTER_FRAME_ID,
  STARTER_POSTER_HEADLINE_ID,
  STARTER_POSTER_TEMPLATE_ID,
  STARTER_POSTER_TOOL_ID,
  starterHeadlineIdOf,
} = await import('../lib/starter-poster-fixture.ts');
const { mountFirstPieceCue } = await import('../components/first-piece-cue.ts');
const { _resetContextualCuesForTests } = await import('../lib/contextual-cues.ts');
const { mountDownloadRecovery } = await import('../lib/download-recovery.ts');
const { DeliveryResult } = await import('../lib/delivery-result.ts');
const {
  clearPreservedDropOrigin,
  dropChooserChoices,
  openDropChooser,
  peekPreservedDropOrigin,
  resolveDirectDropChoice,
  takePendingDesignImport,
} = await import('../lib/drop-router.ts');
const { createGalleryLauncher } = await import('./gallery-launcher.ts');
const wt = await import('../lib/workspace-templates.ts');

import type { GalleryTool } from './gallery.ts';
import type { ChooserContext, Sniff } from '../lib/drop-router.ts';

const TOOLS: GalleryTool[] = [
  { id: 'design', name: 'Lolly Design', category: 'designer', formats: ['png', 'svg'] } as unknown as GalleryTool,
  { id: 'qr-code', name: 'QR Code', category: 'everyone', formats: ['svg', 'png'] } as unknown as GalleryTool,
  { id: 'trim', name: 'Trim', category: 'utility', formats: ['mp4'] } as unknown as GalleryTool,
];

const NOTHING: Sniff = {
  design: false, pdf: false, pptx: false, media: false,
  c2pa: false, layers: false, archive: false, designSystem: false,
  lolly: false, textDoc: false,
};
const sniff = (over: Partial<Sniff>): Sniff => ({ ...NOTHING, ...over });
const chooserCtx = (over: Partial<ChooserContext> = {}): ChooserContext => ({
  single: true, count: 1, allIngestable: false, has: () => true, ...over,
});

async function resetEnv(): Promise<void> {
  closeWelcomeHero();
  localStorage.clear();
  _resetAccountScopeForTests();
  _resetOrgFirstExperienceForTests();
  _resetContextualCuesForTests();
  wt._resetWorkspaceCompanyForTests();
  wt.settleWorkspaceCompany(false);
  clearPreservedDropOrigin();
  takePendingDesignImport();
  document.body.innerHTML = '';
  if (location.hash !== '#/') {
    location.hash = '#/';
    await new Promise((r) => setTimeout(r, 10));
  }
}

test('first visit flow: live colour try + Undo, Edit this design -> offline deterministic starter with selectable headline -> Download -> Make another', async () => {
  await resetEnv();
  document.body.innerHTML = '<div class="gallery"></div>';
  const root = document.querySelector<HTMLElement>('.gallery')!;

  // Stub brandHost whose registry is offline/unavailable so specimen preview fallback + Undo runs cleanly.
  const offlineBrandHost = {
    designSystems: { active: async () => { throw new Error('offline'); } },
    tokens: { raw: async () => null },
  } as unknown as NonNullable<Parameters<typeof showWelcomeHero>[1]['brandHost']>;
  const uploadHost = {} as NonNullable<Parameters<typeof showWelcomeHero>[1]['uploadHost']>;

  const heroDone = showWelcomeHero(root, { audience: 'demo', brandHost: offlineBrandHost, uploadHost });
  const card = root.querySelector<HTMLElement>('.welcome-hero-card')!;
  assert.ok(root.querySelector('[data-choice="make"]'), 'shows Edit this design');
  assert.ok(root.querySelector('[data-choice="import"]'), 'shows Bring a file');

  // 1. Live colour try updates the specimen and exposes immediate Undo while keeping Bring a file.
  root.querySelector<HTMLButtonElement>('.welcome-hero-swatch[data-colour="#39734D"]')!.click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(card.style.getPropertyValue('--wh-specimen'), '#39734D');
  assert.ok(root.querySelector('[data-well-undo]'), 'immediate Undo offered');
  assert.ok(root.querySelector('[data-choice="import"]'), 'Bring a file remains available');

  // 2. Undo reverts the colour immediately.
  root.querySelector<HTMLButtonElement>('[data-well-undo]')!.click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(card.style.getPropertyValue('--wh-specimen'), '');
  assert.equal(root.querySelector('[data-well-undo]'), null);

  // 3. Pick purple and open Edit this design.
  root.querySelector<HTMLButtonElement>('.welcome-hero-swatch[data-colour="#8551C8"]')!.click();
  await new Promise((r) => setTimeout(r, 20));
  root.querySelector<HTMLButtonElement>('[data-choice="make"]')!.click();
  assert.equal(await heroDone, 'make');
  assert.equal(location.hash, '#/tool/design?template=brand-starter');

  // 4. Inside Design offline: deterministic starter fixture resolves with carried colour and selectable headline.
  const stubStateHost = { state: { list: async () => [], load: async () => null, save: async () => {}, delete: async () => {} } } as never;
  const resolved = await resolveTemplateSeed(stubStateHost, STARTER_POSTER_TEMPLATE_ID, {
    toolId: STARTER_POSTER_TOOL_ID,
    fetchShipped: async () => null,
  });
  assert.ok(resolved);
  const boxes = resolved.values.boxes as Array<Record<string, unknown>>;
  assert.equal(boxes.find((b) => b.id === STARTER_POSTER_FRAME_ID)?.bg, '#8551C8');
  assert.equal(starterHeadlineIdOf(boxes), STARTER_POSTER_HEADLINE_ID);

  // 5. Download delivery recovery and first-piece cue both offer one optional Make another after success.
  document.body.innerHTML = '<div id="tool"><div id="actions"><div id="delivery"></div></div></div>';
  const toolRoot = document.getElementById('tool')!;
  const actionsEl = document.getElementById('actions')!;
  const deliveryEl = document.getElementById('delivery')!;
  let navigated = 0;
  let downloaded = 0;

  const result = new DeliveryResult(
    { blob: new Blob(['png-bytes'], { type: 'image/png' }), filename: 'launch-poster.png', label: 'PNG' },
    async () => { downloaded += 1; return 'requested'; },
    null,
  );
  const unmountRecovery = mountDownloadRecovery(deliveryEl, result, {
    ready: 'launch-poster.png ready.',
    saved: 'Saved launch-poster.png.',
    makeAnother: { label: 'Make another', onClick: () => { navigated += 1; } },
  });
  const cue = mountFirstPieceCue({
    root: toolRoot,
    eventsEl: actionsEl,
    inputMode: 'pointer',
    onAdjustColour: () => {},
    onUndo: () => {},
    onDownload: () => {
      void result.retry().then(() => {
        actionsEl.dispatchEvent(new CustomEvent('lolly:export-complete', { bubbles: true }));
      });
    },
    onMakeAnother: () => { navigated += 1; },
  });

  try {
    assert.equal(deliveryEl.querySelector('[data-action="make-another"]'), null, 'no Make another before download');
    cue.el.querySelector<HTMLButtonElement>('[data-first-piece-download]')!.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(downloaded, 1);
    const recoveryNext = deliveryEl.querySelector<HTMLButtonElement>('[data-action="make-another"]');
    const cueNext = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-make-another]');
    assert.ok(recoveryNext, 'delivery bar offers Make another after download');
    assert.ok(cueNext, 'starter cue offers Make another after download');
    cueNext.click();
    assert.equal(navigated, 1);
  } finally {
    cue.destroy();
    unmountRecovery();
    result.dispose();
  }
});

test('Bring a file / drop routing opens best supported editor directly with original preserved, asking only when choice changes result', async () => {
  await resetEnv();

  // Direct routes (single clear best editor, no redundant chooser):
  const directCases: Array<{ name: string; s: Sniff; ctx?: Partial<ChooserContext>; expected: string }> = [
    { name: 'pure design (.fig/.svg/.idml)', s: sniff({ design: true }), expected: 'design' },
    { name: 'animation (.lottie)', s: sniff({ animation: true, media: true }), expected: 'animation' },
    { name: 'token doc (.json)', s: sniff({ designSystem: true }), expected: 'design-system' },
    { name: 'design template json', s: sniff({ designTemplate: true }), expected: 'design-template' },
    { name: 'csv without chart tool', s: sniff({ data: true }), ctx: { has: (id) => id !== 'chart' }, expected: 'spreadsheet' },
    { name: 'plain photo without C2PA', s: sniff({ media: true }), expected: 'library' },
    { name: 'plain text doc without C2PA', s: sniff({ textDoc: true }), expected: 'library' },
    { name: 'multi-file media drop', s: sniff({ media: true }), ctx: { single: false, count: 3, allIngestable: true }, expected: 'library' },
  ];
  for (const tc of directCases) {
    const c = chooserCtx(tc.ctx);
    const choices = dropChooserChoices(tc.s, c);
    assert.equal(resolveDirectDropChoice(tc.s, choices, c), tc.expected, `${tc.name} routes directly to ${tc.expected}`);
  }

  // Ambiguous routes (choice materially changes the result -> must ask once):
  const askCases: Array<{ name: string; s: Sniff; ctx?: Partial<ChooserContext> }> = [
    { name: '.penpot (Design vs Design System)', s: sniff({ design: true, designSystem: true }) },
    { name: 'PDF (Design vs Rebrand vs Compress vs Library)', s: sniff({ pdf: true }) },
    { name: 'PPTX (Design vs Rebrand vs Markdown)', s: sniff({ pptx: true }) },
    { name: 'DOCX (Doc Studio vs Write vs Convert)', s: sniff({ docx: true }) },
    { name: 'PSD layers (Darkroom vs Design vs Flatten)', s: sniff({ layers: true, psd: true }) },
    { name: 'CSV when Chart exists (Spreadsheet vs Chart)', s: sniff({ data: true }) },
    { name: 'C2PA media (Verify vs Library)', s: sniff({ media: true, c2pa: true }) },
    { name: 'plain zip archive', s: sniff({ archive: true, design: true }) },
    { name: 'zipped tool folder', s: sniff({ archive: true, tool: true }) },
    { name: 'design-system pack zip', s: sniff({ archive: true, designSystem: true }) },
    { name: 'multi-deck PDF drop', s: sniff({ pdf: true }), ctx: { single: false, count: 2, allIngestable: true, allDecks: true, deckKind: 'pdf' } },
  ];
  for (const tc of askCases) {
    const c = chooserCtx(tc.ctx);
    const choices = dropChooserChoices(tc.s, c);
    assert.equal(resolveDirectDropChoice(tc.s, choices, c), null, `${tc.name} asks because choice changes result`);
  }

  // End-to-end openDropChooser with a pure SVG opens Design directly without mounting a dialog, preserving original File.
  (window as unknown as { __toolIndex?: { tools: Array<{ id: string }> } }).__toolIndex = { tools: [{ id: 'design' }] };
  const svgFile = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>'], 'mark.svg', { type: 'image/svg+xml' });
  await openDropChooser([svgFile], {} as never);
  assert.equal(document.querySelector('dialog'), null, 'no chooser dialog opened for unambiguous SVG');
  assert.equal(location.hash, '#/tool/design', 'routed directly to Design');
  const handedOff = takePendingDesignImport();
  assert.equal(handedOff?.file, svgFile, 'exact original File object is preserved untouched');
  assert.equal(peekPreservedDropOrigin()?.files[0], svgFile);
});

test('returning visitor sees Resume + Browse and NEVER sees a prior account preview across account/org switches or sign-out', async () => {
  await resetEnv();

  const aliceScope = { kind: 'member' as const, instance: 'https://work.example', orgId: 'acme', subject: 'alice' };
  const bobScope = { kind: 'member' as const, instance: 'https://work.example', orgId: 'acme', subject: 'bob' };
  const aliceKey = accountScopeKey(aliceScope);
  const bobKey = accountScopeKey(bobScope);

  const savedEntries = [
    {
      slot: 'design:alice-secret',
      toolId: 'design',
      label: 'Alice Confidential Roadmap',
      thumb: 'data:image/png;base64,QUxJQ0U=',
      updatedAt: '2026-12-20T12:00:00Z',
      accountScope: aliceKey,
    },
    {
      slot: 'qr-code:bob-event',
      toolId: 'qr-code',
      label: 'Bob Event QR',
      thumb: 'data:image/png;base64,Qk9C',
      updatedAt: '2026-12-19T12:00:00Z',
      accountScope: bobKey,
    },
    {
      slot: 'design:local-poster',
      toolId: 'design',
      label: 'Local Poster',
      thumb: 'data:image/png;base64,TE9DQUw=',
      updatedAt: '2026-12-18T12:00:00Z',
      accountScope: 'local',
    },
  ];

  const baseArgs = {
    savedEntries,
    tools: TOOLS,
    hiddenTools: new Set<string>(),
    capabilities: undefined,
    programmeMember: false,
  };

  // Member Alice sees ONLY Alice's piece with Resume + Browse.
  setAccountScope(aliceScope);
  const alicePiece = resolveResumePiece(baseArgs);
  assert.equal(alicePiece?.slot, 'design:alice-secret');
  assert.equal(alicePiece?.thumb, 'data:image/png;base64,QUxJQ0U=');
  const aliceHtml = renderResumeMarkup(baseArgs);
  assert.match(aliceHtml, />Resume</);
  assert.match(aliceHtml, />Browse</);
  assert.doesNotMatch(aliceHtml, /Bob Event QR|Local Poster/);

  // Switch to Member Bob: Alice's newer secret piece and thumbnail NEVER leak!
  setAccountScope(bobScope);
  const bobPiece = resolveResumePiece(baseArgs);
  assert.equal(bobPiece?.slot, 'qr-code:bob-event');
  const bobHtml = renderResumeMarkup(baseArgs);
  assert.doesNotMatch(bobHtml, /Alice Confidential|QUxJQ0U=/, 'prior account preview never leaks to next account');
  assert.match(bobHtml, /Bob Event QR/);

  // Sign out to local: neither Alice nor Bob leaks; only local piece appears.
  setAccountScope(null);
  const localPiece = resolveResumePiece(baseArgs);
  assert.equal(localPiece?.slot, 'design:local-poster');
  const localHtml = renderResumeMarkup(baseArgs);
  assert.doesNotMatch(localHtml, /Alice Confidential|Bob Event QR|QUxJQ0U=|Qk9C/);

  // Invited guest: NEVER sees any Resume piece or preview.
  setAccountScope({ kind: 'guest', instance: 'https://work.example', guestId: 'guest-99' });
  assert.equal(resolveResumePiece(baseArgs), null);
  assert.equal(renderResumeMarkup(baseArgs), '');
});

test('policy & precedence compliance: invited guest, managed deployment/locked shelf, blank starter, direct utility link, and returning expert', async () => {
  await resetEnv();
  const demoHost = {
    tokens: { isLocked: async () => false, activeRecord: async () => ({ source: { kind: 'shipped' }, label: 'Lolly Demo', headId: 'lolly/tokens/demo' }) },
    assets: { query: async () => [], _findMetaByType: async () => undefined },
  } as never;
  const blankHost = {
    tokens: { isLocked: async () => false, activeRecord: async () => ({ source: { kind: 'shipped' }, label: 'Lolly Start', headId: 'lolly/tokens/brand' }) },
    assets: { query: async () => [], _findMetaByType: async () => undefined },
  } as never;

  document.body.innerHTML = '<div class="gallery"></div>';
  const galleryRoot = document.querySelector<HTMLElement>('.gallery')!;

  // 1. Invited guest: welcome never opens.
  setAccountScope({ kind: 'guest', instance: 'https://work.example', guestId: 'g-1' });
  assert.deepEqual(await galleryWelcomeStep(demoHost, () => true, false, { root: () => galleryRoot }), { unbranded: false });
  assert.equal(document.querySelector('.welcome-hero'), null);
  setAccountScope(null);

  // 2. Managed deployment / Work first-experience policy: mode === 'none' suppresses welcome; custom firstPiece honoured.
  setOrgFirstExperience({ welcome: { mode: 'none' }, firstPiece: { mode: 'custom', toolId: 'qr-code' } });
  assert.deepEqual(await galleryWelcomeStep(demoHost, () => true, false, { root: () => galleryRoot }), { unbranded: false });
  assert.match(renderFirstMinuteMarkup({
    savedCount: 0, userTemplateCount: 0, tools: TOOLS, hiddenTools: new Set(), capabilities: undefined, programmeMember: false,
  }), /data-first-minute="qr-code"/);
  setOrgFirstExperience(null);

  // 3. Direct utility link (#/u) or deep-linked tool dialog: welcome and Resume both stand aside.
  localStorage.setItem(WELCOME_AUDIENCE_KEY, 'demo');
  placeGalleryWelcome(galleryRoot, demoHost, { only: 'utility' });
  assert.equal(document.querySelector('.welcome-hero'), null, 'direct utility link never interrupted by welcome');
  assert.deepEqual(await galleryWelcomeStep(demoHost, () => true, false, { only: 'utility', root: () => galleryRoot }), { unbranded: false });
  assert.deepEqual(await galleryWelcomeStep(demoHost, () => true, false, { hasDirectTask: true, root: () => galleryRoot }), { unbranded: false });
  assert.equal(resolveResumePiece({
    only: 'utility',
    savedEntries: [{ slot: 'design:1', toolId: 'design', updatedAt: '2026-12-20T00:00:00Z', accountScope: 'local' }],
    tools: TOOLS, hiddenTools: new Set(), capabilities: undefined, programmeMember: false,
  }), null);

  // 4. Blank starter receives blank welcome step when policy permits.
  localStorage.clear();
  const blankStep = await galleryWelcomeStep(blankHost, () => true, false, { root: () => galleryRoot });
  assert.equal(blankStep?.unbranded, true);
  assert.ok(document.querySelector('.welcome-hero'));
  closeWelcomeHero();

  // 5. Returning expert: hasAuthorisedWork suppresses first-visit welcome; launcher personal order & shortcuts stay intact.
  localStorage.clear();
  assert.deepEqual(
    await galleryWelcomeStep(demoHost, () => true, false, { hasAuthorisedWork: true, root: () => galleryRoot }),
    { unbranded: false },
  );
  const grid = document.createElement('div');
  grid.className = 'tool-masonry';
  grid.innerHTML = [
    '<article class="gtile" data-launcher-ref="qr-code" tabindex="0"><span class="gtile-name">QR Code</span></article>',
    '<article class="gtile" data-launcher-ref="design" tabindex="0"><span class="gtile-name">Lolly Design</span></article>',
  ].join('');
  galleryRoot.append(grid);
  const launcher = createGalleryLauncher({
    gridEl: grid,
    initialLayout: { order: [{ kind: 'item', ref: 'qr-code' }, { kind: 'item', ref: 'design' }], groups: [] },
    getAvailableRefs: () => ['design', 'qr-code'],
  });
  try {
    const slots = launcher.sync();
    assert.deepEqual(slots.map((s) => (s.kind === 'item' ? s.ref : s.group.id)), ['qr-code', 'design'], 'expert personal launcher order preserved');
    const firstTile = grid.querySelector<HTMLElement>('[data-launcher-ref="qr-code"]')!;
    firstTile.focus();
    firstTile.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, shiftKey: true, bubbles: true }));
    assert.deepEqual(
      launcher.getLayout().order.map((s) => (s.kind === 'item' ? s.ref : s.id)),
      ['design', 'qr-code'],
      'expert keyboard reorder shortcut preserved',
    );
  } finally {
    launcher.destroy();
  }
});
