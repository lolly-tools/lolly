#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Diff a generated sitemap.xml and submit changed canonical URLs to IndexNow.
 *
 * IndexNow partners (Bing, Seznam, Naver, Yep and Yandex) automatically share
 * every submitted URL across all participating engines, whichever endpoint
 * receives the POST. Because Yandex is included in that co-sharing, keep
 * --execute strictly opt-in until you want active submission to every partner.
 * DuckDuckGo, Ecosia, Qwant, Yahoo! Japan and Startpage read Bing/Google/open
 * crawls directly via sitemap.xml, hreflang and og:locale without IndexNow.
 * Google Search does not support IndexNow.
 *
 * Usage:
 *   node scripts/submit-indexnow.ts --sitemap shells/web/public/info/sitemap.xml --dry-run
 *   INDEXNOW_KEY=<hex> node scripts/submit-indexnow.ts --sitemap ... --state .indexnow-state.json --execute
 *
 * Without --execute this only prints the planned payload. With --execute it
 * first verifies that https://<host>/<INDEXNOW_KEY>.txt serves the exact key
 * before posting batches of up to 10,000 URLs to https://api.indexnow.org/indexnow.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_BATCH_LIMIT = 10_000;

export interface SitemapEntry {
  url: string;
  lastmod: string | null;
}

export type IndexNowState = Record<string, string>;

/** Parse `<loc>` and optional `<lastmod>` entries restricted to one HTTPS host. */
export function parseSitemapEntries(xml: string, host: string): SitemapEntry[] {
  const seen = new Set<string>();
  const out: SitemapEntry[] = [];
  const blockRe = /<url\b[^>]*>([\s\S]*?)<\/url>/gi;
  for (const m of xml.matchAll(blockRe)) {
    const block = m[1]!;
    const loc = /<loc>\s*([^<\s]+)\s*<\/loc>/i.exec(block)?.[1];
    if (!loc) continue;
    let parsed: URL;
    try {
      parsed = new URL(loc);
    } catch {
      continue;
    }
    if (parsed.protocol !== 'https:' || parsed.host !== host) continue;
    if (seen.has(parsed.href)) continue;
    seen.add(parsed.href);
    const lastmod = /<lastmod>\s*([^<\s]+)\s*<\/lastmod>/i.exec(block)?.[1] ?? null;
    out.push({ url: parsed.href, lastmod });
  }
  return out;
}

/** Return URLs that are new or whose lastmod changed since `previous`. */
export function diffSitemapEntries(
  entries: SitemapEntry[],
  previous: IndexNowState,
): { changed: string[]; nextState: IndexNowState } {
  const changed: string[] = [];
  const nextState: IndexNowState = {};
  for (const entry of entries) {
    const stamp = entry.lastmod ?? 'present';
    nextState[entry.url] = stamp;
    if (previous[entry.url] !== stamp) changed.push(entry.url);
  }
  return { changed, nextState };
}

/** Split a URL list into batches no larger than `limit`. */
export function chunkUrls(urls: string[], limit = INDEXNOW_BATCH_LIMIT): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < urls.length; i += limit) chunks.push(urls.slice(i, i + limit));
  return chunks;
}

export interface SubmitOptions {
  host: string;
  key: string;
  urls: string[];
  execute: boolean;
  fetchImpl?: typeof fetch;
}

export interface SubmitResult {
  batches: number;
  submitted: number;
  dryRun: boolean;
  statuses: number[];
}

export async function submitIndexNow(opts: SubmitOptions): Promise<SubmitResult> {
  const doFetch = opts.fetchImpl ?? fetch;
  const keyLocation = `https://${opts.host}/${opts.key}.txt`;
  if (!/^[A-Za-z0-9-]{8,128}$/.test(opts.key)) {
    throw new Error('INDEXNOW_KEY must be 8 to 128 ASCII letters, digits or hyphens');
  }
  if (!opts.urls.length) {
    return { batches: 0, submitted: 0, dryRun: !opts.execute, statuses: [] };
  }
  const batches = chunkUrls(opts.urls);
  if (!opts.execute) {
    return { batches: batches.length, submitted: opts.urls.length, dryRun: true, statuses: [] };
  }

  const keyRes = await doFetch(keyLocation, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(15_000) });
  if (keyRes.status !== 200) {
    throw new Error(`key verification failed: ${keyLocation} returned HTTP ${keyRes.status}`);
  }
  const liveKey = (await keyRes.text()).trim();
  if (liveKey !== opts.key) {
    throw new Error(`key verification failed: ${keyLocation} body does not match INDEXNOW_KEY`);
  }

  const statuses: number[] = [];
  for (const urlList of batches) {
    const res = await doFetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: opts.host, key: opts.key, keyLocation, urlList }),
      signal: AbortSignal.timeout(30_000),
    });
    statuses.push(res.status);
    if (res.status < 200 || res.status >= 300) {
      const detail = await res.text().catch(() => '');
      throw new Error(`IndexNow POST failed with HTTP ${res.status}: ${detail.slice(0, 200)}`);
    }
  }
  return { batches: batches.length, submitted: opts.urls.length, dryRun: false, statuses };
}

function argValue(args: string[], flag: string): string | null {
  const idx = args.indexOf(flag);
  return idx >= 0 ? (args[idx + 1] ?? null) : null;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const sitemapPath = resolve(argValue(args, '--sitemap') ?? 'shells/web/public/info/sitemap.xml');
  const host = argValue(args, '--host') ?? 'lolly.tools';
  const statePath = argValue(args, '--state');
  const execute = args.includes('--execute');
  const key = (process.env.INDEXNOW_KEY ?? '').trim();

  if (!existsSync(sitemapPath)) {
    throw new Error(`sitemap not found: ${sitemapPath}`);
  }
  const xml = readFileSync(sitemapPath, 'utf8');
  const entries = parseSitemapEntries(xml, host);
  let previous: IndexNowState = {};
  if (statePath && existsSync(statePath)) {
    previous = JSON.parse(readFileSync(statePath, 'utf8')) as IndexNowState;
  }
  const { changed, nextState } = diffSitemapEntries(entries, previous);
  console.log(`indexnow: ${entries.length} canonical URLs on ${host}, ${changed.length} new or changed`);

  if (!execute) {
    console.log('indexnow: dry run (pass --execute with INDEXNOW_KEY to submit)');
    for (const u of changed.slice(0, 10)) console.log(`  would submit ${u}`);
    if (changed.length > 10) console.log(`  ... and ${changed.length - 10} more`);
    return;
  }
  if (!key) {
    throw new Error('INDEXNOW_KEY environment variable is required with --execute');
  }
  const result = await submitIndexNow({ host, key, urls: changed, execute: true });
  console.log(`indexnow: submitted ${result.submitted} URLs in ${result.batches} batch(es) (HTTP ${result.statuses.join(', ')})`);
  if (statePath) {
    writeFileSync(statePath, `${JSON.stringify(nextState, null, 2)}\n`, 'utf8');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(`indexnow: ${(err as Error).message}`);
    process.exit(1);
  });
}
