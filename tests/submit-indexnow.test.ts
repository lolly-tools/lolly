// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for scripts/submit-indexnow.ts (no network).
 *
 * Run directly: node --test tests/submit-indexnow.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkUrls,
  diffSitemapEntries,
  parseSitemapEntries,
  submitIndexNow,
} from '../scripts/submit-indexnow.ts';

const SAMPLE_SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://lolly.tools/</loc></url>
  <url><loc>https://lolly.tools/t/qr-code</loc><lastmod>2026-07-08</lastmod></url>
  <url><loc>https://lolly.tools/t/qr-code</loc><lastmod>2026-07-08</lastmod></url>
  <url><loc>https://lolly.ing/private</loc><lastmod>2027-01-01</lastmod></url>
  <url><loc>http://lolly.tools/insecure</loc></url>
</urlset>`;

test('parseSitemapEntries keeps unique HTTPS URLs on the target host only', () => {
  const entries = parseSitemapEntries(SAMPLE_SITEMAP, 'lolly.tools');
  assert.deepEqual(entries, [
    { url: 'https://lolly.tools/', lastmod: null },
    { url: 'https://lolly.tools/t/qr-code', lastmod: '2026-07-08' },
  ]);
});

test('diffSitemapEntries reports only new or updated URLs', () => {
  const entries = parseSitemapEntries(SAMPLE_SITEMAP, 'lolly.tools');
  const first = diffSitemapEntries(entries, {});
  assert.equal(first.changed.length, 2);
  const second = diffSitemapEntries(entries, first.nextState);
  assert.deepEqual(second.changed, []);
  const bumped = diffSitemapEntries(
    [{ url: 'https://lolly.tools/t/qr-code', lastmod: '2027-01-02' }],
    first.nextState,
  );
  assert.deepEqual(bumped.changed, ['https://lolly.tools/t/qr-code']);
});

test('chunkUrls splits lists at the IndexNow batch boundary', () => {
  assert.deepEqual(chunkUrls(['a', 'b', 'c'], 2), [['a', 'b'], ['c']]);
});

test('submitIndexNow verifies the live key file before posting and refuses mismatches', async () => {
  const sampleKey = 'example-indexnow-key';
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const okFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    calls.push({ url, method, body: init?.body ? String(init.body) : undefined });
    if (method === 'GET') return new Response(`${sampleKey}\n`, { status: 200 });
    return new Response('', { status: 202 });
  }) as typeof fetch;

  const res = await submitIndexNow({
    host: 'lolly.tools',
    key: sampleKey,
    urls: ['https://lolly.tools/t/qr-code'],
    execute: true,
    fetchImpl: okFetch,
  });
  assert.deepEqual(res, { batches: 1, submitted: 1, dryRun: false, statuses: [202] });
  assert.equal(calls[0]!.url, `https://lolly.tools/${sampleKey}.txt`);
  assert.equal(calls[1]!.url, 'https://api.indexnow.org/indexnow');

  const badKeyFetch = (async () => new Response('wrong-key', { status: 200 })) as typeof fetch;
  await assert.rejects(
    submitIndexNow({
      host: 'lolly.tools',
      key: sampleKey,
      urls: ['https://lolly.tools/t/qr-code'],
      execute: true,
      fetchImpl: badKeyFetch,
    }),
    /key verification failed/,
  );
});
