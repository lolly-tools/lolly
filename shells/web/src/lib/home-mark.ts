// SPDX-License-Identifier: MPL-2.0
/**
 * The design system's mark at home (plan 384 M5, D9 a). The active design system's
 * horizontal logo for the current look, once, in one slot at the top left of the home
 * gallery. Lolly's own name, favicon and mark stay where they are (D12 a): this slot
 * sits beside them and replaces nothing.
 *
 * The rules, in the order they are applied:
 *   - Lolly's own two packs show no mark here: their mark is Lolly's already
 *     (lolly-own-pack.ts).
 *   - The logo is read the way the design system preview reads one
 *     (design-system/preview.ts logoUrlsFor): light takes the primary form, dark the
 *     reverse then the primary, brand the on-brand form, the reverse, then the
 *     primary (theme.ts logoRefsForTheme). Only the horizontal forms: a stacked mark
 *     in a slot one row tall would be too small to read.
 *   - Never under the mark's minimum size (plan 381, mark-rules.ts). The minimum is a
 *     height. The slot draws the mark at 28px, or at the stated minimum when that is
 *     taller, and leaves the slot empty when the minimum is over 56px, the most one
 *     top row can hold.
 *   - No caption above the mark and no lock. The alt text is the design system's name.
 *   - Hidden under 640px wide by the sheet (styles/parts/gallery.css), where the top
 *     row is one bar of controls with no room to spare.
 *
 * The helpers above the mount are pure, so the test reads them without a DOM. The
 * mount follows a theme change (data-theme on <html>) and a design system switch.
 */
import type { MarkRulesReading } from '../../../../engine/src/mark-rules.ts';
import { t } from '../i18n.ts';
import { logoRefsForTheme } from '../theme.ts';
import { activeDesignSystemRecord } from './design-system/active.ts';
import { isLollyOwnPack } from './lolly-own-pack.ts';

/** The height the slot draws a mark at when no minimum says otherwise, in CSS px. */
export const HOME_MARK_FLOOR_PX = 28;
/** The tallest mark one top row holds, in CSS px. A minimum over this leaves the slot empty. */
export const HOME_MARK_CEILING_PX = 56;
/** CSS px in one millimetre (96 px to the inch), for a minimum stated in mm only. */
const PX_PER_MM = 96 / 25.4;

/** The event a design system switch or an instance edit sends (design-system/switch.ts). */
const DESIGN_SYSTEM_CHANGED_EVENT = 'lolly:design-system-changed';

/** The logo token refs to try for one app look, in order. */
export function homeMarkRefs(look: string): string[] {
  return logoRefsForTheme(look, 'horizontal');
}

/** The token theme to resolve a look's logo in: brand reads the light set unless the
 *  document declares a theme called `brand`, as the design system preview does. */
export function tokenThemeFor(look: string, themeNames: readonly string[]): string {
  if (look === 'dark') return 'dark';
  if (look === 'brand' && themeNames.includes('brand')) return 'brand';
  return 'light';
}

/** One stated minimum size as CSS px: the px figure when there is one, else the mm
 *  figure at 96 px to the inch. Null when neither is stated. */
function minPx(size: { px?: number; mm?: number } | undefined): number | null {
  if (!size) return null;
  if (typeof size.px === 'number' && size.px > 0) return size.px;
  if (typeof size.mm === 'number' && size.mm > 0) return size.mm * PX_PER_MM;
  return null;
}

/**
 * The minimum height of the default mark in its horizontal form, in CSS px, or null
 * when the document states none. The horizontal form's own minimum wins over the
 * identity's, because the slot draws only that form.
 */
export function markMinHeightPx(reading: Pick<MarkRulesReading, 'marks'> | null | undefined): number | null {
  const mark = reading?.marks?.default;
  if (!mark) return null;
  return minPx(mark.forms?.horizontal?.minSize) ?? minPx(mark.minSize);
}

/** The height to draw the mark at, in whole CSS px, or null when the minimum is
 *  taller than the slot can hold. */
export function homeMarkHeight(minHeightPx: number | null): number | null {
  const height = Math.max(HOME_MARK_FLOOR_PX, Math.ceil(minHeightPx ?? 0));
  return height > HOME_MARK_CEILING_PX ? null : height;
}

/** Does this design system get a mark at home? Every pack but Lolly's own two (D9 a). */
export function showsHomeMark(tokensId: string | null | undefined): boolean {
  return !isLollyOwnPack(tokensId);
}

/** What the mount reads from the host. A slice of the web shell's host, so a test
 *  can hand over a small fake. */
export interface HomeMarkHost {
  tokens?: {
    resolve(ref: string, opts?: { theme?: string }): Promise<unknown>;
    themes?(): Promise<ReadonlyArray<{ name: string }>>;
    snapshot?(): Promise<{ document: unknown; system?: { label?: string; headId?: string | null } | null }>;
    activeRecord?(): Promise<unknown>;
  };
  assets: {
    get(id: string): Promise<{ url?: unknown } | null | undefined>;
    _findMetaByType?(type: string): Promise<{ id?: string } | null>;
  };
}

/** What stays the same across looks for one design system: the gate, the size and the name. */
export interface HomeMarkFacts {
  height: number;
  label: string;
  themeNames: string[];
}

/** Read the gate, the minimum size and the name once for the active design system.
 *  Null when this system shows no mark at home. */
