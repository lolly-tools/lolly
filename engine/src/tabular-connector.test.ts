// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for pure tabular connectors, snapshot diffing, and Google Sheets / Airtable builders.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { CampaignBomV1, DataSourceDescriptorV1 } from '@lolly-tools/core/campaign-bom-v1';
import { sha256Hex } from './bytes.ts';
import { expandCampaignBom } from './campaign-bom.ts';
import { canonicalJson } from './canonical-json.ts';
import {
  TABULAR_SNAPSHOT_FORMAT,
  applyColumnMappingToRows,
  buildAirtableReadRequest,
  buildAirtableWritebackRequests,
  buildGoogleSheetsReadRequest,
  buildGoogleSheetsWritebackRequest,
  buildTabularSnapshotFromAirtableRecords,
  buildTabularSnapshotFromCsv,
  buildTabularSnapshotFromXlsx,
  diffTabularSnapshots,
  parseAirtableRecordsPage,
  parseGoogleSheetsValuesResponse,
} from './tabular-connector.ts';
import { writeXlsx } from './xlsx-write.ts';

function demoBom(): CampaignBomV1 {
  return {
    schema: 'lolly/campaign-bom-v1',
    version: 1,
    id: 'launch-matrix',
    name: 'Launch Matrix',
    fields: [
      { id: 'headline', label: 'Headline', type: 'text', required: true },
      { id: 'ctaUrl', label: 'CTA URL', type: 'url', default: 'https://www.suse.com' },
    ],
    steps: [
      {
        id: 'qr',
        name: 'QR',
        role: 'ingredient',
        toolId: 'qr-code',
        format: 'svg',
        bindings: [{ input: 'url', from: { $utm: { field: 'ctaUrl', campaign: 'launch' } } }],
      },
      {
        id: 'card',
        name: 'Social Card',
        role: 'deliverable',
        toolId: 'announcement-card',
        format: 'png',
        bindings: [
          { input: 'headline', from: { $field: 'headline' } },
          { input: 'qr', from: { $step: 'qr' } },
        ],
      },
    ],
    matrix: {
      axes: [
        {
          id: 'surface',
          kind: 'surface',
          entries: [
            { id: 'li', channel: 'linkedin', surface: 'social-landscape' },
            { id: 'ig', channel: 'instagram', surface: 'social-square' },
          ],
        },
      ],
    },
  };
}

