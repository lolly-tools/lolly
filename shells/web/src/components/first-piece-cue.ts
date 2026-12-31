// SPDX-License-Identifier: MPL-2.0
/**
 * Scoped first-piece contextual cue mounted inside Design for the starter poster
 * (Plan 423). Shows a device-appropriate headline edit cue, one relevant colour
 * adjustment with Undo, and Download. After a confirmed successful export, offers
 * one optional "Make another" action. Dismisses permanently per cue and reappears
 * when the user chooses "Show controls" from the help menu.
 *
 * Updates text, visibility and aria-pressed attributes in place rather than
 * rebuilding innerHTML so keyboard focus never drops across modality switches,
 * colour selection, Undo, or export completion.
 */
import './first-piece-cue.css';
import { t } from '../i18n.ts';
import {
  detectInputMode,
  dismissCue,
  headlineEditCueText,
  isCueDismissed,
  onCueStateChange,
  type CueInputMode,
} from '../lib/contextual-cues.ts';
import { STARTER_ACCENT_SWATCHES } from '../lib/starter-poster-fixture.ts';

export const FIRST_PIECE_CUE_ID = 'starter-headline';

export interface ExportDeliveredDetail {
  ok?: boolean;
  state?: string;
  cancelled?: boolean;
}

export interface FirstPieceCueOptions {
  /** Editor stage with the measured tab, tool rail and selection bar insets. */
  root: HTMLElement;
  /** Element that dispatches `lolly:export-delivered` (typically actionsEl or viewEl). */
  eventsEl?: HTMLElement | null;
  /** Optional explicit input mode override (for tests or keyboard transitions). */
  inputMode?: CueInputMode;
  /** Apply one relevant visual adjustment (poster accent colour) to the live canvas. */
  onAdjustColour: (hex: string) => void;
  /** Undo the last canvas change when the user clicks Undo on the cue. */
  onUndo?: () => void;
  /** Trigger the tool's primary Download/export flow. */
  onDownload: () => void;
  /** Optional action offered once after a confirmed successful download/export. */
  onMakeAnother: () => void;
}

export interface FirstPieceCueHandle {
  el: HTMLElement;
  /** Record that an export/download succeeded (`saved` = confirmed write, `requested` = download started). */
  markExported: (state?: 'saved' | 'requested') => void;
  /** Switch the displayed input modality cue (touch, pointer, or keyboard). */
  setInputMode: (mode: CueInputMode) => void;
  /** Remove the cue element and all listeners. */
  destroy: () => void;
}

