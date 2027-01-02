// SPDX-License-Identifier: MPL-2.0
import { previewGeneration } from './preview-scope.ts';
/**
 * Gallery, featured and template previews, drawn through the real export path and
 * kept in the one preview store (plan 373).
 *
 * A look's picture is found by its recipe (lib/preview-recipe.ts: the tool and its
 * version, the values, the design-system context, the colourway and the poster
 * frame), so the featured row, a gallery cover and a template preview of the same
 * look share one entry and one render. A miss is drawn by the offscreen source of
 * the preview writer (lib/preview-render.ts) and stored. Build-time artwork cannot
 * identify the person's active palette, so it is never substituted for a render.
 */

// render-export (→ createRuntime → Handlebars + tool loader → Ajv) is imported LAZILY
// inside lib/preview-render.ts - the featured row mounts on the gallery landing, and
// a static import would pull the whole render engine onto the render-blocking boot
// chunk. The variant thumbnails render post-paint (the cross-fade builds up), so it
// loads then. A cache hit never loads it at all.
import { newWorkTokenSelection, type ColourwaySeedHost } from './colourway-seed.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { PreparedPicture } from '../bridge/preview-store.ts';

type FeaturedHost = HostV1;

import { rasterFormatOf, displayFormatOf } from './preview-formats.ts';
// The format rules live in a leaf module; re-exported here for the callers that
// have always imported them from this one.
export { rasterFormatOf, displayFormatOf, coverFormats } from './preview-formats.ts';

/** Where the picture comes from and goes: the preview store and the offscreen
 *  writer. Replaced in tests, which have no IndexedDB and no render stage. */
export const previewSeams = {
  pageCount: async (key: string) => (await import('./preview-cache.ts')).cachedPageCount(key),
  renderPages: async (...args: Parameters<typeof import('./preview-render.ts').renderPagePictures>) => (await import('./preview-render.ts')).renderPagePictures(...args),
  cached: async (key: string): Promise<string | null> => (await import('./preview-cache.ts')).cachedPreview(key),
  store: async (key: string, picture: import('../bridge/preview-store.ts').PreparedPicture): Promise<string> => (await import('./preview-cache.ts')).storePreview(key, picture),
  render: async (...args: Parameters<typeof import('./preview-render.ts').renderLookPicture>) => (await import('./preview-render.ts')).renderLookPicture(...args),
  empty: async (): Promise<boolean> => (await import('./preview-cache.ts')).previewCacheEmpty(),
  /** The formats this look can export: the tool's list narrowed by the look's own values
   *  (lib/export-format-driver.ts). A tool that cannot be read keeps the list given. */
  formats: async (toolId: string, values: Record<string, unknown>, formats: readonly string[] | undefined): Promise<readonly string[] | undefined> => {
    try {
      const [{ getTool }, { formatsForValues }] = await Promise.all([import('../bridge/tool-loader.ts'), import('./export-format-driver.ts')]);
      return formatsForValues((await getTool(toolId)).manifest, values, formats);
    } catch { return formats; }
  },
};

/** Skip cold reads until the first write or the next gallery mount. */
let storeEmpty: Promise<boolean> = Promise.resolve(false);

/**
 * Ask the preview store once, as a gallery mounts, whether it holds any look at all.
 * When it holds none (a first visit), reading a stored look answers "not drawn yet" at
 * once, without the template file a read would otherwise fetch first: on a phone those
 * reads cost a network round trip each, one after another, before the first draw.
 */
export function checkLookStore(): void {
  storeEmpty = previewSeams.empty().catch(() => false);
}

/** The last cold check, invalidated as soon as a render supplies a picture. */
export function lookStoreEmpty(): Promise<boolean> {
  return storeEmpty;
}

// In-flight renders, keyed by recipe. The featured hero row and the gallery carousel
// both ask for the same look during the post-load window; without this, each ~350ms
// offscreen render (+ main-thread raster) runs twice concurrently. Both callers share
// one promise; evicted on settle so failures retry.
const inflight = new Map<string, Promise<string>>();

function previewScope(prefix: string): string | undefined {
  if (prefix.startsWith('team:')) return prefix;
  return prefix.startsWith('template@') ? prefix.slice('template@'.length) : undefined;
}

