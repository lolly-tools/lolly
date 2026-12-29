// SPDX-License-Identifier: MPL-2.0
/**
 * profile: the design-systems card, the app-chrome wiring, the updates row, the hot folder and the teardown.
 *
 * Every function takes the shared `pv: ProfileViewCtx` first (see context.ts). Sibling
 * calls in this file are direct; a call into another module, and every use of a
 * function as a value (an event listener), goes through `pv.<module>.<fn>`. Extracted verbatim
 * from mountProfile() by scripts/split-closure.ts.
 */
import { t } from '../../i18n.ts';
import { attachLangMenu } from '../../components/lang-menu.ts';
import { wireSoundSwitch } from '../../components/sound-toggle.ts';
import { linkHelpDescriptions, wireHelpTips } from '../../components/help-tip.ts';
import { isIosAppStoreShell, isTauriShell } from '../../lib/instance-choice.ts';
import { closeConfirmDialogs } from '../../components/confirm-dialog.ts';
import { wireUpdatesRow } from '../profile-updates.ts';
import { mountBackPill } from '../../components/back-pill.ts';
import { mountHomeFab } from '../../components/home-fab.ts';
import { openProfileModals, openProfileToasts } from './shared.ts';
import { bindOp, type ProfileViewCtx } from './context.ts';

/** The design-systems card (plans/186 section 5): lazy like the credentials card - the
 *  list, the switch and the doors live in lib/design-system/. */
export function wireDesignSystemsCard(pv: ProfileViewCtx): void {
  const { host, viewEl } = pv;
  const dsBody = viewEl.querySelector<HTMLElement>('#design-systems-body');
  pv.designSystemsUnsub?.();
  pv.designSystemsUnsub = null;
  if (!dsBody) return;
  void import('../../lib/design-system/design-systems-card.ts')
    .then(m => {
      const detach = m.mountDesignSystemsCard(dsBody, host as unknown as Parameters<typeof m.mountDesignSystemsCard>[1]);
      // The view may have gone while the module loaded; then detach at once.
      if (dsBody.isConnected) pv.designSystemsUnsub = detach;
      else detach();
    })
    .catch(() => { dsBody.innerHTML = ''; });
}

/** Language FAB, back pill, home FAB, the sound switch and the help tips. */
export function wireChrome(pv: ProfileViewCtx): void {
  const { host, viewEl } = pv;
  // Language FAB menu - same control as gallery/catalog/projects, so switching
  // the language is consistent across views. switchLang saves to profile.lang +
  // localStorage, then reloads so the whole app re-renders in the new language.
  attachLangMenu(viewEl.querySelector<HTMLElement>('.lang-fab'), host);

  mountBackPill(viewEl);
  mountHomeFab(viewEl);

  // Sound switch - the unified "Sound:" toggle (speaker indicator + sliding switch). Auto-saves
  // each flip to profile.sfxMuted + localStorage and chirps when re-enabled (via applySfxMuted,
  // inside wireSoundSwitch), a preference like the theme picker.
  wireSoundSwitch(viewEl, host as unknown as Parameters<typeof wireSoundSwitch>[1]);


  // Every info-dot + feature-flag explainer on the page is a shared help-tip now
  // (component audit rec 13) - one delegated wiring on the view root handles all
  // of them (click/tap toggle, Escape, outside-click dismiss), and survives the
  // per-section innerHTML rebuilds below since it's attached to viewEl itself.
  wireHelpTips(viewEl);
  linkHelpDescriptions(viewEl);
}

