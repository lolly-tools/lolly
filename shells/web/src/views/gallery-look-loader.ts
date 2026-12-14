// SPDX-License-Identifier: MPL-2.0
import { markLookFailed, markLookReady } from './gallery-carousel.ts';
import { previewDeadline } from '../lib/preview-deadline.ts';
import type { BakedCoverSet } from '../lib/gallery-covers.ts';
import { heldGalleryLook, lookDrawPriority, lookReadPriority } from '../lib/gallery-preview.ts';
import { checkLookStore } from '../lib/featured-render.ts';
import { drawsEverywhere, lookDrawAllowed, watchPreviewBattery, watchPreviewInput, whenLookDrawMayResume } from '../lib/preview-work-gate.ts';
import { captureNeutralPinned } from '../lib/capture-neutral.ts';
import { createPreviewQueue, type PreviewQueue, type PreviewTask } from '../lib/preview-queue.ts';

// A baked file may arrive while a live render for the same slide is still waiting.
const imageRequest = new WeakMap<HTMLImageElement, symbol>();
// The signed image loader assigns the native src only after checking the downloaded bytes.
const pendingBaked = new WeakSet<HTMLImageElement>();

/** Maximum concurrent baked-cover reads per document so cold signed fetches do not stall in the connection pool. */
export const MAX_CONCURRENT_BAKED_COVERS = 4;

interface ActiveBakedLoad {
  gcar: HTMLElement;
  img: HTMLImageElement;
  cleanup: () => void;
}

interface QueuedBakedLoad {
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
    if (!entry.gcar.isConnected || imageRequest.get(entry.img) !== request) {
      entry.cleanup();
    }
  }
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

/** A failed or stalled preview releases the serial queue and stays visibly failed. */
export async function loadGalleryLook(
  gcar: HTMLElement,
  slide: HTMLElement,
  render: () => Promise<{ thumb: string; href: string }>,
  timeoutMs = 30_000,
): Promise<void> {
  const img = slide.querySelector<HTMLImageElement>('.gcar-img');
  // A cover held from before a repaint (showHeldLook) is a stand-in: the render replaces the held picture.
  if (!gcar.isConnected || !img || pendingBaked.has(img) || (img.getAttribute('src') && img.dataset.held === undefined)) return;
  const request = Symbol();
  imageRequest.set(img, request);
  const current = (): boolean => gcar.isConnected && imageRequest.get(img) === request;
  const work = async (): Promise<void> => {
    const { thumb, href } = await render();
    if (!current()) return;
    if (!thumb) throw new Error('Preview unavailable');
    img.decoding = 'async';
    img.src = thumb;
    await img.decode();
    if (!current()) return;
    delete img.dataset.held;
    slide.querySelector('a')?.setAttribute('href', href);
    markLookReady(gcar, slide);
  };
  try {
    await previewDeadline(work(), timeoutMs);
  } catch {
    if (current()) {
      imageRequest.delete(img);
      img.removeAttribute('src');
      markLookFailed(gcar, slide);
    }
  }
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
): boolean {
  const img = slide.querySelector<HTMLImageElement>('.gcar-img');
  if (!gcar.isConnected || !img || pendingBaked.has(img) || (img.getAttribute('src') && img.dataset.held === undefined)) return false;
  const pool = poolFor(gcar.ownerDocument);
  pruneBakedPool(pool);
  const request = Symbol();
  imageRequest.set(img, request);
  delete img.dataset.held;
  pendingBaked.add(img);
  const highPriority = img.getAttribute('fetchpriority') === 'high';
  // A card far down the page fetches its file when the page gets there, not on arrival.
  if (!highPriority) img.loading = 'lazy';
  img.decoding = 'async';

  const start = (): boolean => {
    if (!gcar.isConnected || imageRequest.get(img) !== request) {
      pendingBaked.delete(img);
      return false;
    }
    const cleanup = (): void => {
      pendingBaked.delete(img);
      img.removeEventListener('load', loaded);
      img.removeEventListener('error', failed);
      pool.active.delete(request);
    };
    const stop = (): void => {
      const wasActive = pool.active.has(request);
      cleanup();
      if (wasActive) drainBakedPool(pool);
    };
    const loaded = (): void => {
      stop();
      if (!gcar.isConnected || imageRequest.get(img) !== request) return;
      void href.then((target) => slide.querySelector('a')?.setAttribute('href', target)).catch(() => { /* the default route stays */ });
      markLookReady(gcar, slide);
    };
    const failed = (): void => {
      stop();
      if (!gcar.isConnected || imageRequest.get(img) !== request) return;
      img.removeAttribute('src');
      onMissing();
    };
    pool.active.set(request, { gcar, img, cleanup });
    img.addEventListener('load', loaded);
    img.addEventListener('error', failed);
    img.src = url;
    return true;
  };

  if (pool.active.size < MAX_CONCURRENT_BAKED_COVERS) start();
  else enqueueBakedLoad(pool, { highPriority, start });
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
): number {
  const high: HTMLElement[] = [];
  const rest: HTMLElement[] = [];
  for (const gcar of cars) {
    if (gcar.querySelector('.gcar-slide--ex .gcar-img')?.getAttribute('fetchpriority') === 'high') high.push(gcar);
    else rest.push(gcar);
  }
  let placed = 0;
  for (const gcar of [...high, ...rest]) {
    const slide = gcar.isConnected ? gcar.querySelector<HTMLElement>('.gcar-slide--ex') : null;
    const target = slide ? targetOf(gcar, slide) : null;
    const url = target ? baked.fileFor(target.tool, target.index, target.look.templateId) : null;
    if (slide && target && url && placeBakedCover(gcar, slide, url, hrefOf(target), () => renderLive(gcar))) placed += 1;
  }
  return placed;
}

