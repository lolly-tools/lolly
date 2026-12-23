// SPDX-License-Identifier: MPL-2.0
/** Curve reuse and duration fitting, through the timeline's single commit path. */
import { KF_MAX_TIME_MS, kfEaseCss, kfEaseKind, kfEaseToken, type KfTrack } from '../../../../../engine/src/keyframes.ts';
import { t } from '../../i18n.ts';
import { announce } from '../../a11y.ts';
import { mountBodyPopover, pointAnchor, type BodyPopoverHandle } from '../../components/body-popover.ts';
import { easingToWire } from '../../lib/transitions.ts';
import type { IconName } from '../../lib/icons.ts';
import { boxTiming, fitKfSelection, indexOfId, kfBoxTrack, setKfTrack } from '../timeline-math.ts';
import type { Box } from '../timeline-math.ts';
import type { TpCtx } from './context.ts';

export function motionActionsOps(tp: TpCtx) {
  let copied: { key: string; transition: string | null } | null = null;
  let selectedId = '';
  let selected = new Set<number>();
  let refreshSelection: (() => void) | null = null;
  let fitPop: BodyPopoverHandle | null = null;
  const trackFor = (id: string, rows = tp.getBoxes()): KfTrack => kfBoxTrack(rows[indexOfId(rows, tp.cfg, id)], tp.cfg);
  const copyCurve = (value: string): void => {
    const key = kfEaseToken(value);
    copied = { key, transition: kfEaseKind(key) === 'bezier' ? kfEaseCss(key) : null };
    refreshSelection?.();
    announce(t('Curve copied'));
  };
  const writeChanged = (before: Box[], next: Box[]): boolean => {
    if (JSON.stringify(before) === JSON.stringify(next)) return false;
    tp.helpers.write(next);
    return true;
  };
  const pasteKeys = (ids: readonly string[], times?: readonly number[]): void => {
    if (!copied) return;
    const before = tp.getBoxes();
    let next = before;
    for (const id of ids) {
      const keys = trackFor(id, next);
      const wanted = times ? new Set(times) : null;
      next = setKfTrack(next, tp.cfg, id, keys.map(k => !wanted || wanted.has(k.t) ? { ...k, ease: copied!.key } : k));
    }
    if (writeChanged(before, next)) announce(t('Curve applied'));
  };
  const fit = (ids: readonly string[], ms: number, times?: readonly number[]): boolean => {
    const before = tp.getBoxes();
    let next = before;
    let selectedNext: number[] | null = null;
    for (const id of ids) {
      const row = before[indexOfId(before, tp.cfg, id)];
      const keys = kfBoxTrack(row, tp.cfg);
      if (keys.length < 2) continue;
      const wanted = times ?? keys.map(k => k.t);
      const duration = boxTiming(row, tp.cfg).dur;
      const result = fitKfSelection(keys, wanted, ms, duration === null ? KF_MAX_TIME_MS : duration * 1000);
      if (!result) return false;
      if (times) {
        const untouched = new Set(keys.filter(k => !wanted.includes(k.t)).map(k => k.t));
        selectedNext = result.filter(k => !untouched.has(k.t)).map(k => k.t);
      }
      next = setKfTrack(next, tp.cfg, id, result);
    }
    if (selectedNext) selected = new Set(selectedNext);
    if (writeChanged(before, next)) announce(t('Keyframe timing updated'));
    return true;
  };
  const fitFields = (host: HTMLElement, duration: number, apply: (ms: number) => boolean) => {
    const label = document.createElement('label'); label.className = 'tl-motion-duration';
    const title = document.createElement('span'); title.textContent = t('Duration (seconds)');
    const input = document.createElement('input'); input.type = 'number'; input.className = 'field-input tl-num';
    input.min = '0.001'; input.max = String(KF_MAX_TIME_MS / 1000); input.step = '0.001'; input.required = true; input.value = String(duration / 1000);
    label.append(title, input);
    const status = document.createElement('p'); status.className = 'tl-menu-sub'; status.setAttribute('role', 'status');
    const button = tp.helpers.actionBtn('tl-fit-keys', t('Fit keyframes to duration'), 'animate');
    const go = () => {
      if (!input.reportValidity()) return;
      const ms = Number(input.value) * 1000;
      status.textContent = apply(ms) ? '' : t('Choose a duration that stays inside the clip and keeps each keyframe at a different time.');
    };
    button.addEventListener('click', go);
    input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); go(); } });
    host.append(label, button, status);
    return { input, button };
  };
  const keyControls = (id: string, track: KfTrack): HTMLElement => {
    if (selectedId !== id) { selectedId = id; selected.clear(); }
    selected = new Set([...selected].filter(at => track.some(k => k.t === at)));
    const controls = document.createElement('div'); controls.className = 'tl-motion-actions';
    const count = document.createElement('span'); count.className = 'tl-menu-sub'; count.setAttribute('role', 'status');
    const all = tp.helpers.actionBtn('tl-select-keys', t('Select all keyframes'), 'layers');
    const copy = tp.helpers.actionBtn('tl-copy-curve', t('Copy curve'), 'clipboard');
    const paste = tp.helpers.actionBtn('tl-paste-curve', t('Apply copied curve to selected keys'), 'clipboard');
    controls.append(count, all, copy, paste);
    const fields = fitFields(controls, 1000, ms => fit([id], ms, [...selected]));
    const refresh = () => {
      count.textContent = t('{n} keyframes selected', { n: String(selected.size) });
      copy.disabled = selected.size !== 1; paste.disabled = !copied || !selected.size;
      fields.button.disabled = selected.size < 2; fields.input.disabled = selected.size < 2;
      const times = [...selected].sort((a, b) => a - b);
      if (times.length >= 2) fields.input.value = String((times[times.length - 1]! - times[0]!) / 1000);
      for (const check of controls.parentElement?.querySelectorAll<HTMLInputElement>('.tl-kf-select') ?? []) {
        check.checked = selected.has(Number(check.dataset.t));
      }
    };
    refreshSelection = refresh;
    all.addEventListener('click', () => {
      selected = selected.size === track.length ? new Set() : new Set(track.map(k => k.t));
      refresh();
    });
    copy.addEventListener('click', () => { const key = trackFor(id).find(k => selected.has(k.t)); if (key && selected.size === 1) copyCurve(key.ease); });
    paste.addEventListener('click', () => pasteKeys([id], [...selected]));
    refresh();
    return controls;
  };
  const keyCheckbox = (id: string, at: number, label: string): HTMLInputElement => {
    const input = document.createElement('input'); input.type = 'checkbox'; input.className = 'tl-kf-select'; input.dataset.t = String(at);
    input.setAttribute('aria-label', t('Select keyframe at {t}', { t: label })); input.checked = selectedId === id && selected.has(at);
    input.addEventListener('change', () => {
      if (selectedId !== id) { selectedId = id; selected.clear(); }
      if (input.checked) selected.add(at); else selected.delete(at);
      refreshSelection?.();
    });
    return input;
  };
  const animatedIds = (ids: readonly string[], minimum = 1): string[] => ids.filter(id => trackFor(id).length >= minimum);
  const openFit = (ids: string[], trigger?: HTMLElement): void => {
    fitPop?.close();
    const point = pointAnchor(); const rect = (trigger ?? tp.editBtn).getBoundingClientRect();
    point.x = rect.left; point.y = rect.bottom; point.delegate = trigger ?? tp.editBtn;
    fitPop = mountBodyPopover(point, (el, pop) => {
      const hint = document.createElement('p'); hint.className = 'tl-menu-sub';
      hint.textContent = t('Fit the keyframes of each selected clip. The first keyframe stays in place.'); el.append(hint);
      const spans = ids.map(id => trackFor(id)).filter(keys => keys.length >= 2).map(keys => keys[keys.length - 1]!.t - keys[0]!.t);
      return fitFields(el, Math.max(1, ...spans), ms => {
        if (!fit(ids, ms)) return false;
        pop.close(true); return true;
      }).input;
    }, { className: 'folder-menu tl-menu tl-motion-fit', role: 'dialog', ariaLabel: t('Fit keyframes to duration'), capture: true, position: tp.menus.menuPosition });
    fitPop.open();
  };
  const pasteTransition = (ids: readonly string[], field: string): void => {
    if (!copied?.transition || !field) return;
    const before = tp.getBoxes(); const wanted = new Set(ids);
    const next = before.map(row => wanted.has(String(row[tp.cfg.idField])) ? { ...row, [field]: copied!.transition } : row);
    if (writeChanged(before, next)) announce(t('Curve applied'));
  };
  return {
    copyCurve, pasteKeys, keyControls, keyCheckbox,
    menuItems(ids: string[], add: (label: string, glyph: IconName, run: () => void, sub?: string) => void, anchor?: HTMLElement): void {
      const keyed = animatedIds(ids);
      if (ids.length === 1 && keyed.length) {
        add(t('Copy first keyframe curve'), 'clipboard', () => copyCurve(trackFor(ids[0]!)[0]!.ease));
      }
      if (copied && keyed.length) add(t('Apply copied curve to keyframes'), 'clipboard', () => pasteKeys(keyed), t('Updates every keyframe in the selected animated clips.'));
      const fitted = animatedIds(ids, 2);
      if (fitted.length) add(t('Fit keyframes to duration…'), 'animate', () => openFit(fitted, anchor));
      for (const [field, copyLabel, pasteLabel] of [
        [tp.cfg.enterEaseField, t('Copy entrance curve'), t('Apply copied entrance curve')],
        [tp.cfg.exitEaseField, t('Copy exit curve'), t('Apply copied exit curve')],
      ]) {
        if (!field) continue;
        if (ids.length === 1) {
          const row = tp.getBoxes()[indexOfId(tp.getBoxes(), tp.cfg, ids[0]!)];
          const wire = easingToWire(row?.[field]);
          if (wire) add(copyLabel!, 'clipboard', () => copyCurve(wire));
        }
        if (copied?.transition) add(pasteLabel!, 'clipboard', () => pasteTransition(ids, field));
      }
    },
    hasCurve: () => copied !== null,
    close(): void { fitPop?.close(); },
    destroy(): void { fitPop?.close(); refreshSelection = null; selected.clear(); copied = null; },
  };
}
