// SPDX-License-Identifier: MPL-2.0
/**
 * actions bar: save to a project, the save button and quick-save.
 *
 * Every function takes the shared `ta: ActionsCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `ta.<module>.<fn>`. Extracted verbatim
 * from renderActions() by scripts/split-closure.ts.
 */
import { editorWindows } from '../../lib/editor-windows.ts';
import { announce } from '../../a11y.ts';
import { t, tRaw } from '../../i18n.ts';
import { retainInline } from '../../lib/direct-render.ts';
import { trackDelivery, type JobHandle } from '../../lib/jobs.ts';
import { DeliveryResult } from '../../lib/delivery-result.ts';
import { chooseLocationDeliver, deliverFile } from '../../lib/deliver-file.ts';
import { mountDownloadRecovery } from '../../lib/download-recovery.ts';
import { mountSavedToAssetsLine, saveBlobToAssets } from '../../lib/return-to-shelf.ts';
import { markSyncDirty } from '../../lib/sync-service.ts';
import { navigateTo } from '../../nav.ts';
import { snapshotSession } from '../tool-session-snapshot.ts';
import { pieceKit } from '../../lib/partner-kit-state.ts';
import { historyRedact } from '../tool-history-adapters.ts';
import { THUMB_CAPTURE_TIMEOUT_MS, capturePreview } from '../tool-action-helpers.ts';
import { jellyActive } from '../../lib/jelly.ts';
import { documentScopeClaimed, saveInDocumentScope } from '../../lib/document-scope.ts';
import { readBleed, readMarks } from './shared.ts';
import { bindOp, type ActionsCtx } from './context.ts';

// The user now holds their artifact (a download, a clipboard copy, a library
// save). tool.ts listens for this to stand down the unsaved-changes leave
// guard: a session whose latest edits made it out is resolved, not unsaved.
export const exportCompleted = (ta: ActionsCtx, action?: 'save'): void => {
  const { el } = ta;
  el?.dispatchEvent(new CustomEvent('lolly:export-complete', { bubbles: true, detail: action }));
};
// The Save action - one builder for both render sites (the default actions row
// and the save-only bar for input-less tools). Jelly mode swaps in a neutral
// <jelly-button>; the `save-btn` class stays for the icon-collapse @container
// rules, which are class-keyed, and carries no box paint of its own.
export const saveBtnHtml = (ta: ActionsCtx) =>
  { const { SAVE_SVG } = ta; const label = t('Keep editable'); const tip = t('Save editable copy to Projects'); return jellyActive()
    ? `<jelly-button variant="platinum" data-action="save" data-sfx="save" class="save-btn" title="${tip}" label="${label}">${SAVE_SVG}<span data-save-label>${label}</span></jelly-button>`
    : `<button type="button" data-action="save" data-sfx="save" class="save-btn" title="${tip}">${SAVE_SVG}<span data-save-label>${label}</span></button>`; };
// The exact payload a save persists - live input values plus the `__` markers
// (tool identity + export settings). Shared by performSave and the "Make
// variants" action so a variant is byte-for-byte a normal saved session, except
// that a save where history keeps the document goes through keptSnapshot below.
export const sessionSnapshot = (ta: ActionsCtx) => { const { el, experience, manifest, runtime } = ta; return snapshotSession(el, manifest, runtime, experience, readBleed, readMarks, { partnerKit: pieceKit(runtime) }); };
// The same payload as history keeps it: each file input recorded as not kept (plan 277
// P4, class B). Automatic history writes this, and so does Save where history keeps the
// document, because the record a save writes is the one recovery drafts replace.
export const keptSnapshot = (ta: ActionsCtx) => historyRedact(sessionSnapshot(ta), ta.experience.notKept ?? []);
// Put a Save button back to rest a moment after its "Saved" confirmation.
function restoreSaveButton(btn: HTMLButtonElement): void {
  const label = btn.querySelector<HTMLElement>('[data-save-label]') ?? btn;
  setTimeout(() => {
    label.textContent = t('Keep editable');
    btn.toggleAttribute('disabled', false);
    delete btn.dataset.saving;
  }, 1500);
}
// A document that belongs somewhere else (a team project, lib/document-scope.ts) is
// saved there by its scope's provider, which tells the person how it went. The button
// shows the same busy and done states as a save on this device, and a done save is
// announced to the view like one (exportCompleted), so the leave guard stands down.
async function saveInScope(ta: ActionsCtx, btn: HTMLButtonElement, pending: Promise<boolean>): Promise<boolean> {
  const label = btn.querySelector<HTMLElement>('[data-save-label]') ?? btn;
  const idle = label.textContent;
  btn.dataset.saving = '1';
  btn.toggleAttribute('disabled', true);
  label.textContent = 'Saving…';
  if (!(await pending)) {
    label.textContent = idle;
    btn.toggleAttribute('disabled', false);
    delete btn.dataset.saving;
    return false;
  }
  label.textContent = 'Saved';
  exportCompleted(ta, 'save');
  return true;
}
// Shared, awaitable save routine - used by the Save button AND the
// unsaved-changes dialog's "Save & leave". Returns true on success. Always
// re-enables the button and surfaces failures: a save error used to leave the
// button stuck on "Saving…" silently, which made "Save & leave" appear to do
// nothing (and then click a now-disabled button - a no-op). The thumbnail is
// best-effort (capturePreview swallows its own errors), so it never blocks a save.
// A document whose scope saves it elsewhere goes there instead (Save, Cmd-S and the
// leave prompt all arrive here); `device` saves on this device whatever the scope,
// for the scope's own "Save a copy on this device" and "Make a copy", and settles the
// button itself because no caller is waiting to.
/** How long Save & leave waits for the saved picture before it leaves without one. */
export const LEAVE_WAITS_FOR_PICTURE_MS = 4000;

