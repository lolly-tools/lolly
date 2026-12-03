// SPDX-License-Identifier: MPL-2.0
// footer-nav.ts - the bottom nav bar's MARKUP: [Pro?] [Settings]  <search>  [Verify]
// [Docs]. Since plans/99 M1 the live bar is a shell-level singleton rendered and
// wired ONCE by components/search-bar.ts (views claim its field instead of building
// their own footer); the only other consumer is the component library's in-flow
// specimen. This module stays markup-only so that split holds.
import { escape } from '../utils.ts';
import { t, docsAppHref } from '../i18n.ts';
import { icon } from '../lib/icons.ts';
import { closeButtonHtml } from '../lib/close-button.ts';
import { jellyActive } from '../lib/jelly.ts';
import { privacyNoticeAcknowledged } from '../views/privacy-notice.ts';
import { viewToggle, type ViewToggleKey } from './view-toggle.ts';

/** The nav-bar glyphs (Lucide house style), shared so all three footers match.
 *  Path data lives in lib/icons.ts - .shield is 'shieldCheck' there, deduped
 *  against profile.ts's identical VERIFY_SHIELD (component-audit rec 5). */
export const NAV_ICONS = {
  search: icon('search'),
  shield: icon('shieldCheck'),
  zap: icon('zap'),
  table: icon('table'),
  help: icon('help'),
  settings: icon('sliders'),
  open: icon('upload'),
} as const;

/** The standard `.gallery-search` field + its ✕ clear button (Tools gallery + Catalogue
 *  use it verbatim, component-audit rec 11 - previously the gallery minted its own
 *  `.gallery-search-clear` with inline JS styles while the catalog borrowed projects'
 *  `.projects-search-clear`). `type="text"` (not "search") so the browser's own native
 *  cancel button doesn't double up with ours. The ✕ starts `hidden` unless `value` is
 *  already non-empty (a restored query) - each view toggles the `hidden` attribute as
 *  the field's content changes. */
export function gallerySearchBox(opts: { placeholder: string; ariaLabel: string; value?: string; className?: string; clearLabel?: string; kbdHint?: { label: string; title: string } }): string {
  const cls = opts.className ?? 'gallery-search';
  const value = opts.value ?? '';
  // The spotlight chord hint (plans/99 section 2f): a decorative <kbd> chip right-aligned
  // inside the box. aria-hidden - it duplicates nothing (the chord is a shortcut,
  // not the only path) and screen-reader users get the combobox semantics instead.
  // Starts hidden when the field already has text (the ✕ takes that corner);
  // search-bar's syncClear toggles it as the content changes, and gallery.css
  // hides it on coarse pointers and under 640px.
  const kbd = opts.kbdHint
    ? `<kbd class="gallery-search-kbd" aria-hidden="true" title="${escape(opts.kbdHint.title)}"${value ? ' hidden' : ''}>${escape(opts.kbdHint.label)}</kbd>`
    : '';
  // Jelly effects mode swaps the native field for a <jelly-input>. Every caller
  // keeps working untouched: they query by the same class, `.value` is a live
  // getter/setter on the host, and the inner field's `input`/keydown events are
  // composed so host-bound listeners fire as before. The icon + ✕ still overlay
  // the field (they need z-index above the jelly canvas - footer-nav.css).
  const field = jellyActive()
    // The inline padding-inline var is required: it insets the shadow
    // field's text clear of the overlaid magnifier/✕. It must be INLINE - the
    // lib/jelly.ts bridge sheet is unlayered and sets a chrome-wide
    // --jelly-input-padding-inline, and unlayered rules beat any @layer views
    // stylesheet rule regardless of specificity; only an inline style outranks it.
    // height inline for the same cascade reason as padding-inline: the component's
    // shadow `:host{height:56px}` reads too tall / over-padded next to the footer's
    // jelly-button links. 2.75rem (44px) trims the vertical padding to match them.
    ? `<jelly-input class="${cls}" style="--jelly-input-padding-inline:2.1rem;height:2.75rem" type="text" placeholder="${escape(opts.placeholder)}" autocomplete="off" label="${escape(opts.ariaLabel)}"${value ? ` value="${escape(value)}"` : ''}></jelly-input>`
    : `<input class="${cls}" type="text" placeholder="${escape(opts.placeholder)}" autocomplete="off" spellcheck="false" aria-label="${escape(opts.ariaLabel)}"${value ? ` value="${escape(value)}"` : ''}>`;
  return `<div class="gallery-search-wrap${jellyActive() ? ' gallery-search-wrap--jelly' : ''}">
    <div class="gallery-search-box">
      <span class="gallery-search-icon" aria-hidden="true">${NAV_ICONS.search}</span>
      ${field}
      ${closeButtonHtml({ size: 'sm', className: 'gallery-search-clear', label: opts.clearLabel ?? t('Clear search'), attrs: { 'data-search-clear': true, hidden: !value } })}
      ${kbd}
    </div>
  </div>`;
}

export interface FooterNavOpts {
  /** The middle search field - gallerySearchBox(...). */
  searchHtml: string;
  /** Active browse view tab for the mobile bottom switcher (null when none of the four). */
  activeTab?: ViewToggleKey | null;
}

