// SPDX-License-Identifier: MPL-2.0
/**
 * Assets view: mobile ordering rules and permission-gated Send-to-DAM workflow.
 *
 * Keeps mobile uploads-first ordering, verified asset origin and capability
 * checks, right-click/keyboard menu entries, drag-and-drop onto permitted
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
import { getInstanceBase } from '../../lib/instance.ts';
import { draggedAssetIds } from '../../lib/projects-tab-drop.ts';
import { getSessionSource } from '../../lib/session-source.ts';
import { clearPlayState, flashPlayState, getPlayState, playHaptic, setPlayState } from '../../lib/shell-play.ts';
import { showUndoToast } from '../../lib/undo-toast.ts';
import {
  findOrgDeliveryTarget,
  listOrgDeliveryTargets,
  orgDeliveryProjectionEpoch,
  orgDestinationAcceptsFormat,
  type ActiveOrgDeliveryTarget,
} from '../../org/delivery-targets.ts';
import { escape as escapeText, safeHref } from '../../utils.ts';
import type { CatCtx, DamSendOps } from './context.ts';
import { downloadName } from './shared.ts';

export const MOBILE_ASSETS_MAX_WIDTH = 768;
export const DAM_SEND_ACTION_PREFIX = 'send-dam:';
const ASSET_DRAG_TYPE = 'text/lolly-asset';
const SHA256_RE = /^[a-f0-9]{64}$/;
let confirmSeq = 0;

/** Verified origin classification for Assets Send-to-DAM eligibility. */
export type ClassifiedDamAsset =
  | { kind: 'project-original'; ref: AssetRef; format: string; projectId: string; fileId: string; checksum: string }
  | { kind: 'user-upload'; ref: AssetRef; format: string }
  | { kind: 'none' };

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

/** Normalised lowercase file format for an asset. */
export function assetFormatOf(ref: AssetRef): string {
  return String(ref.format || ref.original?.format || '').trim().toLowerCase();
}

/** Classify an asset by its verified origin so library and federated DAM assets never gain send authority. */
export function classifyDamAsset(ref: AssetRef | undefined): ClassifiedDamAsset {
  if (!ref) return { kind: 'none' };
  const format = assetFormatOf(ref);
  if (!format) return { kind: 'none' };
  if (ref.source === 'remote' && !ref.meta?.provider) {
    const projectId = typeof ref.meta?.projectId === 'string' ? ref.meta.projectId : '';
    const fileId = typeof ref.meta?.projectFileId === 'string' ? ref.meta.projectFileId : '';
    const checksum = typeof ref.meta?.projectChecksum === 'string' ? ref.meta.projectChecksum : '';
    if (getSessionSource() && projectId && fileId && SHA256_RE.test(checksum)) {
      return { kind: 'project-original', ref, format, projectId, fileId, checksum };
    }
    return { kind: 'none' };
  }
  if (ref.source === 'user' && ref.id.startsWith('user/') && !ref.meta?.projectFileId && !ref.meta?.provider) {
    return { kind: 'user-upload', ref, format };
  }
  return { kind: 'none' };
}

/** True when an asset has a verified sendable origin (user upload or shared project original). */
export function isSendableUserAsset(ref: AssetRef | undefined): ref is AssetRef {
  return classifyDamAsset(ref).kind !== 'none';
}

/** Permitted organisation delivery targets currently available to the signed-in user. */
export function permittedDamTargets(): readonly ActiveOrgDeliveryTarget[] {
  return listOrgDeliveryTargets().filter((entry) => entry.target.available());
}

/** Whether a permitted organisation destination supports the classified asset's origin, capability, and format. */
export function targetAcceptsClassifiedAsset(
  entry: ActiveOrgDeliveryTarget,
  classified: ClassifiedDamAsset,
): boolean {
  if (classified.kind === 'none' || !entry.target.available()) return false;
  if (!orgDestinationAcceptsFormat(entry.destination, classified.format)) return false;
  if (classified.kind === 'project-original') {
    return entry.destination.projectFiles === true
      && typeof entry.target.sendProjectFile === 'function'
      && Boolean(entry.target.sources?.includes('asset'));
  }
  return !entry.target.sources || entry.target.sources.includes('export');
}

