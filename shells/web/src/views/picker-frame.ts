// SPDX-License-Identifier: MPL-2.0
/**
 * The frame the asset picker is drawn in: its own dialog, or an element a caller
 * gives it (`embed`), which is how the assets shelf keeps the picker beside the
 * work (components/assets-shelf.ts). The picker's sources, filters and rights rules
 * are the same in both; only the frame differs.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { mountModal, type ModalHandle } from '../components/modal.ts';
import { t } from '../i18n.ts';

export interface PickerFrameOpts {
  title?: string;
  /** Draw inside this element, not in a dialog. */
  embed?: HTMLElement;
  /** Ends an embedded picker, as closing the dialog would. */
  signal?: AbortSignal;
}

/** An embedded picker has a root of its own, so a dialog picker can still open over the shelf. */
export function embeddedPickerRoot(): HTMLDivElement {
  const root = document.createElement('div');
  root.className = 'asset-picker-modal asset-picker-embedded';
  return root;
}

/**
 * Put the picker's root on screen. In a dialog the native modal owns Escape, Back,
 * route teardown and the top layer, and the handle is returned. Embedded, there is no
 * dialog and no close button of the picker's own, so the caller's signal ends the
 * picker and nothing is returned.
 */
export function framePicker(root: HTMLElement, opts: PickerFrameOpts, onClose: () => void): ModalHandle<AssetRef | null> | undefined {
  if (opts.embed) {
    opts.embed.replaceChildren(root);
    if (opts.signal?.aborted) onClose();
    else opts.signal?.addEventListener('abort', onClose, { once: true });
    return undefined;
  }
  const modal = mountModal<AssetRef | null>('', {
    className: 'modal-overlay asset-picker-dialog', ariaLabel: opts.title ?? t('Choose an asset'), dismissOnBackdrop: false, onClose,
  });
  modal.el.appendChild(root);
  modal.el.addEventListener('click', (e) => { if (e.target === modal.el || e.target === root) onClose(); });
  return modal;
}

/** Keyboard focus is on a control of the picker other than the search box it opens in. */
export function focusMoved(root: HTMLElement, search: HTMLElement): boolean {
  const on = document.activeElement;
  return on !== root && on !== search && root.contains(on);
}
