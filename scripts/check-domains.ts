#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Live domain routing, canonical, JSON-LD and hreflang checker driven by
 * deploy/domains.json.
 *
 * Usage:
 *   node scripts/check-domains.ts                 # probe every domain in deploy/domains.json
 *   node scripts/check-domains.ts --only lolly.tools
 *   node scripts/check-domains.ts --json          # emit machine-readable JSON report
 *
 * Redirects are never followed automatically (`redirect: 'manual'`), so a
 * temporary 302 or an unnecessary redirect hop is caught explicitly instead of
 * hidden behind a final 200.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export type DomainRole = 'canonical' | 'redirect' | 'demo' | 'instance';

export interface DomainRule {
  host: string;
  role: DomainRole;
  expectedStatus: number[];
  expectedLocation?: string;
  expectedCanonical?: string;
  expectedBacklink?: string;
  requiredJsonLdTypes?: string[];
  checkSitemapHreflang?: boolean;
  notes?: string;
}

export interface DomainTable {
  canonicalOrigin: string;
  domains: DomainRule[];
  parkedAliasTlds: string[];
}

export interface DomainResponse {
  status: number;
  location?: string | null;
  body?: string | null;
}

export interface DomainCheckResult {
  host: string;
  role: DomainRole;
  status: number | null;
  location: string | null;
  problems: string[];
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_TABLE = resolve(ROOT, 'deploy/domains.json');

export function loadDomainTable(path = DEFAULT_TABLE): DomainTable {
  return JSON.parse(readFileSync(path, 'utf8')) as DomainTable;
}

/** Extract every `@type` string across top-level objects and `@graph` arrays. */
export function extractJsonLdTypes(html: string): { types: string[]; errors: string[] } {
  const types: string[] = [];
  const errors: string[] = [];
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(re)) {
    try {
      const parsed = JSON.parse(match[1]!.trim()) as Record<string, unknown> | Array<Record<string, unknown>>;
      const nodes = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed['@graph'])
          ? (parsed['@graph'] as Array<Record<string, unknown>>)
          : [parsed];
      for (const node of nodes) {
        const t = node?.['@type'];
        if (typeof t === 'string') types.push(t);
        else if (Array.isArray(t)) {
          for (const item of t) if (typeof item === 'string') types.push(item);
        }
      }
    } catch (err) {
      errors.push(`invalid JSON-LD block: ${(err as Error).message}`);
    }
  }
  return { types, errors };
}

/** Extract the first `<link rel="canonical" href="...">` value. */
export function extractCanonical(html: string): string | null {
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (/\brel=["']canonical["']/i.test(tag)) {
      const href = /\bhref=["']([^"']+)["']/i.exec(tag);
      if (href) return href[1]!;
    }
  }
  return null;
}

/**
 * Verify that every hreflang alternate group in a sitemap XML document is
 * reciprocal: if URL A lists B, URL B must list A (when B is itself in the sitemap).
 */
