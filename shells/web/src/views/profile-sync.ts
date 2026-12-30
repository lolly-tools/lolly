// SPDX-License-Identifier: MPL-2.0
/**
 * Keeping devices in step (plans/138 B1, Tier D), as one entry inside a service's own row
 * in Settings > Connected services. This device exports the whole-person bundle,
 * optionally encrypts the bundle, and writes the copy to storage the person owns; another
 * device sees the newer copy and applies the changes. No Lolly server in the path.
 *
 * Every connected storage service, and iCloud in the iPhone app, has this entry
 * (`[data-service-sync]`, drawn by views/profile-connections.ts). One service syncs at a
 * time, so turning the switch on in a second one asks first. The service that syncs shows,
 * in order: any choice the person must make (a conflict, or a first join onto a copy that
 * is already there), the status, the actions with the earlier copies, and the passphrase.
 */

import { t, tRaw, currentLang } from '../i18n.ts';
import { isTauriShell } from '../lib/instance-choice.ts';
import { escape } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { COLLAPSE_CHEV } from './profile/shared.ts';
import { announce } from '../a11y.ts';
import { confirmDialog } from '../components/confirm-dialog.ts';
import { exportBackup } from '../data-transfer.ts';
import { getSyncConfig, saveSyncConfig, type SyncConfig } from '../lib/sync-config.ts';
import {
  syncNow, applyNewer, joinBringHere, keepThisDevice, listRestorePoints, restoreFrom, startSync, saveSyncPassphrase,
  currentSyncConfig, syncHealth, syncProviderLabel, type ApplyResult, type SyncHealth, type SyncSlot,
} from '../lib/sync-service.ts';
import { hideLollySpin, showLollySpin } from '../components/lolly-spin.ts';
import { whileApplying } from '../lib/sync-apply-prompt.ts';

export type SyncHost = Parameters<typeof exportBackup>[0]['host'];
const depsOf = (host: SyncHost) => ({ host, storage: localStorage });

function whenText(iso: string | null | undefined): string {
  if (!iso) return t('never');
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
}

const sizeText = (bytes: number): string => (bytes < 1024 * 1024
  ? t('{n} KB', { n: Math.max(1, Math.round(bytes / 1024)) })
  : t('{n} MB', { n: Math.round(bytes / (1024 * 1024)) }));

/** A name for a restore slot: what made the safety copy, or the weekday of a daily one. */
function slotLabel(slot: SyncSlot): string {
  if (slot === 'before-apply') return t('Before your last apply');
  if (slot === 'before-restore') return t('Before your last restore');
  if (slot === 'replaced') return t('The synced copy this device replaced');
  if (slot === 'before-apply-shared') return t('Before an earlier apply, on any device');
  const day = Number(slot.slice('day-'.length));
  // 1 January 2024 was a Monday, so day N is that date plus N - 1 days.
  const date = new Date(Date.UTC(2024, 0, day));
  try {
    return new Intl.DateTimeFormat(currentLang(), { weekday: 'long', timeZone: 'UTC' }).format(date);
  } catch {
    return slot;
  }
}

/** Sync words for the copy of Lolly that syncs: this browser on the web, whose storage
 *  belongs to the browser, and this device in the desktop and mobile apps. Whole
 *  sentences per shell, for translation. */
const bringHereLabel = (): string => (isTauriShell() ? t('Bring it to this device') : t('Bring it to this browser'));
const replaceWithHereLabel = (): string => (isTauriShell() ? t('Replace it with this device') : t('Replace it with this browser'));
const bringHereNote = (): string => (isTauriShell()
  ? t('Bringing it here adds the synced data to this device and removes nothing.')
  : t('Bringing it here adds the synced data to this browser and removes nothing.'));

