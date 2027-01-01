// SPDX-License-Identifier: MPL-2.0
/** Dock/float ownership for Design's live Inspector panel. */

import '../styles/parts/color-field.css';
import { fallAway } from '../lib/panel-exit.ts';
import { t } from '../i18n.ts';
import { compactActionsHeight, compactDesignViewport, phoneDesignPanel } from '../lib/design-panel-layout.ts';
import {
  type DockReleaseReason,
  dockedFullCount,
  edgeDockHitTest,
  edgeDockPreview,
  edgeDockWidth,
  isDocked,
  onDockChange,
  releaseDock,
  requestDock,
  showPanel,
} from '../lib/edge-dock.ts';
import { icon } from '../lib/icons.ts';
import { onLayoutChange } from '../lib/layout-posture.ts';
import { type GripBox, panelGripsHtml, wirePanelGrips } from '../lib/panel-grips.ts';
import { attachWobble } from '../lib/wobble.ts';
import type { DesignInspectorHandle } from './design-inspector.ts';

type Mode = 'edge' | 'floating';
type OpenReason = 'user' | 'host';

interface SavedState {
  mode?: Mode | 'maximized';
  box?: GripBox | null;
}

export interface DesignInspectorFloatOptions {
  stage: HTMLElement;
  inspector: DesignInspectorHandle;
  isMobile?(): boolean;
  /** The window is in the phone layout, where Design's phone panel takes the column
   *  (enterPhone) on the panels' next sync, so a resize leaves the column alone. */
  phoneLayout?(): boolean;
  onOpenChange?(open: boolean, reason: OpenReason): void;
  onSheetHeight?(height: number): void;
}

export interface DesignInspectorFloatHandle {
  setOpen(open: boolean, reason?: OpenReason): boolean;
  isOpen(): boolean;
  mode(): Mode;
  dock(): void;
  detach(): void;
  /**
   * Design's phone panel takes the inspector (views/design-phone-panel.ts). The column
   * leaves the dock, a floating box or a bottom sheet for `host`, and from then on its
   * open state is only reported: where it is and how far it is open are the panel's.
   */
  enterPhone(host: (el: HTMLElement) => void): void;
  /** The phone panel lets it go: an open inspector goes back to the dock, a float or a sheet. */
  leavePhone(): void;
  destroy(): void;
}

export const DESIGN_INSPECTOR_FLOAT_KEY = 'lolly:designInspectorFloat';
const MIN = { w: 300, h: 280 };
const MARGIN = 8;