/** The recipe key of one look (exported for tests). */
export async function lookRecipe(host: FeaturedHost, toolId: string, values: Record<string, unknown>, previewTimeMs?: number, scope?: string): Promise<{ key: string; context: string; tokenSelection: unknown }> {
  const { previewContextDigest, previewRecipeKey, catalogToolVersion } = await import('./preview-recipe.ts');
  // A cover opens as the person's own colourway, so it is drawn in that colourway too.
  const tokenSelection = await newWorkTokenSelection(host as ColourwaySeedHost);
  const context = await previewContextDigest(host);
  const vw = Number((values as { width?: unknown }).width);
  const vh = Number((values as { height?: unknown }).height);
  const key = await previewRecipeKey({
    tool: toolId, version: catalogToolVersion(toolId), values, context,
    ...(tokenSelection ? { colourway: tokenSelection } : {}),
    ...(previewTimeMs !== undefined ? { frame: previewTimeMs } : {}),
    ...(vw > 0 && vh > 0 ? { size: { width: vw, height: vh } } : {}),
    ...(scope ? { scope } : {}),
  });
  return { key, context, tokenSelection };
}

/**
 * Render (or reuse a stored) preview of one look and return an `<img>` source: a
 * data URL for SVG, an object URL for a raster (lib/preview-urls.ts). `values` is
 * the look's input map - seeded into the render exactly the way URL params are.
 * watermark/embedMeta are off: this is a showcase picture, not a deliverable.
 *
 * Vector-first: renders at displayFormatOf (SVG when the tool lists it). If that throws
 * - an svg-less tool, or one the HTML→SVG walker can't handle - and the tool also has a
 * raster format, it falls back to raster so the preview still shows rather than vanishing.
 *
 * The store finds a picture by what was drawn, not by who asked: `variantIndex` and
 * the plain `keyPrefix` labels are the callers' own bookkeeping. A prefix that carries a
 * brand scope (`template@<tag>`, the template chooser's mounted brand slots) is part
 * of what was drawn, so it enters the recipe.
 */
export async function renderFeaturedVariant(
  host: FeaturedHost,
  toolId: string,
  formats: readonly string[] | undefined,
  _variantIndex: number | string,
  values: Record<string, unknown>,
  keyPrefix = 'featured',
  previewTimeMs?: number,
  fresh = false,
): Promise<string> {
  const epoch = previewGeneration();
  const primary = displayFormatOf(formats);
  if (!primary) throw new Error(`no displayable export format for ${toolId}`);
  const scope = previewScope(keyPrefix);
  const { key, context, tokenSelection } = await lookRecipe(host, toolId, values, previewTimeMs, scope);
  const hit = fresh ? null : await previewSeams.cached(key);
  if (epoch !== previewGeneration()) throw new Error('Preview cleared');
  if (hit) return hit;
  const request = epoch + key;
  const running = inflight.get(request);
  if (running) return running;
  const job = (async () => {
    const vw = Number((values as { width?: unknown }).width);
    const vh = Number((values as { height?: unknown }).height);
    const opts = { tokenSelection: tokenSelection ?? undefined, previewTimeMs, recipe: key, ...(vw > 0 && vh > 0 ? { width: vw, height: vh } : {}) };
    // A look is drawn in a format it can export. Gradient lists SVG, but its Field
    // method is raster only: walked as SVG, every Field look came out as the same wash.
    const own = await previewSeams.formats(toolId, values, formats);
    const format = displayFormatOf(own) ?? primary;
    let picture: PreparedPicture;
    try {
      picture = await previewSeams.render(host, toolId, format, values, opts);
    } catch (e) {
      const raster = rasterFormatOf(own);
      if (format !== 'svg' || !raster || raster === format) throw e;
      picture = await previewSeams.render(host, toolId, raster, values, opts);
    }
    // The brand changed while this rendered: the picture belongs to the old one.
    const { previewContextDigest } = await import('./preview-recipe.ts');
    if (context !== await previewContextDigest(host) || epoch !== previewGeneration()) throw new Error('Preview brand changed during rendering');
    const src = await previewSeams.store(key, picture);
    storeEmpty = Promise.resolve(false);
    return src;
  })();
  inflight.set(request, job);
  try { return await job; } finally { inflight.delete(request); }
}

