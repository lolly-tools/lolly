// SPDX-License-Identifier: MPL-2.0
/**
 * profile: the Storage card - measuring every slice, the session and image lists, export, import and clear.
 *
 * Every function takes the shared `pv: ProfileViewCtx` first (see context.ts). Sibling
 * calls in this file are direct; a call into another module, and every use of a
 * function as a value (an event listener), goes through `pv.<module>.<fn>`. Extracted verbatim
 * from mountProfile() by scripts/split-closure.ts.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { applyTheme } from '../../theme.ts';
import { prefersReducedMotion } from '../../lib/a11y-prefs.ts';
import { t, tRaw, tn } from '../../i18n.ts';
import { isHiddenSlot } from '../../lib/batch-slots.ts';
import { mountModal } from '../../components/modal.ts';
import { confirmDialog } from '../../components/confirm-dialog.ts';
import { startBatchExport } from '../../lib/batch-job.ts';
import { escape as escapeText } from '../../utils.ts';
import { announce } from '../../a11y.ts';
import { storeUserUpload } from '../picker.ts';
import { bindFileDropTiles, splitByAccept, withDroppedType } from '../../lib/file-drop-tile.ts';
import { saveBlob } from '../../pro/zip.ts';
import { exportBackup } from '../../data-transfer.ts';
import { backupHistoryNote } from '../../lib/backup-summary.ts';
import { measureFileHistory } from '../../lib/file-history-storage.ts';
import { pinnedToolBytes, unpinAll } from '../../lib/offline-pins.ts';
import { aiDetectCacheBytes, clearAiDetectCaches, removePart, rewordCacheBytes, speechCacheBytes } from '../../lib/offline-manager.ts';
import { durableCacheBytes, matteCacheBytes, ocrCacheBytes, singCacheBytes, upscaleCacheBytes } from '../../lib/model-prefetch.ts';
import { createTrash, trashHostOf } from '../../lib/trash.ts';
import { openTrashDialog, showTrashUndoToast } from '../../components/trash-dialog.ts';
import { clearAllLollyData, sealWebStorageUntilReload } from '../../lib/clear-all-data.ts';
import { clearUntilDone } from './clear-report.ts';
import { isTauriShell } from '../../lib/instance-choice.ts';
import { fmtBytes } from '../../folder-tiles.ts';
import { openImageLightbox, userImageThumb } from '../profile-user-images.ts';
import { fmtPct, historyBytes, historyParts, pruneOutcome, reconciliationSentence, sessionRowsHtml } from '../profile-storage-model.ts';
import type { HistoryMeasure, PreviewsMeasure, SessionEntry, StorageModel } from '../profile-storage-model.ts';
import { icon } from '../../lib/icons.ts';
import { CLEAR_CONFIRM_WORDS, HEADSHOT_ID, HOARD_CONFIRM_WORDS, clearIdbStores, groupSummaryRow, infoDot, openProfileModals, rowSummaryRow } from './shared.ts';

/** The Trash over this view's host (lib/trash.ts): Storage deletes go there too. */
const trashFor = (pv: ProfileViewCtx) => createTrash(trashHostOf(pv.host));
import { bindOp, type ProfileViewCtx } from './context.ts';

export async function refreshCounter(pv: ProfileViewCtx) { if (pv.refreshStorageMeter) await pv.refreshStorageMeter(); }
export const toolNameOf = (pv: ProfileViewCtx, id: string) => { const { toolNameById } = pv; return toolNameById.get(id) || id || t('Saved session'); };
// Honours the in-app Reduce motion pref as well as the OS one (lib/a11y-prefs.ts),
// so the counter roll-up and the smooth panel scroll below calm down for a user
// whose device never advertised a motion preference.
export const reduceMotion = (_pv: ProfileViewCtx) => prefersReducedMotion();
// Tool-previews cache: measurable (size()/list()) + clearable. Feature-detected so
// an older/rebuilt bridge without host.previews just folds its bytes into "Other".
export async function measurePreviews(pv: ProfileViewCtx): Promise<PreviewsMeasure> {
  const { host } = pv;
  if (!host.previews?.list) return { bytes: 0, count: 0, available: false };
  try {
    const list = await host.previews.list();
    const bytes = typeof host.previews.size === 'function'
      ? await host.previews.size()
      : list.reduce((n, r) => n + (r?.thumb ? r.thumb.length : 0), 0);
    return { bytes, count: list.length, available: true };
  } catch { return { bytes: 0, count: 0, available: false }; }
}
// Read every measurer + the browser's ground-truth estimate into one model. The
// four measured slices never sum to estimate().usage - the remainder is labelled
// "Other" = max(0, usage − measured), so measured + Other == usage by construction.
export async function measure(pv: ProfileViewCtx): Promise<StorageModel> {
  const { host } = pv;
  const estP = navigator.storage?.estimate
    ? navigator.storage.estimate().catch(() => null)
    : Promise.resolve(null);
  const [estimate, sessions, sessionSizes, blobCacheBytes, allImages, imagesBytes, previews, pins, speech, upscale, matte, ocr, reword, aiDetect, durable, fileHistory, sing] = await Promise.all([
    estP,
    host.state.list().catch((): SessionEntry[] => []),
    host.state.sizes!().catch((): Record<string, number> => ({})),
    host.assets._blobCacheSize!().catch(() => 0),
    host.assets._listUserAssets!().catch((): AssetRef[] => []),
    host.assets._userAssetsSize!().catch(() => 0),
    measurePreviews(pv),
    pinnedToolBytes().catch(() => ({ bytes: 0, count: 0 })),
    speechCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
    upscaleCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
    matteCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
    ocrCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
    rewordCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
    aiDetectCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
    durableCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
    measureFileHistory().catch(() => ({ bytes: 0 })),
    singCacheBytes().catch(() => ({ bytes: 0, files: 0 })),
  ]);
  // Version history's bytes (plan 277 P4): checkpoints, previews and recovery
  // drafts, as the revision store counts them. They sit outside the saved-session
  // records, so without this slice they would read as "Other".
  const history: HistoryMeasure | undefined = host.state.history ? await host.state.history.usage().catch(() => undefined) : undefined;
  // What the Trash holds (plan 277 P3). Its bytes stay inside the Saved sessions
  // and My images slices below, so the meter still adds up; the Trash row names
  // them so the person knows Empty Trash is what frees them.
  const trash = await (async () => {
    const tr = trashFor(pv);
    const entries = await tr.list();
    return { count: entries.length, bytes: await tr.bytes(entries) };
  })().catch(() => ({ count: 0, bytes: 0 }));
  // The list and its count are the person's own sessions: the Trash, templates,
  // export shapes and design-system records are not rows to delete here. Their
  // bytes still count in the slice.
  const ownSessions = sessions.filter(s => !isHiddenSlot(s.slot));
  const sessBytes = Object.values(sessionSizes).reduce((s, n) => s + n, 0);
  const cacheBytes = blobCacheBytes;
  // The grid shows visual uploads only: the headshot is hidden, and the non-visual
  // user assets (brand tokens doc, font faces - managed in the Adjust your brand card)
  // would render as broken tiles. Their bytes stay in the slice either way.
  const VISUAL = new Set(['raster', 'vector', 'video', 'lottie']);
  const imageList = allImages.filter(a => a.id !== HEADSHOT_ID && VISUAL.has(a.type));
  const measured = sessBytes + imagesBytes + cacheBytes + previews.bytes + pins.bytes + speech.bytes + upscale.bytes + matte.bytes + ocr.bytes + reword.bytes + aiDetect.bytes + durable.bytes + sing.bytes + fileHistory.bytes + historyBytes(history);
  const hasEstimate = !!(estimate && estimate.usage != null);
  const usage: number | null = hasEstimate ? estimate!.usage! : null;
  const quota: number | null = (estimate && estimate.quota) || null;
  const overshoot = hasEstimate && measured > usage!; // estimates are bucketed/approximate
  const other = (hasEstimate && !overshoot) ? Math.max(0, usage! - measured) : 0;
  const total = hasEstimate ? Math.max(usage!, measured) : measured; // the hero number
  return {
    sessions: { bytes: sessBytes, count: ownSessions.length, sizes: sessionSizes, list: ownSessions },
    trash,
    images: { bytes: imagesBytes, count: imageList.length, list: imageList },
    cache: { bytes: cacheBytes },
    previews,
    pins,
    speech,
    upscale,
    matte,
    ocr,
    reword,
    aiDetect,
    durable,
    sing,
    fileHistory,
    ...(history ? { history } : {}),
    measured, hasEstimate, usage, quota, overshoot, other, total,
  };
}
/** The Trash row's count and size, or "Empty" when the Trash holds nothing. */
function trashSummary(trash: StorageModel['trash']): string {
  const n = trash?.count ?? 0;
  if (!n) return t('Empty');
  return n === 1 ? t('1 item · {size}', { size: fmtBytes(trash!.bytes) }) : t('{n} items · {size}', { n, size: fmtBytes(trash!.bytes) });
}