function load(): SavedState {
  try {
    const value = JSON.parse(
      localStorage.getItem(DESIGN_INSPECTOR_FLOAT_KEY) || '{}'
    ) as SavedState;
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export function wireDesignInspectorFloat(
  opts: DesignInspectorFloatOptions
): DesignInspectorFloatHandle {
  const { inspector } = opts;
  const panel = inspector.el;
  const head = panel.querySelector<HTMLElement>('.fc-insp-headbar')!;
  panel.dataset.stageGestures = 'own';
  const isMobile = opts.isMobile ?? compactDesignViewport;
  const phoneLayout = opts.phoneLayout ?? phoneDesignPanel;
  const saved = load();
  let mode: Mode = saved.mode === 'floating' || saved.mode === 'maximized' ? 'floating' : 'edge';
  let box: GripBox | null =
    saved.box && [saved.box.x, saved.box.y, saved.box.w, saved.box.h].every(Number.isFinite)
      ? saved.box
      : null;
  let open = false;
  let destroyed = false;
  let sheet = false;
  let sheetInvoker: HTMLElement | null = null;
  let releaseAction: 'float' | 'close' | 'destroy' | 'phone' | null = null;
  // Set while Design's phone panel holds the column (enterPhone), and while leavePhone
  // puts it back, so the column rejoins the dock behind whichever tab was showing.
  let phoneHost: ((el: HTMLElement) => void) | null = null;
  let rejoining = false;

  const save = (): void => {
    try {
      localStorage.setItem(DESIGN_INSPECTOR_FLOAT_KEY, JSON.stringify({ mode, box }));
    } catch {
      /* private mode */
    }
  };
  const vw = (): number => window.innerWidth;
  const vh = (): number => window.innerHeight;
  const freeSpan = (): { x0: number; x1: number } => {
    const band = isDocked('inspector') ? 0 : edgeDockWidth();
    if (!(band > 0)) return { x0: 0, x1: vw() };
    const span = Math.max(MIN.w + MARGIN * 2, vw() - band);
    return document.documentElement.dir === 'rtl'
      ? { x0: vw() - span, x1: vw() }
      : { x0: 0, x1: span };
  };
  // Not the numeric engine clamp: a whole box, bounded against the live viewport.
  const clamp = (value: GripBox): GripBox => {
    const { x0, x1 } = freeSpan();
    const maxW = Math.max(MIN.w, x1 - x0 - MARGIN * 2);
    const maxH = Math.max(MIN.h, vh() - MARGIN * 2);
    const w = Math.min(Math.max(MIN.w, value.w), maxW);
    const h = Math.min(Math.max(MIN.h, value.h), maxH);
    return {
      x: Math.min(Math.max(x0 + MARGIN, value.x), x1 - MARGIN - w),
      y: Math.min(Math.max(MARGIN, value.y), vh() - MARGIN - h),
      w,
      h,
    };
  };
  const currentRect = (): GripBox => {
    const rect = panel.getBoundingClientRect();
    return {
      x: rect.left,
      y: rect.top,
      w: rect.width || 340,
      h: rect.height || Math.min(720, vh() - 32),
    };
  };
  const seedBox = (): GripBox => {
    const w = Math.min(380, Math.max(MIN.w, vw() - MARGIN * 2));
    const h = Math.min(720, Math.max(MIN.h, vh() - MARGIN * 2));
    const rtl = document.documentElement.dir === 'rtl';
    return clamp({ x: rtl ? MARGIN : vw() - w - edgeDockWidth() - MARGIN, y: 64, w, h });
  };
  const applyBox = (value: GripBox): void => {
    panel.style.left = `${Math.round(value.x)}px`;
    panel.style.top = `${Math.round(value.y)}px`;
    panel.style.width = `${Math.round(value.w)}px`;
    panel.style.height = `${Math.round(value.h)}px`;
  };
  const clearBox = (): void => {
    panel.style.left = panel.style.top = panel.style.width = panel.style.height = '';
  };
  const sizeSheet = (): void => {
    if (!sheet) return;
    const viewport = window.visualViewport;
    const height = viewport?.height ?? vh();
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--design-topbar-h')) || 60;
    const actionsHeight = compactActionsHeight();
    const available = Math.max(120, height - top - actionsHeight);
    const wanted = Math.min(available, Math.max(160, available * 0.52));
    // The sheet and its controls follow the same physical edges as Add and More.
    panel.style.left = panel.style.width = '';
    panel.style.top = `${(viewport?.offsetTop ?? 0) + height - actionsHeight - wanted}px`;
    panel.style.height = `${Math.round(wanted + actionsHeight)}px`;
    opts.onSheetHeight?.(Math.round(wanted));
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && panel.contains(focused)) focused.scrollIntoView?.({ block: 'nearest' });
  };
  const leaveSheet = (): void => {
    sheet = false;
    panel.classList.remove('is-compact-sheet');
    opts.onSheetHeight?.(0);
    clearBox();
  };

  const button = (action: string, glyph: string, label: string): HTMLButtonElement => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'export-popup-tool fc-insp-tool';
    el.dataset.actCol = action;
    el.innerHTML = glyph;
    el.setAttribute('aria-label', label);
    el.title = label;
    return el;
  };
  const dockBtn = button('dock', icon('dock'), t('Dock inspector to the side'));
  // Into the head's own tools cluster, before the close button - the Export panel's
  // order. A head without one (a test double) takes it before the close, or at the end.
  const closeBtn = head.querySelector<HTMLElement>('[data-act-col="close"]');
  (closeBtn?.parentElement ?? head).insertBefore(dockBtn, closeBtn ?? null);

  panel.insertAdjacentHTML('beforeend', panelGripsHtml());
  const wobble = attachWobble(panel);

  const notify = (next: boolean, reason: OpenReason): void => {
    if (open === next) return;
    open = next;
    inspector.setOpen(next);
    opts.onOpenChange?.(next, reason);
  };

  const render = (): void => {
    if (phoneHost) return;   // the phone panel places the column
    const floating = mode !== 'edge';
    panel.classList.toggle('is-floating', floating);
    dockBtn.hidden = mode === 'edge' || isMobile();
    if (floating && box) applyBox(box);
    else if (!floating) clearBox();
  };

  const released = (reason: DockReleaseReason): void => {
    const action = releaseAction;
    releaseAction = null;
    // However the dock let it go, a column the phone panel holds goes back to the panel.
    if (phoneHost && !destroyed) { phoneHost(panel); return; }
    if (action === 'float') {
      document.body.appendChild(panel);
      mode = 'floating';
      box = clamp(box ?? seedBox());
      render();
      notify(true, 'user');
      save();
      return;
    }
    if (!destroyed && !action && isMobile() && open) {
      sheet = true; panel.classList.add('is-compact-sheet');
      panel.classList.remove('is-floating');
      opts.stage.append(panel); sizeSheet(); inspector.setOpen(true); return;
    }
    panel.remove();
    notify(false, action === 'close' && reason === 'user' ? 'user' : 'host');
  };

  const enterEdge = (): boolean => {
    if (isMobile()) return false;
    if (isDocked('inspector')) {
      showPanel('inspector');
      mode = 'edge';
      render();
      notify(true, 'user');
      return true;
    }
    if (
      !requestDock('inspector', panel, {
        icon: icon('sliders'),
        label: t('Inspector'),
        onRelease: released,
        // Back from the phone panel into a column that already shows another panel
        // (Share, Export): join behind that tab rather than take its place.
        background: rejoining && dockedFullCount() > 0,
      })
    )
      return false;
    mode = 'edge';
    render();
    notify(true, 'user');
    save();
    return true;
  };

  const enterFloating = (): void => {
    if (isMobile()) return;
    if (isDocked('inspector')) {
      box = clamp(currentRect());
      releaseAction = 'float';
      releaseDock('inspector', 'host');
      return;
    }
    document.body.appendChild(panel);
    mode = 'floating';
    box = clamp(box ?? seedBox());
    render();
    notify(true, 'user');
    save();
  };

  const setOpen = (next: boolean, reason: OpenReason = 'user'): boolean => {
    if (destroyed) return false;
    // In the phone panel the column stays where the panel put it; open or shut is the
    // panel's peek or its tab, so this only reports.
    if (phoneHost) {
      if (next !== open) notify(next, reason);
      return next;
    }
    if (!next && sheet) {
      fallAway(panel);
      leaveSheet(); panel.remove(); notify(false, reason);
      if (reason === 'user' && sheetInvoker?.isConnected) sheetInvoker.focus({ preventScroll: true });
      return false;
    }
    if (next && isMobile()) {
      if (sheet) return true;
      if (isDocked('inspector')) releaseDock('inspector', 'host');
      clearBox();
      panel.classList.remove('is-floating');
      sheetInvoker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      sheet = true;
      panel.classList.add('is-compact-sheet');
      opts.stage.append(panel);
      sizeSheet();
      notify(true, reason);
      return true;
    }
    if (next) {
      if (open) {
        if (mode === 'edge') showPanel('inspector');
        return true;
      }
      if (mode === 'edge') return enterEdge();
      if (isMobile()) return false;
      document.body.appendChild(panel);
      box = clamp(box ?? seedBox());
      render();
      notify(true, reason);
      return true;
    }
    if (!open) return false;
    if (isDocked('inspector')) {
      releaseAction = 'close';
      releaseDock('inspector', reason === 'user' ? 'user' : 'host');
    } else {
      panel.remove();
      notify(false, reason);
    }
    return false;
  };

  const dock = (): void => {
    if (!open || mode === 'edge') return;
    box = clamp(box ?? currentRect());
    if (enterEdge()) save();
  };

  dockBtn.addEventListener('click', dock);

  let drag: { px: number; py: number; lx: number; ly: number; box: GripBox; id: number } | null =
    null;
  const onHeadDown = (event: PointerEvent): void => {
    if (isMobile() || event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    if (mode === 'edge') enterFloating();
    const current = box ?? seedBox();
    drag = {
      px: event.clientX,
      py: event.clientY,
      lx: event.clientX,
      ly: event.clientY,
      box: { ...current },
      id: event.pointerId,
    };
    try {
      head.setPointerCapture(event.pointerId);
    } catch {
      /* stray id */
    }
    panel.classList.add('is-dragging');
    wobble.grab(event.clientX, event.clientY);
    event.preventDefault();
  };
  const onHeadMove = (event: PointerEvent): void => {
    if (!drag) return;
    box = clamp({
      ...drag.box,
      x: drag.box.x + event.clientX - drag.px,
      y: drag.box.y + event.clientY - drag.py,
    });
    applyBox(box);
    wobble.drag(event.clientX - drag.lx, event.clientY - drag.ly);
    drag.lx = event.clientX;
    drag.ly = event.clientY;
    edgeDockPreview(edgeDockHitTest(event.clientX));
  };
  const onHeadUp = (event: PointerEvent): void => {
    if (!drag) return;
    try {
      if (head.hasPointerCapture(drag.id)) head.releasePointerCapture(drag.id);
    } catch {
      /* already released */
    }
    const dropX = event.clientX;
    drag = null;
    panel.classList.remove('is-dragging');
    wobble.release();
    edgeDockPreview(false);
    if (edgeDockHitTest(dropX)) dock();
    else save();
  };
  head.addEventListener('pointerdown', onHeadDown);
  head.addEventListener('pointermove', onHeadMove);
  head.addEventListener('pointerup', onHeadUp);
  head.addEventListener('pointercancel', onHeadUp);

  const gripsOff = wirePanelGrips(panel, {
    read: () => box ?? currentRect(),
    apply: (next) => {
      box = next;
      applyBox(next);
    },
    clamp,
    min: MIN,
    locked: () => isMobile() || mode === 'edge',
    onEnd: () => {
      save();
    },
  });

  const onResize = (): void => {
    if (phoneHost || phoneLayout()) return;   // the phone panel follows the window itself
    if (sheet && !isMobile()) { leaveSheet(); panel.remove(); notify(false, 'host'); setOpen(true, 'host'); return; }
    if (sheet) { sizeSheet(); return; }
    if (open && isMobile()) { setOpen(true, 'host'); return; }
    if (!open || mode === 'edge' || !box) return;
    box = clamp(box);
    render();
  };
  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('scroll', onResize);
  // Two panes also come and go with no resize at all (a fold report, a posture
  // change): a sheet placed for the layout before moves then.
  const offLayout = onLayoutChange(onResize);
  const onSheetKey = (event: KeyboardEvent): void => {
    if (!sheet || event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
    // A menu or panel open over the sheet is the inner surface: Escape closes that first.
    if (document.querySelector('.color-popover:not([hidden]), .fc-popover, .fc-panel, .dtb-menu')) return;
    event.preventDefault(); event.stopPropagation(); setOpen(false);
  };
  document.addEventListener('keydown', onSheetKey);
  const offDock = onDockChange(() => {
    if (phoneHost || !open || mode === 'edge' || !box || drag) return;
    box = clamp(box);
    render();
  });
  render();

  const enterPhone = (host: (el: HTMLElement) => void): void => {
    if (destroyed) return;
    phoneHost = host;
    if (sheet) leaveSheet();
    panel.classList.remove('is-floating');
    clearBox();
    if (isDocked('inspector')) { releaseAction = 'phone'; releaseDock('inspector', 'host'); }
    else host(panel);
    // The panel's peek shows the selection's name from this column's head, so the head is
    // painted now, even while the column is shut.
    inspector.sync();
  };
  const leavePhone = (): void => {
    if (!phoneHost) return;
    phoneHost = null;
    panel.remove();
    // An open column is placed again for the window it is in now: the dock, its float or
    // a bottom sheet. Reported shut first, so the placement below is a fresh open.
    if (open && !destroyed) {
      notify(false, 'host');
      rejoining = true;
      try { setOpen(true, 'host'); } finally { rejoining = false; }
    }
  };

  return {
    setOpen,
    isOpen: () => open,
    mode: () => mode,
    dock,
    detach: enterFloating,
    enterPhone,
    leavePhone,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      phoneHost = null;
      if (sheet) leaveSheet();
      offDock();
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('scroll', onResize);
      offLayout();
      document.removeEventListener('keydown', onSheetKey);
      head.removeEventListener('pointerdown', onHeadDown);
      head.removeEventListener('pointermove', onHeadMove);
      head.removeEventListener('pointerup', onHeadUp);
      head.removeEventListener('pointercancel', onHeadUp);
      gripsOff();
      edgeDockPreview(false);
      if (isDocked('inspector')) {
        releaseAction = 'destroy';
        releaseDock('inspector', 'host');
      }
      panel.remove();
      inspector.setOpen(false);
      wobble.dispose();
    },
  };
}
