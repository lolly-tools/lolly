// SPDX-License-Identifier: MPL-2.0
// Manual release proof. Run with node scripts/proof-studio-motion.ts <new folder>.
// The Studio export clock produces PNG frames. Encode separately to test the
// renderer independently of codec, colour range and hardware acceleration.
// Example encode and verification from inside the new folder:
// ffmpeg -framerate 60 -i %03d.png -vf scale=out_color_matrix=bt709,format=yuv420p \
//   -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -crf 15 proof.mp4
// From the repo root: node scripts/check-studio-motion.ts <folder> <folder>/proof.mp4
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startStudioHarness } from '../tests/helpers/studio3d-browser.ts';

const folder = process.argv[2];
if (!folder) throw new Error('Supply a new output folder.');
await mkdir(folder);
const harness = await startStudioHarness({ size: 320 });
try {
  const page = await harness.open();
  const first = await harness.render(page, {
    source: 'scenery',
    landscape: 'city',
    daylight: 'day',
    journey: 'sweep',
    travel: 12,
  });
  assert.equal(first.state, 'ready');
  const renderer = await harness.rendererName(page);
  const fps = 60;
  let initial = '';
  const luminance: number[] = [];
  await page.evaluate(() => window.studioTest!.frameDriven(true));
  try {
    for (let i = 0; i <= fps; i++) {
      const frame = await page.evaluate((time) => {
        const c = document.querySelector<HTMLCanvasElement>(
          '#content canvas'
        )! as HTMLCanvasElement & {
          __lollyFrameRender: (
            time: number,
            seconds: number,
            size: { width: number; height: number }
          ) => void;
          __lollyFrameDriven: boolean;
        };
        c.__lollyFrameRender(time, 1, { width: 3840, height: 2160 });
        if (!c.__lollyFrameDriven || c.width !== 3840 || c.height !== 2160)
          throw new Error('Capture lost its frame');
        const probe = document.createElement('canvas');
        probe.width = 160;
        probe.height = 90;
        const ctx = probe.getContext('2d')!;
        ctx.drawImage(c, 0, 0, 160, 90);
        const pixels = ctx.getImageData(0, 0, 160, 90).data;
        let sum = 0;
        for (let k = 0; k < pixels.length; k += 4)
          sum += pixels[k]! * 0.2126 + pixels[k + 1]! * 0.7152 + pixels[k + 2]! * 0.0722;
        return { url: c.toDataURL(), mean: sum / (160 * 90) };
      }, i / fps);
      if (!i) initial = frame.url;
      if (i === fps) assert.equal(frame.url === initial, true, 'loop must close exactly');
      else {
        assert.ok(frame.mean > 10 && frame.mean < 245, 'empty or overexposed Brisbane frame');
        await writeFile(
          join(folder, String(i).padStart(3, '0') + '.png'),
          Buffer.from(frame.url.split(',')[1]!, 'base64')
        );
      }
      luminance.push(frame.mean);
      console.log(i, frame.mean);
    }
  } finally {
    await page.evaluate(() => window.studioTest!.frameDriven(false));
  }
  const maxStep = Math.max(...luminance.slice(1).map((v, i) => Math.abs(v - luminance[i]!)));
  assert.ok(maxStep < 3, 'abrupt whole-frame change in daylight sweep');
  assert.deepEqual(harness.errors, []);
  await writeFile(
    join(folder, 'proof.json'),
    JSON.stringify({ renderer, fps, maxStep, luminance }, null, 2)
  );
} finally {
  await harness.close();
}
