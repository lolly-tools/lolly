// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import {
  createLinkedStory,
  isCalendarAdaptation,
  isPhoneStoryAdaptation,
  isPrintAdaptation,
  setDestinationOverride,
} from '../../../../engine/src/medium-adaptation.ts';
import { creativeHistory } from '../lib/creative-history.ts';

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
  extractStoryFromToolSession,
  linkedStoryHistoryEdges,
  listLinkedStories,
  reopenLinkedStoryOffline,
  saveLinkedStory,
} = await import('../lib/medium-adaptation-store.ts');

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

test('Make another -> A different use for this piece opens visual destination picker and carries Plan 426 protections', async () => {
  const { host } = createMemoryHost();
  const root = document.createElement('section');
  const anchor = document.createElement('p');
  root.append(anchor);
  document.body.append(root);

  const manifest = { id: 'design', name: 'Event Poster', version: '2.0.0' };
  const model = [
    {
      id: 'boxes',
      value: [
        {
          id: 'b-title',
          kind: 'text',
          name: 'Headline',
          text: 'Community Open Day',
          keepConstraints: {
            version: 1,
            items: [{
              id: 'req-words-1',
              objectId: 'b-title',
              kind: 'words',
              tier: 'required',
              expected: { text: 'Community Open Day' },
              authority: { source: 'Brand policy', sourceKind: 'brand-policy', whoMayChange: 'Brand owner', ruleId: 'bp-1' },
            }],
          },
        },
        { id: 'b-venue', kind: 'text', name: 'Venue', text: 'Hall B, Berlin' },
        { id: 'b-credit', kind: 'text', name: 'Photo credit', text: 'Photo: Lin' },
      ],
    },
  ];

  let openedDialog: ReturnType<typeof openMediumAdaptationDialog> | null = null;
  afterExport(root, anchor, () => {}, () => {
    openedDialog = openMediumAdaptationDialog({ host, manifest, model });
  });

  root.dispatchEvent(new window.CustomEvent('lolly:export-delivered', {
    detail: { state: 'saved', ok: true, cancelled: false },
  }));

  const buttons = Array.from(root.querySelectorAll('button'));
  const adaptBtn = buttons.find((b) => b.textContent === 'A different use for this piece');
  assert.ok(adaptBtn, 'Make another exposes A different use for this piece');
  adaptBtn.click();

  assert.ok(openedDialog, 'dialog opened');
  const dialog = (openedDialog as ReturnType<typeof openMediumAdaptationDialog>).dialog;
  assert.equal(dialog.open, true);

  // Visual picker shows all 3 core interpretations
  assert.ok(dialog.querySelector('[data-medium="print"]'));
  assert.ok(dialog.querySelector('[data-medium="phone-story"]'));
  assert.ok(dialog.querySelector('[data-medium="calendar"]'));

  // Missing-data prompts appear ONLY on Calendar (timezone/start), NOT Print or Phone story
  assert.equal(dialog.querySelector('[data-medium="print"] [data-missing-prompts]'), null);
  assert.equal(dialog.querySelector('[data-medium="phone-story"] [data-missing-prompts]'), null);
  const calPrompts = dialog.querySelector('[data-medium="calendar"] [data-missing-prompts]');
  assert.ok(calPrompts, 'Calendar prompts for missing start time and timezone');

  // Plan 426 protected policy badge appears on protected Headline
  assert.ok(dialog.querySelector('[data-protected-badge="title"]'));

  (openedDialog as ReturnType<typeof openMediumAdaptationDialog>).close();
  root.remove();
});