/** The choice a conflict or a first join asks for, before automatic sync continues. */
function choiceHtml(cfg: SyncConfig): string {
  if (!cfg.conflict) return '';
  const when = whenText(cfg.conflict.updatedAt);
  const [text, first, second, note] = cfg.lastSyncedRev === null
    ? [
      isTauriShell() ? t('There is already Lolly data here, from {when}. Choose what to keep before this device starts syncing.', { when }) : t('There is already Lolly data here, from {when}. Choose what to keep before this browser starts syncing.', { when }),
      `<button type="button" class="btn btn--primary" data-sync-join="bring">${bringHereLabel()}</button>`,
      `<button type="button" class="btn" data-sync-join="replace">${replaceWithHereLabel()}</button>`,
      bringHereNote(),
    ]
    : [
      isTauriShell() ? t('Your synced data changed on another device ({when}), and this device has changes of its own. Automatic sync is paused until you choose.', { when }) : t('Your synced data changed on another device ({when}), and this browser has changes of its own. Automatic sync is paused until you choose.', { when }),
      `<button type="button" class="btn btn--primary" data-sync-resolve="synced">${t('Use the synced copy')}</button>`,
      `<button type="button" class="btn" data-sync-resolve="device">${isTauriShell() ? t('Keep this device') : t('Keep this browser')}</button>`,
      t('Either way, the other version is kept as an earlier copy you can restore.'),
    ];
  return `<div class="pconn-sync-choice" role="group" aria-label="${escape(t('Choose what to keep'))}">
      <p>${text}</p>
      <div class="pconn-actions">${first}${second}</div>
      <p class="pconn-note">${note}</p>
    </div>`;
}

/** The state of the copy, in one line, with what keeps sync from running under that line. */
function stateHtml(cfg: SyncConfig, health: SyncHealth): string {
  const waiting = isTauriShell() ? t('Changes on this device are waiting to sync.') : t('Changes in this browser are waiting to sync.');
  return `<div class="pconn-sync-state"><p class="pconn-note">${t('Last synced: {when}', { when: whenText(cfg.lastSyncedAt) })}${cfg.enabled && cfg.dirty && !cfg.conflict ? ` · ${waiting}` : ''}</p>
    ${health === 'sign-in' ? `<p class="pconn-note">${t('Sync is paused. Sign in to {name} to continue.', { name: syncProviderLabel(cfg.providerKind) })}</p>` : ''}
    ${cfg.lastError && health !== 'sign-in' ? `<p class="pconn-note" role="alert">${t('The last sync did not finish: {reason}', { reason: cfg.lastError })}</p>` : ''}</div>`;
}

/** One service's entry: the switch, then everything about its copy once it syncs. The
 *  passphrase is offered before the first copy goes, and moves along with a change of
 *  service, so the field shows for the service that syncs or could be the first to. */
function entryHtml(kind: string, cfg: SyncConfig, health: SyncHealth): string {
  const home = cfg.providerKind === kind;
  const on = home && cfg.enabled;
  // A copy that was synced before stays reachable while sync is off.
  const linked = home && (cfg.enabled || !!cfg.lastSyncedAt || !!cfg.conflict);
  const elsewhere = cfg.enabled && !home && !!cfg.providerKind;
  const note = elsewhere
    ? t('Your devices sync through {name} now.', { name: syncProviderLabel(cfg.providerKind) })
    : t('Projects, brand and settings, the same on every device that syncs here.');
  return `
    <label class="pconn-use">
      <span class="profile-mark" aria-hidden="true">${icon('refresh')}</span>
      <span class="pconn-use-text">${t('Keep my devices in step')}<span class="pconn-note">${note}</span></span>
      <input type="checkbox" role="switch" class="feature-flag-input" data-sync-enabled${on ? ' checked' : ''}><span class="feature-flag-switch" aria-hidden="true"></span>
    </label>
    <div class="pconn-use-more">
      ${linked ? `${choiceHtml(cfg)}${stateHtml(cfg, health)}` : ''}
      <span class="pconn-status" data-sync-status role="status"></span>
      ${linked ? `
      <div class="pconn-actions">
        ${cfg.conflict ? '' : `<button type="button" class="btn" data-sync-now>${health === 'sign-in' ? t('Sign in and sync') : t('Sync now')}</button>`}
        <button type="button" class="btn" data-sync-restore>${t('Restore an earlier copy')}</button>
      </div>
      <div data-sync-restore-list hidden></div>` : ''}
      ${elsewhere ? '' : `<details class="pconn-fold" data-sync-pass-fold>
        <summary class="pconn-fold-sum"><span>${t('Passphrase (optional)')}</span>${cfg.passphrase ? `<span class="pconn-note">${t('On')}</span>` : ''}${COLLAPSE_CHEV}</summary>
        <input class="field-input" type="password" data-sync-pass value="${escape(cfg.passphrase ?? '')}" autocomplete="off" spellcheck="false" aria-label="${escape(t('Passphrase (optional)'))}" placeholder="${escape(t('Encrypt before upload'))}">
        <p class="pconn-note">${t('Leave this empty unless you do not trust the place you sync to. With a passphrase, your data is encrypted on this device before upload, and every device needs the same passphrase. If it is lost, the synced copies cannot be opened.')}</p>
      </details>`}
    </div>`;
}

