// SPDX-License-Identifier: MPL-2.0
/**
 * Tools whose work moved into a view built into the app (Convert Image and Convert
 * Font into Convert). The tool keeps its id and keeps opening with values; a bare
 * open goes to the view; the view has a card in the Utilities tab.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RETIRED_INTO_VIEW } from '../shells/web/src/lib/tool-retired-views.ts';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('Convert Image and Convert Font retire into the Convert view', () => {
  assert.deepEqual(RETIRED_INTO_VIEW['convert-image'], { route: '#/convert', name: 'Convert' });
  assert.deepEqual(RETIRED_INTO_VIEW['font-convert'], { route: '#/convert', name: 'Convert' });
});

test('each retired tool stays in the catalog, unlisted, with no tool successor', () => {
  for (const id of Object.keys(RETIRED_INTO_VIEW)) {
    const manifest = JSON.parse(read(`community/${id}/tool.json`)) as Record<string, unknown>;
    assert.equal(manifest.id, id);
    assert.equal(manifest.deprecated, true, `${id} is retired`);
    assert.equal(manifest.listed, false, `${id} is not offered in the gallery`);
    assert.equal(manifest.replacedBy, undefined, `${id} moved into a view, so no tool replaces it`);
    assert.ok(manifest.hooks, `${id} still runs for links, saved projects and the CLI`);
  }
});

test('each view a tool retired into is a route the app answers', () => {
  const main = read('shells/web/src/main.ts');
  for (const { route } of Object.values(RETIRED_INTO_VIEW)) {
    const segment = route.replace(/^#\//, '');
    assert.match(route, /^#\/[a-z-]+$/);
    assert.ok(main.includes(`if (parts[0] === '${segment}')`), `${route} is routed`);
  }
});

test('only a bare open goes to the view; an open with a query still opens the tool', () => {
  const main = read('shells/web/src/main.ts');
  assert.match(main, /const retiredIntoView = \(id: string, query: string \| undefined\)[^\n]*\n\s*!query && Object\.hasOwn\(RETIRED_INTO_VIEW, id\) \? RETIRED_INTO_VIEW\[id\] : undefined;/);
  // Both spellings of a tool address ask: the hash route and the /t/<id> path.
  assert.match(main, /const view = retiredIntoView\(parts\[1\], query\);\n\s*if \(view\) \{ history\.replaceState\(history\.state, '', view\.route\); return parseRoute\(\); \}/);
  assert.match(main, /const view = retiredIntoView\(pathParts\[1\]!, window\.location\.search\.slice\(1\)\);\n\s*if \(view\) \{ history\.replaceState\(history\.state, '', `\/\$\{view\.route\}`\); return parseRoute\(\); \}/);
});

test('the Convert view has a card in the Utilities tab', () => {
  const gallery = read('shells/web/src/views/gallery.ts');
  assert.match(gallery, /id: 'convert', href: '#\/convert', icon: 'convert', name: t\('Convert'\)/);
});

test('a retired tool opened with values says where the work now lives', () => {
  const setup = read('shells/web/src/views/tool/setup.ts');
  assert.match(setup, /RETIRED_INTO_VIEW\[toolId\]/);
  assert.match(setup, /viewRoute: successorView\?\.route/);
});
