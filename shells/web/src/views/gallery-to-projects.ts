// SPDX-License-Identifier: MPL-2.0
/** Tool cards sent to Projects: by dragging them onto the tab, from the contextual strip, or from the menu. */
import type { Profile } from '@lolly-tools/core/host-v1';
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import { addToolSessions, createProjectsTabDrop, type ToolCard } from '../lib/projects-tab-drop.ts';
import { flashPlayState, playHaptic, rememberGridReturn, setPlayState } from '../lib/shell-play.ts';
import { showUndoToast } from '../lib/undo-toast.ts';

/** What the card shows: the tool as it opens, with the inputs a preconfigured card carries. */
async function cardOf(id: string, tool: { name: string; openQuery?: string }, profile?: Profile | null): Promise<ToolCard> {
  // Music has its own editor and saved record. Only load its settings on a drop.
  if (id === 'view:music') {
    const [project, { parseMusicState }, { shuffleMusic }, { loadMusicPrefs, loadGenrePrefs }] = await Promise.all([
      import('../lib/music-project.ts'), import('../lib/music-state.ts'), import('../lib/music-shuffle.ts'), import('../lib/music-prefs.ts'),
    ]);
    const state = parseMusicState('');
    const { hidden, favourites } = loadGenrePrefs(profile);
    Object.assign(state, shuffleMusic(Math.random, { bars: state.bars, prefs: loadMusicPrefs(profile), hidden, favourites }));
    const name = project.musicProjectTitle(state);
    const { __toolId, __musicStudio } = project.musicProjectRecord(state, name);
    return { id: __toolId, name, seed: { __musicStudio } };
  }
  if (!tool.openQuery) return { id, name: tool.name };
  // Loaded here, on the drop: the engine stays off the path the gallery opens on.
  const [{ parseUrlState }, { getTool }] = await Promise.all([import('@lolly/engine'), import('../bridge/tool-loader.ts')]);
  const { manifest } = await getTool(id);
  return { id, name: tool.name, seed: parseUrlState(tool.openQuery, manifest).values };
}

export interface GalleryToProjectsOptions {
  profile?: Profile | null;
  /** Resolve a card element by ref so drag/menu trips show busy, committed, and returned states. */
  tileOf?(ref: string): HTMLElement | undefined;
  /** Return-focus grid scope (e.g. 'gallery-tools' or 'gallery-utilities') for cross-route recovery. */
  scope?: string;
  /** Origin gallery hash to return to if a cross-route drop fails while on Projects. */
  originHash?: string;
}

export interface GalleryToProjectsResult {
  ok: boolean;
  slots: string[];
  reason?: string;
}

const ACCESSIBLE_ORIGIN_SELECTORS = [
  '.gtile-name[href]',
  '.gtile-name[tabindex]',
  '.ut-card',
  'a[href]',
  'button:not([disabled])',
  '[tabindex]',
] as const;

function isAccessibleOriginControl(el: HTMLElement): boolean {
  if (el.hidden) return false;
  if (el.classList.contains('gcar-open')) return false;
  if (el.getAttribute('aria-hidden') === 'true' || el.closest('[aria-hidden="true"], [hidden], [inert]')) return false;
  if (el.matches('button[disabled]')) return false;
  // Allow legitimate primary links/controls carrying tabindex="-1" from roving grid tabindex,
  // while still rejecting non-roving author-excluded tabindex="-1" elements.
  if (el.getAttribute('tabindex') === '-1') {
    const rovingManaged = el.getAttribute('data-play-roving') === '1';
    const primaryCardControl = el.matches('.gtile-name, .ut-card') && Boolean(el.closest('[data-play-grid="on"]'));
    if (!rovingManaged && !primaryCardControl) return false;
  }
  return true;
}

/** Focus the originating card's accessible primary control, skipping decorative hidden preview links. */
export function focusOriginTile(tile: HTMLElement | null | undefined): HTMLElement | null {
  if (!tile?.isConnected) return null;
  for (const selector of ACCESSIBLE_ORIGIN_SELECTORS) {
    for (const candidate of tile.querySelectorAll<HTMLElement>(selector)) {
      if (!isAccessibleOriginControl(candidate)) continue;
      if (candidate.getAttribute('tabindex') === '-1') candidate.setAttribute('tabindex', '0');
      if (typeof candidate.focus === 'function') {
        candidate.focus({ preventScroll: true });
        return candidate;
      }
    }
  }
  if (isAccessibleOriginControl(tile) && typeof tile.focus === 'function') {
    if (tile.getAttribute('tabindex') === '-1') tile.setAttribute('tabindex', '0');
    tile.focus({ preventScroll: true });
    return tile;
  }
  return null;
}

