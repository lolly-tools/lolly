// SPDX-License-Identifier: MPL-2.0
/**
 * Assets view: mobile ordering rules and permission-gated Send-to-DAM workflow.
 *
 * Keeps mobile uploads-first ordering, permitted organisation delivery target
 * matching, right-click/keyboard menu entries, drag-and-drop onto permitted
 * targets, and the explicit confirmation + receipt dialog in one module.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { announce } from '../../a11y.ts';
import { mountModal } from '../../components/modal.ts';
import { t, tRaw } from '../../i18n.ts';
import { acceptActiveBrowseDrop, rejectActiveBrowseDrop, setActiveBrowseDragVerb } from '../../lib/card-drag-motion.ts';
import { menuItemHtml } from '../../lib/context-menu.ts';
import { fmtBytes } from '../../lib/format.ts';
import { icon } from '../../lib/icons.ts';
import { draggedAssetIds } from '../../lib/projects-tab-drop.ts';
import { clearPlayState, flashPlayState, playHaptic, setPlayState } from '../../lib/shell-play.ts';
import { showUndoToast } from '../../lib/undo-toast.ts';
import {
  findOrgDeliveryTarget,
  listOrgDeliveryTargets,
  orgDestinationAcceptsFormat,
  type ActiveOrgDeliveryTarget,
} from '../../org/delivery-targets.ts';
import { escape as escapeText, safeHref } from '../../utils.ts';
import type { CatCtx, DamSendOps } from './context.ts';
import { downloadName } from './shared.ts';

export const MOBILE_ASSETS_MAX_WIDTH = 768;
export const DAM_SEND_ACTION_PREFIX = 'send-dam:';
const ASSET_DRAG_TYPE = 'text/lolly-asset';

/** True on narrow mobile viewports where user uploads should lead above connected DAMs. */
export function isMobileAssetsViewport(
  win: { innerWidth?: number } | undefined = typeof window !== 'undefined' ? window : undefined,
): boolean {
  return typeof win?.innerWidth === 'number' && win.innerWidth > 0 && win.innerWidth <= MOBILE_ASSETS_MAX_WIDTH;
}

/** True when the current source filter shows the combined Assets view rather than a specific external source. */
export function shouldLeadWithUploads(sourceSelection: string | undefined): boolean {
  return !sourceSelection || sourceSelection === 'all' || sourceSelection === 'device';
}

/** True when Assets should place Your uploads before connected shared-library providers. */
export function isMobileUploadsFirst(
  cat: Pick<CatCtx, 'sourceSelection'>,
  win?: { innerWidth?: number },
): boolean {
  return shouldLeadWithUploads(cat.sourceSelection) && isMobileAssetsViewport(win);
}

/** Only the user's own uploads/work and shared project originals may be sent to an organisation DAM. */
export function isSendableUserAsset(ref: AssetRef | undefined): ref is AssetRef {
  return !!ref && (ref.source === 'user' || typeof ref.meta?.projectFileId === 'string');
}

/** Normalised lowercase file format for an asset. */
export function assetFormatOf(ref: AssetRef): string {
  return String(ref.format || ref.original?.format || '').trim().toLowerCase();
}

/** Permitted organisation delivery targets currently available to the signed-in user. */
export function permittedDamTargets(): readonly ActiveOrgDeliveryTarget[] {
  return listOrgDeliveryTargets().filter((entry) => entry.target.available());
}

/** Permitted organisation delivery targets whose accepted formats include this asset's format. */
export function compatibleDamTargetsForAsset(ref: AssetRef | undefined): readonly ActiveOrgDeliveryTarget[] {
  if (!isSendableUserAsset(ref)) return [];
  const format = assetFormatOf(ref);
  if (!format) return [];
  return permittedDamTargets().filter((entry) => orgDestinationAcceptsFormat(entry.destination, format));
}

