// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { hydrateTemplatePreviews, packedThumbnail } from './template-thumbnails.ts';
import { lookRecipe, previewSeams } from './featured-render.ts';

test('only a fixed picture from this tool can bypass the live recipe', () => {
  const entry = { own: false, toolId: 'scene', thumb: '/tools/scene/thumbs/fixed.webp' };
  assert.equal(packedThumbnail(entry), entry.thumb);
  assert.equal(packedThumbnail({ ...entry, own: true }), null);
  assert.equal(packedThumbnail({ ...entry, toolId: 'another' }), null);
  for (const thumb of ['https://example.test/remote.svg', '/tools/scene/thumbs/../other.svg', '/tools/scene/thumbs/x.html']) {
    assert.equal(packedThumbnail({ ...entry, thumb }), null);
  }
});

test('one slow render leaves other stored and prepared pictures free to appear', async t => {
  const dom = new JSDOM('<main></main>');
  const root = dom.window.document.querySelector('main')!;
  const host = {} as never;
  const items = ['slow', 'saved', 'fixed', 'broken'].map(id => ({
    own: false, ref: 'scene:' + id, id, toolId: 'scene', formats: ['svg'], values: { id },
    thumb: ['fixed', 'broken'].includes(id) ? '/tools/scene/thumbs/' + id + '.svg' : undefined,
  }));
  const imgs = items.map(item => {
    const img = dom.window.document.createElement('img');
    img.dataset.tplPreview = item.ref;
    root.append(img);
    return img;
  });
  const key = (await lookRecipe(host, 'scene', { id: 'slow' })).key;
  const saved = 'data:image/svg+xml,saved';
  const rendered: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  dom.window.HTMLImageElement.prototype.decode = async function () {
    if (this.src.includes('broken.svg')) throw new Error('Missing');
  };
  t.mock.method(previewSeams, 'cached', async (id: string) => id === key ? null : saved);
  t.mock.method(previewSeams, 'formats', async () => ['svg']);
  t.mock.method(previewSeams, 'render', async () => { rendered.push('draw'); await gate; throw new Error('Closed'); });
  const stop = hydrateTemplatePreviews(root, host, items);
  t.after(() => { stop(); release(); dom.window.close(); });
  for (let i = 0; i < 100 && (!rendered.length || !imgs[3]!.src); i++) await new Promise(resolve => setTimeout(resolve, 3));
  assert.equal(imgs[0]!.src, '');
  assert.equal(imgs[1]!.src, saved);
  assert.equal(imgs[2]!.src, '/tools/scene/thumbs/fixed.svg');
  assert.equal(imgs[3]!.src, saved, 'a missing packed file falls back to its normal recipe');
  assert.deepEqual(rendered, ['draw']);
  stop();
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(imgs[0]!.dataset.previewState, undefined, 'no updates after close');
});
