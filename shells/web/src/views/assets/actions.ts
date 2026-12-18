// SPDX-License-Identifier: MPL-2.0
/** Catalog opening and conversion share selection rules across entry points. */
import { assetOpenChoices, type AssetOpenToolV1 } from '@lolly-tools/core/asset-open-v1';
import { presentApis, type AssetRef, type HostV1 } from '@lolly-tools/core/host-v1';
import { toolSupport } from '../../capabilities.ts';
import { mountBodyPopover, pointAnchor } from '../../components/body-popover.ts';
import { menuItemHtml } from '../../lib/context-menu.ts';
import { announce } from '../../a11y.ts';
import { icon } from '../../lib/icons.ts';
import { t } from '../../i18n.ts';
import { LOFI_TUNE_FORMAT, lofiTuneFromMeta } from '../../lib/lofi-tune.ts';
import { musicEditorHash } from '../../lib/neurospicy-lofi.ts';
import { workspaceTemplateOf } from '../../lib/workspace-templates.ts';
import {
  executeOfficeAssetRoute,
  officeAssetRouteChoices,
  officeFormatOf,
  type OfficeAssetRoute,
} from '../picker-office.ts';
import { bindOp, type CatCtx } from './context.ts';

function catalogHasTool(cat: CatCtx, toolId: string): boolean {
  const list = (
    globalThis as {
      window?: {
        __toolIndex?: { tools?: Array<{ id: string; capabilities?: string[]; requires?: string[] }> };
      };
    }
  ).window?.__toolIndex?.tools;
  if (!list?.length) return true;
  const entry = list.find((tool) => tool.id === toolId);
  if (!entry) return false;
  if (!cat.host) return true;
  return toolSupport(entry, cat.host.capabilities, presentApis(cat.host)).status === 'ok';
}

export function selection(cat: CatCtx): AssetRef[] {
  const refs = [...cat.selected].map(id => cat.assetById.get(id));
  return refs.every((ref): ref is AssetRef => !!ref) ? refs : [];
}
export function choices(cat: CatCtx, refs: AssetRef[]) {
  const tools = (window.__toolIndex?.tools ?? []) as (AssetOpenToolV1 & { capabilities?: string[]; requires?: string[] })[];
  return assetOpenChoices(tools.filter(tool => toolSupport(tool, cat.host.capabilities, presentApis(cat.host)).status === 'ok'), refs);
}
/** A place in the app, not a tool, where work on an asset carries on. */
export interface RouteChoice { id: string; label: string; icon: string; hash: string }

const UNPACK_FORMATS = new Set(['pdf', 'svg', 'ai', 'psd']);
const UNPACK_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  svg: 'image/svg+xml',
  ai: 'application/postscript',
  psd: 'image/vnd.adobe.photoshop',
};

/** Format extension when `ref` can open directly in Unpack, or null otherwise (plan 387 M2). */
export function unpackFormatOf(ref: AssetRef): string | null {
  if (workspaceTemplateOf(ref)) return null;
  const fmt = (ref.original?.format ?? ref.format ?? '').toLowerCase();
  return UNPACK_FORMATS.has(fmt) ? fmt : null;
}

/** Read a library asset's bytes and stage a File handoff for `#/unpack` (plan 387 M2). */
export async function openAssetInUnpack(host: Pick<HostV1, 'assets'>, ref: AssetRef): Promise<File> {
  const fmt = unpackFormatOf(ref);
  if (!fmt) throw new Error(t('This file format cannot be opened in Unpack.'));
  if (!host.assets.bytes) throw new Error(t('This shell cannot read original asset files.'));
  const bytes = await host.assets.bytes(ref);
  const rawName = (typeof ref.meta?.name === 'string' && ref.meta.name.trim()) || ref.id.split('/').pop() || 'document';
  const filename = rawName.toLowerCase().endsWith(`.${fmt}`) ? rawName : `${rawName}.${fmt}`;
  const file = new File([bytes.slice().buffer as ArrayBuffer], filename, { type: UNPACK_MIME[fmt] ?? 'application/octet-stream' });
  const { setPendingUtility } = await import('../../lib/utility-handoff.ts');
  setPendingUtility('unpack', file, { assetId: ref.id });
  return file;
}

/**
 * The app's own editors for `refs`. A saved tune opens in the music generator with
 * its recipe, and a PDF, SVG, AI or PSD file from any source opens in Unpack.
 */
export function routeChoices(cat: CatCtx, refs: AssetRef[]): RouteChoice[] {
  if (refs.length !== 1) return [];
  const ref = refs[0]!;
  if (unpackFormatOf(ref)) {
    return [{ id: 'unpack', label: t('Open in Unpack'), icon: icon('document'), hash: '#/unpack' }];
  }
  if (officeFormatOf(ref)) {
    return officeAssetRouteChoices(ref, (id) => catalogHasTool(cat, id));
  }
  if (ref.type !== 'audio' || ref.format !== LOFI_TUNE_FORMAT) return [];
  const recipe = lofiTuneFromMeta(ref.meta?.lofi);
  if (!recipe) return [];
  const kept = ref.meta?.generator;
  const generator = typeof kept === 'string' && kept.length < 4000 ? kept : recipe.generator;
  return [{ id: 'music', label: t('Music generator'), icon: icon('music'), hash: musicEditorHash({ ...recipe, ...(generator ? { generator } : {}) }) }];
}

