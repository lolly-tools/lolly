// SPDX-License-Identifier: MPL-2.0
/**
 * brand editor: "Tools start on", a row in the Colour roles wing.
 *
 * A design system may state the colour treatment its tools open with. The row is one
 * select: each tool's own choice (nothing stated), or one of the four treatments a
 * tool's own Colour treatment input offers, in the tools' words. The engine applies
 * the value to new work only, so the tip says that saved work keeps its own.
 *
 * The select is part of the room's scaffold (derive.ts). This module keeps its value
 * in step with the document and writes a change the way every Colours room edit does:
 * an undo snapshot, the new document, a save.
 */
import { readToolStart, toolStartEditable, withToolStart, TOOL_START_GROUNDS, type ToolStartGround } from '../design-system/tool-start.ts';
import { bindOp, type BrandEditorCtx } from './context.ts';

/** The select's value for "nothing stated". */
const OWN = '';

export function renderToolStart(bedit: BrandEditorCtx): void {
  const row = bedit.root.querySelector<HTMLElement>('[data-be-toolstart]');
  const select = row?.querySelector<HTMLSelectElement>('[data-be-toolstart-select]');
  if (!row || !select || !bedit.doc) return;
  const editable = toolStartEditable(bedit.doc);
  select.hidden = !editable;
  const note = row.querySelector<HTMLElement>('[data-be-toolstart-note]');
  if (note) note.hidden = editable;
  select.value = readToolStart(bedit.doc) ?? OWN;
}

export function wireToolStart(bedit: BrandEditorCtx): void {
  const select = bedit.root.querySelector<HTMLSelectElement>('[data-be-toolstart-select]');
  if (!select) return;
  // Undo and every other repaint bring the select back to what the document states.
  bedit.paletteHooks.push(() => renderToolStart(bedit));
  select.addEventListener('change', () => {
    if (!bedit.doc || !toolStartEditable(bedit.doc)) return;
    const chosen = (TOOL_START_GROUNDS as readonly string[]).includes(select.value) ? (select.value as ToolStartGround) : null;
    if (chosen === readToolStart(bedit.doc)) return;
    bedit.state.pushUndo(select.getAttribute('aria-label') ?? '');
    bedit.doc = withToolStart(bedit.doc, chosen);
    bedit.state.persist(true);
  });
  renderToolStart(bedit);
}

export function toolStartOps(bedit: BrandEditorCtx) {
  return {
    renderToolStart: bindOp(bedit, renderToolStart),
    wireToolStart: bindOp(bedit, wireToolStart),
  };
}
