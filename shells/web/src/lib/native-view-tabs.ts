// SPDX-License-Identifier: MPL-2.0
/**
 * Web-to-native bridge for Apple Liquid Glass main view tabs on macOS 26+ and
 * iOS/iPadOS 26+.
 *
 * When a native Apple shell detects OS support for real Liquid Glass controls
 * (AppKit NSGlassEffectView + NSSegmentedControl on macOS, UIKit
 * UITabBarController + UITab + UISearchTab on iOS/iPadOS), its initialization
 * script stamps html[data-native-view-tabs="mac" | "ios"] before first paint.
 * The gated CSS in styles/parts/native-view-tabs.css keeps the HTML chrome
 * laid out at opacity 0 so this module can measure the available slot, read
 * the live design-system accent/surface tokens and active search state, and
 * push updates to the native control.
 *
 * Every other shell and browser returns at the first check with zero listeners
 * and zero DOM changes.
 */
import {
  clearSearchBar,
  getSearchBarPlaceholder,
  getSearchBarValue,
  openSpotlightModal,
  setSearchBarQuery,
} from '../components/search-bar.ts';
import {
  activeViewToggleKeys,
  VIEW_TOGGLE_HREFS,
  type ViewToggleKey,
} from '../components/view-toggle.ts';
import { t } from '../i18n.ts';
import { APP_FULL_SCREEN_ATTR } from './full-screen.ts';
import {
  isLiquidGlassEnabled,
  LIQUID_GLASS_ATTR,
  LIQUID_GLASS_CHANGE_EVENT,
  LIQUID_GLASS_STORAGE_KEY,
  liquidGlassCapablePlatform,
  readStoredLiquidGlassEnabled,
  writeStoredLiquidGlassEnabled,
} from './liquid-glass-pref.ts';
import { playSfx } from './sfx.ts';

export type NativeViewTabsPlatform = 'mac' | 'ios';
export type NativeViewTabsPlacement = 'top' | 'bottom';
export type Rgb01Tuple = [number, number, number];
export type DesignMobileTabKey =
  | 'design_canvas'
  | 'design_add'
  | 'design_layers'
  | 'design_inspect'
  | 'design_more';
export type NativeTabKey = ViewToggleKey | DesignMobileTabKey;
export type NativeTopActionKey =
  | 'search'
  | 'sort'
  | 'history'
  | 'workspace'
  | 'threads'
  | 'profile';

export interface NativeViewTabItem {
  key: NativeTabKey;
  href: string;
  label: string;
}

export interface NativeViewTabSlot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NativeTopActionItem {
  key: NativeTopActionKey;
  label: string;
  title?: string;
  badge?: string;
  dot?: boolean;
  expanded?: boolean;
  /** An open menu covers this button. The iOS bar keeps its place in the layout and draws nothing. */
  hidden?: boolean;
  slot: NativeViewTabSlot;
}

export interface NativeViewTabColors {
  /** Contrast-checked design-system accent for active tab glyph and label (--primary-text). */
  accent: Rgb01Tuple;
  /** Primary brand accent (--primary). */
  fill: Rgb01Tuple;
  /** Contrast-boosted foreground for inactive tab glyphs and labels over Liquid Glass (--foreground). */
  inactive: Rgb01Tuple;
  /** Raised surface tint (--card). */
  surface: Rgb01Tuple;
}

export interface NativeViewTabsState {
  visible: boolean;
  placement: NativeViewTabsPlacement;
  active: NativeTabKey | null;
  compactIconsOnly: boolean;
  rtl: boolean;
  dark: boolean;
  reducedTransparency: boolean;
  tabs: NativeViewTabItem[];
  slot: NativeViewTabSlot | null;
  colors: NativeViewTabColors;
  searchVisible: boolean;
  searchPlaceholder: string;
  searchQuery: string;
  actions?: NativeTopActionItem[];
  liquidGlassEnabled?: boolean;
}

