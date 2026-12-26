// SPDX-License-Identifier: MPL-2.0
// Run from the repository root with Playwright Chromium installed. The same
// Studio mount and export pass as a saved still draw the contact sheet.
import { readFile, writeFile } from 'node:fs/promises';
import { startStudioHarness } from '../tests/helpers/studio3d-browser.ts';
import { landscapes, columns } from '../shells/web/src/lib/landscape-gallery.ts';

const manifest = JSON.parse(await readFile('community/3d-studio/tool.json', 'utf8'));
const options = manifest.inputs.find((input: { id: string }) => input.id === 'landscape').options;
if (
  JSON.stringify(options.map((option: { value: string }) => option.value)) !==
  JSON.stringify(landscapes)
)
  throw new Error('Update the gallery order to match Landscape before rebuilding.');
const harness = await startStudioHarness({ size: 256 });
try {
  const page = await harness.open();
  const size = { width: 288, height: 162 };
  await page.evaluate(
    ({ size, columns, count }) => {
      const grid = document.createElement('canvas');
      grid.id = 'gallery';
      grid.width = size.width * columns;
      grid.height = size.height * Math.ceil(count / columns);
      document.body.append(grid);
    },
    { size, columns, count: landscapes.length }
  );
  for (const [index, landscape] of landscapes.entries()) {
    const frame = await harness.render(page, {
      source: 'scenery',
      landscape,
      daylight: 'day',
      journey: 'still',
    });
    if (frame.state !== 'ready' || frame.reads) throw new Error('Unable to render ' + landscape);
    await page.evaluate(
      ({ size, columns, index }) => {
        window.studioTest!.resample({ width: size.width * 2, height: size.height * 2 });
        const canvas = document.querySelector<HTMLCanvasElement>('#content canvas')!;
        const ctx = document.querySelector<HTMLCanvasElement>('#gallery')!.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
          canvas,
          (index % columns) * size.width,
          Math.floor(index / columns) * size.height,
          size.width,
          size.height
        );
      },
      { size, columns, index }
    );
    console.log(index + 1, landscape);
  }
  if (harness.errors.length) throw new Error(harness.errors.join('\n'));
  const url = await page.evaluate(() =>
    document.querySelector<HTMLCanvasElement>('#gallery')!.toDataURL('image/webp', 0.84)
  );
  if (!url.startsWith('data:image/webp;')) throw new Error('WebP unavailable');
  await writeFile('shells/web/src/lib/landscapes.webp', Buffer.from(url.split(',')[1]!, 'base64'));
} finally {
  await harness.close();
}
