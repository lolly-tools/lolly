// SPDX-License-Identifier: MPL-2.0
/**
 * The apps in Settings > Connected services > Design apps. In the desktop app each app
 * found on this computer has one switch: on, Lolly keeps the brand's files in that app's
 * own folders. The rest is a file: downloaded, or shared to the app on a phone or tablet.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { t, tRaw } from '../i18n.ts';
import { escape as escapeText } from '../utils.ts';
import { announce } from '../a11y.ts';
import { icon } from '../lib/icons.ts';
import { isTauriMobileShell, isTauriShell } from '../lib/instance-choice.ts';
import { tauriInvoke, type TauriInvoke } from '../lib/nearby-boot.ts';
import {
  addToCreativeApp, brandPalette, keepCreativeApps, mobilePaletteFiles, PALETTE_FILES, PLACED_APPS, removeFromCreativeApp,
  updateCreativeApps, type BrandPalette, type CreativeApp, type PaletteFile, type PaletteFileKind,
} from '../lib/creative-apps.ts';

const mark = (name: 'monitor' | 'palette' | 'shapes'): string => `<span class="profile-mark" aria-hidden="true">${icon(name)}</span>`;

function appRow(app: CreativeApp, symbols: boolean): string {
  const id = escapeText(app.id);
  const what = app.state === 'edited' ? t('Changed by you')
    : app.state === 'gone' && app.follows ? t('Deleted by you')
    : app.id === 'blender' ? t('Colours and materials')
    : symbols && ['inkscape', 'krita'].includes(app.id) ? t('Colours, logos and icons')
    : t('Colours');
  const end = app.state === 'new-app'
    ? `<span class="profile-row-value">${t('Open it once first')}</span>`
    : `<input type="checkbox" role="switch" class="feature-flag-input" id="creative-${id}" data-creative-switch="${id}"${app.follows ? ' checked' : ''}><span class="feature-flag-switch" aria-hidden="true"></span>`;
  return `<li class="profile-row" data-creative-app="${id}"><label class="profile-app-row"${app.state === 'new-app' ? '' : ` for="creative-${id}"`}>${mark('monitor')}<span class="profile-row-name">${escapeText(app.name)}</span><span class="profile-row-value">${app.state === 'new-app' ? '' : what}</span>${end}</label></li>`;
}

function fileRow(file: PaletteFile, found: ReadonlySet<string>, share: boolean): string {
  // An app with its own row above needs no file, and once Lolly has found some apps, one
  // the computer does not have needs no offer.
  const apps = file.apps.filter(name => !found.size || !PLACED_APPS.has(name));
  if (!apps.length) return '';
  const names = apps.join(', ');
  const label = tRaw(share ? 'Share {file} with {apps}' : 'Download {file} for {apps}', { file: file.ext, apps: names });
  return `<li class="profile-row profile-app-row">${mark(file.kind === 'symbols' ? 'shapes' : 'palette')}<span class="profile-row-name">${escapeText(names)}</span>${file.kind === 'symbols' ? `<span class="profile-row-value">${t('Logos and icons')}</span>` : ''}
    <button type="button" class="btn btn--sm" data-creative-file="${file.kind}" aria-label="${escapeText(label)}">${icon(share ? 'share' : 'download')}<span>${share ? t('Share') : file.ext}</span></button></li>`;
}

/** Fill `body` and wire its buttons. `invoke` is the desktop app's; without one only files are offered. */
export async function mountCreativeApps(body: HTMLElement, host: HostV1, invoke: TauriInvoke | null = isTauriShell() && !isTauriMobileShell() ? tauriInvoke() : null): Promise<void> {
  const palette: BrandPalette | null = await brandPalette(host);
  if (!palette) { body.innerHTML = `<p class="profile-row-desc">${t('This design system has no colours yet.')}</p>`; return; }

  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const files = mobile ? mobilePaletteFiles(ua) : PALETTE_FILES;
  const canShare = (file: PaletteFile): boolean => mobile && !!host.export.share && host.export.canShare?.({ filename: `brand${file.ext}`, mime: 'application/octet-stream' }) === true;

  const paint = async (): Promise<void> => {
    const apps = invoke ? await updateCreativeApps(invoke, palette).catch(() => []) : [];
    const symbols = invoke ? !!(await palette.symbols().catch(() => null)) : true;
    const found = new Set(apps.map(app => app.name));
    body.innerHTML = `<ul class="profile-rows profile-app-list">${apps.map(app => appRow(app, symbols)).join('')}${files.map(file => fileRow(file, found, canShare(file))).join('')}</ul>`;
  };
  /** Show the outcome under its own row and tell a screen reader. */
  const say = (row: Element | null | undefined, text: string): void => {
    body.querySelector('.profile-app-note')?.remove();
    row?.insertAdjacentHTML('beforeend', `<span class="profile-app-note">${escapeText(text)}</span>`);
    announce(text);
  };

  body.onchange = async (event) => {
    const input = event.target as HTMLInputElement;
    const id = input.dataset.creativeSwitch;
    if (!id || !invoke) return;
    const app = input.closest('li')?.querySelector('.profile-row-name')?.textContent ?? '';
    input.disabled = true;
    let note: string;
    try {
      if (input.checked) {
        await addToCreativeApp(invoke, id, palette);
        keepCreativeApps(host, invoke);
        note = tRaw('Added, and kept up to date. Restart {app} to see the change.', { app });
      } else {
        await removeFromCreativeApp(invoke, id);
        note = tRaw('Removed from {app}.', { app });
      }
    } catch (error) {
      note = typeof error === 'string' ? error : tRaw('Lolly could not reach {app}.', { app });
    }
    // Draw the row as it is now, then put the keyboard back on its switch.
    await paint();
    const again = body.querySelector<HTMLElement>(`[data-creative-switch="${id}"]`);
    again?.focus();
    say(again?.closest('li') ?? body.querySelector(`[data-creative-app="${id}"]`), note);
  };
  body.onclick = async (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-creative-file]');
    if (!button || button.disabled) return;
    const file = files.find(one => one.kind === button.dataset.creativeFile as PaletteFileKind)!;
    button.disabled = true;
    try {
      const { blob, filename } = await palette.file(file.kind);
      const shared = canShare(file) && await host.export.share!(blob, { filename, mime: blob.type });
      if (!shared) { await host.export.download(blob, filename); announce(tRaw('Downloaded as {filename}', { filename })); }
    } catch {
      say(button.closest('li'), file.kind === 'symbols' ? t('This design system has no vector logos or icons yet.') : t('Couldn’t export the palette.'));
    }
    button.disabled = false;
  };
  await paint();
}
