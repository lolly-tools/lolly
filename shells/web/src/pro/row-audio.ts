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

export interface RowAudio { id?: string; url: string; volume: number; start: number }

/** The input a row's own sound is in, with the exact version the row drew. */
function soundOf(model: readonly RowInput[]): Partial<AssetRef> | null {
  const value = model.find((i) => i.type === 'asset' && i.assetType === 'audio')?.value;
  return value && typeof value === 'object' ? value as Partial<AssetRef> : null;
}

/**
 * How long a template that runs as long as its sound should be, or 0 for any other. Such a
 * template stamps the length on its stage, and the tool view shows the same number as
 * Duration. It leaves the stamp blank for a sound too short to draw, so that one is read
 * from the file's own record.
 */
export function rowAudioSeconds(model: readonly RowInput[], audio: RowAudio, canvas: ParentNode): number {
  const stamp = canvas.querySelector('[data-clip-ms]')?.getAttribute('data-clip-ms');
  if (stamp == null) return 0;
  const ms = Number.parseFloat(stamp);
  if (ms > 0) return ms / 1000;
  const own = Number(soundOf(model)?.meta?.durationMs) / 1000 - audio.start;
  return own > 0 ? own : 0;
}

/** The export's `audio` option for this row, or null where the output has no sound of the row's own. */
export async function rowAudio(
  model: readonly RowInput[], format: string, canvas: ParentNode, assets: { get(id: string): Promise<AssetRef | null> },
): Promise<RowAudio | null> {
  if (!SOUND_VIDEO.has(format) && !isAudioFormat(format)) return null;
  const value = soundOf(model);
  if (!value) return null;
  // The row's own address is the version its picture was drawn from. The library answers with
  // the current one, so it is asked only when the row has no address.
  const stored = !value.url && value.id ? await assets.get(value.id).catch(() => null) : null;
  const url = value.url ?? stored?.url;
  if (!url || isScore(String(value.format ?? stored?.format ?? ''))) return null;
  // A template that starts partway into its sound says where on its stage.
  const at = Number.parseFloat(canvas.querySelector('[data-audio-start]')?.getAttribute('data-audio-start') ?? '');
  return { ...(value.id ? { id: value.id } : {}), url, volume: 1, start: at > 0 ? at : 0 };
}