/** Match a catalog source entry in the Sources rail to a permitted organisation delivery target. */
export function matchSourceNodeToDamTarget(
  sourceId: string,
  sourceLabel: string,
  targets: readonly ActiveOrgDeliveryTarget[] = permittedDamTargets(),
): ActiveOrgDeliveryTarget | null {
  const idLower = sourceId.trim().toLowerCase();
  const labelLower = sourceLabel.trim().toLowerCase();
  if (!idLower && !labelLower) return null;
  return targets.find((entry) => entry.destination.id.toLowerCase() === idLower)
    ?? targets.find((entry) => entry.destination.kind.toLowerCase() === idLower)
    ?? targets.find((entry) => entry.destination.label.trim().toLowerCase() === labelLower)
    ?? null;
}

/** Right-click / keyboard tile context menu item(s) for permitted DAM targets. Empty when unpermitted or incompatible. */
export function damSendMenuHtml(ref: AssetRef | undefined): string {
  const targets = compatibleDamTargetsForAsset(ref);
  if (!targets.length) return '';
  if (targets.length === 1) {
    const only = targets[0]!;
    return menuItemHtml(
      `${DAM_SEND_ACTION_PREFIX}${only.destination.id}`,
      icon('upload'),
      tRaw('Send to {label}', { label: only.destination.label }),
    );
  }
  return menuItemHtml('send-dam', icon('upload'), t('Send to DAM…'));
}

/** Details sheet action button for permitted DAM targets. Empty when unpermitted or incompatible. */
export function damDetailsActionHtml(ref: AssetRef | undefined): string {
  const targets = compatibleDamTargetsForAsset(ref);
  if (!targets.length) return '';
  const act = targets.length === 1 ? `${DAM_SEND_ACTION_PREFIX}${targets[0]!.destination.id}` : 'send-dam';
  const label = targets.length === 1
    ? tRaw('Send to {label}', { label: targets[0]!.destination.label })
    : t('Send to DAM…');
  return `<button type="button" class="btn cat-act-send-dam" data-act="${escapeText(act)}">${icon('upload')}<span>${escapeText(label)}</span></button>`;
}

/** Parse a `send-dam` or `send-dam:<id>` action string. Returns null for unrelated actions. */
export function parseDamSendAction(act: string): { destinationId?: string } | null {
  if (act === 'send-dam') return {};
  if (act.startsWith(DAM_SEND_ACTION_PREFIX)) {
    const destinationId = act.slice(DAM_SEND_ACTION_PREFIX.length).trim();
    return destinationId ? { destinationId } : null;
  }
  return null;
}

function incompatibleFormatMessage(entry: ActiveOrgDeliveryTarget, format: string): string {
  const shownFormat = (format || 'unknown').toUpperCase();
  const accepted = entry.destination.formats.map((f) => f.toUpperCase()).join(', ');
  return tRaw('{label} does not accept {format} files. Accepted formats: {formats}.', {
    label: entry.destination.label,
    format: shownFormat,
    formats: accepted,
  });
}

function reportRefusal(message: string, targetEl?: HTMLElement | null): void {
  rejectActiveBrowseDrop();
  if (targetEl?.isConnected) flashPlayState(targetEl, 'returned', { label: message });
  playHaptic('deny');
  announce(message, { assertive: true });
  showUndoToast({ message, actionLabel: t('Dismiss'), undo: () => {}, duration: 4000 });
}

async function deliverAssetToTarget(
  cat: CatCtx,
  ref: AssetRef,
  entry: ActiveOrgDeliveryTarget,
): Promise<{ url?: string; label: string }> {
  const format = assetFormatOf(ref);
  const name = downloadName(ref, format || 'bin');
  const projectId = typeof ref.meta?.projectId === 'string' ? ref.meta.projectId : '';
  const fileId = typeof ref.meta?.projectFileId === 'string' ? ref.meta.projectFileId : '';
  const checksum = typeof ref.meta?.projectChecksum === 'string' ? ref.meta.projectChecksum : '';
  if (projectId && fileId && checksum && entry.target.sendProjectFile) {
    return await entry.target.sendProjectFile({ projectId, fileId, checksum, name });
  }
  const blob = await cat.bulk.credentialedBytes(ref);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return await entry.target.send({
    bytes,
    name,
    format,
    mime: blob.type || 'application/octet-stream',
  });
}

