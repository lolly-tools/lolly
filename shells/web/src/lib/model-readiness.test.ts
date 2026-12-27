// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import manifest from '../../models-manifest.json' with { type: 'json' };
import { createSpeechAPI } from '../bridge/speech.ts';
import { aiDetectStatus } from './ai-detect.ts';
import { cachedEmbedModel } from './ask/embed.ts';
import { rewordStatus } from './reworder.ts';
import { modelPartsInfo, withModelFiles } from './model-parts.ts';
import { SPEECH_CACHE, TRANSFORMERS_CACHE, speechFileLists } from './offline-manager.ts';
import { MODELS_BASE } from './models-base.ts';

test('model readers recognise this release and legacy caches without downloading', async t => {
  const keys = new Set<string>();
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  t.after(() => {
    for (const key of ['caches', 'Worker']) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  Object.defineProperties(globalThis, {
    Worker: { configurable: true, value: class {} },
    caches: { configurable: true, value: {
      open: async (bucket: string) => ({
        match: async (key: string) => keys.has(bucket + key) ? new Response() : undefined,
      }),
    } },
  });
  const speech = createSpeechAPI();
  const precache = withModelFiles(null).manifest;
  const voices = new Set(speechFileLists(precache).voices.map(f => f.url));
  const bucket = (url: string) => voices.has(url) ? SPEECH_CACHE : TRANSFORMERS_CACHE;
  const probe = async () => ({
    ask: await cachedEmbedModel(), speech: await speech.cached(), transcribe: await speech.transcribeCached(),
    reword: await rewordStatus(), detect: await aiDetectStatus(),
  });
  const cold = { ask: false, speech: false, transcribe: false, reword: 'need-download', detect: 'need-download' };
  assert.deepEqual(await probe(), cold);
  for (const file of manifest) keys.add(bucket(file.url) + MODELS_BASE + file.immutableUrl.replace(/@[a-f0-9]{16}\//, '@0000000000000000/'));
  assert.deepEqual(await probe(), cold);
  for (const field of ['immutableUrl', 'url'] as const) {
    keys.clear();
    for (const file of manifest) keys.add(bucket(file.url) + MODELS_BASE + file[field]);
    assert.deepEqual(await probe(), { ask: true, speech: true, transcribe: true, reword: 'ready', detect: 'ready' }, field);
    const parts = await modelPartsInfo(['ask', 'speech', 'reword', 'ai-detect'], { precache, records: {} });
    for (const part of parts) assert.equal(part.ready, true, part.id);
    const decoder = manifest.find(file => file.url.includes('decoder_model_merged_quantized.onnx'))!;
    keys.delete(TRANSFORMERS_CACHE + MODELS_BASE + decoder[field]);
    assert.equal(await speech.transcribeCached(), false);
  }
});
