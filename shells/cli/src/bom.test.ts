// SPDX-License-Identifier: MPL-2.0
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateReleasePacketV1, type CampaignBomV1 } from '@lolly-tools/core/campaign-bom-v1';
import type { TabularHttpRequest, TabularSnapshotDiffV1, TabularSnapshotV1 } from '@lolly/engine';
import { beginCommand, resetEnvelope } from './envelope.ts';
import { bomCli, type BomReceiptV1, type BomRenderRequest } from './bom.ts';
import { EXIT } from './exit-codes.ts';

function sampleBom(): CampaignBomV1 {
  return {
    schema: 'lolly/campaign-bom-v1',
    version: 1,
    id: 'susecon-launch',
    name: 'SUSECON Launch Motion',
    communication: 'social',
    fields: [
      { id: 'headline', label: 'Headline', type: 'text', required: true },
      { id: 'shortHeadline', label: 'Short Headline', type: 'text' },
      { id: 'landingUrl', label: 'Landing URL', type: 'url', default: 'https://www.suse.com/susecon' },
    ],
    steps: [
      {
        id: 'qr',
        name: 'Tracked QR',
        role: 'ingredient',
        toolId: 'qr-code',
        format: 'svg',
        bindings: [
          {
            input: 'text',
            from: {
              $utm: {
                field: 'landingUrl',
                medium: 'social',
                campaign: 'susecon-2027',
              },
            },
          },
        ],
      },
      {
        id: 'card',
        name: 'Session Card',
        role: 'deliverable',
        toolId: 'announcement-card',
        format: 'png',
        bindings: [
          { input: 'headline', from: { $field: 'headline' } },
          { input: 'ctaUrl', from: { $utm: { field: 'landingUrl', medium: 'social', campaign: 'susecon-2027' } } },
          { input: 'qrImage', from: { $step: 'qr' } },
        ],
        fallbacks: [
          { input: 'headline', candidates: [{ $field: 'shortHeadline' }, 'SUSECON Session'] },
        ],
      },
    ],
    matrix: {
      axes: [
        {
          id: 'channel',
          kind: 'surface',
          entries: [
            { id: 'linkedin', channel: 'linkedin', surface: 'social-landscape' },
            { id: 'instagram', channel: 'instagram', surface: 'social-square' },
          ],
        },
        {
          id: 'locale',
          kind: 'locale',
          entries: [
            { id: 'en', locale: 'en-US' },
            { id: 'de', locale: 'de-DE' },
          ],
        },
      ],
      exclude: [{ channel: 'instagram', locale: 'de' }],
    },
  };
}

