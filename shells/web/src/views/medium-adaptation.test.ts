// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import {
  createLinkedStory,
  isCalendarAdaptation,
  isSlidesAdaptation,
  isStructuredDataAdaptation,
  isWebAdaptation,
  setDestinationOverride,
} from '../../../../engine/src/medium-adaptation.ts';
import { creativeHistory } from '../lib/creative-history.ts';
import { applyBatchSeedToRow, consumeBatchSeed } from '../pro/batch-seed.ts';
import { _setToolIndexCacheForTests, clearToolIndexCache, writeFullToolIndexJson } from '../catalog/tool-index-cache.ts';

registerHooks({
  load(url: string, ctx: unknown, next: (u: string, c: unknown) => unknown) {
    if (url.endsWith('.css')) return { format: 'module', shortCircuit: true, source: 'export default {};' };
    return next(url, ctx);
  },
} as Parameters<typeof registerHooks>[0]);

const dom = new JSDOM('<!DOCTYPE html><body><main></main></body>', { url: 'https://lolly.tools/' });
const { window } = dom;
const { document } = window;
Object.assign(globalThis, {
  window,
  document,
  location: window.location,
  sessionStorage: window.sessionStorage,
  HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement,
  HTMLSelectElement: window.HTMLSelectElement,
  HTMLTextAreaElement: window.HTMLTextAreaElement,
  HTMLButtonElement: window.HTMLButtonElement,
  HTMLDialogElement: window.HTMLDialogElement,
  Element: window.Element,
  Node: window.Node,
  Event: window.Event,
  CustomEvent: window.CustomEvent,
  requestAnimationFrame: (cb: FrameRequestCallback) => { cb(0); return 0; },
});
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () { this.open = false; };

const { mountMediumAdaptation, openMediumAdaptationDialog } = await import('./medium-adaptation.ts');
const { afterExport } = await import('../components/make-another.ts');
const {
  bindRuntimeEventIdToSlot,
  extractStoryFromToolSession,
  linkedStoryHistoryEdges,
  listLinkedStories,
  loadLinkedStory,
  openOrCreateStoryForSession,
  reopenLinkedStoryOffline,
  saveLinkedStory,
  stashAdaptedDestinationBatchSeed,
} = await import('../lib/medium-adaptation-store.ts');

const DESIGN_MANIFEST = JSON.parse(
  readFileSync(new URL('../../../../community/design/tool.json', import.meta.url), 'utf8'),
) as ToolManifest;

function createMemoryHost() {
  const store = new Map<string, unknown>();
  const downloads: Array<{ filename: string; text: string }> = [];
  const host: Pick<HostV1, 'state' | 'export'> = {
    state: {
      load: async (key: string) => (store.has(key) ? structuredClone(store.get(key)) : null) as never,
      save: async (key: string, data: unknown) => { store.set(key, structuredClone(data)); },
      delete: async (key: string) => { store.delete(key); },
      list: async () => [],
    } as HostV1['state'],
    export: {
      download: (blob: Blob, filename: string) => {
        void blob.text().then((text) => { downloads.push({ filename, text }); });
      },
    } as HostV1['export'],
  };
  return { host, store, downloads };
}

