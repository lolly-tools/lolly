// SPDX-License-Identifier: MPL-2.0
/**
 * The Tools | Utilities | Assets | Projects switch shown atop the gallery, the
 * utilities view, the projects view and the Assets view. Two coordinated forms:
 *
 * - Native links (`viewToggle()`, rendered by every listing view's topbar):
 *   pure markup - real hash links (`#/tools` tools, `#/u` utilities, `#/p` projects,
 *   `#/a` Assets), so the router's hashchange listener handles navigation; no
 *   JS wiring. Desktop shows icon+label; on mobile the label hides and the
 *   toggle shrinks to icons (topbar.css). The Utilities tab only renders while
 *   the 'Offline Utilities' feature flag is on - the same flag that gates the
 *   `#/u` route itself (main.ts redirects to the gallery when it's off).
 *
 * - Jelly pill (`syncJellyNavToggle()`, Jelly effects flag on, web desktop only):
 *   ONE persistent <jelly-segmented> mounted at body level, ABOVE the
 *   view-fade overlay. It is deliberately NOT part of any view's markup: the
 *   cross-view fade snapshots the outgoing view by MOVING its live nodes, and a
 *   jelly control in that snapshot keeps animating - the pill slid in the dying
 *   copy while the incoming view mounted its own already-parked copy, reading
 *   as a double animation. Hoisted, there is exactly one control; its pill
 *   slides once, continuously, while the views cross-fade beneath it. While the
 *   jelly pill is shown, `:root[data-jelly-nav]` hides the per-view native
 *   toggle on desktop; mobile always keeps the native icons. Desktop icons
 *   (Andy, 2026-08-20: the tabs must be identifiable by glyph on BOTH form
 *   factors): jelly-segment labels are textContent-only and the vendored
 *   bundle is refresh-pinned, so the glyphs are injected into the OPEN shadow
 *   root from here - see injectJellyIcons below.
 *
 * Tauri deliberately keeps the native form. The Jelly segmented control paints
 * beyond its host on a transparent canvas; macOS WKWebView has intermittently
 * composited that overflow as an opaque, oversized layer and exposed the
 * component's hidden sizing clone as a second label. The native links already
 * provide the same destinations, icon+label affordance, keyboard semantics and
 * responsive layout without relying on that WebKit compositing path.
 *
 * `active` is 'tools', 'utilities', 'projects' or 'catalog'.
 */
import { flagEnabledSync } from '../feature-flags.ts';
import { t } from '../i18n.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { icon } from '../lib/icons.ts';
import { isTauriShell } from '../lib/instance-choice.ts';
import { jellyActive } from '../lib/jelly.ts';
import { playSfx } from '../lib/sfx.ts';
import { escape as escapeHtml } from '../utils.ts';

export type ViewToggleKey = 'tools' | 'utilities' | 'projects' | 'catalog';

/** The feature flag that shows/hides the Utilities view (tab + `#/u` route).
 *  The id predates the view (it used to hide the gallery's utilities section)
 *  and is a persisted key - it stays 'cat-developer'. */
export const UTILITIES_FLAG_ID = 'cat-developer';

// Glyphs - a lollipop (Tools, the "lolly tools" pun, Andy 2026-10-14; it leans the way
// the hammer it replaced did) and a lightning bolt (Utilities, "quick powered actions") -
// plus folder (Projects) and layout-grid (Assets).
const ICONS: Record<ViewToggleKey, string> = {
  tools: icon('lollipop'),
  utilities: icon('zap'),
  projects: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>',
  catalog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>',
};

// key → hash target. The jelly segments carry these as their submitted values,
// so the persistent control's change handler is just `location.hash = value`.
export const VIEW_TOGGLE_HREFS: Record<ViewToggleKey, string> = {
  // A bare hash would reopen a tool when browse views retain its pathname.
  tools: '#/tools',
  utilities: '#/u',
  projects: '#/p',
  catalog: '#/a',
};

