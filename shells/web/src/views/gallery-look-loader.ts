// SPDX-License-Identifier: MPL-2.0
import { markLookFailed, markLookReady } from './gallery-carousel.ts';
import { previewDeadline } from '../lib/preview-deadline.ts';
import type { BakedCoverSet } from '../lib/gallery-covers.ts';
import { onPreviewReset, previewGeneration } from '../lib/preview-scope.ts';
import { decodeInstanceImage, pictureAddress, setInstanceImage } from '../lib/instance-image.ts';
import { retainPreviewUrl } from '../lib/preview-urls.ts';
import { commitPoster, offerRetry, targetSlide } from './gallery-poster.ts';
import { rejectGalleryLook, lookDrawPriority, lookReadPriority } from '../lib/gallery-preview.ts';
import { checkLookStore } from '../lib/featured-render.ts';
import { drawsEverywhere, lookDrawAllowed, watchPreviewBattery, watchPreviewInput, whenLookDrawMayResume } from '../lib/preview-work-gate.ts';
import { captureNeutralPinned } from '../lib/capture-neutral.ts';
import { createPreviewQueue, type PreviewQueue, type PreviewTask, type PreviewMeasure } from '../lib/preview-queue.ts';

// A baked file may arrive while a live render for the same slide is still waiting.
const imageRequest = new WeakMap<HTMLImageElement, symbol>();
// The signed image loader assigns the native src only after checking the downloaded bytes.
const pendingBaked = new WeakSet<HTMLImageElement>();

// A recently unmounted gallery may still have the exact decoded file. Weak
// references let the browser collect the old grid whenever memory is needed.
// Only a fresh manifest match can supply this key. Never move a live or
// temporarily hidden card's image, or reuse a rewritten signed source.
const decoded = new Map<string, WeakRef<HTMLImageElement>>();
onPreviewReset(() => decoded.clear());

function rememberBaked(key: string, img: HTMLImageElement): void {
  if (typeof WeakRef === 'undefined') return;
  decoded.delete(key);
  decoded.set(key, new WeakRef(img));
  if (decoded.size > 300) decoded.delete(decoded.keys().next().value!);
}

function previousBaked(key: string, url: string, doc: Document): HTMLImageElement | undefined {
  const old = decoded.get(key)?.deref();
  if (!old || old.ownerDocument !== doc || old.isConnected || !old.closest('.gcar[data-retired]')) return;
  if (!old.complete || !old.naturalWidth || pictureAddress(old) !== url || old.hasAttribute('srcset')) return;
  return old;
}

/** Maximum concurrent baked-cover reads per document so cold signed fetches do not stall in the connection pool. */
export const MAX_CONCURRENT_BAKED_COVERS = 4;

/** Safety deadline for one active baked-cover read so a stalled image cannot hold a pool slot. */
export const BAKED_COVER_TIMEOUT_MS = 15_000;

interface ActiveBakedLoad {
  valid: () => boolean;
  img: HTMLImageElement;
  cleanup: () => void;
}

interface QueuedBakedLoad {
  card: HTMLElement;
  cancel: () => void;
  valid: () => boolean;
  highPriority: boolean;
  start: () => boolean;
}

interface BakedLoadPool {
  active: Map<symbol, ActiveBakedLoad>;
  queue: QueuedBakedLoad[];
}

const bakedPools = new WeakMap<Document, BakedLoadPool>();

function poolFor(doc: Document): BakedLoadPool {
  let pool = bakedPools.get(doc);
  if (!pool) {
    pool = { active: new Map(), queue: [] };
    bakedPools.set(doc, pool);
  }
  return pool;
}

function pruneBakedPool(pool: BakedLoadPool): void {
  for (const [request, entry] of pool.active) {
    if (!entry.valid() || imageRequest.get(entry.img) !== request) {
      entry.cleanup();
    }
  }
}

/** Drop waiting covers that left the prefetch area. Already started reads
 * finish normally and the observer can request a skipped card again. */