/** The app-updates row and the desktop-only hot folder form. */
export function wireUpdatesAndHotFolder(pv: ProfileViewCtx): void {
  const { params, shellUpdater, viewEl } = pv;
  // App updates (plans/202 WP4.1) - the three-button state machine in the "App
  // updates" card. Its whole implementation is views/profile-updates.ts.
  pv.updatesUnsub = wireUpdatesRow(viewEl, shellUpdater, params);

  // Hot folder (plans/174 #9) - desktop shells only; the boot module owns the
  // key and the invoke, this block is pure form wiring.
  if (isTauriShell() && !isIosAppStoreShell()) {
    void import('../../lib/linux-desktop-boot.ts').then((hf) => {
      const pathEl = viewEl.querySelector<HTMLInputElement>('#hotfolder-path');
      const onBtn = viewEl.querySelector<HTMLButtonElement>('#hotfolder-enable');
      const offBtn = viewEl.querySelector<HTMLButtonElement>('#hotfolder-disable');
      const errEl = viewEl.querySelector<HTMLElement>('#hotfolder-err');
      const summary = viewEl.querySelector<HTMLElement>('[data-summary="hotfolder-section"]');
      if (!pathEl || !onBtn || !offBtn) return;
      const paint = (active: string | null): void => {
        if (active) pathEl.value = active;
        onBtn.hidden = !!active;
        offBtn.hidden = !active;
        if (summary) summary.textContent = active ? t('watching') : '';
      };
      paint(hf.hotFolderPath());
      const showErr = (m: string): void => { if (errEl) { errEl.textContent = m; errEl.hidden = !m; } };
      onBtn.addEventListener('click', () => {
        showErr('');
        const path = pathEl.value.trim();
        if (!path) { showErr(t('Enter a folder path first')); return; }
        hf.setHotFolder(path).then(() => paint(path)).catch((e: Error) => showErr(e.message));
      });
      offBtn.addEventListener('click', () => {
        showErr('');
        hf.setHotFolder(null).then(() => paint(null)).catch((e: Error) => showErr(e.message));
      });
    });
  }
}

/** View teardown: close body-level dialogs and toasts, detach from the offline run. */
export function wireCleanup(pv: ProfileViewCtx): void {
  const { viewEl } = pv;
  // The Storage manager opens body-level modals (the shared confirmDialog, plus its own
  // clear/hoard/keep-active/import/lightbox mountModal dialogs - see openProfileModals);
  // tear any down when the router swaps this view out (main.js calls _cleanup) so an
  // orphaned top-layer <dialog> can't block the next view.
  (viewEl as HTMLElement & { _cleanup?: () => void })._cleanup = () => {
    pv.updatesUnsub?.();
    closeConfirmDialogs();
    openProfileModals.forEach(m => m.close());
    openProfileModals.clear();
    openProfileToasts.forEach(el => el.remove());
    openProfileToasts.clear();
    // Detach this view from the offline download run - it is NOT aborted here.
    // A multi-gigabyte sweep used to end the moment the user navigated away,
    // which pinned them to this view for the whole thing; it now runs as a job
    // (lib/offline-run.ts) that the toast owns after teardown. A remount can't
    // start a second concurrent run over the same buckets either:
    // beginOfflineRun() refuses while one is live, and a view mounted mid-run
    // paints its controls busy.
    pv.offlineRunUnsub?.();
    pv.offlineRunUnsub = null;
    pv.aiPolicyUnsub?.();
    pv.aiPolicyUnsub = null;
    pv.trustedSitesUnsub?.();
    pv.trustedSitesUnsub = null;
    pv.handUnsub?.();
    pv.handUnsub = null;
    pv.designSystemsUnsub?.();
    pv.designSystemsUnsub = null;
    pv.colourwayPrefUnsub?.();
    pv.colourwayPrefUnsub = null;
    pv.liquidGlassUnsub?.();
    pv.liquidGlassUnsub = null;
    pv.perfUiUnsub?.();
    pv.perfUiUnsub = null;
  };
}

export function chromeOps(pv: ProfileViewCtx) {
  return {
    wireDesignSystemsCard: bindOp(pv, wireDesignSystemsCard),
    wireChrome: bindOp(pv, wireChrome),
    wireUpdatesAndHotFolder: bindOp(pv, wireUpdatesAndHotFolder),
    wireCleanup: bindOp(pv, wireCleanup),
  };
}