export async function performSave(ta: ActionsCtx, 
  saveBtnEl?: HTMLElement | null,
  opts?: { folderId?: string | null; device?: boolean; leaving?: boolean }
): Promise<boolean> {
  const { canvasEl, el, exportUnscaled, host, manifest, runtime } = ta;
  // Either the native <button> or its jelly-mode <jelly-button> stand-in -
  // disabling goes through the ATTRIBUTE, which both honour (jelly-button
  // observes it and syncs its shadow button).
  const btn = (saveBtnEl ??
    el?.querySelector('[data-action="save"]')) as HTMLButtonElement | null;
  if (!btn || btn.dataset.saving) return false;
  if (manifest.id === 'design') {
    const { checkRequiredConstraintsForStage } = await import('../../lib/what-stays-gate.ts');
    const gate = checkRequiredConstraintsForStage(runtime, 'save');
    if (!gate.ok) {
      announce(gate.message);
      return false;
    }
  }
  const scoped = opts?.device ? null : saveInDocumentScope(manifest.id);
  if (scoped) return saveInScope(ta, btn, scoped);
  const label = btn.querySelector<HTMLElement>('[data-save-label]') ?? btn;
  const idle = label.textContent;
  btn.dataset.saving = '1';
  btn.toggleAttribute('disabled', true);
  label.textContent = 'Saving…';
  try {
    // Reuse the session's slot after the first save (or when resuming an existing
    // session) so a re-save updates it in place; only mint a new slot the first time.
    const slot = ta.activeSlot || `${manifest.id}:${editorWindows ? crypto.randomUUID() : Date.now()}`;
    const data = ta.automaticHistory ? keptSnapshot(ta) : sessionSnapshot(ta);
    // Durable FIRST. The thumbnail is best-effort decoration, but it used to be
    // AWAITED ahead of the write - so in a throttled tab (hidden or occluded:
    // rAF frozen, waitForQuiescence stalled) the put trailed the click by up to
    // THUMB_CAPTURE_TIMEOUT_MS, and a tab closed or navigated in that window
    // lost the save silently after its success UI had already played (audit 167
    // F-A3's root cause). Now the record is written in milliseconds; the
    // thumbnail patches it below, whenever it arrives.
    // With history, the controller records the save, or writes the record
    // directly when history cannot take it; either way the record is written
    // before anything below says "Saved" (plan 277 P1, review B1).
    const outcome = ta.automaticHistory ? await ta.automaticHistory.save(slot, data) : 'stored';
    if (!ta.automaticHistory) await host.state.save(slot, data, null);
    markSyncDirty(); // device sync (plans/138): a saved session is a change to push (no-op if sync is off)
    // Background thumbnail patch. capturePreview swallows its own errors, and
    // the race caps a render that never quiesces. The generation check keeps a
    // slow capture from clobbering a NEWER re-save's data with this older data.
    // A save history recorded gets its picture through the controller, which sets
    // the revision's preview and the Projects tile (plan 277 P4); one written
    // directly patches the record as before. Either way the capture starts now,
    // while the canvas is still mounted, and is attached even after Save & leave.
    const gen = ++ta.saveGen;
    const history = ta.automaticHistory;
    const thumbnail = Promise.race([
      capturePreview(manifest, canvasEl, runtime, exportUnscaled),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), THUMB_CAPTURE_TIMEOUT_MS)),
    ])
      .then((thumb) => {
        if (gen !== ta.saveGen) return undefined;
        // A recorded save always hears back, with null when no picture came, so
        // history holds nothing for this picture longer than the capture takes.
        if (outcome === 'recorded' && history) return history.attachSaveThumbnail(thumb);
        return thumb ? host.state.save(slot, data, thumb) : undefined;
      })
      .catch(() => {
        /* the thumbnail is an extra - the session is already saved */
      });
    // Keep the studio mounted until its preview is attached before Save leaves for Projects.
    if (manifest.id === '3d-studio') await thumbnail;
    // Save & leave closes the tool as soon as this returns, and the picture is drawn
    // from the canvas the tool is about to take away: a capture still running then
    // comes back empty and the Projects tile stays blank. The record is already
    // written, so wait a bounded moment for the picture and then leave either way.
    else if (opts?.leaving) await Promise.race([thumbnail, new Promise<void>((resolve) => setTimeout(resolve, LEAVE_WAITS_FOR_PICTURE_MS))]);
    // Remember the slot so the next save updates THIS session rather than creating a
    // duplicate (see activeSlot above). Set before filing so a fresh first-save is
    // both filed into its folder AND pinned as the active slot for later edits.
    ta.activeSlot = slot;
    editorWindows?.saved(ta.runtime);
    // Bind any linked story created on this unsaved runtime to its saved session slot
    // so reopening the saved slot in a fresh runtime finds the same story (Plan 428).
    try {
      const { bindRuntimeEventIdToSlot } = await import('../../lib/medium-adaptation-store.ts');
      await bindRuntimeEventIdToSlot(host.state, runtime, manifest.id, slot);
    } catch {
      /* best-effort slot binding */
    }
    // File the session into a folder. The Save dialog passes an EXPLICIT `opts.folderId`
    // (a chosen project, or null = leave at library root - "No project"); when it is
    // absent (the plain button / programmatic saves) fall back to the folder the Projects
    // "+ New tool" flow claimed at mount (fileIntoFolder). `moveItem(slot, null)` is a
    // no-op, so an explicit "root" choice simply doesn't file. One-shot, best-effort.
    const target = opts && 'folderId' in opts ? (opts.folderId ?? null) : ta.fileIntoFolder;
    if (target) {
      try {
        const { createFolderStore } = await import('../../folders.js');
        await createFolderStore(
          host as unknown as Parameters<typeof createFolderStore>[0]
        ).moveItem(slot, target, 'session');
      } catch (_e) {
        /* filing is best-effort */
      }
    }
    ta.fileIntoFolder = null;
    label.textContent = 'Saved';
    announce('Saved');
    exportCompleted(ta, 'save');
    if (opts?.device) restoreSaveButton(btn);
    return true; // leave the button as-is; the caller navigates away
  } catch (e) {
    console.error('Save failed:', e);
    label.textContent = idle;
    btn.toggleAttribute('disabled', false);
    delete btn.dataset.saving;
    announce('Save failed');
    return false;
  }
}
// S2 (plans/140): Save no longer exits the tool. performSave leaves its button
// disabled reading "Saved" for the old navigate-away flow, so hold that as the
// confirmation, restore the button, and offer the library as a toast action
// instead of a forced navigation.
// A save that went to the document's scope (a team project) was already told by its
// provider, with the project's name, so the library offer is left out.
export function settleSaveButton(ta: ActionsCtx, btn: HTMLButtonElement): void {
  restoreSaveButton(btn);
  if (documentScopeClaimed(ta.manifest.id)) return;
  void import('../../lib/undo-toast.ts').then(({ showUndoToast }) =>
    showUndoToast({
      message: t('Saved'),
      actionLabel: t('Open Projects'),
      undo: () => navigateTo('#/p'),
      duration: 6000,
    })
  );
}
// plans/142 W2 (Andy's call): the quick Save follows the Save dialog's lead -
// an UNFILED session files into the last project a dialog save picked, so a
// sitting's outputs stop scattering to the library root. A session already
// filed somewhere keeps its folder (an explicit folderId on re-save MOVES it,
// which no quick save may ever do), and a deliberate "No project" pick in the
// dialog clears the memory, so that choice is followed too. Best-effort: any
// failure saves exactly as before.
export async function quickSaveFolder(ta: ActionsCtx): Promise<string | null> {
  if (ta.fileIntoFolder !== null) return ta.fileIntoFolder;
  const { host } = ta;
  try {
    const { lastPickedFolder } = await import('../../lib/save-dialog.ts');
    const remembered = lastPickedFolder();
    if (!remembered) return null;
    if (ta.activeSlot) {
      const { createFolderStore } = await import('../../folders.js');
      const store = createFolderStore(host as unknown as Parameters<typeof createFolderStore>[0]);
      if (store.folderOfRef(await store.list(), ta.activeSlot)) return null;
    }
    return remembered;
  } catch {
    return null;
  }
}
/** Hand finished bytes to the export bar: the one delivery result and its recovery
 *  control. The bytes are retained before the first attempt, so a failed write leaves
 *  the same file available to retry. */
