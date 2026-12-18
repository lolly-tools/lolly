// SPDX-License-Identifier: MPL-2.0
/**
 * On touch screens (`pointer: coarse`), adapt Design's starter sample prompt so newcomers
 * read the exact touch gesture supported ("Double-tap any text…") without changing the
 * cross-shell manifest defaults in `community/design/tool.json`.
 */

const DESKTOP_SAMPLE_LEAD = 'Double-click any text to edit it.';
const TOUCH_SAMPLE_LEAD = 'Double-tap any text to edit it.';

export function isCoarsePointer(): boolean {
  return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(pointer: coarse)').matches;
}

export function adaptTouchSamplePrompt(canvasEl: HTMLElement | null, editingActive: boolean): void {
  if (!canvasEl || editingActive || !isCoarsePointer()) return;
  for (const textEl of canvasEl.querySelectorAll<HTMLElement>('.lolly-box-text')) {
    if (textEl.getAttribute('contenteditable') === 'true') continue;
    const walker = canvasEl.ownerDocument.createTreeWalker(textEl, 4 /* NodeFilter.SHOW_TEXT */);
    let node = walker.nextNode();
    while (node) {
      const val = node.nodeValue ?? '';
      if (val.includes(DESKTOP_SAMPLE_LEAD)) {
        node.nodeValue = val.replace(DESKTOP_SAMPLE_LEAD, TOUCH_SAMPLE_LEAD);
      }
      node = walker.nextNode();
    }
  }
}
