// SPDX-License-Identifier: MPL-2.0
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { detectFontFormat, parseFontMetadata } from './font-utils.ts';
import { fetchAssetBytes, MOGRT_LIMIT, readMogrt, type MogrtPreview } from './mogrt.ts';
import { readVideoDimensions } from '../bridge/image-resize.ts';

interface SpecialUploadHost {
  assets: {
    get(id: string): Promise<AssetRef>;
    _uploadUserAsset(record: { id: string; type: 'data' | 'font'; format: string; blob: Blob; meta: Record<string, unknown> }): Promise<void>;
  };
}
export async function tryStoreSpecialUpload(host: SpecialUploadHost, file: File): Promise<AssetRef | null> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const docx = ext === 'docx' || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (docx) {
    const limit = 64 * 1024 * 1024;
    if (!file.size || file.size > limit) throw new Error('Choose a Word document smaller than 64 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const [{ inflatePptx }, { isDocx }] = await Promise.all([
      import('../bridge/pptx.ts'),
      import('@lolly/engine'),
    ]);
    const parts = await inflatePptx(bytes);
    if (!isDocx(parts)) throw new Error('That file is not a valid Word (.docx) document.');
    const id = `user/upload/${crypto.randomUUID()}`;
    const name = /\.docx$/i.test(file.name) ? file.name : `${file.name || 'document'}.docx`;
    await host.assets._uploadUserAsset({
      id,
      type: 'data',
      format: 'docx',
      blob: file,
      meta: { name, format: 'docx' },
    });
    return host.assets.get(id);
  }
  const format = ext;
  const font = ['ttf', 'otf', 'woff', 'woff2'].includes(format);
  if (!font && format !== 'mogrt') return null;
  const limit = font ? 32 * 1024 * 1024 : MOGRT_LIMIT;
  if (!file.size || file.size > limit) throw new Error(`Choose a ${font ? 'font' : 'MOGRT'} smaller than ${limit / 1024 / 1024} MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (font && detectFontFormat(bytes.slice().buffer) !== format) throw new Error('The font contents do not match its file extension.');
  const template = font ? null : readMogrt(bytes);
  const face = font ? await readFace(bytes, format) : null;
  const id = `user/upload/${crypto.randomUUID()}`;
  const posterUrl = template?.poster ? `data:image/png;base64,${btoa(Array.from(new Uint8Array(await template.poster.arrayBuffer()), b => String.fromCharCode(b)).join(''))}` : undefined;
  await host.assets._uploadUserAsset({ id, type: font ? 'font' : 'data', format, blob: file, meta: {
    name: file.name, uploadedFont: font, ...face, ...(posterUrl ? { posterUrl } : {}),
  } });
  return host.assets.get(id);
}

/** What a font file says about itself: family, weight (or a variable range) and style. */
async function readFace(bytes: Uint8Array<ArrayBuffer>, format: string): Promise<{ family?: string; weight?: string; style?: string }> {
  try {
    let sfnt = bytes.slice().buffer;
    if (format === 'woff2') sfnt = (await (await import('@lolly-tools/node-shell/woff2')).decodeWoff2(bytes)).slice().buffer as ArrayBuffer;
    else if (format === 'woff') sfnt = (await import('@lolly/engine')).woffToSfnt(bytes).slice().buffer as ArrayBuffer;
    const { variableWeightRange } = await import('./design-system/font-resolve.ts');
    const face = parseFontMetadata(sfnt);
    if (!face?.family || face.family === 'Unknown') return {};
    return { family: face.family.trim(), weight: variableWeightRange(sfnt) ?? String(face.weight), style: face.style };
  } catch { return {}; }
}

interface PreviewUploadHost {
  assets: { get(id: string): Promise<AssetRef>; _uploadUserAsset(record: { id: string; type: 'video'; format: string; blob: Blob; width?: number; height?: number; meta: Record<string, unknown> }): Promise<void> };
}
export async function storeMogrtPreview(host: PreviewUploadHost, ref: AssetRef, signal: AbortSignal): Promise<AssetRef> {
  const template = readMogrt(await fetchAssetBytes(ref.original?.url ?? ref.url, MOGRT_LIMIT, signal));
  return storeMogrtPreviewBlob(host, ref, template, signal);
}
export async function storeMogrtPreviewBlob(host: PreviewUploadHost, ref: AssetRef, template: MogrtPreview, signal: AbortSignal): Promise<AssetRef> {
  if (!template.video) throw new Error('This template has no supplied video preview.');
  const { width, height, duration } = await readVideoDimensions(template.video);
  if (signal.aborted) throw new Error('Template import was cancelled.');
  const id = `user/mogrt-preview/${crypto.randomUUID()}`;
  await host.assets._uploadUserAsset({ id, type: 'video', format: 'mp4', blob: template.video, width, height, meta: {
    name: `${template.name} · preview`, sourceAssetId: ref.id, sourceFormat: 'mogrt', suppliedPreview: true,
    ...(duration && duration > 0 ? { durationMs: Math.round(duration * 1000) } : {}),
  } });
  return host.assets.get(id);
}
