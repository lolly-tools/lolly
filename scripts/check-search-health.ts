#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Server-side, cookie-free aggregate search health report for lolly.tools.
 *
 * Reads aggregate totals only from optional credentials in the environment:
 *   GSC_ACCESS_TOKEN         OAuth bearer token scoped to webmasters.readonly
 *   GSC_SITE_URL             Defaults to https://lolly.tools/
 *   BING_WEBMASTER_API_KEY   Bing Webmaster API key
 *   BING_SITE_URL            Defaults to https://lolly.tools/
 *
 * When neither secret is set, prints a clear note and exits 0 so scheduled CI
 * stays green until credentials are added. Never fabricates metrics and never
 * adds client-side tracking.
 */
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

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

async function reportGsc(token: string, siteUrl: string): Promise<string[]> {
  const endDate = isoDateDaysAgo(2);
  const startDate = isoDateDaysAgo(30);
  const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const res = await fetch(endpoint, {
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

async function reportBing(apiKey: string, siteUrl: string): Promise<string[]> {
  const endpoint = `https://ssl.bing.com/webmaster/api.svc/json/GetQueryStats?apikey=${encodeURIComponent(apiKey)}&siteUrl=${encodeURIComponent(siteUrl)}`;
  const res = await fetch(endpoint, { method: 'GET', signal: AbortSignal.timeout(20_000) });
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

async function main(): Promise<void> {
  const gscToken = (process.env.GSC_ACCESS_TOKEN ?? '').trim();
  const bingKey = (process.env.BING_WEBMASTER_API_KEY ?? '').trim();
  const sections: string[] = [];

  if (!gscToken && !bingKey) {
    console.log('search-health: skipped (neither GSC_ACCESS_TOKEN nor BING_WEBMASTER_API_KEY is set)');
    return;
  }
  if (gscToken) {
    sections.push(...(await reportGsc(gscToken, process.env.GSC_SITE_URL ?? 'https://lolly.tools/')), '');
  }
  if (bingKey) {
    sections.push(...(await reportBing(bingKey, process.env.BING_SITE_URL ?? 'https://lolly.tools/')), '');
  }

  const out = `${sections.join('\n')}\n`;
  console.log(out);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) appendFileSync(summaryPath, out, 'utf8');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(`search-health: ${(err as Error).message}`);
    process.exit(1);
  });
}
