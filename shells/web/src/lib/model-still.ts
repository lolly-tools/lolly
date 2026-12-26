// SPDX-License-Identifier: MPL-2.0
/**
 * Draws the small picture of an uploaded photo or 3D file. Pictures only: keeping
 * them is lib/upload-thumbs.ts, so this module needs no storage.
 */
import { decodeHeicBitmap, looksLikeHeic } from '../bridge/heic-decode.ts';
import { fitLongestEdge } from './heic-preview.ts';

/** Longest edge of a stored thumbnail. The largest card draws at about 320 CSS px. */
export const UPLOAD_THUMB_EDGE = 640;

/** Decode and shrink off the main thread. Null when this browser cannot read the picture. */
export async function drawUploadThumb(blob: Blob, width?: number, height?: number): Promise<Blob | null> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') return null;
  const tall = (height ?? 0) > (width ?? 0);
  let bitmap: ImageBitmap | undefined;
  let heicFallback = false;
  try {
    const small = Math.max(width ?? Infinity, height ?? Infinity) <= UPLOAD_THUMB_EDGE;
    try {
      bitmap = await createImageBitmap(blob, small ? {} : { ...(tall ? { resizeHeight: UPLOAD_THUMB_EDGE } : { resizeWidth: UPLOAD_THUMB_EDGE }), resizeQuality: 'high' });
    } catch {
      if (!(await looksLikeHeic(blob))) return null;
      bitmap = await decodeHeicBitmap(blob);
      heicFallback = true;
    }
    const target = fitLongestEdge(bitmap.width, bitmap.height, UPLOAD_THUMB_EDGE);
    const canvas = new OffscreenCanvas(target.width, target.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, target.width, target.height);
    const webp = await canvas.convertToBlob({ type: 'image/webp', quality: 0.82 });
    // Safari has no WebP encoder and answers with PNG. A camera format has no transparency to lose.
    const out = webp.type !== 'image/webp' && (heicFallback || /jpe?g|hei[cf]|avif/i.test(blob.type))
      ? await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 }) : webp;
    // A browser that fell back to libheif cannot render the raw HEIC bytes directly,
    // so keep the decoded thumbnail even when it is larger than the original file.
    return heicFallback || out.size < blob.size ? out : null;
  } catch { return null; }
  finally { bitmap?.close(); }
}

export interface ModelStill { picture: Blob | null; millimetres?: [number, number, number] }

/**
 * Draw a 3D file once, and read what it measures. A 3MF states its unit and an STL or
 * OBJ is millimetres by the convention of every slicer; glTF is always metres. An STL
 * stands on its Z axis and is turned upright. The size reads width, depth, height.
 */
export async function drawModelStill(bytes: Uint8Array, format: string, name: string): Promise<ModelStill> {
  let size: { x: number; y: number; z: number } | undefined;
  let png: Blob | null = null;
  try {
    const { renderStudioPoster } = await import('./studio3d/poster.ts');
    // The renderer keeps loaded models by address, so each file needs one of its own.
    png = await renderStudioPoster(
      { source: 'model', modelFormat: format === 'obj' ? 'glb' : format, modelAsset: { url: `upload-${crypto.randomUUID()}.${format}`, name }, materialMode: 'source', motion: 'still', outputMode: 'object-shadow',
        ...(format === 'stl' ? { rotation: { x: -78, y: 0, z: -16 } } : {}) },
      384, 384, 0, 'preview', async () => bytes, undefined, AbortSignal.timeout(20_000), bounds => { size = bounds; },
    );
  } catch { /* an oversized mesh or a missing WebGL keeps the plate picture or the glyph */ }
  if (!png && format === '3mf') {
    try { png = (await import('./three-mf.ts')).threeMfThumbnail(bytes); } catch { /* no plate picture */ }
  }
  const scale = format === 'glb' || format === 'gltf' ? 1000 : 1;
  return {
    picture: png ? await drawUploadThumb(png, 384, 384) ?? png : null,
    ...(size ? { millimetres: (format === 'stl' ? [size.x, size.y, size.z] : [size.x, size.z, size.y]).map(v => Math.round(v * scale * 10) / 10) as [number, number, number] } : {}),
  };
}
