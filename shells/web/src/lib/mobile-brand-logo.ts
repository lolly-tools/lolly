// SPDX-License-Identifier: MPL-2.0
/**
 * Active brand horizontal logo for browse views (mobile <= 640px and desktop > 640px).
 *
 * Mounts inside `.gallery-topbar`, which is a fixed flex row on viewports up to
 * 640px and `display: contents` on desktop (where the logo slot is fixed top-left,
 * clearing `.view-toggle-wrap` across narrow desktop widths and edge docks).
 *
 * Shown for every active design system that provides a horizontal logo, including
 * Lolly Demo and Lolly Start, following `data-theme` (`light`, `dark`, `brand`),
 * `lolly:design-system-changed`, and live backdrop luminance beneath the mark as
 * content scrolls underneath the topbar.
 */
import type { MarkRulesReading } from '../../../../engine/src/mark-rules.ts';
import { t } from '../i18n.ts';
import { logoRefsForTheme } from '../theme.ts';
import { NAV_EVENTS } from '../utils.ts';
import { activeDesignSystemRecord } from './design-system/active.ts';
import {
  extractImageChromaticColors,
  nextMonoLogoChoice,
  nextSurfaceLook,
  parseCssColor,
  rgbToOklab,
  sampleBackdropLuminance,
  sampleBackdropProfile,
  type Rgb,
  type SurfaceLook,
} from './logo-backdrop.ts';

/** Default drawn height, in CSS px (within the 28-34px bar range). */
export const MOBILE_LOGO_DEFAULT_PX = 30;
/** Tallest height allowed inside the mobile topbar, in CSS px. */
export const MOBILE_LOGO_MAX_PX = 36;
/** Tallest height allowed inside the desktop topbar, in CSS px. */
export const DESKTOP_LOGO_MAX_PX = 44;
/** CSS px per millimetre at 96 dpi, for a minimum stated in mm only. */
const PX_PER_MM = 96 / 25.4;
/** Dispatched when the active design system changes (design-system/switch.ts). */
const DESIGN_SYSTEM_CHANGED_EVENT = 'lolly:design-system-changed';

/** The horizontal logo token refs to try for one app look, in priority order. */
export function mobileLogoRefs(look: string): string[] {
  return logoRefsForTheme(look, 'horizontal');
}

/** Approved monochrome horizontal logo token refs for a light or dark backdrop. */
export function mobileLogoMonoRefs(polarity: SurfaceLook): string[] {
  return polarity === 'light'
    ? ['{asset.logo.horizontal-mono}']
    : ['{asset.logo.horizontal-mono-reverse}'];
}

/** The token theme to resolve a look's logo in: brand reads the light set unless
 *  the document declares a theme called `brand`. */
export function mobileLogoTokenTheme(look: string, themeNames: readonly string[]): string {
  if (look === 'dark') return 'dark';
  if (look === 'brand' && themeNames.includes('brand')) return 'brand';
  return 'light';
}

function minPx(size: { px?: number; mm?: number } | undefined): number | null {
  if (!size) return null;
  if (typeof size.px === 'number' && size.px > 0) return size.px;
  if (typeof size.mm === 'number' && size.mm > 0) return size.mm * PX_PER_MM;
  return null;
}

/** Minimum height of the default mark in horizontal form, in CSS px, or null when unstated. */
export function mobileMarkMinHeightPx(reading: Pick<MarkRulesReading, 'marks'> | null | undefined): number | null {
  const mark = reading?.marks?.default;
  if (!mark) return null;
  return minPx(mark.forms?.horizontal?.minSize) ?? minPx(mark.minSize);
}

/** Drawn height in whole CSS px: default 30px, lifting for a taller stated minimum up to `maxPx`. */
export function mobileLogoHeight(minHeightPx: number | null, maxPx = MOBILE_LOGO_MAX_PX): number {
  return Math.min(maxPx, Math.max(MOBILE_LOGO_DEFAULT_PX, Math.ceil(minHeightPx ?? 0)));
}

/** Narrow host slice read by the mobile brand logo. */
export interface MobileBrandLogoHost {
  tokens?: {
    resolve(ref: string, opts?: { theme?: string }): Promise<unknown>;
    themes?(): Promise<ReadonlyArray<{ name: string }>>;
    snapshot?(): Promise<{ document: unknown; system?: { label?: string; headId?: string | null } | null }>;
    activeRecord?(): Promise<unknown>;
  };
  assets: {
    get(id: string): Promise<{ url?: unknown } | null | undefined>;
  };
}

