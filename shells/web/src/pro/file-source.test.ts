// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import type { HostV1, InputFile } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '@lolly/engine';
import { resolveBatchFiles } from './file-source.ts';

test('reopen resolves the durable ID, enforces the field limits and preserves the original row', async () => {
  const values = { model: { batchFileId: 'user/duck', name: 'Duck.glb' } };
  const bytes = new Uint8Array([0x67, 0x6c, 0x54, 0x46]);
  const host = { assets: {
    get: async (id: string) => ({ id, meta: { name: 'Duck.glb' }, format: 'glb' }),
    bytes: async () => bytes,
  } } as unknown as HostV1;
  const field = { id: 'model', type: 'file', accept: ['model/gltf-binary'], multiple: true, maxSize: 4 };
  const manifest = { inputs: [field] } as ToolManifest;
  const urls: string[] = [];
  try {
    const resolved = await resolveBatchFiles(host, manifest, values, urls);
    const [file] = resolved.model as InputFile[];
    assert.equal(file?.name, 'Duck.glb');
    assert.equal(file?.mime, 'model/gltf-binary');
    assert.deepEqual(file?.bytes, bytes);
    assert.equal(file?.url, urls[0]);
    assert.deepEqual(values.model, { batchFileId: 'user/duck', name: 'Duck.glb' });
    field.maxSize = 3;
    await assert.rejects(resolveBatchFiles(host, manifest, values, urls), /file limit/);
    field.maxSize = 4;
    field.accept = ['image/*'];
    await assert.rejects(resolveBatchFiles(host, manifest, values, urls), /file type/);
  } finally { for (const url of urls) URL.revokeObjectURL(url); }
});
