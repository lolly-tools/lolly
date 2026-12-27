// SPDX-License-Identifier: MPL-2.0
/**
 * The top chrome shared by Tools and Catalog (component-audit rec 11 - the
 * `.gallery-topbar` + `.gallery-topright` + profile-pill cluster was hand-copied
 * between gallery.ts and assets.ts). Each view still owns its OWN popover
 * content (the gallery's sort/filter popover vs the catalog's view-options
 * popover - passed through `popover`) and its own extra trigger button(s)
 * (filter-fab / history-fab vs the view-options button - passed through
 * `right`); only the shell around them - the view-toggle, the language FAB,
 * the profile pill, and their wiring - is unified here.
 *
 * viewTopbarHtml() renders the markup; mountViewTopbar() wires the parts that
 * never vary: the language menu and the profile pill's mobile menu, plus an
 * optional deferred avatar fetch.
 *
 * Reconciled drift (gallery vs catalog, picked deliberately):
 * - Avatar timing differed - gallery resolves the headshot AFTER first paint
 *   (a blob fetch + createObjectURL that would otherwise delay the whole
 *   view), catalog resolved it before its first render. Both are still
 *   possible here: pass an already-resolved `profile.headshotUrl` to
 *   `viewTopbarHtml` (catalog's way), or a `headshotId` to `mountViewTopbar`
 *   for the deferred fetch-and-swap-in (gallery's way) - never both.
 * - The profile pill's markup itself already matched (name span always
 *   present; the `<img>` + `.has-avatar` are additive), so that needed no
 *   reconciling.
 */
import { escape } from '../utils.ts';
import { t } from '../i18n.ts';
import { viewToggle, syncViewToggleIndicator, type ViewToggleKey } from './view-toggle.ts';
import { searchFabHtml } from './search-bar.ts';
import { icon } from '../lib/icons.ts';
import { LOLLY_MARK_SVG } from '../lib/lolly-mark.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';

export interface ViewTopbarProfile {
  firstname?: string;
  /** Already-resolved avatar URL, if the caller has one at render time (catalog's way). */
  headshotUrl?: string;
}

export interface ViewTopbarHtmlOpts {
  /** Which tab is active in the Tools|Projects|Catalog toggle; null for a view that is
   *  none of them (the docs reader), which shows the tabs as plain ways out. */
  active: ViewToggleKey | null;
  /** View-specific trigger button(s) (filter-fab, history-fab, the view-options
   *  button…), rendered before the language FAB - the one part that's genuinely
   *  different between views. */
  right?: string;
  /** The view's own popover (filter popover / view-options popover…), rendered
   *  last inside `.gallery-topright` so it anchors off the same fixed cluster.
   *  The view wires its own open/close - this only places the markup. */
  popover?: string;
  profile: ViewTopbarProfile;
}

export function historyFabHtml(savedCount: number): string {
  const title = savedCount ? t('Saved sessions') : t('History');
  const label = savedCount ? t('Saved sessions ({n})', { n: savedCount }) : t('History');
  return `<button type="button" class="history-fab" title="${escape(title)}" aria-label="${escape(label)}">${icon('history')}<span class="history-fab-count" aria-hidden="true"${savedCount ? '' : ' hidden'}>${savedCount}</span></button>`;
}

export function syncHistoryFab(fab: HTMLElement | null, savedCount: number): void {
  if (!fab) return;
  const title = savedCount ? t('Saved sessions') : t('History');
  const label = savedCount ? t('Saved sessions ({n})', { n: savedCount }) : t('History');
  fab.title = title;
  fab.setAttribute('aria-label', label);
  const count = fab.querySelector<HTMLElement>('.history-fab-count');
  if (count) {
    count.textContent = String(savedCount);
    count.hidden = savedCount === 0;
  }
}

/** The `.gallery-topbar` shell: view-toggle + top-right cluster (right-slot
 *  buttons, synchronous workspace placeholder, profile pill, then the view's own popover). */
export function viewTopbarHtml(opts: ViewTopbarHtmlOpts): string {
  const { active, right = '', popover = '', profile } = opts;
  const hasAvatar = !!profile.headshotUrl;
  return `
    <div class="gallery-topbar">
      <div class="view-toggle-wrap">${viewToggle(active)}</div>
      <div class="gallery-topright">
        ${searchFabHtml()}
        ${right}
        <div class="workspace-pill" data-idle="1" data-workspace-placeholder="1" aria-hidden="true"><span class="workspace-pill-btn">${icon('users')}</span></div>
        <a href="#/settings" class="profile-link${hasAvatar ? ' has-avatar' : ''}" aria-label="${escape(t('Open settings'))}" aria-haspopup="menu" aria-expanded="false">${hasAvatar ? `<img class="profile-link-avatar" src="${escape(profile.headshotUrl!)}" alt="">` : ''}<span class="profile-link-mark" aria-hidden="true">${LOLLY_MARK_SVG}</span>${profile.firstname ? `<span class="profile-link-name">${escape(profile.firstname)}</span>` : ''}</a>
        ${popover}
      </div>
    </div>`;
}