function returnOriginTile(
  tile: HTMLElement | null | undefined,
  primaryRef: string | undefined,
  scope: string,
  originHash: string | undefined,
  reason: string,
  showToast: boolean,
): void {
  if (tile?.isConnected) {
    focusOriginTile(tile);
    flashPlayState(tile, 'returned', { label: reason });
  } else if (primaryRef) {
    // Cross-route failure/denial after the gallery unmounted: store return record before navigating back.
    rememberGridReturn(scope, primaryRef, { state: 'returned', reason });
    if (originHash && typeof window !== 'undefined' && window.location.hash.startsWith('#/p') && window.location.hash !== originHash) {
      window.location.hash = originHash;
    }
  }
  playHaptic('deny');
  announce(reason, { assertive: true });
  if (showToast) {
    showUndoToast({
      message: reason,
      actionLabel: t('Dismiss'),
      undo: () => {},
      duration: 4500,
    });
  }
}

/** `toolOf` answers only for a tool this shell can open; only views with an editable project format can be saved. */
export function galleryToProjects(
  host: object,
  toolOf: (ref: string) => { name: string; openQuery?: string } | undefined,
  opts: GalleryToProjectsOptions = {},
) {
  const scope = opts.scope ?? 'gallery-tools';
  const originHash = opts.originHash ?? '#/tools';

  const resolveTile = (refs: readonly string[], explicit?: HTMLElement | null): HTMLElement | null => {
    if (explicit?.isConnected) return explicit;
    for (const ref of refs) {
      const tile = opts.tileOf?.(ref);
      if (tile?.isConnected) return tile;
    }
    return null;
  };

  const add = async (
    refs: readonly string[],
    folderId: string | null = null,
    callOpts: { sourceEl?: HTMLElement | null } = {},
  ): Promise<GalleryToProjectsResult> => {
    const sourceTile = resolveTile(refs, callOpts.sourceEl);
    const primaryRef = refs[0];
    setPlayState(sourceTile, 'busy', { label: t('Adding to Projects') });
    try {
      const cards: ToolCard[] = [];
      for (const ref of refs) {
        const tool = toolOf(ref);
        if (tool) cards.push(await cardOf(ref, tool, opts.profile));
      }
      if (!cards.length) {
        const reason = t('Could not add to Projects: this item has no editable session.');
        returnOriginTile(sourceTile, primaryRef, scope, originHash, reason, true);
        return { ok: false, slots: [], reason };
      }
      const slots = await addToolSessions(host, cards, folderId);
      flashPlayState(sourceTile, 'committed', { label: t('Added to Projects') });
      playHaptic('commit');
      return { ok: true, slots };
    } catch (err) {
      console.error('Add to Projects failed:', err);
      const detail = err instanceof Error && err.message.trim() ? err.message.trim() : '';
      const reason = detail
        ? t('Could not add to Projects: {reason}', { reason: detail })
        : t('Could not add to Projects.');
      returnOriginTile(sourceTile, primaryRef, scope, originHash, reason, true);
      return { ok: false, slots: [], reason };
    }
  };

  return {
    add,
    canAdd: (refs: Iterable<string>): boolean => [...refs].some((ref) => !!toolOf(ref)),
    target: createProjectsTabDrop(
      (refs, folderId) => { void add(refs, folderId); },
      {
        onCancel: (refs) => {
          const sourceTile = resolveTile(refs);
          const reason = t('Returned to gallery');
          const primaryRef = refs[0];
          if (primaryRef) {
            // Persisted ahead of hashchange so a freshly remounted gallery restores focus to the same card.
            rememberGridReturn(scope, primaryRef, { state: 'returned', reason });
          }
          if (sourceTile?.isConnected) {
            focusOriginTile(sourceTile);
            flashPlayState(sourceTile, 'returned', { label: reason });
          }
          announce(reason);
        },
      },
    ),
  };
}
