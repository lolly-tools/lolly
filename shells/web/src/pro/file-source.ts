// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { InputValue } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { readInputFile } from '../lib/asset-open-handoff.ts';

/** Batch sessions keep a library ID so the original can be read on this device after reopening. */
export function isBatchFile(value: unknown): value is { batchFileId: string; name: string } {
  return !!value && typeof value === 'object' && 'batchFileId' in value && typeof value.batchFileId === 'string'
    && 'name' in value && typeof value.name === 'string';
}

export function hasBatchFile(value: unknown) {
  return Array.isArray(value) ? value.some(isBatchFile) : isBatchFile(value);
}

export async function resolveBatchFiles(host: HostV1, manifest: ToolManifest, values: Record<string, InputValue>, urls: string[]) {
  const resolved = { ...values };
  for (const input of manifest.inputs) {
    const source = values[input.id];
    if (source === undefined || input.type !== 'file' || !hasBatchFile(source)) continue;
    const files: InputValue[] = [];
    for (const item of input.multiple && Array.isArray(source) ? source : [source]) {
      if (!isBatchFile(item)) { files.push(item); continue; }
      const ref = await host.assets.get(item.batchFileId);
      const file = await readInputFile(host, ref, input);
      file.url = URL.createObjectURL(new Blob([file.bytes as BlobPart], { type: file.mime }));
      urls.push(file.url);
      files.push(file);
    }
    resolved[input.id] = input.multiple ? files : files[0]!;
  }
  return resolved;
}
