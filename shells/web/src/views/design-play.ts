// SPDX-License-Identifier: MPL-2.0
/**
 * Design playful controls: migrates Design topbar controls and a compact stage
 * contextual strip onto the shared shell-play tokens, semantic states, and
 * learned hint dismissal without covering selection handles or fighting text
 * editing and canvas panning.
 */

import { t } from '../i18n.ts';
import {
  clearPlayState,
  flashPlayState,
  getPlayState,
  mountPlayStrip,
  playHaptic,
  setPlayState,
  type PlayStripAction,
  type PlayStripContent,
  type PlayStripHandle,
} from '../lib/shell-play.ts';
import { isTypingTarget } from '../lib/typing-target.ts';

export interface DesignPlayOpts {
  /** The positioned `.tool-stage` holding the canvas and top bar. */
  stageEl: HTMLElement;
  /** The `.design-topbar` toolbar element. */
  topbarEl: HTMLElement;
  /** Human-readable tool / document label. */
  toolName: string;
  /** Optional storage override for hint visibility persistence in tests. */
  storage?: Storage;
  zoom: {
    actual(): number;
    fitAll(): void;
    fitSelection?(): void;
    hasSelection?(): boolean;
  };
  history: {
    undo(): void;
    canUndo(): boolean;
  };
  exportSheet(): void;
  onSave?(): void;
}

export interface DesignPlayHandle {
  readonly strip: PlayStripHandle;
  sync(): void;
  destroy(): void;
}

/**
 * Attach shared semantic states to `.design-topbar` buttons and mount a compact
 * contextual strip over unused stage chrome space.
 */
