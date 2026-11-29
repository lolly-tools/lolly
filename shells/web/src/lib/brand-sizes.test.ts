// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { brandSizeGroups, sizeName, sizeText } from './brand-sizes.ts';

const withSets = (sizeSets: unknown): unknown => ({ color: {}, $extensions: { 'com.suse.lolly': { sizeSets } } });
const NOTICE = [{ id: 'notice', label: 'Notice', sizes: [
  { id: 'door-card', label: 'Door card', width: 148, height: 210, unit: 'mm', dpi: 300 },
  { id: 'social-square' },
] }];

test('a design system\'s sizes read as one group a set, each size with its numbers', () => {
  assert.deepEqual(brandSizeGroups(withSets(NOTICE)), [{ label: 'Notice', options: [
    { value: 'notice/door-card', label: 'Door card · 148 × 210 mm', width: 148, height: 210, unit: 'mm', dpi: 300 },
    { value: 'notice/social-square', label: 'Social square · 1080 × 1080 px', width: 1080, height: 1080, unit: 'px' },
  ] }]);
  assert.equal(sizeName('a4-portrait'), 'A4 portrait');
  assert.equal(sizeName('story'), 'Story');
  assert.equal(sizeText({ width: 8.5, height: 11, unit: 'in' }), '8.5 × 11 in');
});

test('no sizes stated, an empty list and a record that cannot be read all give nothing to offer', () => {
  assert.deepEqual(brandSizeGroups({ color: {} }), []);
  assert.deepEqual(brandSizeGroups(withSets([])), []);
  assert.deepEqual(brandSizeGroups(withSets([{ id: 'notice', label: 'Notice', sizes: [{ id: 'no-such-size' }] }])), []);
  assert.deepEqual(brandSizeGroups(null), []);
});

test('the export panel offers the sizes, fills the fields from a choice and lets a typed size take over', async () => {
  const dom = new JSDOM(`<!doctype html><body><div id="panel">
    <label data-brand-sizes hidden><select data-action="export-brand-size"><option value="">Choose a size</option></select></label>
    <input data-action="export-width" value="1920"><input data-action="export-height" value="1080">
    <select data-action="export-unit"><option value="px">px</option><option value="mm">mm</option></select><input data-action="export-dpi" value="300">
  </div></body>`);
  const before = { document: globalThis.document };
  Object.assign(globalThis, { document: dom.window.document });
  try {
    const { wireBrandSizes } = await import('../views/tool-actions/brand-sizes.ts');
    const el = dom.window.document.getElementById('panel')!;
    const calls: unknown[] = [];
    const ta = {
      el, host: { tokens: { snapshot: async () => ({ document: withSets(NOTICE) }) } },
      video: { setDims: (update: unknown) => { calls.push(['setDims', update]); }, resizeArtboardFromDims: () => { calls.push(['resize']); } },
    };
    wireBrandSizes(ta as never);
    await new Promise(resolve => setTimeout(resolve, 10));
    const row = el.querySelector<HTMLElement>('[data-brand-sizes]')!;
    const select = el.querySelector<HTMLSelectElement>('[data-action="export-brand-size"]')!;
    assert.equal(row.hidden, false, 'shown once the design system lists a size');
    assert.deepEqual([...select.querySelectorAll('optgroup')].map(g => g.label), ['Notice']);
    assert.deepEqual([...select.options].map(o => o.textContent), ['Choose a size', 'Door card · 148 × 210 mm', 'Social square · 1080 × 1080 px']);
    assert.deepEqual(calls, [], 'drawing the menu changes no size');
    select.value = 'notice/door-card';
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    assert.deepEqual(calls, [['setDims', { width: 148, height: 210, unit: 'mm', dpi: 300 }], ['resize']]);
    select.value = 'notice/social-square';
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    assert.deepEqual(calls[2], ['setDims', { width: 1080, height: 1080, unit: 'px' }], 'a size with no DPI of its own leaves the DPI field alone');
    el.querySelector<HTMLInputElement>('[data-action="export-width"]')!.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(select.value, '', 'a size typed by hand is no longer the chosen one');

    // A design system with no sizes leaves the row hidden.
    const quiet = new JSDOM('<!doctype html><body><div id="panel"><label data-brand-sizes hidden><select data-action="export-brand-size"><option value=""></option></select></label></div></body>');
    Object.assign(globalThis, { document: quiet.window.document });
    const quietEl = quiet.window.document.getElementById('panel')!;
    wireBrandSizes({ el: quietEl, host: { tokens: { snapshot: async () => ({ document: { color: {} } }) } }, video: ta.video } as never);
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(quietEl.querySelector<HTMLElement>('[data-brand-sizes]')!.hidden, true);
  } finally { Object.assign(globalThis, before); }
});
