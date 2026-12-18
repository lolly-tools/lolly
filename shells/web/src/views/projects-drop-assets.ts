// SPDX-License-Identifier: MPL-2.0
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import type { UserAssetRecord } from '../bridge/assets.ts';
import { t } from '../i18n.ts';
import { saveDerivedAsset } from '../lib/derived-asset.ts';
import { instanceFetch } from '../lib/instance.ts';
import { recordType, renderKindForFormat } from '../lib/save-render.ts';
import type { createFolderStore } from '../folders.ts';
import type { JobHandle } from '../lib/jobs.ts';
import { renderSessionToFile } from '../pro/folder-export.ts';
import type { BatchFile } from '../pro/batch.ts';

export interface ProjectAssetHost extends HostV1 {
  assets: HostV1['assets'] & {
    _uploadUserAsset(record: UserAssetRecord): Promise<void>;
    _duplicateUserAsset(id: string): Promise<string | null>;
  };
}

/** Save the full output of an explicit Render drop, even when automatic saving is off. */
async function storeProjectRender(host: ProjectAssetHost, file: BatchFile, slot: string): Promise<string> {
  const id = 'user/render/' + crypto.randomUUID();
  const name = file.name.split('/').pop() || file.name;
  await host.assets._uploadUserAsset({
    id, version: '1.0.0', blob: file.blob, format: file.fmt, type: recordType(renderKindForFormat(file.fmt), file.fmt),
    meta: { name, tags: ['renders'], sourceSlot: slot, bytes: file.blob.size },
  });
  return id;
}

async function copyProjectAsset(host: ProjectAssetHost, ref: AssetRef, action: 'duplicate' | 'render'): Promise<string> {
  if (action === 'render' && (ref.type === 'raster' || ref.type === 'vector') && !ref.meta?.animated && !['apng', 'gif'].includes(ref.format)) {
    if (!host.raster) throw new Error(t('Could not save the file. Please try again.'));
    const bitmap = await host.raster.decode(ref);
    try {
      const png = await host.raster.encode(bitmap, { format: 'png' });
      const blob = new Blob([Uint8Array.from(png.bytes)], { type: png.mime });
      const saved = await saveDerivedAsset(host, ref, blob, 'png', 'render', {
        edits: [{ action: 'c2pa.converted', description: 'Rendered to PNG' }], dims: `${png.width}×${png.height}`,
      });
      if (!saved) throw new Error(t('Could not save the file. Please try again.'));
      return saved.id;
    } finally { bitmap.close(); }
  }
  // An encoded file such as audio or an animation keeps its playable bytes.
  if (ref.source === 'user') {
    const id = await host.assets._duplicateUserAsset(ref.id);
    if (!id) throw new Error(t('Could not read that file.'));
    return id;
  }
  const source = ref.original ?? ref;
  const response = await instanceFetch(source.url);
  if (!response.ok) throw new Error(t('Could not read that file.'));
  const blob = await response.blob();
  const id = 'user/copy/' + crypto.randomUUID();
  await host.assets._uploadUserAsset({
    id, version: '1.0.0', blob, format: source.format,
    type: source.format === ref.format ? ref.type : recordType(renderKindForFormat(source.format), source.format),
    width: ref.width, height: ref.height,
    meta: { ...ref.meta, name: t('{name} copy', { name: String(ref.meta?.name || ref.id.split('/').pop()) }), sourceAssetId: ref.id, bytes: blob.size },
  });
  return id;
}

interface OutputDestination {
  dest: string | null;
  store: ReturnType<typeof createFolderStore>;
  duplicateSession(ref: string, made: Set<string>): Promise<string | null>;
  owner(ref: string): string | null;
  onBatchRendered?: (files: BatchFile[]) => void;
}

export async function saveProjectOutputs(
  host: ProjectAssetHost, job: JobHandle, selection: [string, string][],
  action: 'duplicate' | 'render', destination: OutputDestination,
): Promise<{ slots: string[]; assets: string[] }> {
  const { dest, store, duplicateSession, owner, onBatchRendered } = destination;
  const items = selection.filter(([, kind]) => kind === 'session' || kind === 'image');
  const made = new Set<string>();
  const createdSlots: string[] = [];
  const createdAssets: string[] = [];
  async function fileAsset(id: string): Promise<void> {
    createdAssets.push(id);
    if (dest) await store.addItem(dest, { type: 'image', ref: id });
  }
  for (const [index, [ref, kind]] of items.entries()) {
    if (job.cancelled) return { slots: createdSlots, assets: createdAssets };
    job.progress(index, items.length);
    if (kind === 'image') {
      await fileAsset(await copyProjectAsset(host, await host.assets.get(ref), action));
    } else if (action === 'duplicate') {
      const slot = await duplicateSession(ref, made);
      if (!slot) throw new Error(t('Could not save the file. Please try again.'));
      createdSlots.push(slot);
      if (owner(ref) !== dest) await store.moveItem(slot, dest, 'session');
    } else {
      await renderSessionToFile(host, ref, {
        job, onBatchRendered,
        async saveFiles(files) {
          for (const file of files) {
            if (job.cancelled) return;
            await fileAsset(await storeProjectRender(host, file, ref));
          }
        },
      });
    }
  }
  return { slots: createdSlots, assets: createdAssets };
}
