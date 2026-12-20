// SPDX-License-Identifier: MPL-2.0
/**
 * Gallery playful controls: keyboard grid navigation with roving tabindex,
 * desktop contextual action strip, return-from-editor focus restore, and
 * conflict-safe touch shortcuts.
 *
 * Kept separate from views/gallery-tiles.ts so tile markup and preview lifecycle
 * remain untouched while Gallery gains shared shell-play states and controls.
 */

import { t } from '../i18n.ts';
import type { ContextMenuSheetHead, ContextMenuTarget, TileContextMenuHandle } from '../lib/context-menu.ts';
import {
  flashPlayState,
  mountPlayStrip,
  rememberGridReturn,
  wirePlayGridNav,
  wireTouchShortcut,
  type PlayGridNavHandle,
  type PlayStripContent,
  type PlayStripHandle,
} from '../lib/shell-play.ts';

/** Build the touch bottom-sheet head for a gallery tool, utility view, or launcher group. */
export function gallerySheetHead(
  tgt: ContextMenuTarget | null,
  kind: 'single' | 'bulk' | 'background',
  nameOf: (ref: string) => string | undefined,
): ContextMenuSheetHead | null {
  if (kind !== 'single' || !tgt) return null;
  if (tgt.ref.startsWith('group:')) {
    const title = tgt.tile?.querySelector('.launcher-group-title')?.textContent?.trim();
    return title ? { name: title } : null;
  }
  const name = nameOf(tgt.ref);
  return name ? { name } : null;
}

/** Open the gallery tile or bulk options menu / touch bottom sheet at a point. */
export function openGalleryOptionsMenu(
  ctxMenu: TileContextMenuHandle | null,
  selected: ReadonlySet<string>,
  ref: string,
  tile: HTMLElement,
  coords: { x: number; y: number },
  anchor: HTMLElement | null = null,
): void {
  if (!ctxMenu) return;
  if (!ref.startsWith('group:') && selected.size > 1 && selected.has(ref)) {
    ctxMenu.openBulkAt(coords.x, coords.y, anchor);
  } else {
    ctxMenu.openAt(coords.x, coords.y, { ref, tile }, anchor);
  }
}

/** Mount gallery playful controls onto `gridEl` if present and register teardown on `cleanups`. */
export function attachGalleryPlay(
  gridEl: HTMLElement | null,
  cleanups: Array<() => void>,
  opts: Omit<GalleryPlayOpts, 'gridEl'>,
): GalleryPlayHandle | null {
  if (!gridEl) return null;
  const handle = mountGalleryPlay({ ...opts, gridEl });
  cleanups.push(() => handle.destroy());
  return handle;
}

export interface GalleryPlayOpts {
  /** Persistent view container for focus-out coordination. */
  viewEl: HTMLElement;
  /** The opted-in masonry/card grid (`.tool-masonry`). */
  gridEl: HTMLElement;
  /** Host element where the contextual strip and Show controls pill mount. */
  stripHost?: HTMLElement;
  /** Return-focus scope key (separate for Tools vs Utilities). */
  scope?: string;
  /** Optional storage override for hint visibility persistence in tests. */
  storage?: Storage;
  /** Whether a tile reference can be added as an editable session in Projects. */
  canAddToProjects(ref: string): boolean;
  /** Run the gallery-to-Projects flow for one tile. */
  onAddToProjects(ref: string, tile: HTMLElement): unknown;
  /** Open the tile's options menu / touch bottom sheet. */
  onOpenOptions(ref: string, tile: HTMLElement, coords: { x: number; y: number }, anchor?: HTMLElement | null): void;
  /** Suppress the fallback touch long-press when launcher drag already owns touch hold. */
  isTouchShortcutSuppressed?(tile: HTMLElement): boolean;
}

export interface GalleryPlayHandle {
  readonly nav: PlayGridNavHandle;
  readonly strip: PlayStripHandle;
  /** Restore focus to the card that opened the previous editor or cancelled a cross-route drop. */
  restoreReturnFocus(explicitRef?: string | null): HTMLElement | null;
  /** Refresh the contextual strip and roving tabindex after dynamic tile updates. */
  sync(): void;
  destroy(): void;
}

function tileRefOf(tile: HTMLElement): string | null {
  if (tile.dataset.launcherGroup) return `group:${tile.dataset.launcherGroup}`;
  return tile.dataset.selectRef ?? tile.dataset.toolId ?? tile.dataset.viewCard ?? null;
}

function tileNameOf(tile: HTMLElement): string {
  return (
    tile.querySelector('.gtile-name, .launcher-group-title')?.textContent?.trim() ||
    tile.getAttribute('aria-label')?.trim() ||
    t('Tool')
  );
}

function isUnavailableTile(tile: HTMLElement): boolean {
  return tile.classList.contains('gtile--unavailable') || tile.classList.contains('gtile--hiddenbox');
}

function accessibleTileLink(tile: HTMLElement): HTMLElement | null {
  for (const selector of ['a.gtile-name[href]', 'a[href]:not([aria-hidden="true"])', 'button:not([disabled]):not([aria-hidden="true"])']) {
    const candidate = tile.querySelector<HTMLElement>(selector);
    if (candidate && !candidate.closest('[aria-hidden="true"], [inert]')) return candidate;
  }
  return null;
}

function openFocusedTileAction(tile: HTMLElement, focusedControl: HTMLElement | null, scope: string): void {
  const ref = tileRefOf(tile);
  if (ref) rememberGridReturn(scope, ref);
  // Match the exact action that pressing Enter on the focused control executes.
  if (focusedControl?.isConnected && tile.contains(focusedControl) && focusedControl.matches('[data-resume]')) {
    focusedControl.click();
    return;
  }
  accessibleTileLink(tile)?.click();
}

