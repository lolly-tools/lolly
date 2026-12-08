// SPDX-License-Identifier: MPL-2.0
/**
 * The system search (macOS Spotlight, plans/321 M3): what a person can open in
 * Lolly, sent to the desktop shell so the operating system's own search lists
 * the rows. Tools, saved documents and project folders, each with the in-app
 * route that opens the row.
 *
 * The page owns the list and the desktop shell only files the rows
 * (shells/tauri-desktop/src-tauri/src/spotlight.rs). A chosen result comes back
 * as a `navigate` event on the desktop queue (lib/linux-desktop-boot.ts), the
 * same door a menu row uses.
 *
 * Each row is a title, one line of detail and a route. No document content and
 * no picture is sent. The web build never loads this module, and a shell without
 * the command (mobile) rejects the call, which is swallowed.
 */
import { isBatchSlot, isHiddenSlot } from './batch-slots.ts';
import { sessionOpenHref } from './search/projects-source.ts';
import { createFolderStore, type FolderHost } from '../folders.ts';

export interface SystemSearchRow {
  route: string;
  title: string;
  detail: string;
  kind: 'tool' | 'document' | 'folder';
  /** Milliseconds since the epoch, for a saved document. */
  updated_at?: number;
}

export interface SystemSearchTool { id: string; name: string; description?: string; listed?: boolean }
export interface SystemSearchSession {
  slot: string;
  toolId: string;
  label?: string | null;
  filename?: string | null;
  updatedAt?: string | number | null;
  savedAt?: string | number | null;
}
export interface SystemSearchFolder { id: string; name: string }

/** The desktop shell keeps at most this many rows (spotlight.rs MAX_ITEMS). */
export const SYSTEM_SEARCH_MAX = 2000;

const stamp = (value: string | number | null | undefined): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value !== 'string' || !value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
};

/**
 * The rows for one push: saved documents newest first, then folders, then tools,
 * so that the bound cuts the oldest documents last of all the kinds a person made.
 * Internal records (trash, templates, design-system records) are left out by the
 * same rule Projects uses.
 */
export function buildSystemSearchRows(source: {
  tools: readonly SystemSearchTool[];
  sessions: readonly SystemSearchSession[];
  folders: readonly SystemSearchFolder[];
}): SystemSearchRow[] {
  const toolName = new Map(source.tools.map(tool => [tool.id, tool.name]));
  const documents: SystemSearchRow[] = source.sessions
    .filter(entry => typeof entry.slot === 'string' && entry.slot && !isHiddenSlot(entry.slot))
    .map(entry => {
      const tool = toolName.get(entry.toolId) ?? '';
      const title = (entry.label ?? '').trim() || (entry.filename ?? '').trim() || tool;
      const updated = stamp(entry.updatedAt) || stamp(entry.savedAt);
      return {
        route: sessionOpenHref(entry, isBatchSlot(entry.slot)),
        title,
        detail: title === tool ? '' : tool,
        kind: 'document' as const,
        ...(updated ? { updated_at: updated } : {}),
      };
    })
    .filter(row => row.title)
    .sort((a, b) => (b.updated_at ?? 0) - (a.updated_at ?? 0));
  const folders: SystemSearchRow[] = source.folders
    .filter(folder => folder.id && folder.name.trim())
    .map(folder => ({ route: `#/p/${encodeURIComponent(folder.id)}`, title: folder.name.trim(), detail: '', kind: 'folder' as const }));
  const tools: SystemSearchRow[] = source.tools
    .filter(tool => tool.listed !== false && tool.id && tool.name.trim())
    .map(tool => ({ route: `#/tool/${tool.id}`, title: tool.name.trim(), detail: (tool.description ?? '').trim(), kind: 'tool' as const }));
  return [...documents, ...folders, ...tools].slice(0, SYSTEM_SEARCH_MAX);
}

type SearchHost = FolderHost;
type TauriWindow = Window & {
  __TAURI_INTERNALS__?: { invoke?: (cmd: string, args?: unknown) => Promise<unknown> };
  __toolIndex?: { tools?: ReadonlyArray<Record<string, unknown> & { id: string }> };
};

/**
 * Keep the system search current: at boot, once the catalog has had a moment to
 * sync, and (debounced) after navigation, since saving, renaming and deleting all
 * happen in a view the person then leaves. A push whose rows match the last one
 * is not sent.
 */
export function initSystemSearch(host: SearchHost): void {
  const win = window as TauriWindow;
  const invoke = win.__TAURI_INTERNALS__?.invoke;
  if (!invoke) return;
  let last = '';
  const push = async (): Promise<void> => {
    const tools: SystemSearchTool[] = (win.__toolIndex?.tools ?? []).map(tool => ({
      id: tool.id,
      name: typeof tool.name === 'string' ? tool.name : tool.id,
      ...(typeof tool.description === 'string' ? { description: tool.description } : {}),
      ...(tool.listed === false ? { listed: false } : {}),
    }));
    const sessions = await host.state.list().then(
      list => list as ReadonlyArray<SystemSearchSession>,
      () => [] as SystemSearchSession[],
    );
    const folders = await createFolderStore(host).list().then(
      list => list.map(folder => ({ id: folder.id, name: folder.name })),
      () => [] as SystemSearchFolder[],
    );
    const rows = buildSystemSearchRows({ tools, sessions, folders });
    const key = JSON.stringify(rows);
    if (key === last) return;
    await invoke('spotlight_index', { items: rows });
    last = key;
  };
  const run = (): void => { void push().catch(() => { /* no system search on this shell */ }); };
  run();
  setTimeout(run, 6000);
  let timer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener('hashchange', () => {
    clearTimeout(timer);
    timer = setTimeout(run, 2500);
  });
}