export interface NativeTabsGlobal {
  select: (key: string) => void;
  search: (query: string) => void;
  openSearch: () => void;
  triggerAction: (key: string) => void;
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

const DESIGN_TAB_KEYS = new Set<DesignMobileTabKey>([
  'design_canvas',
  'design_add',
  'design_layers',
  'design_inspect',
  'design_more',
]);

const DEFAULT_DESIGN_LABELS: Record<DesignMobileTabKey, string> = {
  design_canvas: 'Canvas',
  design_add: 'Add',
  design_layers: 'Layer/Page',
  design_inspect: 'Inspect',
  design_more: 'More',
};

function isValidKey(raw: string | undefined | null): raw is ViewToggleKey {
  return !!raw && VALID_KEYS.has(raw as ViewToggleKey);
}

function isDesignTabKey(raw: string | undefined | null): raw is DesignMobileTabKey {
  return !!raw && DESIGN_TAB_KEYS.has(raw as DesignMobileTabKey);
}

const TOP_ACTION_KEYS = new Set<NativeTopActionKey>([
  'search',
  'sort',
  'history',
  'workspace',
  'threads',
  'profile',
]);

function isTopActionKey(raw: string | undefined | null): raw is NativeTopActionKey {
  return !!raw && TOP_ACTION_KEYS.has(raw as NativeTopActionKey);
}

function roundMetric(n: number): number {
  return Math.round(n * 2) / 2;
}

function roundColor(n: number): number {
  return Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000;
}

function hslToRgb01(hDeg: number, sPct: number, lPct: number): Rgb01Tuple {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.min(1, Math.max(0, sPct / 100));
  const l = Math.min(1, Math.max(0, lPct / 100));
  if (s === 0) {
    const v = roundColor(l);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (tVal: number): number => {
    let tt = tVal;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    roundColor(hue2rgb(h + 1 / 3)),
    roundColor(hue2rgb(h)),
    roundColor(hue2rgb(h - 1 / 3)),
  ];
}

/** Parse Lolly bare HSL triples ("171 62% 12%"), hsl(...), rgb(...), or #hex into sRGB 0..1. */
export function parseCssColorToRgb01(raw: string | null | undefined): Rgb01Tuple | null {
  const s = raw?.trim();
  if (!s) return null;

  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = Number.parseInt(hex[0]! + hex[0]!, 16);
      const g = Number.parseInt(hex[1]! + hex[1]!, 16);
      const b = Number.parseInt(hex[2]! + hex[2]!, 16);
      if ([r, g, b].every(Number.isFinite)) {
        return [roundColor(r / 255), roundColor(g / 255), roundColor(b / 255)];
      }
    } else if (hex.length === 6 || hex.length === 8) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      if ([r, g, b].every(Number.isFinite)) {
        return [roundColor(r / 255), roundColor(g / 255), roundColor(b / 255)];
      }
    }
    return null;
  }

  const rgbMatch = s.match(/^rgba?\(\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))[\s,]+([+-]?(?:\d+(?:\.\d+)?|\.\d+))[\s,]+([+-]?(?:\d+(?:\.\d+)?|\.\d+))/i);
  if (rgbMatch) {
    const r = Number.parseFloat(rgbMatch[1]!);
    const g = Number.parseFloat(rgbMatch[2]!);
    const b = Number.parseFloat(rgbMatch[3]!);
    if ([r, g, b].every(Number.isFinite)) {
      return [roundColor(r / 255), roundColor(g / 255), roundColor(b / 255)];
    }
  }

  const hslInner = s.startsWith('hsl')
    ? s.replace(/^hsla?\(|\)$/gi, '').split('/')[0]?.trim() ?? ''
    : s.split('/')[0]?.trim() ?? '';
  const hslMatch = hslInner.match(
    /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:deg)?[\s,]+([+-]?(?:\d+(?:\.\d+)?|\.\d+))%[\s,]+([+-]?(?:\d+(?:\.\d+)?|\.\d+))%$/i,
  );
  if (hslMatch) {
    const h = Number.parseFloat(hslMatch[1]!);
    const sat = Number.parseFloat(hslMatch[2]!);
    const lig = Number.parseFloat(hslMatch[3]!);
    if ([h, sat, lig].every(Number.isFinite)) {
      return hslToRgb01(h, sat, lig);
    }
  }

  return null;
}

function highContrastInactiveRgb(raw: Rgb01Tuple, dark: boolean): Rgb01Tuple {
  let [r, g, b] = raw;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (dark) {
    const target = 0.9;
    if (lum < target) {
      const tVal = Math.min(1, Math.max(0, (target - lum) / Math.max(1 - lum, 0.001)));
      r += (1 - r) * tVal;
      g += (1 - g) * tVal;
      b += (1 - b) * tVal;
    }
  } else {
    const target = 0.14;
    if (lum > target) {
      const scale = target / Math.max(lum, 0.001);
      r *= scale;
      g *= scale;
      b *= scale;
    }
  }
  return [roundColor(r), roundColor(g), roundColor(b)];
}

function resolveTabColors(doc: Document, win: Window, dark: boolean): NativeViewTabColors {
  const cs = win.getComputedStyle?.(doc.documentElement);
  const readVar = (name: string): Rgb01Tuple | null =>
    parseCssColorToRgb01(cs?.getPropertyValue(name));

  const fallbackAccent: Rgb01Tuple = dark ? [0.3843, 0.8784, 0.6157] : [0.0471, 0.1961, 0.1725];
  const fallbackFill: Rgb01Tuple = dark ? [0.1882, 0.7294, 0.4706] : [0.0471, 0.1961, 0.1725];
  const fallbackInactive: Rgb01Tuple = dark ? [0.92, 0.96, 0.94] : [0.09, 0.14, 0.13];
  const fallbackSurface: Rgb01Tuple = dark ? [0.07, 0.13, 0.12] : [0.93, 0.96, 0.93];

  const fill = readVar('--primary') ?? readVar('--primary-text') ?? fallbackFill;
  const accent = readVar('--primary-text') ?? fill ?? fallbackAccent;
  const baseInactive = readVar('--foreground') ?? readVar('--muted-foreground') ?? fallbackInactive;
  const inactive = highContrastInactiveRgb(baseInactive, dark);
  const surface = readVar('--card') ?? readVar('--background') ?? fallbackSurface;

  return { accent, fill, inactive, surface };
}

function readSearchSnapshot(doc: Document): {
  searchPlaceholder: string;
  searchQuery: string;
} {
  const domInput = doc.querySelector<HTMLInputElement>('footer.gallery-footer .gallery-search');
  const searchPlaceholder =
    domInput?.getAttribute('placeholder')?.trim() ||
    getSearchBarPlaceholder() ||
    t('Search Lolly…');
  const searchQuery = domInput ? domInput.value : getSearchBarValue();
  return { searchPlaceholder, searchQuery };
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
  // Allow a 2px edge-touch tolerance so a popover anchored flush beneath a topbar
  // trigger does not falsely mark the topbar occluded and flicker the native bar.
  const inset = 2;
  return (
    a.x + inset < b.right &&
    a.x + a.width - inset > b.left &&
    a.y + inset < b.bottom &&
    a.y + a.height - inset > b.top
  );
}

