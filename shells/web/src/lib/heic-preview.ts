// SPDX-License-Identifier: MPL-2.0
/**
 * Browser-side HEIC/HEIF preview helpers for thumbnails and the asset details viewer.
 *
 * Chrome and Firefox cannot natively decode HEIC inside `<img>` or `createImageBitmap`,
 * while Safari can. These helpers detect HEIC refs cheaply without loading `heic-to/csp`
 * and only invoke the bundled libheif decoder when a browser actually fails native decode.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { decodeHeicBitmap, looksLikeHeic } from '../bridge/heic-decode.ts';

const HEIC_EXT_RE = /\.(heic|heif|hif)$/i;
const HEIC_FMT_RE = /^(heic|heif|hif)$/i;
const HEIC_MIME_RE = /hei[cf]/i;

/** Cheap metadata check: does this asset reference look like a HEIC/HEIF still image? */
export function isHeicRef(ref: Pick<AssetRef, 'format' | 'meta'> | null | undefined): boolean {
  if (!ref) return false;
  if (HEIC_FMT_RE.test(String(ref.format ?? ''))) return true;
  const meta = ref.meta;
  if (!meta) return false;
  if (HEIC_FMT_RE.test(String(meta.format ?? ''))) return true;
  if (HEIC_EXT_RE.test(String(meta.name ?? ''))) return true;
  if (HEIC_MIME_RE.test(String(meta.mime ?? ''))) return true;
  return false;
}

/** Fit `width` x `height` inside a `maxEdge` square without upscaling. */
export function fitLongestEdge(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!maxEdge || longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Encode a bitmap to WebP, falling back to JPEG when the browser lacks a WebP encoder. */
export async function encodeBitmapForDisplay(
  bitmap: ImageBitmap,
  opts: { maxEdge?: number; quality?: number } = {},
): Promise<Blob | null> {
  const quality = opts.quality ?? 0.88;
  const { width, height } = fitLongestEdge(bitmap.width, bitmap.height, opts.maxEdge ?? 0);
  if (typeof OffscreenCanvas === 'function') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    const webp = await canvas.convertToBlob({ type: 'image/webp', quality });
    return webp.type === 'image/webp'
      ? webp
      : canvas.convertToBlob({ type: 'image/jpeg', quality });
  }
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, width, height);
  const toBlob = (type: string): Promise<Blob | null> =>
    new Promise(resolve => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob('image/webp');
  if (webp?.type === 'image/webp') return webp;
  return toBlob('image/jpeg');
}

/** Decode a HEIC/HEIF blob into a displayable WebP/JPEG blob, or null when unsupported. */
export async function decodeHeicPreviewBlob(
  blob: Blob,
  opts: { maxEdge?: number; quality?: number } = {},
): Promise<Blob | null> {
  if (!(await looksLikeHeic(blob))) return null;
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await decodeHeicBitmap(blob);
    return await encodeBitmapForDisplay(bitmap, opts);
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

export interface HeicPreviewResolver {
  recover(): Promise<string | null>;
  dispose(): void;
}

/**
 * Lazy object-URL resolver for the details modal. Fetches and decodes `url` only when
 * `recover()` is called (after native `<img>` decoding failed), and revokes any minted
 * URL on `dispose()` or before replacing it on retry.
 */
export function createHeicPreviewResolver(
  url: string,
  opts: { maxEdge?: number; quality?: number } = {},
): HeicPreviewResolver {
  let activeUrl: string | null = null;
  let disposed = false;
  const revoke = () => {
    if (activeUrl) {
      URL.revokeObjectURL(activeUrl);
      activeUrl = null;
    }
  };
  return {
    async recover(): Promise<string | null> {
      if (disposed || !url) return null;
      try {
        const res = await fetch(url);
        if (!res.ok || disposed) return null;
        const blob = await res.blob();
        if (disposed) return null;
        const decoded = await decodeHeicPreviewBlob(blob, opts);
        if (!decoded || disposed) return null;
        revoke();
        activeUrl = URL.createObjectURL(decoded);
        return activeUrl;
      } catch {
        return null;
      }
    },
    dispose(): void {
      disposed = true;
      revoke();
    },
  };
}