test('C1: close and reopen preserves saved overrides, detached copies, and durable event identity across renames and identical/non-ASCII titles', async () => {
  const { host } = createMemoryHost();
  const runtimeA = {};
  const modelV1 = [
    {
      id: 'boxes',
      value: [
        { id: 'b1', kind: 'text', name: 'Headline', text: 'معرض التصميم' },
        { id: 'b2', kind: 'text', name: 'Venue', text: 'Hall A' },
      ],
    },
  ];

  // 1) Open dialog first time -> edit phone caption & detach print piece -> close
  const first = await openMediumAdaptationDialog({
    host,
    manifest: DESIGN_MANIFEST,
    model: modelV1,
    sessionKey: 'slot-poster-1',
    runtimeToken: runtimeA,
  });
  await first.handle.flushPersistence();
  const originalEventId = first.handle.getStory().source.eventId;

  // Edit phone caption override via DOM
  const phoneCard = first.dialog.querySelector('[data-dest-id="phone-story"]')!;
  const captionInput = phoneCard.querySelector<HTMLInputElement>('[data-dest-field="caption"]')!;
  captionInput.value = 'Custom saved phone caption';
  captionInput.dispatchEvent(new window.Event('change'));

  // Detach print piece
  first.dialog.querySelector<HTMLButtonElement>('[data-action="detach"][data-dest="print-piece"]')!.click();
  await first.handle.flushPersistence();
  first.close();

  // 2) Reopen from the SAME poster session AFTER renaming headline in Design -> prior work MUST survive!
  const modelRenamed = [
    {
      id: 'boxes',
      value: [
        { id: 'b1', kind: 'text', name: 'Headline', text: 'معرض التصميم - النسخة الثانية' },
        { id: 'b2', kind: 'text', name: 'Venue', text: 'Hall A' },
      ],
    },
  ];
  const reopened = await openMediumAdaptationDialog({
    host,
    manifest: DESIGN_MANIFEST,
    model: modelRenamed,
    sessionKey: 'slot-poster-1',
    runtimeToken: runtimeA,
  });

  const restored = reopened.handle.getStory();
  assert.equal(restored.source.eventId, originalEventId, 'durable eventId survives rename');
  assert.equal(restored.destinations.find((d) => d.id === 'print-piece')?.mode, 'copy', 'detached print copy survived reopen');
  assert.equal(
    restored.destinations.find((d) => d.id === 'phone-story')?.overrides.caption?.value,
    'Custom saved phone caption',
    'phone caption override survived reopen',
  );
  // Incoming poster rename is surfaced in Change-impact review rather than clobbering saved work!
  assert.ok(reopened.dialog.querySelector('[data-impact-review]'), 'poster edits reconcile via Change-impact review');
  reopened.close();

  // 3) Collision check: two distinct sessions with identical Arabic titles get distinct event IDs!
  const otherA = await openOrCreateStoryForSession(host.state, DESIGN_MANIFEST, modelV1, { sessionKey: 'slot-arabic-1' });
  const otherB = await openOrCreateStoryForSession(host.state, DESIGN_MANIFEST, modelV1, { sessionKey: 'slot-arabic-2' });
  assert.notEqual(otherA.story.source.eventId, otherB.story.source.eventId, 'identical non-ASCII titles never collide');
});

test('M7, H5, H7, M8: real Design manifest ignores background color for photos, separates subtitle from title, reads textDocument and inherited rules, and preserves modal chrome', async () => {
  const { host } = createMemoryHost();
  const realModel = [
    { id: 'background', value: '#ffffff' },
    {
      id: 'textDocument',
      value: {
        stories: [
          { id: 'story-sub', source: 'Composed subtitle from textDocument', frameIds: ['box-sub'] },
        ],
      },
    },
    {
      id: 'boxes',
      value: [
        { id: 'box-title', kind: 'text', name: 'Headline', text: 'Real Poster Title' },
        { id: 'box-sub', kind: 'text', name: 'Subtitle', textStory: 'story-sub', text: '' },
        { id: 'box-photo', kind: 'image', name: 'Hero photo', image: { id: 'assets/real-hero' } },
      ],
    },
  ];

  const inheritedRequired = [
    {
      id: 'org-title-lock',
      objectId: 'box-title',
      kind: 'words',
      tier: 'required' as const,
      expected: { text: 'Real Poster Title' },
      authority: { source: 'Org policy', sourceKind: 'brand-policy', whoMayChange: 'Brand admin', ruleId: 'org-1' },
    },
  ];

  const story = extractStoryFromToolSession(DESIGN_MANIFEST, realModel, { inheritedRequired });
  assert.equal(story.source.title, 'Real Poster Title');
  assert.equal(story.source.subtitle, 'Composed subtitle from textDocument', 'subtitle matched before title and read textDocument');
  assert.equal(story.source.photo?.assetId, 'assets/real-hero', 'real image box extracted instead of #ffffff background color');
  assert.equal(story.destinations.find((d) => d.id === 'print-piece')?.templateVersion, DESIGN_MANIFEST.version);
  assert.ok(story.source.protections?.some((p) => p.field === 'title' && p.tier === 'required'));

  // M8: Verify modal mounts into dedicated inner container without wiping modal-owned siblings (float cluster)
  const opened = await openMediumAdaptationDialog({
    host,
    manifest: DESIGN_MANIFEST,
    model: realModel,
    inheritedRequired,
  });
  const floatSentinel = document.createElement('div');
  floatSentinel.dataset.floatClusterSentinel = 'alive';
  opened.dialog.append(floatSentinel);

  // Trigger a re-render by staging a draft change -> float sentinel on modal.el must stay connected!
  opened.handle.setDraftPatch({ venue: 'New Hall' });
  assert.equal(opened.dialog.querySelector('[data-float-cluster-sentinel="alive"]'), floatSentinel, 'modal-owned children survive re-renders');
  opened.close();
});

