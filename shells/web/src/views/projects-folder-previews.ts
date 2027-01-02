// SPDX-License-Identifier: MPL-2.0
/**
 * Folder mosaic candidate resolution for Projects folder tiles.
 * Filters out unrendered sessions that have no visual picture yet so folder covers
 * never paint blank grey cells, and falls back to descendant subfolder items when
 * a parent campaign folder organizes its artwork inside child folders.
 */
import { t } from '../i18n.ts';
import { deferredHandle } from '../lib/deferred-handle.ts';
import { localProjectAssetHref } from './projects-asset-view.ts';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { hasPicture } from '../components/preview-image.ts';
import { isMusicSlot } from '../lib/batch-slots.ts';
import { descendantFolderIds, type Folder } from '../folders.ts';
import { assetPicture, imageTile, isBatchSlot, type MemberPreview, type SessionEntry } from '../folder-tiles.ts';
import { svgDataUrl } from '../lib/format.ts';
import { embeddablePictureSrc } from '../lib/session-picture.ts';

type SongHost = HostV1 & {
  assets: { _listUserAssets(prefix: 'user/tune/'): Promise<readonly AssetRef[]> };
};

/** Share one recipe lookup across the folder, its tiles and the ribbon.
 *  Ordinary audio files can load without the music generator. */
export function mountProjectAudio(
  root: HTMLElement, host: SongHost, assets: ReadonlyMap<string, AssetRef>,
  sessions: ReadonlyMap<string, SessionEntry>, mounted: () => boolean,
): { destroy(): void } | undefined {
  if (!root.querySelector('.song-cover')) return;
  const current = () => mounted() && root.isConnected;
  let songs: Promise<(slot: string) => Promise<AssetRef | undefined>> | undefined;
  async function resolveSong(slot: string): Promise<AssetRef | undefined> {
    if (!current() || !sessions.has(slot)) return;
    songs ??= import('./projects-audio.ts').then(({ projectSongs }) => projectSongs({
      load: key => host.state.load(key),
      tunes: async () => host.assets._listUserAssets('user/tune/'),
    }));
    return (await songs)(slot);
  }
  return deferredHandle(import('./audio-thumbs.ts').then(({ mountAudioThumbs }) =>
    mountAudioThumbs(root, host, id => assets.get(id), current, resolveSong)));
}

export function projectFileTiles(refs: readonly string[], parent: string | null, imageRefs: ReadonlyMap<string, AssetRef>, isSelected: (id: string) => boolean): string {
  return refs.map(id => {
    const a = imageRefs.get(id);
    return a ? imageTile(a, {
      selectable: true, selected: isSelected(id), href: localProjectAssetHref(parent, id),
      sub: a.type === 'audio' ? t('Audio') : id.startsWith('user/') ? t('Image') : t('Catalog image'),
    }) : '';
  }).join('');
}

/** Resolve one item ref to a visual mosaic cell, or null when it carries no visual artwork. */
export function resolveVisualMemberPreview(
  ref: string,
  entryMap: ReadonlyMap<string, SessionEntry>,
  imageRefs: ReadonlyMap<string, AssetRef>,
): MemberPreview | null {
  const e = entryMap.get(ref);
  if (e) {
    if (isBatchSlot(e.slot)) return { batch: true };
    if (isMusicSlot(e.slot)) return { audioId: e.slot };
    if (hasPicture(e)) return { thumb: e.thumb || null, preview: e.preview ?? null, slot: e.slot };
    return null;
  }
  const img = imageRefs.get(ref);
  const url = img && assetPicture(img);
  if (!url && img?.type === 'audio') return { audioId: img.id };
  return url ? { url } : null;
}

/**
 * Gather up to `limit` visual mosaic previews for `folder`: direct items first,
 * falling back to descendant subfolder items so nested campaign folders also show artwork.
 */
export function collectFolderMosaicPreviews(
  folder: Folder,
  allFolders: readonly Folder[],
  previewOf: (ref: string) => MemberPreview | null,
  limit = 4,
): MemberPreview[] {
  const out: MemberPreview[] = [];
  const seen = new Set<string>();
  const pushFrom = (f: Folder | undefined): void => {
    if (!f || out.length >= limit) return;
    for (const item of f.items) {
      if (seen.has(item.ref)) continue;
      seen.add(item.ref);
      const preview = previewOf(item.ref);
      if (preview) {
        out.push(preview);
        if (out.length >= limit) return;
      }
    }
  };
  pushFrom(folder);
  if (out.length < limit) {
    for (const subId of descendantFolderIds(allFolders, folder.id)) {
      pushFrom(allFolders.find((x) => x.id === subId));
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** Build the standalone SVG folder silhouette data URL for the Projects favourites carousel. */
export function buildFolderCoverDataUrl(
  folder: Folder,
  allFolders: readonly Folder[],
  previewOf: (ref: string) => MemberPreview | null,
): string {
  const tint = folder.color || '#8d8d8d';
  const escXml = (s: string): string =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
  const thumbs = collectFolderMosaicPreviews(folder, allFolders, previewOf).map((p) => embeddablePictureSrc(p));
  const cellW = 66;
  const cellH = 31;
  const cellPos: Array<[number, number]> = [[22, 38], [92, 38], [22, 73], [92, 73]];
  const cells = cellPos
    .map(([x, y], i) => {
      const src = thumbs[i];
      const frame = `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="5" fill="#ffffff" fill-opacity="${src ? '0.9' : '0.35'}"/>`;
      if (!src) return frame;
      return (
        `${frame}<clipPath id="fc${i}"><rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="5"/></clipPath>` +
        `<image href="${escXml(src)}" x="${x}" y="${y}" width="${cellW}" height="${cellH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#fc${i})"/>`
      );
    })
    .join('');
  const emoji = folder.emoji ? `<text x="152" y="118" font-size="32" text-anchor="middle">${escXml(folder.emoji)}</text>` : '';
  return svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 130">
    <path d="M14 30 v-10 a8 8 0 0 1 8 -8 h44 a10 10 0 0 1 10 10 v8 z" fill="${escXml(tint)}" fill-opacity="0.72"/>
    <path d="M14 30 H154 A12 12 0 0 1 166 42 V100 A12 12 0 0 1 154 112 H26 A12 12 0 0 1 14 100 Z" fill="${escXml(tint)}" fill-opacity="0.3"/>
    <path d="M14 30 H154 A12 12 0 0 1 166 42 V100 A12 12 0 0 1 154 112 H26 A12 12 0 0 1 14 100 Z" fill="none" stroke="${escXml(tint)}" stroke-opacity="0.55"/>
    ${cells}
    ${emoji}
  </svg>`);
}

/** The files in the folders, each with its stored thumbnail. Uploads come from one read of
 *  the library, because a folder can hold thousands of photos. */
export async function resolveFolderImages(
  assets: { get(id: string): Promise<AssetRef>; _listUserAssets(): Promise<readonly AssetRef[]> }, refs: readonly string[],
): Promise<Map<string, AssetRef>> {
  const uploads = refs.some(ref => ref.startsWith('user/'))
    ? new Map((await assets._listUserAssets().catch(() => [])).map(ref => [ref.id, ref])) : null;
  const out = new Map<string, AssetRef>();
  const found = await Promise.all(refs.map(ref => uploads?.get(ref) ?? assets.get(ref).catch(() => null)));
  for (const [i, ref] of refs.entries()) { const asset = found[i]; if (asset) out.set(ref, asset); }
  await (await import('../lib/upload-thumbs.ts')).attachUploadThumbs(out.values());
  return out;
}
