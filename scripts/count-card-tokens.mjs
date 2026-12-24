// SPDX-License-Identifier: MPL-2.0
// From the repo root, use a temporary package directory to avoid changing the workspace:
// dir=$(mktemp -d)
// npm install --prefix "$dir" --ignore-scripts gpt-tokenizer@4.1.2
// NODE_PATH="$dir/node_modules" node scripts/count-card-tokens.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { encode } = createRequire(import.meta.url)('gpt-tokenizer/encoding/o200k_base');
const guide = readFileSync(new URL('../docs/collaborating-with-agents.md', import.meta.url), 'utf8');
const svg = guide.match(/^<svg [^\n]*>Meet us in Leeds<\/text><\/svg>$/m)?.[0];
assert.ok(svg, 'Missing one-line city example in the guide');
const cities = 'Leeds London York Manchester Liverpool Bristol Birmingham Cardiff Glasgow Edinburgh'.split(
  ' ',
);
const rows = cities.map((city) => ({
  city,
  svg: encode(svg.replace('Leeds', city)).length,
  headline: encode('Meet us in ' + city).length,
}));
console.table(rows);
for (const row of rows) {
  assert.equal(row.svg, 72);
  assert.equal(row.headline, 4);
}
console.log('o200k_base · sample text only', {
  svg: rows.reduce((sum, row) => sum + row.svg, 0),
  headline: rows.reduce((sum, row) => sum + row.headline, 0),
});
