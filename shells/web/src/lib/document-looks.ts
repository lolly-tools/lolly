// SPDX-License-Identifier: MPL-2.0
import type { DocumentThemeGroup, ThemeOptionSwatch, ThemeSelection } from './document-theme.ts';
import { backgroundLabel } from './theme-option-label.ts';

/** Pair a colourway with its two appearances in the comparison sheet. Group and
 * option ids here belong to the sheet. The choices map holds the authored ids
 * that are written to the document and its link. */
export function documentLooks(
  axes: DocumentThemeGroup[], swatchFor: (changes: ThemeSelection) => ThemeOptionSwatch | undefined,
) {
  const groups: DocumentThemeGroup[] = [];
  const choices = new Map<string, Map<string, ThemeSelection>>();
  const modes = axes.filter(axis => axis.kind === 'mode');
  const colours = axes.filter(axis => axis.kind === 'colourway');
  const mode = modes.length === 1 && modes[0]?.options.length === 2 ? modes[0] : null;
  const colour = mode && colours.length === 1 ? colours[0] : null;

  function add(axis: DocumentThemeGroup, pairing?: { axis: DocumentThemeGroup; id: string; label: string }): void {
    const id = pairing ? JSON.stringify([pairing.axis.id, pairing.id, axis.id]) : JSON.stringify([axis.id]);
    const changes = new Map<string, ThemeSelection>();
    choices.set(id, changes);
    const active = !pairing || pairing.axis.active === pairing.id ? axis.active : '';
    const ordered = axis === mode ? [...axis.options].sort((a, b) => Number(b.canonical) - Number(a.canonical)) : axis.options;
    const options = ordered.map(option => {
      const change: ThemeSelection = { [axis.id]: option.id };
      if (pairing) change[pairing.axis.id] = pairing.id;
      changes.set(option.id, change);
      const label = axis === mode ? backgroundLabel(option.label) : option.label;
      const swatch = axis === mode ? swatchFor(change) : option.swatch;
      return { ...option, label, swatch };
    });
    groups.push({ ...axis, id, label: pairing?.label ?? axis.label, active, options });
  }

  for (const axis of axes) {
    if (axis === colour && mode) {
      for (const option of axis.options) add(mode, { axis, id: option.id, label: option.label });
    } else if (!colour || axis !== mode) add(axis);
  }
  return { groups, choices };
}
