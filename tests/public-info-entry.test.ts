// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const homepage = 'https://lolly.tools/info/';

test('public listings send readers to static Info and keep app links separate', () => {
  for (const path of ['chatgpt/.codex-plugin/plugin.json', 'codex/lolly/plugin.json', 'copilot/lolly/manifest.json']) {
    const listing = JSON.parse(read('integrations/' + path));
    assert.equal(listing.homepage, homepage, path);
    if (path.startsWith('chatgpt/')) assert.equal(listing.interface.websiteURL, homepage);
  }
  assert.equal(read('README.md').match(/\]\((https:[^)]+)\)/)?.[1], homepage);
  const html = read('shells/web/index.html');
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(block?.[1]);
  const ld = JSON.parse(block[1]) as { url?: string; '@graph'?: Array<{ '@type'?: string; url?: string }> };
  const app = ld['@graph']?.find((n) => n['@type'] === 'WebApplication') ?? ld;
  assert.equal(app.url, homepage);
  assert.ok(html.includes('rel="canonical" href="https://lolly.tools/"'));
});
