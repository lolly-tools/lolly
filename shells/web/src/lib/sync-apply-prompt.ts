// SPDX-License-Identifier: MPL-2.0
import { confirmDialog } from '../components/confirm-dialog.ts';
import { mountModal } from '../components/modal.ts';
import { t, tRaw } from '../i18n.ts';
import { isTauriShell } from './instance-choice.ts';
import { navigateTo } from '../nav.ts';
import { showUndoToast } from './undo-toast.ts';
import type { ApplyResult } from './sync-service.ts';
import type { ICloudState } from './icloud-sync.ts';

/** Keep conflict UI available without placing it on the startup path. */
export function showSyncConflictNotice(): void {
  showUndoToast({
    message: t('Your synced data changed on another device.'),
    actionLabel: t('Choose what to keep'),
    undo: () => { navigateTo('#/settings?focus=sync-section'); },
    duration: 15_000,
  });
}

/** Lead to the service that paused sync, including builds where sign-in cannot help. */
export function showSyncSignInNotice(service: string, kind?: string, cloud?: ICloudState): void {
  const message = cloud === 'unsupported' ? t('This build cannot sync with iCloud')
    : cloud === 'signed-out' ? t('iCloud is signed out')
    : cloud === 'restricted' ? t('iCloud access is restricted')
    : cloud === 'unavailable' ? t('iCloud is unavailable')
    : cloud === 'ready' ? t('iCloud sync is paused')
    : tRaw('Sign in to {service} to sync', { service });
  showUndoToast({
    message,
    actionLabel: cloud === 'signed-out' ? t('How to sign in') : t('Settings'),
    compact: true,
    undo: () => { navigateTo('#/settings?focus=sync-section' + (kind ? '&service=' + encodeURIComponent(kind) : '')); },
    duration: 15_000,
  });
}

/**
 * Run an apply behind a dialog that stays until it is done: an edit made meanwhile would
 * be lost to the copy being written. Returns what `work` returned.
 */
export async function whileApplying<T>(work: () => Promise<T>): Promise<T> {
  const dialog = mountModal<void>(`<h2 class="modal-title">${t('Bringing the copy here')}</h2><p class="modal-msg" role="status">${t('Keep Lolly open until this is done.')}</p>`, {
    className: 'modal sync-applying', ariaLabel: t('Bringing the copy here'), dismissOnBackdrop: false, onEscape: () => {}, backStack: false,
  });
  try { return await work(); } finally { dialog.close(undefined, { immediate: true }); }
}

/** Lolly is in use and another device left newer work: a line that opens the question. */
export function showNewerNotice(open: () => void): void {
  showUndoToast({ message: t('Another device synced newer changes.'), actionLabel: t('Review'), undo: open, duration: 15_000 });
}

/** Load the restore prompt only after sync finds a newer remote copy. */
export async function promptSyncApply(apply: () => Promise<ApplyResult>): Promise<void> {
  const ok = await confirmDialog({
    title: t('Apply the newer version?'),
    message: isTauriShell()
      ? t('Another device synced newer changes. Applying them updates this device to match, including items deleted there. A copy of this device is saved first, so you can undo this in Settings.')
      : t('Another device synced newer changes. Applying them updates this browser to match, including items deleted there. A copy of this browser’s data is saved first, so you can undo this in Settings.'),
    confirmLabel: t('Apply and reload'),
    danger: false,
  });
  if (!ok) return;
  try {
    const result = await whileApplying(apply);
    if (result.status === 'conflict') showSyncConflictNotice();
    else if (typeof location !== 'undefined') location.reload();
  } catch {
    // The service's row says why, and an encrypted copy gets its passphrase there.
    navigateTo('#/settings?focus=sync-section');
  }
}
