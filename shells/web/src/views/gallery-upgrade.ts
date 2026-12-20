// SPDX-License-Identifier: MPL-2.0
/**
 * In-place slim-to-full gallery upgrade helper.
 *
 * Patches a mounted gallery's tool metadata, search haystacks, template chips,
 * preview carousels, and featured row when window.__toolIndex arrives after a
 * slim first paint, without wiping viewEl.innerHTML. Returns false when the
 * visible tool set changed structurally so boot falls back to a full re-mount.
 */

import { tRaw } from '../i18n.ts';
import { fold, type SearchField } from '../lib/search/match.ts';
import { toolSupport } from '../capabilities.ts';
import { presentApis } from '@lolly-tools/core/host-v1';
import { getInjectedTools } from '../lib/injected-tools.ts';
import { galleryPreviewLooks } from '../lib/gallery-preview.ts';
import { displayFormatOf } from '../lib/featured-render.ts';
import { playMotionIn, stopMotionIn } from '../lib/preview-media.ts';
import { templateChip, templateSearchTerms } from './gallery-templates.ts';
import { wireCarousel } from './gallery-carousel.ts';
import { cardMarkup, galleryExampleLooks, templateChipLabel, type SavedEntry } from './gallery-tiles.ts';
import type { GalleryTool } from './gallery.ts';

type TemplatesHandle = Parameters<typeof templateChip>[0];

export interface GalleryUpgradeContext {
  masonry: HTMLElement | null;
  only?: string;
  host: { capabilities?: readonly string[] } & Parameters<typeof presentApis>[0];
  theme: { dark: boolean };
  index: { tools: GalleryTool[] };
  toolById: Map<string, GalleryTool>;
  nameById: Map<string, string>;
  orderById: Map<string, number>;
  grouped: Record<string, GalleryTool[]>;
  hidden: Set<string | undefined>;
  visibleCats: string[];
  unavailableIds: Set<string>;
  allTools: GalleryTool[];
  searchFields: Map<string, SearchField[]>;
  tileById: Map<string, HTMLElement>;
  gtpl: TemplatesHandle;
  hadFeatured: boolean;
  featuredCountNow(): number;
  latestByTool(id: string): SavedEntry | undefined;
  primaryFmt(tool: GalleryTool): string;
  prefetchTool(id: string | undefined): void;
  armCarousels(): void;
  armMotion(): void;
  refreshFeatured(): void;
  onUpgraded(): void;
}

const galleryUpgraders = new WeakMap<HTMLElement, () => boolean>();

/** Register an in-place upgrader for a mounted gallery viewEl; returns its cleanup. */
export function registerGalleryUpgrader(viewEl: HTMLElement, ctx: GalleryUpgradeContext): () => void {
  const fn = (): boolean => runGalleryUpgrade(ctx);
  galleryUpgraders.set(viewEl, fn);
  return () => { if (galleryUpgraders.get(viewEl) === fn) galleryUpgraders.delete(viewEl); };
}

/**
 * Patch a mounted gallery's tool metadata in place from window.__toolIndex
 * without wiping viewEl.innerHTML. Returns true if patched in place; returns
 * false when no gallery is mounted on viewEl or when the tool set changed
 * structurally so the caller falls back to a full re-mount.
 */
export function upgradeMountedGallery(viewEl: HTMLElement | null): boolean {
  if (!viewEl) return false;
  const upgrade = galleryUpgraders.get(viewEl);
  return upgrade ? upgrade() : false;
}

function isGalleryTool(item: Record<string, unknown>): item is GalleryTool & Record<string, unknown> {
  return typeof item.id === 'string' && typeof item.name === 'string';
}

function readWindowFullIndex(): { tools: GalleryTool[] } | null {
  const raw = window.__toolIndex;
  if (!raw || !Array.isArray(raw.tools)) return null;
  const tools: GalleryTool[] = [];
  for (const item of raw.tools) {
    if (isGalleryTool(item)) tools.push(item);
  }
  return { tools };
}

