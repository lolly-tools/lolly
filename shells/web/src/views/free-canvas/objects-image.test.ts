// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import type { FcCtx } from './context.ts';
import { pickImage } from './objects.ts';

test('only editing the current baked source freezes the replacement', async () => {
  const url = 'https://lolly.tools/tool/fauna-mascots.svg?animal=quokka&medium=clay';
  const other = 'https://lolly.tools/tool/qr-code.svg';
  const edits: unknown[][] = [];
  const image = { id: 'baked/one', meta: { baked: true, bakedFrom: url } };
  const offered: (string | undefined)[] = [];
  const fc = {
    cfg: { imageField: 'image' },
    select: { getBoxes: () => [{ image }], selIndices: () => [0] },
    host: { assets: {
      async pick(opts: { currentToolUrl?: string; editTool: (link: string, mode: string) => Promise<unknown> }) {
        offered.push(opts.currentToolUrl);
        if (opts.currentToolUrl) {
          await opts.editTool(opts.currentToolUrl, 'edit');
          await opts.editTool(other, 'insert');
        }
        return null;
      },
    } },
    editTool: async (...args: unknown[]) => { edits.push(args); return null; },
  } as unknown as FcCtx;
  await pickImage(fc);
  image.meta.bakedFrom = 'file:///unknown';
  await pickImage(fc);
  image.meta = { baked: false, bakedFrom: url };
  await pickImage(fc);
  assert.deepEqual(offered, [url, undefined, undefined]);
  assert.deepEqual(edits, [[url, 'edit', true], [other, 'insert']]);
});
