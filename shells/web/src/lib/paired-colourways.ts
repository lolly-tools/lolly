// SPDX-License-Identifier: MPL-2.0
import { backgroundLabel } from './theme-option-label.ts';
import type { DocumentThemeGroup, DocumentThemePort } from './document-theme.ts';

/** One radio group, one switch per press. Reuse the comparison controller's
 * resolved colours and atomic changes, including any other selected axes. */
export function pairedColourways(port: DocumentThemePort, groups: DocumentThemeGroup[]) {
  const colours = groups.filter(g => g.kind === 'colourway');
  const modes = groups.filter(g => g.kind === 'mode');
  const colour = colours[0];
  const mode = modes[0];
  if (!colour || !mode || colours.length !== 1 || modes.length !== 1 || mode.options.length !== 2) return null;
  const comparison = port.comparison?.();
  if (!comparison) return null;
  const rows = comparison.groups().filter(g => g.kind === 'mode');
  if (rows.length !== colour.options.length) return null;

  const options: DocumentThemeGroup['options'] = [];
  const descriptions: string[] = [];
  const choices = new Map<string, () => Promise<void>>();
  let active = '';
  for (const [i, row] of rows.entries()) {
    const palette = colour.options[i]!;
    if (row.options.length !== 2 || row.label !== palette.label) return null;
    for (const option of row.options) {
      const appearance = mode.options.find(o => o.id === option.id);
      if (!appearance || !option.swatch || !/^#[0-9a-f]{6}$/i.test(option.swatch.lead)) return null;
      const id = JSON.stringify([row.id, option.id]);
      if (palette.id === colour.active && appearance.id === mode.active) active = id;
      choices.set(id, () => comparison.choose(row.id, option.id));
      const name = palette.label + ', ';
      descriptions.push(name + backgroundLabel(appearance.label, true));
      options.push({ ...option, id, label: name + backgroundLabel(appearance.label) });
    }
  }
  if (!active) return null;
  const combined = { ...colour, active, options };
  return {
    group: combined,
    descriptions,
    names: colour.options.map(o => o.label),
    groups: groups.filter(g => g !== mode).map(g => g === colour ? combined : g),
    choose: (id: string) => choices.get(id)?.() ?? Promise.resolve(),
  };
}
