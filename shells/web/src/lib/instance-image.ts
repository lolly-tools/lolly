// SPDX-License-Identifier: MPL-2.0
/**
 * Pictures that sit behind the connected instance's sign-in, in the apps.
 *
 * In a browser the page IS the instance, so `<img src="/api/v1/projects/…/files/…">`
 * carries the person's session like any other request. In the apps the instance is
 * another origin and the session is held by the native transport (lib/instance.ts),
 * so the web view asks for the same picture with no session and is refused. Those
 * pictures are read through instanceFetch here and shown from the bytes.
 *
 * Everything else is left exactly as it was: outside the apps, and for any address
 * that is not on the connected instance's own origin, the element gets the address as
 * its `src` and this module makes no request. The session goes only where
 * instanceFetch sends it, which is the instance's origin.
 *
 * {@link installInstanceMedia} does the same for the whole page in the apps, so a view
 * that writes a plain `<img src>` or `fetch(ref.url)` for a catalog asset works there as
 * in a browser: icons, logos and photos in the catalog, the picker and the asset sheet.
 */
import { catalogVerificationRequired } from '../catalog/integrity.ts';
import { isCatalogResourceURL, verifiedResourceURL } from '../catalog/tool-bytes.ts';
import { hasTauriInternals, instanceFetch, needsInstanceTransport } from './instance.ts';

/** The largest picture read this way. A larger one keeps its fallback. */
const MAX_PICTURE_BYTES = 32 * 1024 * 1024;
const PICTURE_TIMEOUT_MS = 30000;
/** Pictures read at once: each crosses to the native side and back as a whole. */
const MAX_AT_ONCE = 3;

/** Catalog pictures read already, newest last, so scrolling back or drawing a list again
 *  reads nothing twice. An address dropped from here is revoked; a picture on screen has
 *  been decoded by then and keeps showing. A project's files are never kept: who may see
 *  one can change, so each is asked for again. */
const KEEP_BYTES = 48 * 1024 * 1024;
const kept = new Map<string, { objectUrl: string; bytes: number }>();
let keptBytes = 0;

function keep(url: string, blob: Blob): string {
  const objectUrl = URL.createObjectURL(blob);
  kept.set(url, { objectUrl, bytes: blob.size });
  keptBytes += blob.size;
  for (const [old, entry] of kept) {
    if (keptBytes <= KEEP_BYTES || old === url) break;
    drop(old, entry);
  }
  return objectUrl;
}

function drop(url: string, entry: { objectUrl: string; bytes: number }): void {
  kept.delete(url);
  keptBytes -= entry.bytes;
  URL.revokeObjectURL(entry.objectUrl);
}

const isCatalogFile = (url: string): boolean => {
  try { return new URL(url).pathname.startsWith('/catalog/'); } catch { return false; }
};

/** The picture read before for `url`, moved to the newest place. */
function keptFor(url: string): string | null {
  const entry = kept.get(url);
  if (!entry) return null;
  kept.delete(url);
  kept.set(url, entry);
  return entry.objectUrl;
}

/**
 * True when this module reads `url`: the instance's own file, in the apps. A file the
 * signed catalog states a hash for is left alone, because catalog/tool-bytes.ts reads that
 * file itself, with the same session, and checks the bytes before they are used.
 */
export function readsForPage(url: string, verified: (url: string) => boolean = u => catalogVerificationRequired() && isCatalogResourceURL(u)): boolean {
  return needsInstanceTransport(url) && !verified(url);
}

/** What this module last gave each element, to tell its own `src` from a new one. */
const given = new WeakMap<HTMLImageElement, string>();
/** Elements a read was started for. */
const waiting = new WeakSet<HTMLImageElement>();

function show(img: HTMLImageElement, objectUrl: string): void {
  given.set(img, objectUrl);
  img.src = objectUrl;
}

let running = 0;
const queue: Array<() => void> = [];

function next(): void {
  while (running < MAX_AT_ONCE && queue.length) {
    running++;
    queue.shift()!();
  }
}

