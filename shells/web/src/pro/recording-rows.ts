// SPDX-License-Identifier: MPL-2.0
/**
 * The kept moments of a recording as Batch rows: the words for the Quote template, and
 * for the Audiogram the same words as captions over a clip cut from the recording.
 *
 * An Audiogram plays its sound to the end of the file, so each one gets a clip of its
 * own, kept in the library like any other sound the person added.
 */
import type { AssetRef, HostV1, SpeechWordTiming } from '@lolly-tools/core/host-v1';
import { momentWords, type MomentSpan } from '../../../../engine/src/recording-moments.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { formatCaptions } from '../lib/caption-format.ts';
import type { DerivedHost } from '../lib/derived-asset.ts';

/** Room around a cut, so the first and last sounds are whole. Never into a neighbouring word. */
const LEAD_S = 0.1;
const TAIL_S = 0.2;

export interface Recording {
  file: File;
  words: readonly SpeechWordTiming[];
  granularity: 'word' | 'segment';
}

export interface MomentRow {
  toolId: string;
  manifest: ToolManifest | null;
  values: Record<string, unknown>;
  format?: string;
  filename?: string;
}

export interface RecordingHost {
  assets: Pick<DerivedHost['assets'], 'get' | '_uploadUserAsset'>;
  media?: HostV1['media'];
}

/** The stretch of the recording that is played and cut for one moment. */
export function momentCut(words: readonly SpeechWordTiming[], span: MomentSpan): { start: number; end: number } {
  const before = words[span.from - 1]?.end ?? 0;
  const after = words[span.to + 1]?.start ?? Infinity;
  return {
    start: Math.max(0, Math.min(span.start, Math.max(before, span.start - LEAD_S))),
    end: Math.max(span.end, Math.min(after, span.end + TAIL_S)),
  };
}

/** The file's name without its extension. */
export function recordingName(file: File): string {
  return file.name.replace(/\.[a-z0-9]{1,5}$/i, '') || file.name;
}

async function clipFor(host: RecordingHost, rec: Recording, bytes: Uint8Array, cut: { start: number; end: number }, id: string, name: string): Promise<AssetRef> {
  const trim = host.media?.trim, upload = host.assets._uploadUserAsset;
  if (!trim || !upload) throw new Error('This shell cannot cut sound.');
  const clip = await trim.call(host.media, bytes, { ...cut, audioOnly: 'wav', sourceName: rec.file.name, sourceMime: rec.file.type });
  await upload.call(host.assets, {
    id, type: 'audio', format: 'wav', version: '1.0.0',
    blob: new Blob([clip.bytes as BlobPart], { type: clip.mime }),
    meta: { name, durationMs: Math.round(clip.durationAfter * 1000) },
  });
  return host.assets.get(id);
}

/** Rows for the kept moments, all of one template before the next. */
export async function momentRows<R extends MomentRow>(
  rec: Recording,
  spans: readonly MomentSpan[],
  want: { quotes: boolean; audiograms: boolean },
  deps: { host: RecordingHost; newRow(): R; loadManifest(id: string): Promise<ToolManifest>; now?: number },
): Promise<R[]> {
  const name = recordingName(rec.file);
  const number = (i: number): string => String(i + 1).padStart(2, '0');
  const rows: R[] = [];
  const add = (toolId: string, manifest: ToolManifest, i: number, kind: string, values: Record<string, unknown>, format?: string): void => {
    rows.push(Object.assign(deps.newRow(), { toolId, manifest, values, filename: `${name}-${number(i)}-${kind}`, ...(format ? { format } : {}) }));
  };
  if (want.quotes) {
    const manifest = await deps.loadManifest('quote-card');
    // Blank, so the template's sample person is never credited with someone else's words.
    for (const [i, span] of spans.entries()) add('quote-card', manifest, i, 'quote', { quote: span.quote, name: '', role: '' });
  }
  if (want.audiograms) {
    const manifest = await deps.loadManifest('audiogram');
    const bytes = new Uint8Array(await rec.file.arrayBuffer());
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'recording';
    const now = deps.now ?? Date.now();
    for (const [i, span] of spans.entries()) {
      const cut = momentCut(rec.words, span);
      const lead = span.start - cut.start;
      const words = momentWords(rec.words, span.from, span.to).map((w) => ({ ...w, start: w.start + lead, end: w.end + lead }));
      const audio = await clipFor(deps.host, rec, bytes, cut, `user/audio/${now}-${slug}-${number(i)}.wav`, `${name} ${number(i)}`);
      add('audiogram', manifest, i, 'audiogram', {
        audio, title: name.replace(/[-_]+/g, ' ').trim(), captions: true,
        transcript: formatCaptions({ words, granularity: rec.granularity }, 'srt'),
      }, 'mp4');
    }
  }
  return rows;
}