export async function readHomeMarkFacts(host: HomeMarkHost): Promise<HomeMarkFacts | null> {
  if (!host.tokens) return null;
  const record = await activeDesignSystemRecord(host);
  const tokensId = record?.headId || (await host.assets._findMetaByType?.('tokens').catch(() => null))?.id;
  if (!showsHomeMark(tokensId)) return null;
  const snapshot = await host.tokens.snapshot?.().catch(() => null);
  let minHeight: number | null = null;
  if (snapshot?.document) {
    const { readMarkRules } = await import('../../../../engine/src/mark-rules.ts');
    minHeight = markMinHeightPx(readMarkRules(snapshot.document));
  }
  const height = homeMarkHeight(minHeight);
  if (height == null) return null;
  const themeNames = ((await host.tokens.themes?.().catch(() => [])) ?? []).map(theme => theme.name);
  const label = record?.label || snapshot?.system?.label || t('Design system logo');
  return { height, label, themeNames };
}

/** The asset URL of the logo for one look, or null when the design system has none. */
export async function homeMarkUrl(host: HomeMarkHost, look: string, themeNames: readonly string[]): Promise<string | null> {
  if (!host.tokens) return null;
  const theme = tokenThemeFor(look, themeNames);
  for (const ref of homeMarkRefs(look)) {
    const id = await host.tokens.resolve(ref, { theme }).catch(() => undefined);
    if (typeof id !== 'string' || !id || id.startsWith('{')) continue;
    const asset = await host.assets.get(id).catch(() => null);
    if (typeof asset?.url === 'string' && asset.url) return asset.url;
  }
  return null;
}

/** The last mark this page drew, so a gallery mounted again (a Back, the full tool
 *  index arriving) draws that mark at once instead of flashing an empty corner while
 *  the reads run. The reads still run and update the slot, and a design system change
 *  clears the stored mark. */
let lastShown: { look: string; url: string; facts: HomeMarkFacts } | null = null;

/** Forget the last mark drawn. For tests, which mount more than one design system in one page. */
export function forgetLastHomeMark(): void {
  lastShown = null;
}

/** The look the app shows now: the applied data-theme, else light. */
function lookNow(doc: Document): string {
  return doc.documentElement.dataset.theme || 'light';
}

/**
 * Put the mark slot at the top of the home gallery and keep it on the current look.
 * The slot is a box of no height, so the gallery lays out as before; the mark sits
 * in the top row over that box. Nothing is added when the design system shows no
 * mark. Returns the teardown.
 */
export function mountHomeMark(galleryEl: HTMLElement, host: HomeMarkHost): () => void {
  const doc = galleryEl.ownerDocument;
  const win = doc.defaultView;
  let disposed = false;
  let generation = 0;
  let facts: HomeMarkFacts | null = null;
  let urls = new Map<string, Promise<string | null>>();
  let slot: HTMLElement | null = null;
  let resize: ResizeObserver | null = null;

  const removeSlot = (): void => {
    resize?.disconnect();
    resize = null;
    slot?.remove();
    slot = null;
    galleryEl.classList.remove('has-home-mark');
    galleryEl.style.removeProperty('--home-mark-w');
  };

  const placeSlot = (url: string, current: HomeMarkFacts): void => {
    if (!slot) {
      slot = doc.createElement('div');
      slot.className = 'home-mark';
      const img = doc.createElement('img');
      img.className = 'home-mark-img';
      img.decoding = 'async';
      slot.append(img);
      // After the visually hidden page heading, ahead of everything the eye reads.
      const heading = galleryEl.querySelector(':scope > h1');
      if (heading) heading.after(slot); else galleryEl.prepend(slot);
      // The mark's drawn width, for the sheet's rule that keeps the view tabs clear
      // of the mark on a narrow window. Measured, because a logo's width is its own.
      if (typeof ResizeObserver === 'function') {
        resize = new ResizeObserver(entries => {
          const width = entries[0]?.contentRect.width ?? 0;
          if (width > 0) galleryEl.style.setProperty('--home-mark-w', `${Math.ceil(width)}px`);
        });
        resize.observe(img);
      }
    }
    const img = slot.querySelector('img')!;
    slot.style.setProperty('--home-mark-h', `${current.height}px`);
    img.height = current.height;
    img.alt = current.label;
    if (img.getAttribute('src') !== url) img.src = url;
    galleryEl.classList.add('has-home-mark');
  };

  const paint = async (): Promise<void> => {
    const mine = ++generation;
    if (!facts) {
      facts = await readHomeMarkFacts(host).catch(() => null);
      if (disposed || mine !== generation) return;
    }
    const current = facts;
    if (!current) { lastShown = null; removeSlot(); return; }
    const look = lookNow(doc);
    let url = urls.get(look);
    if (!url) { url = homeMarkUrl(host, look, current.themeNames).catch(() => null); urls.set(look, url); }
    const found = await url;
    if (disposed || mine !== generation) return;
    if (found) { lastShown = { look, url: found, facts: current }; placeSlot(found, current); }
    else { if (lastShown?.look === look) lastShown = null; removeSlot(); }
  };

  const themes = win && typeof win.MutationObserver === 'function'
    ? new win.MutationObserver(() => { void paint(); })
    : null;
  themes?.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const onSystemChange = (): void => {
    lastShown = null;
    facts = null;
    urls = new Map();
    void paint();
  };
  win?.addEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);

  if (lastShown?.look === lookNow(doc)) placeSlot(lastShown.url, lastShown.facts);
  void paint();

  return () => {
    disposed = true;
    themes?.disconnect();
    win?.removeEventListener(DESIGN_SYSTEM_CHANGED_EVENT, onSystemChange);
    removeSlot();
  };
}