export interface MountViewTopbarOpts {
  /** False leaves the wordmark out; the tabs still follow the page beneath them. */
  showBrandLogo?: boolean;
  /** Passed straight through to attachProfileMenu (saved-session count + history opener). */
  profileMenu?: { savedCount?: number; onHistory?: () => void };
  /** A headshot asset id to resolve AFTER first paint (gallery's pattern). Skip this
   *  when the caller already resolved `headshotUrl` for viewTopbarHtml (catalog's pattern) - 
   *  passing both would fetch a headshot the markup already shows. */
  headshotId?: string;
}

/** Wires the parts of the top bar that never vary between views: the language
 *  menu, the profile pill's mobile menu, and (optionally) a deferred avatar fetch. */
export function mountViewTopbar(viewEl: HTMLElement, host: HostV1, opts: MountViewTopbarOpts = {}): void {
  syncViewToggleIndicator(viewEl.querySelector<HTMLElement>('.gallery-topbar .view-toggle'), { scope: 'topbar' });
  const topbar = viewEl.querySelector<HTMLElement>('.gallery-topbar');
  if (topbar) void import('../lib/mobile-brand-logo.ts').then((m) => { if (topbar.isConnected) m.mountMobileBrandLogo(topbar, host, { logo: opts.showBrandLogo !== false }); }).catch(() => {});
  // The link is live before its menu chunk arrives. Remember a plain click
  // on this specific trigger so it cannot navigate to Settings or open a
  // different view's menu after a remount.
  const profile = viewEl.querySelector<HTMLAnchorElement>('.profile-link');
  if (profile) {
    let pending = false;
    const waitForMenu = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      pending = !pending;
    };
    profile.addEventListener('click', waitForMenu);
    void import('./profile-menu.ts').then(m => {
      profile.removeEventListener('click', waitForMenu);
      if (profile.isConnected) m.attachProfileMenu(profile, host, { ...opts.profileMenu, openOnAttach: pending });
    }, () => {
      profile.removeEventListener('click', waitForMenu);
      if (pending && profile.isConnected) location.href = profile.href;
    });
  }
  const topRight = viewEl.querySelector<HTMLElement>('.gallery-topright');
  if (topRight) {
    if (topbar && typeof ResizeObserver === 'function') {
      const view = topbar.closest<HTMLElement>('#view') ?? topbar;
      const updateWidth = (): void => {
        if (!topbar.isConnected || !view.contains(topRight)) { ro.disconnect(); return; }
        const w = Math.ceil(topRight.getBoundingClientRect().width);
        if (w > 0) view.style.setProperty('--topright-w', `${w}px`);
      };
      const ro = new ResizeObserver(updateWidth);
      ro.observe(topRight);
      updateWidth();
    }
    void import('./workspace-pill.ts').then((m) => {
      if (topRight.isConnected) m.mountWorkspacePill(topRight, host, { beforeSelector: '.profile-link' });
    }).catch(() => {});
  }

  // Off-first-paint avatar swap-in (gallery's pattern) - resolved OFF the first-paint path:
  // the headshot is a blob fetch + createObjectURL (and the stored object URL goes stale
  // across reloads, so it must be re-fetched by id) - awaiting it before the initial
  // innerHTML would delay the whole view. Fire-and-forget; a failure just leaves the
  // name-only pill standing. Re-queries `.profile-link` at resolve time (not captured
  // above) so a torn-down/replaced view can't be written into.
  if (opts.headshotId) {
    const headshotId = opts.headshotId;
    void host.assets.get(headshotId).then(res => {
      const url = res?.url;
      if (!url) return;
      const link = viewEl.querySelector<HTMLElement>('.profile-link');
      if (!link || !link.isConnected) return;
      let img = link.querySelector<HTMLImageElement>('.profile-link-avatar');
      if (!img) {
        img = document.createElement('img');
        img.className = 'profile-link-avatar';
        img.alt = '';
        link.prepend(img);
      }
      img.src = url;
      link.classList.add('has-avatar');
    }).catch(() => { /* no avatar - the name-only pill stands */ });
  }
}