// Tab order maps the journey start-to-end: Tools (discovery) leads, Projects
// (the major work) closes; Utilities and Assets sit between. Logical order,
// so RTL locales mirror it for free.
const KEYS: readonly ViewToggleKey[] = ['tools', 'utilities', 'catalog', 'projects'];

const LABELS: Record<ViewToggleKey, string> = {
  tools: 'Tools',
  utilities: 'Utilities',
  projects: 'Projects',
  catalog: 'Assets',
};

/** Whether the loaded catalogue offers no utility at all. Unknown (no index
 *  yet) reads as "not empty", so the tab never flickers away on a cold start.
 *  An organisation that gives a group no utilities (a partner programme in
 *  Lolly Work, for one) would otherwise leave an empty tab that leads to a
 *  "no tools available" page. */
export function catalogHasNoUtilities(index: { tools?: Array<{ category?: string }> } | undefined): boolean {
  return Array.isArray(index?.tools) && !index.tools.some(tool => tool?.category === 'utility');
}

/** The tabs currently on offer - Utilities drops out with its feature flag,
 *  and when the catalogue holds no utility. */
export function activeViewToggleKeys(): ViewToggleKey[] {
  const index = (globalThis as { __toolIndex?: { tools?: Array<{ category?: string }> } }).__toolIndex;
  return KEYS.filter(k => k !== 'utilities' || (flagEnabledSync(UTILITIES_FLAG_ID) && !catalogHasNoUtilities(index)));
}

/** `active` null: a view that is none of the four (the docs reader) shows the tabs with
 *  none marked current. */
export function viewToggle(active: ViewToggleKey | null, opts: { className?: string } = {}): string {
  const extra = opts.className ? ` ${opts.className}` : '';
  const opt = (key: ViewToggleKey, href: string, label: string) =>
    `<a href="${href}" class="view-toggle-opt${active === key ? ' is-active' : ''}"` +
    // The active tab is a no-op navigation → stays silent; the others play the "navigate"
    // swish (data-sfx is read by the app-wide sfx delegation in lib/sfx.ts).
    `${active === key ? ' aria-current="page"' : ' data-sfx="navigate"'} data-vt="${key}" aria-label="${escapeHtml(label)}">` +
    `<span class="view-toggle-ic" aria-hidden="true">${ICONS[key]}</span>` +
    `<span class="view-toggle-label">${escapeHtml(label)}</span>` +
    `</a>`;
  return `
    <nav class="view-toggle${extra}" aria-label="${escapeHtml(t('Switch between Tools, Utilities, Projects and Assets'))}">
      <span class="view-toggle-pill" aria-hidden="true"></span>
      ${activeViewToggleKeys().map(k => opt(k, VIEW_TOGGLE_HREFS[k], t(LABELS[k]))).join('\n      ')}
    </nav>`;
}

// ── Compositor sliding indicator pill (native toggle, desktop & mobile) ──────

const PILL_DURATION_MS = 220;
const PILL_EASING = 'cubic-bezier(.32, .72, 0, 1)';
const lastKeyByScope = new Map<string, ViewToggleKey | null>();
const pillObservers = new WeakMap<HTMLElement, ResizeObserver>();

/** Subtle tactile detent when switching mobile view tabs, matching coverflow-motion.ts. */
function pulseMobileTabDetent(scope: string): void {
  if (scope !== 'footer' || prefersReducedMotion()) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(6);
  } catch {
    /* a denied or absent vibrator is never an error */
  }
}

/** Test hook to clear remembered active tabs between isolated runs. */
export function _resetViewToggleIndicatorForTests(): void {
  lastKeyByScope.clear();
}

/** Measure `opt` relative to `nav` and snap `.view-toggle-pill` onto that tab.
 *  Returns the option rect when visible, or null when unlaid-out (jsdom / hidden). */
function placePill(nav: HTMLElement, pill: HTMLElement, opt: HTMLElement): DOMRect | null {
  const navRect = nav.getBoundingClientRect();
  const rect = opt.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0 || navRect.width <= 0) return null;
  pill.style.left = `${rect.left - navRect.left}px`;
  pill.style.top = `${rect.top - navRect.top}px`;
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.style.opacity = '1';
  nav.setAttribute('data-pill-ready', '');
  return rect;
}

