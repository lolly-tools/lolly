// SPDX-License-Identifier: MPL-2.0
/** Layer moves use stable owners and one document commit; geometry stays in canvas space. */
import type { Box } from './free-canvas-math.ts';
import type { DesignPage, ModelPort } from './design-ports.ts';
import { designHierarchyDescendants, designHierarchyIndex, reparentDesignHierarchy } from '../../../../engine/src/design-hierarchy.ts';
import { mountBodyPopover } from '../components/body-popover.ts';
import { tRaw as t } from '../i18n.ts';

export interface DesignLayerMenuOpts {
  row: HTMLElement;
  anchor?: HTMLElement;
  id: string;
  model: ModelPort;
  pages?: DesignPage[];
  canEdit(): boolean;
  rename(): void;
  remove?(): void;
  hidden?: boolean;
  locked?: boolean;
  toggleHidden?(): void;
  toggleLocked?(): void;
  multiSelect?: boolean;
  toggleMultiSelect?(): void;
}

/**
 * Touch press-and-hold on a layer row: a brief stationary hold arms direct drag-reorder
 * when the finger moves, while continuing to hold without moving opens the layer menu.
 * Quick vertical swipes cancel immediately so scrolling the list stays effortless.
 */
export function wireLayerTouchHold(opts: {
  row: HTMLElement;
  canReorder: boolean;
  onStartDrag(ev: PointerEvent): void;
  onOpenMenu(): void;
  onSuppressClick(): void;
}): void {
  const doc = opts.row.ownerDocument;
  opts.row.addEventListener('pointerdown', (ev: Event) => {
    const pe = ev as PointerEvent;
    if (pe.pointerType !== 'touch' || pe.isPrimary === false) return;
    const x0 = pe.clientX, y0 = pe.clientY, pid = pe.pointerId;
    let holdArmed = false;
    let dragTimer: ReturnType<typeof setTimeout> | undefined;
    let menuTimer: ReturnType<typeof setTimeout> | undefined;
    const stop = (): void => {
      clearTimeout(dragTimer);
      clearTimeout(menuTimer);
      opts.row.classList.remove('is-touch-held');
      doc.removeEventListener('pointermove', onMove, true);
      doc.removeEventListener('pointerup', stop, true);
      doc.removeEventListener('pointercancel', stop, true);
    };
    const onMove = (me: Event): void => {
      const m = me as PointerEvent;
      if (m.pointerId !== undefined && pid !== undefined && m.pointerId !== pid) return;
      const dist = Math.hypot(m.clientX - x0, m.clientY - y0);
      if (!holdArmed) {
        if (dist > 8) stop();
        return;
      }
      if (dist > 5 && opts.canReorder) {
        stop();
        m.preventDefault();
        opts.onStartDrag(m);
      }
    };
    if (opts.canReorder) {
      dragTimer = setTimeout(() => {
        holdArmed = true;
        opts.row.classList.add('is-touch-held');
      }, 210);
    }
    menuTimer = setTimeout(() => {
      stop();
      opts.onSuppressClick();
      opts.onOpenMenu();
    }, 430);
    doc.addEventListener('pointermove', onMove, true);
    doc.addEventListener('pointerup', stop, true);
    doc.addEventListener('pointercancel', stop, true);
  });
}

/**
 * The layer's actions. `anchor` is the control that opened it - the row for a right-click
 * or a key, the row's actions button for a press - and `remove` is absent on a host that
 * cannot delete, which then offers no Delete rather than one that does nothing.
 */
export function openDesignLayerMenu(opts: DesignLayerMenuOpts) {
  const doc = opts.row.ownerDocument;
  const popover = mountBodyPopover(opts.anchor ?? opts.row, (el, pop) => {
    const boxes = opts.model.getBoxes(), pages = opts.pages;
    const index = designHierarchyIndex(boxes, pages), box = index.byId.get(opts.id);
    const subtree = designHierarchyDescendants(index, new Set([opts.id])), page = index.pageById.get(opts.id);
    const action = (label: string, run: () => void, allowReadOnly = false): void => {
      const button = doc.createElement('button'); button.type = 'button'; button.className = 'fc-nav-menu-item'; button.textContent = label;
      const ok = allowReadOnly || opts.canEdit();
      button.setAttribute('role', 'menuitem'); button.disabled = !ok; button.onclick = () => { if (ok) run(); }; el.append(button);
    };
    const move = (parent: string): void => {
      if (!opts.canEdit()) return;
      const current = opts.model.getBoxes();
      const next = reparentDesignHierarchy(current, new Set([opts.id]), parent, page, pages) as Box[];
      pop.close(); opts.model.commit(next, undefined, t('Move layer'));
    };
    action(t('Rename layer'), () => { pop.close(); opts.rename(); });
    if (opts.toggleMultiSelect) action(opts.multiSelect ? t('Done selecting layers') : t('Select multiple'), () => { pop.close(); opts.toggleMultiSelect!(); }, true);
    if (opts.toggleHidden) action(opts.hidden ? t('Show layer') : t('Hide layer'), () => { pop.close(); opts.toggleHidden!(); });
    if (opts.toggleLocked) action(opts.locked ? t('Unlock layer') : t('Lock layer'), () => { pop.close(); opts.toggleLocked!(); });
    if (box?.kind === 'group') action(t('Select group contents'), () => { pop.close(); opts.row.dispatchEvent(new CustomEvent('design-enter-group', { bubbles: true, detail: opts.id })); });
    if (index.parent.has(opts.id)) action(t('Move outside group'), () => move(index.parent.get(index.parent.get(opts.id)!) || ''));
    const candidates = [...index.byId.values()].filter(candidate => !subtree.has(String(candidate.id)) && index.pageById.get(String(candidate.id)) === page
      && (candidate.kind === 'group' || candidate.kind === 'frame' || candidate.layout === 'flex' || candidate.layout === 'grid'));
    if (candidates.length) action(t('Move into...'), () => {
      el.setAttribute('role', 'group'); el.replaceChildren();
      const search = doc.createElement('input'); search.type = 'search'; search.maxLength = 1000; search.className = 'fc-nav-parent-search'; search.placeholder = t('Find a group or artboard'); search.setAttribute('aria-label', t('Find a group or artboard'));
      const results = doc.createElement('div'); results.className = 'fc-nav-parent-results'; results.setAttribute('role', 'menu'); results.setAttribute('aria-label', t('Move layer into'));
      el.append(search, results);
      function render(): void {
        const query = search.value.trim().toLocaleLowerCase();
        const matches = candidates.filter(candidate => String(candidate.name || candidate.kind).toLocaleLowerCase().includes(query)).slice(0, 64);
        results.replaceChildren(...matches.map(candidate => {
          const button = doc.createElement('button'); button.type = 'button'; button.className = 'fc-nav-menu-item'; button.setAttribute('role', 'menuitem');
          button.textContent = String(candidate.name || (candidate.kind === 'frame' ? t('Artboard') : t('Group'))); button.onclick = () => move(String(candidate.id)); return button;
        }));
      }
      search.addEventListener('input', render);
      search.addEventListener('keydown', event => { if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector<HTMLElement>('button')?.focus(); } });
      render(); search.focus();
    });
    if (opts.remove) action(t('Delete layer'), () => { pop.close(); opts.remove!(); });
    return el.querySelector<HTMLElement>('button:not(:disabled)');
  }, { className: 'fc-nav-menu fc-nav-layer-menu', ariaLabel: t('Layer actions'), menuNavigation: true, trackSize: true });
  popover.open(); return popover;
}
