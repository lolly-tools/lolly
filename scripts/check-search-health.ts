#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Server-side, cookie-free aggregate search health report for lolly.tools.
 *
 * Reads aggregate totals only from optional credentials in the environment:
 *   GSC_WIF_PROVIDER         GCP Workload Identity Provider resource name
 *   GSC_SERVICE_ACCOUNT      Read-only GCP service account email for keyless OIDC auth
 *   GSC_ACCESS_TOKEN         Optional short-lived OAuth bearer token (webmasters.readonly)
 *   GSC_SITE_URL             Defaults to sc-domain:lolly.tools
 *   BING_WEBMASTER_API_KEY   Bing Webmaster API key
 *   BING_SITE_URL            Defaults to https://lolly.tools/
 *
 * When WIF variables are configured inside GitHub Actions on main, mints a
 * 5-minute webmasters.readonly token directly in memory with zero stored keys
 * and zero third-party actions. When no credentials are set, prints a clear
 * note and exits 0 so scheduled CI stays green. Never fabricates metrics and
 * never adds client-side tracking.
 */
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const DEFAULT_GSC_SITE_URL = 'sc-domain:lolly.tools';
const DEFAULT_BING_SITE_URL = 'https://lolly.tools/';

export interface SearchHealthEnv {
  GSC_WIF_PROVIDER?: string;
  GSC_SERVICE_ACCOUNT?: string;
  GSC_ACCESS_TOKEN?: string;
  GSC_SITE_URL?: string;
  BING_WEBMASTER_API_KEY?: string;
  BING_SITE_URL?: string;
  ACTIONS_ID_TOKEN_REQUEST_URL?: string;
  ACTIONS_ID_TOKEN_REQUEST_TOKEN?: string;
}

export async function mintGscTokenFromWif(
  env: SearchHealthEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const provider = (env.GSC_WIF_PROVIDER ?? '').trim();
  const serviceAccount = (env.GSC_SERVICE_ACCOUNT ?? '').trim();
  const requestUrl = (env.ACTIONS_ID_TOKEN_REQUEST_URL ?? '').trim();
  const requestToken = (env.ACTIONS_ID_TOKEN_REQUEST_TOKEN ?? '').trim();
  if (!provider || !serviceAccount || !requestUrl || !requestToken) {
    throw new Error('WIF auth requires GSC_WIF_PROVIDER, GSC_SERVICE_ACCOUNT, and GitHub OIDC env');
  }
  const audience = `//iam.googleapis.com/${provider}`;
  const sep = requestUrl.includes('?') ? '&' : '?';
  const oidcRes = await fetchImpl(`${requestUrl}${sep}audience=${encodeURIComponent(audience)}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${requestToken}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!oidcRes.ok) {
    throw new Error(`GitHub OIDC token request returned HTTP ${oidcRes.status}`);
  }
  const oidcData = (await oidcRes.json()) as { value?: string };
  if (!oidcData.value) throw new Error('GitHub OIDC token response omitted value');

  const stsRes = await fetchImpl('https://sts.googleapis.com/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
      audience,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      subjectToken: oidcData.value,
      subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!stsRes.ok) {
    throw new Error(`Google STS token exchange returned HTTP ${stsRes.status}`);
  }
  const stsData = (await stsRes.json()) as { access_token?: string };
  if (!stsData.access_token) throw new Error('Google STS response omitted access_token');

  const iamUrl = `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(serviceAccount)}:generateAccessToken`;
  const iamRes = await fetchImpl(iamUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stsData.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ scope: [GSC_SCOPE], lifetime: '300s' }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!iamRes.ok) {
    throw new Error(`IAM generateAccessToken returned HTTP ${iamRes.status}`);
  }
  const iamData = (await iamRes.json()) as { accessToken?: string };
  if (!iamData.accessToken) throw new Error('IAM generateAccessToken response omitted accessToken');
  return iamData.accessToken;
}

interface GscRow {
  keys?: string[];
  clicks?: number;
  impressions?: number;
  position?: number;
}

interface BingRow {
  Query?: string;
  Clicks?: number;
  Impressions?: number;
  AvgImpressionPosition?: number;
}

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

async function reportGsc(token: string, siteUrl: string, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const endDate = isoDateDaysAgo(2);
  const startDate = isoDateDaysAgo(30);
  const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ startDate, endDate, dimensions: ['query'], rowLimit: 25 }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    throw new Error(`Search Console API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { rows?: GscRow[] };
  const rows = data.rows ?? [];
  const lines = [`## Google Search Console (${startDate} to ${endDate})`, ''];
  if (!rows.length) {
    lines.push('No query rows returned.');
    return lines;
  }
  lines.push('| Query | Clicks | Impressions | Avg position |', '|---|---:|---:|---:|');
  for (const row of rows) {
    lines.push(`| ${row.keys?.[0] ?? ''} | ${row.clicks ?? 0} | ${row.impressions ?? 0} | ${(row.position ?? 0).toFixed(1)} |`);
  }
  return lines;
}