/**
 * Position and animate `.view-toggle-pill` to the active tab inside `nav`.
 * Uses a compositor FLIP transform from the previous active tab in the same
 * scope ('topbar' or 'footer') so desktop route swaps and in-place mobile tab
 * switches both glide without distorting border-radius at rest.
 * Skips motion under prefers-reduced-motion or html[data-a11y-motion="reduce"],
 * and leaves the CSS active fill in place when layout metrics are zero.
 */
export function syncViewToggleIndicator(
  nav: HTMLElement | null,
  opts: { scope?: string; instant?: boolean } = {},
): () => void {
  if (!nav) return () => {};
  const scope = opts.scope ?? 'topbar';
  const pill = nav.querySelector<HTMLElement>('.view-toggle-pill');
  if (!pill) return () => {};

  const activeOpt = nav.querySelector<HTMLElement>('.view-toggle-opt.is-active');
  const nextKey = (activeOpt?.dataset.vt as ViewToggleKey | undefined) ?? null;
  const prevKey = lastKeyByScope.get(scope) ?? null;

  const snapCurrent = (): void => {
    const cur = nav.querySelector<HTMLElement>('.view-toggle-opt.is-active');
    if (!cur) {
      pill.style.opacity = '0';
      nav.removeAttribute('data-pill-ready');
      return;
    }
    placePill(nav, pill, cur);
  };

  if (!activeOpt || !nextKey) {
    pill.getAnimations?.().forEach(a => { a.cancel(); });
    pill.style.opacity = '0';
    nav.removeAttribute('data-pill-ready');
    lastKeyByScope.set(scope, null);
  } else {
    pill.getAnimations?.().forEach(a => { a.cancel(); });
    const toRect = placePill(nav, pill, activeOpt);
    if (toRect) {
      if (!opts.instant && !prefersReducedMotion() && prevKey && prevKey !== nextKey) {
        const prevOpt = nav.querySelector<HTMLElement>(`.view-toggle-opt[data-vt="${prevKey}"]`);
        const fromRect = prevOpt?.getBoundingClientRect();
        if (fromRect && fromRect.width > 0 && fromRect.height > 0) {
          const dx = fromRect.left - toRect.left;
          const dy = fromRect.top - toRect.top;
          const sx = fromRect.width / toRect.width;
          const sy = fromRect.height / toRect.height;
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
            const fromTransform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
            if (typeof pill.animate === 'function') {
              pill.animate(
                [{ transform: fromTransform }, { transform: 'translate3d(0, 0, 0) scale(1, 1)' }],
                { duration: PILL_DURATION_MS, easing: PILL_EASING },
              );
              pulseMobileTabDetent(scope);
            }
          }
        }
      }
      lastKeyByScope.set(scope, nextKey);
    }
  }

  if (typeof ResizeObserver !== 'undefined' && !pillObservers.has(nav)) {
    const ro = new ResizeObserver(() => {
      if (!nav.isConnected) {
        ro.disconnect();
        pillObservers.delete(nav);
        return;
      }
      snapCurrent();
    });
    ro.observe(nav);
    pillObservers.set(nav, ro);
  }

  // Re-measure once after web fonts settle so label widths match final glyphs.
  void document.fonts?.ready?.then(() => { if (nav.isConnected) snapCurrent(); });

  return () => {
    pillObservers.get(nav)?.disconnect();
    pillObservers.delete(nav);
  };
}

/** Update which tab is active inside an already-mounted `.view-toggle` without
 *  replacing the DOM, then slide the indicator pill to that tab. */
