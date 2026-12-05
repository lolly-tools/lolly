// SPDX-License-Identifier: MPL-2.0
/** Projects grid and favourites share one menu, with strip actions kept local to a tile. */
import { t } from '../i18n.ts';
import { icon } from '../lib/icons.ts';
import { menuItemHtml, wireTileContextMenu, type TileContextMenuOptions, type TileContextMenuHandle } from '../lib/context-menu.ts';
import type { FeaturedRowHandle } from '../components/featured-row.ts';

interface ProjectMenuDeps extends Pick<TileContextMenuOptions, 'host' | 'bulkHtml' | 'backgroundHtml' | 'onAction'> {
  selected: { size: number; has(ref: string): boolean };
  onSelect?(ref: string, tile: HTMLElement | null): void;
  strip(): FeaturedRowHandle | null;
  singleHtml(kind: string, ref: string): string;
}

const CHECK_ICON = icon('check', { strokeWidth: 1.9 });

export function wireProjectContextMenu(d: ProjectMenuDeps): TileContextMenuHandle {
  return wireTileContextMenu({
    host: d.host,
    tileSelector: '.folder-tile[data-ref][data-kind], [data-fav-strip] .ftile[data-tool]',
    refOf: (tile) => tile.classList.contains('folder-tile--create') || tile.dataset.kind?.startsWith('team-')
      ? null : tile.dataset.ref ?? tile.dataset.tool ?? null,
    tileAt: (x, y) => {
      const tile = d.strip()?.tileAt(x, y);
      return tile?.closest('[data-fav-strip]') ? tile : null;
    },
    isBulkTarget: (ref, tile) => !tile.closest('[data-fav-strip]') && d.selected.size > 1 && d.selected.has(ref),
    singleHtml: (tgt) => {
      if (tgt.tile?.closest('[data-fav-strip]')) {
        return menuItemHtml('fav', icon('star'), t('Unfavourite')) + menuItemHtml('share', icon('share'), t('Share'));
      }
      const kind = tgt.data ?? tgt.tile?.dataset.kind ?? 'session';
      const body = d.singleHtml(kind, tgt.ref);
      if (!d.onSelect || kind === 'template' || !tgt.tile) return body;
      const sel = menuItemHtml('select', CHECK_ICON, d.selected.has(tgt.ref) ? t('Deselect') : t('Select'));
      return sel + body;
    },
    bulkHtml: d.bulkHtml,
    // #view is reused by Design and other routes. Only a mounted Projects grid
    // can offer folder actions, even if an outgoing listener has not torn down.
    backgroundHtml: () => d.host.querySelector('.projects') ? d.backgroundHtml?.() ?? '' : '',
    onAction: (act, tgt, kind) => {
      if (act === 'select' && tgt && d.onSelect) { d.onSelect(tgt.ref, tgt.tile); return; }
      d.onAction(act, tgt, kind);
    },
    className: 'folder-menu projects-menu',
  });
}
