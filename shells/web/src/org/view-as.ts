// SPDX-License-Identifier: MPL-2.0
import { resetPreviews } from '../lib/preview-scope.ts';
import { tRaw } from '../i18n.ts';

export const VIEW_AS_KEY = 'lolly-view-as';
export const VIEW_AS_DB = 'lolly-view-as';

export interface ViewAsEntity { id: string; name: string }
export interface ViewAsState {
  token: string;
  expiresAt: string;
  programme: ViewAsEntity;
  company?: ViewAsEntity;
}

export type ViewAsFetch = (input: string, init?: RequestInit) => Promise<Response>;

export function entity(value: unknown): value is ViewAsEntity {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string' && !!row.id.trim()
    && typeof row.name === 'string' && !!row.name.trim();
}

export function parseState(value: unknown): ViewAsState | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.token !== 'string' || !/^[\x21-\x7e]+$/.test(row.token)
    || typeof row.expiresAt !== 'string' || !Number.isFinite(Date.parse(row.expiresAt))
    || Date.parse(row.expiresAt) <= Date.now() || !entity(row.programme)
    || (row.company !== undefined && !entity(row.company))) return null;
  return {
    token: row.token,
    expiresAt: row.expiresAt,
    programme: { id: row.programme.id, name: row.programme.name },
    ...(entity(row.company) ? { company: { id: row.company.id, name: row.company.name } } : {}),
  };
}

/** The viewing identity belongs to this tab and expires with the server's grant. */
export function viewingAs(): ViewAsState | null {
  try {
    const raw = sessionStorage.getItem(VIEW_AS_KEY);
    if (raw === null) return null;
    const state = parseState(JSON.parse(raw));
    if (state) return state;
  } catch { /* malformed or unavailable storage */ }
  try { sessionStorage.removeItem(VIEW_AS_KEY); } catch { /* storage unavailable */ }
  return null;
}

export function viewAsHeader(): string | null {
  return viewingAs()?.token ?? null;
}

/** Drop catalog validators and the cached tool index when the viewing identity changes. */
export function clearCatalogCaches(): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key?.startsWith('sbt-catalog:') || key === 'sbt-tool-index') localStorage.removeItem(key);
    }
  } catch { /* storage unavailable */ }
}

async function deleteViewingDatabase(): Promise<void> {
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 2000);
    const done = (): void => { clearTimeout(timer); resolve(); };
    try {
      const request = indexedDB.deleteDatabase(VIEW_AS_DB);
      request.onsuccess = done;
      request.onblocked = done;
      request.onerror = done;
    } catch { done(); }
  });
}

export async function stopViewAs(fetchImpl: ViewAsFetch): Promise<void> {
  resetPreviews();
  const state = viewingAs();
  // The tab stops being a view first, so the end request goes out as the admin
  // (a request that still carried the view would be refused as a write).
  try { sessionStorage.removeItem(VIEW_AS_KEY); } catch { /* storage unavailable */ }
  if (state) {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        fetchImpl('/api/v1/view-as/end', {
          method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ token: state.token }), signal: abort.signal,
        }),
        new Promise<void>((resolve) => { timer = setTimeout(() => { abort.abort(); resolve(); }, 2000); }),
      ]);
    } catch { /* ending locally must still work when the server cannot be reached */ }
    finally { clearTimeout(timer); }
  }
  await deleteViewingDatabase();
  clearCatalogCaches();
  location.reload();
}

let viewEnded = false;

export function markViewEnded(doc: Document = document): void {
  resetPreviews();
  viewEnded = true;
  const title = doc.querySelector('.view-as-banner-title');
  if (title) title.textContent = tRaw('This view has ended.');
}

/** The caller supplies the stop action so this module has no transport dependency. */
export function mountViewAsBanner(doc: Document = document, onStop?: () => void | Promise<void>): void {
  const state = viewingAs();
  if (!state || doc.querySelector('.view-as-banner')) return;
  const banner = doc.createElement('div');
  banner.className = 'view-as-banner';
  banner.setAttribute('role', 'status');
  const copy = doc.createElement('div');
  copy.className = 'view-as-banner-copy';
  const title = doc.createElement('div');
  title.className = 'view-as-banner-title';
  title.textContent = viewEnded ? tRaw('This view has ended.')
    : tRaw('Viewing as {name}', { name: state.company?.name ?? state.programme.name });
  if (state.company && !viewEnded) {
    const programme = doc.createElement('span');
    programme.className = 'view-as-banner-programme';
    programme.textContent = tRaw(' · {programme}', { programme: state.programme.name });
    title.append(programme);
  }
  const note = doc.createElement('div');
  note.className = 'view-as-banner-note';
  note.textContent = tRaw("Changes are not saved to the partner's account.");
  copy.append(title, note);
  const stop = doc.createElement('button');
  stop.type = 'button';
  stop.className = 'btn btn--sm';
  stop.textContent = tRaw('Stop viewing');
  stop.addEventListener('click', () => { stop.disabled = true; void onStop?.(); });
  banner.append(copy, stop);
  doc.documentElement.dataset.viewingAs = '';
  doc.body.prepend(banner);
  const measure = (): void => {
    doc.documentElement.style.setProperty('--view-as-h', `${Math.ceil(banner.getBoundingClientRect().height)}px`);
    doc.documentElement.style.setProperty('--safe-top', 'calc(var(--view-as-h) + max(env(safe-area-inset-top, 0px), var(--safe-top-fb, 0px)))');
  };
  measure();
  const Observer = doc.defaultView?.ResizeObserver;
  if (Observer) new Observer(measure).observe(banner);
}
