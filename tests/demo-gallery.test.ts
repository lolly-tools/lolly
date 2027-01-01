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
  for (const id of ['design', 'work-avatar', 'filter', 'fauna-mascots', 'quote-card']) {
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

test('the poster and avatar open from full-size stills with editable 3D recipes', async () => {
  for (const [id, animal] of [['design', 'quokka'], ['work-avatar', 'cavoodle']] as const) {
    const { values } = JSON.parse(await read(`${id}/templates/brand-starter.json`));
    const ref = id === 'design' ? values.boxes.find((box: { id: string }) => box.id === 'picture').image : values.photo;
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

test('the filter, quote and tea pages keep their live vector inputs', async () => {
  const filter = JSON.parse(await read('filter/templates/colour-scanlines.json'));
  const quote = JSON.parse(await read('quote-card/templates/speaker.json'));
  const slides = JSON.parse(await read('design/templates/carousel.json'));
  const drawings = slides.values.boxes.flatMap((box: { image?: { id: string } }) =>
    box.image ? [recipe(box.image.id).animal] : []);
  assert.deepEqual(drawings, ['quoll', 'quoll', 'quoll']);
  assert.equal(recipe(filter.values.image.id).animal, 'tako');
  assert.equal(recipe(quote.values.headshot.id).animal, 'ibis');
});
