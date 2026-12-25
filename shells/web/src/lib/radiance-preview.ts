// SPDX-License-Identifier: MPL-2.0
/**
 * On-demand SDR preview for Radiance (.hdr / .exr) environment assets stored as
 * type:'data'. Decodes into a display PNG without mutating `ref.url`, so 3D
 * Studio continues to load the original linear radiance bytes verbatim.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { readAssetViewerBytes } from './asset-viewer-source.ts';
import { RADIANCE_UPLOAD_LIMIT } from './model-upload.ts';

export function mountRadiancePreview(slot: HTMLElement, ref: AssetRef): () => void {
  const controller = new AbortController();
  let url: string | null = null;
  const sourceUrl = ref.original?.url ?? ref.url;
  if (sourceUrl) {
    void (async () => {
      try {
        const bytes = await readAssetViewerBytes(sourceUrl, controller.signal, RADIANCE_UPLOAD_LIMIT);
        const [{ readDeepExr }, { readRadiance }, { deepPreview }, { packPng }] = await Promise.all([
          import('../../../../engine/src/deep-exr.ts'),
          import('../../../../engine/src/radiance.ts'),
          import('../../../../engine/src/deep-image.ts'),
          import('../../../../engine/src/png.ts'),
        ]);
        controller.signal.throwIfAborted();
        const frame = readDeepExr(bytes) ?? readRadiance(bytes);
        if (!frame || !slot.isConnected) return;
        const png = packPng(deepPreview(frame), { width: frame.width, height: frame.height, depth: 8 });
        url = URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' }));
        const img = slot.ownerDocument.createElement('img');
        img.className = 'cat-thumb';
        img.src = url;
        img.alt = '';
        img.decoding = 'async';
        slot.replaceWith(img);
      } catch { /* Keep the sunburst stub if decode fails or is aborted. */ }
    })();
  }
  return () => {
    controller.abort();
    if (url) {
      URL.revokeObjectURL(url);
      url = null;
    }
  };
}
