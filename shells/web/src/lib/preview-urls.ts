// SPDX-License-Identifier: MPL-2.0
/**
 * Object URLs for stored pictures (plan 373): one per content key, shared by
 * every tile that shows the same picture, held in one least-recently-used map.
 *
 * A raster picture read from the preview store becomes a `blob:` URL rather than
 * a data URL, so its bytes stay in the browser's blob store and never sit in the
 * page's heap as text. The map keeps the 300 most recently used; a URL that leaves
 * it is revoked after a grace period, long enough for an `<img>` that was just
 * handed the URL to finish loading. A tile asks again when it is shown again
 * (components/preview-image.ts does), and gets a live URL.
 *
 * An SVG picture is NEVER handed out as a `blob:` URL. A blob URL carries this
 * app's origin, and "Open image in new tab" on an `<img>` navigates to it, where an
 * SVG document would run any script it carried, with the app's storage in reach
 * (the page's CSP allows inline script). Browsers refuse to open a `data:` URL as a
 * top-level page, and an `<img>` runs no script and loads nothing either way, so
 * SVG goes out as a `data:` URL, exactly as SVG thumbnails always did.
 */

import { onPreviewReset, previewGeneration } from './preview-scope.ts';

const consumers = new Map<string, number>();

export function retainPreviewUrl(url: string): () => void {
  if (!url.startsWith('blob:') || !srcStillLive(url)) return () => {};
  consumers.set(url, (consumers.get(url) ?? 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const remaining = (consumers.get(url) ?? 1) - 1;
    if (remaining) consumers.set(url, remaining);
    else {
      consumers.delete(url);
      for (const [key, entry] of leaving) if (entry.url === url) expire(key);
    }
  };
}

const watchers = new WeakMap<Element, Set<(img: HTMLImageElement) => void>>();

// Transfer a decode lease before the mutation observers get their first turn.
export function retainPreviewImage(img: HTMLImageElement): void {
  for (let root = img.parentElement; root; root = root.parentElement) {
    watchers.get(root)?.forEach(update => { update(img); });
  }
}

// Track actual consumers, including wrap copies and cards moved to a launcher.
export function retainPreviewImages(root: HTMLElement): () => void {
  const leases = new Map<HTMLImageElement, { src: string; release(): void }>();
  const update = (img: HTMLImageElement): void => {
    const src = root.contains(img) ? img.getAttribute('src') : null;
    const old = leases.get(img);
    if (old?.src === src) return;
    old?.release();
    leases.delete(img);
    if (src?.startsWith('blob:')) leases.set(img, { src, release: retainPreviewUrl(src) });
  };
  const scan = (node: Node): void => {
    if (!(node instanceof root.ownerDocument.defaultView!.Element)) return;
    if (node instanceof root.ownerDocument.defaultView!.HTMLImageElement) update(node);
    else node.querySelectorAll('img').forEach(update);
  };
  const observer = new root.ownerDocument.defaultView!.MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') scan(record.target);
      record.addedNodes.forEach(scan);
      record.removedNodes.forEach(scan);
    }
  });
  const updates = watchers.get(root) ?? new Set<typeof update>();
  updates.add(update);
  watchers.set(root, updates);
  scan(root);
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
  return () => {
    updates.delete(update);
    observer.disconnect();
    for (const lease of leases.values()) lease.release();
    leases.clear();
  };
}

const LIMIT = 300;
const GRACE_MS = 30_000;

const live = new Map<string, string>();
const leaving = new Map<string, { url: string; timer: ReturnType<typeof setTimeout> }>();

function expire(key: string): void {
  const entry = leaving.get(key);
  if (!entry || consumers.has(entry.url)) return;
  clearTimeout(entry.timer);
  leaving.delete(key);
  URL.revokeObjectURL(entry.url);
}

export function forgetPreviewUrl(src: string): void {
  for (const [key, url] of live) if (url === src) {
    live.delete(key);
    if (url.startsWith('blob:')) revokeLater(url, url);
  }
  for (const [key, entry] of leaving) if (entry.url === src) {
    // A rejected URL must never be resurrected by its content key.
    if (consumers.has(src) && key !== src) {
      clearTimeout(entry.timer);
      leaving.delete(key);
      revokeLater(src, src);
    } else expire(key);
  }
}

