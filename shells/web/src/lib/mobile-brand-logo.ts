// SPDX-License-Identifier: MPL-2.0
/**
 * Active brand horizontal logo for browse views (mobile <= 640px and desktop > 640px).
 *
 * Mounts inside `.gallery-topbar`, which is a fixed flex row on viewports up to
 * 640px and `display: contents` on desktop (where the logo slot is fixed top-left,
 * clearing `.view-toggle-wrap` across narrow desktop widths and edge docks).
 *
 * Shown for every active design system that provides a horizontal logo, including
 * Lolly Demo and Lolly Start, following `data-theme` (`light`, `dark`, `brand`)
 * and `lolly:design-system-changed`.
 */
import type { MarkRulesReading } from '../../../../engine/src/mark-rules.ts';
import { t } from '../i18n.ts';
import { logoRefsForTheme } from '../theme.ts';
import { activeDesignSystemRecord } from './design-system/active.ts';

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

/** Last logo drawn on this page, so switching browse tabs paints without a blank flash. */
let lastShown: { look: string; url: string; facts: MobileLogoFacts } | null = null;

/** Clear the cached logo between tests. */
export function forgetLastMobileBrandLogo(): void {
  lastShown = null;
}

function lookNow(doc: Document): string {
  return doc.documentElement.dataset.theme || 'light';
}

/**
 * Mount the active brand's horizontal logo inside `.gallery-topbar` for mobile
 * browse views and keep the image in sync with `data-theme` and design-system
 * switches. Auto-cleans when `topbarEl` is detached on navigation.
 */
export function mountMobileBrandLogo(topbarEl: HTMLElement, host: MobileBrandLogoHost): () => void {
  const doc = topbarEl.ownerDocument;
  const win = doc.defaultView;
  let disposed = false;
  let generation = 0;
  let facts: MobileLogoFacts | null = null;
  let urls = new Map<string, Promise<string | null>>();
  let slot: HTMLElement | null = topbarEl.querySelector<HTMLElement>(':scope > .mobile-brand-logo');
  let resize: ResizeObserver | null = null;

  const removeSlot = (): void => {
    resize?.disconnect();
    resize = null;
    slot?.remove();
    slot = null;
    topbarEl.classList.remove('has-brand-logo');
    topbarEl.style.removeProperty('--brand-logo-w');
  };

  const placeSlot = (url: string, current: MobileLogoFacts): void => {
    if (!slot) {
      slot = doc.createElement('div');
      slot.className = 'mobile-brand-logo';
      const img = doc.createElement('img');
      img.className = 'mobile-brand-logo-img';
      img.decoding = 'async';
      slot.append(img);
      topbarEl.prepend(slot);
      if (typeof ResizeObserver === 'function') {
        resize = new ResizeObserver((entries) => {
          const width = entries[0]?.contentRect.width ?? 0;
          if (width > 0) topbarEl.style.setProperty('--brand-logo-w', `${Math.ceil(width)}px`);
        });
        resize.observe(img);
      }
    }
    const img = slot.querySelector('img')!;
    slot.style.setProperty('--mobile-brand-logo-h', `${current.height}px`);
    slot.style.setProperty('--desktop-brand-logo-h', `${current.desktopHeight}px`);
    img.height = current.height;
    img.alt = current.label;
    if (img.getAttribute('src') !== url) img.src = url;
    topbarEl.classList.add('has-brand-logo');
  };

  const teardown = (): void => {
    if (disposed) return;
    disposed = true;
    themes?.disconnect();
    win?.removeEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);
    removeSlot();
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
    const look = lookNow(doc);
    let url = urls.get(look);
    if (!url) {
      url = mobileLogoUrl(host, look, current.themeNames).catch(() => null);
      urls.set(look, url);
    }
    const found = await url;
    if (disposed || !topbarEl.isConnected || mine !== generation) return;
    if (found) {
      lastShown = { look, url: found, facts: current };
      placeSlot(found, current);
    } else {
      if (lastShown?.look === look) lastShown = null;
      removeSlot();
    }
  };

  const themes = win && typeof win.MutationObserver === 'function'
    ? new win.MutationObserver(() => {
      if (!topbarEl.isConnected) { teardown(); return; }
      void paint();
    })
    : null;
  themes?.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const onSystemChange = (): void => {
    if (!topbarEl.isConnected) { teardown(); return; }
    lastShown = null;
    facts = null;
    urls = new Map();
    void paint();
  };
  win?.addEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);

  if (lastShown?.look === lookNow(doc)) placeSlot(lastShown.url, lastShown.facts);
  void paint();

  return teardown;
}
