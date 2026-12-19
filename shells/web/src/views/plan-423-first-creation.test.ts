// SPDX-License-Identifier: MPL-2.0
/**
 * Integration coverage for Plan 423 ("A first piece before a lesson"):
 * - First visit live colour try + Undo -> Edit this design -> offline deterministic starter
 *   (including metadata-only `{}` catalog entries) -> selectable headline -> confirmed Download -> single Make another
 * - Bring a file routing: direct open with original preserved for unambiguous files, asking once
 *   when choice changes result (including ordinary photos: Edit in Design vs Assets library)
 * - Returning visitor Resume + Browse with strict account/org scope isolation across Resume, tiles,
 *   history, sign-out (refusing legacy unstamped rows), and async save-race protection in bridge/state.ts
 * - Policy & precedence compliance: invited guest, managed Work custom welcome notice (never bypassed
 *   by saved work), locked shelf, blank starter, direct utility link, returning expert layout/shortcuts,
 *   and hidePreviews accessibility rules.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const dlgProto = dom.window.HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void; close?: () => void };
if (!dlgProto.showModal) {
  dlgProto.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', ''); };
}
if (!dlgProto.close) {
  dlgProto.close = function close(this: HTMLDialogElement) { this.removeAttribute('open'); };
}

const { showWelcomeHero, closeWelcomeHero } = await import('../components/welcome-hero.ts');
const { openSavedSessionsDialog } = await import('../components/recents-dialog.ts');
const { closeOrgWelcomeCard } = await import('../components/org-welcome-card.ts');
const { galleryWelcomeStep, placeGalleryWelcome, WELCOME_AUDIENCE_KEY } = await import('./gallery-welcome.ts');
const { renderFirstMinuteMarkup, renderResumeMarkup, resolveResumePiece } = await import('./gallery-first-minute.ts');
const { _resetAccountScopeForTests, accountScopeKey, filterAuthorisedSessions, setAccountScope } = await import('../lib/account-scope.ts');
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
const { createStateAPI } = await import('../bridge/state.ts');
const {
  clearPreservedDropOrigin,
  dropChooserChoices,
  openDropChooser,
  peekPreservedDropOrigin,
  resolveDirectDropChoice,
  sniffFile,
  takePendingDesignImport,
} = await import('../lib/drop-router.ts');
const { createGalleryLauncher } = await import('./gallery-launcher.ts');
const wt = await import('../lib/workspace-templates.ts');

import type { GalleryTool } from './gallery.ts';
import type { ChooserContext, Sniff } from '../lib/drop-router.ts';
import type { StateDb, StateRecord } from '../bridge/state.ts';

const TOOLS: GalleryTool[] = [
  { id: 'design', name: 'Lolly Design', category: 'designer', formats: ['png', 'svg'], icon: '<svg></svg>' } as unknown as GalleryTool,
  { id: 'qr-code', name: 'QR Code', category: 'everyone', formats: ['svg', 'png'], icon: '<svg></svg>' } as unknown as GalleryTool,
  { id: 'trim', name: 'Trim', category: 'utility', formats: ['mp4'], icon: '<svg></svg>' } as unknown as GalleryTool,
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
  closeOrgWelcomeCard(false, false);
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

test('first visit flow: live colour try + Undo, Edit this design -> offline deterministic starter with {} metadata -> selectable headline -> confirmed Download -> single Make another', async () => {
  await resetEnv();
  document.body.innerHTML = '<div class="gallery"></div>';
  const root = document.querySelector<HTMLElement>('.gallery')!;

  const offlineBrandHost = {
    designSystems: { active: async () => { throw new Error('offline'); } },
    tokens: { raw: async () => null },
  } as unknown as NonNullable<Parameters<typeof showWelcomeHero>[1]['brandHost']>;
  const uploadHost = {} as NonNullable<Parameters<typeof showWelcomeHero>[1]['uploadHost']>;

  const heroDone = showWelcomeHero(root, { audience: 'demo', brandHost: offlineBrandHost, uploadHost });
  const card = root.querySelector<HTMLElement>('.welcome-hero-card')!;
  assert.ok(root.querySelector('[data-choice="make"]'), 'shows Edit this design');
  assert.ok(root.querySelector('[data-choice="import"]'), 'shows Bring a file');

  // 1. Live colour try updates specimen and exposes immediate Undo while keeping Bring a file.
  root.querySelector<HTMLButtonElement>('.welcome-hero-swatch[data-colour="#39734D"]')!.click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(card.style.getPropertyValue('--wh-specimen'), '#39734D');
  assert.ok(root.querySelector('[data-well-undo]'), 'immediate Undo offered');
  assert.ok(root.querySelector('[data-choice="import"]'), 'Bring a file remains available');

  // 2. Undo reverts colour immediately.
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

  // 4. Offline with metadata-only `{}` catalog entry: deterministic starter fixture resolves with carried colour and selectable headline.
  const stubStateHost = { state: { list: async () => [], load: async () => null, save: async () => {}, delete: async () => {} } } as never;
  const resolved = await resolveTemplateSeed(stubStateHost, STARTER_POSTER_TEMPLATE_ID, {
    toolId: STARTER_POSTER_TOOL_ID,
    templateMeta: [{ id: STARTER_POSTER_TEMPLATE_ID, name: 'Launch poster', category: 'Posters', values: {} }],
    fetchShipped: async () => null,
  });
  assert.ok(resolved);
  const boxes = resolved.values.boxes as Array<Record<string, unknown>>;
  assert.equal(boxes.find((b) => b.id === STARTER_POSTER_FRAME_ID)?.bg, '#8551C8');
  assert.equal(starterHeadlineIdOf(boxes), STARTER_POSTER_HEADLINE_ID);

  // 5. Starter cue shows single Make another ONLY after a confirmed delivery (never on cancel/fail).
  document.body.innerHTML = '<div id="tool"><div id="actions"></div></div>';
  const toolRoot = document.getElementById('tool')!;
  const actionsEl = document.getElementById('actions')!;
  let navigated = 0;

  const cue = mountFirstPieceCue({
    root: toolRoot,
    eventsEl: actionsEl,
    inputMode: 'pointer',
    onAdjustColour: () => {},
    onUndo: () => {},
    onDownload: () => {},
    onMakeAnother: () => { navigated += 1; },
  });

  try {
    const makeAnother = cue.el.querySelector<HTMLButtonElement>('[data-first-piece-make-another]')!;
    assert.equal(makeAnother.hidden, true);
    actionsEl.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok: false, state: 'failed', cancelled: false },
    }));
    assert.equal(makeAnother.hidden, true, 'failed delivery does not show Make another');
    actionsEl.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok: true, state: 'requested', cancelled: false },
    }));
    assert.equal(makeAnother.hidden, false, 'confirmed delivery shows single Make another');
    assert.equal(document.querySelectorAll('[data-first-piece-make-another], [data-action="make-another"]').length, 1);
    makeAnother.click();
    assert.equal(navigated, 1);
  } finally {
    cue.destroy();
  }
});

test('Bring a file / drop routing opens unambiguous files directly with original preserved, and asks when choice changes result (including photos)', async () => {
  await resetEnv();
  const pickerStub = { isPptxUpload: () => false, isPdfUpload: () => false };

  // Ordinary photo sniffs as canvasMedia, offers Edit in Design + Assets library, and asks once.
  const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'portrait.jpg', { type: 'image/jpeg' });
  const photoSniff = await sniffFile(photo, true, pickerStub);
  assert.equal(photoSniff.media, true);
  assert.equal(photoSniff.canvasMedia, true);
  const photoChoices = dropChooserChoices(photoSniff, chooserCtx({ allIngestable: true }));
  assert.equal(photoChoices[0]?.id, 'design-media', 'Edit in Design leads for a dropped photo');
  assert.ok(photoChoices.some((c) => c.id === 'library'), 'Add to your library sits beside it');
  assert.equal(resolveDirectDropChoice(photoSniff, photoChoices, chooserCtx({ allIngestable: true })), null, 'ordinary photo asks because Design vs library changes the result');

  // Library-only asset (font/mesh/rondo) routes directly to library with zero chooser.
  const fontFile = new File([new Uint8Array([0, 1, 0, 0])], 'brand.ttf');
  const fontSniff = await sniffFile(fontFile, true, pickerStub);
  assert.equal(fontSniff.media, true);
  assert.equal(fontSniff.canvasMedia, false);
  assert.equal(
    resolveDirectDropChoice(fontSniff, dropChooserChoices(fontSniff, chooserCtx({ allIngestable: true })), chooserCtx({ allIngestable: true })),
    'library',
  );

  // Direct routes (single clear best editor, no redundant chooser):
  const directCases: Array<{ name: string; s: Sniff; ctx?: Partial<ChooserContext>; expected: string }> = [
    { name: 'pure design (.fig/.svg/.idml)', s: sniff({ design: true }), expected: 'design' },
    { name: 'animation (.lottie)', s: sniff({ animation: true, media: true }), expected: 'animation' },
    { name: 'token doc (.json)', s: sniff({ designSystem: true }), expected: 'design-system' },
    { name: 'design template json', s: sniff({ designTemplate: true }), expected: 'design-template' },
    { name: 'csv without chart tool', s: sniff({ data: true }), ctx: { has: (id) => id !== 'chart' }, expected: 'spreadsheet' },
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
    { name: 'ordinary photo with Design present', s: sniff({ media: true, canvasMedia: true }) },
    { name: '.penpot (Design vs Design System)', s: sniff({ design: true, designSystem: true }) },
    { name: 'PDF (Design vs Rebrand vs Compress vs Library)', s: sniff({ pdf: true }) },
    { name: 'PPTX (Design vs Rebrand vs Markdown)', s: sniff({ pptx: true }) },
    { name: 'DOCX (Doc Studio vs Write vs Convert)', s: sniff({ docx: true }) },
    { name: 'PSD layers (Darkroom vs Design vs Flatten)', s: sniff({ layers: true, psd: true }) },
    { name: 'CSV when Chart exists (Spreadsheet vs Chart)', s: sniff({ data: true }) },
    { name: 'C2PA media (Verify vs Library)', s: sniff({ media: true, canvasMedia: false, c2pa: true }) },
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
  await openDropChooser([svgFile], {} as never, { directRoute: true });
  assert.equal(document.querySelector('dialog'), null, 'no chooser dialog opened for unambiguous SVG');
  assert.equal(location.hash, '#/tool/design', 'routed directly to Design');
  const handedOff = takePendingDesignImport();
  assert.equal(handedOff?.file, svgFile, 'exact original File object is preserved untouched');
  assert.equal(peekPreservedDropOrigin()?.files[0], svgFile);
});

test('bridge/state.ts captures accountScope before async awaits and prevents cross-scope save races or overwrites', async () => {
  await resetEnv();
  const alice = { kind: 'member' as const, instance: 'https://work.example', orgId: 'acme', subject: 'alice' };
  const bob = { kind: 'member' as const, instance: 'https://work.example', orgId: 'acme', subject: 'bob' };
  const store = new Map<string, StateRecord>();

  let releaseGet!: () => void;
  let holdGet = false;
  const db: StateDb = {
    async put(_store, record) { store.set(record.slot, record); },
    async get(storeName, key) {
      if (storeName === 'state' && holdGet) {
        await new Promise<void>((r) => { releaseGet = r; });
      }
      return storeName === 'state' ? store.get(key) : undefined;
    },
    async getAll() { return [...store.values()]; },
    async delete(_store, slot) { store.delete(slot); },
  };
  const state = createStateAPI(db);

  // 1. Alice saves her slot cleanly.
  setAccountScope(alice);
  await state.save('design:shared-slot', { __toolId: 'design', __label: 'Alice Draft', headline: 'Secret' }, 'data:image/png;base64,QUxJQ0U=');
  assert.equal(store.get('design:shared-slot')?.accountScope, accountScopeKey(alice));
  assert.equal(store.get('design:shared-slot')?.thumb, 'data:image/png;base64,QUxJQ0U=');

  // 2. Bob attempting to save into Alice's slot must NOT overwrite Alice's record or carry Alice's preview.
  setAccountScope(bob);
  await state.save('design:shared-slot', { __toolId: 'design', __label: 'Bob Attempt', headline: 'Secret' }, null);
  assert.equal(store.get('design:shared-slot')?.label, 'Alice Draft', 'cross-scope save refuses to overwrite another account slot');
  assert.equal(store.get('design:shared-slot')?.accountScope, accountScopeKey(alice));

  // 3. Mid-save account switch race: Alice starts saving a new slot, switches to Bob before async db work resolves -> stale save aborts.
  setAccountScope(alice);
  holdGet = true;
  const inflight = state.save('design:race-slot', { __toolId: 'design', __label: 'In-flight Alice' }, 'data:image/png;base64,UkFDRQ==');
  await new Promise((r) => setTimeout(r, 10));
  setAccountScope(bob);
  holdGet = false;
  releaseGet();
  await inflight;
  assert.equal(store.has('design:race-slot'), false, 'save aborted when account scope changed mid-save');

  // 4. Fail-closed ownership check: unreadable ownership lookup aborts save rather than assuming empty.
  setAccountScope(bob);
  const failingDb: StateDb = {
    async put(_store, record) { store.set(record.slot, record); },
    async get() { throw new Error('idb read failed'); },
    async getAll() { return []; },
    async delete() {},
  };
  await createStateAPI(failingDb).save('design:shared-slot', { __toolId: 'design', __label: 'Should Not Overwrite' }, null);
  assert.equal(store.get('design:shared-slot')?.label, 'Alice Draft', 'failed ownership read fails closed');

  // 5. Write-time atomic check: if another scope claims the slot between makeRecord's initial read and write(), write() aborts.
  setAccountScope(bob);
  let gets = 0;
  const racingDb: StateDb = {
    async put(_store, record) { store.set(record.slot, record); },
    async get(storeName, key) {
      if (storeName !== 'state') return undefined;
      gets += 1;
      // First read sees empty; before write() re-verifies ownership, Alice has claimed the slot.
      if (gets === 1) return undefined;
      return { slot: key, toolId: 'design', toolVersion: '1.0.0', label: 'Alice Concurrent', data: {}, thumb: null, updatedAt: '2026-12-20T00:00:00Z', accountScope: accountScopeKey(alice) };
    },
    async getAll() { return [...store.values()]; },
    async delete() {},
  };
  await createStateAPI(racingDb).save('design:concurrent-slot', { __toolId: 'design', __label: 'Bob Concurrent' }, null);
  assert.equal(store.has('design:concurrent-slot'), false, 'write-time ownership re-check blocks concurrent cross-scope overwrite');
});

test('returning visitor Resume, tiles, and History enforce strict account/org scope isolation including post-sign-out legacy refusal', async () => {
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
      slot: 'design:legacy-unstamped',
      toolId: 'design',
      label: 'Pre-migration Legacy Entry',
      thumb: 'data:image/png;base64,TEVHQUNZ',
      updatedAt: '2026-12-18T12:00:00Z',
    },
    {
      slot: 'design:local-poster',
      toolId: 'design',
      label: 'Local Poster',
      thumb: 'data:image/png;base64,TE9DQUw=',
      updatedAt: '2026-12-17T12:00:00Z',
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

  // Member Alice sees ONLY Alice's entries across Resume, tiles, and History.
  setAccountScope(aliceScope);
  assert.deepEqual(filterAuthorisedSessions(savedEntries).map((e) => e.slot), ['design:alice-secret']);
  assert.equal(resolveResumePiece(baseArgs)?.slot, 'design:alice-secret');
  const aliceHtml = renderResumeMarkup(baseArgs);
  assert.match(aliceHtml, />Resume</);
  assert.match(aliceHtml, />Browse</);
  assert.match(aliceHtml, /resume-card-icon/, 'renders icon fallback alongside thumbnail for hidePreviews');
  assert.doesNotMatch(aliceHtml, /Bob Event QR|Local Poster|Pre-migration Legacy/);

  // Switch to Member Bob: Alice's secret piece and thumbnail NEVER leak.
  setAccountScope(bobScope);
  assert.deepEqual(filterAuthorisedSessions(savedEntries).map((e) => e.slot), ['qr-code:bob-event']);
  const bobHtml = renderResumeMarkup(baseArgs);
  assert.doesNotMatch(bobHtml, /Alice Confidential|QUxJQ0U=/);
  assert.match(bobHtml, /Bob Event QR/);

  // Sign out to local: member rows AND legacy unstamped rows are BOTH refused; only explicit local row appears.
  setAccountScope(null);
  assert.deepEqual(filterAuthorisedSessions(savedEntries).map((e) => e.slot), ['design:local-poster']);
  const localHtml = renderResumeMarkup(baseArgs);
  assert.doesNotMatch(localHtml, /Alice Confidential|Bob Event QR|Pre-migration Legacy|QUxJQ0U=|Qk9C|TEVHQUNZ/);
  assert.match(localHtml, /Local Poster/);

  // Open History/Recents dialog as Alice: filters out Bob/local rows AND closes immediately on account switch!
  setAccountScope(aliceScope);
  await openSavedSessionsDialog(savedEntries, (id) => id);
  const openHistory = document.querySelector<HTMLDialogElement>('dialog[data-history-dialog]');
  assert.ok(openHistory, 'History/Recents dialog opened for Alice');
  assert.match(openHistory.innerHTML, /design%3Aalice-secret|design/);
  assert.doesNotMatch(openHistory.innerHTML, /bob-event|local-poster|legacy-unstamped/);

  // Switching to Bob closes the already-open History dialog immediately so Alice's rows cannot linger.
  setAccountScope(bobScope);
  assert.equal(document.querySelector('dialog[data-history-dialog][open]'), null, 'open History dialog closes immediately on account switch');

  // Invited guest: NEVER sees any session in Resume, tiles, or History.
  setAccountScope({ kind: 'guest', instance: 'https://work.example', guestId: 'guest-99' });
  assert.deepEqual(filterAuthorisedSessions(savedEntries), []);
  assert.equal(resolveResumePiece(baseArgs), null);
  assert.equal(renderResumeMarkup(baseArgs), '');

  // Verify gallery.css hides .resume-card-thumb and reveals .resume-card-icon under data-a11y-previews="hidden".
  const galleryCss = readFileSync(new URL('../styles/parts/gallery.css', import.meta.url), 'utf8');
  assert.match(galleryCss, /html\[data-a11y-previews="hidden"\]\s+\.resume-card-thumb\s*\{\s*display:\s*none;/);
  assert.match(galleryCss, /html\[data-a11y-previews="hidden"\]\s+\.resume-card-thumb\s*\+\s*\.resume-card-icon\s*\{\s*display:\s*inline-flex;/);
});

test('policy & precedence compliance: invited guest, managed Work custom welcome notice (never bypassed by saved work), blank starter, direct utility link, and returning expert', async () => {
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

  // 2. Managed Work custom welcome policy is honoured EVEN when the returning visitor has saved work!
  setOrgFirstExperience({ welcome: { mode: 'custom', title: 'Summit brand update', body: 'Use the 2027 palette.' } });
  placeGalleryWelcome(galleryRoot, demoHost, { hasAuthorisedWork: true });
  assert.ok(document.querySelector('.org-welcome-card'), 'custom Work notice mounts even when returning visitor has saved work');
  closeOrgWelcomeCard(false, false);
  const customStep = await galleryWelcomeStep(demoHost, () => true, false, { hasAuthorisedWork: true, root: () => galleryRoot });
  assert.equal(customStep?.unbranded, true);
  assert.ok(document.querySelector('.org-welcome-card'), 'galleryWelcomeStep never bypasses managed custom welcome notice');
  closeOrgWelcomeCard(false, false);

  // 3. Managed Work policy mode === 'none' suppresses welcome; custom firstPiece honoured.
  setOrgFirstExperience({ welcome: { mode: 'none' }, firstPiece: { mode: 'custom', toolId: 'qr-code' } });
  assert.deepEqual(await galleryWelcomeStep(demoHost, () => true, false, { root: () => galleryRoot }), { unbranded: false });
  assert.match(renderFirstMinuteMarkup({
    savedCount: 0, userTemplateCount: 0, tools: TOOLS, hiddenTools: new Set(), capabilities: undefined, programmeMember: false,
  }), /data-first-minute="qr-code"/);
  setOrgFirstExperience(null);

  // 4. Direct utility link (#/u) or deep-linked tool dialog: welcome and Resume both stand aside.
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

  // 5. Blank starter receives blank welcome step when policy permits.
  localStorage.clear();
  const blankStep = await galleryWelcomeStep(blankHost, () => true, false, { root: () => galleryRoot });
  assert.equal(blankStep?.unbranded, true);
  assert.ok(document.querySelector('.welcome-hero'));
  closeWelcomeHero();

  // 6. Returning expert: hasAuthorisedWork suppresses generic first-visit welcome; launcher personal order & shortcuts stay intact.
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
