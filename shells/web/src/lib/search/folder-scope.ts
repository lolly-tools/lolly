// SPDX-License-Identifier: MPL-2.0
/**
 * Folder-scope resolution for Spotlight search when the user is inside a specific
 * project folder (`#/p/<folderId>` or `#/p?team=<id>&folder=<subId>`).
 */
import type { SearchHit } from './registry.ts';

export interface ProjectFolderScope {
  /** Key matching `SearchHit.folderIds` entries. */
  matchId: string;
  kind: 'local' | 'team';
  folderId: string;
  projectId?: string;
  /** Keep "See all" inside the open folder rather than kicking back to `#/p?q=...`. */
  seeAllHref(query: string): string;
}

const knownFolderNames = new Map<string, string>();

/** Record a folder or shared project display name so Spotlight pills can label it immediately. */
export function rememberFolderScopeName(matchId: string, name: string): void {
  const trimmed = name.trim();
  if (matchId && trimmed) knownFolderNames.set(matchId, trimmed);
}

/** Look up the human-readable name of an active folder scope. */
export function folderScopeDisplayName(scope: ProjectFolderScope): string {
  const known = knownFolderNames.get(scope.matchId);
  if (known) return known;
  if (scope.kind === 'team' && scope.projectId) {
    const proj = knownFolderNames.get(`team:${scope.projectId}`);
    if (proj && !scope.folderId) return proj;
  }
  if (typeof document !== 'undefined') {
    const heading = document.querySelector<HTMLElement>('.projects-head h2, [data-shared-folder] h2')?.textContent?.trim();
    if (heading) return heading;
  }
  return scope.folderId;
}

/** Parse the active route hash to see whether the user is inside a specific project folder. */
export function parseProjectFolderScope(hash: string): ProjectFolderScope | null {
  if (!hash.startsWith('#/p')) return null;
  const [path = '', rawQuery = ''] = hash.split('?');
  const params = new URLSearchParams(rawQuery);
  const teamId = params.get('team');
  if (teamId) {
    const subId = params.get('folder');
    const matchId = subId ? `team:${teamId}:${subId}` : `team:${teamId}`;
    return {
      matchId,
      kind: 'team',
      projectId: teamId,
      folderId: subId || teamId,
      seeAllHref: (q: string) =>
        `#/p?team=${encodeURIComponent(teamId)}${subId ? `&folder=${encodeURIComponent(subId)}` : ''}&q=${encodeURIComponent(q)}`,
    };
  }
  if (!path.startsWith('#/p/')) return null;
  let folderId = '';
  try {
    folderId = decodeURIComponent(path.slice(4)).trim();
  } catch {
    folderId = path.slice(4).trim();
  }
  if (!folderId || folderId.startsWith('__')) return null;
  return {
    matchId: folderId,
    kind: 'local',
    folderId,
    seeAllHref: (q: string) => `#/p/${encodeURIComponent(folderId)}?q=${encodeURIComponent(q)}`,
  };
}

/** True when a project search hit belongs to the given folder scope (or its subtree). */
export function hitInFolderScope(hit: SearchHit, scope: ProjectFolderScope): boolean {
  if (hit.folderIds?.includes(scope.matchId)) return true;
  if (scope.kind === 'local' && hit.href === `#/p/${encodeURIComponent(scope.folderId)}`) return true;
  if (scope.kind === 'team' && scope.projectId && hit.folderIds?.includes(`team:${scope.projectId}`) && !hit.folderIds.some((id) => id.startsWith(`team:${scope.projectId}:`))) {
    return scope.matchId === `team:${scope.projectId}`;
  }
  return false;
}
