// SPDX-License-Identifier: MPL-2.0
/**
 * The PDF accessibility checks in Verify (views/valid-pdf-a11y.ts): the rows come
 * from the same `host.pdf.accessibility` summary Strip Hidden Data listed.
 *
 * Run directly: node --import ./tests/css-stub.mjs --test shells/web/src/views/valid-pdf-a11y.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { PdfAccessibilitySummary } from '@lolly/engine';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://lolly.tools/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, HTMLDetailsElement: dom.window.HTMLDetailsElement, localStorage: dom.window.localStorage });
const { fillPdfA11y, pdfA11yBodyHtml, pdfA11yCount, pdfA11yPanelHtml, wirePdfA11y } = await import('./valid-pdf-a11y.ts');

const summary: PdfAccessibilitySummary = {
  $format: 'lolly-pdf-accessibility', formatVersion: 1, pages: 3,
  counts: { pass: 1, fail: 1, 'not-applicable': 1, 'needs-person': 1 },
  rows: [
    { id: 'a', category: 'Document', name: 'Title', description: 'The file has a title.', outcome: 'pass', where: 'Whole file', notes: [], more: 0 },
    { id: 'b', category: 'Images', name: 'Alternative text', description: 'Figures have alternative text.', outcome: 'fail', where: 'Page 2', notes: ['Figure <1> has no alternative text.'], more: 4 },
    { id: 'c', category: 'Forms', name: 'Form fields', description: 'Form fields are tagged.', outcome: 'not-applicable', where: 'Whole file', notes: [], more: 0 },
    { id: 'd', category: 'Document', name: 'Reading order', description: 'The reading order makes sense.', outcome: 'needs-person', where: 'Whole file', notes: [], more: 0 },
  ],
  statements: ['Passing every automatic check does not make a PDF accessible.'],
};

test('every check is a row with its outcome in words, and no verdict is drawn', () => {
  const html = pdfA11yBodyHtml(summary);
  const doc = new JSDOM(html).window.document;
  const rows = [...doc.querySelectorAll('li.valid-check')];
  assert.deepEqual(rows.map((r) => r.getAttribute('data-outcome')), ['pass', 'fail', 'not-applicable', 'needs-person']);
  assert.match(rows[0]!.textContent ?? '', /Title\s*Passed\. The file has a title\./);
  assert.match(rows[2]!.textContent ?? '', /Not applicable\./);
  assert.match(rows[3]!.textContent ?? '', /Needs a person\./);
  assert.match(doc.body.textContent ?? '', /1 of 4 checks passed, 1 failed, 1 did not apply and 1 need a person\./);
  assert.match(doc.body.textContent ?? '', /does not make a PDF accessible/);
  assert.ok(!/accessible ✓|compliant|conformant/i.test(doc.body.textContent ?? ''));
});

test('a failed check says where and what, escaped, and how many more were left out', () => {
  const html = pdfA11yBodyHtml(summary);
  assert.ok(html.includes('Figure &lt;1&gt; has no alternative text.'), 'text read from a file is escaped');
  const fail = new JSDOM(html).window.document.querySelector('[data-outcome="fail"]')!;
  assert.match(fail.textContent ?? '', /Failed\. Figures have alternative text\. Page 2: Figure <1> has no alternative text\. \(and 4 more\)/);
  assert.ok(fail.classList.contains('valid-check--bad'));
  const pass = new JSDOM(html).window.document.querySelector('[data-outcome="pass"]')!;
  assert.ok(!/Whole file/.test(pass.textContent ?? ''), 'a passed check lists no place');
  assert.equal(pdfA11yCount(summary), '1 passed · 1 failed');
});

function panel(): HTMLDetailsElement {
  document.body.innerHTML = `<div id="report">${pdfA11yPanelHtml(0)}</div>`;
  return document.querySelector('[data-pdf-a11y]') as HTMLDetailsElement;
}
const pdf = (): File => new File([Uint8Array.from([0x25, 0x50, 0x44, 0x46])], 'a.pdf', { type: 'application/pdf' });

test('the checks run once, through host.pdf.accessibility, on the open file', async () => {
  const seen: number[][] = [];
  const host = { pdf: { accessibility: async (bytes: Uint8Array) => { seen.push([...bytes]); return summary; } } } as unknown as HostV1;
  const el = panel();
  assert.equal(el.open, false, 'closed until asked for');
  await fillPdfA11y(el, host, pdf());
  await fillPdfA11y(el, host, pdf());
  assert.deepEqual(seen, [[0x25, 0x50, 0x44, 0x46]]);
  assert.equal(el.querySelectorAll('li.valid-check').length, 4);
  assert.equal(el.querySelector('[data-pdf-a11y-count]')!.textContent, '1 passed · 1 failed');
});

test('a file the checker refuses says why, and an app without the checker says that', async () => {
  const refusing = { pdf: { accessibility: async () => { throw new Error('This PDF is encrypted, so it cannot be checked.'); } } } as unknown as HostV1;
  let el = panel();
  await fillPdfA11y(el, refusing, pdf());
  assert.match(el.textContent ?? '', /This PDF is encrypted/);
  assert.equal(el.querySelectorAll('li.valid-check').length, 0);
  el = panel();
  await fillPdfA11y(el, { pdf: {} } as unknown as HostV1, pdf());
  assert.match(el.textContent ?? '', /not available in this app/);
});

test('opening the panel is what starts the checks', async () => {
  let ran = 0;
  const host = { pdf: { accessibility: async () => { ran++; return summary; } } } as unknown as HostV1;
  const el = panel();
  const root = document.getElementById('report') as HTMLElement;
  wirePdfA11y(root, host, () => pdf());
  assert.equal(ran, 0);
  el.open = true;
  el.dispatchEvent(new dom.window.Event('toggle'));
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ran, 1);
});
