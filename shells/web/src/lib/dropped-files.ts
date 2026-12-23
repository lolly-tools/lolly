// SPDX-License-Identifier: MPL-2.0
/**
 * The files in a drop, folders included. A browser hands a dropped folder over as
 * one empty File; its contents are only reachable through the drop's entries, and
 * those can only be asked for while the drop event is being handled. Call this
 * before the first await.
 */
import { isIgnoredUploadName } from './upload-names.ts';

/** Most files one folder drop reads. */
export const MAX_FOLDER_FILES = 20_000;

const folders = new WeakMap<File, string>();

/** The folder a file came from, by name, when a folder was dropped or chosen. */
export function folderOf(file: File): string {
  return folders.get(file) ?? file.webkitRelativePath?.split('/').at(-2) ?? '';
}

/** Every plain file under a dropped folder. Links are skipped. */
export async function walkFolder(root: FileSystemDirectoryEntry, max = MAX_FOLDER_FILES): Promise<Array<{ path: string; file: File }>> {
  const files: Array<{ path: string; file: File }> = [];
  const walk = async (dir: FileSystemDirectoryEntry, prefix: string): Promise<void> => {
    const reader = dir.createReader();
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch.length) return;
      for (const entry of batch) {
        const path = `${prefix}${entry.name}`;
        if (entry.isDirectory) { await walk(entry as FileSystemDirectoryEntry, `${path}/`); continue; }
        if (!entry.isFile) continue;
        if (files.length >= max) throw new Error('too large');
        const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
        folders.set(file, dir.name);
        files.push({ path, file });
      }
    }
  };
  await walk(root, '');
  return files;
}

/** The dropped files, and whether a folder was among them. */
export function droppedFiles(transfer: DataTransfer | null | undefined): Promise<{ files: File[]; folder: boolean }> {
  const plain = [...(transfer?.files ?? [])];
  const entries = [...(transfer?.items ?? [])].map(item => item.webkitGetAsEntry?.() ?? null);
  if (!entries.some(entry => entry?.isDirectory)) return Promise.resolve({ files: plain, folder: false });
  return (async () => {
    const files: File[] = [];
    for (const entry of entries) {
      if (entry?.isDirectory) files.push(...(await walkFolder(entry as FileSystemDirectoryEntry)).map(row => row.file));
      else if (entry?.isFile) files.push(await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)));
    }
    return { files: files.filter(file => !isIgnoredUploadName(file.name)), folder: true };
  })();
}
