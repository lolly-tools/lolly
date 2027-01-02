// SPDX-License-Identifier: MPL-2.0
/**
 * Offline review at 24 fps. Run from the checkout with
 * node tests/helpers/render-fauna-motion.ts <directory> [animal]
 * Keep one active scene per process. All output stays outside the catalogue.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { cast, change, inspect, shot } from './fauna-motion.ts';
import { rim } from './fauna-mascots.ts';

const [out, name] = process.argv.slice(2);
const animals = cast.filter(id => !name || id === name);
if (!out || !animals.length) throw new Error('Choose an output directory and optionally one of ' + cast.join(', '));
const frames = 72, size = 400;
const ms = (i: number) => Math.round(i * 1000 / 24);
const delay = Array.from({ length: frames }, (_, i) => ms(i + 1) - ms(i));
for (const animal of animals) {
  const dir = join(out, animal);
  await mkdir(dir, { recursive: true });
  const render = shot(animal);
  const start = performance.now();
  const strip = Buffer.alloc(size * size * 4 * frames);
  const samples = [];
  const issues: string[] = [];
  const first = await render(0, size);
  let previous = first;
  for (let i = 0; i < frames; i++) {
    const frame = i ? await render(i / frames, size) : first;
    const { data, width, height } = frame;
    const stat = inspect(frame);
    const edge = rim(data, width, height);
    if (stat.detached || stat.holes || stat.margin < size * 0.03 || stat.area < size * size * 0.1 || edge > 6) {
      issues.push('Check the silhouette at frame ' + i);
    }
    samples.push({ ...stat, edge, delta: change(previous, frame) });
    strip.set(data, i * size * size * 4);
    await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(join(dir, String(i).padStart(3, '0') + '.png'));
    previous = frame;
  }
  // The first frame is also the next beat. Including a duplicate makes the loop hesitate.
  samples[0]!.delta = change(previous, first);
  if (change(first, await render(1, size)) !== 0) issues.push('The end pose differs from the start');
  const typical = samples.map(s => s.delta).sort((a, b) => a - b)[frames / 2]!;
  if (typical === 0) issues.push('The pose does not move');
  for (const [i, s] of samples.entries()) if (s.delta > typical * 4) issues.push('Check the change at frame ' + i);
  await sharp(strip, { raw: { width: size, height: frames * size, channels: 4, pageHeight: size } })
    .webp({ lossless: true, loop: 0, delay }).toFile(join(out, animal + '.webp'));
  const elapsedMs = Math.round(performance.now() - start);
  await writeFile(join(dir, 'review.json'), JSON.stringify({ animal, elapsedMs, issues, samples }, null, 2) + '\n');
  console.log(animal, elapsedMs, 'ms', issues);
  if (issues.length) process.exitCode = 1;
}
