// SPDX-License-Identifier: MPL-2.0
/**
 * Adds a set of files to the person's library: one file or a folder of thousands.
 * Every surface that takes files goes through here, so they behave the same.
 *
 * A few files are added the interactive way, one question at a time. Past
 * {@link ASK_LIMIT} nothing is asked: files already in the library are skipped,
 * very large pictures keep their original, a PDF or deck is kept whole, and one
 * job in the progress toast counts them and can be stopped. Files that cannot be
 * read are counted and reported once at the end.
 *
 * One file at a time on purpose: each picture decodes to a full bitmap, and
 * several at once would exhaust a phone.
 */
import { t, tRaw } from '../i18n.ts';
import { announce } from '../a11y.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { folderOf } from './dropped-files.ts';
import { startJob } from './jobs.ts';
import { playSfx } from './sfx.ts';

/** Most files that are still asked about one by one. */
export const ASK_LIMIT = 5;

/** The ingest functions of the picker, passed in by the view that already holds them. */
export interface LibraryIngest<H> {
  storeUserUpload(host: H, file: File, o: { sourceHint: string; batch: boolean }): Promise<{ id: string }>;
  isPdfUpload(file: File): boolean;
  isPptxUpload(file: File): boolean;
}

export interface LibraryImportOptions {
  source?: string;
  /** Called with each new id once it is stored, before the next file starts. */
  onStored?(id: string): void | Promise<void>;
  /** Interactive only: the file to add instead, or null when the person backed out. */
  prepare?(file: File): Promise<File | null>;
  /** Interactive only: convert a document's pages into assets and return their ids. */
  pages?(file: File, kind: 'pdf' | 'pptx'): Promise<string[]>;
  /** The closing announcement; "library" by default. */
  announceAdded?(count: number): void;
}

export interface LibraryImportResult { ids: string[]; failed: number; stopped: boolean }

const message = (err: unknown): string => (err as { code?: unknown }).code
  ? (err as Error).message : tRaw('Upload failed: {message}', { message: (err as Error).message });

export interface LibraryHost {
  log: HostV1['log'];
  assets: Pick<HostV1['assets'], 'get'> & {
    _uploadUserAsset(record: { id: string; type: 'data'; format: string; blob: Blob; version: string; meta: Record<string, unknown> }): Promise<unknown>;
    _updateUserAssetMeta?(id: string, meta: Record<string, unknown>): Promise<void>;
  };
}

/** Keep a document whole, as a data asset the grid can preview. */
async function storeWhole(host: LibraryHost, file: File, format: 'pdf' | 'pptx'): Promise<string> {
  const known = await (await import('./upload-index.ts')).findUploadWithBytes(file).catch(() => null);
  if (known) return known;
  const id = `user/upload/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${file.name.replace(/[^a-z0-9.-]/gi, '_')}`;
  await host.assets._uploadUserAsset({ id, type: 'data', format, blob: file, version: '1.0.0', meta: { name: file.name, format } });
  return id;
}

/** Large imports take turns: two folders dropped one after the other never decode together. */
let lane: Promise<unknown> = Promise.resolve();

export async function importToLibrary<H extends LibraryHost>(host: H, ingest: LibraryIngest<H>, dropped: readonly File[], o: LibraryImportOptions = {}): Promise<LibraryImportResult> {
  const { expandArchiveFiles, isIgnoredUploadName } = await import('./archive-ingest.ts');
  const files = (await expandArchiveFiles([...dropped])).filter(file => !isIgnoredUploadName(file.name));
  const many = files.length > ASK_LIMIT;
  const ids: string[] = [];
  let failed = 0;
  let quotaHit = '';
  const job = many ? startJob({ title: t('Adding files'), heavy: false, cancel: () => {} }) : null;
  const turn = lane;
  let leave = (): void => {};
  if (many) lane = new Promise<void>(resolve => { leave = resolve; });
  try {
    if (many) await turn;
    for (const [i, file] of files.entries()) {
      if (job?.cancelled) break;
      job?.progress(i, files.length, undefined, 'items');
      try {
        const kind = ingest.isPdfUpload(file) ? 'pdf' : ingest.isPptxUpload(file) ? 'pptx' : null;
        let added: string[];
        if (kind) added = many || !o.pages ? [await storeWhole(host, file, kind)] : await o.pages(file, kind);
        else {
          const ready = many || !o.prepare ? file : await o.prepare(file);
          if (!ready) continue;
          added = [(await ingest.storeUserUpload(host, ready, { sourceHint: o.source ?? 'drop', batch: many })).id];
        }
        const folder = folderOf(file);
        for (const id of added) {
          if (folder) await tagWithFolder(host, id, folder);
          ids.push(id);
          await o.onStored?.(id);
        }
      } catch (err) {
        failed++;
        host.log('warn', 'A file was not added', { file: file.name, error: String(err) });
        if ((err as { code?: unknown }).code === 'STORAGE_FULL') { quotaHit = message(err); break; }
        if (!many) announce(message(err), { assertive: true });
      }
    }
    const stopped = !!job?.cancelled;
    if (ids.length) {
      playSfx('drop');
      if (o.announceAdded) o.announceAdded(ids.length);
      else announce(ids.length === 1 ? t('Added 1 file to your library.') : t('Added {n} files to your library.', { n: ids.length }));
    }
    if (quotaHit) announce(quotaHit, { assertive: true });
    else if (many && failed) announce(failed === 1 ? t('1 file could not be read.') : tRaw('{n} files could not be read.', { n: failed }), { assertive: true });
    if (quotaHit && job) job.fail(quotaHit); else job?.finish();
    return { ids, failed, stopped };
  } finally { leave(); job?.settle(); }
}

/** A folder's name becomes a tag, so a folder of photos stays findable as one set. */
async function tagWithFolder(host: LibraryHost, id: string, folder: string): Promise<void> {
  const ref = await host.assets.get(id).catch(() => null);
  const tags = Array.isArray(ref?.meta?.tags) ? ref.meta.tags.map(String) : [];
  if (!ref || tags.includes(folder)) return;
  await host.assets._updateUserAssetMeta?.(id, { ...ref.meta, tags: [...tags, folder] }).catch(() => {});
}
