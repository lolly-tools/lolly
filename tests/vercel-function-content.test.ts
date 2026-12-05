// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { matchesGlob } from 'node:path';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const { includeFiles, excludeFiles } = config.functions['api/mcp/**'];

test('MCP includes compressed emoji packs without also forcing raw bundles into the function', () => {
  // Vercel adds includeFiles before tracing; excludeFiles only filters the trace.
  // A broad community/** include therefore defeats the raw-bundle exclusion.
  assert.ok(includeFiles.length <= 256, 'Vercel limits function glob length');
  const names = readdirSync(new URL('../community/emoji-packs/', import.meta.url))
    .filter(name => name.endsWith('.json.gz')).map(name => name.slice(0, -3));
  assert.ok(names.length >= 7);
  for (const name of names) {
    const raw = `community/emoji-packs/${name}`;
    assert.equal(matchesGlob(raw, includeFiles), false, raw);
    assert.equal(matchesGlob(raw, excludeFiles), true, raw);
    assert.equal(matchesGlob(`${raw}.gz`, includeFiles), true, `${raw}.gz`);
    assert.equal(matchesGlob(`${raw}.gz`, excludeFiles), false, `${raw}.gz`);
  }
  for (const required of [
    'profiles.json', 'community/emoji-packs/index.json',
    'skills/lolly/SKILL.md', 'skills/lolly/reference/design-system.md',
    'community/agenda/tool.json', 'community/agenda/presentation.js',
    'community/street-map/data/example.json', 'community/_shared/math.js',
    'brands/lolly-start/tools/voice-recorder/tool.json',
    'brands/lolly-start/catalog/assets/index.json', 'brands/lolly-start/catalog/fonts/ttf/example.ttf',
    'brands/lolly-start/catalog/tools/index.json', 'brands/lolly-start/catalog/previews/agenda.svg',
    'brands/lolly-start/catalog/previews/agenda.json', 'packages/node-shell/wasm/jxl/codec.wasm',
    'packages/node-shell/wasm/adobe-psd/adobe-psd.wasm',
    'packages/node-shell/wasm/adobe-psd/LICENSES.txt',
    'packages/node-shell/wasm/geometry-kernel/geometry-kernel.wasm',
    'packages/node-shell/wasm/geometry-kernel/geometry-clip.wasm',
    'packages/node-shell/wasm/geometry-kernel/geometry-fit-portable.wasm',
    'packages/node-shell/wasm/layout-kernel/layout-kernel.wasm',
    'packages/node-shell/wasm/layout-kernel/LICENSE',
    'packages/node-shell/wasm/skera/skera.wasm',
    'packages/node-shell/wasm/skera/LICENSES.txt',
    'shells/web/public/fonts/SUSE[wght].ttf',
    'shells/web/public/fonts/SUSEMono[wght].ttf',
  ]) assert.equal(matchesGlob(required, includeFiles), true, required);
  assert.equal(matchesGlob('brands/suse/catalog/assets/index.json', includeFiles), false);
  assert.equal(matchesGlob('brands/lolly-start/catalog/previews/agenda.png', includeFiles), false, 'compact SVG/JSON preview glob must not include PNG thumbnails');
});

test('the upload keeps the gzipped emoji bundles the site build inflates', () => {
  // The bundles are committed gzipped and the static build writes them out in full
  // (materializeInto), so an ignore rule that drops them ships a site with no sets.
  const ignored = readFileSync(new URL('../.vercelignore', import.meta.url), 'utf8')
    .split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  for (const rule of ignored) {
    assert.equal(matchesGlob('community/emoji-packs/twemoji-color.json.gz', rule.replace(/^\//, '')), false, rule);
  }
});
