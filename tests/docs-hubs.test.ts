// SPDX-License-Identifier: MPL-2.0
/**
 * The hubs over the generated pages: /info/formats/, /info/convert/ and /info/music/
 * (docs/hub-pages.ts), and the instruction on each conversion page.
 *
 *  - each format and each conversion is on its hub once, so none can be missed;
 *  - every icon a group names is in the docs icon set;
 *  - the format a conversion page asks for is an option the app's converter has.
 *
 * Run directly: node --test tests/docs-hubs.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { convertHubGroups, formatHubGroups, musicHubGroups, relatedConversions } from '../docs/hub-pages.ts';
import { buildConvertPageModel, convertPageList, type FmtCatalog } from '../docs/formats-pages.ts';
import { etiquetteDocIcons } from '../docs/etiquette-icons.ts';
import type { MusicRegister } from '../docs/music-pages.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path: string): string => readFileSync(resolve(ROOT, path), 'utf8');
const catalog = JSON.parse(read('docs/site/formats-catalog.json')) as FmtCatalog;
const music = JSON.parse(read('docs/site/music-genres.json')) as MusicRegister;

test('every format is in one group of the formats hub', () => {
  const shown = formatHubGroups(catalog).flatMap(g => g.items.map(f => f.token));
  assert.deepEqual([...shown].sort(), catalog.formats.map(f => f.token).sort());
});

test('a format missing from the groups stops the build', () => {
  const extra = { ...catalog, formats: [...catalog.formats, { ...catalog.formats[0]!, token: 'NEW' }] };
  assert.throws(() => formatHubGroups(extra), /add NEW to a group/);
});

test('every conversion is in one group of the convert hub', () => {
  const shown = convertHubGroups(catalog).flatMap(g => g.items.map(p => p.slug));
  assert.deepEqual([...shown].sort(), convertPageList(catalog).map(p => p.slug).sort());
});

test('a conversion page offers other conversions', () => {
  for (const pair of convertPageList(catalog)) {
    const slugs = relatedConversions(pair, catalog).map(p => p.slug);
    assert.ok(slugs.length > 0, `${pair.slug} offers none`);
    assert.ok(!slugs.includes(pair.slug), `${pair.slug} offers itself`);
    assert.equal(new Set(slugs).size, slugs.length, `${pair.slug} offers one twice`);
  }
});

test('the music hub fills each group from the uses in the genre register', () => {
  const groups = musicHubGroups(music.genres);
  assert.ok(groups.length >= 8);
  for (const g of groups) assert.ok(g.items.length >= 1 && g.items.length <= 8, g.id);
  assert.ok(groups.find(g => g.id === 'christmas')?.items.length, 'a genre lists Christmas as a use');
});

test('the icon of every group is in the docs icon set', () => {
  const icons = etiquetteDocIcons();
  for (const g of [...formatHubGroups(catalog), ...convertHubGroups(catalog), ...musicHubGroups(music.genres)]) {
    assert.ok(icons[g.icon], g.icon);
  }
});

test('the output format on a conversion page is an option in the converter', () => {
  const codecs = read('shells/web/src/lib/convert-codecs.ts');
  for (const pair of convertPageList(catalog)) {
    const model = buildConvertPageModel(pair, catalog);
    if (model.route !== 'convert') continue;
    assert.ok(codecs.includes(`'${model.option}'`), `${pair.slug}: "${model.option}" is not a label in convert-codecs.ts`);
  }
});
