// SPDX-License-Identifier: MPL-2.0
/**
 * The Projects spotlight provider (plans/99 section 2b) - the user's OWN items:
 * folders (by name) and saved sessions (label/filename/tool name/tool id, plus
 * the literal 'batch' keyword), matched through the SAME shared source the
 * projects view uses (lib/search/projects-source.ts), so the overlay and the
 * view's ?q= results mode can never disagree about what a query finds.
 *
 * Data loads per search call through a short-lived cache: the in-flight
 * promise is shared and kept for 5s after it resolves, so a burst of
 * keystrokes costs one state.list() + folder read, while a session saved
 * elsewhere still shows up moments later. A failed load drops the cache (next
 * keystroke retries) and the provider returns [] rather than throwing
 * (registry contract).
 *
 * Session hits open exactly as a projects tile does (sessionOpenHref): batch →
 * its /pro grid, single-tool → the tool with the saved slot. Hits navigate by
 * href only, so the tile's one-shot Save-return marker (armSessionReturn) is
 * NOT armed here - Save falls back to its default return, which is right for
 * an open that didn't start on the projects page.
 */

import { t } from '../../../i18n.ts';
import { isHiddenSlot } from '../../batch-slots.ts';
import { icon } from '../../icons.ts';
import { createFolderStore, folderPath } from '../../../folders.ts';
import type { Folder, FolderHost } from '../../../folders.ts';
import { isBatchSlot } from '../../batch-slots.ts';
import {
  buildFolderHaystack, buildSessionHaystack, matchesHaystack, sessionOpenHref,
} from '../projects-source.ts';
import type { SearchHit, SearchProvider } from '../registry.ts';
import { parseProjectFolderScope, rememberFolderScopeName } from '../folder-scope.ts';
import { getSessionSource, readSourceProjects, readSourceSessions } from '../../session-source.ts';
import { isOwnProject } from '../../team-project-listing.ts';

/** A host.state.list() row as this provider reads it (the WebStateAPI shape,
 *  reduced to what the haystack + hit need). */
export interface ProjectsSearchSession {
  slot: string;
  toolId: string;
  label?: string | null;
  filename?: string | null;
}

/**
 * Minimal structural host slice (repo convention - see SyncHost): what
 * createFolderStore needs (profile get/set, state.list, _listUserAssets) with
 * state.list() narrowed to the richer web rows. The concrete WebHost satisfies
 * it; never the full HostV1.
 */
export interface ProjectsSearchHost {
  profile: FolderHost['profile'];
  assets: FolderHost['assets'];
  state: { list(): Promise<ReadonlyArray<ProjectsSearchSession>> };
}

const CACHE_TTL_MS = 5000;

interface Snapshot {
  folders: Folder[];
  folderRows: Array<{ folder: Folder; haystack: string }>;
  sessions: Array<{ entry: ProjectsSearchSession; batch: boolean; haystack: string }>;
  /** item ref → owning folder (for the subtitle's folder path). */
  ownerByRef: Map<string, Folder>;
  nameOf: (toolId: string) => string;
}

/** Tool display names off the synced index (catalog/sync.ts owns the global). */
function toolNames(): Map<string, string> {
  const tools = (globalThis as { window?: { __toolIndex?: { tools?: Array<{ id: string; name?: unknown }> } } })
    .window?.__toolIndex?.tools ?? [];
  const out = new Map<string, string>();
  for (const tool of tools) {
    if (typeof tool?.id === 'string' && typeof tool.name === 'string' && tool.name) out.set(tool.id, tool.name);
  }
  return out;
}

