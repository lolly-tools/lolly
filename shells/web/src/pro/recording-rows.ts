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
import { recordingCutStep, recordingFileName, recordingSource, type RecordingSource } from '../lib/recording-provenance.ts';
import { t } from '../i18n.ts';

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
  assets: Pick<DerivedHost['assets'], 'get' | '_uploadUserAsset'> & { _deleteUserAsset?(id: string): Promise<void> };
  media?: HostV1['media'];
}

/** The stretch of the recording that is played and cut for one moment. */
export function momentCut(words: readonly SpeechWordTiming[], span: MomentSpan): { start: number; end: number } {
  // A neighbour can be a word without a usable time.
  const time = (at: number | undefined, none: number): number => (Number.isFinite(at) ? at! : none);
  const before = time(words[span.from - 1]?.end, 0);
  const after = time(words[span.to + 1]?.start, Infinity);
  return {
    start: Math.max(0, Math.min(span.start, Math.max(before, span.start - LEAD_S))),
    end: Math.max(span.end, Math.min(after, span.end + TAIL_S)),
  };
}

/** The file's name without its extension. */
export function recordingName(file: File): string {
  const name = recordingFileName(file);
  return name.replace(/\.[a-z0-9]{1,5}$/i, '') || name;
}

interface Clip { cut: { start: number; end: number }; id: string; name: string }

/** Sign one clip. Throws when nothing was written, so a promised credential is never missing. */
async function signClip(host: RecordingHost, clip: Blob, source: RecordingSource, cut: Clip['cut'], name: string): Promise<Blob> {
  const { stampDerivedC2pa } = await import('../bridge/export.ts');
  const signed = await stampDerivedC2pa(host as HostV1, clip, 'wav', {
    title: name, tool: 'Batch', actions: [recordingCutStep(source, cut)], ingredients: [source.ingredient],
  });
  // The same blob comes back when no credential was written, and a signer can write a bad one.
  const { verifyC2pa } = await import('../../../../engine/src/c2pa-verify.ts');
  if (signed === clip || (await verifyC2pa(new Uint8Array(await signed.arrayBuffer()))).state !== 'valid') throw new Error(t('Content Credentials could not be added'));
  return signed;
}

/**
 * Cut and sign every clip, then store them all or none. `live` is asked before each write, so work
 * left behind by a change of account or recording stops without filling the library.
 */
async function storeClips(host: RecordingHost, rec: Recording, clips: readonly Clip[], sign: boolean, live: () => boolean): Promise<AssetRef[]> {
  const trim = host.media?.trim, upload = host.assets._uploadUserAsset;
  if (!trim || !upload) throw new Error('This shell cannot cut sound.');
  const check = (): void => { if (!live()) throw new DOMException('The recording was closed.', 'AbortError'); };
  const bytes = new Uint8Array(await rec.file.arrayBuffer());
  const source = sign ? await recordingSource(rec.file, bytes) : null;
  const sounds: Array<{ blob: Blob; durationMs: number }> = [];
  for (const item of clips) {
    check();
    const clip = await trim.call(host.media, bytes, { ...item.cut, audioOnly: 'wav', sourceName: rec.file.name, sourceMime: rec.file.type });
    const blob = new Blob([clip.bytes as BlobPart], { type: clip.mime });
    // The cut asks for a little room after the last word, which the recording may not have.
    const end = Math.min(item.cut.end, clip.durationBefore);
    const kept = { start: Math.max(0, end - clip.durationAfter), end };
    sounds.push({ blob: source ? await signClip(host, blob, source, kept, item.name) : blob, durationMs: Math.round(clip.durationAfter * 1000) });
  }
  const refs: AssetRef[] = [], tried: string[] = [];
  try {
    for (const [i, { id, name }] of clips.entries()) {
      check();
      tried.push(id);
      const { blob, durationMs } = sounds[i]!;
      await upload.call(host.assets, { id, type: 'audio', format: 'wav', version: '1.0.0', blob, meta: { name, durationMs } });
      refs.push(await host.assets.get(id));
    }
    check();
    return refs;
  } catch (err) {
    for (const id of tried) await host.assets._deleteUserAsset?.(id).catch(() => {});
    throw err;
  }
}

/** Rows for the kept moments, all of one template before the next. */
export async function momentRows<R extends MomentRow>(
  rec: Recording,
  spans: readonly MomentSpan[],
  want: { quotes: boolean; audiograms: boolean; credentials: boolean },
  deps: { host: RecordingHost; newRow(): R; loadManifest(id: string): Promise<ToolManifest>; now?: number; live?(): boolean },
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
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'recording';
    const now = deps.now ?? Date.now();
    const clips = spans.map((span, i): Clip => ({
      cut: momentCut(rec.words, span), id: `user/audio/${now}-${slug}-${number(i)}.wav`, name: `${name} ${number(i)}`,
    }));
    const sounds = await storeClips(deps.host, rec, clips, want.credentials, deps.live ?? (() => true));
    for (const [i, span] of spans.entries()) {
      const { cut } = clips[i]!;
      const lead = span.start - cut.start;
      const words = momentWords(rec.words, span.from, span.to).map((w) => ({ ...w, start: w.start + lead, end: w.end + lead }));
      add('audiogram', manifest, i, 'audiogram', {
        audio: sounds[i]!, title: name.replace(/[-_]+/g, ' ').trim(), captions: true,
        transcript: formatCaptions({ words, granularity: rec.granularity }, 'srt'),
      }, 'mp4');
    }
  }
  return rows;
}
