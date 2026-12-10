// SPDX-License-Identifier: MPL-2.0
/**
 * History as a window: the History workspace (views/history.ts) inside a dialog that
 * opens over whatever view is on screen, the way the asset picker does. The view
 * underneath is never torn down, so closing the window returns to it as it was.
 *
 * `#/history` stays the address. The router (main.ts) owns that: it opens this window
 * when the address is reached and closes it when the address is left. The dialog
 * therefore stays off the shared Back stack, because the address change is the Back
 * entry already.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { mountModal } from '../components/modal.ts';
import { t } from '../i18n.ts';

export interface HistoryWindow {
  /** Close from the router: the address has already moved, so nothing is reported. */
  close(): void;
}

/** Open the window. `onDismiss` runs when the person closes it (the close button,
 *  Escape or a press outside), never when the router does. */
export async function openHistoryWindow(host: HostV1, params: string, onRemember: () => void, onDismiss: () => void): Promise<HistoryWindow> {
  let byRouter = false;
  type Body = HTMLElement & { _cleanup?: () => void };
  let body: Body | null = null;
  const modal = mountModal('<div class="app-history-window-body"></div>', {
    className: 'app-history-window',
    ariaLabel: t('History'),
    backStack: false,
    swipeToDismiss: false,
    // Escape belongs to a selection first; only an Escape with nothing selected closes
    // the window. The view's own Escape handler stands down inside a dialog, so the
    // selection is cleared through the bar's clear control.
    onEscape: () => {
      const clear = body?.querySelector<HTMLElement>('.app-history-row.is-selected') ? body.querySelector<HTMLButtonElement>('[data-bulk="clear"]') : null;
      if (clear) clear.click(); else modal.close();
    },
    onClose: () => {
      try { body?._cleanup?.(); } catch (error) { console.error('[history] window cleanup threw:', error); }
      if (!byRouter) onDismiss();
    },
  });
  body = modal.el.querySelector<Body>('.app-history-window-body')!;
  const { mountHistory } = await import('./history.ts');
  await mountHistory(body, host, params, onRemember, { onCloseWindow: () => modal.close() });
  return { close: () => { byRouter = true; modal.close(undefined, { immediate: true }); } };
}
