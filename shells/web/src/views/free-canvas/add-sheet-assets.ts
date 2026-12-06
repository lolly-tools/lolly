// SPDX-License-Identifier: MPL-2.0
/**
 * Phone Add sheet Assets tab for Lolly Design (M2): embeds the picker inside `.fc-add-sheet`
 * without adding a new bar on a phone, while keeping all Add items in place by default.
 */
import '../../styles/parts/assets-shelf.css';
import '../../styles/parts/add-sheet-assets.css';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { t } from '../../i18n.ts';
import { positionEditorPopover } from '../free-canvas-popover.ts';
import type { FcCtx } from './context.ts';

function placeRefFromAddSheet(fc: FcCtx, ref: AssetRef): boolean {
  if (fc.disposed || fc.opts.canEdit?.() === false || !fc.cfg.imageField) return false;
  if (!['raster', 'vector', 'video', 'audio', 'lottie'].includes(ref.type)) return false;
  const size = fc.helpers.canvasWH();
  const before = fc.select.getBoxes().length;
  fc.fileDrop.placeRefs([ref], { x: size.w / 2, y: size.h / 2 }, fc.timelinePanel?.time() ?? 0);
  return fc.select.getBoxes().length > before;
}

export function mountCompactAddSheetTabs(
  fc: FcCtx,
  sheetEl: HTMLElement,
  addPane: HTMLElement,
  closeSheet: () => void,
): void {
  if (!fc.cfg.imageField) {
    sheetEl.appendChild(addPane);
    return;
  }

  const tabBar = document.createElement('div');
  tabBar.className = 'fc-add-sheet-tabs';
  tabBar.setAttribute('role', 'tablist');
  tabBar.setAttribute('aria-label', t('Add or place assets'));

  const addTab = document.createElement('button');
  addTab.type = 'button';
  addTab.className = 'fc-add-tab';
  addTab.dataset.addTab = 'add';
  addTab.setAttribute('role', 'tab');
  addTab.setAttribute('aria-selected', 'true');
  addTab.tabIndex = 0;
  addTab.textContent = t('Add');

  const assetsTab = document.createElement('button');
  assetsTab.type = 'button';
  assetsTab.className = 'fc-add-tab';
  assetsTab.dataset.addTab = 'assets';
  assetsTab.setAttribute('role', 'tab');
  assetsTab.setAttribute('aria-selected', 'false');
  assetsTab.tabIndex = -1;
  assetsTab.textContent = t('Assets');

  tabBar.append(addTab, assetsTab);

  const assetsPane = document.createElement('div');
  assetsPane.className = 'fc-add-pane fc-add-pane--assets';
  assetsPane.dataset.addPane = 'assets';
  assetsPane.hidden = true;
  // Let Escape bubble to close the sheet; keep Tab and arrow keys inside the picker.
  assetsPane.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });

  const abort = new AbortController();
  sheetEl.addEventListener('lolly:popover-close', () => abort.abort(), { once: true });

  let mountedPicker = false;
  const ensurePicker = (): void => {
    if (mountedPicker) return;
    mountedPicker = true;
    const pick = fc.host?.assets?.pick;
    if (typeof pick !== 'function') return;
    const extras: Record<string, unknown> = {
      embed: assetsPane,
      signal: abort.signal,
      type: 'image',
      motion: Boolean(fc.timeCfg),
      allowUpload: true,
      ...(fc.editTool ? { editTool: (url: string, mode?: string) => fc.editTool!(url, mode ?? 'insert') } : {}),
      collect: {
        assetsOnly: false,
        shelfMode: true,
        folderName: t('Assets'),
        onAsset: async (ref: AssetRef) => {
          const ok = placeRefFromAddSheet(fc, ref);
          if (ok) closeSheet();
          return { ok, label: String(ref.meta?.name ?? t('Added')) };
        },
        onSession: async () => false,
        onOpenTool: () => {},
        onQuickAddTool: async () => false,
      },
    };
    void pick.call(fc.host.assets, Object.assign({ allowUpload: true }, extras)).catch(() => {
      /* the picker reports its own errors */
    });
  };

  const select = (which: 'add' | 'assets'): void => {
    const showAssets = which === 'assets';
    addTab.setAttribute('aria-selected', String(!showAssets));
    addTab.tabIndex = showAssets ? -1 : 0;
    assetsTab.setAttribute('aria-selected', String(showAssets));
    assetsTab.tabIndex = showAssets ? 0 : -1;
    addPane.hidden = showAssets;
    assetsPane.hidden = !showAssets;
    sheetEl.setAttribute('role', showAssets ? 'dialog' : 'menu');
    if (showAssets) ensurePicker();
    if (fc.popoverAnchor && sheetEl.isConnected) {
      positionEditorPopover(sheetEl, fc.popoverAnchor, fc.stageEl);
    }
  };

  addTab.addEventListener('click', (e) => {
    e.stopPropagation();
    select('add');
  });
  assetsTab.addEventListener('click', (e) => {
    e.stopPropagation();
    select('assets');
  });
  tabBar.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const next = addTab.getAttribute('aria-selected') === 'true' ? 'assets' : 'add';
    select(next);
    (next === 'assets' ? assetsTab : addTab).focus();
  });

  sheetEl.append(tabBar, addPane, assetsPane);
}
