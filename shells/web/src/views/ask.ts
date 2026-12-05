// SPDX-License-Identifier: MPL-2.0
/**
 * Ask Lolly (#/ask) - the in-app help surface (plans/103 M0).
 *
 * A routed utility view like the Colour Lab or Script Audio: no tab, the shared
 * back pill, and its OWN composer rather than the shell search bar. You type a
 * question; the answer is a VERBATIM documentation section (extracted full text,
 * not the search snippet) with a citation and an open-in-docs link, followed by
 * any in-app places the same query matches (tools, settings, projects…) as
 * navigate-only buttons. Nothing is generated - the words are the docs' own.
 *
 * The transcript is session memory (lib/ask/session.ts): it survives a spotlight
 * → #/ask re-ask and a Back into the view, and dies on reload. A #/ask?q= seed
 * (from the spotlight "Ask Lolly:" row) is asked once on mount; the composer then
 * answers in place without touching the URL - the hash is the entry seed only.
 */import '../styles/parts/ask.css';
import { escape } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { t, tRaw } from '../i18n.ts';
import { armViewEnter } from '../view-enter.ts';
import { backHomeHtml, mountBackPill } from '../components/back-pill.ts';
import { createThemeToggle } from '../components/theme-toggle.ts';
import { attachProfileMenu } from '../components/profile-menu.ts';
import { mountHomeFab } from '../components/home-fab.ts';
import { mountAskPanel } from '../components/ask-panel.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';

/** The Ask view drives the theme toggle + forwards the host to the provider
 *  registrar; HostV1 covers both. */
type AskHost = HostV1;

export async function mountAsk(viewEl: HTMLElement, host: AskHost, params: string): Promise<void> {
  document.title = tRaw('{name} - Lolly', { name: t('Ask Lolly') });

  viewEl.innerHTML = `
    ${backHomeHtml()}
    <div class="ask-topright" data-topright>
      <a href="#/settings" class="ask-top-btn ask-profile-link" aria-label="${escape(t('Open settings'))}" title="${escape(t('Settings'))}">${icon('user')}</a>
    </div>
    <div class="platform-layout ask-layout">
      <header class="plat-header">
        <h1 class="plat-title">${t('Ask Lolly')}</h1>
        <div class="plat-header-text">
          <p class="plat-sub">${t('Answers come from the docs, nothing you write leaves this device')}</p>
        </div>
      </header>
    </div>`;
  mountBackPill(viewEl);
  mountHomeFab(viewEl);
  // The theme switcher (icon-only cycle: light → dark → brand), styled locally as
  // .ask-top-btn - the profile link sits beside it (both top-right).
  viewEl.querySelector('[data-topright]')?.prepend(createThemeToggle(host, { className: 'ask-top-btn ask-theme-btn' }));
  // On mobile the profile pill becomes the consolidated menu (theme / Home /
  // Language / settings) and the standalone home FAB hides (overrides.css) -
  // one stable anchor instead of the wandering top-left fab. Desktop unchanged.
  const detachProfileMenu = attachProfileMenu(viewEl.querySelector<HTMLElement>('.ask-profile-link'), host);

  // The conversation itself is the panel the reader window also mounts. A #/ask?q=
  // seed (from the spotlight "Ask Lolly:" row) is asked once; the composer then
  // answers in place without touching the URL.
  const query = new URLSearchParams(params);
  const seed = query.get('q')?.trim() ?? '';
  const panel = await mountAskPanel(viewEl.querySelector<HTMLElement>('.ask-layout')!, host, { seed, bench: query.has('bench') });
  if (!viewEl.isConnected) { panel.destroy(); detachProfileMenu(); return; }
  armViewEnter(viewEl, '.plat-header, .ask-composer');
  if (!seed) panel.focus();

  (viewEl as HTMLElement & { _cleanup?: () => void })._cleanup = () => {
    detachProfileMenu();
    panel.destroy();
  };
}