test('Make another -> A different use for this piece, M4 detached missing-data prompt, H4 SVG proofs + Batch seed transfer, H8 offline proposals, L2 eviction, and Plan 431 lineage', async () => {
  const { host, store, downloads } = createMemoryHost();
  const root = document.createElement('section');
  const anchor = document.createElement('p');
  root.append(anchor);
  document.body.append(root);

  let openedPromise: ReturnType<typeof openMediumAdaptationDialog> | null = null;
  afterExport(root, anchor, () => {}, () => {
    openedPromise = openMediumAdaptationDialog({
      host,
      manifest: DESIGN_MANIFEST,
      model: [{ id: 'boxes', value: [{ id: 'b1', kind: 'text', name: 'Headline', text: 'Autumn Craft Fair' }] }],
    });
  });

  root.dispatchEvent(new window.CustomEvent('lolly:export-delivered', {
    detail: { state: 'saved', ok: true, cancelled: false },
  }));
  const adaptBtn = Array.from(root.querySelectorAll('button')).find((b) => b.textContent === 'A different use for this piece');
  assert.ok(adaptBtn);
  adaptBtn.click();
  const opened = await openedPromise!;
  assert.equal(opened.dialog.open, true);

  // M4: Detach Calendar before supplying start date, then fill start-date prompt -> updates ONLY detached calendar!
  opened.dialog.querySelector<HTMLButtonElement>('[data-action="detach"][data-dest="calendar-invite"]')!.click();
  const calStartPrompt = opened.dialog.querySelector<HTMLInputElement>('[data-dest-id="calendar-invite"] [data-missing-field="zonedDates.start"]')!;
  calStartPrompt.value = '2026-10-25T10:00';
  calStartPrompt.dispatchEvent(new window.Event('change'));
  assert.equal(opened.handle.getStory().source.zonedDates, undefined, 'detached calendar prompt never mutates shared source');
  assert.equal(
    opened.handle.getStory().destinations.find((d) => d.id === 'calendar-invite')?.overrides['zonedDates.start']?.value,
    '2026-10-25T10:00',
  );
  opened.close();
  root.remove();

  // H4 & H8: Full workspace test for SVG proof download, adapted Batch seed, offline Work proposal, and Plan 431 lineage
  const container = document.createElement('div');
  document.body.append(container);
  let story = createLinkedStory({
    eventId: 'berlin-event',
    title: 'Autumn Craft Fair',
    caption: 'Line one of a longer event description that reflows cleanly across phone story frames for testing.',
    venue: 'Hall A, Berlin',
    zonedDates: { start: '2026-10-25T02:30', end: '2026-10-25T05:00', timeZone: 'Europe/Berlin' },
    url: 'https://lolly.tools/craft-fair',
    credit: 'Photo: Ada',
    language: 'en',
  }, [
    { id: 'print-piece', medium: 'print', label: 'Print piece', mode: 'linked' },
    { id: 'phone-story', medium: 'phone-story', label: 'Phone vertical story', mode: 'linked' },
    {
      id: 'calendar-invite',
      medium: 'calendar',
      label: 'Calendar invitation',
      mode: 'linked',
      delivery: { status: 'published', publishedAt: '2026-10-01T10:00:00Z', publishedUrl: 'https://lolly.tools/craft.ics' },
    },
  ]);
  story = setDestinationOverride(story, 'phone-story', 'caption', 'Custom phone story caption!');

  let receivedBatchHash: string | undefined;
  const handle = mountMediumAdaptation(container, {
    host,
    story,
    onOpenBatch: (hash) => { receivedBatchHash = hash; },
  });
  await handle.flushPersistence();

  // Status bar reflects real saved state (L2)
  assert.equal(container.querySelector('[role="status"]')?.getAttribute('data-persist-state'), 'saved');

  // H4: Download print proof SVG + stash adapted print piece into Batch seed!
  container.querySelector<HTMLButtonElement>('[data-action="download-print-proof"]')!.click();
  await new Promise((r) => setImmediate(r));
  assert.ok(downloads.some((d) => d.filename.endsWith('-proof.svg') && d.text.includes('<svg')));

  const printDest = handle.getStory().destinations.find((d) => d.id === 'print-piece')!;
  const hash = stashAdaptedDestinationBatchSeed(printDest, window.sessionStorage);
  assert.equal(hash, '#/pro?tool=design&seed=1');
  const consumed = consumeBatchSeed('design', { storage: window.sessionStorage, hash: hash! });
  assert.ok(consumed && consumed.unit === 'mm' && consumed.dpi === 300 && Array.isArray(consumed.values.boxes));

  // Click Send to Batch on phone-story -> passes adapted hash
  container.querySelector<HTMLButtonElement>('[data-action="send-dest-batch"][data-dest="phone-story"]')!.click();
  assert.equal(receivedBatchHash, '#/pro?tool=design&seed=1');

  // H8: Venue change on published Calendar records an honest offline proposal (NO fabricated server queuedRevisionId!)
  handle.setDraftPatch({ venue: 'Hall D, Berlin' });
  await handle.applyDraft({ 'calendar-invite': 'queue-new-revision' });
  const calAfter = handle.getStory().destinations.find((d) => d.id === 'calendar-invite')!;
  assert.ok(isCalendarAdaptation(calAfter.adaptation));
  assert.equal(calAfter.adaptation.icsFields?.location, 'Hall A, Berlin');
  assert.equal(calAfter.delivery.queuedRevisionId, undefined, 'offline proposal never fabricates a server queue ID');
  assert.equal(calAfter.delivery.decisionSyncState, 'local-proposal');
  assert.ok((calAfter.delivery.candidateRevisions ?? []).length === 1);
  assert.ok(container.querySelector('[data-candidate-revisions="calendar-invite"]'));

  // Offline reopen & Plan 431 lineage
  await handle.flushPersistence();
  const reopened = await reopenLinkedStoryOffline(host.state, 'berlin-event', handle.getStory());
  assert.equal(reopened.comparison?.equivalent, true);

  const edges = linkedStoryHistoryEdges(reopened.story!, { at: 1734667200000, actorName: 'Maker' });
  const history = creativeHistory(edges, () => ({ actor: true, destination: true }));
  assert.equal(history.project('event:berlin-event').total, 4);

  // L2: Serialized saves + index eviction deletes dropped story records cleanly
  await Promise.all(
    Array.from({ length: 35 }, (_, i) =>
      saveLinkedStory(host.state, createLinkedStory({ eventId: `evict-${i}`, title: `Event ${i}` })),
    ),
  );
  const listed = await listLinkedStories(host.state);
  assert.equal(listed.length, 32, 'index stays bounded at 32 entries');
  assert.equal(await loadLinkedStory(host.state, 'evict-0'), null, 'evicted story record deleted from state store');
  assert.ok(store.size <= 35);

  handle.destroy();
  container.remove();
});

