// SPDX-License-Identifier: MPL-2.0
/**
 * keepPlace (lib/keep-place.ts): a focused field keeps its focus and its caret
 * when the panel holding it is moved to another parent, as the edge dock does on
 * a fold. jsdom does no layout, so scroll offsets are not exercised here; the
 * focus and the selection are.
 *
 * Run directly:  node --test shells/web/src/lib/keep-place.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="a"><div id="panel"><input id="f" value="Half typed"><textarea id="t">two\nlines</textarea></div></div><div id="b"></div></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;

const { keepPlace, keepRebuildPlace, anchorSelectorsOf } = await import('./keep-place.ts');
const $ = (id: string): HTMLElement => document.getElementById(id)!;

function mockTop(el: Element, readTop: () => number): void {
  const rect = () => ({
    top: readTop(), left: 0, right: 200, bottom: readTop() + 36,
    width: 200, height: 36, x: 0, y: readTop(), toJSON: () => ({}),
  });
  Object.defineProperty(el, 'getClientRects', { configurable: true, value: () => [rect()] });
  Object.defineProperty(el, 'getBoundingClientRect', { configurable: true, value: rect });
}

test('a moved panel keeps the focused field and its caret', () => {
  const input = $('f') as HTMLInputElement;
  input.focus();
  input.setSelectionRange(4, 4);
  const result = keepPlace([$('panel')], () => { $('b').appendChild($('panel')); return 'moved'; });
  assert.equal(result, 'moved');
  assert.equal($('panel').parentElement?.id, 'b');
  assert.equal(document.activeElement, input);
  assert.equal(input.selectionStart, 4);
  assert.equal(input.selectionEnd, 4);
});

test('a selection range in a textarea survives too', () => {
  const area = $('t') as HTMLTextAreaElement;
  area.focus();
  area.setSelectionRange(1, 6, 'backward');
  keepPlace([$('panel')], () => { $('a').appendChild($('panel')); });
  assert.equal(document.activeElement, area);
  assert.deepEqual([area.selectionStart, area.selectionEnd], [1, 6]);
});

test('focus outside the moved roots is left alone', () => {
  const outside = document.createElement('button');
  document.body.append(outside);
  outside.focus();
  keepPlace([$('panel')], () => { $('b').appendChild($('panel')); });
  assert.equal(document.activeElement, outside);
});

test('keepRebuildPlace preserves scrollTop across innerHTML height collapse and second async audit rebuild', async () => {
  const scroll = document.createElement('div');
  scroll.className = 'lp-scroll fc-insp-scroll';
  document.body.append(scroll);

  const paint = (mode: 'light' | 'dark', audited: boolean): void => {
    scroll.innerHTML = `<div class="fc-row"><span>Mode</span>`
      + `<div class="fc-seg" data-seg="lolly-doc-theme-1">`
      + `<button type="button" class="fc-seg-btn${mode === 'light' ? ' is-on' : ''}" data-v="0">Light</button>`
      + `<button type="button" class="fc-seg-btn${mode === 'dark' ? ' is-on' : ''}" data-v="1">Dark</button>`
      + `</div></div>`
      + `<div data-design-check="${audited ? 'clean' : 'pending'}"></div>`;
  };

  keepRebuildPlace(scroll, { scrollContainer: scroll, resetScroll: true }, () => paint('light', false));
  scroll.scrollTop = 184;

  // Simulate iOS WebKit touch tap on Dark: activeElement stays on <body>, and the
  // theme choice resolves 30ms later followed by a second async audit repaint 40ms after.
  (document.activeElement as HTMLElement | null)?.blur?.();
  const darkBtn = scroll.querySelector<HTMLElement>('.fc-seg-btn[data-v="1"]')!;
  darkBtn.dispatchEvent(new window.Event('touchstart', { bubbles: true }));
  darkBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
  assert.equal(document.activeElement, document.body);

  await new Promise((r) => setTimeout(r, 30));
  keepRebuildPlace(scroll, { scrollContainer: scroll }, () => {
    scroll.innerHTML = '';
    // Simulate WebKit clamping scrollTop to 0 when content height collapses mid-rebuild.
    scroll.scrollTop = 0;
    paint('dark', false);
  });
  assert.equal(scroll.scrollTop, 184);

  await new Promise((r) => setTimeout(r, 40));
  keepRebuildPlace(scroll, { scrollContainer: scroll }, () => {
    scroll.innerHTML = '';
    scroll.scrollTop = 0;
    paint('dark', true);
  });
  assert.equal(scroll.scrollTop, 184);
  scroll.remove();
});

test('keepRebuildPlace compensates scrollTop when a conditional row opens or closes above the operated control', () => {
  const sidebarBody = document.createElement('div');
  sidebarBody.className = 'sidebar-body';
  const inputs = document.createElement('div');
  inputs.id = 'tool-inputs';
  sidebarBody.append(inputs);
  document.body.append(sidebarBody);

  const renderForm = (extraHeightAbove: number, chosen: string): void => {
    inputs.innerHTML = `<div class="input-row"><div class="badge-select" data-badge-select="style">`
      + `<button type="button" class="badge-select-opt${chosen === 'a' ? ' is-on' : ''}" data-badge-value="a"${chosen === 'a' ? ' data-input-id="style"' : ''}>A</button>`
      + `<button type="button" class="badge-select-opt${chosen === 'b' ? ' is-on' : ''}" data-badge-value="b"${chosen === 'b' ? ' data-input-id="style"' : ''}>B</button>`
      + `</div></div>`;
    const optB = inputs.querySelector<HTMLElement>('[data-badge-value="b"]')!;
    mockTop(optB, () => 420 + extraHeightAbove - sidebarBody.scrollTop);
  };

  keepRebuildPlace(inputs, { resetScroll: true }, () => renderForm(0, 'a'));
  sidebarBody.scrollTop = 140;

  // Tap option B (screen Y = 420 + 0 - 140 = 280). Rebuilding opens a 96px conditional
  // block above this row and WebKit resets scrollTop to 0 mid-write.
  const btnB = inputs.querySelector<HTMLElement>('[data-badge-value="b"]')!;
  const beforeScreenY = btnB.getBoundingClientRect().top;
  assert.equal(beforeScreenY, 280);
  btnB.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));

  keepRebuildPlace(inputs, {}, () => {
    inputs.innerHTML = '';
    sidebarBody.scrollTop = 0;
    renderForm(96, 'b');
  });

  const afterBtnB = inputs.querySelector<HTMLElement>('[data-badge-value="b"]')!;
  assert.equal(sidebarBody.scrollTop, 236);
  assert.equal(afterBtnB.getBoundingClientRect().top, beforeScreenY);

  // Tapping again closes the 96px block above; scrollTop steps back so screen Y stays 280.
  afterBtnB.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
  keepRebuildPlace(inputs, {}, () => {
    inputs.innerHTML = '';
    sidebarBody.scrollTop = 0;
    renderForm(0, 'a');
  });
  assert.equal(sidebarBody.scrollTop, 140);
  assert.equal(inputs.querySelector<HTMLElement>('[data-badge-value="b"]')!.getBoundingClientRect().top, beforeScreenY);
  sidebarBody.remove();
});

test('anchorSelectorsOf resolves label clicks on pill checkboxes and inspector rows to their keyed control', () => {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<label class="input-row input-row--checkbox input-row--pill">`
    + `<input type="checkbox" class="field-check" data-input-id="bold">`
    + `<span class="input-label"><span class="input-label-text">Bold</span></span></label>`
    + `<label class="fc-row"><span class="fc-row-help-label"><span>Units</span></span>`
    + `<select class="field-select" data-doc="documentUnit"><option value="px">px</option></select></label>`;
  const pillText = wrap.querySelector('.input-label-text')!;
  const unitText = wrap.querySelector('.fc-row-help-label span')!;
  assert.deepEqual(anchorSelectorsOf(wrap, pillText), ['[data-input-id="bold"]']);
  assert.deepEqual(anchorSelectorsOf(wrap, unitText), ['[data-doc="documentUnit"]']);
});

test('keepRebuildPlace re-anchors after post-rebuild MutationObserver row chrome and respects explicit caller scroll', async () => {
  const sidebarBody = document.createElement('div');
  sidebarBody.className = 'sidebar-body';
  const inputs = document.createElement('div');
  inputs.id = 'tool-inputs';
  sidebarBody.append(inputs);
  document.body.append(sidebarBody);

  let chromeOffset = 240;
  const paint = (mode: string): void => {
    inputs.innerHTML = `<div class="input-row"><div class="badge-select" data-badge-select="fill">`
      + `<button type="button" class="badge-select-opt" data-badge-value="${mode}">${mode}</button></div></div>`;
    const btn = inputs.querySelector<HTMLElement>('[data-badge-value]')!;
    mockTop(btn, () => 300 + chromeOffset - sidebarBody.scrollTop);
  };

  keepRebuildPlace(inputs, { resetScroll: true }, () => paint('solid'));
  sidebarBody.scrollTop = 180;
  const beforeY = inputs.querySelector('[data-badge-value]')!.getBoundingClientRect().top;
  assert.equal(beforeY, 360);

  inputs.querySelector<HTMLElement>('[data-badge-value]')!.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
  keepRebuildPlace(inputs, {}, () => {
    // Synchronously right after innerHTML, MutationObserver enhancers have not added 240px of row chrome yet.
    chromeOffset = 0;
    paint('gradient');
  });
  // End-of-turn enhancer restores the 240px chrome before the microtask checkpoint settles.
  chromeOffset = 240;
  await Promise.resolve();
  assert.equal(sidebarBody.scrollTop, 180);
  assert.equal(inputs.querySelector('[data-badge-value]')!.getBoundingClientRect().top, beforeY);

  // If a caller intentionally scrolls synchronously after keepRebuildPlace returns (like reveal()), keep that scroll.
  keepRebuildPlace(inputs, {}, () => paint('solid'));
  sidebarBody.scrollTop = 42;
  await Promise.resolve();
  assert.equal(sidebarBody.scrollTop, 42);
  sidebarBody.remove();
});
