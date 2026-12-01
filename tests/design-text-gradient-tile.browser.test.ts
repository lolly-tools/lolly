// SPDX-License-Identifier: MPL-2.0
/**
 * A gradient-filled word and a tiled picture, read from the pixels of a Design PNG.
 *
 * The PNG is the browser's own render of the tool's markup, so this is the picture the
 * canvas shows. The word is filled top to bottom from yellow to pink (`textGrad`): the
 * ink near its top must be the first stop, the ink near its bottom the last, and no ink
 * may be the layer's flat colour. The picture repeats every 60 px from the box's top left
 * (`fit: tile`): a pixel and the pixels one repeat across and one repeat down must match,
 * and one repeat must hold more than one colour, or a flat fill would pass.
 *
 * Synthetic material: Northwind is an invented organisation, and the picture is Lolly
 * Demo's own mark.
 *
 * Gated on LOLLY_EXPORT_TEST_URL, a running web shell (for example the Vite dev server):
 *
 *   LOLLY_EXPORT_TEST_URL=http://127.0.0.1:5173 node --import ./tests/css-stub.mjs --test tests/design-text-gradient-tile.browser.test.ts
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import { buildDesignLolly } from '../packages/node-shell/src/rebrand/pipeline.ts';
import { closeBrowser } from '../packages/node-shell/src/browsers.ts';
import { closeWebShell, exportDesignSessionViaWebShell } from '../packages/node-shell/src/webshell-render.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
const skip = origin ? false : 'set LOLLY_EXPORT_TEST_URL';
const sharp = createRequire(import.meta.url)('sharp') as (input: Uint8Array) => {
  ensureAlpha(): { raw(): { toBuffer(o: { resolveWithObject: true }): Promise<{ data: Buffer; info: { width: number; height: number } }> } };
};

const GROUND = [0x12, 0x12, 0x2a];
const boxes = [
  { id: 'page', kind: 'frame', name: 'Northwind', x: 0, y: 0, w: 640, h: 360, rot: 0, shape: 'rect', bg: '#12122a', order: 0 },
  { id: 'word', kind: 'text', frame: 'page', x: 20, y: 20, w: 600, h: 160, rot: 0, text: 'NORTHWIND', fontSize: 96, weight: '900', fg: '#00ff00', align: 'center', valign: 'middle', pad: 8, textGrad: 'lin_180_ffe14d-0_ff3d9a-100' },
  { id: 'tiles', kind: 'image', frame: 'page', x: 20, y: 200, w: 240, h: 120, rot: 0, shape: 'rect', bg: '#ffffff', image: 'lolly/logo/primary', fit: 'tile', tileW: 60, imgpos: 'left top' },
];

async function pagePng(): Promise<{ at(x: number, y: number): number[]; width: number; height: number }> {
  const { bytes } = await buildDesignLolly({
    session: { values: { boxes, __toolId: 'design', __label: 'Northwind paint', __export_filename: 'northwind-paint', __export_width: '640', __export_height: '360', __export_unit: 'px' }, mediaRefs: [] },
    media: new Map(), name: 'Northwind paint', exportedAt: '2026-12-01T00:00:00.000Z',
  });
  const out = await exportDesignSessionViaWebShell(bytes, { name: 'northwind-paint.lolly', format: 'png', frame: 'page', base: origin, c2pa: false, imprint: false });
  const { data, info } = await sharp(out.bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, at: (x, y) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 3)] };
}

const far = (a: number[], b: number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));

test('a gradient-filled word and a tiled picture draw in the PNG', { skip, timeout: 600_000 }, async () => {
  try {
    const png = await pagePng();
    assert.deepEqual([png.width, png.height], [640, 360]);

    // The word's ink, row by row inside its box: every pixel well away from the ground.
    const rows: Array<{ y: number; mean: number[] }> = [];
    for (let y = 20; y < 180; y++) {
      const ink: number[][] = [];
      for (let x = 20; x < 620; x++) { const p = png.at(x, y); if (far(p, GROUND) > 150) ink.push(p); }
      if (ink.length >= 40) rows.push({ y, mean: [0, 1, 2].map((c) => ink.reduce((sum, p) => sum + p[c]!, 0) / ink.length) });
    }
    assert.ok(rows.length > 40, `the word should cover many rows, found ${rows.length}`);
    const top = rows[2]!.mean, bottom = rows[rows.length - 3]!.mean;
    // Yellow at the top of the letters and pink at their bottom: red stays full, green
    // falls and blue rises. The stops are #ffe14d and #ff3d9a, less what lies above the
    // first row of ink and below the last inside the block.
    assert.ok(top[0]! > 235 && bottom[0]! > 235, `red stays full: ${top} / ${bottom}`);
    assert.ok(top[1]! > 170 && bottom[1]! < 130, `green falls from the first stop to the last: ${top} / ${bottom}`);
    assert.ok(bottom[2]! - top[2]! > 30, `blue rises from the first stop to the last: ${top} / ${bottom}`);
    for (const row of rows) assert.ok(row.mean[0]! > 200, `row ${row.y} is the gradient and not the flat green ink: ${row.mean}`);
    // The gradient runs smoothly: green never rises from one row of ink to the next by more than a level or two.
    for (let i = 3; i < rows.length - 3; i++) assert.ok(rows[i]!.mean[1]! <= rows[i - 1]!.mean[1]! + 3, `green rises at row ${rows[i]!.y}`);

    // The tiles: the same picture every 60 px across and down, from the box's top left.
    const colours = new Set<string>();
    for (let y = 204; y < 256; y += 4) {
      for (let x = 24; x < 76; x += 4) {
        const here = png.at(x, y);
        colours.add(here.map((v) => v >> 4).join(','));
        assert.ok(far(here, png.at(x + 60, y)) <= 12, `(${x},${y}) repeats one tile across: ${here} / ${png.at(x + 60, y)}`);
        assert.ok(far(here, png.at(x + 120, y)) <= 12, `(${x},${y}) repeats two tiles across`);
        assert.ok(far(here, png.at(x, y + 60)) <= 12, `(${x},${y}) repeats one tile down: ${here} / ${png.at(x, y + 60)}`);
      }
    }
    assert.ok(colours.size >= 4, `one repeat holds a picture, not a flat fill (${colours.size} colours)`);
    // A contained picture would leave the box's sides white; the repeats reach its right edge.
    let inked = 0;
    for (let y = 204; y < 256; y += 2) if (far(png.at(230, y), [255, 255, 255]) > 30) inked++;
    assert.ok(inked > 3, 'the last column of repeats is drawn');
  } finally {
    await closeWebShell();
    await closeBrowser();
  }
});