/**
 * Mount shared playful controls onto a gallery grid.
 * Keeps native card links, buttons, and click paths intact when effects are off.
 */
export function mountGalleryPlay(opts: GalleryPlayOpts): GalleryPlayHandle {
  const scope = opts.scope ?? 'gallery-tools';
  const stripHost = opts.stripHost ?? opts.viewEl.querySelector<HTMLElement>('.gallery') ?? opts.viewEl;

  let activeTile: HTMLElement | null = null;
  let activeRef: string | null = null;
  let activeControl: HTMLElement | null = null;

  const returnFocusToActive = (): void => {
    if (!activeTile?.isConnected) return;
    nav.focusCard(activeTile, { flashReturned: true });
  };

  const strip = mountPlayStrip(stripHost, {
    ariaLabel: t('Card controls'),
    placement: 'fixed',
    storage: opts.storage,
    onEscape: returnFocusToActive,
    returnFocus: returnFocusToActive,
  });

  const buildStripContent = (
    tile: HTMLElement | null,
    ref: string | null,
    focusedControl: HTMLElement | null,
  ): PlayStripContent | null => {
    if (!tile || !ref || !tile.isConnected || tile.classList.contains('gtile--hiddenbox')) return null;
    const name = tileNameOf(tile);
    const unavailable = isUnavailableTile(tile);
    // Only advertise "Continue" when Enter on the focused control actually resumes a session.
    const focusedResumes = Boolean(focusedControl?.isConnected && tile.contains(focusedControl) && focusedControl.matches('[data-resume]'));
    const canAdd = !unavailable && !ref.startsWith('group:') && opts.canAddToProjects(ref);

    const primary = unavailable
      ? {
          label: t('Options'),
          run: () => {
            const btn = tile.querySelector<HTMLElement>('[data-gallery-menu]');
            const rect = (btn ?? tile).getBoundingClientRect();
            opts.onOpenOptions(ref, tile, { x: rect.right, y: rect.bottom }, btn);
          },
        }
      : {
          label: focusedResumes ? t('Continue') : t('Open'),
          keyHint: 'Enter',
          run: () => openFocusedTileAction(tile, focusedControl, scope),
        };

    const secondary = canAdd
      ? {
          label: t('Add to Projects'),
          run: () => { void opts.onAddToProjects(ref, tile); },
        }
      : {
          label: t('Options'),
          run: () => {
            const btn = tile.querySelector<HTMLElement>('[data-gallery-menu]');
            const rect = (btn ?? tile).getBoundingClientRect();
            opts.onOpenOptions(ref, tile, { x: rect.right, y: rect.bottom }, btn);
          },
        };

    return {
      name,
      primary,
      secondary,
    };
  };

  const syncStrip = (): void => {
    nav.syncRovingTabIndex(activeTile);
    strip.update(buildStripContent(activeTile, activeRef, activeControl));
  };

  const nav = wirePlayGridNav(opts.gridEl, {
    scope,
    items: '.gtile',
    primary: '.gtile-name',
    refOf: tileRefOf,
    onOpen: (card) => openFocusedTileAction(card, activeControl, scope),
    onFocusCard: (card, ref, relatedTarget, focusedEl) => {
      if (card) {
        activeTile = card;
        activeRef = ref;
        activeControl = focusedEl ?? null;
        strip.update(buildStripContent(activeTile, activeRef, activeControl));
        return;
      }
      // Keep the strip alive when focus moves from a card into the strip itself (e.g. via Tab).
      const nextNode = relatedTarget instanceof Node ? relatedTarget : null;
      const focusedNow = opts.viewEl.ownerDocument.activeElement;
      const inStrip = (node: Node | null) => Boolean(node && (strip.el.contains(node) || node === strip.restoreEl));
      if (inStrip(nextNode) || inStrip(focusedNow)) return;
      activeTile = null;
      activeRef = null;
      activeControl = null;
      strip.update(null);
    },
  });

  const onStripFocusOut = (e: FocusEvent): void => {
    const next = e.relatedTarget as Node | null;
    if (next && (opts.gridEl.contains(next) || strip.el.contains(next) || next === strip.restoreEl)) return;
    activeTile = null;
    activeRef = null;
    activeControl = null;
    strip.update(null);
  };
  strip.el.addEventListener('focusout', onStripFocusOut);
  strip.restoreEl.addEventListener('focusout', onStripFocusOut);

  const unbindTouch = wireTouchShortcut(opts.gridEl, {
    itemSelector: '.gtile[data-select-ref], .gtile[data-launcher-group]',
    isSuppressed: (tile) => {
      if (tile.classList.contains('is-launcher-drag-source')) return true;
      if (opts.gridEl.classList.contains('is-launcher-dragging')) return true;
      return Boolean(opts.isTouchShortcutSuppressed?.(tile));
    },
    onActivate: (tile, coords) => {
      const ref = tileRefOf(tile);
      if (!ref) return;
      flashPlayState(tile, 'committed', { durationMs: 220 });
      opts.onOpenOptions(ref, tile, coords, null);
    },
  });

  return {
    nav,
    strip,
    restoreReturnFocus: (explicitRef?: string | null) => {
      const restored = nav.restoreFocus(explicitRef);
      if (restored) {
        activeTile = restored;
        activeRef = tileRefOf(restored);
        activeControl = opts.viewEl.ownerDocument.activeElement as HTMLElement | null;
        strip.update(buildStripContent(activeTile, activeRef, activeControl));
      }
      return restored;
    },
    sync: syncStrip,
    destroy() {
      unbindTouch();
      strip.el.removeEventListener('focusout', onStripFocusOut);
      strip.restoreEl.removeEventListener('focusout', onStripFocusOut);
      nav.destroy();
      strip.destroy();
    },
  };
}