function renderStatusReceipt(statusEl: HTMLElement, out: { url?: string; label: string }): void {
  statusEl.setAttribute('role', 'status');
  statusEl.replaceChildren();
  if (out.url && safeHref(out.url)) {
    const link = statusEl.ownerDocument.createElement('a');
    link.href = out.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = out.label;
    statusEl.append(link);
    return;
  }
  statusEl.textContent = out.label;
}

/** Open the explicit confirmation dialog before sending a user asset to a permitted DAM target. */
export function openConfirmDialog(
  cat: CatCtx,
  ref: AssetRef,
  destinationId?: string,
  dropTargetEl?: HTMLElement | null,
): void {
  if (!isSendableUserAsset(ref)) {
    reportRefusal(t('Only your uploads and shared project files can be sent to a connected destination.'), dropTargetEl);
    return;
  }
  const format = assetFormatOf(ref);
  let choices: readonly ActiveOrgDeliveryTarget[];
  if (destinationId) {
    const found = findOrgDeliveryTarget(destinationId);
    if (!found?.target.available()) {
      reportRefusal(t('You do not have permission to send files to this destination.'), dropTargetEl);
      return;
    }
    if (!orgDestinationAcceptsFormat(found.destination, format)) {
      reportRefusal(incompatibleFormatMessage(found, format), dropTargetEl);
      return;
    }
    choices = [found];
  } else {
    choices = compatibleDamTargetsForAsset(ref);
    if (!choices.length) {
      reportRefusal(t('No permitted connected destination accepts this file format.'), dropTargetEl);
      return;
    }
  }

  let chosen = choices[0]!;
  const doc = cat.viewEl.ownerDocument;
  const assetName = String(ref.meta?.name ?? ref.id);
  const sizeBytes = Number(ref.meta?.bytes ?? ref.meta?.size);
  const fileMetaParts = [assetName, format ? format.toUpperCase() : '', Number.isFinite(sizeBytes) && sizeBytes > 0 ? fmtBytes(sizeBytes) : ''].filter(Boolean);

  cat.downloads.closeDownloadDialog();
  const modal = mountModal('', {
    className: 'cat-dl cat-dam-confirm',
    initialFocus: (el) => el.querySelector<HTMLElement>('[data-dam-confirm]') ?? el.querySelector<HTMLElement>('[data-dam-cancel]'),
    onClose: () => { cat.dlDialog = null; cat.dlModal = null; },
  });
  const dlg = modal.el;
  cat.dlDialog = dlg;
  cat.dlModal = modal;

  const heading = doc.createElement('h2');
  heading.className = 'cat-dl-title';
  const fileInfo = doc.createElement('p');
  fileInfo.className = 'cat-dam-file';
  fileInfo.textContent = fileMetaParts.join(' · ');

  const disclosure = doc.createElement('p');
  disclosure.className = 'cat-dam-disclosure';

  const status = doc.createElement('p');
  status.className = 'cat-send-status';
  status.setAttribute('role', 'status');

  const confirmBtn = doc.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'btn btn--primary';
  confirmBtn.setAttribute('data-dam-confirm', '');

  const cancelBtn = doc.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn cat-dl-cancel';
  cancelBtn.setAttribute('data-dam-cancel', '');
  cancelBtn.textContent = t('Cancel');

  const syncLabels = () => {
    heading.textContent = choices.length === 1
      ? tRaw('Send to {label}', { label: chosen.destination.label })
      : t('Send to DAM');
    disclosure.textContent = tRaw(
      'This file will leave your device and be sent to {label} through your organisation. Destination access and approval rules apply.',
      { label: chosen.destination.label },
    );
    confirmBtn.textContent = tRaw('Send to {label}', { label: chosen.destination.label });
  };
  syncLabels();

  const bodyNodes: HTMLElement[] = [heading, fileInfo];
  let picker: HTMLSelectElement | null = null;
  if (choices.length > 1) {
    const field = doc.createElement('label');
    field.className = 'cat-shared-field';
    const caption = doc.createElement('span');
    caption.textContent = t('Destination');
    picker = doc.createElement('select');
    picker.className = 'field-input';
    picker.setAttribute('data-dam-select', '');
    for (const entry of choices) {
      const opt = doc.createElement('option');
      opt.value = entry.destination.id;
      opt.textContent = entry.destination.label;
      picker.append(opt);
    }
    picker.addEventListener('change', () => {
      chosen = choices.find((c) => c.destination.id === picker!.value) ?? chosen;
      syncLabels();
    });
    field.append(caption, picker);
    bodyNodes.push(field);
  }

  const actions = doc.createElement('div');
  actions.className = 'cat-dl-actions';
  actions.append(cancelBtn, confirmBtn);
  bodyNodes.push(disclosure, status, actions);
  dlg.replaceChildren(...bodyNodes);

  cancelBtn.addEventListener('click', () => cat.downloads.closeDownloadDialog());
  confirmBtn.addEventListener('click', async () => {
    if (confirmBtn.disabled) return;
    const activeTarget = findOrgDeliveryTarget(chosen.destination.id);
    if (!activeTarget?.target.available()) {
      const msg = t('You no longer have permission to send files to this destination.');
      status.setAttribute('role', 'alert');
      status.textContent = msg;
      announce(msg, { assertive: true });
      return;
    }
    confirmBtn.disabled = true;
    confirmBtn.setAttribute('aria-busy', 'true');
    if (picker) picker.disabled = true;
    status.setAttribute('role', 'status');
    status.textContent = tRaw('Sending to {label}…', { label: activeTarget.destination.label });
    if (dropTargetEl?.isConnected) setPlayState(dropTargetEl, 'busy', { label: status.textContent });
    try {
      const out = await deliverAssetToTarget(cat, ref, activeTarget);
      if (cat.dlDialog !== dlg) return;
      renderStatusReceipt(status, out);
      confirmBtn.hidden = true;
      cancelBtn.textContent = t('Close');
      cancelBtn.focus();
      announce(out.label);
      if (dropTargetEl?.isConnected) flashPlayState(dropTargetEl, 'committed', { label: out.label });
      playHaptic('commit');
    } catch (err) {
      if (cat.dlDialog !== dlg) return;
      const raw = err instanceof Error ? err.message.trim() : '';
      const msg = raw && raw.length <= 160 ? raw : t('Delivery failed. Try again.');
      status.setAttribute('role', 'alert');
      status.textContent = msg;
      announce(msg, { assertive: true });
      if (dropTargetEl?.isConnected) flashPlayState(dropTargetEl, 'returned', { label: msg });
      playHaptic('deny');
      confirmBtn.disabled = false;
      confirmBtn.removeAttribute('aria-busy');
      if (picker) picker.disabled = false;
    }
  });
}

