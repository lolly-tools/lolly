// SPDX-License-Identifier: MPL-2.0
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateReleasePacketV1, type CampaignBomV1 } from '@lolly-tools/core/campaign-bom-v1';
import type { TabularHttpRequest, TabularSnapshotDiffV1, TabularSnapshotV1 } from '@lolly/engine';
import { TOOL_DEFS, callTool } from '../src/tools.ts';
import { callBom } from '../src/bom.ts';

function sampleMcpBom(): CampaignBomV1 {
  return {
    schema: 'lolly/campaign-bom-v1',
    version: 1,
    id: 'mcp-campaign-demo',
    name: 'MCP Campaign Demo',
    communication: 'social',
    fields: [
      { id: 'headline', label: 'Headline', type: 'text', required: true },
      { id: 'landingUrl', label: 'Landing URL', type: 'url', default: 'https://www.suse.com/events' },
    ],
    steps: [
      {
        id: 'qr',
        name: 'Channel QR',
        role: 'ingredient',
        toolId: 'qr-code',
        format: 'svg',
        bindings: [
          { input: 'url', from: { $utm: { field: 'landingUrl', medium: 'social', campaign: 'mcp-demo' } } },
        ],
      },
      {
        id: 'badge',
        name: 'QR Deliverable',
        role: 'deliverable',
        toolId: 'qr-code',
        format: 'svg',
        bindings: [
          { input: 'url', from: { $utm: { field: 'landingUrl', medium: 'social', campaign: 'mcp-demo' } } },
          { input: 'label', from: { $field: 'headline' } },
          { input: 'qrImage', from: { $step: 'qr' } },
        ],
      },
    ],
    matrix: {
      axes: [
        {
          id: 'channel',
          kind: 'surface',
          entries: [
            { id: 'linkedin', channel: 'linkedin', surface: 'social-square' },
            { id: 'x', channel: 'x', surface: 'social-landscape' },
          ],
        },
      ],
    },
  };
}

