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

export type DesignPlayDock = 'bottom-end' | 'bottom-start' | 'top-end' | 'top-start';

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

const SELECTION_HANDLE_SELECTOR = '.fc-handle, .fc-sel-box, [data-selection-handle]';
const DOCK_ORDER: readonly DesignPlayDock[] = ['bottom-end', 'bottom-start', 'top-end', 'top-start'];
const HANDLE_CLEARANCE_PX = 12;

interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function rectsOverlap(a: RectBox, b: RectBox, pad = 0): boolean {
  return (
    a.left < b.right + pad &&
    a.right + pad > b.left &&
    a.top < b.bottom + pad &&
    a.bottom + pad > b.top
  );
}

function collectSelectionRects(stageEl: HTMLElement): RectBox[] {
  const out: RectBox[] = [];
  for (const el of stageEl.querySelectorAll<HTMLElement>(SELECTION_HANDLE_SELECTOR)) {
    if (el.hidden || el.closest('[hidden], [inert]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }
  return out;
}

function candidateStripRect(
  stageRect: DOMRect,
  topbarHeight: number,
  stripW: number,
  stripH: number,
  dock: DesignPlayDock,
): RectBox {
  const edgePad = 12;
  const topOffset = Math.max(topbarHeight, 44) + 8;
  const left = dock.endsWith('start')
    ? stageRect.left + edgePad
    : stageRect.right - edgePad - stripW;
  const top = dock.startsWith('top')
    ? stageRect.top + topOffset
    : stageRect.bottom - edgePad - stripH;
  return { left, top, right: left + stripW, bottom: top + stripH };
}

/**
 * Pick an unobstructed stage corner for the contextual strip, or null when every
 * corner overlaps active canvas selection handles.
 */
export function resolveUnobstructedDesignDock(
  stageEl: HTMLElement,
  topbarEl: HTMLElement,
  stripEl: HTMLElement,
): DesignPlayDock | null {
  const handles = collectSelectionRects(stageEl);
  if (!handles.length) return 'bottom-end';

  const stageRect = stageEl.getBoundingClientRect();
  if (stageRect.width <= 0 || stageRect.height <= 0) return 'bottom-end';

  const stripRect = stripEl.getBoundingClientRect();
  const stripW = Math.min(stripRect.width > 0 ? stripRect.width : 280, Math.max(160, stageRect.width - 24));
  const stripH = stripRect.height > 0 ? stripRect.height : 40;
  const topbarH = topbarEl.getBoundingClientRect().height || topbarEl.offsetHeight || 48;

  for (const dock of DOCK_ORDER) {
    const box = candidateStripRect(stageRect, topbarH, stripW, stripH, dock);
    // Reject a top corner that collides with the bottom edge of a very short viewport.
    if (box.top < stageRect.top + topbarH - 2 || box.bottom > stageRect.bottom + 2) continue;
    if (!handles.some((handle) => rectsOverlap(box, handle, HANDLE_CLEARANCE_PX))) {
      return dock;
    }
  }
  return null;
}

/**
 * Attach shared semantic states to `.design-topbar` buttons and mount a compact
 * contextual strip over unused stage chrome space.
 */
export function mountDesignPlay(opts: DesignPlayOpts): DesignPlayHandle {
  const doc = opts.stageEl.ownerDocument;
  const win = doc.defaultView;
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
    onShow: () => { syncDockPlacement(); },
  });

  const buildSecondary = (): PlayStripAction => {
    if (opts.zoom.fitSelection && opts.zoom.hasSelection?.()) {
      return {
        label: t('Zoom to selection'),
        run: () => {
          opts.zoom.fitSelection?.();
          flashPlayState(strip.el, 'committed');
          playHaptic('commit', { win: win ?? undefined });
        },
      };
    }
    if (opts.onSave) {
      return {
        label: t('Save to Projects'),
        run: () => {
          opts.onSave?.();
          flashPlayState(strip.el, 'committed');
          playHaptic('commit', { win: win ?? undefined });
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

  const syncDockPlacement = (): void => {
    const dock = resolveUnobstructedDesignDock(opts.stageEl, opts.topbarEl, strip.el);
    if (!dock) {
      strip.el.dataset.playObstructed = '1';
      strip.el.hidden = true;
      return;
    }
    delete strip.el.dataset.playObstructed;
    strip.el.dataset.playDock = dock;
  };

  const sync = (): void => {
    const content = buildContent();
    strip.update(content);
    if (content && !strip.isHintsHidden()) syncDockPlacement();
    else delete strip.el.dataset.playObstructed;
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
    playHaptic('tap', { win: win ?? undefined });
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

  const onStageLayoutChange = (): void => {
    if (!strip.el.hidden || strip.el.dataset.playObstructed === '1') sync();
  };

  opts.topbarEl.addEventListener('pointerdown', onTopbarPointerDown);
  opts.topbarEl.addEventListener('click', onTopbarClick);
  opts.topbarEl.addEventListener('focusin', onTopbarFocusIn);
  opts.topbarEl.addEventListener('focusout', onTopbarFocusOut);
  strip.el.addEventListener('focusout', onTopbarFocusOut);
  strip.restoreEl.addEventListener('focusout', onTopbarFocusOut);
  doc.addEventListener('pointerup', clearPressed, { passive: true });
  doc.addEventListener('pointerup', onStageLayoutChange, { passive: true });
  doc.addEventListener('pointercancel', clearPressed, { passive: true });
  doc.addEventListener('focusin', onDocFocusIn, true);
  win?.addEventListener('resize', onStageLayoutChange, { passive: true });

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
      doc.removeEventListener('pointerup', onStageLayoutChange);
      doc.removeEventListener('pointercancel', clearPressed);
      doc.removeEventListener('focusin', onDocFocusIn, true);
      win?.removeEventListener('resize', onStageLayoutChange);
      strip.destroy();
    },
  };
}