function sourceNodeProviderId(nodeId: string | undefined): string | null {
  if (!nodeId) return null;
  try {
    const parsed: unknown = JSON.parse(nodeId);
    if (Array.isArray(parsed) && parsed.length === 1 && typeof parsed[0] === 'string') return parsed[0];
  } catch { /* built-in source ids are plain strings, not provider arrays */ }
  return null;
}

/** Annotate matching connected providers in the Sources rail as drop targets for permitted DAMs. */
export function enhanceSourcesRail(cat: CatCtx, root: HTMLElement): void {
  const targets = permittedDamTargets();
  if (!targets.length) return;
  const matchedIds = new Set<string>();
  for (const item of root.querySelectorAll<HTMLElement>('[role="treeitem"][data-source-node]')) {
    const providerId = sourceNodeProviderId(item.dataset.sourceNode);
    if (!providerId) continue;
    const status = cat.sourceStatuses.find((s) => s.id === providerId);
    const label = status?.label ?? item.querySelector('.asset-source-row span')?.textContent?.trim() ?? providerId;
    const match = matchSourceNodeToDamTarget(providerId, label, targets);
    if (!match) continue;
    matchedIds.add(match.destination.id);
    item.dataset.damDropTarget = match.destination.id;
    item.dataset.damDropLabel = match.destination.label;
    item.classList.add('is-dam-drop-target');
  }
  const extra = targets.filter((entry) => !matchedIds.has(entry.destination.id));
  if (!extra.length) return;
  const doc = root.ownerDocument;
  const box = doc.createElement('div');
  box.className = 'asset-source-destinations';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', t('Send to'));
  const heading = doc.createElement('p');
  heading.className = 'asset-source-dest-head';
  heading.textContent = t('Send to');
  box.append(heading);
  for (const entry of extra) {
    const pill = doc.createElement('div');
    pill.className = 'asset-source-dest-pill is-dam-drop-target';
    pill.dataset.damDropTarget = entry.destination.id;
    pill.dataset.damDropLabel = entry.destination.label;
    pill.textContent = entry.destination.label;
    box.append(pill);
  }
  root.append(box);
}

