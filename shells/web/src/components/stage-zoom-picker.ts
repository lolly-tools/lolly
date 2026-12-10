// SPDX-License-Identifier: MPL-2.0
import { t } from '../i18n.ts';

interface ZoomActions {
  fit(): void;
  step(dir: -1 | 1): void;
  zoomTo(scale: number): void;
}

/** The platform picker handles touch, keyboard navigation and dismissal. Its
 * closed face reports the canvas scale even between the preset values. */
export function createStageZoomPicker(actions: ZoomActions) {
  const el = document.createElement('select');
  el.className = 'stage-nav-level';
  el.setAttribute('aria-label', t('Zoom level'));
  el.title = t('Zoom level');
  const add = (value: string, label: string) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    el.append(option);
    return option;
  };
  const current = add('current', t('Fit'));
  current.hidden = true;
  add('fit', t('Fit'));
  add('out', t('Zoom out'));
  add('in', t('Zoom in'));
  for (const percent of [25, 50, 100, 200, 400]) add(String(percent), `${percent}%`);
  el.addEventListener('change', () => {
    const choice = el.value;
    el.value = 'current';
    if (choice === 'fit') actions.fit();
    else if (choice === 'out' || choice === 'in') actions.step(choice === 'in' ? 1 : -1);
    else if (Number(choice) > 0) actions.zoomTo(Number(choice) / 100);
  });
  return {
    el,
    update(scale: number) {
      const label = scale > 0 ? `${Math.round(scale * 100)}%` : t('Fit');
      if (current.textContent !== label) current.textContent = label;
    },
  };
}
