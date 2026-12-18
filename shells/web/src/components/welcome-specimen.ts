// SPDX-License-Identifier: MPL-2.0
/**
 * Miniature poster card specimen for the first-visit greeting (components/welcome-hero.ts).
 * Mirrors the destination `brand-starter` poster (primary colour field, geometric picture
 * panel, kicker, three headline lines and footer line) so hovering or tapping a colour
 * swatch transforms the artwork right beside the pointer or finger.
 */
import { escape as escapeHtml } from '../utils.ts';

/** Render the mini poster specimen card. Clicking the specimen opens Design on `brand-starter`. */
export function welcomeSpecimenMarkup(previewHex: string | null): string {
  const style = previewHex ? ` style="--wh-specimen:${escapeHtml(previewHex)}"` : '';
  return `<div class="welcome-specimen" data-welcome-specimen data-choice="make" aria-hidden="true"${style}>
    <span class="welcome-specimen-canvas">
      <span class="welcome-specimen-copy">
        <span class="welcome-specimen-kicker"></span>
        <span class="welcome-specimen-lines">
          <span class="welcome-specimen-line welcome-specimen-line--1"></span>
          <span class="welcome-specimen-line welcome-specimen-line--2"></span>
          <span class="welcome-specimen-line welcome-specimen-line--3"></span>
        </span>
        <span class="welcome-specimen-foot"></span>
      </span>
      <span class="welcome-specimen-art">
        <span class="welcome-specimen-orb"></span>
        <span class="welcome-specimen-arc"></span>
      </span>
    </span>
  </div>`;
}

/** Update the live colour variable on the greeting card without rebuilding its markup. */
export function previewSpecimenColour(card: HTMLElement, hex: string | null): void {
  if (hex) card.style.setProperty('--wh-specimen', hex);
  else card.style.removeProperty('--wh-specimen');
}