/** Permitted organisation delivery targets compatible with this asset's verified origin, capability, and format. */
export function compatibleDamTargetsForAsset(ref: AssetRef | undefined): readonly ActiveOrgDeliveryTarget[] {
  const classified = classifyDamAsset(ref);
  if (classified.kind === 'none') return [];
  return permittedDamTargets().filter((entry) => targetAcceptsClassifiedAsset(entry, classified));
}

/** Match a catalog source node in the Sources rail to all matching permitted organisation delivery targets. */
export function matchSourceNodeToDamTargets(
  sourceId: string,
  sourceLabel: string,
  targets: readonly ActiveOrgDeliveryTarget[] = permittedDamTargets(),
): readonly ActiveOrgDeliveryTarget[] {
  const idLower = sourceId.trim().toLowerCase();
  const labelLower = sourceLabel.trim().toLowerCase();
  if (!idLower && !labelLower) return [];
  const exact = targets.filter((entry) => entry.destination.id.toLowerCase() === idLower);
  if (exact.length === 1) return exact;
  return targets.filter((entry) =>
    entry.destination.id.toLowerCase() === idLower
    || entry.destination.kind.toLowerCase() === idLower
    || (labelLower.length > 0 && entry.destination.label.trim().toLowerCase() === labelLower));
}

/** Match a catalog source node when the mapping to a single permitted destination is unambiguous. */
export function matchSourceNodeToDamTarget(
  sourceId: string,
  sourceLabel: string,
  targets: readonly ActiveOrgDeliveryTarget[] = permittedDamTargets(),
): ActiveOrgDeliveryTarget | null {
  const matches = matchSourceNodeToDamTargets(sourceId, sourceLabel, targets);
  return matches.length === 1 ? matches[0]! : null;
}

/** Right-click / keyboard tile context menu item for permitted DAM targets. Empty when unpermitted or incompatible. */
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

function refusalReasonForTarget(entry: ActiveOrgDeliveryTarget, classified: ClassifiedDamAsset): string {
  if (classified.kind === 'none') {
    return t('Only signed Lolly uploads and shared project originals can be sent to a connected destination.');
  }
  if (!orgDestinationAcceptsFormat(entry.destination, classified.format)) {
    return incompatibleFormatMessage(entry, classified.format);
  }
  if (classified.kind === 'project-original' && (!entry.destination.projectFiles || !entry.target.sendProjectFile)) {
    return tRaw('{label} does not accept shared project originals.', { label: entry.destination.label });
  }
  return tRaw('{label} cannot accept this item.', { label: entry.destination.label });
}

function reportRefusal(message: string, targetEl?: HTMLElement | null): void {
  rejectActiveBrowseDrop();
  if (targetEl?.isConnected) flashPlayState(targetEl, 'returned', { label: message });
  playHaptic('deny');
  announce(message, { assertive: true });
  showUndoToast({ message, actionLabel: t('Dismiss'), undo: () => {}, duration: 4000 });
}

interface SessionSnapshot {
  readonly epoch: number;
  readonly base: string;
  readonly sessionScope: string | null;
}

function captureSessionSnapshot(): SessionSnapshot {
  return {
    epoch: orgDeliveryProjectionEpoch(),
    base: getInstanceBase(),
    sessionScope: getSessionSource()?.scope ?? null,
  };
}

function sessionStillMatches(snapshot: SessionSnapshot, destinationId: string): ActiveOrgDeliveryTarget | null {
  if (orgDeliveryProjectionEpoch() !== snapshot.epoch) return null;
  if (getInstanceBase() !== snapshot.base) return null;
  if ((getSessionSource()?.scope ?? null) !== snapshot.sessionScope) return null;
  const active = findOrgDeliveryTarget(destinationId);
  return active?.target.available() ? active : null;
}

