// SPDX-License-Identifier: MPL-2.0
import { DragVelocity } from './drag-velocity.ts';

/** A transient bottom sheet has one stop. Only its grip owns the gesture.
 * The rest of the sheet keeps native scrolling, scrubbing and selection. */
export function wireSheetDismiss(grip: HTMLElement, sheet: HTMLElement, close: () => void): void {
  const velocity = new DragVelocity();
  let pointer: number | null = null;
  let startX = 0;
  let startY = 0;
  let threshold = 0;
  let moved = false;

  const clear = (): void => {
    pointer = null;
    sheet.style.removeProperty('translate');
  };

  grip.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || pointer !== null) return;
    if ((e.target as Element).closest('button, input, a, select, textarea') && e.target !== grip) return;
    moved = false;
    pointer = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    threshold = Math.min(130, sheet.getBoundingClientRect().height * 0.3);
    velocity.reset(startY, e.timeStamp);
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointermove', e => {
    if (pointer !== e.pointerId) return;
    const dy = e.clientY - startY;
    if (!moved) {
      const dx = Math.abs(e.clientX - startX);
      if (Math.max(dx, Math.abs(dy)) < 8) return;
      moved = true;
      if (dy <= dx) { clear(); return; }
    }
    velocity.push(e.clientY, e.timeStamp);
    sheet.style.translate = `0 ${Math.max(0, dy)}px`;
  });
  grip.addEventListener('pointerup', e => {
    if (pointer !== e.pointerId) return;
    const dy = e.clientY - startY;
    clear();
    if (moved && dy > 0 && (dy >= threshold || velocity.read(e.timeStamp).dir === 1)) close();
  });
  const cancel = (e: PointerEvent): void => {
    if (pointer === e.pointerId) clear();
  };
  grip.addEventListener('lostpointercapture', cancel);
  grip.addEventListener('pointercancel', cancel);
  // A release over a captured button can still produce a click, even after
  // the user pulled the grip back. A keyboard activation has no click count.
  grip.addEventListener('click', e => {
    if (moved && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
}