/**
 * The stored picture of one look, or null when it has not been drawn yet. Never
 * renders, so a look already in the preview store costs a read and no tool code: the
 * gallery reads every stored look first and draws the missing ones later, when the
 * page is at rest (lib/preview-queue.ts, lib/preview-work-gate.ts). Same recipe as
 * renderFeaturedVariant, so the two always agree on what is stored.
 */
export async function storedFeaturedVariant(
  host: FeaturedHost,
  toolId: string,
  formats: readonly string[] | undefined,
  values: Record<string, unknown>,
  keyPrefix = 'featured',
  previewTimeMs?: number,
): Promise<string | null> {
  if (!displayFormatOf(formats) || await storeEmpty) return null;
  const scope = previewScope(keyPrefix);
  const { key } = await lookRecipe(host, toolId, values, previewTimeMs, scope);
  return previewSeams.cached(key);
}

/**
 * Could this look src fail after it is set? A data URL cannot. A manifest file can
 * 404, and an object URL can be revoked once it leaves the reader's map
 * (lib/preview-urls.ts), so both get the error path below, which draws the look
 * again (a store hit, normally, with a fresh URL).
 */
export function isManifestLook(src: string): boolean {
  return !src.startsWith('data:');
}

/** Compatibility entry point for callers recovering an older manifest image or a
 *  revoked object URL: the same look, found again by its recipe. */
export function renderMissingLook(
  host: FeaturedHost,
  toolId: string,
  formats: readonly string[] | undefined,
  variantIndex: number | string,
  values: Record<string, unknown>,
): Promise<string> {
  return renderFeaturedVariant(host, toolId, formats, variantIndex, values, 'featured-missing');
}

/**
 * Render (or reuse stored) previews of EVERY PAGE of a paged tool (render.paged) and
 * return one `<img>` source per page, each page stored as its own entry with the
 * page index in its recipe. Vector-first with the same raster fallback as
 * renderFeaturedVariant. Used by the gallery tile's preview strip so a multi-page doc
 * scrolls through its actual pages instead of one cramped all-pages thumbnail.
 */
export async function renderFeaturedPages(
  host: FeaturedHost,
  toolId: string,
  formats: readonly string[] | undefined,
  opts: { storedOnly?: boolean; fresh?: boolean } = {},
): Promise<string[] | null> {
  const primary = displayFormatOf(formats);
  if (!primary) throw new Error(`no displayable export format for ${toolId}`);
  const epoch = previewGeneration();
  const { previewContextDigest, previewRecipeKey, catalogToolVersion } = await import('./preview-recipe.ts');
  const { storePageCount } = await import('./preview-cache.ts');
  const context = await previewContextDigest(host);
  const version = catalogToolVersion(toolId);
  const countKey = await previewRecipeKey({ tool: toolId, version, values: {}, context, frame: 'pages' });
  // The page count is kept as a tiny row of its own: a cached set needs no render
  // to know how many pages it has.
  const known = opts.fresh ? null : await previewSeams.pageCount(countKey);
  if (known) {
    // One page at a time: an SVG page becomes a data URL on the main thread
    // (lib/preview-urls.ts), so a long document read all at once held the page.
    const srcs: string[] = [];
    for (let page = 0; page < known; page++) {
      const src = await previewSeams.cached(await previewRecipeKey({ tool: toolId, version, values: {}, context, frame: page }));
      if (!src) break;
      srcs.push(src);
    }
    if (srcs.length === known) return srcs;
  }
  // A read only: the pages are drawn later, when the page is at rest.
  if (opts.storedOnly) return null;
  let pictures: PreparedPicture[];
  try {
    pictures = await previewSeams.renderPages(host, toolId, primary);
  } catch (e) {
    const raster = rasterFormatOf(formats);
    if (primary !== 'svg' || !raster || raster === primary) throw e;
    pictures = await previewSeams.renderPages(host, toolId, raster);
  }
  if (context !== await previewContextDigest(host) || epoch !== previewGeneration()) throw new Error('Preview brand changed during rendering');
  const out: string[] = [];
  for (const [page, picture] of pictures.entries()) {
    const key = await previewRecipeKey({ tool: toolId, version, values: {}, context, frame: page });
    if (epoch !== previewGeneration()) throw new Error('Preview cleared');
    out.push(await previewSeams.store(key, picture));
    storeEmpty = Promise.resolve(false);
  }
  if (epoch !== previewGeneration()) throw new Error('Preview cleared');
  await storePageCount(countKey, out.length);
  return out;
}
