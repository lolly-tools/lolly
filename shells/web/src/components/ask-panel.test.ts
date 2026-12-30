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
const { askSession, resetAskSession, pushTurn } = await import('../lib/ask/session.ts');
type AskAnswer = import('../lib/ask/answer.ts').AskAnswer;
type AskPrimary = NonNullable<AskAnswer['primary']>;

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

test('Invite agent opens the setup sheet with the host it was given', async () => {
  resetAskSession();
  const opened: unknown[] = [];
  askPanelSeams.openConnectAgent = async (given) => { opened.push(given); };
  const el = root();
  const panel = await mountAskPanel(el, host);
  const button = el.querySelector<HTMLButtonElement>('[data-agent-open]')!;
  assert.equal(button.textContent, 'Invite agent');
  button.click();
  await settle();
  assert.deepEqual(opened, [host]);

  // On an instance that offers account invitations, the same button invites the person's agent.
  let invited = 0;
  askPanelSeams.accountInvites = () => true;
  askPanelSeams.inviteAccountAgent = async () => { invited++; };
  button.click();
  await settle();
  assert.equal(invited, 1);
  assert.deepEqual(opened, [host], 'the setup sheet was not opened a second time');
  askPanelSeams.accountInvites = () => false;

  panel.destroy();
  assert.equal(el.childElementCount, 0, 'destroy takes the panel out of its root');
  assert.equal(el.classList.contains('ask-panel'), false);
});

/** One answer from a guide section. */
const answer = (html: string, more: Partial<Omit<AskAnswer, 'primary'>> & { primary?: Partial<AskPrimary> } = {}): AskAnswer => ({
  intent: 'docs', related: [], toolHits: [], ...more,
  primary: {
    html, citation: { page: 'chart', pageTitle: 'Chart', heading: 'Examples' },
    href: '#/docs/chart?h=examples', fromSnippet: false, ...more.primary,
  },
});
const SECTION = `<p>A chart compares the values in a table. Pick one that suits the data.</p>
  <p><span class="shot"><img src="/info/shots/chart.svg" alt="Chart" width="800" height="600"></span></p>
  <ol><li>One</li><li>Two</li><li>Three</li><li>Four</li><li>Five</li></ol><div class="doc-code" data-copy="lolly chart"><div class="doc-code-bar" data-label="Shell"></div><pre><code>lolly chart</code></pre></div>`;

test('an answer is a sentence, a picture, four steps and one button, with the rest behind Show more', async () => {
  resetAskSession();
  pushTurn({ role: 'answer', answer: answer(SECTION, { primary: { action: { href: '#/tool/chart', label: 'Open Chart', tool: 'chart' } } }) });
  const el = root();
  const panel = await mountAskPanel(el, host);
  const text = (selector: string): string => el.querySelector(selector)?.textContent?.trim() ?? '';
  assert.equal(text('.ask-lead'), 'A chart compares the values in a table.');
  assert.equal(el.querySelectorAll('.ask-steps li').length, 4);
  assert.ok(el.querySelector('.ask-picture img'));
  assert.equal(el.querySelectorAll('.ask-acts .btn').length, 1, 'one main button');
  assert.equal(el.querySelector('.ask-go')?.getAttribute('href'), '#/tool/chart');
  assert.equal(text('.ask-guide'), 'Read the guide');

  const more = el.querySelector<HTMLButtonElement>('[data-more]')!;
  const rest = el.querySelector<HTMLElement>('.ask-rest')!;
  assert.equal(more.getAttribute('aria-controls'), rest.id);
  assert.equal(rest.hidden, true);
  assert.match(rest.textContent ?? '', /Pick one that suits the data[\s\S]*Five/);
  more.click();
  assert.deepEqual([rest.hidden, more.getAttribute('aria-expanded'), more.textContent], [false, 'true', 'Show less']);
  more.click();
  assert.deepEqual([rest.hidden, more.getAttribute('aria-expanded'), more.textContent], [true, 'false', 'Show more']);

  assert.ok(el.querySelector('.doc-lightbox-open'), 'the picture viewer is available');
  assert.ok(el.querySelector('.ask-rest .doc-code button'), 'code has a Copy button');
  panel.destroy();
  assert.equal(el.querySelector('.doc-lightbox-open'), null);
  assert.equal(document.querySelector('dialog.doc-lightbox'), null);
});

test('a section with no opening sentence starts with its heading', async () => {
  const list = '<ul><li><strong>In the file:</strong> your work.</li></ul>';
  for (const [exact, lead] of [[false, 'Examples'], [true, undefined]] as const) {
    resetAskSession();
    pushTurn({ role: 'answer', answer: answer(list, { exact }) });
    const el = root();
    const panel = await mountAskPanel(el, host);
    assert.equal(el.querySelector('.ask-lead')?.textContent, lead);
    panel.destroy();
  }
});

test('a picture that does not load leaves the words, and no empty box', async () => {
  resetAskSession();
  pushTurn({ role: 'answer', answer: answer(SECTION) });
  const el = root();
  const panel = await mountAskPanel(el, host);
  el.querySelector('.ask-picture img')!.dispatchEvent(new window.Event('error'));
  assert.equal(el.querySelector('.ask-picture'), null);
  assert.equal(el.querySelector('.has-picture'), null);
  assert.equal(el.querySelector('.ask-lead')?.textContent?.trim(), 'A chart compares the values in a table.');
  panel.destroy();
});

