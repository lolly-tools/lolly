// SPDX-License-Identifier: MPL-2.0
/**
 * Cycle through themes and save the selection to the profile. Standalone views
 * such as Colour Lab supply their own button class.
 */
import { THEMES, THEME_LABELS, THEME_ICONS, nextTheme, currentTheme } from '../theme.ts';
import { setTheme, type SetThemeHost as ThemeToggleHost } from '../lib/set-theme.ts';
import { isThemeLockedByOrg, onOrgFirstExperienceChange } from '../lib/org-first-experience.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { t, tRaw } from '../i18n.ts';
import { segHtml, wireSeg } from '../lib/seg.ts';

export function createThemeToggle(
  host: ThemeToggleHost,
  opts: { className?: string } = {},
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = opts.className ?? 'stage-nav-btn stage-nav-theme';

  // Widened views: the stored theme is an arbitrary string until validated.
  const icons: Record<string, string> = THEME_ICONS;
  const labels: Record<string, string> = THEME_LABELS;
  const paint = (theme: string) => {
    btn.dataset.theme = theme;
    btn.innerHTML = icons[theme] ?? '';
    const label = tRaw('Theme: {name} - switch theme', { name: t(labels[theme] ?? theme) });
    btn.setAttribute('aria-label', label);
    btn.title = label;
  };
  paint(currentTheme());
  btn.hidden = isThemeLockedByOrg();
  if (typeof WeakRef === 'function') {
    const ref = new WeakRef(btn);
    const off = onOrgFirstExperienceChange(() => {
      const target = ref.deref();
      if (!target) { off(); return; }
      target.hidden = isThemeLockedByOrg();
    });
  }

  btn.addEventListener('click', async () => {
    if (isThemeLockedByOrg()) return;
    const theme = nextTheme(currentTheme());
    paint(theme);
    if (!prefersReducedMotion() && !document.documentElement.hasAttribute('data-perf-ui')) {
      btn.querySelector('svg')?.animate?.(
        [{ transform: 'rotate(-28deg) scale(0.86)' }, { transform: 'none' }],
        { duration: 220, easing: 'cubic-bezier(.22, 1, .36, 1)' },
      );
    }
    await setTheme(host, theme);
  });

  return btn;
}

/**
 * Append the theme-cycle FAB (skinned `.theme-fab`, topbar.css) to a view's
 * fixed top-right cluster - the shared way the nav-less views (#/start,
 * Dashboard, Verify, Convert, Spreadsheet, PDF, Script) expose light/dark/brand
 * beside the home + language FABs, wherever there's real estate for it. A no-op
 * when the cluster isn't present, so a view that skips the row (or a loading
 * branch that has no cluster yet) simply doesn't get one.
 */
export function mountThemeFab(cluster: Element | null, host: ThemeToggleHost): void {
  if (cluster) cluster.appendChild(createThemeToggle(host, { className: 'theme-fab' }));
}

/**
 * The theme picker as a segmented control (Light / Dark / Brand) for a view-settings
 * popover - matching the `.view-seg` controls those popovers already carry (the gallery's
 * "Featured view", the catalog's "Favourites"). Returned as an HTML string so it drops
 * straight into the popover markup; wire the clicks with wireThemeSegment() once it's in
 * the DOM. `headClass` styles the section label to match the host popover: `filter-pop-head`
 * for the gallery/catalog popovers, `folder-menu-head` for the Projects view-opts menu.
 */
export function themeSegmentHtml(headClass = 'filter-pop-head'): string {
  if (isThemeLockedByOrg()) return '';
  const cur = currentTheme();
  // The shared segmented-control primitive (lib/seg.ts). `attr` stamps this control's
  // own `data-theme-seg` value-hook - which wireThemeSegment() keys off - alongside the
  // canonical `data-val`, so no markup fork is needed for it.
  return `<p class="${headClass}">${t('Theme')}</p>
      ${segHtml('theme', THEMES.map(th => ({ id: th, label: t(THEME_LABELS[th]) })), cur, t('Theme'), { attr: 'data-theme-seg' })}`;
}

/**
 * Wire a themeSegmentHtml() block within `root`: each button applies + persists its theme
 * (profile is canonical; applyTheme mirrors to localStorage + updates the PWA chrome colour)
 * and flips the pressed state in place. stopPropagation keeps the host popover from treating
 * the click as a select/dismiss. Call once after the popover is in the DOM.
 */
export function wireThemeSegment(root: ParentNode, host: ThemeToggleHost): void {
  for (const group of root.querySelectorAll<HTMLElement>('[data-be-seg="theme"]')) {
    wireSeg(group, { attr: 'data-theme-seg', stopPropagation: true, onChange: theme => { void setTheme(host, theme); } });
  }
}