function isOverlayElementOpen(el: HTMLElement, win: Window | null): boolean {
  if (el.hasAttribute('hidden')) return false;
  // Tool export sheets (.export-popup.is-floating) keep their aria-modal attribute in
  // the DOM while parked offscreen inside a closed .export-overlay; they are only open
  // when their enclosing .tool-layout carries .export-open.
  if (el.classList.contains('export-popup') || el.closest('.export-overlay')) {
    const layout = el.closest('.tool-layout');
    if (!layout?.classList.contains('export-open')) return false;
  }
  const style = win?.getComputedStyle?.(el);
  if (style) {
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      Number.parseFloat(style.opacity || '1') === 0
    ) {
      return false;
    }
  }
  return true;
}

/** True when a modal dialog or an overlapping floating menu sits over the tab slot. */
export function isSlotOccluded(
  doc: Document,
  slot: NativeViewTabSlot | null,
  win: Window | null = doc.defaultView,
): boolean {
  if (doc.querySelector('dialog[open]:not(.view-loading)')) return true;
  if (doc.querySelector('.spotlight-backdrop:not([hidden]), .spotlight-panel--modal:not([hidden])')) {
    return true;
  }
  for (const modal of doc.querySelectorAll<HTMLElement>('[aria-modal="true"]')) {
    if (isOverlayElementOpen(modal, win)) return true;
  }
  if (!slot) return false;
  const popovers = doc.querySelectorAll<HTMLElement>(
    '.profile-menu, .body-popover, .workspace-team-popover-host, .spotlight-overlay:not([hidden]), .export-popup:not([hidden]), .color-popover:not([hidden]), .filter-popover:not([hidden]), .filter-backdrop:not([hidden]), .view-options:not([hidden]), .lang-menu, .design-system-menu',
  );
  for (const pop of popovers) {
    if (!isOverlayElementOpen(pop, win)) continue;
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

function readDesignMobileTabs(doc: Document): {
  actionsEl: HTMLElement;
  slot: NativeViewTabSlot | null;
  tabs: NativeViewTabItem[];
  active: DesignMobileTabKey;
} | null {
  const stage = doc.querySelector<HTMLElement>('.tool-stage[data-design-layout="compact"]');
  if (!stage) return null;
  if (
    stage.classList.contains('is-text-editing') ||
    stage.classList.contains('is-chrome-hidden') ||
    stage.matches('.fc-lining, .fc-penning, .fc-penciling')
  ) {
    return null;
  }
  const actionsEl = stage.querySelector<HTMLElement>('.design-compact-actions');
  if (!actionsEl || actionsEl.hidden) return null;
  const doneBtn = actionsEl.querySelector<HTMLElement>('.design-text-done');
  if (doneBtn && !doneBtn.hidden) return null;

  const labelFor = (key: DesignMobileTabKey): string => {
    const btn = actionsEl.querySelector<HTMLElement>(`[data-design-tab="${key}"]`);
    return (
      btn?.querySelector('span')?.textContent?.trim() ||
      btn?.getAttribute('aria-label')?.trim() ||
      t(DEFAULT_DESIGN_LABELS[key])
    );
  };

  const openBottomSheet = doc.querySelector<HTMLElement>(
    '.fc-popover--bottom-sheet:not(.is-leaving)[data-design-sheet]',
  )?.dataset.designSheet;
  const inspectPressed =
    actionsEl.querySelector<HTMLElement>('[data-design-tab="design_inspect"]')?.getAttribute('aria-pressed') === 'true';
  const layersPressed =
    actionsEl.querySelector<HTMLElement>('[data-design-tab="design_layers"]')?.getAttribute('aria-pressed') === 'true';

  const active: DesignMobileTabKey =
    openBottomSheet === 'design_add' || openBottomSheet === 'design_more'
      ? openBottomSheet
      : inspectPressed
        ? 'design_inspect'
        : layersPressed
          ? 'design_layers'
          : 'design_canvas';

  const ordered: DesignMobileTabKey[] = [
    'design_canvas',
    'design_add',
    'design_layers',
    'design_inspect',
    'design_more',
  ];

  const tabs: NativeViewTabItem[] = ordered.map(key => ({
    key,
    href: '#design',
    label: key === 'design_canvas' ? t(DEFAULT_DESIGN_LABELS.design_canvas) : labelFor(key),
  }));

  return {
    actionsEl,
    slot: toSlot(actionsEl.getBoundingClientRect()),
    tabs,
    active,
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

function isElementDisplayed(el: HTMLElement | null, win: Window | null): el is HTMLElement {
  if (!el || el.hidden || el.hasAttribute('hidden')) return false;
  const style = win?.getComputedStyle?.(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  return true;
}

function findTopRightCluster(doc: Document): HTMLElement | null {
  const viewRoot = doc.getElementById('view') ?? doc.body;
  return (
    viewRoot?.querySelector<HTMLElement>('.gallery-topbar .gallery-topright') ??
    viewRoot?.querySelector<HTMLElement>('.gallery-topright') ??
    doc.querySelector<HTMLElement>('.gallery-topright')
  );
}

function findTopActionElement(
  cluster: HTMLElement | null,
  key: NativeTopActionKey,
): HTMLElement | null {
  if (!cluster) return null;
  switch (key) {
    case 'search':
      return cluster.querySelector<HTMLElement>('[data-spotlight-open], .search-fab');
    case 'sort':
      return cluster.querySelector<HTMLElement>('.filter-fab');
    case 'history':
      return cluster.querySelector<HTMLElement>('.history-fab');
    case 'workspace':
      return cluster.querySelector<HTMLElement>(
        '.workspace-pill:not([hidden]) [data-workspace-trigger]:not([hidden]), .workspace-pill[data-workspace-placeholder="1"] .workspace-pill-btn',
      );
    case 'threads':
      return cluster.querySelector<HTMLElement>(
        '.workspace-pill:not([hidden]) [data-workspace-threads]:not([hidden])',
      );
    case 'profile':
      return cluster.querySelector<HTMLElement>('.profile-link, .profile-fab');
  }
}

function readTopActions(
  doc: Document,
  win: Window,
  platform: NativeViewTabsPlatform,
): { actions: NativeTopActionItem[]; coveredEls: HTMLElement[] } {
  const cluster = findTopRightCluster(doc);
  if (!cluster || !isElementDisplayed(cluster, win)) {
    return { actions: [], coveredEls: [] };
  }
  const actions: NativeTopActionItem[] = [];
  const coveredEls: HTMLElement[] = [];
  const ordered: NativeTopActionKey[] = [
    'search',
    'sort',
    'history',
    'workspace',
    'threads',
    'profile',
  ];

  for (const key of ordered) {
    const el = findTopActionElement(cluster, key);
    if (!isElementDisplayed(el, win)) continue;
    // On iPad / regular width iOS, UISearchTab inside UITabBarController already owns search.
    if (
      key === 'search' &&
      platform === 'ios' &&
      !isNarrowViewport(win) &&
      el.closest('.gallery-topbar')
    ) {
      continue;
    }
    if (key === 'workspace' || key === 'threads') {
      const pill = el.closest<HTMLElement>('.workspace-pill');
      if (pill && !isElementDisplayed(pill, win)) continue;
      // Active multi-peer coloured avatar stacks render richer in WebKit CSS Liquid Glass.
      if (pill && pill.dataset.idle !== '1' && pill.querySelector('.workspace-pill-avatars')) {
        continue;
      }
    }
    if (key === 'profile') {
      const avatarImg = el.querySelector<HTMLImageElement>('.profile-link-avatar, .profile-fab-avatar');
      const src = avatarImg?.getAttribute('src') ?? '';
      // Keep custom photo headshots visible in WebKit CSS Liquid Glass.
      if (el.classList.contains('has-avatar') && avatarImg && (src.startsWith('blob:') || src.startsWith('http'))) {
        continue;
      }
    }

    const slot = toSlot(el.getBoundingClientRect());
    if (!slot) continue;
    if (isSlotOccluded(doc, slot, win)) {
      // On iOS the tab bar sizes itself from the space the action buttons leave.
      // A button an open menu covers still takes that space, so the bar does not
      // widen and change shape while the menu is open.
      if (platform === 'ios') {
        actions.push({
          key,
          label:
            el.getAttribute('aria-label')?.trim() ||
            el.getAttribute('title')?.trim() ||
            t(key[0]!.toUpperCase() + key.slice(1)),
          hidden: true,
          slot,
        });
      }
      continue;
    }

    const label =
      el.getAttribute('aria-label')?.trim() ||
      el.getAttribute('title')?.trim() ||
      t(key[0]!.toUpperCase() + key.slice(1));
    const expanded = el.getAttribute('aria-expanded') === 'true';
    let title: string | undefined;
    let badge: string | undefined;
    let dot: boolean | undefined;

    if (key === 'sort' && el.classList.contains('has-active')) {
      dot = true;
    } else if (key === 'history') {
      const countEl = el.querySelector<HTMLElement>('.history-fab-count');
      if (isElementDisplayed(countEl, win)) {
        const txt = countEl.textContent?.trim();
        if (txt) badge = txt;
      }
    } else if (key === 'threads') {
      const unreadEl = el.querySelector<HTMLElement>('.workspace-pill-unread');
      if (isElementDisplayed(unreadEl, win)) dot = true;
    } else if (key === 'profile') {
      const nameEl = el.querySelector<HTMLElement>('.profile-link-name');
      if (isElementDisplayed(nameEl, win)) {
        const nameSlot = toSlot(nameEl.getBoundingClientRect());
        const txt = nameEl.textContent?.trim();
        if (txt && (nameSlot || slot.width > slot.height + 12)) title = txt;
      }
      const notifEl = el.querySelector<HTMLElement>('.notification-badge');
      if (isElementDisplayed(notifEl, win)) {
        const txt = notifEl.textContent?.trim();
        if (txt && txt !== '0') badge = txt;
      }
    }

    actions.push({
      key,
      label,
      ...(title ? { title } : {}),
      ...(badge ? { badge } : {}),
      ...(dot ? { dot } : {}),
      ...(expanded ? { expanded } : {}),
      slot,
    });
    const coverTarget =
      key === 'workspace' && el.closest<HTMLElement>('.workspace-pill[data-idle="1"]')
        ? el.closest<HTMLElement>('.workspace-pill')!
        : el;
    coveredEls.push(coverTarget);
  }

  return { actions, coveredEls };
}

/** Trigger a top-right action button from a native AppKit or UIKit Liquid Glass capsule. */
export function triggerNativeTopAction(
  key: string,
  doc: Document = document,
  win: Window = window,
): boolean {
  if (!isTopActionKey(key)) return false;
  const cluster = findTopRightCluster(doc);
  const el = findTopActionElement(cluster, key);
  if (el && !el.hasAttribute('disabled')) {
    el.click();
    return true;
  }
  if (key === 'search') {
    openSpotlightModal();
    return true;
  }
  void win;
  return false;
}

export function readPlatform(doc: Document): NativeViewTabsPlatform | null {
  if (
    doc.documentElement.getAttribute?.(LIQUID_GLASS_ATTR) === 'off' ||
    doc.documentElement.dataset?.liquidGlass === 'off'
  ) {
    return null;
  }
  const attr = doc.documentElement.dataset.nativeViewTabs;
  if (attr === 'mac' || attr === 'ios') return attr;
  return null;
}

export function readCapablePlatform(doc: Document): NativeViewTabsPlatform | null {
  return liquidGlassCapablePlatform(doc);
}

function buildHiddenNativeState(
  doc: Document,
  win: Window,
  searchQuery: string,
  liquidGlassEnabled: boolean,
): NativeViewTabsState {
  const rtl = doc.documentElement.dir === 'rtl';
  const dark = resolveDarkAppearance(doc, win);
  const reducedTransparency = resolveReducedTransparency(doc, win);
  const colors = resolveTabColors(doc, win, dark);
  return {
    visible: false,
    placement: 'bottom',
    active: null,
    compactIconsOnly: false,
    rtl,
    dark,
    reducedTransparency,
    tabs: [],
    slot: null,
    colors,
    searchVisible: false,
    searchPlaceholder: '',
    searchQuery,
    actions: [],
    liquidGlassEnabled,
  };
}

/** Compute the current native Liquid Glass tab state from the live DOM. */
export function computeNativeViewTabsState(
  doc: Document = document,
  win: Window = window,
  platformOverride?: NativeViewTabsPlatform | null,
): {
  platform: NativeViewTabsPlatform;
  state: NativeViewTabsState;
  activeNav: HTMLElement | null;
  hideFooterSearch: boolean;
  coveredActions: HTMLElement[];
} | null {
  const platform = platformOverride ?? readPlatform(doc);
  if (!platform) return null;
  if (doc.documentElement.hasAttribute?.(APP_FULL_SCREEN_ATTR)) {
    return {
      platform, activeNav: null, hideFooterSearch: false, coveredActions: [],
      state: buildHiddenNativeState(doc, win, readSearchSnapshot(doc).searchQuery, true),
    };
  }

  const rtl = doc.documentElement.dir === 'rtl';
  const dark = resolveDarkAppearance(doc, win);
  const reducedTransparency = resolveReducedTransparency(doc, win);
  const colors = resolveTabColors(doc, win, dark);
  const { searchPlaceholder, searchQuery } = readSearchSnapshot(doc);
  const narrow = isNarrowViewport(win);

  if (platform === 'ios') {
    const designMobile = readDesignMobileTabs(doc);
    if (designMobile) {
      const visible =
        !!designMobile.slot &&
        designMobile.tabs.length > 0 &&
        !isSlotOccluded(doc, designMobile.slot);
      return {
        platform,
        activeNav: visible ? designMobile.actionsEl : null,
        hideFooterSearch: false,
        coveredActions: [],
        state: {
          visible,
          placement: 'bottom',
          active: designMobile.active,
          compactIconsOnly: false,
          rtl,
          dark,
          reducedTransparency,
          tabs: designMobile.tabs,
          slot: visible ? designMobile.slot : null,
          colors,
          searchVisible: false,
          searchPlaceholder: '',
          searchQuery: '',
          actions: [],
        },
      };
    }
  }

  const { actions, coveredEls } = readTopActions(doc, win, platform);

  if (narrow) {
    // On narrow macOS windows (<= 640px), yield cleanly to WebKit's stacked-icon
    // Mobile Liquid Glass bottom capsule, sliding lens, morphing search orb, and
    // compact Design bar so AppKit's horizontal desktop NSSegmentedControl never
    // collides with the mobile search pill or topbar controls.
    if (platform === 'mac') {
      const footerNav = doc.querySelector<HTMLElement>('footer.gallery-footer .gallery-footer-views');
      const { tabs, active } = readTabsFromNav(footerNav);
      return {
        platform,
        activeNav: null,
        hideFooterSearch: false,
        coveredActions: [],
        state: {
          visible: false,
          placement: 'bottom',
          active,
          compactIconsOnly: false,
          rtl,
          dark,
          reducedTransparency,
          tabs,
          slot: null,
          colors,
          searchVisible: false,
          searchPlaceholder,
          searchQuery,
          actions: [],
        },
      };
    }
    const footer = doc.querySelector<HTMLElement>('footer.gallery-footer');
    const footerNav = footer?.querySelector<HTMLElement>('.gallery-footer-views') ?? null;
    const searchWrap = footer?.querySelector<HTMLElement>('.gallery-search-wrap') ?? null;
    const slot =
      footer && !footer.hidden
        ? toSlot(footerNav?.getBoundingClientRect())
        : null;
    const { tabs, active } = readTabsFromNav(footerNav);
    const visible = !!slot && tabs.length > 0 && !isSlotOccluded(doc, slot, win);
    const iosOwnsSearch = platform === 'ios' && visible && !!searchWrap;
    return {
      platform,
      activeNav: visible ? footerNav : null,
      hideFooterSearch: iosOwnsSearch,
      coveredActions: coveredEls,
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
        colors,
        searchVisible: iosOwnsSearch,
        searchPlaceholder,
        searchQuery,
        actions,
      },
    };
  }

  const viewRoot = doc.getElementById('view') ?? doc.body;
  const wrap = viewRoot?.querySelector<HTMLElement>('.gallery-topbar .view-toggle-wrap') ?? null;
  const topNav = wrap?.querySelector<HTMLElement>('.view-toggle') ?? null;
  const slot = wrap ? toSlot(wrap.getBoundingClientRect()) : null;
  const { tabs, active } = readTabsFromNav(topNav);
  const visible = !!slot && tabs.length > 0 && !isSlotOccluded(doc, slot, win);
  const compactIconsOnly = !!slot && slot.width <= 380;
  return {
    platform,
    activeNav: visible ? topNav : null,
    hideFooterSearch: false,
    coveredActions: coveredEls,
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
      colors,
      searchVisible: platform === 'ios' && visible,
      searchPlaceholder,
      searchQuery,
      actions,
    },
  };
}

function syncInertControls(
  doc: Document,
  hiddenByNative: HTMLElement | null,
  hideFooterSearch: boolean,
  coveredActions: readonly HTMLElement[] = [],
): void {
  const all = doc.querySelectorAll<HTMLElement>(
    '.gallery-topbar .view-toggle, footer.gallery-footer .gallery-footer-views, .design-compact-actions',
  );
  for (const nav of all) {
    const makeInert = nav === hiddenByNative;
    if (makeInert) nav.setAttribute('inert', '');
    else nav.removeAttribute('inert');
  }
  const searchWrap = doc.querySelector<HTMLElement>('footer.gallery-footer .gallery-search-wrap');
  if (searchWrap) {
    if (hideFooterSearch) searchWrap.setAttribute('inert', '');
    else searchWrap.removeAttribute('inert');
  }
  const coveredSet = new Set(coveredActions);
  for (const prev of doc.querySelectorAll<HTMLElement>('[data-native-action-covered]')) {
    if (!coveredSet.has(prev)) delete prev.dataset.nativeActionCovered;
  }
  for (const el of coveredActions) {
    el.dataset.nativeActionCovered = '1';
  }
  if (hiddenByNative) {
    delete doc.documentElement.dataset.nativeTabsUncovered;
  } else {
    doc.documentElement.dataset.nativeTabsUncovered = '1';
  }
  if (coveredActions.length > 0) {
    doc.documentElement.dataset.nativeTopActions = '1';
  } else {
    delete doc.documentElement.dataset.nativeTopActions;
  }
}

let installed = false;
let lastSentJson = '';
let rafPending = false;
let rafHandle: number | ReturnType<typeof setTimeout> | null = null;
let rafUsesTimeout = false;
let syncGeneration = 0;
let activeObserverTeardown: ((opts?: { sendFinalHide?: boolean; restoreInert?: boolean }) => void) | null = null;
let storageSyncWin: Window | null = null;
let storageSyncUnsub: (() => void) | null = null;

function ensureCrossWindowStorageSync(doc: Document, win: Window): void {
  if (storageSyncWin === win && storageSyncUnsub) return;
  storageSyncUnsub?.();
  const onStorage = (e: StorageEvent): void => {
    if (e.key !== null && e.key !== LIQUID_GLASS_STORAGE_KEY) return;
    if (!readCapablePlatform(doc)) return;
    const nextEnabled = readStoredLiquidGlassEnabled();
    const currentlyOff =
      doc.documentElement.getAttribute?.(LIQUID_GLASS_ATTR) === 'off' ||
      doc.documentElement.dataset?.liquidGlass === 'off';
    if (nextEnabled === !currentlyOff) return;
    void setNativeLiquidGlassEnabled(nextEnabled, win, doc);
  };
  win.addEventListener('storage', onStorage);
  storageSyncWin = win;
  storageSyncUnsub = () => {
    win.removeEventListener('storage', onStorage);
    if (storageSyncWin === win) {
      storageSyncWin = null;
      storageSyncUnsub = null;
    }
  };
}

function cancelScheduledSync(win: Window | null = typeof window !== 'undefined' ? window : null): void {
  if (rafHandle !== null) {
    if (rafUsesTimeout) {
      clearTimeout(rafHandle as ReturnType<typeof setTimeout>);
    } else if (win && typeof win.cancelAnimationFrame === 'function') {
      win.cancelAnimationFrame(rafHandle as number);
    } else if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafHandle as number);
    }
    rafHandle = null;
  }
  rafPending = false;
}

/** Navigate to a main view tab or trigger a Design mobile tab from the native AppKit or UIKit control. */
export function selectNativeViewTab(
  key: string,
  win: Window = window,
  doc: Document = typeof document !== 'undefined' ? document : (win as Window & { document: Document }).document,
): boolean {
  if (isDesignTabKey(key)) {
    const actionsEl = doc?.querySelector<HTMLElement>(
      '.tool-stage[data-design-layout="compact"] .design-compact-actions',
    );
    if (!actionsEl || actionsEl.hidden) return false;
    if (key === 'design_canvas') {
      const openPopover = doc.querySelector<HTMLElement>('.fc-popover');
      if (openPopover) {
        const KeyEv =
          (win as Window & { KeyboardEvent?: typeof KeyboardEvent }).KeyboardEvent ?? KeyboardEvent;
        openPopover.dispatchEvent(new KeyEv('keydown', { key: 'Escape', bubbles: true }));
      }
      const activeToggle = actionsEl.querySelector<HTMLButtonElement>(
        '[data-design-tab="design_inspect"][aria-pressed="true"], [data-design-tab="design_layers"][aria-pressed="true"]',
      );
      if (activeToggle) {
        playSfx('toggle');
        activeToggle.click();
      }
      return true;
    }
    const target = actionsEl.querySelector<HTMLButtonElement>(`[data-design-tab="${key}"]`);
    if (!target || target.hidden) return false;
    playSfx('toggle');
    target.click();
    return true;
  }
  if (!isValidKey(key)) return false;
  const href = VIEW_TOGGLE_HREFS[key];
  if (!href) return false;
  if ((win.location.hash || '#') !== href) {
    playSfx('navigate');
    win.location.hash = href;
  }
  return true;
}

/** Apply a live search query typed or cleared in the native iOS Liquid Glass UISearchBar. */
export function applyNativeSearchQuery(query: string, doc: Document = document): void {
  const raw = typeof query === 'string' ? query : '';
  if (raw.length > 0) {
    setSearchBarQuery(raw, { focus: false });
  } else {
    clearSearchBar({ focus: false });
  }
  const domInput = doc.querySelector<HTMLInputElement>('footer.gallery-footer .gallery-search');
  if (domInput && domInput.value !== raw) {
    domInput.value = raw;
  }
}

function installNativeViewTabsSession(
  platform: NativeViewTabsPlatform,
  doc: Document,
  win: Window,
  skipInitialFlush = false,
): () => void {
  const tauriWin = win as TauriWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke !== 'function') return () => {};
  if (installed) {
    tauriWin.__lollyNativeTabs?.sync();
    return () => {
      activeObserverTeardown?.({ sendFinalHide: true, restoreInert: true });
    };
  }
  installed = true;
  const sessionGen = syncGeneration;

  const command =
    platform === 'mac' ? 'desktop_sync_view_tabs' : 'mobile_sync_view_tabs';

  const flush = (): void => {
    rafPending = false;
    rafHandle = null;
    if (!installed || sessionGen !== syncGeneration) return;
    const computed = computeNativeViewTabsState(doc, win);
    if (!computed) return;
    if (doc.documentElement.dataset.browseSwap && !computed.state.visible) return;
    syncInertControls(
      doc,
      computed.activeNav,
      computed.hideFooterSearch,
      computed.coveredActions,
    );
    const json = JSON.stringify(computed.state);
    if (json === lastSentJson) return;
    lastSentJson = json;
    void invoke(command, { state: computed.state }).catch(() => {
      /* native host command unavailable in headless/CLI contexts */
    });
  };

  const schedule = (): void => {
    if (!installed || sessionGen !== syncGeneration || rafPending) return;
    rafPending = true;
    const rAF =
      typeof win.requestAnimationFrame === 'function'
        ? win.requestAnimationFrame.bind(win)
        : typeof requestAnimationFrame === 'function'
          ? requestAnimationFrame
          : null;
    if (rAF) {
      rafUsesTimeout = false;
      rafHandle = rAF(flush);
    } else {
      rafUsesTimeout = true;
      rafHandle = setTimeout(flush, 0);
    }
  };

  tauriWin.__lollyNativeTabs = {
    select(key: string): void {
      if (!installed || sessionGen !== syncGeneration) return;
      selectNativeViewTab(key, win, doc);
      schedule();
    },
    search(query: string): void {
      if (!installed || sessionGen !== syncGeneration) return;
      applyNativeSearchQuery(query, doc);
      schedule();
    },
    openSearch(): void {
      if (!installed || sessionGen !== syncGeneration) return;
      openSpotlightModal();
      schedule();
    },
    triggerAction(key: string): void {
      if (!installed || sessionGen !== syncGeneration) return;
      triggerNativeTopAction(key, doc, win);
      schedule();
    },
    sync: schedule,
  };

  const mo = new MutationObserver(schedule);
  mo.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: [
      'data-theme',
      'dir',
      'lang',
      'data-a11y-fs',
      'data-a11y-text',
      'data-a11y-contrast',
      'data-ui-depth',
      'data-edge-dock',
      'data-browse-swap',
      APP_FULL_SCREEN_ATTR,
      'style',
    ],
  });
  if (doc.body) {
    mo.observe(doc.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'open',
        'hidden',
        'class',
        'aria-current',
        'aria-pressed',
        'aria-expanded',
        'aria-modal',
        'placeholder',
        'data-design-layout',
        'data-browse-swap',
      ],
    });
  }

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(schedule)
      : null;
  ro?.observe(doc.documentElement);

  win.addEventListener('hashchange', schedule);
  win.addEventListener('resize', schedule);
  win.addEventListener('focusin', schedule);
  win.addEventListener('focusout', schedule);
  doc.addEventListener('input', schedule);
  win.visualViewport?.addEventListener('resize', schedule);
  void doc.fonts?.ready?.then(schedule);

  const teardown = (opts?: { sendFinalHide?: boolean; restoreInert?: boolean }): void => {
    if (activeObserverTeardown === teardown) {
      activeObserverTeardown = null;
    }
    installed = false;
    lastSentJson = '';
    cancelScheduledSync(win);
    mo.disconnect();
    ro?.disconnect();
    win.removeEventListener('hashchange', schedule);
    win.removeEventListener('resize', schedule);
    win.removeEventListener('focusin', schedule);
    win.removeEventListener('focusout', schedule);
    doc.removeEventListener('input', schedule);
    win.visualViewport?.removeEventListener('resize', schedule);
    if (opts?.sendFinalHide !== false) {
      const hiddenState = buildHiddenNativeState(
        doc,
        win,
        readSearchSnapshot(doc).searchQuery,
        isLiquidGlassEnabled(doc),
      );
      void invoke(command, { state: hiddenState }).catch(() => {
        /* native host command unavailable in headless/CLI contexts */
      });
    }
    if (opts?.restoreInert !== false) {
      syncInertControls(doc, null, false, []);
      delete doc.documentElement.dataset.nativeTabsUncovered;
    }
  };

  activeObserverTeardown = teardown;
  if (!skipInitialFlush) {
    flush();
  }

  return () => {
    teardown({ sendFinalHide: true, restoreInert: true });
  };
}