export function checkSitemapHreflangPairs(xml: string): string[] {
  const problems: string[] = [];
  const byLoc = new Map<string, Map<string, string>>();
  const blockRe = /<url\b[^>]*>([\s\S]*?)<\/url>/gi;
  for (const m of xml.matchAll(blockRe)) {
    const block = m[1]!;
    const loc = /<loc>\s*([^<\s]+)\s*<\/loc>/i.exec(block)?.[1];
    if (!loc) continue;
    const links = new Map<string, string>();
    const altRe = /<xhtml:link\b[^>]*>/gi;
    for (const a of block.matchAll(altRe)) {
      const tag = a[0];
      if (!/\brel=["']alternate["']/i.test(tag)) continue;
      const lang = /\bhreflang=["']([^"']+)["']/i.exec(tag)?.[1];
      const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1];
      if (lang && href) links.set(lang, href);
    }
    if (links.size > 0) byLoc.set(loc, links);
  }
  if (byLoc.size === 0) {
    return ['sitemap contains zero hreflang entries'];
  }
  for (const [loc, links] of byLoc) {
    if (!links.has('x-default')) {
      problems.push(`missing x-default hreflang on ${loc}`);
      if (problems.length >= 20) break;
    }
    for (const [lang, href] of links) {
      if (lang === 'x-default') continue;
      const peer = byLoc.get(href);
      if (!peer) continue;
      const values = new Set(peer.values());
      if (!values.has(loc)) {
        problems.push(`non-reciprocal hreflang: ${loc} lists ${href} (${lang}), but peer does not link back`);
        if (problems.length >= 20) break;
      }
    }
    if (problems.length >= 20) break;
  }
  return problems;
}

/** Classify one HTTP response against its rule in deploy/domains.json. */
export function classifyDomainResponse(rule: DomainRule, res: DomainResponse): string[] {
  const problems: string[] = [];
  if (!rule.expectedStatus.includes(res.status)) {
    problems.push(`HTTP ${res.status}: expected ${rule.expectedStatus.join(' or ')}`);
  }
  if (rule.expectedLocation) {
    const loc = res.location ?? '';
    if (loc !== rule.expectedLocation) {
      problems.push(`Location ${loc ? JSON.stringify(loc) : '(none)'}: expected ${JSON.stringify(rule.expectedLocation)}`);
    }
  }
  const body = res.body ?? null;
  if (body === null) return problems;

  if (rule.expectedCanonical) {
    const actual = extractCanonical(body);
    if (actual !== rule.expectedCanonical) {
      problems.push(`canonical ${actual ? JSON.stringify(actual) : '(none)'}: expected ${JSON.stringify(rule.expectedCanonical)}`);
    }
  }
  if (rule.expectedBacklink && !body.includes(rule.expectedBacklink)) {
    problems.push(`missing backlink to ${rule.expectedBacklink}`);
  }
  if (rule.requiredJsonLdTypes?.length) {
    const { types, errors } = extractJsonLdTypes(body);
    for (const err of errors) problems.push(err);
    for (const wanted of rule.requiredJsonLdTypes) {
      if (!types.includes(wanted)) {
        problems.push(`missing JSON-LD @type "${wanted}" (found: ${[...new Set(types)].join(', ') || 'none'})`);
      }
    }
  }
  return problems;
}

async function probeRule(rule: DomainRule, fetchImpl: typeof fetch, timeoutMs: number): Promise<DomainCheckResult> {
  const url = `https://${rule.host}/`;
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = rule.expectedCanonical || rule.expectedBacklink || rule.requiredJsonLdTypes?.length
      ? await res.text()
      : null;
    const location = res.headers.get('location');
    const problems = classifyDomainResponse(rule, { status: res.status, location, body });

    if (rule.checkSitemapHreflang && res.status === 200) {
      const sitemapRes = await fetchImpl(`${url}info/sitemap.xml`, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (sitemapRes.status !== 200) {
        problems.push(`sitemap HTTP ${sitemapRes.status}: expected 200`);
      } else {
        const xml = await sitemapRes.text();
        problems.push(...checkSitemapHreflangPairs(xml));
      }
    }
    return { host: rule.host, role: rule.role, status: res.status, location, problems };
  } catch (err) {
    return { host: rule.host, role: rule.role, status: null, location: null, problems: [`fetch failed: ${(err as Error).message}`] };
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const onlyIdx = args.indexOf('--only');
  const onlyHost = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
  const table = loadDomainTable();
  const rules = onlyHost ? table.domains.filter((d) => d.host === onlyHost) : table.domains;
  if (!rules.length) {
    console.error(`No domain matching ${JSON.stringify(onlyHost)} in deploy/domains.json`);
    process.exitCode = 2;
    return;
  }

  const results: DomainCheckResult[] = [];
  for (const rule of rules) {
    results.push(await probeRule(rule, fetch, 20_000));
  }
  if (asJson) {
    console.log(JSON.stringify({ canonicalOrigin: table.canonicalOrigin, results }, null, 2));
  } else {
    for (const r of results) {
      if (!r.problems.length) {
        console.log(`  ok    ${r.host} (${r.role}, HTTP ${r.status}${r.location ? ` -> ${r.location}` : ''})`);
      } else {
        console.error(`  FAIL  ${r.host} (${r.role})`);
        for (const p of r.problems) console.error(`          ${p}`);
      }
    }
  }
  if (results.some((r) => r.problems.length > 0)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main();
}
