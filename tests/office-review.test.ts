// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { storeZip } from '../engine/src/zip.ts';
import { inspectPreparation } from '../engine/src/prepare.ts';
import { renderPreparationReview, preparationChoices } from '../shells/web/src/components/prepare/review.ts';
import { renderCoverage } from '../shells/web/src/components/prepare/inspector.ts';

const encoder = new TextEncoder();
const office = storeZip([
  { name: '[Content_Types].xml', bytes: encoder.encode('<Types/>') },
  { name: 'word/document.xml', bytes: encoder.encode('<document/>') },
  { name: 'docProps/core.xml', bytes: encoder.encode('<properties><creator>Private Office Author</creator></properties>') },
]);

test('Prepare Office review has reveal controls but no enabled replacement or part removal choices', async () => {
  const dom = new JSDOM('<main><section data-review></section><section data-coverage></section></main>');
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  try {
    const root = document.querySelector<HTMLElement>('main')!, review = root.querySelector<HTMLElement>('[data-review]')!;
    const inspection = await inspectPreparation([{ id: 'office', name: 'private.docx', bytes: office }]);
    renderPreparationReview(review, inspection); renderCoverage(root, inspection);
    assert.equal(review.querySelector('[data-replacement]'), null);
    assert.equal(review.querySelector('[data-selected]:not(:disabled)'), null);
    assert.equal(root.querySelector('[data-remove]'), null);
    assert(!review.textContent!.includes('Private Office Author'));
    review.querySelector<HTMLButtonElement>('[data-select-all]')!.click(); assert.deepEqual(preparationChoices(review), []);
    review.querySelector<HTMLButtonElement>('[data-reveal]')!.click(); assert(review.textContent!.includes('Private Office Author'));
    review.querySelector<HTMLButtonElement>('[data-reveal]')!.click(); assert(!review.textContent!.includes('Private Office Author'));
  } finally {
    dom.window.close(); if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document');
  }
});
