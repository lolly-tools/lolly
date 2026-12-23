// SPDX-License-Identifier: MPL-2.0
/** Preview loop boundaries follow the live selection or authored in/out marks. */
import { sequenceRange } from '../../../../../engine/src/sequence-marks.ts';
import { icon } from '../../lib/icons.ts';
import { t } from '../../i18n.ts';
import { mountBodyPopover, type BodyPopoverHandle } from '../../components/body-popover.ts';
import { isTimed } from '../timeline-math.ts';
import type { TpCtx } from './context.ts';

export function previewLoopOps(tp: TpCtx) {
  type Mode = 'off' | 'selection' | 'range';
  let mode: Mode = 'off';
  let button: HTMLButtonElement | null = null;
  let menu: BodyPopoverHandle | null = null;
  const labels = { off: t('Loop off'), selection: t('Loop selected clips'), range: t('Loop in/out range') };
  const bounds = (choice: Mode): { fromMs: number; toMs: number } | null => {
    let from = 0, to = 0;
    if (choice === 'selection') {
      const ids = new Set(tp.selection.get());
      const spans = tp.getBoxes().filter(row => ids.has(String(row[tp.cfg.idField])) && isTimed(row, tp.cfg))
        .map(row => tp.rows.span(row, tp.rows.durationSec()));
      if (!spans.length) return null;
      from = Math.min(...spans.map(span => span.start)) * 1000;
      to = Math.max(...spans.map(span => span.start + span.dur)) * 1000;
    } else if (choice === 'range') {
      const marks = tp.marks.read();
      if (marks.inMs === undefined && marks.outMs === undefined) return null;
      const range = sequenceRange(marks, tp.rows.durationSec() * 1000);
      from = range.fromMs; to = range.toMs;
    } else return null;
    const fromMs = tp.rows.toClockMs(from), toMs = Math.min(tp.clock.duration(), tp.rows.toClockMs(to));
    return toMs > fromMs ? { fromMs, toMs } : null;
  };
  const sync = (): void => {
    const range = bounds(mode);
    if (mode !== 'off' && !range) mode = 'off';
    tp.clock.setLoopRange?.(range);
    button?.setAttribute('aria-pressed', String(mode !== 'off'));
    button?.setAttribute('aria-label', labels[mode]);
    button?.setAttribute('data-tip', labels[mode]);
    button?.classList.toggle('is-active', mode !== 'off');
  };
  return {
    sync,
    wire(): void {
      if (!tp.clock.setLoopRange) return;
      button = tp.helpers.btn('tl-loop', labels.off, icon('repeat'));
      button.setAttribute('aria-pressed', 'false');
      menu = mountBodyPopover(button, (el, pop) => {
        el.textContent = '';
        for (const choice of ['off', 'selection', 'range'] as const) {
          const item = tp.menus.menuItem(labels[choice], 'repeat', () => { mode = choice; sync(); pop.close(true); });
          item.setAttribute('role', 'menuitemradio'); item.setAttribute('aria-checked', String(mode === choice));
          item.disabled = choice !== 'off' && !bounds(choice);
          el.append(item);
        }
        return el.querySelector<HTMLButtonElement>('[aria-checked="true"]');
      }, { className: 'folder-menu tl-menu', ariaLabel: t('Preview loop'), menuNavigation: true, capture: true, position: tp.menus.menuPosition });
      button.addEventListener('click', () => { if (menu?.isOpen()) menu.close(true); else menu?.open(); });
      tp.playBtn.after(button);
    },
    close(): void { menu?.close(); mode = 'off'; sync(); },
    destroy(): void { menu?.close(); tp.clock.setLoopRange?.(null); },
  };
}