export function mountDesignPlay(opts: DesignPlayOpts): DesignPlayHandle {
  const doc = opts.stageEl.ownerDocument;
  let focusedBtn: HTMLButtonElement | null = null;
  let pressedBtn: HTMLButtonElement | null = null;
  let typingActive = false;

  const returnFocusToBar = (): void => {
    if (focusedBtn?.isConnected && !focusedBtn.disabled && !focusedBtn.hidden) {
      focusedBtn.focus({ preventScroll: true });
      flashPlayState(focusedBtn, 'returned');
      return;
    }
    const fallback = opts.topbarEl.querySelector<HTMLButtonElement>('.dtb-btn:not(:disabled):not([hidden])');
    if (fallback) {
      fallback.focus({ preventScroll: true });
      flashPlayState(fallback, 'returned');
    }
  };

  const strip = mountPlayStrip(opts.stageEl, {
    ariaLabel: t('Design controls'),
    placement: 'stage',
    storage: opts.storage,
    onEscape: returnFocusToBar,
    returnFocus: returnFocusToBar,
  });

  const buildSecondary = (): PlayStripAction => {
    if (opts.zoom.fitSelection && opts.zoom.hasSelection?.()) {
      return {
        label: t('Zoom to selection'),
        run: () => {
          opts.zoom.fitSelection?.();
          flashPlayState(strip.el, 'committed');
          playHaptic('commit', { win: doc.defaultView ?? undefined });
        },
      };
    }
    if (opts.onSave) {
      return {
        label: t('Save to Projects'),
        run: () => {
          opts.onSave?.();
          flashPlayState(strip.el, 'committed');
          playHaptic('commit', { win: doc.defaultView ?? undefined });
        },
      };
    }
    if (opts.history.canUndo()) {
      return {
        label: t('Undo'),
        run: () => {
          opts.history.undo();
          flashPlayState(strip.el, 'committed');
        },
      };
    }
    return {
      label: t('Fit all'),
      run: () => {
        opts.zoom.fitAll();
        flashPlayState(strip.el, 'committed');
      },
    };
  };

  const buildContent = (): PlayStripContent | null => {
    if (typingActive || !focusedBtn || !focusedBtn.isConnected || focusedBtn.hidden) return null;
    const label = focusedBtn.getAttribute('aria-label')?.trim() || focusedBtn.textContent?.trim() || opts.toolName;
    const abs = opts.zoom.actual();
    const pct = Number.isFinite(abs) && abs > 0 ? `${Math.round(abs * 100)}%` : '100%';
    const btn = focusedBtn;
    const isExport = btn.getAttribute('data-topbar') === 'export';

    return {
      name: `${opts.toolName} · ${pct}`,
      primary: {
        label: isExport ? t('Export') : label,
        keyHint: 'Enter',
        disabled: btn.disabled,
        run: () => {
          if (btn.disabled) return;
          if (isExport) opts.exportSheet();
          else btn.click();
        },
      },
      secondary: buildSecondary(),
    };
  };

  const sync = (): void => {
    strip.update(buildContent());
  };

  const clearPressed = (): void => {
    if (pressedBtn && getPlayState(pressedBtn) === 'pressed') clearPlayState(pressedBtn);
    pressedBtn = null;
  };

  const onTopbarPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || e.isPrimary === false) return;
    const btn = (e.target as Element | null)?.closest?.<HTMLButtonElement>('.dtb-btn');
    if (!btn || btn.disabled || !opts.topbarEl.contains(btn)) return;
    clearPressed();
    pressedBtn = btn;
    setPlayState(btn, 'pressed');
  };

  const onTopbarClick = (e: MouseEvent): void => {
    const btn = (e.target as Element | null)?.closest?.<HTMLButtonElement>('.dtb-btn');
    if (!btn || btn.disabled || !opts.topbarEl.contains(btn)) return;
    clearPressed();
    flashPlayState(btn, 'committed', { durationMs: 260 });
    playHaptic('tap', { win: doc.defaultView ?? undefined });
  };

  const onTopbarFocusIn = (e: FocusEvent): void => {
    const btn = (e.target as Element | null)?.closest?.<HTMLButtonElement>('.dtb-btn');
    if (!btn || !opts.topbarEl.contains(btn)) return;
    if (focusedBtn && focusedBtn !== btn && getPlayState(focusedBtn) === 'focused') {
      clearPlayState(focusedBtn);
    }
    focusedBtn = btn;
    typingActive = false;
    if (getPlayState(btn) !== 'committed') setPlayState(btn, 'focused');
    sync();
  };

  const onTopbarFocusOut = (e: FocusEvent): void => {
    const next = e.relatedTarget as Node | null;
    if (next && (opts.topbarEl.contains(next) || strip.el.contains(next) || next === strip.restoreEl)) return;
    if (focusedBtn && getPlayState(focusedBtn) === 'focused') clearPlayState(focusedBtn);
    focusedBtn = null;
    sync();
  };

  const onDocFocusIn = (e: FocusEvent): void => {
    const target = e.target as Element | null;
    const nextTyping = isTypingTarget(target);
    if (nextTyping !== typingActive) {
      typingActive = nextTyping;
      if (typingActive) focusedBtn = null;
      sync();
    }
  };

  opts.topbarEl.addEventListener('pointerdown', onTopbarPointerDown);
  opts.topbarEl.addEventListener('click', onTopbarClick);
  opts.topbarEl.addEventListener('focusin', onTopbarFocusIn);
  opts.topbarEl.addEventListener('focusout', onTopbarFocusOut);
  strip.el.addEventListener('focusout', onTopbarFocusOut);
  strip.restoreEl.addEventListener('focusout', onTopbarFocusOut);
  doc.addEventListener('pointerup', clearPressed, { passive: true });
  doc.addEventListener('pointercancel', clearPressed, { passive: true });
  doc.addEventListener('focusin', onDocFocusIn, true);

  return {
    strip,
    sync,
    destroy() {
      clearPressed();
      if (focusedBtn && getPlayState(focusedBtn) === 'focused') clearPlayState(focusedBtn);
      focusedBtn = null;
      opts.topbarEl.removeEventListener('pointerdown', onTopbarPointerDown);
      opts.topbarEl.removeEventListener('click', onTopbarClick);
      opts.topbarEl.removeEventListener('focusin', onTopbarFocusIn);
      opts.topbarEl.removeEventListener('focusout', onTopbarFocusOut);
      strip.el.removeEventListener('focusout', onTopbarFocusOut);
      strip.restoreEl.removeEventListener('focusout', onTopbarFocusOut);
      doc.removeEventListener('pointerup', clearPressed);
      doc.removeEventListener('pointercancel', clearPressed);
      doc.removeEventListener('focusin', onDocFocusIn, true);
      strip.destroy();
    },
  };
}
