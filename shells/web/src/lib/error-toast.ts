// SPDX-License-Identifier: MPL-2.0
/**
 * Screen-reader announcement plus a dismissible toast for action failures that
 * have no inline status surface. Lazy-loads undo-toast so callers add no CSS or
 * toast code to the boot bundle.
 */
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';

export function showErrorToast(message: string, duration = 6000): void {
  announce(message, { assertive: true });
  void import('./undo-toast.ts')
    .then(({ showUndoToast }) => {
      showUndoToast({ message, actionLabel: t('Dismiss'), undo: () => {}, duration });
    })
    .catch(() => { /* the announcement stands on its own */ });
}
