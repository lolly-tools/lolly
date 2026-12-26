// SPDX-License-Identifier: MPL-2.0
// Run after proof-studio-motion.ts: node scripts/check-studio-motion.ts <frames> <clip.mp4>
// The input is the daylight Brisbane sweep. These thresholds are specific to
// that shot. The lower third includes the river, bridge and their reflections.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const [, , folder, movie] = process.argv;
if (!folder || !movie) throw new Error('Supply the proof folder and encoded video.');
const stream = JSON.parse(
  execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,avg_frame_rate,color_space',
      '-of',
      'json',
      movie,
    ],
    { encoding: 'utf8' }
  )
).streams[0];
assert.deepEqual(stream, {
  width: 3840,
  height: 2160,
  avg_frame_rate: '60/1',
  color_space: 'bt709',
});

const fps = 60;
const frameBytes = 480 * 270 * 3;
function sample(input: string[]) {
  const pixels = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-threads',
      '3',
      ...input,
      '-vf',
      'scale=480:270:flags=area,format=rgb24',
      '-frames:v',
      '61',
      '-fps_mode',
      'passthrough',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: frameBytes * (fps + 1) }
  );
  assert.equal(pixels.length, fps * frameBytes, 'missing or extra frames');
  return pixels;
}

const source = sample(['-framerate', '60', '-i', join(folder, '%03d.png')]);
const encoded = sample(['-i', movie]);
const errors = [0, 0, 0];
const riverSteps: number[] = [];
for (let i = 0; i < fps; i++) {
  const offset = i * frameBytes;
  const previous = ((i + fps - 1) % fps) * frameBytes;
  let delta = 0;
  for (let k = 0; k < frameBytes; k++) {
    const value = encoded[offset + k]!;
    errors[k % 3] = errors[k % 3]! + Math.abs(source[offset + k]! - value);
    if (k >= (frameBytes * 2) / 3) delta += Math.abs(value - encoded[previous + k]!);
  }
  riverSteps.push((delta * 3) / frameBytes);
}
const meanRgbError = errors.map((e) => (e * 3) / source.length);
const peak = Math.max(...riverSteps);
const median = [...riverSteps].sort((a, b) => a - b)[fps / 2]!;
console.log({ meanRgbError, river: { peak, median, seam: riverSteps[0] } });
assert.ok(
  meanRgbError.every((e) => e < 5),
  'unexpected colour shift'
);
assert.ok(Math.min(...riverSteps) > 0, 'repeated frame');
assert.ok(peak < median * 2, 'abrupt change over the water');
