// SPDX-License-Identifier: MPL-2.0
/**
 * Scoped first-piece contextual cue mounted inside Design for the starter poster
 * (Plan 423). Shows a device-appropriate headline edit cue, one relevant colour
 * adjustment with Undo, and Download. After a successful export, offers one
 * optional "Make another" action. Dismisses permanently per cue and reappears
 * when the user chooses "Show controls" from the help menu.
 */
import './first-piece-cue.css';
import { t } from '../i18n.ts';
import { icon } from '../lib/icons.ts';
import { escape as escapeHtml } from '../utils.ts';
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

export interface FirstPieceCueOptions {
  /** Root element to attach the cue strip into (the tool view container). */
  root: HTMLElement;
  /** Element that dispatches `lolly:export-complete` (typically actionsEl or viewEl). */
  eventsEl?: HTMLElement | null;
  /** Optional explicit input mode override (for tests or keyboard transitions). */
  inputMode?: CueInputMode;
  /** Apply one relevant visual adjustment (poster accent colour) to the live canvas. */
  onAdjustColour: (hex: string) => void;
  /** Undo the last canvas change when the user clicks Undo on the cue. */
  onUndo?: () => void;
  /** Trigger the tool's primary Download/export flow. */
  onDownload: () => void;
  /** Optional action offered once after a successful download/export. */
  onMakeAnother: () => void;
}

export interface FirstPieceCueHandle {
  el: HTMLElement;
  /** Record that an export/download succeeded so the optional Make another action appears. */
  markExported: () => void;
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
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', t('Starter poster controls'));

  let mode: CueInputMode = opts.inputMode ?? detectInputMode();
  let pickedHex: string | null = null;
  let exported = false;
  let destroyed = false;

  const paint = (): void => {
    if (destroyed) return;
    const dismissed = isCueDismissed(FIRST_PIECE_CUE_ID);
    el.hidden = dismissed;
    if (dismissed) return;

    const cueLine = exported
      ? t('Your poster is ready.')
      : headlineEditCueText(mode);
    const swatches = STARTER_ACCENT_SWATCHES.map((s) => {
      const active = pickedHex?.toLowerCase() === s.hex.toLowerCase();
      return `<button type="button" class="first-piece-cue-swatch" data-first-piece-colour="${escapeHtml(s.hex)}" style="--fpc-swatch:${escapeHtml(s.hex)}" aria-label="${escapeHtml(t(s.label))}" title="${escapeHtml(t(s.label))}" aria-pressed="${active}"></button>`;
    }).join('');
    const undoBtn = pickedHex && opts.onUndo
      ? `<button type="button" class="btn btn--ghost btn--sm" data-first-piece-undo>${escapeHtml(t('Undo'))}</button>`
      : '';
    const makeAnotherBtn = exported
      ? `<button type="button" class="btn btn--ghost btn--sm" data-first-piece-make-another>${escapeHtml(t('Make another'))}</button>`
      : '';

    el.innerHTML = `
      <p class="first-piece-cue-text" data-first-piece-text>${escapeHtml(cueLine)}</p>
      <div class="first-piece-cue-swatches" role="group" aria-label="${escapeHtml(t('Poster colour'))}">
        ${swatches}
      </div>
      <div class="first-piece-cue-actions">
        ${undoBtn}
        <button type="button" class="btn btn--primary btn--sm" data-first-piece-download>${escapeHtml(t('Download'))}</button>
        ${makeAnotherBtn}
        <button type="button" class="first-piece-cue-close" data-first-piece-dismiss aria-label="${escapeHtml(t('Dismiss starter cue'))}" title="${escapeHtml(t('Dismiss'))}">${icon('close', { size: 16 })}</button>
      </div>`;
  };

  const onClick = (ev: Event): void => {
    const target = ev.target instanceof Element ? ev.target : null;
    if (!target) return;
    const swatch = target.closest<HTMLElement>('[data-first-piece-colour]');
    if (swatch?.dataset.firstPieceColour) {
      const hex = swatch.dataset.firstPieceColour;
      pickedHex = hex;
      opts.onAdjustColour(hex);
      paint();
      return;
    }
    if (target.closest('[data-first-piece-undo]')) {
      pickedHex = null;
      opts.onUndo?.();
      paint();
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
      paint();
    }
  };

  const onExportComplete = (ev: Event): void => {
    const detail = (ev as CustomEvent<unknown>).detail;
    // Both explicit downloads/exports (undefined) and saves count as a completed output,
    // though download is the primary starter goal.
    if (detail === 'save') return;
    exported = true;
    paint();
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (opts.inputMode) return;
    if (ev.key === 'Tab' && mode !== 'keyboard') {
      mode = 'keyboard';
      paint();
    }
  };

  const onPointerDown = (ev: PointerEvent): void => {
    if (opts.inputMode) return;
    const next: CueInputMode = ev.pointerType === 'touch' || ev.pointerType === 'pen' ? 'touch' : 'pointer';
    if (next !== mode) {
      mode = next;
      paint();
    }
  };

  el.addEventListener('click', onClick);
  opts.eventsEl?.addEventListener('lolly:export-complete', onExportComplete);
  doc.addEventListener('keydown', onKeyDown, true);
  doc.addEventListener('pointerdown', onPointerDown, true);
  const offCues = onCueStateChange(() => { paint(); });

  paint();
  opts.root.appendChild(el);

  return {
    el,
    markExported() {
      exported = true;
      paint();
    },
    setInputMode(next: CueInputMode) {
      mode = next;
      paint();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      offCues();
      el.removeEventListener('click', onClick);
      opts.eventsEl?.removeEventListener('lolly:export-complete', onExportComplete);
      doc.removeEventListener('keydown', onKeyDown, true);
      doc.removeEventListener('pointerdown', onPointerDown, true);
      el.remove();
    },
  };
}
