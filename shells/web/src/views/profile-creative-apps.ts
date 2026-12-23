// SPDX-License-Identifier: MPL-2.0
/**
 * The apps in Settings > Connected services > Design apps: one row for each app found
 * on this computer (desktop app only), then the palette as a file for the rest.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { t, tRaw } from '../i18n.ts';
import { escape as escapeText } from '../utils.ts';
import { announce } from '../a11y.ts';
import { icon } from '../lib/icons.ts';
import { isTauriMobileShell, isTauriShell } from '../lib/instance-choice.ts';
import { tauriInvoke, type TauriInvoke } from '../lib/nearby-boot.ts';
import {
  addToCreativeApp, brandPalette, detectCreativeApps, PALETTE_FILES, removeFromCreativeApp,
  type BrandPalette, type CreativeApp, type PaletteFileKind,
} from '../lib/creative-apps.ts';

const mark = (name: 'monitor' | 'palette'): string => `<span class="profile-mark" aria-hidden="true">${icon(name)}</span>`;

function appRow(app: CreativeApp): string {
  const button = (act: 'add' | 'remove', label: string): string =>
    `<button type="button" class="btn btn--sm${act === 'remove' ? ' btn--ghost' : ''}" data-creative-${act}="${escapeText(app.id)}" aria-label="${escapeText(`${app.name}: ${label}`)}">${escapeText(label)}</button>`;
  const end = {
    'new-app': `<span class="profile-row-value">${t('Open it once first')}</span>`,
    none: button('add', t('Add colours')),
    current: `<span class="profile-row-tag">${t('Added')}</span>${button('remove', t('Remove'))}`,
    older: `${button('add', t('Update'))}${button('remove', t('Remove'))}`,
    edited: `<span class="profile-row-value">${t('Changed by you')}</span>`,
  }[app.state];
  return `<li class="profile-row profile-app-row" data-creative-app="${escapeText(app.id)}">${mark('monitor')}<span class="profile-row-name">${escapeText(app.name)}</span>${end}</li>`;
}

function fileRow(file: (typeof PALETTE_FILES)[number], found: ReadonlySet<string>): string {
  // An app with its own row above needs no file.
  const apps = file.apps.filter(name => !found.has(name));
  if (!apps.length) return '';
  const names = apps.join(', ');
  return `<li class="profile-row profile-app-row">${mark('palette')}<span class="profile-row-name">${escapeText(names)}</span>
    <button type="button" class="btn btn--sm" data-creative-file="${file.kind}" aria-label="${escapeText(tRaw('Download {file} for {apps}', { file: file.ext, apps: names }))}">${icon('download')}<span>${file.ext}</span></button></li>`;
}

/** Fill `body` and wire its buttons. `invoke` is the desktop app's; without one only files are offered. */
export async function mountCreativeApps(body: HTMLElement, host: HostV1, invoke: TauriInvoke | null = isTauriShell() && !isTauriMobileShell() ? tauriInvoke() : null): Promise<void> {
  const palette: BrandPalette | null = await brandPalette(host);
  if (!palette) { body.innerHTML = `<p class="profile-row-desc">${t('This design system has no colours yet.')}</p>`; return; }

  const paint = async (): Promise<void> => {
    const apps = invoke ? await detectCreativeApps(invoke, palette).catch(() => []) : [];
    const found = new Set(apps.map(app => app.name));
    body.innerHTML = `<ul class="profile-rows profile-app-list">${apps.map(appRow).join('')}${PALETTE_FILES.map(file => fileRow(file, found)).join('')}</ul>`;
  };
  /** Show the outcome under its own row and tell a screen reader. */
  const say = (row: Element | null | undefined, text: string): void => {
    body.querySelector('.profile-app-note')?.remove();
    row?.insertAdjacentHTML('beforeend', `<span class="profile-app-note">${escapeText(text)}</span>`);
    announce(text);
  };

  body.onclick = async (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    const { creativeAdd, creativeRemove, creativeFile } = button.dataset;
    const id = creativeAdd ?? creativeRemove;
    button.disabled = true;
    let note = '';
    try {
      if (creativeFile) {
        const { blob, filename } = await palette.file(creativeFile as PaletteFileKind);
        await host.export.download(blob, filename);
        announce(tRaw('Palette downloaded as {filename}', { filename }));
      } else if (id && invoke) {
        const name = button.closest('li')?.querySelector('.profile-row-name')?.textContent ?? '';
        await (creativeAdd ? addToCreativeApp : removeFromCreativeApp)(invoke, id, palette);
        note = tRaw(creativeAdd ? 'Added. If {app} is open, restart it to see the colours.' : 'Removed from {app}.', { app: name });
      }
    } catch (error) {
      note = typeof error === 'string' ? error : t('Couldn’t export the palette.');
    }
    button.disabled = false;
    if (!id) { if (note) say(button.closest('li'), note); return; }
    // Draw the row as it is now, then put the keyboard back on its button.
    await paint();
    const again = body.querySelector<HTMLElement>(`[data-creative-remove="${id}"], [data-creative-add="${id}"]`);
    again?.focus();
    say(again?.closest('li') ?? body.querySelector(`[data-creative-app="${id}"]`), note);
  };
  await paint();
}