/** Facts that stay constant across looks for one active design system. */
export interface MobileLogoFacts {
  height: number;
  desktopHeight: number;
  label: string;
  themeNames: string[];
}

/** Read the drawn heights, alt label and declared themes for the active design system. */
export async function readMobileLogoFacts(host: MobileBrandLogoHost): Promise<MobileLogoFacts | null> {
  if (!host.tokens) return null;
  const [record, snapshot] = await Promise.all([
    activeDesignSystemRecord(host),
    host.tokens.snapshot?.().catch(() => null) ?? Promise.resolve(null),
  ]);
  let minHeight: number | null = null;
  if (snapshot?.document) {
    const { readMarkRules } = await import('../../../../engine/src/mark-rules.ts');
    minHeight = mobileMarkMinHeightPx(readMarkRules(snapshot.document));
  }
  const themeNames = ((await host.tokens.themes?.().catch(() => [])) ?? []).map((theme) => theme.name);
  const label = record?.label || snapshot?.system?.label || t('Design system logo');
  return {
    height: mobileLogoHeight(minHeight, MOBILE_LOGO_MAX_PX),
    desktopHeight: mobileLogoHeight(minHeight, DESKTOP_LOGO_MAX_PX),
    label,
    themeNames,
  };
}

/** Asset URL of the active brand's horizontal logo for one look, or null when absent. */
export async function mobileLogoUrl(
  host: MobileBrandLogoHost,
  look: string,
  themeNames: readonly string[],
): Promise<string | null> {
  if (!host.tokens) return null;
  const theme = mobileLogoTokenTheme(look, themeNames);
  for (const ref of mobileLogoRefs(look)) {
    const id = await host.tokens.resolve(ref, { theme }).catch(() => undefined);
    if (typeof id !== 'string' || !id || id.startsWith('{')) continue;
    const asset = await host.assets.get(id).catch(() => null);
    if (typeof asset?.url === 'string' && asset.url) return asset.url;
  }
  return null;
}

/** Asset URL of the active brand's monochrome horizontal logo for one surface polarity, or null when absent. */
export async function mobileLogoMonoUrl(
  host: MobileBrandLogoHost,
  polarity: SurfaceLook,
  themeNames: readonly string[],
): Promise<string | null> {
  if (!host.tokens) return null;
  const theme = mobileLogoTokenTheme(polarity, themeNames);
  for (const ref of mobileLogoMonoRefs(polarity)) {
    const id = await host.tokens.resolve(ref, { theme }).catch(() => undefined);
    if (typeof id !== 'string' || !id || id.startsWith('{')) continue;
    const asset = await host.assets.get(id).catch(() => null);
    if (typeof asset?.url === 'string' && asset.url) return asset.url;
  }
  return null;
}

interface MonoSupport {
  allowsMono: boolean;
  fallbackMarkColors: readonly Rgb[];
}