export function pruneGalleryLoads(doc: Document, distant?: WeakSet<Element>): void {
  const pool = bakedPools.get(doc);
  if (!pool) return;
  pool.queue = pool.queue.filter(item => {
    if (item.valid() && !distant?.has(item.card)) return true;
    item.cancel();
    return false;
  });
  drainBakedPool(pool);
}

function drainBakedPool(pool: BakedLoadPool): void {
  pruneBakedPool(pool);
  while (pool.active.size < MAX_CONCURRENT_BAKED_COVERS && pool.queue.length > 0) {
    const next = pool.queue.shift()!;
    next.start();
  }
}

function enqueueBakedLoad(pool: BakedLoadPool, item: QueuedBakedLoad): void {
  if (item.highPriority) {
    let idx = 0;
    while (idx < pool.queue.length && pool.queue[idx]!.highPriority) idx += 1;
    pool.queue.splice(idx, 0, item);
  } else {
    pool.queue.push(item);
  }
}

export function currentPoster(gcar: HTMLElement, slide: HTMLElement): () => boolean {
  const generation = previewGeneration();
  const target = targetSlide(slide);
  return () => generation === previewGeneration() && gcar.isConnected && gcar.contains(slide)
    && !gcar.hasAttribute('data-retired') && targetSlide(slide) === target;
}

export async function loadGalleryLook(
  gcar: HTMLElement,
  slide: HTMLElement,
  render: () => Promise<{ thumb: string; href: string }>,
  timeoutMs = 30_000,
  retry?: () => void,
  reading = false,
): Promise<boolean> {
  const target = targetSlide(slide);
  const img = target.querySelector<HTMLImageElement>('.gcar-img');
  const valid = currentPoster(gcar, slide);
  if (!valid() || !img || slideFinished(slide)) return true;
  const request = Symbol();
  imageRequest.set(img, request);
  const current = (): boolean => valid() && imageRequest.get(img) === request;
  let release: (() => void) | undefined;
  const work = async (): Promise<void> => {
    const { thumb, href } = await render();
    if (!current()) return;
    if (!thumb) throw new Error('Preview unavailable');
    const candidate = gcar.ownerDocument.createElement('img');
    candidate.className = 'gcar-img';
    candidate.alt = '';
    candidate.setAttribute('aria-hidden', 'true');
    candidate.decoding = 'async';
    release = retainPreviewUrl(thumb);
    try { await decodeInstanceImage(candidate, thumb); } catch (error) {
      if (current()) rejectGalleryLook(thumb);
      throw error;
    }
    if (!current()) return;
    commitPoster(slide, candidate, href);
    markLookReady(gcar, slide, reading ? undefined : candidate);
  };
  try {
    await previewDeadline(work(), timeoutMs);
    return true;
  } catch {
    if (!current()) return true;
    imageRequest.delete(img);
    if (reading) return false;
    if (!slide.classList.contains('is-loaded')) markLookFailed(gcar, slide);
    if (retry) offerRetry(slide, retry);
    return false;
  } finally { release?.(); }
}

/**
 * A baked cover is a plain file, so the browser fetches and decodes it with no render and
 * no queue. Returns false when the slide already has a finished picture. A cover held from
 * before a repaint (showHeldLook) is a stand-in, so the baked file replaces that picture.
 * A file that does not load is taken off the slide again and `onMissing` runs, so the
 * caller can render the look live.
 */
