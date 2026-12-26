// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { RESPONSE_CARD_FORMAT, RESPONSE_CARD_VERSION } from '@lolly-tools/core';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;

const { renderResponseCard } = await import('./response-card.ts');

test('renderResponseCard renders swatches, untrusted quoted data, details disclosure, and live gating', () => {
  const clicked: string[] = [];
  const card = renderResponseCard({
    format: RESPONSE_CARD_FORMAT,
    version: RESPONSE_CARD_VERSION,
    status: 'complete',
    voice: 'Heading changed.',
    source: { kind: 'edit', id: 'design' },
    blocks: [
      { type: 'preview', alt: 'Heading colour', image: 'swatch', swatch: '#008657', swatchTo: '#033633', caption: 'Heading: Spearmint' },
      { type: 'facts', rows: [{ key: 'p', label: 'Prompt', value: '<img src=x onerror=y>', kind: 'data-quoted', untrustedData: true }] },
      { type: 'choices', mode: 'disambiguate', items: [{ id: 'h1', label: 'Heading', detail: 'text · “Spring”' }, { id: 'h2', label: 'Heading', detail: 'locked', locked: true }] },
      { type: 'actions', details: true, items: [{ id: 'undo', label: 'Undo', kind: 'undo', enabled: true }, { id: 'bad', label: 'Bad', kind: 'open-link', href: 'javascript:alert(1)', enabled: true }] },
    ],
  }, {
    live: true,
    onAction: (id) => clicked.push(`action:${id}`),
    onChoice: (id) => clicked.push(`choice:${id}`),
  });
  assert.equal(card.querySelector('img'), null);
  assert.match(card.querySelector('[data-untrusted="1"]')?.textContent ?? '', /<img src=x onerror=y>/);
  assert.equal(card.querySelectorAll('.rc-swatch').length, 2);
  assert.ok(card.querySelector('details summary')?.textContent === 'Details');
  const choices = card.querySelectorAll<HTMLButtonElement>('[data-card-choice]');
  assert.equal(choices[0]?.disabled, false);
  assert.equal(choices[1]?.disabled, true);
  choices[0]?.click();
  card.querySelector<HTMLButtonElement>('[data-card-action="undo"]')?.click();
  assert.deepEqual(clicked, ['choice:h1', 'action:undo']);
  assert.equal(card.querySelector('a[href^="javascript:"]'), null);
});