export async function deliverToBar(ta: ActionsCtx, blob: Blob, name: string, label: string, job?: JobHandle, revisionPath?: string): Promise<void> {
  const { el, host } = ta;
  ta.deliveryUnmount?.(); ta.deliveryUnmount = null;
  ta.deliveryResult?.dispose();
  const result = new DeliveryResult(
    { blob, filename: name, label, revisionPath },
    (again, againName) => deliverFile(host, again, againName),
    chooseLocationDeliver(host),
  );
  if (!job) ta.deliveryResult = result;
  const surface = el!.querySelector<HTMLElement>('[data-export-delivery]');
  let lastAnnounced: string | null = null;
  const emitDelivery = (): void => {
    const ok = (result.state === 'saved' || result.state === 'requested') && result.lastOutcome !== 'cancelled';
    const sig = `${result.state}:${result.lastOutcome ?? ''}:${ok ? 1 : 0}`;
    if (sig === lastAnnounced) return;
    lastAnnounced = sig;
    el?.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok, state: result.state, cancelled: result.lastOutcome === 'cancelled' },
    }));
  };
  if (job) {
    ta.deliveryResult = null;
    if (surface) {
      surface.replaceChildren();
      surface.hidden = true;
    }
    trackDelivery(job, result);
    await result.retry();
    job.finish();
    emitDelivery();
    return;
  }
  const offDelivery = result.subscribe(emitDelivery);
  if (surface) {
    surface.hidden = false;
    const unmountRecovery = mountDownloadRecovery(surface, result, {
      ready: tRaw('{name} ready.', { name }),
      saved: tRaw('Saved {name}.', { name }),
    });
    ta.deliveryUnmount = () => {
      offDelivery();
      unmountRecovery();
    };
  } else {
    ta.deliveryUnmount = offDelivery;
  }
  await result.retry();
  emitDelivery();
}

