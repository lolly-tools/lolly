// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { annotateTemplate } from './template.ts';

describe('annotateTemplate idempotency', () => {
  it('returns identical output when called multiple times on content and attribute bindings', () => {
    const raw = [
      '<div class="card" style="background:{{bg}};color:{{fg}}">',
      '  <h1>{{headline}}</h1>',
      '  <div class="price">{{{priceHtml}}}</div>',
      '  <img src="{{asset logo}}" alt="{{headline}}" />',
      '  <script>const ok = 1 < 2 && "{{headline}}";</script>',
      '</div>',
    ].join('\n');
    const ids = ['bg', 'fg', 'headline', 'priceHtml', 'logo'];

    const once = annotateTemplate(raw, ids);
    const twice = annotateTemplate(once, ids);
    const thrice = annotateTemplate(twice, ids);

    assert.notEqual(once, raw);
    assert.equal(twice, once);
    assert.equal(thrice, once);
    assert.equal((once.match(/<!-- ci:headline -->/g) ?? []).length, 1);
    assert.equal((once.match(/<!-- ci:priceHtml -->/g) ?? []).length, 1);
    assert.equal((once.match(/data-canvas-input="logo"/g) ?? []).length, 1);
  });

  it('stays idempotent on attribute-only templates without comment markers', () => {
    const raw = '<svg viewBox="0 0 100 100"><rect fill="{{bg}}" stroke="{{fg}}" /></svg>';
    const ids = ['bg', 'fg'];

    const once = annotateTemplate(raw, ids);
    const twice = annotateTemplate(once, ids);

    assert.match(once, /data-canvas-input="bg"/);
    assert.match(once, /data-lolly-paint="fill:bg;strokeColor:fg"/);
    assert.equal(twice, once);
  });
});
