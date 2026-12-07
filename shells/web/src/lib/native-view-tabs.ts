// SPDX-License-Identifier: MPL-2.0
/**
 * Web-to-native bridge for Apple Liquid Glass main view tabs on macOS 26+ and
 * iOS/iPadOS 26+.
 *
 * When a native Apple shell detects OS support for real Liquid Glass controls
 * (AppKit NSGlassEffectView + NSSegmentedControl on macOS, UIKit UITabBar and
 * UIGlassEffect on iOS/iPadOS), its initialization script stamps
 * html[data-native-view-tabs="mac" | "ios"] before first paint. The gated CSS
 * in styles/parts/native-view-tabs.css keeps the HTML .view-toggle laid out at
 * opacity 0 so this module can measure the exact available slot (already clear
 * of macOS traffic lights, the top-right action buttons, safe areas, and any
 * open edge dock) and push state updates to the native control.
 *
 * Every other shell and browser returns at the first check with zero listeners
 * and zero DOM changes.
 */
import {
  activeViewToggleKeys,
  VIEW_TOGGLE_HREFS,
  type ViewToggleKey,
} from '../components/view-toggle.ts';
import { t } from '../i18n.ts';
import { playSfx } from './sfx.ts';

export type NativeViewTabsPlatform = 'mac' | 'ios';
export type NativeViewTabsPlacement = 'top' | 'bottom';

export interface NativeViewTabItem {
  key: ViewToggleKey;
  href: string;
  label: string;
}

export interface NativeViewTabSlot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NativeViewTabsState {
  visible: boolean;
  placement: NativeViewTabsPlacement;
  active: ViewToggleKey | null;
  compactIconsOnly: boolean;
  rtl: boolean;
  dark: boolean;
  reducedTransparency: boolean;
  tabs: NativeViewTabItem[];
  slot: NativeViewTabSlot | null;
}

export interface NativeTabsGlobal {
  select: (key: string) => void;
  sync: () => void;
}

type TauriWindow = Window & {
  __TAURI_INTERNALS__?: {
    invoke?: (cmd: string, args?: unknown) => Promise<unknown>;
  };
  __lollyNativeTabs?: NativeTabsGlobal;
};

const DEFAULT_LABELS: Record<ViewToggleKey, string> = {
  tools: 'Tools',
  utilities: 'Utilities',
  catalog: 'Assets',
  projects: 'Projects',
};

const VALID_KEYS = new Set<ViewToggleKey>([
  'tools',
  'utilities',
  'catalog',
  'projects',
]);

function isValidKey(raw: string | undefined | null): raw is ViewToggleKey {
  return !!raw && VALID_KEYS.has(raw as ViewToggleKey);
}

function roundMetric(n: number): number {
  return Math.round(n * 2) / 2;
}

function toSlot(rect: DOMRect | null | undefined): NativeViewTabSlot | null {
  if (!rect || !(rect.width > 0 && rect.height > 0)) return null;
  return {
    x: roundMetric(rect.left),
    y: roundMetric(rect.top),
    width: roundMetric(rect.width),
    height: roundMetric(rect.height),
  };
}

function rectsOverlap(a: NativeViewTabSlot, b: DOMRect): boolean {
  if (!(b.width > 0 && b.height > 0)) return false;
  return (
    a.x < b.right &&
    a.x + a.width > b.left &&
    a.y < b.bottom &&
    a.y + a.height > b.top
  );
}

/** True when a modal dialog or an overlapping floating menu sits over the tab slot. */
export function isSlotOccluded(doc: Document, slot: NativeViewTabSlot | null): boolean {
  if (doc.querySelector('dialog[open]:not(.view-loading)')) return true;
  for (const modal of doc.querySelectorAll<HTMLElement>('[aria-modal="true"]')) {
    if (!modal.hasAttribute('hidden')) return true;
  }
  if (!slot) return false;
  const popovers = doc.querySelectorAll<HTMLElement>(
    '.profile-menu, .body-popover, .workspace-team-popover-host, .spotlight-overlay:not([hidden])',
  );
  for (const pop of popovers) {
    if (pop.hasAttribute('hidden')) continue;
    const rect = pop.getBoundingClientRect();
    if (rectsOverlap(slot, rect)) return true;
  }
  return false;
}

