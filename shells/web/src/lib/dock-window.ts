// SPDX-License-Identifier: MPL-2.0
/**
 * A window that floats over the app or docks into the shared right-hand column.
 *
 * One part for every side panel that a person keeps beside their work: the
 * documentation reader and the assets shelf both build on this part. It owns the frame
 * and nothing in it: a header (a leading slot, a title, a tools slot, then Dock
 * and Close), a body, the resize grips, the saved floating box, dragging by the
 * header, snapping to the right edge to dock (lib/edge-dock.ts), and falling back
 * to floating when the column lets the panel go. What a window shows is its
 * caller's business.
 *
 * Desktop only. A caller checks `isMobile` before opening and uses its own sheet
 * or route on a phone.
 */
// The frame's rules live with the reader window's, which this part was drawn from.
import '../styles/parts/docs-window.css';
import { keepPlace } from './keep-place.ts';
import { closeButton } from './close-button.ts';
import {
  type DockReleaseReason,
  type PanelId,
  edgeDockAvailable,
  edgeDockHitTest,
  edgeDockPreview,
  edgeDockWidth,
  isDocked,
  releaseDock,
  requestDock,
  showPanel,
} from './edge-dock.ts';
import { icon } from './icons.ts';
import { type GripBox, panelGripsHtml, wirePanelGrips } from './panel-grips.ts';
import { attachWobble, type WobbleHandle } from './wobble.ts';
import { t } from '../i18n.ts';

const MARGIN = 12;
type WindowMode = 'floating' | 'edge' | 'contained';

export interface DockWindowOptions {
  /** The panel's place in the dock column. */
  panelId: PanelId;
  /** Extra classes for the frame, beside `dock-win`. */
  className?: string;
  /** Extra class prefix for the parts (`<prefix>-head`, `-title`, `-body`, `-btn`…), beside `dock-win-*`. */
  partPrefix?: string;
  /** Where the floating box is remembered (chrome preference, never tool state). */
  storageKey: string;
  /** The dock tab's glyph and label. */
  dockIcon(): string;
  dockLabel(): string;
  closeLabel(): string;
  minBox?: { w: number; h: number };
  defaultSize?: { w: number; h: number };
  isMobile(): boolean;
  /** Optional mobile handoff when the viewport narrows while open. Return true when handled. */
  onMobileCollapse?(): boolean;
  /** After the frame changed between floating and docked, or was revealed. */
  onChrome?(mode: WindowMode): void;
  /** After the window left the screen, however that happened. */
  onClosed?(): void;
}

export interface DockWindow {
  readonly el: HTMLElement;
  readonly head: HTMLElement;
  /** Leading header slot, before the title (Back and Forward in the reader). */
  readonly lead: HTMLElement;
  readonly title: HTMLElement;
  /** Header slot for the caller's own buttons, before Dock and Close. */
  readonly tools: HTMLElement;
  readonly body: HTMLElement;
  /** A header button in the window's own style, for the caller to place. */
  button(action: string, glyph: string, label: string): HTMLButtonElement;
  /** Show in the supplied container or float. An open docked window keeps its place. */
  reveal(container?: HTMLElement): void;
  close(): void;
  isOpen(): boolean;
  mode(): WindowMode;
  dock(): boolean;
  undock(): void;
}

const vw = (): number => (typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280);
const vh = (): number => (typeof window !== 'undefined' ? window.innerHeight || 800 : 800);

