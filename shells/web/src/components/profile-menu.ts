// SPDX-License-Identifier: MPL-2.0
/**
 * Profile menu - clicking the avatar/pill in the top-right cluster opens this
 * popover on every width (2026-08-26: was mobile-only; standardised across
 * desktop too so there's ONE consolidated place to switch theme, jump Home,
 * pick a language, etc.). It gathers what used to be scattered across the bar:
 * the theme switcher, Home, saved sessions (history), the language menu (opened
 * as a child popover off its row), and a link to the full Settings page. On
 * mobile the standalone history button, language FAB and "Profile" wordmark
 * also fold into it (hidden by CSS at <=640px).
 *
 * The avatar stays an `<a href="#/settings">` for no-JS / middle-click / open-in-
 * new-tab; the click handler preventDefaults and opens the menu instead, and the
 * full profile page is reachable from the menu's Settings row.
 *
 * attachProfileMenu(trigger, host, { savedCount, onHistory }) - wires `trigger`
 * (the .profile-link anchor). Returns a cleanup function that detaches listeners
 * and removes any open popover (the views call it on re-render / unmount).
 *
 * Mirrors the filter popover's conventions: Escape + outside-pointerdown close,
 * focus returns to the trigger.
 */
import { THEMES, THEME_LABELS, THEME_ICONS, currentTheme } from '../theme.ts';
import { setTheme, type SetThemeHost } from '../lib/set-theme.ts';
import { isThemeLockedByOrg } from '../lib/org-first-experience.ts';
import { escape, NAV_EVENTS } from '../utils.ts';
import { mountBodyPopover } from './body-popover.ts';
import { soundSwitchHtml, wireSoundSwitch } from './sound-toggle.ts';
import { LOLLY_MARK_SVG } from '../lib/lolly-mark.ts';
import { t, LANG_META, currentLang, docsAppHref, type LangSwitchHost } from '../i18n.ts';
import { attachDesignSystemMenu } from './design-system-menu.ts';
import type { SwitchHost } from '../lib/design-system/switch.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { homeHref, navigateHome } from '../lib/home-destination.ts';
import { navigateTo } from '../nav.ts';
import { configureNotifications, notificationCount, notificationNeedsYouCount, onNotificationsChange } from '../lib/notifications.ts';
import { icon } from '../lib/icons.ts';
import { historySettled } from '../lib/overlay-back.ts';
import { mountAccountMenu } from '../lib/account-slot.ts';
import { createSearchFab } from './search-bar.ts';
import { hasConnectedWebHidGamepad, isWebHidGamepadSupported, requestWebHidGamepad } from '../lib/webhid-gamepad.ts';

// The chevron every navigation row wears (was hand-copied per row).
const CHEVRON = icon('chevronRight', { size: 15 });
const OPEN_ICON = icon('upload', { size: 16 });
const HISTORY_ICON = icon('history', { size: 16 });
const VERIFY_ICON = icon('shieldCheck', { size: 16 });
const DOCS_ICON = icon('help', { size: 16 });
const SETTINGS_ICON = icon('sliders', { size: 16 });
const CONTROLLER_ICON = icon('gamepad', { size: 16 });

interface DsMenuCacheEntry {
  label?: string;
  locked?: boolean;
}

const dsMenuCache = new WeakMap<object, DsMenuCacheEntry>();

function readCachedDs(host: object): DsMenuCacheEntry {
  let entry = dsMenuCache.get(host);
  if (!entry) {
    entry = {};
    dsMenuCache.set(host, entry);
  }
  return entry;
}

function shouldShowControllerMenuRow(): boolean {
  if (!isWebHidGamepadSupported()) return false;
  if (hasConnectedWebHidGamepad()) return true;
  if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
    try {
      if ([...(navigator.getGamepads() ?? [])].some(Boolean)) return true;
    } catch { /* ignore */ }
  }
  if (typeof location !== 'undefined') {
    const h = location.hash;
    if (h.startsWith('#/settings') || h.startsWith('#/profile')) return true;
  }
  return false;
}