export function setViewToggleActive(
  nav: HTMLElement | null,
  active: ViewToggleKey | null,
  opts: { scope?: string; instant?: boolean } = {},
): void {
  if (!nav) return;
  for (const link of nav.querySelectorAll<HTMLElement>('.view-toggle-opt')) {
    const isCurrent = !!active && link.dataset.vt === active;
    link.classList.toggle('is-active', isCurrent);
    if (isCurrent) {
      link.setAttribute('aria-current', 'page');
      link.removeAttribute('data-sfx');
    } else {
      link.removeAttribute('aria-current');
      link.setAttribute('data-sfx', 'navigate');
    }
  }
  syncViewToggleIndicator(nav, opts);
}

// ── The persistent jelly pill ────────────────────────────────────────────────

let jellyNav: HTMLElement | null = null;
let jellyIconsObserver: MutationObserver | null = null;

/** The canvas-backed segmented control is a web enhancement, not shell chrome.
 *  Tauri uses its native HTML/CSS equivalent to avoid WKWebView canvas overflow
 *  and shadow-DOM clone compositing regressions. Exported to pin that platform
 *  boundary in a small DOM test without loading the Jelly animation bundle. */
export function jellyNavSupportedInCurrentShell(): boolean {
  return !isTauriShell();
}

/**
 * Put the tab glyphs INTO the jelly pill's shadow buttons. The vendored
 * jelly-segmented rebuilds its shadow markup from each segment's textContent
 * (HTML-escaped), and jelly.mjs must not be hand-edited - so the icons are
 * prepended from outside into the open shadow root instead: once into the
 * visible label span and once into the squish clone under it, so the physics
 * copy matches. Idempotent (guarded by the .vt-jelly-ic marker); the caller's
 * MutationObserver re-runs it after every internal rebuild, since sync()
 * wipes the wrap whenever the value or a segment attribute changes.
 */
function injectJellyIcons(seg: HTMLElement, keys: readonly ViewToggleKey[]): void {
  const buttons = seg.shadowRoot?.querySelectorAll<HTMLElement>('button.segment');
  if (!buttons?.length) return;
  buttons.forEach((btn, i) => {
    const key = keys[i];
    if (!key || btn.querySelector('.vt-jelly-ic')) return;
    for (const span of btn.querySelectorAll(':scope > .segment-top > span')) {
      const ic = document.createElement('span');
      ic.className = 'vt-jelly-ic';
      ic.setAttribute('aria-hidden', 'true');
      // Inline styles: page CSS cannot reach the vendored shadow tree.
      ic.style.cssText = 'display:inline-flex;align-items:center;vertical-align:-0.18em;margin-inline-end:0.4em';
      ic.innerHTML = ICONS[key]; // trusted registry glyphs only - never user text
      for (const svg of ic.querySelectorAll('svg')) { svg.setAttribute('width', '15'); svg.setAttribute('height', '15'); }
      span.prepend(ic);
    }
  });
}

function segmentsHtml(keys: ViewToggleKey[]): string {
  return keys.map(k => `<jelly-segment value="${VIEW_TOGGLE_HREFS[k]}">${escapeHtml(t(LABELS[k]))}</jelly-segment>`).join('');
}

/**
 * Reconcile the persistent jelly tab pill with the current route. Call after
 * every route mount: a listing view's key shows it (mounting once, then just
 * steering `value` so the pill SLIDES from the previous tab), `null` (tool,
 * profile, dashboard…) hides it. No-op - and cleans up - when the Jelly flag
 * is off or the bundle isn't loaded yet.
 */