/** Install the live DOM -> native Liquid Glass view-tabs synchroniser. */
export function initNativeViewTabs(
  doc: Document = document,
  win: Window = window,
): () => void {
  const capable = readCapablePlatform(doc);
  if (!capable) return () => {};
  const tauriWin = win as TauriWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke !== 'function') return () => {};
  ensureCrossWindowStorageSync(doc, win);

  if (!isLiquidGlassEnabled(doc)) {
    doc.documentElement.setAttribute(LIQUID_GLASS_ATTR, 'off');
    doc.documentElement.removeAttribute('data-native-view-tabs');
    doc.documentElement.removeAttribute('data-apple-glass');
    syncInertControls(doc, null, false, []);
    delete doc.documentElement.dataset.nativeTabsUncovered;
    const command =
      capable === 'mac' ? 'desktop_sync_view_tabs' : 'mobile_sync_view_tabs';
    const hiddenState = buildHiddenNativeState(
      doc,
      win,
      readSearchSnapshot(doc).searchQuery,
      false,
    );
    void invoke(command, { state: hiddenState }).catch(() => {
      /* native host command unavailable in headless/CLI contexts */
    });
    return () => {};
  }

  return installNativeViewTabsSession(capable, doc, win);
}

/**
 * Atomically switch Liquid Glass navigation and controls Off or On at runtime.
 *
 * Turning Off invalidates queued sync frames, awaits main-thread native UIKit/AppKit
 * hide first, and only then reveals solid HTML controls while preserving the active
 * tab, live search text, and focus. Turning On awaits main-thread native control
 * readiness first before marking the covered HTML controls inert.
 */