function resolveDarkAppearance(doc: Document, win: Window): boolean {
  const theme = doc.documentElement.dataset.theme;
  if (theme === 'dark') return true;
  if (theme === 'brand') {
    const raw = win
      .getComputedStyle?.(doc.documentElement)
      ?.getPropertyValue('--background')
      ?.trim();
    // HSL token takes the form "H S% L%"; L < 45% reads as a dark surface.
    const parts = raw?.split(/\s+/);
    const lightness = parts?.[2] ? Number.parseFloat(parts[2]) : Number.NaN;
    if (Number.isFinite(lightness)) return lightness < 45;
  }
  return false;
}

function resolveReducedTransparency(doc: Document, win: Window): boolean {
  if (doc.documentElement.dataset.a11yContrast === 'high') return true;
  if (doc.documentElement.dataset.uiDepth === 'flat') return true;
  return win.matchMedia?.('(prefers-reduced-transparency: reduce)').matches ?? false;
}

function readTabsFromNav(nav: HTMLElement | null): {
  tabs: NativeViewTabItem[];
  active: ViewToggleKey | null;
} {
  if (nav) {
    const links = [...nav.querySelectorAll<HTMLElement>('.view-toggle-opt')];
    const tabs: NativeViewTabItem[] = [];
    let active: ViewToggleKey | null = null;
    for (const link of links) {
      const key = link.dataset.vt;
      if (!isValidKey(key)) continue;
      const labelText =
        link.querySelector<HTMLElement>('.view-toggle-label')?.textContent?.trim() ||
        link.getAttribute('aria-label')?.trim() ||
        t(DEFAULT_LABELS[key]);
      tabs.push({
        key,
        href: link.getAttribute('href') || VIEW_TOGGLE_HREFS[key],
        label: labelText,
      });
      if (link.classList.contains('is-active') || link.getAttribute('aria-current') === 'page') {
        active = key;
      }
    }
    if (tabs.length > 0) return { tabs, active };
  }
  const keys = activeViewToggleKeys();
  return {
    tabs: keys.map((key) => ({
      key,
      href: VIEW_TOGGLE_HREFS[key],
      label: t(DEFAULT_LABELS[key]),
    })),
    active: null,
  };
}

function isNarrowViewport(win: Window): boolean {
  if (win.matchMedia) {
    const mq = win.matchMedia('(max-width: 640px)');
    if (mq.matches) return true;
    if (typeof win.innerWidth === 'number' && win.innerWidth > 640) return false;
  }
  return typeof win.innerWidth === 'number' && win.innerWidth > 0 && win.innerWidth <= 640;
}

export function readPlatform(doc: Document): NativeViewTabsPlatform | null {
  const attr = doc.documentElement.dataset.nativeViewTabs;
  if (attr === 'mac' || attr === 'ios') return attr;
  return null;
}

/** Compute the current native Liquid Glass tab state from the live DOM. */
export function computeNativeViewTabsState(
  doc: Document = document,
  win: Window = window,
): {
  platform: NativeViewTabsPlatform;
  state: NativeViewTabsState;
  activeNav: HTMLElement | null;
} | null {
  const platform = readPlatform(doc);
  if (!platform) return null;

  const rtl = doc.documentElement.dir === 'rtl';
  const dark = resolveDarkAppearance(doc, win);
  const reducedTransparency = resolveReducedTransparency(doc, win);
  const narrow = isNarrowViewport(win);

  if (narrow) {
    const footer = doc.querySelector<HTMLElement>('footer.gallery-footer');
    const footerNav = footer?.querySelector<HTMLElement>('.gallery-footer-views') ?? null;
    const searchWrap = footer?.querySelector<HTMLElement>('.gallery-search-wrap') ?? null;
    const searchOpen =
      !!footer &&
      (footer.classList.contains('is-search-open') ||
        !!(searchWrap && doc.activeElement && searchWrap.contains(doc.activeElement)));
    const slot = footer && !footer.hidden && !searchOpen ? toSlot(footerNav?.getBoundingClientRect()) : null;
    const { tabs, active } = readTabsFromNav(footerNav);
    const visible = !!slot && tabs.length > 0 && !isSlotOccluded(doc, slot);
    return {
      platform,
      activeNav: visible ? footerNav : null,
      state: {
        visible,
        placement: 'bottom',
        active,
        compactIconsOnly: false,
        rtl,
        dark,
        reducedTransparency,
        tabs,
        slot: visible ? slot : null,
      },
    };
  }

  const viewRoot = doc.getElementById('view') ?? doc.body;
  const wrap = viewRoot?.querySelector<HTMLElement>('.gallery-topbar .view-toggle-wrap') ?? null;
  const topNav = wrap?.querySelector<HTMLElement>('.view-toggle') ?? null;
  const slot = wrap ? toSlot(wrap.getBoundingClientRect()) : null;
  const { tabs, active } = readTabsFromNav(topNav);
  const visible = !!slot && tabs.length > 0 && !isSlotOccluded(doc, slot);
  const compactIconsOnly = !!slot && slot.width <= 360;
  return {
    platform,
    activeNav: visible ? topNav : null,
    state: {
      visible,
      placement: 'top',
      active,
      compactIconsOnly,
      rtl,
      dark,
      reducedTransparency,
      tabs,
      slot: visible ? slot : null,
    },
  };
}

