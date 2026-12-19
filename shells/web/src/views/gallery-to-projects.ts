// SPDX-License-Identifier: MPL-2.0
/** Tool cards sent to Projects: by dragging them onto the tab, from the contextual strip, or from the menu. */
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import { addToolSessions, createProjectsTabDrop, type ToolCard } from '../lib/projects-tab-drop.ts';
import { flashPlayState, playHaptic, setPlayState } from '../lib/shell-play.ts';
import { showUndoToast } from '../lib/undo-toast.ts';

/** What the card shows: the tool as it opens, with the inputs a preconfigured card carries. */
async function cardOf(id: string, tool: { name: string; openQuery?: string }): Promise<ToolCard> {
  if (!tool.openQuery) return { id, name: tool.name };
  // Loaded here, on the drop: the engine stays off the path the gallery opens on.
  const [{ parseUrlState }, { getTool }] = await Promise.all([import('@lolly/engine'), import('../bridge/tool-loader.ts')]);
  const { manifest } = await getTool(id);
  return { id, name: tool.name, seed: parseUrlState(tool.openQuery, manifest).values };
}

export interface GalleryToProjectsOptions {
  /** Resolve a card element by ref so drag/menu trips show busy, committed, and returned states. */
  tileOf?(ref: string): HTMLElement | undefined;
}

export interface GalleryToProjectsResult {
  ok: boolean;
  slots: string[];
  reason?: string;
}

function focusOriginTile(tile: HTMLElement | null | undefined): void {
  if (!tile?.isConnected) return;
  const control = tile.querySelector<HTMLElement>('.gtile-name[href], .gtile-name[tabindex], a[href], button:not([disabled])') ?? tile;
  if (typeof control.focus === 'function') control.focus({ preventScroll: true });
}

function returnOriginTile(tile: HTMLElement | null | undefined, reason: string, showToast: boolean): void {
  flashPlayState(tile, 'returned', { label: reason });
  focusOriginTile(tile);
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

/** `toolOf` answers only for a tool this shell can open; a view card or a tool that cannot run here has no session to save. */
export function galleryToProjects(
  host: object,
  toolOf: (ref: string) => { name: string; openQuery?: string } | undefined,
  opts: GalleryToProjectsOptions = {},
) {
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
    setPlayState(sourceTile, 'busy', { label: t('Adding to Projects') });
    try {
      const cards: ToolCard[] = [];
      for (const ref of refs) {
        const tool = toolOf(ref);
        if (tool) cards.push(await cardOf(ref, tool));
      }
      if (!cards.length) {
        const reason = t('Could not add to Projects: this item has no editable session.');
        returnOriginTile(sourceTile, reason, true);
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
      returnOriginTile(sourceTile, reason, true);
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
          flashPlayState(sourceTile, 'returned', { label: reason });
          focusOriginTile(sourceTile);
          announce(reason);
        },
      },
    ),
  };
}
