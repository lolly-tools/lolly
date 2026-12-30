// SPDX-License-Identifier: MPL-2.0
/** Loading feedback follows the media currently shown in an asset preview. */
import { t, tRaw } from '../i18n.ts';
import { setInstanceImage } from './instance-image.ts';

export interface AssetPreviewStatusOptions {
  /** Called once per failure cycle when an `<img>` cannot decode natively (e.g. HEIC on Chrome). */
  recover?: () => Promise<string | null>;
  onDispose?: () => void;
}

export function mountAssetPreviewStatus(root: HTMLElement, bytes?: number, opts?: AssetPreviewStatusOptions): () => void {
  const media = root.querySelector<HTMLImageElement | HTMLVideoElement>('img.cat-thumb, video');
  if (!media) {
    return () => { opts?.onDispose?.(); };
  }
  const status = document.createElement('div');
  status.className = 'asset-preview-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const text = document.createElement('span');
  const retry = document.createElement('button');
  retry.type = 'button'; retry.textContent = t('Try again'); retry.hidden = true;
  status.append(text, retry); root.append(status);
  let disposed = false;
  let recoveryAttempted = false;
  let recovering = false;
  const image = media.tagName === 'IMG' ? media as HTMLImageElement : null;
  const video = media.tagName === 'VIDEO' ? media as HTMLVideoElement : null;
  const initialVisibility = image?.style.visibility ?? '';
  const loading = () => {
    if (disposed) return;
    status.hidden = false; retry.hidden = true;
    root.setAttribute('aria-busy', 'true');
    text.textContent = bytes && bytes >= 1024 * 1024
      ? tRaw('Loading preview · {size} MB', { size: (bytes / (1024 * 1024)).toLocaleString(undefined, { maximumFractionDigits: 1 }) })
      : t('Loading preview…');
  };
  const ready = () => {
    if (disposed) return;
    recovering = false;
    if (image) image.style.visibility = initialVisibility;
    status.hidden = true;
    root.setAttribute('aria-busy', 'false');
  };
  const showFailed = () => {
    if (disposed) return;
    recovering = false;
    if (image) image.style.visibility = initialVisibility;
    root.setAttribute('aria-busy', 'false'); status.hidden = false; retry.hidden = false;
    text.textContent = t('Preview could not load.');
  };
  const failed = () => {
    if (disposed) return;
    if (image && opts?.recover && !recoveryAttempted) {
      recoveryAttempted = true;
      recovering = true;
      image.style.visibility = 'hidden';
      loading();
      void opts.recover().then(recoveredUrl => {
        if (disposed) return;
        if (!recoveredUrl) { showFailed(); return; }
        recovering = false;
        image.src = recoveredUrl;
      }, () => { showFailed(); });
      return;
    }
    if (recovering) return;
    showFailed();
  };
  const inspect = () => {
    // The apps read an instance's picture themselves (lib/instance-image.ts): until the
    // bytes arrive the element has no `src`, which is loading, not a failure.
    if (image?.dataset.instanceSrc && !image.hasAttribute('src')) return;
    if (image?.complete) image.naturalWidth > 0 ? ready() : failed();
    else if (video?.error) failed();
    else if (video && video.readyState >= 2) ready();
  };
  const change = () => { loading(); inspect(); };
  const controller = new AbortController();
  for (const event of ['load', 'loadeddata', 'canplay', 'playing']) media.addEventListener(event, ready, { signal: controller.signal });
  for (const event of ['waiting', 'stalled', 'loadstart']) media.addEventListener(event, loading, { signal: controller.signal });
  media.addEventListener('error', failed, { signal: controller.signal });
  retry.addEventListener('click', () => {
    recoveryAttempted = false;
    recovering = false;
    loading();
    if (video) video.load();
    else if (image?.dataset.instanceSrc) setInstanceImage(image, image.dataset.instanceSrc);
    else if (image) {
      const src = image.getAttribute('src') ?? image.src;
      const url = new URL(src, image.ownerDocument.baseURI);
      if (/^https?:$/.test(url.protocol) && url.origin === image.ownerDocument.location.origin) {
        url.searchParams.set('_lolly_preview_retry', String(Date.now())); image.src = url.href;
      } else {
        image.removeAttribute('src'); queueMicrotask(() => { if (!disposed) image.setAttribute('src', src); });
      }
    }
  }, { signal: controller.signal });
  const observer = new MutationObserver(change);
  observer.observe(media, { attributes: true, attributeFilter: ['src', 'srcset'] });
  loading(); inspect();
  return () => {
    disposed = true;
    controller.abort();
    observer.disconnect();
    if (image) image.style.visibility = initialVisibility;
    status.remove();
    root.removeAttribute('aria-busy');
    opts?.onDispose?.();
  };
}
