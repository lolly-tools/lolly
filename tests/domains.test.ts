// SPDX-License-Identifier: MPL-2.0
/**
 * Holds deploy/domains.json in step with vercel.json and index.html's
 * canonical-origin guard, and exercises scripts/check-domains.ts offline.
 *
 * Run directly: node --test tests/domains.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkSitemapHreflangPairs,
  classifyDomainResponse,
  extractCanonical,
  extractJsonLdTypes,
  loadDomainTable,
} from '../scripts/check-domains.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vercel = JSON.parse(readFileSync(resolve(ROOT, 'vercel.json'), 'utf8')) as {
  redirects: Array<{ source: string; destination: string; has?: Array<{ type: string; value: string }> }>;
};
const indexHtml = readFileSync(resolve(ROOT, 'shells/web/index.html'), 'utf8');

test('deploy/domains.json parkedAliasTlds matches vercel.json and excludes lolly.ing', () => {
  const table = loadDomainTable();
  const family = vercel.redirects.find(
    (r) => r.destination === `${table.canonicalOrigin}/:path*` && r.has?.some((h) => h.value.startsWith('.*lolly')),
  );
  assert.ok(family, 'vercel.json keeps a domain-family redirect');
  const redirected = /\(([a-z|]+)\)/.exec(family.has![0]!.value)![1]!.split('|').sort();
  assert.deepEqual([...table.parkedAliasTlds].sort(), redirected);
  assert.equal(table.parkedAliasTlds.includes('ing'), false, 'lolly.ing is a private instance');
});

test('deploy/domains.json lists lolly.tools as the sole canonical host', () => {
  const table = loadDomainTable();
  const canonicals = table.domains.filter((d) => d.role === 'canonical');
  assert.deepEqual(canonicals.map((d) => d.host), ['lolly.tools']);
});

test('shells/web/index.html carries the unified JSON-LD entity graph required by domains.json', () => {
  const table = loadDomainTable();
  const canon = table.domains.find((d) => d.host === 'lolly.tools')!;
  const { types, errors } = extractJsonLdTypes(indexHtml);
  assert.deepEqual(errors, []);
  for (const wanted of canon.requiredJsonLdTypes ?? []) {
    assert.ok(types.includes(wanted), `index.html JSON-LD missing @type ${wanted}`);
  }
  assert.equal(extractCanonical(indexHtml), canon.expectedCanonical);
});

test('classifyDomainResponse rejects temporary 302 redirects and wrong targets', () => {
  const rule = {
    host: 'www.lolly.work',
    role: 'redirect' as const,
    expectedStatus: [301, 308],
    expectedLocation: 'https://lolly.tools/info/start/what-lolly-work-does-today.html',
  };
  assert.deepEqual(
    classifyDomainResponse(rule, { status: 301, location: rule.expectedLocation }),
    [],
  );
  const temp = classifyDomainResponse(rule, { status: 302, location: rule.expectedLocation });
  assert.equal(temp.length, 1);
  assert.match(temp[0]!, /HTTP 302/);
});

test('checkSitemapHreflangPairs accepts reciprocal pairs and flags one-way links', () => {
  const good = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>https://lolly.tools/info/</loc>
    <xhtml:link rel="alternate" hreflang="en" href="https://lolly.tools/info/"/>
    <xhtml:link rel="alternate" hreflang="de" href="https://lolly.tools/info/de/"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="https://lolly.tools/info/"/>
  </url>
  <url>
    <loc>https://lolly.tools/info/de/</loc>
    <xhtml:link rel="alternate" hreflang="en" href="https://lolly.tools/info/"/>
    <xhtml:link rel="alternate" hreflang="de" href="https://lolly.tools/info/de/"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="https://lolly.tools/info/"/>
  </url>
</urlset>`;
  assert.deepEqual(checkSitemapHreflangPairs(good), []);

  const broken = good.replace(
    '    <xhtml:link rel="alternate" hreflang="en" href="https://lolly.tools/info/"/>\n    <xhtml:link rel="alternate" hreflang="de" href="https://lolly.tools/info/de/"/>',
    '    <xhtml:link rel="alternate" hreflang="en" href="https://lolly.tools/info/"/>',
  );
  assert.equal(checkSitemapHreflangPairs(broken).length, 1);
});
