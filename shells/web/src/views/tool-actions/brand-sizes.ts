// SPDX-License-Identifier: MPL-2.0
/**
 * Export panel: the design system's own sizes, above the width and height fields.
 *
 * A design system may list the sizes its work is made at (lib/brand-sizes.ts). The
 * panel offers them in one select, a group for each set. Choosing a size fills the
 * width, height, unit and DPI fields the way typing them would, so the canvas follows
 * and, in Lolly Design, the active artboard takes the size. The fields stay the truth:
 * the choice is not saved, and editing a field by hand returns the select to its
 * prompt.
 *
 * The row is in the panel's markup, hidden. It is shown only when the design system
 * lists at least one size, so a system without sizes has the panel it always had.
 */
import { brandSizeGroups, type BrandSizeOption } from '../../lib/brand-sizes.ts';
import { bindOp, type ActionsCtx } from './context.ts';

export function wireBrandSizes(ta: ActionsCtx): void {
  const { el, host } = ta;
  const row = el?.querySelector<HTMLElement>('[data-brand-sizes]');
  const select = row?.querySelector<HTMLSelectElement>('[data-action="export-brand-size"]');
  if (!row || !select || !host.tokens?.snapshot) return;
  const byValue = new Map<string, BrandSizeOption>();
  void (async () => {
    let doc: unknown;
    try { doc = (await host.tokens!.snapshot!())?.document; } catch { return; }
    const groups = brandSizeGroups(doc);
    if (!groups.length || !select.isConnected) return;
    for (const group of groups) {
      const optgroup = document.createElement('optgroup');
      optgroup.label = group.label;
      for (const size of group.options) {
        const option = document.createElement('option');
        option.value = size.value;
        option.textContent = size.label;
        optgroup.append(option);
        byValue.set(size.value, size);
      }
      select.append(optgroup);
    }
    row.hidden = false;
  })();
  select.addEventListener('change', () => {
    const size = byValue.get(select.value);
    if (!size) return;
    ta.video.setDims({ width: size.width, height: size.height, unit: size.unit, ...(size.dpi ? { dpi: size.dpi } : {}) });
    // In Lolly Design a committed size is the active artboard's size.
    ta.video.resizeArtboardFromDims();
  });
  // A size typed by hand is no longer the chosen one.
  for (const action of ['export-width', 'export-height', 'export-unit', 'export-dpi']) {
    el?.querySelector<HTMLElement>(`[data-action="${action}"]`)?.addEventListener('input', () => { select.value = ''; });
  }
}

export function brandSizesOps(ta: ActionsCtx) {
  return { wireBrandSizes: bindOp(ta, wireBrandSizes) };
}
