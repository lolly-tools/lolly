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