async function read(img: HTMLImageElement, url: string): Promise<void> {
  try {
    const before = keptFor(url);
    if (before) { if (img.dataset.instanceSrc === url) show(img, before); return; }
    const response = await instanceFetch(url, undefined, { timeoutMs: PICTURE_TIMEOUT_MS, maxResponseBytes: MAX_PICTURE_BYTES });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = (response.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
    if (!type.startsWith('image/')) throw new Error('Not a picture');
    const blob = new Blob([await response.arrayBuffer()], { type });
    if (isCatalogFile(url)) {
      const objectUrl = keptFor(url) ?? keep(url, blob);
      if (img.dataset.instanceSrc === url) show(img, objectUrl);
      return;
    }
    if (img.dataset.instanceSrc !== url) return; // the element moved on to another picture
    const objectUrl = URL.createObjectURL(blob);
    const release = (): void => { URL.revokeObjectURL(objectUrl); };
    img.addEventListener('load', release, { once: true });
    img.addEventListener('error', release, { once: true });
    show(img, objectUrl);
  } catch {
    // The same event a refused `src` raises, so each surface's own fallback runs.
    if (img.dataset.instanceSrc === url) img.dispatchEvent(new Event('error'));
  } finally {
    running--;
    next();
  }
}

/**
 * Show the picture at `url` in `img`. Returns true when the picture is being read
 * through the instance transport, false when the element simply got the address.
 */
export function setInstanceImage(img: HTMLImageElement, url: string): boolean {
  if (!readsForPage(url)) {
    delete img.dataset.instanceSrc;
    img.src = url;
    return false;
  }
  const before = keptFor(url);
  if (before) { img.dataset.instanceSrc = url; show(img, before); return true; }
  img.dataset.instanceSrc = url;
  waiting.add(img);
  img.removeAttribute('src');
  const start = (): void => { queue.push(() => { void read(img, url); }); next(); };
  // A lazy picture waits until it is near the screen, as the web view's own loading does.
  if (img.loading === 'lazy' && typeof IntersectionObserver === 'function') {
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      if (img.dataset.instanceSrc === url) start();
    }, { rootMargin: '200px' });
    seen.observe(img);
  } else {
    start();
  }
  return true;
}

const checkedAddress = async (url: string): Promise<string> =>
  (catalogVerificationRequired() && isCatalogResourceURL(url) ? verifiedResourceURL(url) : url);

/**
 * `img.src = url; await img.decode()` for a picture that may be the instance's: resolves
 * once the picture can be painted, rejects when it cannot. Works on an element that is not
 * in the page yet, which the page-wide watch below never sees. On a build with a signed
 * catalog a catalog picture is checked first and shown from the checked bytes. Its plain
 * address reaches the element only after that check, too late for `decode()`.
 */
export async function decodeInstanceImage(img: HTMLImageElement, url: string, checked: (url: string) => Promise<string> = checkedAddress): Promise<void> {
  if (setInstanceImage(img, await checked(url)) && !img.getAttribute('src')) {
    await new Promise<void>((resolve, reject) => {
      img.addEventListener('load', () => resolve(), { once: true });
      img.addEventListener('error', () => reject(new Error('The picture could not be read')), { once: true });
    });
  }
  await img.decode();
}

/** The address the picture in `img` came from, whichever way the bytes arrived. */
export const pictureAddress = (img: HTMLImageElement): string | null => img.dataset.instanceSrc ?? img.getAttribute('src');

/** The same for markup already built: every `<img src>` under `root` on the instance. */
export function hydrateInstanceImages(root: ParentNode): void {
  for (const img of root.querySelectorAll<HTMLImageElement>('img[src], img[data-instance-src]')) follow(img);
}

/** One element's `src` as it stands: taken over when it is the instance's, and let go of
 *  when the page gave the element some other picture. */
function follow(img: HTMLImageElement): void {
  const src = img.getAttribute('src');
  if (!src) {
    // A copy of an element whose picture was still being read: the copy has the address
    // and nothing on the way.
    const pending = img.dataset.instanceSrc;
    if (pending && !waiting.has(img) && !given.has(img)) setInstanceImage(img, pending);
    return;
  }
  if (readsForPage(src)) setInstanceImage(img, src);
  else if (img.dataset.instanceSrc && given.get(img) !== src) delete img.dataset.instanceSrc;
}

/** A catalog file read by the page: a plain GET of `/catalog/…` on the instance. */
function catalogRead(input: RequestInfo | URL, init?: RequestInit): string | null {
  if (typeof input !== 'string' && !(input instanceof URL)) return null;
  if (init?.method && init.method.toUpperCase() !== 'GET') return null;
  const url = String(input);
  if (!/^https?:/i.test(url) || !readsForPage(url)) return null;
  return isCatalogFile(url) ? url : null;
}

let installed = false;

/**
 * The apps only: read the instance's pictures and catalog files with the person's session
 * wherever the page asks for one, as a browser on the instance does. Every other request
 * and every other picture passes through untouched. Does nothing in a browser.
 */
export function installInstanceMedia(): void {
  if (installed || !hasTauriInternals()) return;
  installed = true;
  const plain = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = catalogRead(input, init);
    return url ? instanceFetch(url, init) : plain(input, init);
  };
  const isImage = (node: Node): node is HTMLImageElement => (node as Element).localName === 'img';
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') { if (isImage(record.target)) follow(record.target); continue; }
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (isImage(node)) follow(node);
        else hydrateInstanceImages(node as Element);
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  hydrateInstanceImages(document);
}
