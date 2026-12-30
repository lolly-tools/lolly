// SPDX-License-Identifier: MPL-2.0
import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import {
  candyMark,
  centre,
  glint,
  iconStyles,
  inkShadow,
  ribbons,
} from '../scripts/lib/candy-mark.ts';
import { SHUTTER_MARK_LAYERS } from '../shells/web/src/lib/shutter-mark.ts';
import { LOLLY_MARK_SVG } from '../shells/web/src/lib/lolly-mark.ts';

const xml = (svg: string) => new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document;

test('each curl control point has a matching point across the spindle', () => {
  const arms = ribbons[2]!.split('M').slice(1);
  assert.equal(arms.length, 2);
  // Skip the two circular arcs, whose radii and flags stay unchanged.
  const numeric = arms.map((d) =>
    d
      .replace(/A[\d. ]+/g, ' ')
      .match(/[\d.]+/g)!
      .map(Number)
  );
  assert.ok(numeric[0]!.length > 80);
  for (const [i, x] of numeric[0]!.entries())
    assert.ok(Math.abs(x + numeric[1]![i]! - 2 * centre) < 0.00002);
});

test('all flavours use the same moving pigment and stationary screen reflections', () => {
  for (const look of Object.values(iconStyles)) {
    for (const variant of [look.light, look.dark]) {
      const doc = xml(candyMark(variant));
      assert.deepEqual(
        [...doc.querySelectorAll('g[class] > path')].map((el) => el.getAttribute('d')),
        ribbons
      );
      assert.equal(doc.querySelectorAll('g[class] g, g[class] circle').length, 0);
      assert.equal(doc.querySelectorAll('g[style="mix-blend-mode:screen"]').length, 3);
      assert.equal(doc.querySelectorAll('image, filter, script').length, 0);
    }
  }
  const layers = SHUTTER_MARK_LAYERS.filter((layer) => layer.spin);
  assert.deepEqual(
    layers.map((l) => xml(l.svg).querySelector('path')?.getAttribute('d')),
    ribbons
  );
  const ui = xml(LOLLY_MARK_SVG);
  assert.deepEqual(
    [...ui.querySelectorAll('[class^="lolly-mark__spin-"] path')].map((el) => el.getAttribute('d')),
    [...ribbons, ...ribbons]
  );
  for (const { svg } of SHUTTER_MARK_LAYERS) {
    const doc = xml(svg);
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(doc.getElementById(id!));
    for (const stop of doc.querySelectorAll('stop')) assert.ok(stop.hasAttribute('stop-opacity'));
  }
});

test('shadows stay chromatic, reflections stay tinted, neutral leads stay neutral', () => {
  assert.equal(inkShadow('#008657'), '#003f29');
  assert.equal(inkShadow('#da1889'), '#720042');
  assert.equal(inkShadow('#333333'), '#181818');
  assert.notEqual(glint('#da1889'), '#ffffff');
});

test('each native choice has a complete icon set and a single Android launcher alias', () => {
  const read = (file: string) =>
    readFileSync(new URL('../shells/tauri-mobile/src-tauri/gen/' + file, import.meta.url), 'utf8');
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  for (const [id, look] of Object.entries(iconStyles)) {
    const set = JSON.parse(
      read('apple/Assets.xcassets/' + look.name + '.appiconset/Contents.json')
    );
    assert.equal(set.images.length, 3);
    const dir = new URL(
      '../shells/tauri-mobile/src-tauri/gen/apple/Assets.xcassets/' + look.name + '.appiconset/',
      import.meta.url
    );
    assert.deepEqual(
      readdirSync(dir)
        .filter((name) => name.endsWith('.png'))
        .sort(),
      set.images.map((im: { filename: string }) => im.filename).sort(),
      'Each icon bitmap must belong to an appearance'
    );
    assert.equal(new Set(set.images.map((im: { filename: string }) => im.filename)).size, 3);
    assert.ok(
      manifest.includes('android:name=".Launcher' + id[0]!.toUpperCase() + id.slice(1) + '"')
    );
    assert.match(
      read('android/app/src/main/res/mipmap-anydpi-v33/candy_' + id + '.xml'),
      /<monochrome/
    );
  }
  assert.equal((manifest.match(/<activity-alias[^>]+android:enabled="true"/g) ?? []).length, 1);
});

test('Design edition ungroups into three editable rings without blend modes or transforms', async () => {
  const { editableMark } = await import('../scripts/lib/editable-candy.ts');
  const { enumerateSvgLayers } = await import('../engine/src/svg-layers.ts');
  for (const style of Object.values(iconStyles)) {
    for (const look of [style.light, style.dark]) {
      const svg = editableMark(look);
      const doc = xml(svg);
      assert.equal(doc.querySelector('use, style, [style], [transform], image, clipPath'), null);
      assert.equal(doc.querySelectorAll('path[data-name], circle[data-name]').length, 28);
      assert.equal(doc.querySelectorAll('path[data-name*="arm"]').length, 2);
      for (const path of doc.querySelectorAll('path'))
        assert.doesNotMatch(path.getAttribute('d')!, /\.\d{4}/);
      const { layers, warnings } = enumerateSvgLayers(svg);
      assert.deepEqual(warnings, []);
      assert.equal(layers.length, 3);
    }
  }
});

test('every signed edition credits the hand craft and discloses the AI permutations', async () => {
  const { verifyC2pa } = await import('../engine/src/c2pa-verify.ts');
  const { pemToDer } = await import('../engine/src/x509.ts');
  const { CA_ROOT_PEM } = await import('../shells/web/src/ca-root.ts');
  const credit = 'Hand crafted by Andy Fitzsimon, permutations built with AI';
  for (const file of [
    'icon.svg',
    'icon-primary.svg',
    'icon-reverse.svg',
    'icon-mono-primary.svg',
    'icon-mono-reverse.svg',
    'brands/lolly-demo/catalog/assets/lolly/demo/lolly-spin.svg',
  ]) {
    const data = readFileSync(new URL('../' + file, import.meta.url));
    assert.ok(xml(data.toString()).querySelector('metadata')?.textContent?.includes(credit), file);
    const info = await verifyC2pa(new Uint8Array(data), { trustAnchors: [pemToDer(CA_ROOT_PEM)] });
    assert.equal(info.state, 'valid', file);
    assert.ok(info.trusted && info.delivered, file);
    assert.equal(info.author?.name, 'Andy Fitzsimon');
    assert.equal(info.licence?.credit, credit);
    assert.equal(info.aiDisclosure?.modelName, 'OpenAI Codex');
  }
});

test('all nine iOS icons have shaded candy at each corner and no alpha channel', async () => {
  const { default: sharp } = await import('sharp');
  for (const look of Object.values(iconStyles)) {
    const dir = new URL(
      '../shells/tauri-mobile/src-tauri/gen/apple/Assets.xcassets/' + look.name + '.appiconset/',
      import.meta.url
    );
    for (const { filename } of JSON.parse(readFileSync(new URL('Contents.json', dir), 'utf8'))
      .images) {
      const icon = sharp(readFileSync(new URL(filename, dir)));
      const { width, height, hasAlpha } = await icon.metadata();
      assert.deepEqual([width, height, hasAlpha], [1024, 1024, false]);
      for (const left of [0, 1000])
        for (const top of [0, 1000]) {
          const pixels = await icon
            .clone()
            .extract({ left, top, width: 24, height: 24 })
            .greyscale()
            .raw()
            .toBuffer();
          assert.ok(
            new Set(pixels).size > 2,
            look.name + '/' + filename + ' has a flat corner at ' + left + ',' + top
          );
        }
    }
  }
});
