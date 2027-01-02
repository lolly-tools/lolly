// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import sharp from 'sharp';
import { isBakedRef } from '../engine/src/bake.ts';
import { loadTool } from '../engine/src/index.ts';
import { parseToolUrl } from '../engine/src/tool-url.ts';
import { parseUrlState } from '../engine/src/url-mode.ts';
import { catalogFile, contentRoots, readToolText } from '../packages/node-shell/src/content-roots.ts';

const roots = contentRoots({ profile: 'lolly-demo' });
const read = (path: string) => readToolText(path, roots);
const fauna = await loadTool('fauna-mascots', read);
const { covers } = JSON.parse(readFileSync(catalogFile('previews/covers.json', roots), 'utf8'));

function recipe(url: string) {
  const parsed = parseToolUrl(url);
  assert.equal(parsed?.toolId, fauna.manifest.id);
  return parseUrlState(parsed!.query, fauna.manifest).values;
}

test('both themes open the demo template behind each mascot cover', async () => {
  for (const id of ['design', 'work-avatar', 'filter', 'fauna-mascots', 'quote-card', 'record', 'captions', '3d-studio']) {
    const cover = covers[id];
    const template = JSON.parse(await read(`${id}/templates/${cover.light.templateId}.json`));
    assert.equal(template.galleryCover, true);
    for (const theme of ['light', 'dark']) {
      const { templateId, file } = cover[theme];
      assert.equal(templateId, template.id);
      const bytes = readFileSync(catalogFile(file.replace(/^\/catalog\//, ''), roots));
      if (file.endsWith('.webp')) {
        // A responsive SVG can report its intrinsic width as only 150px.
        const meta = await sharp(bytes).metadata();
        assert.ok(meta.width >= 400, file);
      } else {
        assert.ok(!bytes.includes('blob:'), file);
      }
    }
  }
});

test('the gallery shows through the free-standing artwork in both themes', async () => {
  for (const id of ['chart', 'frame', 'snippet', 'fauna-mascots', 'work-avatar']) {
    for (const theme of ['light', 'dark']) {
      const { file } = covers[id][theme];
      const path = catalogFile(file.replace(/^\/catalog\//, ''), roots);
      const alpha = await sharp(path).resize(48, 48).ensureAlpha().extractChannel('alpha').raw().toBuffer();
      assert.equal(alpha[0], 0, file);
      assert.ok(alpha.some(a => a > 127), `${file} still has visible artwork`);
    }
  }
});

test('poster, avatar and recording open from full-size stills with editable 3D recipes', async () => {
  for (const [id, animal, boxId] of [
    ['design', 'quokka', 'picture'], ['work-avatar', 'cavoodle', null], ['record', 'wallaby', 'iPhoto'],
  ] as const) {
    const { values } = JSON.parse(await read(`${id}/templates/${covers[id].light.templateId}.json`));
    const ref = boxId ? values.boxes.find((box: { id: string }) => box.id === boxId).image : values.photo;
    assert.ok(isBakedRef(ref));
    assert.equal(ref.meta.toolUrl, undefined);
    assert.match(ref.url, /^data:image\/webp;base64,/);
    const meta = await sharp(Buffer.from(ref.url.split(',')[1], 'base64')).metadata();
    assert.ok(meta.width >= 1024 && meta.hasAlpha);
    assert.deepEqual([meta.width, meta.height], [ref.width, ref.height]);
    const source = recipe(ref.meta.bakedFrom);
    assert.equal(source.animal, animal);
    assert.equal(source.medium, 'clay');
  }
});

test('Filter starts in primary-colour halftone and keeps scanlines as a second look', async () => {
  const { values } = JSON.parse(await read(`filter/templates/${covers.filter.light.templateId}.json`));
  const alternate = JSON.parse(await read('filter/templates/colour-scanlines.json'));
  assert.equal(recipe(values.image.id).animal, 'tako');
  assert.equal(values.effect, 'halftone');
  assert.equal(values.ht_colorSource, 'solid');
  assert.equal(values.blendMode, 'color');
  assert.equal(values.treatmentColor, '{color.semantic.primary}');
  assert.equal(values.treatmentIntensity, 100);
  for (const theme of ['light', 'dark']) {
    const path = covers.filter[theme].file.replace(/^\/catalog\//, '');
    const svg = readFileSync(catalogFile(path, roots), 'utf8');
    const dots = svg.match(/<circle\b/g)?.length ?? 0;
    assert.ok(dots > 0 && dots <= 1600, `${theme} halftone has ${dots} dots at thumbnail size`);
  }
  assert.equal(alternate.values.effect, 'scanline');
  assert.equal(alternate.values.image.id, values.image.id);
});

test('the quote and tea pages keep their live vector inputs', async () => {
  const quote = JSON.parse(await read('quote-card/templates/speaker.json'));
  const slides = JSON.parse(await read('design/templates/carousel.json'));
  const drawings = slides.values.boxes.flatMap((box: { image?: { id: string } }) =>
    box.image ? [recipe(box.image.id).animal] : []);
  assert.deepEqual(drawings, ['quoll', 'quoll', 'quoll']);
  assert.equal(recipe(quote.values.headshot.id).animal, 'ibis');
});

test('the clay ibis fits its frame and Tako can move from Fauna into Captions', async () => {
  const lead = covers['fauna-mascots'].light.templateId;
  const ibis = JSON.parse(await read(`fauna-mascots/templates/${lead}.json`)).values;
  assert.equal(ibis.animal, 'ibis');
  assert.equal(ibis.medium, 'clay');
  assert.equal(ibis.framing, 'full');
  const tako = JSON.parse(await read('fauna-mascots/templates/tako-on-call.json')).values;
  const subtitles = JSON.parse(await read('captions/templates/subtitles.json')).values;
  const presenter = recipe(subtitles.media.id);
  assert.equal(tako.animal, 'tako');
  assert.equal(tako.motion, 'talk');
  for (const key of ['animal', 'pose', 'wear', 'motion', 'expression', 'loop']) {
    assert.equal(presenter[key], tako[key], key);
  }
  assert.equal(subtitles.maxLines, 1);
  for (const theme of ['light', 'dark']) {
    const file = covers.captions[theme].file.replace(/^\/catalog\//, '');
    const svg = readFileSync(catalogFile(file, roots), 'utf8');
    assert.match(svg, /<animateTransform\b/);
  }
});