function runGalleryUpgrade(ctx: GalleryUpgradeContext): boolean {
  const fullSynced = readWindowFullIndex();
  if (!fullSynced || !ctx.masonry?.isConnected) return false;
  if (ctx.visibleCats.length === 0) return false;

  const nextPresent = new Set(fullSynced.tools.map((tt) => tt.id));
  const nextInjected: GalleryTool[] = getInjectedTools()
    .filter((it) => !nextPresent.has(it.id))
    .map((it) => ({ id: it.id, name: it.name, category: it.category ?? 'other', listed: true, ...(it.openQuery ? { openQuery: it.openQuery } : {}) }));
  const nextRawTools: GalleryTool[] = [...fullSynced.tools, ...nextInjected];
  const nextTools: GalleryTool[] = nextRawTools
    .filter(tt => tt.listed !== false && typeof tt.templateId !== 'string')
    .map(tool => ({
      ...tool,
      preview: undefined,
      anim: undefined,
      examples: galleryPreviewLooks(tool),
    }));

  // Structural checks: any change to the tool ID set, order, category, or
  // availability cannot be expressed by patching existing tiles in place.
  if (nextTools.length !== ctx.index.tools.length) return false;
  const apis = presentApis(ctx.host);
  for (let i = 0; i < nextTools.length; i++) {
    const prev = ctx.index.tools[i]!;
    const next = nextTools[i]!;
    if (prev.id !== next.id) return false;
    // A populated carousel cannot acquire another recipe under its old pixels.
    if (ctx.tileById.get(prev.id)?.querySelector('.gcar') &&
      (prev.version !== next.version || prev.paged !== next.paged ||
       JSON.stringify(prev.examples) !== JSON.stringify(next.examples))) return false;
    if ((prev.category ?? 'other') !== (next.category ?? 'other')) return false;
    const prevUnavail = ctx.unavailableIds.has(prev.id);
    const nextUnavail = toolSupport(next, ctx.host.capabilities, apis).status === 'unavailable';
    if (prevUnavail !== nextUnavail) return false;
  }

  // Mutate in-closure collections in place so gtpl, showInfoDialog, queueCarousel,
  // coverTarget, openExample, and featuredEntriesNow all see the full metadata.
  ctx.index.tools.splice(0, ctx.index.tools.length, ...nextTools);
  ctx.toolById.clear();
  ctx.nameById.clear();
  ctx.orderById.clear();
  for (const cat of Object.keys(ctx.grouped)) ctx.grouped[cat]!.length = 0;
  nextTools.forEach((tt, idx) => {
    ctx.toolById.set(tt.id, tt);
    ctx.nameById.set(tt.id, tt.name);
    ctx.orderById.set(tt.id, idx);
    const catKey = tt.category ?? 'other';
    if (!ctx.grouped[catKey]) ctx.grouped[catKey] = [];
    ctx.grouped[catKey].push(tt);
  });
  if (ctx.hadFeatured !== (ctx.featuredCountNow() > 0)) return false;

  ctx.allTools.splice(0, ctx.allTools.length, ...ctx.index.tools.filter(tt => !ctx.hidden.has(tt.category)));
  ctx.searchFields.clear();
  for (const tt of ctx.allTools) {
    ctx.searchFields.set(
      tt.id,
      [tt.name, tt.en?.name, tt.description, tt.en?.description, ...(tt.tags ?? []), ...templateSearchTerms(ctx.gtpl, tt)]
        .filter((s): s is string => !!s)
        .map(text => ({ text: fold(text), weight: 1 })),
    );
  }

  let visualsUpgraded = false;
  for (const tool of ctx.allTools) {
    const tile = ctx.tileById.get(tool.id);
    if (!tile) continue;
    if (patchTileInPlace(tile, tool, ctx)) visualsUpgraded = true;
  }

  if (visualsUpgraded) {
    ctx.armCarousels();
    ctx.armMotion();
  }
  ctx.masonry.removeAttribute('data-slim-paint');
  ctx.refreshFeatured();
  ctx.onUpgraded();
  return true;
}

function setDetailCell(cell: HTMLElement, value: string, needsSep: boolean): void {
  if (!value) {
    cell.replaceChildren();
    return;
  }
  const bdi = document.createElement('bdi');
  bdi.textContent = value;
  if (needsSep) {
    const sep = document.createElement('span');
    sep.className = 'visually-hidden';
    sep.textContent = ', ';
    cell.replaceChildren(sep, bdi);
  } else {
    cell.replaceChildren(bdi);
  }
}