/** Save a rendered tool output directly to Assets and mount the shared Design handoff line. */
export async function saveExportToAssets(ta: ActionsCtx, blob: Blob, name: string): Promise<void> {
  const { el, host } = ta;
  ta.deliveryUnmount?.(); ta.deliveryUnmount = null;
  ta.deliveryResult?.dispose(); ta.deliveryResult = null;
  const surface = el?.querySelector<HTMLElement>('[data-export-delivery]');
  try {
    const ref = await saveBlobToAssets(host, blob, name);
    if (surface) {
      surface.hidden = false;
      mountSavedToAssetsLine(surface, { ref, label: name });
    }
    exportCompleted(ta);
    el?.dispatchEvent(new CustomEvent('lolly:export-delivered', {
      bubbles: true,
      detail: { ok: true, state: 'saved', cancelled: false },
    }));
  } catch (err) {
    announce(err instanceof Error ? err.message : t('Could not save to Assets.'), { assertive: true });
  }
}

/** Only navigation transfers an unconfirmed inline file to the tray. */
export function releaseDelivery(ta: ActionsCtx) {
  ta.deliveryUnmount?.();
  ta.deliveryUnmount = null;
  const result = ta.deliveryResult;
  ta.deliveryResult = null;
  if (result && (ta.experience.recordDeviceActivity === false || !retainInline(result))) result.dispose();
}

export function savingOps(ta: ActionsCtx) {
  return {
    releaseDelivery: bindOp(ta, releaseDelivery),
    deliverToBar: bindOp(ta, deliverToBar),
    saveExportToAssets: bindOp(ta, saveExportToAssets),
    exportCompleted: bindOp(ta, exportCompleted),
    saveBtnHtml: bindOp(ta, saveBtnHtml),
    sessionSnapshot: bindOp(ta, sessionSnapshot),
    keptSnapshot: bindOp(ta, keptSnapshot),
    performSave: bindOp(ta, performSave),
    settleSaveButton: bindOp(ta, settleSaveButton),
    quickSaveFolder: bindOp(ta, quickSaveFolder),
  };
}