function mountDragDropTray(cat: CatCtx): HTMLElement | null {
  const targets = permittedDamTargets();
  if (!targets.length) return null;
  const railVisible = !cat.viewEl.querySelector<HTMLElement>('.asset-sources')?.hidden;
  const railIds = new Set(
    railVisible
      ? [...cat.viewEl.querySelectorAll<HTMLElement>('.asset-sources [data-dam-drop-target]')]
        .map((el) => el.dataset.damDropTarget ?? '')
      : [],
  );
  const needTray = targets.some((entry) => !railIds.has(entry.destination.id));
  if (!needTray) return null;
  const host = cat.viewEl.querySelector<HTMLElement>('.cat-group--uploads .cat-group-body')
    ?? cat.viewEl.querySelector<HTMLElement>('.catalog-body');
  if (!host) return null;
  const doc = cat.viewEl.ownerDocument;
  const tray = doc.createElement('div');
  tray.className = 'cat-dam-drop-tray';
  tray.setAttribute('data-dam-drop-tray', '');
  tray.setAttribute('role', 'region');
  tray.setAttribute('aria-label', t('Drop to send to a connected destination'));
  const caption = doc.createElement('span');
  caption.className = 'cat-dam-drop-tray-label';
  caption.textContent = t('Drop to send to:');
  tray.append(caption);
  for (const entry of targets) {
    const pill = doc.createElement('div');
    pill.className = 'cat-dam-drop-pill is-dam-drop-target';
    pill.dataset.damDropTarget = entry.destination.id;
    pill.dataset.damDropLabel = entry.destination.label;
    pill.textContent = entry.destination.label;
    tray.append(pill);
  }
  host.prepend(tray);
  return tray;
}