/**
 * Fill every sync entry inside `root` and wire the controls. A change redraws all of them,
 * because one service's switch changes what the others say, and `onState` lets the caller
 * keep its row tags and summary in step.
 */
export async function mountServiceSync(root: HTMLElement, host: SyncHost, onState: (cfg: SyncConfig, health: SyncHealth) => void): Promise<void> {
  const cfg = await currentSyncConfig();
  const health = await syncHealth(cfg);
  const redraw = (): Promise<void> => mountServiceSync(root, host, onState);
  root.querySelectorAll<HTMLElement>('[data-service-sync]').forEach((entry) => {
    const kind = entry.dataset.serviceSync!;
    entry.innerHTML = entryHtml(kind, cfg, health);
    // The element outlives a redraw, and what is drawn now is the settled state.
    entry.removeAttribute('data-sync-busy');
    wireEntry(entry, kind, cfg, host, redraw);
  });
  onState(cfg, health);
}

/** The state tag of the service's row this entry sits in ("Sync paused"). */
const tagOf = (entry: HTMLElement): HTMLElement | null => entry.closest('[data-pconn]')?.querySelector<HTMLElement>('[data-pconn-state] > *') ?? null;

function wireEntry(entry: HTMLElement, kind: string, cfg: SyncConfig, host: SyncHost, redraw: () => Promise<void>): void {
  const deps = depsOf(host);
  const status = (msg: string): void => {
    const line = entry.querySelector<HTMLElement>('[data-sync-status]')!;
    hideLollySpin(line);
    line.textContent = msg;
  };
  /** What the row's tag said before the work began. */
  let settled: string | null = null;
  /** Say what is running, here with Lolly's spin and in the row's tag. The line about the
   *  last sync steps aside meanwhile (parts/profile.css), so nothing reads as still to be
   *  done. */
  const working = (msg: string): void => {
    busy(true);
    const line = entry.querySelector<HTMLElement>('[data-sync-status]')!;
    line.textContent = '';
    showLollySpin(line, { label: msg });
    const tag = tagOf(entry);
    if (!tag) return;
    settled ??= tag.textContent;
    tag.textContent = msg;
  };
  const busy = (on: boolean): void => {
    entry.toggleAttribute('data-sync-busy', on);
    const tag = tagOf(entry);
    if (!on && tag && settled !== null) { tag.textContent = settled; settled = null; }
    entry.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.btn, [data-sync-enabled]').forEach((b) => { b.disabled = on; });
  };
  // Reads the entry again each time, so this also works right after a redraw.
  const failed = (err: unknown, fallback: string): void => {
    busy(false);
    // A failed sync is kept with the state, and a redraw may show the same words already.
    const said = String((err as Error)?.message || fallback);
    status(entry.querySelector('[role="alert"]')?.textContent?.includes(said) ? '' : said);
    // The one failure with its remedy on this page: open the field the copy needs.
    if ((err as Error)?.name === 'SnapshotPassphraseError') entry.querySelector('[data-sync-pass-fold]')?.toggleAttribute('open', true);
  };
  const syncFailed = (): string => t('Sync failed - try again');
  /** Keep a passphrase that was typed and not yet saved (change may not have fired). */
  const savePassphrase = async (): Promise<void> => {
    const field = entry.querySelector<HTMLInputElement>('[data-sync-pass]');
    if (field) await saveSyncPassphrase(field.value);
  };
  /** Bring a copy here behind the dialog that holds the page still, then reload. A copy
   *  that changed in the meantime changed nothing here: it is a new choice to make. */
  const bring = async (work: () => Promise<ApplyResult>): Promise<void> => {
    working(t('Applying…'));
    const { status: done } = await whileApplying(work);
    if (done === 'applied') { status(t('Applied. Reloading…')); setTimeout(() => { location.reload(); }, 600); return; }
    await redraw();
    announce(t('Choose what to keep'));
  };

  /** "Replace it with this device" / "Keep this device", after a second confirm. */
  const replaceSyncedCopy = async (): Promise<void> => {
    const when = whenText(cfg.conflict?.updatedAt);
    const ok = await confirmDialog({
      title: t('Replace the synced copy?'),
      message: isTauriShell() ? tRaw('The synced copy from {when} is replaced by this device. Other devices then get this device’s version. The replaced copy stays as an earlier copy you can restore.', { when }) : tRaw('The synced copy from {when} is replaced by this browser’s data. Other devices then get this browser’s version. The replaced copy stays as an earlier copy you can restore.', { when }),
      confirmLabel: t('Replace'),
      danger: true,
    });
    if (!ok) return;
    working(t('Syncing…'));
    const result = await keepThisDevice(deps);
    await redraw();
    // The synced copy moved on after the question was drawn, so nothing was replaced.
    if (result.status === 'conflict') { status(t('The synced copy changed again, so nothing was replaced. Choose once more.')); return; }
    announce(t('Synced'));
  };

  /** Sync once. A newer copy from another device is offered in the same step. */
  const run = async (): Promise<void> => {
    working(t('Syncing…'));
    const result = await syncNow(deps);
    if (result.status !== 'newer') {
      await redraw();
      if (result.status === 'current') status(t('Everything is in step.'));
      announce(result.status === 'conflict' ? t('Choose what to keep') : t('Synced'));
      return;
    }
    await redraw();
    const when = whenText(result.remote?.updatedAt);
    const ok = await confirmDialog({
      title: t('Apply the newer version?'),
      message: isTauriShell() ? tRaw('Another device synced newer changes on {when}. Applying them updates this device to match, including items deleted there. A copy of this device is saved first, so you can undo this below.', { when }) : tRaw('Another device synced newer changes on {when}. Applying them updates this browser to match, including items deleted there. A copy of this browser’s data is saved first, so you can undo this below.', { when }),
      confirmLabel: t('Apply and reload'),
      danger: false,
    });
    if (!ok) { status(isTauriShell() ? t('Left this device unchanged.') : t('Left this browser unchanged.')); return; }
    await bring(() => applyNewer(deps));
  };

  entry.querySelector<HTMLInputElement>('[data-sync-enabled]')!.addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    if (!input.checked) {
      await saveSyncConfig({ enabled: false });
      announce(t('Disabled'));
      await redraw();
      return;
    }
    const now = await getSyncConfig();
    if (now.enabled && now.providerKind && now.providerKind !== kind) {
      const names = { from: syncProviderLabel(now.providerKind), to: syncProviderLabel(kind) };
      const ok = await confirmDialog({
        title: tRaw('Sync through {to} instead?', names),
        message: [
          tRaw('Your devices sync through one service at a time. The copy in {from} stays there and stops updating from here. Turn on {to} on your other devices too.', names),
          ...(now.conflict ? [tRaw('{from} also holds changes from another device that are not here yet. To keep them, cancel and choose what to keep there first.', names)] : []),
        ].join(' '),
        confirmLabel: tRaw('Use {to}', names),
        danger: false,
      });
      if (!ok) { input.checked = false; return; }
    }
    try {
      working(t('Connecting…'));
      await savePassphrase();
      await startSync(kind);
      announce(t('Enabled'));
      // The first copy goes now, so the next device finds something to join.
      await run();
    } catch (err) {
      await redraw();
      failed(err, syncFailed());
    }
  });

  entry.querySelector('[data-sync-pass]')?.addEventListener('change', () => { void savePassphrase(); });

  const act = (selector: string, work: (btn: HTMLButtonElement) => Promise<void>, fallback: () => string): void => {
    entry.querySelectorAll<HTMLButtonElement>(selector).forEach((btn) => {
      btn.addEventListener('click', () => { void work(btn).catch((err: unknown) => { failed(err, fallback()); }); });
    });
  };
  act('[data-sync-now]', async () => {
    await savePassphrase();
    try { await run(); } catch (err) { await redraw(); failed(err, syncFailed()); }
  }, syncFailed);

  act('[data-sync-join]', async (btn) => {
    if (btn.dataset.syncJoin !== 'bring') { await replaceSyncedCopy(); return; }
    await savePassphrase();
    await bring(() => joinBringHere(deps));
  }, syncFailed);

  act('[data-sync-resolve]', async (btn) => {
    if (btn.dataset.syncResolve !== 'synced') { await replaceSyncedCopy(); return; }
    const when = whenText(cfg.conflict?.updatedAt);
    const ok = await confirmDialog({
      title: t('Use the synced copy?'),
      message: isTauriShell() ? tRaw('This device is updated to match the synced copy from {when}. Its own changes are saved as an earlier copy first, so you can restore them below.', { when }) : tRaw('This browser is updated to match the synced copy from {when}. Its own changes are saved as an earlier copy first, so you can restore them below.', { when }),
      confirmLabel: t('Use the synced copy'),
      danger: false,
    });
    if (!ok) return;
    await bring(() => applyNewer(deps, { useSynced: true }));
  }, syncFailed);

  act('[data-sync-restore]', async () => {
    const list = entry.querySelector<HTMLElement>('[data-sync-restore-list]')!;
    working(t('Checking…'));
    const points = await listRestorePoints();
    busy(false); status('');
    list.hidden = false;
    // Two shapes of one list: nothing kept yet, or a copy per row.
    list.innerHTML = !points.length
      ? `<p class="pconn-note">${t('No earlier copies yet. Lolly keeps one copy a day for a week, and one from before each apply, restore or replace.')}</p>`
      : `<ul class="pconn-restore">${points.map((p) => `
        <li class="pconn-actions">
          <span><strong>${escape(slotLabel(p.slot))}</strong> · ${escape(whenText(p.meta.updatedAt))} · ${escape(sizeText(p.meta.size))}</span>
          <button type="button" class="btn" data-sync-restore-slot="${escape(p.slot)}">${t('Restore')}</button>
        </li>`).join('')}</ul>
        <p class="pconn-note">${t('Lolly keeps one copy a day for a week, and one from before your last apply, restore and replace on this device. Your storage provider’s own version history may keep more.')}</p>`;
    act('[data-sync-restore-slot]', async (btn) => {
      const slot = btn.dataset.syncRestoreSlot as SyncSlot;
      const when = whenText(points.find((p) => p.slot === slot)?.meta.updatedAt);
      const ok = await confirmDialog({
        title: t('Restore this copy?'),
        message: isTauriShell() ? tRaw('This device is changed to match the copy from {when}, including removing items that copy does not have. That copy then becomes the synced copy for your other devices. This device is saved first as “Before your last restore”.', { when }) : tRaw('This browser is changed to match the copy from {when}, including removing items that copy does not have. That copy then becomes the synced copy for your other devices. This browser’s data is saved first as “Before your last restore”.', { when }),
        confirmLabel: t('Restore and reload'),
        danger: true,
      });
      if (!ok) return;
      await bring(() => restoreFrom(deps, slot));
    }, syncFailed);
  }, () => t('Couldn’t check - try again'));
}
