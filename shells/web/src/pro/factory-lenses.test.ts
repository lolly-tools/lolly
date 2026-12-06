// SPDX-License-Identifier: MPL-2.0
/**
 * Factory lenses (`Sheet | Matrix | Exceptions | Calendar`) and Campaign BOM
 * loader tests for Pro / Batch mode.
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/factory-lenses.test.ts
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { expandCampaignBom, formatCampaignIcs } from '@lolly/engine';
import type { CampaignBomV1 } from '@lolly-tools/core/campaign-bom-v1';
import { batchChrome } from './chrome.ts';
import {
  bomPlanToGridRows,
  buildCalendarGroups,
  buildMatrixPivot,
  mountFactoryLenses,
  type LensRowShape,
} from './factory-lenses.ts';

function sampleRows(): LensRowShape[] {
  return [
    {
      uid: 'r1',
      toolId: 'announcement-card',
      manifest: null,
      format: 'png',
      outWidth: 1200,
      outHeight: 628,
      unit: 'px',
      values: {
        headline: 'Keynote <Live>',
        channel: 'linkedin',
        locale: 'en-US',
        publishAt: '2027-06-12T09:00:00Z',
        embargoUntil: '2027-06-15T00:00:00Z',
        utmUrl: 'https://www.suse.com/susecon?utm_source=linkedin',
      },
    },
    {
      uid: 'r2',
      toolId: 'announcement-card',
      manifest: null,
      format: 'png',
      outWidth: 1080,
      outHeight: 1080,
      unit: 'px',
      values: {
        headline: 'Auftakt Keynote',
        channel: 'instagram',
        locale: 'de-DE',
        publishAt: '2027-06-10T14:00:00Z',
      },
    },
    {
      uid: 'r3',
      toolId: 'qr-code',
      manifest: null,
      format: 'svg',
      values: {
        title: 'Booth Signage QR',
        channel: 'print',
        locale: 'en-US',
      },
    },
  ];
}

describe('shells/web/pro factory-lenses', () => {
  it('pivots active batch rows into a 2D Matrix by channel and locale', () => {
    const pivot = buildMatrixPivot(sampleRows(), 'channel', 'locale', { format: 'png', unit: 'px' });
    assert.deepEqual(pivot.rowKeys, ['instagram', 'linkedin', 'print']);
    assert.deepEqual(pivot.colKeys, ['de-DE', 'en-US']);
    assert.equal(pivot.cells.get('linkedin\u0000en-US')?.rows.length, 1);
    assert.equal(pivot.cells.get('instagram\u0000de-DE')?.rows.length, 1);
    assert.equal(pivot.cells.get('linkedin\u0000de-DE'), undefined);
  });

  it('groups scheduled rows chronologically, flags embargo violations, and builds RFC-5545 ICS entries', () => {
    const { groups, icsEntries, unscheduledCount } = buildCalendarGroups(sampleRows(), {
      format: 'png',
      unit: 'px',
    });
    assert.equal(unscheduledCount, 1);
    assert.equal(groups.length, 2);
    // Sorted chronologically: 2027-06-10 before 2027-06-12
    assert.equal(groups[0]!.dateBucket, '2027-06-10');
    assert.equal(groups[1]!.dateBucket, '2027-06-12');
    // r1 is scheduled 2027-06-12 before embargo 2027-06-15 -> embargo error
    assert.ok(groups[1]!.items[0]!.issues.some((i) => i.code === 'schedule.before-embargo'));

    const ics = formatCampaignIcs(icsEntries, { calendarName: 'Batch Calendar' });
    assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
    assert.match(ics, /utm_source=linkedin/);
  });

  it('converts an expanded CampaignBomV1 plan into Batch grid rows', async () => {
    const bom: CampaignBomV1 = {
      schema: 'lolly/campaign-bom-v1',
      version: 1,
      id: 'web-bom-test',
      name: 'Web BOM Test',
      fields: [
        { id: 'headline', label: 'Headline', type: 'text', default: 'SUSE Linux Micro 6.2' },
        { id: 'url', label: 'URL', type: 'url', default: 'https://www.suse.com/micro' },
      ],
      steps: [
        {
          id: 'social',
          name: 'Social Card',
          role: 'deliverable',
          toolId: 'announcement-card',
          format: 'png',
          bindings: [
            { input: 'headline', from: { $field: 'headline' } },
            { input: 'ctaUrl', from: { $utm: { field: 'url', medium: 'social' } } },
          ],
          schedule: { publishAt: '2027-07-01T12:00:00Z' },
        },
      ],
      matrix: {
        axes: [
          {
            id: 'channel',
            kind: 'surface',
            entries: [
              { id: 'li', channel: 'linkedin', surface: 'social-landscape', locale: 'en-US' },
              { id: 'ig', channel: 'instagram', surface: 'social-square', locale: 'de-DE' },
            ],
          },
        ],
      },
    };
    const plan = await expandCampaignBom(bom);
    let seq = 0;
    const rows = await bomPlanToGridRows(plan, {
      newRow: (): LensRowShape => ({ uid: `u${++seq}`, toolId: '', manifest: null, values: {} }),
      loadManifest: async () => null,
    });
    assert.equal(rows.length, 2);
    assert.equal(rows[0]!.outWidth, 1200);
    assert.equal(rows[0]!.outHeight, 628);
    assert.equal(rows[0]!.values.publishAt, '2027-07-01T12:00:00Z');
    assert.match(String(rows[0]!.values.utmUrl), /utm_source=linkedin/);
  });

  it('switches lenses in DOM safely without innerHTML injection and focuses rows in Sheet', () => {
    const { window } = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
      url: 'https://lolly.tools/#/pro',
    });
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevDocument = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).window = window;
    (globalThis as Record<string, unknown>).document = window.document;
    try {
      const root = window.document.getElementById('root')!;
      root.innerHTML = batchChrome({ format: 'png', unit: 'px', dpi: 300 }, ['png', 'svg'], ['px', 'mm']);

      const state = {
        rows: sampleRows(),
        format: 'png',
        unit: 'px',
        dpi: 300,
        profile: '',
        bleed: '',
        marks: '',
        zipName: 'demo',
        running: false,
      };
      const focused: string[] = [];
      const ctl = mountFactoryLenses(root, {} as never, state, {
        newRow: () => ({ uid: 'new', toolId: '', manifest: null, values: {} }),
        loadManifest: async () => null,
        getSizeSets: () => [],
        onRowsReplaced: () => {},
        onFocusRow: (uid) => focused.push(uid),
        onStatusMessage: () => {},
      });

      const gridHost = root.querySelector<HTMLElement>('#pro-grid-host')!;
      const lensHost = root.querySelector<HTMLElement>('#pro-lens-host')!;
      assert.equal(gridHost.hidden, false);
      assert.equal(lensHost.hidden, true);

      ctl.setLens('calendar');
      assert.equal(gridHost.hidden, true);
      assert.equal(lensHost.hidden, false);
      // Raw angle brackets in headline ("Keynote <Live>") stay literal text, zero element injection
      assert.equal(lensHost.querySelectorAll('live').length, 0);
      assert.match(lensHost.textContent ?? '', /Keynote <Live>/);

      const openBtns = [...lensHost.querySelectorAll('button')].filter((b) => b.textContent === 'Open in sheet');
      assert.equal(openBtns.length, 2);
      openBtns[0]!.click();
      assert.equal(ctl.getLens(), 'sheet');
      assert.equal(gridHost.hidden, false);
      assert.deepEqual(focused, ['r2']);

      ctl.dispose();
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
    }
  });
});
