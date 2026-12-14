// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import {
  adoptOverlaysIntoTopLayer,
  collectSpatialTargets,
  cycleActiveTabs,
  decodeHatSwitchAxis,
  initGamepadFocus,
  isInsideSacredStage,
  isNintendoGamepadLayout,
  isValueLockableControl,
  pickNearestSpatialTarget,
  resolveActiveNavigationScope,
  resolveFocusFrameElement,
  resolveFocusFrameRadius,
  resolveGamepadIconButtonTip,
  resolveGamepadRoleButtons,
  resolveGamepadSticksAndDpad,
  resolveOverlayHost,
  resolvePlainArrowSpatialDir,
  stepLockedControl,
  triggerContextOrViewOptions,
  triggerQuickSelect,
} from './gamepad-focus.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const RETICLE_CSS = readFileSync(join(HERE, '../styles/parts/focus-reticle.css'), 'utf8');
const TOOL_INPUTS_TS = readFileSync(join(HERE, '../views/tool-inputs.ts'), 'utf8');
const STAGE_LAYOUT_TS = readFileSync(join(HERE, '../views/tool/stage-layout.ts'), 'utf8');

function box(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  } as DOMRect;
}

function mockRect(el: Element, left: number, top: number, width: number, height: number): void {
  const r = box(left, top, width, height);
  el.getBoundingClientRect = () => r;
  (el as HTMLElement).getClientRects = () => [r] as unknown as DOMRectList;
}