function syncInertToggles(doc: Document, hiddenByNative: HTMLElement | null): void {
  const all = doc.querySelectorAll<HTMLElement>(
    '.gallery-topbar .view-toggle, footer.gallery-footer .gallery-footer-views',
  );
  for (const nav of all) {
    const makeInert = nav === hiddenByNative;
    if (makeInert) nav.setAttribute('inert', '');
    else nav.removeAttribute('inert');
  }
}

let installed = false;
let lastSentJson = '';
let rafPending = false;

/** Navigate to a main view tab chosen from the native AppKit or UIKit control. */
export function selectNativeViewTab(key: string, win: Window = window): boolean {
  if (!isValidKey(key)) return false;
  const href = VIEW_TOGGLE_HREFS[key];
  if (!href) return false;
  if ((win.location.hash || '#') !== href) {
    playSfx('navigate');
    win.location.hash = href;
  }
  return true;
}

/** Install the live DOM -> native Liquid Glass view-tabs synchroniser. */
export function initNativeViewTabs(): () => void {
  const platform = readPlatform(document);
  if (!platform) return () => {};
  const tauriWin = window as TauriWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke !== 'function') return () => {};
  if (installed) {
    tauriWin.__lollyNativeTabs?.sync();
    return () => {};
  }
  installed = true;

  const command =
    platform === 'mac' ? 'desktop_sync_view_tabs' : 'mobile_sync_view_tabs';

  const flush = (): void => {
    rafPending = false;
    const computed = computeNativeViewTabsState(document, window);
    if (!computed) return;
    syncInertToggles(document, computed.activeNav);
    const json = JSON.stringify(computed.state);
    if (json === lastSentJson) return;
    lastSentJson = json;
    void invoke(command, { state: computed.state }).catch(() => {
      /* native host command unavailable in headless/CLI contexts */
    });
  };

  const schedule = (): void => {
    if (rafPending) return;
    rafPending = true;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(flush);
    } else {
      setTimeout(flush, 0);
    }
  };

  tauriWin.__lollyNativeTabs = {
    select(key: string): void {
      selectNativeViewTab(key, window);
      schedule();
    },
    sync: schedule,
  };

  const mo = new MutationObserver(schedule);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [
      'data-theme',
      'dir',
      'lang',
      'data-a11y-fs',
      'data-a11y-contrast',
      'data-ui-depth',
      'data-edge-dock',
      'style',
    ],
  });
  if (document.body) {
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'hidden', 'class', 'aria-current', 'aria-modal'],
    });
  }

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(schedule)
      : null;
  ro?.observe(document.documentElement);

  window.addEventListener('hashchange', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('focusin', schedule);
  window.addEventListener('focusout', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  void document.fonts?.ready?.then(schedule);

  flush();

  return () => {
    installed = false;
    lastSentJson = '';
    mo.disconnect();
    ro?.disconnect();
    window.removeEventListener('hashchange', schedule);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('focusin', schedule);
    window.removeEventListener('focusout', schedule);
    window.visualViewport?.removeEventListener('resize', schedule);
    syncInertToggles(document, null);
  };
}