/** Verify that a user upload carries a valid Lolly C2PA export assertion on the exact bytes to be sent. */
async function prepareVerifiedSignedUpload(
  cat: CatCtx,
  ref: AssetRef,
): Promise<{ bytes: Uint8Array; mime: string } | { error: string }> {
  const blob = await cat.bulk.credentialedBytes(ref);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const { verifyC2pa } = await import('../../../../../engine/src/c2pa-verify.ts');
  const report = await verifyC2pa(bytes);
  if (!report.found || report.state !== 'valid' || !report.madeWithLolly || !report.environment) {
    return {
      error: t('Only signed Lolly exports can be sent directly from uploads. Export this item from a tool or copy it to a shared project first.'),
    };
  }
  return { bytes, mime: blob.type || 'application/octet-stream' };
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

function resolveDialogChoices(
  classified: ClassifiedDamAsset,
  destinationIds?: readonly string[],
): { choices: readonly ActiveOrgDeliveryTarget[]; error?: string } {
  if (classified.kind === 'none') {
    return { choices: [], error: t('Only signed Lolly uploads and shared project originals can be sent to a connected destination.') };
  }
  if (destinationIds?.length) {
    const resolved = destinationIds.map((id) => findOrgDeliveryTarget(id)).filter((e): e is ActiveOrgDeliveryTarget => Boolean(e?.target.available()));
    if (!resolved.length) return { choices: [], error: t('You do not have permission to send files to this destination.') };
    const compatible = resolved.filter((entry) => targetAcceptsClassifiedAsset(entry, classified));
    if (!compatible.length) return { choices: [], error: refusalReasonForTarget(resolved[0]!, classified) };
    return { choices: compatible };
  }
  const choices = permittedDamTargets().filter((entry) => targetAcceptsClassifiedAsset(entry, classified));
  if (!choices.length) {
    return {
      choices: [],
      error: classified.kind === 'project-original'
        ? t('No permitted connected destination accepts shared project originals in this format.')
        : t('No permitted connected destination accepts this file format.'),
    };
  }
  return { choices };
}

/** Open the explicit confirmation dialog before sending a verified asset to a permitted DAM target. */
export function openConfirmDialog(
  cat: CatCtx,
  ref: AssetRef,
  destinationId?: string | readonly string[],
  dropTargetEl?: HTMLElement | null,
): void {
  const classified = classifyDamAsset(ref);
  const idList = typeof destinationId === 'string' ? [destinationId] : destinationId;
  const { choices, error } = resolveDialogChoices(classified, idList);
  if (error || !choices.length || classified.kind === 'none') {
    reportRefusal(error ?? t('No permitted connected destination accepts this item.'), dropTargetEl);
    return;
  }

  const snapshot = captureSessionSnapshot();
  let chosen = choices[0]!;
  let inFlight = false;
  let modalOpen = true;
  let verifiedUpload: { bytes: Uint8Array; mime: string } | null = null;
  const doc = cat.viewEl.ownerDocument;
  const seq = ++confirmSeq;
  const titleId = `cat-dam-confirm-title-${seq}`;
  const descId = `cat-dam-confirm-desc-${seq}`;
  const assetName = String(ref.meta?.name ?? ref.id);
  const sizeBytes = Number(ref.meta?.bytes ?? ref.meta?.size);
  const fileMetaParts = [
    assetName,
    classified.format.toUpperCase(),
    Number.isFinite(sizeBytes) && sizeBytes > 0 ? fmtBytes(sizeBytes) : '',
  ].filter(Boolean);

  const frag = doc.createDocumentFragment();
  const heading = doc.createElement('h2');
  heading.id = titleId;
  heading.className = 'cat-dl-title';
  const fileInfo = doc.createElement('p');
  fileInfo.className = 'cat-dam-file';
  fileInfo.textContent = fileMetaParts.join(' · ');

  const disclosure = doc.createElement('p');
  disclosure.id = descId;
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
    disclosure.textContent = classified.kind === 'project-original'
      ? tRaw(
        'The shared project original will be sent to {label} through your organisation. Destination access and approval rules apply.',
        { label: chosen.destination.label },
      )
      : tRaw(
        'This signed Lolly export will leave your device and be sent to {label} through your organisation. Destination access and approval rules apply.',
        { label: chosen.destination.label },
      );
    confirmBtn.textContent = tRaw('Send to {label}', { label: chosen.destination.label });
  };
  syncLabels();

  frag.append(heading, fileInfo);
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
    frag.append(field);
  }

  const actions = doc.createElement('div');
  actions.className = 'cat-dl-actions';
  actions.append(cancelBtn, confirmBtn);
  frag.append(disclosure, status, actions);

  // For user uploads, verify the Lolly C2PA export assertion locally before enabling delivery.
  if (classified.kind === 'user-upload') {
    confirmBtn.disabled = true;
    status.textContent = t('Checking Content Credential…');
  }

  cat.downloads.closeDownloadDialog();
  const modal = mountModal(frag, {
    className: 'cat-dl cat-dam-confirm',
    ariaLabelledBy: titleId,
    ariaDescribedBy: descId,
    initialFocus: (el) => el.querySelector<HTMLElement>('[data-dam-cancel]'),
    onClose: () => {
      modalOpen = false;
      if (cat.dlDialog === modal.el) { cat.dlDialog = null; cat.dlModal = null; }
    },
  });
  const dlg = modal.el;
  cat.dlDialog = dlg;
  cat.dlModal = modal;

  if (classified.kind === 'user-upload') {
    void prepareVerifiedSignedUpload(cat, ref).then((checked) => {
      if (!modalOpen || cat.dlDialog !== dlg) return;
      if ('error' in checked) {
        status.setAttribute('role', 'alert');
        status.textContent = checked.error;
        confirmBtn.disabled = true;
        announce(checked.error, { assertive: true });
        return;
      }
      verifiedUpload = checked;
      status.textContent = '';
      confirmBtn.disabled = false;
    }).catch(() => {
      if (!modalOpen || cat.dlDialog !== dlg) return;
      const msg = t('Could not verify this file’s Content Credential. Delivery is unavailable.');
      status.setAttribute('role', 'alert');
      status.textContent = msg;
      confirmBtn.disabled = true;
      announce(msg, { assertive: true });
    });
  }

  cancelBtn.addEventListener('click', () => cat.downloads.closeDownloadDialog());
  confirmBtn.addEventListener('click', async () => {
    if (confirmBtn.disabled || inFlight) return;
    const activeTarget = sessionStillMatches(snapshot, chosen.destination.id);
    if (!activeTarget || !targetAcceptsClassifiedAsset(activeTarget, classified)) {
      const msg = t('Your account or workspace permissions changed. Close and try again.');
      status.setAttribute('role', 'alert');
      status.textContent = msg;
      confirmBtn.disabled = true;
      announce(msg, { assertive: true });
      return;
    }
    inFlight = true;
    confirmBtn.disabled = true;
    confirmBtn.setAttribute('aria-busy', 'true');
    if (picker) picker.disabled = true;
    cancelBtn.textContent = t('Close');
    status.setAttribute('role', 'status');
    status.textContent = tRaw('Sending to {label}…', { label: activeTarget.destination.label });
    if (dropTargetEl?.isConnected) setPlayState(dropTargetEl, 'busy', { label: status.textContent });

    try {
      let out: { url?: string; label: string };
      if (classified.kind === 'project-original') {
        const rechecked = sessionStillMatches(snapshot, chosen.destination.id);
        if (!rechecked?.target.sendProjectFile) {
          throw new Error(t('Your account or workspace permissions changed. Close and try again.'));
        }
        out = await rechecked.target.sendProjectFile({
          projectId: classified.projectId,
          fileId: classified.fileId,
          checksum: classified.checksum,
          name: downloadName(ref, classified.format),
        });
      } else {
        const prepared = verifiedUpload ?? await prepareVerifiedSignedUpload(cat, ref);
        if ('error' in prepared) throw new Error(prepared.error);
        const rechecked = sessionStillMatches(snapshot, chosen.destination.id);
        if (!rechecked) throw new Error(t('Your account or workspace permissions changed. Close and try again.'));
        out = await rechecked.target.send({
          bytes: prepared.bytes,
          name: downloadName(ref, classified.format),
          format: classified.format,
          mime: prepared.mime,
        });
      }

      if (modalOpen && cat.dlDialog === dlg) {
        renderStatusReceipt(status, out);
        confirmBtn.hidden = true;
        cancelBtn.textContent = t('Close');
        cancelBtn.focus();
      } else {
        showUndoToast({ message: out.label, actionLabel: t('Dismiss'), undo: () => {}, duration: 6000 });
      }
      announce(out.label);
      if (dropTargetEl?.isConnected) flashPlayState(dropTargetEl, 'committed', { label: out.label });
      playHaptic('commit');
    } catch (err) {
      const raw = err instanceof Error ? err.message.trim() : '';
      const msg = raw && raw.length <= 160 ? raw : t('Delivery failed. Try again.');
      if (modalOpen && cat.dlDialog === dlg) {
        status.setAttribute('role', 'alert');
        status.textContent = msg;
        confirmBtn.disabled = false;
        confirmBtn.removeAttribute('aria-busy');
        if (picker) picker.disabled = false;
      } else {
        showUndoToast({ message: msg, actionLabel: t('Dismiss'), undo: () => {}, duration: 6000 });
      }
      announce(msg, { assertive: true });
      if (dropTargetEl?.isConnected) flashPlayState(dropTargetEl, 'returned', { label: msg });
      playHaptic('deny');
    } finally {
      inFlight = false;
      if (dropTargetEl?.isConnected && getPlayState(dropTargetEl) === 'busy') clearPlayState(dropTargetEl);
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

/** Annotate matching connected providers in the Sources rail as drop targets for permitted DAMs (idempotent). */
export function enhanceSourcesRail(cat: CatCtx, root: HTMLElement): void {
  root.querySelector('.asset-source-destinations')?.remove();
  const targets = permittedDamTargets();
  if (!targets.length) return;
  const matchedIds = new Set<string>();
  for (const item of root.querySelectorAll<HTMLElement>('[role="treeitem"][data-source-node]')) {
    const providerId = sourceNodeProviderId(item.dataset.sourceNode);
    if (!providerId) continue;
    const status = cat.sourceStatuses.find((s) => s.id === providerId);
    const label = status?.label ?? item.querySelector('.asset-source-row span')?.textContent?.trim() ?? providerId;
    const matches = matchSourceNodeToDamTargets(providerId, label, targets);
    if (!matches.length) continue;
    for (const m of matches) matchedIds.add(m.destination.id);
    if (matches.length === 1) {
      item.dataset.damDropTarget = matches[0]!.destination.id;
      item.dataset.damDropLabel = matches[0]!.destination.label;
      delete item.dataset.damDropTargets;
    } else {
      item.dataset.damDropTargets = matches.map((m) => m.destination.id).join(',');
      item.dataset.damDropLabel = label;
      delete item.dataset.damDropTarget;
    }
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

function resolveDropTargetElement(cat: CatCtx, el: Element | null): { targetEl: HTMLElement; destinationIds: string[]; label: string } | null {
  const direct = el?.closest<HTMLElement>('[data-dam-drop-target], [data-dam-drop-targets]');
  if (direct) {
    const single = direct.dataset.damDropTarget;
    const multi = direct.dataset.damDropTargets?.split(',').filter(Boolean) ?? [];
    const destinationIds = single ? [single] : multi;
    if (destinationIds.length) {
      return { targetEl: direct, destinationIds, label: direct.dataset.damDropLabel || destinationIds[0]! };
    }
  }
  const treeItem = el?.closest<HTMLElement>('[role="treeitem"][data-source-node]');
  if (!treeItem) return null;
  const providerId = sourceNodeProviderId(treeItem.dataset.sourceNode);
  if (!providerId) return null;
  const status = cat.sourceStatuses.find((s) => s.id === providerId);
  const label = status?.label ?? treeItem.querySelector('.asset-source-row span')?.textContent?.trim() ?? providerId;
  const matches = matchSourceNodeToDamTargets(providerId, label);
  if (!matches.length) return null;
  return {
    targetEl: treeItem,
    destinationIds: matches.map((m) => m.destination.id),
    label: matches.length === 1 ? matches[0]!.destination.label : label,
  };
}

function mountDragDropTray(cat: CatCtx, targets: readonly ActiveOrgDeliveryTarget[]): HTMLElement | null {
  if (!targets.length) return null;
  const railVisible = !cat.viewEl.querySelector<HTMLElement>('.asset-sources')?.hidden;
  const railIds = new Set<string>();
  if (railVisible) {
    for (const el of cat.viewEl.querySelectorAll<HTMLElement>('.asset-sources [data-dam-drop-target], .asset-sources [data-dam-drop-targets]')) {
      if (el.dataset.damDropTarget) railIds.add(el.dataset.damDropTarget);
      for (const id of el.dataset.damDropTargets?.split(',').filter(Boolean) ?? []) railIds.add(id);
    }
  }
  if (targets.every((entry) => railIds.has(entry.destination.id))) return null;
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

/** Wire drag-and-drop from verified user/project asset tiles onto permitted DAM targets. */
export function wireDragDrop(cat: CatCtx): () => void {
  let carryingTile: HTMLElement | null = null;
  let carriedRef: AssetRef | null = null;
  let carryingMultiple = false;
  let multiRefusalShown = false;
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
    carriedRef = null;
    carryingMultiple = false;
    multiRefusalShown = false;
    tray?.remove();
    tray = null;
  };

  const onDragStart = (event: DragEvent) => {
    const tile = (event.target as HTMLElement | null)?.closest?.<HTMLElement>('.cat-tile[data-id]');
    if (!tile) return;
    const id = tile.dataset.id ?? '';
    const ref = id ? cat.assetById.get(id) : undefined;
    carriedRef = ref ?? null;
    carryingMultiple = Boolean(cat.selected?.size > 1 && cat.selected.has(id));
    multiRefusalShown = false;
    if (carryingMultiple) return;
    const compatible = compatibleDamTargetsForAsset(ref);
    if (!compatible.length || !ref) return;
    carryingTile = tile;
    const name = String(ref.meta?.name ?? ref.id);
    setPlayState(tile, 'carrying', { label: tRaw('Carrying {name}', { name }) });
    tray?.remove();
    tray = mountDragDropTray(cat, compatible);
  };

  const onDragOver = (event: DragEvent) => {
    if (!event.dataTransfer?.types.includes(ASSET_DRAG_TYPE)) return;
    const resolved = resolveDropTargetElement(cat, event.target as Element | null);
    if (!resolved) { clearLit(); return; }
    const activeEntries = resolved.destinationIds
      .map((id) => findOrgDeliveryTarget(id))
      .filter((e): e is ActiveOrgDeliveryTarget => Boolean(e?.target.available()));
    if (!activeEntries.length) { clearLit(); return; }
    event.preventDefault();
    event.stopPropagation();

    const ids = draggedAssetIds(event.dataTransfer);
    if (carryingMultiple || ids.length > 1) {
      event.dataTransfer.dropEffect = 'none';
      clearLit();
      if (!multiRefusalShown) {
        multiRefusalShown = true;
        reportRefusal(t('Drop one item at a time to send to a DAM, or use Send on each item.'), resolved.targetEl);
      }
      return;
    }
    const ref = carriedRef ?? (ids.length === 1 ? cat.assetById.get(ids[0]!) : undefined);
    const classified = classifyDamAsset(ref);
    const compatible = activeEntries.some((entry) => targetAcceptsClassifiedAsset(entry, classified));
    if (!compatible) {
      event.dataTransfer.dropEffect = 'none';
      clearLit();
      return;
    }
    event.dataTransfer.dropEffect = 'copy';
    if (litTarget !== resolved.targetEl) {
      clearLit();
      litTarget = resolved.targetEl;
      resolved.targetEl.classList.add('is-drop');
      const verb = tRaw('Send to {label}', { label: resolved.label });
      setPlayState(resolved.targetEl, 'valid-target', { label: verb });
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
    const resolved = resolveDropTargetElement(cat, event.target as Element | null);
    if (!resolved) return;
    event.preventDefault();
    event.stopPropagation();
    const ids = draggedAssetIds(event.dataTransfer);
    const keptTarget = resolved.targetEl.closest('.asset-sources') ? resolved.targetEl : null;
    const alreadyRefused = multiRefusalShown;
    clearCarry();
    if (ids.length > 1) {
      if (!alreadyRefused) {
        reportRefusal(t('Drop one item at a time to send to a DAM, or use Send on each item.'), keptTarget);
      }
      return;
    }
    const ref = ids[0] ? cat.assetById.get(ids[0]) : undefined;
    const classified = classifyDamAsset(ref);
    const { choices, error } = resolveDialogChoices(classified, resolved.destinationIds);
    if (error || !choices.length || !ref) {
      reportRefusal(error ?? t('You do not have permission to send files to this destination.'), keptTarget);
      return;
    }
    acceptActiveBrowseDrop(keptTarget);
    openConfirmDialog(cat, ref, choices.map((c) => c.destination.id), keptTarget);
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
