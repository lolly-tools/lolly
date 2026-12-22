// SPDX-License-Identifier: MPL-2.0
/**
 * Unit and DOM integration tests for `/pro` Content Calendar & Social Media
 * Coordinator (`pro/social-calendar.ts`, `pro/factory-lenses.ts`, `pro/io.ts`).
 *
 * Run:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/pro/social-calendar.test.ts
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import {
  _resetCampaignCalendarForTests,
  registerCampaignCalendarProvider,
  type PatchWorkSlotInput,
  type SyncCalendarRequest,
} from '../lib/campaign-calendar.ts';
import { registerSendTarget, unregisterSendTarget, type SendPayload } from '../lib/send-target.ts';
import { batchChrome } from './chrome.ts';
import {
  buildCalendarGroups,
  extractRowMeta,
  mountFactoryLenses,
  type LensRowShape,
} from './factory-lenses.ts';
import { batchToCsv, csvToBatch, type IoRow } from './io.ts';
import { SOCIAL_SCHEDULE_KEYS, SOCIAL_SCHEDULE_KEY_SET } from './model.ts';
import {
  applyDropDateToPublishAt,
  buildChannelSwimlanes,
  buildMonthBuckets,
  buildWeekBuckets,
} from './social-calendar.ts';

const POSTER_MANIFEST = {
  id: 'poster',
  name: 'Poster',
  inputs: [
    { id: 'headline', type: 'text', label: 'Headline' },
    { id: 'subtitle', type: 'text', label: 'Subtitle' },
  ],
  render: { width: 1200, height: 628, formats: ['png', 'svg'] },
} as unknown as ToolManifest;

function makeCalendarRows(): LensRowShape[] {
  return [
    {
      uid: 'r1',
      toolId: 'poster',
      manifest: POSTER_MANIFEST,
      format: 'png',
      outWidth: 1200,
      outHeight: 628,
      unit: 'px',
      filename: 'launch-linkedin',
      values: {
        headline: 'Open Source Summit',
        subtitle: 'Keynote Room A',
        channel: 'linkedin',
        locale: 'en-US',
        publishAt: '2027-09-08T14:30:00Z',
        postCopy: 'See you in Vienna for Open Source Summit!',
        hashtags: ['SUSE', 'OpenSource'],
        url: 'https://suse.com/summit',
        status: 'ready',
        assignee: 'ada',
        workCampaignId: 'cmp_1',
        workCellKey: 'linkedin-en-r1',
      },
    },
    {
      uid: 'r2',
      toolId: 'poster',
      manifest: POSTER_MANIFEST,
      format: 'png',
      outWidth: 1080,
      outHeight: 1080,
      unit: 'px',
      values: {
        headline: 'Bluesky Teaser',
        channel: 'bluesky',
        locale: 'en-US',
        publishAt: '2027-09-10T09:00:00Z',
        postCopy: 'Live demo at 10:00 UTC.',
        status: 'approved',
      },
    },
    {
      uid: 'r3',
      toolId: 'poster',
      manifest: POSTER_MANIFEST,
      format: 'png',
      values: {
        headline: 'Unscheduled Recap',
        channel: 'mastodon',
        locale: 'de-DE',
      },
    },
  ];
}

describe('shells/web/pro social-calendar', () => {
  afterEach(() => {
    _resetCampaignCalendarForTests();
    unregisterSendTarget('org:linkedin-main');
    unregisterSendTarget('bluesky');
  });

  it('buckets scheduled items into Week (7-day Mon..Sun), Month, and Channel swimlanes', () => {
    const rows = makeCalendarRows();
    const { groups } = buildCalendarGroups(rows, { format: 'png', unit: 'px' });
    const scheduled = groups.flatMap((g) => g.items);
    const unscheduled = [extractRowMeta(rows[2]!, 2, { format: 'png', unit: 'px' })];

    // 2027-09-08 is a Wednesday -> week starts Monday 2027-09-06 and ends Sunday 2027-09-12
    const week = buildWeekBuckets(scheduled, '2027-09-08');
    assert.equal(week.length, 7);
    assert.equal(week[0]!.dateBucket, '2027-09-06');
    assert.equal(week[6]!.dateBucket, '2027-09-12');
    assert.equal(week[2]!.items.length, 1); // Wed 09-08
    assert.equal(week[4]!.items.length, 1); // Fri 09-10

    const month = buildMonthBuckets(scheduled, '2027-09');
    assert.equal(month.monthKey, '2027-09');
    assert.equal(month.monthLabel, 'September 2027');
    const allCells = month.weeks.flat();
    assert.equal(allCells.length % 7, 0);
    const sep08 = allCells.find((c) => c.dateBucket === '2027-09-08')!;
    assert.equal(sep08.inMonth, true);
    assert.equal(sep08.items.length, 1);

    const lanes = buildChannelSwimlanes(scheduled, unscheduled);
    assert.deepEqual(lanes.map((l) => l.channel), ['linkedin', 'bluesky', 'mastodon']);
    assert.equal(lanes[2]!.unscheduled.length, 1);

    // Preserves existing time-of-day on drag-drop, defaults to 09:00:00Z when none
    assert.equal(applyDropDateToPublishAt('2027-09-08T14:30:00Z', '2027-09-15'), '2027-09-15T14:30:00Z');
    assert.equal(applyDropDateToPublishAt(undefined, '2027-09-15'), '2027-09-15T09:00:00Z');
  });

  it('enforces partner window expiry and social preflight checks in buildCalendarGroups', () => {
    const stop = registerCampaignCalendarProvider({
      isConnected: () => true,
      workspaceLabel: () => 'Partner Org',
      getPartnerAccessEndsAt: () => '2027-09-01T00:00:00Z',
      listDestinations: () => [],
      syncCalendar: async () => ({ campaign: { id: 'c1', name: 'C1' }, items: [] }),
      listWorkCalendar: async () => ({ items: [], campaigns: [] }),
      patchWorkSlot: async () => ({ cell: {}, invalidatedSlices: [] }),
      approveWorkSlice: async () => ({ sliceApproval: {} }),
      mintWebcalUrl: async () => ({ token: 't', url: 'https://example.org/c.ics', calendarRev: 1 }),
      deliverSlot: async () => ({ label: 'ok' }),
    });
    try {
      const rows = makeCalendarRows();
      // Add a second LinkedIn slot 45 minutes after r1 to trigger channel collision
      rows.push({
        uid: 'r4',
        toolId: 'poster',
        manifest: POSTER_MANIFEST,
        format: 'png',
        values: {
          headline: 'Second LinkedIn Post',
          channel: 'linkedin',
          publishAt: '2027-09-08T15:15:00Z',
        },
      });
      const { groups } = buildCalendarGroups(rows, { format: 'png', unit: 'px' });
      const items = groups.flatMap((g) => g.items);
      const r1Item = items.find((i) => i.meta.uid === 'r1')!;
      const r2Item = items.find((i) => i.meta.uid === 'r2')!;
      // Partner access ended 2027-09-01 before 2027-09-08
      assert.ok(r1Item.issues.some((i) => i.code === 'schedule.partner-access-expired'));
      // Collision with r4 (< 2h apart on linkedin)
      assert.ok(r1Item.issues.some((i) => i.code === 'social.channel-collision'));
      // r2 is approved without explicit altText -> missing-alt-text warning
      assert.ok(r2Item.issues.some((i) => i.code === 'social.missing-alt-text'));
    } finally {
      stop();
    }
  });

  it('preserves SOCIAL_SCHEDULE_KEYS across CSV export/import and template filter rules', async () => {
    assert.ok(SOCIAL_SCHEDULE_KEYS.length >= 20);
    const ioRows: IoRow[] = [
      {
        toolId: 'poster',
        manifest: POSTER_MANIFEST,
        format: 'png',
        filename: 'summit-li',
        values: {
          headline: 'Summit Keynote',
          publishAt: '2027-10-01T12:00:00Z',
          timezone: 'Europe/Vienna',
          embargoUntil: '2027-09-25T00:00:00Z',
          channel: 'linkedin',
          locale: 'en-US',
          postCopy: 'Join our keynote\nLine two!',
          altText: 'Keynote speaker card',
          ctaLabel: 'Register',
          utmUrl: 'https://suse.com/summit?utm_source=linkedin',
          hashtags: ['SUSE', 'Linux'],
          firstComment: 'Slides in thread',
          aiGenerated: true,
          contentWarning: 'Flashing lights',
          destinationId: 'org:linkedin-main',
          status: 'scheduled',
          assignee: '@ada',
          publishedUrl: 'https://www.linkedin.com/feed/update/urn:li:share:1/',
          workCampaignId: 'cmp_77',
          workCellKey: 'li-1',
          deliveryState: 'queued',
        },
      },
    ];

    const csv = batchToCsv(ioRows, { unit: 'px', dpi: 300 });
    let seq = 0;
    const { rows: roundTripped, errors } = await csvToBatch(csv, {
      getTool: async () => ({ manifest: POSTER_MANIFEST }),
      makeRow: () => ({ uid: `row_${++seq}`, toolId: '', manifest: null, values: {} }),
    });
    assert.deepEqual(errors, []);
    assert.equal(roundTripped.length, 1);
    const meta = extractRowMeta(roundTripped[0]!, 0, { format: 'png', unit: 'px' });
    assert.equal(meta.publishAt, '2027-10-01T12:00:00Z');
    assert.equal(meta.timezone, 'Europe/Vienna');
    assert.equal(meta.channel, 'linkedin');
    assert.equal(meta.postCopy, 'Join our keynote\nLine two!');
    assert.equal(meta.altText, 'Keynote speaker card');
    assert.equal(meta.hasExplicitAltText, true);
    assert.deepEqual(meta.hashtags, ['SUSE', 'Linux']);
    assert.equal(meta.firstComment, 'Slides in thread');
    assert.equal(meta.aiGenerated, true);
    assert.equal(meta.contentWarning, 'Flashing lights');
    assert.equal(meta.destinationId, 'org:linkedin-main');
    assert.equal(meta.status, 'scheduled');
    assert.equal(meta.assignee, '@ada');
    assert.equal(meta.workCampaignId, 'cmp_77');
    assert.equal(meta.workCellKey, 'li-1');

    // Verify template switch filter retains SOCIAL_SCHEDULE_KEY_SET while dropping stale tool inputs
    const newToolInputIds = new Set(['title']);
    const filtered = Object.fromEntries(
      Object.entries(roundTripped[0]!.values).filter(([k]) => newToolInputIds.has(k) || SOCIAL_SCHEDULE_KEY_SET.has(k)),
    );
    assert.equal(filtered.headline, undefined);
    assert.equal(filtered.publishAt, '2027-10-01T12:00:00Z');
    assert.equal(filtered.postCopy, 'Join our keynote\nLine two!');
  });

  it('supports Calendar sub-views, drag-drop rescheduling, Composer UTM/alt-text, Sync with Work, and Post now', async () => {
    const { window } = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
      url: 'https://lolly.tools/#/pro',
    });
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevDocument = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).window = window;
    (globalThis as Record<string, unknown>).document = window.document;

    const syncedRequests: SyncCalendarRequest[] = [];
    const patchedSlots: Array<{ campaignId: string; cellKey: string; patch: PatchWorkSlotInput }> = [];
    const sentPayloads: SendPayload[] = [];

    registerSendTarget({
      id: 'org:linkedin-main',
      kind: 'linkedin',
      scope: 'organization',
      label: 'Company LinkedIn',
      formats: ['png'],
      available: () => true,
      send: async (payload) => {
        sentPayloads.push(payload);
        return {
          url: 'https://www.linkedin.com/feed/update/urn:li:share:9001/',
          label: 'Delivered to Company LinkedIn',
        };
      },
    });

    const stopProvider = registerCampaignCalendarProvider({
      isConnected: () => true,
      workspaceLabel: () => 'SUSE Work',
      getPartnerAccessEndsAt: () => undefined,
      listDestinations: () => [
        {
          id: 'org:linkedin-main',
          kind: 'linkedin',
          scope: 'organization',
          label: 'Company LinkedIn',
          formats: ['png'],
          available: true,
        },
      ],
      syncCalendar: async (req) => {
        syncedRequests.push(req);
        return {
          campaign: { id: 'cmp_1', name: req.name },
          items: req.slots.map((s, idx) => ({
            campaignId: 'cmp_1',
            cellKey: s.cellKey ?? `cell-${idx}`,
            toolId: s.toolId,
            format: s.format,
            results: { views: 18_200, likes: 0 },
          })),
        };
      },
      listWorkCalendar: async () => ({ items: [], campaigns: [] }),
      patchWorkSlot: async (campaignId, cellKey, patch) => {
        patchedSlots.push({ campaignId, cellKey, patch });
        return { cell: {}, invalidatedSlices: [] };
      },
      approveWorkSlice: async () => ({ sliceApproval: { state: 'approved' } }),
      mintWebcalUrl: async () => ({ token: 'tok', url: 'https://work.example/cal.ics', calendarRev: 3 }),
      deliverSlot: async (_id, payload) => {
        sentPayloads.push(payload);
        return {
          url: 'https://www.linkedin.com/feed/update/urn:li:share:9001/',
          label: 'Delivered to Company LinkedIn',
        };
      },
    });

    try {
      const root = window.document.getElementById('root')!;
      root.innerHTML = batchChrome({ format: 'png', unit: 'px', dpi: 300 }, ['png', 'svg'], ['px', 'mm']);
      const rows = makeCalendarRows();
      const statuses: string[] = [];
      const renderedUids: string[] = [];

      const ctl = mountFactoryLenses(
        root,
        {} as never,
        {
          rows,
          format: 'png',
          unit: 'px',
          dpi: 300,
          profile: '',
          bleed: '',
          marks: '',
          zipName: 'summit-2027',
          running: false,
        },
        {
          newRow: () => ({ uid: 'new', toolId: '', manifest: null, values: {} }),
          loadManifest: async () => POSTER_MANIFEST,
          getSizeSets: () => [],
          onRowsReplaced: () => {},
          onFocusRow: () => {},
          onStatusMessage: (msg) => statuses.push(msg),
          renderRowForPublish: async (uid) => {
            renderedUids.push(uid);
            return {
              bytes: new Uint8Array([137, 80, 78, 71]),
              name: `export-${uid}`,
              format: 'png',
              mime: 'image/png',
            };
          },
        },
      );

      ctl.setLens('calendar');
      await new Promise((r) => setTimeout(r, 20));
      const lensHost = root.querySelector<HTMLElement>('#pro-lens-host')!;

      // Switch to Week view and test drag-and-drop onto Thursday 2027-09-09
      lensHost.querySelector<HTMLButtonElement>('[data-cal-view="week"]')!.click();
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(lensHost.querySelectorAll('.pro-cal-day-col').length, 7);

      const cardR1 = lensHost.querySelector<HTMLElement>('[data-row-uid="r1"]')!;
      const dropZone = lensHost.querySelector<HTMLElement>('[data-calendar-drop-date="2027-09-09"]')!;
      cardR1.dispatchEvent(new window.Event('dragstart', { bubbles: true }));
      dropZone.dispatchEvent(new window.Event('drop', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 10));

      assert.equal(rows[0]!.values.publishAt, '2027-09-09T14:30:00Z');
      assert.equal(patchedSlots.length, 1);
      assert.equal(patchedSlots[0]!.patch.publishAt, '2027-09-09T14:30:00Z');

      // Switch to Month and Channels sub-views
      lensHost.querySelector<HTMLButtonElement>('[data-cal-view="month"]')!.click();
      await new Promise((r) => setTimeout(r, 10));
      assert.ok(lensHost.querySelectorAll('.pro-cal-month-cell').length >= 28);

      lensHost.querySelector<HTMLButtonElement>('[data-cal-view="channels"]')!.click();
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(lensHost.querySelectorAll('.pro-cal-lane').length, 3);

      // Open Composer on r1
      lensHost.querySelector<HTMLButtonElement>('[data-cal-view="agenda"]')!.click();
      await new Promise((r) => setTimeout(r, 10));
      const composeBtn = lensHost.querySelector<HTMLButtonElement>('[data-row-uid="r1"] [data-cal-act="compose"]')!;
      composeBtn.click();
      await new Promise((r) => setTimeout(r, 10));

      const composer = lensHost.querySelector<HTMLElement>('.pro-cal-composer')!;
      assert.ok(composer, 'Expected split composer panel to open');

      // Auto-fill alt text from design fields
      composer.querySelector<HTMLButtonElement>('[data-cal-act="autofill-alt"]')!.click();
      await new Promise((r) => setTimeout(r, 10));
      assert.match(String(rows[0]!.values.altText), /Open Source Summit/);

      // Build UTM link
      const composerAfterAlt = lensHost.querySelector<HTMLElement>('.pro-cal-composer')!;
      composerAfterAlt.querySelector<HTMLButtonElement>('[data-cal-act="build-utm"]')!.click();
      assert.equal(
        rows[0]!.values.utmUrl,
        'https://suse.com/summit?utm_source=linkedin&utm_medium=social&utm_campaign=summit-2027&utm_content=launch-linkedin',
      );

      // Sync with Work
      lensHost.querySelector<HTMLButtonElement>('[data-cal-act="sync-work"]')!.click();
      await new Promise((r) => setTimeout(r, 15));
      assert.equal(syncedRequests.length, 1);
      assert.equal(syncedRequests[0]!.slots.length, 3);

      assert.match(lensHost.querySelector('.pro-cal-results')?.textContent ?? '', /^Views 18[.,]2K · Likes 0$/i);

      // LinkedIn has neither setting; Instagram has the AI label and Mastodon has the warning.
      const shown = () => ['aiGenerated', 'contentWarning'].filter((f) => lensHost.querySelector(`[data-cal-field="${f}"]`));
      const pickChannel = async (id: string) => {
        const select = lensHost.querySelector<HTMLSelectElement>('[data-cal-field="channel"]')!;
        select.value = id;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 10));
      };
      assert.deepEqual(shown(), []);
      await pickChannel('instagram');
      assert.deepEqual(shown(), ['aiGenerated']);
      const ai = lensHost.querySelector<HTMLInputElement>('[data-cal-field="aiGenerated"]')!;
      ai.checked = true;
      ai.dispatchEvent(new window.Event('change', { bubbles: true }));
      assert.equal(patchedSlots.at(-1)!.patch.editorial?.aiGenerated, true);
      await pickChannel('mastodon');
      assert.deepEqual(shown(), ['contentWarning']);
      await pickChannel('linkedin');

      // Post now -> compiles & signs C2PA row, sends with editorial, records publishedUrl & status
      const postNowBtn = lensHost.querySelector<HTMLButtonElement>('[data-cal-act="post-now"]')!;
      postNowBtn.click();
      await new Promise((r) => setTimeout(r, 25));

      assert.deepEqual(renderedUids, ['r1']);
      assert.equal(sentPayloads.length, 1);
      assert.equal(sentPayloads[0]!.editorial?.postCopy, 'See you in Vienna for Open Source Summit!');
      assert.match(sentPayloads[0]!.editorial?.utmUrl ?? '', /utm_campaign=summit-2027/);
      assert.equal(rows[0]!.values.status, 'published');
      assert.equal(rows[0]!.values.publishedUrl, 'https://www.linkedin.com/feed/update/urn:li:share:9001/');

      const pubAnchor = lensHost.querySelector<HTMLAnchorElement>('.pro-cal-pub-link');
      assert.ok(pubAnchor, 'Expected live Published external link on card');
      assert.equal(pubAnchor!.href, 'https://www.linkedin.com/feed/update/urn:li:share:9001/');
      assert.ok(statuses.some((s) => /Delivered to Company LinkedIn/.test(s)));

      ctl.dispose();
    } finally {
      stopProvider();
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
    }
  });
});