/** Whether anything opens `refs`: a tool, or one of the app's own editors. */
export function canOpen(cat: CatCtx, refs: AssetRef[]): boolean {
  return routeChoices(cat, refs).length > 0 || choices(cat, refs).length > 0;
}

export function canConvert(_cat: CatCtx, refs: AssetRef[]): boolean {
  if (!refs.length) return false;
  const image = (ref: AssetRef) => ['raster', 'vector'].includes(ref.type) && ['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'svg', 'svgz', 'bmp', 'tiff', 'tif', 'jxl'].includes(ref.original?.format ?? ref.format) && ref.meta?.animated !== true;
  if (refs.length > 1) return refs.every(image) && refs.length <= 20;
  const ref = refs[0]!;
  return image(ref) || (ref.type === 'audio' && ['wav', 'mp3', 'm4a', 'aac', 'opus', 'ogg', 'flac'].includes(ref.format)) || ref.type === 'video' || ['txt', 'md', 'markdown', 'pdf', 'docx', 'pptx', 'xlsx', 'csv', 'tsv', 'json', 'ttf', 'otf', 'woff'].includes(ref.original?.format ?? ref.format);
}
export function menuHtml(cat: CatCtx, refs: AssetRef[]): string {
  return menuItemHtml('open-with', icon('externalLink'), t('Open with…'), { reason: canOpen(cat, refs) ? '' : t('No tool accepts this selection.') })
    + menuItemHtml('convert', icon('duplicate'), t('Convert…'), { reason: canConvert(cat, refs) ? '' : t('No conversion accepts this selection.') });
}
export function openWith(cat: CatCtx, refs: AssetRef[], anchor?: HTMLElement): void {
  cat.actionsPopover?.close();
  const routes = routeChoices(cat, refs);
  const destinations = choices(cat, refs);
  if (!destinations.length && !routes.length) { announce(t('No tool accepts this selection.')); return; }
  const fallback = pointAnchor(cat.viewEl.getBoundingClientRect().left + 24, 100);
  const popover = mountBodyPopover(anchor ?? fallback, el => {
    // The app's own editor comes first: it is where the asset was made.
    el.innerHTML = routes.map(route => menuItemHtml(`route-${route.id}`, route.icon, route.label)).join('')
      + destinations.map((choice, index) => menuItemHtml(String(index), icon('externalLink'), `${choice.tool.name ?? choice.tool.id}${choice.intent.binding.kind === 'timeline' ? ` · ${t('Sequence')}` : ''}`)).join('');
    const items = [...el.querySelectorAll<HTMLButtonElement>('button')];
    el.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    });
    el.addEventListener('click', async event => {
      const row = (event.target as Element).closest<HTMLElement>('[data-act]');
      if (!row) return;
      const route = routes.find(r => row.dataset.act === `route-${r.id}`);
      if (route) {
        popover.close();
        if (route.id === 'unpack') {
          try {
            await openAssetInUnpack(cat.host, refs[0]!);
            if (cat.mounted) location.hash = route.hash;
          } catch (error) { announce(error instanceof Error ? error.message : t('Could not open this asset.'), { assertive: true }); }
          return;
        }
        if (['doc-studio', 'write', 'spreadsheet', 'use-in-tool'].includes(route.id)) {
          try {
            await executeOfficeAssetRoute(cat.host, refs[0]!, route.id as OfficeAssetRoute['id'], {
              hasTool: (id) => catalogHasTool(cat, id),
              isCurrent: () => cat.mounted,
            });
          } catch (error) { announce(error instanceof Error ? error.message : t('Could not open this asset.'), { assertive: true }); }
          return;
        }
        location.hash = route.hash;
        return;
      }
      const choice = destinations[Number(row.dataset.act)];
      if (!choice) return;
      popover.close();
      try {
        const { openAssetsWith } = await import('../../lib/asset-open-handoff.ts');
        const chooseLottie = async (ref: AssetRef) => (await import('../lottie-import.ts')).chooseLottieAsset(ref);
        if (cat.mounted) await openAssetsWith(cat.host, choice, refs, chooseLottie, () => cat.mounted);
      } catch (error) { announce(error instanceof Error ? error.message : t('Could not open this asset.'), { assertive: true }); }
    });
    return el.querySelector<HTMLElement>('button');
  }, { className: 'folder-menu', ariaLabel: t('Open with'), container: anchor?.closest<HTMLDialogElement>('dialog') ?? undefined });
  cat.actionsPopover = popover;
  popover.open();
}
export async function convert(cat: CatCtx, refs: AssetRef[]): Promise<void> {
  try {
    if (!canConvert(cat, refs)) { announce(t('No conversion accepts this selection.')); return; }
    const { openAssetConvertDialog } = await import('../asset-convert.ts');
    if (cat.mounted) await openAssetConvertDialog(cat.host, refs, async (ref, format) => {
      if (ref.type === 'audio') await cat.downloads.openAudioDownloadDialog(ref, format);
      else await cat.downloads.openVideoDownloadDialog(ref, format);
    });
  } catch (error) { announce(error instanceof Error ? error.message : t('Could not convert this asset.'), { assertive: true }); }
}
export const actionsOps = (cat: CatCtx) => ({
  selection: bindOp(cat, selection), choices: bindOp(cat, choices), canConvert: bindOp(cat, canConvert),
  routeChoices: bindOp(cat, routeChoices), canOpen: bindOp(cat, canOpen),
  menuHtml: bindOp(cat, menuHtml), openWith: bindOp(cat, openWith), convert: bindOp(cat, convert),
});