describe('shells/cli bomCli', () => {
  it('previews expanded cells, deduplicated ingredients, and calendar feed from CSV rows', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'lolly-bom-cli-'));
    try {
      const bomPath = join(dir, 'bom.json');
      const csvPath = join(dir, 'sessions.csv');
      const icsPath = join(dir, 'out.ics');
      await writeFile(bomPath, JSON.stringify(sampleBom(), null, 2));
      await writeFile(
        csvPath,
        'id,headline,shortHeadline,publishAt\ns1,Cloud Native Keynote,Keynote,2027-05-10T09:00:00Z\ns2,Edge AI Workshop,Edge AI,2027-05-11T14:00:00Z\n',
      );

      const previewExit = await bomCli(['preview', bomPath], { rows: csvPath });
      assert.equal(previewExit, EXIT.OK);

      const icsExit = await bomCli(['ics', bomPath], { rows: csvPath, output: icsPath });
      assert.equal(icsExit, EXIT.OK);
      const icsText = await readFile(icsPath, 'utf8');
      assert.match(icsText, /BEGIN:VCALENDAR/);
      assert.equal((icsText.match(/BEGIN:VEVENT/g) ?? []).length, 6);
      assert.match(icsText, /utm_source=linkedin/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('executes upstream ingredients before deliverables, emits ReleasePacketV1 sidecars, and skips unchanged cells on --changed-only', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'lolly-bom-run-'));
    try {
      const bomPath = join(dir, 'bom.json');
      const csvPath = join(dir, 'sessions.csv');
      const outDir = join(dir, 'dist');
      await writeFile(bomPath, JSON.stringify(sampleBom(), null, 2));
      await writeFile(
        csvPath,
        'id,headline,shortHeadline,publishAt\ns1,Zero Trust Kubernetes,Zero Trust,2027-05-10T09:00:00Z\ns2,Edge Linux Fleet,Edge Fleet,2027-05-11T09:00:00Z\n',
      );

      const calls: BomRenderRequest[] = [];
      const fakeRunner = async (req: BomRenderRequest): Promise<void> => {
        calls.push(req);
        if (req.kind === 'ingredient') {
          await writeFile(req.outputPath, `<svg data-url="${String(req.values.text)}"/>`, 'utf8');
        } else {
          assert.match(String(req.values.qrImage ?? ''), /^data:image\/svg\+xml;base64,/);
          await writeFile(req.outputPath, `PNG:${req.id}:${String(req.values.headline)}`, 'utf8');
        }
      };

      // 2 rows * 3 active matrix slices = 6 deliverables sharing 3 deduplicated upstream QR ingredients
      const firstExit = await bomCli(['run', bomPath], {
        rows: csvPath,
        outDir,
        renderRunner: fakeRunner,
      });
      assert.equal(firstExit, EXIT.OK);
      const ingredientCalls = calls.filter((c) => c.kind === 'ingredient');
      const deliverableCalls = calls.filter((c) => c.kind === 'deliverable');
      assert.equal(ingredientCalls.length, 3);
      assert.equal(deliverableCalls.length, 6);

      const receiptRaw = JSON.parse(await readFile(join(outDir, 'bom-receipt.json'), 'utf8')) as {
        cells: Record<string, { packetPath: string; sha256: string }>;
      };
      const firstCellRec = Object.values(receiptRaw.cells)[0]!;
      const packetRaw = JSON.parse(await readFile(firstCellRec.packetPath, 'utf8'));
      const validated = validateReleasePacketV1(packetRaw);
      assert.equal(validated.media.sha256, firstCellRec.sha256);
      assert.match(validated.governance.ingredientStepDigests?.qr ?? '', /^[0-9a-f]{64}$/);
      assert.ok(validated.editorial.utmUrl?.includes('utm_campaign=susecon-2027'));

      // Re-run with --changed-only: 0 renders fire when fingerprints and outputs match
      calls.length = 0;
      const secondExit = await bomCli(['run', bomPath], {
        rows: csvPath,
        outDir,
        changedOnly: true,
        renderRunner: fakeRunner,
      });
      assert.equal(secondExit, EXIT.OK);
      assert.equal(calls.length, 0);

      // Update only s1's headline -> 0 ingredients re-render, s2's 3 cells skip, only s1's 3 cells re-render
      await writeFile(
        csvPath,
        'id,headline,shortHeadline,publishAt\ns1,Zero Trust Kubernetes v2,Zero Trust,2027-05-10T09:00:00Z\ns2,Edge Linux Fleet,Edge Fleet,2027-05-11T09:00:00Z\n',
      );
      const thirdExit = await bomCli(['run', bomPath], {
        rows: csvPath,
        outDir,
        changedOnly: true,
        renderRunner: fakeRunner,
      });
      assert.equal(thirdExit, EXIT.OK);
      assert.equal(calls.filter((c) => c.kind === 'ingredient').length, 0);
      assert.equal(calls.filter((c) => c.kind === 'deliverable').length, 3);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('fetches Google Sheets bom.dataSource, records sourceSnapshot, emits preview snapshotDiff, and executes --writeback', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'lolly-bom-sheets-'));
    try {
      const bom: CampaignBomV1 = {
        ...sampleBom(),
        dataSource: {
          kind: 'google-sheets',
          spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
          range: "'Launch Sessions'!A2:F20",
          mapping: {
            keyColumn: 'Session ID',
            publishAtColumn: 'Publish At',
            fieldColumns: {
              headline: 'Title',
              shortHeadline: 'Short Title',
            },
            statusWritebackColumn: 'Status',
            urlWritebackColumn: 'URL',
          },
        },
      };
      const bomPath = join(dir, 'bom.json');
      const outDir = join(dir, 'dist');
      const v1CsvPath = join(dir, 'v1.csv');
      await writeFile(bomPath, JSON.stringify(bom, null, 2));
      await writeFile(
        v1CsvPath,
        'Session ID,Title,Short Title,Publish At,Status,URL\ns1,Keynote v1,Keynote,2027-05-10T09:00:00Z,,\ns2,Edge Workshop,Edge,2027-05-11T09:00:00Z,,\n',
      );

      let sheetValues: string[][] = [
        ['Session ID', 'Title', 'Short Title', 'Publish At', 'Status', 'URL'],
        ['s1', 'Keynote v1', 'Keynote', '2027-05-10T09:00:00Z', '', ''],
        ['s2', 'Edge Workshop', 'Edge', '2027-05-11T09:00:00Z', '', ''],
      ];
      const httpRequests: TabularHttpRequest[] = [];
      const mockTransport = async (req: TabularHttpRequest): Promise<Response> => {
        httpRequests.push(req);
        if (req.method === 'GET') {
          return new Response(
            JSON.stringify({ range: "'Launch Sessions'!A2:F10", values: sheetValues }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ totalUpdatedCells: 4 }), { status: 200 });
      };

      const fakeRunner = async (req: BomRenderRequest): Promise<void> => {
        await writeFile(req.outputPath, `${req.kind}:${req.id}`, 'utf8');
      };

      const runExit = await bomCli(['run', bomPath], {
        outDir,
        writeback: true,
        env: { LOLLY_GOOGLE_SHEETS_TOKEN: 'ya29.cli-sheet-token' },
        transport: mockTransport,
        renderRunner: fakeRunner,
      });
      assert.equal(runExit, EXIT.OK);

      const receipt = JSON.parse(await readFile(join(outDir, 'bom-receipt.json'), 'utf8')) as BomReceiptV1;
      assert.equal(receipt.sourceSnapshot?.schema, 'lolly/tabular-snapshot-v1');
      assert.equal(receipt.sourceSnapshot?.rows.length, 2);

      const wbReq = httpRequests.find((r) => r.method === 'POST');
      assert.ok(wbReq, 'Expected Google Sheets values:batchUpdate POST request');
      const wbBody = JSON.parse(wbReq.body ?? '{}') as { data: Array<{ range: string; values: string[][] }> };
      // Header is row 2 -> s1 is row 3, s2 is row 4; Status is col E, URL is col F
      assert.ok(wbBody.data.some((d) => d.range === "'Launch Sessions'!E3" && (d.values[0]?.[0] ?? '') === 'rendered'));
      assert.ok(wbBody.data.some((d) => d.range === "'Launch Sessions'!F3" && (d.values[0]?.[0] ?? '').includes('utm_campaign=susecon-2027')));

      const s1Url = wbBody.data.find((d) => d.range === "'Launch Sessions'!F3")?.values[0]?.[0] ?? '';
      const s2Url = wbBody.data.find((d) => d.range === "'Launch Sessions'!F4")?.values[0]?.[0] ?? '';

      // Modify only s1 in live sheet (keeping writeback values intact) and run preview
      sheetValues = [
        ['Session ID', 'Title', 'Short Title', 'Publish At', 'Status', 'URL'],
        ['s1', 'Keynote v2 Updated', 'Keynote', '2027-05-10T09:00:00Z', 'rendered', s1Url],
        ['s2', 'Edge Workshop', 'Edge', '2027-05-11T09:00:00Z', 'rendered', s2Url],
      ];

      const chunks: string[] = [];
      const origWrite = process.stdout.write;
      process.stdout.write = ((
        chunk: string | Uint8Array,
        encOrCb?: BufferEncoding | ((err?: Error | null) => void),
        cb?: (err?: Error | null) => void,
      ): boolean => {
        chunks.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
        const done = typeof encOrCb === 'function' ? encOrCb : cb;
        done?.(null);
        return true;
      }) as typeof process.stdout.write;
      try {
        beginCommand('bom', true);
        const previewExit = await bomCli(['preview', bomPath], {
          outDir,
          json: true,
          env: { LOLLY_GOOGLE_SHEETS_TOKEN: 'ya29.cli-sheet-token' },
          transport: mockTransport,
        });
        assert.equal(previewExit, EXIT.OK);
      } finally {
        process.stdout.write = origWrite;
        resetEnvelope();
      }

      const envelope = JSON.parse(chunks.join('')) as {
        ok: boolean;
        result: {
          sourceSnapshot: TabularSnapshotV1;
          snapshotDiff: TabularSnapshotDiffV1;
        };
      };
      assert.equal(envelope.ok, true);
      assert.equal(envelope.result.snapshotDiff.changed, true);
      assert.equal(envelope.result.snapshotDiff.modifiedRows.length, 1);
      assert.equal(envelope.result.snapshotDiff.modifiedRows[0]!.key, 's1');
      assert.equal(envelope.result.snapshotDiff.staleCellCoordinates.length, 3);

      // Also verify `--diff-rows=<csv>`
      const diffCsvExit = await bomCli(['preview', bomPath], {
        diffRows: v1CsvPath,
        env: { LOLLY_GOOGLE_SHEETS_TOKEN: 'ya29.cli-sheet-token' },
        transport: mockTransport,
      });
      assert.equal(diffCsvExit, EXIT.OK);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
