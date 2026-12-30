// SPDX-License-Identifier: MPL-2.0
// node scripts/proof-candy-mark.ts <output-directory>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { webGpuLaunchArgs } from '../packages/node-shell/src/webgpu-launch.ts';
import sharp from 'sharp';
import { assembleGainMapJpeg } from '../engine/src/gainmap-jpeg.ts';
import { editableMark } from './lib/editable-candy.ts';
import { candyMark, glint, iconStyles } from './lib/candy-mark.ts';

const out = process.argv[2];
if (!out) throw new Error('Supply a proof directory.');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || undefined,
  args: webGpuLaunchArgs('auto'),
});
try {
  const page = await browser.newPage();
  for (const [id, style] of Object.entries(iconStyles)) {
    for (const mode of ['light', 'dark'] as const) {
      const look = style[mode];
      const name = join(out, id + '-' + mode);
      const svg = candyMark(look);
      writeFileSync(name + '.svg', svg);
      writeFileSync(name + '-design.svg', editableMark(look));
      // Keep the brand stops in sRGB. Extend only the reflected light into P3.
      const spark = glint(look.stripe);
      const p3 =
        'color(display-p3 ' +
        spark
          .slice(1)
          .match(/../g)!
          .map((c) => (parseInt(c, 16) / 255).toFixed(4))
          .join(' ') +
        ')';
      const wide = svg.replaceAll(spark, p3);
      const render = async (source: string, mask: boolean) => {
        const jpg = await page.evaluate(
          async ({ source, mask }) => {
            const image = new Image();
            image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1600;
            const ctx = canvas.getContext('2d', {
              colorSpace: mask ? 'srgb' : 'display-p3',
              alpha: false,
            })!;
            if (!mask) {
              ctx.fillStyle = '#082428';
              ctx.fillRect(0, 0, 1600, 1600);
            }
            ctx.drawImage(image, 40, 40, 1520, 1520);
            return canvas.toDataURL('image/jpeg', 0.99).split(',')[1]!;
          },
          { source, mask }
        );
        return Buffer.from(jpg, 'base64');
      };
      const base = await render(wide, false);
      const meta = await sharp(base).metadata();
      if (!meta.icc?.length) throw new Error('Missing primary colour profile');
      const mask = await sharp(await render(candyMark(look, 'mask'), true))
        .greyscale()
        .jpeg({ quality: 98 })
        .toBuffer();
      const gain = {
        channels: 1,
        gainMapMin: 0,
        gainMapMax: 1.5,
        gamma: 1,
        offsetSdr: 0,
        offsetHdr: 0,
        hdrCapacityMin: 0,
        hdrCapacityMax: 1.5,
        baseRendition: 'sdr',
        useBaseColorSpace: true,
      } as const;
      writeFileSync(name + '-p3.jpg', base);
      writeFileSync(name + '-hdr.jpg', assembleGainMapJpeg(base, mask, gain));
    }
  }
} finally {
  await browser.close();
}
