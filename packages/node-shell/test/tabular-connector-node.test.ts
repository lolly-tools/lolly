// SPDX-License-Identifier: MPL-2.0
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TabularHttpRequest } from '@lolly/engine';
import {
  TABULAR_MAX_RESPONSE_BYTES,
  assertAllowedTabularRequestUrl,
  fetchTabularSnapshotNode,
  writebackTabularStatusNode,
} from '../src/tabular-connector-node.ts';

describe('node-shell/tabular-connector-node', () => {
  it('enforces the strict HTTPS host allowlist and refuses redirects or oversized bodies', async () => {
    assert.ok(assertAllowedTabularRequestUrl('https://sheets.googleapis.com/v4/spreadsheets/abc1234567/values/A1'));
    assert.ok(assertAllowedTabularRequestUrl('https://api.airtable.com/v0/appAbCdEf12345678/Tasks'));
    assert.throws(() => assertAllowedTabularRequestUrl('http://sheets.googleapis.com/v4/x'), /non-HTTPS/);
    assert.throws(() => assertAllowedTabularRequestUrl('https://evil.example.com/v4/x'), /unlisted host/);
    assert.throws(() => assertAllowedTabularRequestUrl('https://sheets.googleapis.com:8443/v4/x'), /ports/);

    // Redirect response is refused
    await assert.rejects(
      fetchTabularSnapshotNode(
        { kind: 'google-sheets', spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms' },
        { googleApiKey: 'AIzaSecretValue' },
        {
          transport: async () => new Response('', { status: 302, headers: { location: 'https://evil.example.com' } }),
        },
      ),
      /redirect/i,
    );

    // Oversized body (> maxBytes) is refused
    await assert.rejects(
      fetchTabularSnapshotNode(
        { kind: 'google-sheets', spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms' },
        { googleApiKey: 'AIzaSecretValue' },
        {
          maxBytes: 64,
          transport: async () => new Response(JSON.stringify({ values: [['a'.repeat(200)]] }), { status: 200 }),
        },
      ),
      /exceeds the 64-byte cap/,
    );
    assert.equal(TABULAR_MAX_RESPONSE_BYTES, 10 * 1024 * 1024);
  });

  it('refuses local CSV/XLSX reads unless allowLocalFiles === true', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'lolly-tabular-node-'));
    try {
      const csvPath = join(dir, 'rows.csv');
      await writeFile(csvPath, 'id,headline\ns1,Hello\n', 'utf8');

      await assert.rejects(
        fetchTabularSnapshotNode({ kind: 'csv', path: csvPath }, {}),
        /allowLocalFiles/,
      );

      const snap = await fetchTabularSnapshotNode(
        { kind: 'csv', path: csvPath },
        {},
        { allowLocalFiles: true },
      );
      assert.equal(snap.rows.length, 1);
      assert.equal(snap.rows[0]!.key, 's1');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('paginates Airtable reads and sends chunked writebacks without leaking tokens on error', async () => {
    const seen: TabularHttpRequest[] = [];
    const desc = {
      kind: 'airtable' as const,
      baseId: 'appAbCdEf12345678',
      table: 'Sessions',
      statusWritebackColumn: 'Status',
      urlWritebackColumn: 'URL',
    };
    const snap = await fetchTabularSnapshotNode(
      desc,
      { airtableToken: 'patSuperSecretToken123' },
      {
        transport: async (req) => {
          seen.push(req);
          if (req.url.includes('offset=page2')) {
            return new Response(
              JSON.stringify({ records: [{ id: 'rec2', fields: { id: 's2', headline: 'Two' } }] }),
              { status: 200 },
            );
          }
          return new Response(
            JSON.stringify({
              records: [{ id: 'rec1', fields: { id: 's1', headline: 'One' } }],
              offset: 'page2',
            }),
            { status: 200 },
          );
        },
      },
    );
    assert.equal(snap.rows.length, 2);
    assert.equal(seen.length, 2);

    const wbCalls: TabularHttpRequest[] = [];
    const wbRes = await writebackTabularStatusNode(
      desc,
      snap,
      [
        { rowKey: 's1', status: 'rendered', url: 'https://cdn.example.com/s1.png' },
        { rowKey: 's2', status: 'rendered', url: 'https://cdn.example.com/s2.png' },
      ],
      { airtableToken: 'patSuperSecretToken123' },
      {
        transport: async (req) => {
          wbCalls.push(req);
          return new Response(JSON.stringify({ records: [] }), { status: 200 });
        },
      },
    );
    assert.equal(wbRes.updatedCount, 2);
    assert.equal(wbRes.requestsSent, 1);
    assert.equal(wbCalls[0]!.method, 'PATCH');

    // Secret redaction when remote returns HTTP error echoing token
    await assert.rejects(
      fetchTabularSnapshotNode(
        desc,
        { airtableToken: 'patSuperSecretToken123' },
        {
          transport: async () => new Response('Invalid token patSuperSecretToken123', { status: 401 }),
        },
      ),
      (err: Error) => !err.message.includes('patSuperSecretToken123') && err.message.includes('[REDACTED]'),
    );
  });
});