// setTheme's weak profile slice (see folders.ts FolderProfile for the same
// no-index-signature pattern) plus switchLang's - the Language row hands the
// host to lang-menu's switchLang. Every caller passes a full HostV1 anyway.
type ProfileMenuHost = SetThemeHost & LangSwitchHost;

// The Sound/Neurospicy switch + the avatar headshot need a real assets API. The main
// views pass a full HostV1, but the two chrome slices (color-lab, /start) pass narrowed
// hosts - so detect a usable assets API at runtime rather than demanding it in the type,
// and simply omit those pieces when it isn't there.
type AssetsHost = ProfileMenuHost & { assets: HostV1['assets'] };
function hasAssets(h: ProfileMenuHost): h is AssetsHost {
  const a = (h as { assets?: unknown }).assets;
  return !!a && typeof (a as { get?: unknown }).get === 'function';
}

/** True when `node` sits inside the language popover this menu spawns - the
 *  body-popover `isInside` escape hatch, so a tap or Escape in the child
 *  doesn't dismiss this menu underneath it. */
function inLangMenu(node: Node | null): boolean {
  const el = node instanceof Element ? node : (node?.parentElement ?? null);
  return !!el?.closest('.lang-menu, .design-system-menu');
}

export function attachProfileMenu(
  triggerEl: HTMLElement | null,
  host: ProfileMenuHost,
  { savedCount = 0, onHistory }: { savedCount?: number; onHistory?: () => void } = {},
): () => void {
  if (!triggerEl) return () => {};
  const trigger = triggerEl; // const so closures see the narrowed (non-null) type
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');

  // The Language row's child popover detach - re-wired per open (render runs
  // fresh each time), torn down with the menu so the child can't outlive it.
  let detachLang: (() => void) | null = null;
  let detachDesignSystem: (() => void) | null = null;
  let detachAccount: (() => void) | null = null;
  void configureNotifications();
  const dsCache = readCachedDs(host);
  const tokensApi = (host as unknown as {
    tokens?: { active?(): Promise<{ label: string } | null>; isLocked?(): Promise<boolean> };
  }).tokens;
  if (dsCache.label === undefined) {
    void tokensApi?.active?.().then((a) => { if (a?.label) dsCache.label = a.label; }).catch(() => {});
  }
  if (dsCache.locked === undefined) {
    void tokensApi?.isLocked?.().then((locked) => { dsCache.locked = locked; }).catch(() => {});
  }
  const onDsChanged = (ev: Event) => {
    const label = (ev as CustomEvent<{ label?: string }>).detail?.label;
    if (typeof label === 'string' && label) dsCache.label = label;
    else void tokensApi?.active?.().then((a) => { if (a?.label) dsCache.label = a.label; }).catch(() => {});
  };
  if (typeof window !== 'undefined') window.addEventListener('lolly:design-system-changed', onDsChanged);
  const originalLabel = trigger.getAttribute('aria-label');
  const badge = document.createElement('span'); badge.className = 'notification-badge btn--primary'; badge.setAttribute('aria-hidden', 'true');
  trigger.append(badge);
  let notificationCountSlot: HTMLElement | null = null;
  const updateNotifications = () => {
    const needsYou = notificationNeedsYouCount();
    const total = notificationCount();
    badge.hidden = needsYou === 0; badge.textContent = needsYou > 99 ? '99+' : String(needsYou);
    trigger.setAttribute('aria-label', needsYou ? t('Profile and settings, {count} notifications', { count: String(needsYou) }) : originalLabel ?? t('Profile and settings'));
    if (notificationCountSlot?.isConnected) { notificationCountSlot.textContent = String(total); notificationCountSlot.hidden = total === 0; }
  };

  const popover = mountBodyPopover(trigger, (el, pop) => {
    const theme = currentTheme();
    const themeLocked = isThemeLockedByOrg();
    const hasActivityHistory = Boolean(
      (host as unknown as { state?: { history?: { activity?: unknown } } }).state?.history?.activity,
    );
    const cachedLabel = dsCache.label ?? '';
    const hideBrandSetup = dsCache.locked === true;
    const showController = shouldShowControllerMenuRow();
    // nosemgrep: lolly-href-escape-is-not-scheme-validation - literal docsAppHref('index') route
    const docsHref = escape(docsAppHref('index'));
    el.innerHTML = `
      ${themeLocked ? '' : `<div class="profile-menu-theme" role="group" aria-label="${escape(t('Theme'))}">
        ${THEMES.map(seg => { const name = escape(t(THEME_LABELS[seg] ?? seg)); return `<button type="button" class="profile-menu-seg" role="menuitemradio" data-theme-seg="${seg}" aria-checked="${seg === theme}" aria-label="${name}" title="${name}">${THEME_ICONS[seg]}</button>`; }).join('')}
      </div>`}
      ${hasAssets(host) ? `<div class="profile-menu-sound">${soundSwitchHtml()}</div>` : ''}
      <button type="button" class="profile-menu-item" role="menuitem" data-act="notifications">
        <span>${t('Notifications')}</span><span class="profile-menu-count" data-notification-count${notificationCount() ? '' : ' hidden'}>${notificationCount()}</span>
      </button>
      <a class="profile-menu-item" role="menuitem" href="/#/" data-act="home">
        <span>${t('Home')}</span>
        ${CHEVRON}
      </a>
      <button type="button" class="profile-menu-item" role="menuitem" data-act="open" data-open-file data-sfx="click" title="${escape(t('Open a file - import a .lolly, design or image'))}">
        <span>${t('Open…')}</span>
        ${OPEN_ICON}
      </button>
      ${savedCount ? `<button type="button" class="profile-menu-item" role="menuitem" data-act="history">
        <span>${t('Saved sessions')}</span><span class="profile-menu-count">${savedCount}</span>
      </button>` : hasActivityHistory ? `<a class="profile-menu-item" role="menuitem" href="#/history" data-act="history-link">
        <span>${t('History')}</span>
        ${HISTORY_ICON}
      </a>` : ''}
      <div class="profile-menu-sep" role="separator"></div>
      <button type="button" class="profile-menu-item" role="menuitem" data-act="lang" aria-haspopup="menu" aria-expanded="false">
        <span>${t('Language')}</span><span class="profile-menu-count">${escape(LANG_META[currentLang()].nativeName)}</span>
      </button>
      <button type="button" class="profile-menu-item" role="menuitem" data-act="design-system" aria-haspopup="menu" aria-expanded="false">
        <span>${t('Design system')}</span><span class="profile-menu-count" data-ds-label${cachedLabel ? '' : ' hidden'}>${escape(cachedLabel)}</span>
      </button>
      ${hideBrandSetup ? '' : `<a class="profile-menu-item" role="menuitem" href="#/start" data-act="brand">
        <span>${t('Design System Setup')}</span>
        ${CHEVRON}
      </a>`}
      <div class="profile-menu-sep" role="separator"></div>
      <a class="profile-menu-item" role="menuitem" href="#/verify" data-act="verify" data-sfx="verify">
        <span>${t('Verify')}</span>
        ${VERIFY_ICON}
      </a>
      <a class="profile-menu-item" role="menuitem" href="${docsHref}" data-act="docs">
        <span>${t('Docs')}</span>
        ${DOCS_ICON}
      </a>
      ${showController ? `<button type="button" class="profile-menu-item" role="menuitem" data-act="controller" title="${escape(t('Pair a Bluetooth game controller in Chrome'))}">
        <span>${hasConnectedWebHidGamepad() ? t('Controller connected') : t('Connect controller…')}</span>
        ${CONTROLLER_ICON}
      </button>` : ''}
      <a class="profile-menu-item" role="menuitem" href="#/settings" data-act="settings">
        <span>${t('Settings')}</span>
        ${SETTINGS_ICON}
      </a>`;

    const account = document.createElement('div');
    account.className = 'org-account-menu';
    detachAccount = mountAccountMenu(account, { trigger, close: returnFocus => pop.close(returnFocus), reopen: () => pop.open() });
    if (account.childElementCount) el.append(account);

    notificationCountSlot = el.querySelector('[data-notification-count]');
    el.querySelector('[data-act="notifications"]')?.addEventListener('click', () => {
      pop.close(true);
      void Promise.all([import('./notification-center.ts'), historySettled()]).then(([module]) => {
        if (trigger.isConnected) module.openNotifications(trigger);
      });
    });

    // Theme: apply immediately + persist to the profile (canonical store), like the
    // profile view's segmented control. Keep the menu open so it can be re-tried.
    // The theme id rides on data-theme-seg, NOT data-theme: tokens.css scopes every theme
    // variable via the [data-theme="…"] attribute selector, so a data-theme on each button
    // would re-scope the tokens onto it (its --muted-foreground etc. would resolve in the
    // button's OWN theme) - making the "Light" label render in light theme's dark grey,
    // near-invisible on a dark menu. Matching the other segments' data-*-seg keeps that off.
    // The theme segments form a radio group: use a roving tabindex so Tab treats the
    // whole group as one stop (landing on the checked segment) and Arrow keys move
    // between segments. focus-trap skips the tabindex="-1" segments, so Tab steps
    // straight past the group to the menu items below.
    const segs = [...el.querySelectorAll<HTMLElement>('[data-theme-seg]')];
    const checkedSeg = segs.find(b => b.getAttribute('aria-checked') === 'true') ?? segs[0];
    const rove = (active: HTMLElement, focus = true): void => {
      segs.forEach(b => { b.tabIndex = b === active ? 0 : -1; });
      if (focus) active.focus();
    };
    if (checkedSeg) rove(checkedSeg, false);

    const themeGroup = el.querySelector<HTMLElement>('.profile-menu-theme');
    themeGroup?.addEventListener('click', async (e) => {
      if (isThemeLockedByOrg()) return;
      const btn = (e.target as Element).closest<HTMLElement>('[data-theme-seg]');
      if (!btn) return;
      const next = btn.dataset.themeSeg!;
      segs.forEach(b => b.setAttribute('aria-checked', String(b.dataset.themeSeg === next)));
      rove(btn, false);   // the newly-checked segment becomes the group's single tab stop
      await setTheme(host, next);   // theme switch always sings - including this mobile profile-menu path
    });
    // Roving arrow-key navigation between the radio segments (Up/Left ←, Down/Right →), wrapping.
    themeGroup?.addEventListener('keydown', (e) => {
      if (!segs.length || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const i = segs.indexOf(document.activeElement as HTMLElement);
      if (i < 0) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      rove(segs[(i + step + segs.length) % segs.length]!);
    });

    // Sound + Neurospicy switch (the same unified control the view-option popovers
    // carry) - rendered + wired only when the host can supply loop bytes. Cast:
    // SetThemeHost's profile.set is optional, wireSoundSwitch wants it required.
    if (hasAssets(host)) wireSoundSwitch(el, host as unknown as Parameters<typeof wireSoundSwitch>[1]);

    // Open uses the document-level capture listener on [data-open-file] in main.ts;
    // close without returning focus so the OS file picker keeps focus.
    el.querySelector('[data-act="open"]')?.addEventListener('click', () => pop.close(false));
    el.querySelector('[data-act="history"]')?.addEventListener('click', () => {
      pop.close();
      onHistory?.();
    });
    el.querySelector('[data-act="history-link"]')?.addEventListener('click', () => pop.close());
    const home = el.querySelector<HTMLAnchorElement>('[data-act="home"]');
    home?.setAttribute('href', homeHref());
    home?.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return;
      e.preventDefault(); pop.close(); navigateHome(navigateTo);
    });
    // The active design system's label (plans/186): read async, filled in place,
    // so the row costs the menu nothing at open. The active
    // label updates in place after a quick switch.
    const systemButton = el.querySelector<HTMLButtonElement>('[data-act="design-system"]')!;
    const switchHost = host as SwitchHost;
    if (switchHost.designSystems) detachDesignSystem = attachDesignSystemMenu(systemButton, switchHost);
    else systemButton.disabled = true;
    void tokensApi?.active?.()
      .then(a => {
        if (!a?.label) return;
        dsCache.label = a.label;
        const slot = el.querySelector<HTMLElement>('[data-ds-label]');
        if (slot) { slot.textContent = a.label; slot.hidden = false; }
      })
      .catch(() => { /* The picker reports registry availability separately. */ });
    el.querySelector('[data-act="brand"]')?.addEventListener('click', () => pop.close());
    // A workspace that locks its design system has nothing to set up here; the row
    // read as an invitation to change what the organisation owns (plan 320 J11).
    void tokensApi?.isLocked?.().then(locked => {
      dsCache.locked = locked;
      if (locked) el.querySelector('[data-act="brand"]')?.remove();
    }, () => { /* the row stays */ });
    el.querySelector('[data-act="verify"]')?.addEventListener('click', () => pop.close());
    el.querySelector('[data-act="docs"]')?.addEventListener('click', () => pop.close());
    el.querySelector('[data-act="controller"]')?.addEventListener('click', () => {
      pop.close(false);
      void import('../lib/gamepad-focus.ts').then(m => m.initGamepadFocus());
      void requestWebHidGamepad();
    });
    el.querySelector('[data-act="settings"]')?.addEventListener('click', () => pop.close());

    // Language opens the full lang-menu popover as a CHILD anchored off this
    // row (mountBodyPopover's documented spawns-popovers case - `isInside`
    // below keeps this menu open under it and yields Escape to it). Same lazy
    // import as view-topbar's fab wiring: the chunk loads while the menu is
    // open, so the row wires within ~ms of first paint.
    const langBtn = el.querySelector<HTMLElement>('[data-act="lang"]');
    if (langBtn) {
      void import('./lang-menu.ts').then((m) => {
        if (langBtn.isConnected) detachLang = m.attachLangMenu(langBtn, host);
      });
    }

    // Contain keyboard focus: wrap Tab/Shift+Tab within the menu, moving initial
    // focus to the checked theme segment. inertBackground is off - the avatar
    // trigger lives in the branch that would get inerted, and inert cascades with
    // no way for a descendant to opt back out, which would kill the trigger's
    // re-tap-to-close affordance (and looks like the whole page is stuck).
    return checkedSeg ?? el.querySelector<HTMLElement>('.profile-menu-item') ?? el;
  }, {
    className: 'profile-menu',
    ariaLabel: escape(t('Profile and settings')),
    // No onResize override: body-popover's default re-runs position() so the menu
    // just re-anchors on resize (it's a valid control at every width now).
    // The Language row's child popover is a body sibling - own it (see inLangMenu).
    isInside: inLangMenu,
    // Close the child with the parent, whichever route closed it (Escape,
    // outside tap, route change) - detachLang's cleanup closes the child popover.
    onClose: () => { detachLang?.(); detachLang = null; detachDesignSystem?.(); detachDesignSystem = null; detachAccount?.(); detachAccount = null; },
  });

  const onClick = (e: MouseEvent) => {
    // Left-click on every width opens the consolidated menu; a modified click
    // (middle/cmd/ctrl/shift - open in new tab, etc.) falls through to the
    // anchor's href so #/settings is still directly reachable.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    popover.isOpen() ? popover.close(true) : popover.open();
  };
  trigger.addEventListener('click', onClick);
  const offNotifications = onNotificationsChange(updateNotifications); updateNotifications();

  let navigationTimer: ReturnType<typeof setTimeout> | undefined;
  const detach = () => {
    if (navigationTimer) clearTimeout(navigationTimer);
    NAV_EVENTS.forEach(event => { window.removeEventListener(event, afterNavigation); });
    if (typeof window !== 'undefined') window.removeEventListener('lolly:design-system-changed', onDsChanged);
    offNotifications(); badge.remove();
    if (originalLabel === null) trigger.removeAttribute('aria-label'); else trigger.setAttribute('aria-label', originalLabel);
    popover.close(); trigger.removeEventListener('click', onClick);
  };
  const afterNavigation = () => {
    if (navigationTimer) clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => { if (!trigger.isConnected) detach(); }, 1000);
  };
  NAV_EVENTS.forEach(event => { window.addEventListener(event, afterNavigation); });
  return detach;
}

