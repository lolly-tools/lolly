// SPDX-License-Identifier: MPL-2.0
/**
 * The opening screen every utility view shares: a page header that is a title
 * with its description behind an info tip, and one drop area. A view supplies
 * its words, icon and file input; the look and the spacing are stated once, in
 * styles/parts/plat-page.css.
 */

import { helpTip, wireHelpTips } from '../components/help-tip.ts';
import '../components/help-tip.css';
import '../styles/parts/plat-page.css';
import { escape as escapeHtml } from '../utils.ts';
import { icon, type IconName } from './icons.ts';

/**
 * `title` and `about` are plain text. `actions` is trusted markup for links or
 * buttons that belong to the whole page; it sits at the far end of the row.
 */
export function platHeaderHtml(title: string, about: string, actions = ''): string {
  const tip = helpTip(about);
  return `<header class="plat-header plat-header--tool help-tip-host">`
    + `<h1 class="plat-title">${escapeHtml(title)}</h1>${tip.button}`
    + (actions ? `<div class="plat-header-actions">${actions}</div>` : '')
    + `${tip.pop}</header>`;
}

/** Wire the header's tip. Call once after the view's markup is in place. */
export function wirePlatHeader(view: HTMLElement): void {
  wireHelpTips(view);
}

export interface PlatDropOptions {
  /** The view's own class, kept for its script and tests. */
  className: string;
  icon: IconName;
  /** What to drop, as a short imperative: "Drop a file here". */
  lead: string;
  /** The button's words: "Choose a file…". */
  choose: string;
  /** Accepted kinds as one short line. Optional. */
  formats?: string;
  ariaLabel: string;
  /** The hidden file input, as trusted markup. */
  input: string;
}

/**
 * One drop area. The button is a real button carrying `data-pick`; the area
 * itself is not a second control, so a keyboard reaches the choice once.
 */
export function platDropHtml(o: PlatDropOptions): string {
  return `<div class="plat-drop ${o.className}" data-drop aria-label="${escapeHtml(o.ariaLabel)}">`
    + o.input
    + `<span class="plat-drop-icon" aria-hidden="true">${icon(o.icon, { size: 28 })}</span>`
    + `<strong class="plat-drop-lead">${escapeHtml(o.lead)}</strong>`
    + `<button type="button" class="btn plat-drop-choose" data-pick>${escapeHtml(o.choose)}</button>`
    + (o.formats ? `<small class="plat-drop-formats">${escapeHtml(o.formats)}</small>` : '')
    + `</div>`;
}