// Jelly nav items are <jelly-button>s (the component is a real <button>, not a
// link), so they navigate on click here. Composed shadow clicks retarget to the
// host; a modifier click opens a new tab so the "open in new tab" affordance of
// the <a>s they replace is preserved. Installed once, on the first jelly render.
let navHandlerInstalled = false;
function ensureNavHandler(): void {
  if (navHandlerInstalled || typeof document === 'undefined') return;
  navHandlerInstalled = true;
  document.addEventListener('click', (e: MouseEvent) => {
    const host = e.target instanceof Element ? e.target.closest<HTMLElement>('jelly-button[data-href]') : null;
    const href = host?.getAttribute('data-href');
    if (!href) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey) window.open(href, '_blank', 'noopener');
    else location.assign(href);
  });
}

/** One footer nav item - the plain `.btn` link, or its soft-body <jelly-button>
 *  stand-in (data-href → the click handler above) when the jelly flag is on. */
function navItem(o: { href: string; nativeClass: string; variant?: string; style?: string; sfx?: string; aria: string; inner: string }): string {
  const sfxAttr = o.sfx ? ` data-sfx="${o.sfx}"` : '';
  if (jellyActive()) {
    // Only the layout class `gallery-nav-jelly` rides on the host - NOT `.btn` /
    // `.gallery-nav-link` (their `.gallery-footer > .btn` display/flex rules would
    // fight the jelly host box). `size="sm"` gives compact padding; the visible
    // .gallery-nav-label span keeps its class so the mobile label-hide still works.
    // nosemgrep: lolly-href-escape-is-not-scheme-validation - footerNav()'s four literal routes ('#/batch', '#/settings', '#/verify', docsAppHref('index') → '#/docs/index')
    return `<jelly-button class="gallery-nav-jelly" size="sm"${o.variant ? ` variant="${o.variant}"` : ''}${o.style ?? ''} data-href="${escape(o.href)}"${sfxAttr} aria-label="${escape(o.aria)}">${o.inner}</jelly-button>`;
  }
  // nosemgrep: lolly-href-escape-is-not-scheme-validation - same four literal footerNav() routes as the jelly branch above
  return `<a href="${escape(o.href)}" class="${o.nativeClass}"${sfxAttr} aria-label="${escape(o.aria)}">${o.inner}</a>`;
}

/** The shared bottom bar: desktop shows [Open] [Settings] <search> [Verify] [Docs];
 *  mobile (<= 640px) hides those four (they live in the profile menu) and shows
 *  [Tools | Utilities | Assets | Projects] alongside the expandable <search> in one row. */
export function footerNav({ searchHtml, activeTab = null }: FooterNavOpts): string {
  if (jellyActive()) ensureNavHandler();
  const label = (txt: string) => `<span class="gallery-nav-label">${txt}</span>`;
  // "Open" is an ACTION, not a route - it opens the OS file picker to import a
  // .lolly / design / image (drop-router's openDropFilePicker). So it's a button,
  // not a link, wired document-level in main.ts on the [data-open-file] hook.
  const openAria = t('Open a file - import a .lolly, design or image');
  const openInner = `${NAV_ICONS.open}${label(t('Open'))}`;
  const open = jellyActive()
    ? `<jelly-button class="gallery-nav-jelly" size="sm" variant="platinum" data-open-file data-sfx="click" aria-label="${escape(openAria)}">${openInner}</jelly-button>`
    : `<button type="button" class="gallery-nav-link btn" data-open-file data-sfx="click" aria-label="${escape(openAria)}">${openInner}</button>`;
  const settings = navItem({
    href: '#/settings', nativeClass: 'gallery-nav-link btn', variant: 'platinum', sfx: 'click',
    aria: t('Settings - preferences, design system and this device'), inner: `${NAV_ICONS.settings}${label(t('Settings'))}`,
  });
  // Verify is one of the bar's four quiet buttons. It was a filled pill, which made
  // three filled buttons on the first screen (the welcome's "Start making", the strip's
  // "Open" and this one), so nothing led. The filled one is now the action that starts work.
  const verify = navItem({
    href: '#/verify', nativeClass: 'gallery-nav-link btn', variant: 'platinum', sfx: 'verify',
    aria: t('Verify Content Credentials - check any file on-device'), inner: `${NAV_ICONS.shield}${label(t('Verify'))}`,
  });
  // In-app route, not the static /info page (Andy, 2026-08-16): the reader who
  // taps Docs keeps the app experience - the music keeps playing and the a11y
  // prefs stay applied - because #/docs rehosts the same built pages inside the
  // shell. The static /info URLs remain the share/SEO surface (docsHref).
  const whatIs = navItem({
    href: docsAppHref('index'), nativeClass: 'gallery-info-link btn', variant: 'platinum',
    // "Docs", one name for the docs front door everywhere (plan 354 D1 and D2): it was
    // "What?", while the docs themselves said Welcome and Home.
    aria: t('Docs - guides and help'), inner: `${NAV_ICONS.help}${label(t('Docs'))}`,
  });
  // First run only (plans/163 F11): on a phone the four buttons collapse to bare
  // glyphs, which a newcomer has to guess at. While the privacy notice is still
  // unacknowledged - the app's existing "this person has just arrived" flag, also
  // set by settling the welcome dialog - the bar carries data-first-run and
  // gallery.css shows each button's name underneath in small muted type. Once the
  // flag is set the attribute is gone and the markup is byte-identical to before.
  const views = viewToggle(activeTab, { className: 'gallery-footer-views' });
  const firstRun = privacyNoticeAcknowledged() ? '' : ' data-first-run';
  return `
    <footer class="gallery-footer${jellyActive() ? ' gallery-footer--jelly' : ''}"${firstRun}>
      ${open}
      ${settings}
      ${views}
      ${searchHtml}
      ${verify}
      ${whatIs}
    </footer>`;
}