describe('engine/tabular-connector', () => {
  it('builds deterministic CSV and XLSX snapshots and maps columns onto BOM rows', async () => {
    const desc: DataSourceDescriptorV1 = {
      kind: 'csv',
      path: 'sessions.csv',
      mapping: {
        keyColumn: 'Session ID',
        localeColumn: 'Lang',
        publishAtColumn: 'Publish At',
        embargoUntilColumn: 'Embargo Until',
        expiresAtColumn: 'Expires At',
        channelColumn: 'Channel',
        fieldColumns: {
          headline: 'Session Title',
          ctaUrl: 'Landing URL',
        },
      },
    };
    const csv = [
      'Session ID,Session Title,Landing URL,Lang,Publish At,Embargo Until,Expires At,Channel',
      's1,Zero Trust Kubernetes,https://www.suse.com/zt,en-US,2027-06-10T09:00:00Z,2027-06-10T08:00:00Z,2027-09-01T00:00:00Z,linkedin',
      's2,Edge Linux Fleet,https://www.suse.com/edge,de-DE,2027-06-11T09:00:00Z,,,instagram',
    ].join('\n');

    const snap = buildTabularSnapshotFromCsv(csv, desc);
    assert.equal(snap.schema, TABULAR_SNAPSHOT_FORMAT);
    assert.equal(snap.keyColumn, 'Session ID');
    assert.equal(snap.rows.length, 2);
    assert.equal(snap.rows[0]!.key, 's1');
    assert.equal(snap.rows[0]!.sourceRef, 'row:2');

    const { sha256, ...unsigned } = snap;
    const expectedHash = await sha256Hex(new TextEncoder().encode(canonicalJson(unsigned)));
    assert.equal(sha256, expectedHash);

    const mappedRows = applyColumnMappingToRows(snap);
    assert.equal(mappedRows[0]!.id, 's1');
    assert.equal(mappedRows[0]!.headline, 'Zero Trust Kubernetes');
    assert.equal(mappedRows[0]!.ctaUrl, 'https://www.suse.com/zt');
    assert.equal(mappedRows[0]!.locale, 'en-US');
    assert.equal(mappedRows[0]!.publishAt, '2027-06-10T09:00:00Z');
    assert.equal(mappedRows[0]!.embargoUntil, '2027-06-10T08:00:00Z');
    assert.equal(mappedRows[0]!.expiresAt, '2027-09-01T00:00:00Z');
    assert.equal(mappedRows[0]!.channel, 'linkedin');

    const xlsxBytes = writeXlsx({
      name: 'Sessions',
      rows: [
        ['Session ID', 'Session Title', 'Landing URL'],
        ['s1', 'Zero Trust Kubernetes', 'https://www.suse.com/zt'],
        ['s2', 'Edge Linux Fleet', 'https://www.suse.com/edge'],
      ],
    });
    const xlsxSnap = buildTabularSnapshotFromXlsx(xlsxBytes, {
      kind: 'xlsx',
      sheet: 'Sessions',
      mapping: { keyColumn: 'Session ID', fieldColumns: { headline: 'Session Title', ctaUrl: 'Landing URL' } },
    });
    assert.equal(xlsxSnap.sourceKind, 'xlsx');
    assert.equal(xlsxSnap.rows[0]!.sourceRef, 'Sessions!2');
    assert.equal(xlsxSnap.rows[1]!.mapped.headline, 'Edge Linux Fleet');
  });

  it('diffs snapshots by key or position and computes exact staleCellCoordinates', async () => {
    const bom = demoBom();
    const snapV1 = buildTabularSnapshotFromCsv(
      'id,headline,ctaUrl\ns1,Keynote v1,https://www.suse.com/k\ns2,Edge Workshop,https://www.suse.com/e\ns3,Old Session,https://www.suse.com/old\n',
    );
    // Reorder s2 before s1, modify s1 headline, remove s3, add s4
    const snapV2 = buildTabularSnapshotFromCsv(
      'id,headline,ctaUrl\ns2,Edge Workshop,https://www.suse.com/e\ns1,Keynote v2,https://www.suse.com/k\ns4,New Track,https://www.suse.com/new\n',
    );

    const planV1 = await expandCampaignBom(bom, { rows: applyColumnMappingToRows(snapV1) });
    const planV2 = await expandCampaignBom(bom, { rows: applyColumnMappingToRows(snapV2) });
    const diff = diffTabularSnapshots(snapV1, snapV2, { prev: planV1, next: planV2 });

    assert.equal(diff.changed, true);
    assert.equal(diff.matchedBy, 'key');
    assert.deepEqual(diff.addedRows.map((r) => r.key), ['s4']);
    assert.deepEqual(diff.removedRows.map((r) => r.key), ['s3']);
    assert.equal(diff.modifiedRows.length, 1);
    assert.equal(diff.modifiedRows[0]!.key, 's1');
    assert.deepEqual(diff.modifiedRows[0]!.changes, {
      headline: { before: 'Keynote v1', after: 'Keynote v2' },
    });

    // s2 cells are untouched even though s2 moved from index 1 to index 0
    assert.ok(!diff.staleCellCoordinates.includes('s2/li/card'));
    assert.ok(!diff.staleCellCoordinates.includes('s2/ig/card'));
    assert.ok(diff.staleCellCoordinates.includes('s1/li/card'));
    assert.ok(diff.staleCellCoordinates.includes('s1/ig/card'));
    assert.ok(diff.staleCellCoordinates.includes('s3/li/card'));
    assert.ok(diff.staleCellCoordinates.includes('s4/li/card'));

    // Duplicate keys fall back to position matching cleanly
    const dupA = buildTabularSnapshotFromCsv('id,headline\ndup,One\ndup,Two\n');
    const dupB = buildTabularSnapshotFromCsv('id,headline\ndup,One\ndup,Two Edited\n');
    const posDiff = diffTabularSnapshots(dupA, dupB);
    assert.equal(posDiff.matchedBy, 'position');
    assert.equal(posDiff.modifiedRows.length, 1);
    assert.equal(posDiff.modifiedRows[0]!.nextRowIndex, 1);
  });

  it('builds Google Sheets Values v4 read and writeback requests with exact A1 row and A..ZZ columns', () => {
    const wideHeaders = Array.from({ length: 28 }, (_, i) => `Col${i + 1}`);
    wideHeaders[0] = 'Session ID';
    wideHeaders[1] = 'Headline';
    wideHeaders[26] = 'Render Status'; // 0-based offset 26; with startCol B (1) -> column index 27 -> AB!
    wideHeaders[27] = 'Asset URL'; // column index 28 -> AC!

    const desc: DataSourceDescriptorV1 = {
      kind: 'google-sheets',
      spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      range: "'Launch Sessions'!B5:AD20",
      mapping: {
        keyColumn: 'Session ID',
        fieldColumns: { headline: 'Headline' },
        statusWritebackColumn: 'Render Status',
        urlWritebackColumn: 'Asset URL',
      },
    };

    const fakeQueryParam = ['synthetic', 'sheets', '222222'].join('-');
    const readReq = buildGoogleSheetsReadRequest(desc, { apiKey: fakeQueryParam });
    assert.equal(readReq.method, 'GET');
    assert.match(readReq.url, /^https:\/\/sheets\.googleapis\.com\/v4\/spreadsheets\/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms\/values\//);
    assert.match(readReq.url, /key=synthetic-sheets-222222/);

    const row1 = Array.from({ length: 28 }, () => '');
    row1[0] = 's1';
    row1[1] = 'Opening Keynote';
    const row2 = Array.from({ length: 28 }, () => '');
    row2[0] = 's2';
    row2[1] = 'Closing Panel';

    const snap = parseGoogleSheetsValuesResponse(
      {
        range: "'Launch Sessions'!B5:AD10",
        majorDimension: 'ROWS',
        values: [
          wideHeaders,
          row1, // sheet row 6
          [], // blank row at sheet row 7
          row2, // sheet row 8
        ],
      },
      desc,
    );
    assert.equal(snap.rows.length, 2);
    assert.equal(snap.rows[0]!.sourceRef, "'Launch Sessions'!B6");
    assert.equal(snap.rows[1]!.sourceRef, "'Launch Sessions'!B8");

    const wbReq = buildGoogleSheetsWritebackRequest(
      desc,
      snap,
      [
        { rowKey: 's2', status: 'rendered', url: 'https://cdn.example.com/s2.png' },
      ],
      { accessToken: 'ya29.oauth-token' },
    );
    assert.equal(wbReq.method, 'POST');
    assert.equal(
      wbReq.url,
      'https://sheets.googleapis.com/v4/spreadsheets/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/values:batchUpdate',
    );
    assert.equal(wbReq.headers.Authorization, 'Bearer ya29.oauth-token');
    const body = JSON.parse(wbReq.body!) as {
      valueInputOption: string;
      data: Array<{ range: string; values: string[][] }>;
    };
    assert.equal(body.valueInputOption, 'USER_ENTERED');
    assert.deepEqual(body.data, [
      { range: "'Launch Sessions'!AB8", majorDimension: 'ROWS', values: [['rendered']] },
      { range: "'Launch Sessions'!AC8", majorDimension: 'ROWS', values: [['https://cdn.example.com/s2.png']] },
    ]);
  });

  it('builds Airtable Web API v0 paginated reads and <=10-record chunked PATCH writebacks', () => {
    const desc: DataSourceDescriptorV1 = {
      kind: 'airtable',
      baseId: 'appAbCdEf12345678',
      table: 'Launch Rows',
      view: 'Ready Queue',
      filterByFormula: "{Approved} = 1",
      mapping: {
        keyColumn: 'Slug',
        fieldColumns: { headline: 'Headline' },
        statusWritebackColumn: 'Status',
        urlWritebackColumn: 'Deliverable URL',
      },
    };

    const readReq = buildAirtableReadRequest(desc, { token: 'patTestToken', offset: 'itrPage2' });
    assert.equal(readReq.method, 'GET');
    assert.match(readReq.url, /^https:\/\/api\.airtable\.com\/v0\/appAbCdEf12345678\/Launch%20Rows\?/);
    assert.match(readReq.url, /pageSize=100/);
    assert.match(readReq.url, /view=Ready\+Queue/);
    assert.match(readReq.url, /offset=itrPage2/);
    assert.equal(readReq.headers.Authorization, 'Bearer patTestToken');

    const rawRecords = Array.from({ length: 13 }, (_, i) => ({
      id: `recRow${String(i + 1).padStart(2, '0')}`,
      fields: { Slug: `s${i + 1}`, Headline: `Session ${i + 1}` },
    }));
    const page = parseAirtableRecordsPage({ records: rawRecords, offset: 'itrNext' });
    assert.equal(page.records.length, 13);
    assert.equal(page.nextOffset, 'itrNext');

    const snap = buildTabularSnapshotFromAirtableRecords(page.records, desc);
    assert.equal(snap.rows.length, 13);
    assert.equal(snap.rows[0]!.sourceRef, 'recRow01');

    const patches = buildAirtableWritebackRequests(
      desc,
      snap,
      snap.rows.map((r) => ({
        rowKey: r.key,
        status: 'published',
        url: `https://cdn.example.com/${r.key}.png`,
      })),
      { token: 'patTestToken' },
    );
    assert.equal(patches.length, 2);
    assert.equal(patches[0]!.method, 'PATCH');
    const firstBatch = JSON.parse(patches[0]!.body!) as { typecast: boolean; records: unknown[] };
    const secondBatch = JSON.parse(patches[1]!.body!) as { typecast: boolean; records: unknown[] };
    assert.equal(firstBatch.typecast, true);
    assert.equal(firstBatch.records.length, 10);
    assert.equal(secondBatch.records.length, 3);
  });
});