test('override badges, precise change-impact review, Work 88/89 delivery decisions, detach/relink diff, and offline semantic reopen', async () => {
  const { host, downloads } = createMemoryHost();
  const container = document.createElement('div');
  document.body.append(container);

  let story = createLinkedStory({
    eventId: 'berlin-event',
    title: 'Autumn Craft Fair',
    caption: 'Original event description for all channels.',
    venue: 'Hall A, Berlin',
    zonedDates: {
      start: '2026-10-25T02:30',
      end: '2026-10-25T05:00',
      timeZone: 'Europe/Berlin',
    },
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

  const handle = mountMediumAdaptation(container, { host, story });

  // Override badge is visible beside the affected caption field on phone-story
  const phoneCard = container.querySelector('[data-dest-id="phone-story"]')!;
  assert.ok(phoneCard.querySelector('[data-override-badge="caption"]'), 'override badge shown beside overridden field');

  // Download ICS from Calendar invitation uses host.export.download
  const icsBtn = container.querySelector<HTMLButtonElement>('[data-action="download-ics"]')!;
  assert.ok(icsBtn);
  icsBtn.click();
  await new Promise((r) => setImmediate(r));
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0]!.filename, 'berlin-event.ics');
  assert.match(downloads[0]!.text, /DTSTART;TZID=Europe\/Berlin:20261025T023000/);

  // 1) Draft a venue-only change -> inspect change-impact review
  const impact = handle.setDraftPatch({ venue: 'Hall D, Berlin' });
  assert.deepEqual(impact.changedFields, ['venue']);
  const review = container.querySelector('[data-impact-review]')!;
  assert.ok(review, 'change impact review panel is rendered');
  assert.ok(review.querySelector('[data-impact-dest="print-piece"][data-impact-status="invalidated"]'));
  assert.ok(review.querySelector('[data-impact-dest="phone-story"][data-impact-status="invalidated"]'));
  assert.ok(review.querySelector('[data-impact-dest="calendar-invite"][data-impact-status="requires-delivery-decision"]'));

  // Choose explicit Work 89 decision for published Calendar: queue-new-revision
  const decisionSelect = review.querySelector<HTMLSelectElement>('[data-delivery-decision="calendar-invite"]')!;
  assert.ok(decisionSelect);
  decisionSelect.value = 'queue-new-revision';
  decisionSelect.dispatchEvent(new window.Event('change'));

  // Apply changes
  container.querySelector<HTMLButtonElement>('[data-action="apply-impact"]')!.click();
  const afterVenue = handle.getStory();
  const printAfter = afterVenue.destinations.find((d) => d.id === 'print-piece')!;
  const phoneAfter = afterVenue.destinations.find((d) => d.id === 'phone-story')!;
  const calAfter = afterVenue.destinations.find((d) => d.id === 'calendar-invite')!;

  assert.ok(isPrintAdaptation(printAfter.adaptation));
  assert.equal(printAfter.adaptation.fields.venue, 'Hall D, Berlin');
  assert.ok(isPhoneStoryAdaptation(phoneAfter.adaptation));
  assert.equal(phoneAfter.adaptation.fields.venue, 'Hall D, Berlin');
  assert.equal(phoneAfter.adaptation.fields.caption, 'Custom phone story caption!');
  // Published calendar was NOT mutated silently; it queued a revision instead
  assert.ok(isCalendarAdaptation(calAfter.adaptation));
  assert.equal(calAfter.adaptation.icsFields?.location, 'Hall A, Berlin');
  assert.equal(calAfter.delivery.pendingDecision, 'queue-new-revision');
  assert.equal(calAfter.delivery.queuedRevisionId, 'calendar-invite-rev-2');

  // 2) Detach print-piece, change photo credit, confirm detached copy stays unchanged
  container.querySelector<HTMLButtonElement>('[data-action="detach"][data-dest="print-piece"]')!.click();
  assert.equal(handle.getStory().destinations.find((d) => d.id === 'print-piece')?.mode, 'copy');

  handle.setDraftPatch({ credit: 'Photo: Grace' });
  handle.applyDraft();

  const printStillOld = handle.getStory().destinations.find((d) => d.id === 'print-piece')!;
  assert.ok(isPrintAdaptation(printStillOld.adaptation));
  assert.equal(printStillOld.adaptation.fields.credit, 'Photo: Ada');

  // 3) Relink with visible diff
  container.querySelector<HTMLButtonElement>('[data-action="start-relink"][data-dest="print-piece"]')!.click();
  const relinkDiffBox = container.querySelector('[data-relink-diff="print-piece"]')!;
  assert.ok(relinkDiffBox, 'relink diff UI is visible');
  assert.match(relinkDiffBox.textContent ?? '', /Photo: Ada/);
  assert.match(relinkDiffBox.textContent ?? '', /Photo: Grace/);

  relinkDiffBox.querySelector<HTMLButtonElement>('[data-action="confirm-relink"]')!.click();
  const printRelinked = handle.getStory().destinations.find((d) => d.id === 'print-piece')!;
  assert.equal(printRelinked.mode, 'linked');
  assert.ok(isPrintAdaptation(printRelinked.adaptation));
  assert.equal(printRelinked.adaptation.fields.credit, 'Photo: Grace');

  // 4) Offline save and reopen with semantic comparison
  await saveLinkedStory(host.state, handle.getStory());
  const listed = await listLinkedStories(host.state);
  assert.equal(listed.length, 1);
  assert.equal(listed[0]!.eventId, 'berlin-event');

  const reopened = await reopenLinkedStoryOffline(host.state, 'berlin-event', handle.getStory());
  assert.ok(reopened.story);
  assert.equal(reopened.comparison?.equivalent, true);

  // 5) Plan 431 creativeHistory lineage integration
  const edges = linkedStoryHistoryEdges(reopened.story!, { at: 1734667200000, actorName: 'Maker' });
  const history = creativeHistory(edges, () => ({ actor: true, destination: true }));
  const proj = history.project('event:berlin-event');
  assert.equal(proj.total, 4);
  const derived = history.derived({ project: 'event:berlin-event', revision: 'design@r3' });
  assert.ok(derived.length >= 1, 'Plan 431 creativeHistory resolves derived pieces from source revision');

  handle.destroy();
  container.remove();
});

test('extractStoryFromToolSession handles missing fields gracefully and populates language/direction', () => {
  const story = extractStoryFromToolSession(
    { id: 'announcement', name: 'Arabic Announcement', version: '1.2.0' },
    [
      { id: 'headline', value: 'معرض التصميم المفتوح' },
      { id: 'language', value: 'ar' },
      { id: 'venue', value: 'القاعة الرئيسية' },
    ],
  );
  assert.equal(story.source.language, 'ar');
  assert.equal(story.source.direction, 'rtl');
  const phone = story.destinations.find((d) => d.medium === 'phone-story')!;
  assert.ok(isPhoneStoryAdaptation(phone.adaptation));
  assert.equal(phone.adaptation.direction, 'rtl');
  assert.equal(phone.adaptation.textAlign, 'right');
});
