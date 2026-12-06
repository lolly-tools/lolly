// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for Batch `/pro` tabular connector UI (`Google Sheets`, `Airtable`,
 * `XLSX` sheet tab picker, `CSV`, SHA-256 display, `v1 -> v2` diff preview, and writeback).
 * Run: node --import ./tests/css-stub.mjs --test shells/web/src/pro/tabular-connector.test.ts
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { storeZip, writeXlsx } from '@lolly/engine';
import type { CampaignBomV1 } from '@lolly-tools/core/campaign-bom-v1';
import { batchChrome } from './chrome.ts';
import { mountFactoryLenses, type LensRowShape } from './factory-lenses.ts';

function sampleBom(): CampaignBomV1 {
  return {
    schema: 'lolly/campaign-bom-v1',
    version: 1,
    id: 'web-sheets-bom',
    name: 'Web Sheets BOM',
    dataSource: {
      kind: 'google-sheets',
      spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      range: "'Launch'!A1:E20",
      mapping: {
        keyColumn: 'id',
        publishAtColumn: 'publishAt',
        fieldColumns: { headline: 'headline', url: 'url' },
        statusWritebackColumn: 'status',
        urlWritebackColumn: 'assetUrl',
      },
    },
    fields: [
      { id: 'headline', label: 'Headline', type: 'text', required: true },
      { id: 'url', label: 'URL', type: 'url', default: 'https://www.suse.com' },
    ],
    steps: [
      {
        id: 'card',
        name: 'Social Card',
        role: 'deliverable',
        toolId: 'announcement-card',
        format: 'png',
        bindings: [
          { input: 'headline', from: { $field: 'headline' } },
          { input: 'ctaUrl', from: { $utm: { field: 'url', medium: 'social', campaign: 'launch' } } },
        ],
      },
    ],
  };
}

function buildTwoTabWorkbook(): Uint8Array {
  const enc = new TextEncoder();
  const baseSingle = writeXlsx({
    name: 'Summary',
    rows: [
      ['id', 'headline'],
      ['sum1', 'Summary Row'],
    ],
  });
  // Verify single-tab workbook works and also build a valid multi-sheet zip for tab picker check
  void baseSingle;
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
    + '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
    + '</Types>';
  const rootRels =
    '<?xml version="1.0" encoding="UTF-8"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
    + '</Relationships>';
  const wb =
    '<?xml version="1.0" encoding="UTF-8"?>'
    + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    + '<sheets>'
    + '<sheet name="Overview" sheetId="1" r:id="rId1"/>'
    + '<sheet name="Regional &lt;Rows&gt;" sheetId="2" r:id="rId2"/>'
    + '</sheets></workbook>';
  const wbRels =
    '<?xml version="1.0" encoding="UTF-8"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
    + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>'
    + '</Relationships>';
  const sheetXml = (idVal: string, headlineVal: string) =>
    '<?xml version="1.0" encoding="UTF-8"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
    + '<row r="1"><c r="A1" t="inlineStr"><is><t>id</t></is></c><c r="B1" t="inlineStr"><is><t>headline</t></is></c></row>'
    + `<row r="2"><c r="A2" t="inlineStr"><is><t>${idVal}</t></is></c><c r="B2" t="inlineStr"><is><t>${headlineVal}</t></is></c></row>`
    + '</sheetData></worksheet>';
  return storeZip([
    { name: '[Content_Types].xml', bytes: enc.encode(contentTypes) },
    { name: '_rels/.rels', bytes: enc.encode(rootRels) },
    { name: 'xl/workbook.xml', bytes: enc.encode(wb) },
    { name: 'xl/_rels/workbook.xml.rels', bytes: enc.encode(wbRels) },
    { name: 'xl/worksheets/sheet1.xml', bytes: enc.encode(sheetXml('ov-1', 'Overview Headline')) },
    { name: 'xl/worksheets/sheet2.xml', bytes: enc.encode(sheetXml('reg-1', 'EMEA Launch')) },
  ]);
}

