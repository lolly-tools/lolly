// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import {
  collectSpatialTargets,
  cycleActiveTabs,
  decodeHatSwitchAxis,
  isInsideSacredStage,
  isNintendoGamepadLayout,
  isValueLockableControl,
  pickNearestSpatialTarget,
  resolveActiveNavigationScope,
  resolveFocusFrameElement,
  resolveGamepadRoleButtons,
  resolveGamepadSticksAndDpad,
  stepLockedControl,
} from './gamepad-focus.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const RETICLE_CSS = readFileSync(join(HERE, '../styles/parts/focus-reticle.css'), 'utf8');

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
    // Interval overlap: c00 sits at x=[40..250], left of searchBar's centre (500),
    // and underneath searchBar's span [40..960].
    assert.equal(pickNearestSpatialTarget(c00, 'up', items.filter(i => i.item !== 'c00')), 'search');
  });

  it('frames the whole card for primary stretched activators and the sub-control for secondary actions', () => {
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
    </body></html>`);
    const doc = dom.window.document;

    assert.equal(resolveFocusFrameElement(doc.getElementById('link1')!), doc.getElementById('card1'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('tpl1')!), doc.getElementById('tpl1'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('check1')!), doc.getElementById('check1'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('fprim')!), doc.getElementById('fcard'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('fmenu')!), doc.getElementById('fmenu'));
    assert.equal(resolveFocusFrameElement(doc.getElementById('rng')!), doc.getElementById('cslider'));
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

    // Outside any card: each .gtile contributes only its primary .gtile-name, and #tool-canvas is excluded.
    const targets = collectSpatialTargets(doc, null).map(el => el.id);
    assert.deepEqual(targets, ['tab-tools', 'tab-util', 'g1-name', 'g2-name']);

    // Focused inside g1: g1 includes its own sub-controls while g2 stays collapsed to g2-name.
    const fromG1 = collectSpatialTargets(doc, doc.getElementById('g1-name')).map(el => el.id);
    assert.deepEqual(fromG1, ['tab-tools', 'tab-util', 'g1-check', 'g1-name', 'g2-name']);

    // Native Liquid Glass view tabs active: D-pad spatial targets skip .view-toggle anchors.
    doc.documentElement.dataset.nativeViewTabs = 'mac';
    const nativeTargets = collectSpatialTargets(doc, null).map(el => el.id);
    assert.deepEqual(nativeTargets, ['g1-name', 'g2-name']);

    // LB / RB bumper cycling still cycles the main .view-toggle tabs even under nativeViewTabs!
    let clickedUtil = false;
    doc.getElementById('tab-util')!.addEventListener('click', e => {
      e.preventDefault();
      clickedUtil = true;
    });
    const nextTab = cycleActiveTabs(doc, 1);
    assert.equal(nextTab?.id, 'tab-util');
    assert.equal(clickedUtil, true);

    // Opening a modal dialog keeps spatial scope inside the modal.
    const dlg = doc.getElementById('dlg') as HTMLDialogElement;
    dlg.setAttribute('open', '');
    assert.equal(resolveActiveNavigationScope(doc), dlg);
    assert.deepEqual(collectSpatialTargets(doc, null).map(el => el.id), ['dlg-ok']);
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

    // Select skips disabled option 'b' and moves to 'c'.
    assert.equal(stepLockedControl(sel, 'down', false), true);
    assert.equal(sel.value, 'c');
  });

  it('focus-reticle.css protects sacred render stages and honours both reduced-motion switches', () => {
    assert.match(RETICLE_CSS, /#tool-canvas-outer,\s*#tool-canvas,\s*#tool-content,\s*\.tool-canvas/);
    assert.match(RETICLE_CSS, /\.pro-export-canvas,\s*\.me-canvas,\s*\.me-scale/);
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
    // Frame 1 at rest: Report 0x3F places Hat Switch at axes[0] = +1.285714 ahead of LX, LY, RX, RY.
    const atRest = resolveGamepadSticksAndDpad(
      { index: 0, mapping: '' as GamepadMappingType, buttons: [], axes: [1.285714, 0, 0, 0, 0] },
      hatMap,
    );
    assert.equal(atRest.dpad, null);
    assert.equal(atRest.lx, 0);
    assert.equal(atRest.ly, 0);

    // Frame 2 pressing D-pad Down (+1/7) on axes[0] and tilting Left Stick X (+0.8) on axes[1]:
    const pressedDown = resolveGamepadSticksAndDpad(
      { index: 0, mapping: '' as GamepadMappingType, buttons: [], axes: [1 / 7, 0.8, 0, 0, 0] },
      hatMap,
    );
    assert.equal(pressedDown.dpad, 'down');
    assert.equal(pressedDown.lx, 0.8);
  });
});
