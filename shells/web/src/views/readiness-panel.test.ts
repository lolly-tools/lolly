// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { openReadiness, readingCopy, showLayer } from './readiness-panel.ts';
import type { ActionsCtx } from './tool-actions/context.ts';
import { repeatedIssues, reviewRows } from '../pro/readiness.ts';
import type { Finding } from '@lolly/engine';

const heading = { id: 'a', name: 'Title', kind: 'text', role: 'title', text: 'שלום <script>125</script>', w: 200, h: 100, x: 10, y: 10 };
test('static reading alternative preserves words and flags generated prompts', () => {
  const html = readingCopy({ revision: '1', target: 'story', boxes: [heading, { id: 'b', kind: 'image' }] });
  assert.match(html, /שלום &lt;script&gt;125/);
  assert.match(html, /dir="auto"/);
  assert.match(html, /Describe image/);
  assert.match(html, /Author review needed/);
  assert.match(html, /captions/);
  assert.doesNotMatch(html, /<script>|animation|autoplay/);
});

function setup() {
  const { window } = new JSDOM('<main><div class="lolly-box" data-box-id="aa"></div><div class="lolly-box" data-box-id="a"></div></main>',
    { url: 'https://example.test/', pretendToBeVisual: true });
  Object.assign(globalThis, { window, document: window.document, history: window.history, location: window.location,
    HTMLElement: window.HTMLElement, requestAnimationFrame: window.requestAnimationFrame.bind(window) });
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  return window.document.querySelector('main')!;
}
const button = (name: string) => [...document.querySelectorAll('button')].find(el => el.textContent?.startsWith(name))!;
const settle = async () => {
  for (let n = 0; n < 100 && document.querySelector('select')?.disabled; n++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.match(document.querySelector('[role=status]')?.textContent ?? '', /Layout only/);
};

test('precise keyboard focus on one layer, no ambiguous selection or permanent styling', () => {
  const root = setup();
  assert.ok(showLayer(root, 'a'));
  assert.equal(document.activeElement, root.lastChild);
  (document.activeElement as HTMLElement).blur();
  assert.equal(root.lastElementChild?.hasAttribute('tabindex'), false);
  root.append(root.lastElementChild!.cloneNode());
  assert.equal(showLayer(root, 'a'), false);
});

test('named dialog, collapsed passes, responsive reading, preview, apply, recheck, undo and separate review', async () => {
  const canvasEl = setup();
  let boxes = [heading];
  let evidence: Blob | undefined;
  let writes = 0;
  const ta = { canvasEl, formatRules: { isAnimatedFmt: () => false },
    host: { export: { download: (blob: Blob) => { evidence = blob; } } },
    runtime: { getModel: () => [{ id: 'boxes', value: boxes }], whenSettled: async () => {},
      setInput: (_: string, next: typeof boxes) => { boxes = next; writes++; } },
    preflight: { preflightJob: () => ({ job: { settings: { format: 'svg', size: { width: { unit: 'px' } } } } }) } };
  openReadiness(ta as unknown as ActionsCtx);
  await settle();
  assert.ok(document.querySelector('dialog[aria-label][data-no-enter]'));
  assert.ok(document.querySelector('details:not([open])'));
  assert.equal(document.activeElement?.getAttribute('role'), 'status');
  assert.equal(document.querySelector('textarea')?.style.maxWidth, '100%');
  button('Make accessible version').click();
  assert.match(document.querySelector('article')!.style.fontSize, /rem/);
  document.querySelector('textarea')!.value = 'Reviewed title';
  button('Record review').click();
  button('Save evidence').click();
  const report = JSON.parse(await evidence!.text());
  assert.equal(report.human[0].source, 'human-review');
  assert.equal(report.human[0].revision, report.revision);
  assert.ok(report.machine.every((f: {source:string}) => f.source === 'machine'));
  const file = document.querySelector<HTMLInputElement>('input[type=file]')!;
  const bytes = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"/>']);
  Object.defineProperty(file, 'files', { value: [bytes] });
  file.dispatchEvent(new window.Event('change'));
  assert.equal(button('Save evidence').disabled, true);
  for (let n = 0; n < 100 && button('Save evidence').disabled; n++) await new Promise(resolve => setTimeout(resolve, 5));
  button('Save evidence').click();
  const checked = JSON.parse(await evidence!.text());
  assert.match(checked.delivery.output.sha256, /^[a-f0-9]{64}$/);
  assert.equal(checked.delivery.output.bytes, bytes.size);
  button('Preview change').click();
  assert.equal(writes, 0);
  button('Apply and recheck').click();
  await new Promise(resolve => setTimeout(resolve, 1));
  await settle();
  assert.equal(writes, 1);
  assert.equal(button('Preview change'), undefined);
  button('Save evidence').click();
  const revised = JSON.parse(await evidence!.text());
  assert.notEqual(revised.revision, report.revision);
  assert.deepEqual(revised.human, []);
  assert.equal(revised.delivery, 'check-not-run');
  button('Undo change').click();
  await new Promise(resolve => setTimeout(resolve, 1));
  await settle();
  assert.deepEqual(boxes, [heading]);
  assert.ok(button('Preview change'));
  document.querySelector('dialog')!.dispatchEvent(new window.Event('cancel'));
  assert.equal(document.querySelector('dialog'), null);
});

test('Batch counts distinct UIDs and applies only previewed DPI changes in one history step', async () => {
  setup();
  const issue: Finding = { id: 'print.effective-dpi', severity: 'warn', message: 'Low DPI' };
  const rows = ['a','b','c'].map(uid => ({ uid, dpi: 100 }));
  const findings = rows.slice(0,2).map(({ uid }, rowIndex) => ({ uid, rowIndex, items: [issue, issue] }));
  assert.equal(repeatedIssues(findings)[0]![1].size, 2);
  let history = 0;
  const done = reviewRows({ findings, renderable: [], skipped: [], srcIndex: [] }, rows, 300, () => history++, () => {}, true);
  assert.equal(history, 0);
  assert.match(document.querySelector('[data-apply]')!.parentElement!.textContent!, /100 → 300/);
  button('Apply and recheck').click();
  assert.equal(await done, false);
  assert.equal(history, 1);
  assert.deepEqual(rows.map(r => r.dpi), [300,300,100]);
});

test('mounted audit feeds precise clipping, low contrast, unknown font and narration observations', async () => {
  const { collectReadiness } = await import('./readiness-facts.ts');
  const { readiness } = await import('../../../../engine/src/production/readiness.ts');
  const canvasEl = setup();
  Object.assign(globalThis, { getComputedStyle: window.getComputedStyle.bind(window) });
  canvasEl.style.backgroundColor = 'white';
  const box = canvasEl.lastElementChild!;
  box.innerHTML = '<div class="lolly-box-text" style="color:#ddd;font-size:16px;font-family:missing">Test</div>';
  Object.defineProperties(box, { clientWidth: {value: 100}, clientHeight: {value: 40} });
  Object.defineProperty(box.firstChild, 'scrollWidth', {value: 200});
  const boxes = [heading, { id: 'voice', kind: 'audio', group: 'narration:frame' }];
  const ta = { canvasEl, host: {}, runtime: { getModel: () => [{ id: 'boxes', value: boxes }], whenSettled: async () => {} },
    preflight: { preflightJob: () => ({ job: { settings: { format: 'mp4' } } }) } };
  const { input } = await collectReadiness(ta as unknown as ActionsCtx, 'story');
  const report = readiness(input);
  for (const rule of ['overflow', 'contrast', 'fonts']) assert.ok(report.machine.some(f => f.objectId === 'a' && f.rule === rule), rule);
  assert.ok(report.machine.some(f => f.rule === 'captions' && f.category === 'advice'));
  assert.ok(report.machine.some(f => f.rule === 'fonts' && f.category === 'check-not-run'));
});