describe('services/mcp lolly_bom', () => {
  it('registers lolly_bom in TOOL_DEFS and previews + emits ICS feeds', async () => {
    assert.ok(TOOL_DEFS.some((t) => t.name === 'lolly_bom'));

    const preview = await callTool('lolly_bom', {
      mode: 'preview',
      bom: sampleMcpBom(),
      rows: [
        { id: 'r1', headline: 'Keynote Live', publishAt: '2027-06-01T10:00:00Z' },
        { id: 'r2', headline: 'Partner Summit', publishAt: '2027-06-02T10:00:00Z' },
      ],
    });
    assert.ok(!preview.isError, JSON.stringify(preview.content));
    const structured = preview.structuredContent as {
      mode: string;
      summary: { ingredientCount: number; deliverableCount: number; scheduledCount: number };
    };
    assert.equal(structured.mode, 'preview');
    assert.equal(structured.summary.ingredientCount, 2);
    assert.equal(structured.summary.deliverableCount, 4);
    assert.equal(structured.summary.scheduledCount, 4);

    const icsRes = await callTool('lolly_bom', {
      mode: 'ics',
      bom: sampleMcpBom(),
      rows: [{ id: 'r1', headline: 'Keynote Live', publishAt: '2027-06-01T10:00:00Z' }],
    });
    assert.ok(!icsRes.isError);
    const icsData = icsRes.structuredContent as { events: number; ics: string };
    assert.equal(icsData.events, 2);
    assert.match(icsData.ics, /BEGIN:VCALENDAR/);
    assert.match(icsData.ics, /utm_source=linkedin/);
  });

  it('executes multi-step BOM run and produces validated ReleasePacketV1 sidecars', async () => {
    const bom: CampaignBomV1 = {
      ...sampleMcpBom(),
      steps: [
        sampleMcpBom().steps[0]!,
        {
          id: 'card',
          name: 'Composite Card',
          role: 'deliverable',
          toolId: 'announcement-card',
          format: 'png',
          bindings: [
            { input: 'headline', from: { $field: 'headline' } },
            { input: 'qr', from: { $step: 'qr' } },
          ],
        },
      ],
    };

    const renderedSteps: string[] = [];
    const runRes = await callBom(
      {
        mode: 'run',
        bom,
        rows: [{ id: 'r1', headline: 'Launch Day', publishAt: '2027-06-01T10:00:00Z' }],
      },
      async (step) => {
        renderedSteps.push(`${step.toolId}:${step.format}`);
        if (step.toolId === 'qr-code') {
          return {
            notices: [{ severity: 'warn', message: 'Low contrast in shared QR' }],
            bytes: new TextEncoder().encode(`<svg data-url="${String(step.values.url)}"/>`),
            mime: 'image/svg+xml',
            format: 'svg',
          };
        }
        assert.match(String(step.values.qr ?? ''), /^data:image\/svg\+xml;base64,/);
        return {
          bytes: new TextEncoder().encode(`PNG:${String(step.values.headline)}`),
          mime: 'image/png',
          format: 'png',
        };
      },
    );
    assert.ok(!runRes.isError, JSON.stringify(runRes.content));
    const data = runRes.structuredContent as {
      warnings: string[];
      ingredientsRendered: number;
      deliverables: Array<{ filename: string; packet: unknown }>;
    };
    assert.match(JSON.stringify(runRes.content[0]), /Low contrast in shared QR/);
    assert.deepEqual(data.warnings, ['qr-code: Low contrast in shared QR']);
    for (const item of data.deliverables) assert.equal(validateReleasePacketV1(item.packet).governance.preflightStatus, 'warn');
    assert.equal(data.ingredientsRendered, 2);
    assert.equal(data.deliverables.length, 2);
    const pkt = validateReleasePacketV1(data.deliverables[0]!.packet);
    assert.match(pkt.governance.ingredientStepDigests?.qr ?? '', /^[0-9a-f]{64}$/);
  });

  it('fetches remote Airtable dataSource, computes preview snapshotDiff, refuses local path, and never echoes credentials', async () => {
    const localRejected = await callBom(
      {
        mode: 'preview',
        bom: sampleMcpBom(),
        dataSource: { kind: 'csv', path: '/etc/passwd' },
      },
      async () => ({ bytes: new Uint8Array(), mime: 'image/svg+xml', format: 'svg' }),
    );
    assert.equal(localRejected.isError, true);
    assert.match(JSON.stringify(localRejected.structuredContent), /local filesystem path|request\.invalid/);

    const secretToken = ['synthetic', 'fixture', '111111'].join('-');
    const dataSource = {
      kind: 'airtable' as const,
      baseId: 'appAbCdEf12345678',
      table: 'CampaignRows',
      mapping: {
        keyColumn: 'RowKey',
        publishAtColumn: 'PublishAt',
        fieldColumns: { headline: 'Title' },
        statusWritebackColumn: 'Status',
        urlWritebackColumn: 'URL',
      },
    };

    const preview1 = await callBom(
      {
        mode: 'preview',
        bom: sampleMcpBom(),
        dataSource,
        credentials: { airtableToken: secretToken },
      },
      async () => ({ bytes: new Uint8Array(), mime: 'image/svg+xml', format: 'svg' }),
      {
        transport: async () =>
          new Response(
            JSON.stringify({
              records: [
                { id: 'recA', fields: { RowKey: 'r1', Title: 'Headline One', PublishAt: '2027-06-01T10:00:00Z' } },
                { id: 'recB', fields: { RowKey: 'r2', Title: 'Headline Two', PublishAt: '2027-06-02T10:00:00Z' } },
              ],
            }),
            { status: 200 },
          ),
      },
    );
    assert.ok(!preview1.isError);
    assert.ok(!JSON.stringify(preview1).includes(secretToken));
    const snap1 = (preview1.structuredContent as { sourceSnapshot: TabularSnapshotV1 }).sourceSnapshot;
    assert.equal(snap1.rows.length, 2);

    const preview2 = await callBom(
      {
        mode: 'preview',
        bom: sampleMcpBom(),
        dataSource,
        previousSnapshot: snap1,
        credentials: { airtableToken: secretToken },
      },
      async () => ({ bytes: new Uint8Array(), mime: 'image/svg+xml', format: 'svg' }),
      {
        transport: async () =>
          new Response(
            JSON.stringify({
              records: [
                { id: 'recA', fields: { RowKey: 'r1', Title: 'Headline One Edited', PublishAt: '2027-06-01T10:00:00Z' } },
                { id: 'recB', fields: { RowKey: 'r2', Title: 'Headline Two', PublishAt: '2027-06-02T10:00:00Z' } },
              ],
            }),
            { status: 200 },
          ),
      },
    );
    assert.ok(!preview2.isError);
    assert.ok(!JSON.stringify(preview2).includes(secretToken));
    const diff = (preview2.structuredContent as { snapshotDiff: TabularSnapshotDiffV1 }).snapshotDiff;
    assert.equal(diff.changed, true);
    assert.equal(diff.modifiedRows.length, 1);
    assert.equal(diff.modifiedRows[0]!.key, 'r1');
    assert.deepEqual(diff.staleCellCoordinates.sort(), ['r1/linkedin/badge', 'r1/x/badge']);

    // Verify optional writeback on run
    const seenReqs: TabularHttpRequest[] = [];
    const runWb = await callBom(
      {
        mode: 'run',
        bom: sampleMcpBom(),
        dataSource,
        writeback: true,
        credentials: { airtableToken: secretToken },
      },
      async () => ({
        bytes: new TextEncoder().encode('<svg/>'),
        mime: 'image/svg+xml',
        format: 'svg',
      }),
      {
        transport: async (req) => {
          seenReqs.push(req);
          if (req.method === 'GET') {
            return new Response(
              JSON.stringify({
                records: [{ id: 'recA', fields: { RowKey: 'r1', Title: 'Headline One' } }],
              }),
              { status: 200 },
            );
          }
          return new Response(JSON.stringify({ records: [] }), { status: 200 });
        },
      },
    );
    assert.ok(!runWb.isError);
    assert.ok(!JSON.stringify(runWb).includes(secretToken));
    assert.ok(seenReqs.some((r) => r.method === 'PATCH'));
  });
});
