// SPDX-License-Identifier: MPL-2.0
import { announce } from '../a11y.ts';
import { t, tRaw } from '../i18n.ts';
import { copyText } from '../lib/copy-text.ts';
import { icon } from '../lib/icons.ts';

declare const __LOLLY_BUILD_DETAILS__: {
  shell: string;
  release?: string;
  development: boolean;
  revision: string;
  date: string;
};

/** Guests can read or copy this footer without an account or a network request. */
export function buildDetailsHtml(): string {
  if (typeof __LOLLY_BUILD_DETAILS__ === 'undefined') return '';
  const { shell, release, development, revision, date } = __LOLLY_BUILD_DETAILS__;
  const label = development ? tRaw('Development build') : tRaw('Build');
  const stamp = date.slice(0, 16).replace('T', ' ') + ' UTC';
  const details = [release, shell, stamp, revision].filter(Boolean).join(' · ');
  return `<footer class="profile-build-details"><small>${t('{label} · {details}', { label, details })}</small>
    <button type="button" class="btn btn--ghost" data-copy-build aria-label="${t('Copy build details')}" title="${t('Copy build details')}">${icon('duplicate')}</button></footer>`;
}

export function wireBuildDetails(root: HTMLElement): void {
  const footer = root.querySelector<HTMLElement>('.profile-build-details');
  footer?.querySelector('button')?.addEventListener('click', async () => {
    const text = footer.querySelector('small')?.textContent;
    if (text) announce(await copyText(text) ? t('Build details copied.') : t('Select the build details to copy them.'));
  });
}
