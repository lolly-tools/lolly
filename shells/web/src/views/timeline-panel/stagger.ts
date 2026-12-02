// SPDX-License-Identifier: MPL-2.0
/** An ordered start preview that never writes until Apply. */
import { t } from '../../i18n.ts';
import { prefersReducedMotion } from '../../lib/a11y-prefs.ts';
import { boxTiming, indexOfId, staggerOverlays } from '../timeline-math.ts';
import { staggerOrderIds, type StaggerOrder } from '../timeline-stagger.ts';
import type { TpCtx } from './context.ts';

export function staggerOps(tp: TpCtx) {
  let dispose = () => {};
  let order: StaggerOrder = 'forward';
  return {
    close(): void { dispose(); },
    render(el: HTMLDivElement): HTMLElement {
      dispose(); el.textContent = '';
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      let frame = 0;
      const setPlayLabel = (text: string) => {
        play.querySelector('.tl-action-label')!.textContent = text;
        play.setAttribute('aria-label', text);
      };
      const stop = () => { cancelAnimationFrame(frame); frame = 0; setPlayLabel(t('Preview start order')); play.setAttribute('aria-pressed', 'false'); };
      const label = document.createElement('label'); label.className = 'tl-stagger-label';
      const caption = document.createElement('span'); caption.textContent = t('Gap between starts (ms)');
      const input = document.createElement('input'); input.type = 'number'; input.className = 'field-input tl-num';
      input.min = '0'; input.max = '3600000'; input.step = '1'; input.required = true; input.value = String(tp.lastStaggerMs);
      label.append(caption, input);
      const orderLabel = document.createElement('label'); orderLabel.className = 'tl-stagger-label';
      const orderText = document.createElement('span'); orderText.textContent = t('Start order');
      const select = document.createElement('select'); select.className = 'field-select';
      for (const [value, text] of [['forward', t('Forward')], ['reverse', t('Reverse')], ['center', t('Centre outward')], ['random', t('Random')]]) {
        const option = document.createElement('option'); option.value = value!; option.textContent = text!; select.append(option);
      }
      select.value = order; orderLabel.append(orderText, select);
      const list = document.createElement('ol'); list.className = 'tl-stagger-preview'; list.setAttribute('aria-label', t('Start order preview'));
      const play = tp.helpers.actionBtn('tl-stagger-play', t('Preview start order'), 'play'); play.setAttribute('aria-pressed', 'false');
      const status = document.createElement('p'); status.className = 'tl-menu-sub'; status.setAttribute('role', 'status');
      const candidate = () => {
        const rows = tp.getBoxes();
        const ids = staggerOrderIds(rows, tp.cfg, tp.staggerIds, order);
        return { ids, rows: staggerOverlays(rows, tp.cfg, tp.staggerIds, Number(input.value) / 1000, ids) };
      };
      const draw = () => {
        stop(); list.textContent = '';
        const { ids, rows } = candidate();
        for (const id of ids) {
          const row = rows[indexOfId(rows, tp.cfg, id)]!;
          const item = document.createElement('li'); item.dataset.id = id;
          item.dataset.start = String(boxTiming(row, tp.cfg).start ?? 0);
          const name = document.createElement('span'); name.textContent = tp.helpers.labelFor(id);
          const time = document.createElement('span'); time.textContent = `${Number(item.dataset.start).toFixed(3)} s`;
          item.append(name, time); list.append(item);
        }
        play.disabled = prefersReducedMotion() || ids.length < 2 || !input.checkValidity();
        status.textContent = prefersReducedMotion() ? t('Reduced motion is on. The list shows the start order.') : t('Preview leaves your document unchanged.');
      };
      select.addEventListener('change', () => { order = select.value as StaggerOrder; draw(); });
      input.addEventListener('input', draw);
      play.addEventListener('click', () => {
        if (frame) { stop(); return; }
        const items = [...list.children] as HTMLElement[];
        const base = Number(items[0]?.dataset.start ?? 0);
        const last = Number(items[items.length - 1]?.dataset.start ?? 0);
        const duration = Math.max(1, last - base + 0.6) * 1000;
        const began = performance.now();
        setPlayLabel(t('Stop preview')); play.setAttribute('aria-pressed', 'true');
        const tick = (now: number) => {
          if (!el.isConnected || document.hidden || prefersReducedMotion()) { stop(); return; }
          const at = (now - began) / 1000 + base;
          for (const item of items) item.classList.toggle('is-active', at >= Number(item.dataset.start));
          if (now - began >= duration) { stop(); return; }
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      });
      const apply = tp.helpers.actionBtn('tl-stagger-apply', t('Offset starts by'), 'layers');
      const go = () => {
        if (!input.reportValidity()) return;
        tp.lastStaggerMs = Math.round(Number(input.value));
        const before = tp.getBoxes(); const next = candidate().rows;
        if (tp.edit.timingSig(next) !== tp.edit.timingSig(before)) tp.helpers.write(next);
        tp.staggerPop.close(true);
      };
      apply.addEventListener('click', go);
      input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); go(); } });
      const visibility = () => { if (document.hidden) stop(); };
      reduced?.addEventListener('change', draw); document.addEventListener('visibilitychange', visibility);
      const observer = new window.MutationObserver(draw);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-a11y-motion'] });
      dispose = () => { stop(); observer.disconnect(); reduced?.removeEventListener('change', draw); document.removeEventListener('visibilitychange', visibility); };
      el.append(label, orderLabel, list, play, status, apply); draw();
      return input;
    },
  };
}