async function readMobileLogoMonoSupport(
  host: MobileBrandLogoHost,
  themeNames: readonly string[],
): Promise<MonoSupport> {
  if (!host.tokens) return { allowsMono: false, fallbackMarkColors: [] };
  const snapshot = await host.tokens.snapshot?.().catch(() => null);
  if (snapshot?.document) {
    const { readMarkRules } = await import('../../../../engine/src/mark-rules.ts');
    const mark = readMarkRules(snapshot.document)?.marks?.default;
    const treatments = mark?.forms?.horizontal?.treatments ?? mark?.treatments;
    if (Array.isArray(treatments) && !treatments.includes('mono')) {
      return { allowsMono: false, fallbackMarkColors: [] };
    }
  }
  const theme = mobileLogoTokenTheme('light', themeNames);
  const resolved = await Promise.all(
    ['{color.semantic.primary}', '{color.semantic.secondary}', '{color.semantic.accent}'].map((ref) =>
      host.tokens!.resolve(ref, { theme }).catch(() => undefined),
    ),
  );
  const colors: Rgb[] = [];
  const seen = new Set<string>();
  for (const val of resolved) {
    if (typeof val !== 'string' || !val || val.startsWith('{')) continue;
    const parsed = parseCssColor(val);
    if (!parsed || parsed.a < 0.35) continue;
    if (rgbToOklab(parsed.r, parsed.g, parsed.b).C < 0.04) continue;
    const key = `${parsed.r},${parsed.g},${parsed.b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    colors.push({ r: parsed.r, g: parsed.g, b: parsed.b });
  }
  return { allowsMono: true, fallbackMarkColors: colors };
}

interface PaintedMarks {
  baseLook: string;
  basePolarity: SurfaceLook;
  baseUrl: string | null;
  contrastUrl: string | null;
  monoLightUrl: string | null;
  monoDarkUrl: string | null;
  fallbackMarkColors: readonly Rgb[];
  facts: MobileLogoFacts;
}

/** Last logo pair drawn on this page, so switching browse tabs paints without a blank flash. */
let lastShown: PaintedMarks | null = null;

/** Clear the cached logo between tests. */
export function forgetLastMobileBrandLogo(): void {
  lastShown = null;
}

function lookNow(doc: Document): string {
  return doc.documentElement.dataset.theme || 'light';
}

function baseSurfacePolarity(look: string): SurfaceLook {
  return look === 'light' ? 'light' : 'dark';
}

/**
 * Mount the active brand's horizontal logo inside `.gallery-topbar` for browse
 * views, keep the mark in sync with `data-theme` and design-system switches, and
 * adapt contrast smoothly when dark or light content scrolls underneath the mark.
 * Auto-cleans when `topbarEl` is detached on navigation.
 */
const VIEW_TAB_SAMPLE_OFFSETS = [0.25, 0.5, 0.75] as const;
const VIEWPORT_SETTLE_DELAYS_MS = [140, 340] as const;

/** `logo: false` keeps the view tabs readable over the page without drawing a wordmark
 *  (the docs reader, whose own page carries the brand). */
export function mountMobileBrandLogo(topbarEl: HTMLElement, host: MobileBrandLogoHost, { logo = true }: { logo?: boolean } = {}): () => void {
  const doc = topbarEl.ownerDocument;
  const win = doc.defaultView;
  let disposed = false;
  let generation = 0;
  let rafId = 0;
  const settleTimers: Array<ReturnType<typeof setTimeout>> = [];
  let facts: MobileLogoFacts | null = null;
  let urls = new Map<string, Promise<string | null>>();
  let slot: HTMLElement | null = topbarEl.querySelector<HTMLElement>(':scope > .mobile-brand-logo');
  let activeMarks: PaintedMarks | null = null;
  let surfacePolarity: SurfaceLook = baseSurfacePolarity(lookNow(doc));
  let monoPolarity: SurfaceLook | null = null;
  let hadAdaptiveTabs = false;

  const clearSettleTimers = (): void => {
    while (settleTimers.length > 0) {
      const timer = settleTimers.pop();
      if (timer !== undefined) clearTimeout(timer);
    }
  };

  const cancelScheduledSample = (): void => {
    if (rafId !== 0 && win && typeof win.cancelAnimationFrame === 'function') {
      win.cancelAnimationFrame(rafId);
    }
    rafId = 0;
    clearSettleTimers();
  };

  const removeSlot = (): void => {
    slot?.remove();
    slot = null;
    activeMarks = null;
    monoPolarity = null;
    topbarEl.classList.remove('has-brand-logo');
  };

  const applyBackdropState = (): void => {
    if (!slot || !activeMarks) return;
    const { baseLook, basePolarity, baseUrl, contrastUrl, monoLightUrl, monoDarkUrl, facts: markFacts } = activeMarks;
    const swapped = surfacePolarity !== basePolarity;
    slot.dataset.backdropLook = swapped ? surfacePolarity : baseLook;

    const chosenMonoUrl = monoPolarity === 'light'
      ? monoLightUrl
      : monoPolarity === 'dark'
        ? monoDarkUrl
        : null;
    let monoImg = slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--mono');
    if (chosenMonoUrl) {
      if (!monoImg) {
        monoImg = doc.createElement('img');
        monoImg.className = 'mobile-brand-logo-img mobile-brand-logo-img--mono';
        monoImg.decoding = 'async';
        monoImg.alt = '';
        monoImg.setAttribute('aria-hidden', 'true');
        slot.append(monoImg);
      }
      monoImg.height = markFacts.height;
      if (monoImg.getAttribute('src') !== chosenMonoUrl) monoImg.src = chosenMonoUrl;
      slot.classList.add('is-mono-fallback');
      slot.classList.remove('is-contrast-swapped', 'is-smart-inverted');
      slot.dataset.logoTreatment = 'mono';
      slot.dataset.monoPolarity = monoPolarity!;
      return;
    }

    slot.classList.remove('is-mono-fallback');
    delete slot.dataset.logoTreatment;
    delete slot.dataset.monoPolarity;

    const hasDistinctContrast = Boolean(baseUrl && contrastUrl && contrastUrl !== baseUrl);
    if (hasDistinctContrast) {
      slot.classList.toggle('is-contrast-swapped', swapped);
      slot.classList.remove('is-smart-inverted');
    } else {
      const oppositePolarity: SurfaceLook = basePolarity === 'light' ? 'dark' : 'light';
      const assetPolarity: SurfaceLook = baseUrl ? basePolarity : oppositePolarity;
      slot.classList.remove('is-contrast-swapped');
      slot.classList.toggle('is-smart-inverted', surfacePolarity !== assetPolarity);
    }
  };

  // Sample each tab across its icon and label so a narrow card gutter at 0.5 does not hide light cards underneath.
  const sampleViewTabs = (): void => {
    const jelly = doc.querySelector<HTMLElement>('.jelly-nav-wrap:not([hidden])');
    let nav =
      topbarEl.querySelector<HTMLElement>('.view-toggle') ??
      doc.querySelector<HTMLElement>('#view .gallery-topbar .view-toggle');
    let exclude: Element | null = nav?.closest('.gallery-topbar') ?? topbarEl;
    if (jelly?.getClientRects().length) {
      nav = jelly;
      exclude = jelly;
    } else if (!nav?.getClientRects().length) {
      nav = doc.querySelector<HTMLElement>('footer.gallery-footer .gallery-footer-views');
      exclude = nav?.closest('footer') ?? null;
    }
    if (!nav || nav.hasAttribute('inert') || !nav.getClientRects().length) return;
    const rawAdaptive =
      win?.getComputedStyle(nav).getPropertyValue('--view-tab-adaptive').trim() ||
      win?.getComputedStyle(topbarEl).getPropertyValue('--view-tab-adaptive').trim() ||
      win?.getComputedStyle(doc.documentElement).getPropertyValue('--view-tab-adaptive').trim() ||
      '';
    const adaptive = rawAdaptive === '1';
    if (!adaptive && !hadAdaptiveTabs) return;
    const themeLook = baseSurfacePolarity(lookNow(doc));
    const tabs = nav === jelly
      ? jelly.querySelector('jelly-segmented')?.shadowRoot?.querySelectorAll<HTMLElement>('button.segment')
      : nav.querySelectorAll<HTMLElement>('.view-toggle-opt');
    if (!tabs) return;
    let anyReversed = false;
    for (const tab of tabs) {
      let ink = '';
      if (adaptive) {
        const lum = sampleBackdropLuminance(doc, tab.getBoundingClientRect(), exclude, themeLook, VIEW_TAB_SAMPLE_OFFSETS);
        if (lum === null) continue;
        // Keep the previous ink near the point where black and white text have equal contrast.
        const wasLight = tab.dataset.contrastInk === 'light' || (!tab.dataset.contrastInk && themeLook === 'dark');
        const lightInk = lum < (wasLight ? 0.21 : 0.16);
        if (lightInk !== (themeLook === 'dark')) ink = lightInk ? 'light' : 'dark';
      }
      if (ink) anyReversed = true;
      if (ink === (tab.dataset.contrastInk ?? '')) continue;
      if (ink) tab.dataset.contrastInk = ink;
      else delete tab.dataset.contrastInk;
      if (nav === jelly) {
        if (ink) tab.style.setProperty('--jelly-label', `var(--view-tab-${ink}-ink, var(--jelly-color-foreground-default))`);
        else tab.style.removeProperty('--jelly-label');
      }
    }
    nav.toggleAttribute('data-adaptive-glass', anyReversed);
    hadAdaptiveTabs = adaptive && anyReversed;
  };

  const sampleBackdropNow = (): void => {
    if (disposed || !topbarEl.isConnected) { teardown(); return; }
    sampleViewTabs();
    if (!slot || !activeMarks) return;
    const baseTarget = slot.querySelector<HTMLElement>('.mobile-brand-logo-img--base');
    const baseRect = baseTarget?.getBoundingClientRect();
    const rect = baseRect && baseRect.width > 0 && baseRect.height > 0
      ? baseRect
      : slot.getBoundingClientRect();
    const profile = sampleBackdropProfile(doc, rect, topbarEl, activeMarks.basePolarity);
    if (!profile) return;
    const nextPolarity = nextSurfaceLook(surfacePolarity, profile.luminance);
    let nextMono: SurfaceLook | null = null;
    if (activeMarks.monoLightUrl || activeMarks.monoDarkUrl) {
      const swapped = nextPolarity !== activeMarks.basePolarity;
      const activeColorImg = swapped
        ? (slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--contrast')
          ?? slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--base'))
        : slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--base');
      const imgColors = activeColorImg ? extractImageChromaticColors(activeColorImg) : null;
      const markColors = imgColors !== null ? imgColors : activeMarks.fallbackMarkColors;
      nextMono = nextMonoLogoChoice({
        currentMono: monoPolarity,
        samples: profile.samples,
        luminance: profile.luminance,
        markColors,
        hasLightMono: Boolean(activeMarks.monoLightUrl),
        hasDarkMono: Boolean(activeMarks.monoDarkUrl),
      });
    }
    if (nextPolarity !== surfacePolarity || nextMono !== monoPolarity) {
      surfacePolarity = nextPolarity;
      monoPolarity = nextMono;
      applyBackdropState();
    }
  };

  const scheduleSample = (): void => {
    if (disposed) return;
    if (!topbarEl.isConnected) { teardown(); return; }
    if (rafId !== 0) return;
    if (win && typeof win.requestAnimationFrame === 'function') {
      rafId = win.requestAnimationFrame(() => {
        rafId = 0;
        sampleBackdropNow();
      });
    } else {
      rafId = 1;
      queueMicrotask(() => {
        rafId = 0;
        sampleBackdropNow();
      });
    }
  };

  const placeSlot = (marks: PaintedMarks): void => {
    const primaryUrl = marks.baseUrl ?? marks.contrastUrl;
    if (!primaryUrl) { removeSlot(); return; }
    activeMarks = marks;
    if (!slot) {
      slot = doc.createElement('div');
      slot.className = 'mobile-brand-logo';
      const img = doc.createElement('img');
      img.className = 'mobile-brand-logo-img mobile-brand-logo-img--base';
      img.decoding = 'async';
      slot.append(img);
      topbarEl.prepend(slot);
    }
    const baseImg = slot.querySelector<HTMLImageElement>('img')!;
    baseImg.className = 'mobile-brand-logo-img mobile-brand-logo-img--base';
    slot.style.setProperty('--mobile-brand-logo-h', `${marks.facts.height}px`);
    slot.style.setProperty('--desktop-brand-logo-h', `${marks.facts.desktopHeight}px`);
    baseImg.height = marks.facts.height;
    baseImg.alt = marks.facts.label;
    if (baseImg.getAttribute('src') !== primaryUrl) baseImg.src = primaryUrl;

    const hasDistinctContrast = Boolean(marks.baseUrl && marks.contrastUrl && marks.contrastUrl !== marks.baseUrl);
    let contrastImg = slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--contrast');
    if (hasDistinctContrast) {
      if (!contrastImg) {
        contrastImg = doc.createElement('img');
        contrastImg.className = 'mobile-brand-logo-img mobile-brand-logo-img--contrast';
        contrastImg.decoding = 'async';
        contrastImg.alt = '';
        contrastImg.setAttribute('aria-hidden', 'true');
        slot.append(contrastImg);
      }
      contrastImg.height = marks.facts.height;
      if (contrastImg.getAttribute('src') !== marks.contrastUrl) contrastImg.src = marks.contrastUrl!;
    } else if (contrastImg) {
      contrastImg.remove();
    }

    if (!marks.monoLightUrl && !marks.monoDarkUrl) {
      slot.querySelector('.mobile-brand-logo-img--mono')?.remove();
      monoPolarity = null;
    }

    topbarEl.classList.add('has-brand-logo');
    applyBackdropState();
    sampleBackdropNow();
  };

  const isDomNode = (value: EventTarget | null): value is Node =>
    typeof value === 'object' && value !== null && 'nodeType' in value;

  const isElementNode = (value: EventTarget | null): value is Element =>
    isDomNode(value) && value.nodeType === 1;

  const scheduleViewportSettle = (): void => {
    if (disposed) return;
    if (!topbarEl.isConnected) { teardown(); return; }
    clearSettleTimers();
    for (const delay of VIEWPORT_SETTLE_DELAYS_MS) {
      const timer = setTimeout(() => {
        const idx = settleTimers.indexOf(timer);
        if (idx !== -1) settleTimers.splice(idx, 1);
        scheduleSample();
      }, delay);
      settleTimers.push(timer);
    }
  };

  const onScrollOrResize = (event?: Event): void => {
    if (!topbarEl.isConnected) { teardown(); return; }
    if (
      event?.type === 'scroll' &&
      isElementNode(event.target) &&
      event.target !== doc.documentElement &&
      event.target !== doc.body &&
      typeof event.target.getBoundingClientRect === 'function'
    ) {
      const box = event.target.getBoundingClientRect();
      const nearTop = box.top <= 96 && box.bottom >= 0;
      const nearBottom = Boolean(win && win.innerHeight > 0 && box.bottom >= win.innerHeight - 96 && box.top <= win.innerHeight);
      if (!nearTop && !nearBottom) return;
    }
    scheduleSample();
    scheduleViewportSettle();
  };

  const onViewportOrTouchSettle = (): void => {
    if (!topbarEl.isConnected) { teardown(); return; }
    scheduleSample();
    scheduleViewportSettle();
  };

  const onMediaLoad = (event: Event): void => {
    if (!topbarEl.isConnected) { teardown(); return; }
    if (slot && isDomNode(event.target) && slot.contains(event.target)) {
      const isMonoImg = isElementNode(event.target) && event.target.classList.contains('mobile-brand-logo-img--mono');
      if (!isMonoImg && activeMarks && (activeMarks.monoLightUrl || activeMarks.monoDarkUrl)) {
        scheduleSample();
      }
      return;
    }
    scheduleSample();
  };

  const onNavigate = (): void => {
    queueMicrotask(() => {
      if (disposed) return;
      if (!topbarEl.isConnected) teardown();
      else scheduleSample();
    });
  };

  const teardown = (): void => {
    if (disposed) return;
    disposed = true;
    cancelScheduledSample();
    themes?.disconnect();
    doc.removeEventListener('scroll', onScrollOrResize, true);
    doc.removeEventListener('scrollend', onScrollOrResize, true);
    doc.removeEventListener('touchend', onViewportOrTouchSettle, true);
    doc.removeEventListener('touchcancel', onViewportOrTouchSettle, true);
    doc.removeEventListener('load', onMediaLoad, true);
    win?.removeEventListener('resize', onScrollOrResize);
    win?.visualViewport?.removeEventListener('resize', onViewportOrTouchSettle);
    win?.visualViewport?.removeEventListener('scroll', onViewportOrTouchSettle);
    win?.removeEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);
    for (const ev of NAV_EVENTS) win?.removeEventListener(ev, onNavigate);
    removeSlot();
  };

  let monoUrls = new Map<SurfaceLook, Promise<string | null>>();
  let monoSupportPending: Promise<MonoSupport> | null = null;

  const urlFor = (look: string, current: MobileLogoFacts): Promise<string | null> => {
    let pending = urls.get(look);
    if (!pending) {
      pending = mobileLogoUrl(host, look, current.themeNames).catch(() => null);
      urls.set(look, pending);
    }
    return pending;
  };

  const monoUrlFor = (polarity: SurfaceLook, current: MobileLogoFacts): Promise<string | null> => {
    let pending = monoUrls.get(polarity);
    if (!pending) {
      pending = mobileLogoMonoUrl(host, polarity, current.themeNames).catch(() => null);
      monoUrls.set(polarity, pending);
    }
    return pending;
  };

  const monoSupportFor = (current: MobileLogoFacts): Promise<MonoSupport> => {
    if (!monoSupportPending) {
      monoSupportPending = readMobileLogoMonoSupport(host, current.themeNames)
        .catch(() => ({ allowsMono: false, fallbackMarkColors: [] }));
    }
    return monoSupportPending;
  };

  const paint = async (): Promise<void> => {
    if (disposed || !topbarEl.isConnected) { teardown(); return; }
    if (!logo) { scheduleSample(); return; }
    const mine = ++generation;
    if (!facts) {
      facts = await readMobileLogoFacts(host).catch(() => null);
      if (disposed || !topbarEl.isConnected || mine !== generation) return;
    }
    const current = facts;
    if (!current) { lastShown = null; removeSlot(); return; }
    const baseLook = lookNow(doc);
    const basePolarity = baseSurfacePolarity(baseLook);
    const oppositePolarity: SurfaceLook = basePolarity === 'light' ? 'dark' : 'light';
    if (activeMarks?.baseLook !== baseLook) {
      surfacePolarity = basePolarity;
      monoPolarity = null;
    }

    const [foundBase, foundContrast, rawMonoLight, rawMonoDark] = await Promise.all([
      urlFor(baseLook, current),
      urlFor(oppositePolarity, current),
      monoUrlFor('light', current),
      monoUrlFor('dark', current),
    ]);
    if (disposed || !topbarEl.isConnected || mine !== generation) return;
    if (foundBase || foundContrast) {
      const lightColorUrl = basePolarity === 'light' ? foundBase : foundContrast;
      const darkColorUrl = basePolarity === 'dark' ? foundBase : foundContrast;
      const distinctMonoLight = rawMonoLight && rawMonoLight !== lightColorUrl ? rawMonoLight : null;
      const distinctMonoDark = rawMonoDark && rawMonoDark !== darkColorUrl ? rawMonoDark : null;
      let monoLightUrl: string | null = null;
      let monoDarkUrl: string | null = null;
      let fallbackMarkColors: readonly Rgb[] = [];
      if (distinctMonoLight || distinctMonoDark) {
        const support = await monoSupportFor(current);
        if (disposed || !topbarEl.isConnected || mine !== generation) return;
        if (support.allowsMono) {
          monoLightUrl = distinctMonoLight;
          monoDarkUrl = distinctMonoDark;
          fallbackMarkColors = support.fallbackMarkColors;
        }
      }
      const marks: PaintedMarks = {
        baseLook,
        basePolarity,
        baseUrl: foundBase,
        contrastUrl: foundContrast,
        monoLightUrl,
        monoDarkUrl,
        fallbackMarkColors,
        facts: current,
      };
      lastShown = marks;
      placeSlot(marks);
    } else {
      if (lastShown?.baseLook === baseLook) lastShown = null;
      removeSlot();
    }
  };

  const themes = win && typeof win.MutationObserver === 'function'
    ? new win.MutationObserver((changes) => {
      if (!topbarEl.isConnected) { teardown(); return; }
      scheduleSample();
      if (changes.some(change => change.attributeName === 'data-theme')) void paint();
    })
    : null;
  themes?.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-jelly-nav', 'data-a11y-contrast', 'data-ui-depth', 'data-liquid-glass'] });

  const catalog = topbarEl.closest('.catalog');
  if (catalog) themes?.observe(catalog, { attributes: true, attributeFilter: ['data-ground-flipped'] });

  const onSystemChange = (): void => {
    if (!topbarEl.isConnected) { teardown(); return; }
    lastShown = null;
    facts = null;
    urls = new Map();
    monoUrls = new Map();
    monoSupportPending = null;
    surfacePolarity = baseSurfacePolarity(lookNow(doc));
    monoPolarity = null;
    void paint();
  };

  doc.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
  doc.addEventListener('scrollend', onScrollOrResize, { capture: true, passive: true });
  doc.addEventListener('touchend', onViewportOrTouchSettle, { capture: true, passive: true });
  doc.addEventListener('touchcancel', onViewportOrTouchSettle, { capture: true, passive: true });
  doc.addEventListener('load', onMediaLoad, true);
  win?.addEventListener('resize', onScrollOrResize, { passive: true });
  win?.visualViewport?.addEventListener('resize', onViewportOrTouchSettle, { passive: true });
  win?.visualViewport?.addEventListener('scroll', onViewportOrTouchSettle, { passive: true });
  win?.addEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);
  for (const ev of NAV_EVENTS) win?.addEventListener(ev, onNavigate);

  if (logo && lastShown?.baseLook === lookNow(doc)) placeSlot(lastShown);
  else scheduleSample();
  void paint();

  return teardown;
}