test('R2 regressions: runtime-to-slot continuity, immediate reopen awaits pending save, print Batch seed propagates bleed/marks/profile, and real catalog availability check flags missing design tool', async () => {
  // 1) R2 #4a: Unsaved runtime -> save story -> reopen same runtime with first saved slot -> existed === true!
  let saveGateResolve: (() => void) | null = null;
  const backing = new Map<string, unknown>();
  const delayedState = {
    load: async (key: string) => (backing.has(key) ? structuredClone(backing.get(key)) : null) as never,
    save: async (key: string, data: unknown) => {
      if (saveGateResolve && key.includes(':story:')) {
        await new Promise<void>((r) => {
          const orig = saveGateResolve!;
          saveGateResolve = () => { orig(); r(); };
        });
      }
      backing.set(key, structuredClone(data));
    },
    delete: async (key: string) => { backing.delete(key); },
    list: async () => [],
  } as HostV1['state'];

  const liveRuntime = { runtimeMarker: 1 };
  const model = [{ id: 'boxes', value: [{ id: 'b1', kind: 'text', name: 'Headline', text: 'Draft Poster' }] }];

  const first = await openOrCreateStoryForSession(delayedState, DESIGN_MANIFEST, model, {
    runtimeToken: liveRuntime,
  });
  assert.equal(first.existed, false);
  const editedStory = setDestinationOverride(first.story, 'phone-story', 'caption', 'Edited before first slot save');
  await saveLinkedStory(delayedState, editedStory);

  // Now poster is saved into its first slot ('slot-first-save') and reopened with the same runtimeToken!
  const withSlot = await openOrCreateStoryForSession(delayedState, DESIGN_MANIFEST, model, {
    sessionKey: 'slot-first-save',
    runtimeToken: liveRuntime,
  });
  assert.equal(withSlot.existed, true, 'runtime-to-slot transition preserves existing story');
  assert.equal(withSlot.story.source.eventId, first.story.source.eventId);
  assert.equal(withSlot.story.destinations.find((d) => d.id === 'phone-story')?.overrides.caption?.value, 'Edited before first slot save');

  // 1b) R3 regression (C1): unsaved runtime saves session to first slot, closes, and reopens with a FRESH runtime -> existed === true!
  const unsavedRuntime = { runtimeMarker: 2 };
  const unsavedFirst = await openOrCreateStoryForSession(delayedState, DESIGN_MANIFEST, model, {
    runtimeToken: unsavedRuntime,
  });
  assert.equal(unsavedFirst.existed, false);
  await saveLinkedStory(
    delayedState,
    setDestinationOverride(unsavedFirst.story, 'phone-story', 'caption', 'Persisted before close'),
  );
  // Simulate saving.ts writing the first saved slot before the tool closes
  const boundId = await bindRuntimeEventIdToSlot(delayedState, unsavedRuntime, DESIGN_MANIFEST.id, 'slot-after-close');
  assert.equal(boundId, unsavedFirst.story.source.eventId);

  // Reopen the saved slot in a brand new runtime (fresh object token!)
  const freshRuntime = { runtimeMarker: 3 };
  const reopenedFresh = await openOrCreateStoryForSession(delayedState, DESIGN_MANIFEST, model, {
    sessionKey: 'slot-after-close',
    runtimeToken: freshRuntime,
  });
  assert.equal(reopenedFresh.existed, true, 'fresh runtime opening saved slot finds previously saved story');
  assert.equal(reopenedFresh.story.source.eventId, unsavedFirst.story.source.eventId);
  assert.equal(
    reopenedFresh.story.destinations.find((d) => d.id === 'phone-story')?.overrides.caption?.value,
    'Persisted before close',
  );

  // 2) R2 #4b: Immediate reopen while a write is pending in the write queue awaits the write (never returns stale data!)
  let releasePendingWrite!: () => void;
  const writeHold = new Promise<void>((r) => { releasePendingWrite = r; });
  const slowStore = new Map<string, unknown>();
  const raceState = {
    load: async (key: string) => (slowStore.has(key) ? structuredClone(slowStore.get(key)) : null) as never,
    save: async (key: string, data: unknown) => {
      if (key.includes(':story:') && slowStore.has(key)) await writeHold;
      slowStore.set(key, structuredClone(data));
    },
    delete: async (key: string) => { slowStore.delete(key); },
    list: async () => [],
  } as HostV1['state'];

  const base = createLinkedStory({ eventId: 'race-evt', title: 'Initial Title' });
  await saveLinkedStory(raceState, base);
  const updated = setDestinationOverride(base, 'phone-story', 'caption', 'Fresh in-flight edit');
  const pendingSave = saveLinkedStory(raceState, updated);
  const immediateRead = loadLinkedStory(raceState, 'race-evt');
  releasePendingWrite();
  const [_, loadedAfterRace] = await Promise.all([pendingSave, immediateRead]);
  assert.equal(
    loadedAfterRace?.destinations.find((d) => d.id === 'phone-story')?.overrides.caption?.value,
    'Fresh in-flight edit',
    'immediate reopen awaited pending write and never returned stale values',
  );

  // 3) R2 #5 (H4): Print Batch handoff propagates bleed, crop marks, profile, and strict Design page shape {id, name, order}
  const printStory = createLinkedStory({ eventId: 'print-seed-evt', title: 'Print Event', venue: 'Hall 1' });
  const printDest = printStory.destinations.find((d) => d.id === 'print-piece')!;
  const hash = stashAdaptedDestinationBatchSeed(printDest, window.sessionStorage);
  assert.equal(hash, '#/pro?tool=design&seed=1');
  const seed = consumeBatchSeed('design', { storage: window.sessionStorage, hash: hash! })!;
  assert.equal(seed.bleed, '3mm');
  assert.equal(seed.marks, 'crop,bleed');
  assert.equal(seed.profile, 'fogra39');
  assert.deepEqual(seed.values.pages, [{ id: 'page-1', name: 'A4', order: 0 }]);

  const batchRow: import('../pro/batch-seed.ts').SeedTargetRow = { toolId: 'design', manifest: DESIGN_MANIFEST, values: {} };
  const batchRunState: import('../pro/batch-seed.ts').SeedRunPrintSettings = {};
  assert.equal(applyBatchSeedToRow(batchRow, seed, new Set(), batchRunState), true);
  assert.equal(batchRow.bleed, '3mm');
  assert.equal(batchRow.marks, 'crop,bleed');
  assert.equal(batchRow.profile, 'fogra39');
  assert.equal(batchRunState.bleed, '3mm');
  assert.equal(batchRunState.marks, 'crop,bleed');
  assert.equal(batchRunState.profile, 'fogra39');

  // 4) R2 #6 (H5): Dialog discovers actual catalog tools instead of assuming 'design' is installed
  _setToolIndexCacheForTests(null);
  await clearToolIndexCache();
  await writeFullToolIndexJson(
    JSON.stringify({ tools: [{ id: 'qr-code', name: 'QR Code' }] }),
    { tools: [{ id: 'qr-code', name: 'QR Code' }] } as never,
    { writeSlim: false },
  );
  const { host: catHost } = createMemoryHost();
  const opened = await openMediumAdaptationDialog({
    host: catHost,
    manifest: { id: 'qr-code', name: 'QR Code', version: '1.0.0' },
    model: [{ id: 'title', value: 'QR Event' }],
  });
  const errBox = opened.dialog.querySelector('[data-validation-errors]');
  assert.ok(errBox && /Tool "design" is unavailable/i.test(errBox.textContent ?? ''), 'missing design tool honestly surfaced from real catalog index');
  opened.close();
  await clearToolIndexCache();
});