export async function setNativeLiquidGlassEnabled(
  enabled: boolean,
  win: Window = window,
  doc: Document = document,
): Promise<void> {
  const { searchQuery: savedQuery } = readSearchSnapshot(doc);
  const prevActive = doc.activeElement as HTMLElement | null;
  const searchWasFocused = Boolean(
    prevActive?.matches?.('.gallery-search, .spotlight-input'),
  );

  writeStoredLiquidGlassEnabled(enabled);
  const myGen = ++syncGeneration;
  cancelScheduledSync(win);

  const capable = readCapablePlatform(doc);
  const tauriWin = win as TauriWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  const command =
    capable === 'mac' ? 'desktop_sync_view_tabs' : 'mobile_sync_view_tabs';

  if (!enabled) {
    activeObserverTeardown?.({ sendFinalHide: false, restoreInert: false });
    if (capable && typeof invoke === 'function') {
      const hiddenState = buildHiddenNativeState(doc, win, savedQuery, false);
      await invoke(command, { state: hiddenState }).catch(() => {
        /* native host command unavailable in headless/CLI contexts */
      });
    }
    if (myGen !== syncGeneration) return;

    doc.documentElement.setAttribute(LIQUID_GLASS_ATTR, 'off');
    doc.documentElement.removeAttribute('data-native-view-tabs');
    doc.documentElement.removeAttribute('data-apple-glass');
    syncInertControls(doc, null, false, []);
    delete doc.documentElement.dataset.nativeTabsUncovered;

    if (savedQuery) {
      applyNativeSearchQuery(savedQuery, doc);
    }
    if (searchWasFocused) {
      const searchInput = doc.querySelector<HTMLInputElement>(
        'footer.gallery-footer .gallery-search, .spotlight-input',
      );
      searchInput?.focus?.({ preventScroll: true });
    } else if (
      prevActive &&
      doc.contains(prevActive) &&
      doc.activeElement !== prevActive
    ) {
      prevActive.focus?.({ preventScroll: true });
    }

    const Ev = (win as Window & { Event?: typeof Event }).Event ?? Event;
    win.dispatchEvent(new Ev(LIQUID_GLASS_CHANGE_EVENT));
    return;
  }

  if (!capable) {
    doc.documentElement.removeAttribute(LIQUID_GLASS_ATTR);
    const Ev = (win as Window & { Event?: typeof Event }).Event ?? Event;
    win.dispatchEvent(new Ev(LIQUID_GLASS_CHANGE_EVENT));
    return;
  }

  if (savedQuery) {
    applyNativeSearchQuery(savedQuery, doc);
  }
  const computed = computeNativeViewTabsState(doc, win, capable);
  const targetState: NativeViewTabsState = computed
    ? {
        ...computed.state,
        searchQuery: savedQuery || computed.state.searchQuery,
        liquidGlassEnabled: true,
      }
    : buildHiddenNativeState(doc, win, savedQuery, true);

  if (typeof invoke === 'function') {
    await invoke(command, { state: targetState }).catch(() => {
      /* native host command unavailable in headless/CLI contexts */
    });
  }
  if (myGen !== syncGeneration) return;

  activeObserverTeardown?.({ sendFinalHide: false, restoreInert: false });
  doc.documentElement.removeAttribute(LIQUID_GLASS_ATTR);
  doc.documentElement.setAttribute('data-native-view-tabs', capable);
  doc.documentElement.setAttribute('data-apple-glass', '1');
  syncInertControls(
    doc,
    computed?.activeNav ?? null,
    computed?.hideFooterSearch ?? false,
    computed?.coveredActions ?? [],
  );
  if (computed) {
    lastSentJson = JSON.stringify(computed.state);
  }
  installNativeViewTabsSession(capable, doc, win, true);
  tauriWin.__lollyNativeTabs?.sync();

  if (savedQuery) {
    applyNativeSearchQuery(savedQuery, doc);
  }
  if (searchWasFocused && computed?.hideFooterSearch) {
    prevActive?.blur?.();
  } else if (
    prevActive &&
    doc.contains(prevActive) &&
    !prevActive.closest('[inert]') &&
    doc.activeElement !== prevActive
  ) {
    prevActive.focus?.({ preventScroll: true });
  }

  const Ev = (win as Window & { Event?: typeof Event }).Event ?? Event;
  win.dispatchEvent(new Ev(LIQUID_GLASS_CHANGE_EVENT));
}
