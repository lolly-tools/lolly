// SPDX-License-Identifier: MPL-2.0
// footer-nav.ts - the bottom bar's MARKUP: desktop shows the centered search box;
// mobile (<= 640px) shows the 4 browse tabs (Tools | Utilities | Assets | Projects)
// side-by-side with the expandable search pill. Open, Settings, Verify and Docs live
// in the top-right profile menu (components/profile-menu.ts). Since plans/99 M1 the
// live bar is a shell-level singleton rendered and wired ONCE by components/search-bar.ts;
// the only other consumer is the component library's in-flow specimen.
import { escape } from '../utils.ts';
import { t } from '../i18n.ts';
import { icon } from '../lib/icons.ts';
import { closeButtonHtml } from '../lib/close-button.ts';
import { jellyActive } from '../lib/jelly.ts';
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

/** The shared bottom bar: desktop shows the centered <search> box; mobile (<= 640px)
 *  shows [Tools | Utilities | Assets | Projects] alongside the expandable <search>
 *  in one row. Open, Settings, Verify and Docs live in components/profile-menu.ts. */
export function footerNav({ searchHtml, activeTab = null }: FooterNavOpts): string {
  const views = viewToggle(activeTab, { className: 'gallery-footer-views' });
  return `
    <footer class="gallery-footer${jellyActive() ? ' gallery-footer--jelly' : ''}">
      ${views}
      ${searchHtml}
    </footer>`;
}