/**
 * Append the profile FAB (icon-only `#/settings` link, skinned `.profile-fab` -
 * topbar.css, same box as `.theme-fab`) to a view's fixed top-right cluster and
 * attach the mobile menu to it - the mirror of theme-toggle.ts's mountThemeFab,
 * for the nav-less utility views (Dashboard, Verify, Convert, Spreadsheet,
 * Unpack, Script, /start, the Lab). Clicking it opens the consolidated menu at
 * every width; the cluster's own language + theme FABs hide against it at every
 * width too (overrides.css `.gallery-topright:has(.profile-fab, .profile-link)`).
 * A no-op when the cluster isn't present, like mountThemeFab.
 */
export function mountProfileFab(
  cluster: Element | null,
  host: ProfileMenuHost,
  opts: { className?: string } = {},
): void {
  if (!cluster) return;
  if (cluster.classList.contains('gallery-topright') && !cluster.querySelector('[data-spotlight-open]')) {
    cluster.prepend(createSearchFab());
  }
  const link = document.createElement('a');
  link.href = '#/settings';
  link.className = opts.className ?? 'profile-fab';
  link.setAttribute('aria-label', t('Open settings'));
  link.title = t('Profile');
  // The Lolly mark (then the user's headshot), same as the topbar pill - not a
  // generic person glyph. `.profile-fab svg` centres the mark; `.profile-fab-avatar`
  // (topbar.css) fills the square once a headshot loads.
  paintProfileMark(link, host, LOLLY_MARK_SVG, 'profile-fab-avatar');
  cluster.appendChild(link);
  attachProfileMenu(link, host);
}

