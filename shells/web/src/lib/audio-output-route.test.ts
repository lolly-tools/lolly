// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectAudioRouteCaps, pickAudioOutputRoute } from './audio-output-route.ts';

test('prefers native iOS AirPlay picker and preserves background audio', async () => {
  let called = 0;
  const env = { nativePicker: () => { called++; return true; }, appleMobile: true };
  const caps = detectAudioRouteCaps(env);
  assert.equal(caps.method, 'native-airplay');
  assert.equal(caps.preservesBackgroundAudio, true);
  const res = await pickAudioOutputRoute(env);
  assert.deepEqual(res, { ok: true, method: 'native-airplay' });
  assert.equal(called, 1);
});

test('supports Safari webkitShowPlaybackTargetPicker fallback', async () => {
  let picked = false;
  const env = { element: { webkitShowPlaybackTargetPicker: () => { picked = true; } } };
  assert.equal(detectAudioRouteCaps(env).method, 'webkit-airplay');
  const res = await pickAudioOutputRoute(env);
  assert.deepEqual(res, { ok: true, method: 'webkit-airplay' });
  assert.equal(picked, true);
});

test('routes both media element and AudioContext via setSinkId when supplied', async () => {
  const seen: string[] = [];
  const env = {
    element: { setSinkId: async (id: string) => { seen.push(`el:${id}`); } },
    audioContext: { setSinkId: async (id: string) => { seen.push(`ctx:${id}`); } },
  };
  assert.equal(detectAudioRouteCaps(env).method, 'sink-id');
  const res = await pickAudioOutputRoute(env, 'usb-dac-1');
  assert.deepEqual(res, { ok: true, method: 'sink-id' });
  assert.deepEqual(seen, ['el:usb-dac-1', 'ctx:usb-dac-1']);
});

test('degrades cleanly when no programmatic route picker exists', async () => {
  assert.equal(detectAudioRouteCaps({}).canPickRoute, false);
  assert.deepEqual(await pickAudioOutputRoute({}), { ok: false, method: 'system-only' });
});