async function reportBing(apiKey: string, siteUrl: string, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const endpoint = `https://ssl.bing.com/webmaster/api.svc/json/GetQueryStats?apikey=${encodeURIComponent(apiKey)}&siteUrl=${encodeURIComponent(siteUrl)}`;
  const res = await fetchImpl(endpoint, { method: 'GET', signal: AbortSignal.timeout(20_000) });
  if (!res.ok) {
    throw new Error(`Bing Webmaster API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { d?: BingRow[] };
  const rows = (data.d ?? []).slice(0, 25);
  const lines = ['## Bing Webmaster Tools (top 25 queries)', ''];
  if (!rows.length) {
    lines.push('No query rows returned.');
    return lines;
  }
  lines.push('| Query | Clicks | Impressions | Avg position |', '|---|---:|---:|---:|');
  for (const row of rows) {
    lines.push(`| ${row.Query ?? ''} | ${row.Clicks ?? 0} | ${row.Impressions ?? 0} | ${(row.AvgImpressionPosition ?? 0).toFixed(1)} |`);
  }
  return lines;
}

export async function runSearchHealth(
  env: SearchHealthEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<{ skipped: boolean; output: string }> {
  const hasWif = Boolean((env.GSC_WIF_PROVIDER ?? '').trim() && (env.GSC_SERVICE_ACCOUNT ?? '').trim());
  let gscToken = (env.GSC_ACCESS_TOKEN ?? '').trim();
  const bingKey = (env.BING_WEBMASTER_API_KEY ?? '').trim();
  const sections: string[] = [];

  if (!gscToken && !hasWif && !bingKey) {
    return {
      skipped: true,
      output: 'search-health: skipped (neither GSC_WIF_PROVIDER/GSC_SERVICE_ACCOUNT, GSC_ACCESS_TOKEN, nor BING_WEBMASTER_API_KEY is set)',
    };
  }
  if (!gscToken && hasWif) {
    gscToken = await mintGscTokenFromWif(env, fetchImpl);
  }
  if (gscToken) {
    const gscSite = (env.GSC_SITE_URL ?? '').trim() || DEFAULT_GSC_SITE_URL;
    sections.push(...(await reportGsc(gscToken, gscSite, fetchImpl)), '');
  }
  if (bingKey) {
    const bingSite = (env.BING_SITE_URL ?? '').trim() || DEFAULT_BING_SITE_URL;
    sections.push(...(await reportBing(bingKey, bingSite, fetchImpl)), '');
  }

  return { skipped: false, output: `${sections.join('\n')}\n` };
}

async function main(): Promise<void> {
  const result = await runSearchHealth(process.env);
  console.log(result.output);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!result.skipped && summaryPath) appendFileSync(summaryPath, result.output, 'utf8');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(`search-health: ${(err as Error).message}`);
    process.exit(1);
  });
}
