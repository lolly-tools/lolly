// SPDX-License-Identifier: MPL-2.0
/**
 * The Ask Lolly conversation panel, mounted the way the routed view and the reader window do.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/ask-panel.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/', pretendToBeVisual: true });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
(globalThis as { location?: Location }).location = dom.window.location as unknown as Location;

const { mountAskPanel, askPanelSeams } = await import('./ask-panel.ts');
const { askSession, resetAskSession } = await import('../lib/ask/session.ts');

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 15));
const host = { marker: 'host' };
const questions: string[] = [];
askPanelSeams.answer = async (q) => {
  questions.push(q);
  return { primary: null, related: [], toolHits: [] } as unknown as Awaited<ReturnType<typeof askPanelSeams.answer>>;
};

function root(): HTMLElement {
  const el = document.createElement('div');
  document.body.replaceChildren(el);
  return el;
}

test('a seed is asked once, and a second mount on the same transcript does not ask again', async () => {
  resetAskSession();
  questions.length = 0;
  const first = await mountAskPanel(root(), host, { seed: 'how do I export' });
  await settle();
  assert.deepEqual(questions, ['how do I export']);
  assert.equal(askSession().length, 2, 'the question and its answer');
  assert.equal(document.querySelectorAll('.ask-turn-user').length, 1);
  first.destroy();

  const second = await mountAskPanel(root(), host, { seed: 'how do I export' });
  await settle();
  assert.deepEqual(questions, ['how do I export']);
  assert.equal(document.querySelectorAll('.ask-turn-user').length, 1, 'the transcript is shown again');

  second.ask('and as a PDF');
  await settle();
  assert.deepEqual(questions, ['how do I export', 'and as a PDF']);
  second.destroy();
});

test('Connect an agent opens the setup sheet with the host it was given', async () => {
  resetAskSession();
  const opened: unknown[] = [];
  askPanelSeams.openConnectAgent = async (given) => { opened.push(given); };
  const el = root();
  const panel = await mountAskPanel(el, host);
  const button = el.querySelector<HTMLButtonElement>('[data-agent-open]')!;
  assert.equal(button.textContent, 'Connect an agent');
  button.click();
  await settle();
  assert.deepEqual(opened, [host]);

  panel.destroy();
  assert.equal(el.childElementCount, 0, 'destroy takes the panel out of its root');
  assert.equal(el.classList.contains('ask-panel'), false);
});
