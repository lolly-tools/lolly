// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserInstalled, closeBrowser, getBrowser } from '../../../packages/node-shell/src/browsers.ts';
import { cardResource, resultCardResource } from '../src/chat-card.ts';
import type { ToolCallResult } from '../src/protocol.ts';
import { dispatch } from '../src/server.ts';

type Args = Record<string, unknown>;
type Host = Window & { calls: { id: number; params: { name: string; arguments: Args } }[] };

async function call(args: Args, name = 'lolly_chat_edit') {
  const response = await dispatch({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  assert.equal(response?.error, undefined);
  const result = response?.result as ToolCallResult & { structuredContent: { draftId: string; revision: number } };
  assert.ok(!result.isError, JSON.stringify(result.content[0]));
  return result;
}

test('sandboxed MCP card preserves focus across QR edits, Undo and a deliberate focus change', {
  skip: browserInstalled() ? false : 'Install Chromium with pnpm exec playwright install chromium',
  timeout: 60_000,
}, async t => {
  const browser = await getBrowser();
  t.after(closeBrowser);
  const page = await browser.newPage({ viewport: { width: 390, height: 840 }, reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  // Give the host a site before navigating the sandbox. The test serves the entire page in memory.
  const hostUrl = 'https://host.example.org/';
  await page.route(hostUrl, route => route.fulfill({
    contentType: 'text/html',
    body: '<iframe sandbox="allow-scripts" width="355" height="750"></iframe>',
  }));
  await page.goto(hostUrl);
  await page.evaluate(() => {
    const host = window as unknown as Host;
    host.calls = [];
    host.addEventListener('message', e => {
      if (e.source === document.querySelector('iframe')!.contentWindow && e.data.method === 'tools/call') host.calls.push(e.data);
    });
  });
  const frame = page.frameLocator('iframe');
  const post = (message: Args) => page.evaluate(data => {
    document.querySelector('iframe')!.contentWindow!.postMessage({ jsonrpc: '2.0', ...data }, '*');
  }, message);
  const load = async (html: string, params: ToolCallResult, root: string) => {
    await page.evaluate(text => { document.querySelector('iframe')!.srcdoc = text; }, html);
    await frame.locator(root).waitFor({ state: 'attached' });
    await post({ method: 'ui/notifications/tool-result', params });
  };
  const url = frame.locator('input[name="url"]');
  const undo = frame.getByRole('button', { name: 'Undo' });
  const first = await call({ patch: { url: 'https://example.org/start' } });
  const { draftId, revision } = first.structuredContent;
  const low = await call({ draftId, revision, patch: { color: '#cccccc' } });
  await load(cardResource.text, low, 'form');
  await frame.locator('.notices li').first().waitFor();
  assert.match(await frame.locator('.notices').innerText(), /Low contrast/);

  const answer = async (index: number, beforeReply?: () => Promise<void>) => {
    await page.waitForFunction(n => (window as unknown as Host).calls.length > n, index);
    const { id, params } = await page.evaluate(n => (window as unknown as Host).calls[n]!, index);
    assert.equal(params.name, 'lolly_chat_edit');
    assert.equal(params.arguments.revision, low.structuredContent.revision + index);
    assert.equal(await undo.isDisabled(), true);
    await beforeReply?.();
    await post({ id, result: await call(params.arguments) });
    await frame.locator('[data-bar] button:enabled').waitFor();
    return params.arguments;
  };
  for (let i = 0; i < 10; i++) {
    const value = 'https://example.org/event' + i;
    await url.fill(value);
    await url.evaluate((e: HTMLInputElement) => e.setSelectionRange(10, 15));
    const args = await answer(i);
    assert.deepEqual(args.patch, { url: value });
    assert.equal(await url.inputValue(), value);
    assert.deepEqual(await url.evaluate((e: HTMLInputElement) =>
      [e === document.activeElement, e.selectionStart, e.selectionEnd]), [true, 10, 15]);
  }
  await undo.click();
  assert.equal((await answer(10)).undo, true);
  assert.equal(await url.inputValue(), 'https://example.org/event8');
  const colour = frame.locator('input[name="color"]');
  await url.fill('https://example.org/check');
  await answer(11, () => colour.focus());
  assert.ok(await colour.evaluate(e => e === document.activeElement));

  const intent = await call({
    intent: { version: 1, purpose: 'recognise', surfaces: [{ id: 'a4-landscape' }], content: {} },
  }, 'lolly_resolve_intent');
  await load(resultCardResource.text, intent, '#root');
  await frame.locator('#root .notices li').first().waitFor();
  assert.match(await frame.locator('#root').innerText(), /heading/i);
  assert.deepEqual(errors, []);
});

test('narrow touch cards keep controls reachable, long text readable and keyboard focus free to leave', {
  skip: browserInstalled() ? false : 'Install Chromium with pnpm exec playwright install chromium',
  timeout: 30_000,
}, async t => {
  const browser = await getBrowser();
  t.after(closeBrowser);
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 }, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce',
  });
  const site = 'https://host.example.org/';
  await page.route(site, route => route.fulfill({
    contentType: 'text/html',
    body: '<button>Before</button><iframe sandbox="allow-scripts" width="180" height="620"></iframe><button>After</button>',
  }));
  await page.goto(site);
  const frame = page.frameLocator('iframe');
  const load = async (html: string, root: string, structuredContent: object) => {
    await page.evaluate(text => { document.querySelector('iframe')!.srcdoc = text; }, html);
    await frame.locator(root).waitFor({ state: 'attached' });
    await page.evaluate(data => {
      document.querySelector('iframe')!.contentWindow!.postMessage({
        jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: data },
      }, '*');
    }, structuredContent);
  };
  const long = 'VeryLongName'.repeat(12);
  await load(cardResource.text, 'form', {
    draftId: 'narrow', revision: 1, explicitPreview: true, openUrl: 'https://example.org/',
    controls: [
      { type: 'longtext', id: 'body', label: 'Body', value: 'مرحبا بالعالم' },
      { type: 'color', id: 'ink', label: 'Ink', value: '#111111', palette: [{ name: long, value: '#111111' }] },
    ],
    notices: [{ severity: 'warn', message: long }],
  });
  await frame.getByRole('link').waitFor();
  const layout = () => frame.locator('body').evaluate(body => ({
    overflow: body.scrollWidth > body.ownerDocument.documentElement.clientWidth,
    small: [...body.querySelectorAll<HTMLElement>('textarea, input, button, a, summary')].filter(el => {
      const box = el.getBoundingClientRect();
      return box.width > 0 && (box.width < 44 || box.height < 44);
    }).map(el => el.tagName),
  }));
  assert.deepEqual(await layout(), { overflow: false, small: [] });
  const body = frame.getByRole('textbox', { name: 'Body' });
  assert.equal(await body.evaluate(e => getComputedStyle(e).direction), 'rtl');
  await page.getByText('Before').focus();
  await page.keyboard.press('Tab');
  assert.ok(await body.evaluate(e => document.activeElement === e));
  await frame.getByRole('link').focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'After');
  await load(resultCardResource.text, '#root', {
    verdict: 'credential-intact', report: { intent: { prompt: long } },
    findings: ['credential', 'made-with', 'ai', 'licence', 'personal', 'hidden'].map(id => ({
      id, label: id, state: 'x', tone: 'quiet', strength: 'none', strengthLabel: '', word: long + id, detail: '', names: [], evidence: [],
    })),
  });
  const summary = frame.locator('summary');
  await summary.scrollIntoViewIfNeeded();
  assert.equal(await frame.locator('dd:visible').count(), 4);
  await summary.tap();
  await frame.locator('details[open] dd').first().waitFor({ state: 'visible', timeout: 3000 });
  assert.equal(await frame.locator('dd:visible').count(), 6);
  assert.deepEqual(await layout(), { overflow: false, small: [] });
});