/**
 * Paint a profile trigger with the Lolly mark, then swap in the user's headshot
 * off the first-paint path - it's a blob fetch by id (its object URL goes stale
 * across reloads), so keep it off first paint; a failure leaves the mark. Shared
 * by the pill (`.profile-link-mark` / `.profile-link-avatar`) and the square FAB
 * (`.profile-fab-avatar`); each surface skins `markHtml` + `avatarClass` its way.
 */
function paintProfileMark(
  link: HTMLAnchorElement,
  host: ProfileMenuHost,
  markHtml: string,
  avatarClass: string,
): void {
  link.innerHTML = markHtml;
  if (!hasAssets(host)) return;
  void host.profile.get().then(p => {
    const hid = (p as { headshot?: { id?: string } }).headshot?.id;
    if (!hid) return;
    void host.assets.get(hid).then(res => {
      if (!res?.url || !link.isConnected) return;
      let img = link.querySelector<HTMLImageElement>(`.${avatarClass}`);
      if (!img) { img = document.createElement('img'); img.className = avatarClass; img.alt = ''; link.prepend(img); }
      img.src = res.url;
      link.classList.add('has-avatar');
    }).catch(() => { /* no avatar - the mark stands */ });
  }).catch(() => { /* no profile - the mark stands */ });
}

/**
 * Build a standalone, icon-only profile control (the `.profile-link` avatar the
 * topbar uses, no name) wired to the consolidated menu, and RETURN it - for surfaces
 * that dock it themselves rather than into a `.gallery-topright` cluster (the canvas
 * zoom HUD in the tool editor). Renders the Lolly-mark immediately, then swaps in the
 * user's headshot off the first-paint path (like mountViewTopbar's deferred fetch).
 */
export function createProfileControl(host: ProfileMenuHost, opts: { className?: string } = {}): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = '#/settings';
  link.className = `profile-link${opts.className ? ` ${opts.className}` : ''}`;
  link.setAttribute('aria-label', t('Open settings'));
  paintProfileMark(link, host, `<span class="profile-link-mark" aria-hidden="true">${LOLLY_MARK_SVG}</span>`, 'profile-link-avatar');
  attachProfileMenu(link, host);
  return link;
}