/** Wire drag-and-drop from user asset tiles onto permitted DAM targets. Returns a teardown function. */
export function wireDragDrop(cat: CatCtx): () => void {
  let carryingTile: HTMLElement | null = null;
  let litTarget: HTMLElement | null = null;
  let tray: HTMLElement | null = null;

  const clearLit = () => {
    if (!litTarget) return;
    litTarget.classList.remove('is-drop');
    clearPlayState(litTarget);
    litTarget = null;
    setActiveBrowseDragVerb(null);
  };

  const clearCarry = () => {
    clearLit();
    if (carryingTile) {
      clearPlayState(carryingTile);
      carryingTile = null;
    }
    tray?.remove();
    tray = null;
  };

  const onDragStart = (event: DragEvent) => {
    const tile = (event.target as HTMLElement | null)?.closest?.<HTMLElement>('.cat-tile[data-id]');
    if (!tile || !permittedDamTargets().length) return;
    const ref = tile.dataset.id ? cat.assetById.get(tile.dataset.id) : undefined;
    if (!isSendableUserAsset(ref)) return;
    carryingTile = tile;
    const name = String(ref.meta?.name ?? ref.id);
    setPlayState(tile, 'carrying', { label: tRaw('Carrying {name}', { name }) });
    tray?.remove();
    tray = mountDragDropTray(cat);
  };

  const onDragOver = (event: DragEvent) => {
    if (!event.dataTransfer?.types.includes(ASSET_DRAG_TYPE)) return;
    const targetEl = (event.target as Element | null)?.closest<HTMLElement>('[data-dam-drop-target]');
    if (!targetEl) { clearLit(); return; }
    const destId = targetEl.dataset.damDropTarget ?? '';
    const entry = findOrgDeliveryTarget(destId);
    if (!entry?.target.available()) { clearLit(); return; }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    if (litTarget !== targetEl) {
      clearLit();
      litTarget = targetEl;
      targetEl.classList.add('is-drop');
      const verb = tRaw('Send to {label}', { label: entry.destination.label });
      setPlayState(targetEl, 'valid-target', { label: verb });
      setActiveBrowseDragVerb(verb);
      playHaptic('target');
    }
  };

  const onDragLeave = (event: DragEvent) => {
    if (!litTarget) return;
    const related = event.relatedTarget as Node | null;
    if (related && litTarget.contains(related)) return;
    clearLit();
  };

  const onDrop = (event: DragEvent) => {
    if (!event.dataTransfer?.types.includes(ASSET_DRAG_TYPE)) return;
    const targetEl = (event.target as Element | null)?.closest<HTMLElement>('[data-dam-drop-target]');
    if (!targetEl) return;
    event.preventDefault();
    event.stopPropagation();
    const destId = targetEl.dataset.damDropTarget ?? '';
    const ids = draggedAssetIds(event.dataTransfer);
    const ref = ids[0] ? cat.assetById.get(ids[0]) : undefined;
    const keptTarget = targetEl.closest('.asset-sources') ? targetEl : null;
    clearCarry();
    if (!isSendableUserAsset(ref)) {
      reportRefusal(t('Only your uploads and shared project files can be sent to a connected destination.'), keptTarget);
      return;
    }
    const entry = findOrgDeliveryTarget(destId);
    if (!entry?.target.available()) {
      reportRefusal(t('You do not have permission to send files to this destination.'), keptTarget);
      return;
    }
    const format = assetFormatOf(ref);
    if (!orgDestinationAcceptsFormat(entry.destination, format)) {
      reportRefusal(incompatibleFormatMessage(entry, format), keptTarget);
      return;
    }
    acceptActiveBrowseDrop(keptTarget);
    openConfirmDialog(cat, ref, entry.destination.id, keptTarget);
  };

  cat.viewEl.addEventListener('dragstart', onDragStart);
  cat.viewEl.addEventListener('dragover', onDragOver, true);
  cat.viewEl.addEventListener('dragleave', onDragLeave, true);
  cat.viewEl.addEventListener('drop', onDrop, true);
  cat.viewEl.addEventListener('dragend', clearCarry);
  return () => {
    cat.viewEl.removeEventListener('dragstart', onDragStart);
    cat.viewEl.removeEventListener('dragover', onDragOver, true);
    cat.viewEl.removeEventListener('dragleave', onDragLeave, true);
    cat.viewEl.removeEventListener('drop', onDrop, true);
    cat.viewEl.removeEventListener('dragend', clearCarry);
    clearCarry();
  };
}

export function damSendOps(cat: CatCtx): DamSendOps {
  return {
    openConfirmDialog: (ref, destinationId, dropTargetEl) => openConfirmDialog(cat, ref, destinationId, dropTargetEl),
    enhanceSourcesRail: (root) => enhanceSourcesRail(cat, root),
    wireDragDrop: () => wireDragDrop(cat),
  };
}
