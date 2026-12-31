// SPDX-License-Identifier: MPL-2.0
//
// Voice Recorder is retired into Audiogram and its community tool directory was
// removed. Audiogram holds what Voice Recorder was for: a microphone take, level
// coaching choices and the sound as a file.
//
// Run with:
//   node --import ./tests/css-stub.mjs --test tests/voice-recorder-retired.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadTool } from '../engine/src/loader.ts';

const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const SKIP = !existsSync(join(COMMUNITY, 'audiogram', 'tool.json')) && 'community pack not mounted';
const load = (id: string) => loadTool(id, (p) => readFile(join(COMMUNITY, p), 'utf8'));
const AUDIO_FORMATS = ['wav', 'mp3', 'm4a', 'opus'];

interface Manifest {
  render: { formats: string[]; capture?: string };
  hooks?: Record<string, boolean>;
  inputs: Array<{ id: string; type: string; assetType?: string; default?: unknown; options?: Array<{ value: string }> }>;
}

test('Audiogram records from the microphone and takes the coaching choices', { skip: SKIP }, async () => {
  const audiogram = (await load('audiogram')).manifest as unknown as Manifest;
  assert.equal(audiogram.render.capture, 'audio');
  const targetLevel = audiogram.inputs.find((i) => i.id === 'targetLevel');
  assert.ok(targetLevel, 'Audiogram has targetLevel');
  assert.equal(targetLevel.type, 'select');
  assert.equal(targetLevel.default, 'normal');
  assert.deepEqual(targetLevel.options?.map((o) => o.value), ['soft', 'normal', 'loud']);
  const showTips = audiogram.inputs.find((i) => i.id === 'showTips');
  assert.ok(showTips, 'Audiogram has showTips');
  assert.equal(showTips.type, 'boolean');
  assert.equal(showTips.default, true);
  assert.equal(audiogram.hooks?.onLevel, undefined, 'the shell draws the levels, so the card is not redrawn per sample');
});

// The export sheet saves sound for a tool from one of two places: an audio asset input
// (views/tool-actions/wiring.ts, `hasToolAudioInput`) or a stage that supplies its own
// mix (bridge/export.ts, `lollyAudioSource`). Audiogram keeps the take as its Audio input,
// which is the source those four formats read (tests/audiogram-audio-export.test.ts).
test('the take reaches the four audio formats in Audiogram', { skip: SKIP }, async () => {
  const audiogram = await load('audiogram');
  const audioInput = (m: Manifest) => m.inputs.some((i) => i.type === 'asset' && i.assetType === 'audio');
  const audiogramManifest = audiogram.manifest as unknown as Manifest;
  for (const format of AUDIO_FORMATS) {
    assert.ok(audiogramManifest.render.formats.includes(format));
  }
  assert.equal(audioInput(audiogramManifest), true);
});
