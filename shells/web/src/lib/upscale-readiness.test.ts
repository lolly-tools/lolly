// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { modelFile } from './model-manifest.ts';
import { UPSCALE_MODEL_DIR, UPSCALE_MODEL_FILES, stagedUpscaleModels } from './upscale-models.ts';

test('upscaler checks current and legacy keys without reading the weights', async t => {
  const keys = new Set<string>();
  const hooks = registerHooks({
    load(url, context, next) {
      if (url.endsWith('/bridge/db.ts')) return { format: 'module', shortCircuit: true,
        source: 'export async function openDB() { return globalThis.__upscaleTestDb; }' };
      return next(url, context);
    },
  });
  Object.defineProperty(globalThis, '__upscaleTestDb', { configurable: true, value: {
    getAllKeys: async () => [...keys],
    getKey: async (_store: string, key: string) => keys.has(key) ? key : undefined,
  } });
  t.after(() => { hooks.deregister(); Reflect.deleteProperty(globalThis, '__upscaleTestDb'); });
  const { modelCached } = await import('./upscaler.ts');
  const models = stagedUpscaleModels();
  assert.ok(models.length);
  for (const { id } of models) {
    const name = UPSCALE_MODEL_FILES[id];
    const current = modelFile(`/models/${UPSCALE_MODEL_DIR}/${name}`)!.immutableUrl!;
    keys.clear();
    keys.add(current.replace(/@[a-f0-9]{16}\//, '@0000000000000000/'));
    assert.equal(await modelCached(id), false);
    keys.add(current);
    assert.equal(await modelCached(id), true, id);
    keys.clear();
    keys.add(name);
    assert.equal(await modelCached(id), true, name);
  }
});
