// SPDX-License-Identifier: MPL-2.0
/**
 * Locks whole-page browser zoom across Lolly's app chrome while leaving every
 * content stage free to zoom its own artwork, asset, slide or 3D scene.
 *
 * Content stages (#tool-stage, Design free-canvas, Assets .cat-zoom-stage,
 * .doc-lightbox-stage, .cropper-stage, timeline-panel and framing-overlay) attach
 * their wheel, pointer and Safari gesture listeners directly on their stage
 * elements. Registering the app-wide guard on `document` in the bubble phase runs
 * AFTER those stage handlers: stages zoom their content first, and any unhandled
 * trackpad pinch (`wheel` with `ctrlKey`), WebKit gesture (`gesturestart`,
 * `gesturechange`, `gestureend`) or two-finger touch (`touchmove` with more than
 * one touch) over UI chrome has `preventDefault()` called so the browser never
 * magnifies sidebars, toolbars, cards or dialogs.
 */

export const ALLOW_NATIVE_PINCH_SELECTOR = '.pr-stage, [data-allow-page-zoom]';

export function allowsNativePinch(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false;
  const el = target as Element;
  // A magnified viewport may put app chrome under both fingers on the way back out.
  return (el.ownerDocument?.defaultView?.visualViewport?.scale ?? 1) > 1 || Boolean(el.closest(ALLOW_NATIVE_PINCH_SELECTOR));
}

const GESTURE_TYPES = ['gesturestart', 'gesturechange', 'gestureend'] as const;

export function installPreventUiZoom(doc: Document = document): () => void {
  const onWheel = (e: WheelEvent): void => {
    if (e.ctrlKey && !e.defaultPrevented && !allowsNativePinch(e.target)) {
      e.preventDefault();
    }
  };
  const onGesture = (e: Event): void => {
    if (!e.defaultPrevented && !allowsNativePinch(e.target)) {
      e.preventDefault();
    }
  };
  const onTouchMove = (e: TouchEvent): void => {
    if (e.touches && e.touches.length > 1 && !e.defaultPrevented && !allowsNativePinch(e.target)) {
      e.preventDefault();
    }
  };

  doc.addEventListener('wheel', onWheel, { passive: false });
  for (const type of GESTURE_TYPES) {
    doc.addEventListener(type, onGesture, { passive: false });
  }
  doc.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    doc.removeEventListener('wheel', onWheel);
    for (const type of GESTURE_TYPES) {
      doc.removeEventListener(type, onGesture);
    }
    doc.removeEventListener('touchmove', onTouchMove);
  };
}
