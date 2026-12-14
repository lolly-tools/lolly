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
import { nextSurfaceLook, sampleBackdropLuminance, type SurfaceLook } from './logo-backdrop.ts';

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

interface PaintedMarks {
  baseLook: string;
  basePolarity: SurfaceLook;
  baseUrl: string | null;
  contrastUrl: string | null;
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
export function mountMobileBrandLogo(topbarEl: HTMLElement, host: MobileBrandLogoHost): () => void {
  const doc = topbarEl.ownerDocument;
  const win = doc.defaultView;
  let disposed = false;
  let generation = 0;
  let rafId = 0;
  let facts: MobileLogoFacts | null = null;
  let urls = new Map<string, Promise<string | null>>();
  let slot: HTMLElement | null = topbarEl.querySelector<HTMLElement>(':scope > .mobile-brand-logo');
  let activeMarks: PaintedMarks | null = null;
  let surfacePolarity: SurfaceLook = baseSurfacePolarity(lookNow(doc));
  let hadAdaptiveTabs = false;

  const cancelScheduledSample = (): void => {
    if (rafId !== 0 && win && typeof win.cancelAnimationFrame === 'function') {
      win.cancelAnimationFrame(rafId);
    }
    rafId = 0;
  };

  const removeSlot = (): void => {
    slot?.remove();
    slot = null;
    activeMarks = null;
    topbarEl.classList.remove('has-brand-logo');
  };

  const applyBackdropState = (): void => {
    if (!slot || !activeMarks) return;
    const { baseLook, basePolarity, baseUrl, contrastUrl } = activeMarks;
    const swapped = surfacePolarity !== basePolarity;
    slot.dataset.backdropLook = swapped ? surfacePolarity : baseLook;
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

  // Sample each tab at its label. A light card can sit under just half the strip.
  const sampleViewTabs = (): void => {
    const adaptive = win?.getComputedStyle(topbarEl).getPropertyValue('--view-tab-adaptive').trim() === '1';
    if (!adaptive && !hadAdaptiveTabs) return;
    const themeLook = baseSurfacePolarity(lookNow(doc));
    const jelly = doc.querySelector<HTMLElement>('.jelly-nav-wrap:not([hidden])');
    let nav = topbarEl.querySelector<HTMLElement>('.view-toggle');
    let exclude: Element | null = topbarEl;
    if (jelly?.getClientRects().length) {
      nav = jelly;
      exclude = jelly;
    } else if (!nav?.getClientRects().length) {
      nav = doc.querySelector<HTMLElement>('footer.gallery-footer .gallery-footer-views');
      exclude = nav?.closest('footer') ?? null;
    }
    if (!nav || nav.hasAttribute('inert') || !nav.getClientRects().length) return;
    const tabs = nav === jelly
      ? jelly.querySelector('jelly-segmented')?.shadowRoot?.querySelectorAll<HTMLElement>('button.segment')
      : nav.querySelectorAll<HTMLElement>('.view-toggle-opt');
    if (!tabs) return;
    let anyReversed = false;
    for (const tab of tabs) {
      let ink = '';
      if (adaptive) {
        const lum = sampleBackdropLuminance(doc, tab.getBoundingClientRect(), exclude, themeLook, [0.5]);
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
    const target = slot.querySelector<HTMLElement>('.mobile-brand-logo-img--base') ?? slot;
    const rect = target.getBoundingClientRect();
    const lum = sampleBackdropLuminance(doc, rect, topbarEl, activeMarks.basePolarity);
    if (lum === null) return;
    const next = nextSurfaceLook(surfacePolarity, lum);
    if (next !== surfacePolarity) {
      surfacePolarity = next;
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

    topbarEl.classList.add('has-brand-logo');
    applyBackdropState();
    sampleBackdropNow();
  };

  const isDomNode = (value: EventTarget | null): value is Node =>
    typeof value === 'object' && value !== null && 'nodeType' in value;

  const isElementNode = (value: EventTarget | null): value is Element =>
    isDomNode(value) && value.nodeType === 1;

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
  };

  const onMediaLoad = (event: Event): void => {
    if (!topbarEl.isConnected) { teardown(); return; }
    if (slot && isDomNode(event.target) && slot.contains(event.target)) return;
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
    doc.removeEventListener('load', onMediaLoad, true);
    win?.removeEventListener('resize', onScrollOrResize);
    win?.removeEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);
    for (const ev of NAV_EVENTS) win?.removeEventListener(ev, onNavigate);
    removeSlot();
  };

  const urlFor = (look: string, current: MobileLogoFacts): Promise<string | null> => {
    let pending = urls.get(look);
    if (!pending) {
      pending = mobileLogoUrl(host, look, current.themeNames).catch(() => null);
      urls.set(look, pending);
    }
    return pending;
  };

  const paint = async (): Promise<void> => {
    if (disposed || !topbarEl.isConnected) { teardown(); return; }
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
    if (activeMarks?.baseLook !== baseLook) surfacePolarity = basePolarity;

    const [foundBase, foundContrast] = await Promise.all([
      urlFor(baseLook, current),
      urlFor(oppositePolarity, current),
    ]);
    if (disposed || !topbarEl.isConnected || mine !== generation) return;
    if (foundBase || foundContrast) {
      const marks: PaintedMarks = {
        baseLook,
        basePolarity,
        baseUrl: foundBase,
        contrastUrl: foundContrast,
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
  themes?.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-jelly-nav', 'data-a11y-contrast', 'data-ui-depth'] });

  const catalog = topbarEl.closest('.catalog');
  if (catalog) themes?.observe(catalog, { attributes: true, attributeFilter: ['data-ground-flipped'] });

  const onSystemChange = (): void => {
    if (!topbarEl.isConnected) { teardown(); return; }
    lastShown = null;
    facts = null;
    urls = new Map();
    surfacePolarity = baseSurfacePolarity(lookNow(doc));
    void paint();
  };

  doc.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
  doc.addEventListener('load', onMediaLoad, true);
  win?.addEventListener('resize', onScrollOrResize, { passive: true });
  win?.addEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);
  for (const ev of NAV_EVENTS) win?.addEventListener(ev, onNavigate);

  if (lastShown?.baseLook === lookNow(doc)) placeSlot(lastShown);
  else scheduleSample();
  void paint();

  return teardown;
}