export function mountFirstPieceCue(opts: FirstPieceCueOptions): FirstPieceCueHandle {
  const doc = opts.root.ownerDocument ?? document;
  const el = doc.createElement('aside');
  el.className = 'first-piece-cue';
  el.dataset.firstPieceCue = FIRST_PIECE_CUE_ID;
  el.dataset.exportHide = '';
  el.dataset.liveHide = '';
  el.dataset.canvasKeys = 'off';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', t('Starter poster controls'));

  const textEl = doc.createElement('p');
  textEl.className = 'first-piece-cue-text';
  textEl.dataset.firstPieceText = '';

  const swatchesEl = doc.createElement('div');
  swatchesEl.className = 'first-piece-cue-swatches';
  swatchesEl.setAttribute('role', 'group');
  swatchesEl.setAttribute('aria-label', t('Poster colour'));

  const swatchButtons: HTMLButtonElement[] = STARTER_ACCENT_SWATCHES.map((s) => {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'first-piece-cue-swatch';
    btn.dataset.firstPieceColour = s.hex;
    btn.style.setProperty('--fpc-swatch', s.hex);
    const label = t(s.label);
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.setAttribute('aria-pressed', 'false');
    swatchesEl.appendChild(btn);
    return btn;
  });

  const actionsEl = doc.createElement('div');
  actionsEl.className = 'first-piece-cue-actions';

  const undoBtn = doc.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'btn btn--ghost btn--sm';
  undoBtn.dataset.firstPieceUndo = '';
  undoBtn.textContent = t('Undo');
  undoBtn.hidden = true;

  const downloadBtn = doc.createElement('button');
  downloadBtn.type = 'button';
  downloadBtn.className = 'btn btn--primary btn--sm';
  downloadBtn.dataset.firstPieceDownload = '';
  downloadBtn.textContent = t('Download');

  const makeAnotherBtn = doc.createElement('button');
  makeAnotherBtn.type = 'button';
  makeAnotherBtn.className = 'btn btn--ghost btn--sm';
  makeAnotherBtn.dataset.firstPieceMakeAnother = '';
  makeAnotherBtn.textContent = t('Make another');
  makeAnotherBtn.hidden = true;

  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'first-piece-cue-close';
  closeBtn.dataset.firstPieceDismiss = '';
  closeBtn.setAttribute('aria-label', t('Dismiss starter cue'));
  closeBtn.title = t('Dismiss');
  const closeSvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  closeSvg.setAttribute('width', '16');
  closeSvg.setAttribute('height', '16');
  closeSvg.setAttribute('viewBox', '0 0 24 24');
  closeSvg.setAttribute('fill', 'none');
  closeSvg.setAttribute('stroke', 'currentColor');
  closeSvg.setAttribute('stroke-width', '2');
  closeSvg.setAttribute('stroke-linecap', 'round');
  closeSvg.setAttribute('aria-hidden', 'true');
  const closePath = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
  closePath.setAttribute('d', 'M18 6L6 18M6 6l12 12');
  closeSvg.appendChild(closePath);
  closeBtn.appendChild(closeSvg);

  const header = doc.createElement('div');
  header.className = 'first-piece-cue-heading';
  header.append(textEl, closeBtn);
  actionsEl.append(undoBtn, downloadBtn, makeAnotherBtn);
  el.append(header, swatchesEl, actionsEl);

  let mode: CueInputMode = opts.inputMode ?? detectInputMode();
  let pickedHex: string | null = null;
  let deliveryState: 'idle' | 'requested' | 'saved' = 'idle';
  let destroyed = false;

  const sync = (): void => {
    if (destroyed) return;
    const dismissed = isCueDismissed(FIRST_PIECE_CUE_ID);
    el.hidden = dismissed;
    const placed = opts.eventsEl?.dispatchEvent(new CustomEvent('lolly:make-another', {
      detail: !dismissed && deliveryState !== 'idle' ? el : null, cancelable: true,
    })) === false;
    if (dismissed) return;

    textEl.textContent = deliveryState === 'saved'
      ? t('Saved.')
      : deliveryState === 'requested'
        ? t('Download started.')
        : headlineEditCueText(mode);

    const activeLower = pickedHex?.toLowerCase() ?? '';
    for (const btn of swatchButtons) {
      const match = (btn.dataset.firstPieceColour ?? '').toLowerCase() === activeLower && activeLower !== '';
      btn.setAttribute('aria-pressed', String(match));
    }

    const showUndo = Boolean(pickedHex && opts.onUndo);
    if (!showUndo && doc.activeElement === undoBtn) {
      (swatchButtons[0] ?? downloadBtn).focus({ preventScroll: true });
    }
    undoBtn.hidden = !showUndo;
    makeAnotherBtn.hidden = placed || deliveryState === 'idle';
  };

  const onClick = (ev: Event): void => {
    const target = ev.target instanceof Element ? ev.target : null;
    if (!target) return;
    const swatch = target.closest<HTMLElement>('[data-first-piece-colour]');
    if (swatch?.dataset.firstPieceColour) {
      const hex = swatch.dataset.firstPieceColour;
      pickedHex = hex;
      opts.onAdjustColour(hex);
      sync();
      return;
    }
    if (target.closest('[data-first-piece-undo]')) {
      pickedHex = null;
      opts.onUndo?.();
      sync();
      return;
    }
    if (target.closest('[data-first-piece-download]')) {
      opts.onDownload();
      return;
    }
    if (target.closest('[data-first-piece-make-another]')) {
      opts.onMakeAnother();
      return;
    }
    if (target.closest('[data-first-piece-dismiss]')) {
      dismissCue(FIRST_PIECE_CUE_ID);
      sync();
    }
  };

  const onExportDelivered = (ev: Event): void => {
    const detail = (ev as CustomEvent<ExportDeliveredDetail | undefined>).detail;
    if (!detail || typeof detail !== 'object') return;
    if (detail.ok === true && detail.cancelled !== true && detail.state === 'saved') {
      deliveryState = 'saved';
      sync();
      return;
    }
    if (detail.ok === true && detail.cancelled !== true && detail.state === 'requested') {
      deliveryState = 'requested';
      sync();
      return;
    }
    if (detail.ok === false || detail.cancelled === true || detail.state === 'failed') {
      deliveryState = 'idle';
      sync();
    }
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (opts.inputMode) return;
    if (ev.key === 'Tab' && mode !== 'keyboard') {
      mode = 'keyboard';
      sync();
    }
  };

  const onPointerDown = (ev: PointerEvent): void => {
    if (opts.inputMode) return;
    const next: CueInputMode = ev.pointerType === 'touch' || ev.pointerType === 'pen' ? 'touch' : 'pointer';
    if (next !== mode) {
      mode = next;
      sync();
    }
  };

  el.addEventListener('click', onClick);
  opts.eventsEl?.addEventListener('lolly:export-delivered', onExportDelivered);
  doc.addEventListener('keydown', onKeyDown, true);
  doc.addEventListener('pointerdown', onPointerDown, true);
  const offCues = onCueStateChange(() => { sync(); });

  sync();
  opts.root.appendChild(el);

  return {
    el,
    markExported(state: 'saved' | 'requested' = 'saved') {
      deliveryState = state;
      sync();
    },
    setInputMode(next: CueInputMode) {
      mode = next;
      sync();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      offCues();
      el.removeEventListener('click', onClick);
      opts.eventsEl?.removeEventListener('lolly:export-delivered', onExportDelivered);
      doc.removeEventListener('keydown', onKeyDown, true);
      doc.removeEventListener('pointerdown', onPointerDown, true);
      el.remove();
    },
  };
}
