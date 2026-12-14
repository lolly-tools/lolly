// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { installPreventUiZoom } from './prevent-ui-zoom.ts';
import { mountPreviewGestures } from './preview-gestures.ts';

test('prevent-ui-zoom blocks chrome pinch zoom while allowing content stages to zoom first', () => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <aside id="sidebar"><button id="btn">Filter</button></aside>
    <div id="tool-stage"><div id="canvas">Art</div></div>
    <div class="pr-stage"><div class="pr-page">Slide</div></div>
  </body></html>`);
  const { document, WheelEvent, Event } = dom.window;

  let stageScale = 1;
  const stage = document.getElementById('tool-stage')!;
  stage.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) {
        stageScale *= e.deltaY < 0 ? 1.2 : 0.8;
        e.preventDefault();
      }
    },
    { passive: false },
  );
  stage.addEventListener('gesturechange', (e) => {
    const scale = (e as Event & { scale?: number }).scale ?? 1;
    stageScale = scale;
    e.preventDefault();
  });

  const dispose = installPreventUiZoom(document);
  try {
    const sidebarBtn = document.getElementById('btn')!;

    // Trackpad pinch (ctrl+wheel) over sidebar chrome is blocked.
    const chromeWheel = new WheelEvent('wheel', {
      deltaY: -12,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    sidebarBtn.dispatchEvent(chromeWheel);
    assert.equal(chromeWheel.defaultPrevented, true, 'ctrl+wheel over UI chrome is suppressed');
    assert.equal(stageScale, 1, 'stage scale stays untouched');

    // Regular two-finger scroll (no ctrlKey) over sidebar chrome scrolls normally.
    const normalScroll = new WheelEvent('wheel', {
      deltaY: 40,
      ctrlKey: false,
      bubbles: true,
      cancelable: true,
    });
    sidebarBtn.dispatchEvent(normalScroll);
    assert.equal(normalScroll.defaultPrevented, false, 'plain wheel scrolling stays native');

    // Trackpad pinch over the content stage zooms the stage first.
    const stageWheel = new WheelEvent('wheel', {
      deltaY: -12,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.getElementById('canvas')!.dispatchEvent(stageWheel);
    assert.equal(stageWheel.defaultPrevented, true);
    assert.equal(stageScale, 1.2, 'content stage zoomed before document guard');

    // Safari / WebKit gesturestart + gesturechange over chrome are blocked.
    const chromeGesture = Object.assign(
      new Event('gesturechange', { bubbles: true, cancelable: true }),
      { scale: 1.6 },
    );
    sidebarBtn.dispatchEvent(chromeGesture);
    assert.equal(chromeGesture.defaultPrevented, true, 'WebKit gesture over chrome is suppressed');
    assert.equal(stageScale, 1.2, 'chrome gesture did not alter stage scale');

    // Safari / WebKit gesturechange over the content stage zooms the content stage.
    const stageGesture = Object.assign(
      new Event('gesturechange', { bubbles: true, cancelable: true }),
      { scale: 1.85 },
    );
    document.getElementById('canvas')!.dispatchEvent(stageGesture);
    assert.equal(stageGesture.defaultPrevented, true);
    assert.equal(stageScale, 1.85, 'WebKit gesture over stage updated stage scale');

    // Multi-touch touchmove over UI chrome is suppressed, single-touch scroll is allowed.
    const singleTouch = Object.assign(
      new Event('touchmove', { bubbles: true, cancelable: true }),
      { touches: [{ clientX: 10, clientY: 20 }] },
    );
    sidebarBtn.dispatchEvent(singleTouch);
    assert.equal(singleTouch.defaultPrevented, false, 'single-finger scroll is allowed');

    const pinchTouch = Object.assign(
      new Event('touchmove', { bubbles: true, cancelable: true }),
      { touches: [{ clientX: 10, clientY: 20 }, { clientX: 90, clientY: 120 }] },
    );
    sidebarBtn.dispatchEvent(pinchTouch);
    assert.equal(pinchTouch.defaultPrevented, true, 'two-finger pinch on UI chrome is suppressed');

    // Opted-in presentation stage (.pr-stage) keeps native pinch behavior.
    const presentPinch = Object.assign(
      new Event('touchmove', { bubbles: true, cancelable: true }),
      { touches: [{ clientX: 10, clientY: 20 }, { clientX: 90, clientY: 120 }] },
    );
    document.querySelector('.pr-page')!.dispatchEvent(presentPinch);
    assert.equal(presentPinch.defaultPrevented, false, '.pr-stage keeps native pinch opt-in');
  } finally {
    dispose();
  }
});

test('mountPreviewGestures zooms asset previews on WebKit trackpad gesture events', () => {
  const dom = new JSDOM('<!doctype html><html><body><div class="cat-zoom-stage"></div></body></html>');
  const prevElement = globalThis.Element;
  const prevAbort = globalThis.AbortController;
  globalThis.Element = dom.window.Element;
  globalThis.AbortController = dom.window.AbortController;
  const stage = dom.window.document.querySelector<HTMLElement>('.cat-zoom-stage')!;
  let scale = 1;
  const gestures = mountPreviewGestures(stage, {
    enabled: () => true,
    pannable: () => scale > 1,
    pan: () => {},
    pinch: (ratio) => {
      scale *= ratio;
    },
    toggle: () => {},
  });
  try {
    const start = Object.assign(
      new dom.window.Event('gesturestart', { bubbles: true, cancelable: true }),
      { scale: 1, clientX: 120, clientY: 80 },
    );
    stage.dispatchEvent(start);
    assert.equal(start.defaultPrevented, true);

    const change1 = Object.assign(
      new dom.window.Event('gesturechange', { bubbles: true, cancelable: true }),
      { scale: 1.5, clientX: 120, clientY: 80 },
    );
    stage.dispatchEvent(change1);
    assert.equal(change1.defaultPrevented, true);
    assert.ok(Math.abs(scale - 1.5) < 1e-9);

    const change2 = Object.assign(
      new dom.window.Event('gesturechange', { bubbles: true, cancelable: true }),
      { scale: 2.25, clientX: 120, clientY: 80 },
    );
    stage.dispatchEvent(change2);
    assert.ok(Math.abs(scale - 2.25) < 1e-9);
  } finally {
    gestures.destroy();
    globalThis.Element = prevElement;
    globalThis.AbortController = prevAbort;
  }
});

test('a magnified page can pinch back out over app chrome', () => {
  const dom = new JSDOM('<button>Projects</button>');
  const doc = dom.window.document;
  Object.defineProperty(dom.window, 'visualViewport', { value: { scale: 2 } });
  const cleanup = installPreventUiZoom(doc);
  try {
    const gesture = new dom.window.Event('gesturechange', { bubbles: true, cancelable: true });
    doc.querySelector('button')!.dispatchEvent(gesture);
    assert.equal(gesture.defaultPrevented, false);
  } finally { cleanup(); dom.window.close(); }
});
