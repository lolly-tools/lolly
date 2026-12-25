// SPDX-License-Identifier: MPL-2.0
/**
 * Lazy on-screen gunzip previews for stored .svgz assets (when not already
 * normalised to plain SVG on upload). Uses the same 16 MB expansion cap as
 * components/vector-asset-viewer.ts and bounds cached object URLs.
 */
import { Gunzip } from 'fflate';
import { previewIsActive, subscribePreviewActivity } from './preview-activity.ts';
import { readAssetViewerBytes } from './asset-viewer-source.ts';

export const SVGZ_MAX_BYTES = 16 * 1024 * 1024;

interface SvgzThumbRef {
  url?: string;
  version?: string;
  meta?: Record<string, unknown>;
}

export function isSvgzRef(ref: { format?: string; meta?: Record<string, unknown> }): boolean {
  return String(ref.format ?? ref.meta?.format ?? '').toLowerCase() === 'svgz';
}

export function gunzipSvgzBytes(bytes: Uint8Array, maxBytes = SVGZ_MAX_BYTES): Uint8Array {
  if (bytes.length < 18 || bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 0x08) {
    throw new Error('The file is not a valid gzip-compressed SVG.');
  }
  const footer = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (footer.getUint32(bytes.length - 4, true) > maxBytes) {
    throw new Error('The compressed vector is too large for an inline preview.');
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = new Gunzip(chunk => {
    size += chunk.length;
    if (size > maxBytes) throw new Error('The expanded vector is too large.');
    chunks.push(chunk);
  });
  reader.push(bytes, true);
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

const cache = new Map<string, { url: string; size: number }>();
let total = 0;
let chain: Promise<void> = Promise.resolve();

const keyFor = (id: string, ref: SvgzThumbRef) => JSON.stringify([id, ref.version ?? '', ref.url]);

function swapToImage(stub: HTMLElement, url: string): void {
  const img = stub.ownerDocument.createElement('img');
  img.className = 'cat-thumb';
  img.src = url;
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => {
    if (img.isConnected) img.replaceWith(stub);
  }, { once: true });
  stub.replaceWith(img);
}

export function mountSvgzThumbs(
  root: HTMLElement,
  refFor: (id: string) => SvgzThumbRef | undefined,
  isCurrent: () => boolean,
): { destroy(): void } {
  const lifetime = new AbortController();
  let controller = new AbortController();
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || previewIsActive()) continue;
      const el = entry.target as HTMLElement;
      io.unobserve(el);
      const id = el.dataset.svgzThumb;
      const ref = id ? refFor(id) : undefined;
      if (!id || !ref?.url || ref.meta?.provider || /\/catalog\/(ext|instance)\//.test(ref.url)) continue;
      const key = keyFor(id, ref);
      const cached = cache.get(key);
      if (cached) {
        cache.delete(key);
        cache.set(key, cached);
        swapToImage(el, cached.url);
        continue;
      }
      const job = controller;
      chain = chain.then(async () => {
        if (job.signal.aborted || !isCurrent() || !el.isConnected) return;
        try {
          const bytes = await readAssetViewerBytes(ref.url!, job.signal, SVGZ_MAX_BYTES);
          const svgBytes = gunzipSvgzBytes(bytes);
          job.signal.throwIfAborted();
          if (!isCurrent() || !el.isConnected) return;
          const blob = new Blob([svgBytes as Uint8Array<ArrayBuffer>], { type: 'image/svg+xml' });
          if (blob.size > 4 * 1024 * 1024) return;
          while (cache.size && (cache.size >= 24 || total + blob.size > 12 * 1024 * 1024)) {
            const oldest = cache.keys().next().value!;
            const item = cache.get(oldest)!;
            total -= item.size;
            URL.revokeObjectURL(item.url);
            cache.delete(oldest);
          }
          const url = URL.createObjectURL(blob);
          cache.set(key, { url, size: blob.size });
          total += blob.size;
          swapToImage(el, url);
        } catch { /* Keep the vector stub visible when gunzip fails. */ }
      });
    }
  }, { rootMargin: '100px' });

  root.querySelectorAll<HTMLElement>('[data-svgz-thumb]').forEach(el => { io.observe(el); });
  const unsubscribe = subscribePreviewActivity(busy => {
    if (busy) controller.abort();
    else if (!lifetime.signal.aborted) {
      controller = new AbortController();
      root.querySelectorAll<HTMLElement>('[data-svgz-thumb]').forEach(el => { io.observe(el); });
    }
  });
  return {
    destroy() {
      lifetime.abort();
      controller.abort();
      io.disconnect();
      unsubscribe();
    },
  };
}
