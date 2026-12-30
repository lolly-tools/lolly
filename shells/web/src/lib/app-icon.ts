// SPDX-License-Identifier: MPL-2.0
import { t } from '../i18n.ts';
import { tauriInvoke, type TauriInvoke } from './nearby-boot.ts';
import { isTauriMobileShell } from './native-shell.ts';

const choices = ['spearmint', 'spring', 'beach'] as const;

// Never mirror this into a synced profile. The OS can reject the request, or
// another scene may already have changed the icon since this view mounted.
export async function wireAppIcon(root: HTMLElement, invoke: TauriInvoke | null = tauriInvoke()) {
  const row = root.querySelector<HTMLElement>('[data-app-icons]');
  if (!invoke || !row) return;
  const title = root.ownerDocument.createElement('legend');
  title.textContent = isTauriMobileShell()
    ? t('App icon')
    : /Mac/.test(navigator.platform)
      ? t('Dock icon')
      : t('Window icon');
  const names = { spearmint: t('Spearmint'), spring: t('Spring'), beach: t('Beach') };
  const feedback = root.ownerDocument.createElement('span');
  feedback.setAttribute('role', 'status');
  const buttons = choices.map((choice) => {
    const button = root.ownerDocument.createElement('button');
    button.type = 'button';
    button.value = choice;
    const image = root.ownerDocument.createElement('img');
    image.alt = '';
    image.width = image.height = 52;
    image.src = '/icons/' + choice + '.png';
    button.append(image, names[choice]);
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') !== 'true') void refresh(choice);
    });
    return button;
  });
  let busy = false;
  async function refresh(choice?: string) {
    if (busy || !row || !invoke) return;
    busy = true;
    feedback.textContent = '';
    for (const button of buttons) button.disabled = true;
    try {
      const current = await invoke('app_icon', { choice: choice ?? null });
      if (!buttons.some((button) => button.value === current)) throw new Error('Unknown icon');
      for (const button of buttons)
        button.setAttribute('aria-pressed', String(button.value === current));
      row.hidden = false;
      if (choice && current !== choice) feedback.textContent = t('Could not change the icon.');
    } catch {
      if (choice) feedback.textContent = t('Could not change the icon.');
      else row.hidden = true;
    } finally {
      for (const button of buttons) button.disabled = false;
      busy = false;
    }
  }
  row.replaceChildren(title, ...buttons, feedback);
  const details = row.closest('details');
  details?.addEventListener('toggle', () => {
    if (details.open) void refresh();
  });
  if (!details || details.open) await refresh();
}