test('Plan 428 Slice 2 web UI: destination picker toggles Slides, Web, and Structured Data, escapes XSS safely without innerHTML, downloads outputs, and shows spec-required outputs', async () => {
  const { host, downloads } = createMemoryHost();
  const container = document.createElement('div');
  document.body.append(container);

  const story = createLinkedStory({
    eventId: 'ui-s2-evt',
    title: 'Design <script>alert(1)</script> Summit',
    subtitle: 'Widescreen & semantic outputs',
    caption: 'Hands-on session with safe escaping.',
    venue: 'Hall B, Berlin',
    zonedDates: { start: '2026-10-25T02:30', end: '2026-10-25T05:00', timeZone: 'Europe/Berlin' },
    url: 'https://lolly.tools/s2-summit',
    photo: { src: 'https://lolly.tools/s2.jpg', alt: 'Main stage' },
    credit: 'Photo: Ada',
    language: 'en',
  });

  const handle = mountMediumAdaptation(container, { host, story });
  await handle.flushPersistence();

  // Destination picker exposes Slides, Web, and Structured Data pills
  const slidesPill = container.querySelector<HTMLButtonElement>('[data-pick-medium="slides"]')!;
  const webPill = container.querySelector<HTMLButtonElement>('[data-pick-medium="web"]')!;
  const dataPill = container.querySelector<HTMLButtonElement>('[data-pick-medium="data"]')!;
  assert.ok(slidesPill && webPill && dataPill, 'Slice 2 medium pills are present in destination picker');

  // Spec-required physical/spatial/assistive disclosure is shown honestly
  const specBox = container.querySelector('[data-spec-required-outputs]');
  assert.ok(specBox?.querySelector('[data-ref-spec-id="spatial-ar"]'), 'spatial-ar listed as spec-required');
  assert.ok(specBox?.querySelector('[data-ref-spec-id="assistive-braille-tactile"]'), 'braille listed as spec-required');

  // Add Slides, Web, and Structured Data via picker
  slidesPill.click();
  webPill.click();
  dataPill.click();
  await handle.flushPersistence();

  const updated = handle.getStory();
  const slidesDest = updated.destinations.find((d) => d.medium === 'slides')!;
  const webDest = updated.destinations.find((d) => d.medium === 'web')!;
  const dataDest = updated.destinations.find((d) => d.medium === 'data')!;
  assert.ok(isSlidesAdaptation(slidesDest.adaptation));
  assert.ok(isWebAdaptation(webDest.adaptation));
  assert.ok(isStructuredDataAdaptation(dataDest.adaptation));

  // Zero <script> elements injected into the DOM by the Web card or JSON-LD previews!
  assert.equal(container.querySelectorAll('script').length, 0, 'no script elements injected into preview DOM');

  // Navigate slide deck and download slide SVG, web HTML, JSON-LD, and interchange JSON
  container.querySelector<HTMLButtonElement>(`[data-action="slides-next-slide"][data-dest="${slidesDest.id}"]`)!.click();
  container.querySelector<HTMLButtonElement>(`[data-action="download-slide-svg"][data-dest="${slidesDest.id}"]`)!.click();
  container.querySelector<HTMLButtonElement>(`[data-action="download-web-html"][data-dest="${webDest.id}"]`)!.click();
  container.querySelector<HTMLButtonElement>(`[data-action="download-jsonld"][data-dest="${dataDest.id}"]`)!.click();
  container.querySelector<HTMLButtonElement>(`[data-action="download-interchange-json"][data-dest="${dataDest.id}"]`)!.click();
  await new Promise((r) => setImmediate(r));

  assert.ok(downloads.some((d) => d.filename.endsWith('-slide-2.svg') && d.text.includes('<svg')));
  assert.ok(downloads.some((d) => d.filename.endsWith('.html') && d.text.includes('&lt;script&gt;')));
  assert.ok(downloads.some((d) => d.filename.endsWith('.jsonld') && d.text.includes('https://schema.org')));
  assert.ok(downloads.some((d) => d.filename.endsWith('-interchange.json') && d.text.includes('lolly/event-interchange-v1')));

  // Offline reopen preserves all 6 destinations semantically + Plan 431 lineage includes all new mediums
  const reopened = await reopenLinkedStoryOffline(host.state, 'ui-s2-evt', handle.getStory());
  assert.equal(reopened.comparison?.equivalent, true);
  const edges = linkedStoryHistoryEdges(reopened.story!);
  assert.equal(edges.length, 7);

  // 4:3 slides preview respects 4 / 3 aspect ratio instead of forcing 16 / 9
  const story43 = createLinkedStory({ eventId: 'ui-43', title: '4:3 Deck' }, [
    { id: 'slides-43', medium: 'slides', options: { aspectRatio: '4:3', width: 800 } },
  ]);
  const c43 = document.createElement('div');
  document.body.append(c43);
  const h43 = mountMediumAdaptation(c43, { host, story: story43 });
  const frame43 = c43.querySelector<HTMLElement>('.ma-slide-frame')!;
  assert.equal(frame43.style.aspectRatio, '4 / 3');
  h43.destroy();
  c43.remove();

  handle.destroy();
  container.remove();
});