describe('shells/web/pro tabular-connector', () => {
  it('connects Google Sheets, renders SHA-256 + v1 -> v2 diff without innerHTML injection, and writes back status/URL', async () => {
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

      let sheetRows = [
        ['id', 'headline', 'url', 'publishAt', 'status', 'assetUrl'],
        ['s1', 'Keynote <Script>', 'https://www.suse.com/k', '2027-06-10T09:00:00Z', '', ''],
        ['s2', 'Edge Track', 'https://www.suse.com/e', '2027-06-11T09:00:00Z', '', ''],
      ];
      const httpCalls: Array<{ url: string; method: string; body?: string }> = [];
      const mockFetch: typeof fetch = async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        httpCalls.push({ url, method, ...(typeof init?.body === 'string' ? { body: init.body } : {}) });
        if (method === 'GET') {
          return new Response(JSON.stringify({ range: "'Launch'!A1:F10", values: sheetRows }), { status: 200 });
        }
        return new Response(JSON.stringify({ totalUpdatedCells: 4 }), { status: 200 });
      };

      let seq = 0;
      const state = {
        rows: [] as LensRowShape[],
        format: 'png',
        unit: 'px',
        dpi: 300,
        profile: '',
        bleed: '',
        marks: '',
        zipName: 'demo',
        running: false,
      };
      const ctl = mountFactoryLenses(root, {} as never, state, {
        newRow: (): LensRowShape => ({ uid: `row-${++seq}`, toolId: '', manifest: null, values: {} }),
        loadManifest: async () => null,
        getSizeSets: () => [],
        onRowsReplaced: () => {},
        onFocusRow: () => {},
        onStatusMessage: () => {},
        connectorFetch: mockFetch,
      });

      ctl.connector.setActiveBom(sampleBom());
      const sourceHost = root.querySelector<HTMLElement>('#pro-source-host')!;
      assert.equal(sourceHost.hidden, false);

      const tokenInput = sourceHost.querySelector<HTMLInputElement>('[data-sheets-token]')!;
      tokenInput.value = 'ya29.web-oauth-token';

      async function waitFor(check: () => boolean): Promise<void> {
        const deadline = Date.now() + 2000;
        while (!check() && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 10));
        }
      }

      const loadBtn = sourceHost.querySelector<HTMLButtonElement>('[data-source-fetch]')!;
      loadBtn.click();
      await waitFor(() => state.rows.length === 2 && !loadBtn.disabled);

      assert.equal(state.rows.length, 2);
      const shaSpan = sourceHost.querySelector<HTMLElement>('[data-snapshot-sha256]')!;
      assert.match(shaSpan.dataset.snapshotSha256 ?? '', /^[0-9a-f]{64}$/);
      assert.match(shaSpan.textContent ?? '', /2 rows/);

      // Update s1 with angle brackets -> click Load rows again -> v1 -> v2 diff preview renders safely as literal text
      sheetRows = [
        ['id', 'headline', 'url', 'publishAt', 'status', 'assetUrl'],
        ['s1', 'Keynote <Updated>', 'https://www.suse.com/k', '2027-06-10T09:00:00Z', '', ''],
        ['s2', 'Edge Track', 'https://www.suse.com/e', '2027-06-11T09:00:00Z', '', ''],
      ];
      loadBtn.click();
      await waitFor(() => !sourceHost.querySelector<HTMLElement>('[data-snapshot-diff]')!.hidden && !loadBtn.disabled);

      const diffBox = sourceHost.querySelector<HTMLElement>('[data-snapshot-diff]')!;
      assert.equal(diffBox.hidden, false);
      assert.match(diffBox.textContent ?? '', /v1 -> v2 \(key\): \+0 added, -0 removed, ~1 modified/);
      assert.match(diffBox.textContent ?? '', /Keynote <Script>" -> "Keynote <Updated>/);
      assert.equal(diffBox.querySelectorAll('script, updated').length, 0);

      // Write back status + URL to Google Sheets
      const wbBtn = sourceHost.querySelector<HTMLButtonElement>('[data-source-writeback]')!;
      assert.equal(wbBtn.disabled, false);
      wbBtn.click();
      await waitFor(() => httpCalls.some((c) => c.method === 'POST') && !wbBtn.disabled);

      const postCall = httpCalls.find((c) => c.method === 'POST');
      assert.ok(postCall, 'Expected Google Sheets values:batchUpdate POST');
      assert.match(postCall.body ?? '', /Launch!E2/);
      assert.match(postCall.body ?? '', /utm_campaign=launch/);

      ctl.dispose();
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
    }
  });

  it('supports Airtable reads and XLSX worksheet tab picking in the Connect source panel', async () => {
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

      const mockFetch: typeof fetch = async () =>
        new Response(
          JSON.stringify({
            records: [{ id: 'recW1', fields: { id: 'air-1', headline: 'Airtable Card' } }],
          }),
          { status: 200 },
        );

      let seq = 0;
      const state = {
        rows: [] as LensRowShape[],
        format: 'png',
        unit: 'px',
        dpi: 300,
        profile: '',
        bleed: '',
        marks: '',
        zipName: 'demo',
        running: false,
      };
      const ctl = mountFactoryLenses(root, {} as never, state, {
        newRow: (): LensRowShape => ({ uid: `row-${++seq}`, toolId: '', manifest: null, values: {} }),
        loadManifest: async () => null,
        getSizeSets: () => [],
        onRowsReplaced: () => {},
        onFocusRow: () => {},
        onStatusMessage: () => {},
        connectorFetch: mockFetch,
      });

      const connectBtn = root.querySelector<HTMLButtonElement>('#pro-connect-source')!;
      connectBtn.click();
      const sourceHost = root.querySelector<HTMLElement>('#pro-source-host')!;
      assert.equal(sourceHost.hidden, false);

      // 1. XLSX sheet tab picker
      ctl.connector.loadXlsxBytes(buildTwoTabWorkbook(), 'regional.xlsx');
      const tabSelect = sourceHost.querySelector<HTMLSelectElement>('[data-xlsx-sheet]')!;
      assert.deepEqual([...tabSelect.options].map((o) => o.value), ['Overview', 'Regional <Rows>']);
      assert.equal(sourceHost.querySelectorAll('rows').length, 0);
      tabSelect.value = 'Regional <Rows>';

      const loadBtn = sourceHost.querySelector<HTMLButtonElement>('[data-source-fetch]')!;
      async function waitForReady(): Promise<void> {
        const deadline = Date.now() + 2000;
        while (loadBtn.disabled && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 10));
        }
        await new Promise((r) => setTimeout(r, 10));
      }
      loadBtn.click();
      await waitForReady();
      assert.equal(state.rows.length, 1);
      assert.equal(state.rows[0]!.values.headline, 'EMEA Launch');

      // 2. Airtable connector
      const kindSelect = sourceHost.querySelector<HTMLSelectElement>('[data-source-kind]')!;
      kindSelect.value = 'airtable';
      kindSelect.dispatchEvent(new window.Event('change'));
      sourceHost.querySelector<HTMLInputElement>('[data-airtable-base]')!.value = 'appAbCdEf12345678';
      sourceHost.querySelector<HTMLInputElement>('[data-airtable-table]')!.value = 'Cards';
      sourceHost.querySelector<HTMLInputElement>('[data-airtable-token]')!.value = 'patWebToken123';
      loadBtn.click();
      await waitForReady();
      assert.equal(state.rows.length, 1);
      assert.equal(state.rows[0]!.values.headline, 'Airtable Card');

      ctl.dispose();
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
    }
  });
});
