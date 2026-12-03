// SPDX-License-Identifier: MPL-2.0
import { escape as escapeText } from '../../utils.ts';
import { t, tRaw } from '../../i18n.ts';
import type { LicenceLabel } from '../../lib/asset-rights.ts';
import { tuneLicenceChoices } from '../../lib/tune-provenance.ts';

/** The versions a saved tune records, in one line: "Lolly 1.2.0, engine 1.300.0". */
export function tuneVersionsText(v: { lolly?: string; engine?: string }): string {
  if (v.lolly && v.engine) return tRaw('Lolly {lolly}, engine {engine}', { lolly: v.lolly, engine: v.engine });
  return v.lolly ? tRaw('Lolly {lolly}', { lolly: v.lolly }) : tRaw('engine {engine}', { engine: v.engine ?? '' });
}

/**
 * The licence menu for a tune its maker made in the music generator: "Not recorded"
 * first (selected only for a tune with no licence recorded, as one saved before
 * 2026-11-15 has none), then the licences a person can declare for their own work. A declaration the menu does not list (one that arrived some
 * other way) stays shown and selected, so the menu never reads as a change.
 */
export function tuneLicencePick(label: LicenceLabel | null): string {
  const choices = tuneLicenceChoices();
  const current = label?.declared ?? '';
  const listed = choices.some(c => c.id === current);
  const option = (value: string, text: string): string =>
    `<option value="${escapeText(value)}"${value === current ? ' selected' : ''}>${escapeText(text)}</option>`;
  return `<select class="field-select field-select--sm field-select--auto cat-tune-licence" data-tune-licence aria-label="${escapeText(t('Licence for this tune'))}">`
    + option('', t('Not recorded'))
    + (current && !listed ? option(current, label?.full ?? current) : '')
    + choices.map(c => option(c.id, c.name)).join('')
    + '</select>';
}

