// SPDX-License-Identifier: MPL-2.0
import { announce } from '../a11y.ts';
import { t, tRaw } from '../i18n.ts';
import { uploadTeamFile, teamFileMessage } from './team-files.ts';
import { moveTeamFolderItem } from './team-folders.ts';

/** File both picked and dropped uploads in the shared folder that received them. */
export async function uploadProjectFiles(projectId: string, folderId: string | null, files: readonly File[]): Promise<void> {
  let added = 0;
  for (const file of files) {
    try {
      const stored = await uploadTeamFile(projectId, file, file.name);
      if (folderId) {
        try { await moveTeamFolderItem(projectId, folderId, 'file', stored.id); }
        catch {
          announce(tRaw('{name} was added to the project but could not be moved to this folder.', { name: file.name }), { assertive: true });
          continue;
        }
      }
      added++;
    } catch (error) {
      announce(teamFileMessage(error, 'upload'), { assertive: true });
    }
  }
  if (added) announce(added === 1 ? t('Added 1 file to this folder.') : tRaw('Added {n} files to this folder.', { n: added }));
}