export function syncJellyNavToggle(active: ViewToggleKey | null): void {
  if (!active || !jellyActive() || !jellyNavSupportedInCurrentShell()) {
    jellyNav?.setAttribute('hidden', '');
    document.documentElement.removeAttribute('data-jelly-nav');
    return;
  }
  const keys = activeViewToggleKeys();
  if (!jellyNav) {
    jellyNav = document.createElement('div');
    jellyNav.className = 'jelly-nav-wrap';
    document.body.appendChild(jellyNav);
    jellyNav.addEventListener('change', (e) => {
      if (!(e.target instanceof Element) || e.target.tagName !== 'JELLY-SEGMENTED') return;
      const value = (e as CustomEvent<{ value?: string }>).detail?.value;
      if (!value || (location.hash || '#') === value) return;
      playSfx('navigate');
      // Navigate immediately - this control survives the route swap, so the
      // pill's slide plays out across it with no handoff.
      location.hash = value;
    });
  }
  // (Re)build the segments only when the tab set changes (the Utilities flag),
  // so ordinary route syncs never reset the physics state mid-slide.
  if (jellyNav.dataset.keys !== keys.join()) {
    jellyNav.dataset.keys = keys.join();
    // height inline (not in CSS): the component's shadow `:host{height:44px}` +
    // the wrapper's 3px padding made the pill taller than the sibling icon FABs
    // (2.9em). 2.5rem host + the 3px rim ≈ 46px, matching them. Inline so it can't
    // lose the cascade to the shadow default; the tab paddings ride in projects.css.
    jellyNav.innerHTML = `<jelly-segmented class="view-toggle-seg" style="height:2.5rem" value="${VIEW_TOGGLE_HREFS[active]}" label="${escapeHtml(t('Switch between Tools, Utilities, Projects and Assets'))}">${segmentsHtml(keys)}</jelly-segmented>`;
  } else {
    // Steering the value attribute re-syncs the control and the pill ANIMATES
    // from wherever it is - including a route change driven by the native
    // mobile links, the back button, or a deep link.
    jellyNav.querySelector('jelly-segmented')?.setAttribute('value', VIEW_TOGGLE_HREFS[active]);
  }
  jellyNav.removeAttribute('hidden');
  document.documentElement.setAttribute('data-jelly-nav', '');
  // Glyphs next to the labels (see injectJellyIcons). Re-observe each sync:
  // a tab-set rebuild replaces the whole <jelly-segmented> node.
  const seg = jellyNav.querySelector<HTMLElement>('jelly-segmented');
  if (seg) wireJellyIcons(seg, keys);
}

/** The tab a pointer can reach now: the jelly segment while that pill shows, else the visible link. */
export function visibleViewTab(key: ViewToggleKey): HTMLElement | null {
  if (jellyNav && !jellyNav.hasAttribute('hidden')) {
    const segment = jellyNav.querySelector('jelly-segmented')?.shadowRoot?.querySelectorAll<HTMLElement>('button.segment')[activeViewToggleKeys().indexOf(key)];
    if (segment?.getClientRects().length) return segment;
  }
  return [...document.querySelectorAll<HTMLElement>(`.view-toggle-opt[data-vt="${key}"]`)].find(link => link.getClientRects().length > 0) ?? null;
}

// A native tab can sit at the side while its HTML placeholder stays in the footer.
export function projectsTabRect(tab: HTMLElement): DOMRect {
  const root = tab.ownerDocument.documentElement;
  const raw = root.dataset.nativeViewTabs === 'ios' && root.dataset.nativeTabsUncovered !== '1'
    ? root.dataset.projectsDropRect : undefined;
  if (raw) {
    const [x, y, w, h] = raw.split(',').map(Number);
    if (x != null && y != null && w && h && [x, y, w, h].every(Number.isFinite) && w > 0 && h > 0) {
      return new DOMRect(x, y, w, h);
    }
  }
  return tab.getBoundingClientRect();
}

/** Inject now and keep injecting across the component's internal rebuilds. The
 *  shadow root appears in the vendor's connectedCallback, which can land a
 *  frame after our innerHTML assignment - hence the short rAF retry. */
function wireJellyIcons(seg: HTMLElement, keys: readonly ViewToggleKey[], attempt = 0): void {
  if (!seg.isConnected) return;
  if (!seg.shadowRoot) {
    if (attempt < 5) requestAnimationFrame(() => wireJellyIcons(seg, keys, attempt + 1));
    return;
  }
  injectJellyIcons(seg, keys);
  jellyIconsObserver?.disconnect();
  jellyIconsObserver = new MutationObserver(() => injectJellyIcons(seg, keys));
  jellyIconsObserver.observe(seg.shadowRoot, { childList: true, subtree: true });
}
