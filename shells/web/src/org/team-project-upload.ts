// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { announce } from '../a11y.ts';
import { t, tRaw } from '../i18n.ts';
import { uploadTeamFile, teamFileMessage } from './team-files.ts';
import { moveTeamFolderItem } from './team-folders.ts';

export async function pickProjectUpload(
  host: HostV1,
  projectName: string,
  onMessage?: (msg: string, isError: boolean) => void,
): Promise<File | null> {
  const ref = await host.assets.pick({ allowUpload: true, title: tRaw('Share a file with {name}', { name: projectName }) });
  if (!ref) return null;
  // As in project transfer, catalog references cannot be republished to a team.
  const assets = host.assets as HostV1['assets'] & { _getBlob?(id: string): Promise<Blob | null> };
  const id = ref.id.split(/[?#]/)[0]!;
  const blob = id.startsWith('user/') ? await assets._getBlob?.(id) : null;
  if (!blob) {
    const msg = t('Choose a private upload to share with this project.');
    announce(msg, { assertive: true });
    onMessage?.(msg, true);
    return null;
  }
  return new File([blob], String(ref.meta?.name || id.split('/').at(-1)), { type: blob.type });
}

export interface UploadProjectResult {
  added: number;
  message?: string;
  error?: string;
}

/** File both picked and dropped uploads in the shared folder that received them. */
export async function uploadProjectFiles(
  projectId: string,
  folderId: string | null,
  files: readonly File[],
  onMessage?: (msg: string, isError: boolean) => void,
): Promise<UploadProjectResult> {
  let added = 0;
  let lastError: string | undefined;
  for (const file of files) {
    try {
      const stored = await uploadTeamFile(projectId, file, file.name);
      if (folderId) {
        try { await moveTeamFolderItem(projectId, folderId, 'file', stored.id); }
        catch {
          const msg = tRaw('{name} was added to the project but could not be moved to this folder.', { name: file.name });
          lastError = msg;
          announce(msg, { assertive: true });
          onMessage?.(msg, true);
          continue;
        }
      }
      added++;
    } catch (error) {
      const msg = teamFileMessage(error, 'upload');
      lastError = msg;
      announce(msg, { assertive: true });
      onMessage?.(msg, true);
    }
  }
  let message: string | undefined;
  if (added) {
    message = folderId
      ? (added === 1 ? t('Added 1 file to this folder.') : tRaw('Added {n} files to this folder.', { n: added }))
      : (added === 1 ? t('Added 1 file to this project.') : tRaw('Added {n} files to this project.', { n: added }));
    announce(message);
    if (!lastError) onMessage?.(message, false);
  }
  return { added, message, error: lastError };
}
