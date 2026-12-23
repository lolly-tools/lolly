// SPDX-License-Identifier: MPL-2.0
/** `lolly assets <folder>`: a folder of photos, 3D files or fonts, listed with its facts. */
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { LIBRARY_KINDS, LIBRARY_SORTS, libraryFacts, libraryText, readLibraryFolder, sortLibrary, type LibraryKind, type LibrarySort } from '@lolly-tools/node-shell/library-folder';
import { usageError } from './exit-codes.ts';

/** True for a path to a folder. A bare word is always a catalog search, even beside a
 *  folder of that name, so `lolly assets logo` never changes meaning. */
export async function isFolder(value: string): Promise<boolean> {
  if (!/[\\/]|^\.{1,2}$/.test(value)) return false;
  return (await stat(resolve(value)).catch(() => null))?.isDirectory() ?? false;
}

export async function listLibraryCli(folder: string, opts: { query?: string; type?: string; sort?: string; duplicates?: boolean; json?: boolean }): Promise<void> {
  const type = opts.type?.toLowerCase() as LibraryKind | undefined;
  if (type && !LIBRARY_KINDS.includes(type)) throw usageError(`"${opts.type}" is not a kind of file. Use one of: ${LIBRARY_KINDS.join(', ')}.`, 'UNKNOWN_ASSET_TYPE');
  const sort = (opts.sort ?? 'name') as LibrarySort;
  if (!LIBRARY_SORTS.includes(sort)) throw usageError(`--sort takes one of: ${LIBRARY_SORTS.join(', ')}.`, 'INVALID_VALUE');
  const root = resolve(folder);
  const all = await readLibraryFolder(root, { ...(type ? { type } : {}), duplicates: opts.duplicates === true });
  const words = (opts.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const files = sortLibrary(all, sort).filter(entry => (!opts.duplicates || entry.duplicateOf) && words.every(word => libraryText(entry).includes(word)));
  if (opts.json) {
    const { emitResult } = await import('./envelope.ts');
    await emitResult({ folder: root, files, total: all.length });
    return;
  }
  const width = Math.min(48, files.reduce((w, entry) => Math.max(w, entry.id.length), 0));
  process.stdout.write(`${root} - ${files.length} of ${all.length} file${all.length === 1 ? '' : 's'}${opts.duplicates ? ' repeated' : ''}:\n`);
  for (const entry of files) process.stdout.write(`  ${entry.id.padEnd(width)}  ${`(${entry.type})`.padEnd(10)} ${libraryFacts(entry)}\n`);
}