/**
 * Put a cover held from before a repaint (lib/gallery-preview.ts heldGalleryLook) on a
 * slide. The tile then shows the last picture while the new one is drawn. loadGalleryLook
 * replaces the held picture, or takes the picture off if the new draw fails.
 */
export async function showHeldLook(gcar: HTMLElement, slide: HTMLElement, thumb: string): Promise<void> {
  const img = slide.querySelector<HTMLImageElement>('.gcar-img');
  if (!gcar.isConnected || !img || img.getAttribute('src')) return;
  img.dataset.held = '';
  img.decoding = 'async';
  img.src = thumb;
  try { await img.decode(); } catch { return; }
  if (gcar.isConnected && img.dataset.held !== undefined && img.getAttribute('src') === thumb) markLookReady(gcar, slide);
}

/**
 * Hand a slide's render job to the queue, first putting up the cover drawn for that
 * look earlier in this visit, if there is one (a design system or theme change).
 */
export function withHeldLook<T>(gcar: HTMLElement, slide: HTMLElement, toolId: string, index: number, job: T): T {
  const held = heldGalleryLook(toolId, index);
  if (held) void showHeldLook(gcar, slide, held);
  return job;
}

/** A slide that already shows a finished picture (a held stand-in does not count). */
export function slideFinished(slide: HTMLElement): boolean {
  const img = slide.querySelector<HTMLImageElement>('.gcar-img');
  return !!img && (pendingBaked.has(img) || (!!img.getAttribute('src') && img.dataset.held === undefined));
}

/**
 * Show a slide's stored look, if there is one: `stored` reads it (a baked cover or the
 * preview store, never a render). Resolves false when the look still has to be drawn.
 */
export async function readStoredLook(gcar: HTMLElement, slide: HTMLElement, stored: () => Promise<string | null>, href: () => Promise<string>): Promise<boolean> {
  if (slideFinished(slide)) return true;
  const thumb = await stored().catch(() => null);
  if (!thumb) return false;
  await loadGalleryLook(gcar, slide, async () => ({ thumb, href: await href() }));
  return true;
}

/**
 * One card's look work for the shared queue: read the stored look on the next idle
 * moment, and when there is none, queue its draw behind every read, for when the page
 * is at rest and the card is near the screen (lib/gallery-preview.ts says where each
 * may happen; the queue's draw gate says when). `base` is the card's
 * galleryPreviewPriority. A capture or a cover bake draws at once, as before, so its
 * baselines and files hold.
 */
export function lookTask(queue: Pick<PreviewQueue, 'add'>, card: HTMLElement, base: () => number | null, work: { read(): Promise<boolean>; draw(): Promise<unknown>; done(): boolean }): PreviewTask {
  const everywhere = drawsEverywhere(captureNeutralPinned());
  return {
    priority: () => (everywhere ? base() : lookReadPriority(card, base())),
    stale: () => !card.isConnected,
    run: async () => {
      if (everywhere) { await work.draw(); return; }
      if (await work.read()) return;
      queue.add({
        draw: true,
        priority: () => lookDrawPriority(card, base()),
        stale: () => !card.isConnected || work.done(),
        run: async () => { await work.draw(); },
      });
    },
  };
}

/** The gallery's one preview queue: a stored look is read on the next idle moment, a
 *  missing one drawn only when the page is at rest (lib/preview-work-gate.ts), one at
 *  a time. */
export function createLookQueue(): PreviewQueue {
  watchPreviewInput();
  watchPreviewBattery();
  checkLookStore();
  return createPreviewQueue(undefined, undefined, undefined, { allowed: lookDrawAllowed, whenMayResume: fn => whenLookDrawMayResume(fn) });
}
