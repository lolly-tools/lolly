// SPDX-License-Identifier: MPL-2.0
import { safeFileName } from '@lolly-tools/core/file-v1';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { assetFiles, selectedAssetFile } from './asset-files.ts';
import { instancePath } from './instance.ts';
import { escapeHtml } from './util/escape.ts';

const mimeTypes: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  svg: 'image/svg+xml', avif: 'image/avif', tif: 'image/tiff', tiff: 'image/tiff',
  pdf: 'application/pdf', eps: 'application/postscript', ai: 'application/postscript',
  mp4: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav',
};

function iconName(ref: AssetRef): string {
  const id = ref.id.split('?')[0]!.split('/').pop() || 'icon';
  const label = String(ref.meta?.name || id).replace(/\.svg$/i, '').trim();
  const stem = (label.toLowerCase() === 'download' ? id : label).replace(/[/\\\s]+/g, '-').replace(/^[.-]+/, '') || 'icon';
  return safeFileName(stem.replace(/\.svg$/i, '') + '.svg');
}

/** Keep the displayed SVG colourway and offer a useful basename to external applications. */
export function writeIconFileDrag(transfer: DataTransfer, card: HTMLElement, ref: AssetRef): void {
  if (ref.meta?.provider || ref.format !== 'svg') return;
  const img = card.querySelector<HTMLImageElement>('img.cat-thumb, img.asset-picker-thumb, img');
  const painted = img?.currentSrc || img?.src || '';
  const src = /^data:image\/svg\+xml[;,]/i.test(painted) ? painted : ref.url;
  if (!src || !URL.canParse(src, card.ownerDocument.baseURI)) return;
  const url = new URL(src, card.ownerDocument.baseURI);
  if (!['http:', 'https:', 'blob:'].includes(url.protocol) && !/^data:image\/svg\+xml[;,]/i.test(src)) return;
  const name = iconName(ref);
  transfer.setData('DownloadURL', 'image/svg+xml:' + name + ':' + url.href);
  transfer.setData('text/uri-list', url.href);
  transfer.setData('text/html', `<img src="${escapeHtml(url.href)}" alt="${escapeHtml(name)}">`);
}

/** Offer the attachment through the signed-in instance. The browser can fetch it when Finder accepts the drop. */
export function writeProviderFileDrag(transfer: Pick<DataTransfer, 'setData'>, ref: AssetRef, base: string): void {
  if (!ref.meta?.provider || !ref.id.startsWith('ext/')) return;
  const group = ref.id.split('?')[0]!;
  const files = assetFiles(ref.meta).filter(file => file.url.startsWith('/catalog/' + group + '/'));
  const selected = selectedAssetFile(ref);
  if (!files.length) return;
  const primaryUrl = ref.original?.url || ref.url;
  const primary = URL.canParse(primaryUrl, base) ? new URL(primaryUrl, base) : null;
  const sameFormat = files.filter(candidate => candidate.format === (ref.original?.format ?? ref.format) && candidate.role !== 'rendition');
  const file = selected ? files.find(candidate => candidate.id === selected) :
    files.find(candidate => {
      const url = new URL(instancePath(candidate.url), base);
      return primary !== null && url.origin === primary.origin && url.pathname === primary.pathname;
    }) ?? (sameFormat.length === 1 ? sameFormat[0] : undefined);
  if (!file || file.format === 'thumb') return;
  const url = new URL(instancePath(file.url), base).href;
  const sourceName = safeFileName(file.name, 'asset.' + file.format);
  const filename = /^download\.svg$/i.test(sourceName) ? iconName(ref) : sourceName;
  const mime = mimeTypes[file.format] ?? 'application/octet-stream';
  transfer.setData('DownloadURL', mime + ':' + filename + ':' + url);
  transfer.setData('text/uri-list', url);
  const href = escapeHtml(url), label = escapeHtml(filename);
  transfer.setData('text/html', mime.startsWith('image/')
    ? `<img src="${href}" alt="${label}">`
    : `<a href="${href}">${label}</a>`);
}