function revokeLater(key: string, url: string): void {
  const timer = setTimeout(() => expire(key), GRACE_MS);
  (timer as { unref?: () => void }).unref?.();
  leaving.set(key, { url, timer });
  if (leaving.size > LIMIT + consumers.size) {
    for (const candidate of leaving.keys()) {
      expire(candidate);
      if (leaving.size <= LIMIT + consumers.size) break;
    }
  }
}

/** An `<img>` source for a stored picture: a `data:` URL for SVG (see the header),
 *  an object URL for a raster. Made the first time, then shared by content key. */
export async function srcForBlob(key: string, blob: Blob): Promise<string> {
  const held = heldObjectUrl(key);
  if (held) return held;
  if (blob.type === 'image/svg+xml') {
    const epoch = previewGeneration();
    const url = await svgDataUrl(blob);
    if (epoch !== previewGeneration()) throw new Error('Preview cleared');
    live.set(key, url);
    trim();
    return url;
  }
  return objectUrlFor(key, blob);
}

/** Reads in flight: one SVG becomes a data URL at a time (see svgDataUrl). */
let svgLane: Promise<unknown> = Promise.resolve();

/**
 * An SVG as a base64 `data:` URL. The browser's file reader does the encoding;
 * percent-encoding the text here cost a phone over a second for the large SVG looks a
 * gallery visit draws. The reader still hands its result over on the main thread, and
 * an `<img>` given a `data:` URL reads and parses the SVG at once, so a page asking for
 * many pictures together (a long document's pages, a list of saved work) would get them
 * in one long piece. They go one at a time, and each result is handed over on a turn
 * of the event loop of its own, so input is answered between pictures.
 */
function svgDataUrl(blob: Blob): Promise<string> {
  const run = svgLane.then(() => readSvgDataUrl(blob)).then(url => new Promise<string>(resolve => {
    const timer = setTimeout(() => resolve(url), 0);
    (timer as { unref?: () => void }).unref?.();
  }));
  svgLane = run.catch(() => undefined);
  return run;
}

/** Where there is no FileReader (a test), the bytes are encoded here. */
function readSvgDataUrl(blob: Blob): Promise<string> {
  if (typeof FileReader === 'function') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      // The reader writes the blob's own type, image/svg+xml; the string is not copied.
      reader.onload = () => { const url = reader.result as string; resolve(url.startsWith('data:image/svg+xml') ? url : url.replace(/^data:[^;,]*/, 'data:image/svg+xml')); };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  return blob.arrayBuffer().then(buffer => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:image/svg+xml;base64,${btoa(binary)}`;
  });
}

function trim(): void {
  while (live.size > LIMIT) {
    const [oldKey, oldUrl] = live.entries().next().value as [string, string];
    live.delete(oldKey);
    if (oldUrl.startsWith('blob:')) revokeLater(oldKey, oldUrl);
  }
}

/** The object URL for a stored raster picture, made from `blob` the first time.
 *  Never call this for SVG: use srcForBlob. */
export function objectUrlFor(key: string, blob: Blob): string {
  if (blob.type === 'image/svg+xml') throw new Error('An SVG picture is never handed out as a blob: URL.');
  const held = live.get(key);
  if (held) { live.delete(key); live.set(key, held); return held; }
  const back = leaving.get(key);
  if (back) { clearTimeout(back.timer); leaving.delete(key); live.set(key, back.url); trim(); return back.url; }
  const url = URL.createObjectURL(blob);
  live.set(key, url);
  trim();
  return url;
}

/** The URL already made for a content key, if it is still live. */
export function heldObjectUrl(key: string): string | null {
  const held = live.get(key);
  if (held) { live.delete(key); live.set(key, held); return held; }
  return null;
}

/** How many object URLs are live or waiting to be revoked (tests and the HUD). */
export function objectUrlCount(): number {
  return live.size + leaving.size;
}

/** Revoke everything now (a test teardown, or "Clear all my data"). */
export function revokeAllObjectUrls(): void {
  for (const url of live.values()) { if (url.startsWith('blob:')) try { URL.revokeObjectURL(url); } catch { /* gone */ } }
  for (const { url, timer } of leaving.values()) { clearTimeout(timer); try { URL.revokeObjectURL(url); } catch { /* gone */ } }
  consumers.clear();
  live.clear();
  leaving.clear();
}

/** Whether a URL this module handed out is still live (not revoked). */
export function srcStillLive(src: string): boolean {
  for (const url of live.values()) if (url === src) return true;
  for (const { url } of leaving.values()) if (url === src) return true;
  return false;
}

onPreviewReset(revokeAllObjectUrls);
