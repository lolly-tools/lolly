// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import {
  createGamepadOsk,
  isGamepadOskTarget,
  isNumericOskField,
  resolveOskFieldLabel,
} from './gamepad-osk.ts';

function pressKeyById(oskRoot: HTMLElement, id: string): void {
  const btn = [...oskRoot.querySelectorAll<HTMLButtonElement>('[data-osk-key]')].find(
    el => el.dataset.oskKey === id,
  );
  assert.ok(btn, `expected OSK key "${id}" to exist`);
  const win = oskRoot.ownerDocument.defaultView!;
  const ev = new win.Event('pointerdown', { bubbles: true, cancelable: true });
  btn.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true, 'OSK pointerdown must preventDefault so input focus stays intact');
}

describe('gamepad-osk target detection & live reactive input/change editing', () => {
  it('detects editable native and Jelly fields while rejecting sliders, checkboxes, selects and readonly controls', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <div class="input-row"><span class="input-label"><span class="input-label-text">Chart Title</span></span><input type="text" id="t1"></div>
      <input type="search" id="s1" placeholder="Search tools">
      <input type="number" id="n1">
      <div class="num-field"><span class="num-field-lbl" data-tip="Width">W</span><input type="text" inputmode="decimal" class="num-field-in" id="nf1"></div>
      <textarea id="ta1"></textarea>
      <jelly-input id="ji1" label="Headline"></jelly-input>
      <jelly-textarea id="jta1" label="Body"></jelly-textarea>
      <input type="range" id="rng">
      <input type="checkbox" id="chk">
      <input type="text" id="ro" readonly>
      <input type="text" id="dis" disabled>
      <select id="sel"><option>One</option></select>
    </body></html>`);
    const doc = dom.window.document;

    assert.equal(isGamepadOskTarget(doc.getElementById('t1')), true);
    assert.equal(isGamepadOskTarget(doc.getElementById('s1')), true);
    assert.equal(isGamepadOskTarget(doc.getElementById('n1')), true);
    assert.equal(isGamepadOskTarget(doc.getElementById('nf1')), true);
    assert.equal(isGamepadOskTarget(doc.getElementById('ta1')), true);
    assert.equal(isGamepadOskTarget(doc.getElementById('ji1')), true);
    assert.equal(isGamepadOskTarget(doc.getElementById('jta1')), true);

    assert.equal(isGamepadOskTarget(doc.getElementById('rng')), false);
    assert.equal(isGamepadOskTarget(doc.getElementById('chk')), false);
    assert.equal(isGamepadOskTarget(doc.getElementById('ro')), false);
    assert.equal(isGamepadOskTarget(doc.getElementById('dis')), false);
    assert.equal(isGamepadOskTarget(doc.getElementById('sel')), false);

    assert.equal(isNumericOskField(doc.getElementById('n1')!), true);
    assert.equal(isNumericOskField(doc.getElementById('nf1')!), true);
    assert.equal(isNumericOskField(doc.getElementById('t1')!), false);

    assert.equal(resolveOskFieldLabel(doc.getElementById('t1')!), 'Chart Title');
    assert.equal(resolveOskFieldLabel(doc.getElementById('nf1')!), 'Width');
    assert.equal(resolveOskFieldLabel(doc.getElementById('ji1')!), 'Headline');
  });

  it('edits multiline CSV <textarea> with live InputEvent("input"), Ln N preview, shortcuts, and Event("change") on close', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <div class="input-row input-row--multiline">
        <label class="input-label" for="csv"><span class="input-label-text">Data</span></label>
        <textarea id="csv" data-input-id="data">A,10</textarea>
      </div>
    </body></html>`);
    const doc = dom.window.document;
    const csv = doc.getElementById('csv') as HTMLTextAreaElement;

    const inputSnapshots: string[] = [];
    let changeCount = 0;
    csv.addEventListener('input', () => inputSnapshots.push(csv.value));
    csv.addEventListener('change', () => changeCount++);

    const osk = createGamepadOsk({ doc });
    assert.equal(osk.open(csv), true);
    assert.equal(osk.isOpen(), true);
    assert.equal(osk.getLayer(), 'alpha');
    assert.equal(doc.activeElement, csv);
    assert.match(osk.element.querySelector('.lolly-gamepad-osk__preview')!.textContent ?? '', /^Ln 1: A,10$/);

    // Insert newline via multiline Row 3 'newline' key -> advances preview to Ln 2!
    pressKeyById(osk.element, 'newline');
    assert.equal(csv.value, 'A,10\n');
    assert.match(osk.element.querySelector('.lolly-gamepad-osk__preview')!.textContent ?? '', /^Ln 2: $/);

    // Toggle Shift (L3 shortcut), navigate D-pad to 'B', press A (pressHighlighted), then comma and '25'
    osk.toggleShift();
    assert.equal(osk.getShifted(), true);
    pressKeyById(osk.element, 'B');
    osk.toggleShift();
    pressKeyById(osk.element, ',');
    pressKeyById(osk.element, '2');
    pressKeyById(osk.element, '5');
    assert.equal(csv.value, 'A,10\nB,25');

    // Test Y (Space), X (Backspace), and LB/RB cursor movement
    assert.equal(osk.insertSpaceOrDecimal(), true);
    assert.equal(csv.value, 'A,10\nB,25 ');
    assert.equal(osk.backspace(), true);
    assert.equal(csv.value, 'A,10\nB,25');

    assert.equal(osk.moveCaret(-1), true);
    assert.equal(osk.moveCaret(-1), true);
    // Caret is now between 'B,' and '25': insert '-' via symbols layer or numpad
    pressKeyById(osk.element, 'layer-symbols');
    assert.equal(osk.getLayer(), 'symbols');
    pressKeyById(osk.element, '-');
    assert.equal(csv.value, 'A,10\nB,-25');

    // Verify rectangular D-pad wrapping on 10-column grid
    pressKeyById(osk.element, 'layer-alpha');
    assert.equal(osk.getHighlightedKey(), 'q');
    osk.move('left');
    assert.equal(osk.getHighlightedKey(), 'p', 'moving left from col 0 wraps to col 9');
    osk.move('right');
    assert.equal(osk.getHighlightedKey(), 'q', 'moving right from col 9 wraps back to col 0');

    // Close via B / Done: commits change event and preserves focus on the textarea!
    assert.equal(changeCount, 0);
    osk.close({ commitChange: true, restoreFocus: true });
    assert.equal(osk.isOpen(), false);
    assert.equal(changeCount, 1);
    assert.equal(doc.activeElement, csv);
    assert.ok(inputSnapshots.length >= 7, 'every edit fired a live input event');
  });

  it('auto-selects 4x4 numpad for <input type="number"> and buffers "-" and "12." decimals cleanly', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <input type="number" id="num" value="5">
      <input type="password" id="pw" value="">
    </body></html>`);
    const doc = dom.window.document;
    const num = doc.getElementById('num') as HTMLInputElement;
    const pw = doc.getElementById('pw') as HTMLInputElement;

    const numInputs: string[] = [];
    let numChanges = 0;
    num.addEventListener('input', () => numInputs.push(num.value));
    num.addEventListener('change', () => numChanges++);

    const osk = createGamepadOsk({ doc });
    assert.equal(osk.open(num), true);
    assert.equal(osk.getLayer(), 'numpad');

    // Clear initial '5', then type '-', '1', '2', '.' (via Y shortcut!), '7', '5'
    pressKeyById(osk.element, 'clear');
    assert.equal(num.value, '');

    pressKeyById(osk.element, '-');
    assert.equal(osk.getBuffer(), '-');
    pressKeyById(osk.element, '1');
    pressKeyById(osk.element, '2');
    assert.equal(num.value, '-12');

    // Pressing Y in numpad inserts '.' into the buffer without HTML5 wiping num.value!
    assert.equal(osk.insertSpaceOrDecimal(), true);
    assert.equal(osk.getBuffer(), '-12.');
    assert.equal(num.value, '-12');

    pressKeyById(osk.element, '7');
    pressKeyById(osk.element, '5');
    assert.equal(num.value, '-12.75');

    // Press Done ('✓') on numpad
    pressKeyById(osk.element, 'done');
    assert.equal(osk.isOpen(), false);
    assert.equal(numChanges, 1);
    assert.equal(numInputs.at(-1), '-12.75');

    // Password field masks characters in preview
    assert.equal(osk.open(pw), true);
    pressKeyById(osk.element, 's');
    pressKeyById(osk.element, 'e');
    pressKeyById(osk.element, 'c');
    assert.equal(pw.value, 'sec');
    assert.equal(osk.element.querySelector('.lolly-gamepad-osk__preview')!.textContent, '•••');
    osk.destroy();
  });

  it('dispatches composed input/change events through <jelly-input> open shadowRoot and survives panel rebinds', () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <div id="host-wrap"></div>
    </body></html>`);
    const doc = dom.window.document;
    const wrap = doc.getElementById('host-wrap')!;

    const makeJellyInput = (val: string): { host: HTMLElement; inner: HTMLInputElement } => {
      const host = doc.createElement('jelly-input');
      host.dataset.inputId = 'headline';
      (host as unknown as { value: string }).value = val;
      const sr = host.attachShadow({ mode: 'open' });
      const inner = doc.createElement('input');
      inner.type = 'text';
      inner.value = val;
      sr.appendChild(inner);
      return { host, inner };
    };

    const first = makeJellyInput('Hi');
    wrap.appendChild(first.host);

    let composedBubbledToWrap = 0;
    wrap.addEventListener('input', () => composedBubbledToWrap++);

    const osk = createGamepadOsk({ doc });
    assert.equal(osk.open(first.host), true);
    pressKeyById(osk.element, 'layer-symbols');
    pressKeyById(osk.element, '!');
    assert.equal(first.inner.value, 'Hi!');
    assert.equal((first.host as unknown as { value: string }).value, 'Hi!');
    assert.equal(composedBubbledToWrap, 1);

    // Simulate #tool-inputs rebuilding and replacing first.host with second.host carrying same data-input-id:
    const second = makeJellyInput('Hi!');
    first.host.replaceWith(second.host);
    assert.equal(osk.rebindIfReplaced(second.host), true);
    assert.equal(osk.getTarget(), second.host);

    pressKeyById(osk.element, 'layer-alpha');
    pressKeyById(osk.element, '1');
    assert.equal(second.inner.value, 'Hi!1');
    assert.equal(composedBubbledToWrap, 2);
    osk.destroy();
  });
});