export function placeBakedCover(
  gcar: HTMLElement,
  slide: HTMLElement,
  url: string,
  href: Promise<string>,
  onMissing: () => void,
  cacheKey?: string,
  restoreOnly = false,
  timeoutMs = BAKED_COVER_TIMEOUT_MS,
): boolean {
  const valid = currentPoster(gcar, slide);
  const img = targetSlide(slide).querySelector<HTMLImageElement>('.gcar-img');
  if (!valid() || !img || slideFinished(slide)) return false;
  const previous = cacheKey ? previousBaked(cacheKey, url, gcar.ownerDocument) : undefined;
  if (previous && cacheKey) {
    const key = cacheKey;
    const request = Symbol();
    imageRequest.set(img, request);
    pendingBaked.add(img);
    void href.catch(() => null).then(target => {
      pendingBaked.delete(img);
      if (!valid() || imageRequest.get(img) !== request) return;
      if (!target || previousBaked(key, url, gcar.ownerDocument) !== previous) { onMissing(); return; }
      commitPoster(slide, previous, target);
      markLookReady(gcar, slide);
    });
    return true;
  }
  if (restoreOnly) return false;
  const candidate = img.dataset.held !== undefined || !img.isConnected
    ? gcar.ownerDocument.createElement('img') : img;
  candidate.className = 'gcar-img';
  candidate.alt = '';
  candidate.setAttribute('aria-hidden', 'true');
  const pool = poolFor(gcar.ownerDocument);
  pruneGalleryLoads(gcar.ownerDocument);
  const request = Symbol();
  imageRequest.set(img, request);
  pendingBaked.add(img);
  const highPriority = img.getAttribute('fetchpriority') === 'high';
  candidate.decoding = 'async';

  const cancel = (): void => {
    if (imageRequest.get(img) !== request) return;
    pendingBaked.delete(img);
    imageRequest.delete(img);
  };
  const start = (): boolean => {
    if (!valid() || imageRequest.get(img) !== request) {
      cancel();
      return false;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cleanup = (): void => {
      if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
      pendingBaked.delete(img);
      candidate.removeEventListener('load', loaded);
      candidate.removeEventListener('error', failed);
      pool.active.delete(request);
    };
    const stop = (): void => {
      const wasActive = pool.active.has(request);
      cleanup();
      if (wasActive) drainBakedPool(pool);
    };
    const loaded = (): void => {
      stop();
      if (!valid() || imageRequest.get(img) !== request) return;
      const ready = typeof candidate.decode === 'function'
        ? Promise.all([href, candidate.decode()]).then(([target]) => target) : href;
      void ready.then(target => {
        if (!valid() || imageRequest.get(img) !== request) return;
        commitPoster(slide, candidate, target);
        if (cacheKey) rememberBaked(cacheKey, candidate);
        markLookReady(gcar, slide, candidate);
      }).catch(failed);
    };
    const failed = (): void => {
      stop();
      if (!valid() || imageRequest.get(img) !== request) return;
      delete candidate.dataset.instanceSrc;
      candidate.removeAttribute('src');
      onMissing();
    };
    pool.active.set(request, { valid, img, cleanup });
    // The gallery observer already gates cover starts to cards near the screen.
    // Leaving loading="lazy" inside a 4-slot pool lets offscreen cards hold all
    // slots without firing load or error (instance-image.ts uses 200px vs 250px).
    candidate.loading = 'eager';
    candidate.addEventListener('load', loaded);
    candidate.addEventListener('error', failed);
    timer = setTimeout(failed, timeoutMs);
    (timer as { unref?: () => void }).unref?.();
    setInstanceImage(candidate, url);
    if (candidate.complete && candidate.naturalWidth && pictureAddress(candidate) === url) loaded();
    return true;
  };

  if (pool.active.size < MAX_CONCURRENT_BAKED_COVERS) start();
  else enqueueBakedLoad(pool, { card: gcar, cancel, valid, highPriority, start });
  return true;
}

// Use the normal file pool, but never take the live render's slot. The two
// reads race. A decoded personal or held picture always wins, in either order.
const pendingStandIns = new WeakSet<HTMLImageElement>();
function placeStandIn(gcar: HTMLElement, slide: HTMLElement, url: string, href: Promise<string>): boolean {
  const img = slide.querySelector<HTMLImageElement>('.gcar-img');
  const current = currentPoster(gcar, slide);
  if (!img || targetSlide(slide) !== slide || pendingStandIns.has(img)) return false;
  const valid = () => current() && img.isConnected && !pendingBaked.has(img) && !img.getAttribute('src');
  if (!valid()) return false;
  const pool = poolFor(gcar.ownerDocument);
  const cancel = () => { pendingStandIns.delete(img); };
  const highPriority = img.getAttribute('fetchpriority') === 'high';
  const start = (): boolean => {
    if (!valid()) { cancel(); return false; }
    const candidate = gcar.ownerDocument.createElement('img');
    candidate.className = 'gcar-img';
    candidate.alt = '';
    candidate.dataset.held = '';
    candidate.decoding = 'async';
    const request = Symbol();
    imageRequest.set(candidate, request);
    const cleanup = () => { pool.active.delete(request); cancel(); };
    pool.active.set(request, { valid, img: candidate, cleanup });
    void previewDeadline(Promise.all([href, decodeInstanceImage(candidate, url)])).then(([target]) => {
      if (!valid() || !pool.active.has(request)) return;
      commitPoster(slide, candidate, target);
      markLookReady(gcar, slide);
    }).catch(() => { /* The regular read and draw are already queued. */ }).finally(() => {
      if (!pool.active.has(request)) return;
      cleanup();
      drainBakedPool(pool);
    });
    return true;
  };
  pendingStandIns.add(img);
  enqueueBakedLoad(pool, { card: gcar, cancel, valid, highPriority, start });
  drainBakedPool(pool);
  return true;
}

/** What the baked pass reads from one card: its tool, and the look its first slide shows. */
export interface CoverTarget { tool: { id: string; version?: string }; look: { templateId?: string }; index: number }

/**
 * Put every baked cover this visitor's context allows onto its card: one context read and
 * one manifest for the whole grid, then bounded downloads start eager cards ahead of lazy
 * cards. A cover placed here does not wait for the render queue, which is held behind the
 * welcome and runs one job at a time on idle. Performance UI draws no live look, and a
 * picture that needs no render costs that mode nothing, so its cards get their baked cover too.
 *
 * `targetOf` reads a card's tool and first look, `hrefOf` gives the address the look
 * opens, and `renderLive` queues a card whose baked file turned out to be missing.
 * Returns how many covers were placed.
 */
export function placeBakedCovers<T extends CoverTarget>(
  baked: BakedCoverSet,
  cars: readonly HTMLElement[],
  targetOf: (gcar: HTMLElement, slide: HTMLElement) => T | null,
  hrefOf: (target: T) => Promise<string>,
  renderLive: (gcar: HTMLElement) => void,
  scheduled: WeakSet<HTMLElement>,
  restoreOnly = false,
): number {
  if (restoreOnly && !decoded.size) return 0;
  const high: HTMLElement[] = [];
  const rest: HTMLElement[] = [];
  for (const gcar of cars) {
    if (gcar.querySelector('.gcar-slide--ex .gcar-img')?.getAttribute('fetchpriority') === 'high') high.push(gcar);
    else if (!restoreOnly) rest.push(gcar);
  }
  let placed = 0;
  for (const gcar of [...high, ...rest]) {
    const slide = gcar.isConnected ? gcar.querySelector<HTMLElement>('.gcar-slide--ex') : null;
    const target = slide ? targetOf(gcar, slide) : null;
    const url = target ? baked.fileFor(target.tool, target.index, target.look.templateId) : null;
    if (baked.standIn) {
      if (!restoreOnly && slide && target && url && placeStandIn(gcar, slide, url, hrefOf(target))) placed += 1;
      continue;
    }
    if (slide && target && url && placeBakedCover(gcar, slide, url, hrefOf(target), () => {
      // A queued read may have already returned while the baked file was pending.
      scheduled.delete(targetSlide(slide));
      renderLive(gcar);
    }, JSON.stringify([url, target.tool.id, target.tool.version, target.index, target.look.templateId]), restoreOnly)) placed += 1;
  }
  return placed;
}

export async function showHeldLook(gcar: HTMLElement, slide: HTMLElement, thumb: string, href?: string): Promise<void> {
  const img = slide.querySelector<HTMLImageElement>('.gcar-img');
  const valid = currentPoster(gcar, slide);
  if (!valid() || !img || img.getAttribute('src') || pendingBaked.has(img) || targetSlide(slide) !== slide) return;
  img.dataset.held = '';
  img.decoding = 'async';
  img.src = thumb;
  try { await img.decode(); } catch {
    if (valid() && img.isConnected) {
      rejectGalleryLook(thumb);
      img.removeAttribute('src');
      delete img.dataset.held;
    }
    return;
  }
  if (valid() && img.isConnected && img.dataset.held !== undefined && img.getAttribute('src') === thumb) {
    commitPoster(slide, img, href ?? slide.querySelector('a')?.getAttribute('href') ?? '');
    markLookReady(gcar, slide);
  }
}

export function withHeldLook<T>(gcar: HTMLElement, slide: HTMLElement, held: Promise<string | null>, href: Promise<string>, job: T): T {
  const valid = currentPoster(gcar, slide);
  void Promise.all([held, href]).then(([thumb, link]) => {
    if (thumb && valid()) return showHeldLook(gcar, slide, thumb, link);
  }).catch(() => {});
  return job;
}

/** A slide that already shows a finished picture (a held stand-in does not count). */
export function slideFinished(slide: HTMLElement): boolean {
  const img = targetSlide(slide).querySelector<HTMLImageElement>('.gcar-img');
  return !!img && (pendingBaked.has(img) || (!!img.getAttribute('src') && img.dataset.held === undefined));
}

/**
 * Show a slide's stored look, if there is one: `stored` reads it (a baked cover or the
 * preview store, never a render). Resolves false when the look still has to be drawn.
 */
export async function readStoredLook(gcar: HTMLElement, slide: HTMLElement, stored: () => Promise<string | null>, href: () => Promise<string>): Promise<boolean> {
  if (slideFinished(slide)) return true;
  const valid = currentPoster(gcar, slide);
  const thumb = await stored().catch(() => null);
  if (!valid()) return true;
  if (!thumb) return false;
  return loadGalleryLook(gcar, slide, async () => ({ thumb, href: await href() }), 30_000, undefined, true);
}

/**
 * One card's look work for the shared queue: read the stored look on the next idle
 * moment, and when there is none, queue its draw behind every read, for when the page
 * is at rest and the card is near the screen (lib/gallery-preview.ts says where each
 * may happen; the queue's draw gate says when). `base` is the card's
 * galleryPreviewPriority. A capture or a cover bake draws at once, as before, so its
 * baselines and files hold.
 */
export function lookTask(queue: Pick<PreviewQueue, 'add'>, card: HTMLElement, base: (measure: PreviewMeasure) => number | null, work: { read(): Promise<boolean>; draw(): Promise<unknown>; done(): boolean }): PreviewTask {
  const everywhere = drawsEverywhere(captureNeutralPinned());
  return {
    coverRead: !everywhere,
    priority: measure => (everywhere ? base(measure) : lookReadPriority(card, base(measure), measure)),
    stale: () => !card.isConnected,
    run: async () => {
      if (everywhere) { await work.draw(); return; }
      if (await work.read()) return;
      queue.add({
        draw: true,
        priority: measure => lookDrawPriority(card, base(measure), measure),
        stale: () => !card.isConnected || work.done(),
        run: async () => { await work.draw(); },
      });
    },
  };
}

/** The gallery's one preview queue: a stored look is read on the next idle moment, a
 *  missing one drawn only when the page is at rest (lib/preview-work-gate.ts), one at
 *  draw at a time. */
export function createLookQueue(): PreviewQueue {
  watchPreviewInput();
  watchPreviewBattery();
  checkLookStore();
  return createPreviewQueue(undefined, undefined, undefined, { allowed: lookDrawAllowed, whenMayResume: fn => whenLookDrawMayResume(fn) });
}