test('Show more stays open when the next question draws the transcript again', async () => {
  resetAskSession();
  pushTurn({ role: 'answer', answer: answer(SECTION) });
  const el = root();
  const panel = await mountAskPanel(el, host);
  el.querySelector<HTMLButtonElement>('[data-more]')!.click();
  panel.ask('and the next one');
  await settle();
  assert.equal(el.querySelector<HTMLElement>('.ask-rest')!.hidden, false);
  assert.equal(el.querySelector('[data-more]')?.textContent, 'Show less');
  panel.destroy();
});

test('an English extract is marked as English in another app language', async () => {
  resetAskSession();
  pushTurn({ role: 'answer', answer: answer('<p>One sentence.</p>', { primary: { lang: 'fr', dir: 'ltr' } }) });
  const el = root();
  const panel = await mountAskPanel(el, host);
  const lead = el.querySelector('.ask-lead')!;
  assert.deepEqual([lead.getAttribute('lang'), lead.getAttribute('dir')], ['fr', 'ltr']);
  panel.destroy();
});

test('no match offers the closest guides, or four places to go', async () => {
  resetAskSession();
  const guide = (p: string): AskAnswer['related'][number] => ({ p, t: p, a: '', h: '', x: '', i: '' });
  pushTurn({ role: 'answer', answer: { intent: 'docs', primary: null, toolHits: [], related: [] } });
  pushTurn({ role: 'answer', answer: { intent: 'docs', primary: null, toolHits: [], related: ['a', 'b', 'c', 'd'].map(guide) } });
  const el = root();
  const panel = await mountAskPanel(el, host);
  const titles = [...el.querySelectorAll('.ask-answer')].map((a) => [...a.querySelectorAll('.ask-hit-title')].map((x) => x.textContent));
  assert.deepEqual(titles, [['Create', 'Export', 'Design system', 'Help'], ['a', 'b', 'c']]);
  assert.equal(el.querySelectorAll('.ask-empty').length, 2);
  panel.destroy();
});

test('the composer accepts a multiline question and Enter sends once', async () => {
  resetAskSession();
  questions.length = 0;
  const el = root();
  const panel = await mountAskPanel(el, host);
  const input = el.querySelector('textarea')!;
  input.value = 'Where is my file?\nI used Download.';
  for (const extra of [{ shiftKey: true }, { isComposing: true }]) {
    assert.equal(input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...extra })), true);
  }
  input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
  await settle();
  assert.deepEqual(questions, ['Where is my file?\nI used Download.']);
  assert.equal(input.value, '');
  panel.destroy();
});

test('Ask fresh uses the recorded question even when an edit explanation precedes the answer', async () => {
  resetAskSession();
  pushTurn({ role: 'user', q: 'what about PDF?' });
  pushTurn({ role: 'edit', edit: { text: 'Nothing changed', buttons: [], live: () => true } });
  pushTurn({ role: 'answer', answer: {
    intent: 'docs', related: [], toolHits: [], primary: null,
    rawQuery: 'what about PDF?', refinedFrom: 'how do I export',
  } });
  const el = root();
  const panel = await mountAskPanel(el, host);
  el.querySelector<HTMLButtonElement>('[data-ask-fresh]')!.click();
  await settle();
  assert.equal(questions.at(-1), 'what about PDF?');
  panel.destroy();
});

test('Ask leads with assets for lookups, tools for creation and cited text for questions', async () => {
  resetAskSession();
  for (const intent of ['find', 'make', 'docs'] as const) {
    pushTurn({ role: 'answer', answer: { intent, related: [], primary: {
      html: '<p>Guide text</p>', citation: { page: 'ask', pageTitle: 'Ask', heading: '' },
      href: '#/docs/ask', fromSnippet: false,
    }, toolHits: [
      { group: 'tools', hits: [{ title: 'QR Code', href: '#/tool/qr-code', icon: '', score: 2 }] },
      { group: 'catalog', hits: [
        { title: 'Logo <green>', href: '#/a?asset=studio%2Flogo', icon: '', score: 2,
          preview: { src: '/catalog/logo.svg', onDark: true } },
        { title: 'Unsafe', href: 'javascript:alert(1)', icon: '', score: 1 },
      ] },
    ] } });
  }
  const el = root();
  const panel = await mountAskPanel(el, host);
  try {
    const answers = el.querySelectorAll('.ask-answer');
    const asset = answers[0]!.firstElementChild!.querySelector('a')!;
    assert.equal(asset.textContent?.trim(), 'Logo <green>');
    assert.equal(asset.getAttribute('href'), '#/a?asset=studio%2Flogo');
    assert.equal(asset.querySelector('img.on-dark')?.getAttribute('src'), '/catalog/logo.svg');
    assert.ok(!el.textContent?.includes('Unsafe'));
    assert.equal(answers[1]!.firstElementChild!.querySelector('.ask-hit-title')?.textContent, 'QR Code');
    assert.equal(answers[1]!.querySelector('.ask-answer-body'), null, 'the guide is a row under the tool');
    const rows = [...answers[1]!.querySelectorAll('.ask-hit')].map((a) => a.getAttribute('href'));
    assert.equal(rows.at(-1), '#/docs/ask');
    assert.ok(answers[2]!.firstElementChild!.classList.contains('ask-answer-body'));
    for (const each of answers) assert.equal(each.querySelectorAll('[href="#/docs/ask"]').length, 1);
  } finally {
    panel.destroy();
    resetAskSession();
  }
});
