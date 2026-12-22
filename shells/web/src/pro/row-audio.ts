// SPDX-License-Identifier: MPL-2.0
/**
 * The sound of a Batch row whose template plays a sound of its own, such as an Audiogram.
 * The tool view reads the same input for its own export (views/tool-actions/audio.ts);
 * without this a row's video was written silent.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { isAudioFormat } from '../lib/audio-encode.ts';
import { isModuleFormat } from '../lib/mod-render.ts';

const SOUND_VIDEO = new Set(['mp4', 'webm']);
/** Songs stored as notes, which have no sound file to hand over until something plays them. */
const isScore = (format: string): boolean => format === 'zzfxm' || format === 'lofi' || isModuleFormat(format);

interface RowInput { type?: string; assetType?: string; value?: unknown }

/** The length of the sound a template drew, stamped on its stage, or 0. The tool view shows the same number as Duration. */
export function stageClipSeconds(canvas: ParentNode): number {
  const ms = Number.parseFloat(canvas.querySelector('[data-clip-ms]')?.getAttribute('data-clip-ms') ?? '');
  return ms > 0 ? ms / 1000 : 0;
}

/** The export's `audio` option for this row, or null where the output has no sound of the row's own. */
export async function rowAudio(
  model: readonly RowInput[], format: string, canvas: ParentNode, assets: { get(id: string): Promise<AssetRef | null> },
): Promise<{ id?: string; url: string; volume: number; start: number } | null> {
  if (!SOUND_VIDEO.has(format) && !isAudioFormat(format)) return null;
  const value = model.find((i) => i.type === 'asset' && i.assetType === 'audio')?.value as Partial<AssetRef> | undefined;
  if (!value || typeof value !== 'object') return null;
  const stored = value.id ? await assets.get(value.id).catch(() => null) : null;
  const url = stored?.url ?? value.url;
  if (!url || isScore(String(stored?.format ?? value.format ?? ''))) return null;
  // A template that starts partway into its sound says where on its stage.
  const at = Number.parseFloat(canvas.querySelector('[data-audio-start]')?.getAttribute('data-audio-start') ?? '');
  return { ...(value.id ? { id: value.id } : {}), url, volume: 1, start: at > 0 ? at : 0 };
}
