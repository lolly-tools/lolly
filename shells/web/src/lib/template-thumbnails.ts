// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { instancePath } from './instance.ts';
import { decodeInstanceImage } from './instance-image.ts';
import { previewDeadline } from './preview-deadline.ts';
import { previewGeneration } from './preview-scope.ts';
import { retainPreviewUrl } from './preview-urls.ts';

interface TemplatePicture {
  ref: string;
  id: string;
  toolId: string;
  own: boolean;
  formats?: readonly string[];
  galleryArt?: 'render' | 'icon';
  values?: Record<string, unknown>;
  posterMs?: number;
  thumb?: string;
}

/** Only a shipped template may point at its own pack's prepared picture. */
export function packedThumbnail(item: Pick<TemplatePicture, 'own' | 'toolId' | 'thumb'>): string | null {
  const { own, toolId, thumb } = item;
  if (own || !thumb || !thumb.startsWith(`/tools/${toolId}/thumbs/`)) return null;
  return /^\/tools\/[a-zA-Z0-9_-]+\/thumbs\/[a-zA-Z0-9_-]+\.(?:webp|svg|png|jpe?g|avif)$/.test(thumb)
    ? instancePath(thumb) : null;
}

/** Projects, the picker and tool info share a recipe. Up to four independent
 * file or cache reads can finish while a single expensive draw is underway. */
export function hydrateTemplatePreviews(
  root: HTMLElement, host: HostV1, items: readonly TemplatePicture[],
): () => void {
  const byRef = new Map(items.map(i => [i.ref, i]));
  const epoch = previewGeneration();
  const queue: HTMLImageElement[] = [];
  const draws: Array<() => Promise<void>> = [];
  let reading = 0;
  let drawing = false;
  let stopped = false;
  const valid = (img: HTMLImageElement) => !stopped && epoch === previewGeneration() && img.isConnected && root.contains(img);

  function failed(img: HTMLImageElement): void {
    if (!valid(img)) return;
    img.hidden = true;
    img.removeAttribute('src');
    const card = img.closest<HTMLElement>('[data-template-ref], [data-kind="template"]');
    card?.classList.add('no-preview');
    const fallback = card?.querySelector<HTMLElement>('[data-tpl-fallback]');
    if (fallback) fallback.hidden = false;
    img.dataset.previewState = 'failed';
  }

  async function paint(img: HTMLImageElement, src: string): Promise<void> {
    if (!valid(img)) return;
    const release = retainPreviewUrl(src);
    try {
      const decoded = img.ownerDocument.createElement('img');
      await previewDeadline(decodeInstanceImage(decoded, src));
      if (!valid(img)) return;
      img.src = decoded.src;
      img.hidden = false;
      img.dataset.previewState = 'ready';
      img.closest('[data-template-ref]')?.classList.remove('no-preview');
    } finally { release(); }
  }

  async function read(img: HTMLImageElement): Promise<void> {
    const item = byRef.get(img.dataset.tplPreview ?? '');
    if (!item || !valid(img) || img.getAttribute('src')) return;
    const authored = packedThumbnail(item);
    if (authored) {
      try { await paint(img, authored); return; }
      catch { /* An offline or damaged picture still has its editable seed. */ }
    }
    if (!valid(img)) return;
    const { coverFormats, renderFeaturedVariant, storedFeaturedVariant } = await import('./featured-render.ts');
    const file = item.values ? null : await previewDeadline((await import('./template-source.ts')).fetchTemplateFile(item.toolId, item.id));
    const values = item.values ?? file?.values;
    if (!values || !valid(img)) { failed(img); return; }
    const formats = coverFormats(item);
    const poster = item.posterMs ?? file?.motion?.posterMs;
    const hit = await storedFeaturedVariant(host, item.toolId, formats, values, 'template', poster).catch(() => null);
    if (hit) {
      try { await paint(img, hit); return; }
      catch { /* Rebuild a stale cache entry once. */ }
    }
    if (!valid(img)) return;
    draws.push(async () => {
      if (!valid(img)) return;
      try {
        const src = await previewDeadline(renderFeaturedVariant(host, item.toolId, formats, item.id, values, 'template', poster, !!hit));
        await paint(img, src);
      } catch { failed(img); }
    });
  }

  function pump(): void {
    if (stopped) return;
    while (reading < 4 && queue.length) {
      const img = queue.shift()!;
      reading++;
      void read(img).catch(() => failed(img)).finally(() => { reading--; pump(); });
    }
    if (drawing || !draws.length) return;
    drawing = true;
    void draws.shift()!().finally(() => { drawing = false; pump(); });
  }

  const imgs = [...root.querySelectorAll<HTMLImageElement>('img[data-tpl-preview]')];
  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer?.unobserve(entry.target);
        const img = entry.target instanceof HTMLImageElement ? entry.target : entry.target.querySelector<HTMLImageElement>('img[data-tpl-preview]');
        if (img) queue.push(img);
      }
      pump();
    }, { rootMargin: '200px' });
    for (const img of imgs) observer.observe(img.parentElement ?? img);
  } else {
    queue.push(...imgs);
    pump();
  }
  return () => {
    stopped = true;
    queue.length = 0;
    draws.length = 0;
    observer?.disconnect();
    for (const img of imgs) { img.onload = null; img.onerror = null; }
  };
}
