// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly_render`'s `missingFont` (plan 399): a named font family with no font file on
 * this server stops the render by default, with the family and the layer that asks for
 * it, before any browser is asked to draw it in a face of its own. `fallback` keeps the
 * older behaviour. The public GET route sets no policy and keeps the bytes its links
 * already return.
 *
 * Browser-free: the check runs before the browser tier, so nothing here needs Chromium.
 * A render that passes the check goes on to that tier, so the tier is pointed at a
 * loopback shell and a browser binary that does not exist: it fails at once, and the
 * file never builds the web shell or opens a browser that would keep the process alive.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildInputModel, serializeUrlState } from '@lolly/engine';
import { dispatch } from '../src/server.ts';
import { MissingFontCheck, RenderError, closeBrowser, closeWebShell, render } from '../src/render.ts';
import { loadToolCached } from '../src/catalog.ts';
import type { JsonRpcResponse } from '../src/protocol.ts';

process.env.LOLLY_WEB_BASE = 'http://127.0.0.1:9';
process.env.LOLLY_BROWSER_PATH = '/nonexistent/lolly-missing-font-test-browser';
delete process.env.LOLLY_BROWSER_CHANNEL;
after(async () => {
  await closeBrowser();
  await closeWebShell();
});

/** A one-page Design document whose title layer asks for a family no catalog has. */
async function designQuery(font: string): Promise<string> {
  const tool = await loadToolCached('design');
  const boxes = [
    { id: 'cover', kind: 'frame', x: 0, y: 0, w: 400, h: 100 },
    { id: 'title', kind: 'text', frame: 'cover', x: 10, y: 10, w: 380, h: 60, text: 'Hello', fontSize: 32, fg: '#000000', font },
  ];
  return serializeUrlState(buildInputModel(tool.manifest, { initial: { boxes } as never }), {});
}

test('missingFont "fail" stops a PNG before the browser tier, giving the family and the layer', async () => {
  const query = await designQuery('Nonexistent Face');
  await assert.rejects(
    () => render('design', query, { format: 'png', missingFont: 'fail' }),
    (e: unknown) => {
      assert.ok(e instanceof MissingFontCheck, `expected MissingFontCheck, got ${(e as Error)?.name}: ${(e as Error)?.message}`);
      assert.ok(e instanceof RenderError, 'a 400, never escalated to another tier');
      assert.equal(e.code, 'MISSING_FONT');
      assert.match(e.message, /"Nonexistent Face" \(layer "title"\) has no font file here, so nothing was written\./);
      assert.match(e.message, /pass missingFont: "fallback"/);
      return true;
    },
  );
});

test('a family the design system gives (a role) is never a missing font', async () => {
  const query = await designQuery('sans');
  // With no browser tier here the render may still fail, but never on the font check.
  await render('design', query, { format: 'png', missingFont: 'fail' }).then(
    () => undefined,
    (e: unknown) => assert.ok(!(e instanceof MissingFontCheck), `the role font failed the check: ${(e as Error).message}`),
  );
});

test('with no policy set (the public GET route) nothing is checked', async () => {
  const query = await designQuery('Nonexistent Face');
  await render('design', query, { format: 'png' }).then(
    () => undefined,
    (e: unknown) => assert.ok(!(e instanceof MissingFontCheck), 'the GET route must not start failing on fonts'),
  );
});

let nextId = 1;
test('lolly_render declares missingFont and refuses a value it does not take', async () => {
  const list = (await dispatch({ jsonrpc: '2.0', id: nextId++, method: 'tools/list' })) as JsonRpcResponse;
  const tools = (list.result as { tools: { name: string; inputSchema: { properties: Record<string, { enum?: string[] }> } }[] }).tools;
  const prop = tools.find(t => t.name === 'lolly_render')?.inputSchema.properties.missingFont;
  assert.deepEqual(prop?.enum, ['fail', 'fallback']);
  const res = (await dispatch({
    jsonrpc: '2.0', id: nextId++, method: 'tools/call',
    params: { name: 'lolly_render', arguments: { toolId: 'qr-code', inputs: { url: 'https://example.org' }, format: 'svg', missingFont: 'maybe' } },
  })) as JsonRpcResponse;
  const r = res.result as { isError?: boolean; content: { type: string; text?: string }[] };
  assert.equal(r.isError, true);
  assert.match(r.content.map(c => c.text ?? '').join('\n'), /missingFont takes "fail" or "fallback", not "maybe"\./);
});