export function createProjectsProvider(host: ProjectsSearchHost): SearchProvider {
  const store = createFolderStore(host);
  let cache: { promise: Promise<Snapshot>; expires: number } | null = null;
  let sharedTicket = 0;

  /** Read authorized metadata, never document inputs or a previous account's cache. */
  async function sharedHits(tokens: readonly string[], nameOf: (id: string) => string): Promise<SearchHit[]> {
    const source = getSessionSource(), ticket = ++sharedTicket;
    if (!source || !tokens.length) return [];
    const current = () => source === getSessionSource() && ticket === sharedTicket;
    const got = await readSourceProjects(source);
    if (!got.ok || !current()) return [];
    const hits: SearchHit[] = [];
    const scope = parseProjectFolderScope(globalThis.location?.hash ?? '');
    let index = 0;
    // Bound concurrent metadata requests while searching every accessible folder.
    await Promise.all(Array.from({ length: Math.min(4, got.items.length) }, async () => {
      while (current() && index < got.items.length) {
        const project = got.items[index++]!;
        const teamKey = `team:${project.id}`;
        rememberFolderScopeName(teamKey, project.name);
        const score = matchesHaystack(buildFolderHaystack(project.name), tokens);
        if (score) hits.push({ title: project.name, subtitle: t('Shared project'), icon: icon('folderUsers'), href: `#/p?team=${encodeURIComponent(project.id)}`, score, folderIds: [teamKey], folderBadge: project.name });
        // Documents are read only for the person's own shared projects, so a project
        // shared with everyone on a large workspace costs no request per project.
        const inActiveProject = scope?.projectId === project.id;
        if (!isOwnProject(project) && !inActiveProject) continue;
        const [sessions, folders] = await Promise.all([
          readSourceSessions(source, project.id),
          inActiveProject && source.files ? source.files.listFolders(project.id).catch(() => []) : [],
        ]);
        if (!sessions.ok || !current()) continue;
        const owners = new Map<string, string>();
        const byId = new Map(folders.map(folder => [folder.id, folder]));
        for (const folder of folders) {
          for (const item of folder.items) if (item.kind === 'session') owners.set(item.ref, folder.id);
        }
        for (const session of sessions.items) {
          const score = matchesHaystack(buildFolderHaystack(`${session.label || ''} ${nameOf(session.toolId)} ${session.toolId} ${project.name}`), tokens);
          if (!score) continue;
          const folderIds = [teamKey];
          let folderId = owners.get(session.id);
          const folderBadge = (folderId && byId.get(folderId)?.name) || project.name;
          const seen = new Set<string>();
          while (folderId && !seen.has(folderId)) {
            seen.add(folderId);
            folderIds.push(`${teamKey}:${folderId}`);
            folderId = byId.get(folderId)?.parentId ?? undefined;
          }
          hits.push({ title: session.label || nameOf(session.toolId), subtitle: `${t('Shared project')} · ${project.name} · ${nameOf(session.toolId)}`, icon: icon('history'), href: `#/team/${encodeURIComponent(session.id)}`, score, folderIds, folderBadge });
        }
      }
    }));
    return current() ? hits : [];
  }

  function load(): Promise<Snapshot> {
    if (cache && Date.now() < cache.expires) return cache.promise;
    const promise = Promise.all([
      store.list().catch(() => [] as Folder[]),
      host.state.list().then((rows) => rows.filter(r => !isHiddenSlot(r.slot))).catch(() => [] as ProjectsSearchSession[]),
    ]).then(([folders, entries]): Snapshot => {
      const names = toolNames();
      const nameOf = (id: string): string => names.get(id) || id || t('Saved session');
      const ownerByRef = new Map<string, Folder>();
      for (const f of folders) {
        rememberFolderScopeName(f.id, f.name);
        for (const it of f.items) ownerByRef.set(it.ref, f);
      }
      return {
        folders,
        folderRows: folders.map((folder) => ({ folder, haystack: buildFolderHaystack(folder.name, (folder as { tags?: string[] }).tags) })),
        sessions: entries.map((entry) => {
          const batch = isBatchSlot(entry.slot);
          return { entry, batch, haystack: buildSessionHaystack(entry, nameOf, batch) };
        }),
        ownerByRef,
        nameOf,
      };
    });
    const slot = { promise, expires: Number.POSITIVE_INFINITY }; // in-flight: everyone shares it
    cache = slot;
    promise.then(
      () => { if (cache === slot) slot.expires = Date.now() + CACHE_TTL_MS; },
      () => { if (cache === slot) cache = null; }, // failed → next call retries
    );
    return promise;
  }

  const folderGlyph = icon('folder');
  const sessionGlyph = icon('history'); // the app-wide saved-sessions glyph

  return {
    id: 'projects',
    async search(tokens, limit): Promise<SearchHit[]> {
      const snap = await load();
      const shared = await sharedHits(tokens, snap.nameOf);
      // Score everything, sort, THEN build only the sliced hits (the subtitle's
      // folderPath walk is per-hit work that shouldn't run for losers).
      const activeScope = parseProjectFolderScope(globalThis.location?.hash ?? '');
      const scored: Array<{ score: number; inScope: boolean; hit: () => SearchHit }> = [];
      for (const hit of shared) {
        const inScope = Boolean(activeScope && hit.folderIds?.includes(activeScope.matchId));
        scored.push({ score: hit.score, inScope, hit: () => hit });
      }
      for (const { folder, haystack } of snap.folderRows) {
        const score = matchesHaystack(haystack, tokens);
        if (score > 0) {
          const chain = folderPath(snap.folders, folder.id);
          const chainIds = chain.map((f) => f.id);
          const parentBadge = chain.length > 1 ? chain.slice(0, -1).map((f) => f.name).join(' / ') : '';
          const inScope = Boolean(activeScope && chainIds.includes(activeScope.matchId) && folder.id !== activeScope.matchId);
          scored.push({
            score,
            inScope,
            hit: () => ({
              icon: folderGlyph,
              title: folder.name,
              subtitle: t('Project'),
              href: `#/p/${encodeURIComponent(folder.id)}`,
              score,
              folderIds: chainIds,
              ...(parentBadge ? { folderBadge: parentBadge } : {}),
            }),
          });
        }
      }
      for (const { entry, batch, haystack } of snap.sessions) {
        const score = matchesHaystack(haystack, tokens);
        if (score > 0) {
          const owner = snap.ownerByRef.get(entry.slot);
          const chain = owner ? folderPath(snap.folders, owner.id) : [];
          const chainIds = chain.map((f) => f.id);
          const inScope = Boolean(activeScope && chainIds.includes(activeScope.matchId));
          scored.push({
            score,
            inScope,
            hit: () => {
              const toolName = snap.nameOf(entry.toolId);
              const path = chain.map((f) => f.name).join(' / ');
              return {
                icon: sessionGlyph,
                title: entry.label || entry.filename || toolName,
                subtitle: path ? `${toolName} · ${path}` : toolName,
                href: sessionOpenHref(entry, batch),
                score,
                folderIds: chainIds,
                ...(path ? { folderBadge: path } : { folderBadge: t('My library') }),
              };
            },
          });
        }
      }
      scored.sort((a, b) => b.score - a.score);
      const cap = Math.max(0, limit);
      if (activeScope) {
        const local = scored.filter((x) => x.inScope).slice(0, cap).map((x) => x.hit());
        const other = scored.filter((x) => !x.inScope).slice(0, cap).map((x) => x.hit());
        return [...local, ...other];
      }
      return scored.slice(0, cap).map((x) => x.hit());
    },
  };
}