/** My images' trailing Add tile (the grid is rebuilt after a restore). */
function userImgAddButton(): string {
  return `<button type="button" class="userimg-add" id="userimg-add" aria-label="${escapeText(t('Add images'))}" data-file-drop data-drop-label="${escapeText(t('Drop to add'))}">
                  <span class="userimg-add-icon" aria-hidden="true">+</span>
                  <span class="userimg-add-text">${t('Add')}</span>
                </button>`;
}

/** A row's mark: the bar segment's colour, so the rows read as the bar's key. */
const swatch = (cat: string): string =>
  `<span class="profile-mark" aria-hidden="true"><span class="store-chip-sw${cat === 'other' ? ' is-hatch' : ''}" data-cat="${cat}"></span></span>`;

/** One Storage row: the swatch, the name, its size (applyMeter keeps every
 *  [data-size] current), and a body with the description and the actions. The
 *  name, description and body are t() output or markup built here. */
function storeRow(cat: string, name: string, desc: string, body: string, lead = swatch(cat)): string {
  return `
          <details class="profile-row" data-cat="${cat}">
            ${rowSummaryRow(lead, name, `<span class="profile-row-value" data-size="${cat}">0 KB</span>`)}
            <div class="profile-row-body">
              ${desc ? `<p class="profile-row-desc">${desc}</p>` : ''}
              ${body}
            </div>
          </details>`;
}

/** A row whose one action frees its space: the files come back on demand. */
const clearRow = (cat: string, name: string, desc: string, btnId: string, label: string): string =>
  storeRow(cat, name, desc, `<div class="profile-row-actions"><button type="button" id="${btnId}" class="btn-link-danger">${label}</button></div>`);