function patchTileInPlace(tile: HTMLElement, tool: GalleryTool, ctx: GalleryUpgradeContext): boolean {
  const latest = ctx.latestByTool(tool.id);
  const unavailable = ctx.unavailableIds.has(tool.id);
  const hasSession = !!latest && !unavailable;

  const nameEl = tile.querySelector<HTMLElement>('.gtile-name');
  if (nameEl) {
    if (nameEl.textContent !== tool.name) nameEl.textContent = tool.name;
    if (!unavailable && hasSession) {
      nameEl.setAttribute('aria-label', tRaw('Start a new {name} session', { name: tool.name }));
    }
  }
  const desc = tool.description ?? '';
  const descEl = tile.querySelector<HTMLElement>('.gtile-desc');
  if (descEl && descEl.textContent !== desc) descEl.textContent = desc;

  const fmtCol = tile.querySelector<HTMLElement>('.tile-col[data-col="format"]');
  if (fmtCol) {
    const openedCol = tile.querySelector<HTMLElement>('.tile-col[data-col="opened"]');
    setDetailCell(fmtCol, ctx.primaryFmt(tool), !!openedCol?.textContent);
  }
  const descCol = tile.querySelector<HTMLElement>('.tile-col[data-col="description"]');
  if (descCol) {
    const hasPrior = !!tile.querySelector<HTMLElement>('.tile-col[data-col="opened"]')?.textContent
      || !!tile.querySelector<HTMLElement>('.tile-col[data-col="format"]')?.textContent
      || !!tile.querySelector<HTMLElement>('.tile-col[data-col="category"]')?.textContent;
    setDetailCell(descCol, desc, hasPrior);
  }

  const tplEl = tile.querySelector<HTMLElement>('.gtile-tpl');
  if (tplEl) {
    const chip = templateChip(ctx.gtpl, tool);
    if (chip) {
      tplEl.hidden = false;
      tplEl.title = chip.label;
      tplEl.setAttribute('aria-label', templateChipLabel(tool, chip));
      const countEl = tplEl.querySelector<HTMLElement>('.gtile-tpl-n');
      if (countEl) countEl.textContent = chip.short;
    } else {
      tplEl.hidden = true;
      tplEl.removeAttribute('title');
      tplEl.removeAttribute('aria-label');
      const countEl = tplEl.querySelector<HTMLElement>('.gtile-tpl-n');
      if (countEl) countEl.textContent = '';
    }
  }

  // Upgrade placeholder visual (.gtile-tile) to a preview carousel (.gcar)
  // when the full index supplies formats/examples/paged metadata.
  if (ctx.only || unavailable || tile.querySelector('.gcar')) return false;
  const paged = !!tool.paged && !!displayFormatOf(tool.formats) && !tool.templates?.length;
  const hasExamples = !paged && galleryExampleLooks(tool, ctx.theme.dark).length > 0;
  if (!paged && !hasExamples) return false;

  const parsed = new DOMParser().parseFromString(
    cardMarkup(tool, latest, ctx.host.capabilities, ctx.theme.dark, false, false, templateChip(ctx.gtpl, tool)),
    'text/html',
  );
  const parsedGcar = parsed.body.querySelector<HTMLElement>('.gcar');
  const oldVisual = tile.querySelector<HTMLElement>('.gtile-tile');
  if (!parsedGcar || !oldVisual) return false;
  const newGcar = document.importNode(parsedGcar, true);

  oldVisual.replaceWith(newGcar);
  tile.classList.add('gtile--has-preview');
  wireCarousel(newGcar);
  newGcar.querySelectorAll<HTMLElement>('[data-new-tool]').forEach(el => {
    el.addEventListener('pointerenter', () => {
      ctx.prefetchTool(el.dataset.newTool);
      playMotionIn(el);
    });
    el.addEventListener('pointerleave', () => stopMotionIn(el));
    el.addEventListener('click', () => el.closest('.gtile')?.classList.add('is-navigating'));
  });
  return true;
}