export function createDockWindow(opts: DockWindowOptions): DockWindow {
  const MIN_BOX = opts.minBox ?? { w: 320, h: 280 };
  const DEFAULT_SIZE = opts.defaultSize ?? { w: 420, h: 580 };
  const part = (name: string): string => `dock-win-${name}${opts.partPrefix ? ` ${opts.partPrefix}-${name}` : ''}`;

  let open = false;
  let mode: WindowMode = 'floating';
  let box: GripBox | null = null;
  let releaseAction: 'float' | 'close' | null = null;
  let wobble: WobbleHandle | null = null;

  const panel = document.createElement('aside');
  panel.className = `dock-win is-floating${opts.className ? ` ${opts.className}` : ''}`;
  panel.dataset.panel = opts.panelId;
  panel.setAttribute('data-canvas-keys', 'off');
  panel.hidden = true;

  const head = document.createElement('header');
  head.className = part('head');
  const lead = document.createElement('div');
  lead.className = part('nav');
  const title = document.createElement('h2');
  title.className = part('title');
  const toolbar = document.createElement('div');
  toolbar.className = part('tools');
  const tools = document.createElement('div');
  tools.className = 'dock-win-own-tools';

  const button = (action: string, glyph: string, label: string): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = part('btn');
    btn.dataset.docsAct = action;
    btn.setAttribute('aria-label', label);
    btn.title = label;
    // Registry glyphs only (lib/icons.ts): fixed markup, never text from a document.
    btn.innerHTML = glyph;
    return btn;
  };
  const dockBtn = button('dock', icon('dock'), t('Dock to the side'));
  const dismiss = closeButton({ size: 'sm', className: `${part('btn')} ${part('close')}`, label: opts.closeLabel() });
  toolbar.append(tools, dockBtn, dismiss);
  head.append(lead, title, toolbar);

  const body = document.createElement('div');
  body.className = part('body');
  panel.append(head, body);
  panel.insertAdjacentHTML('beforeend', panelGripsHtml());
  wobble = attachWobble(panel);

  const loadSavedBox = (): GripBox | null => {
    try {
      const b = (JSON.parse(localStorage.getItem(opts.storageKey) || '{}') as { box?: GripBox | null })?.box;
      if (b && [b.x, b.y, b.w, b.h].every(Number.isFinite)) return b;
    } catch { /* private mode */ }
    return null;
  };
  const saveBox = (): void => {
    if (!box) return;
    try { localStorage.setItem(opts.storageKey, JSON.stringify({ box })); } catch { /* private mode */ }
  };
  const clampBox = (candidate: GripBox): GripBox => {
    const dockBand = isDocked(opts.panelId) ? 0 : edgeDockWidth();
    const availW = Math.max(MIN_BOX.w + MARGIN * 2, vw() - dockBand);
    const rtl = document.documentElement.dir === 'rtl';
    const x0 = rtl ? vw() - availW : 0;
    const x1 = rtl ? vw() : availW;
    const maxW = Math.max(MIN_BOX.w, x1 - x0 - MARGIN * 2);
    const maxH = Math.max(MIN_BOX.h, vh() - MARGIN * 2);
    const w = Math.min(Math.max(MIN_BOX.w, candidate.w), maxW);
    const h = Math.min(Math.max(MIN_BOX.h, candidate.h), maxH);
    return { x: Math.min(Math.max(x0 + MARGIN, candidate.x), x1 - MARGIN - w), y: Math.min(Math.max(MARGIN, candidate.y), vh() - MARGIN - h), w, h };
  };
  const seedBox = (): GripBox => {
    const w = Math.min(DEFAULT_SIZE.w, Math.max(MIN_BOX.w, vw() - MARGIN * 2));
    const h = Math.min(DEFAULT_SIZE.h, Math.max(MIN_BOX.h, vh() - 84));
    const rtl = document.documentElement.dir === 'rtl';
    const dockBand = isDocked(opts.panelId) ? 0 : edgeDockWidth();
    return clampBox({ x: rtl ? MARGIN + dockBand : vw() - w - dockBand - MARGIN - 8, y: 60, w, h });
  };
  const applyBox = (b: GripBox): void => {
    panel.style.left = `${Math.round(b.x)}px`;
    panel.style.top = `${Math.round(b.y)}px`;
    panel.style.width = `${Math.round(b.w)}px`;
    panel.style.height = `${Math.round(b.h)}px`;
  };
  const clearBoxStyles = (): void => { for (const side of ['left', 'top', 'width', 'height'] as const) panel.style[side] = ''; };
  const currentRect = (): GripBox => {
    const r = panel.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width || DEFAULT_SIZE.w, h: r.height || DEFAULT_SIZE.h };
  };

  const sync = (): void => {
    const floating = mode === 'floating';
    panel.classList.toggle('is-floating', floating);
    if (floating) { box = clampBox(box ?? loadSavedBox() ?? seedBox()); applyBox(box); }
    else clearBoxStyles();
    dockBtn.hidden = !edgeDockAvailable() && mode !== 'edge';
    dockBtn.setAttribute('aria-pressed', String(mode === 'edge'));
    const label = mode === 'edge' ? t('Undock to floating window') : t('Dock to the side');
    dockBtn.setAttribute('aria-label', label);
    dockBtn.title = label;
    opts.onChrome?.(mode);
  };

  const onWindowResize = (): void => {
    if (!open) return;
    if (opts.isMobile()) {
      if (!opts.onMobileCollapse?.()) api.close();
      return;
    }
    if (mode === 'floating' && box) { box = clampBox(box); applyBox(box); }
  };

  const finishClose = (): void => {
    open = false;
    panel.hidden = true;
    panel.remove();
    window.removeEventListener('resize', onWindowResize);
    opts.onClosed?.();
  };

  const onDockReleased = (reason: DockReleaseReason): void => {
    const action = releaseAction;
    releaseAction = null;
    if (action === 'float') {
      mode = 'floating';
      document.body.appendChild(panel);
      box = clampBox(box ?? seedBox());
      sync();
      saveBox();
      return;
    }
    if (action === 'close' || reason === 'user') { finishClose(); return; }
    // The column let the panel go (the viewport narrowed): float on a desk, else close.
    if (open && !opts.isMobile()) { mode = 'floating'; document.body.appendChild(panel); sync(); }
    else if (open && opts.isMobile() && opts.onMobileCollapse?.()) { /* caller handed off and closed */ }
    else finishClose();
  };

  const dock = (): boolean => {
    if (!edgeDockAvailable()) return false;
    if (isDocked(opts.panelId)) { mode = 'edge'; showPanel(opts.panelId); sync(); return true; }
    if (mode === 'floating') {
      box = clampBox(box ?? currentRect());
      saveBox();
    }
    if (!requestDock(opts.panelId, panel, { icon: opts.dockIcon(), label: opts.dockLabel(), onRelease: onDockReleased })) return false;
    mode = 'edge';
    sync();
    return true;
  };

  const undock = (): void => {
    if (isDocked(opts.panelId)) {
      const rect = currentRect();
      box = clampBox({ ...rect, x: rect.x - 28 });
      releaseAction = 'float';
      // A panel opened from a dialog passes through the now detached dialog
      // before the release callback moves it back into the document.
      keepPlace([panel], () => releaseDock(opts.panelId, 'host'));
      return;
    }
    mode = 'floating';
    document.body.appendChild(panel);
    sync();
  };

  wirePanelGrips(panel, {
    read: () => box ?? currentRect(),
    apply: (b) => { box = b; applyBox(b); },
    clamp: clampBox,
    min: MIN_BOX,
    locked: () => mode !== 'floating',
    onEnd: saveBox,
  });

  // Drag by the header; let go over the right edge to dock.
  let drag: { px: number; py: number; lx: number; ly: number; start: GripBox; id: number } | null = null;
  head.addEventListener('pointerdown', (e: PointerEvent) => {
    if (mode === 'contained' || e.button !== 0 || (e.target as HTMLElement).closest('button, input, select, a')) return;
    if (mode === 'edge') undock();
    const start = box ?? currentRect();
    drag = { px: e.clientX, py: e.clientY, lx: e.clientX, ly: e.clientY, start: { ...start }, id: e.pointerId };
    try { head.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    panel.classList.add('is-dragging');
    wobble?.grab(e.clientX, e.clientY);
    e.preventDefault();
  });
  head.addEventListener('pointermove', (e: PointerEvent) => {
    if (!drag) return;
    box = clampBox({ ...drag.start, x: drag.start.x + e.clientX - drag.px, y: drag.start.y + e.clientY - drag.py });
    applyBox(box);
    wobble?.drag(e.clientX - drag.lx, e.clientY - drag.ly);
    drag.lx = e.clientX;
    drag.ly = e.clientY;
    if (edgeDockAvailable()) edgeDockPreview(edgeDockHitTest(e.clientX));
  });
  const endDrag = (e: PointerEvent): void => {
    if (!drag) return;
    const hitEdge = e.type === 'pointerup' && edgeDockAvailable() && edgeDockHitTest(e.clientX);
    const id = drag.id;
    drag = null;
    try { if (head.hasPointerCapture(id)) head.releasePointerCapture(id); } catch { /* synthetic event */ }
    panel.classList.remove('is-dragging');
    wobble?.release();
    edgeDockPreview(false);
    if (hitEdge) dock();
    else saveBox();
  };
  head.addEventListener('pointerup', endDrag);
  head.addEventListener('pointercancel', endDrag);

  dockBtn.addEventListener('click', () => { if (mode === 'edge') undock(); else dock(); });
  dismiss.addEventListener('click', () => api.close());

  const api: DockWindow = {
    el: panel, head, lead, title, tools, body, button,
    reveal(container?: HTMLElement): void {
      if (container && (!open || mode !== 'edge')) {
        mode = 'contained';
        if (panel.parentElement !== container) container.append(panel);
      } else if (!open) {
        mode = 'floating';
        document.body.append(panel);
      }
      if (!open) {
        open = true;
        window.addEventListener('resize', onWindowResize);
      } else if (mode === 'edge') {
        showPanel(opts.panelId);
      }
      panel.hidden = false;
      sync();
    },
    close(): void {
      if (!open) return;
      if (isDocked(opts.panelId)) { releaseAction = 'close'; releaseDock(opts.panelId, 'user'); return; }
      finishClose();
    },
    isOpen: () => open,
    mode: () => mode,
    dock,
    undock,
  };
  return api;
}
