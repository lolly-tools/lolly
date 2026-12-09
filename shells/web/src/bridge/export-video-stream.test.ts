// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planVideoCapture } from './export-video-stream.ts';

test('long video preserves the requested rate and keeps the audio when replay is needed', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'VideoEncoder');
  class Encoder {
    static async isConfigSupported() { return { supported: true }; }
    configure() {}
    close() {}
  }
  Object.defineProperty(globalThis, 'VideoEncoder', { configurable: true, value: Encoder });
  try {
    const warnings: string[] = [];
    const opts = { duration: 12, fps: 60 };
    const capture = (audio: boolean) => planVideoCapture(
      { ...opts, ...(audio ? { audio: { url: 'track.wav' } } : {}) },
      'webm', 640, 360, 600, async () => null, () => false, null, note => warnings.push(note), () => {},
    );
    const full = await capture(false);
    assert.ok(full.streamingMux);
    assert.equal(full.plan.fps, 60);
    assert.equal(full.plan.frameCount, 720);
    assert.deepEqual(warnings, []);
    await full.streamingMux.abort();
    const replay = await capture(true);
    assert.equal(replay.streamingMux, null);
    assert.equal(replay.plan.clipSec, 12);
    assert.equal(replay.plan.fps, 50);
    assert.match(warnings.join(' '), /50fps from 60fps/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'VideoEncoder', original);
    else Reflect.deleteProperty(globalThis, 'VideoEncoder');
  }
});