// The whole section, rendered ONCE. applyMeter() then refreshes only the viz so an
// open managed list (multi-select state) is never rebuilt out from under the user.
// Below the total and the bar, three folded groups: the work people made, the
// caches and downloads that come back on demand, and moving to another device.
export function renderSection(pv: ProfileViewCtx, m: StorageModel, sort: string) {
  const { sessRowCtx } = pv;
  const hasPrev = m.previews.available;
  // Pinned-tools slice only renders once something is pinned - a permanent
  // "0 B" row would be noise for the (default) never-pinned user.
  const hasPins = m.pins.count > 0;
  // The downloaded models: each row appears only once its store holds bytes
  // (pre-downloaded from Available offline, or fetched on first use).
  const has = (bytes: number): boolean => bytes > 0;
  return `
      <section class="store-meter" aria-label="${escapeText(isTauriShell() ? t('Storage on this device') : t('Storage in this browser'))}">
        <header class="store-hero">
          <p class="store-hero-num" id="store-hero-num" data-bytes="0">0 KB</p>
          <p class="store-hero-cap">${isTauriShell() ? t('On this device') : t('In this browser')} ${infoDot(isTauriShell() ? t('The real total this origin uses on this device, measured by your browser. Everything below is on THIS device only - nothing is uploaded.') : t('The real total Lolly uses in this browser, as measured by the browser. Everything below is in THIS browser only - nothing is uploaded.'))}</p>
          <p class="store-headroom" id="store-headroom" hidden></p>
        </header>

        <p class="store-bar-label" id="store-bar-label">${escapeText(t('Breakdown of used storage'))}</p>
        <div class="store-bar" id="store-bar">
          <button type="button" class="seg" data-cat="sessions" style="flex-grow:0"></button>
          <button type="button" class="seg" data-cat="images" style="flex-grow:0"></button>
          <button type="button" class="seg" data-cat="file-history" style="flex-grow:0"></button>
          <button type="button" class="seg" data-cat="history" style="flex-grow:0"${m.history ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="cache" style="flex-grow:0"></button>
          <button type="button" class="seg" data-cat="previews" style="flex-grow:0"${hasPrev ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="pins" style="flex-grow:0"${hasPins ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="speech" style="flex-grow:0"${has(m.speech.bytes) ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="upscale" style="flex-grow:0"${has(m.upscale.bytes) ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="matte" style="flex-grow:0"${has(m.matte.bytes) ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="ocr" style="flex-grow:0"${has(m.ocr.bytes) ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="reword" style="flex-grow:0"${has(m.reword.bytes) ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="aidetect" style="flex-grow:0"${has(m.aiDetect.bytes) ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="durable" style="flex-grow:0"${has(m.durable.bytes) ? '' : ' hidden'}></button>
          <button type="button" class="seg" data-cat="sing" style="flex-grow:0"${has(m.sing?.bytes ?? 0) ? '' : ' hidden'}></button>
          <span class="seg seg--other" data-cat="other" style="flex-grow:0" aria-hidden="true" hidden></span>
        </div>
        <p class="visually-hidden" id="store-aria-sentence"></p>
        <p class="store-footnote" id="store-footnote" hidden></p>

        <div class="store-groups">
        <details class="profile-group" data-store-group="work">
          ${groupSummaryRow(t('Saved work'))}
          <div class="profile-group-body"><div class="profile-rows">
          <details class="profile-row" data-cat="sessions">
            ${rowSummaryRow(swatch('sessions'), t('Saved sessions'), '<span class="profile-row-value" data-size="sessions">0 KB</span>')}
            <div class="profile-row-body">
              <div class="profile-row-wide">
                <div class="store-sess-tools">
                  <label class="store-selall"><input type="checkbox" class="field-check" id="sess-selall"> ${t('Select all')}</label>
                  <button type="button" class="store-sort" data-sort="${sort}">${sort === 'recent' ? t('Recent ▾') : t('Largest first ▾')}</button>
                </div>
                <ul class="store-sess-list" id="store-sess-list">${sessionRowsHtml(m, sort, sessRowCtx)}</ul>
              </div>
              <a class="store-manage-link" href="#/p">${t('Organise in Projects')} →</a>
            </div>
          </details>

          ${storeRow('images', t('My images'), t('Images you save to reuse across tools. This size includes your profile photo and any brand fonts.'), `
              <div class="userimg-grid profile-row-wide" id="userimg-grid">
                ${m.images.list.map(userImageThumb).join('')}
                ${userImgAddButton()}
              </div>
              <input type="file" id="userimg-file" accept="image/svg+xml,image/png,image/apng,image/jpeg,image/webp,image/gif,image/avif,image/heic,image/heif,video/mp4,video/webm,.mp4,.webm,.mov" multiple hidden>
              <p class="profile-inline-error" id="userimg-error" style="color:hsl(var(--destructive-text));font-size:13px;margin:.4rem 0 0" hidden></p>`)}

          ${storeRow('file-history', t('File results & versions'), t('Saved copies and earlier asset bytes, including recoverable deleted assets. Included in data backups. Not a disposable cache.'),
            `<div class="profile-row-actions"><a class="btn" href="#/convert">${t('Review & manage…')}</a></div>`)}

          ${m.history ? storeRow('history', t('History'), t('The automatic checkpoints, previews and recovery drafts that let you go back to an earlier version of a creation. Older automatic checkpoints thin out on their own. Explicit saves and named versions stay until you delete the creation.'), `
              <p class="profile-row-desc" data-history-parts>${escapeText(historyParts(m.history))}</p>
              <div class="profile-row-actions">
                <a class="btn" href="#/history">${t('Open History')}</a>
                <button type="button" id="prune-history-btn" class="btn-link-danger">${t('Remove automatic checkpoints older than 30 days')}</button>
              </div>`) : ''}

          <details class="profile-row" data-cat="trash">
            ${rowSummaryRow(`<span class="profile-mark" aria-hidden="true">${icon('trash')}</span>`, t('Trash'), `<span class="profile-row-value" data-trash-summary>${trashSummary(m.trash)}</span>`)}
            <div class="profile-row-body">
              <p class="profile-row-desc">${t('Saved sessions, folders and uploads you deleted here, in Projects or in Assets. They stay for 30 days, then go for good. Their space is counted above until the Trash is emptied.')}</p>
              <div class="profile-row-actions"><button type="button" id="open-trash-btn" class="btn">${t('Open Trash')}</button></div>
            </div>
          </details>
          </div></div>
        </details>

        <details class="profile-group" data-store-group="caches">
          ${groupSummaryRow(t('Caches and downloads'))}
          <div class="profile-group-body"><div class="profile-rows">
          ${clearRow('cache', t('Asset cache'), t('Downloaded catalog content; it re-downloads on demand. Safe to clear.'), 'clear-cache-btn', t('Clear cache'))}
          ${hasPrev ? clearRow('previews', t('Tool previews'), t('Snapshots Lolly draws of personalised tool cards - they redraw when needed. Safe to clear.'), 'clear-previews-btn', t('Clear previews')) : ''}
          ${hasPins ? clearRow('pins', t('Available offline'), isTauriShell() ? t('Tools you pinned in the gallery to work offline - their files are kept on this device. Unpinning re-downloads them on demand.') : t('Tools you pinned in the gallery to work offline - their files are kept in this browser. Unpinning re-downloads them on demand.'), 'unpin-all-btn', t('Unpin all')) : ''}
          ${has(m.speech.bytes) ? clearRow('speech', t('Voice models'), t('On-device voices for Script audio and narration. Removing them frees the space; they download again with your consent when next used.'), 'clear-speech-btn', t('Remove voices')) : ''}
          ${has(m.upscale.bytes) ? clearRow('upscale', t('Upscaling models'), t('On-device AI upscalers for the Upscale tool. Removing them frees the space; they download again with your consent when next used.'), 'clear-upscale-btn', t('Remove models')) : ''}
          ${has(m.matte.bytes) ? clearRow('matte', t('Background removal'), t('On-device cut-out models for Remove background. Removing them frees the space; they download again with your consent when next used.'), 'clear-matte-btn', t('Remove models')) : ''}
          ${has(m.ocr.bytes) ? clearRow('ocr', t('Text recognition'), t('On-device OCR models for reading text out of images. Removing them frees the space; they download again with your consent when next used.'), 'clear-ocr-btn', t('Remove models')) : ''}
          ${has(m.reword.bytes) ? clearRow('reword', t('Rewriter model'), t('The on-device rewriter for Humanize. Removing it frees the space; it downloads again with your consent when next used.'), 'clear-reword-btn', t('Remove model')) : ''}
          ${has(m.aiDetect.bytes) ? clearRow('aidetect', t('AI text detector'), t('The on-device detector behind the deeper AI-text check. Removing it frees the space; it downloads again with your consent when next used.'), 'clear-aidetect-btn', t('Remove model')) : ''}
          ${has(m.sing?.bytes ?? 0) ? clearRow('sing', t('Singing voices'), t('On-device singing models for songs in Rondocode. Removing them frees the space; they download again with your consent when next used.'), 'clear-sing-btn', t('Remove models')) : ''}
          ${has(m.durable.bytes) ? clearRow('durable', t('Durable credential'), t('The on-device model that hides the durable credential in exported pixels. Removing it frees the space; it downloads again with your consent when next used.'), 'clear-durable-btn', t('Remove model')) : ''}
          ${m.hasEstimate ? storeRow('other', t('Other'), t('Your profile, internal indexes, the offline app cache and storage overhead - everything not itemised above. Calculated as total used minus the measured items. Clear it with "Clear all my data" below.'), '') : ''}
          </div></div>
        </details>

        <details class="profile-group" data-store-group="move">
          ${groupSummaryRow(t('Move to another device'))}
          <div class="profile-group-body store-move">
            <p class="profile-row-desc">${t('Export everything - profile, saved sessions, uploaded images and preferences - as one file, then import it on another offline install to pick up exactly where you left off. Stays entirely on your devices.')}</p>
            <div class="profile-row-actions">
              ${pv.jellyOn
                ? `<jelly-button variant="platinum" id="export-data-btn" data-sfx="whoosh">${t('Export my data')}</jelly-button>
              <jelly-button variant="platinum" id="import-data-btn">${t('Import data…')}</jelly-button>`
                : `<button type="button" id="export-data-btn" class="btn" data-sfx="whoosh">${t('Export my data')}</button>
              <button type="button" id="import-data-btn" class="btn">${t('Import data…')}</button>`}
              <input type="file" id="import-data-input" accept=".zip,application/zip,.lolly,application/vnd.lolly+zip" hidden>
            </div>
            <div class="profile-row-actions"><button type="button" id="export-render-btn" class="btn">${t('Export my data &amp; render everything')}</button></div>
            <p class="profile-row-desc">${t('The backup above, plus a second zip that <strong>renders every saved session</strong> to its output file - organised into folders that mirror your Projects. A complete offline archive; can be large and slow with many sessions.')}</p>
          </div>
        </details>
        </div>

        <div class="storage-actions">
          ${pv.jellyOn
            ? `<jelly-button variant="rose" id="clear-storage-btn">${t('Clear all my data')}</jelly-button>`
            : `<button type="button" id="clear-storage-btn" class="btn btn-danger">${t('Clear all my data')}</button>`}
        </div>

        <div class="store-selbar" id="store-selbar" role="region" aria-live="polite" hidden>
          <span class="store-selbar-count">${t('0 selected')}</span>
          <button type="button" class="btn store-selbar-clear">${t('Clear selection')}</button>
          <button type="button" class="btn btn-danger store-selbar-del">${t('Delete')}</button>
        </div>
      </section>`;
}
export async function loadStorage(pv: ProfileViewCtx) {
  const { host, viewEl } = pv;
  if (pv.storageLoaded) return;
  const panel = viewEl.querySelector<HTMLElement>('#storage-body');
  if (!panel) return;
  const body: HTMLElement = panel;
  pv.storageLoaded = true;

  let model = await measure(pv);
  // Import remounts Profile, and navigation can reuse viewEl for another
  // route while storage estimates/IDB reads are outstanding. A late result
  // belongs only to the exact panel that requested it.
  if (!body.isConnected || viewEl.querySelector('#storage-body') !== body) return;
  let sessSort = 'size';
  const userImages = [...model.images.list]; // mutable mirror for the grid + lightbox

  body.innerHTML = renderSection(pv, model, sessSort);

  const bar = body.querySelector('#store-bar');
  const heroNum = body.querySelector<HTMLElement>('#store-hero-num');
  const selbar = body.querySelector<HTMLElement>('#store-selbar');
  const setText = (sel: string, text: string) => body.querySelectorAll(sel).forEach(e => { e.textContent = text; });

  // Hero count-up - cosmetic; set instantly under reduced-motion OR a hidden tab
  // (rAF is paused when document.hidden, so the final value must land immediately).
  function countUp(el: HTMLElement | null, to: number) {
    if (!el) return;
    const from = Number(el.dataset.bytes || 0);
    el.dataset.bytes = String(to);
    if (reduceMotion(pv) || document.hidden || from === to) { el.textContent = fmtBytes(to); return; }
    const dur = 600; let t0: number | null = null;
    const tick = (now: number) => {
      if (t0 == null) t0 = now;
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - (1 - p) ** 3;
      el.textContent = fmtBytes(Math.round(from + (to - from) * eased));
      if (p < 1) requestAnimationFrame(tick); else el.textContent = fmtBytes(to);
    };
    requestAnimationFrame(tick);
  }

  // A folded group's value: Saved work shows what the work takes, Caches and
  // downloads what clearing every row there would free.
  function setGroupValue(group: string, bytes: number) {
    const el = body.querySelector<HTMLElement>(`[data-store-group="${group}"] > summary [data-group-value]`);
    if (el) el.textContent = fmtBytes(bytes);
  }
  // The two lists show their count beside the size.
  const countAndSize = (n: number, bytes: number): string => (n ? `${n} · ${fmtBytes(bytes)}` : fmtBytes(bytes));

  // Refresh ONLY the visualization (hero, segments, legend, quota, reclaim, aria,
  // manage-summary badges) from a fresh model. Never rebuilds the session list/grid.
  function applyMeter(m: StorageModel) {
    countUp(heroNum, m.hasEstimate ? m.total : m.measured);
    const totalUsed = fmtBytes(m.hasEstimate ? m.total : m.measured);
    // Same number as the hero, so the folded summary and the open card agree.
    pv.summaries.setSummary('storage-section', tRaw('{size} used', { size: totalUsed }));
    const barLabel = body.querySelector<HTMLElement>('#store-bar-label');
    if (barLabel) barLabel.textContent = tRaw('What uses this {size}', { size: totalUsed });
    const headroom = body.querySelector<HTMLElement>('#store-headroom');
    if (headroom) {
      if (m.hasEstimate && m.quota) {
        const used = m.usage! / m.quota;
        const phrase = used < 0.5 ? t('lots of room left') : used < 0.8 ? t('plenty of room left') : used < 0.95 ? t('getting full') : t('almost full');
        headroom.textContent = tRaw('Using {pct} of your {quota} device budget · {phrase}', { pct: fmtPct(m.usage!, m.quota), quota: fmtBytes(m.quota), phrase });
        headroom.hidden = false;
      } else headroom.hidden = true;
    }
    const segs: Array<[string, number, string, boolean]> = [
      ['sessions', m.sessions.bytes, t('Saved sessions'), true],
      ['images', m.images.bytes, t('My images'), true],
      ['file-history', m.fileHistory?.bytes ?? 0, t('File results & versions'), true],
      ['history', historyBytes(m.history), t('History'), !!m.history],
      ['cache', m.cache.bytes, t('Asset cache'), true],
      ['previews', m.previews.bytes, t('Tool previews'), m.previews.available],
      ['pins', m.pins.bytes, t('Available offline'), m.pins.count > 0],
      ['speech', m.speech.bytes, t('Voice models'), m.speech.bytes > 0],
      ['upscale', m.upscale.bytes, t('Upscaling models'), m.upscale.bytes > 0],
      ['matte', m.matte.bytes, t('Background removal'), m.matte.bytes > 0],
      ['ocr', m.ocr.bytes, t('Text recognition'), m.ocr.bytes > 0],
      ['reword', m.reword.bytes, t('Rewriter model'), m.reword.bytes > 0],
      ['aidetect', m.aiDetect.bytes, t('AI text detector'), m.aiDetect.bytes > 0],
      ['durable', m.durable.bytes, t('Durable credential'), m.durable.bytes > 0],
      ['sing', m.sing?.bytes ?? 0, t('Singing voices'), (m.sing?.bytes ?? 0) > 0],
    ];
    for (const [cat, bytes, label, avail] of segs) {
      const seg = bar?.querySelector<HTMLElement>(`.seg[data-cat="${cat}"]`);
      if (!seg) continue;
      seg.style.flexGrow = String(Math.max(0, bytes));
      seg.hidden = !avail || bytes <= 0;
      seg.setAttribute('aria-label', tRaw('{label}, {size} - manage', { label, size: fmtBytes(bytes) }));
      seg.title = `${label} - ${fmtBytes(bytes)}`;
    }
    const otherSeg = bar?.querySelector<HTMLElement>('.seg--other');
    if (otherSeg) { otherSeg.style.flexGrow = String(m.other); otherSeg.hidden = !(m.hasEstimate && !m.overshoot && m.other > 0); }

    for (const [cat, bytes] of segs) setText(`[data-size="${cat}"]`, fmtBytes(bytes));
    setText('[data-size="sessions"]', countAndSize(m.sessions.count, m.sessions.bytes));
    setText('[data-size="images"]', countAndSize(m.images.count, m.images.bytes));
    setText('[data-history-parts]', historyParts(m.history));
    setText('[data-size="other"]', `~${fmtBytes(m.other)}`);
    setText('[data-trash-summary]', trashSummary(m.trash));
    setGroupValue('work', m.sessions.bytes + m.images.bytes + (m.fileHistory?.bytes ?? 0) + historyBytes(m.history));
    setGroupValue('caches', m.cache.bytes + m.previews.bytes + m.pins.bytes + m.speech.bytes + m.upscale.bytes + m.matte.bytes
      + m.ocr.bytes + m.reword.bytes + m.aiDetect.bytes + m.durable.bytes + (m.sing?.bytes ?? 0));

    const note = body.querySelector<HTMLElement>('#store-footnote');
    if (note) {
      if (!m.hasEstimate) { note.textContent = t('Device total unavailable - showing measured items only.'); note.hidden = false; }
      else if (m.overshoot) { note.textContent = t("Measured items meet or exceed the browser's estimate (estimates are approximate)."); note.hidden = false; }
      else note.hidden = true;
    }
    const aria = body.querySelector('#store-aria-sentence');
    if (aria) aria.textContent = reconciliationSentence(m);
  }

  // Explore: a bar segment isolates its slice and opens + scrolls to that
  // category's row, unfolding its group. Re-clicking the active one clears the highlight.
  function exploreCategory(cat: string) {
    const next = bar?.getAttribute('data-active') === cat ? '' : cat;
    if (bar) {
      if (next) bar.setAttribute('data-active', next); else bar.removeAttribute('data-active');
      bar.querySelectorAll<HTMLElement>('.seg').forEach(s => s.classList.toggle('is-active', !!next && s.dataset.cat === next));
    }
    if (!next) return;
    const row = body.querySelector<HTMLDetailsElement>(`.profile-row[data-cat="${cat}"]`);
    if (row) {
      const group = row.closest<HTMLDetailsElement>('.profile-group');
      if (group) group.open = true;
      row.open = true;
      row.scrollIntoView({ block: 'center', behavior: reduceMotion(pv) ? 'auto' : 'smooth' });
    }
  }

  const ensureSessEmptyState = () => {
    const list = body.querySelector('#store-sess-list');
    if (list && !list.querySelector('.store-sess')) list.innerHTML = `<li class="storage-empty">${t('No saved sessions yet.')}</li>`;
  };
  function syncSelbar() {
    const checked = [...body.querySelectorAll<HTMLElement>('.store-sess-check:checked')];
    if (selbar) {
      selbar.hidden = checked.length === 0;
      let bytes = 0; checked.forEach(c => bytes += model.sessions.sizes[c.dataset.slot!] || 0);
      const cnt = selbar.querySelector('.store-selbar-count');
      if (cnt) cnt.textContent = t('{n} selected · {size}', { n: checked.length, size: fmtBytes(bytes) });
    }
    // Reserve space so the fixed bar never covers the section's bottom controls (mobile).
    body.querySelector('.store-meter')?.classList.toggle('has-selbar', checked.length > 0);
    const all = body.querySelector<HTMLInputElement>('#sess-selall');
    const boxes = [...body.querySelectorAll('.store-sess-check')];
    if (all) all.checked = boxes.length > 0 && checked.length === boxes.length;
  }

  async function refreshMeter() { model = await measure(pv); applyMeter(model); }

  // The confirm modal restores focus to the (now-removed) delete control on close, so
  // after a deletion move focus to a surviving control - else keyboard/SR users drop to
  // <body> and have to re-traverse the page.
  function focusSurvivingSession(preferred?: HTMLElement | null) {
    const t = (preferred && document.contains(preferred) && preferred)
      || body.querySelector<HTMLElement>('.store-sess-del')
      || body.querySelector<HTMLElement>('.store-sort')
      || body.querySelector<HTMLElement>('.profile-row[data-cat="sessions"] > summary');
    t?.focus?.();
  }

  const trash = trashFor(pv);
  const sessionLabel = (slot: string): string | undefined => {
    const row = [...body.querySelectorAll<HTMLElement>('.store-sess')].find(r => r.dataset.slot === slot);
    return row?.querySelector('.store-sess-label')?.textContent || undefined;
  };

  /** The session list's rows, in the current sort. One writer, shared by the
   *  sort toggle and the redraw below. Every row value is escaped by sessionRow. */
  function paintSessionRows() {
    const list = body.querySelector('#store-sess-list');
    if (list) list.innerHTML = sessionRowsHtml(model, sessSort, pv.sessRowCtx);
  }
  /** Prepend image tiles to My images, ahead of the Add tile. One writer, shared
   *  by an upload and the redraw below; userImageThumb escapes every value. */
  function prependImageTiles(html: string) {
    body.querySelector('#userimg-grid')?.insertAdjacentHTML('afterbegin', html);
  }

  /** Re-read the model and redraw the session list, My images and the meter:
   *  after an Undo, a restore from the Trash, or a Trash emptied from here. */
  async function redrawLists() {
    if (!body.isConnected) return;
    model = await measure(pv);
    paintSessionRows();
    userImages.splice(0, userImages.length, ...model.images.list);
    // Only the image tiles are rebuilt; the Add tile (and its listener) stays.
    body.querySelectorAll('#userimg-grid [data-userimg]').forEach(n => n.remove());
    prependImageTiles(model.images.list.map(userImageThumb).join(''));
    syncSelbar();
    applyMeter(model);
  }

  // A delete here goes to the Trash (plan 277 P3), the same as Projects: no
  // confirm, an Undo toast, and the item's version history kept until it is
  // deleted forever. The space is freed when the Trash is emptied.
  async function deleteOneSession(slot: string, btn: HTMLButtonElement) {
    const row = [...body.querySelectorAll<HTMLElement>('.store-sess')].find(r => r.dataset.slot === slot);
    // The next/previous row's delete button is the natural landing spot post-removal.
    const nextFocus = (row?.nextElementSibling || row?.previousElementSibling)?.querySelector?.('.store-sess-del') as HTMLElement | null | undefined;
    btn.disabled = true;
    const moved = await trash.trashSessions([slot], sessionLabel).catch((err) => { host.log?.('error', 'Session delete failed', { slot, error: String(err) }); return []; });
    if (!moved.length) { btn.disabled = false; return; }
    row?.remove();
    ensureSessEmptyState();
    syncSelbar();
    focusSurvivingSession(nextFocus);
    await refreshMeter();
    showTrashUndoToast(trash, moved, redrawLists);
  }

  async function deleteSelectedSessions(btn: HTMLButtonElement) {
    const checked = [...body.querySelectorAll<HTMLElement>('.store-sess-check:checked')];
    if (!checked.length) return;
    const slots = checked.map(c => c.dataset.slot!);
    const prev = btn.textContent; btn.disabled = true; btn.textContent = t('Deleting…');
    // Only a row whose move succeeded leaves the list, so a failure never leaves a
    // ghost (row gone, session still counted and back on the next sort).
    const moved = await trash.trashSessions(slots, sessionLabel).catch((err) => { host.log?.('error', 'Session delete failed', { error: String(err) }); return []; });
    const gone = new Set(moved.map(e => e.originalSlot));
    for (const r of [...body.querySelectorAll<HTMLElement>('.store-sess')]) if (gone.has(r.dataset.slot!)) r.remove();
    btn.textContent = prev; btn.disabled = false;
    ensureSessEmptyState();
    syncSelbar();
    focusSurvivingSession();
    await refreshMeter();
    if (moved.length < slots.length) announce(t('Moved {done} of {total} to Trash; some could not be moved', { done: moved.length, total: slots.length }), { assertive: true });
    showTrashUndoToast(trash, moved, redrawLists);
  }

  function toggleSort(btn: HTMLElement) {
    sessSort = sessSort === 'size' ? 'recent' : 'size';
    btn.dataset.sort = sessSort;
    btn.textContent = sessSort === 'recent' ? t('Recent ▾') : t('Largest first ▾');
    const checked = new Set([...body.querySelectorAll<HTMLElement>('.store-sess-check:checked')].map(c => c.dataset.slot!));
    paintSessionRows();
    checked.forEach(slot => {
      const box = [...body.querySelectorAll<HTMLInputElement>('.store-sess-check')].find(c => c.dataset.slot === slot);
      if (box) box.checked = true;
    });
    syncSelbar();
  }

  async function clearRegenerable(btn: HTMLButtonElement, fn: () => Promise<unknown>, doneMsg: string) {
    const prev = btn.textContent; btn.disabled = true; btn.textContent = t('Clearing…');
    try { await fn(); } catch (err) { host.log?.('error', doneMsg, { error: String(err) }); }
    btn.textContent = t('Cleared');
    setTimeout(() => { btn.textContent = prev; btn.disabled = false; }, 1500);
    await refreshMeter();
    announce(doneMsg);
  }

  // ── one delegated click listener (explore / clear / sort / multi-select bar) ──
  body.addEventListener('click', async (e) => {
    const explore = (e.target as Element).closest<HTMLElement>('.seg[data-cat]');
    if (explore && explore.dataset.cat !== 'other') { exploreCategory(explore.dataset.cat!); return; }

    const del = (e.target as Element).closest<HTMLButtonElement>('[data-del-session]');
    if (del) { await deleteOneSession(del.dataset.delSession!, del); return; }

    const sortBtn = (e.target as Element).closest<HTMLElement>('.store-sort');
    if (sortBtn) { toggleSort(sortBtn); return; }

    const cacheBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-cache-btn');
    // 'derived-media' rides with the asset cache: it is the same kind of thing
    // (downloaded/derived bytes that regenerate on demand), so it is counted in
    // the same slice - see measure() - and must be cleared by the same button.
    if (cacheBtn) { await clearRegenerable(cacheBtn, () => clearIdbStores(['asset-blob', 'asset-meta', 'derived-media', 'audio-peaks', 'audio-cover-bakes']), t('Cleared asset cache')); return; }

    const prevBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-previews-btn');
    if (prevBtn) { await clearRegenerable(prevBtn, () => host.previews?.clear(), t('Cleared tool previews')); return; }

    const unpinBtn = (e.target as Element).closest<HTMLButtonElement>('#unpin-all-btn');
    if (unpinBtn) { await clearRegenerable(unpinBtn, () => unpinAll(), t('Removed offline copies')); return; }

    // removePart clears BOTH speech buckets and forgets the offline-part
    // record, so the offline section's Speech row reads not-downloaded again.
    const speechBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-speech-btn');
    if (speechBtn) { await clearRegenerable(speechBtn, () => removePart('speech'), t('Removed voice models')); return; }

    // removePart clears the model's IndexedDB store and forgets the offline-part
    // record, so Available offline reads not-downloaded again; the dialog re-fetches
    // on next use behind its own consent line.
    const upscaleBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-upscale-btn');
    if (upscaleBtn) { await clearRegenerable(upscaleBtn, () => removePart('upscale'), t('Removed upscaling models')); return; }
    const matteBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-matte-btn');
    if (matteBtn) { await clearRegenerable(matteBtn, () => removePart('matte'), t('Removed background-removal models')); return; }
    const ocrBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-ocr-btn');
    if (ocrBtn) { await clearRegenerable(ocrBtn, () => removePart('ocr'), t('Removed text-recognition models')); return; }
    const durableBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-durable-btn');
    if (durableBtn) { await clearRegenerable(durableBtn, () => removePart('durable'), t('Removed the durable-credential model')); return; }
    const singBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-sing-btn');
    if (singBtn) { await clearRegenerable(singBtn, () => removePart('sing'), t('Removed the singing models')); return; }
    const rewordBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-reword-btn');
    if (rewordBtn) { await clearRegenerable(rewordBtn, () => removePart('reword'), t('Removed the rewriter model')); return; }
    const aiDetectBtn = (e.target as Element).closest<HTMLButtonElement>('#clear-aidetect-btn');
    if (aiDetectBtn) { await clearRegenerable(aiDetectBtn, () => clearAiDetectCaches(), t('Removed the AI text detector')); return; }

    // History's own clear-out (plan 277 P4): automatic checkpoints older than 30
    // days go; explicit saves, named versions and each creation's current version stay.
    const pruneBtn = (e.target as Element).closest<HTMLButtonElement>('#prune-history-btn');
    if (pruneBtn && host.state.history) {
      const history = host.state.history;
      // Removed checkpoints cannot come back, so this asks first.
      if (!await confirmDialog({
        title: tRaw('Remove automatic checkpoints older than 30 days?'),
        message: tRaw('Older automatic checkpoints go for good, in every creation. Explicit saves, named versions and the current version of each creation stay. This cannot be undone.'),
        confirmLabel: tRaw('Remove checkpoints'),
      })) { pruneBtn.focus(); return; }
      const prev = pruneBtn.textContent; pruneBtn.disabled = true; pruneBtn.textContent = t('Removing…');
      try {
        const { removed, bytes } = await history.pruneAutomatic();
        announce(pruneOutcome(removed, bytes));
      } catch (err) {
        host.log?.('error', 'Removing old checkpoints failed', { error: String(err) });
        announce(t('Older checkpoints could not be removed. Try again.'), { assertive: true });
      }
      pruneBtn.textContent = prev; pruneBtn.disabled = false;
      await refreshMeter();
      return;
    }

    if ((e.target as Element).closest('.store-selbar-clear')) { body.querySelectorAll<HTMLInputElement>('.store-sess-check').forEach(c => { c.checked = false; }); syncSelbar(); return; }
    const selDel = (e.target as Element).closest<HTMLButtonElement>('.store-selbar-del');
    if (selDel) { await deleteSelectedSessions(selDel); return; }
  });

  // selection checkboxes (incl. select-all) update the floating action bar.
  body.addEventListener('change', (e) => {
    if ((e.target as Element).matches('.store-sess-check')) { syncSelbar(); }
    else if ((e.target as Element).matches('#sess-selall')) {
      const on = (e.target as HTMLInputElement).checked;
      body.querySelectorAll<HTMLInputElement>('.store-sess-check').forEach(c => { c.checked = on; });
      syncSelbar();
    }
  });

  // ── My images - same add/delete/lightbox handlers as before (grid reused). ──
  const userimgAddBtn = body.querySelector<HTMLButtonElement>('#userimg-add');
  async function syncUserImgMeta() {
    await refreshCounter(pv); // re-measures → applyMeter refreshes the row sizes, the group values and the bar
  }
  const userimgFile = body.querySelector<HTMLInputElement>('#userimg-file');
  userimgAddBtn?.addEventListener('click', () => userimgFile?.click());
  // One door for a picked or a dropped file: the same type check, the same
  // store, the same error place (lib/file-drop-tile.ts).
  async function addUserImageFiles(picked: File[]): Promise<void> {
    const imgErr = body.querySelector<HTMLElement>('#userimg-error');
    if (imgErr) imgErr.hidden = true;
    const { accepted, refused } = splitByAccept(picked.map(withDroppedType), userimgFile?.accept ?? '');
    if (refused.length) {
      const msg = t('That file is not an image or a video.');
      if (imgErr) { imgErr.textContent = msg; imgErr.hidden = false; }
      announce(msg, { assertive: true });
    }
    if (!accepted.length) return;
    if (userimgAddBtn) userimgAddBtn.disabled = true;
    for (const file of accepted) {
      try {
        // host carries the web-only bridge methods storeUserUpload needs; its
        // exact PickerHost type isn't exported from picker.
        const ref = await storeUserUpload(host as unknown as Parameters<typeof storeUserUpload>[0], file);
        userImages.unshift(ref);
        prependImageTiles(userImageThumb(ref));
      } catch (err) {
        host.log?.('error', 'Image upload failed', { name: file.name, error: String(err) });
        const msg = String((err as { message?: unknown })?.message ?? err);
        if (imgErr) { imgErr.textContent = msg; imgErr.hidden = false; }
        announce(msg, { assertive: true });
        break;
      }
    }
    if (userimgAddBtn) userimgAddBtn.disabled = false;
    await syncUserImgMeta();
  }
  userimgFile?.addEventListener('change', () => {
    const files = [...(userimgFile!.files ?? [])];
    userimgFile!.value = '';
    if (!files.length) return;
    void addUserImageFiles(files);
  });
  // The Add tile is dashed, so it takes a dropped file too, through the same door.
  const userimgGrid = body.querySelector<HTMLElement>('#userimg-grid');
  if (userimgGrid) bindFileDropTiles(userimgGrid, {
    inputOf: () => userimgFile,
    onFiles: (_tile, files) => addUserImageFiles(files),
    onRefuse: () => {}, // the input takes several files, so no count refusal
    busy: () => !!userimgAddBtn?.disabled,
  });
  body.querySelector('#userimg-grid')?.addEventListener('click', async e => {
    const view = (e.target as Element).closest<HTMLElement>('[data-view-userimg]');
    if (view) {
      const ref = userImages.find(a => a.id === view.dataset.viewUserimg);
      if (ref) openImageLightbox(ref, openProfileModals);
      return;
    }
    const btn = (e.target as Element).closest<HTMLButtonElement>('[data-delete-userimg]');
    if (!btn) return;
    const id = btn.dataset.deleteUserimg!;
    const ref = userImages.find(a => a.id === id);
    btn.disabled = true;
    // To the Trash, like every upload deleted in the web app (plan 277 P3).
    const moved = await trash.trashAssets([{ id, name: String(ref?.meta?.name ?? ''), type: ref?.type }])
      .catch((err) => { host.log?.('error', 'Failed to delete image', { id, error: String(err) }); return []; });
    if (!moved.length) { btn.disabled = false; return; }
    btn.closest('[data-userimg]')?.remove();
    const i = userImages.findIndex(a => a.id === id);
    if (i !== -1) userImages.splice(i, 1);
    await syncUserImgMeta();
    showTrashUndoToast(trash, moved, redrawLists);
  });

  // The Trash row: the shared Trash dialog. Restores and deletions redraw the
  // lists and the meter behind the dialog.
  body.querySelector('#open-trash-btn')?.addEventListener('click', () => {
    void openTrashDialog({ trash, onChange: redrawLists, returnFocus: () => body.querySelector<HTMLElement>('#open-trash-btn') });
  });

  applyMeter(model);
  pv.refreshStorageMeter = refreshMeter;

  // Clear all - confirmation dialog gated on typing a randomised word, so an
  // irreversible wipe can't be fired by reflex (or a stray double-click). It
  // clears everything Lolly keeps here (lib/clear-all-data.ts, plan 277 P2), and
  // the list below says so in a few words.
  viewEl.querySelector('#clear-storage-btn')?.addEventListener('click', () => {
    const word = CLEAR_CONFIRM_WORDS[Math.floor(Math.random() * CLEAR_CONFIRM_WORDS.length)]!;
    const content = `
        <h3 id="clear-dialog-title">${t('Clear all my data?')}</h3>
        <p class="clear-dialog-lead">${isTauriShell() ? t('This removes everything Lolly keeps on this device, then restarts the app:') : t('This removes everything Lolly keeps in this browser, then restarts the app:')}</p>
        <ul class="clear-dialog-list">
          <li>${t('your profile, settings and Content Credentials')}</li>
          <li>${t('saved sessions, their history and the Trash')}</li>
          <li>${t('uploads, fonts and design systems')}</li>
          <li>${t('the download log, file results, downloaded models and offline copies')}</li>
        </ul>
        <p>${t('Files you downloaded stay where you saved them. This cannot be undone.')}</p>
        <label class="clear-confirm">
          <span class="clear-confirm-prompt">${t('Type <strong>{word}</strong> to confirm', { word })}</span>
          <input type="text" class="clear-confirm-input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${escapeText(tRaw('Type {word} to confirm', { word }))}">
        </label>
        <div class="clear-dialog-actions">
          <button class="btn btn-danger" data-scope="all" data-sfx="byebye" disabled>${t('Clear everything')}</button>
          <button class="btn" data-scope="cancel">${t('Cancel')}</button>
        </div>`;
    const modal = mountModal<void>(content, {
      className: 'clear-dialog',
      initialFocus: (el) => el.querySelector<HTMLElement>('.clear-confirm-input'),
      onClose: () => openProfileModals.delete(modal),
    });
    modal.el.setAttribute('aria-labelledby', 'clear-dialog-title');
    openProfileModals.add(modal);

    const confirmInput = modal.el.querySelector<HTMLInputElement>('.clear-confirm-input')!;
    const clearBtn = modal.el.querySelector<HTMLButtonElement>('[data-scope="all"]')!;
    const matches = () => confirmInput.value.trim().toLowerCase() === word;
    confirmInput.addEventListener('input', () => { clearBtn.disabled = !matches(); });
    confirmInput.addEventListener('keydown', e => { if (e.key === 'Enter' && matches()) { e.preventDefault(); clearBtn.click(); } });

    modal.el.addEventListener('click', async e => {
      const scope = (e.target as Element).closest<HTMLElement>('[data-scope]')?.dataset.scope;
      if (!scope || scope === 'cancel') { modal.close(); return; }
      if (scope === 'all' && !matches()) return; // guard: the word must match

      const btns = modal.el.querySelectorAll('button');
      btns.forEach(b => (b.disabled = true));
      clearBtn.textContent = t('Clearing…');

      // Everything, by enumeration (see lib/clear-all-data.ts): every other tab of
      // the app stops writing first and reloads after, sync goes off, then the
      // app's files outside the browser (the Tauri saved-state files via the state
      // bridge), every IndexedDB store, every cache, the private file system and
      // web storage. 'audio-peaks' and the other derived caches go with the rest,
      // which matters for privacy as well as tidiness: their keys embed upload file
      // names. Anything left behind is listed, with Try again, in ./clear-report.ts.
      await clearUntilDone(() => clearAllLollyData({ state: host.state as { _clearAll?(): Promise<void> } }), { log: errors => host.log?.('warn', 'Clear all my data: some parts did not clear', { errors }) });
      sealWebStorageUntilReload();
      host.profile.bust!();
      applyTheme('light');
      modal.close();
      // The bye-bye song is already playing (data-sfx on the confirm button). Land
      // back on the gallery: with the dismissed flag just wiped, the first-run
      // "Welcome to Lolly" greets the clean slate there (unbranded installs only - 
      // a locked brand never shows it, see mountGallery). A hard reload (not just
      // a hash change) is required: in-memory singletons like the tokens bridge
      // cache (bridge/tokens.ts) only reset on bust(), so a soft nav would keep
      // painting a just-cleared user brand until the next manual refresh. The hash
      // is dropped without a hashchange: a view mounted now would reach for the
      // database the clear has just closed in this tab.
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch { window.location.hash = ''; }
      window.location.reload();
    });
  });

  // Export everything to a portable .zip for carrying to another offline install.
  viewEl.querySelector('#export-data-btn')?.addEventListener('click', async e => {
    const btn = e.currentTarget as HTMLButtonElement;
    const prev = btn.textContent;
    btn.disabled = true;
    btn.textContent = t('Exporting…');
    try {
      // host carries the web-only bridge methods exportBackup needs; its exact
      // BackupHost type isn't exported from data-transfer.
      const { blob, filename, summary } = await exportBackup({ host: host as unknown as Parameters<typeof exportBackup>[0]['host'], storage: localStorage });
      await saveBlob(blob, filename);
      announce(tRaw('Exported {sessions} and {images}', {
        sessions: tn('1 session', '{n} sessions', { n: summary.sessions }),
        images: tn('1 image', '{n} images', { n: summary.userAssets }),
      }) + backupHistoryNote(summary));
      btn.textContent = t('Exported');
    } catch (err) {
      host.log?.('error', 'Data export failed', { error: String(err) });
      btn.textContent = t('Export failed');
      announce(err instanceof Error ? err.message : t('Data export failed. Keep your local files and try again.'), { assertive: true });
    }
    setTimeout(() => { btn.textContent = prev; btn.disabled = false; }, 1800);
  });

  // Export EVERYTHING and render it all: the portable backup (as above) AND a second zip
  // that renders every saved session to its output file, in a folder tree mirroring the
  // Projects view. It's non-destructive but potentially big/slow, so it's gated behind a
  // celebratory type-a-word confirm (a distinct, upbeat word pool from the clear-data gate).
  viewEl.querySelector('#export-render-btn')?.addEventListener('click', () => {
    const word = HOARD_CONFIRM_WORDS[Math.floor(Math.random() * HOARD_CONFIRM_WORDS.length)]!;
    const content = `
        <h3 id="hoard-dialog-title">${t('Export everything - and render it all?')}</h3>
        <p>${t('Downloads a full <strong>backup</strong> of your data, then a <strong>rendered archive</strong> - every saved session output to its file, in folders that mirror your Projects. Nothing is deleted. A big library makes a big zip and can take a while.')}</p>
        <label class="clear-confirm">
          <span class="clear-confirm-prompt">${t('Type <strong>{word}</strong> to confirm', { word })}</span>
          <input type="text" class="clear-confirm-input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${escapeText(tRaw('Type {word} to confirm', { word }))}">
        </label>
        <div class="clear-dialog-actions">
          <button class="btn btn-go" data-scope="go" disabled>${t('Hoard it all 📦')}</button>
          <button class="btn" data-scope="cancel">${t('Cancel')}</button>
        </div>`;
    // Mirrors the clear-all dialog above; celebratory `--hoard` modifier only changes copy/colour.
    const modal = mountModal<void>(content, {
      className: 'clear-dialog clear-dialog--hoard',
      initialFocus: (el) => el.querySelector<HTMLElement>('.clear-confirm-input'),
      onClose: () => openProfileModals.delete(modal),
    });
    modal.el.setAttribute('aria-labelledby', 'hoard-dialog-title');
    openProfileModals.add(modal);

    const confirmInput = modal.el.querySelector<HTMLInputElement>('.clear-confirm-input')!;
    const goBtn = modal.el.querySelector<HTMLButtonElement>('[data-scope="go"]')!;
    const matches = () => confirmInput.value.trim().toLowerCase() === word;
    confirmInput.addEventListener('input', () => { goBtn.disabled = !matches(); });
    confirmInput.addEventListener('keydown', e => { if (e.key === 'Enter' && matches()) { e.preventDefault(); goBtn.click(); } });

    modal.el.addEventListener('click', async e => {
      const scope = (e.target as Element).closest<HTMLElement>('[data-scope]')?.dataset.scope;
      if (!scope || scope === 'cancel') { modal.close(); return; }
      if (scope === 'go' && !matches()) return; // guard: the word must match
      modal.close();
      await exportAndRenderEverything();
    });
  });

  // Secondary, on-demand gate for motion (video/animated) renders. They record in real
  // time and PAUSE the moment this tab is hidden, so including them is opt-in behind an
  // explicit "I'm willing to keep this tab active" affirmation. Resolves:
  //   'include' → render them (user committed to keeping the tab active)
  //   'skip'    → drop them, render everything else
  //   'cancel'  → abort the render (Escape / backdrop / Cancel)
  function askKeepTabActive(count: number): Promise<'include' | 'skip' | 'cancel'> {
    return new Promise(resolve => {
      const n = tn('1 creation is a video or animation', '{n} of your creations are videos or animations', { n: count });
      const content = `
          <h3 id="keepactive-title">${t('Keep this tab active?')}</h3>
          <p>${t('{n}. Those record in <strong>real time</strong>, so this browser tab must stay open and in front the whole time they render - switch away and they pause. Include them?', { n })}</p>
          <div class="clear-dialog-actions">
            <button class="btn btn-go" data-choice="include">${t("I'm willing to keep this tab active")}</button>
            <button class="btn" data-choice="skip">${t('Skip videos for now')}</button>
            <button class="btn" data-choice="cancel">${t('Cancel')}</button>
          </div>`;
      const modal = mountModal<'include' | 'skip' | 'cancel'>(content, {
        className: 'clear-dialog clear-dialog--hoard',
        cancelValue: 'cancel',
        initialFocus: (el) => el.querySelector<HTMLElement>('[data-choice="include"]'),
        onClose: (result) => { openProfileModals.delete(modal); resolve(result ?? 'cancel'); },
      });
      modal.el.setAttribute('aria-labelledby', 'keepactive-title');
      openProfileModals.add(modal);
      modal.el.addEventListener('click', e => {
        const choice = (e.target as Element).closest<HTMLElement>('[data-choice]')?.dataset.choice;
        if (choice === 'include' || choice === 'skip' || choice === 'cancel') modal.close(choice);
      });
    });
  }

  // The two-part export+render job, kicked off once the confirm word matches. It runs as
  // ONE WP-F background job (lib/batch-job.ts): the data backup and the render report
  // through the same handle, the global job toast owns the progress, and a throw
  // anywhere fails the job so the failure is visible even after the user has left this
  // view. It used to run in a view-owned progress toast that a view swap tore down mid
  // archive - the run kept going with nothing on screen to show for it.
  async function exportAndRenderEverything(): Promise<void> {
    // The victorious fanfare fires when the render QUEUE finishes (see runBatchWithProgress),
    // not here at kickoff - so it reads as a genuine "it's all done" reward.
    startBatchExport(t('Exporting everything'), async (job) => {
      const prof = await host.profile.get().catch(() => null);
      const author = prof && (prof as { useDetails?: boolean }).useDetails ? prof : null;

      // 1) Portable data backup (quick) - the same bundle the "Export my data" button makes.
      job.progress(0, 0, t('Saving your data backup…'));
      try {
        const { blob, filename, summary } = await exportBackup({ host: host as unknown as Parameters<typeof exportBackup>[0]['host'], storage: localStorage });
        await saveBlob(blob, filename);
        announce(tRaw('Data backup saved: {sessions}, {images}', {
          sessions: tn('1 session', '{n} sessions', { n: summary.sessions }),
          images: tn('1 image', '{n} images', { n: summary.userAssets }),
        }) + backupHistoryNote(summary));
      } catch (err) {
        // The backup failing must not take the render down with it - it is a separate
        // deliverable, so it is reported and the job carries on.
        host.log?.('error', 'Data export failed', { error: String(err) });
        announce(tRaw('The data backup failed ({error}). Continuing to the render…', { error: String((err as { message?: unknown })?.message ?? err) }));
      }

      // 2) Render EVERYTHING into one nested zip mirroring the Projects tree: loose
      // (uncategorised) sessions at the top, each top-level folder recursed into subpaths.
      job.progress(0, 0, t('Rendering every creation…'));
      const [{ createFolderStore, childFolders }, { exportSelectionAsBatch }] = await Promise.all([
        import('../../folders.ts'),
        import('../../pro/folder-export.ts'),
      ]);
      const store = createFolderStore(host as unknown as Parameters<typeof createFolderStore>[0]);
      const folders = await store.list();
      const entries = await (host.state as unknown as { list(): Promise<Array<{ slot: string }>> }).list().catch(() => []);
      const claimed = new Set(folders.flatMap(f => f.items.filter(i => i.type === 'session').map(i => i.ref)));
      // Trashed and project-template copies sit in no folder by construction; a backup renders neither.
      const looseSlots = entries.filter(e => !isHiddenSlot(e.slot) && !claimed.has(e.slot)).map(e => e.slot);
      const topLevelIds = childFolders(folders, null).map(f => f.id);
      if (!looseSlots.length && !topLevelIds.length) {
        announce(t('Backup saved. You have no saved sessions to render yet.'));
        return undefined;
      }
      try {
        const result = await exportSelectionAsBatch(host as unknown as Parameters<typeof exportSelectionAsBatch>[0], {
          label: prof?.firstname ? `${prof.firstname}'s Lolly` : 'Lolly',
          sessionRefs: looseSlots,
          folderIds: topLevelIds,
          allFolders: folders as unknown as NonNullable<Parameters<typeof exportSelectionAsBatch>[1]>['allFolders'],
          job,
          author,
          announce,
          // Videos/animations encode in real time (they pause if the tab is hidden), so make
          // them opt-in behind an explicit "I'll keep this tab active" affirmation.
          onMotionFound: (count) => askKeepTabActive(count),
        });
        // A falsy result means the motion prompt was cancelled - the backup still went out,
        // but nothing was rendered, so report it rather than finishing silently.
        if (!result) announce(t('Backup saved. Render cancelled, so nothing else was downloaded.'));
        return result;
      } catch (err) {
        // Logged here (the view has the host), then rethrown so job.fail carries it to
        // the toast - a render failure must never be swallowed into a log line.
        host.log?.('error', 'Render-everything failed', { error: String(err) });
        throw err;
      }
    });
  }

  // Import a backup .zip from another install, or a copy Sync wrote to the person's
  // storage (a .lolly, plain or encrypted: plans/277 P13), then re-mount. Both merge
  // and delete nothing; lib/data-import.ts runs the dialog, the passphrase and the
  // repaint, shared with Open.
  const importInput = viewEl.querySelector<HTMLInputElement>('#import-data-input');
  viewEl.querySelector('#import-data-btn')?.addEventListener('click', () => importInput?.click());
  importInput?.addEventListener('change', () => {
    const file = importInput!.files?.[0];
    importInput!.value = ''; // let the same file be re-picked later
    if (!file) return;
    void Promise.all([import('../../lib/data-import.ts'), import('../../lib/lolly-intake.ts')]).then(([{ runDataImport, dataImportMessage }, intake]) => runDataImport(file, host, intake, {
      modals: openProfileModals,
      afterImport: async (summary) => {
        const { message, assertive } = dataImportMessage(summary);
        announce(message, assertive ? { assertive: true } : undefined);
        await pv.mountProfile(viewEl, host);
      },
    })).catch((err: unknown) => {
      announce(tRaw('Could not import {name}: {message}', { name: file.name, message: (err as Error)?.message ?? String(err) }), { assertive: true });
    });
  });
}
/** Load the Storage card when it is first expanded. */
export function wireStorageToggle(pv: ProfileViewCtx): void {
  const { storageDetails } = pv;
  storageDetails?.addEventListener('toggle', () => { if (storageDetails!.open) pv.storage.loadStorage(); });
  // A persisted-open section renders open from the HTML `open` attribute, which does
  // NOT fire `toggle`, so kick the lazy load here (runs after first paint).
  if (storageDetails?.open) pv.storage.loadStorage();
}

export function storageOps(pv: ProfileViewCtx) {
  return {
    refreshCounter: bindOp(pv, refreshCounter),
    toolNameOf: bindOp(pv, toolNameOf),
    reduceMotion: bindOp(pv, reduceMotion),
    measurePreviews: bindOp(pv, measurePreviews),
    measure: bindOp(pv, measure),
    renderSection: bindOp(pv, renderSection),
    loadStorage: bindOp(pv, loadStorage),
    wireStorageToggle: bindOp(pv, wireStorageToggle),
  };
}
