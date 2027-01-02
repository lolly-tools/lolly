// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mintGscTokenFromWif, runSearchHealth } from '../scripts/check-search-health.ts';

test('skips cleanly when neither GSC nor Bing credentials are configured', async () => {
  const result = await runSearchHealth({}, async () => {
    throw new Error('fetch should not be called');
  });
  assert.equal(result.skipped, true);
  assert.match(result.output, /skipped/);
});

test('mints a 5-minute webmasters.readonly token via GitHub OIDC and queries sc-domain:lolly.tools', async () => {
  const calls: Array<{ url: string; method?: string; headers?: Record<string, string>; body?: string }> = [];
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, method: init?.method, headers, body: typeof init?.body === 'string' ? init.body : undefined });
    if (url.startsWith('https://oidc.example/token?')) {
      return new Response(JSON.stringify({ value: 'github-jwt' }), { status: 200 });
    }
    if (url === 'https://sts.googleapis.com/v1/token') {
      return new Response(JSON.stringify({ access_token: 'sts-token' }), { status: 200 });
    }
    if (url.includes(':generateAccessToken')) {
      return new Response(JSON.stringify({ accessToken: 'gsc-readonly-token' }), { status: 200 });
    }
    if (url.startsWith('https://www.googleapis.com/webmasters/v3/sites/')) {
      return new Response(JSON.stringify({
        rows: [{ keys: ['open source brand portal'], clicks: 12, impressions: 340, position: 4.25 }],
      }), { status: 200 });
    }
    throw new Error(`unexpected URL: ${url}`);
  }) as typeof fetch;

  const env = {
    GSC_WIF_PROVIDER: 'projects/123/locations/global/workloadIdentityPools/github-lolly/providers/github-actions',
    GSC_SERVICE_ACCOUNT: 'gsc-reader@house-of-brandy.iam.gserviceaccount.com',
    ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example/token?api-version=2.0',
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'req-secret',
  };

  const token = await mintGscTokenFromWif(env, mockFetch);
  assert.equal(token, 'gsc-readonly-token');
  assert.equal(calls[0]?.url, 'https://oidc.example/token?api-version=2.0&audience=%2F%2Fiam.googleapis.com%2Fprojects%2F123%2Flocations%2Fglobal%2FworkloadIdentityPools%2Fgithub-lolly%2Fproviders%2Fgithub-actions');
  assert.equal(calls[0]?.headers?.Authorization, 'Bearer req-secret');
  const iamBody = JSON.parse(calls[2]?.body ?? '{}') as { scope: string[]; lifetime: string };
  assert.deepEqual(iamBody, { scope: ['https://www.googleapis.com/auth/webmasters.readonly'], lifetime: '300s' });

  calls.length = 0;
  const result = await runSearchHealth(env, mockFetch);
  assert.equal(result.skipped, false);
  assert.ok(calls[3]?.url.includes(encodeURIComponent('sc-domain:lolly.tools')));
  assert.match(result.output, /open source brand portal \| 12 \| 340 \| 4\.3/);
  assert.ok(!result.output.includes('gsc-readonly-token'));
  assert.ok(!result.output.includes('sts-token'));
  assert.ok(!result.output.includes('github-jwt'));
});

test('falls back to explicit GSC_ACCESS_TOKEN when WIF variables are absent', async () => {
  const seen: string[] = [];
  const mockFetch = (async (input: string | URL | Request): Promise<Response> => {
    seen.push(String(input));
    return new Response(JSON.stringify({ rows: [] }), { status: 200 });
  }) as typeof fetch;

  const result = await runSearchHealth({ GSC_ACCESS_TOKEN: 'manual-token' }, mockFetch);
  assert.equal(result.skipped, false);
  assert.equal(seen.length, 1);
  assert.ok(seen[0]?.includes(encodeURIComponent('sc-domain:lolly.tools')));
  assert.match(result.output, /No query rows returned\./);
});