describe('gamepad-focus spatial scoring & card framing', () => {
  it('walks straight down and across a 2D card grid and connects narrow columns to a wide search bar', () => {
    const searchBar = box(40, 20, 920, 44);
    const c00 = box(40, 100, 210, 180);
    const c01 = box(270, 100, 210, 180);
    const c10 = box(40, 300, 210, 180);
    const c11 = box(270, 300, 210, 180);

    const items = [
      { item: 'search', rect: searchBar },
      { item: 'c00', rect: c00 },
      { item: 'c01', rect: c01 },
      { item: 'c10', rect: c10 },
      { item: 'c11', rect: c11 },
    ];

    assert.equal(pickNearestSpatialTarget(c00, 'right', items.filter(i => i.item !== 'c00')), 'c01');
    assert.equal(pickNearestSpatialTarget(c00, 'down', items.filter(i => i.item !== 'c00')), 'c10');
    assert.equal(pickNearestSpatialTarget(c00, 'up', items.filter(i => i.item !== 'c00')), 'search');
  });

  it('frames composite cards, sidebar checkboxes, vector cells, num-fields, closed details, and custom sliders', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <article class="gtile" id="card1">
        <button type="button" class="tile-check" id="check1">Select</button>
        <div class="gtile-body gtile-body--link">
          <a class="gtile-name" id="link1" href="#/tool/qr-code">QR Code</a>
          <a class="gtile-tpl" id="tpl1" href="#/tool/qr-code?template=">3 templates</a>
        </div>
      </article>
      <div class="folder-tile" id="fcard">
        <button type="button" class="tile-primary" id="fprim">Open</button>
        <button type="button" class="tile-menu-btn" id="fmenu">Menu</button>
      </div>
      <input type="range" class="field-range" id="rng"><div class="custom-slider" id="cslider" role="slider" tabindex="0"></div>
      <label class="input-row input-row--checkbox" id="chk-row"><input type="checkbox" class="field-check" id="chk-in"><span class="input-label">Legend</span></label>
      <label class="input-row input-row--checkbox input-row--pill" id="pill-row"><input type="checkbox" class="field-check" id="pill-in"><span class="input-label">Grid</span></label>
      <div class="vec-field" id="vf"><span class="vec-scrub">X</span><input type="number" class="vec-num" id="vn"></div>
      <div class="num-field" id="nf"><span class="num-field-lbl">W</span><input type="text" class="num-field-in" id="nfi"></div>
      <details class="input-section" id="sec-closed"><summary class="input-section-summary" id="sum-closed">Style</summary><div><input id="closed-in"></div></details>
      <details class="input-section" id="sec-open" open><summary class="input-section-summary" id="sum-open">Data</summary><div><input id="open-in"></div></details>
    </body></html>`);
    const doc = dom.window.document;

    assert.equal(resolveFocusFrameElement(doc.getElementById('link1')!), doc.getElementById('card1'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('tpl1')!), doc.getElementById('tpl1'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('check1')!), doc.getElementById('check1'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('fprim')!), doc.getElementById('fcard'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('fmenu')!), doc.getElementById('fmenu'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('rng')!), doc.getElementById('cslider'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('chk-in')!), doc.getElementById('chk-row'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('pill-in')!), doc.getElementById('pill-row'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('vn')!), doc.getElementById('vf'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('nfi')!), doc.getElementById('nf'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('sum-closed')!), doc.getElementById('sec-closed'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('sum-open')!), doc.getElementById('sum-open'));

    const cslider = doc.getElementById('cslider')!;
    cslider.style.borderRadius = '0px';
    assert.equal(resolveFocusFrameRadius(cslider, dom.window as unknown as Window), '8px');
  });

  it('collapses other cards to their primary target, excludes sacred stages, and traps inside open modals', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <nav class="view-toggle" id="vt">
        <a href="#/tools" data-view="tools" id="tab-tools" class="is-active">Tools</a>
        <a href="#/u" data-view="utilities" id="tab-util">Utilities</a>
      </nav>
      <article class="gtile" id="g1">
        <button type="button" class="tile-check" id="g1-check">Select</button>
        <a class="gtile-name" id="g1-name" href="#/tool/a">Tool A</a>
      </article>
      <article class="gtile" id="g2">
        <button type="button" class="tile-check" id="g2-check">Select</button>
        <a class="gtile-name" id="g2-name" href="#/tool/b">Tool B</a>
      </article>
      <div id="tool-canvas"><button type="button" id="canvas-btn">Inside Canvas</button></div>
      <dialog id="dlg"><button type="button" id="dlg-ok">OK</button></dialog>
    </body></html>`);
    const doc = dom.window.document;

    for (const id of ['vt', 'tab-tools', 'tab-util', 'g1', 'g1-check', 'g1-name', 'g2', 'g2-check', 'g2-name', 'canvas-btn', 'dlg', 'dlg-ok']) {
      mockRect(doc.getElementById(id)!, 10, 10, 120, 40);
    }

    assert.equal(isInsideSacredStage(doc.getElementById('canvas-btn')), true);

    const targets = collectSpatialTargets(doc, null).map(el => el.id);
    assert.deepEqual(targets, ['tab-tools', 'tab-util', 'g1-name', 'g2-name']);

    const fromG1 = collectSpatialTargets(doc, doc.getElementById('g1-name')).map(el => el.id);
    assert.deepEqual(fromG1, ['tab-tools', 'tab-util', 'g1-name', 'g2-name']);

    doc.documentElement.dataset.nativeViewTabs = 'mac';
    const nativeTargets = collectSpatialTargets(doc, null).map(el => el.id);
    assert.deepEqual(nativeTargets, ['g1-name', 'g2-name']);

    let clickedUtil = false;
    doc.getElementById('tab-util')!.addEventListener('click', e => {
      e.preventDefault();
      clickedUtil = true;
    });
    const nextTab = cycleActiveTabs(doc, 1);
    assert.equal(nextTab?.id, 'tab-util');
    assert.equal(clickedUtil, true);

    const dlg = doc.getElementById('dlg') as HTMLDialogElement;
    dlg.setAttribute('open', '');
    assert.equal(resolveActiveNavigationScope(doc), dlg);
    assert.deepEqual(collectSpatialTargets(doc, null).map(el => el.id), ['dlg-ok']);
  });

  it('ignores closed .export-popup[aria-modal="true"] inside #/t/chart and traps only when .export-open is modal', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <div class="tool-layout" id="layout">
        <aside class="sidebar">
          <button type="button" id="chart-type" data-option-picker data-badge-select="type" data-input-id="type">Bar</button>
          <div class="badge-select badge-select--segmented" role="radiogroup" data-badge-select="renderMode">
            <button type="button" role="radio" id="rm-vec" tabindex="0" aria-checked="true" data-input-id="renderMode">Vector</button>
            <button type="button" role="radio" id="rm-3d" tabindex="-1" aria-checked="false">3-D</button>
          </div>
          <textarea id="chart-csv" data-input-id="data">Month,Value</textarea>
          <input type="file" class="file-native" id="hidden-file" tabindex="-1">
          <details class="input-section" id="closed-sec">
            <summary class="input-section-summary" id="closed-sum">More</summary>
            <div class="input-section-body">
              <input type="text" id="closed-field" value="hidden inside folded details">
            </div>
          </details>
          <jelly-input id="jelly-title" data-input-id="title"></jelly-input>
        </aside>
        <div class="export-overlay" id="exp-ov">
          <div class="export-popup" id="exp-pop" role="dialog" aria-modal="true">
            <button type="button" id="exp-dl">Download</button>
          </div>
        </div>
      </div>
    </body></html>`);
    const doc = dom.window.document;
    const layout = doc.getElementById('layout')!;
    const expPop = doc.getElementById('exp-pop')!;

    for (const id of [
      'chart-type',
      'rm-vec',
      'rm-3d',
      'chart-csv',
      'hidden-file',
      'closed-sec',
      'closed-sum',
      'closed-field',
      'jelly-title',
      'exp-ov',
      'exp-pop',
      'exp-dl',
    ]) {
      mockRect(doc.getElementById(id)!, 16, 40, 220, 36);
    }

    // Even when markup carries aria-modal="true" on a closed .export-popup, scope stays on body!
    assert.equal(resolveActiveNavigationScope(doc), doc.body);

    // Closed <details> body input and tabindex="-1" file input are excluded, while roving
    // segmented radio buttons (rm-3d) and <jelly-input> remain reachable!
    const sidebarTargets = collectSpatialTargets(doc, null).map(el => el.id);
    assert.ok(sidebarTargets.includes('chart-type'));
    assert.ok(sidebarTargets.includes('rm-vec'));
    assert.ok(sidebarTargets.includes('rm-3d'));
    assert.ok(sidebarTargets.includes('chart-csv'));
    assert.ok(sidebarTargets.includes('closed-sum'));
    assert.ok(sidebarTargets.includes('jelly-title'));
    assert.equal(sidebarTargets.includes('closed-field'), false, 'closed <details> body must be skipped');
    assert.equal(sidebarTargets.includes('hidden-file'), false, 'tabindex="-1" native helper inputs must be skipped');

    // Desktop open export sheet (non-modal: aria-modal="false"): does NOT trap sidebar inputs.
    layout.classList.add('export-open');
    expPop.setAttribute('aria-modal', 'false');
    assert.equal(resolveActiveNavigationScope(doc), doc.body);

    // Mobile open export sheet (modal: .export-open + aria-modal="true"): traps inside .export-popup.
    expPop.setAttribute('aria-modal', 'true');
    assert.equal(resolveActiveNavigationScope(doc), expPop);
    assert.deepEqual(collectSpatialTargets(doc, null).map(el => el.id), ['exp-dl']);

    // Also verify stage-layout.ts calls applyModality() at mount time and tool-inputs.ts preserves badge-select and toggle-id focusId.
    assert.match(STAGE_LAYOUT_TS, /placeActions\(\);\s*applyModality\(\);/);
    assert.match(TOOL_INPUTS_TS, /closest<HTMLElement>\('\[data-badge-select\]'\)\?\.dataset\.badgeSelect/);
    assert.match(TOOL_INPUTS_TS, /active\?\.dataset\?\.toggleId/);

    // Verify segmented badge rebuild focus restoration behavior against JSDOM:
    // Focus sits on unselected rm-3d (no data-input-id); extract focusId with the exact chain,
    // rebuild the radiogroup with rm-3d selected (data-input-id="renderMode"), and restore focus.
    const rm3d = doc.getElementById('rm-3d')!;
    rm3d.focus();
    const active = doc.activeElement as HTMLElement | null;
    const focusId =
      active?.dataset?.inputId ??
      active?.closest<HTMLElement>('[data-badge-select]')?.dataset.badgeSelect ??
      active?.dataset?.toggleId;
    assert.equal(focusId, 'renderMode');

    const group = rm3d.closest<HTMLElement>('[data-badge-select]')!;
    group.innerHTML = `
      <button type="button" role="radio" id="rm-vec-2" tabindex="-1" aria-checked="false">Vector</button>
      <button type="button" role="radio" id="rm-3d-2" tabindex="0" aria-checked="true" data-input-id="renderMode">3-D</button>
    `;
    const restored =
      doc.querySelector<HTMLElement>(`[data-input-id="${focusId}"]`) ??
      doc.querySelector<HTMLElement>(`[data-toggle-id="${focusId}"]`);
    restored?.focus();
    assert.equal(doc.activeElement?.id, 'rm-3d-2');
  });

  it('drives initGamepadFocus end-to-end: A opens OSK on input, X/Y/LB/RB/B edit & close, and value-lock rebinds across DOM rebuilds', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <input type="search" class="gallery-search" id="gsearch" value="">
      <div id="sidebar-inputs">
        <input type="text" id="chart-title" data-input-id="title" value="Q1">
        <div class="custom-slider" role="slider" id="zoom-1" tabindex="0" data-input-id="zoom" aria-valuenow="50"></div>
      </div>
    </body></html>`, { pretendToBeVisual: true });

    const prevWin = globalThis.window;
    const prevDoc = globalThis.document;
    const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCaf = globalThis.cancelAnimationFrame;

    const rafQueue: FrameRequestCallback[] = [];
    let mockPad: Gamepad | null = null;

    const makePad = (pressedButtons: number[], dpad?: 'up' | 'down' | 'left' | 'right'): Gamepad => {
      const btns = Array.from({ length: 16 }, (_, idx) => ({
        pressed: pressedButtons.includes(idx),
        touched: pressedButtons.includes(idx),
        value: pressedButtons.includes(idx) ? 1 : 0,
      }));
      if (dpad === 'up') btns[12] = { pressed: true, touched: true, value: 1 };
      if (dpad === 'down') btns[13] = { pressed: true, touched: true, value: 1 };
      if (dpad === 'left') btns[14] = { pressed: true, touched: true, value: 1 };
      if (dpad === 'right') btns[15] = { pressed: true, touched: true, value: 1 };
      return {
        id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
        index: 0,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: btns,
        timestamp: 100,
        hapticActuators: [],
        vibrationActuator: null,
      } as unknown as Gamepad;
    };

    const flushRaf = (now = 1000): void => {
      const batch = rafQueue.splice(0, rafQueue.length);
      for (const cb of batch) cb(now);
    };

    try {
      (globalThis as unknown as { window: unknown }).window = dom.window;
      (globalThis as unknown as { document: unknown }).document = dom.window.document;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          ...dom.window.navigator,
          getGamepads: () => [mockPad],
        },
      });
      globalThis.requestAnimationFrame = (cb: FrameRequestCallback): number => {
        rafQueue.push(cb);
        return rafQueue.length;
      };
      globalThis.cancelAnimationFrame = (): void => {};

      const doc = dom.window.document;
      const gsearch = doc.getElementById('gsearch') as HTMLInputElement;
      const title = doc.getElementById('chart-title') as HTMLInputElement;
      const zoom1 = doc.getElementById('zoom-1')!;
      mockRect(gsearch, 20, 20, 260, 36);
      mockRect(title, 20, 80, 260, 36);
      mockRect(zoom1, 20, 140, 260, 28);

      mockPad = makePad([]);
      initGamepadFocus();
      flushRaf(100);

      // Press X (button 2): focuses .gallery-search and opens the OSK!
      mockPad = makePad([2]);
      flushRaf(120);
      mockPad = makePad([]);
      flushRaf(140);

      const oskEl = doc.querySelector<HTMLElement>('.lolly-gamepad-osk');
      assert.ok(oskEl && !oskEl.hidden, 'pressing X on a view with .gallery-search opens the OSK');
      assert.equal(doc.activeElement, gsearch);

      // Press A (button 0) on highlighted 'q', Y (button 3) for Space, X (button 2) for Backspace, then B (button 1) to close!
      mockPad = makePad([0]);
      flushRaf(160);
      mockPad = makePad([]);
      flushRaf(180);
      assert.equal(gsearch.value, 'q');

      mockPad = makePad([3]);
      flushRaf(200);
      mockPad = makePad([]);
      flushRaf(220);
      assert.equal(gsearch.value, 'q ');

      mockPad = makePad([2]);
      flushRaf(240);
      mockPad = makePad([]);
      flushRaf(260);
      assert.equal(gsearch.value, 'q');

      let searchChanged = 0;
      gsearch.addEventListener('change', () => searchChanged++);
      mockPad = makePad([1]);
      flushRaf(280);
      mockPad = makePad([]);
      flushRaf(300);
      assert.equal(oskEl!.hidden, true, 'pressing B closes the OSK');
      assert.equal(searchChanged, 1, 'closing the OSK commits a change event');
      assert.equal(doc.activeElement, gsearch, 'closing the OSK keeps focus on the field');

      // Focus zoom-1 slider, press A to enter value-adjust lock, rebuild zoom-1 -> zoom-2 with same data-input-id,
      // and verify D-pad Right still steps the rebuilt slider without losing the lock!
      zoom1.focus();
      mockPad = makePad([0]);
      flushRaf(320);
      mockPad = makePad([]);
      flushRaf(340);

      const zoom2 = doc.createElement('div');
      zoom2.className = 'custom-slider';
      zoom2.id = 'zoom-2';
      zoom2.tabIndex = 0;
      zoom2.dataset.inputId = 'zoom';
      zoom2.setAttribute('role', 'slider');
      zoom2.setAttribute('aria-valuenow', '50');
      mockRect(zoom2, 20, 140, 260, 28);
      zoom2.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') zoom2.setAttribute('aria-valuenow', '55');
      });
      zoom1.replaceWith(zoom2);
      zoom2.focus();

      mockPad = makePad([], 'right');
      flushRaf(360);
      assert.equal(zoom2.getAttribute('aria-valuenow'), '55', 'value-adjust lock seamlessly rebinds across DOM rebuilds');
    } finally {
      (globalThis as unknown as { window: unknown }).window = prevWin;
      (globalThis as unknown as { document: unknown }).document = prevDoc;
      if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.cancelAnimationFrame = prevCaf;
    }
  });

  it('scopes floating [data-body-popover] option pickers while ignoring permanent inline listboxes and menus', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <button type="button" id="main-btn">Sidebar Trigger</button>
      <div class="fc-nav-list" role="listbox" id="inline-layers">
        <button type="button" role="option" id="layer-1">Layer 1</button>
      </div>
      <div class="cat-edit-menu" role="menu" id="inline-cat-menu">
        <button type="button" role="menuitem" id="cat-crop">Crop</button>
      </div>
      <div class="color-picker-field color-field--inline">
        <div class="color-popover" id="inline-color-pop">
          <button type="button" id="inline-swatch">Swatch</button>
        </div>
      </div>
      <div class="cl-stage">
        <div class="spotlight-panel" id="specimen-spotlight">
          <button type="button" id="specimen-btn">Specimen</button>
        </div>
      </div>
    </body></html>`);
    const doc = dom.window.document;
    for (const el of doc.querySelectorAll<HTMLElement>('*')) {
      mockRect(el, 20, 20, 180, 40);
    }

    // Inline listboxes, inline .cat-edit-menu, inline color pickers and .cl-stage specimens never trap scope.
    assert.equal(resolveActiveNavigationScope(doc), doc.body);

    // Mount a floating Chart option-picker via mountBodyPopover's [data-body-popover] stamp:
    const picker = doc.createElement('div');
    picker.className = 'option-picker-panel';
    picker.dataset.bodyPopover = '';
    picker.innerHTML = `
      <div class="option-picker-list" role="listbox">
        <div class="option-picker-tile is-on" role="option" id="opt-bar" tabindex="0">Bar</div>
        <div class="option-picker-tile" role="option" id="opt-scatter" tabindex="-1">Scatter</div>
      </div>
    `;
    doc.body.appendChild(picker);
    for (const el of picker.querySelectorAll<HTMLElement>('*')) {
      mockRect(el, 60, 60, 90, 48);
    }
    mockRect(picker, 50, 50, 420, 300);

    assert.equal(resolveActiveNavigationScope(doc), picker);
    assert.deepEqual(collectSpatialTargets(doc, null).map(el => el.id), ['opt-bar', 'opt-scatter']);
  });

  it('adopts reticle, HUD and OSK into Top-Layer <dialog open> and returns them to body on close', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <dialog id="modal-a"><button type="button" id="btn-a">A</button></dialog>
      <dialog id="modal-b"><button type="button" id="btn-b">B</button></dialog>
    </body></html>`);
    const doc = dom.window.document;
    const modalA = doc.getElementById('modal-a') as HTMLDialogElement;
    const modalB = doc.getElementById('modal-b') as HTMLDialogElement;
    mockRect(modalA, 40, 40, 400, 300);
    mockRect(modalB, 60, 60, 360, 240);

    const reticle = doc.createElement('div');
    const hud = doc.createElement('div');
    const osk = doc.createElement('div');
    doc.body.append(reticle, hud, osk);

    assert.equal(resolveOverlayHost(doc), doc.body);

    modalA.setAttribute('open', '');
    assert.equal(adoptOverlaysIntoTopLayer(doc, [reticle, hud, osk]), modalA);
    assert.equal(reticle.parentElement, modalA);
    assert.equal(osk.parentElement, modalA);

    modalB.setAttribute('open', '');
    assert.equal(adoptOverlaysIntoTopLayer(doc, [reticle, hud, osk]), modalB);
    assert.equal(reticle.parentElement, modalB);

    // A dialog playing its exit animation (dataset.closing = '1') releases overlays early.
    modalB.dataset.closing = '1';
    assert.equal(adoptOverlaysIntoTopLayer(doc, [reticle, hud, osk]), modalA);
    assert.equal(reticle.parentElement, modalA);

    modalA.removeAttribute('open');
    modalB.removeAttribute('open');
    assert.equal(adoptOverlaysIntoTopLayer(doc, [reticle, hud, osk]), doc.body);
    assert.equal(reticle.parentElement, doc.body);
  });

  it('locks and steps range inputs, custom role=slider controls, and select elements', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <input type="range" id="rng" min="0" max="100" step="5" value="20">
      <div role="slider" id="cslider" tabindex="0" aria-valuenow="10"></div>
      <select id="sel">
        <option value="a">Alpha</option>
        <option value="b" disabled>Blocked</option>
        <option value="c">Charlie</option>
      </select>
    </body></html>`);
    const doc = dom.window.document;
    const rng = doc.getElementById('rng') as HTMLInputElement;
    const cslider = doc.getElementById('cslider')!;
    const sel = doc.getElementById('sel') as HTMLSelectElement;

    assert.equal(isValueLockableControl(rng), true);
    assert.equal(isValueLockableControl(cslider), true);
    assert.equal(isValueLockableControl(sel), true);

    let rngEvents = 0;
    rng.addEventListener('input', () => rngEvents++);
    assert.equal(stepLockedControl(rng, 'right', false), true);
    assert.equal(rng.value, '25');
    assert.equal(stepLockedControl(rng, 'right', true), true);
    assert.equal(rng.value, '75');
    assert.equal(rngEvents, 2);

    cslider.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') cslider.setAttribute('aria-valuenow', '11');
      if (e.key === 'PageUp') cslider.setAttribute('aria-valuenow', '21');
    });
    assert.equal(stepLockedControl(cslider, 'right', false), true);
    assert.equal(cslider.getAttribute('aria-valuenow'), '11');
    assert.equal(stepLockedControl(cslider, 'right', true), true);
    assert.equal(cslider.getAttribute('aria-valuenow'), '21');

    assert.equal(stepLockedControl(sel, 'down', false), true);
    assert.equal(sel.value, 'c');
  });

  it('focus-reticle.css protects sacred render stages, sets top-layer z-index, and honours reduced-motion switches', () => {
    assert.match(RETICLE_CSS, /#tool-canvas-outer,\s*#tool-canvas,\s*#tool-content,\s*\.tool-canvas/);
    assert.match(RETICLE_CSS, /\.pro-export-canvas,\s*\.me-canvas,\s*\.me-scale/);
    assert.match(RETICLE_CSS, /z-index:\s*calc\(var\(--z-top\)\s*\+\s*6\)/);
    assert.match(RETICLE_CSS, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    assert.match(RETICLE_CSS, /html\[data-a11y-motion="reduce"\]/);
  });

  it('decodes Bluetooth Switch Pro Controller / 8BitDo raw HID report 0x3F Hat Switch and engraved A/B buttons', () => {
    assert.equal(decodeHatSwitchAxis(1.285714), null);
    assert.equal(decodeHatSwitchAxis(-1.0), 'up');
    assert.equal(decodeHatSwitchAxis(-3 / 7), 'right');
    assert.equal(decodeHatSwitchAxis(1 / 7), 'down');
    assert.equal(decodeHatSwitchAxis(5 / 7), 'left');

    const proId = 'Pro Controller (Vendor: 057e Product: 2009)';
    assert.equal(isNintendoGamepadLayout({ id: proId }), true);
    assert.deepEqual(resolveGamepadRoleButtons({ id: proId }), {
      confirm: 1,
      back: 0,
      search: 3,
      options: 2,
    });
    assert.deepEqual(resolveGamepadRoleButtons({ id: 'Xbox Wireless Controller (STANDARD GAMEPAD)' }), {
      confirm: 0,
      back: 1,
      search: 2,
      options: 3,
    });

    const hatMap = new Map<number, number>();
    const atRest = resolveGamepadSticksAndDpad(
      { index: 0, mapping: '' as GamepadMappingType, buttons: [], axes: [1.285714, 0, 0, 0, 0] },
      hatMap,
    );
    assert.equal(atRest.dpad, null);
    assert.equal(atRest.lx, 0);
    assert.equal(atRest.ly, 0);

    const pressedDown = resolveGamepadSticksAndDpad(
      { index: 0, mapping: '' as GamepadMappingType, buttons: [], axes: [1 / 7, 0.8, 0, 0, 0] },
      hatMap,
    );
    assert.equal(pressedDown.dpad, 'down');
    assert.equal(pressedDown.lx, 0.8);
  });

  it('Y-button opens View Options across Assets/Projects/Tools and opens card context menu on Tools/Utilities tiles', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <button type="button" class="filter-fab cat-viewopts-btn" id="vo-btn">View options</button>
      <button type="button" id="outside-btn">Outside</button>
      <article class="gtile" id="gcard">
        <a class="gtile-name" id="glink" href="#/tool/qr-code">QR Code</a>
        <a class="gtile-tpl" id="gtpl" href="#/tool/qr-code?template=">4 templates</a>
      </article>
      <div class="cat-tile" id="ccard">
        <button type="button" class="tile-menu-btn cat-tile-menu" id="cmenu">Actions</button>
        <button type="button" class="cat-tile-open" id="copen">Open</button>
      </div>
    </body></html>`);
    const doc = dom.window.document;
    const win: Window = Reflect.get(dom, 'window');

    for (const id of ['vo-btn', 'outside-btn', 'gcard', 'glink', 'gtpl', 'ccard', 'cmenu', 'copen']) {
      mockRect(doc.getElementById(id)!, 40, 80, 200, 140);
    }

    let voClicks = 0;
    doc.getElementById('vo-btn')!.addEventListener('click', () => { voClicks++; });
    doc.getElementById('outside-btn')!.focus();
    assert.equal(triggerContextOrViewOptions(doc, win), 'view-options');
    assert.equal(voClicks, 1, 'pressing Y outside cards opens View Options via .filter-fab');

    let tplClicks = 0;
    doc.getElementById('gtpl')!.addEventListener('click', (e) => { e.preventDefault(); tplClicks++; });
    let ctxEvent: MouseEvent | null = null;
    doc.getElementById('gcard')!.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      ctxEvent = e;
    });
    doc.getElementById('glink')!.focus();
    assert.equal(triggerContextOrViewOptions(doc, win), 'card-contextmenu');
    assert.equal(tplClicks, 0, 'pressing Y on a gallery card never hijacks .gtile-tpl');
    assert.ok(ctxEvent, 'dispatches contextmenu event on the gallery card');
    assert.equal((ctxEvent as MouseEvent).clientX, 140);
    assert.equal((ctxEvent as MouseEvent).clientY, 150);

    let menuClicks = 0;
    doc.getElementById('cmenu')!.addEventListener('click', () => { menuClicks++; });
    doc.getElementById('copen')!.focus();
    assert.equal(triggerContextOrViewOptions(doc, win), 'card-action');
    assert.equal(menuClicks, 1, 'pressing Y on a card with .tile-menu-btn triggers its menu button');
  });

  it('reaches roving-tabindex Projects session tiles, skips circle select on D-pad, and quick-selects via R3', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <div class="projects-grid">
        <div class="folder-tile folder-tile--folder" id="proj-folder" data-ref="f1" data-kind="folder">
          <button type="button" class="tile-check" id="f1-check" data-select="f1" tabindex="0">Check</button>
          <a class="tile-primary" id="f1-prim" href="#/p/f1" tabindex="0">Campaigns</a>
          <button type="button" class="tile-menu-btn" id="f1-menu" data-menu="f1" tabindex="0">Menu</button>
        </div>
        <div class="folder-tile" id="proj-sess-1" data-ref="poster:1" data-kind="session">
          <button type="button" class="tile-check" id="s1-check" data-select="poster:1" tabindex="-1">Check</button>
          <a class="tile-primary" id="s1-prim" href="#/tool/poster?slot=poster:1" tabindex="-1">Spring Poster</a>
          <button type="button" class="tile-menu-btn" id="s1-menu" data-menu="poster:1" tabindex="-1">Menu</button>
        </div>
        <div class="folder-tile" id="proj-sess-2" data-ref="qr-code:2" data-kind="session">
          <button type="button" class="tile-check" id="s2-check" data-select="qr-code:2" tabindex="-1">Check</button>
          <a class="tile-primary" id="s2-prim" href="#/tool/qr-code?slot=qr-code:2" tabindex="-1">Event QR</a>
          <button type="button" class="tile-menu-btn" id="s2-menu" data-menu="qr-code:2" tabindex="-1">Menu</button>
        </div>
      </div>
    </body></html>`);
    const doc = dom.window.document;
    const win: Window = Reflect.get(dom, 'window');

    mockRect(doc.getElementById('proj-folder')!, 20, 100, 180, 180);
    mockRect(doc.getElementById('f1-prim')!, 20, 100, 180, 180);
    mockRect(doc.getElementById('f1-check')!, 26, 106, 24, 24);
    mockRect(doc.getElementById('f1-menu')!, 170, 106, 24, 24);

    mockRect(doc.getElementById('proj-sess-1')!, 220, 100, 180, 180);
    mockRect(doc.getElementById('s1-prim')!, 220, 100, 180, 180);
    mockRect(doc.getElementById('s1-check')!, 226, 106, 24, 24);
    mockRect(doc.getElementById('s1-menu')!, 370, 106, 24, 24);

    mockRect(doc.getElementById('proj-sess-2')!, 420, 100, 180, 180);
    mockRect(doc.getElementById('s2-prim')!, 420, 100, 180, 180);
    mockRect(doc.getElementById('s2-check')!, 426, 106, 24, 24);
    mockRect(doc.getElementById('s2-menu')!, 570, 106, 24, 24);

    // Every Projects folder and individual session tile is reachable even with roving tabindex="-1",
    // while .tile-check and .tile-menu-btn are skipped even on the currently focused card.
    const targets = collectSpatialTargets(doc, doc.getElementById('f1-prim')).map(el => el.id);
    assert.deepEqual(targets, ['f1-prim', 's1-prim', 's2-prim']);

    let selectedClicks = 0;
    doc.getElementById('s1-check')!.addEventListener('click', () => { selectedClicks++; });
    doc.getElementById('s1-prim')!.focus();
    assert.equal(triggerQuickSelect(doc, win), true);
    assert.equal(selectedClicks, 1, 'R3 quick-select toggles .tile-check on the focused Projects session tile');
  });

  it('frames Templates chooser cards cleanly, skips .tmpl-chooser-tile-menu on D-pad, and opens it on Y', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <dialog open class="modal-overlay tmpl-chooser-dialog" id="tmpl-dlg">
        <div class="tmpl-chooser-panel">
          <div class="tmpl-chooser-body">
            <div class="tmpl-chooser-grid">
              <div class="tmpl-chooser-tile" id="tmpl-blank" data-template-id="__blank__" data-menu-ref="start:blank" role="button" tabindex="0">
                <button type="button" class="tmpl-chooser-tile-menu" id="tmpl-blank-menu" data-tile-menu aria-label="More options">...</button>
                <span class="tmpl-chooser-tile-name">Blank canvas</span>
              </div>
              <div class="tmpl-chooser-tile" id="tmpl-speaker" data-template-id="speaker-quote" data-menu-ref="tmpl:design:speaker-quote" role="button" tabindex="0">
                <button type="button" class="tmpl-chooser-tile-menu" id="tmpl-speaker-menu" data-tile-menu aria-label="More options">...</button>
                <span class="tmpl-chooser-tile-name">Speaker quote</span>
              </div>
            </div>
          </div>
        </div>
      </dialog>
    </body></html>`);
    const doc = dom.window.document;
    const win: Window = Reflect.get(dom, 'window');

    mockRect(doc.getElementById('tmpl-dlg')!, 0, 0, 1200, 800);
    mockRect(doc.getElementById('tmpl-blank')!, 80, 140, 220, 260);
    mockRect(doc.getElementById('tmpl-blank-menu')!, 264, 148, 28, 28);
    mockRect(doc.getElementById('tmpl-speaker')!, 320, 140, 220, 260);
    mockRect(doc.getElementById('tmpl-speaker-menu')!, 504, 148, 28, 28);

    const targets = collectSpatialTargets(doc, doc.getElementById('tmpl-speaker')).map(el => el.id);
    assert.deepEqual(targets, ['tmpl-blank', 'tmpl-speaker'], 'D-pad skips .tmpl-chooser-tile-menu buttons');

    let menuClicks = 0;
    doc.getElementById('tmpl-speaker-menu')!.addEventListener('click', () => { menuClicks++; });
    doc.getElementById('tmpl-speaker')!.focus();
    assert.equal(triggerContextOrViewOptions(doc, win), 'card-action');
    assert.equal(menuClicks, 1, 'pressing Y on a focused template card opens its 3-dots menu');
  });

  it('resolves custom tooltips for icon-only buttons on game controller focus while keeping self-labelled buttons and cards quiet', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <button type="button" class="history-fab" id="hist-btn" title="Saved sessions" aria-label="Saved sessions (4)">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>
        <span class="history-fab-count">4</span>
      </button>
      <button type="button" class="filter-fab" id="opts-btn" aria-label="View options">
        <svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/></svg>
      </button>
      <button type="button" class="modal-close" id="close-btn" aria-label="Close">×</button>
      <button type="button" class="btn" id="mobile-collapsed-btn" title="Download SVG">
        <svg viewBox="0 0 24 24"><path d="M12 3v12"/></svg>
        <span class="cat-btn-label" style="display:none">Download SVG</span>
      </button>
      <button type="button" class="btn" id="labelled-btn" title="Save your project">Save</button>
      <article class="gtile" id="tool-card">
        <a class="gtile-name" id="tool-link" href="#/tool/qr-code" aria-label="QR Code">QR Code</a>
      </article>
    </body></html>`);
    const doc = dom.window.document;
    const win: Window = Reflect.get(dom, 'window');

    assert.equal(
      resolveGamepadIconButtonTip(doc.getElementById('hist-btn')!, doc.getElementById('hist-btn')!, win),
      'Saved sessions',
      'icon button with numeric count badge resolves its tooltip',
    );
    assert.equal(
      resolveGamepadIconButtonTip(doc.getElementById('opts-btn')!, doc.getElementById('opts-btn')!, win),
      'View options',
      'icon-only button resolves aria-label tooltip',
    );
    assert.equal(
      resolveGamepadIconButtonTip(doc.getElementById('close-btn')!, doc.getElementById('close-btn')!, win),
      'Close',
      'symbol-only × close button resolves Close tooltip',
    );
    assert.equal(
      resolveGamepadIconButtonTip(
        doc.getElementById('mobile-collapsed-btn')!,
        doc.getElementById('mobile-collapsed-btn')!,
        win,
      ),
      'Download SVG',
      'button whose text span is hidden via display:none resolves its icon tooltip',
    );
    assert.equal(
      resolveGamepadIconButtonTip(doc.getElementById('labelled-btn')!, doc.getElementById('labelled-btn')!, win),
      null,
      'button with visible word label does not duplicate a tooltip',
    );
    assert.equal(
      resolveGamepadIconButtonTip(doc.getElementById('tool-link')!, doc.getElementById('tool-card')!, win),
      null,
      'composite browse cards do not show redundant icon tooltips',
    );
  });

  it('walks 2D spatial focus on plain Arrow keys, scrolls clear of sticky headers, and falls back to native scroll at edges', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <nav class="view-toggle" id="vt">
        <a href="#/tools" id="tab-tools" class="view-toggle-opt is-active">Tools</a>
        <a href="#/a" id="tab-assets" class="view-toggle-opt">Assets</a>
      </nav>
      <div class="cards-grid">
        <article class="gtile" id="c00">
          <button type="button" class="tile-check" id="c00-chk">Select</button>
          <a class="gtile-name" id="c00-link" href="#/t/a">Card 0,0</a>
          <button type="button" class="tile-menu-btn" id="c00-menu">...</button>
        </article>
        <article class="gtile" id="c01">
          <button type="button" class="tile-check" id="c01-chk">Select</button>
          <a class="gtile-name" id="c01-link" href="#/t/b">Card 0,1</a>
          <button type="button" class="tile-menu-btn" id="c01-menu">...</button>
        </article>
        <article class="gtile" id="c10">
          <a class="gtile-name" id="c10-link" href="#/t/c">Card 1,0</a>
        </article>
        <article class="gtile" id="c11">
          <a class="gtile-name" id="c11-link" href="#/t/d">Card 1,1</a>
        </article>
      </div>
      <aside class="sidebar" id="sb" style="overflow-y: auto">
        <div class="sidebar-header" id="sb-hdr">Header</div>
        <label class="input-row input-row--checkbox" id="sb-chk-row">
          <input type="checkbox" class="field-check" id="sb-chk">
          <span class="input-label">Show grid</span>
        </label>
        <button type="button" id="sb-bottom">Reset</button>
      </aside>
    </body></html>`, { pretendToBeVisual: true });

    const prevWin = globalThis.window;
    const prevDoc = globalThis.document;
    const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCaf = globalThis.cancelAnimationFrame;
    const rafQueue: FrameRequestCallback[] = [];

    try {
      (globalThis as unknown as { window: unknown }).window = dom.window;
      (globalThis as unknown as { document: unknown }).document = dom.window.document;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { ...dom.window.navigator, getGamepads: () => [] },
      });
      globalThis.requestAnimationFrame = (cb: FrameRequestCallback): number => {
        rafQueue.push(cb);
        return rafQueue.length;
      };
      globalThis.cancelAnimationFrame = (): void => {};

      const doc = dom.window.document;
      Object.defineProperty(dom.window, 'innerWidth', { configurable: true, value: 1280 });
      Object.defineProperty(dom.window, 'innerHeight', { configurable: true, value: 800 });

      mockRect(doc.getElementById('vt')!, 40, 20, 300, 40);
      mockRect(doc.getElementById('tab-tools')!, 40, 20, 120, 40);
      mockRect(doc.getElementById('tab-assets')!, 170, 20, 120, 40);

      mockRect(doc.getElementById('c00')!, 40, 100, 200, 160);
      mockRect(doc.getElementById('c00-link')!, 40, 100, 200, 160);
      mockRect(doc.getElementById('c00-chk')!, 48, 108, 24, 24);
      mockRect(doc.getElementById('c00-menu')!, 208, 108, 24, 24);

      mockRect(doc.getElementById('c01')!, 260, 100, 200, 160);
      mockRect(doc.getElementById('c01-link')!, 260, 100, 200, 160);
      mockRect(doc.getElementById('c01-chk')!, 268, 108, 24, 24);
      mockRect(doc.getElementById('c01-menu')!, 428, 108, 24, 24);

      mockRect(doc.getElementById('c10')!, 40, 280, 200, 160);
      mockRect(doc.getElementById('c10-link')!, 40, 280, 200, 160);

      mockRect(doc.getElementById('c11')!, 260, 280, 200, 160);
      mockRect(doc.getElementById('c11-link')!, 260, 280, 200, 160);

      const sidebar = doc.getElementById('sb')!;
      Object.defineProperty(sidebar, 'scrollHeight', { configurable: true, value: 900 });
      Object.defineProperty(sidebar, 'clientHeight', { configurable: true, value: 400 });
      sidebar.scrollTop = 120;
      mockRect(sidebar, 40, 460, 240, 240);
      mockRect(doc.getElementById('sb-hdr')!, 40, 460, 240, 56);
      // Position checkbox row slightly tucked under sticky .sidebar-header (top 490 < bottom 516 + 8)
      mockRect(doc.getElementById('sb-chk-row')!, 40, 490, 200, 36);
      mockRect(doc.getElementById('sb-chk')!, 48, 496, 20, 20);
      mockRect(doc.getElementById('sb-bottom')!, 40, 560, 200, 36);

      let scrolledEl: Element | null = null;
      (dom.window.HTMLElement.prototype as HTMLElement & { scrollIntoView?: () => void }).scrollIntoView = function (this: HTMLElement) {
        scrolledEl = this;
      };

      initGamepadFocus();

      const pressArrow = (key: string): KeyboardEvent => {
        const target = (doc.activeElement as HTMLElement | null) ?? doc.body;
        const ev = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        target.dispatchEvent(ev);
        const batch = rafQueue.splice(0, rafQueue.length);
        for (const cb of batch) cb(200);
        return ev;
      };

      // 1. Starting from document.body, plain ArrowDown activates spatial focus and shows reticle
      assert.equal(doc.activeElement, doc.body);
      const firstEv = pressArrow('ArrowDown');
      assert.equal(firstEv.defaultPrevented, true, 'initial spatial focus move prevents duplicate native scroll');
      assert.equal(doc.activeElement?.id, 'tab-tools');
      const reticle = doc.querySelector<HTMLElement>('.lolly-focus-reticle');
      assert.ok(reticle?.classList.contains('is-visible'), 'focus reticle lights up on plain-arrow keyboard focus');

      // 2. Walk 2D across topbar and card primaries (skipping .tile-check and .tile-menu-btn)
      assert.equal(pressArrow('ArrowRight').defaultPrevented, true);
      assert.equal(doc.activeElement?.id, 'tab-assets');

      assert.equal(pressArrow('ArrowDown').defaultPrevented, true);
      assert.equal(doc.activeElement?.id, 'c00-link');
      assert.equal(scrolledEl, doc.getElementById('c00'), 'scrolls the composite card frame into view');

      assert.equal(pressArrow('ArrowRight').defaultPrevented, true);
      assert.equal(doc.activeElement?.id, 'c01-link');

      assert.equal(pressArrow('ArrowDown').defaultPrevented, true);
      assert.equal(doc.activeElement?.id, 'c11-link');

      assert.equal(pressArrow('ArrowLeft').defaultPrevented, true);
      assert.equal(doc.activeElement?.id, 'c10-link');

      // 3. Step down onto checkbox row: adjusts sidebar scrollTop clear of sticky .sidebar-header,
      //    and does not get trapped on <input type="checkbox"> when pressing ArrowDown again!
      assert.equal(pressArrow('ArrowDown').defaultPrevented, true);
      assert.equal(doc.activeElement?.id, 'sb-chk');
      assert.ok(sidebar.scrollTop < 120, 'scrollControlClearOfStickyHeader pulls focused row clear of .sidebar-header');

      assert.equal(pressArrow('ArrowDown').defaultPrevented, true);
      assert.equal(doc.activeElement?.id, 'sb-bottom');

      // 4. Edge fallback: pressing ArrowDown at the bottommost control finds no target below and leaves native scroll unblocked
      const bottomEdgeEv = pressArrow('ArrowDown');
      assert.equal(bottomEdgeEv.defaultPrevented, false, 'bottom edge does not block native scroll');
      assert.equal(doc.activeElement?.id, 'sb-bottom');

      // Top edge fallback: jump back to tab-tools and verify ArrowUp at top row leaves native scroll unblocked
      doc.getElementById('tab-tools')!.focus();
      const topEdgeEv = pressArrow('ArrowUp');
      assert.equal(topEdgeEv.defaultPrevented, false, 'top edge does not block native scroll');
      assert.equal(doc.activeElement?.id, 'tab-tools');
    } finally {
      (globalThis as unknown as { window: unknown }).window = prevWin;
      (globalThis as unknown as { document: unknown }).document = prevDoc;
      if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.cancelAnimationFrame = prevCaf;
    }
  });

  it('yields plain Arrow keys inside inputs, selects, ARIA composite widgets, stages, scrollable <pre>, and pre-handled events', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <button type="button" id="top-btn">Top Action</button>
      <input type="text" id="txt-in" value="hello">
      <textarea id="txt-area">notes</textarea>
      <select id="sel-in"><option value="1">One</option><option value="2">Two</option></select>
      <div role="slider" id="aria-slider" tabindex="0" aria-valuenow="40"></div>
      <div role="menu" id="aria-menu"><button type="button" role="menuitem" id="menu-item">Item</button></div>
      <div role="tablist" id="aria-tabs"><button type="button" role="tab" id="tab-item">Tab 1</button></div>
      <div id="fc-stage" tabindex="0"><button type="button" id="stage-child">Box</button></div>
      <pre id="code-pre" tabindex="0" style="overflow-y: auto">line 1\nline 2</pre>
      <div id="custom-widget"><button type="button" id="custom-btn">Handled</button></div>
      <button type="button" id="bottom-btn">Bottom Action</button>
    </body></html>`, { pretendToBeVisual: true });

    const prevWin = globalThis.window;
    const prevDoc = globalThis.document;
    const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const prevRaf = globalThis.requestAnimationFrame;
    const prevCaf = globalThis.cancelAnimationFrame;

    try {
      (globalThis as unknown as { window: unknown }).window = dom.window;
      (globalThis as unknown as { document: unknown }).document = dom.window.document;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { ...dom.window.navigator, getGamepads: () => [] },
      });
      globalThis.requestAnimationFrame = (): number => 1;
      globalThis.cancelAnimationFrame = (): void => {};

      const doc = dom.window.document;
      const win: Window = Reflect.get(dom, 'window');
      Object.defineProperty(dom.window, 'innerWidth', { configurable: true, value: 1280 });
      Object.defineProperty(dom.window, 'innerHeight', { configurable: true, value: 900 });

      let y = 20;
      for (const id of [
        'top-btn',
        'txt-in',
        'txt-area',
        'sel-in',
        'aria-slider',
        'aria-menu',
        'menu-item',
        'aria-tabs',
        'tab-item',
        'fc-stage',
        'stage-child',
        'code-pre',
        'custom-widget',
        'custom-btn',
        'bottom-btn',
      ]) {
        mockRect(doc.getElementById(id)!, 40, y, 220, 32);
        y += 40;
      }

      doc.getElementById('custom-widget')!.addEventListener('keydown', e => {
        if (e.key.startsWith('Arrow')) e.preventDefault();
      });

      initGamepadFocus();

      const yieldTargets = [
        'txt-in',
        'txt-area',
        'sel-in',
        'aria-slider',
        'menu-item',
        'tab-item',
        'fc-stage',
        'stage-child',
        'code-pre',
      ];

      for (const id of yieldTargets) {
        const el = doc.getElementById(id)!;
        el.focus();
        const ev = new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
        assert.equal(resolvePlainArrowSpatialDir(ev, doc, win, false), null, `predicate yields for #${id}`);
        el.dispatchEvent(ev);
        assert.equal(ev.defaultPrevented, false, `plain ArrowDown does not preventDefault inside #${id}`);
        assert.equal(doc.activeElement, el, `focus remains inside #${id}`);
      }

      // Child listener that already called preventDefault() keeps ownership and spatial focus yields
      const customBtn = doc.getElementById('custom-btn')!;
      customBtn.focus();
      const handledEv = new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
      customBtn.dispatchEvent(handledEv);
      assert.equal(handledEv.defaultPrevented, true, 'child listener prevented default');
      assert.equal(doc.activeElement, customBtn, 'spatial handler yielded to child listener');

      // Alt + ArrowDown capture shortcut still forces a 2D spatial jump out of composite [role="tablist"]
      const tabItem = doc.getElementById('tab-item')!;
      tabItem.focus();
      const altEv = new dom.window.KeyboardEvent('keydown', {
        key: 'ArrowUp',
        altKey: true,
        bubbles: true,
        cancelable: true,
      });
      tabItem.dispatchEvent(altEv);
      assert.equal(altEv.defaultPrevented, true, 'Alt+ArrowUp still jumps spatially out of composite tablist');
      assert.notEqual(doc.activeElement, tabItem);
    } finally {
      (globalThis as unknown as { window: unknown }).window = prevWin;
      (globalThis as unknown as { document: unknown }).document = prevDoc;
      if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.cancelAnimationFrame = prevCaf;
    }
  });
});
